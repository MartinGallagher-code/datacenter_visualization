// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The floor plan as a drawing (DV-025): every layout=tiles room seen from
// above, at its real size in millimetres, laid out on drawing sheets, and
// written as DXF (which CAD programs open), or as SVG sheets or one PDF of
// them all (which print to scale). Each room is drawn at the largest scale it fits its sheet at;
// rooms share a sheet when they fit on it at the same scale and the title
// block says the same of them, and otherwise take a sheet each.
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
// paper, and the PDF writer points; the DXF writer turns y round, since
// DXF's y runs up, and so does the PDF's. Sizes that are
// about the paper -- text, line weights, gaps -- are given in paper mm and
// multiplied by the scale where they are placed.

import { TILE_MM, tileRowLetters } from './parse.js';
import { hotFloor, shapeOf, tileAisles, wallsOf } from './layout.js';
import { bandOf, longestRun, outlineOf, trayPath } from './trays.js';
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
const TB_H = 52;
const ROOM_GAP = 20;      // between two rooms on one sheet

// Text heights on paper, in mm.
const H = { name: 2.5, label: 2.0, dim: 2.5, room: 4.0, note: 2.0, aisle: 2.5, field: 3.0, fieldLabel: 1.6, heading: 5.0, floorLabel: 3.0 };
const CHAR_W = 0.62;      // a character's width, as a share of its height: Helvetica's, near enough
// A CAD program draws text in a font of its own, wider than Helvetica:
// LibreCAD's standard font is 0.86 of its height to a character, and
// AutoCAD's txt about the same. So text that has to fit a space -- a rack's
// name inside the rack -- is made smaller in the DXF where it would run out
// of it, and the notes are cut into lines at this width in both formats.
export const CAD_CHAR_W = 0.9;

/**
 * What a .dc may say for the title block (DV-025), as attributes like any
 * other: on the dc line for the whole site, or on a line above a tile room
 * or on the room line itself, the nearest one winning, as attributes do.
 * An older viewer reads them as plain attributes and draws nothing new.
 */
export const TITLE_FIELDS = ['company', 'project', 'drawing_title', 'drawing_no', 'drawing_rev', 'drawing_date', 'drawn_by', 'checked_by', 'approved_by'];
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
  // Cable trays round the walls (DV-032), and their names: over the tiles
  // kept clear, under the columns and the racks, whose fill hides them.
  { name: 'TRAYS', color: 30, stroke: '#000' },
  { name: 'TRAY-NAMES', color: 30, stroke: '#000' },
  { name: 'COLUMNS', color: 7, stroke: '#000' },
  { name: 'RACKS', color: 7, stroke: '#000' },
  { name: 'RACK-FRONTS', color: 4, stroke: '#000' },
  { name: 'EQUIPMENT', color: 6, stroke: '#000' },
  { name: 'WALLS', color: 7, stroke: '#000' },
  { name: 'DOORS', color: 3, stroke: '#000' },
  { name: 'RACK-NAMES', color: 7, stroke: '#000' },
  { name: 'EQUIPMENT-NAMES', color: 6, stroke: '#000' },
  // The labels a .dc writes (DV-034): on the floor, and after a rack's,
  // a device's or a room's name. Only in a drawing that has one, so a
  // layout without labels exports exactly as it did.
  { name: 'LABELS', color: 7, stroke: '#000' },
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
      // A cable tray (DV-032) runs round the walls: it needs no tile.
      if (child.tile || child.tiles || child.tray) continue;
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
  for (const { cover } of [...t.racks, ...t.devices]) reach(cover.r0, cover.c0, cover.r1, cover.c1);
  const floor = t.floor;
  if (floor) for (const a of [floor.extent, ...floor.outline, ...floor.columns, ...floor.doors, ...floor.nogo]) if (a) reach(a.r0, a.c0, a.r1, a.c1);
  // Its labels (DV-034), as the plan view's grid reaches them.
  for (const a of t.labels || []) reach(a.r0, a.c0, a.r1, a.c1);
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

/** A room's title-block fields: what its own line says, or the nearest line above it. */
function fieldsOf(room) {
  const out = {};
  for (const key of TITLE_FIELDS) {
    const v = room.attrsEff[key];
    out[key] = v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
  }
  return out;
}

/** How a set of rooms is measured: in mm, in feet and inches, or some of each. */
const unitsOf = (list) => (list.every((d) => d.imperial) ? 'imperial' : list.some((d) => d.imperial) ? 'mixed' : 'metric');

/**
 * Blocks laid out in shelves, in order: left to right along a shelf while
 * they fit `width`, then a new shelf under it. Where each block goes, from
 * the top left, and how big the whole is.
 */
export function shelve(blocks, width) {
  const at = [];
  let x = 0;
  let y = 0;
  let shelf = 0;
  let w = 0;
  for (const b of blocks) {
    if (x > 0 && x + ROOM_GAP + b.w > width) {
      y += shelf + ROOM_GAP;
      x = 0;
      shelf = 0;
    }
    const bx = x > 0 ? x + ROOM_GAP : 0;
    at.push({ x: bx, y });
    x = bx + b.w;
    shelf = Math.max(shelf, b.h);
    w = Math.max(w, x);
  }
  return { at, w, h: y + shelf };
}

/** What a sheet says in its notes about the rooms on it. */
function notesOf(drawn, empty, paper) {
  const units = unitsOf(drawn);
  const notes = [units === 'imperial' ? 'Dimensions in feet and inches.'
    : units === 'mixed' ? 'Dimensions in millimetres, or feet and inches where a room gives its tile in inches or feet.'
      : 'Dimensions in millimetres.'];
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
  // What a tray's lines and label say (DV-032), where a room on the sheet has one.
  if (drawn.some((d) => d.room.tiles.trays && d.room.tiles.trays.length)) {
    notes.push('Cable trays: dashed overhead, solid under the floor; each named with its width and its run round the walls, L.');
  }
  for (const room of empty) notes.push(`${called(room)} is not drawn: nothing stands on a tile in it.`);
  for (const d of drawn) if (d.runsOff) notes.push(`At 1:${d.scale} ${called(d.room)} does not fit the ${paper} sheet.`);
  return notes;
}

/**
 * The floor plan of a layout's tile rooms as a drawing: sheets of shapes in
 * world mm on named layers, each with its frame and title block. What toDXF
 * and toSVG write.
 *
 * Every room is drawn at the largest of 1:50, 1:100, 1:200, 1:500 ... at
 * which it fits the sheet on its own (or at the scale asked for). Rooms go
 * onto sheets in file order: each onto the first sheet at its scale whose
 * title block says the same of it and that it still fits on, laid out in
 * shelves, or else onto a new sheet. So no room is drawn smaller to share a
 * sheet, and one export draws them all.
 *
 * @param model  a parsed layout (parse.js's parseLayout)
 * @param opts.paper  'A3' (the default), 'A2', 'A1' or 'A0', landscape
 * @param opts.scale  the scale's N (100 for 1:100), or null for each room's largest that fits
 * @param opts.room   one room's id, name or path, or null for every tile room
 * @param opts.date   the date in the title block where the file gives no drawing_date= ('' for none)
 * @param opts.dateWins  true: opts.date even where the file gives one (dcplan --date)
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
  const given = opts.date == null ? '' : String(opts.date);
  const empty = [];
  const drawn = [];
  for (const room of rooms) {
    const grid = roomGrid(room);
    if (!grid) {
      empty.push(room);
      continue;
    }
    const fields = fieldsOf(room);
    fields.date = opts.dateWins ? given : fields.drawing_date || given;
    drawn.push({ room, grid, T: room.tiles.mm, imperial: !!(room.tiles.size && room.tiles.size.imperial), fields });
  }
  if (!drawn.length) {
    throw new Error(`nothing stands on a tile in ${rooms.length === 1 ? `room ${rooms[0].id}` : 'any tile room'}, `
      + 'and no extent= or outline= says how big the floor is -- there is nothing to draw');
  }

  const [pw, ph] = PAPERS[paper];
  const frame = { x0: MARGIN, y0: MARGIN, x1: pw - MARGIN, y1: ph - MARGIN };
  const area = { x0: frame.x0 + INSET, y0: frame.y0 + INSET, x1: frame.x1 - INSET, y1: frame.y1 - TB_H - INSET };
  const areaW = area.x1 - area.x0;
  const areaH = area.y1 - area.y0;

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
  const fitsAlone = (d, n) => {
    const b = blockOf(d, n);
    return b.w <= areaW && b.h <= areaH;
  };

  // Each room's scale: the one asked for, or the largest it fits the sheet at.
  for (const d of drawn) {
    if (forced !== null) d.scale = forced;
    else {
      for (const step of scaleSteps()) {
        d.scale = step;
        if (fitsAlone(d, step) || step >= 1e6) break;
      }
    }
    d.runsOff = !fitsAlone(d, d.scale);
  }

  // The sheets, first fit in file order. A room that runs off its sheet has
  // that sheet to itself.
  // A sheet is one drawing: one site, one title block.
  const agree = (a, b) => siteOf(a.room) === siteOf(b.room) && [...TITLE_FIELDS, 'date'].every((key) => a.fields[key] === b.fields[key]);
  const groups = [];
  for (const d of drawn) {
    const home = d.runsOff ? null : groups.find((g) => g.scale === d.scale && !g.runsOff && agree(g.drawn[0], d)
      && shelve([...g.drawn, d].map((x) => blockOf(x, g.scale)), areaW).h <= areaH);
    if (home) home.drawn.push(d);
    else groups.push({ scale: d.scale, runsOff: d.runsOff, drawn: [d] });
  }

  const plan = { paper, version: opts.version || VERSION, rooms: drawn.map((d) => d.room), notes: notesOf(drawn, empty, paper), sheets: [] };

  // In the DXF the sheets stand side by side, edge to edge, their bottoms
  // level: x and y are where each sheet's top left corner is, in world mm
  // with y down, as everything is built.
  const tallest = groups.reduce((most, g) => Math.max(most, ph * g.scale), 0);
  let left = 0;
  groups.forEach((g, k) => {
    const n = g.scale;
    const sheet = {
      number: k + 1, of: groups.length, scale: n, pw, ph, w: pw * n, h: ph * n, x: left, y: tallest - ph * n,
      rooms: g.drawn.map((d) => d.room), fields: g.drawn[0].fields, units: unitsOf(g.drawn),
      notes: notesOf(g.drawn, k === 0 ? empty : [], paper), items: [], grids: [],
    };
    left += sheet.w;
    const add = (item) => sheet.items.push(item);
    const P = (mm) => mm * n;   // paper mm, in world mm

    // The rooms in shelves, the whole centred in the drawing area.
    const packed = shelve(g.drawn.map((d) => blockOf(d, n)), areaW);
    const x0 = area.x0 + Math.max(0, (areaW - packed.w) / 2);
    const y0 = area.y0 + Math.max(0, (areaH - packed.h) / 2);
    g.drawn.forEach((d, j) => {
      // The grid's top left corner, in whole world mm, so every rack's corner
      // and size comes out as exact as its tiles.
      const ox = Math.round(P(x0 + packed.at[j].x + d.margin.left));
      const oy = Math.round(P(y0 + packed.at[j].y + d.margin.top));
      drawRoom(d, ox, oy, n, add);
      sheet.grids.push({ key: d.room.key, x: ox, y: oy, w: d.grid.cols * d.T, h: d.grid.rows * d.T, tile: d.T });
    });
    drawSheet(sheet, plan, { frame, opts }, add);
    plan.sheets.push(sheet);
  });
  plan.model = { w: left, h: tallest };
  plan.layers = layersOf(plan);
  return plan;
}

/**
 * The layers a drawing is written with: every one, but LABELS (DV-034) only
 * where something is on it, so a layout with no labels has the layer table
 * it always had.
 */
export function layersOf(plan) {
  const labelled = plan.sheets.some((sheet) => sheet.items.some((it) => it.layer === 'LABELS'));
  return LAYERS.filter((layer) => layer.name !== 'LABELS' || labelled);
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

  // Cold aisles (DV-023) and the hot floor (DV-052): a dashed edge just
  // inside each, and its name along it. An aisle the racks either side do
  // not agree on is not marked, as in the plan view; hot floor is each
  // rack's, behind it to whatever stops its air, and a cold aisle it reaches
  // into is edged round what is left of it.
  // The labels on the floor (DV-034), where they are on the page: one over the
  // middle of an aisle names it, in place of the aisle's own name.
  const labelled = (t.labels || []).map((label) => boxOf(onPage(label)));
  const hot = hotFloor(t, g);
  const aisleName = (layer, text, box, rot) => {
    const [mx, my] = [box.x + box.w / 2, box.y + box.h / 2];
    if (labelled.some((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h)) return;
    const along = rot ? box.h : box.w;
    const width = rot ? box.w : box.h;
    const h = fitHeight(text, along * 0.8, width * 0.5, P(H.aisle));
    add({ t: 'text', layer, x: mx, y: my, h, s: text, align: 'center', valign: 'middle', rot, fit: along * 0.8 });
  };
  // An area of floor made of rectangles, in the page's tiles: its edge,
  // dashed, and its name in its biggest rectangle.
  const area = (layer, text, u) => {
    for (const e of u.outline) add({ t: 'line', layer, x1: X(e.x0), y1: Y(e.y0), x2: X(e.x1), y2: Y(e.y1), w: W.fine, dash: true });
    const b = u.biggest;
    aisleName(layer, text, { x: X(b.x), y: Y(b.y), w: b.w * T, h: b.h * T }, b.w >= b.h ? 0 : 90);
  };
  for (const a of tileAisles(t, g, hot)) {
    if (a.kind !== 'cold') continue;
    const [x0, y0, w, h] = a.along === 'x'
      ? [a.start, a.from, a.end - a.start + 1, a.to - a.from + 1]
      : [a.from, a.start, a.to - a.from + 1, a.end - a.start + 1];
    if (a.hotIn.length) {
      area('AISLES-COLD', 'COLD AISLE', shapeOf([{ x: x0, y: y0, w, h }], a.hotIn));
      continue;
    }
    const box = { x: X(x0), y: Y(y0), w: w * T, h: h * T };
    const inset = Math.min(P(0.8), Math.min(box.w, box.h) / 6);
    const inner = { x: box.x + inset, y: box.y + inset, w: box.w - 2 * inset, h: box.h - 2 * inset };
    add({ t: 'poly', layer: 'AISLES-COLD', pts: rect(inner), closed: true, w: W.fine, dash: true });
    aisleName('AISLES-COLD', 'COLD AISLE', inner, a.along === 'x' ? 0 : 90);
  }
  for (const a of hot) area('AISLES-HOT', 'HOT AISLE', a);

  if (floor) {
    // Tiles kept clear: hatched, and named.
    for (const area of floor.nogo) {
      const b = boxOf(onPage(area));
      add({ t: 'poly', layer: 'NOGO', pts: rect(b), closed: true, w: W.fine });
      for (const [x1, y1, x2, y2] of hatch(b, P(1.6))) add({ t: 'line', layer: 'NOGO', x1, y1, x2, y2, w: W.thin });
      const h = fitHeight('NO-GO', b.w * 0.8, b.h * 0.6, P(H.label));
      const tw = textWidth('NO-GO', h);
      add({ t: 'poly', layer: 'NOGO', pts: rect({ x: b.x + b.w / 2 - tw / 2 - h * 0.3, y: b.y + b.h / 2 - h * 0.7, w: tw + h * 0.6, h: h * 1.4 }), closed: true, mask: true });
      add({ t: 'text', layer: 'NOGO', x: b.x + b.w / 2, y: b.y + b.h / 2, h, s: 'NO-GO', align: 'center', valign: 'middle', rot: 0, fit: b.w * 0.8 });
    }
    // The building's columns: a square with a cross through it.
    for (const area of floor.columns) {
      const b = boxOf(onPage(area));
      add({ t: 'poly', layer: 'COLUMNS', pts: rect(b), closed: true, w: W.med, fill: 'grey' });
      add({ t: 'line', layer: 'COLUMNS', x1: b.x, y1: b.y, x2: b.x + b.w, y2: b.y + b.h, w: W.med });
      add({ t: 'line', layer: 'COLUMNS', x1: b.x + b.w, y1: b.y, x2: b.x, y2: b.y + b.h, w: W.med });
    }
  }

  // The cable trays round the walls (DV-032): each the edge of its band
  // along its line of tiles, at its real width -- dashed overhead, solid
  // under the floor -- and its name, its width and its run along the
  // longest straight stretch of it, no smaller than can be read.
  for (const tray of t.trays || []) {
    const path = trayPath(shape || [{ i0: 0, i1: g.rows - 1, j0: 0, j1: g.cols - 1 }], tray.tray.depth);
    if (!path.runs.length) continue;
    const w = tray.tray.width.mm / T;
    const overhead = tray.tray.level === 'overhead';
    for (const e of outlineOf(bandOf(path.runs, w))) {
      add({ t: 'line', layer: 'TRAYS', x1: X(e.x0), y1: Y(e.y0), x2: X(e.x1), y2: Y(e.y1), w: W.fine, ...(overhead ? { dash: true } : {}) });
    }
    const r = longestRun(path.runs);
    const along = (r.x1 - r.x0 + r.y1 - r.y0) * T;
    if (along <= 0) continue;
    const s = `${called(tray).toUpperCase()} ${lengthText(tray.tray.width.mm, imperial)} L=${lengthText(path.length * T, imperial)}`;
    const h = fitHeight(s, along * 0.9, Math.max(w * T * 0.8, P(1.2)), P(H.label));
    add({ t: 'text', layer: 'TRAY-NAMES', x: X((r.x0 + r.x1) / 2), y: Y((r.y0 + r.y1) / 2), h, s, align: 'center', valign: 'middle', rot: r.y0 === r.y1 ? 0 : 90, fit: along * 0.9 });
  }

  // The racks, each its footprint at its real size on the tiles it covers,
  // where the parser stood it in them (el.spot, stand.js, DV-041): against
  // the edges flush= names or the racks before it, or between the racks
  // beside it -- as the plan view draws it.
  const footprint = (el) => {
    const { r0, c0, r1, c1 } = el.cover;
    const s = el.spot || { x: 0, y: 0, w: el.span ? el.span.w : 1, h: el.span ? el.span.d : 1 };
    const x = X(pageCol(t.flipX ? c1 : c0));
    const y = Y(pageRow(t.flipY ? r1 : r0));
    return { x: x + s.x * T, y: y + s.y * T, w: s.w * T, h: s.h * T };
  };
  const named = (el, b, layer, second = '') => {
    const s = el.name || el.id;
    const most = P(H.name);
    const across = fitHeight(s, b.w * 0.88, b.h * (second ? 0.45 : 0.8), most);
    const turned = fitHeight(s, b.h * 0.88, b.w * (second ? 0.45 : 0.8), most);
    const rot = turned > across * 1.15 ? 90 : 0;
    const h = rot ? turned : across;
    const fit = (rot ? b.h : b.w) * 0.88;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    if (!second) {
      const item = { t: 'text', layer, x: cx, y: cy, h, s, align: 'center', valign: 'middle', rot, fit };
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
        const turn = up > flat * 1.15;
        if (best > h * 1.3) item.wrap = { lines: parts, h: best, rot: turn ? 90 : 0, fit: (turn ? b.h : b.w) * 0.88 };
      }
      add(item);
      return;
    }
    const h2 = Math.min(h * 0.8, fitHeight(second, (rot ? b.h : b.w) * 0.88, (rot ? b.w : b.h) * 0.3, most));
    const off = (h + h2) * 0.6;
    const [dx, dy] = rot ? [-off / 2, 0] : [0, -off / 2];
    add({ t: 'text', layer, x: cx + dx, y: cy + dy, h, s, align: 'center', valign: 'middle', rot, fit });
    add({ t: 'text', layer, x: cx - dx, y: cy - dy, h: h2, s: second, align: 'center', valign: 'middle', rot, fit });
  };
  // A name with its label (DV-034) under it, and anything else between: lines
  // about the middle of the box, the name the largest, across it or turned
  // to run along it, whichever lets the name be the larger.
  const stacked = (el, b, layer, rest) => {
    const s = el.name || el.id;
    const most = P(H.name);
    const n = 1 + rest.length;
    const across = fitHeight(s, b.w * 0.88, (b.h * 0.9) / (n + 0.6), most);
    const turned = fitHeight(s, b.h * 0.88, (b.w * 0.9) / (n + 0.6), most);
    const rot = turned > across * 1.15 ? 90 : 0;
    const h = rot ? turned : across;
    const fit = (rot ? b.h : b.w) * 0.88;
    const room = (rot ? b.w : b.h) * 0.9;
    const hs = [h, ...rest.map((r) => Math.min(h * 0.8, fitHeight(r.s, fit, room / (n + 0.6), most)))];
    let at = -hs.reduce((sum, v) => sum + v * 1.2, 0) / 2;
    [{ s, layer }, ...rest].forEach((line, k) => {
      const off = at + hs[k] * 0.6;
      at += hs[k] * 1.2;
      const [dx, dy] = rot ? [off, 0] : [0, off];
      add({ t: 'text', layer: line.layer, x: b.x + b.w / 2 + dx, y: b.y + b.h / 2 + dy, h: hs[k], s: line.s, align: 'center', valign: 'middle', rot, fit });
    });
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
    if (rack.label) stacked(rack, rest, 'RACK-NAMES', [{ s: rack.label, layer: 'LABELS' }]);
    else named(rack, rest, 'RACK-NAMES');
  }
  // Equipment on the floor (DV-024): its footprint, its name, and what it is.
  for (const device of t.devices) {
    const b = footprint(device);
    add({ t: 'poly', layer: 'EQUIPMENT', pts: rect(b), closed: true, w: W.med, fill: 'white', key: device.key });
    const inset = Math.min(P(0.6), Math.min(b.w, b.h) / 10);
    add({ t: 'poly', layer: 'EQUIPMENT', pts: rect({ x: b.x + inset, y: b.y + inset, w: b.w - 2 * inset, h: b.h - 2 * inset }), closed: true, w: W.thin });
    const what = String(device.attrs.role || (device.kind !== 'node' ? device.kind : '')).toUpperCase();
    if (device.label) stacked(device, b, 'EQUIPMENT-NAMES', [...(what ? [{ s: what, layer: 'EQUIPMENT-NAMES' }] : []), { s: device.label, layer: 'LABELS' }]);
    else named(device, b, 'EQUIPMENT-NAMES', what);
  }

  // The labels on the floor (DV-034): each in the middle of the tiles it
  // names, along the longer side of them, on a mask so it reads over the
  // racks and lines under it.
  for (const [k, label] of (t.labels || []).entries()) {
    const b = labelled[k];
    const down = b.h > b.w;
    const along = (down ? b.h : b.w) * 0.9;
    const h = fitHeight(label.text, along, (down ? b.w : b.h) * 0.6, P(H.floorLabel));
    const tw = Math.min(textWidth(label.text, h), along);
    const [mw, mh] = [tw + h * 0.6, h * 1.4];
    add({ t: 'poly', layer: 'LABELS', pts: rect(down ? { x: b.x + b.w / 2 - mh / 2, y: b.y + b.h / 2 - mw / 2, w: mh, h: mw }
      : { x: b.x + b.w / 2 - mw / 2, y: b.y + b.h / 2 - mh / 2, w: mw, h: mh }), closed: true, mask: true });
    add({ t: 'text', layer: 'LABELS', x: b.x + b.w / 2, y: b.y + b.h / 2, h, s: label.text, align: 'center', valign: 'middle', rot: down ? 90 : 0, fit: along });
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
        add({ t: 'text', layer: 'DOORS', x: b.x + b.w / 2, y: b.y + b.h / 2, h: fitHeight('DOOR', b.w * 0.8, b.h * 0.5, P(H.label)), s: 'DOOR', align: 'center', valign: 'middle', rot: 0, fit: b.w * 0.8 });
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
  // And its label (DV-034) after the name, on the same line.
  if (room.label) {
    const after = X(0) + textWidth(called(room).toUpperCase(), P(H.room)) + P(3);
    add({ t: 'text', layer: 'LABELS', x: after, y: top - P(H.dim + 3), h: P(H.name), s: room.label, align: 'left', valign: 'baseline', rot: 0 });
  }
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

/** A sheet's frame, its north arrow, its scale bar, its notes and its title block. */
function drawSheet(sheet, plan, { frame, opts }, add) {
  const n = sheet.scale;
  const P = (mm) => mm * n;
  const box = (layer, x0, y0, x1, y1, w) => add({ t: 'poly', layer, pts: [[P(x0), P(y0)], [P(x1), P(y0)], [P(x1), P(y1)], [P(x0), P(y1)]], closed: true, w });
  const line = (layer, x1, y1, x2, y2, w) => add({ t: 'line', layer, x1: P(x1), y1: P(y1), x2: P(x2), y2: P(y2), w });
  const text = (layer, x, y, h, s, align = 'left', valign = 'baseline', rot = 0, fit = 0) => add({
    t: 'text', layer, x: P(x), y: P(y), h: P(h), s, align, valign, rot, ...(fit ? { fit: P(fit) } : {}),
  });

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
  // on the sheet gives its tile in inches or feet.
  const feet = sheet.units === 'imperial';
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
  const by = bandTop + TB_H / 2 - 5;
  const bh = 2;
  for (let k = 0; k < parts; k++) {
    const x0 = bx + (len * k) / parts;
    const x1 = bx + (len * (k + 1)) / parts;
    add({ t: 'poly', layer: 'SCALE', pts: [[P(x0), P(by)], [P(x1), P(by)], [P(x1), P(by + bh)], [P(x0), P(by + bh)]], closed: true, w: W.fine, fill: k % 2 ? 'white' : 'black' });
  }
  text('SCALE', bx, by - 1, H.label, '0', 'center', 'baseline');
  text('SCALE', bx + len, by - 1, H.label, `${value} ${feet ? 'ft' : 'm'}`, 'center', 'baseline');
  text('SCALE', bx, by + bh + 5, H.field, `SCALE 1:${n} AT ${plan.paper}`, 'left', 'baseline');

  // The notes, cut into lines that fit the space left of the title block in
  // a CAD program's wider font as well as on the sheet.
  const notesX = bx + Math.max(len, 50) + 8;
  const notesW = frame.x1 - TB_W - notesX - 3;
  const lines = [];
  for (const note of sheet.notes) for (const l of wrap(note, notesW, H.note)) lines.push(l);
  const room = Math.floor((TB_H - 8) / (H.note * 1.45));
  const shown = lines.length > room ? [...lines.slice(0, room - 1), '…'] : lines;
  text('NOTES', notesX, bandTop + 5, H.fieldLabel, 'NOTES');
  shown.forEach((s, k) => text('NOTES', notesX, bandTop + 9 + k * H.note * 1.45, H.note, s));

  // The title block: who it is for, what it is of, at what scale, who drew
  // and checked it, and what it was made from. Its fields come from the .dc
  // (company=, project=, drawing_title=, ... on the dc line or above the
  // room); one the file does not give is left empty, as on a paper form.
  const f = sheet.fields;
  const tx0 = frame.x1 - TB_W;
  const ty0 = frame.y1 - TB_H;
  box('TITLE', tx0, ty0, frame.x1, frame.y1, W.heavy);
  const sites = [...new Set(sheet.rooms.map(siteOf).filter(Boolean))];
  // Each row: its height, and its cells, as [width, label, value, the largest text].
  const rows = [
    [7, [[90, 'COMPANY', f.company], [90, 'PROJECT', f.project]]],
    [7, [[180, 'SITE', sites.length ? sites.map(called).join(', ') : '']]],
    [7, [[180, sheet.rooms.length > 1 ? 'ROOMS' : 'ROOM', sheet.rooms.map(called).join(', ')]]],
    [9, [[180, 'DRAWING', f.drawing_title || 'FLOOR PLAN', H.heading]]],
    [7, [[50, 'DRAWING NO.', f.drawing_no], [18, 'REV', f.drawing_rev], [30, 'SCALE', `1:${n}`], [42, 'PAPER', `${plan.paper} landscape`], [40, 'SHEET', `${sheet.number} OF ${sheet.of}`]]],
    [7, [[45, 'DRAWN', f.drawn_by], [45, 'CHECKED', f.checked_by], [45, 'APPROVED', f.approved_by], [45, 'DATE', f.date]]],
    [8, [[110, 'FROM', opts.file || '', 2.5], [70, 'SOFTWARE', `datacenter_visualization ${plan.version}`, 2.5]]],
  ];
  let y0 = ty0;
  rows.forEach(([rh, cells], k) => {
    const y1 = y0 + rh;
    if (k) line('TITLE', tx0, y0, frame.x1, y0, W.med);
    let x0 = tx0;
    cells.forEach(([cw, label, value, most = H.field], j) => {
      const x1 = x0 + cw;
      if (j) line('TITLE', x0, y0, x0, y1, W.med);
      // The label small in the corner, the value under it: no taller than
      // leaves it clear of the label in a CAD font, whose letters stand the
      // whole text height above the line.
      text('TITLE', x0 + 1.5, y0 + 2.0, H.fieldLabel, label);
      if (value) {
        const h = fitHeight(value, x1 - x0 - 3, y1 - y0 - 3.9, most);
        text('TITLE', x0 + 1.5, y1 - 1.2, h, value, 'left', 'baseline', 0, x1 - x0 - 3);
      }
      x0 = x1;
    });
    y0 = y1;
  });
}

/** A note cut into lines that fit `w` mm at height `h`, in a CAD program's font. */
function wrap(s, w, h) {
  const most = Math.max(10, Math.floor(w / (CAD_CHAR_W * h)));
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

/** A number as a header writes a ratio such as 1/2000: as many decimals as it takes. */
function ratio(v) {
  const s = String(Number(v.toPrecision(9)));
  return s.includes('.') || s.includes('e') ? s : `${s}.0`;
}

// Below this a name in the DXF is made smaller rather than narrower.
const MIN_WIDTH_FACTOR = 0.7;

/**
 * How big a piece of text is in the DXF. Text that has to fit a space (a
 * rack's name, a title-block field) is drawn narrower where a CAD program's
 * font would run it out of that space -- down to 0.7 of its width, as CAD
 * drawings do -- and smaller only past that. Its height, and its width
 * factor (1 for none).
 */
export function dxfTextSize(item) {
  if (!item.fit) return { h: item.h, wf: 1 };
  const per = Math.max(1, [...String(item.s)].length) * CAD_CHAR_W;   // its width, as a share of its height
  const wf = Math.min(1, item.fit / (per * item.h));
  if (wf >= MIN_WIDTH_FACTOR) return { h: item.h, wf };
  return { h: item.fit / (per * MIN_WIDTH_FACTOR), wf: MIN_WIDTH_FACTOR };
}

/** The linetype a sheet's dashes use: DASHED on the first sheet's scale, and one of their own on any other. */
const dashedFor = (n, first) => (n === first ? 'DASHED' : `DASHED-${String(n).replace(/[^\w]/g, '_')}`);

/**
 * The drawing as a DXF file: AutoCAD R12 (AC1009) ASCII, the version every
 * CAD program reads, in millimetres, each shape on its layer, and every sheet
 * side by side in model space, each with its frame and title block. Text
 * heights and dashes are sized for plotting each sheet at its scale; the
 * paper and the print scale in the header are the first sheet's, so
 * LibreCAD prints it on its paper at its scale as it opens.
 */
export function toDXF(plan) {
  const out = [];
  const g = (code, value) => out.push(String(code), String(value));
  const first = plan.sheets[0];
  const n0 = first.scale;
  const top = plan.model.h;
  const scales = [...new Set(plan.sheets.map((s) => s.scale))];
  g(999, plan.sheets.length === 1
    ? `Floor plan, 1:${n0} on ${plan.paper}, written by datacenter_visualization ${plan.version}`
    : `Floor plan, ${plan.sheets.length} sheets of ${plan.paper} (${plan.sheets.map((s) => `1:${s.scale}`).join(', ')}), `
      + `side by side, written by datacenter_visualization ${plan.version}`);

  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$DWGCODEPAGE'); g(3, 'ANSI_1252');
  g(9, '$INSBASE'); g(10, '0.0'); g(20, '0.0'); g(30, '0.0');
  g(9, '$EXTMIN'); g(10, '0.0'); g(20, '0.0'); g(30, '0.0');
  g(9, '$EXTMAX'); g(10, num(plan.model.w)); g(20, num(plan.model.h)); g(30, '0.0');
  g(9, '$LIMMIN'); g(10, '0.0'); g(20, '0.0');
  g(9, '$LIMMAX'); g(10, num(plan.model.w)); g(20, num(plan.model.h));
  // The paper, and the scale to print at: the first sheet's.
  g(9, '$PINSBASE'); g(10, '0.0'); g(20, '0.0'); g(30, '0.0');
  g(9, '$PLIMMIN'); g(10, '0.0'); g(20, '0.0');
  g(9, '$PLIMMAX'); g(10, num(first.pw)); g(20, num(first.ph));
  g(9, '$PSVPSCALE'); g(40, ratio(1 / n0));
  g(9, '$LTSCALE'); g(40, num(n0));
  g(9, '$TEXTSIZE'); g(40, num(H.name * n0));
  g(9, '$INSUNITS'); g(70, 4);
  g(9, '$MEASUREMENT'); g(70, 1);
  g(0, 'ENDSEC');

  g(0, 'SECTION'); g(2, 'TABLES');
  // The view a program opens on: every sheet.
  const aspect = first.pw / first.ph;
  g(0, 'TABLE'); g(2, 'VPORT'); g(70, 1);
  g(0, 'VPORT'); g(2, '*ACTIVE'); g(70, 0);
  g(10, '0.0'); g(20, '0.0'); g(11, '1.0'); g(21, '1.0');
  g(12, num(plan.model.w / 2)); g(22, num(plan.model.h / 2));
  g(13, '0.0'); g(23, '0.0'); g(14, '10.0'); g(24, '10.0'); g(15, '10.0'); g(25, '10.0');
  g(16, '0.0'); g(26, '0.0'); g(36, '1.0'); g(17, '0.0'); g(27, '0.0'); g(37, '0.0');
  g(40, num(Math.max(plan.model.h, plan.model.w / aspect) * 1.05)); g(41, num(aspect));
  g(42, '50.0'); g(43, '0.0'); g(44, '0.0'); g(50, '0.0'); g(51, '0.0');
  g(71, 0); g(72, 100); g(73, 1); g(74, 3); g(75, 0); g(76, 0); g(77, 0); g(78, 0);
  g(0, 'ENDTAB');
  // Dashes 1.5 mm long on paper: $LTSCALE makes DASHED so on the first
  // sheet, and a sheet at another scale has a DASHED of its own.
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1 + scales.length);
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, '0.0');
  for (const n of scales) {
    const k = n / n0;
    g(0, 'LTYPE'); g(2, dashedFor(n, n0)); g(70, 0); g(3, 'Dashed __ __ __'); g(72, 65); g(73, 2);
    g(40, ratio(1.5 * k)); g(49, ratio(1.0 * k)); g(49, ratio(-0.5 * k));
  }
  g(0, 'ENDTAB');
  const layers = plan.layers || layersOf(plan);
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, layers.length + 1);
  g(0, 'LAYER'); g(2, '0'); g(70, 0); g(62, 7); g(6, 'CONTINUOUS');
  for (const layer of layers) {
    g(0, 'LAYER'); g(2, layer.name); g(70, 0); g(62, layer.color); g(6, 'CONTINUOUS');
  }
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1);
  g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, '0.0'); g(41, '1.0'); g(50, '0.0'); g(71, 0); g(42, num(H.name * n0)); g(3, 'txt'); g(4, '');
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
  for (const layer of layers) {
    for (const sheet of plan.sheets) {
      // Each sheet's own corner in model space; y turned round, as DXF's runs up.
      const X = (x) => sheet.x + x;
      const Y = (y) => top - (sheet.y + y);
      const dashed = dashedFor(sheet.scale, n0);
      for (const item of sheet.items) {
        if (item.layer !== layer.name || item.mask) continue;
        const head = (type) => {
          g(0, type);
          g(8, item.layer);
          if (item.dash) g(6, dashed);
        };
        if (item.t === 'line') {
          head('LINE');
          g(10, num(X(item.x1))); g(20, num(Y(item.y1))); g(30, '0.0');
          g(11, num(X(item.x2))); g(21, num(Y(item.y2))); g(31, '0.0');
        } else if (item.t === 'poly') {
          // A filled shape of three or four corners is a SOLID, whose corners
          // go first, second, fourth, third: it is drawn as two triangles.
          if (item.fill === 'black' && item.pts.length <= 4) {
            const [a, b, c, d = c] = item.pts;
            head('SOLID');
            [a, b, d, c].forEach(([x, y], k) => { g(10 + k, num(X(x))); g(20 + k, num(Y(y))); g(30 + k, '0.0'); });
          }
          head('POLYLINE');
          g(66, 1); g(10, '0.0'); g(20, '0.0'); g(30, '0.0'); g(70, item.closed ? 1 : 0);
          for (const [x, y] of item.pts) {
            g(0, 'VERTEX'); g(8, item.layer); g(10, num(X(x))); g(20, num(Y(y))); g(30, '0.0');
          }
          g(0, 'SEQEND'); g(8, item.layer);
        } else if (item.t === 'text') {
          const { h, wf } = dxfTextSize(item);
          head('TEXT');
          g(10, num(X(item.x))); g(20, num(Y(item.y))); g(30, '0.0');
          g(40, num(h)); g(1, dxfText(item.s));
          if (item.rot) g(50, num(item.rot));
          if (wf < 1) g(41, num(wf));
          const hj = { left: 0, center: 1, right: 2 }[item.align] || 0;
          const vj = { baseline: 0, bottom: 1, middle: 2, top: 3 }[item.valign] || 0;
          if (hj) g(72, hj);
          if (hj || vj) { g(11, num(X(item.x))); g(21, num(Y(item.y))); g(31, '0.0'); }
          if (vj) g(73, vj);
        } else if (item.t === 'arc') {
          // Turned over, as y is: the angles run the other way.
          head('ARC');
          g(10, num(X(item.cx))); g(20, num(Y(item.cy))); g(30, '0.0'); g(40, num(item.r));
          g(50, num(((-item.a1 % 360) + 360) % 360)); g(51, num(((-item.a0 % 360) + 360) % 360));
        } else if (item.t === 'circle') {
          head('CIRCLE');
          g(10, num(X(item.cx))); g(20, num(Y(item.cy))); g(30, '0.0'); g(40, num(item.r));
        }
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
 * One sheet of the drawing as an SVG drawing sheet, sized in millimetres for
 * its paper: printed at 100% (or to PDF) it is at the scale its title block
 * states. Each layer is a group, which Inkscape shows as a layer. An SVG
 * holds one page, so a drawing of several sheets is several files.
 *
 * @param plan  what floorPlan drew
 * @param k     which sheet, from 0 (the first, which is all there is of most drawings)
 */
export function toSVG(plan, k = 0) {
  const sheet = plan.sheets[k];
  if (!sheet) throw new Error(`there is no sheet ${k + 1}: the drawing is ${plan.sheets.length} ${plan.sheets.length === 1 ? 'sheet' : 'sheets'}`);
  const n = sheet.scale;
  const { pw, ph } = sheet;
  const P = (v) => mm(v / n);
  const of = plan.sheets.length > 1 ? `, sheet ${sheet.number} of ${sheet.of}` : '';
  const title = `Floor plan: ${sheet.rooms.map(called).join(', ')}${of}`;
  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<!-- ${xmlText(`Floor plan, 1:${n} on ${plan.paper}${of}, written by datacenter_visualization ${plan.version}`).replace(/--/g, '- -')} -->`,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" `
      + `width="${pw}mm" height="${ph}mm" viewBox="0 0 ${pw} ${ph}" font-family="Helvetica, Arial, sans-serif">`,
    `<title>${xmlText(title)}</title>`,
    `<rect width="${pw}" height="${ph}" fill="#fff"/>`,
  ];
  for (const layer of plan.layers || layersOf(plan)) {
    const items = sheet.items.filter((it) => it.layer === layer.name);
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

// -------------------------------------------------------------------- PDF

// Helvetica's advance widths, in thousandths of the text size, for the
// WinAnsi codes 32 to 255: Adobe's metrics for the PDF standard fonts, which
// every PDF reader has, so nothing is embedded.
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 350,
  556, 350, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 350, 611, 350, 350, 222, 222, 333, 333, 350, 556, 1000,
  333, 1000, 500, 333, 944, 350, 500, 667, 278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333,
  400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722,
  667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611,
  556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584,
  611, 556, 556, 556, 556, 500, 556, 500,
];

// What WinAnsi puts at 0x80 to 0x9F; from 0xA0 it is Latin-1, as Unicode is.
const WIN_ANSI_HIGH = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x192, 0x83], [0x201e, 0x84], [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87],
  [0x2c6, 0x88], [0x2030, 0x89], [0x160, 0x8a], [0x2039, 0x8b], [0x152, 0x8c], [0x17d, 0x8e], [0x2018, 0x91],
  [0x2019, 0x92], [0x201c, 0x93], [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97], [0x2dc, 0x98],
  [0x2122, 0x99], [0x161, 0x9a], [0x203a, 0x9b], [0x153, 0x9c], [0x17e, 0x9e], [0x178, 0x9f],
]);

const inWinAnsi = (c) => (c >= 0x20 && c < 0x7f) || (c >= 0xa0 && c <= 0xff);

/**
 * Text as the PDF's Helvetica can print it: WinAnsi codes, which hold the
 * letters of Western European languages. A letter with a mark WinAnsi does
 * not have is printed without the mark (ő as o); anything else as ?. The
 * SVG and the DXF keep every letter.
 */
export function pdfCodes(s) {
  return [...String(s)].map((ch) => {
    const c = ch.codePointAt(0);
    if (inWinAnsi(c)) return c;
    if (WIN_ANSI_HIGH.has(c)) return WIN_ANSI_HIGH.get(c);
    const base = ch.normalize('NFD').codePointAt(0);
    return base !== c && inWinAnsi(base) ? base : 0x3f;
  });
}

/** Those codes as a PDF string, in ASCII: ( ) and \ escaped, the rest past ~ in octal. */
function pdfString(codes) {
  return `(${codes.map((c) => {
    if (c === 0x28 || c === 0x29 || c === 0x5c) return `\\${String.fromCharCode(c)}`;
    return c < 0x7f ? String.fromCharCode(c) : `\\${c.toString(8).padStart(3, '0')}`;
  }).join('')})`;
}

/** Text in the document information: UTF-16, as hex, so every letter is kept. */
function pdfInfoText(s) {
  let hex = 'FEFF';
  for (let k = 0; k < s.length; k++) hex += s.charCodeAt(k).toString(16).toUpperCase().padStart(4, '0');
  return `<${hex}>`;
}

const PT = 72 / 25.4;     // points in a millimetre

/** A number in a PDF: points, to a thousandth. */
const pt = (v) => {
  const s = String(Math.round(v * 1000) / 1000);
  return s === '-0' ? '0' : s;
};

/** A colour as PDF writes it: #555 is 0.333 0.333 0.333. */
const rgb = (hex) => {
  const h = hex.slice(1);
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => pt(parseInt(full.slice(i, i + 2), 16) / 255)).join(' ');
};
const FILL_RGB = { white: '1 1 1', black: '0 0 0', grey: rgb(FILLS.grey) };

// Below this, a fitted text is made smaller rather than narrower.
const PDF_MIN_SCALE = 0.7;

/**
 * Where, how big and how wide a text is printed: its size in points, and
 * its horizontal scaling (100 is as drawn). Helvetica's real widths say how
 * long it is, so a text with a space to fit -- a rack's name, a title-block
 * value -- is made narrower, to 70% at the least, and then smaller, until it
 * fits; an unfitted one is printed as it is.
 */
export function pdfTextSize(codes, h, fit) {
  const size = h * PT;
  const long = (codes.reduce((sum, c) => sum + (HELVETICA[c - 32] || 0), 0) / 1000) * size;
  if (!fit || long <= fit * PT) return { size, scale: 100, long };
  const z = (fit * PT) / long;
  if (z >= PDF_MIN_SCALE) return { size, scale: z * 100, long: fit * PT };
  return { size: (size * z) / PDF_MIN_SCALE, scale: PDF_MIN_SCALE * 100, long: fit * PT };
}

/** One sheet's drawing, as the operators of a PDF page. */
function pdfPage(sheet, layers) {
  const n = sheet.scale;
  const X = (x) => (x / n) * PT;
  const Y = (y) => (sheet.ph - y / n) * PT;
  const xy = (x, y) => `${pt(X(x))} ${pt(Y(y))}`;
  const out = ['2 J'];
  const now = {};
  const set = (key, op) => {
    if (now[key] !== op) {
      now[key] = op;
      out.push(op);
    }
  };
  const text = (codes, x, y, h, rot, align, valign, fit, ink) => {
    const { size, scale, long } = pdfTextSize(codes, h, fit);
    // Placed by its baseline, as the SVG places it: a share of its height
    // below the point for middle, above it for bottom.
    const drop = ({ baseline: 0, bottom: -0.2, middle: 0.35, top: 0.72 }[valign] || 0) * size;
    const dx = -({ left: 0, center: 0.5, right: 1 }[align] || 0) * long;
    const a = (rot * Math.PI) / 180;
    set('fill', `${ink} rg`);
    set('tz', `${pt(scale)} Tz`);
    out.push(`BT /F1 ${pt(size)} Tf ${pt(Math.cos(a))} ${pt(Math.sin(a))} ${pt(-Math.sin(a))} ${pt(Math.cos(a))} ${xy(x, y)} Tm `
      + `${pt(dx)} ${pt(-drop)} Td ${pdfString(codes)} Tj ET`);
  };
  const path = (pts, closed) => pts.map(([x, y], k) => `${xy(x, y)} ${k ? 'l' : 'm'}`).join(' ') + (closed ? ' h' : '');
  layers.forEach((layer, i) => {
    const items = sheet.items.filter((it) => it.layer === layer.name);
    if (!items.length) return;
    const ink = rgb(layer.stroke);
    out.push(`/OC /L${i} BDC`);
    for (const it of items) {
      if (it.t === 'text') {
        if (it.wrap) {
          // A name cut in two on paper: two lines about its centre.
          // As the SVG sets them: the first line's baseline 0.25 of the
          // height above the centre, the second's 0.95 below it, measured
          // across the text, which turns with it (down the sheet, or to the
          // right of a name that reads upwards).
          const h = it.wrap.h / n;
          const across = it.wrap.rot ? [1, 0] : [0, 1];
          const fit = it.wrap.fit ? it.wrap.fit / n : 0;
          it.wrap.lines.forEach((s, k) => {
            const off = (k ? 0.95 : -0.25) * it.wrap.h;
            text(pdfCodes(s), it.x + across[0] * off, it.y + across[1] * off, h, it.wrap.rot, 'center', 'baseline', fit, ink);
          });
        } else {
          text(pdfCodes(it.s), it.x, it.y, it.h / n, it.rot || 0, it.align || 'left', it.valign || 'baseline', it.fit ? it.fit / n : 0, ink);
        }
        continue;
      }
      if (it.mask) {
        set('fill', '1 1 1 rg');
        out.push(`${path(it.pts, true)} f`);
        continue;
      }
      set('stroke', `${ink} RG`);
      set('width', `${pt((it.w ?? 1) * PT)} w`);
      set('dash', it.dash ? `[${pt(1.5 * PT)} ${pt(0.75 * PT)}] 0 d` : '[] 0 d');
      if (it.t === 'line') {
        out.push(`${xy(it.x1, it.y1)} m ${xy(it.x2, it.y2)} l S`);
      } else if (it.t === 'poly') {
        if (it.fill) set('fill', `${FILL_RGB[it.fill]} rg`);
        out.push(`${path(it.pts, false)} ${it.fill ? (it.closed ? 'b' : 'B') : (it.closed ? 's' : 'S')}`);
      } else if (it.t === 'circle' || it.t === 'arc') {
        // Bezier curves, a quarter turn or less each.
        const [a0, a1] = it.t === 'circle' ? [0, 360] : [it.a0, it.a1];
        const at = (d) => [it.cx + it.r * Math.cos((d * Math.PI) / 180), it.cy + it.r * Math.sin((d * Math.PI) / 180)];
        const steps = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 90 - 1e-9));
        const step = (a1 - a0) / steps;
        const k = (4 / 3) * Math.tan((step * Math.PI) / 720) * it.r;
        const [ax, ay] = at(a0);
        const ops = [`${xy(ax, ay)} m`];
        for (let j = 0; j < steps; j++) {
          const s = a0 + j * step;
          const e = s + step;
          const [sx, sy] = at(s);
          const [ex, ey] = at(e);
          const [ss, sc] = [Math.sin((s * Math.PI) / 180), Math.cos((s * Math.PI) / 180)];
          const [es, ec] = [Math.sin((e * Math.PI) / 180), Math.cos((e * Math.PI) / 180)];
          ops.push(`${xy(sx - k * ss, sy + k * sc)} ${xy(ex + k * es, ey - k * ec)} ${xy(ex, ey)} c`);
        }
        out.push(`${ops.join(' ')} ${it.t === 'circle' ? 's' : 'S'}`);
      }
    }
    out.push('EMC');
  });
  return out.join('\n');
}

/**
 * The drawing as one PDF to print: a page for each sheet, each its paper's
 * size, so printed at 100% (Actual size) every sheet is at the scale its
 * title block states. It is drawn as the SVG sheets are, in lines, curves
 * and Helvetica, and each layer is a PDF layer (optional content), which a
 * reader can turn off. The same plan always gives the same bytes: no clock,
 * no compression, nothing but ASCII.
 */
export function toPDF(plan) {
  const layers = plan.layers || layersOf(plan);
  const L = layers.length;
  const first = 5 + L;     // 1 catalog, 2 pages, 3 font, 4 information, then the layers
  const pages = plan.sheets.map((_, k) => first + 2 * k);
  const ocgs = layers.map((_, i) => `${5 + i} 0 R`).join(' ');
  const of = plan.sheets.length > 1
    ? `${plan.sheets.length} sheets of ${plan.paper} (${plan.sheets.map((s) => `1:${s.scale}`).join(', ')})`
    : `1:${plan.sheets[0].scale} on ${plan.paper}`;
  const title = `Floor plan: ${plan.rooms.map(called).join(', ')}`;
  const producer = `datacenter_visualization ${plan.version}`;
  const objects = [
    `<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [${ocgs}] /D << /Order [${ocgs}] >> >> >>`,
    `<< /Type /Pages /Kids [${pages.map((p) => `${p} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Title ${pdfInfoText(title)} /Subject ${pdfInfoText(`Floor plan, ${of}`)} /Creator ${pdfInfoText(producer)} /Producer ${pdfInfoText(producer)} >>`,
    ...layers.map((layer) => `<< /Type /OCG /Name (${layer.name}) >>`),
  ];
  const properties = layers.map((_, i) => `/L${i} ${5 + i} 0 R`).join(' ');
  plan.sheets.forEach((sheet, k) => {
    const content = pdfPage(sheet, layers);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(sheet.pw * PT)} ${pt(sheet.ph * PT)}] `
      + `/Resources << /Font << /F1 3 0 R >> /Properties << ${properties} >> >> /Contents ${pages[k] + 1} 0 R >>`);
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  let out = `%PDF-1.5\n% Floor plan, ${of}, written by ${producer}\n`;
  const at = [];
  objects.forEach((body, k) => {
    at.push(out.length);
    out += `${k + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of at) out += `${String(offset).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}

// --------------------------------------------------------------- file names

/**
 * The name to save a drawing under: its room's id, or the layout's title for
 * several rooms; and for one sheet of several (an SVG holds one), the
 * sheet's number after it: hall-floor-plan-2.svg.
 */
export function planFileName(plan, model, ext, k = null) {
  const base = plan.rooms.length === 1 ? plan.rooms[0].id : (model.title || 'layout');
  const sheet = k !== null && plan.sheets.length > 1 ? `-${k + 1}` : '';
  return `${String(base).replace(/[^\w.-]+/g, '_')}-floor-plan${sheet}.${ext}`;
}

/** Today's date as the title block writes it: YYYY-MM-DD, local time. */
export function today(now = new Date()) {
  const p = (v) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
