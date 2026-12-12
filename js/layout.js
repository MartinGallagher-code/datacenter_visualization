// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Geometry. Turns the element tree into absolute world-space boxes.

import {
  NUMBERS, TILE_COL_MAX, TILE_ROW_LETTERS, coverFrom, flushFrom, flushOf, intAttr, tileRowLetters,
} from './parse.js';
import { depthAxis, fitIn, pageBox, sidesOf } from './stand.js';
import { bandOf, longestRun, outlineOf, trayPath } from './trays.js';
//
// Layout is recomputed whenever collapse state or the visibility predicate
// changes, and is cheap enough (one pass, no measurement of text) to redo on
// every toggle even for a few hundred thousand elements.

export const U_PX = 5;          // world units per rack U
export const RACK_W = 64;

const PAD = { rack: 5, row: 9, node: 0, default: 13 };
const LABEL = { rack: 13, row: 15, node: 0, default: 20 };
const GAP = { rack: 2, row: 7, node: 1, default: 18 };

const COLLAPSED = {
  rack: { w: RACK_W, h: 44 },
  row: { w: 150, h: 52 },
  node: { w: RACK_W, h: 12 },
  default: { w: 190, h: 62 },
};

const pick = (table, kind) => (kind in table ? table[kind] : table.default);

export const padOf = (kind) => pick(PAD, kind);
export const labelOf = (kind) => pick(LABEL, kind);

/**
 * @param root       root element
 * @param isVisible  (el) => boolean; invisible elements are removed from the flow
 * @param plan       true: every layout=tiles room is drawn from above (DV-021)
 * @param tiles      false: every layout=tiles room is laid out in rows, as if
 *                   no line said layout=tiles (DV-039); plan then changes nothing
 * @param pack       true: in each tile room, the racks that would be drawn
 *                   beside the grid for want of a tile stand on free tiles
 *                   inside the room instead, where there are any (DV-048)
 * @returns          {w, h} of the root box
 */
export function layout(root, isVisible = () => true, { plan = false, tiles = true, pack = false } = {}) {
  spreadSeen = false;
  tilesOn = tiles !== false;
  packOn = !!pack;
  // Where the last layout packed a rack is that layout's alone (DV-048).
  for (const el of packedLast) el.packed = undefined;
  packedLast = [];
  planView = !!plan;
  planDepth = 0;
  measure(root, isVisible);
  // spread=yes is a second pass, from the top down: what an element may widen
  // to is its parent's width, which measuring from the bottom up does not
  // know yet. A file that never says spread=yes never takes it, and lays out
  // exactly as it did before there was one.
  if (spreadSeen) spreadDown(root);
  place(root, 0, 0);
  return { w: root.box.w, h: root.box.h };
}

function visibleChildren(el, isVisible) {
  if (el.collapsed || !el.children.length) return [];
  const out = [];
  for (const child of el.children) if (isVisible(child)) out.push(child);
  return out;
}

function measure(el, isVisible) {
  // How wide a rack on a tile is drawn from the front (DV-041), for this
  // rack only: what tileLayout set just before measuring it, or RACK_W.
  const wide = frontWide;
  frontWide = 0;
  if (el.footprint) el.footprint = false;
  // In a tile room seen from above, a rack is the square it stands on, and
  // so is a device standing on a tile of its own (DV-024).
  if (planDepth && (el.kind === 'rack' || el.tile)) {
    measureFootprint(el);
    return;
  }
  const kids = visibleChildren(el, isVisible);
  el.shown = kids;
  if (el.flow) el.flow = null;
  if (el.tileView) el.tileView = null;
  // A cable tray's band round its room's walls (DV-032) is laid out only with
  // its room's tiles, which never measure it: measured, it is a box in its
  // room like any other, and outlined as one.
  if (el.band) el.band = null;
  // Only a line that writes spread= can start it: it inherits from there.
  if (!spreadSeen && el.attrs.spread !== undefined && spreads(el)) spreadSeen = true;

  // A tile room with nothing in it yet whose line says how big its floor is
  // (DV-024) is that floor, drawn empty, not a stub.
  if (tileRoom(el) && (kids.length || (!el.children.length && el.tiles.floor && el.tiles.floor.shape))) {
    measureTiles(el, kids, isVisible);
    return;
  }

  if (!kids.length) {
    const c = pick(COLLAPSED, el.kind);
    // A leaf node keeps its true height in U so racks stay to scale, and a
    // device anywhere else is as many U tall as its u= says. A collapsed
    // container keeps its compact size: collapsing is how a floor is made
    // smaller, and a declared height would undo it.
    let h = c.h;
    if (el.kind === 'node' && el.uSize) h = el.uSize * U_PX;
    else if (!el.children.length && heightOf(el)) h = heightOf(el) * U_PX;
    // A rack with nothing in it is still a rack on the floor, as tall as its
    // slots. It used to draw as a collapsed one -- a stub a fifth the height
    // of the racks either side of it -- which reads as missing, not empty.
    if (el.kind === 'rack' && !el.children.length) {
      h = labelOf('rack') + (el.uHeight || 42) * U_PX + padOf('rack') * 2;
    }
    // w= is its width the same way, on the same scale: a device is exactly
    // that wide; a collapsed container keeps its compact size. A rack on its
    // tile, seen from the front, is as wide as it stands along its line.
    const w = !el.children.length && widthOf(el) ? widthOf(el) * U_PX : (el.kind === 'rack' && wide) || c.w;
    el.box = { x: 0, y: 0, w, h };
    return;
  }

  for (const child of kids) measure(child, isVisible);

  const pad = padOf(el.kind);
  const label = labelOf(el.kind);
  // `gap` sat in the parser's list of layout keys, beside cols and dir, and
  // nothing read it: writing one stored an attribute and changed no spacing.
  // Zero is a real answer here -- rows packed with no gutter at all.
  const gap = intAttr(el.attrsEff.gap, pick(GAP, el.kind), NUMBERS.gap);

  if (el.kind === 'rack') {
    // Children sit in fixed U slots; the rack's height is its declared capacity.
    const inner = (el.uHeight || 42) * U_PX;
    const w = wide || RACK_W;
    for (const child of kids) {
      const at = child.uAt || 1;
      const size = child.uSize || 1;
      child.rel = { x: pad, y: label + pad + (el.uHeight - (at + size - 1)) * U_PX };
      child.box.w = w - pad * 2;
      child.box.h = size * U_PX;
    }
    el.box = { x: 0, y: 0, w, h: label + inner + pad * 2 };
    return;
  }

  // A row lays its racks out in one line -- unless it says otherwise. cols=
  // on a row used to be ignored without a word, so a row holding a network
  // layer above its racks (`row R cols=1` > network, servers) drew the two
  // side by side however it was asked. Now cols= or dir=y makes a row a grid
  // like any other container.
  if (el.kind === 'row' && el.attrsEff.dir !== 'y' && !intAttr(el.attrsEff.cols, 0, NUMBERS.cols)) {
    // A row of racks: single line, bottom-aligned so rack floors line up --
    // including when u= makes the row taller than its racks, where the room
    // goes above them rather than under.
    let x = pad;
    let tallest = 0;
    for (const child of kids) tallest = Math.max(tallest, child.box.h);
    const extra = Math.max(0, heightOf(el) * U_PX - (label + pad * 2 + tallest));
    if (el.cellGrid) {
      // A rack that names its cell stands there along the line, the others
      // in the free cells, and an empty cell is a gap as wide as the widest.
      const grid = cellGrid(el, kids, Infinity, pad, label, gap);
      for (let i = 0; i < kids.length; i++) {
        const child = kids[i];
        child.rel = { x: grid.xs[grid.col[i]], y: label + pad + extra + (tallest - child.box.h) };
      }
      el.box = { x: 0, y: 0, w: Math.max(grid.right + pad, 90, widthOf(el) * U_PX), h: label + pad * 2 + tallest + extra };
      el.flow = { kids, grid, pad, share: 0, w: el.box.w };
      return;
    }
    for (const child of kids) {
      child.rel = { x, y: label + pad + extra + (tallest - child.box.h) };
      x += child.box.w + gap;
    }
    el.box = { x: 0, y: 0, w: Math.max(x - gap + pad, 90, widthOf(el) * U_PX), h: label + pad * 2 + tallest + extra };
    el.flow = { lines: [kids], gap, pad, share: 0, w: el.box.w };
    return;
  }

  // Generic container: wrapping grid.
  const cols = gridColumns(el, kids.length);
  if (el.cellGrid) {
    measureCells(el, kids, cols, pad, label, gap);
    return;
  }
  let x = pad;
  let y = label + pad;
  let lineHeight = 0;
  let widest = 0;
  let col = 0;
  const lines = [[]];
  for (const child of kids) {
    if (col === cols && cols > 0) {
      x = pad;
      y += lineHeight + gap;
      lineHeight = 0;
      col = 0;
      lines.push([]);
    }
    child.rel = { x, y };
    lines[lines.length - 1].push(child);
    x += child.box.w + gap;
    widest = Math.max(widest, x - gap + pad);
    lineHeight = Math.max(lineHeight, child.box.h);
    col++;
  }
  // w= is a floor too: what the children need always fits.
  const w = Math.max(widest, 120, widthOf(el) * U_PX);
  // align=center or right moves each line of children across the room the
  // container has, so a narrow network layer sits centred over the racks
  // below it rather than against the left edge.
  const share = ALIGN_SHARE[el.attrsEff.align] || 0;
  if (share) {
    for (const line of lines) {
      const last = line[line.length - 1];
      const slack = w - pad - (last.rel.x + last.box.w);
      for (const child of line) child.rel.x += slack * share;
    }
  }
  // u= is a floor, not a ceiling: what the children need always fits.
  el.box = { x: 0, y: 0, w, h: Math.max(y + lineHeight + pad, heightOf(el) * U_PX) };
  el.flow = { lines, gap, pad, share, w };
}

// How much of the spare width goes to the left of each line, per align=.
const ALIGN_SHARE = { left: 0, center: 0.5, centre: 0.5, right: 1 };

// ---------------------------------------------------------------- spread=yes

// Whether any element measured in this layout said spread=yes, so the second
// pass is taken only for a file that asks for it.
let spreadSeen = false;

/**
 * spread=yes inherits, so an element spreads when it or anything above it
 * says so, and spread=no on a line turns it off there and beneath. Any other
 * value was reported by the parser and reads as no.
 */
export const spreads = (el) => {
  const v = el.attrsEff && el.attrsEff.spread;
  return v !== undefined && String(v).toLowerCase() === 'yes';
};

/**
 * What may be drawn wider than it measured: an open container with something
 * shown in it. A rack keeps its width and its U slots, a device (nothing in
 * it) its size, w= included, a closed container its compact size, and a
 * layout=tiles room its tiles.
 */
const canWiden = (el) => el.kind !== 'rack' && !tileRoom(el) && !el.collapsed
  && Array.isArray(el.shown) && el.shown.length > 0;

/**
 * From the root down, after every box has been measured: an element with
 * spread that is alone on its line of its parent's children is made as wide
 * as the room inside its parent, and each line of children of an element
 * with spread is spaced across its whole width -- the first at its left edge,
 * the last at its right, the same gap between each pair. Only x and widths
 * move: no line, height or order changes, so the parent's own size and
 * everything above it stay as measured. Racks place what is in them by U
 * slot, and a tile room by tile, so neither is entered.
 */
function spreadDown(el) {
  if (el.kind === 'rack' || tileRoom(el)) return;
  const flow = el.flow;
  if (flow) {
    if (flow.grid) spreadCells(el, flow);
    else spreadLines(el, flow);
  }
  for (const child of el.shown || []) spreadDown(child);
}

/** Widens `child` to `inner` from `pad` when it spreads and can, and says whether it did. */
function widen(child, pad, inner) {
  if (!spreads(child) || !canWiden(child) || child.box.w >= inner) return false;
  child.rel.x = pad;
  child.box.w = inner;
  return true;
}

/**
 * The lines of a wrapping grid or of a row of racks, laid across the width
 * the element has now. A line that is not spread is placed as measure placed
 * it -- from the left, or by align= -- against that width, so an element
 * widened by its parent keeps its own align=.
 */
function spreadLines(el, { lines, gap, pad, share, w }) {
  const own = spreads(el);
  if (!own && el.box.w === w && !lines.some((line) => line.length === 1 && spreads(line[0]))) return;
  const inner = el.box.w - pad * 2;
  for (const line of lines) {
    if (line.length === 1 && widen(line[0], pad, inner)) continue;
    let total = 0;
    for (const child of line) total += child.box.w;
    if (own && line.length > 1) {
      const between = (inner - total) / (line.length - 1);
      let x = pad;
      for (const child of line) {
        child.rel.x = x;
        x += child.box.w + between;
      }
      continue;
    }
    let x = pad + Math.max(0, inner - total - gap * (line.length - 1)) * share;
    for (const child of line) {
      child.rel.x = x;
      x += child.box.w + gap;
    }
  }
}

/**
 * A grid where a child names its cell keeps its columns lined up: with
 * spread, the spare width goes equally between the columns, so the last one
 * ends at the right edge; in a grid of one column each child is alone on its
 * line, and widens. Without spread the grid moves as one block, by align=.
 */
function spreadCells(el, { kids, grid, pad, share, w }) {
  const own = spreads(el);
  const cols = grid.xs.length;
  if (!own && el.box.w === w && !(cols === 1 && kids.some(spreads))) return;
  const inner = el.box.w - pad * 2;
  const spare = Math.max(0, el.box.w - pad - grid.right);
  if (cols === 1) {
    for (const child of kids) if (!widen(child, pad, inner)) child.rel.x = grid.xs[0] + spare * share;
    return;
  }
  const step = own ? spare / (cols - 1) : 0;
  const slack = own ? 0 : spare * share;
  for (let i = 0; i < kids.length; i++) {
    const c = grid.col[i];
    kids[i].rel.x = grid.xs[c] + c * step + slack;
  }
}

// ---------------------------------------------------------------- named cells

/**
 * A container one of whose children names its cell (cell=, read by the
 * parser) is drawn as a true grid: each column as wide as its widest child
 * and each line as tall as its tallest, so the columns line up and an empty
 * cell is a gap as big as its column and line. A container where no child
 * names a cell never comes here, and draws as it always has.
 */
function measureCells(el, kids, cols, pad, label, gap) {
  const grid = cellGrid(el, kids, cols, pad, label, gap);
  for (let i = 0; i < kids.length; i++) {
    kids[i].rel = { x: grid.xs[grid.col[i]], y: grid.ys[grid.line[i]] };
  }
  const w = Math.max(grid.right + pad, 120, widthOf(el) * U_PX);
  // align= moves the grid across the room the container has as one block:
  // moving each line on its own would undo the columns lining up.
  const share = ALIGN_SHARE[el.attrsEff.align] || 0;
  const slack = (w - pad - grid.right) * share;
  if (slack) for (const child of kids) child.rel.x += slack;
  el.box = { x: 0, y: 0, w, h: Math.max(grid.bottom + pad, heightOf(el) * U_PX) };
  el.flow = { kids, grid, pad, share, w };
}

/**
 * Where each shown child of `el` stands, cell by cell. Cells count from 1 at
 * the top left, `perLine` to a line (Infinity for one line), left to right
 * and then down. A child that names a cell stands in it; the others take the
 * free cells in file order, top left to bottom right. A cell named by a
 * child that is hidden (the filter) stays empty, so nothing else moves when
 * it goes, while children that name no cell close up as they always have.
 * A cell past the last child makes the grid bigger, the cells between left
 * empty.
 *
 * Returns each child's column and line (by its index in `kids`), the left
 * edge of every column and the top of every line, and the right and bottom
 * edges of the grid. Linear in the children: a set of the named cells and
 * one walk along the free ones, never a sort.
 */
function cellGrid(el, kids, perLine, pad, label, gap) {
  const named = new Set();
  let last = 0;
  for (const child of el.children) {
    if (child.cell) {
      named.add(child.cell);
      if (child.cell > last) last = child.cell;
    }
  }
  const col = new Array(kids.length);
  const line = new Array(kids.length);
  let next = 1;
  for (let i = 0; i < kids.length; i++) {
    let cell = kids[i].cell;
    if (!cell) {
      while (named.has(next)) next++;
      cell = next++;
      if (cell > last) last = cell;
    }
    if (perLine === Infinity) {
      col[i] = cell - 1;
      line[i] = 0;
    } else {
      col[i] = (cell - 1) % perLine;
      line[i] = Math.floor((cell - 1) / perLine);
    }
  }
  const cols = perLine === Infinity ? last : Math.min(perLine, last);
  const lines = perLine === Infinity ? 1 : Math.ceil(last / perLine);
  const colW = new Array(cols).fill(0);
  const lineH = new Array(lines).fill(0);
  let widest = 0;
  let tallest = 0;
  for (let i = 0; i < kids.length; i++) {
    const { w, h } = kids[i].box;
    if (w > colW[col[i]]) colW[col[i]] = w;
    if (h > lineH[line[i]]) lineH[line[i]] = h;
    if (w > widest) widest = w;
    if (h > tallest) tallest = h;
  }
  // A column with nothing in it is as wide as the widest child, and a line
  // with nothing in it as tall as the tallest: an empty cell is never a
  // sliver, and reads as the room one more child would take.
  const xs = new Array(cols);
  let x = pad;
  for (let c = 0; c < cols; c++) {
    xs[c] = x;
    x += (colW[c] || widest) + gap;
  }
  const ys = new Array(lines);
  let y = label + pad;
  for (let l = 0; l < lines; l++) {
    ys[l] = y;
    y += (lineH[l] || tallest) + gap;
  }
  return { col, line, xs, ys, right: x - gap, bottom: y - gap };
}

/**
 * The height u= asks of an element outside a rack, in U, or 0 for none.
 * A rack's u= is how many slots it has and a rack child's is how many it
 * fills, both handled where racks are laid out; everywhere else u= said
 * nothing at all -- `node pdu u=4` in a cage drew the same box as one
 * without it -- and now it is the height, on the scale the racks are drawn
 * to.
 */
function heightOf(el) {
  if (el.kind === 'rack' || el.uSize) return 0;
  return intAttr(el.attrs.u, 0, NUMBERS.u);
}

/**
 * The width w= asks of an element outside a rack, in U -- the scale u= is
 * drawn to -- or 0 for none. A rack and what is in it keep the rack's width.
 */
function widthOf(el) {
  if (el.kind === 'rack' || (el.parent && el.parent.kind === 'rack')) return 0;
  return intAttr(el.attrs.w, 0, NUMBERS.w);
}

function gridColumns(el, count) {
  // Read cols the way the parser checked it, so a value it warned about and
  // called ignored really is ignored here.
  const declared = intAttr(el.attrsEff.cols, 0, NUMBERS.cols);
  if (declared > 0) return declared;
  if (el.attrsEff.dir === 'y') return 1;
  // One line, however many: a named cell past the last child lengthens it
  // rather than starting a second.
  if (el.attrsEff.dir === 'x') return Infinity;
  // Rows stack vertically inside a room; everything else tends toward a square.
  if (el.kind === 'room') return 1;
  return Math.max(1, Math.ceil(Math.sqrt(count)));
}

// ---------------------------------------------------------------- floor tiles

// A room with layout=tiles stands each rack at its floor tile. The view is
// from the front, as everywhere else: one row of tiles is one line of rack
// faces, and the next row of tiles the next line down the page (or up, from a
// bottom corner). An empty tile is a gap one rack wide, and an empty row of
// tiles a gap as tall as a line. Each line leaves a row's label band above
// its racks and a row's padding below them, so a row in the room is boxed
// exactly as a row is anywhere else.
const TILE_GAP = GAP.row;                 // between two tiles of a row of them
const LINE_TOP = LABEL.row + PAD.row;     // above the racks of a line: a row's band
const LINE_BOTTOM = PAD.row;
const LINE_GAP = GAP.default;             // between two lines: the aisle
const AXIS_TOP = 14;                      // the tile numbers, along the top of the grid
const AXIS_SIDE = 26;                     // the row letters, down its side
const SIDE_GAP = GAP.default * 2;         // between the grid and what has no tile

// ---------------------------------------------------------------- the plan view

// The plan view (DV-021) draws every tile room from above: tiles are square,
// each rack is the square of the tile it stands on, with nothing drawn in it
// (its readings paint it, as a closed rack's do), and the lines of tiles
// touch, so the hall is as deep on the page as it is wide on the floor. Rows
// keep their frames and their bands, which fall in the aisle above them.
const PLAN_GAP = GAP.rack;                // between two racks' squares
const PLAN_LEAD = LABEL.row + PAD.row;    // above the first line: its rows' bands
export const PLAN_PITCH = RACK_W + PLAN_GAP;   // one tile from above, either way

let planView = false;   // this layout draws tile rooms from above
let frontWide = 0;      // the width the next rack measured is drawn at, from the front (DV-041); 0 for RACK_W
let planDepth = 0;      // > 0 while measuring inside such a room

// Tiling turned off in the viewer (DV-039) lays every tile room out in rows,
// as the same file with layout=tiles taken out would be. The file, and what
// the parser made of it, are not changed, so a tile room is still one -- for
// the inspector, Export plan and the next layout with tiling on -- and only
// this decides whether it is laid out on its tiles. Every test of el.tiles
// here goes through it.
let tilesOn = true;
const tileRoom = (el) => tilesOn && !!el.tiles;

// Packing (DV-048): a rack in a tile room with no tile to stand on -- none
// given, one it cannot be read from, one another rack already fills, one
// shift= moves off the floor -- is drawn beside the grid, outside the room's
// walls. With pack on it stands on free tiles inside the room instead, where
// there are any. Like tiling turned off, it is a way of looking: the file,
// and what the parser made of it (el.tile, el.cover), are not changed, so the
// inspector, Export plan and dccompact go on reading the file. Where a rack
// was packed is el.packed, this layout's only: cleared at the start of every
// layout, and set again by the next one that packs.
let packOn = false;
let packedLast = [];

/**
 * A rack's size from above (DV-022): the square of its tile, or with a
 * footprint= as much of the floor as that says -- whole tiles touching, as
 * two racks' squares would, or its real size where it gave one, so an
 * 800 mm rack is a third wider than a 600 mm one.
 */
export function planSize(rack) {
  const s = rack.span;
  if (!s) return { w: RACK_W, h: RACK_W };
  return { w: Math.max(4, s.w * PLAN_PITCH - PLAN_GAP), h: Math.max(4, s.d * PLAN_PITCH - PLAN_GAP) };
}

/** A rack seen from above: what it covers of the floor, its contents not laid out. */
function measureFootprint(el) {
  el.shown = [];
  el.footprint = true;
  if (el.flow) el.flow = null;
  if (el.tileView) el.tileView = null;
  const { w, h } = planSize(el);
  el.box = { x: 0, y: 0, w, h };
}

// The scale bar under a tile room seen from above, where its tile= gives the
// tile's real size: a round length, in metres -- or in feet, for a room whose
// tile is in inches or feet -- the longest that fits in half the grid.
const SCALE_GAP = 12;                     // between the room's contents and the bar
const SCALE_BAR = 5;                      // the bar's thickness
const SCALE_TEXT = 14;                    // under it, its figures
const SCALE_METRES = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const SCALE_FEET = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];

/**
 * The bar for a room whose tiles are `size.mm` across, each `pitch` world
 * units on the page, under a grid `width` units wide: where it starts, how
 * long it is, how many segments it is cut into, and what it says.
 */
export function scaleBar(size, pitch, width) {
  const feet = size.imperial;
  const per = (pitch / size.mm) * (feet ? 304.8 : 1000);   // world units in a metre, or a foot
  const steps = feet ? SCALE_FEET : SCALE_METRES;
  let value = steps[0];
  for (const v of steps) if (v * per <= width / 2) value = v;
  const lead = Number(String(value).replace(/^0\.?0*/, '')[0]);
  return {
    w: value * per,
    h: SCALE_BAR,
    segments: lead === 5 ? 5 : 2,
    label: `${value} ${feet ? 'ft' : 'm'}`,
    tile: `tile ${size.text}`,
    textH: SCALE_TEXT,
  };
}

/** A rack's height when it is open, whether it is or not: what sets the line height. */
const rackHeight = (rack) => labelOf('rack') + (rack.uHeight || 42) * U_PX + padOf('rack') * 2;

const union = (a, b) => (!a ? b : !b ? a : {
  x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1),
});

// ---------------------------------------------------------- hot and cold aisles

// The side a rack before an aisle (above it, or left of it) faces to face it,
// and the side a rack after it (below, or right) does -- for an aisle that
// runs across the page ('x') and one that runs down it ('y').
const TOWARDS = { x: ['south', 'north'], y: ['east', 'west'] };

/**
 * The aisles of a tile room seen from above (DV-023). An aisle is a run of
 * whole lines of tiles with no rack on them between two lines of racks: across
 * the page, where a line is a row of tiles, or down it, where it is a column.
 * It is cold where every rack along both sides of it has its front towards it
 * and none of them blows its hot air out of its front (hot=front), and
 * unmarked otherwise: a rack facing along it, or one that does not say which
 * way it faces, makes it neither, and so does any hot floor reaching into it
 * (DV-052: hot wins). Hot floor is no longer an aisle between two lines of
 * backs: it is hotFloor's, below, rack by rack. A footprint counts every tile
 * it covers. All of it is in the page's terms -- north is up the page,
 * whatever corner tile_start= puts tile A1 in -- and every rack on a tile
 * counts, shown or not, so nothing changes when one is hidden.
 *
 * @param grid  the rows and tile numbers the room's grid runs between
 *   ({ rowMin, rowMax, colMin, colMax }), when that differs from what its
 *   racks' footprints reach -- an extent= or a device on the floor (DV-024)
 *   reaches past them, and from the front no footprint counts (DV-026) -- so
 *   the lines and columns returned are counted from the grid's edge; without
 *   it, from the farthest any footprint reaches.
 * @returns [{ along, from, to, start, end, own, kind, lines }] -- along 'x':
 *   the aisle runs across the page, from..to are the page's lines of tiles it
 *   is (0 at the top) and start..end the columns its racks reach along it (0
 *   at the left); along 'y', the same turned. own is { start, end } for the
 *   tiles those racks stand on themselves, their footprints left out, which
 *   is as far as they reach from the front (DV-026). kind is 'cold' or null,
 *   and lines the rows of tiles (letters) or tile numbers it is, in page
 *   order.
 * @param hot  the room's hot floor, as hotFloor(tiles, grid) gives it, where
 *   the caller has it already; worked out here otherwise.
 */
export function tileAisles(tiles, grid = null, hot = null) {
  const { racks, flipX, flipY } = tiles;
  if (!racks.length) return [];
  let rowMin = Infinity;
  let rowMax = -Infinity;
  let colMin = Infinity;
  let colMax = -Infinity;
  for (const { cover } of racks) {
    rowMin = Math.min(rowMin, cover.r0);
    rowMax = Math.max(rowMax, cover.r1);
    colMin = Math.min(colMin, cover.c0);
    colMax = Math.max(colMax, cover.c1);
  }
  const pageY = (row) => (flipY ? rowMax - row : row - rowMin);
  const pageX = (col) => (flipX ? colMax - col : col - colMin);
  // Each rack as the page's lines (y) and columns (x) it covers, and the
  // ones its own tile is on (from the front it stands only there).
  const rects = racks.map((rack) => {
    const { row, col } = rack.tile;
    const { r0, c0, r1, c1 } = rack.cover;
    const [ya, yb, xa, xb] = [pageY(r0), pageY(r1), pageX(c0), pageX(c1)];
    return { facing: rack.facing || null, hot: rack.hot || 'back', y0: Math.min(ya, yb), y1: Math.max(ya, yb), x0: Math.min(xa, xb), x1: Math.max(xa, xb), oy: pageY(row), ox: pageX(col) };
  });
  const out = [];
  for (const along of ['x', 'y']) {
    const n = along === 'x' ? rowMax - rowMin + 1 : colMax - colMin + 1;
    const [lo, hi, a0, a1, oa] = along === 'x' ? ['y0', 'y1', 'x0', 'x1', 'ox'] : ['x0', 'x1', 'y0', 'y1', 'oy'];
    const used = new Uint8Array(n);
    const endsOn = Array.from({ length: n }, () => []);     // racks whose last line is this one
    const startsOn = Array.from({ length: n }, () => []);   // and whose first is
    for (const r of rects) {
      used.fill(1, r[lo], r[hi] + 1);
      endsOn[r[hi]].push(r);
      startsOn[r[lo]].push(r);
    }
    const [before, after] = TOWARDS[along];
    for (let i = 1; i < n - 1; i++) {
      if (used[i]) continue;
      let j = i;
      while (j + 1 < n && !used[j + 1]) j++;
      // The first and last lines always hold a rack, so the run is between
      // two; and nothing on the line before it reaches into it, so every rack
      // there ends on that line, as every one after it starts on its line.
      const sides = [...endsOn[i - 1], ...startsOn[j + 1]];
      let cold = true;
      let start = Infinity;
      let end = -Infinity;
      const own = { start: Infinity, end: -Infinity };
      for (const r of sides) {
        const first = r[hi] === i - 1;
        if (r.facing !== (first ? before : after) || r.hot === 'front') cold = false;
        start = Math.min(start, r[a0]);
        end = Math.max(end, r[a1]);
        own.start = Math.min(own.start, r[oa]);
        own.end = Math.max(own.end, r[oa]);
      }
      const lines = [];
      for (let k = i; k <= j; k++) {
        lines.push(along === 'x' ? tileRowLetters(flipY ? rowMax - k : rowMin + k) : String(flipX ? colMax - k : colMin + k));
      }
      out.push({ along, from: i, to: j, start, end, own, kind: cold ? 'cold' : null, lines });
      i = j;
    }
  }
  // Counted from the grid's edge rather than the racks': the lines either
  // side of the racks that the grid reaches past them, or, from the front,
  // short of them where tile_start= flips the page and a footprint ran on.
  if (grid) {
    const down = flipY ? grid.rowMax - rowMax : rowMin - grid.rowMin;
    const across = flipX ? grid.colMax - colMax : colMin - grid.colMin;
    for (const a of out) {
      const [on, along] = a.along === 'x' ? [down, across] : [across, down];
      a.from += on;
      a.to += on;
      a.start += along;
      a.end += along;
      a.own.start += along;
      a.own.end += along;
    }
  }
  // Hot wins (DV-052) on the tiles it reaches: a cold aisle keeps its mark
  // on the rest of its floor, as `hotIn`, the hot floor in it, in the page's
  // tiles, says; one hot floor covers all of is not cold.
  const areas = hot || hotFloor(tiles, grid);
  for (const a of out) {
    a.hotIn = [];
    if (a.kind !== 'cold') continue;
    const [x0, x1, y0, y1] = a.along === 'x' ? [a.start, a.end + 1, a.from, a.to + 1] : [a.from, a.to + 1, a.start, a.end + 1];
    for (const area of areas) {
      for (const r of area.rects) {
        const [ix0, ix1] = [Math.max(x0, r.x), Math.min(x1, r.x + r.w)];
        const [iy0, iy1] = [Math.max(y0, r.y), Math.min(y1, r.y + r.h)];
        if (ix1 - ix0 > HOT_EPS && iy1 - iy0 > HOT_EPS) a.hotIn.push({ x: ix0, y: iy0, w: ix1 - ix0, h: iy1 - iy0 });
      }
    }
    if (a.hotIn.length && !shapeOf([{ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }], a.hotIn).rects.length) a.kind = null;
  }
  return out;
}

// ---------------------------------------------------------- the hot floor

/** How close two edges are to be one, in tiles (stand.js's EPS). */
const HOT_EPS = 1e-6;
/** An edge rounded so that two worked out two ways are one value. */
const snap = (v) => Math.round(v * 1e6) / 1e6 + 0;
// A tile of the page as one number, where x and y may be negative (stand.js's
// coordinates run negative where tile_start= turns the numbers or letters).
const CELL_OFF = 1 << 16;
const CELL_SPAN = 1 << 18;
const cellKey = (X, Y) => (X + CELL_OFF) * CELL_SPAN + (Y + CELL_OFF);

/**
 * The union of some rectangles ({ x, y, w, h }, all in one unit), as three
 * things: `rects`, the same floor in rectangles that do not overlap (each a
 * run along one row of it, as tall as the rows it repeats in), so a faint
 * tint is never laid twice; `outline`, the line round it, as segments
 * { x0, y0, x1, y1 }; and `biggest`, the largest rectangle inside it, where
 * its name goes. Empty, with biggest null, for no floor at all.
 */
export const unionOf = (rects) => shapeOf(rects, []);

/** As unionOf, of the floor in `rects` and in none of `holes`. */
export function shapeOf(rects, holes) {
  const edges = (r) => ({ x0: snap(r.x), y0: snap(r.y), x1: snap(r.x + r.w), y1: snap(r.y + r.h) });
  const list = rects.map(edges).filter((r) => r.x1 - r.x0 > HOT_EPS && r.y1 - r.y0 > HOT_EPS);
  const cut = holes.map(edges).filter((r) => r.x1 - r.x0 > HOT_EPS && r.y1 - r.y0 > HOT_EPS);
  if (!list.length) return { rects: [], outline: [], biggest: null };
  const xs = [...new Set([...list, ...cut].flatMap((r) => [r.x0, r.x1]))].sort((a, b) => a - b);
  const ys = [...new Set([...list, ...cut].flatMap((r) => [r.y0, r.y1]))].sort((a, b) => a - b);
  const xAt = new Map(xs.map((x, k) => [x, k]));
  const yAt = new Map(ys.map((y, k) => [y, k]));
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const cells = Array.from({ length: ny }, () => new Uint8Array(nx));
  for (const r of list) {
    for (let a = yAt.get(r.y0); a < yAt.get(r.y1); a++) cells[a].fill(1, xAt.get(r.x0), xAt.get(r.x1));
  }
  for (const r of cut) {
    for (let a = yAt.get(r.y0); a < yAt.get(r.y1); a++) cells[a].fill(0, xAt.get(r.x0), xAt.get(r.x1));
  }
  if (!cells.some((row) => row.includes(1))) return { rects: [], outline: [], biggest: null };
  // The runs along each row, carried down while the next row repeats them.
  const runs = [];
  let open = new Map();
  for (let a = 0; a <= ny; a++) {
    const next = new Map();
    for (let b = 0; a < ny && b < nx; b++) {
      if (!cells[a][b]) continue;
      let e = b;
      while (e + 1 < nx && cells[a][e + 1]) e++;
      const key = `${b},${e}`;
      const was = open.get(key);
      if (was) {
        was.y1 = ys[a + 1];
        open.delete(key);
        next.set(key, was);
      } else next.set(key, { x0: xs[b], y0: ys[a], x1: xs[e + 1], y1: ys[a + 1] });
      b = e;
    }
    for (const r of open.values()) runs.push(r);
    open = next;
  }
  runs.sort((p, q) => p.y0 - q.y0 || p.x0 - q.x0);
  // The line round it: wherever a cell of it meets one that is not.
  const on = (a, b) => a >= 0 && b >= 0 && a < ny && b < nx && cells[a][b] === 1;
  const outline = [];
  for (let a = 0; a <= ny; a++) {
    let run = null;
    for (let b = 0; b < nx; b++) {
      if (on(a - 1, b) === on(a, b)) run = null;
      else if (run) run.x1 = xs[b + 1];
      else outline.push(run = { x0: xs[b], y0: ys[a], x1: xs[b + 1], y1: ys[a] });
    }
  }
  for (let b = 0; b <= nx; b++) {
    let run = null;
    for (let a = 0; a < ny; a++) {
      if (on(a, b - 1) === on(a, b)) run = null;
      else if (run) run.y1 = ys[a + 1];
      else outline.push(run = { x0: xs[b], y0: ys[a], x1: xs[b], y1: ys[a + 1] });
    }
  }
  // The largest rectangle in it: row by row, each column's height of floor
  // ending there, and the largest rectangle under that skyline.
  let biggest = null;
  let best = 0;
  const height = new Float64Array(nx);
  for (let a = 0; a < ny; a++) {
    for (let b = 0; b < nx; b++) height[b] = cells[a][b] ? height[b] + (ys[a + 1] - ys[a]) : 0;
    const stack = [];
    for (let b = 0; b <= nx; b++) {
      const h = b < nx ? height[b] : 0;
      let start = b;
      while (stack.length && stack[stack.length - 1].h >= h) {
        const top = stack.pop();
        const area = top.h * (xs[b] - xs[top.start]);
        if (top.h > 0 && area > best + HOT_EPS * HOT_EPS) {
          best = area;
          biggest = { x: xs[top.start], y: snap(ys[a + 1] - top.h), w: snap(xs[b] - xs[top.start]), h: snap(top.h) };
        }
        start = top.start;
      }
      stack.push({ start, h });
    }
  }
  return { rects: runs.map((r) => ({ x: r.x0, y: r.y0, w: snap(r.x1 - r.x0), h: snap(r.y1 - r.y0) })), outline, biggest };
}

/**
 * The hot floor of a tile room (DV-052). Every rack that says which way it
 * faces blows its hot air out of its back -- or its front, where hot= says,
 * and nowhere where it says hot=none -- and the floor that side of it is hot:
 * straight out from that edge, as wide as the rack is across it, until it
 * meets the next rack, a device on the floor, a building column or a wall.
 * Walls are the room's outline= or extent=; a room with neither has the edge
 * of what is on its floor (its racks, its devices, what is marked on it and
 * its labels) for walls. A door, a tile kept clear, a cable tray and a label
 * stop nothing: the air goes over them. Each part of the rack's edge goes as
 * far as it can, so a rack half across from another heats the floor beside
 * it on past it. Where the floor behind racks touches, it is one area.
 *
 * Everything is worked out from where each rack really stands (stand.js:
 * its footprint in its tiles, flush= and all), so a rack standing on its
 * front leaves its own tiles' floor behind it hot too. A rack with no face
 * has no hot side. Every rack on a tile counts, shown or not, so filtering or
 * closing a row changes nothing.
 *
 * @param tiles  the room's tiles ({ racks, devices, floor, labels, flipX,
 *   flipY }), its racks each with { cover, spot, facing, hot }: room.tiles,
 *   or the same with packed racks (DV-048) among its racks.
 * @param grid  the rows and tile numbers the page's lines are counted from
 *   ({ rowMin, rowMax, colMin, colMax }), as tileAisles takes it; without it,
 *   from the farthest any rack's footprint reaches.
 * @returns [{ kind: 'hot', rects, outline, biggest, along, tiles, racks }] --
 *   rects, outline and biggest as unionOf gives them, in the page's tiles
 *   (0 at the grid's top left); along 'x' where its biggest rectangle is wider
 *   than tall, so its name runs across the page, else 'y'; tiles the page's
 *   tiles at least half hot, as { i, j } (line, column), for the front view;
 *   racks those whose hot air it is, in the order the room lists them.
 */
export function hotFloor(tiles, grid = null) {
  const { racks, flipX, flipY } = tiles;
  const devices = tiles.devices || [];
  const floor = tiles.floor || null;
  const heating = racks.filter((r) => r.facing && (r.hot || 'back') !== 'none' && sidesOf(r.facing));
  if (!heating.length) return [];
  // Where each thing stands on the page, in stand.js's tiles.
  const boxOf = (r) => {
    const b = pageBox(r.cover, flipX, flipY);
    const s = r.spot;
    return s ? { x0: b.x0 + s.x, y0: b.y0 + s.y, x1: b.x0 + s.x + s.w, y1: b.y0 + s.y + s.h } : b;
  };
  // What stops hot air, by the tiles it is on.
  const index = new Map();
  const register = (o) => {
    for (let X = Math.floor(o.x0 + HOT_EPS); X <= Math.ceil(o.x1 - HOT_EPS) - 1; X++) {
      for (let Y = Math.floor(o.y0 + HOT_EPS); Y <= Math.ceil(o.y1 - HOT_EPS) - 1; Y++) {
        const k = cellKey(X, Y);
        const list = index.get(k);
        if (list) list.push(o);
        else index.set(k, [o]);
      }
    }
  };
  const boxes = new Map();
  for (const r of racks) {
    const b = { ...boxOf(r), el: r };
    boxes.set(r, b);
    register(b);
  }
  for (const d of devices) register({ ...boxOf(d), el: d });
  // The walls, and the building's columns.
  const shape = floor && floor.shape ? floor.shape : null;
  let bounds = null;
  if (!shape) {
    const grow = (a) => {
      bounds = !bounds ? { r0: a.r0, c0: a.c0, r1: a.r1, c1: a.c1 } : {
        r0: Math.min(bounds.r0, a.r0), c0: Math.min(bounds.c0, a.c0), r1: Math.max(bounds.r1, a.r1), c1: Math.max(bounds.c1, a.c1),
      };
    };
    for (const r of racks) grow(r.cover);
    for (const d of devices) grow(d.cover);
    if (floor) for (const a of [...floor.columns, ...floor.doors, ...floor.nogo]) grow(a);
    for (const a of tiles.labels || []) grow(a);
  }
  const columns = new Set();
  for (const a of floor ? floor.columns : []) {
    for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) columns.add(tileKey(r, c));
  }
  const open = (X, Y) => {
    const c = flipX ? -X : X;
    const r = flipY ? -Y : Y;
    if (columns.has(tileKey(r, c))) return false;
    return shape ? shape.some((a) => r >= a.r0 && r <= a.r1 && c >= a.c0 && c <= a.c1)
      : r >= bounds.r0 && r <= bounds.r1 && c >= bounds.c0 && c <= bounds.c1;
  };
  // Each rack's hot air, line of tiles by line of tiles out from its hot
  // edge: whatever is in the way, nearest first, ends the part of the edge it
  // is across, and the rest goes on.
  const strips = [];
  const LIMIT = TILE_ROW_LETTERS * 26 + TILE_COL_MAX + 2;
  for (const r of heating) {
    const side = sidesOf(r.facing)[r.hot === 'front' ? 'front' : 'back'];
    const box = boxes.get(r);
    const axis = side[0];
    const lat = axis === 'x' ? 'y' : 'x';
    const dir = side[1] === '0' ? -1 : 1;
    const e = box[side];
    const near = (o) => (dir < 0 ? Math.min(o[`${axis}1`], e) : Math.max(o[`${axis}0`], e));
    let left = [[box[`${lat}0`], box[`${lat}1`]]];
    let L = dir < 0 ? Math.ceil(e - HOT_EPS) - 1 : Math.floor(e + HOT_EPS);
    for (let steps = 0; left.length && steps < LIMIT; steps++, L += dir) {
      const seen = new Set();
      const found = [];
      for (const [a, b] of left) {
        for (let k = Math.floor(a + HOT_EPS); k <= Math.ceil(b - HOT_EPS) - 1; k++) {
          const [X, Y] = axis === 'y' ? [k, L] : [L, k];
          if (!open(X, Y)) found.push({ x0: X, y0: Y, x1: X + 1, y1: Y + 1 });
          for (const o of index.get(cellKey(X, Y)) || []) {
            if (o.el === r || seen.has(o)) continue;
            seen.add(o);
            found.push(o);
          }
        }
      }
      const ahead = found.filter((o) => (dir < 0 ? o[`${axis}0`] < e - HOT_EPS : o[`${axis}1`] > e + HOT_EPS))
        .sort((p, q) => Math.abs(near(p) - e) - Math.abs(near(q) - e));
      for (const o of ahead) {
        const stop = near(o);
        const next = [];
        for (const [a, b] of left) {
          const lo = Math.max(a, o[`${lat}0`]);
          const hi = Math.min(b, o[`${lat}1`]);
          if (hi - lo <= HOT_EPS) {
            next.push([a, b]);
            continue;
          }
          if (Math.abs(stop - e) > HOT_EPS) {
            const [d0, d1] = [Math.min(e, stop), Math.max(e, stop)];
            strips.push(axis === 'y' ? { x0: lo, x1: hi, y0: d0, y1: d1, rack: r } : { x0: d0, x1: d1, y0: lo, y1: hi, rack: r });
          }
          if (lo - a > HOT_EPS) next.push([a, lo]);
          if (b - hi > HOT_EPS) next.push([hi, b]);
        }
        left = next;
        if (!left.length) break;
      }
    }
  }
  if (!strips.length) return [];
  // Strips that touch along an edge, or overlap, are one area.
  const parent = strips.map((_, k) => k);
  const find = (k) => {
    while (parent[k] !== k) {
      parent[k] = parent[parent[k]];
      k = parent[k];
    }
    return k;
  };
  const touch = (a, b) => {
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return ox >= -HOT_EPS && oy >= -HOT_EPS && (ox > HOT_EPS || oy > HOT_EPS);
  };
  const buckets = new Map();
  strips.forEach((s, k) => {
    for (let X = Math.floor(s.x0 - HOT_EPS); X <= Math.floor(s.x1 + HOT_EPS); X++) {
      for (let Y = Math.floor(s.y0 - HOT_EPS); Y <= Math.floor(s.y1 + HOT_EPS); Y++) {
        const key = cellKey(X, Y);
        const list = buckets.get(key);
        if (!list) {
          buckets.set(key, [k]);
          continue;
        }
        for (const j of list) if (touch(strips[j], s)) parent[find(j)] = find(k);
        list.push(k);
      }
    }
  });
  // Counted from the grid's top left, as tileAisles counts its lines.
  let [x0, y0] = [0, 0];
  if (grid) {
    x0 = flipX ? -grid.colMax : grid.colMin;
    y0 = flipY ? -grid.rowMax : grid.rowMin;
  } else {
    let [rowMin, rowMax, colMin, colMax] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { cover } of racks) {
      rowMin = Math.min(rowMin, cover.r0);
      rowMax = Math.max(rowMax, cover.r1);
      colMin = Math.min(colMin, cover.c0);
      colMax = Math.max(colMax, cover.c1);
    }
    x0 = flipX ? -colMax : colMin;
    y0 = flipY ? -rowMax : rowMin;
  }
  const groups = new Map();
  strips.forEach((s, k) => {
    const root = find(k);
    const list = groups.get(root);
    if (list) list.push(s);
    else groups.set(root, [s]);
  });
  const order = new Map(racks.map((r, k) => [r, k]));
  const areas = [];
  for (const list of groups.values()) {
    const u = unionOf(list.map((s) => ({ x: s.x0 - x0, y: s.y0 - y0, w: s.x1 - s.x0, h: s.y1 - s.y0 })));
    if (!u.rects.length) continue;
    // The tiles at least half hot, for the front view, which draws whole tiles.
    const share = new Map();
    for (const r of u.rects) {
      for (let j = Math.floor(r.x + HOT_EPS); j <= Math.ceil(r.x + r.w - HOT_EPS) - 1; j++) {
        for (let i = Math.floor(r.y + HOT_EPS); i <= Math.ceil(r.y + r.h - HOT_EPS) - 1; i++) {
          const part = (Math.min(j + 1, r.x + r.w) - Math.max(j, r.x)) * (Math.min(i + 1, r.y + r.h) - Math.max(i, r.y));
          const key = cellKey(j, i);
          share.set(key, { i, j, part: (share.has(key) ? share.get(key).part : 0) + part });
        }
      }
    }
    const half = [...share.values()].filter((c) => c.part >= 0.5 - HOT_EPS).map(({ i, j }) => ({ i, j }))
      .sort((p, q) => p.i - q.i || p.j - q.j);
    const from = [...new Set(list.map((s) => s.rack))].sort((p, q) => order.get(p) - order.get(q)).map((r) => r.el || r);
    const { biggest } = u;
    areas.push({ kind: 'hot', ...u, along: biggest.w >= biggest.h ? 'x' : 'y', tiles: half, racks: from });
  }
  return areas.sort((p, q) => p.rects[0].y - q.rects[0].y || p.rects[0].x - q.rects[0].x);
}

/** Every rack, or device on the floor (DV-024), beneath `el` that stands on a tile, shown or not -- a packed one included (DV-048). */
function tileRacksIn(el, out = []) {
  for (const child of el.children) {
    if (child.tile || child.packed) out.push(child);
    else if (child.kind !== 'rack' && !tileRoom(child)) tileRacksIn(child, out);
  }
  return out;
}

/**
 * The racks the pack switch stood on tiles in a tile room (DV-048), as the
 * last layout drew it, in file order: none while pack is off or the room is
 * drawn in rows, since every layout clears what the one before packed. A
 * tile room inside it packs its own. The inspector measures a tray round
 * them, as the drawing does.
 */
export function packedIn(room) {
  const out = [];
  const walk = (el) => {
    for (const child of el.children) {
      if (child.packed) out.push(child);
      else if (child.kind !== 'rack' && !child.tray && !child.tile && !child.tiles) walk(child);
    }
  };
  walk(room);
  return out;
}

// Where a rack stands in a tile room, as this layout draws it: the tile, the
// tiles and the place in them its line gives, or, for a rack with none,
// those packing gave it (DV-048).
const tileOf = (el) => el.tile || (el.packed ? el.packed.tile : null);
const coverOf = (el) => (el.tile ? el.cover : el.packed ? el.packed.cover : null);

// A tile as one number, for the sets below: rows and numbers never reach it.
const TILE_KEY = TILE_COL_MAX + 1;
const tileKey = (r, c) => r * TILE_KEY + c;
const LAST_ROW = TILE_ROW_LETTERS * 26;

/**
 * Packs a tile room (DV-048): stands every rack in it that has no tile of its
 * own on free tiles inside the room, as `el.packed` = { tile, cover, spot,
 * how }, in the order the file lists them, and returns them. Every rack is
 * packed, shown or not, so filtering one or closing a row moves no other.
 *
 * - The room's floor is its outline= or extent=. A room with neither has no
 *   walls: its floor is as big as it needs to be, and grows by new lines.
 * - A free tile is on that floor, not a column, a door or a tile kept clear
 *   (nogo=), and no rack or device the file places -- or packing placed
 *   before -- stands on it, even in part. A packed rack takes whole tiles of
 *   its own, as many as its footprint covers.
 * - A rack whose row has racks on tiles takes the free tile nearest its
 *   place along that row's line: after the rack listed before it, or before
 *   the one listed after it. So a gap in a row fills first.
 * - The rest -- racks directly under the room, the racks of a row with no
 *   tile at all, and a row's racks with no room left on its line -- go on new
 *   lines, one row to a line, from the first tile of the floor, with an
 *   empty line as an aisle either side: after the last line anything stands
 *   on, or in a room with walls anywhere else on its floor there is room.
 * - In a room with walls and no such line left, what is left takes the
 *   first free tiles there are, line by line, aisle or not.
 * - What finds no free tile stays beside the grid, as it is drawn unpacked.
 */
function packRoom(room) {
  const t = room.tiles;
  const { flipX, flipY } = t;
  const floor = t.floor;
  const shape = floor && floor.shape ? floor.shape : null;
  // What has no tile: every rack in the room, but not in a tile room of its
  // own, nor in a rack, nor a cable tray, in the order the file lists them.
  const loose = [];
  const walk = (el) => {
    for (const child of el.children) {
      if (child.kind === 'rack') {
        if (!child.tile) loose.push(child);
      } else if (!child.tray && !child.tile && !tileRoom(child)) {
        walk(child);
      }
    }
  };
  walk(room);
  if (!loose.length) return [];
  // A room laid out twice in one layout (spread=yes) packs afresh each time.
  for (const el of loose) el.packed = undefined;

  // What already stands on the floor, by tile, and the tiles it marks to be
  // kept clear; and how far, along each way, anything stands.
  const taken = new Set();
  let rowMin = Infinity;
  let rowMax = -Infinity;
  let colMin = Infinity;
  let colMax = -Infinity;
  const usedLines = new Set();
  const take = ({ r0, c0, r1, c1 }) => {
    for (let r = r0; r <= r1; r++) {
      usedLines.add(r);
      for (let c = c0; c <= c1; c++) taken.add(tileKey(r, c));
    }
    rowMin = Math.min(rowMin, r0);
    rowMax = Math.max(rowMax, r1);
    colMin = Math.min(colMin, c0);
    colMax = Math.max(colMax, c1);
  };
  for (const el of [...t.racks, ...t.devices]) take(el.cover);
  const marked = new Set();
  if (floor) {
    for (const a of [...floor.columns, ...floor.doors, ...floor.nogo]) {
      for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) marked.add(tileKey(r, c));
    }
  }
  // The floor's own reach, with walls: the lines and the tiles along them it has.
  let floorRows = null;
  let floorCols = null;
  if (shape) {
    floorRows = [Infinity, -Infinity];
    floorCols = [Infinity, -Infinity];
    for (const a of shape) {
      floorRows = [Math.min(floorRows[0], a.r0), Math.max(floorRows[1], a.r1)];
      floorCols = [Math.min(floorCols[0], a.c0), Math.max(floorCols[1], a.c1)];
    }
  }
  const onFloor = (r, c) => {
    if (r < 1 || c < 1 || r > LAST_ROW || c > TILE_COL_MAX) return false;
    if (!shape) return true;
    for (const a of shape) if (r >= a.r0 && r <= a.r1 && c >= a.c0 && c <= a.c1) return true;
    return false;
  };
  const free = (cover) => {
    for (let r = cover.r0; r <= cover.r1; r++) {
      for (let c = cover.c0; c <= cover.c1; c++) {
        const k = tileKey(r, c);
        if (taken.has(k) || marked.has(k) || !onFloor(r, c)) return false;
      }
    }
    return true;
  };

  const sizeOf = (el) => ({ rows: el.span ? el.span.rows : 1, cols: el.span ? el.span.cols : 1 });
  const packed = [];
  // Stands a rack on `cover`, its own tile `tile`: where in those tiles, as
  // the parser stands one there with nothing else on them (stand.js).
  const stand = (el, tile, cover, how) => {
    const facing = el.facing || null;
    const w = el.span ? el.span.w : 1;
    const h = el.span ? el.span.d : 1;
    const f = flushOf(facing, flipX, flipY, el.span ? flushFrom(el) : null);
    const box = pageBox(cover, flipX, flipY);
    const at = fitIn(box, w, h, [], { right: f.right, bottom: f.bottom, first: depthAxis(facing) }) || { x: box.x0, y: box.y0 };
    // (+ 0: never -0, which reads as a place of its own.)
    el.packed = { tile, cover, spot: { x: at.x - box.x0 + 0, y: at.y - box.y0 + 0, w, h }, how };
    take(cover);
    packed.push(el);
  };

  // 1. A row with racks on tiles: the line most of them stand on (the first
  // listed of those, on a tie), and which way along it the row runs.
  const lines = new Map();
  const lineOf = (row) => {
    if (lines.has(row)) return lines.get(row);
    const count = new Map();
    let first = null;
    let last = null;
    for (const c of row.children) {
      if (!c.tile || c.kind !== 'rack') continue;
      count.set(c.tile.row, (count.get(c.tile.row) || 0) + 1);
      if (!first) first = c;
      last = c;
    }
    let line = null;
    if (first) {
      let best = 0;
      for (const [r, n] of count) if (n > best) [line, best] = [r, n];
      line = { row: line, dir: last.tile.col < first.tile.col ? -1 : 1, start: first.tile.col };
    }
    lines.set(row, line);
    return line;
  };
  // The nearest rack listed before `el` in its row that stands on a tile,
  // and the nearest after it, packed ones included.
  const neighbours = (el) => {
    const kids = el.parent.children;
    const at = kids.indexOf(el);
    let before = null;
    let after = null;
    for (let i = at - 1; i >= 0 && !before; i--) if (kids[i].kind === 'rack' && tileOf(kids[i])) before = kids[i];
    for (let i = at + 1; i < kids.length && !after; i++) if (kids[i].kind === 'rack' && tileOf(kids[i])) after = kids[i];
    return { before, after };
  };
  // How far along a line to look for a free tile: the floor's tiles on it,
  // or, with no walls, as far beyond what stands there as the racks to pack.
  const reachAlong = () => (floorCols ? floorCols
    : [Math.max(1, (colMin <= colMax ? colMin : 1) - loose.length * 2), Math.min(TILE_COL_MAX, (colMax >= colMin ? colMax : 1) + loose.length * 4)]);
  const later = [];
  for (const el of loose) {
    const line = el.parent !== room ? lineOf(el.parent) : null;
    if (!line) {
      later.push(el);
      continue;
    }
    const { before, after } = neighbours(el);
    const target = before ? tileOf(before).col + line.dir : after ? tileOf(after).col - line.dir : line.start;
    const { rows, cols } = sizeOf(el);
    const [lo, hi] = reachAlong();
    let done = false;
    // Outward from where it belongs, a step along the row first.
    for (let d = 0; !done && (target - d >= lo || target + d <= hi); d++) {
      for (const col of d ? [target + d * line.dir, target - d * line.dir] : [target]) {
        if (col < lo || col > hi) continue;
        const cover = coverFrom(line.row, col, rows, cols, el.facing || null, flipX, flipY);
        if (!free(cover)) continue;
        stand(el, { row: line.row, col }, cover, 'row');
        done = true;
        break;
      }
    }
    if (!done) later.push(el);
  }
  if (!later.length) return packed;

  // 2. New lines, one row to a line, an empty line either side. In a room
  // with walls, after the last line anything stands on, then from the floor's
  // first line; with none, after the last line, as far as it takes.
  const groups = [];
  const byRow = new Map();
  for (const el of later) {
    let g = byRow.get(el.parent);
    if (!g) {
      g = [];
      byRow.set(el.parent, g);
      groups.push(g);
    }
    g.push(el);
  }
  // Whether a line, and the lines either side of it, have nothing on them.
  const lineFree = (r) => !usedLines.has(r - 1) && !usedLines.has(r) && !usedLines.has(r + 1);
  // The lines a new one may be, in the order they are tried, from `from`:
  // with walls, each of the floor's once, round to its first; with none, on
  // past the last.
  const linesFrom = function* (from) {
    if (floorRows) {
      for (let r = Math.max(from, floorRows[0]); r <= floorRows[1]; r++) yield r;
      for (let r = floorRows[0]; r < Math.min(from, floorRows[1] + 1); r++) yield r;
      return;
    }
    for (let r = Math.max(1, from); r <= LAST_ROW; r++) yield r;
  };
  // The tile front-left of a rack on `cover`: the corner its line would give.
  const tileFor = (el, cover, rows, cols) => {
    for (const row of [cover.r0, cover.r1]) {
      for (const col of [cover.c0, cover.c1]) {
        const c = coverFrom(row, col, rows, cols, el.facing || null, flipX, flipY);
        if (c.r0 === cover.r0 && c.c0 === cover.c0 && c.r1 === cover.r1 && c.c1 === cover.c1) return { row, col };
      }
    }
    return { row: cover.r0, col: cover.c0 };
  };
  const firstCol = () => (floorCols ? floorCols[0] : colMin <= colMax ? colMin : 1);
  // With no walls, a new line is as long as its row: never longer than every
  // rack to pack side by side, past what stands there and what is marked.
  const spare = loose.reduce((n, el) => n + sizeOf(el).cols, 0) + marked.size;
  const lastCol = floorCols ? floorCols[1] : Math.min(TILE_COL_MAX, Math.max(colMax, 1) + spare);
  // Stands `el` on line `line`, at the first free tiles from `col` on; true if it fits.
  const along = (el, line, col) => {
    const { rows, cols } = sizeOf(el);
    for (let c = col; c + cols - 1 <= lastCol; c++) {
      const cover = { r0: line, c0: c, r1: line + rows - 1, c1: c + cols - 1 };
      if (!free(cover)) continue;
      stand(el, tileFor(el, cover, rows, cols), cover, 'line');
      return true;
    }
    return false;
  };
  let from = rowMax >= rowMin ? rowMax + 2 : floorRows ? floorRows[0] : 1;
  const stranded = [];
  for (const group of groups) {
    let line = null;   // the line this row is on, once it has one
    let col = 0;       // and where along it the next rack goes
    let deepest = 0;   // the last line its racks reach
    for (const el of group) {
      if (line !== null && along(el, line, col)) {
        col = el.packed.cover.c1 + 1;
        deepest = Math.max(deepest, el.packed.cover.r1);
        continue;
      }
      // A new line: the first free one, after what this row has used.
      for (const r of linesFrom(line === null ? from : deepest + 2)) {
        if (!lineFree(r) || !along(el, r, firstCol())) continue;
        line = r;
        col = el.packed.cover.c1 + 1;
        deepest = el.packed.cover.r1;
        break;
      }
      // No line with an aisle either side: the next step, below, and the
      // row goes on where it was.
      if (!el.packed) stranded.push(el);
    }
    if (line !== null) from = deepest + 2;
  }

  // 3. A room with walls and no such line left: what is left stands on the
  // first free tiles there are, line by line, as near the last as it fits,
  // aisle or not. Only what finds none stays beside the grid.
  let at = floorRows ? floorRows[0] : 1;
  for (const el of stranded) {
    for (const r of linesFrom(at)) {
      if (!along(el, r, firstCol())) continue;
      at = r;
      break;
    }
  }
  return packed;
}

/**
 * Lays a tile room out, still in the one pass: each rack at its tile, what
 * holds racks (rows, or any other level) as the smallest box around them,
 * and what has no tile beside the grid. Positions are worked out in the
 * room's own coordinates, then turned into each element's `rel` to its
 * parent, so `place` and everything after it work as they always have.
 */
function measureTiles(room, kids, isVisible) {
  if (!planView) {
    tileLayout(room, kids, isVisible, false);
    return;
  }
  planDepth++;
  try {
    tileLayout(room, kids, isVisible, true);
  } finally {
    planDepth--;
  }
}

function tileLayout(room, kids, isVisible, plan) {
  const t = room.tiles;
  const floor = t.floor;
  // With pack on (DV-048), the racks with no tile stand on free ones first,
  // so the grid, the rows' frames and the aisles are worked out with them.
  const packed = packOn ? packRoom(room) : [];
  for (const el of packed) packedLast.push(el);
  // The grid is every rack in the room with a tile, shown or not, so closing
  // a row or filtering never moves a rack: what is hidden leaves a gap.
  let rowMin = Infinity;
  let rowMax = -Infinity;
  let colMin = Infinity;
  let colMax = -Infinity;
  const reach = (r0, c0, r1, c1) => {
    rowMin = Math.min(rowMin, r0);
    rowMax = Math.max(rowMax, r1);
    colMin = Math.min(colMin, c0);
    colMax = Math.max(colMax, c1);
  };
  let tallest = 0;
  // From above a rack covers every tile of its footprint (DV-022); from the
  // front it stands in the line of its own tile, as wide as it really is
  // along it (DV-041): every tile its footprint covers along the line. So
  // does a device on the floor (DV-024), which from the front is a cabinet
  // as tall as its u=.
  const stand = (el) => {
    const { row } = tileOf(el);
    const cover = coverOf(el);
    if (plan) reach(cover.r0, cover.c0, cover.r1, cover.c1);
    else reach(row, cover.c0, row, cover.c1);
  };
  for (const rack of [...t.racks, ...packed]) {
    stand(rack);
    tallest = Math.max(tallest, rackHeight(rack));
  }
  for (const device of t.devices) {
    stand(device);
    tallest = Math.max(tallest, deviceHeight(device));
  }
  // The floor itself (DV-024): as far as its extent and outline reach, from
  // either side, and from above as far as anything marked on it.
  if (floor) {
    const marks = plan ? [...floor.columns, ...floor.doors, ...floor.nogo] : [];
    for (const a of [floor.extent, ...floor.outline, ...marks]) if (a) reach(a.r0, a.c0, a.r1, a.c1);
  }
  // Its labels (DV-034), from either side: each stands over tiles of the
  // grid, so the grid reaches them, as it does an extent= -- never further,
  // in a room whose extent or outline holds them all, as it must.
  for (const a of t.labels || []) reach(a.r0, a.c0, a.r1, a.c1);
  const any = rowMin <= rowMax;
  // A floor with nothing standing on it still has lines a rack tall.
  if (any && !tallest) tallest = rackHeight({});
  const rows = any ? rowMax - rowMin + 1 : 0;
  const cols = any ? colMax - colMin + 1 : 0;
  const pad = padOf(room.kind);
  const label = labelOf(room.kind);
  // From above, a line of tiles is a rack's square deep, and the rows' bands
  // sit in the aisle above their racks (PLAN_LEAD above the first line);
  // from the front, a line is a rack tall with its row's band inside it.
  const lineTop = plan ? 0 : LINE_TOP;
  const lineH = plan ? RACK_W : tallest;
  const colGap = plan ? PLAN_GAP : TILE_GAP;
  const rowGap = plan ? PLAN_GAP : LINE_GAP;
  const lead = plan ? PLAN_LEAD : 0;
  const colPitch = RACK_W + colGap;
  const rowPitch = plan ? RACK_W + PLAN_GAP : LINE_TOP + tallest + LINE_BOTTOM + LINE_GAP;
  const gridX = pad + AXIS_SIDE;
  const gridY = label + pad + AXIS_TOP + lead;
  // The top-left corner of a tile's place in its line.
  const cellOf = ({ row, col }) => ({
    x: gridX + (t.flipX ? colMax - col : col - colMin) * colPitch,
    y: gridY + (t.flipY ? rowMax - row : row - rowMin) * rowPitch,
  });
  // The top-left corner of a rack seen from above, on the tiles its
  // footprint covers (parse.js coverFrom): where the parser stood it in them
  // (el.spot, stand.js, DV-041) -- against the edges flush= names, or the
  // racks before it, or between the racks beside it. A footprint smaller
  // than its tiles leaves the rest as floor.
  const spotOf = (el) => el.spot || (el.packed && el.packed.spot) || { x: 0, y: 0, w: 1, h: 1 };
  const planAt = (el) => {
    const { r0, c0, r1, c1 } = coverOf(el);
    const cell = cellOf({ row: t.flipY ? r1 : r0, col: t.flipX ? c1 : c0 });
    const s = spotOf(el);
    return { x: cell.x + s.x * colPitch, y: cell.y + s.y * rowPitch };
  };
  // Where a rack or a device on the floor stands from the front (DV-041):
  // in the line of its own tile, at its real place along it and as wide as
  // it really is -- a rack one tile across exactly as it always was, on its
  // tile, RACK_W wide; two that share a tile side by side, each as wide as
  // it is; an 800 mm row on 600 mm tiles end to end.
  const frontOf = (el) => {
    const { c0, c1 } = coverOf(el);
    const cell = cellOf({ row: tileOf(el).row, col: t.flipX ? c1 : c0 });
    const s = spotOf(el);
    return { x: cell.x + s.x * colPitch, y: cell.y, w: Math.max(4, s.w * colPitch - colGap) };
  };

  const at = new Map();   // element -> its top-left corner, in the room's coordinates
  const levels = [];      // open containers that hold racks: drawn as frames, outermost first
  const closed = [];      // closed ones, each over its racks' tiles
  const racks = [];       // racks on their tiles
  const beside = [];      // what has no tile, beside the grid

  // A container's box around what it holds on the grid, with its own padding
  // and label band: for a row of racks, exactly its line.
  const frame = (el, ext) => {
    const p = padOf(el.kind);
    const x = ext.x0 - p;
    const y = ext.y0 - labelOf(el.kind) - p;
    el.box = { x: 0, y: 0, w: ext.x1 + p - x, h: ext.y1 + p - y };
    at.set(el, { x, y });
    return { x0: x, y0: y, x1: x + el.box.w, y1: y + el.box.h };
  };

  // Places `el` and what is in it; returns the extent of what it stood on the
  // grid, or null when nothing.
  const visit = (el) => {
    if (el.kind === 'rack' || el.tile) {
      const front = !plan && tileOf(el) ? frontOf(el) : null;
      if (front) frontWide = front.w;
      measure(el, isVisible);
      frontWide = 0;
      if (!tileOf(el)) {
        beside.push(el);
        return null;
      }
      // A device on the floor seen from the front: a cabinet on its tile, as
      // wide as its footprint along the line, unless it holds what has to be
      // laid out in it.
      if (front && el.kind !== 'rack' && !el.shown.length) el.box = { x: 0, y: 0, w: front.w, h: deviceHeight(el) };
      // Standing on the floor of its line, as racks in a row do; from above,
      // covering its tile, or every tile of its footprint.
      const spot = plan ? planAt(el) : { x: front.x, y: front.y + lineTop + lineH - el.box.h };
      at.set(el, spot);
      racks.push(el);
      return { x0: spot.x, y0: spot.y, x1: spot.x + el.box.w, y1: spot.y + el.box.h };
    }
    // A tile room of its own, or anything with nothing in it, has no tile.
    if (tileRoom(el) || !el.children.length) {
      measure(el, isVisible);
      beside.push(el);
      return null;
    }
    if (el.collapsed) {
      // Closed, a row covers its racks' tiles, so nothing else moves and it
      // is opened again where it stands.
      let ext = null;
      for (const rack of tileRacksIn(el)) {
        if (plan) {
          const { w, h } = planSize(rack);
          const p = planAt(rack);
          ext = union(ext, { x0: p.x, y0: p.y, x1: p.x + w, y1: p.y + h });
          continue;
        }
        const f = frontOf(rack);
        const top = f.y + lineTop;
        ext = union(ext, { x0: f.x, y0: top, x1: f.x + f.w, y1: top + lineH });
      }
      if (!ext) {
        measure(el, isVisible);
        beside.push(el);
        return null;
      }
      el.shown = [];
      closed.push(el);
      return frame(el, ext);
    }
    const mark = [levels.length, closed.length, racks.length, beside.length];
    levels.push(el);
    const kids = visibleChildren(el, isVisible);
    el.shown = kids;
    let ext = null;
    for (const child of kids) ext = union(ext, visit(child));
    if (!ext) {
      // Nothing in it stands on a tile, so it is drawn beside the grid
      // whole, laid out as it would be anywhere else.
      [levels.length, closed.length, racks.length, beside.length] = mark;
      measure(el, isVisible);
      beside.push(el);
      return null;
    }
    return frame(el, ext);
  };
  // A cable tray round the walls (DV-032) stands on no tile, and is not
  // drawn beside the grid: from above it is a band along its line of tiles,
  // laid out with the floor below, and from the front it is not drawn.
  for (const child of kids) if (!child.tray) visit(child);

  let right = gridX + (cols ? cols * colPitch - colGap : 0);
  let bottom = gridY + (rows ? rows * rowPitch - rowGap : 0);
  // A row's frame reaches its padding past the last line of racks.
  if (plan && rows) bottom += PAD.row;
  let side = null;
  if (beside.length) {
    // A wrapping grid of its own, right of the tiles; or where the tiles
    // would be, when no rack has one.
    const gap = GAP.default;
    const sx = cols ? right + SIDE_GAP : pad;
    const sy = cols ? gridY - lead : label + pad;
    const per = Math.max(1, Math.ceil(Math.sqrt(beside.length)));
    let x = sx;
    let y = sy;
    let lineHeight = 0;
    let n = 0;
    for (const el of beside) {
      if (n === per) {
        x = sx;
        y += lineHeight + gap;
        lineHeight = 0;
        n = 0;
      }
      at.set(el, { x, y });
      x += el.box.w + gap;
      lineHeight = Math.max(lineHeight, el.box.h);
      right = Math.max(right, x - gap);
      bottom = Math.max(bottom, y + lineHeight);
      n++;
    }
    side = { x: sx, y: sy };
  }

  // A room whose tile= gives its tile's real size has, from above, a scale
  // bar under everything else in it, starting under the grid's first tile.
  let scale = null;
  if (plan && t.size && cols) {
    const bar = scaleBar(t.size, colPitch, cols * colPitch - colGap);
    scale = { ...bar, x: gridX, y: bottom + SCALE_GAP };
    bottom = scale.y + bar.h + bar.textH;
    right = Math.max(right, gridX + bar.w);
  }

  // The aisles between lines of racks (DV-023), as bands on the floor between
  // the racks either side, each with a space for its name; and the hot floor
  // behind each rack (DV-052), as areas of floor. Which floor is hot and which
  // aisle cold is the floor's, worked out the same from either side.
  const aisles = [];
  // Packed racks mark the aisles beside them as the file's do (DV-048),
  // where they say which way they face, and heat the floor behind them.
  const aisleTiles = !packed.length ? t : {
    ...t,
    racks: [...t.racks, ...packed.map((el) => ({
      tile: el.packed.tile, cover: el.packed.cover, spot: el.packed.spot, facing: el.facing, hot: el.hot, el,
    }))],
  };
  const aisleGrid = { rowMin, rowMax, colMin, colMax };
  const hotAreas = hotFloor(aisleTiles, aisleGrid);
  // A hot area as the room draws it: its rectangles, its outline and the
  // place for its name, from rectangles in the room's units.
  const hotArea = (a, rects, nameBox) => {
    const u = unionOf(rects);
    if (!u.rects.length) return null;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const r of u.rects) {
      x0 = Math.min(x0, r.x);
      y0 = Math.min(y0, r.y);
      x1 = Math.max(x1, r.x + r.w);
      y1 = Math.max(y1, r.y + r.h);
    }
    const along = u.biggest.w >= u.biggest.h ? 'x' : 'y';
    return {
      kind: 'hot', along, rects: u.rects, outline: u.outline, racks: a.racks, tiles: a.tiles,
      box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, name: nameBox(u.biggest, along),
    };
  };
  // A cold aisle with hot floor in it (DV-052) is drawn round it: its box
  // less the hot floor's, each widened by half a gap, so the two tints never
  // meet edge to edge; one with none is drawn exactly as it was.
  const lessHot = (a, holes, nameBox) => {
    if (a.kind !== 'cold' || !a.hotIn.length) return a;
    const u = shapeOf([a.box], holes);
    if (!u.rects.length) return { ...a, kind: null };
    return { ...a, rects: u.rects, outline: u.outline, name: nameBox(u.biggest, a.along) };
  };
  if (plan) {
    // From above, the name is clear of the rows' frames: the padding of the
    // line before the aisle, and the band of the line after it.
    const X = (k) => gridX + k * colPitch - PLAN_GAP / 2;
    const Y = (k) => gridY + k * rowPitch - PLAN_GAP / 2;
    const planName = (b, along) => (along === 'x'
      ? { x: b.x, y: b.y + PAD.row, w: b.w, h: Math.max(0, b.h - PAD.row - PLAN_LEAD) }
      : { x: b.x + PAD.row, y: b.y, w: Math.max(0, b.w - 2 * PAD.row), h: b.h });
    const hotRects = hotAreas.map((a) => a.rects.map((r) => ({ x: X(r.x), y: Y(r.y), w: r.w * colPitch, h: r.h * rowPitch })));
    const holes = hotRects.flat().map((r) => ({ x: r.x - PLAN_GAP / 2, y: r.y - PLAN_GAP / 2, w: r.w + PLAN_GAP, h: r.h + PLAN_GAP }));
    for (const a of tileAisles(aisleTiles, aisleGrid, hotAreas)) {
      const across = a.along === 'x';
      const [pitchOn, pitchAlong] = across ? [rowPitch, colPitch] : [colPitch, rowPitch];
      const near = (across ? gridY : gridX) + a.from * pitchOn - PLAN_GAP;
      const far = (across ? gridY : gridX) + (a.to + 1) * pitchOn;
      const first = (across ? gridX : gridY) + a.start * pitchAlong;
      const last = (across ? gridX : gridY) + a.end * pitchAlong + RACK_W;
      const box = across ? { x: first, y: near, w: last - first, h: far - near } : { x: near, y: first, w: far - near, h: last - first };
      const name = across
        ? { x: box.x, y: box.y + PAD.row, w: box.w, h: box.h - PAD.row - PLAN_LEAD }
        : { x: box.x + PAD.row, y: box.y, w: box.w - 2 * PAD.row, h: box.h };
      aisles.push(lessHot({ ...a, box, name }, holes, planName));
    }
    // The hot floor, its tiles' edges in the middle of the gaps between them,
    // as a cable tray's are; its name, like an aisle's, clear of the band of
    // the line after it.
    hotAreas.forEach((a, k) => {
      const area = hotArea(a, hotRects[k], planName);
      if (area) aisles.push(area);
    });
  } else {
    // From the front (DV-026), each empty line of tiles is a gap as tall as a
    // line of racks, and each empty column one a rack wide: the band fills the
    // gap from the frames of the lines either side (or the columns), and runs
    // as far along as the racks either side reach: along a line, every tile
    // their footprints cover, since from the front each is as wide as it
    // really is (DV-041); down a column, the lines of their own tiles, which
    // is all they stand in from the front. The name is in the empty lines
    // themselves. Counted from the front's own grid, which no footprint
    // reaches past across the page but an extent= or a device on the floor
    // may (DV-024).
    // A line's place on the page, from the top of its row band to the
    // bottom of its padding; a column's, from a rack's left edge to its right.
    const lineAt = (i) => gridY + i * rowPitch;
    const lineFull = rowPitch - rowGap;
    const colAt = (i) => gridX + i * colPitch;
    // The hot floor from the front (DV-052): each tile at least half hot,
    // in the line of its own tile, as tall as a line of racks, and half the
    // gaps round it, so the tiles of one area join up.
    const hotRects = hotAreas.map((a) => a.tiles.filter(({ i, j }) => i >= 0 && i < rows && j >= 0 && j < cols)
      .map(({ i, j }) => ({ x: colAt(j) - colGap / 2, y: lineAt(i) - rowGap / 2, w: colPitch, h: rowPitch })));
    const holes = hotRects.flat().map((r) => ({ x: r.x - colGap / 2, y: r.y - rowGap / 2, w: r.w + colGap, h: r.h + rowGap }));
    for (const a of tileAisles(aisleTiles, aisleGrid, hotAreas)) {
      const across = a.along === 'x';
      const { from, to } = a;
      const { start, end } = across ? a : a.own;
      let box;
      let name;
      if (across) {
        const x = colAt(start);
        const w = colAt(end) + RACK_W - x;
        box = { x, y: lineAt(from) - rowGap, w, h: lineAt(to + 1) - lineAt(from) + rowGap };
        name = { x, y: lineAt(from), w, h: lineAt(to) + lineFull - lineAt(from) };
      } else {
        const y = lineAt(start);
        const h = lineAt(end) + lineFull - y;
        box = { x: colAt(from) - colGap, y, w: colAt(to + 1) - colAt(from) + colGap, h };
        name = { x: colAt(from), y, w: colAt(to) + RACK_W - colAt(from), h };
      }
      aisles.push(lessHot({ ...a, from, to, start, end, own: { start, end }, box, name }, holes, (b) => b));
    }
    hotAreas.forEach((a, k) => {
      const area = hotArea(a, hotRects[k], (b) => b);
      if (area) aisles.push(area);
    });
  }

  // From above, the floor itself (DV-024): the walls round its outline (or
  // its extent), and what is marked on it -- columns, doors, tiles kept clear.
  const floorView = plan && floor && rows && cols ? floorGeometry(floor, {
    rowMin, rowMax, colMin, colMax, flipX: t.flipX, flipY: t.flipY, x: gridX, y: gridY, colPitch, rowPitch,
  }) : null;

  // From above, the room's cable trays (DV-032), each a band along its line
  // of tiles round the walls -- the outline's, the extent's, or the grid's
  // edge -- as wide as its width= on tiles of the room's size. A tray that
  // is not drawn (from the front, or deeper than the floor goes) has no box,
  // so nothing is drawn or outlined for it, and it is left out of what the
  // room lays out: it moves nothing.
  const trays = [];
  const placed = [];
  if (t.trays && t.trays.length) {
    if (plan && rows && cols) {
      const pageRow = (r) => (t.flipY ? rowMax - r : r - rowMin);
      const pageCol = (c) => (t.flipX ? colMax - c : c - colMin);
      const shape = floor && floor.shape
        ? floor.shape.map((a) => {
          const [ia, ib, ja, jb] = [pageRow(a.r0), pageRow(a.r1), pageCol(a.c0), pageCol(a.c1)];
          return { i0: Math.min(ia, ib), i1: Math.max(ia, ib), j0: Math.min(ja, jb), j1: Math.max(ja, jb) };
        })
        : [{ i0: 0, i1: rows - 1, j0: 0, j1: cols - 1 }];
      // Tile units to the room's: a tile's edge is in the middle of the gap.
      const X = (k) => gridX + k * colPitch - PLAN_GAP / 2;
      const Y = (k) => gridY + k * rowPitch - PLAN_GAP / 2;
      const shown = new Set(kids);
      t.trays.forEach((tray, index) => {
        if (!shown.has(tray)) return;
        const path = trayPath(shape, tray.tray.depth);
        if (!path.runs.length) return;
        const w = tray.tray.width.mm / t.mm;
        const band = bandOf(path.runs, w);
        const rects = band.map((r) => ({ x: X(r.x), y: Y(r.y), w: r.w * colPitch, h: r.h * rowPitch }));
        let [bx, by, ex, ey] = [Infinity, Infinity, -Infinity, -Infinity];
        for (const r of rects) {
          bx = Math.min(bx, r.x);
          by = Math.min(by, r.y);
          ex = Math.max(ex, r.x + r.w);
          ey = Math.max(ey, r.y + r.h);
        }
        const [bw, bh] = [ex - bx, ey - by];
        const line = (r) => ({ x0: X(r.x0) - bx, y0: Y(r.y0) - by, x1: X(r.x1) - bx, y1: Y(r.y1) - by });
        // Everything about the band relative to the tray's own box, which
        // place() puts where it is drawn.
        tray.band = {
          rects: rects.map((r) => ({ x: r.x - bx, y: r.y - by, w: r.w, h: r.h })),
          outline: outlineOf(band).map(line),
          label: line(longestRun(path.runs)),
          width: w * colPitch,
          tiles: path.length,
        };
        tray.box = { x: 0, y: 0, w: bw, h: bh };
        tray.shown = [];
        at.set(tray, { x: bx, y: by });
        placed.push(tray);
        trays.push({ el: tray, index });
      });
    }
    const drawn = new Set(placed);
    for (const tray of t.trays) {
      if (drawn.has(tray)) continue;
      tray.box = null;
      tray.band = null;
      tray.shown = [];
    }
    room.shown = room.shown.filter((k) => !k.tray || drawn.has(k));
  }

  // The labels on its floor (DV-034), each over the tiles it names: from
  // above, the tiles' own squares; from the front, its lines of tiles, top
  // to bottom, across its columns. Drawn over what stands there.
  const lineFull = rowPitch - rowGap;
  const labels = (t.labels || []).map((a) => {
    const p = cellOf({ row: a.r0, col: a.c0 });
    const q = cellOf({ row: a.r1, col: a.c1 });
    const x = Math.min(p.x, q.x);
    const y = Math.min(p.y, q.y);
    return { text: a.text, at: a.at, line: a.line, box: { x, y, w: Math.max(p.x, q.x) + RACK_W - x, h: Math.max(p.y, q.y) + lineFull - y } };
  });
  // A label over the middle of an aisle names it: the aisle keeps its tint,
  // and leaves out its own "cold aisle" (or "hot aisle"), which the label would be written over.
  const over = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  for (const a of aisles) {
    if (labels.some((l) => over(l.box, a.name.x + a.name.w / 2, a.name.y + a.name.h / 2))) a.labelled = true;
  }

  const origin = { x: 0, y: 0 };
  for (const list of [levels, closed, racks, beside, placed]) {
    for (const el of list) {
      const mine = at.get(el);
      const up = el.parent === room ? origin : at.get(el.parent);
      el.rel = { x: mine.x - up.x, y: mine.y - up.y };
    }
  }

  room.box = {
    x: 0,
    y: 0,
    w: Math.max(right + pad, 120, widthOf(room) * U_PX),
    h: Math.max(bottom + pad, heightOf(room) * U_PX),
  };
  // What the renderer and the picker need: the frames to draw first, what to
  // draw whole over them (closed rows under the racks, so a rack is never
  // hidden), the grid, for its letters and numbers, and its aisles.
  room.tileView = {
    levels,
    items: [...closed, ...racks, ...beside],
    grid: {
      x: gridX, y: gridY, rows, cols, colPitch, rowPitch, rowMin, rowMax, colMin, colMax,
      flipX: t.flipX, flipY: t.flipY, rackTop: lineTop, tallest: lineH, axisTop: AXIS_TOP, axisSide: AXIS_SIDE,
      lead, plan,
    },
    aisles,
    floor: floorView,
    trays,
    labels,
    side,
    scale,
  };
}

/** A device on the floor seen from the front (DV-024): as tall as its u=, or as a 42U rack's slots. */
const deviceHeight = (el) => (heightOf(el) || 42) * U_PX;

// ------------------------------------------------------------ the floor itself

/**
 * The walls round a floor made of rectangles of tiles (DV-024): every edge
 * between a tile of it and one that is not, joined into straight runs. In
 * the page's tile boundaries: x counts the lines between columns of tiles and
 * y those between lines of them, 0 before the first. It works on the
 * rectangles' own edges, never on tiles, so a hall of a million tiles costs
 * what one of four does.
 *
 * @param shape  [{ i0, i1, j0, j1 }] -- each rectangle as the page's lines
 *   (i, down) and columns (j, across) of tiles it covers
 * @returns [{ x0, y0, x1, y1 }], each across the page (y0 = y1) or down it
 */
export function wallsOf(shape) {
  if (!shape.length) return [];
  const xs = [...new Set(shape.flatMap((p) => [p.j0, p.j1 + 1]))].sort((a, b) => a - b);
  const ys = [...new Set(shape.flatMap((p) => [p.i0, p.i1 + 1]))].sort((a, b) => a - b);
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  // The cells between those lines, each wholly in the floor or wholly out.
  const xAt = new Map(xs.map((x, k) => [x, k]));
  const yAt = new Map(ys.map((y, k) => [y, k]));
  const cells = Array.from({ length: ny }, () => new Uint8Array(nx));
  for (const p of shape) {
    for (let a = yAt.get(p.i0); a < yAt.get(p.i1 + 1); a++) cells[a].fill(1, xAt.get(p.j0), xAt.get(p.j1 + 1));
  }
  const inFloor = (a, b) => a >= 0 && b >= 0 && a < ny && b < nx && cells[a][b] === 1;
  const walls = [];
  // Across the page, where the cell above and the one below differ.
  for (let a = 0; a <= ny; a++) {
    let run = null;
    for (let b = 0; b < nx; b++) {
      if (inFloor(a - 1, b) === inFloor(a, b)) {
        run = null;
      } else if (run) {
        run.x1 = xs[b + 1];
      } else {
        run = { x0: xs[b], y0: ys[a], x1: xs[b + 1], y1: ys[a] };
        walls.push(run);
      }
    }
  }
  // Down the page, where the cell left of it and the one right differ.
  for (let b = 0; b <= nx; b++) {
    let run = null;
    for (let a = 0; a < ny; a++) {
      if (inFloor(a, b - 1) === inFloor(a, b)) {
        run = null;
      } else if (run) {
        run.y1 = ys[a + 1];
      } else {
        run = { x0: xs[b], y0: ys[a], x1: xs[b], y1: ys[a + 1] };
        walls.push(run);
      }
    }
  }
  return walls;
}

/**
 * A tile room's floor seen from above, in the room's own coordinates
 * (DV-024): its shape as the page's tiles (for the floor's own tiles to be
 * drawn only inside it), the walls round it -- each along the middle of the
 * gap between the last tile in and the first out -- and a box for every
 * column, door and tile kept clear, a door with the stretches of wall it
 * stands in, which are drawn as its opening.
 */
function floorGeometry(floor, g) {
  const pageRow = (r) => (g.flipY ? g.rowMax - r : r - g.rowMin);
  const pageCol = (c) => (g.flipX ? g.colMax - c : c - g.colMin);
  const onPage = (a) => {
    const [ia, ib, ja, jb] = [pageRow(a.r0), pageRow(a.r1), pageCol(a.c0), pageCol(a.c1)];
    return { i0: Math.min(ia, ib), i1: Math.max(ia, ib), j0: Math.min(ja, jb), j1: Math.max(ja, jb) };
  };
  const boxOf = (p) => ({
    x: g.x + p.j0 * g.colPitch,
    y: g.y + p.i0 * g.rowPitch,
    w: (p.j1 - p.j0) * g.colPitch + RACK_W,
    h: (p.i1 - p.i0) * g.rowPitch + RACK_W,
  });
  const atX = (k) => g.x + k * g.colPitch - PLAN_GAP / 2;
  const atY = (k) => g.y + k * g.rowPitch - PLAN_GAP / 2;
  const toRoom = (w) => ({ x0: atX(w.x0), y0: atY(w.y0), x1: atX(w.x1), y1: atY(w.y1) });
  const shape = floor.shape ? floor.shape.map(onPage) : null;
  const walls = shape ? wallsOf(shape) : [];
  // A door's opening: where an edge of it runs along a wall.
  const openings = (p) => {
    const out = [];
    for (const w of walls) {
      if (w.y0 === w.y1) {
        if (w.y0 !== p.i0 && w.y0 !== p.i1 + 1) continue;
        const x0 = Math.max(w.x0, p.j0);
        const x1 = Math.min(w.x1, p.j1 + 1);
        if (x0 < x1) out.push(toRoom({ x0, y0: w.y0, x1, y1: w.y0 }));
      } else {
        if (w.x0 !== p.j0 && w.x0 !== p.j1 + 1) continue;
        const y0 = Math.max(w.y0, p.i0);
        const y1 = Math.min(w.y1, p.i1 + 1);
        if (y0 < y1) out.push(toRoom({ x0: w.x0, y0, x1: w.x0, y1 }));
      }
    }
    return out;
  };
  return {
    shape,
    walls: walls.map(toRoom),
    columns: floor.columns.map((a) => boxOf(onPage(a))),
    nogo: floor.nogo.map((a) => boxOf(onPage(a))),
    doors: floor.doors.map((a) => {
      const p = onPage(a);
      return { box: boxOf(p), openings: openings(p) };
    }),
  };
}

function place(el, x, y) {
  el.box.x = x;
  el.box.y = y;
  for (const child of el.shown || []) {
    place(child, x + child.rel.x, y + child.rel.y);
  }
}

/**
 * Where an element is drawn: itself, or the outermost closed container -- or
 * rack seen from above (DV-021) -- that it is inside, since neither lays out
 * what is in it; null when it, or anything it is in, is hidden. What is inside
 * one keeps the box it had the last time it was laid out, so this, not its
 * own box, is where a cable to it lands and where it is outlined.
 */
export function drawnAs(node, isVisible = () => true) {
  let top = isVisible(node) ? node : null;
  for (let p = node.parent; p; p = p.parent) {
    if (!isVisible(p)) return null;
    if (p.collapsed || p.footprint) top = p;
  }
  // A cable tray (DV-032) is drawn only from above, as a band round its
  // room's walls: where it is not drawn it has no box, and nothing stands in.
  if (top === node && node.tray && !node.box) return null;
  return top;
}

/** Centre point of an element's box, used as a link endpoint. */
export function centerOf(el) {
  return { x: el.box.x + el.box.w / 2, y: el.box.y + el.box.h / 2 };
}
