import assert from "node:assert/strict";
import test from "node:test";
import { parseSeminarSchedule, getNextSeminar, buildCompactMemo } from "../src/seminars/schedule.js";
import { buildIndex } from "../src/seminars/abstract-search.js";

const schedule = `今後の予定
2026年1 1月9日（月）
場所：東京大学大学院数理科学研究科（駒場）１２２号室
講師：三角 健太 氏
時間：16:00 - 17:30
Title: 過去の講演
Abstract:
2026年1 1月16日（月）
場所：東京大学大学院数理科学研究科（駒場）００ ２号室
講師：Federica Iacovissi 氏
時間：1 6:00 - 1 7:3 0
Title:
Abstract:
2026年12月7日（月）
場所：東京大学大学院数理科学研究科（駒場）１２２号室
講師：Raphaël Lefevere 氏
時間：16:00 - 17:30
Title: Formula $a_1 + a_2$ in 2 dimensions
Abstract: Keep $x_1 + x_2$ and spaced text unchanged.
2026年1 2月1 4日（月）
場所：東京大学大学院数理科学研究科（駒場）１２２号室
講師：佐藤 ふたば 氏
時間：16:00 - 17:30
Title:
Abstract:
`;

test("Google Sites split digits preserve upcoming dates, times and rooms", () => {
  const seminars = parseSeminarSchedule(schedule);
  assert.deepEqual(seminars.map((s) => s.dateLabel), [
    "2026年11月9日（月）", "2026年11月16日（月）", "2026年12月7日（月）", "2026年12月14日（月）",
  ]);
  assert.equal(seminars[1].talks[0].timeText, "16:00 - 17:30");
  assert.match(seminars[1].venue, /002号室/u);
  assert.equal(new Date(seminars[1].startTimestamp).toISOString(), "2026-11-16T07:00:00.000Z");
  assert.equal(new Date(seminars[1].endTimestamp).toISOString(), "2026-11-16T08:30:00.000Z");
  assert.equal(seminars[2].talks[0].title, "Formula $a_1 + a_2$ in 2 dimensions");
  assert.equal(seminars[2].talks[0].abstract, "Keep $x_1 + x_2$ and spaced text unchanged.");
});

test("next seminar follows actual JST time, including the end-time boundary", () => {
  const seminars = parseSeminarSchedule(schedule);
  const next = (iso) => getNextSeminar(seminars, new Date(iso))?.dateLabel ?? null;
  assert.equal(next("2026-11-16T15:00:00+09:00"), "2026年11月16日（月）");
  assert.equal(next("2026-11-16T17:30:00+09:00"), "2026年11月16日（月）");
  assert.equal(next("2026-11-16T17:30:00.001+09:00"), "2026年12月7日（月）");
  assert.equal(next("2026-12-07T17:31:00+09:00"), "2026年12月14日（月）");
  assert.equal(next("2026-12-14T17:31:00+09:00"), null);
});

test("memo preserves explicit rooms and keeps ended talks out of upcoming section", () => {
  const seminars = parseSeminarSchedule(schedule);
  const memo = buildCompactMemo(seminars, new Date("2026-11-16T15:00:00+09:00"));
  const upcoming = memo.split("【過去のセミナー一覧")[0];
  assert.match(upcoming, /東大駒場002号室/u);
  assert.match(upcoming, /東大駒場122号室/u);
  assert.doesNotMatch(upcoming, /126号室|2026年11月9日/u);
  const exhausted = buildCompactMemo(seminars, new Date("2027-01-01T00:00:00+09:00"));
  const nextLine = exhausted.split("\n").find((line) => line.startsWith("【次回セミナー】"));
  assert.doesNotMatch(nextLine, /2026年/u);
  assert.match(nextLine, /今後の開催予定はありません/u);
});

test("current first occurrence wins over richer stale archive duplicates", () => {
  const staleArchive = `【ホームページ - 過去のセミナー】
URL: https://sites.google.com/view/tokyo-probability-seminar23/archive

2026年11月16日（月）
場所：東京大学大学院数理科学研究科（駒場）１２６号室
講師：Old Speaker 氏
時間：14:00 - 15:30
Title: Old title
Abstract: An old full abstract must not restore removed details.
講師：Cancelled Speaker 氏
時間：16:00 - 17:30
Title: Cancelled title
Abstract: This cancelled talk must not return.
`;
  const seminars = parseSeminarSchedule(schedule + staleArchive);
  const current = seminars.find((s) => s.month === 11 && s.day === 16);
  assert.equal(current.talks.length, 1);
  assert.equal(current.talks[0].speaker, "Federica Iacovissi");
  assert.equal(current.talks[0].title, "");
  assert.match(current.venue, /002号室/u);
});

test("irregular entries keep every speaker, venue and time", () => {
  const seminars = parseSeminarSchedule(`今後の予定
2024年6月17日（月）15:40 -16:40講師：First Speaker 氏 場所：駒場126号室題目 : First アブストラクト: First abstract.
2024年6月17日（月）16:50 -17:50講師：Second Speaker 氏場所：駒場126号室題目 : Second アブストラクト: Second abstract.
2024年4月22、24日（月、水）講師： Lecturer 氏https://example.org/news場所：早稲田大学 日時: ４月２２日 (月) 16:00-18:00 Title : Lectures Abstract: Two days.
2025年4月21日（月）講師 蛯名 真久 氏時間: 16:00 - 17:30 場所：駒場126号室タイトル Local limitsアブストラクト A method.
2022年5月30日（月）＠Zoom熊谷隆 氏（早稲田大学） 題目：ポテンシャル論概要：飛躍型過程。
2022年6月6日（月）＠Zoom16:45～17:30講師： A 氏題目：One概要：First.17:30～18:15講師：B 氏題目：Two概要：Second.
2023年5月22日（月）講師：C氏 (立命館大学)講演形式：対面 (慶應義塾大学日吉キャンパス D310教室)題目 : Three 概要: Third.
2025年11月26日（水）合同セミナー場所：Waseda University.プログラム：13:10-13:40: D (Waseda U.) 13:50-14:20: E (Bielefeld)(Break)15:30-16:00: F (U. of Tokyo)18:00- : Dinner
2019年4月22日（月）講師：G 氏題目：Four概要：Last on the page.

【ホームページ - 2022年度】
URL: https://sites.google.com/view/tokyo-probability-seminar23/2022
`);
  const on = (year, month) => seminars.filter((seminar) => seminar.year === year && seminar.month === month);
  assert.deepEqual(on(2024, 6)[0].talks.map((talk) => [talk.speaker, talk.timeText]), [["First Speaker", "15:40 - 16:40"], ["Second Speaker", "16:50 - 17:50"]]);
  assert.equal(on(2024, 4)[0].dateLabel, "2024年4月22、24日（月、水）");
  assert.equal(on(2024, 4)[0].talks[0].speaker, "Lecturer");
  assert.deepEqual([on(2025, 4)[0].talks[0].speaker, on(2025, 4)[0].talks[0].title], ["蛯名 真久", "Local limits"]);
  assert.equal(on(2022, 5)[0].talks[0].speaker, "熊谷隆 氏（早稲田大学）");
  assert.equal(on(2022, 5)[0].venue, "オンライン（Zoom）");
  assert.deepEqual(on(2022, 6)[0].talks.map((talk) => [talk.timeText, talk.abstract]), [["16:45 - 17:30", "First."], ["17:30 - 18:15", "Second."]]);
  assert.equal(on(2023, 5)[0].venue, "慶應義塾大学日吉キャンパス D310教室");
  assert.deepEqual(on(2025, 11)[0].talks.map((talk) => talk.speaker), ["D (Waseda U.)", "E (Bielefeld)", "F (U. of Tokyo)"]);
  assert.equal(on(2019, 4)[0].talks[0].abstract, "Last on the page.");
  assert.equal(on(2019, 4)[0].venueListed, false);
});

test("date parsing accepts fullwidth digits and rejects impossible calendar dates", () => {
  const seminars = parseSeminarSchedule(`
２０２６年１１月１６日(月) 場所：駒場１２２号室 講師：A 時間：１６：００ ～ １７：３０ Title: A Abstract:
2026年2月30日（月） 講師：Invalid day 時間：16:00 - 17:30 Title: Invalid Abstract:
2026年13月1日（月） 講師：Invalid month 時間：16:00 - 17:30 Title: Invalid Abstract:
2026年*月**日（月） 講師：TBD 時間：16:00 - 17:30 Title: TBD Abstract:
`);
  assert.equal(seminars.length, 1);
  assert.equal(seminars[0].dateLabel, "2026年11月16日（月）");
  assert.equal(seminars[0].talks[0].timeText, "16:00 - 17:30");
  assert.equal(seminars._tbdCount, 3);
});

test("double headers preserve each talk's room in records, memo and search", () => {
  const seminars = parseSeminarSchedule(`今後の予定
2026年11月2日（月）
場所：東京大学大学院数理科学研究科（駒場）１５８号室
講師：Mo Dick Wong 氏
時間：14:00 - 15:30
Title: First title
Abstract: First abstract with $x_1 + x_2$.
場所：東京大学大学院数理科学研究科（駒場）１２２号室
講師：大石 皐遥 氏
時間：16:00 - 17:30
Title: Second title
Abstract: Second abstract with its original content.
`);
  assert.equal(seminars.length, 1);
  assert.equal(seminars[0].isDoubleHeader, true);
  assert.match(seminars[0].venue, /158号室/u);
  assert.deepEqual(seminars[0].talks.map((talk) => talk.venue.match(/\d+号室/u)[0]), ["158号室", "122号室"]);
  assert.deepEqual(seminars[0].talks.map((talk) => talk.title), ["First title", "Second title"]);
  assert.deepEqual(seminars[0].talks.map((talk) => talk.abstract), [
    "First abstract with $x_1 + x_2$.", "Second abstract with its original content.",
  ]);
  const memo = buildCompactMemo(seminars, new Date("2026-11-01T00:00:00Z"));
  assert.match(memo, /Mo Dick Wong 会場:東大駒場158号室/u);
  assert.match(memo, /大石 皐遥 会場:東大駒場122号室/u);
  const index = buildIndex(seminars);
  assert.deepEqual(index.docs.map((doc) => doc.venue.match(/\d+号室/u)[0]), ["158号室", "122号室"]);
});
