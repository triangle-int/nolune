import SwiftUI

/**
 * How a chat moves, as Messages does: a message someone sends rises into place from the composer
 * with a little spring, nolune's reply grows in from its side, and whoever is about to write shows
 * a bubble of three dots that bob one after another. Only what arrives while the chat is open
 * moves; what was there when it opened, or comes back into view on scrolling, just shows. With
 * Reduce Motion on, things fade in instead.
 */
@MainActor
final class Arrivals {
	private var known: Set<String> = []
	private var seeded = false

	/// What the chat held when it loaded: it's already there, so it doesn't arrive.
	func seed(_ ids: some Sequence<String>) {
		guard !seeded else { return }
		seeded = true
		known.formUnion(ids)
	}

	/// True the first time something is seen after the chat loaded.
	func isNew(_ id: String) -> Bool {
		seeded && !known.contains(id)
	}

	func arrived(_ id: String) {
		known.insert(id)
	}

	/// An entry's identity: a message's own, so one sent while nolune worked arrives once.
	nonisolated static func key(_ entry: Entry) -> String {
		if case .message(_, let message) = entry { return key(message) }
		return entry.id
	}

	/// People's messages come up from the composer; the rest arrive on the left.
	nonisolated static func side(_ entry: Entry) -> ArrivalSide {
		if case .message(_, let message) = entry, message.kind == "human" { return .sent }
		return .received
	}

	/// An entry's keys and its reply's parts', for what was there when the chat loaded.
	nonisolated static func keys(_ entry: Entry) -> [String] {
		if case .reply(let reply) = entry { return [entry.id] + reply.parts.map(\.id) }
		return [key(entry)]
	}

	/// The identity a message keeps from waiting in line to being in the transcript, so it arrives once.
	nonisolated static func key(_ message: ChatMessage) -> String {
		"message:\(message.id)"
	}
}

/// Where something arrives from.
enum ArrivalSide {
	/// A message from the reader or someone else: up from the composer, on the right.
	case sent
	/// nolune's reply, a card, or someone typing: on the left.
	case received
}

private struct Arrival: ViewModifier {
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	let id: String
	let side: ArrivalSide
	let arrivals: Arrivals
	@State private var shown: Bool

	init(id: String, side: ArrivalSide, arrivals: Arrivals) {
		self.id = id
		self.side = side
		self.arrivals = arrivals
		_shown = State(initialValue: !arrivals.isNew(id))
	}

	func body(content: Content) -> some View {
		content
			.scaleEffect(shown || reduceMotion ? 1 : scale, anchor: anchor)
			.offset(y: shown || reduceMotion ? 0 : rise)
			.opacity(shown ? 1 : 0)
			.onAppear {
				guard !shown else { return }
				arrivals.arrived(id)
				withAnimation(reduceMotion ? .easeOut(duration: 0.2) : spring) { shown = true }
			}
	}

	private var anchor: UnitPoint {
		side == .sent ? .bottomTrailing : .topLeading
	}

	private var scale: CGFloat {
		side == .sent ? 0.6 : 0.97
	}

	private var rise: CGFloat {
		side == .sent ? 32 : 10
	}

	/// Messages' send: quick, with a small overshoot.
	private var spring: Animation {
		side == .sent
			? .interpolatingSpring(mass: 1, stiffness: 260, damping: 19)
			: .spring(response: 0.34, dampingFraction: 0.86)
	}
}

/// The typing bubble becoming the reply's first words: the text's bubble opens out from the typing
/// bubble's size, at the same corner, and its words fade in. As `grow` does on the web.
private struct Growth: ViewModifier {
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	let id: String
	let arrivals: Arrivals
	@State private var grown: Bool

	init(id: String, arrivals: Arrivals) {
		self.id = id
		self.arrivals = arrivals
		_grown = State(initialValue: !arrivals.isNew(id))
	}

	func body(content: Content) -> some View {
		content
			.opacity(grown ? 1 : 0)
			.mask(alignment: .topLeading) {
				GeometryReader { size in
					RoundedRectangle(cornerRadius: 22, style: .continuous)
						.frame(
							width: grown || reduceMotion ? size.size.width : min(TypingBubble.size.width, size.size.width),
							height: grown || reduceMotion ? size.size.height : min(TypingBubble.size.height, size.size.height)
						)
				}
			}
			.onAppear {
				guard !grown else { return }
				arrivals.arrived(id)
				withAnimation(reduceMotion ? .easeOut(duration: 0.18) : .timingCurve(0.22, 1, 0.36, 1, duration: 0.38)) { grown = true }
			}
	}
}

extension View {
	/// Opens out of the typing bubble the first time it shows after the chat loaded.
	func growth(_ id: String, in arrivals: Arrivals) -> some View {
		modifier(Growth(id: id, arrivals: arrivals))
	}

	/// Moves in as Messages does the first time it shows after the chat loaded.
	func arrival(_ id: String, from side: ArrivalSide, in arrivals: Arrivals) -> some View {
		modifier(Arrival(id: id, side: side, arrivals: arrivals))
	}
}

/// Messages' typing bubble: three dots that rise and brighten in turn, in a bubble with a tail of
/// two small circles, that pops in from its corner. The web draws the same (TypingBubble.svelte),
/// and moves messages in as Arrival does (arrivals.ts): keep the two alike.
struct TypingBubble: View {
	/// What a reply's bubble grows from.
	static let size = CGSize(width: 64, height: 44)

	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@State private var shown = false
	/// On the left for nolune, on the right for people in the family.
	var trailing = false

	var body: some View {
		ZStack(alignment: trailing ? .bottomTrailing : .bottomLeading) {
			Circle()
				.fill(fill)
				.frame(width: 7, height: 7)
				.offset(x: trailing ? 6 : -6, y: 6)
			Circle()
				.fill(fill)
				.frame(width: 13, height: 13)
				.offset(x: trailing ? 1 : -1, y: 1)
			dots
				.padding(.horizontal, 16)
				.frame(height: 44)
				.background(Capsule(style: .continuous).fill(fill))
		}
		// The tail hangs out past the edge, so the bubble lines up with the messages' and replies'.
		.padding(.bottom, 6)
		.scaleEffect(shown || reduceMotion ? 1 : 0.4, anchor: trailing ? .bottomTrailing : .bottomLeading)
		.opacity(shown ? 1 : 0)
		.onAppear {
			withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .spring(response: 0.35, dampingFraction: 0.6)) { shown = true }
		}
	}

	@Environment(\.palette) private var palette

	private var fill: Color {
		palette.bubble
	}

	private var dots: some View {
		TimelineView(.animation(minimumInterval: 1 / 30, paused: reduceMotion)) { timeline in
			let time = timeline.date.timeIntervalSinceReferenceDate
			HStack(spacing: 4) {
				ForEach(0..<3, id: \.self) { index in
					let lift = reduceMotion ? 0.5 : Self.lift(time: time, index: index)
					Circle()
						.fill(palette.mutedForeground)
						.frame(width: 8, height: 8)
						.opacity(0.45 + 0.55 * lift)
						.offset(y: -4 * lift)
				}
			}
		}
	}

	/// 0 to 1 and back for each dot in turn, then a rest, every 1.2 seconds, 0.15 seconds apart: the
	/// web's `bounce` (TypingBubble.svelte), which peaks at 30% and rests from 60%.
	static func lift(time: TimeInterval, index: Int) -> Double {
		let period = 1.2
		let phase = (time - Double(index) * 0.15) / period
		let progress = (phase - phase.rounded(.down)) / 0.6
		guard progress < 1 else { return 0 }
		return (1 - cos(progress * 2 * .pi)) / 2
	}
}
