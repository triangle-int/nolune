import Foundation

/**
 * What the presence home says (HomeView), one thing at a time, as the web home does
 * (packages/web/src/lib/presence.ts): a line the avatar speaks, with anything richer (code,
 * tables, math, pictures, more paragraphs) in a card under it, drawn by the chat's own Markdown.
 */
enum Presence {
	/// The longest line the avatar says before it cuts the rest to the card.
	static let maxLine = 180
	/// Replies older than this give way to the greeting when the outbox is empty.
	static let freshFor: TimeInterval = 12 * 60 * 60

	/// The one thing the home says now.
	enum Said: Equatable {
		/// A message waits for its answer.
		case thinking
		/// What the outbox has for someone: a question, a failure, a result or news.
		case outbox(Outbox.Item)
		/// What nolune said last, while it's fresh.
		case reply(text: String, media: [String: ChatMedia])
		case greeting
	}

	/// The last reply with words in it, where it is in the chat, and when it was written (ms).
	struct LastReply: Equatable {
		let index: Int
		let text: String
		let media: [String: ChatMedia]
		let at: Double
	}

	static func lastReply(_ entries: [Entry]) -> LastReply? {
		for (index, entry) in entries.enumerated().reversed() {
			guard case .reply(let reply) = entry else { continue }
			let text = reply.text
			guard !text.isEmpty else { continue }
			var media: [String: ChatMedia] = [:]
			for case .text(_, _, let found, _) in reply.parts {
				media.merge(found) { first, _ in first }
			}
			return LastReply(index: index, text: text, media: media, at: reply.at ?? 0)
		}
		return nil
	}

	/// Where the last message someone in the profile sent is in the chat.
	static func lastHuman(_ entries: [Entry]) -> Int? {
		entries.lastIndex {
			if case .message(_, let message) = $0 { return message.kind == "human" }
			return false
		}
	}

	/**
	 * The one thing nolune says now: that it's thinking, while a message waits for its answer; the
	 * outbox's top item when it waits on someone or is newer than the last reply; else the last
	 * reply, while it's fresh; else a greeting.
	 */
	static func said(
		entries: [Entry],
		waiting: Bool,
		failed: Bool,
		top: Outbox.Item?,
		now: Date = Date()
	) -> Said {
		let reply = lastReply(entries)
		let human = lastHuman(entries)
		let unanswered = human.map { human in reply.map { human > $0.index } ?? true } ?? false
		if (waiting || unanswered), !failed { return .thinking }
		if let top, top.kind == .question || top.kind == .failure || reply.map({ top.createdAt > $0.at }) ?? true {
			return .outbox(top)
		}
		if let reply, now.timeIntervalSince1970 * 1000 - reply.at < freshFor * 1000 {
			return .reply(text: reply.text, media: reply.media)
		}
		return .greeting
	}

	// MARK: Markdown as words

	/// Markdown as words: pictures by their description, links by their label, no marks.
	static func plainText(_ markdown: String) -> String {
		var text = markdown
		text = replace(text, "```[\\s\\S]*?(```|$)", with: " ")
		text = replace(text, "\\$\\$[\\s\\S]*?\\$\\$", with: " ")
		text = replace(text, "!\\[([^\\]]*)\\]\\([^)]*\\)", with: "$1")
		text = replace(text, "\\[([^\\]]*)\\]\\([^)]*\\)", with: "$1")
		text = replace(text, "^\\s{0,3}(#{1,6}|>|[-*+]|\\d+[.)])\\s+", with: "", lines: true)
		text = replace(text, "^\\s*\\|.*\\|\\s*$", with: " ", lines: true)
		text = replace(text, "(\\*\\*|__|\\*|_|~~|`)", with: "")
		text = replace(text, "\\s+", with: " ")
		return text.trimmingCharacters(in: .whitespacesAndNewlines)
	}

	/**
	 * The line the avatar says: the first sentence of the text, or of its first paragraph, cut at
	 * `maxLine` characters at a word.
	 */
	static func headline(_ markdown: String) -> String {
		let paragraphs = split(markdown, "\\n\\s*\\n").map(plainText)
		let first = paragraphs.first { !$0.isEmpty } ?? ""
		let sentence = firstMatch(first, "^.+?[.!?…](?=\\s|$)") ?? first
		guard sentence.count > maxLine else { return sentence }
		let cut = String(sentence.prefix(maxLine))
		let space = cut.lastIndex(of: " ").map { cut.distance(from: cut.startIndex, to: $0) } ?? 0
		let kept = cut.prefix(max(space, maxLine / 2))
		return kept.replacingOccurrences(of: "\\s+$", with: "", options: .regularExpression) + "…"
	}

	/// Whether the text holds more than its line: the card shows it whole.
	static func hasMore(_ markdown: String) -> Bool {
		if firstMatch(markdown, "```|\\$\\$|!\\[|^\\s*\\|.*\\|\\s*$", lines: true) != nil { return true }
		var line = headline(markdown)
		if line.hasSuffix("…") { line.removeLast() }
		return plainText(markdown).count > line.count + 1
	}

	// MARK: Regular expressions, as JavaScript's

	private static func regex(_ pattern: String, lines: Bool) -> NSRegularExpression {
		// The patterns are this file's own: one that doesn't compile is a mistake here.
		// swiftlint:disable:next force_try
		try! NSRegularExpression(pattern: pattern, options: lines ? [.anchorsMatchLines] : [])
	}

	private static func replace(_ text: String, _ pattern: String, with template: String, lines: Bool = false) -> String {
		regex(pattern, lines: lines).stringByReplacingMatches(
			in: text,
			range: NSRange(text.startIndex..., in: text),
			withTemplate: template
		)
	}

	private static func firstMatch(_ text: String, _ pattern: String, lines: Bool = false) -> String? {
		guard
			let match = regex(pattern, lines: lines).firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
			let range = Range(match.range, in: text)
		else { return nil }
		return String(text[range])
	}

	private static func split(_ text: String, _ pattern: String) -> [String] {
		var parts: [String] = []
		var start = text.startIndex
		for match in regex(pattern, lines: false).matches(in: text, range: NSRange(text.startIndex..., in: text)) {
			guard let range = Range(match.range, in: text) else { continue }
			parts.append(String(text[start..<range.lowerBound]))
			start = range.upperBound
		}
		parts.append(String(text[start...]))
		return parts
	}
}

extension Presence.Said {
	/// The markdown behind what it says, for its line and its card.
	var body: String {
		switch self {
		case .outbox(let item): return item.body.isEmpty ? item.title : item.body
		case .reply(let text, _): return text
		case .thinking, .greeting: return ""
		}
	}

	/// The line the avatar says.
	func line(greeting: String) -> String {
		switch self {
		case .thinking: return String(localized: "Thinking…")
		case .greeting: return greeting
		case .outbox(let item) where item.kind != .update: return item.title
		case .outbox, .reply: return Presence.headline(body)
		}
	}

	/// Whether a card under the line shows the rest.
	var hasCard: Bool {
		switch self {
		case .outbox(let item) where item.kind == .update: return Presence.hasMore(body)
		case .outbox(let item): return !item.body.isEmpty
		case .reply: return Presence.hasMore(body)
		case .thinking, .greeting: return false
		}
	}
}
