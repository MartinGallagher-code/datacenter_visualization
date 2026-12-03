// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The floor plan as a drawing (DV-025): every layout=tiles room seen from
// above, at its real size in millimetres, laid out on a drawing sheet, and
// written as DXF (which CAD programs open) or as an SVG sheet (which prints
// to scale).
//
// It is a drawing pass of its own, not a copy of the canvas. The canvas
// draws in world units -- a tile is 66 of them, with a 2-unit gap between
// racks -- in the viewer's colours, and only what is in view. This draws
// from the tiles themselves (each rack's tile, its footprint, the room's
// tile= and tile_start=) and from nothing the viewer has loaded on top:
// results, the filter, closed rows and picks change nothing here, so the
// same file always gives the same drawing.
//
// No DOM: tools/dcplan runs it under Node, and the viewer's Export plan
// control hands what it writes to the browser as a file.
//
// Coordinates. Everything is built in millimetres on the floor ("world"),
// with y running down the sheet, as the plan view draws it: the sheet is its
// paper size times the scale, so a 600 mm tile is 600 units across whatever
// the scale. The SVG writer divides by the scale to get millimetres on
// paper; the DXF writer turns y round, since DXF's y runs up. Sizes that are
// about the paper -- text, line weights, gaps -- are given in paper mm and
// multiplied by the scale where they are placed.

import { TILE_MM, tileRowLetters } from './parse.js';
import { tileAisles, wallsOf } from './layout.js';
import { VERSION } from './version.js';

// ---------------------------------------------------------------- the sheet

/** ISO A sheets, landscape: width and height in mm. */
export const PAPERS = { A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841] };
export const PAPER = 'A3';

// The scales tried, largest first: 1:50, 1:100, 1:200, 1:500, then on up the
// same 1-2-5 steps for a hall that fits none of those.
function* scaleSteps() {
  yield 50;
  for (let n = 100; ; n *= 10) {
    yield n;
    yield n * 2;
    yield n * 5;
  }
}

const MARGIN = 10;        // the paper's edge to the frame
const INSET = 5;          // the frame to the drawing
const TB_W = 180;         // the title block, in the frame's bottom right corner
const TB_H = 40;
const ROOM_GAP = 20;      // between two rooms on one sheet

// Text heights on paper, in mm.
const H = { name: 2.5, label: 2.0, dim: 2.5, room: 4.0, note: 2.0, aisle: 2.5, field: 3.0, fieldLabel: 1.6, heading: 5.0 };
const CHAR_W = 0.62;      // a character's width, as a share of its height: Helvetica's, near enough
const LABEL_GAP = 1.5;    // the grid's edge to its letters and numbers
const DIM_GAP = 5;        // those to the dimension line

// Line weights on paper, in mm (the SVG's; a CAD program sets its own by layer).
const W = { thin: 0.13, fine: 0.18, med: 0.25, heavy: 0.5, wall: 0.7 };

/**
 * The layers, in the order they are drawn: what is under first. Each has a
 * DXF colour (AutoCAD's colour index: 7 is black on white and white on
 * black, 8 grey), and the SVG's stroke for it.
 */
export const LAYERS = [
  { name: 'SHEET', color: 7, stroke: '#000' },
  { name: 'GRID', color: 8, stroke: '#a0a0a0' },
  { name: 'AISLES-COLD', color: 5, stroke: '#555' },
  { name: 'AISLES-HOT', color: 1, stroke: '#555' },
  { name: 'NOGO', color: 8, stroke: '#666' },
  { name: 'COLUMNS', color: 7, stroke: '#000' },
  { name: 'RACKS', color: 7, stroke: '#000' },
  { name: 'RACK-FRONTS', color: 4, stroke: '#000' },
  { name: 'EQUIPMENT', color: 6, stroke: '#000' },
  { name: 'WALLS', color: 7, stroke: '#000' },
  { name: 'DOORS', color: 3, stroke: '#000' },
  { name: 'RACK-NAMES', color: 7, stroke: '#000' },
  { name: 'EQUIPMENT-NAMES', color: 6, stroke: '#000' },
  { name: 'GRID-LABELS', color: 8, stroke: '#444' },
  { name: 'DIMENSIONS', color: 2, stroke: '#000' },
  { name: 'ROOM-NAMES', color: 7, stroke: '#000' },
  { name: 'SCALE', color: 7, stroke: '#000' },
  { name: 'NOTES', color: 7, stroke: '#000' },
  { name: 'TITLE', color: 7, stroke: '#000' },
];

// ------------------------------------------------------------ what is drawn

// The kinds that hold what stands on the floor, as parse.js has them.
const HOLDERS = new Set(['dc', 'room', 'row']);

/** The tile rooms of a layout, in file order. */
export const tileRooms = (model) => model.all.filter((el) => !!el.tiles);

/** An element as a drawing names it: its name, and its id where that is different. */
const called = (el) => (el.name && el.name !== el.id ? `${el.name} (${el.id})` : el.id);

/** The nearest site (dc) an element is in, or null. */
function siteOf(el) {
  for (let p = el.parent; p; p = p.parent) if (p.kind === 'dc') return p;
  return null;
}

/**
 * What in a tile room should stand on the floor and does not: every rack
 * with no tile -- none written, one that could not be read, or a second on a
 * tile already taken -- and every device outside a rack with none. The plan
 * view draws them beside the grid; a drawing to scale cannot put them
 * anywhere true, so it names them instead.
 */
function notOnFloor(room) {
  const out = [];
  const visit = (el) => {
    for (const child of el.children) {
      if (child.tile || child.tiles) continue;
      if (child.kind === 'rack') out.push(child);
      else if (!child.children.length) { if (!HOLDERS.has(child.kind)) out.push(child); }
      else visit(child);
    }
  };
  visit(room);
  return out;
}

/**
 * A tile room's floor: the rows and tile numbers it runs between -- as far
 * as anything stands or is marked on it, as the plan view's grid -- or null
 * when nothing is.
 */
function roomGrid(room) {
  const t = room.tiles;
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
  for (const el of [...t.racks, ...t.devices]) {
    const { row, col } = el.tile;
    reach(row, col, row + (el.span ? el.span.rows : 1) - 1, col + (el.span ? el.span.cols : 1) - 1);
  }
  const floor = t.floor;
  if (floor) for (const a of [floor.extent, ...floor.outline, ...floor.columns, ...floor.doors, ...floor.nogo]) if (a) reach(a.r0, a.c0, a.r1, a.c1);
  if (rowMin > rowMax) return null;
  return { rowMin, rowMax, colMin, colMax, rows: rowMax - rowMin + 1, cols: colMax - colMin + 1 };
}

// --------------------------------------------------------------- numbers

/** A length as the drawing writes it: whole mm (or tenths), or feet and inches. */
export function lengthText(mm, imperial) {
  if (!imperial) {
    const r = Math.round(mm * 10) / 10;
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  }
  let inches = Math.round(mm / 25.4);
  const feet = Math.floor(inches / 12);
  inches -= feet * 12;
  return `${feet}'-${inches}"`;
}

/** How wide a line of text is, roughly, at height `h`. */
const textWidth = (s, h) => [...String(s)].length * CHAR_W * h;

/** The height text may have to fit `w` x `h`, no more than `most`. */
const fitHeight = (s, w, h, most) => Math.min(most, w / Math.max(1, [...String(s)].length * CHAR_W), h);

/** The steps a run of labels may skip by: every 1, 2, 5, 10, 20, 50 ... */
function labelStep(pitch, need) {
  for (let base = 1; base < 1e6; base *= 10) {
    for (const m of [1, 2, 5]) if (pitch * base * m >= need) return base * m;
  }
  return 1e6;
}

// ------------------------------------------------------------ the drawing

/**
 * The floor plan of a layout's tile rooms as a drawing: a list of shapes in
 * world mm on named layers, laid out on a sheet with a title block. What
 * toDXF and toSVG write.
 *
 * @param model  a parsed layout (parse.js's parseLayout)
 * @param opts.paper  'A3' (the default), 'A2', 'A1' or 'A0', landscape
 * @param opts.scale  the scale's N (100 for 1:100), or null for the largest
 *   of 1:50, 1:100, 1:200, 1:500 ... that fits the sheet
 * @param opts.room   one room's id, name or path, or null for every tile room
 * @param opts.date   the date in the title block, as written ('' for none)
 * @param opts.file   the layout's file name, for the title block
 * @param opts.version  the viewer's version, for the title block
 * @throws Error, saying why, when there is nothing to draw
 */
export function floorPlan(model, opts = {}) {
  const paper = String(opts.paper || PAPER).toUpperCase();
  if (!PAPERS[paper]) throw new Error(`no paper called ${opts.paper} -- the sheet is ${Object.keys(PAPERS).join(', ')}`);
  const forced = opts.scale == null || opts.scale === '' ? null : Number(opts.scale);
  if (forced !== null && !(Number.isFinite(forced) && forced >= 1 && forced <= 1e6)) {
    throw new Error(`the scale is 1:N, with N a number from 1 to 1000000 -- not ${opts.scale}`);
  }
  let rooms = tileRooms(model);
  if (!rooms.length) throw new Error('this layout has no layout=tiles room, and only a tile room has a place on the floor to draw');
  if (opts.room) {
    const want = String(opts.room);
    const lower = want.toLowerCase();
    const match = rooms.filter((r) => r.id === want || r.key === want || r.name === want)
      .concat(rooms.filter((r) => r.id.toLowerCase() === lower || r.key.toLowerCase() === lower || String(r.name).toLowerCase() === lower));
    if (!match.length) {
      throw new Error(`no layout=tiles room is called "${want}" -- the tile rooms are ${rooms.map((r) => r.id).join(', ')}`);
    }
    rooms = [match[0]];
  }
  const empty = [];
  const drawn = [];
  for (const room of rooms) {
    const grid = roomGrid(room);
    if (grid) drawn.push({ room, grid, T: room.tiles.mm, imperial: !!(room.tiles.size && room.tiles.size.imperial) });
    else empty.push(room);
  }
  if (!drawn.length) {
    throw new Error(`nothing stands on a tile in ${rooms.length === 1 ? `room ${rooms[0].id}` : 'any tile room'}, `
      + 'and no extent= or outline= says how big the floor is -- there is nothing to draw');
  }

  const [pw, ph] = PAPERS[paper];
  const frame = { x0: MARGIN, y0: MARGIN, x1: pw - MARGIN, y1: ph - MARGIN };
  const area = { x0: frame.x0 + INSET, y0: frame.y0 + INSET, x1: frame.x1 - INSET, y1: frame.y1 - TB_H - INSET };

  // Each room's block on paper: its grid at the scale, and round it the
  // letters and numbers, the dimensions and its name, which do not scale.
  for (const d of drawn) {
    const letters = Math.max(tileRowLetters(d.grid.rowMin).length, tileRowLetters(d.grid.rowMax).length);
    d.side = LABEL_GAP + letters * CHAR_W * H.label + 1;
    d.ends = LABEL_GAP + H.label + 1;
    d.dims = DIM_GAP + H.dim + 1.5;
    d.margin = {
      left: d.side + d.dims,
      right: d.side,
      top: d.ends + d.dims + H.room + 3,
      bottom: d.ends,
    };
  }
  const blockOf = (d, n) => ({
    w: (d.grid.cols * d.T) / n + d.margin.left + d.margin.right,
    h: (d.grid.rows * d.T) / n + d.margin.top + d.margin.bottom,
  });
  const arrange = (n) => {
    const blocks = drawn.map((d) => blockOf(d, n));
    const sum = (key) => blocks.reduce((s, b) => s + b[key], 0) + ROOM_GAP * (blocks.length - 1);
    const most = (key) => blocks.reduce((m, b) => Math.max(m, b[key]), 0);
    const across = { w: sum('w'), h: most('h'), way: 'across' };
    const down = { w: most('w'), h: sum('h'), way: 'down' };
    const fits = (a) => a.w <= area.x1 - area.x0 && a.h <= area.y1 - area.y0;
    return { blocks, fit: fits(across) ? across : fits(down) ? down : null, across, down };
  };
  let n = forced;
  let arranged = null;
  if (n === null) {
    for (const step of scaleSteps()) {
      arranged = arrange(step);
      n = step;
      if (arranged.fit || step >= 1e6) break;
    }
  } else {
    arranged = arrange(n);
  }
  const fit = arranged.fit || (arranged.across.w <= arranged.down.w ? arranged.across : arranged.down);
  const runsOff = !arranged.fit;

  const plan = {
    paper, sheet: { w: pw * n, h: ph * n, pw, ph }, scale: n, items: [], rooms: drawn.map((d) => d.room),
    notes: [], version: opts.version || VERSION,
    grids: [],   // where each room's grid is: { key, x, y, w, h, tile }, in world mm
  };
  const add = (item) => plan.items.push(item);
  const P = (mm) => mm * n;   // paper mm, in world mm

  // The rooms, centred in the drawing area, side by side or one under another.
  let px = area.x0 + Math.max(0, (area.x1 - area.x0 - fit.w) / 2);
  let py = area.y0 + Math.max(0, (area.y1 - area.y0 - fit.h) / 2);
  drawn.forEach((d, k) => {
    const b = arranged.blocks[k];
    // The grid's top left corner, in whole world mm, so every rack's corner
    // and size comes out as exact as its tiles.
    const ox = Math.round(P(px + d.margin.left));
    const oy = Math.round(P(py + d.margin.top));
    drawRoom(d, ox, oy, n, add);
    plan.grids.push({ key: d.room.key, x: ox, y: oy, w: d.grid.cols * d.T, h: d.grid.rows * d.T, tile: d.T });
    if (fit.way === 'across') px += b.w + ROOM_GAP;
    else py += b.h + ROOM_GAP;
  });

  // What the sheet says round the drawing.
  const units = drawn.every((d) => d.imperial) ? 'imperial' : drawn.some((d) => d.imperial) ? 'mixed' : 'metric';
  const notes = [];
  notes.push(units === 'imperial' ? 'Dimensions in feet and inches.'
    : units === 'mixed' ? 'Dimensions in millimetres, or feet and inches where a room gives its tile in inches or feet.'
      : 'Dimensions in millimetres.');
  for (const d of drawn) {
    const size = d.room.tiles.size;
    notes.push(size ? `${called(d.room)}: tiles ${size.text} square.`
      : `${called(d.room)} gives no tile=, so its tiles are drawn ${TILE_MM} mm square, the standard raised-floor tile.`);
  }
  for (const d of drawn) {
    const missing = notOnFloor(d.room);
    if (!missing.length) continue;
    const shown = missing.slice(0, 12).map((el) => el.name || el.id);
    const more = missing.length > shown.length ? `, and ${missing.length - shown.length} more` : '';
    notes.push(`Not drawn in ${called(d.room)}, having no tile: ${shown.join(', ')}${more}.`);
  }
  for (const room of empty) notes.push(`${called(room)} is not drawn: nothing stands on a tile in it.`);
  if (runsOff) notes.push(`At 1:${n} the plan does not fit the ${paper} sheet.`);
  plan.notes = notes;

  drawSheet(plan, { frame, units, drawn, opts, notes }, add);
  return plan;
}

/** The world mm of a room's tiles, from its grid's top left corner (ox, oy). */
function drawRoom(d, ox, oy, n, add) {
  const { room, grid: g, T, imperial } = d;
  const t = room.tiles;
  const P = (mm) => mm * n;
  const pageRow = (r) => (t.flipY ? g.rowMax - r : r - g.rowMin);
  const pageCol = (c) => (t.flipX ? g.colMax - c : c - g.colMin);
  const X = (j) => ox + j * T;
  const Y = (i) => oy + i * T;
  const W0 = g.cols * T;
  const H0 = g.rows * T;

  // An area of tiles as the page's lines (i) and columns (j) it covers.
  const onPage = (a) => {
    const [ia, ib, ja, jb] = [pageRow(a.r0), pageRow(a.r1), pageCol(a.c0), pageCol(a.c1)];
    return { i0: Math.min(ia, ib), i1: Math.max(ia, ib), j0: Math.min(ja, jb), j1: Math.max(ja, jb) };
  };
  const boxOf = (p) => ({ x: X(p.j0), y: Y(p.i0), w: (p.j1 - p.j0 + 1) * T, h: (p.i1 - p.i0 + 1) * T });
  const rect = (b) => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];

  // The floor: its shape, where the room line gives one, else the whole grid.
  const floor = t.floor;
  const shape = floor && floor.shape ? floor.shape.map(onPage) : null;

  // The tile grid, faint, only on the floor.
  const across = (k) => {
    // The stretches of the line between lines k-1 and k of tiles that are on the floor.
    if (!shape) return [[0, g.cols]];
    return merge(shape.filter((p) => p.i0 <= k && k <= p.i1 + 1).map((p) => [p.j0, p.j1 + 1]));
  };
  const down = (k) => {
    if (!shape) return [[0, g.rows]];
    return merge(shape.filter((p) => p.j0 <= k && k <= p.j1 + 1).map((p) => [p.i0, p.i1 + 1]));
  };
  for (let k = 0; k <= g.rows; k++) {
    for (const [a, b] of across(k)) add({ t: 'line', layer: 'GRID', x1: X(a), y1: Y(k), x2: X(b), y2: Y(k), w: W.thin });
  }
  for (let k = 0; k <= g.cols; k++) {
    for (const [a, b] of down(k)) add({ t: 'line', layer: 'GRID', x1: X(k), y1: Y(a), x2: X(k), y2: Y(b), w: W.thin });
  }

  // Hot and cold aisles (DV-023): a dashed edge just inside the aisle, and
  // its name along it. An aisle the racks either side do not agree on is
  // not marked, as in the plan view.
  for (const a of tileAisles(t, g)) {
    if (!a.kind) continue;
    const box = a.along === 'x'
      ? { x: X(a.start), y: Y(a.from), w: (a.end - a.start + 1) * T, h: (a.to - a.from + 1) * T }
      : { x: X(a.from), y: Y(a.start), w: (a.to - a.from + 1) * T, h: (a.end - a.start + 1) * T };
    const layer = a.kind === 'cold' ? 'AISLES-COLD' : 'AISLES-HOT';
    const inset = Math.min(P(0.8), Math.min(box.w, box.h) / 6);
    const inner = { x: box.x + inset, y: box.y + inset, w: box.w - 2 * inset, h: box.h - 2 * inset };
    add({ t: 'poly', layer, pts: rect(inner), closed: true, w: W.fine, dash: true });
    const text = a.kind === 'cold' ? 'COLD AISLE' : 'HOT AISLE';
    const along = a.along === 'x' ? inner.w : inner.h;
    const width = a.along === 'x' ? inner.h : inner.w;
    const h = fitHeight(text, along * 0.8, width * 0.5, P(H.aisle));
    add({ t: 'text', layer, x: box.x + box.w / 2, y: box.y + box.h / 2, h, s: text, align: 'center', valign: 'middle', rot: a.along === 'x' ? 0 : 90 });
  }

  if (floor) {
    // Tiles kept clear: hatched, and named.
    for (const area of floor.nogo) {
      const b = boxOf(onPage(area));
      add({ t: 'poly', layer: 'NOGO', pts: rect(b), closed: true, w: W.fine });
      for (const [x1, y1, x2, y2] of hatch(b, P(1.6))) add({ t: 'line', layer: 'NOGO', x1, y1, x2, y2, w: W.thin });
      const h = fitHeight('NO-GO', b.w * 0.8, b.h * 0.6, P(H.label));
      const tw = textWidth('NO-GO', h);
      add({ t: 'poly', layer: 'NOGO', pts: rect({ x: b.x + b.w / 2 - tw / 2 - h * 0.3, y: b.y + b.h / 2 - h * 0.7, w: tw + h * 0.6, h: h * 1.4 }), closed: true, mask: true });
      add({ t: 'text', layer: 'NOGO', x: b.x + b.w / 2, y: b.y + b.h / 2, h, s: 'NO-GO', align: 'center', valign: 'middle', rot: 0 });
    }
    // The building's columns: a square with a cross through it.
    for (const area of floor.columns) {
      const b = boxOf(onPage(area));
      add({ t: 'poly', layer: 'COLUMNS', pts: rect(b), closed: true, w: W.med, fill: 'grey' });
      add({ t: 'line', layer: 'COLUMNS', x1: b.x, y1: b.y, x2: b.x + b.w, y2: b.y + b.h, w: W.med });
      add({ t: 'line', layer: 'COLUMNS', x1: b.x + b.w, y1: b.y, x2: b.x, y2: b.y + b.h, w: W.med });
    }
  }

  // The racks, each its footprint at its real size from its own tile, which
  // is the footprint's corner: right and down the page from the top left
  // corner, the other way where tile_start= turns the letters or numbers.
  const footprint = (el) => {
    const { row, col } = el.tile;
    const w = (el.span ? el.span.w : 1) * T;
    const h = (el.span ? el.span.d : 1) * T;
    const j = pageCol(col);
    const i = pageRow(row);
    return { x: t.flipX ? X(j + 1) - w : X(j), y: t.flipY ? Y(i + 1) - h : Y(i), w, h };
  };
  const named = (el, b, layer, second = '') => {
    const s = el.name || el.id;
    const most = P(H.name);
    const across = fitHeight(s, b.w * 0.88, b.h * (second ? 0.45 : 0.8), most);
    const turned = fitHeight(s, b.h * 0.88, b.w * (second ? 0.45 : 0.8), most);
    const rot = turned > across * 1.15 ? 90 : 0;
    const h = rot ? turned : across;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (!second) {
      const item = { t: 'text', layer, x: cx, y: cy, h, s, align: 'center', valign: 'middle', rot };
      // On paper, a long name cut in two where it has a break -- AI_HC_42_ /
      // P150_56 -- can be two or three times the size, and read at all. The
      // DXF keeps it whole, one TEXT a CAD program can find.
      const parts = splitName(s);
      if (parts) {
        const longest = Math.max([...parts[0]].length, [...parts[1]].length);
        const two = (w, hh) => Math.min(most, w / (longest * CHAR_W), hh / 2.4);
        const flat = two(b.w * 0.88, b.h * 0.8);
        const up = two(b.h * 0.88, b.w * 0.8);
        const best = Math.max(flat, up);
        if (best > h * 1.3) item.wrap = { lines: parts, h: best, rot: up > flat * 1.15 ? 90 : 0 };
      }
      add(item);
      return;
    }
    const h2 = Math.min(h * 0.8, fitHeight(second, (rot ? b.h : b.w) * 0.88, (rot ? b.w : b.h) * 0.3, most));
    const off = (h + h2) * 0.6;
    const [dx, dy] = rot ? [-off / 2, 0] : [0, -off / 2];
    add({ t: 'text', layer, x: cx + dx, y: cy + dy, h, s, align: 'center', valign: 'middle', rot });
    add({ t: 'text', layer, x: cx - dx, y: cy - dy, h: h2, s: second, align: 'center', valign: 'middle', rot });
  };
  for (const rack of t.racks) {
    const b = footprint(rack);
    add({ t: 'poly', layer: 'RACKS', pts: rect(b), closed: true, w: W.med, fill: 'white', key: rack.key });
    // Its front (DV-023): a second line just inside the edge it faces, and
    // its name in the rest of it, clear of that line.
    let rest = b;
    if (rack.facing) {
      const deep = rack.facing === 'north' || rack.facing === 'south' ? b.h : b.w;
      const k = deep / 8;
      const line = {
        north: [b.x, b.y + k, b.x + b.w, b.y + k],
        south: [b.x, b.y + b.h - k, b.x + b.w, b.y + b.h - k],
        west: [b.x + k, b.y, b.x + k, b.y + b.h],
        east: [b.x + b.w - k, b.y, b.x + b.w - k, b.y + b.h],
      }[rack.facing];
      add({ t: 'line', layer: 'RACK-FRONTS', x1: line[0], y1: line[1], x2: line[2], y2: line[3], w: W.heavy });
      rest = {
        north: { x: b.x, y: b.y + k, w: b.w, h: b.h - k },
        south: { x: b.x, y: b.y, w: b.w, h: b.h - k },
        west: { x: b.x + k, y: b.y, w: b.w - k, h: b.h },
        east: { x: b.x, y: b.y, w: b.w - k, h: b.h },
      }[rack.facing];
    }
    named(rack, rest, 'RACK-NAMES');
  }
  // Equipment on the floor (DV-024): its footprint, its name, and what it is.
  for (const device of t.devices) {
    const b = footprint(device);
    add({ t: 'poly', layer: 'EQUIPMENT', pts: rect(b), closed: true, w: W.med, fill: 'white', key: device.key });
    const inset = Math.min(P(0.6), Math.min(b.w, b.h) / 10);
    add({ t: 'poly', layer: 'EQUIPMENT', pts: rect({ x: b.x + inset, y: b.y + inset, w: b.w - 2 * inset, h: b.h - 2 * inset }), closed: true, w: W.thin });
    const what = String(device.attrs.role || (device.kind !== 'node' ? device.kind : '')).toUpperCase();
    named(device, b, 'EQUIPMENT-NAMES', what);
  }

  // The walls round the floor, with an opening where a door is in one, and
  // the door's leaf and swing into the room.
  if (floor && shape) {
    const walls = wallsOf(shape);
    const openings = [];
    for (const area of floor.doors) {
      const p = onPage(area);
      let found = false;
      for (const w of walls) {
        if (w.y0 === w.y1) {
          if (w.y0 !== p.i0 && w.y0 !== p.i1 + 1) continue;
          const a = Math.max(w.x0, p.j0);
          const b = Math.min(w.x1, p.j1 + 1);
          if (a >= b) continue;
          openings.push({ across: true, at: w.y0, a, b, into: w.y0 === p.i0 ? 1 : -1 });
          found = true;
        } else {
          if (w.x0 !== p.j0 && w.x0 !== p.j1 + 1) continue;
          const a = Math.max(w.y0, p.i0);
          const b = Math.min(w.y1, p.i1 + 1);
          if (a >= b) continue;
          openings.push({ across: false, at: w.x0, a, b, into: w.x0 === p.j0 ? 1 : -1 });
          found = true;
        }
      }
      // A door on no wall is a tile marked as one.
      if (!found) {
        const b = boxOf(p);
        add({ t: 'poly', layer: 'DOORS', pts: rect(b), closed: true, w: W.fine, dash: true });
        add({ t: 'text', layer: 'DOORS', x: b.x + b.w / 2, y: b.y + b.h / 2, h: fitHeight('DOOR', b.w * 0.8, b.h * 0.5, P(H.label)), s: 'DOOR', align: 'center', valign: 'middle', rot: 0 });
      }
    }
    for (const w of walls) {
      const horiz = w.y0 === w.y1;
      const at = horiz ? w.y0 : w.x0;
      let runs = [[horiz ? w.x0 : w.y0, horiz ? w.x1 : w.y1]];
      for (const o of openings) if (o.across === horiz && o.at === at) runs = cut(runs, o.a, o.b);
      for (const [a, b] of runs) {
        add(horiz ? { t: 'line', layer: 'WALLS', x1: X(a), y1: Y(at), x2: X(b), y2: Y(at), w: W.wall }
          : { t: 'line', layer: 'WALLS', x1: X(at), y1: Y(a), x2: X(at), y2: Y(b), w: W.wall });
      }
    }
    for (const o of dedupe(openings)) doorSwing(o, X, Y, add);
  }

  // The row letters down both sides, and the tile numbers along the top and
  // bottom, each on its tile; where the tiles are too small on paper for
  // every one, every 2nd, 5th, 10th ...
  const lh = P(H.label);
  const gap = P(LABEL_GAP);
  const rowStep = labelStep(T, lh * 1.3);
  for (let i = 0; i < g.rows; i++) {
    const r = t.flipY ? g.rowMax - i : g.rowMin + i;
    if (rowStep > 1 && r % rowStep) continue;
    const s = tileRowLetters(r);
    const y = Y(i) + T / 2;
    add({ t: 'text', layer: 'GRID-LABELS', x: X(0) - gap, y, h: lh, s, align: 'right', valign: 'middle', rot: 0 });
    add({ t: 'text', layer: 'GRID-LABELS', x: X(g.cols) + gap, y, h: lh, s, align: 'left', valign: 'middle', rot: 0 });
  }
  const colStep = labelStep(T, textWidth(String(g.colMax), lh) + lh * 0.6);
  for (let j = 0; j < g.cols; j++) {
    const c = t.flipX ? g.colMax - j : g.colMin + j;
    if (colStep > 1 && c % colStep) continue;
    const x = X(j) + T / 2;
    add({ t: 'text', layer: 'GRID-LABELS', x, y: Y(0) - gap, h: lh, s: String(c), align: 'center', valign: 'bottom', rot: 0 });
    add({ t: 'text', layer: 'GRID-LABELS', x, y: Y(g.rows) + gap, h: lh, s: String(c), align: 'center', valign: 'top', rot: 0 });
  }

  // The overall dimensions: across the top, and down the left side.
  const top = Y(0) - P(d.ends + DIM_GAP);
  const left = X(0) - P(d.side + DIM_GAP);
  dimension({ x1: X(0), y1: top, x2: X(g.cols), y2: top, from: Y(0) - P(d.ends), text: lengthText(W0, imperial), n }, add);
  dimension({ x1: left, y1: Y(0), x2: left, y2: Y(g.rows), from: X(0) - P(d.side), text: lengthText(H0, imperial), n }, add);

  // The room's name, above it all.
  add({ t: 'text', layer: 'ROOM-NAMES', x: X(0), y: top - P(H.dim + 3), h: P(H.room), s: called(room).toUpperCase(), align: 'left', valign: 'baseline', rot: 0 });
}

/**
 * A name cut in two at the break -- an underscore, a dash, a dot, a slash or
 * a space -- nearest its middle, the break kept at the end of the first
 * part; or null when it has none to cut at, or is short enough whole.
 */
export function splitName(s) {
  const chars = [...String(s)];
  if (chars.length < 8) return null;
  let at = -1;
  let worst = Infinity;
  chars.forEach((ch, k) => {
    if (!/[_\-./ ]/.test(ch) || k === 0 || k === chars.length - 1) return;
    const longer = Math.max(k + 1, chars.length - k - 1);
    if (longer < worst) {
      worst = longer;
      at = k;
    }
  });
  if (at < 0) return null;
  return [chars.slice(0, at + 1).join('').trimEnd(), chars.slice(at + 1).join('').trimStart()];
}

/** Stretches [a, b] merged where they touch or overlap, in order. */
function merge(spans) {
  const out = [];
  for (const [a, b] of spans.sort((p, q) => p[0] - q[0] || p[1] - q[1])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Stretches with [a, b] taken out of them. */
function cut(runs, a, b) {
  const out = [];
  for (const [x, y] of runs) {
    if (b <= x || a >= y) { out.push([x, y]); continue; }
    if (x < a) out.push([x, a]);
    if (b < y) out.push([b, y]);
  }
  return out;
}

/** The openings once each: a door of two tiles names its wall once. */
function dedupe(openings) {
  const seen = new Set();
  return openings.filter((o) => {
    const k = `${o.across}|${o.at}|${o.a}|${o.b}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * A door in an opening: its leaf open at right angles into the room, and
 * the arc it swings through, hinged at the opening's first end; two leaves,
 * one from each end, where the opening is two tiles or more.
 */
function doorSwing(o, X, Y, add) {
  const leaves = o.b - o.a >= 2 ? [[o.a, (o.b - o.a) / 2, 1], [o.b, (o.b - o.a) / 2, -1]] : [[o.a, o.b - o.a, 1]];
  for (const [hinge, len, toward] of leaves) {
    if (o.across) {
      // A wall across the page at y = at; the leaf runs down (into 1) or up.
      const cx = X(hinge);
      const cy = Y(o.at);
      const r = X(hinge + len) - cx;
      const ey = cy + o.into * r;
      add({ t: 'line', layer: 'DOORS', x1: cx, y1: cy, x2: cx, y2: ey, w: W.med });
      // The closed leaf lies along the wall, towards the other end: angle 0
      // from the first end, 180 from the second; open, it is at 90 or 270.
      const shut = toward > 0 ? 0 : 180;
      const open = o.into > 0 ? 90 : 270;
      add({ t: 'arc', layer: 'DOORS', cx, cy, r, ...span(shut, open), w: W.fine });
    } else {
      const cx = X(o.at);
      const cy = Y(hinge);
      const r = Y(hinge + len) - cy;
      const ex = cx + o.into * r;
      add({ t: 'line', layer: 'DOORS', x1: cx, y1: cy, x2: ex, y2: cy, w: W.med });
      const shut = toward > 0 ? 90 : 270;
      const open = o.into > 0 ? 0 : 180;
      add({ t: 'arc', layer: 'DOORS', cx, cy, r, ...span(shut, open), w: W.fine });
    }
  }
}

/** The quarter turn between two angles a right angle apart, as a0 < a1 (degrees, y down). */
function span(p, q) {
  let a0 = Math.min(p, q);
  let a1 = Math.max(p, q);
  if (a1 - a0 > 180) [a0, a1] = [a1, a0 + 360];
  return { a0, a1 };
}

/** Lines at 45 degrees across a box, `step` apart: a hatch. */
function hatch(b, step) {
  const out = [];
  // Lines x - y = c, for c from -h to w.
  for (let c = -b.h + step / 2; c < b.w; c += step) {
    const x1 = Math.max(0, c);
    const y1 = x1 - c;
    const x2 = Math.min(b.w, c + b.h);
    const y2 = x2 - c;
    out.push([b.x + x1, b.y + y1, b.x + x2, b.y + y2]);
  }
  return out;
}

/** A dimension: its line, the extension lines out to it, ticks at its ends, and its length. */
function dimension({ x1, y1, x2, y2, from, text, n }, add) {
  const P = (mm) => mm * n;
  const across = y1 === y2;
  const tick = P(1.2);
  const over = P(1.5);
  add({ t: 'line', layer: 'DIMENSIONS', x1: across ? x1 - over : x1, y1: across ? y1 : y1 - over, x2: across ? x2 + over : x2, y2: across ? y2 : y2 + over, w: W.fine });
  for (const [x, y] of [[x1, y1], [x2, y2]]) {
    // An extension line from near the drawing out past the dimension line.
    if (across) add({ t: 'line', layer: 'DIMENSIONS', x1: x, y1: from - P(1), x2: x, y2: y - over, w: W.thin });
    else add({ t: 'line', layer: 'DIMENSIONS', x1: from - P(1), y1: y, x2: x - over, y2: y, w: W.thin });
    add({ t: 'line', layer: 'DIMENSIONS', x1: x - tick, y1: y + tick, x2: x + tick, y2: y - tick, w: W.heavy });
  }
  if (across) add({ t: 'text', layer: 'DIMENSIONS', x: (x1 + x2) / 2, y: y1 - P(1), h: P(H.dim), s: text, align: 'center', valign: 'baseline', rot: 0 });
  else add({ t: 'text', layer: 'DIMENSIONS', x: x1 - P(1), y: (y1 + y2) / 2, h: P(H.dim), s: text, align: 'center', valign: 'baseline', rot: 90 });
}

// ------------------------------------------------------- frame and title block

/** The frame, the north arrow, the scale bar, the notes and the title block. */
function drawSheet(plan, { frame, units, drawn, opts, notes }, add) {
  const n = plan.scale;
  const P = (mm) => mm * n;
  const box = (layer, x0, y0, x1, y1, w) => add({ t: 'poly', layer, pts: [[P(x0), P(y0)], [P(x1), P(y0)], [P(x1), P(y1)], [P(x0), P(y1)]], closed: true, w });
  const line = (layer, x1, y1, x2, y2, w) => add({ t: 'line', layer, x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), w });
  const text = (layer, x, y, h, s, align = 'left', valign = 'baseline', rot = 0) => add({ t: 'text', layer, x: P(x), y: P(y), h: P(h), s, align, valign, rot });

  box('SHEET', frame.x0, frame.y0, frame.x1, frame.y1, W.heavy);

  // The band along the bottom: north arrow, scale bar and notes, then the title block.
  const bandTop = frame.y1 - TB_H;
  line('SHEET', frame.x0, bandTop, frame.x1 - TB_W, bandTop, W.med);

  // North (DV-023): the top of the sheet.
  const nx = frame.x0 + 12;
  const ny = bandTop + TB_H / 2 + 2;
  const r = 7;
  add({ t: 'circle', layer: 'SCALE', cx: P(nx), cy: P(ny), r: P(r), w: W.fine });
  add({ t: 'poly', layer: 'SCALE', pts: [[P(nx), P(ny - r + 0.5)], [P(nx), P(ny + r * 0.55)], [P(nx - r * 0.45), P(ny + r * 0.55)]], closed: true, w: W.fine, fill: 'black' });
  add({ t: 'poly', layer: 'SCALE', pts: [[P(nx), P(ny - r + 0.5)], [P(nx + r * 0.45), P(ny + r * 0.55)], [P(nx), P(ny + r * 0.55)]], closed: true, w: W.fine });
  text('SCALE', nx, ny - r - 1.5, 3, 'N', 'center', 'baseline');

  // The scale bar: a round length, in metres, or in feet where every room
  // gives its tile in inches or feet.
  const feet = units === 'imperial';
  const unit = feet ? 304.8 : 1000;
  const longest = 70;   // mm on paper
  let value = feet ? 1 : 0.5;
  for (const v of feet ? [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000]
    : [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000]) {
    if ((v * unit) / n <= longest) value = v;
  }
  const lead = Number(String(value).replace(/^0\.?0*/, '')[0]);
  const parts = lead === 2 ? 4 : 5;
  const len = (value * unit) / n;
  const bx = frame.x0 + 28;
  const by = bandTop + 15;
  const bh = 2;
  for (let k = 0; k < parts; k++) {
    const x0 = bx + (len * k) / parts;
    const x1 = bx + (len * (k + 1)) / parts;
    add({ t: 'poly', layer: 'SCALE', pts: [[P(x0), P(by)], [P(x1), P(by)], [P(x1), P(by + bh)], [P(x0), P(by + bh)]], closed: true, w: W.fine, fill: k % 2 ? 'white' : 'black' });
  }
  text('SCALE', bx, by - 1, H.label, '0', 'center', 'baseline');
  text('SCALE', bx + len, by - 1, H.label, `${value} ${feet ? 'ft' : 'm'}`, 'center', 'baseline');
  text('SCALE', bx, by + bh + 5, H.field, `SCALE 1:${n} AT ${plan.paper}`, 'left', 'baseline');

  // The notes, wrapped to the space left of the title block.
  const notesX = bx + Math.max(len, 50) + 8;
  const notesW = frame.x1 - TB_W - notesX - 3;
  const lines = [];
  for (const note of notes) for (const line of wrap(note, notesW, H.note)) lines.push(line);
  const room = Math.floor((TB_H - 8) / (H.note * 1.45));
  const shown = lines.length > room ? [...lines.slice(0, room - 1), '…'] : lines;
  text('NOTES', notesX, bandTop + 5, H.fieldLabel, 'NOTES');
  shown.forEach((s, k) => text('NOTES', notesX, bandTop + 9 + k * H.note * 1.45, H.note, s));

  // The title block: what the drawing is of, at what scale, from what.
  const tx0 = frame.x1 - TB_W;
  const ty0 = frame.y1 - TB_H;
  box('TITLE', tx0, ty0, frame.x1, frame.y1, W.heavy);
  const sites = [...new Set(drawn.map((d) => siteOf(d.room)).filter(Boolean))];
  const roomsText = drawn.map((d) => called(d.room)).join(', ');
  const rowsY = [ty0, ty0 + 8, ty0 + 16, ty0 + 26, ty0 + 33, frame.y1];
  for (const y of rowsY.slice(1, -1)) line('TITLE', tx0, y, frame.x1, y, W.med);
  const cols1 = [tx0, tx0 + 40, tx0 + 80, frame.x1];
  for (const x of cols1.slice(1, -1)) line('TITLE', x, rowsY[3], x, rowsY[4], W.med);
  line('TITLE', tx0 + 110, rowsY[4], tx0 + 110, rowsY[5], W.med);
  const field = (x0, y0, x1, y1, label, value, most = H.field) => {
    text('TITLE', x0 + 1.5, y0 + 2.2, H.fieldLabel, label);
    const h = fitHeight(value, x1 - x0 - 3, y1 - y0 - 3.5, most);
    text('TITLE', x0 + 1.5, y1 - 1.6, h, value);
  };
  field(tx0, rowsY[0], frame.x1, rowsY[1], 'SITE', sites.length ? sites.map(called).join(', ') : '—');
  field(tx0, rowsY[1], frame.x1, rowsY[2], drawn.length > 1 ? 'ROOMS' : 'ROOM', roomsText);
  field(tx0, rowsY[2], frame.x1, rowsY[3], 'DRAWING', 'FLOOR PLAN', H.heading);
  field(cols1[0], rowsY[3], cols1[1], rowsY[4], 'SCALE', `1:${n}`);
  field(cols1[1], rowsY[3], cols1[2], rowsY[4], 'SHEET', `${plan.paper} landscape`);
  field(cols1[2], rowsY[3], cols1[3], rowsY[4], 'DATE', opts.date || '—');
  field(tx0, rowsY[4], tx0 + 110, rowsY[5], 'FROM', opts.file || '—', 2.5);
  field(tx0 + 110, rowsY[4], frame.x1, rowsY[5], 'DRAWN BY', `datacenter_visualization ${plan.version}`, 2.5);
}

/** A note cut into lines that fit `w` mm at height `h`. */
function wrap(s, w, h) {
  const most = Math.max(10, Math.floor(w / (CHAR_W * h)));
  const out = [];
  let line = '';
  for (const word of String(s).split(/\s+/)) {
    if (!line) line = word;
    else if ((line + ' ' + word).length <= most) line += ' ' + word;
    else {
      out.push(line);
      line = word;
    }
    while (line.length > most) {
      out.push(line.slice(0, most));
      line = line.slice(most);
    }
  }
  if (line) out.push(line);
  return out;
}

// -------------------------------------------------------------------- DXF

/** A number as DXF writes one: at most three decimals, always with a point. */
function num(v) {
  let s = (Math.round(v * 1000) / 1000).toFixed(3).replace(/0+$/, '').replace(/\.$/, '.0');
  if (s === '-0.0') s = '0.0';
  return s;
}

/**
 * Text as a DXF R12 TEXT entity holds it: plain ASCII, every other
 * character as \U+XXXX (one past the Basic Multilingual Plane, which R12
 * cannot name, as ?), a caret as "^ " so it is not read as a control
 * character, and the percent signs of a "%%" tripled so they are not read
 * as a special character code.
 */
export function dxfText(s) {
  let out = '';
  for (const ch of String(s)) {
    const code = ch.codePointAt(0);
    if (code < 32) out += ' ';
    else if (ch === '^') out += '^ ';
    else if (code < 127) out += ch;
    else if (code <= 0xffff) out += `\\U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
    else out += '?';
  }
  if (out.includes('%%')) out = out.replace(/%/g, '%%%');
  return out.slice(0, 250);
}

/**
 * The drawing as a DXF file: AutoCAD R12 (AC1009) ASCII, the version every
 * CAD program reads, in millimetres, each shape on its layer. Text heights
 * and dashes are sized for plotting at the drawing's scale.
 */
export function toDXF(plan) {
  const out = [];
  const g = (code, value) => out.push(String(code), String(value));
  const n = plan.scale;
  const top = plan.sheet.h;
  const Y = (y) => top - y;
  g(999, `Floor plan, 1:${n} on ${plan.paper}, written by datacenter_visualization ${plan.version}`);

  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$DWGCODEPAGE'); g(3, 'ANSI_1252');
  g(9, '$INSBASE'); g(10, '0.0'); g(20, '0.0'); g(30, '0.0');
  g(9, '$EXTMIN'); g(10, '0.0'); g(20, '0.0'); g(30, '0.0');
  g(9, '$EXTMAX'); g(10, num(plan.sheet.w)); g(20, num(plan.sheet.h)); g(30, '0.0');
  g(9, '$LIMMIN'); g(10, '0.0'); g(20, '0.0');
  g(9, '$LIMMAX'); g(10, num(plan.sheet.w)); g(20, num(plan.sheet.h));
  g(9, '$LTSCALE'); g(40, num(n));
  g(9, '$TEXTSIZE'); g(40, num(H.name * n));
  g(9, '$INSUNITS'); g(70, 4);
  g(9, '$MEASUREMENT'); g(70, 1);
  g(0, 'ENDSEC');

  g(0, 'SECTION'); g(2, 'TABLES');
  // The view a program opens on: the whole sheet.
  g(0, 'TABLE'); g(2, 'VPORT'); g(70, 1);
  g(0, 'VPORT'); g(2, '*ACTIVE'); g(70, 0);
  g(10, '0.0'); g(20, '0.0'); g(11, '1.0'); g(21, '1.0');
  g(12, num(plan.sheet.w / 2)); g(22, num(plan.sheet.h / 2));
  g(13, '0.0'); g(23, '0.0'); g(14, '10.0'); g(24, '10.0'); g(15, '10.0'); g(25, '10.0');
  g(16, '0.0'); g(26, '0.0'); g(36, '1.0'); g(17, '0.0'); g(27, '0.0'); g(37, '0.0');
  g(40, num(plan.sheet.h * 1.05)); g(41, num(plan.sheet.pw / plan.sheet.ph));
  g(42, '50.0'); g(43, '0.0'); g(44, '0.0'); g(50, '0.0'); g(51, '0.0');
  g(71, 0); g(72, 100); g(73, 1); g(74, 3); g(75, 0); g(76, 0); g(77, 0); g(78, 0);
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 2);
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, '0.0');
  g(0, 'LTYPE'); g(2, 'DASHED'); g(70, 0); g(3, 'Dashed __ __ __'); g(72, 65); g(73, 2); g(40, '1.5'); g(49, '1.0'); g(49, '-0.5');
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, LAYERS.length + 1);
  g(0, 'LAYER'); g(2, '0'); g(70, 0); g(62, 7); g(6, 'CONTINUOUS');
  for (const layer of LAYERS) {
    g(0, 'LAYER'); g(2, layer.name); g(70, 0); g(62, layer.color); g(6, 'CONTINUOUS');
  }
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1);
  g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, '0.0'); g(41, '1.0'); g(50, '0.0'); g(71, 0); g(42, num(H.name * n)); g(3, 'txt'); g(4, '');
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'VIEW'); g(70, 0); g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'UCS'); g(70, 0); g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'APPID'); g(70, 1);
  g(0, 'APPID'); g(2, 'ACAD'); g(70, 0);
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'DIMSTYLE'); g(70, 0); g(0, 'ENDTAB');
  g(0, 'ENDSEC');

  g(0, 'SECTION'); g(2, 'BLOCKS'); g(0, 'ENDSEC');

  g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const layer of LAYERS) {
    for (const item of plan.items) {
      if (item.layer !== layer.name || item.mask) continue;
      const head = (type) => {
        g(0, type);
        g(8, item.layer);
        if (item.dash) g(6, 'DASHED');
      };
      if (item.t === 'line') {
        head('LINE');
        g(10, num(item.x1)); g(20, num(Y(item.y1))); g(30, '0.0');
        g(11, num(item.x2)); g(21, num(Y(item.y2))); g(31, '0.0');
      } else if (item.t === 'poly') {
        // A filled shape of three or four corners is a SOLID, whose corners
        // go first, second, fourth, third: it is drawn as two triangles.
        if (item.fill === 'black' && item.pts.length <= 4) {
          const [a, b, c, d = c] = item.pts;
          head('SOLID');
          [a, b, d, c].forEach(([x, y], k) => { g(10 + k, num(x)); g(20 + k, num(Y(y))); g(30 + k, '0.0'); });
        }
        head('POLYLINE');
        g(66, 1); g(10, '0.0'); g(20, '0.0'); g(30, '0.0'); g(70, item.closed ? 1 : 0);
        for (const [x, y] of item.pts) {
          g(0, 'VERTEX'); g(8, item.layer); g(10, num(x)); g(20, num(Y(y))); g(30, '0.0');
        }
        g(0, 'SEQEND'); g(8, item.layer);
      } else if (item.t === 'text') {
        head('TEXT');
        g(10, num(item.x)); g(20, num(Y(item.y))); g(30, '0.0');
        g(40, num(item.h)); g(1, dxfText(item.s));
        if (item.rot) g(50, num(item.rot));
        const hj = { left: 0, center: 1, right: 2 }[item.align] || 0;
        const vj = { baseline: 0, bottom: 1, middle: 2, top: 3 }[item.valign] || 0;
        if (hj) g(72, hj);
        if (hj || vj) { g(11, num(item.x)); g(21, num(Y(item.y))); g(31, '0.0'); }
        if (vj) g(73, vj);
      } else if (item.t === 'arc') {
        // Turned over, as y is: the angles run the other way.
        head('ARC');
        g(10, num(item.cx)); g(20, num(Y(item.cy))); g(30, '0.0'); g(40, num(item.r));
        g(50, num(((-item.a1 % 360) + 360) % 360)); g(51, num(((-item.a0 % 360) + 360) % 360));
      } else if (item.t === 'circle') {
        head('CIRCLE');
        g(10, num(item.cx)); g(20, num(Y(item.cy))); g(30, '0.0'); g(40, num(item.r));
      }
    }
  }
  g(0, 'ENDSEC');
  g(0, 'EOF');
  return `${out.join('\n')}\n`;
}

// -------------------------------------------------------------------- SVG

/** Text as XML holds it. */
export function xmlText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** A number on paper: mm, to a thousandth. */
const mm = (v) => {
  const s = String(Math.round(v * 1000) / 1000);
  return s === '-0' ? '0' : s;
};

const FILLS = { white: '#fff', black: '#000', grey: '#d4d4d4' };

/**
 * The drawing as an SVG drawing sheet, sized in millimetres for its paper:
 * printed at 100% (or to PDF) it is at the scale its title block states.
 * Each layer is a group, which Inkscape shows as a layer.
 */
export function toSVG(plan) {
  const n = plan.scale;
  const { pw, ph } = plan.sheet;
  const P = (v) => mm(v / n);
  const title = `Floor plan: ${plan.rooms.map(called).join(', ')}`;
  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<!-- ${xmlText(`Floor plan, 1:${n} on ${plan.paper}, written by datacenter_visualization ${plan.version}`).replace(/--/g, '- -')} -->`,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" `
      + `width="${pw}mm" height="${ph}mm" viewBox="0 0 ${pw} ${ph}" font-family="Helvetica, Arial, sans-serif">`,
    `<title>${xmlText(title)}</title>`,
    `<rect width="${pw}" height="${ph}" fill="#fff"/>`,
  ];
  for (const layer of LAYERS) {
    const items = plan.items.filter((it) => it.layer === layer.name);
    if (!items.length) continue;
    out.push(`<g id="${layer.name.toLowerCase()}" inkscape:groupmode="layer" inkscape:label="${layer.name}" `
      + `stroke="${layer.stroke}" fill="none" stroke-linecap="square">`);
    for (const it of items) {
      const sw = it.w ? ` stroke-width="${it.w}"` : '';
      const dash = it.dash ? ' stroke-dasharray="1.5 0.75"' : '';
      if (it.t === 'line') {
        out.push(`<line x1="${P(it.x1)}" y1="${P(it.y1)}" x2="${P(it.x2)}" y2="${P(it.y2)}"${sw}${dash}/>`);
      } else if (it.t === 'poly') {
        const pts = it.pts.map(([x, y]) => `${P(x)},${P(y)}`).join(' ');
        if (it.mask) {
          out.push(`<polygon points="${pts}" fill="#fff" stroke="none"/>`);
          continue;
        }
        const fill = it.fill ? ` fill="${FILLS[it.fill]}"` : '';
        out.push(`<${it.closed ? 'polygon' : 'polyline'} points="${pts}"${fill}${sw}${dash}/>`);
      } else if (it.t === 'circle') {
        out.push(`<circle cx="${P(it.cx)}" cy="${P(it.cy)}" r="${P(it.r)}"${sw}/>`);
      } else if (it.t === 'arc') {
        const at = (a) => [it.cx + it.r * Math.cos((a * Math.PI) / 180), it.cy + it.r * Math.sin((a * Math.PI) / 180)];
        const [x0, y0] = at(it.a0);
        const [x1, y1] = at(it.a1);
        out.push(`<path d="M${P(x0)} ${P(y0)}A${P(it.r)} ${P(it.r)} 0 ${it.a1 - it.a0 > 180 ? 1 : 0} 1 ${P(x1)} ${P(y1)}"${sw}/>`);
      } else if (it.t === 'text' && it.wrap) {
        // A name cut in two on paper: two lines about its centre.
        const h = it.wrap.h / n;
        const x = it.x / n;
        const y = it.y / n;
        const turn = it.wrap.rot ? ` transform="rotate(${mm(-it.wrap.rot)} ${mm(x)} ${mm(y)})"` : '';
        const [a, b] = it.wrap.lines;
        out.push(`<text font-size="${mm(h)}" text-anchor="middle" fill="${layer.stroke}" stroke="none"${turn}>`
          + `<tspan x="${mm(x)}" y="${mm(y - 0.25 * h)}">${xmlText(a)}</tspan>`
          + `<tspan x="${mm(x)}" y="${mm(y + 0.95 * h)}">${xmlText(b)}</tspan></text>`);
      } else if (it.t === 'text') {
        const h = it.h / n;
        // Placed by its baseline, worked out here rather than left to
        // dominant-baseline, which not every program reads.
        const drop = { baseline: 0, bottom: -0.2 * h, middle: 0.35 * h, top: 0.72 * h }[it.valign] || 0;
        const anchor = { left: 'start', center: 'middle', right: 'end' }[it.align] || 'start';
        const x = it.x / n;
        const y = it.y / n;
        const turn = it.rot ? ` transform="rotate(${mm(-it.rot)} ${mm(x)} ${mm(y)})"` : '';
        out.push(`<text x="${mm(x)}" y="${mm(y + drop)}" font-size="${mm(h)}" text-anchor="${anchor}" fill="${layer.stroke}" stroke="none"${turn}>${xmlText(it.s)}</text>`);
      }
    }
    out.push('</g>');
  }
  out.push('</svg>');
  return `${out.join('\n')}\n`;
}

// --------------------------------------------------------------- file names

/** The name to save a drawing under: its room's id, or the layout's title for several. */
export function planFileName(plan, model, ext) {
  const base = plan.rooms.length === 1 ? plan.rooms[0].id : (model.title || 'layout');
  return `${String(base).replace(/[^\w.-]+/g, '_')}-floor-plan.${ext}`;
}

/** Today's date as the title block writes it: YYYY-MM-DD, local time. */
export function today(now = new Date()) {
  const p = (v) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
