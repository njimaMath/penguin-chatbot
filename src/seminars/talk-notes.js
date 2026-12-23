// data/talks.md records every past and upcoming talk with a short summary.
// The scraper rewrites the file; the chat server reads it for seminar questions.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "../paths.js";
import { normalizeText } from "./schedule.js";

export const TALKS_FILENAME = "talks.md";
const TALKS_PATH = path.join(DATA_DIR, TALKS_FILENAME);
const NO_ABSTRACT = {
  upcoming: { en: "Not announced yet.", ja: "未発表です。" },
  past: { en: "No abstract was published.", ja: "要旨は掲載されていません。" },
};
const PLACEHOLDERS = new Set(Object.values(NO_ABSTRACT).flatMap(Object.values));
const MAX_EXCERPT_CHARACTERS = 600;

export function displaySpeaker(speaker) {
  return normalizeText(speaker).replace(/\s*氏(?=\s*(?:[（(]|$))/gu, "");
}

// Affiliations and spacing vary between pages, so only the date and bare name identify a talk.
function talkKey({ year, month, day }, speaker) {
  const name = String(speaker ?? "").normalize("NFKC").replace(/\(.*$/u, "").replace(/氏\s*$/u, "").replace(/\s+/gu, "");
  return `${year}-${month}-${day}|${name.toLowerCase()}`;
}

function abstractId(abstract) {
  const text = normalizeText(abstract);
  return text ? createHash("sha256").update(text).digest("hex").slice(0, 12) : "none";
}

export function parseTalkNotes(markdown) {
  const notes = new Map();
  for (const entry of String(markdown ?? "").split(/^(?=#{2,4} )/mu)) {
    const heading = entry.match(/^#{3,4} (\d{4})年(\d{1,2})月(\d{1,2})[^|\n]*\|\s*(.+?)\s*$/mu);
    if (!heading) continue;
    const field = (label) => {
      const value = normalizeText(entry.match(new RegExp(`^- ${label}: (.+)$`, "mu"))?.[1]);
      return PLACEHOLDERS.has(value) ? "" : value;
    };
    const note = { en: field("Summary"), ja: field("要約"), abstractId: entry.match(/<!-- abstract-id: (\w+) -->/u)?.[1] };
    if (note.en || note.ja) notes.set(talkKey({ year: heading[1], month: heading[2], day: heading[3] }, heading[4]), note);
  }
  return notes;
}

// A summary is dropped once the official abstract it describes has changed.
function currentNote(notes, seminar, talk) {
  const note = notes.get(talkKey(seminar, talk.speaker));
  return note && (!note.abstractId || note.abstractId === abstractId(talk.abstract)) ? note : null;
}

export function describeTalk(notes, seminar, talk, language) {
  const note = currentNote(notes, seminar, talk);
  const summary = note && (note[language] || note.en || note.ja);
  if (summary) return summary;
  const abstract = normalizeText(talk.abstract);
  return abstract.length > MAX_EXCERPT_CHARACTERS ? `${abstract.slice(0, MAX_EXCERPT_CHARACTERS)}…` : abstract;
}

function formatTalk(notes, seminar, talk, status) {
  const note = currentNote(notes, seminar, talk);
  const abstract = normalizeText(talk.abstract);
  const time = talk.timeListed ? ` ${talk.timeText}` : "";
  const lines = [
    `#### ${seminar.dateLabel}${time} | ${displaySpeaker(talk.speaker) || "Speaker not announced"}`,
    "",
    `- Title: ${normalizeText(talk.title) || "Not announced yet"}`,
    `- Venue: ${seminar.venueListed || talk.venue !== seminar.venue ? talk.venue : "Not listed on the official page"}`,
  ];
  if (note || !abstract) {
    lines.push(`- Summary: ${note?.en || note?.ja || NO_ABSTRACT[status].en}`, `- 要約: ${note?.ja || note?.en || NO_ABSTRACT[status].ja}`);
  } else {
    lines.push(`- Abstract (no summary yet): ${abstract}`);
  }
  lines.push("", `<!-- abstract-id: ${abstractId(abstract)} -->`);
  return lines.join("\n");
}

function academicYear({ year, month }) {
  return month >= 4 ? year : year - 1;
}

export function formatTalkNotes(seminars, notes, { now = new Date(), sourceUrl = "" } = {}) {
  const isUpcoming = (seminar) => seminar.endTimestamp >= now.getTime();
  const upcoming = seminars.filter(isUpcoming).sort((a, b) => a.startTimestamp - b.startTimestamp);
  const past = seminars.filter((seminar) => !isUpcoming(seminar)).sort((a, b) => b.startTimestamp - a.startTimestamp);
  const count = (list) => list.reduce((total, seminar) => total + seminar.talks.length, 0);
  const entries = (list, status) => list.flatMap((seminar) => seminar.talks.map((talk) => formatTalk(notes, seminar, talk, status)));
  const checked = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);

  const lines = [
    "# Tokyo Probability Seminar: talks and summaries / 東京確率論セミナー 講演記録",
    "",
    `Last checked: ${checked} (Japan time). Upcoming talks: ${count(upcoming)}. Past talks: ${count(past)}.`,
    ...(sourceUrl ? ["", `Official schedule: ${sourceUrl}`] : []),
    "",
    "`npm run scrape` rewrites this file from the official site, and the chatbot reads it for seminar questions. "
      + "Dates, speakers, titles and venues come from the site. You can edit the `Summary` and `要約` lines: "
      + "they are kept until the official abstract changes.",
    "",
    "## Upcoming talks / 今後の講演",
    "",
    ...(upcoming.length ? entries(upcoming, "upcoming") : ["No upcoming talks are announced."]).flatMap((entry) => [entry, ""]),
    "## Past talks / 過去の講演",
    "",
  ];
  for (const year of [...new Set(past.map(academicYear))]) {
    lines.push(`### ${year}年度 (April ${year} to March ${year + 1})`, "");
    lines.push(...entries(past.filter((seminar) => academicYear(seminar) === year), "past").flatMap((entry) => [entry, ""]));
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

let cached = { modified: null, notes: new Map() };

// Checked on every seminar question, so an edited file takes effect without a restart.
export function loadTalkNotes(filename = TALKS_PATH) {
  try {
    const modified = `${filename}:${fs.statSync(filename).mtimeMs}`;
    if (cached.modified !== modified) cached = { modified, notes: parseTalkNotes(fs.readFileSync(filename, "utf8")) };
    return cached.notes;
  } catch (error) {
    console.warn(`${TALKS_FILENAME} could not be read:`, error.message);
    return new Map();
  }
}
