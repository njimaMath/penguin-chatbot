// Picks the recorded talks a schedule question needs, so the model does not read the whole archive.
// The question is matched without a model call. Any word this file does not understand counts as a
// topic, and a topic without a period or speaker keeps the full archive instead of guessing.

const DAY_MS = 864e5;
const RECENT_DATES = 8;
const CONTEXT_DATES = 3;
const MAX_LISTED_TALKS = 40;
const MAX_DESCRIBED_TALKS = 12;

const FUTURE = /\b(?:next|upcoming|future|coming|forthcoming|later|soon|will|planned|scheduled)\b|今後|これから|将来|近日|もうすぐ|(?<![0-9一二三四高])次(?:回|の|は|に|$)/iu;
const PAST = /\b(?:past|previous(?:ly)?|last|latest|recent(?:ly)?|earlier|former|ago|so far|history|archived?|archives)\b|過去|前回|以前|これまで|今まで|いままで|最近|直近|先日|この前|この間|履歴|歴代/iu;
const PAST_TENSE = /\b(?:did|was|were|has|have|had|gave|given|spoke|spoken|talked|presented|lectured|held|took)\b|(?:し|だっ|あっ|でし|まし|れ)た/iu;
const SPAN = /\b(?:from|between|to|through|until|till)\b|(?<!これ)から|まで|[~〜–-]/iu;
const SINCE = /\b(?:since|after|from|onwards?)\b|以降|以後|(?<!これ)から/iu;
const UNTIL = /\b(?:before|until|till|prior to|up to)\b|以前|(?<!これ|今|いま)まで|より前/iu;
const WANTS_CONTENT = /\b(?:abstracts?|summar(?:y|ies|i[sz]e)|contents?|explain)\b|内容|要旨|概要|要約|アブストラクト|どんな/iu;

// Pronouns such as "it" or "that" are left out: they may refer to any talk in the conversation.
const ENGLISH_WORDS = new Set((
  "a an the and or of for in on at to from by with about any some all every each there here is are was were be been being am "
  + "do does did done has have had will would can could may might should what what's when when's where where's who who's whose "
  + "which how why many much i i'm me my we us our you your please tell show give list let know see find check search look up get "
  + "want need like hi hello hey thanks thank ok okay so then also just only other more not no yes if during between until till "
  + "through within since before after prior onward onwards as far ago "
  + "seminar seminars tps tokyo probability talk talks talked talking lecture lectures lectured lecturer lecturers speak speaks "
  + "speaking spoke spoken speaker speakers present presents presented presenting presenter presenters presentation presentations "
  + "gave given gives giving event events session sessions schedule schedules scheduled calendar calendars timetable timetables "
  + "program programme lineup date dates time times title titles topic topics venue venues room rooms place location held take took "
  + "happen happened happening detail details information info record records recorded official site website update updates updated "
  + "people person anyone anybody someone somebody name names abstract abstracts summary summaries summarize summarise content contents explain "
  + "next upcoming future coming forthcoming later soon planned past previous previously last latest recent recently earlier former "
  + "history archive archives archived already new newest current currently now"
).split(" "));
const JAPANESE_WORDS = new RegExp(
  "セミナー|スケジュール|カレンダー|スピーカー|タイトル|アブストラクト|イベント|リスト|サイト|講演|講師|講義|授業|発表|登壇|予定|日程|日時|日付|時間|時刻"
  + "|会場|場所|教室|部屋|題目|題名|名前|内容|要旨|概要|要約|情報|詳細|記録|一覧|履歴|開催|東京|確率論|公式|今後|将来|近日|次回|過去|前回|以前|以降|以後"
  + "|最近|最新|直近|先日|歴代|一番|先生|教授|全部|検索|確認|紹介|話|次|今|前|間|後|終|何|誰|教|知|見|調|下|願|方|人|氏|全|他|行|回|件|日|来|先|出|聞|聴|新|者|皆",
  "gu",
);

const MONTHS = ["jan(?:uary)?", "feb(?:ruary)?", "mar(?:ch)?", "apr(?:il)?",
  // "May I attend?" is not a month.
  "(?<=\\b(?:in|on|of|for|this|next|last|until|since|before|after|from|to|through|and|between|during)\\s)may|may(?=\\s+(?:\\d|talks|lectures|seminars?|schedule))",
  "june?", "july?", "aug(?:ust)?", "sep(?:t(?:ember)?)?", "oct(?:ober)?", "nov(?:ember)?", "dec(?:ember)?"];
const COUNTS = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const UNITS = [[/^(?:day|日)/u, 1], [/^(?:week|週)/u, 7], [/^(?:month|か月|ヶ月|カ月|ヵ月|ケ月)/u, "month"], [/^(?:year|年)/u, "year"]];

const dayNumber = (year, month, day) => Date.UTC(year, month - 1, day) / DAY_MS;
const seminarDay = (seminar) => dayNumber(seminar.year, seminar.month, seminar.day);
const isPeriod = ({ start, end }, day) => day >= start && day <= end;

function tokyoDate(now) {
  const date = new Date(now.getTime() + 9 * 36e5);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(), weekday: date.getUTCDay() };
}

const dayPeriod = (year, month, day) => ({ start: dayNumber(year, month, day), end: dayNumber(year, month, day), unit: "day", year, month });
const monthPeriod = (year, month) => ({ start: dayNumber(year, month, 1), end: dayNumber(year, month + 1, 0), unit: "month", year, month });
const isDate = (month, day = 1) => month >= 1 && month <= 12 && day >= 1 && day <= 31;

function shiftDate({ year, month, day }, amount, unit) {
  const [, step] = UNITS.find(([pattern]) => pattern.test(unit));
  if (typeof step === "number") return dayNumber(year, month, day) + amount * step;
  return dayNumber(year, month + amount * (step === "year" ? 12 : 1), day);
}

// Relative and English dates become "2026年12月7日", so one set of patterns reads every date.
function writeDatesInFull(message, today) {
  const { year, month } = today;
  const academic = month >= 4 ? year : year - 1;
  const at = (offset, monthOffset = 0, dayOffset = null) => {
    const date = new Date(Date.UTC(year + offset, month - 1 + monthOffset, dayOffset === null ? 1 : today.day + dayOffset));
    return ` ${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${dayOffset === null ? "" : `${date.getUTCDate()}日`}`;
  };
  let text = message
    .replace(/\b(?:academic|fiscal)\s+year\s+(?:of\s+)?(20\d\d)\b|\b(20\d\d)\s+(?:academic|fiscal)\s+year\b/gu, (_match, after, before) => ` ${after || before}年度 `)
    .replace(/\b(this|current|last|previous|next)\s+(?:academic|fiscal)\s+year\b/gu, (_match, which) => ` ${academic + (which === "next" ? 1 : /this|current/u.test(which) ? 0 : -1)}年度 `)
    .replace(/今年度|本年度/gu, `${academic}年度`).replace(/来年度/gu, `${academic + 1}年度`).replace(/(?:昨|去|前)年度/gu, `${academic - 1}年度`)
    .replace(/\bthis\s+year\b|今年|本年/gu, ` ${year}年`).replace(/\bnext\s+year\b|来年/gu, ` ${year + 1}年`)
    .replace(/一昨年|おととし/gu, ` ${year - 2}年`).replace(/\b(?:last|previous)\s+year\b|昨年|去年/gu, ` ${year - 1}年`)
    .replace(/\bthis\s+month\b|今月/gu, at(0)).replace(/再来月/gu, at(0, 2)).replace(/先々月/gu, at(0, -2))
    .replace(/\bnext\s+month\b|来月/gu, at(0, 1)).replace(/\b(?:last|previous)\s+month\b|先月/gu, at(0, -1))
    .replace(/\b(?:today|tonight)\b|今日|本日/gu, at(0, 0, 0)).replace(/明後日|あさって/gu, at(0, 0, 2))
    .replace(/\btomorrow\b|明日/gu, at(0, 0, 1)).replace(/\byesterday\b|昨日/gu, at(0, 0, -1));
  MONTHS.forEach((name, index) => {
    const label = (y, d) => ` ${y ? `${y}年` : ""}${index + 1}月${d ? `${d}日` : ""} `;
    const month = `(?:${name.includes("(?<=") ? name : `\\b${name}`})\\b\\.?`;
    const yearAfter = "(?:,?\\s*(?:of\\s+|in\\s+)?(20\\d\\d)年?(?![\\d度]))?";
    text = text
      .replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${month}${yearAfter}`, "gu"), (_match, d, y) => label(y, d))
      .replace(new RegExp(`${month}\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:])${yearAfter}`, "gu"), (_match, d, y) => label(y, d))
      .replace(new RegExp(`${month}${yearAfter}`, "gu"), (_match, y) => label(y));
  });
  return text;
}

// Returns the periods named in the text and the text left after removing them.
function readPeriods(message, today, recordedDays) {
  let rest = writeDatesInFull(message, today);
  const now = dayNumber(today.year, today.month, today.day);
  const monday = now - (today.weekday + 6) % 7;
  const periods = [];
  const yearless = [];
  const take = (pattern, read) => {
    rest = rest.replace(pattern, (match, ...groups) => {
      const period = read(...groups);
      if (!period) return match;
      (period.start === undefined ? yearless : periods).push(period);
      return " ";
    });
  };
  const count = (text) => COUNTS[text] ?? Number(text);
  const back = (n, unit) => ({ start: shiftDate(today, -count(n), unit), end: now });
  const ahead = (n, unit) => ({ start: now, end: shiftDate(today, count(n), unit) });
  const quantity = "(\\d{1,2}|one|two|three|four|five|six)";
  take(/\b(this|next|last|previous)\s+week\b/gu, (which) => {
    const start = monday + (which === "this" ? 0 : which === "next" ? 7 : -7);
    return { start, end: start + 6 };
  });
  take(/(今|来|先)週/gu, (which) => {
    const start = monday + (which === "今" ? 0 : which === "来" ? 7 : -7);
    return { start, end: start + 6 };
  });
  take(new RegExp(`\\b(?:last|past|previous)\\s+${quantity}\\s+(days?|weeks?|months?|years?)\\b`, "gu"), back);
  take(new RegExp(`\\b(?:next|coming)\\s+${quantity}\\s+(days?|weeks?|months?|years?)\\b`, "gu"), ahead);
  take(/(?:過去|直近|最近|ここ|この)の?(\d{1,2})(年|[かヶカヵケ]月|週|日)間?/gu, back);
  take(/(?:今後|これから|向こう)の?(\d{1,2})(年|[かヶカヵケ]月|週|日)間?/gu, ahead);

  take(/(?<!\d)(20\d\d)年度の?/gu, (y) => ({ start: dayNumber(+y, 4, 1), end: dayNumber(+y + 1, 3, 31) }));
  take(/(?<!\d)(20\d\d)[-/–](\d\d)(?!\d)/gu, (y, next) => (+next > 12 && +next === (+y + 1) % 100
    ? { start: dayNumber(+y, 4, 1), end: dayNumber(+y + 1, 3, 31) } : null));
  take(/(?<!\d)(20\d\d)(?:年の?|[-/.])\s*(\d{1,2})(?:月の?|[-/.])\s*(\d{1,2})(?!\d)日?/gu,
    (y, m, d) => (isDate(+m, +d) ? dayPeriod(+y, +m, +d) : null));
  take(/(?<!\d)(20\d\d)(?:年の?\s*(\d{1,2})月|[-/](\d{1,2})(?!\d))/gu, (y, m, slashed) => (isDate(+(m || slashed)) ? monthPeriod(+y, +(m || slashed)) : null));
  take(/(?<![\d.])(20\d\d)(?![\d:]|\.\d)年?/gu, (y) => ({ start: dayNumber(+y, 1, 1), end: dayNumber(+y, 12, 31) }));
  take(/(?<!\d)(\d{1,2})月の?\s*(\d{1,2})(?!\d)日?/gu, (m, d) => (isDate(+m, +d) ? { month: +m, day: +d } : null));
  take(/(?<![\d/.])(\d{1,2})\/(\d{1,2})(?![\d/])/gu, (m, d) => (isDate(+m, +d) ? { month: +m, day: +d } : null));
  take(/(?<!\d)(\d{1,2})月/gu, (m) => (isDate(+m) ? { month: +m } : null));

  const spans = SPAN.test(rest);
  const inYear = (year, { month, day }) => (day ? dayPeriod(year, month, day) : monthPeriod(year, month));
  const single = periods.length + yearless.length === 1;
  if (periods.length) {
    // "October to December 2025" and "2025年10月から3月" name the year only once.
    const distance = (period, known) => Math.max(0, known.start - period.end, period.start - known.end);
    const known = [...periods];
    for (const entry of yearless) {
      const years = known.flatMap((period) => [period.start, period.end])
        .map((day) => new Date(day * DAY_MS).getUTCFullYear()).flatMap((year) => [year - 1, year, year + 1]);
      const candidates = years.map((year) => inYear(year, entry));
      const nearest = (period) => Math.min(...known.map((other) => distance(period, other)));
      periods.push(candidates.sort((a, b) => nearest(a) - nearest(b))[0]);
    }
    if (periods.length > 1 && spans) {
      periods.splice(0, periods.length, { start: Math.min(...periods.map(({ start }) => start)), end: Math.max(...periods.map(({ end }) => end)) });
    }
  } else if (yearless.length) {
    let entries = yearless;
    if (entries.length === 2 && spans) {
      const length = (entries[1].month - entries[0].month + 12) % 12;
      entries = Array.from({ length: length + 1 }, (_value, index) => ({ month: (entries[0].month + index - 1) % 12 + 1 }));
    }
    const future = FUTURE.test(rest);
    const past = PAST.test(rest) || PAST_TENSE.test(rest);
    for (const entry of entries) {
      const years = Array.from({ length: today.year + 2 - 2000 }, (_value, index) => inYear(2000 + index, entry));
      const latest = years.filter(({ start }) => start <= now).at(-1);
      const next = years.find(({ end }) => end >= now);
      const nearest = [...new Set([past || !future ? latest : null, future || !past ? next : null].filter(Boolean))];
      const recorded = (list) => list.filter((period) => recordedDays.some((day) => isPeriod(period, day)));
      // Without a year, "July 31" means the occasion that has a talk, even in an older year.
      periods.push(...(recorded(nearest).length ? nearest : recorded(years).length ? recorded(years) : nearest));
    }
  }

  if (single && periods.length) {
    if (SINCE.test(rest)) periods.splice(0, periods.length, { start: Math.min(...periods.map(({ start }) => start)), end: Infinity });
    else if (UNTIL.test(rest)) {
      if (yearless.length) periods.length = 0;
      else periods[0] = { start: -Infinity, end: periods[0].end };
    }
  }
  // A leftover day number, as in "January 14 and 18", widens the search to the month.
  if (/\d/u.test(rest)) {
    periods.forEach((period, index) => { if (period.unit === "day") periods[index] = monthPeriod(period.year, period.month); });
    rest = periods.length ? rest.replace(/\d+(?:st|nd|rd|th)?日?/gu, " ") : rest;
  }
  return { periods: periods.sort((a, b) => a.start - b.start), rest };
}

const plainLetters = (text) => text.normalize("NFD").replace(/[\u0300-\u0308\u030a-\u036f]/gu, "").normalize("NFC").replace(/ł/gu, "l").replace(/Ł/gu, "L");
const HAN_NAME = /^[\p{Script=Han}々\p{Script=Hiragana}\p{Script=Katakana}]+$/u;
const AFTER_SURNAME = "(?=\\s*(?:さん|氏|先生|教授|くん|君|は|が|の|を|と|も|って|に|[、,。.?？!！]|[a-z]|$))";
// Sato may be 佐藤, so a lone Japanese surname in Latin letters is not a reliable match.
const ROMAJI = /^(?:(?:[kgsztdnhbpmyrwjf]|[kgnhbpmr]y|sh|ch|ts)?[aiueo]{1,2}|n)+$/u;

// Finds speakers named in the text and removes their names, full names first.
function readSpeakers(message, seminars) {
  let rest = plainLetters(message);
  const found = new Set();
  const names = new Map();
  for (const { talks } of seminars) {
    for (const { speaker } of talks) {
      const name = plainLetters(String(speaker ?? "").normalize("NFKC")).replace(/\(.*$/u, "").replace(/\s*氏\s*$/u, "").trim();
      if (name) names.set(name, [...(names.get(name) || []), speaker]);
    }
  }
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  // Test every pattern before removing any: 中島 may stand for two speakers.
  const takeMatches = (patterns) => {
    const matched = patterns.filter(([pattern]) => pattern.test(rest));
    for (const [pattern, speakers] of matched) {
      speakers.forEach((speaker) => found.add(speaker));
      rest = rest.replace(new RegExp(pattern.source, `${pattern.flags}g`), " ");
    }
  };
  const full = [];
  const partial = [];
  for (const [name, speakers] of names) {
    const compact = name.replace(/\s+/gu, "");
    if (HAN_NAME.test(compact)) {
      full.push([new RegExp([...compact].map(escape).join("\\s*"), "u"), speakers]);
      const [surname] = name.split(/\s+/u);
      const surnames = surname === compact ? [compact.slice(0, 2), compact.slice(0, 3)] : [surname];
      for (const part of surnames) if (part.length >= 2) partial.push([new RegExp(`${escape(part)}${AFTER_SURNAME}`, "u"), speakers]);
      partial.push([new RegExp(`(?<!\\p{Script=Han})${escape(compact[0])}(?=さん|氏|先生|教授)`, "u"), speakers]);
      continue;
    }
    const parts = name.split(/[\s-]+/u).filter(Boolean);
    full.push([new RegExp(`(?<!\\p{L})${parts.map(escape).join("[\\s-]+")}(?!\\p{L})`, "iu"), speakers]);
    for (const part of parts) {
      if (part.length < 2 || part === "He" || ROMAJI.test(part.toLowerCase())) continue;
      // Short names such as Park or Li are also ordinary words or syllables in lower case.
      partial.push([new RegExp(`(?<!\\p{L})${escape(part)}(?!\\p{L})`, part.length <= 4 ? "u" : "iu"), speakers]);
    }
  }
  takeMatches(full);
  takeMatches(partial);
  return { speakers: found, rest };
}

function hasTopic(text) {
  const words = text.toLowerCase().replace(/’/gu, "'").replace(/'s\b/gu, (match, index, all) => (/\b(?:what|when|where|who)$/u.test(all.slice(0, index)) ? match : " "));
  // "その講演" points at an earlier message, so it needs the full archive.
  if (/(?:その|あの|この(?!前|間|あと|後)|それ|あれ|これ(?!から|まで)|彼|同じ|そこ)/u.test(words)) return true;
  if ((words.match(/[\p{Script=Latin}\p{N}][\p{Script=Latin}\p{N}'-]*/gu) || []).some((word) => !ENGLISH_WORDS.has(word))) return true;
  return /[\p{Script=Han}\p{Script=Katakana}]/u.test(words.replace(JAPANESE_WORDS, " ").replace(/ー/gu, " "));
}

function readQuestion(message, seminars, now) {
  const text = String(message ?? "").normalize("NFKC").replace(/^(?:Previous topic|Current question):\s*/gmu, "");
  const named = readSpeakers(text, seminars);
  const { periods, rest } = readPeriods(named.rest.toLowerCase(), tokyoDate(now), seminars.map(seminarDay));
  return {
    periods, speakers: named.speakers, topic: hasTopic(rest), content: WANTS_CONTENT.test(rest),
    future: FUTURE.test(rest), past: PAST.test(rest) || PAST_TENSE.test(rest), dated: periods.length > 0 || FUTURE.test(rest) || PAST.test(rest),
  };
}

// Words such as "talk" or "開催" are too common to mean the seminar unless the rest is only about dates.
export function isDatedTalkQuestion(message, now = new Date()) {
  if (!/\b(?:talk|lecture|event)s?\b|開催|イベント|授業|発表/iu.test(String(message ?? ""))) return false;
  const { dated, topic } = readQuestion(message, [], now);
  return dated && !topic;
}

const talkCount = (seminars) => seminars.reduce((total, seminar) => total + seminar.talks.length, 0);

function formatPeriod({ start, end }) {
  const label = (day) => {
    const date = new Date(day * DAY_MS);
    return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
  };
  if (start === end) return label(start);
  return `${start === -Infinity ? "" : label(start)}〜${end === Infinity ? "" : label(end)}`;
}

// Upcoming talks are few and always listed, so only past talks are selected here.
export function selectTalks(message, seminars, now = new Date()) {
  const upcoming = seminars.filter((seminar) => seminar.endTimestamp >= now.getTime());
  const past = seminars.filter((seminar) => !(seminar.endTimestamp >= now.getTime())).sort((a, b) => b.startTimestamp - a.startTimestamp);
  const question = readQuestion(message, seminars, now);
  const { periods, speakers, topic, content } = question;
  const inPeriod = (seminar) => periods.some((period) => isPeriod(period, seminarDay(seminar)));
  const isNamed = (seminar) => seminar.talks.some(({ speaker }) => speakers.has(speaker));
  const everything = { past, describePast: true, topic, note: `全${talkCount(past)}講演` };
  const periodNote = periods.length
    ? `${periods.map(formatPeriod).join("、")}：今後の該当${talkCount(upcoming.filter(inPeriod))}講演、過去の該当${talkCount(past.filter(inPeriod))}講演` : "";

  let selected;
  if (speakers.size && !(topic && !periods.length)) {
    const named = seminars.filter(isNamed);
    selected = past.filter((seminar) => isNamed(seminar) || (periods.length && !named.some(inPeriod) && inPeriod(seminar)));
    return { past: selected, describePast: true, topic, periodNote, note: `質問の講師や期間に関係する${talkCount(selected)}講演だけを記載。他は省略` };
  }
  if (periods.length) {
    selected = past.filter(inPeriod);
    if (!selected.length && !upcoming.some(inPeriod)) {
      if (topic) return everything;
      return { past: past.slice(0, CONTEXT_DATES), describePast: false, topic, periodNote, note: "質問の期間に講演の記録はない。参考として直近の回だけを記載" };
    }
    const matches = talkCount(selected);
    while (!topic && talkCount(selected) > MAX_LISTED_TALKS) selected.pop();
    const listed = talkCount(selected);
    return {
      past: selected, describePast: topic || content || listed <= MAX_DESCRIBED_TALKS, topic, periodNote,
      note: !matches ? "質問の期間に過去の講演はないので省略"
        : listed < matches ? `質問の期間の${matches}講演のうち新しい${listed}講演だけを記載` : `質問の期間の${matches}講演だけを記載。他は省略`,
    };
  }
  if (question.future && !question.past) return { past: [], describePast: false, topic, note: "今後の予定についての質問なので省略" };
  if (topic) return everything;
  selected = past.slice(0, RECENT_DATES);
  return { past: selected, describePast: true, topic, note: `全${talkCount(past)}講演のうち新しい${talkCount(selected)}講演だけを記載` };
}
