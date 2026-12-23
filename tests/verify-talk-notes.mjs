import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { buildIndex } from "../src/seminars/abstract-search.js";
import { needsSeminarContext } from "../src/chat/routing.js";
import { parseSeminarSchedule } from "../src/seminars/schedule.js";
import { describeTalk, formatTalkNotes, loadTalkNotes, parseTalkNotes } from "../src/seminars/talk-notes.js";

const now = new Date("2026-12-23T00:00:00Z");
const schedule = (abstract) => parseSeminarSchedule(`今後の予定
2027年1月14日（木）場所：駒場128号室講師: Upcoming Speaker 氏時間: 14:00 - 15:00 Title: Perceptrons Abstract: ${abstract}
2027年1月18日（月）場所：駒場123号室講師: Unannounced Speaker 氏時間: 14:00 - 15:30 Title: Abstract:
2026年12月7日（月）講師: 過去 太郎 氏（東京大学）題目：KPZ方程式概要：界面成長の話。
`);
const summarized = (seminars, speaker, en, ja) => formatTalkNotes(seminars, new Map(), { now })
  .replace(new RegExp(`(\\| ${speaker}[^#]*?)- Abstract \\(no summary yet\\): [^\\n]+`, "u"), `$1- Summary: ${en}\n- 要約: ${ja}`);

test("the talk file separates upcoming from past talks and never invents missing details", () => {
  const markdown = formatTalkNotes(schedule("An official abstract."), new Map(), { now });
  const [upcoming, past] = markdown.split("## Past talks");
  assert.match(upcoming, /Upcoming talks: 2\. Past talks: 1\./u);
  assert.match(upcoming, /#### 2027年1月14日（木） 14:00 - 15:00 \| Upcoming Speaker\n/u);
  assert.match(upcoming, /- Abstract \(no summary yet\): An official abstract\./u);
  assert.match(upcoming, /Unannounced Speaker\n\n- Title: Not announced yet\n[^\n]+\n- Summary: Not announced yet\.\n- 要約: 未発表です。/u);
  assert.match(past, /### 2026年度[^\n]*\n\n#### 2026年12月7日（月） \| 過去 太郎（東京大学）\n/u);
  assert.match(past, /- Venue: Not listed on the official page/u);
});

test("a refresh keeps edited summaries until the official abstract changes", () => {
  const before = schedule("An official abstract.");
  const notes = parseTalkNotes(summarized(before, "Upcoming Speaker", "An edited summary.", "編集した要約。"));
  assert.equal(notes.size, 1, "placeholders are not summaries");
  const [seminar] = before.filter((entry) => entry.day === 14);
  assert.equal(describeTalk(notes, seminar, seminar.talks[0], "en"), "An edited summary.");
  assert.equal(describeTalk(notes, seminar, seminar.talks[0], "ja"), "編集した要約。");
  const refreshed = formatTalkNotes(before, notes, { now });
  assert.match(refreshed, /- Summary: An edited summary\.\n- 要約: 編集した要約。/u);
  assert.equal(formatTalkNotes(before, parseTalkNotes(refreshed), { now }), refreshed);

  const after = schedule("A replacement abstract.");
  const [changed] = after.filter((entry) => entry.day === 14);
  assert.equal(describeTalk(notes, changed, changed.talks[0], "en"), "A replacement abstract.");
  assert.doesNotMatch(formatTalkNotes(after, notes, { now }), /An edited summary/u);
});

test("the server notices edits to the talk file and tolerates a missing file", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "penguin-talks-"));
  t.after(() => fs.rmSync(directory, { recursive: true }));
  t.mock.method(console, "warn", () => {});
  const filename = path.join(directory, "talks.md");
  assert.equal(loadTalkNotes(filename).size, 0);
  const seminars = schedule("An official abstract.");
  fs.writeFileSync(filename, summarized(seminars, "Upcoming Speaker", "First version.", "初版。"));
  assert.equal([...loadTalkNotes(filename).values()][0].en, "First version.");
  fs.writeFileSync(filename, summarized(seminars, "Upcoming Speaker", "Second version.", "第二版。"));
  fs.utimesSync(filename, new Date(), new Date(Date.now() + 5000));
  assert.equal([...loadTalkNotes(filename).values()][0].en, "Second version.");
});

test("the saved talk file covers the saved schedule", () => {
  const read = (name) => fs.readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8");
  const seminars = parseSeminarSchedule(read("data.txt"));
  const markdown = read("talks.md");
  assert.equal(markdown.match(/^#### /gmu).length, seminars.flatMap((seminar) => seminar.talks).length);
  assert.ok(parseTalkNotes(markdown).size >= 190);
});

test("questions about speakers and their talks use the talk records", () => {
  const index = buildIndex(schedule("An official abstract."));
  for (const question of [
    "Who has talked about random matrices?", "Has anyone given a talk on percolation?", "Who presented on the lace expansion?",
    "What did Nakajima talk about?", "What will Upcoming Speaker present?", "KPZについて話した人は？", "中島さんは何を話したの？", "ランダム行列の発表はあった？",
  ]) assert.equal(needsSeminarContext(question, index), true, question);
  for (const question of [
    "Give a presentation of the free group", "Who presented the first proof of the central limit theorem?", "What does it present?",
    "What did you talk about?", "Please talk about martingales", "ブラウン運動について話して", "最近発表された論文は？",
  ]) assert.equal(needsSeminarContext(question, index), false, question);
});
