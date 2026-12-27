import SwiftUI

/**
 * What nolune works on in the profile, in any chat, as chips on the new chat's screen, like the
 * web's: tasks waiting on someone's answer first, then the working ones. A chip opens the task's
 * sheet (TaskSheet).
 */
struct TaskChips: View {
	@Environment(\.palette) private var palette
	@ObservedObject var family: Family
	/// Opens a chat: a task's own.
	let show: (String) -> Void
	@State private var openTask: AgentTask?

	/// More chips than this fold into "+N more".
	private static let shown = 3

	private var chips: [AgentTask] { family.tasks.filter(\.waiting) + family.tasks.filter(\.active) }

	var body: some View {
		HStack(spacing: 6) {
			ForEach(chips.prefix(Self.shown)) { task in
				chip(task)
			}
			if chips.count > Self.shown {
				Button {
					openTask = chips[Self.shown]
				} label: {
					Text("+\(chips.count - Self.shown) more")
						.foregroundStyle(palette.mutedForeground)
						.chipStyle(palette)
				}
				.buttonStyle(.plain)
			}
		}
		.sheet(item: $openTask) { task in
			TaskSheet(family: family, task: task) { conversation in
				openTask = nil
				show(conversation)
			}
			.environment(\.palette, palette)
			.tint(palette.primary)
		}
		.onChange(of: family.tasks) { tasks in
			// The open sheet follows its task as it takes steps.
			if let open = openTask { openTask = tasks.first { $0.id == open.id } ?? open }
		}
		.task { await family.reloadTasks() }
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
}

/// A task's buttons: round, as the web's, filled for the one that matters most.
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
	/// A task's chip. Waiting: amber, as it waits for someone's answer.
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
