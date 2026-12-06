import XCTest
@testable import Nolune

/// What the presence home says (Presence.swift), as the web's does (presence.test.ts).
final class PresenceTests: XCTestCase {
	func testSaysTheFirstSentence() {
		XCTAssertEqual(
			Presence.headline("Rain from two, so take umbrellas. Kate asked about the party."),
			"Rain from two, so take umbrellas."
		)
		XCTAssertEqual(Presence.headline("## Plans\n\n**Octopus** is cheapest, at [£84](https://x.y) a month"), "Plans")
		XCTAssertEqual(Presence.headline("```js\nlet a\n```\n\nHere is the code."), "Here is the code.")
	}

	func testCutsALongLineAtAWord() {
		let line = Presence.headline(String(repeating: "word ", count: 80))
		XCTAssertLessThanOrEqual(line.count, Presence.maxLine + 1)
		XCTAssertTrue(line.hasSuffix("word…"))
	}

	func testPutsTheRestInTheCard() {
		XCTAssertFalse(Presence.hasMore("Done."))
		XCTAssertTrue(Presence.hasMore("Done. And another thing."))
		XCTAssertTrue(Presence.hasMore("Here:\n\n```py\nprint(1)\n```"))
		XCTAssertTrue(Presence.hasMore("Here:\n\n| a | b |\n|---|---|\n| 1 | 2 |"))
		XCTAssertTrue(Presence.hasMore("Euler: $$e^{i\\pi}+1=0$$"))
		XCTAssertTrue(Presence.hasMore("![a chart](chart.png)"))
	}

	func testReadsMarkdownAsWords() {
		XCTAssertEqual(Presence.plainText("- **Bold** and `code` with ![a cat](c.png)"), "Bold and code with a cat")
	}

	func testSaysOneThingAtATime() throws {
		let now = Date(timeIntervalSince1970: 100_000)
		let ms = now.timeIntervalSince1970 * 1000
		let asked = try entry(#"{"type":"human","key":"m1","message":{"id":1,"kind":"human","text":"Hi","createdAt":0}}"#)
		let answered = try entry(
			#"{"type":"reply","key":"reply-1","parts":[{"type":"text","key":"t","text":"Hello there. More."}],"stopReasons":[],"models":[],"live":false,"at":\#(ms - 1000)}"#
		)
		let question = Outbox.Item(id: "n1", title: "Which plan?", body: "", kind: .question, subagentId: nil, createdAt: ms - 5000)
		let news = Outbox.Item(id: "n2", title: "News", body: "Old news.", kind: .update, subagentId: nil, createdAt: ms - 5000)

		// A message waiting for its answer, unless the answer failed.
		XCTAssertEqual(Presence.said(entries: [asked], waiting: false, failed: false, top: question, now: now), .thinking)
		XCTAssertEqual(Presence.said(entries: [asked], waiting: false, failed: true, top: nil, now: now), .greeting)
		// A question comes first, older news doesn't.
		XCTAssertEqual(Presence.said(entries: [asked, answered], waiting: false, failed: false, top: question, now: now), .outbox(question))
		let said = Presence.said(entries: [asked, answered], waiting: false, failed: false, top: news, now: now)
		XCTAssertEqual(said, .reply(text: "Hello there. More.", media: [:]))
		XCTAssertEqual(said.line(greeting: ""), "Hello there.")
		XCTAssertTrue(said.hasCard)
		// A reply from yesterday gives way to the greeting.
		let later = now.addingTimeInterval(13 * 60 * 60)
		XCTAssertEqual(Presence.said(entries: [asked, answered], waiting: false, failed: false, top: nil, now: later), .greeting)
		// A question's line is its title, its card the body, if it has one.
		XCTAssertEqual(Presence.Said.outbox(question).line(greeting: ""), "Which plan?")
		XCTAssertFalse(Presence.Said.outbox(question).hasCard)
	}

	private func entry(_ json: String) throws -> Entry {
		try JSONDecoder().decode(Entry.self, from: Data(json.utf8))
	}
}
