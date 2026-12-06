import SwiftUI

/**
 * A task from the home's chips or an outbox item, as the web's sheet shows it: how it's doing and
 * where it came from, the steps it took (the newest pulsing while it works), what went wrong or its
 * result, a box to tell it something, which it reads at its next step, its own chat, and Stop.
 */
struct TaskSheet: View {
	@Environment(\.palette) private var palette
	@Environment(\.dismiss) private var dismiss
	@ObservedObject var family: Family
	let task: AgentTask
	/// Opens the task's own chat, with everything it did.
	let details: (String) -> Void
	@State private var steer = ""
	@State private var sending = false
	@State private var note: String?
	@State private var stopping = false
	@State private var pulsing = false

	var body: some View {
		NavigationStack {
			ScrollView {
				VStack(alignment: .leading, spacing: 20) {
					VStack(alignment: .leading, spacing: 6) {
						Text(verbatim: subtitle)
							.font(.caption)
							.foregroundStyle(palette.mutedForeground)
						Text(verbatim: task.title)
							.font(.title3.weight(.semibold))
					}
					if task.waiting, let question = task.question {
						VStack(alignment: .leading, spacing: 8) {
							Text("task.asks", comment: "Above the question a task asked people")
								.font(.caption.weight(.medium))
								.textCase(.uppercase)
								.foregroundStyle(Color.orange)
							MarkdownView(text: question)
								.frame(maxWidth: .infinity, alignment: .leading)
								.padding(.horizontal, 16)
								.padding(.vertical, 12)
								.background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.orange.opacity(0.1)))
								.overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Color.orange.opacity(0.3)))
								.textSelection(.enabled)
						}
					}
					steps
					if task.status == "failed", let error = task.error {
						Text(verbatim: error)
							.foregroundStyle(palette.destructive)
							.padding(.horizontal, 12)
							.padding(.vertical, 8)
							.frame(maxWidth: .infinity, alignment: .leading)
							.background(RoundedRectangle(cornerRadius: 12).fill(palette.destructive.opacity(0.06)))
							.overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(palette.destructive.opacity(0.3)))
					}
					if let result = task.result {
						VStack(alignment: .leading, spacing: 8) {
							Text("Result")
								.font(.caption.weight(.medium))
								.textCase(.uppercase)
								.foregroundStyle(palette.mutedForeground)
							MarkdownView(text: result)
								.frame(maxWidth: .infinity, alignment: .leading)
								.padding(.horizontal, 16)
								.padding(.vertical, 12)
								.background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(palette.muted.opacity(0.6)))
								.textSelection(.enabled)
						}
					}
				}
				.padding(20)
				.frame(maxWidth: .infinity, alignment: .leading)
			}
			.background(palette.background)
			.safeAreaInset(edge: .bottom, spacing: 0) { footer }
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Done") { dismiss() }
				}
			}
		}
		.environment(\.noluneClient, family.client)
		.presentationDetents([.medium, .large])
		.onAppear { pulsing = true }
	}

	private var subtitle: String {
		var parts = [status, String(localized: "started \(task.started.formatted(.relative(presentation: .named)))")]
		if !task.parentTitle.isEmpty { parts.append(String(localized: "from \(task.parentTitle)")) }
		return parts.joined(separator: " · ")
	}

	private var status: String {
		if task.waiting { return String(localized: "task.waiting", defaultValue: "Waiting on you") }
		switch task.status {
		case "pending": return String(localized: "task.pending", defaultValue: "Starting")
		case "running": return String(localized: "task.running", defaultValue: "Working")
		case "stopping": return String(localized: "task.stopping", defaultValue: "Stopping")
		case "done": return String(localized: "task.done", defaultValue: "Done")
		case "failed": return String(localized: "task.failed", defaultValue: "Failed")
		default: return String(localized: "task.stopped", defaultValue: "Stopped")
		}
	}

	@ViewBuilder private var steps: some View {
		if task.steps.isEmpty {
			Text("No steps yet.")
				.foregroundStyle(palette.mutedForeground)
		} else {
			VStack(alignment: .leading, spacing: 12) {
				ForEach(Array(task.steps.enumerated()), id: \.offset) { index, step in
					let current = task.active && index == task.steps.count - 1
					HStack(alignment: .firstTextBaseline, spacing: 10) {
						Image(systemName: current ? "smallcircle.filled.circle" : "checkmark")
							.font(.footnote.weight(.semibold))
							.foregroundStyle(current ? palette.primary : Color.green)
							.opacity(current && pulsing ? 0.4 : 1)
							.animation(
								current ? .easeInOut(duration: 0.9).repeatForever(autoreverses: true) : .default,
								value: current && pulsing
							)
						Text(verbatim: step)
							.foregroundStyle(current ? palette.foreground : palette.mutedForeground)
					}
					.font(.system(size: 15))
				}
			}
		}
	}

	private var footer: some View {
		VStack(alignment: .leading, spacing: 12) {
			if task.active || task.waiting {
				TextField(
					task.waiting
						? String(localized: "task.answer", defaultValue: "Answer it here")
						: String(localized: "Tell this task something, like “green energy only”"),
					text: $steer
				)
					.submitLabel(.send)
					.onSubmit(sendSteer)
					.disabled(sending)
					.padding(.horizontal, 16)
					.frame(minHeight: 44)
					.background(Capsule().fill(palette.background))
					.overlay(Capsule().strokeBorder(palette.border))
					.accessibilityLabel(Text("Tell this task something"))
				if let note {
					Text(verbatim: note)
						.font(.caption)
						.foregroundStyle(palette.mutedForeground)
						.padding(.horizontal, 8)
				}
			}
			HStack(spacing: 8) {
				Button {
					details(task.conversationId)
				} label: {
					Text("Show details")
						.frame(maxWidth: .infinity)
				}
				.buttonStyle(RoundButtonStyle(prominent: false))
				if task.active {
					Button(role: .destructive) {
						stopping = true
						Task {
							await family.stop(task)
							stopping = false
						}
					} label: {
						Text("Stop")
							.frame(maxWidth: .infinity)
					}
					.buttonStyle(StopButtonStyle())
					.disabled(stopping || task.status == "stopping")
				}
			}
		}
		.padding(20)
		.background(palette.background)
		.overlay(alignment: .top) { Divider() }
	}

	private func sendSteer() {
		let text = steer.trimmingCharacters(in: .whitespacesAndNewlines)
		guard !text.isEmpty, !sending else { return }
		sending = true
		note = nil
		Task {
			if await family.steer(task, text) {
				steer = ""
				note = task.waiting
					? String(localized: "task.answered", defaultValue: "Sent. It carries on with your answer.")
					: String(localized: "Sent. It reads it at its next step.")
			} else {
				// Said here, as the alert behind the sheet wouldn't show.
				note = family.problem
				family.problem = nil
			}
			sending = false
		}
	}
}

/// Stop, in the web's destructive red.
private struct StopButtonStyle: ButtonStyle {
	@Environment(\.palette) private var palette
	@Environment(\.isEnabled) private var enabled

	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.font(.body.weight(.medium))
			.padding(.horizontal, 20)
			.frame(minHeight: 44)
			.frame(maxWidth: .infinity)
			.foregroundStyle(.white)
			.background(Capsule().fill(palette.destructive))
			.opacity(configuration.isPressed || !enabled ? 0.6 : 1)
	}
}
