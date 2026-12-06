import SwiftUI

/**
 * The profile's presence home, as the web's (`/p/<slug>`): its avatar, the tasks it's working on as
 * chips around it, and one thing it says at a time (Presence.swift): a question or a result from
 * the outbox, its last reply, or a greeting, with anything richer in a card under the line. Typing
 * talks to the profile's one conversation; "Whole conversation" opens all of it as a chat.
 */
struct HomeView: View {
	@Environment(\.palette) private var palette
	@ObservedObject var family: Family
	let main: ChatSummary
	/// Opens another screen: the whole conversation, or a task's own chat.
	let show: (Destination) -> Void
	/// A link to a page of the family's nolune: true when the app opened it.
	let open: (URL) -> Bool
	@StateObject private var chat: Conversation
	@StateObject private var attachments: Attachments
	@State private var text = ""
	@State private var sending = false
	@State private var expanded = false
	@State private var openTask: AgentTask?
	@State private var greeting = ""
	@State private var breathing = false

	/// Chips sit around the avatar; more than this many fold into "+N more".
	private static let chips = 3
	/// A card taller than this folds, with Show more.
	private static let cardMax: CGFloat = 288

	init(family: Family, main: ChatSummary, show: @escaping (Destination) -> Void, open: @escaping (URL) -> Bool) {
		_family = ObservedObject(wrappedValue: family)
		self.main = main
		self.show = show
		self.open = open
		_chat = StateObject(wrappedValue: Conversation(id: main.id, slug: family.slug ?? "", client: family.client))
		_attachments = StateObject(wrappedValue: Attachments(client: family.client, slug: family.slug ?? ""))
	}

	private var running: [AgentTask] { family.tasks.filter(\.active) }
	/// Around the avatar: tasks waiting on someone's answer first, then the working ones.
	private var chips: [AgentTask] { family.tasks.filter(\.waiting) + running }

	private var said: Presence.Said {
		let state = chat.state
		return Presence.said(
			entries: state.entries,
			waiting: sending || state.running || !state.queued.isEmpty,
			failed: state.error != nil,
			top: family.outbox.top
		)
	}

	var body: some View {
		let said = self.said
		ScrollView {
			VStack(spacing: 28) {
				if !running.isEmpty {
					Text("\(running.count) tasks running")
						.font(.subheadline)
						.foregroundStyle(palette.mutedForeground)
				}
				orb(said)
				speech(said)
					.id(said.line(greeting: greeting))
					.transition(.opacity)
			}
			.padding(.horizontal, 20)
			.padding(.vertical, 32)
			.frame(maxWidth: 680)
			.frame(maxWidth: .infinity)
		}
		.animation(.easeInOut(duration: 0.2), value: said)
		.background(palette.background)
		.scrollDismissesKeyboard(.interactively)
		.safeAreaInset(edge: .bottom, spacing: 0) {
			VStack(spacing: 6) {
				ComposerBar(
					text: $text,
					attachments: attachments,
					placeholder: chat.state.running
						? String(localized: "Add something while nolune works…")
						: String(localized: "Type to nolune"),
					running: chat.state.running,
					sending: sending,
					send: send,
					stop: { Task { await chat.stopWork() } },
					focused: {}
				) {
					EmptyView()
				}
				if let problem = chat.problem {
					Text(verbatim: problem)
						.font(.footnote)
						.foregroundStyle(palette.destructive)
				}
			}
			.padding(.horizontal, 12)
			.padding(.vertical, 6)
			.frame(maxWidth: 780)
			.frame(maxWidth: .infinity)
			.background(palette.background)
		}
		.environment(\.noluneClient, family.client)
		.environment(\.openURL, OpenURLAction { url in open(url) ? .handled : .systemAction })
		.navigationTitle(family.profile?.name ?? "")
		.toolbar {
			ToolbarItem(placement: .primaryAction) {
				Button("Whole conversation") { show(.chat(main.id)) }
			}
		}
		.sheet(item: $openTask) { task in
			TaskSheet(family: family, task: task) { conversation in
				openTask = nil
				show(.chat(conversation))
			}
			.environment(\.palette, palette)
			.tint(palette.primary)
		}
		.onChange(of: said.line(greeting: greeting)) { _ in expanded = false }
		.onChange(of: family.tasks) { tasks in
			// The open sheet follows its task as it takes steps.
			if let open = openTask { openTask = tasks.first { $0.id == open.id } ?? open }
		}
		.onAppear {
			chat.start()
			breathing = true
		}
		.onDisappear { chat.stop() }
		.task {
			if greeting.isEmpty {
				let name = family.me?.name.split(separator: " ").first.map(String.init) ?? ""
				greeting = NewChatView.greeting(name: name)
			}
			await family.reloadHome()
		}
	}

	// MARK: The avatar

	private func orb(_ said: Presence.Said) -> some View {
		let thinking = said == .thinking
		return ZStack {
			Circle()
				.strokeBorder(
					palette.primary.opacity(0.2),
					style: StrokeStyle(lineWidth: 1, dash: running.isEmpty ? [] : [4, 4])
				)
			Circle()
				.strokeBorder(palette.primary.opacity(0.3), lineWidth: 1)
				.padding(28)
			AvatarView(avatar: family.profile?.avatar ?? "probe")
				.frame(width: 120, height: 120)
				.scaleEffect(thinking && breathing ? 1.04 : 1)
				.animation(
					thinking ? .easeInOut(duration: 1.2).repeatForever(autoreverses: true) : .default,
					value: thinking && breathing
				)
		}
		.frame(width: 200, height: 200)
		.overlay(alignment: .topTrailing) { chip(0).offset(x: 40, y: 4) }
		.overlay(alignment: .bottomLeading) { chip(1).offset(x: -64, y: -32) }
		.overlay(alignment: .bottomTrailing) { chip(2).offset(x: 48, y: -8) }
		.overlay(alignment: .topLeading) {
			if chips.count > Self.chips {
				Button {
					openTask = chips[Self.chips]
				} label: {
					Text("+\(chips.count - Self.chips) more")
						.foregroundStyle(palette.mutedForeground)
						.chipStyle(palette)
				}
				.buttonStyle(.plain)
				.offset(x: -32, y: -8)
			}
		}
		.padding(.vertical, 8)
	}

	@ViewBuilder private func chip(_ index: Int) -> some View {
		if index < min(chips.count, Self.chips) {
			let task = chips[index]
			Button {
				openTask = task
			} label: {
				HStack(spacing: 6) {
					if task.waiting {
						Text(verbatim: "?")
							.font(.system(size: 10, weight: .bold))
							.foregroundStyle(.white)
							.frame(width: 14, height: 14)
							.background(Circle().fill(Color.orange))
							.accessibilityLabel(Text("task.waiting", comment: "A task that waits for someone's answer"))
					} else {
						ProgressView()
							.controlSize(.mini)
					}
					Text(verbatim: task.title)
						.lineLimit(1)
				}
				.chipStyle(palette, waiting: task.waiting)
				.frame(maxWidth: 190)
			}
			.buttonStyle(.plain)
			.transition(.opacity)
		}
	}

	// MARK: What it says

	@ViewBuilder private func speech(_ said: Presence.Said) -> some View {
		VStack(spacing: 16) {
			if case .outbox(let item) = said {
				Text(kind(item.kind))
					.font(.subheadline)
					.foregroundStyle(palette.mutedForeground)
			}
			Text(verbatim: said.line(greeting: greeting))
				.font(.system(size: 24, weight: .medium))
				.multilineTextAlignment(.center)
				.foregroundStyle(said == .thinking ? palette.mutedForeground : palette.foreground)
				.opacity(said == .thinking && breathing ? 0.6 : 1)
				.animation(
					said == .thinking ? .easeInOut(duration: 1).repeatForever(autoreverses: true) : .default,
					value: said == .thinking && breathing
				)
				.accessibilityAddTraits(.updatesFrequently)
			if said.hasCard {
				card(said)
			}
			if case .outbox(let item) = said {
				actions(item)
			}
		}
		.frame(maxWidth: .infinity)
	}

	private func card(_ said: Presence.Said) -> some View {
		// A reply's pictures and files, from the copies nolune kept of them.
		let media: [String: ChatMedia]
		if case .reply(_, let found) = said { media = found } else { media = [:] }
		let (client, chat) = (family.client, main.id)
		let links = MarkdownLinks { target in
			guard let found = media[target], found.isCopied, let id = found.id else { return nil }
			return MarkdownLinks.Media(url: client.media(chat, id), name: found.name, viewable: found.viewable == true)
		}
		return FoldingCard(max: Self.cardMax, expanded: $expanded) {
			MarkdownView(text: said.body, links: links)
				.font(.system(size: 15))
				.frame(maxWidth: .infinity, alignment: .leading)
				.textSelection(.enabled)
		}
	}

	@ViewBuilder private func actions(_ item: Outbox.Item) -> some View {
		HStack(spacing: 8) {
			if item.kind == .question {
				Button("Reply") {
					Task { await family.handled(item) }
				}
				.buttonStyle(RoundButtonStyle(prominent: true))
			} else {
				Button("Got it") {
					Task { await family.handled(item) }
				}
				.buttonStyle(RoundButtonStyle(prominent: true))
			}
			if let id = item.subagentId, let task = family.tasks.first(where: { $0.id == id }) {
				Button("Open") { openTask = task }
					.buttonStyle(RoundButtonStyle(prominent: false))
			}
		}
	}

	private func kind(_ kind: Outbox.Item.Kind) -> String {
		switch kind {
		case .question: return String(localized: "outbox.question", defaultValue: "A question")
		case .failure: return String(localized: "outbox.failure", defaultValue: "Something went wrong")
		case .result: return String(localized: "outbox.result", defaultValue: "Done")
		case .update: return String(localized: "outbox.update", defaultValue: "News")
		}
	}

	private func send() {
		let message = text.trimmingCharacters(in: .whitespacesAndNewlines)
		guard !message.isEmpty || !attachments.ready.isEmpty, !sending else { return }
		sending = true
		Task {
			if await chat.send(message, uploads: attachments.ready) {
				text = ""
				attachments.sent()
				family.startLiveActivity(main.id, title: family.profile?.name ?? "")
			}
			sending = false
		}
	}
}

/// A card that folds past `max` points, with Show more and Show less under it.
private struct FoldingCard<Content: View>: View {
	@Environment(\.palette) private var palette
	let max: CGFloat
	@Binding var expanded: Bool
	@ViewBuilder let content: Content
	@State private var height: CGFloat = 0

	private var folds: Bool { height > max }

	var body: some View {
		VStack(spacing: 8) {
			content
				.padding(.horizontal, 20)
				.padding(.vertical, 16)
				.background(GeometryReader { proxy in
					Color.clear.preference(key: HeightKey.self, value: proxy.size.height)
				})
				.onPreferenceChange(HeightKey.self) { height = $0 }
				.frame(maxHeight: folds && !expanded ? max : nil, alignment: .top)
				.clipped()
				.overlay(alignment: .bottom) {
					if folds, !expanded {
						LinearGradient(colors: [palette.card.opacity(0), palette.card], startPoint: .top, endPoint: .bottom)
							.frame(height: 64)
							.allowsHitTesting(false)
					}
				}
				.background(palette.card)
				.clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
				.overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(palette.border))
			if folds {
				Button(expanded ? String(localized: "Show less") : String(localized: "Show more")) {
					withAnimation(.easeInOut(duration: 0.25)) { expanded.toggle() }
				}
				.font(.subheadline)
				.foregroundStyle(palette.foreground)
			}
		}
	}
}

/// The card's content height, to fold it.
private struct HeightKey: PreferenceKey {
	static let defaultValue: CGFloat = 0
	static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
		value = nextValue()
	}
}

/// The home's buttons: round, as the web's, filled for the one that matters most.
struct RoundButtonStyle: ButtonStyle {
	@Environment(\.palette) private var palette
	let prominent: Bool

	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.body.weight(.medium))
			.padding(.horizontal, 20)
			.frame(minHeight: 44)
			.foregroundStyle(prominent ? palette.primaryForeground : palette.foreground)
			.background(Capsule().fill(prominent ? palette.primary : palette.muted))
			.opacity(configuration.isPressed ? 0.8 : 1)
	}
}

private extension View {
	/// A task's chip around the avatar.
	/// Waiting: amber, as it waits for someone's answer.
	func chipStyle(_ palette: Palette, waiting: Bool = false) -> some View {
		font(.system(size: 13))
			.padding(.leading, 8)
			.padding(.trailing, 12)
			.padding(.vertical, 6)
			.background(
				Capsule().fill(palette.background)
					.overlay(Capsule().fill(Color.orange.opacity(waiting ? 0.12 : 0)))
			)
			.overlay(Capsule().strokeBorder(waiting ? Color.orange.opacity(0.4) : palette.border))
			.shadow(color: .black.opacity(0.08), radius: 2, y: 1)
	}
}
