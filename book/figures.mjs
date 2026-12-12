// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The book's figures: node book/figures.mjs OUT [--stub] [--only NAME]
//
// Every picture in the book is taken here, from the repository's own
// examples, by the viewer as it is in this checkout, the way the project
// site's are (site/shots.mjs, whose browser, server and waiting this
// imports rather than copies). Nothing is committed: book/build.mjs runs
// this on every build, so a printed edition shows the viewer it describes.
//
// For print, the pictures are in the light theme, taken at 3 device pixels
// to a CSS pixel and cropped to the part being described, so the viewer's
// lettering is readable at its printed size; book.lua never sets one wider
// than its pixels allow at 300 DPI. A picture wider than PRINT_MOST pixels
// is made that wide: past 400 PPI a printer shows nothing more, and Lulu's
// file review flags anything over 600 PPI as a file made larger for nothing.
// A floor plan drawing (js/floorplan.js's sheet) is a picture too, at
// DRAWING_PPI. An A3 sheet set at the width of the page is about a third of
// its size, so its 0.13 mm pen would print at 0.125 pt, under the 0.14 pt
// Lulu flags, and would print as faintly as a picture as it would as vector
// art: printSheet() widens every stroke to print at DRAWING_LEAST_LINE or
// more first. Its lettering prints at under 3 pt, a sheet seen whole, not
// read. A picture, not a PDF page placed in the book, so that check.mjs
// measures it as it does every other.
//
// It writes, into OUT:
//   print/NAME.png                   the print edition's pictures
//   epub/NAME.png                    the same, at most EPUB_WIDTH across
//   figures.json                     each picture's size, and what it shows
//
// --stub writes a plain grey picture of about the right size for each, with
// no browser: for working on the text, never for an edition.

import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';

import { loadChromium, quiet, serve, SHOTS, TYPING } from '../site/shots.mjs';
import { BOOK, INNER_SLACK, insideMargin } from './check.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

/** Device pixels to a CSS pixel, for the print pictures. */
export const FIGURE_SCALE = 3;
/**
 * The narrowest and widest the text can be, in inches, whatever the page
 * count: the inside margin grows with it (Lulu's gutter table). A picture
 * is set at the text's width, so its PPI as printed is its pixels over this.
 */
export const TEXT_WIDTH = {
  least: BOOK.print.trim[0] - BOOK.print.margins.outer - insideMargin(Infinity) - INNER_SLACK,
  most: BOOK.print.trim[0] - BOOK.print.margins.outer - insideMargin(0) - INNER_SLACK,
};
/** The most pixels across a print picture has: 400 PPI at the narrowest text. */
export const PRINT_PPI = 400;
export const PRINT_MOST = Math.floor(PRINT_PPI * TEXT_WIDTH.least);
/** A floor plan drawing's pixels across: line work, so 600 PPI at the narrowest text. */
export const DRAWING_PPI = 600;
export const DRAWING_WIDTH = Math.floor(DRAWING_PPI * TEXT_WIDTH.least);
/** The thinnest line a drawing prints, in points: a margin over the 0.14 pt Lulu flags. */
export const DRAWING_LEAST_LINE = 0.16;

/**
 * A sheet's SVG (js/floorplan.js's toSVG), wmm across, for print: no stroke
 * thinner than prints DRAWING_LEAST_LINE pt once the sheet is set at the
 * narrowest text width. An A3 sheet there is a third of its size, so its
 * 0.13 mm pen would print at 0.125 pt, whether placed as vector art or as a
 * picture; it is drawn at the least instead. Returns the SVG and that least
 * width in the sheet's own units.
 */
export function printSheet(svg, wmm) {
  const box = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) [\d.]+"/.exec(svg);
  if (!box) throw new Error('the sheet\'s SVG has no viewBox');
  const mmPerUnit = wmm / Number(box[1]);
  const least = Number(((DRAWING_LEAST_LINE / 72) * (wmm / TEXT_WIDTH.least) / mmPerUnit).toFixed(4));
  const widen = (w) => String(Math.max(Number(w), least));
  return {
    svg: svg
      .replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${widen(w)}"`)
      .replace(/stroke-width:\s*([\d.]+)/g, (_, w) => `stroke-width:${widen(w)}`),
    least,
  };
}
/** The most an EPUB picture is across, in pixels: small files, and far under Apple's 5.6 million pixels. */
export const EPUB_WIDTH = 1400;
export const EPUB_MAX_PIXELS = 5_600_000;
/** The window every picture is taken in, in CSS pixels. */
export const WINDOW = { width: 1440, height: 900 };

const front = SHOTS.find((s) => s.name === 'front');
const editorShot = SHOTS.find((s) => s.name === 'editor');

/** Click the first row of the Structure tree the filter matches, as a reader would. */
async function treeClick(page, query) {
  await page.fill('#filter', query);
  await quiet(page, 300);
  await page.locator('#tree .tree-row:not(.nomatch) .tree-name').first().click();
  await page.fill('#filter', '');
  await quiet(page, 300);
}

/** The editor open with these lines in it, fitted, as someone writing would see it. */
async function typeLines(page, lines) {
  await page.click('#btn-edit');
  await quiet(page);
  await page.evaluate((text) => {
    const ta = document.querySelector('#editor-text');
    ta.value = text;
    ta.focus();
    ta.setSelectionRange(text.length, text.length);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }, `${lines.join('\n')}\n`);
  await quiet(page, 700);
  await page.click('#btn-fit');
  await quiet(page, 300);
}

/** Tick the first overlay of the results loaded. */
const firstOverlay = (n = 0) => async (page) => {
  await page.locator('#overlays .overlay-head input[type=checkbox]').nth(n).check();
};

/**
 * Each figure: what it opens and does, and what of the window it keeps.
 * clip is a selector (or several, whose union is kept), or null for the
 * whole window. callouts draw numbered balloons on the picture, as the
 * site's front picture has.
 */
export const FIGURES = [
  {
    name: 'tour',
    what: 'the viewer with the gallery AI cluster and its results, each part numbered',
    url: front.url,
    scale: 2,
    before: front.before,
    callouts: front.callouts,
    clip: null,
  },
  {
    name: 'first-room',
    what: 'the editor after the first four lines of a new layout: a room of two rows',
    typed: 4,
    clip: '#canvaswrap',
  },
  {
    name: 'first-servers',
    what: 'the editor after seven lines: racks of servers, each with a switch at the top',
    typed: 7,
    clip: '#canvaswrap',
  },
  {
    name: 'first-cables',
    what: 'the editor after nine lines: the data network wired by one rule',
    typed: TYPING.length,
    clip: '#canvaswrap',
  },
  {
    name: 'editor',
    what: 'Edit layout open on tiles.dc, the cursor on the line of row R, its racks outlined on the plan',
    url: editorShot.url,
    before: editorShot.before,
    clip: '#canvaswrap',
  },
  {
    name: 'syntax',
    what: 'the editor with its Syntax panel open beside the text',
    url: '?layout=examples/small.dc',
    async before(page) {
      await page.click('#btn-edit');
      await quiet(page);
      await page.click('#editor-syntax');
      await quiet(page);
    },
    clip: '#editor',
  },
  {
    name: 'results-small',
    what: 'small.dc with two overlays of small-results.tsv ticked, each rack split between them',
    url: '?layout=examples/small.dc&results=examples/small-results.tsv',
    async before(page) {
      await firstOverlay(0)(page);
      await firstOverlay(1)(page);
      await quiet(page);
      await page.click('#btn-fit');
    },
    clip: '#viewwrap',
  },
  {
    name: 'overlay-cards',
    what: 'the Overlays panel: the two ticked overlays and their cards',
    url: '?layout=examples/small.dc&results=examples/small-results.tsv',
    async before(page) {
      await firstOverlay(0)(page);
      await firstOverlay(1)(page);
    },
    clip: '#overlays',
  },
  {
    name: 'inspector',
    what: 'the Inspector on one server of small.dc, with its readings',
    url: '?layout=examples/small.dc&results=examples/small-results.tsv',
    async before(page) {
      await firstOverlay(0)(page);
      await treeClick(page, 'DH1-A-R01-u05');
    },
    clip: '#inspector',
  },
  {
    name: 'plan',
    what: 'tiles.dc from above: hot and cold aisles, the cable tray, the door and the no-go strip',
    url: '?layout=examples/tiles.dc&view=plan',
    clip: '#viewwrap',
  },
  {
    name: 'tiles-off',
    what: 'tiles.dc with the tiles switched off: the same racks drawn in rows',
    url: '?layout=examples/tiles.dc&tiles=off',
    clip: '#viewwrap',
  },
  {
    name: 'colour-by',
    what: 'tiles.dc from above, every device coloured by its role=, with the key',
    url: '?layout=examples/tiles.dc&view=plan&colorby=role',
    clip: ['#viewwrap', '#colour-by'],
  },
  {
    name: 'labels',
    what: 'labels.dc from above: words of your own on the floor and after names',
    url: '?layout=examples/labels.dc&view=plan',
    clip: '#viewwrap',
  },
  {
    name: 'cable-load',
    what: 'dual-plane.dc with its flows loaded onto the cables: the incast fills two NICs',
    url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-flows.tsv',
    async before(page) {
      await firstOverlay(0)(page);
      await quiet(page, 200);
      await page.locator('#overlays label', { hasText: 'load the cables' }).locator('input').check();
      await quiet(page, 600);
    },
    clip: '#viewwrap',
  },
  {
    name: 'cable-load-panel',
    what: 'the Cable load panel for the same flows: the routing, the key and the busiest cables',
    url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-flows.tsv',
    async before(page) {
      await firstOverlay(0)(page);
      await quiet(page, 200);
      await page.locator('#overlays label', { hasText: 'load the cables' }).locator('input').check();
      await quiet(page, 600);
    },
    clip: '#cable-load',
  },
  {
    name: 'load-generator',
    what: 'the Load generator on dual-plane.dc after Run: every server sending to every other',
    url: '?layout=examples/dual-plane.dc',
    async before(page) {
      await page.locator('#load-gen button', { hasText: 'Run' }).click();
      await quiet(page, 600);
    },
    clip: '#load-gen',
  },
  {
    name: 'filter',
    what: 'small.dc filtered to the servers of rack R01 in every row, the rest dimmed',
    url: '?layout=examples/small.dc',
    async before(page) {
      await page.fill('#filter', 'role=server in:R01');
      await quiet(page, 500);
    },
    clip: '#viewwrap',
  },
  {
    name: 'gallery-hyperscale',
    what: 'the gallery hyperscale hall from above, with its inlet temperatures',
    url: '?layout=examples/gallery/hyperscale/hall.dc&results=examples/gallery/hyperscale/results.tsv&view=plan',
    before: firstOverlay(0),
    clip: '#viewwrap',
  },
  {
    name: 'gallery-hpc',
    what: 'the gallery HPC cluster from above',
    url: '?layout=examples/gallery/hpc/cluster.dc&results=examples/gallery/hpc/results.tsv&view=plan',
    before: firstOverlay(0),
    clip: '#viewwrap',
  },
  {
    name: 'gallery-colocation',
    what: 'the gallery colocation hall from above, as its README opens it',
    url: '?layout=examples/gallery/colocation/floor.dc&results=examples/gallery/colocation/results.tsv&view=plan',
    before: firstOverlay(0),
    clip: '#viewwrap',
  },
  {
    name: 'gallery-enterprise',
    what: 'the gallery enterprise server room from above',
    url: '?layout=examples/gallery/enterprise/server-room.dc&view=plan',
    clip: '#viewwrap',
  },
  {
    name: 'gallery-edge',
    what: 'the gallery comms room from above',
    url: '?layout=examples/gallery/edge/comms-room.dc&view=plan',
    clip: '#viewwrap',
  },
  {
    name: 'gallery-single-rack',
    what: 'the gallery single rack, every U accounted for',
    url: '?layout=examples/gallery/single-rack/rack.dc',
    clip: '#viewwrap',
  },
  {
    name: 'drawing',
    what: 'tiles.dc as Export plan draws it: a sheet to scale with its title block',
    drawing: { layout: 'examples/tiles.dc' },
  },
  // The cover's (book/tex/cover.latex): the dark look, the blueprint the
  // cover is drawn as, cropped to the drawing so that the cover's own
  // drafting grid runs up to its frame. No chapter shows them.
  // Its window is the size at which the viewer letters each GPU's reading
  // and not yet its name: closer in, every name is cut to "A...".
  {
    name: 'cover-art',
    cover: true,
    what: 'the front cover: the gallery AI cluster from above, every GPU coloured by its temperature, its cables drawn',
    url: '?layout=examples/gallery/ai-cluster/hall.dc&results=examples/gallery/ai-cluster/results.tsv&view=plan',
    theme: 'dark',
    window: { width: 1500, height: 1100 },
    scale: 3,
    cutOut: true,
    before: firstOverlay(0),
    clip: '#view',
  },
  {
    name: 'cover-detail',
    cover: true,
    what: 'the back cover: the gallery hyperscale hall from above, with its inlet temperatures',
    url: '?layout=examples/gallery/hyperscale/hall.dc&results=examples/gallery/hyperscale/results.tsv&view=plan',
    theme: 'dark',
    window: { width: 1500, height: 820 },
    scale: 2.5,
    cutOut: true,
    before: firstOverlay(0),
    clip: '#view',
  },
];

// ------------------------------------------------------------------ pictures without a browser

/** A plain PNG, w x h, of one grey: the stand-in under --stub. */
export function greyPng(w, h, grey = 200) {
  const row = Buffer.alloc(1 + w, grey);
  row[0] = 0;
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A PNG's width and height, from its header. */
export function pngSize(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// ------------------------------------------------------------------ balloons

/** Numbered balloons over the page, each with a leader to its part, before the picture. */
async function drawCallouts(page, callouts) {
  const placed = [];
  for (const c of callouts) {
    const box = await page.locator(c.sel).first().boundingBox();
    if (!box) throw new Error(`callout ${c.n}: ${c.sel} is not on the page`);
    const x = Math.max(0, box.x);
    const y = Math.max(0, box.y);
    const w = Math.min(WINDOW.width, box.x + box.width) - x;
    const h = Math.min(WINDOW.height, box.y + box.height) - y;
    const at = {
      left: [x + 6, y + h / 2], right: [x + w - 6, y + h / 2], top: [x + w / 2, y + 4], bottom: [x + w / 2, y + h - 4],
    }[c.at] || [x + w / 2, y + h / 2];
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    placed.push({ n: c.n, x: at[0], y: at[1], bx: clamp(at[0] + c.dx, 20, WINDOW.width - 20), by: clamp(at[1] + c.dy, 20, WINDOW.height - 20) });
  }
  await page.evaluate(({ placed, size }) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
    Object.assign(svg.style, { position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh', zIndex: '99999', pointerEvents: 'none' });
    const r = 17;
    for (const p of placed) {
      const d = Math.hypot(p.x - p.bx, p.y - p.by) || 1;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', p.bx + ((p.x - p.bx) / d) * r);
      line.setAttribute('y1', p.by + ((p.y - p.by) / d) * r);
      line.setAttribute('x2', p.x);
      line.setAttribute('y2', p.y);
      line.setAttribute('stroke', '#1f5f8b');
      line.setAttribute('stroke-width', '2.5');
      const dot = document.createElementNS(ns, 'circle');
      Object.entries({ cx: p.x, cy: p.y, r: 4.5, fill: '#1f5f8b' }).forEach(([k, v]) => dot.setAttribute(k, v));
      const ring = document.createElementNS(ns, 'circle');
      Object.entries({ cx: p.bx, cy: p.by, r, fill: '#ffffff', stroke: '#1f5f8b', 'stroke-width': 3 }).forEach(([k, v]) => ring.setAttribute(k, v));
      const text = document.createElementNS(ns, 'text');
      Object.entries({ x: p.bx, y: p.by + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#1f5f8b', 'font-family': 'sans-serif' })
        .forEach(([k, v]) => text.setAttribute(k, v));
      text.textContent = String(p.n);
      svg.append(line, dot, ring, text);
    }
    document.body.append(svg);
  }, { placed, size: WINDOW });
}

// ------------------------------------------------------------------ taking them

/** The box a figure keeps: one element's, the union of several, or the window. */
async function clipOf(page, clip, window = WINDOW) {
  if (!clip) return { x: 0, y: 0, ...window };
  const boxes = [];
  for (const sel of [].concat(clip)) {
    // A panel lower down the side is scrolled to first, as a reader would.
    await page.locator(sel).first().scrollIntoViewIfNeeded().catch(() => {});
    await quiet(page, 150);
    const box = await page.locator(sel).first().boundingBox();
    if (!box || box.width < 4 || box.height < 4) throw new Error(`${sel} is not on the page, or has no size`);
    boxes.push(box);
  }
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)));
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)));
  const right = Math.min(window.width, Math.max(...boxes.map((b) => b.x + b.width)));
  const bottom = Math.min(window.height, Math.max(...boxes.map((b) => b.y + b.height)));
  return { x, y, width: right - x, height: bottom - y };
}

/** A picture at most `most` pixels across, drawn by the browser from a bigger one. */
async function shrink(browser, src, dest, most = EPUB_WIDTH, pixels = EPUB_MAX_PIXELS) {
  const buf = readFileSync(src);
  const { width, height } = pngSize(buf);
  let w = width;
  let h = height;
  if (w > most) { h = Math.round((h * most) / w); w = most; }
  if (w * h > pixels) {
    const k = Math.sqrt(pixels / (w * h)) * 0.98;
    w = Math.floor(w * k); h = Math.floor(h * k);
  }
  if (w === width && h === height) { copyFileSync(src, dest); return { width: w, height: h }; }
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#fff">`
    + `<img style="display:block;width:${w}px;height:${h}px" src="data:image/png;base64,${buf.toString('base64')}"></body></html>`);
  await page.waitForFunction(() => document.images[0] && document.images[0].complete);
  await page.screenshot({ path: dest, clip: { x: 0, y: 0, width: w, height: h } });
  await context.close();
  return { width: w, height: h };
}

/** The dark sheet's ground, which a cover picture is cut out of. */
export const SHEET_DARK = [0x0f, 0x22, 0x38];

/**
 * The box, in the picture's pixels, round everything in it that is not the
 * sheet's bare ground: a cover picture is taken again cropped to it, so that
 * the drawing's own frame is the picture's edge and the cover's drafting
 * grid runs up to it. (The viewer's grid is not drawn for these, so the
 * ground round the drawing is the one colour. The picture stays opaque:
 * a printer wants no transparency to flatten.)
 */
async function drawingBox(browser, file, ground = SHEET_DARK) {
  const buf = readFileSync(file);
  const context = await browser.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const box = await page.evaluate(async ({ src, ground }) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width; let y0 = c.height; let x1 = -1; let y1 = -1;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        const bare = Math.abs(px[i] - ground[0]) <= 2 && Math.abs(px[i + 1] - ground[1]) <= 2 && Math.abs(px[i + 2] - ground[2]) <= 2;
        if (bare) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    return x1 < 0 ? null : { x0, y0, x1, y1 };
  }, { src: `data:image/png;base64,${buf.toString('base64')}`, ground });
  await context.close();
  if (!box) throw new Error(`${file}: there is nothing on the sheet`);
  return box;
}

/** A floor plan drawing: the sheet js/floorplan.js draws, as a picture at DRAWING_PPI (print) and EPUB_WIDTH (eBook). */
async function drawingFigure(browser, fig, out, date) {
  const { parseLayout } = await import(pathToFileURL(join(root, 'js/parse.js')).href);
  const { floorPlan, PAPER, toSVG } = await import(pathToFileURL(join(root, 'js/floorplan.js')).href);
  const model = parseLayout(readFileSync(join(root, fig.drawing.layout), 'utf8'));
  const plan = floorPlan(model, { paper: PAPER, scale: null, room: null, date, dateWins: true, file: fig.drawing.layout.split('/').pop() });
  const svg = toSVG(plan, 0);
  const mm = (attr) => Number((new RegExp(`${attr}="([\\d.]+)mm"`).exec(svg) || [])[1]);
  const [wmm, hmm] = [mm('width'), mm('height')];
  if (!wmm || !hmm) throw new Error(`${fig.name}: the sheet's SVG gives no size in mm`);
  const context = await browser.newContext({ viewport: { width: EPUB_WIDTH, height: EPUB_WIDTH }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  // The sheet, as given, drawn w pixels across, on white, into file.
  const draw = async (sheet, w, file) => {
    const h = Math.round((hmm / wmm) * w);
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#fff">${sheet.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `width="${w}" height="${h}" style="display:block"`)}</body></html>`);
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: w, height: h } });
    return { width: w, height: h };
  };
  // Print with its finest lines widened to print (printSheet); the eBook's
  // reader zooms in, so it has the sheet as it is.
  const forPrint = printSheet(svg, wmm);
  const print = await draw(forPrint.svg, DRAWING_WIDTH, join(out, 'print', `${fig.name}.png`));
  const epub = await draw(svg, EPUB_WIDTH, join(out, 'epub', `${fig.name}.png`));
  await context.close();
  return { ...print, epub, drawing: true, sheet: `${wmm} x ${hmm} mm`, leastLine: forPrint.least };
}

/**
 * Every figure into OUT. only takes the figures whose names hold it, for
 * working on one picture.
 */
export async function takeFigures(out, { stub = false, only = '', log = console.log, date = new Date().toISOString().slice(0, 10) } = {}) {
  out = resolve(out);
  mkdirSync(join(out, 'print'), { recursive: true });
  mkdirSync(join(out, 'epub'), { recursive: true });
  const manifest = { scale: FIGURE_SCALE, window: WINDOW, stub, figures: {} };
  const chosen = FIGURES.filter((f) => !only || f.name.includes(only));

  if (stub) {
    for (const fig of chosen) {
      const png = greyPng(1200, 750);
      writeFileSync(join(out, 'print', `${fig.name}.png`), png);
      writeFileSync(join(out, 'epub', `${fig.name}.png`), png);
      manifest.figures[fig.name] = { what: fig.what, width: 1200, height: 750, stub: true };
    }
    writeFileSync(join(out, 'figures.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    return manifest;
  }

  const chromium = await loadChromium();
  if (!chromium) throw new Error('no playwright installed: npm install -g playwright, then playwright install chromium');
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const problems = [];
  try {
    for (const fig of chosen) {
      const t = performance.now();
      if (fig.drawing) {
        manifest.figures[fig.name] = { what: fig.what, ...(await drawingFigure(browser, fig, out, date)) };
        log(`  figure  ${fig.name} (drawing)  ${manifest.figures[fig.name].width}x${manifest.figures[fig.name].height}  ${Math.round(performance.now() - t)} ms`);
        continue;
      }
      const scale = fig.scale || FIGURE_SCALE;
      const theme = fig.theme || 'light';
      const window = fig.window || WINDOW;
      const context = await browser.newContext({ viewport: window, deviceScaleFactor: scale, colorScheme: theme });
      await context.addInitScript((t) => { try { localStorage.setItem('dcviewer.theme', t); } catch { /* */ } }, theme);
      const page = await context.newPage();
      const said = [];
      page.on('pageerror', (err) => said.push(`thrown: ${err.message}`));
      page.on('console', (msg) => { if (msg.type() === 'error') said.push(`console: ${msg.text()}`); });
      page.on('response', (res) => { if (res.status() >= 400) said.push(`${res.status()}: ${res.url()}`); });
      try {
        await page.goto(base + (fig.url || ''), { waitUntil: 'networkidle', timeout: 60_000 });
        await page.waitForFunction(() => window.__dcLayoutViewer === 'ready', null, { timeout: 60_000 });
        await quiet(page, 500);
        if (fig.typed) await typeLines(page, TYPING.slice(0, fig.typed));
        if (fig.cutOut) {
          // No drafting grid and no status line: the drawing alone on its ground.
          await page.evaluate(async () => {
            const { Renderer } = await import('/js/render.js');
            Renderer.prototype.drawSheetGrid = () => {};
          });
          await page.addStyleTag({ content: '#statusbar, #tooltip { display: none !important; }' });
        }
        if (fig.before) { await fig.before(page); await quiet(page); }
        if (fig.cutOut) { await page.click('#btn-fit'); await page.mouse.move(1, 1); await quiet(page, 500); }
        if (fig.callouts) await drawCallouts(page, fig.callouts);
        const clip = await clipOf(page, fig.clip, window);
        const file = join(out, 'print', `${fig.name}.png`);
        await page.screenshot({ path: file, clip });
        if (fig.cutOut) {
          const b = await drawingBox(browser, file);
          const tight = { x: clip.x + b.x0 / scale, y: clip.y + b.y0 / scale, width: (b.x1 - b.x0 + 1) / scale, height: (b.y1 - b.y0 + 1) / scale };
          await page.screenshot({ path: file, clip: tight });
        }
        // The cover's pictures are the cover's alone: the eBook has its front as a whole.
        const epub = fig.cover ? null : await shrink(browser, file, join(out, 'epub', `${fig.name}.png`));
        // Then the print picture, at most PRINT_MOST across (the cover's are set by the cover).
        if (!fig.cover) await shrink(browser, file, file, PRINT_MOST, Infinity);
        const size = pngSize(readFileSync(file));
        manifest.figures[fig.name] = { what: fig.what, url: fig.url || '', ...size, ...(epub ? { epub } : { cover: true }) };
        if (said.length) problems.push(`${fig.name}: ${said.join('; ')}`);
        log(`  figure  ${fig.name}  ${size.width}x${size.height}  ${Math.round(performance.now() - t)} ms`);
      } catch (err) {
        problems.push(`${fig.name}: ${err.message.split('\n')[0]}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  writeFileSync(join(out, 'figures.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  if (problems.length) throw new Error(`the figures were not all taken:\n  ${problems.join('\n  ')}`);
  return manifest;
}

// ------------------------------------------------------------------ from the command line

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const out = args.find((a) => !a.startsWith('-') && args[args.indexOf(a) - 1] !== '--only');
  const onlyAt = args.indexOf('--only');
  if (!out) {
    console.error('usage: node book/figures.mjs OUT [--stub] [--only NAME]\n\nTake the book\'s figures into OUT (see the top of this file).');
    process.exit(2);
  }
  try {
    await takeFigures(out, { stub: args.includes('--stub'), only: onlyAt >= 0 ? args[onlyAt + 1] : '' });
  } catch (err) {
    console.error(`figures.mjs: ${err.message}`);
    process.exit(1);
  }
}
