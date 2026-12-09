// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The project site, assembled: node site/build.mjs OUT [--shots DIR | --stub-shots]
//
// What GitHub Pages publishes is made here, from files that stay where they
// are in the repository. Nothing of the site's output is committed, as
// nothing of the wheel's is (pyproject.toml copies the viewer at build time
// for the same reason: a second copy in git is a copy that drifts).
//
//   OUT/index.html     site/index.html, with its {{...}} filled in from the
//                      repository: the version from js/version.js, the
//                      excerpts and counts from examples/, the revision
//                      block from CHANGELOG.md, the balloons from shots.json
//   OUT/site.css, site.js, 404.html, .nojekyll
//   OUT/shots/         the pictures site/shots.mjs took (--shots DIR), or a
//                      blank stand-in for each (--stub-shots: for the tests,
//                      which check the page and its links, not the pixels);
//                      and the floor plan of examples/tiles.dc as a drawing
//                      sheet, SVG, PDF and DXF, from js/floorplan.js
//   OUT/viewer/        the viewer itself: index.html, css/, js/, examples/
//                      and LICENSE, as the checkout has them
//
// It fails, writing nothing it would publish, if a {{...}} is left unfilled,
// or a link, a picture or a demo's file in the page does not exist in OUT.

import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { frameName, SHOTS, shotFile, THEMES, TYPING, VIEWPORT } from './shots.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const { VERSION } = await import(pathToFileURL(join(root, 'js/version.js')).href);
const { parseLayout } = await import(pathToFileURL(join(root, 'js/parse.js')).href);
const { floorPlan, PAPER, toDXF, toPDF, toSVG } = await import(pathToFileURL(join(root, 'js/floorplan.js')).href);

/** What goes under viewer/: exactly what the wheel serves, less the docs. */
export const VIEWER_FILES = ['index.html', 'css', 'js', 'examples', 'LICENSE'];
/** The site's own files, copied as they are. */
export const SITE_FILES = ['site.css', 'site.js', '404.html'];
/** The floor plan drawn as a sheet, from this example. */
export const SHEET_FROM = 'examples/tiles.dc';
/** How many changelog entries the revision block lists. */
export const REVISIONS = 5;

const REPO = 'https://github.com/MartinGallagher-code/datacenter_visualization';

// A 1x1 transparent PNG: the stand-in for every picture under --stub-shots.
const BLANK_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

export const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const grouped = (n) => n.toLocaleString('en-US');
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
/** A count that opens a sentence: in words, as far as twelve. */
const inWords = (n) => WORDS[n] || grouped(n);

// ------------------------------------------------------------------ what the page is filled in with

/** The commit and its date: the drawing number and date in the title block. */
function commitOf() {
  try {
    const [hash, date] = execFileSync('git', ['-C', root, 'log', '-1', '--format=%h %cs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .trim().split(' ');
    if (hash && /^\d{4}-\d{2}-\d{2}$/.test(date)) return { hash, date };
  } catch { /* not a git checkout: an sdist, say */ }
  return { hash: 'unknown', date: new Date().toISOString().slice(0, 10) };
}

/**
 * GitHub's anchor for a heading: lower case, punctuation but - and _ gone,
 * each space a -. "2.4.0 — 2026-12-09" is #240--2026-12-09.
 */
export function slug(heading) {
  return heading.trim().toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** The newest n sections of CHANGELOG.md: version, date, and a line on each. */
export function revisions(n = REVISIONS, text = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')) {
  const out = [];
  for (const section of text.split(/^## /m).slice(1)) {
    const m = /^(\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})\n+([\s\S]*)$/.exec(section);
    if (!m) continue;
    const [, version, date, body] = m;
    // The first paragraph, to its first full stop, less its markdown, and a
    // ticket ID at its start ("DV-039: a tiles switch ...").
    const para = body.split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim();
    const plain = para.replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<(https?:[^>\s]+)>/g, '$1');
    const ticket = (/^([A-Z]+-\d+)(?:,\s*[A-Z]+-\d+)*:\s*/.exec(plain) || [])[1] || '';
    const sentence = plain.replace(/^[A-Z]+-\d+(?:,\s*[A-Z]+-\d+)*:\s*/, '');
    const first = (/^(.*?[.!?])(\s|$)/.exec(sentence) || [, sentence])[1];
    const said = first.length > 160 ? `${first.slice(0, first.lastIndexOf(' ', 157))} …` : first;
    // A plain word at the start takes a capital; flush= or a name does not.
    const capital = /^[a-z]+[\s,;:]/.test(said) ? said.charAt(0).toUpperCase() + said.slice(1) : said;
    out.push({ version, date, ticket, said: capital, anchor: slug(`${version} — ${date}`) });
    if (out.length === n) break;
  }
  return out;
}

const models = new Map();
function modelOf(path) {
  if (!models.has(path)) models.set(path, parseLayout(readFileSync(join(root, path), 'utf8')));
  return models.get(path);
}

/** The layout the typing sequence ends with. */
const typedModel = () => {
  if (!models.has('typing')) models.set('typing', parseLayout(TYPING.join('\n')));
  return models.get('typing');
};

function linesOf(path) {
  const text = readFileSync(join(root, path), 'utf8');
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

/** Lines a to b of a file, as they are: a .dc excerpt is never retyped. */
function excerpt(path, range) {
  const m = /^(\d+)-(\d+)$/.exec(range);
  if (!m) throw new Error(`{{excerpt ${path} ${range}}}: the range is FIRST-LAST`);
  const lines = readFileSync(join(root, path), 'utf8').split('\n');
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a < 1 || b < a || b > lines.length) throw new Error(`{{excerpt ${path} ${range}}}: ${path} has ${lines.length} lines`);
  return lines.slice(a - 1, b).map(escapeHtml).join('\n');
}

/** The balloons over a picture: numbered circles, each with a leader to its part. */
function callouts(name, manifest) {
  const shot = manifest.shots[name];
  if (!shot) throw new Error(`{{callouts ${name}}}: shots.json has no picture called ${name}`);
  const r = 15;
  const parts = shot.callouts.map((c) => {
    const dx = c.x - c.bx;
    const dy = c.y - c.by;
    const d = Math.hypot(dx, dy) || 1;
    const sx = c.bx + (dx / d) * r;
    const sy = c.by + (dy / d) * r;
    return `<g class="balloon"><line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${c.x}" y2="${c.y}"/>`
      + `<circle class="dot" cx="${c.x}" cy="${c.y}" r="3.5"/>`
      + `<circle cx="${c.bx}" cy="${c.by}" r="${r}"/>`
      + `<text x="${c.bx}" y="${c.by}">${c.n}</text></g>`;
  });
  return `<svg class="balloons" viewBox="0 0 ${shot.width} ${shot.height}" aria-hidden="true" focusable="false">${parts.join('')}</svg>`;
}

/** One picture, in the visitor's light or dark, at 2x. */
function picture(name, alt, { lazy = true, cls = '' } = {}) {
  const [dark, light] = THEMES.map((t) => `shots/${shotFile(name, t)}`);
  return `<picture${cls ? ` class="${cls}"` : ''}>`
    + `<source media="(prefers-color-scheme: dark)" srcset="${dark} 2x">`
    + `<img src="${light}" srcset="${light} 2x" width="${VIEWPORT.width}" height="${VIEWPORT.height}" alt="${escapeHtml(alt)}"${lazy ? ' loading="lazy" decoding="async"' : ''}>`
    + '</picture>';
}

/** The typing, a frame per line: the flipbook site.js turns. */
function frames(manifest) {
  const { width, height } = manifest.typing || { width: VIEWPORT.width, height: VIEWPORT.height };
  return TYPING.map((line, i) => {
    const name = frameName(i);
    const [dark, light] = THEMES.map((t) => `shots/${name}-${t}.png`);
    const alt = i === 0
      ? 'The editor open on an empty viewer, one comment line written'
      : `The editor after the line ${line.trim()}, and the floor plan it makes so far`;
    return `<picture class="frame"${i === TYPING.length - 1 ? '' : ' hidden'} data-line="${escapeHtml(line)}">`
      + `<source media="(prefers-color-scheme: dark)" srcset="${dark} 2x">`
      + `<img src="${light}" srcset="${light} 2x" width="${width}" height="${height}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async">`
      + '</picture>';
  }).join('\n      ');
}

function revisionRows() {
  return revisions().map((r) => '<tr>'
    + `<th scope="row"><a href="${REPO}/blob/main/CHANGELOG.md#${r.anchor}">${r.version}</a></th>`
    + `<td>${r.date}</td>`
    + `<td>${r.ticket ? `<span class="tkt">${r.ticket}</span> ` : ''}${escapeHtml(r.said)}</td>`
    + '</tr>').join('\n          ');
}

// ------------------------------------------------------------------ the shots

function stubShots(dir) {
  mkdirSync(dir, { recursive: true });
  const manifest = { viewport: VIEWPORT, scale: 2, stub: true, shots: {}, frames: [], typing: { width: VIEWPORT.width, height: 700, lines: TYPING } };
  for (const shot of SHOTS) {
    for (const theme of THEMES) writeFileSync(join(dir, shotFile(shot.name, theme)), BLANK_PNG);
    manifest.shots[shot.name] = {
      what: shot.what, url: shot.url, width: VIEWPORT.width, height: VIEWPORT.height,
      callouts: (shot.callouts || []).map((c, i) => ({ n: c.n, label: c.label, x: 200 + 160 * i, y: 300, bx: 200 + 160 * i + c.dx, by: 300 + c.dy })),
    };
  }
  TYPING.forEach((_, i) => {
    for (const theme of THEMES) writeFileSync(join(dir, `${frameName(i)}-${theme}.png`), BLANK_PNG);
    manifest.frames.push(frameName(i));
  });
  writeFileSync(join(dir, 'shots.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

/** Every picture the page will name: a set that took fewer fails here, not as a broken image. */
function checkShots(dir) {
  const missing = [];
  for (const shot of SHOTS) for (const theme of THEMES) if (!existsSync(join(dir, shotFile(shot.name, theme)))) missing.push(shotFile(shot.name, theme));
  TYPING.forEach((_, i) => { for (const theme of THEMES) if (!existsSync(join(dir, `${frameName(i)}-${theme}.png`))) missing.push(`${frameName(i)}-${theme}.png`); });
  if (!existsSync(join(dir, 'shots.json'))) missing.push('shots.json');
  if (missing.length) throw new Error(`${dir} lacks ${missing.join(', ')} -- run node site/shots.mjs ${dir} first`);
  return JSON.parse(readFileSync(join(dir, 'shots.json'), 'utf8'));
}

// ------------------------------------------------------------------ checking what was built

/**
 * Every relative link and picture in a page names a file in OUT, every
 * #fragment an id on the page, and every demo link's ?layout= and
 * ?results= a file the viewer will find. Absolute links are the tests'.
 */
export function checkLinks(out, page = 'index.html') {
  const html = readFileSync(join(out, page), 'utf8');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const problems = [];
  const refs = [
    ...[...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/\ssrcset="([^"]*)"/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(/\s+/)[0])),
  ];
  for (const raw of refs) {
    const ref = raw.replace(/&amp;/g, '&');
    if (/^(?:[a-z]+:|\/\/)/i.test(ref)) continue;
    if (ref.startsWith('/')) continue;            // 404.html's, which work from anywhere on the site
    if (ref.startsWith('#')) {
      if (ref.length > 1 && !ids.has(decodeURIComponent(ref.slice(1)))) problems.push(`${page}: ${ref} is not an id on the page`);
      continue;
    }
    const [path, query = ''] = ref.split('#')[0].split('?');
    const file = join(out, dirname(page), decodeURIComponent(path || '.'));
    const target = path === '' || path.endsWith('/') ? join(file, 'index.html') : file;
    if (!existsSync(target)) { problems.push(`${page}: ${ref} -- ${path || '.'} is not in the site`); continue; }
    const params = new URLSearchParams(query);
    for (const key of ['layout', 'results']) {
      for (const f of (params.get(key) || '').split(',').filter(Boolean)) {
        if (!existsSync(join(dirname(target), f))) problems.push(`${page}: ${ref} -- its ${key} ${f} is not in the site`);
      }
    }
  }
  return problems;
}

// ------------------------------------------------------------------ building

export function buildSite({ out, shots = null, stub = false, log = () => {} }) {
  if (!out) throw new Error('no OUT directory');
  if (!stub && !shots) throw new Error('say where the pictures are, --shots DIR, or --stub-shots for blank ones');
  out = resolve(out);
  if (out === root || root.startsWith(`${out}/`)) throw new Error(`${out} holds the repository: give a directory of its own`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'shots'), { recursive: true });

  // The pictures.
  let manifest;
  if (stub) manifest = stubShots(join(out, 'shots'));
  else {
    manifest = checkShots(resolve(shots));
    for (const f of readdirSync(resolve(shots))) if (/\.(png|json)$/.test(f)) copyFileSync(join(resolve(shots), f), join(out, 'shots', f));
  }

  // The floor plan as a drawing sheet, as Export plan writes it.
  const { hash, date } = commitOf();
  const plan = floorPlan(modelOf(SHEET_FROM), { paper: PAPER, scale: null, room: null, date, dateWins: true, file: 'tiles.dc' });
  writeFileSync(join(out, 'shots/tiles-plan.svg'), toSVG(plan, 0));
  writeFileSync(join(out, 'shots/tiles-plan.pdf'), toPDF(plan));
  writeFileSync(join(out, 'shots/tiles-plan.dxf'), toDXF(plan));

  // The page.
  const fill = {
    version: () => VERSION,
    date: () => date,
    commit: () => hash,
    paper: () => plan.paper,
    sheetscale: () => `1:${plan.sheets[0].scale}`,
    excerpt: (path, range) => excerpt(path, range),
    lines: (path) => grouped(linesOf(path)),
    elements: (path) => grouped(modelOf(path).all.length),
    cables: (path) => grouped(modelOf(path).links.length),
    callouts: (name) => callouts(name, manifest),
    picture: (name, ...alt) => picture(name, alt.join(' ').replace(/^"|"$/g, '')),
    hero: (name, ...alt) => picture(name, alt.join(' ').replace(/^"|"$/g, ''), { lazy: false }),
    frames: () => frames(manifest),
    typedlines: () => inWords(TYPING.length),
    typedracks: () => grouped(typedModel().all.filter((el) => el.kind === 'rack').length),
    typedcables: () => grouped(typedModel().links.length),
    typed: () => TYPING.map((line) => `<li><code>${escapeHtml(line)}</code></li>`).join('\n          '),
    revisions: () => revisionRows(),
  };
  const render = (text) => text.replace(/\{\{\s*([a-z]+)((?:\s+[^\s}]+)*)\s*\}\}/g, (all, name, args) => {
    if (!fill[name]) throw new Error(`${all}: no such field`);
    return fill[name](...args.trim().split(/\s+/).filter(Boolean));
  });
  for (const f of SITE_FILES) {
    const text = readFileSync(join(here, f), 'utf8');
    writeFileSync(join(out, f), f.endsWith('.html') ? render(text) : text);
  }
  writeFileSync(join(out, 'index.html'), render(readFileSync(join(here, 'index.html'), 'utf8')));
  writeFileSync(join(out, '.nojekyll'), '');

  // The viewer, as the checkout has it.
  for (const f of VIEWER_FILES) cpSync(join(root, f), join(out, 'viewer', f), { recursive: true });

  const problems = [];
  for (const page of ['index.html', '404.html']) {
    const html = readFileSync(join(out, page), 'utf8');
    const left = html.match(/\{\{[^}]*\}\}/g);
    if (left) problems.push(`${page}: left unfilled: ${left.join(', ')}`);
    if (page === 'index.html') problems.push(...checkLinks(out, page));
  }
  if (problems.length) {
    rmSync(out, { recursive: true, force: true });
    throw new Error(`the site was not built:\n  ${problems.join('\n  ')}`);
  }
  log(`  site: ${out} -- version ${VERSION} @ ${hash}${stub ? ', blank pictures' : ''}`);
  return { out, version: VERSION, commit: hash, date };
}

// ------------------------------------------------------------------ from the command line

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const usage = 'usage: node site/build.mjs OUT (--shots DIR | --stub-shots)\n\n'
    + 'Assemble the project site into OUT (see the top of this file).';
  let out = null;
  let shots = null;
  let stub = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--shots') shots = args[++i];
    else if (args[i] === '--stub-shots') stub = true;
    else if (args[i] === '-h' || args[i] === '--help') { console.log(usage); process.exit(0); }
    else if (!args[i].startsWith('-') && !out) out = args[i];
    else { console.error(`build.mjs: ${args[i]}: not understood\n${usage}`); process.exit(2); }
  }
  if (!out || (!shots && !stub) || (shots && stub)) { console.error(usage); process.exit(2); }
  try {
    buildSite({ out, shots, stub, log: console.log });
  } catch (err) {
    console.error(`build.mjs: ${err.message}`);
    process.exit(1);
  }
}
