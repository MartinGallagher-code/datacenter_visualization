// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// What holds the book to the code: node book/coverage.mjs [--strict]
//
// The book describes a viewer that keeps changing, so these checks read the
// book's source and the code side by side:
//
//   coverage()       the reference against the code, both ways: every row of
//                    the editor's Syntax panel (REFERENCE in js/hints.js) is in
//                    the reference, written as it is there; every line kind,
//                    key and #~ line the editor completes is in the index;
//                    every flag of every command's --help is in the Commands
//                    chapter and the index, under its command; and nothing
//                    the reference documents as a key or a flag is one the
//                    code no longer has.
//   exampleProblems()   every ```dc block parses with the viewer's parser, and
//                    every ```tsv and ```json block with its results reader,
//                    with no warnings (a block marked .fragment is only parsed;
//                    one marked .warns must warn: it shows a warning)
//   linkProblems()   every #link names a heading or anchor the book has
//   figureProblems() every picture the text names is one book/figures.mjs
//                    takes, and every one it takes is used
//   indexMarks()     every index mark in the source, as book.lua reads them
//
// The edition policy (book/README.md): coverage() is reported by
// tests/run.mjs and enforced when an edition is built (book/build.mjs
// --edition); the other three are the book's own consistency and fail the
// suite at once.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { completedWords, referenceSnippets } from '../js/hints.js';
import { parseLayout } from '../js/parse.js';
import { parseResults } from '../js/results.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

export const BOOK = JSON.parse(readFileSync(join(here, 'book.json'), 'utf8'));

/** Every source file of the book, in reading order, relative to book/. */
export function bookFiles(book = BOOK) {
  return [...book.front, ...book.parts.flatMap((p) => [p.file, ...p.chapters])];
}

/** The reference part's files: the third part. */
export function referenceFiles(book = BOOK) {
  const part = book.parts[book.parts.length - 1];
  return [part.file, ...part.chapters];
}

/** The chapter that documents the commands. */
export const COMMANDS_CHAPTER = 'chapters/29-commands.md';
/** The chapter that documents every key. */
export const KEYS_CHAPTER = 'chapters/25-keys-a-to-z.md';

export function readBook(files = bookFiles()) {
  return files.map((file) => ({ file, text: readFileSync(join(here, file), 'utf8') }));
}

// ------------------------------------------------------------------ reading the markdown

/** The text outside fenced code blocks, line by line, with each line's number. */
function proseLines(text) {
  const out = [];
  let fence = null;
  text.split('\n').forEach((line, i) => {
    const m = /^\s*(`{3,}|~{3,})/.exec(line);
    if (m) {
      if (!fence) fence = m[1];
      else if (m[1].startsWith(fence[0]) && m[1].length >= fence.length) fence = null;
      return;
    }
    if (!fence) out.push({ line, n: i + 1 });
  });
  return out;
}

/** Every fenced code block: its language, its classes and its text. */
export function codeBlocks(chapters = readBook()) {
  const out = [];
  for (const { file, text } of chapters) {
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const m = /^(\s*)(`{3,})\s*(.*)$/.exec(lines[i]);
      if (!m) continue;
      const indent = m[1].length;
      const info = m[3].trim();
      const classes = [];
      let lang = '';
      const braces = /^\{(.*)\}$/.exec(info);
      if (braces) {
        for (const c of braces[1].match(/\.[\w-]+/g) || []) classes.push(c.slice(1));
        lang = classes[0] || '';
      } else lang = info.split(/\s+/)[0] || '';
      const body = [];
      let j = i + 1;
      for (; j < lines.length; j++) {
        if (new RegExp(`^\\s*${m[2]}\\s*$`).test(lines[j])) break;
        body.push(lines[j].slice(Math.min(indent, lines[j].length - lines[j].trimStart().length)));
      }
      out.push({ file, line: i + 1, lang, classes, text: body.join('\n') });
      i = j;
    }
  }
  return out;
}

/** An attribute's value in a {...} block: t="..." */
const attr = (attrs, name) => (new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs) || [])[1];

/** One index entry as written: its levels without their backticks, the same levels as written (keys), and any cross-reference. */
/** s split at sep, but not inside backticks: `!test` is one level, not two (as book.lua splits). */
export function splitOutsideCode(s, sep) {
  const out = [];
  let cur = '';
  let code = false;
  for (const ch of s) {
    if (ch === '`') code = !code;
    if (ch === sep && !code) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((p) => p.trim()).filter(Boolean);
}

function entryOf(spec, see) {
  const keys = splitOutsideCode(spec, '!');
  return { levels: keys.map((l) => l.replace(/^`(.*)`$/, '$1')), keys, see: see || null };
}

/** Every index mark in the book's source, as book.lua reads them. */
export function indexMarks(chapters = readBook()) {
  const out = [];
  for (const { file, text } of chapters) {
    for (const { text: para, n: first } of paragraphs(proseLines(text))) {
      const lineAt = (i) => first + (para.slice(0, i).match(/\n/g) || []).length;
      // With no t=, the entry is the marked text as it stands, one level
      // that is never split: `!test`{.ix} is "!test" (as book.lua reads it).
      const add = (n, specs, fallback, see, code) => {
        if (!specs) {
          if (fallback) out.push({ file, line: n, levels: [fallback], keys: [code ? `\`${fallback}\`` : fallback], see: see || null });
          return;
        }
        for (const spec of splitOutsideCode(specs, ';')) if (spec) out.push({ file, line: n, ...entryOf(spec, see) });
      };
      // A heading's own: ## Title {ix="a; b"}
      const head = /^#{1,6} .*\{([^}]*)\}\s*$/.exec(para);
      if (head && attr(head[1], 'ix')) add(first, attr(head[1], 'ix'), null, null);
      // `code`{.ix ...}
      // Code spans in turn, each with any attributes after it, so that one
      // span's closing backtick is never read as the next one's opening. A
      // span may run on to the next line, as Markdown allows, so this reads
      // a paragraph at a time.
      for (const m of para.matchAll(/`([^`]+)`(?:\{([^}]*)\})?/g)) {
        if (!m[2] || !/(^|\s)\.ix(\s|$)/.test(m[2])) continue;
        add(lineAt(m.index), attr(m[2], 't'), m[1].replace(/\s*\n\s*/g, ' ').trim(), attr(m[2], 'see'), true);
      }
      // [text]{.ix ...}, the text with no ] in it
      for (const m of para.matchAll(/\[([^\]]*)\]\{([^}]*)\}/g)) {
        if (!/(^|\s)\.ix(\s|$)/.test(m[2])) continue;
        const shown = m[1].replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
        add(lineAt(m.index), attr(m[2], 't'), shown, attr(m[2], 'see'));
      }
    }
  }
  return out;
}

/**
 * Prose lines gathered into paragraphs: a blank line, a heading or a new
 * list item starts the next. Each is its lines joined by newlines, with the
 * number of its first line.
 */
function paragraphs(lines) {
  const out = [];
  let cur = null;
  let last = -1;
  for (const { line, n } of lines) {
    const blank = !line.trim();
    const starts = /^\s*(#{1,6} |[-*+] |\d+[.)] |>|\|)/.test(line) || n !== last + 1;
    if (blank) { cur = null; last = n; continue; }
    if (!cur || starts) { cur = { text: line, n }; out.push(cur); } else cur.text += '\n' + line;
    if (/^#{1,6} /.test(line)) cur = null; // a heading is one line
    last = n;
  }
  return out;
}

// ------------------------------------------------------------------ anchors and links

/** A heading's id as Pandoc makes it with gfm_auto_identifiers: GitHub's. */
export function gfmId(text) {
  return text.trim().toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** The text a heading reads as, its markup taken out. */
function headingText(raw) {
  return raw
    .replace(/\s*\{[^}]*\}\s*$/, '')
    .replace(/\[([^\]]*)\]\{[^}]*\}/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`(\{[^}]*\})?/g, '$1')
    .replace(/\*\*|__|\*/g, '');
}

/** Every id the book has: each heading's (made unique as Pandoc makes it), and each written {#id}. */
export function anchors(chapters = readBook()) {
  const ids = new Set();
  for (const { text } of chapters) {
    for (const { line } of proseLines(text)) {
      const h = /^#{1,6} (.*)$/.exec(line);
      if (h) {
        const explicit = /\{[^}]*#([\w:.-]+)[^}]*\}\s*$/.exec(h[1]);
        let id = explicit ? explicit[1] : gfmId(headingText(h[1]));
        if (!explicit && ids.has(id)) {
          let k = 1;
          while (ids.has(`${id}-${k}`)) k++;
          id = `${id}-${k}`;
        }
        ids.add(id);
      }
      for (const m of line.matchAll(/\{#([\w:.-]+)[^}]*\}/g)) ids.add(m[1]);
    }
  }
  return ids;
}

/** Every link to #id that names no id the book has. */
export function linkProblems(chapters = readBook()) {
  const ids = anchors(chapters);
  const problems = [];
  for (const { file, text } of chapters) {
    for (const { line, n } of proseLines(text)) {
      for (const m of line.replace(/`[^`]*`/g, '').matchAll(/\]\(#([^)\s]+)\)/g)) {
        if (!ids.has(m[1])) problems.push(`${file}:${n}: #${m[1]} is not a heading or an anchor in the book`);
      }
      for (const m of line.replace(/`[^`]*`/g, '').matchAll(/\]\((?!https?:|mailto:|#|figures\/)([^)\s]+)\)/g)) {
        problems.push(`${file}:${n}: ${m[1]} is a link to a file, which a printed book cannot follow: name the file instead`);
      }
    }
  }
  return problems;
}

// ------------------------------------------------------------------ figures

/** Every figure the text names, against those book/figures.mjs takes. */
export async function figureProblems(chapters = readBook()) {
  const { FIGURES } = await import(pathToFileURL(join(here, 'figures.mjs')).href);
  // The cover's pictures are book/tex/cover.latex's, not a chapter's.
  const taken = new Set(FIGURES.filter((f) => !f.cover).map((f) => f.name));
  const used = new Set();
  const problems = [];
  for (const { file, text } of chapters) {
    for (const { line, n } of proseLines(text)) {
      for (const m of line.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const name = (/^figures\/([\w-]+)$/.exec(m[1]) || [])[1];
        if (!name) { problems.push(`${file}:${n}: ${m[1]}: a picture is named figures/NAME, NAME one of book/figures.mjs's`); continue; }
        if (!taken.has(name)) problems.push(`${file}:${n}: figures/${name} is not a figure book/figures.mjs takes`);
        used.add(name);
      }
    }
  }
  for (const name of taken) if (!used.has(name)) problems.push(`figures.mjs takes ${name}, and no chapter shows it`);
  return problems;
}

// ------------------------------------------------------------------ examples

/** Every example that the viewer does not read as the book says it does. */
export function exampleProblems(chapters = readBook()) {
  const problems = [];
  for (const block of codeBlocks(chapters)) {
    const where = `${block.file}:${block.line}`;
    const fragment = block.classes.includes('fragment');
    const warns = block.classes.includes('warns');
    let warnings = [];
    try {
      if (block.lang === 'dc') warnings = parseLayout(block.text).warnings;
      else if (block.lang === 'tsv') parseResults(block.text, new Map(), warnings, 'book');
      else if (block.lang === 'json') { if (!fragment) JSON.parse(block.text); }
      else continue;
    } catch (err) {
      problems.push(`${where}: the ${block.lang} example does not parse: ${err.message}`);
      continue;
    }
    if (warns && !warnings.length) problems.push(`${where}: marked .warns, and the ${block.lang} example gives no warning`);
    if (!warns && !fragment && warnings.length) {
      problems.push(`${where}: the ${block.lang} example warns: ${warnings.slice(0, 2).map((w) => String(w.message || w)).join('; ')}`);
    }
  }
  return problems;
}

// ------------------------------------------------------------------ the commands

/** Each command and how this checkout runs it, with its subcommands. */
export const COMMANDS = [
  { name: 'dcviz', run: ['python3', '-m', 'dcviz'], subs: ['serve', 'path'] },
  { name: 'dcadd', run: ['python3', 'tools/dcadd'] },
  { name: 'dcimport', run: ['python3', 'tools/dcimport'] },
  { name: 'dcfabric', run: ['python3', 'tools/dcfabric'], subs: ['layout', 'links', 'counters'] },
  { name: 'dcprobe', run: ['python3', 'tools/dcprobe'], subs: ['scan', 'watch', 'preflight', 'diff'] },
  { name: 'dccompact', run: ['node', 'js/dccompact.mjs'] },
  { name: 'dcplan', run: ['node', 'js/dcplan.mjs'] },
];

/** A command's --help, or null where its interpreter is not here. */
export function helpOf(command, sub = null) {
  const [exe, ...args] = command.run;
  const r = spawnSync(exe, [...args, ...(sub ? [sub] : []), '--help'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PYTHONPATH: join(root, 'python'), COLUMNS: '80' },
  });
  if (r.error) return null;
  if (r.status !== 0) throw new Error(`${command.name}${sub ? ` ${sub}` : ''} --help exited ${r.status}: ${(r.stderr || '').trim()}`);
  return r.stdout;
}

/** The flags a --help lists: each option line's -x and --long. */
export function flagsOf(help) {
  const flags = new Set();
  for (const line of help.split('\n')) {
    const m = /^\s{1,8}(-{1,2}[A-Za-z][^\s,]*(?:,?\s-{1,2}[A-Za-z][^\s,]*)*)/.exec(line);
    if (!m) continue;
    const lead = line.trim().split(/\s{2,}/)[0];
    for (const f of lead.matchAll(/(?:^|[\s,])(-{1,2}[A-Za-z][\w-]*)/g)) flags.add(f[1]);
  }
  return [...flags];
}

/** Every command's flags, over its subcommands: { dcprobe: ['--servers', ...], ... }, or null without python3 or node. */
export function commandFlags() {
  const out = {};
  for (const command of COMMANDS) {
    const top = helpOf(command);
    if (top === null) return null;
    const flags = new Set(flagsOf(top));
    for (const sub of command.subs || []) {
      const help = helpOf(command, sub);
      if (help === null) return null;
      for (const f of flagsOf(help)) flags.add(f);
    }
    out[command.name] = [...flags].sort();
  }
  return out;
}

// ------------------------------------------------------------------ coverage

/**
 * The reference against the code, both ways. missing: what the code has and
 * the book does not; stale: what the book documents and the code no longer
 * has. skipped says why a part could not be checked (no python3, say).
 */
export function coverage(chapters = readBook(), { flags = commandFlags() } = {}) {
  const missing = [];
  const stale = [];
  const skipped = [];
  const ref = chapters.filter((c) => referenceFiles().includes(c.file)).map((c) => c.text).join('\n');
  const marks = indexMarks(chapters);
  const indexed = new Set(marks.map((m) => m.levels[0]));

  // The Syntax panel, row by row, written as it is there.
  const inCode = (s) => ref.includes(`\`${s}\``) || codeBlocks(chapters.filter((c) => referenceFiles().includes(c.file))).some((b) => b.text.split('\n').includes(s));
  for (const snippet of referenceSnippets()) {
    if (!inCode(snippet)) missing.push(`Syntax panel row \`${snippet}\` is not in the reference, written as it is there`);
  }
  // Every kind, key and #~ line the editor completes, in the index.
  const words = completedWords();
  for (const k of words.kinds) if (!indexed.has(k)) missing.push(`line kind \`${k}\` has no index entry`);
  for (const k of words.keys) if (!indexed.has(k)) missing.push(`key \`${k}\` has no index entry`);
  for (const k of words.details) if (!indexed.has(k)) missing.push(`\`${k}\` lines have no index entry`);

  // And the other way: a key the Keys chapter documents is one the editor completes.
  const keysChapter = chapters.find((c) => c.file === KEYS_CHAPTER);
  if (keysChapter) {
    const known = new Set(words.keys);
    for (const { line, n } of proseLines(keysChapter.text)) {
      const m = /^## `([\w]+=)`(.*)$/.exec(line);
      if (!m) continue;
      if (/\.other-tools/.test(m[2])) continue;
      if (!known.has(m[1])) stale.push(`${KEYS_CHAPTER}:${n}: \`${m[1]}\` is documented as a key, and the editor completes no such key`);
    }
  } else missing.push(`${KEYS_CHAPTER} is not in the book`);

  // Every flag of every command, in its chapter and in the index under it.
  if (!flags) skipped.push('the commands\' flags (python3 or node is not here)');
  else {
    const cmdChapter = chapters.find((c) => c.file === COMMANDS_CHAPTER);
    const sections = {};
    if (cmdChapter) {
      for (const part of cmdChapter.text.split(/^## /m).slice(1)) {
        const name = (/^`?(dc\w+)/.exec(part) || [])[1];
        if (name) sections[name] = (sections[name] || '') + part;
      }
    }
    for (const [name, list] of Object.entries(flags)) {
      const text = sections[name];
      if (!text) { missing.push(`command \`${name}\` has no section in ${COMMANDS_CHAPTER}`); continue; }
      for (const flag of list) {
        if (!new RegExp(`\`${flag.replace(/[-]/g, '\\-')}(?![\\w-])`).test(text)) missing.push(`\`${name} ${flag}\` is not in ${COMMANDS_CHAPTER}`);
        if (!marks.some((m) => m.levels[0] === name && m.levels.includes(flag))) missing.push(`\`${name} ${flag}\` has no index entry under ${name}`);
      }
    }
    // And the other way: a flag indexed under a command is one it has.
    for (const m of marks) {
      if (!flags[m.levels[0]] || m.levels.length < 2) continue;
      const flag = m.levels[m.levels.length - 1];
      if (/^-/.test(flag) && !flags[m.levels[0]].includes(flag)) stale.push(`${m.file}:${m.line}: \`${m.levels[0]} ${flag}\` is indexed, and ${m.levels[0]} --help has no such flag`);
    }
  }
  return { missing, stale, skipped };
}

// ------------------------------------------------------------------ from the command line

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const strict = process.argv.includes('--strict');
  const chapters = readBook();
  const { missing, stale, skipped } = coverage(chapters);
  const own = [...exampleProblems(chapters), ...linkProblems(chapters), ...(await figureProblems(chapters))];
  for (const p of own) console.log(`  book: ${p}`);
  for (const p of missing) console.log(`  missing: ${p}`);
  for (const p of stale) console.log(`  stale: ${p}`);
  for (const p of skipped) console.log(`  not checked: ${p}`);
  console.log(`book coverage: ${missing.length} missing, ${stale.length} stale, ${own.length} other problems`
    + `${skipped.length ? `, ${skipped.length} not checked` : ''}`);
  process.exit(own.length || (strict && (missing.length || stale.length || skipped.length)) ? 1 : 0);
}

