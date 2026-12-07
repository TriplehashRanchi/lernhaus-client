// The rules of an assignment that need no database, so the editor, the student's page and the server share them.

export const QUESTION_TYPES = ["single", "multiple", "subjective"];
export const MAX_QUESTIONS = 100;
export const MAX_OPTIONS = 8;
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 2000;
export const QUESTION_MAX = 1000;
export const OPTION_MAX = 500;
export const ANSWER_MAX = 5000;
export const MARKS_MAX = 100;
export const TIME_MAX = 600; // minutes

export const newId = () => Math.random().toString(36).slice(2, 10);

export const totalMarks = (questions) => questions.reduce((n, q) => n + (Number(q.marks) || 0), 0);

const text = (value, max) => String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);
const picture = (value) => (typeof value === "string" && /^https:\/\/\S+$/.test(value) ? value.slice(0, 1000) : "");
const ID = /^[a-z0-9]{1,32}$/i;

// Tidies what the editor or a CSV file sent. Unfinished questions are kept (a draft may hold them);
// `problems` below says what stops an assignment from being published.
export function cleanQuestions(input) {
  const seen = new Set();
  const id = (value) => {
    let out = ID.test(value ?? "") ? value : newId();
    while (seen.has(out)) out = newId();
    seen.add(out);
    return out;
  };
  return (Array.isArray(input) ? input : []).slice(0, MAX_QUESTIONS).map((q) => {
    const type = QUESTION_TYPES.includes(q?.type) ? q.type : "single";
    const marks = Math.min(MARKS_MAX, Math.max(1, Math.floor(Number(q?.marks) || 1)));
    const options =
      type === "subjective"
        ? []
        : (Array.isArray(q?.options) ? q.options : []).slice(0, MAX_OPTIONS).map((o) => ({
            id: id(o?.id),
            text: text(o?.text, OPTION_MAX),
            image: picture(o?.image),
            correct: Boolean(o?.correct),
          }));
    // A single-answer question has one right option at most.
    if (type === "single") {
      const first = options.findIndex((o) => o.correct);
      options.forEach((o, i) => (o.correct = i === first));
    }
    return { id: id(q?.id), type, text: text(q?.text, QUESTION_MAX), image: picture(q?.image), marks, options };
  });
}

// What is wrong with one question, or null.
export function questionProblem(q) {
  if (!q.text && !q.image) return "Write the question.";
  if (q.type === "subjective") return null;
  const filled = q.options.filter((o) => o.text || o.image);
  if (filled.length < 2) return "Add at least two options.";
  if (filled.length !== q.options.length) return "Fill in or remove the empty options.";
  if (!q.options.some((o) => o.correct)) return "Mark the correct answer.";
  return null;
}

export function problems(questions) {
  if (!questions.length) return "Add at least one question.";
  for (const [i, q] of questions.entries()) {
    const wrong = questionProblem(q);
    if (wrong) return `Question ${i + 1}: ${wrong}`;
  }
  return null;
}

// Marks the answers. A written answer gets null (the creator marks it), unless it is empty.
export function grade(questions, answers) {
  const marks = {};
  let score = 0;
  let waiting = false;
  for (const q of questions) {
    const given = answers?.[q.id];
    if (q.type === "subjective") {
      if (String(given ?? "").trim()) {
        marks[q.id] = null;
        waiting = true;
      } else marks[q.id] = 0;
      continue;
    }
    const picked = new Set(Array.isArray(given) ? given : []);
    const right = q.options.filter((o) => o.correct).map((o) => o.id);
    const ok = picked.size === right.length && right.every((id) => picked.has(id));
    marks[q.id] = ok ? q.marks : 0;
    score += marks[q.id];
  }
  return { marks, score, total: totalMarks(questions), waiting };
}

export const passes = (score, total, passPercent) => total > 0 && score * 100 >= passPercent * total;

// ---------------------------------------------------------------- CSV

export const CSV_HEADER = ["type", "question", "marks", "correct", "option1", "option2", "option3", "option4"];

export const CSV_SAMPLE = [
  CSV_HEADER,
  ["single", "Which setting controls how long the sensor sees light?", "1", "2", "Aperture", "Shutter speed", "ISO", "White balance"],
  ["multiple", "Which of these make a photo brighter?", "2", "1;3", "Higher ISO", "Faster shutter", "Wider aperture", "Smaller aperture"],
  ["subjective", "Describe the light in your favourite photo.", "5", "", "", "", "", ""],
]
  .map((row) => row.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(","))
  .join("\r\n");

function rows(csv) {
  const out = [[""]];
  let quoted = false;
  const s = String(csv ?? "").replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const row = out[out.length - 1];
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (s[i + 1] === '"') {
        row[row.length - 1] += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\n") out.push([""]);
    else row[row.length - 1] += c;
  }
  return out.filter((row) => row.some((v) => v.trim()));
}

// Returns { questions } or { error }.
export function parseCsv(csv) {
  const [header, ...body] = rows(csv);
  if (!header) return { error: "This file is empty." };
  const names = header.map((h) => h.trim().toLowerCase());
  if (!names.includes("question")) return { error: "The first row must name the columns, as in the sample file." };
  if (!body.length) return { error: "There are no questions in this file." };
  if (body.length > MAX_QUESTIONS) return { error: `A file can have up to ${MAX_QUESTIONS} questions.` };
  const at = (row, name) => (row[names.indexOf(name)] ?? "").trim();
  const questions = cleanQuestions(
    body.map((row) => {
      const correct = at(row, "correct").split(/[;|,]/).map((n) => Number(n.trim()));
      const options = Array.from({ length: MAX_OPTIONS }, (_, i) => ({ text: at(row, `option${i + 1}`), correct: correct.includes(i + 1) })).filter((o) => o.text);
      return { type: at(row, "type").toLowerCase(), text: at(row, "question"), marks: at(row, "marks"), options };
    })
  );
  const wrong = problems(questions);
  return wrong ? { error: wrong } : { questions };
}
