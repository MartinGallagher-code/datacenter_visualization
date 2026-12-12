// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The book, built: node book/build.mjs OUT [options]
//
// From the chapters in book/, the pictures the viewer in this checkout takes
// and the facts in book/book.json, it writes the three files Lulu takes:
//
//   OUT/interior.pdf   the paperback's pages, at the trim, with Lulu's
//                      gutter for the page count it comes to
//   OUT/cover.pdf      back, spine and front in one piece, its spine from
//                      that page count by Lulu's formula
//   OUT/book.epub      the eBook: EPUB 3, a linked index
//
// and beside them OUT/cover-front.png (the eBook's cover, for Lulu's eBook
// project), OUT/report.txt (what was built and checked) and, with --proofs,
// OUT/proofs/*.png (pages to look at). OUT/work/ is everything in between.
//
// It fails, and says why, if anything the book says is not so of the code
// in this checkout (book/coverage.mjs), or a file breaks one of Lulu's rules
// (book/check.mjs). The coverage of the reference -- every key, Syntax panel
// row and flag in it and in the index -- is reported on an ordinary build and
// enforced by --edition, the build of an edition to publish (book/README.md,
// "One edition at a time").
//
// Options:
//   --edition            an edition to publish: the reference must cover
//                        everything, and EPUBCheck must run
//   --figures DIR        use pictures book/figures.mjs took earlier
//   --stub-figures       grey stand-ins, no browser: for working on the text
//   --no-epubcheck       build without EPUBCheck (never with --edition)
//   --proofs             also render pages to OUT/proofs/ to look at
//
// Needs: Node, Pandoc 3, LuaLaTeX (TeX Live) with makeindex, poppler
// (pdfinfo, pdffonts, pdfimages, pdftotext, pdftoppm), the fonts named in
// book/tex/, Playwright with Chromium for the pictures, and Java with
// EPUBCheck 5 ($EPUBCHECK, a .jar or a command). book/README.md says how to
// get them; .github/workflows/book.yml installs them on a runner.

import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { bookFiles, BOOK, coverage, exampleProblems, figureProblems, linkProblems, readBook } from './coverage.mjs';
import { checkCover, checkEpub, checkInterior, coverSize, ean13, findEpubcheck, INNER_SLACK, insideMargin, isbnDigits, isbnProblems } from './check.mjs';
import { takeFigures } from './figures.mjs';
import { ramp } from '../js/palette.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const { VERSION } = await import(pathToFileURL(join(root, 'js/version.js')).href);

/** Pandoc's Markdown, as the chapters are written (book/README.md, "Writing"). */
export const FROM = [
  'markdown',
  '+lists_without_preceding_blankline', '+gfm_auto_identifiers',
  '-tex_math_dollars', '-raw_tex', '-superscript', '-subscript', '-citations',
  '-yaml_metadata_block', '-pandoc_title_block', '-line_blocks', '-smart',
].join('');

// ------------------------------------------------------------------ small things

/** The Inter files tex/interior.latex and tex/cover.latex load, from the folder LuaTeX runs in. */
export const INTER = [
  'Inter-Regular.otf', 'Inter-Bold.otf', 'Inter-Italic.otf', 'Inter-BoldItalic.otf',
  'Inter-Medium.otf', 'Inter-SemiBold.otf', 'Inter-SemiBoldItalic.otf',
  'InterDisplay-Bold.otf', 'InterDisplay-Light.otf',
];

function need(cmd, args = ['--version']) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.error) throw new Error(`${cmd} is not installed: book/README.md says what the build needs`);
  return `${r.stdout}${r.stderr}`.split('\n')[0].trim();
}

function run(cmd, args, { cwd = root, env = {}, quiet = false } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw new Error(`${cmd}: ${r.error.message}`);
  if (r.status !== 0) {
    const out = `${r.stdout || ''}\n${r.stderr || ''}`.trim().split('\n').slice(-30).join('\n');
    throw new Error(`${cmd} ${args.slice(0, 3).join(' ')} ... exited ${r.status}${quiet ? '' : `:\n${out}`}`);
  }
  return r.stdout;
}

function commitOf() {
  try {
    const [hash, date] = execFileSync('git', ['-C', root, 'log', '-1', '--format=%h %cs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split(' ');
    if (hash) return { hash, date };
  } catch { /* not a checkout */ }
  return { hash: 'unknown', date: new Date().toISOString().slice(0, 10) };
}

const fmt = (n) => n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');

// ------------------------------------------------------------------ the print edition

/** A LuaLaTeX run, its log read for what Pandoc and the template cannot see. */
function latex(work, name) {
  run('lualatex', ['-interaction=nonstopmode', '-halt-on-error', '-file-line-error', `${name}.tex`], { cwd: work });
  return readFileSync(join(work, `${name}.log`), 'utf8');
}

function logProblems(log) {
  const problems = [];
  const undefinedRefs = [...new Set([...log.matchAll(/Reference `([^']+)' on page \d+ undefined/g)].map((m) => m[1]))];
  if (undefinedRefs.length) problems.push(`links to no anchor in print: ${undefinedRefs.slice(0, 12).join(', ')}`);
  const missing = [...new Set([...log.matchAll(/Missing character: There is no (.+?) \((U\+[0-9A-F]+)\) in font ([^!]+)!/g)].map((m) => `${m[1]} ${m[2]} (${m[3].trim()})`))];
  if (missing.length) problems.push(`characters no font here has: ${missing.slice(0, 12).join('; ')}`);
  return problems;
}

/** The overfull lines worth knowing about: more than `limit` points past the margin. */
function overfull(log, limit = 4) {
  return [...log.matchAll(/Overfull \\hbox \(([\d.]+)pt too wide\)[^\n]*lines? (\d+)/g)]
    .filter((m) => Number(m[1]) > limit).map((m) => `${m[1]}pt at line ${m[2]} of interior.tex`);
}

/**
 * What the inside margin is set wider than Lulu's least, in inches: a
 * sixteenth, so that the punctuation microtype hangs past the end of a line
 * (a full stop, a comma, a dash, by a few points) is still outside Lulu's
 * margin. check.mjs measures against Lulu's own figure.
 */
/**
 * The .idx as LaTeX wrote it, with the space after a control word taken out
 * where a brace or another control word follows. An index mark inside a
 * table cell or a heading is written out after TeX has read it, as
 * `\\texttt  {stream=}`; one in running text as it was typed,
 * `\\texttt{stream=}`. makeindex compares entries as strings, so the two
 * would be listed apart (DV-051).
 */
export function tidyIndex(text) {
  return text.replace(/(\\[A-Za-z]+) +(?=[{\\])/g, '$1');
}

/** The entries an .ind lists twice in a row at one level: the same words under two sort keys. */
export function indexTwice(ind) {
  const twice = [];
  const last = {};
  for (const line of ind.split('\n')) {
    const m = /^\s*\\(item|subitem|subsubitem) (.*?), \\hyperpage/.exec(line) || /^\s*\\(item|subitem|subsubitem) (.*)$/.exec(line);
    if (!m) { if (/\\indexspace/.test(line)) for (const k of Object.keys(last)) delete last[k]; continue; }
    const level = m[1];
    const words = tidyIndex(m[2]).trim();
    if (last[level] === words) twice.push(words);
    last[level] = words;
    if (level === 'item') { delete last.subitem; delete last.subsubitem; }
    if (level === 'subitem') delete last.subsubitem;
  }
  return twice;
}

export { INNER_SLACK };

function printEdition({ work, figures, meta, files, log }) {
  const [tw, th] = BOOK.print.trim;
  const m = BOOK.print.margins;
  let pages = 380;              // a first guess, so the first run is near
  let inner = insideMargin(pages) + INNER_SLACK;
  let texLog = '';
  for (let pass = 1; pass <= 4; pass++) {
    const textwidth = tw - inner - m.outer;
    run('pandoc', [
      `--from=${FROM}`, '--to=latex', '--top-level-division=part', '--no-highlight',
      `--template=${join(here, 'tex/interior.latex')}`,
      `--lua-filter=${join(here, 'filters/book.lua')}`,
      `--metadata-file=${join(work, 'meta.json')}`,
      '-V', `trim-width=${tw}`, '-V', `trim-height=${th}`,
      '-V', `margin-inner=${fmt(inner)}`, '-V', `margin-outer=${m.outer}`,
      '-V', `margin-top=${m.top}`, '-V', `margin-bottom=${m.bottom}`,
      '-o', join(work, 'interior.tex'), ...files,
    ], { cwd: here, env: { BOOK_FIGURES: figures, BOOK_INDEX_OUT: join(work, 'index-print.json'), BOOK_TEXTWIDTH_IN: textwidth.toFixed(3) } });
    copyFileSync(join(here, 'tex/book.ist'), join(work, 'book.ist'));
    latex(work, 'interior');
    latex(work, 'interior');
    const idx = join(work, 'interior.idx');
    writeFileSync(idx, tidyIndex(readFileSync(idx, 'utf8')));
    run('makeindex', ['-q', '-s', 'book.ist', 'interior.idx'], { cwd: work });
    const twice = indexTwice(readFileSync(join(work, 'interior.ind'), 'utf8'));
    if (twice.length) throw new Error(`interior.ind: listed twice, under two sort keys: ${twice.join(', ')}`);
    latex(work, 'interior');
    texLog = latex(work, 'interior');
    const counted = Number((/Output written on interior\.pdf \((\d+) pages/.exec(texLog) || [])[1]);
    if (!counted) throw new Error('interior.pdf: LuaLaTeX wrote no pages');
    const want = insideMargin(counted) + INNER_SLACK;
    log(`  print: pass ${pass}: ${counted} pages with a ${fmt(inner)} in inside margin (Lulu's least for ${counted}: ${fmt(insideMargin(counted))} in)`);
    pages = counted;
    if (Math.abs(want - inner) < 1e-9) return { pages, inner, texLog };
    inner = want;
  }
  throw new Error(`the page count does not settle: ${pages} pages, and the inside margin keeps moving it across a step of Lulu's table`);
}

// ------------------------------------------------------------------ the cover

/** Text for the cover's LaTeX: its specials escaped, and `code` set in the mono face. */
export function coverText(text) {
  const esc = String(text)
    .replace(/\\/g, '\u0000')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/\u0000/g, '\\textbackslash{}');
  return esc.replace(/`([^`]+)`/g, '\\covercode{$1}');
}

/**
 * The key to the front picture's colours: the test the picture's overlay
 * shows, read from its results file's !test line, and the ramp the viewer
 * paints it in (js/results.js picks it the same way).
 */
export function coverKey({ results, test }) {
  const line = readFileSync(join(root, results), 'utf8').split('\n')
    .find((l) => l.startsWith('!test') && l.split('\t')[1] === test);
  if (!line) throw new Error(`book.json: cover key: ${results} has no !test ${test}`);
  const meta = Object.fromEntries([...line.matchAll(/(\w+)=("([^"]*)"|\S+)/g)].map((m) => [m[1], m[3] ?? m[2]]));
  const palette = meta.palette || (meta.higher ? 'health' : 'viridis');
  const flip = meta.higher === 'good';
  const unit = meta.unit === 'C' ? '°C' : meta.unit || '';
  return { label: meta.label || test, unit, min: meta.min, max: meta.max, palette, flip };
}

/** What book/tex/cover.latex's @@...@@ are filled with, for a book of `pages` pages. */
export function coverFields(pages, meta) {
  const size = coverSize(pages);
  const [tw, th] = BOOK.print.trim;
  const words = BOOK.cover;
  const key = coverKey(words.key);
  const keyColours = [0, 1, 2, 3, 4, 5].map((i) => {
    const t = key.flip ? 1 - i / 5 : i / 5;
    const [r, g, b] = ramp(key.palette, t).match(/\d+/g).map(Number);
    return `\\definecolor{key${i}}{RGB}{${r},${g},${b}}`;
  }).join('\n');
  const fill = {
    'cover-width': fmt(size.width),
    'cover-height': fmt(size.height),
    'trim-width': fmt(tw),
    'trim-height': fmt(th),
    bleed: fmt(BOOK.print.bleed),
    spine: fmt(size.spine),
    'spine-text': pages >= BOOK.print.spine.textFrom ? '1' : '0',
    title: coverText(meta.title),
    'title-lines': words['title-lines'].map(coverText).join('\\\\'),
    kicker: coverText(words.kicker),
    tagline: coverText(words.tagline),
    notes: words.notes.map((n, i) => `\\hangindent=0.27in\\hangafter=1\\noindent\\makebox[0.27in][l]{\\balloon{${i + 1}}}${coverText(n)}\\par`).join('\n'),
    'key-colours': keyColours,
    'key-label': coverText(`${key.label}${key.unit ? `, ${key.unit}` : ''}`),
    'key-min': coverText(key.min),
    'key-max': coverText(key.max),
    author: coverText(meta.author),
    edition: coverText(meta.edition),
    version: coverText(VERSION),
    category: coverText(words.category),
    headline: coverText(words.headline),
    blurb: BOOK.blurb.map(coverText).join('\\par\n'),
    'detail-caption': coverText(words.detail),
    imprint: coverText(meta.imprint),
    barcode: barcodeTikz(meta.isbnPrint),
    'licence-line': coverText('Text: CC BY-SA 4.0. The viewer: GPL-3.0-or-later, free software.'),
    source: coverText(words.source),
    // Relative to the work directory LuaLaTeX runs in, so a space in OUT is no matter.
    art: 'figures/print/cover-art.png',
    detail: 'figures/print/cover-detail.png',
  };
  return fill;
}

/** What is wrong with book.json's ISBNs: each a good ISBN-13 once given, and the two not the same. */
export function isbnFaults(isbn) {
  const faults = [];
  for (const which of ['print', 'ebook']) if (isbn[which]) faults.push(...isbnProblems(isbn[which]).map((p) => `isbn.${which}: ${p}`));
  if (isbn.print && isbnDigits(isbn.print) === isbnDigits(isbn.ebook)) faults.push('isbn.print and isbn.ebook are the same, and the paperback and the eBook each take their own');
  return faults;
}

/**
 * The paperback's ISBN barcode, as TikZ, inside the 2.5 x 1.7 in white box
 * book/tex/cover.latex leaves on the back (lower left corner \bcx, \bcy):
 * an EAN-13 symbol at its nominal size (0.33 mm a module), the ISBN over it
 * and the digits under it, black on white with 0.25 in of white all round, as
 * Lulu asks for an uploaded cover. Nothing when there is no ISBN yet: the box
 * stays white.
 */
export function barcodeTikz(isbn) {
  if (!isbn) return '';
  const modules = ean13(isbn);
  const digits = isbnDigits(isbn);
  const m = 0.013;                                  // a module, in inches
  const x0 = (2.0 - 113 * m) / 2 + 11 * m;          // 11 modules of quiet zone before, 7 after
  const [bars, guards, top] = [0.2, 0.135, 1.0];    // where the bars and the guards end, and the bars' top
  const n = (v) => v.toFixed(4);
  const out = ['\\begin{scope}[shift={(\\bcx + 0.25, \\bcy + 0.25)}]'];
  for (const run of modules.matchAll(/1+/g)) {
    const a = run.index;
    const guard = a < 3 || (a >= 45 && a < 50) || a >= 92;
    out.push(`  \\fill[black] (${n(x0 + a * m)}, ${n(guard ? guards : bars)}) rectangle (${n(x0 + (a + run[0].length) * m)}, ${n(top)});`);
  }
  const digit = (x, d) => `  \\node[anchor=base, inner sep=0pt, text=black, font=\\covermono\\fontsize{8}{8}\\selectfont] at (${n(x)}, 0.06) {${d}};`;
  out.push(digit(x0 - 4 * m, digits[0]));
  for (let i = 0; i < 6; i++) out.push(digit(x0 + (3 + 7 * i + 3.5) * m, digits[1 + i]));
  for (let i = 0; i < 6; i++) out.push(digit(x0 + (50 + 7 * i + 3.5) * m, digits[7 + i]));
  out.push(`  \\node[anchor=base, inner sep=0pt, text=black, font=\\covermono\\fontsize{8}{8}\\selectfont] at (1.0, 1.06) {ISBN ${coverText(isbn)}};`);
  out.push('\\end{scope}');
  return out.join('\n');
}

/** Every @@field@@ the cover's template names. */
export const coverTemplate = () => readFileSync(join(here, 'tex/cover.latex'), 'utf8');

/** The cover's LaTeX: book/tex/cover.latex with its @@...@@ filled in. */
export function coverEdition({ work, meta, pages, log }) {
  const size = coverSize(pages);
  const fill = coverFields(pages, meta);
  let tex = coverTemplate();
  tex = tex.replace(/@@([a-z-]+)@@/g, (all, k) => {
    if (!(k in fill)) throw new Error(`cover.latex: ${all} is not a field`);
    return fill[k];
  });
  writeFileSync(join(work, 'cover.tex'), tex);
  const coverLog = latex(work, 'cover');
  const problems = logProblems(coverLog);
  if (problems.length) throw new Error(`cover.pdf: ${problems.join('; ')}`);
  log(`  cover: ${fmt(size.width)} x ${fmt(size.height)} in, spine ${fmt(size.spine)} in for ${pages} pages${fill['spine-text'] === '1' ? ', lettered' : ', too thin to letter'}`);
  return size;
}

// ------------------------------------------------------------------ the eBook

function ebookEdition({ work, figures, meta, files, log }) {
  const isbn = meta['isbn-ebook-plain'];
  const copyright = [
    '# Copyright {.unnumbered .unlisted}',
    '',
    '::: {.copyright-page}',
    `**${meta.title}: ${meta.subtitle}**`,
    '',
    `${meta.edition}, describing version ${VERSION} of the Datacenter Layout Viewer.`,
    '',
    `Copyright © ${meta.year} ${meta.author}.`,
    '',
    'This book is licensed under the Creative Commons Attribution-ShareAlike 4.0 International licence (CC BY-SA 4.0): '
      + 'you may copy, share and adapt it, for any purpose, provided you credit the author and share what you make under the same licence. '
      + 'The licence: <https://creativecommons.org/licenses/by-sa/4.0/>.',
    '',
    'The Datacenter Layout Viewer is free software, licensed under the GNU General Public License, version 3 or later. '
      + 'Its source, and this book\'s, is at <https://github.com/MartinGallagher-code/datacenter_visualization>.',
    '',
    'Product and company names mentioned in this book are the trademarks of their owners, used only to describe what they are.',
    '',
    meta['ai-note'],
    '',
    `ISBN ${isbn || meta.isbnPlaceholder} (eBook)`,
    '',
    meta.imprint,
    '',
    `Built from commit ${meta.commit} on ${meta.date}.`,
    ':::',
    '',
  ].join('\n');
  writeFileSync(join(work, 'copyright.md'), copyright);
  const epubMeta = {
    ...meta,
    lang: 'en-US',
    rights: `Copyright © ${meta.year} ${meta.author}. Licensed under CC BY-SA 4.0.`,
    identifier: isbn ? [{ scheme: 'ISBN-13', text: isbn }] : [{ scheme: 'UUID', text: meta.uuid }],
    publisher: meta.publisher || meta.author,
    description: meta.blurb,
    'cover-image': join(work, 'cover-front.png'),
  };
  writeFileSync(join(work, 'meta-epub.json'), JSON.stringify(epubMeta, null, 2));
  const [first, ...rest] = files;
  run('pandoc', [
    `--from=${FROM}`, '--to=epub3', '--top-level-division=part', '--split-level=2',
    '--toc', '--toc-depth=2', '--no-highlight',
    `--lua-filter=${join(here, 'filters/book.lua')}`,
    `--metadata-file=${join(work, 'meta-epub.json')}`,
    `--epub-cover-image=${join(work, 'cover-front.png')}`,
    `--css=${join(here, 'epub/book.css')}`,
    '-o', join(work, 'book.epub'),
    join(work, 'copyright.md'), first, ...rest,
  ], { cwd: here, env: { BOOK_FIGURES: figures, BOOK_INDEX_OUT: join(work, 'index-epub.json'), SOURCE_DATE_EPOCH: String(meta.epoch) } });
  log('  epub: book.epub written');
}

// ------------------------------------------------------------------ building

export async function buildBook({ out, edition = false, figuresDir = null, stub = false, epubcheck = true, proofs = false, log = console.log }) {
  if (!out) throw new Error('no OUT directory');
  out = resolve(out);
  if (out === root || root.startsWith(`${out}/`)) throw new Error(`${out} holds the repository: give a directory of its own`);
  if (edition && stub) throw new Error('an edition is built with the real pictures, not --stub-figures');
  if (edition && !epubcheck) throw new Error('an edition is checked with EPUBCheck: leave out --no-epubcheck');
  const isbnWrong = isbnFaults(BOOK.isbn);
  if (isbnWrong.length) throw new Error(`book.json: ${isbnWrong.join('; ')}`);

  // What it needs, before anything takes time.
  const tools = {
    pandoc: need('pandoc'), lualatex: need('lualatex'), makeindex: need('makeindex', ['-q', '/dev/null']),
    pdfinfo: need('pdfinfo', ['-v']), pdftoppm: need('pdftoppm', ['-v']),
  };
  need('pdffonts', ['-v']); need('pdfimages', ['-v']); need('pdftotext', ['-v']); need('python3');
  if (!/^pandoc 3\./.test(tools.pandoc)) throw new Error(`${tools.pandoc}: the build is written for Pandoc 3`);
  const checker = epubcheck ? findEpubcheck() : null;
  if (epubcheck && !checker) throw new Error('EPUBCheck is not here: set EPUBCHECK to its .jar (book/README.md), or pass --no-epubcheck to build without it');

  // The book against the code.
  const chapters = readBook();
  const own = [...exampleProblems(chapters), ...linkProblems(chapters), ...(await figureProblems(chapters))];
  if (own.length) throw new Error(`the book's source has problems:\n  ${own.join('\n  ')}`);
  const cover = coverage(chapters);
  const gaps = [...cover.missing, ...cover.stale.map((s) => `stale: ${s}`), ...cover.skipped.map((s) => `not checked: ${s}`)];
  if (gaps.length) {
    if (edition) throw new Error(`an edition must cover the code it describes, and the reference does not:\n  ${gaps.join('\n  ')}`);
    log(`  coverage: ${gaps.length} gap(s), enforced only for an edition:\n    ${gaps.slice(0, 15).join('\n    ')}${gaps.length > 15 ? '\n    ...' : ''}`);
  } else log('  coverage: every key, Syntax panel row and flag is in the reference and the index');

  rmSync(out, { recursive: true, force: true });
  const work = join(out, 'work');
  mkdirSync(work, { recursive: true });
  // Inter with its em made 1000 units, where the templates load it (Path=./):
  // LuaTeX writes Inter's own 2048-unit em at a scaled size, which Lulu's
  // file review reads as text under 5 pt (book/upem.py).
  run('python3', [join(here, 'upem.py'), work, ...INTER]);
  log(`  fonts: ${INTER.length} Inter files with a 1000-unit em`);

  // The pictures.
  const { hash, date } = commitOf();
  const figures = join(work, 'figures');
  if (figuresDir) cpSync(resolve(figuresDir), figures, { recursive: true });
  else await takeFigures(figures, { stub, log, date });

  // What the template and the copyright pages say.
  const placeholder = BOOK.isbn.placeholder;
  const meta = {
    title: BOOK.title, subtitle: BOOK.subtitle, author: BOOK.author, edition: BOOK.edition, year: String(BOOK.year),
    imprint: BOOK.imprint, publisher: BOOK.publisher, 'ai-note': BOOK['ai-note'], blurb: BOOK.blurb.join(' '),
    version: VERSION, commit: hash, date,
    'isbn-print': BOOK.isbn.print || placeholder,
    isbnPrint: BOOK.isbn.print,
    'isbn-ebook-plain': (BOOK.isbn.ebook || '').replace(/[^\dX]/gi, ''),
    isbnPlaceholder: placeholder,
    uuid: BOOK.uuid,
    epoch: Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 1000),
  };
  writeFileSync(join(work, 'meta.json'), JSON.stringify(meta, null, 2));
  const files = bookFiles().map((f) => join(here, f));

  // Print first: the cover's spine waits on its page count.
  const print = printEdition({ work, figures, meta, files, log });
  const problems = logProblems(print.texLog);
  const wide = overfull(print.texLog);
  const size = coverEdition({ work, meta, pages: print.pages, log });

  // The eBook's cover is the front of the paperback's, its trim and nothing past it.
  const dpi = 1800 / BOOK.print.trim[0];
  const [tw, th] = BOOK.print.trim;
  run('pdftoppm', ['-png', '-singlefile', '-r', String(dpi),
    '-x', String(Math.round((BOOK.print.bleed + tw + size.spine) * dpi)), '-y', String(Math.round(BOOK.print.bleed * dpi)),
    '-W', String(Math.round(tw * dpi)), '-H', String(Math.round(th * dpi)),
    join(work, 'cover.pdf'), join(work, 'cover-front')]);
  ebookEdition({ work, figures, meta, files, log });

  for (const f of ['interior.pdf', 'cover.pdf', 'book.epub']) copyFileSync(join(work, f), join(out, f));
  copyFileSync(join(work, 'cover-front.png'), join(out, 'cover-front.png'));

  // The index has the same entries in both.
  const printIx = JSON.parse(readFileSync(join(work, 'index-print.json'), 'utf8'));
  const epubIx = JSON.parse(readFileSync(join(work, 'index-epub.json'), 'utf8'));
  const onlyPrint = printIx.filter((k) => !epubIx.includes(k));
  const onlyEpub = epubIx.filter((k) => !printIx.includes(k));
  if (onlyPrint.length || onlyEpub.length) problems.push(`the two indexes differ: only in print ${onlyPrint.slice(0, 5).join(', ')}; only in the EPUB ${onlyEpub.slice(0, 5).join(', ')}`);

  // Lulu's rules.
  const interior = checkInterior(join(out, 'interior.pdf'), { inner: print.inner });
  problems.push(...interior.problems);
  problems.push(...checkCover(join(out, 'cover.pdf'), print.pages, { isbn: BOOK.isbn.print }).problems);
  const ebook = checkEpub(join(out, 'book.epub'), { isbn: BOOK.isbn.ebook, placeholder, epubcheck: checker });
  problems.push(...ebook.problems);

  if (proofs) {
    const dir = join(out, 'proofs');
    mkdirSync(dir, { recursive: true });
    run('pdftoppm', ['-png', '-r', '60', '-singlefile', join(out, 'cover.pdf'), join(dir, 'cover')]);
    const pick = [1, 2, 5, Math.round(print.pages * 0.2), Math.round(print.pages * 0.5), Math.round(print.pages * 0.8), print.pages - 2];
    for (const p of [...new Set(pick)].filter((p) => p >= 1 && p <= print.pages)) {
      run('pdftoppm', ['-png', '-r', '90', '-f', String(p), '-l', String(p), '-singlefile', join(out, 'interior.pdf'), join(dir, `page-${String(p).padStart(3, '0')}`)]);
    }
    log(`  proofs: ${dir}`);
  }

  const report = [
    `${BOOK.title}: ${BOOK.subtitle} -- ${BOOK.edition}, version ${VERSION}, commit ${hash} (${date})`,
    `interior.pdf  ${print.pages} pages, ${BOOK.print.trim.join(' x ')} in (${BOOK.print.size}), inside margin ${fmt(print.inner)} in`,
    `cover.pdf     ${fmt(size.width)} x ${fmt(size.height)} in, spine ${fmt(size.spine)} in (${print.pages} / ${BOOK.print.spine.pagesPerInch} + ${BOOK.print.spine.plus})`,
    `book.epub     ${ebook.files} files, EPUBCheck ${ebook.checked ? 'run' : 'not run'}`,
    `isbn          ${BOOK.isbn.print || placeholder} (paperback, and its barcode${BOOK.isbn.print ? '' : ' left white'}), ${BOOK.isbn.ebook || placeholder} (eBook)`,
    `index         ${printIx.length} entries, the same in both`,
    `coverage      ${gaps.length ? `${gaps.length} gap(s)` : 'complete'}${edition ? ' (edition)' : ''}`,
    `overfull      ${wide.length} line(s) more than 4pt past the margin`,
    `tools         ${tools.pandoc}; ${tools.lualatex}`,
    ...(problems.length ? ['', 'PROBLEMS', ...problems.map((p) => `  ${p}`)] : []),
    ...(wide.length ? ['', 'Overfull lines', ...wide.slice(0, 40).map((w) => `  ${w}`)] : []),
  ].join('\n');
  writeFileSync(join(out, 'report.txt'), `${report}\n`);
  log(report.split('\n').map((l) => `  ${l}`).join('\n'));
  if (problems.length) throw new Error(`the book was built, and does not pass:\n  ${problems.join('\n  ')}`);
  return { out, pages: print.pages, inner: print.inner, spine: size.spine, index: printIx.length, gaps: gaps.length };
}

// ------------------------------------------------------------------ from the command line

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const usage = 'usage: node book/build.mjs OUT [--edition] [--figures DIR | --stub-figures] [--no-epubcheck] [--proofs]\n\n'
    + 'Build the book into OUT: interior.pdf, cover.pdf and book.epub (see the top of this file).';
  const opts = { out: null, edition: false, figuresDir: null, stub: false, epubcheck: true, proofs: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--edition') opts.edition = true;
    else if (a === '--figures') opts.figuresDir = args[++i];
    else if (a === '--stub-figures') opts.stub = true;
    else if (a === '--no-epubcheck') opts.epubcheck = false;
    else if (a === '--proofs') opts.proofs = true;
    else if (a === '-h' || a === '--help') { console.log(usage); process.exit(0); }
    else if (!a.startsWith('-') && !opts.out) opts.out = a;
    else { console.error(`build.mjs: ${a}: not understood\n${usage}`); process.exit(2); }
  }
  if (!opts.out || (opts.stub && opts.figuresDir)) { console.error(usage); process.exit(2); }
  try {
    const t = performance.now();
    await buildBook(opts);
    console.log(`  book: built in ${((performance.now() - t) / 1000).toFixed(0)} s`);
  } catch (err) {
    console.error(`build.mjs: ${err.message}`);
    process.exit(1);
  }
}

