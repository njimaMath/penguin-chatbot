import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { needsSeminarContext } from "../src/chat/routing.js";
import { buildCompactMemo, parseSeminarSchedule } from "../src/seminars/schedule.js";
import { selectTalks } from "../src/seminars/talk-lookup.js";

const now = new Date("2026-12-23T09:00:00Z");
const entry = (date, speaker, title = "Title") => `${date}（月）講師: ${speaker} 氏 時間: 16:00 - 17:30 Title: ${title} Abstract: An abstract.\n`;
const seminars = parseSeminarSchedule(`今後の予定
${entry("2027年1月18日", "Yuliang Shi")}${entry("2027年2月1日", "笹谷 晃平")}${entry("2026年12月7日", "中島秀太")}${entry("2026年11月16日", "Federica Iacovissi")}
${entry("2026年11月2日", "大石 皐遥")}${entry("2026年1月19日", "清水良輔")}${entry("2025年11月17日", "Gordon Slade (UBC)")}${entry("2025年7月31日", "Xinyi Li")}
${entry("2025年6月2日", "Jimmy He")}${entry("2024年11月11日", "中島誠 (名古屋大学)")}${entry("2024年5月13日", "林晃平（東京大学）")}${entry("2024年2月5日", "Futaba Sato")}
${entry("2023年10月2日", "佐藤僚亮")}${entry("2023年5月8日", "Martin Wahl")}${entry("2022年6月6日", "Jiyun Park")}`);
const allPast = seminars.length - 2;
const dates = (question) => selectTalks(question, seminars, now).past.map(({ year, month, day }) => `${year}-${month}-${day}`);

test("a period in the question selects only its past talks, in both languages", () => {
  for (const [questions, expected] of [
    [["seminars last month", "先月のスケジュールは？", "2026年11月の予定", "Who spoke in November?", "seminars in November 2026"], ["2026-11-16", "2026-11-2"]],
    [["Show me the 2025 seminar schedule", "2025年のセミナー", "昨年のセミナー一覧", "How many seminars were held last year?"], ["2025-11-17", "2025-7-31", "2025-6-2"]],
    [["2025年度のセミナー", "seminars in the 2025 academic year", "昨年度の講演"], ["2026-1-19", "2025-11-17", "2025-7-31", "2025-6-2"]],
    [["December 7, 2026 seminar", "the seminar on 7 December 2026", "2026-12-07のセミナー", "12/7のセミナーは？", "12月7日の講演"], ["2026-12-7"]],
    [["seminars from June to August 2025", "2025年6月から8月のセミナー"], ["2025-7-31", "2025-6-2"]],
    [["2023年以前の講演", "talks until 2023"], ["2023-10-2", "2023-5-8", "2022-6-6"]],
    [["talks since November 2026", "2026年11月以降の講演", "過去2か月のセミナー", "seminars in the last two months"], ["2026-12-7", "2026-11-16", "2026-11-2"]],
    [["7月31日のセミナー"], ["2025-7-31"]],
    [["来月のスケジュールは？", "seminars next month"], []],
  ]) for (const question of questions) assert.deepEqual(dates(question), expected, question);
});

test("the memo states the period and the counts, and always lists upcoming talks", () => {
  const memo = (question) => buildCompactMemo(seminars, now, { selection: selectTalks(question, seminars, now) });
  const next = memo("来月のスケジュールは？");
  assert.match(next, /【登録件数】今後2講演、過去13講演/u);
  assert.match(next, /【質問の期間】2027年1月1日〜2027年1月31日：今後の該当1講演、過去の該当0講演/u);
  assert.doesNotMatch(next, /2026年12月7日（月） 16/u);
  for (const question of ["seminars last month", "past schedule", "When did Slade speak?", "KPZの講演は？"]) {
    assert.match(memo(question), /Yuliang Shi[\s\S]*笹谷 晃平[\s\S]*【過去のセミナー一覧/u, question);
  }
  assert.match(memo("Is there a seminar tomorrow?"), /2026年12月24日：今後の該当0講演、過去の該当0講演/u);
});

test("general past and future questions stay short", () => {
  for (const question of ["past schedule", "過去のスケジュール", "前回のセミナーは？", "What was the last talk?", "スケジュールを見せて"]) {
    assert.deepEqual(dates(question).slice(0, 2), ["2026-12-7", "2026-11-16"], question);
    assert.equal(dates(question).length, 8, question);
  }
  for (const question of ["今後KPZの講演はある？", "upcoming seminars at Waseda"]) assert.deepEqual(dates(question), [], question);
});

test("a named speaker selects that speaker's talks, whatever the year", () => {
  for (const [question, expected] of [
    ["When did Slade speak?", ["2025-11-17"]],
    ["中島さんはいつ講演した？", ["2026-12-7", "2024-11-11"]],
    ["中島秀太さんの過去の講演", ["2026-12-7"]],
    ["林先生の講演はいつ？", ["2024-5-13"]],
    ["When did Xinyi Li give a talk?", ["2025-7-31"]],
    ["笹谷さんの次回の講演", []],
  ]) assert.deepEqual(dates(question), expected, question);
});

test("topics, unclear names and references to earlier messages keep the full archive", () => {
  for (const question of [
    "Who has talked about random matrices?", "2次元のKPZの講演は？", "What was the first seminar?",
    "When did Nakajima speak at the seminar?", "When did Sato give a talk?", "When is 佐藤 ふたば speaking?",
    "Did he speak at the seminar?", "Who spoke at that seminar?", "その講演の会場は？", "Was there a talk about the Martin boundary?",
    "Is there a park near the seminar?", "May I attend the seminar?", "arXiv 2010.12345 の講演", "指数1/3の講演",
  ]) assert.equal(dates(question).length, allPast, question);
  assert.deepEqual(dates("2024年にKPZの講演はあった？"), ["2024-11-11", "2024-5-13", "2024-2-5"]);
});

test("schedule words reach the talk records without capturing ordinary mathematics", () => {
  for (const question of [
    "来月のスケジュールは？", "過去のスケジュール", "seminar calendar", "timetable for January", "Is there a talk in January?",
    "any lecture tomorrow?", "先月の開催は？", "過去の開催記録",
  ]) assert.equal(needsSeminarContext(question), true, question);
  for (const question of [
    "Please talk about recent results", "ICMはいつ開催されますか？", "What did you talk about?", "最近発表された論文は？", "Explain a martingale",
  ]) assert.equal(needsSeminarContext(question), false, question);
});

test("schedule questions on the saved data send a small part of the archive", () => {
  const saved = parseSeminarSchedule(fs.readFileSync(new URL("../data/data.txt", import.meta.url), "utf8"));
  const describeTalk = () => "x".repeat(250);
  const size = (selection) => buildCompactMemo(saved, now, { describeTalk, selection }).length;
  const full = size();
  for (const question of ["来月のスケジュールは？", "past schedule", "seminars last month", "2025年度のセミナー一覧", "中島さんはいつ講演した？"]) {
    assert.ok(size(selectTalks(question, saved, now)) < full / 5, question);
  }
});
