import SwiftUI

/**
 * The profile's home, as the web's (`/p/<slug>`): its one conversation as a chat (ChatView), with
 * its avatar in the bar and its name under it, the tasks it works on as chips under the name, and
 * the outbox's top item over the composer. The messages scroll under the name, blurred.
 */
struct HomeView: View {
	@Environment(\.palette) private var palette
	@ObservedObject var family: Family
	let main: ChatSummary
	/// Opens another screen: a task's own chat.
	let show: (Destination) -> Void
	/// A link to a page of the family's nolune: true when the app opened it.
	let open: (URL) -> Bool
	@State private var openTask: AgentTask?

	/// Chips under the name; more than this many fold into "+N more".
	private static let chips = 3

	/// Tasks waiting on someone's answer first, then the working ones.
	private var chips: [AgentTask] { family.tasks.filter(\.waiting) + family.tasks.filter(\.active) }

	var body: some View {
		ChatView(
			id: main.id,
			family: family,
			open: open,
			deleted: {},
			home: ChatView.Home(avatar: AnyView(avatar), top: AnyView(top), dock: AnyView(dock))
		)
		.id(main.id)
		.sheet(item: $openTask) { task in
			TaskSheet(family: family, task: task) { conversation in
				openTask = nil
				show(.chat(conversation))
			}
			.environment(\.palette, palette)
			.tint(palette.primary)
		}
		.onChange(of: family.tasks) { tasks in
			// The open sheet follows its task as it takes steps.
			if let open = openTask { openTask = tasks.first { $0.id == open.id } ?? open }
		}
		.task { await family.reloadHome() }
	}

	// MARK: The top

	private var avatar: some View {
		AvatarView(avatar: family.profile?.avatar ?? "probe")
			.frame(width: 40, height: 40)
			.accessibilityHidden(true)
	}

	private var top: some View {
		VStack(spacing: 8) {
			Text(verbatim: family.profile?.name ?? "")
				.font(.system(size: 15, weight: .semibold))
				.lineLimit(1)
				.padding(.horizontal, 14)
				.padding(.vertical, 5)
				.background(.regularMaterial, in: Capsule())
				.overlay(Capsule().strokeBorder(palette.border))
				.accessibilityAddTraits(.isHeader)
			if !chips.isEmpty {
				HStack(spacing: 6) {
					ForEach(chips.prefix(Self.chips)) { task in
						chip(task)
					}
					if chips.count > Self.chips {
						Button {
							openTask = chips[Self.chips]
						} label: {
							Text("+\(chips.count - Self.chips) more")
								.foregroundStyle(palette.mutedForeground)
								.chipStyle(palette)
						}
						.buttonStyle(.plain)
					}
				}
				.padding(.horizontal, 16)
			}
		}
		.padding(.top, 2)
		.padding(.bottom, 10)
		.frame(maxWidth: .infinity)
		.background(alignment: .top) {
			// Blurs the messages scrolling under the name, fading out at its bottom edge.
			Rectangle()
				.fill(.ultraThinMaterial)
				.mask(LinearGradient(colors: [.black, .black, .clear], startPoint: .top, endPoint: .bottom))
				.ignoresSafeArea(edges: .top)
		}
	}

	private func chip(_ task: AgentTask) -> some View {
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
			.frame(maxWidth: 170)
		}
		.buttonStyle(.plain)
	}

	// MARK: The outbox

	@ViewBuilder private var dock: some View {
		if let item = family.outbox.top {
			OutboxCard(
				item: item,
				task: item.subagentId.flatMap { id in family.tasks.first { $0.id == id } },
				handled: { Task { await family.handled(item) } },
				openTask: { openTask = $0 }
			)
			.padding(.horizontal, 12)
			.padding(.top, 6)
			.frame(maxWidth: 780)
			.frame(maxWidth: .infinity)
		}
	}
}

/// The outbox's top item over the composer, until someone deals with it.
private struct OutboxCard: View {
	@Environment(\.palette) private var palette
	let item: Outbox.Item
	let task: AgentTask?
	let handled: () -> Void
	let openTask: (AgentTask) -> Void
	@State private var expanded = false

	var body: some View {
		VStack(alignment: .leading, spacing: 8) {
			HStack(alignment: .top, spacing: 10) {
				Circle()
					.fill(dot)
					.frame(width: 8, height: 8)
					.padding(.top, 6)
				VStack(alignment: .leading, spacing: 2) {
					Text(kind)
						.font(.caption)
						.foregroundStyle(palette.mutedForeground)
					Text(verbatim: item.title)
						.font(.system(size: 15, weight: .medium))
						.fixedSize(horizontal: false, vertical: true)
					if !item.body.isEmpty {
						if expanded {
							ScrollView {
								MarkdownView(text: item.body)
									.font(.system(size: 15))
									.frame(maxWidth: .infinity, alignment: .leading)
									.textSelection(.enabled)
							}
							.frame(maxHeight: 240)
						}
						Button(expanded ? String(localized: "Show less") : String(localized: "Show more")) {
							withAnimation(.easeInOut(duration: 0.2)) { expanded.toggle() }
						}
						.font(.subheadline)
						.foregroundStyle(palette.mutedForeground)
					}
				}
				Spacer(minLength: 0)
				Button(action: handled) {
					Image(systemName: "xmark")
						.font(.footnote.weight(.semibold))
						.foregroundStyle(palette.mutedForeground)
						.frame(width: 28, height: 28)
				}
				.buttonStyle(.plain)
				.accessibilityLabel(Text("Got it"))
			}
			if item.kind == .question || task != nil {
				HStack(spacing: 8) {
					Spacer()
					if let task {
						Button("Open") { openTask(task) }
							.buttonStyle(RoundButtonStyle(prominent: false))
					}
					if item.kind == .question {
						Button("Reply", action: handled)
							.buttonStyle(RoundButtonStyle(prominent: true))
					}
				}
			}
		}
		.padding(.horizontal, 14)
		.padding(.vertical, 12)
		.background(palette.background, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
		.overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(palette.border))
		.shadow(color: .black.opacity(0.06), radius: 3, y: 1)
		.onChange(of: item.id) { _ in expanded = false }
	}

	private var dot: Color {
		switch item.kind {
		case .question: return .orange
		case .failure: return palette.destructive
		case .result: return .green
		case .update: return palette.primary
		}
	}

	private var kind: String {
		switch item.kind {
		case .question: return String(localized: "outbox.question", defaultValue: "A question")
		case .failure: return String(localized: "outbox.failure", defaultValue: "Something went wrong")
		case .result: return String(localized: "outbox.result", defaultValue: "Done")
		case .update: return String(localized: "outbox.update", defaultValue: "News")
		}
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
