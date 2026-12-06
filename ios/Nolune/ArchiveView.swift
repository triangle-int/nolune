import SwiftUI

/**
 * The profile's folders and its chats from before the one conversation, kept out of the sidebar:
 * the home is where people talk now. Settings links here; the web's is /p/<slug>/archive.
 */
struct ArchiveView: View {
	@Environment(\.palette) private var palette
	@ObservedObject var family: Family
	let show: (Destination) -> Void

	var body: some View {
		List {
			Group {
				Section {
					Text(String(localized: "archive.description", defaultValue: "Folders and chats from before the one conversation. Search in the sidebar finds them too."))
						.font(.footnote)
						.foregroundStyle(palette.mutedForeground)
				}
				if !family.folders.isEmpty {
					Section("Folders") {
						ForEach(family.folders) { folder in
							Button {
								show(.folder(folder.id))
							} label: {
								HStack {
									Label(folder.name, systemImage: "folder")
									Spacer(minLength: 8)
									Text("\(count(in: folder.id)) chats")
										.font(.footnote)
										.foregroundStyle(palette.mutedForeground)
								}
							}
						}
					}
				}
				Section(String(localized: "archive.chats", defaultValue: "Chats")) {
					let loose = family.chats.filter { $0.folderId == nil }
					if loose.isEmpty, family.more == nil {
						Text(String(localized: "archive.empty", defaultValue: "Nothing archived yet."))
							.font(.footnote)
							.foregroundStyle(palette.mutedForeground)
					}
					ForEach(loose) { chat in
						Button {
							show(.chat(chat.id))
						} label: {
							ChatRow(title: chat.title.isEmpty ? String(localized: "New chat") : chat.title, running: family.running.contains(chat.id))
						}
					}
					if family.more != nil {
						ProgressView()
							.frame(maxWidth: .infinity)
							.task { await family.loadMore() }
					}
				}
			}
			.listRowBackground(palette.muted)
		}
		.tint(palette.foreground)
		.pageBackground(palette)
		.navigationTitle(Text(String(localized: "settings.archive", defaultValue: "Archive")))
	}

	private func count(in folder: String) -> Int {
		family.chats.filter { $0.folderId == folder }.count
	}
}
