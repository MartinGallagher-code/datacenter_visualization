// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The three files, checked against Lulu's rules:
//   node book/check.mjs DIR      (DIR holds interior.pdf, cover.pdf, book.epub)
//
// book/build.mjs runs these on every build and fails on any problem; this is
// the same check for files built earlier, or handed back from somewhere else.
// The rules and where they come from are in book/README.md ("Lulu's rules").
//
//   interior.pdf   the trim size, 32 to 800 pages, every font embedded, no
//                  picture under 300 DPI or over 600 PPI as placed, no line
//                  thinner than 0.14 pt, no text set under 5 pt as Lulu reads
//                  it, no picture placed as a PDF page
//                  (whose lines and lettering are scaled where this cannot
//                  see), no word within the 0.5 in safety margin, none
//                  within Lulu's gutter for the page count on the spine side,
//                  and no section number in the contents run into its title
//   cover.pdf      back, spine and front with 0.125 in of bleed all round,
//                  the spine as Lulu's formula gives it for that page count,
//                  every font embedded, no text set under 5 pt as Lulu reads
//                  it, and once book.json has the
//                  paperback's ISBN, that ISBN over the barcode on the back
//   book.epub      EPUBCheck (when it is here), and what Lulu's eBook
//                  distribution refuses: scripts or forms, links to shops, a
//                  picture over 5.6 million pixels, no NCX, no copyright page
//                  with the eBook's ISBN
//
// Needs poppler's pdfinfo, pdffonts, pdfimages and pdftotext.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateRawSync, inflateSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
export const BOOK = JSON.parse(readFileSync(join(here, 'book.json'), 'utf8'));
const PT = 72;   // points to an inch

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, ...opts });
  if (r.error) throw new Error(`${cmd} is not installed (${r.error.code})`);
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited ${r.status}: ${(r.stderr || '').trim().slice(0, 400)}`);
  return r.stdout;
}

// ------------------------------------------------------------------ Lulu's numbers

/** What Lulu's file review flags: a picture over 600 PPI as placed, a line under 0.14 pt, text under 5 pt. */
export const MOST_PPI = 600;
export const THINNEST_LINE = 0.14;
export const SMALLEST_TEXT = 5;
/** Inches the build adds to Lulu's inside margin (book/build.mjs). */
export const INNER_SLACK = 0.0625;

/** The inside margin Lulu asks for at this page count: the safety margin and the gutter. */
export function insideMargin(pages, print = BOOK.print) {
  for (const [most, gutter] of print.gutter) if (pages <= most) return print.safety + gutter;
  return print.safety + print.gutter[print.gutter.length - 1][1];
}

/** A paperback's spine, in inches: pages / 444 + 0.06. */
export function spineWidth(pages, print = BOOK.print) {
  return pages / print.spine.pagesPerInch + print.spine.plus;
}

/** The whole cover, flat: back, spine and front, with bleed round it. */
export function coverSize(pages, print = BOOK.print) {
  const [w, h] = print.trim;
  const spine = spineWidth(pages, print);
  return { width: 2 * w + spine + 2 * print.bleed, height: h + 2 * print.bleed, spine };
}

// ------------------------------------------------------------------ ISBNs and the barcode

/** An ISBN's digits, whatever hyphens or spaces it is written with. */
export const isbnDigits = (isbn) => String(isbn || '').replace(/[^\dX]/gi, '');

/** What is wrong with an ISBN-13, or nothing: thirteen digits, 978 or 979 first, and the check digit right. */
export function isbnProblems(isbn) {
  const d = isbnDigits(isbn);
  if (!/^\d{13}$/.test(d)) return [`ISBN ${isbn} is not thirteen digits`];
  if (!/^97[89]/.test(d)) return [`ISBN ${isbn} does not start 978 or 979`];
  const sum = [...d.slice(0, 12)].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0);
  const want = (10 - (sum % 10)) % 10;
  return Number(d[12]) === want ? [] : [`ISBN ${isbn} ends in ${d[12]}, and its check digit is ${want}`];
}

// EAN-13's digit sets (GS1 General Specifications): L or G for each digit of
// the left half, as the first digit picks, and R for the right half. R is L
// with bars and spaces swapped, and G is R backwards.
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_R = EAN_L.map((c) => c.replace(/./g, (b) => (b === '0' ? '1' : '0')));
const EAN_G = EAN_R.map((c) => [...c].reverse().join(''));
const EAN_FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/**
 * An EAN-13 symbol as its 95 modules, 1 for a bar: the start guard, the six
 * digits of the left half, the centre guard, the six of the right half and
 * the end guard. The first digit is not drawn; it picks the left half's sets.
 */
export function ean13(code) {
  const d = isbnDigits(code);
  if (!/^\d{13}$/.test(d)) throw new Error(`an EAN-13 barcode is thirteen digits, not ${code}`);
  const sets = EAN_FIRST[Number(d[0])];
  const left = [...d.slice(1, 7)].map((c, i) => (sets[i] === 'L' ? EAN_L : EAN_G)[Number(c)]).join('');
  const right = [...d.slice(7)].map((c) => EAN_R[Number(c)]).join('');
  return `101${left}01010${right}101`;
}

// ------------------------------------------------------------------ reading PDFs

export function pdfInfo(file) {
  const text = run('pdfinfo', [file]);
  const pages = Number((/^Pages:\s+(\d+)/m.exec(text) || [])[1]);
  const sizes = [];
  // Every page's size, not only the first's.
  const all = run('pdfinfo', ['-f', '1', '-l', String(pages), file]);
  for (const m of all.matchAll(/^Page\s+\d+ size:\s+([\d.]+) x ([\d.]+) pts/gm)) sizes.push([Number(m[1]), Number(m[2])]);
  return { pages, sizes };
}

export function fontsNotEmbedded(file) {
  const lines = run('pdffonts', [file]).split('\n').slice(2).filter((l) => l.trim());
  // name, type, encoding, emb, sub, uni, object, ID: emb is the fourth from the end but three.
  return lines.filter((l) => {
    const cols = l.trim().split(/\s+/);
    return cols[cols.length - 5] !== 'yes';
  }).map((l) => l.trim().split(/\s+/)[0]);
}

/** Every picture placed, with its page and its resolution as placed. */
export function pictures(file) {
  const lines = run('pdfimages', ['-list', file]).split('\n').slice(2).filter((l) => l.trim());
  return lines.map((l) => {
    const c = l.trim().split(/\s+/);
    return { page: Number(c[0]), type: c[2], width: Number(c[3]), height: Number(c[4]), xppi: Number(c[12]), yppi: Number(c[13]) };
  }).filter((p) => p.type === 'image');
}

/** What is wrong with the pictures as placed: under 300 DPI, or over Lulu's 600 PPI. */
export function pictureProblems(pics) {
  const problems = [];
  for (const p of pics) {
    const [lo, hi] = [Math.min(p.xppi, p.yppi), Math.max(p.xppi, p.yppi)];
    if (lo < 299) problems.push(`interior.pdf: page ${p.page}: a picture at ${lo} DPI as placed (300 is the least)`);
    else if (hi > MOST_PPI) problems.push(`interior.pdf: page ${p.page}: a picture at ${hi} PPI as placed (Lulu flags over ${MOST_PPI}: it makes the file larger and prints no better)`);
  }
  return problems;
}

/**
 * The PDF's drawing, read from its streams: every line width a page sets
 * (the w operator), and how many pictures are placed as PDF pages (Form
 * XObjects). LaTeX draws its rules unscaled, so a width read here is the
 * width printed. A placed PDF page is drawn at whatever scale it is placed,
 * so its lines and lettering can print far finer than its own file says:
 * the book's pictures are PNG, and a placed page is reported. And every size
 * text is set at (the Tf operator), which is what Lulu's file review reads
 * as the text's size: LuaTeX writes a CFF font whose em is not 1000 units at
 * a scaled size there (book/upem.py).
 */
export function drawing(buf) {
  const text = buf.toString('latin1');
  const widths = [];
  const sizes = [];
  let forms = 0;
  const at = /stream\r?\n/g;
  let m;
  while ((m = at.exec(text))) {
    const head = text.lastIndexOf('obj', m.index);
    if (head < 0) continue;
    const dict = text.slice(head, m.index);
    if (!dict.trimEnd().endsWith('>>')) continue;
    const start = m.index + m[0].length;
    const end = text.indexOf('endstream', start);
    if (end < 0) break;
    at.lastIndex = end;
    if (/\/Subtype\s*\/Form\b/.test(dict)) forms++;
    // Only page and form content: not pictures, fonts, colour profiles, metadata or object streams.
    if (/\/Subtype\s*\/(Image|Type1C|CIDFontType0C|OpenType|XML)\b|\/Length[123]\b|\/Type\s*\/(ObjStm|XRef|Metadata|EmbeddedFile)\b|\/N\s+\d/.test(dict)) continue;
    let data = buf.subarray(start, end);
    if (/\/FlateDecode\b/.test(dict)) {
      try { data = inflateSync(data); } catch { continue; }
    } else if (/\/Filter\b/.test(dict)) continue;
    const ops = data.toString('latin1');
    for (const w of ops.matchAll(/(?:^|[\s\]])(\d*\.?\d+)\s+w(?=\s)/g)) widths.push(Number(w[1]));
    for (const f of ops.matchAll(/\/[^\s/[\]()<>{}%]+\s+(\d*\.?\d+)\s+Tf(?=\s)/g)) sizes.push(Number(f[1]));
  }
  return { widths, forms, sizes };
}

/** Text Lulu's file review reads as under 5 pt, in the file named: its size as the PDF sets it. */
export function textProblems(sizes, file) {
  const small = sizes.filter((s) => s < SMALLEST_TEXT);
  if (!small.length) return [];
  return [`${file}: ${small.length} run(s) of text set as small as ${Math.min(...small)} pt (Lulu's file review flags text under ${SMALLEST_TEXT} pt: a CFF font whose em is not 1000 units is written at a scaled size, book/upem.py)`];
}

/** What is wrong with the drawing: a line under 0.14 pt, a picture placed as a PDF page. */
export function drawingProblems({ widths, forms }) {
  const problems = [];
  const thin = widths.filter((w) => w < THINNEST_LINE);
  if (thin.length) problems.push(`interior.pdf: ${thin.length} line(s) as thin as ${Math.min(...thin)} pt (Lulu flags under ${THINNEST_LINE} pt: they may print faintly or not at all)`);
  if (forms) problems.push(`interior.pdf: ${forms} picture(s) placed as a PDF page, whose lines and lettering print at the scale it is placed: give it as a PNG`);
  return problems;
}

/** Every word on every page, with its box in points from the top left. */
export function words(file) {
  const html = run('pdftotext', ['-bbox', file, '-']);
  const pages = [];
  for (const page of html.split('<page ').slice(1)) {
    const w = Number((/width="([\d.]+)"/.exec(page) || [])[1]);
    const h = Number((/height="([\d.]+)"/.exec(page) || [])[1]);
    const list = [...page.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
      .map((m) => ({ x0: Number(m[1]), y0: Number(m[2]), x1: Number(m[3]), y1: Number(m[4]), text: m[5] }));
    pages.push({ width: w, height: h, words: list });
  }
  return pages;
}

/**
 * A section number in the contents run into its title ("25.10buffer="),
 * as pdftotext reads it: on a page of the contents, known by its leader
 * dots, a word that is a number with a point and then a letter at once.
 */
export function contentsProblems(pages) {
  const problems = [];
  pages.forEach((page, i) => {
    if (page.words.filter((w) => w.text === '.').length < 20) return;
    for (const w of page.words) {
      if (/^\d+\.\d+[^\d.\s]/.test(w.text)) problems.push(`interior.pdf: page ${i + 1}: "${w.text.slice(0, 30)}": a section number in the contents runs into its title`);
    }
  });
  return problems;
}

// ------------------------------------------------------------------ the checks

/**
 * The interior, against the trim, Lulu's page limits, fonts, pictures and
 * margins. inner is the inside margin it was set with, in inches.
 */
export function checkInterior(file, { print = BOOK.print, inner = null } = {}) {
  const problems = [];
  const { pages, sizes } = pdfInfo(file);
  const [tw, th] = print.trim;
  const [lo, hi] = print.pages;
  if (pages < lo || pages > hi) problems.push(`interior.pdf: ${pages} pages, and Lulu prints ${lo} to ${hi}`);
  sizes.forEach(([w, h], i) => {
    if (Math.abs(w - tw * PT) > 0.5 || Math.abs(h - th * PT) > 0.5) {
      problems.push(`interior.pdf: page ${i + 1} is ${(w / PT).toFixed(3)} x ${(h / PT).toFixed(3)} in, and the trim is ${tw} x ${th} in`);
    }
  });
  const loose = fontsNotEmbedded(file);
  if (loose.length) problems.push(`interior.pdf: fonts not embedded: ${[...new Set(loose)].join(', ')}`);
  problems.push(...pictureProblems(pictures(file)));
  const drawn = drawing(readFileSync(file));
  problems.push(...drawingProblems(drawn), ...textProblems(drawn.sizes, 'interior.pdf'));
  const want = insideMargin(pages, print);
  if (inner !== null && inner < want - 1e-6) {
    problems.push(`interior.pdf: set with a ${inner} in inside margin, and Lulu's gutter table asks for ${want} in at ${pages} pages`);
  }
  const safety = print.safety * PT;
  const gutter = want * PT;
  const tol = 2;     // points: a word's box overhangs its letters a little
  const pageWords = words(file);
  problems.push(...contentsProblems(pageWords));
  pageWords.forEach((page, i) => {
    const recto = (i + 1) % 2 === 1;
    for (const w of page.words) {
      if (!w.text.trim()) continue;
      const where = `interior.pdf: page ${i + 1}: "${w.text.slice(0, 30)}"`;
      if (w.x0 < safety - tol || w.x1 > page.width - safety + tol || w.y0 < safety - tol || w.y1 > page.height - safety + tol) {
        problems.push(`${where} is within the 0.5 in safety margin`);
      } else if ((recto && w.x0 < gutter - tol) || (!recto && w.x1 > page.width - gutter + tol)) {
        problems.push(`${where} is within the ${want} in inside margin`);
      }
    }
  });
  return { pages, inside: want, problems };
}

/**
 * The cover, against the size Lulu's spine formula gives for the interior's
 * page count; and, given the paperback's ISBN, that the back gives it over
 * its barcode, in the lower part of the back where Lulu asks for the barcode.
 */
export function checkCover(file, pages, { print = BOOK.print, isbn = '' } = {}) {
  const problems = [];
  const want = coverSize(pages, print);
  const { pages: n, sizes } = pdfInfo(file);
  if (n !== 1) problems.push(`cover.pdf: ${n} pages, and a cover is one`);
  const [w, h] = sizes[0] || [0, 0];
  if (Math.abs(w / PT - want.width) > 0.01 || Math.abs(h / PT - want.height) > 0.01) {
    problems.push(`cover.pdf: ${(w / PT).toFixed(3)} x ${(h / PT).toFixed(3)} in, and for ${pages} pages it is `
      + `${want.width.toFixed(3)} x ${want.height.toFixed(3)} in (spine ${want.spine.toFixed(3)} in)`);
  }
  const loose = fontsNotEmbedded(file);
  if (loose.length) problems.push(`cover.pdf: fonts not embedded: ${[...new Set(loose)].join(', ')}`);
  problems.push(...textProblems(drawing(readFileSync(file)).sizes, 'cover.pdf'));
  for (const p of pictures(file)) {
    if (Math.min(p.xppi, p.yppi) < 299) problems.push(`cover.pdf: a picture at ${Math.min(p.xppi, p.yppi)} DPI as placed (300 is the least)`);
  }
  if (isbn) {
    const [page = { words: [], height: 0 }] = words(file);
    const back = (print.bleed + print.trim[0]) * PT;
    const low = page.height - (print.bleed + 3) * PT;
    const found = page.words.some((w) => isbnDigits(w.text) === isbnDigits(isbn) && w.x0 >= back / 2 && w.x1 <= back && w.y0 >= low);
    if (!found) problems.push(`cover.pdf: the back does not give the ISBN ${isbn} over a barcode in its lower right`);
  }
  return { ...want, problems };
}

// ------------------------------------------------------------------ the EPUB

/** The files in a zip, by name: a few lines, so nothing needs installing. */
export function unzip(file) {
  const buf = readFileSync(file);
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error(`${file}: not a zip`);
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(at + 10);
    const size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28);
    const extra = buf.readUInt16LE(at + 30);
    const comment = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const name = buf.toString('utf8', at + 46, at + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + size);
    files.set(name, method === 0 ? Buffer.from(data) : inflateRawSync(data));
    at += 46 + nameLen + extra + comment;
  }
  return files;
}

/** Shops an eBook may not send its reader to (Lulu's eBook distribution rules). */
export const SHOPS = /\b(?:amazon\.|amzn\.|barnesandnoble\.com|bn\.com|kobo\.com|books\.apple\.com|itunes\.apple\.com|play\.google\.com\/store\/books|lulu\.com\/shop|bookshop\.org|ebay\.)/i;

export function checkEpub(file, { isbn = '', placeholder = '', epubcheck = null } = {}) {
  const problems = [];
  const files = unzip(file);
  const names = [...files.keys()];
  if (files.get('mimetype')?.toString() !== 'application/epub+zip') problems.push('book.epub: its mimetype is not application/epub+zip');
  if (!names.some((n) => n.endsWith('.ncx'))) problems.push('book.epub: no NCX table of contents');
  // A stylesheet or picture given to Pandoc two ways is carried twice.
  const seen = new Map();
  for (const n of names.filter((x) => /\.(?:css|png|jpe?g|svg)$/.test(x))) {
    const same = [...seen].find(([, data]) => data.equals(files.get(n)));
    if (same) problems.push(`book.epub: ${n} is a second copy of ${same[0]}`);
    else seen.set(n, files.get(n));
  }
  const pages = names.filter((n) => /\.x?html$/.test(n));
  const ids = new Map();
  for (const n of pages) ids.set(n.split('/').pop(), new Set([...files.get(n).toString().matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  let copyright = false;
  for (const n of pages) {
    const html = files.get(n).toString();
    if (/<script\b/i.test(html)) problems.push(`book.epub: ${n} has a script`);
    if (/<(?:form|input|button|select|textarea)\b/i.test(html)) problems.push(`book.epub: ${n} has a form element`);
    for (const m of html.matchAll(/href="([^"]+)"/g)) {
      const href = m[1];
      if (SHOPS.test(href)) problems.push(`book.epub: ${n} links to a shop: ${href}`);
      if (/^[a-z]+:/i.test(href)) continue;
      const [page, frag] = href.split('#');
      // A picture or a stylesheet: the file, where the href says it is.
      if (page && !/\.x?html$/i.test(page)) {
        const at = posix.normalize(posix.join(posix.dirname(n), decodeURIComponent(page)));
        if (!files.has(at)) problems.push(`book.epub: ${n}: ${href} is not in the book`);
        continue;
      }
      const target = page ? page.split('/').pop() : n.split('/').pop();
      if (!ids.has(target)) { if (page && !/\.css$/.test(page)) problems.push(`book.epub: ${n}: ${href} names no page in the book`); continue; }
      if (frag && !ids.get(target).has(frag)) problems.push(`book.epub: ${n}: ${href} names no anchor there`);
    }
    if (/class="copyright-page"/.test(html)) {
      copyright = true;
      const plain = isbn.replace(/[^\dX]/gi, '');
      if (isbn && !html.includes(plain)) problems.push(`book.epub: the copyright page does not give the eBook ISBN ${plain} without dashes`);
      if (!isbn && placeholder && !html.includes(placeholder)) problems.push('book.epub: the copyright page names neither an ISBN nor its placeholder');
    }
  }
  if (!copyright) problems.push('book.epub: no copyright page');
  for (const n of names.filter((x) => /\.png$/i.test(x))) {
    const b = files.get(n);
    const px = b.readUInt32BE(16) * b.readUInt32BE(20);
    if (px > 5_600_000) problems.push(`book.epub: ${n} is ${px.toLocaleString('en-US')} pixels, over Apple's 5.6 million`);
  }
  for (const n of names.filter((x) => /\.jpe?g$/i.test(x))) {
    // A JPEG's size is in its SOF marker.
    const b = files.get(n);
    for (let i = 2; i < b.length - 9; i++) {
      if (b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) {
        const px = b.readUInt16BE(i + 5) * b.readUInt16BE(i + 7);
        if (px > 5_600_000) problems.push(`book.epub: ${n} is ${px.toLocaleString('en-US')} pixels, over Apple's 5.6 million`);
        break;
      }
    }
  }
  let checked = false;
  if (epubcheck) {
    const [cmd, ...args] = epubcheck;
    const r = spawnSync(cmd, [...args, file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    checked = true;
    if (r.error) problems.push(`epubcheck could not run: ${r.error.message}`);
    else {
      const out = `${r.stdout}\n${r.stderr}`;
      // A check does not always say which EPUBCheck ran it; --version does.
      const v = spawnSync(cmd, [...args, '--version'], { encoding: 'utf8' });
      const version = (/EPUBCheck v?([\d.]+)/i.exec(`${out}\n${v.stdout || ''}\n${v.stderr || ''}`) || [])[1] || '';
      if (!/^5\./.test(version)) problems.push(`EPUBCheck ${version || '(version unknown)'}: Lulu validates with EPUBCheck 5`);
      if (r.status !== 0 || /^(ERROR|FATAL)/m.test(out)) {
        problems.push(`EPUBCheck failed:\n    ${out.split('\n').filter((l) => /^(ERROR|FATAL|WARNING)/.test(l)).slice(0, 20).join('\n    ')}`);
      }
    }
  }
  return { problems, checked, files: names.length };
}

/** How to run EPUBCheck here: $EPUBCHECK (a .jar or a command), or epubcheck on the PATH; null if neither. */
export function findEpubcheck() {
  const said = process.env.EPUBCHECK;
  if (said) return said.endsWith('.jar') ? ['java', '-jar', said] : [said];
  const r = spawnSync('epubcheck', ['--version'], { encoding: 'utf8' });
  return r.error ? null : ['epubcheck'];
}

// ------------------------------------------------------------------ from the command line

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: node book/check.mjs DIR   (DIR holds interior.pdf, cover.pdf and book.epub)'); process.exit(2); }
  const problems = [];
  let pages = 0;
  try {
    if (existsSync(join(dir, 'interior.pdf'))) {
      const r = checkInterior(join(dir, 'interior.pdf'));
      pages = r.pages;
      problems.push(...r.problems);
      console.log(`  interior.pdf: ${r.pages} pages, inside margin ${r.inside} in`);
    } else problems.push('no interior.pdf');
    if (existsSync(join(dir, 'cover.pdf')) && pages) {
      const r = checkCover(join(dir, 'cover.pdf'), pages, { isbn: BOOK.isbn.print });
      problems.push(...r.problems);
      console.log(`  cover.pdf: ${r.width.toFixed(3)} x ${r.height.toFixed(3)} in, spine ${r.spine.toFixed(3)} in`);
    } else problems.push('no cover.pdf');
    if (existsSync(join(dir, 'book.epub'))) {
      const r = checkEpub(join(dir, 'book.epub'), { isbn: BOOK.isbn.ebook, placeholder: BOOK.isbn.placeholder, epubcheck: findEpubcheck() });
      problems.push(...r.problems);
      console.log(`  book.epub: ${r.files} files${r.checked ? ', EPUBCheck run' : ', EPUBCheck not found'}`);
    } else problems.push('no book.epub');
  } catch (err) {
    problems.push(err.message);
  }
  for (const p of problems) console.log(`  PROBLEM  ${p}`);
  process.exit(problems.length ? 1 : 0);
}
