// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Perimeter cable trays (DV-032): where each runs on a tile room's floor.
//
// A tray is a line of its own directly under a layout=tiles room's line,
// with perimeter=N: it runs along the Nth line of tiles in from the walls,
// round every corner, the inside corner of an L included. The walls are the
// room's outline, or its extent; a room that gives neither, the edge of its
// grid. Everything here works on the rectangles of tiles the floor is made
// of, never tile by tile, so a hall of a million tiles costs what one of four
// does -- the same rule wallsOf (layout.js) and tileOutside (parse.js) keep.
//
// No imports, and no DOM: parse.js uses it to say a tray is deeper than its
// floor, layout.js for the plan view, floorplan.js for the drawing, and the
// inspector for a tray's run.
//
// Coordinates. A shape is rectangles of tiles { i0, i1, j0, j1 }: the lines
// (i, down the page) and columns (j, across it) each covers, both ends in.
// A path is in tile units on the same page: x across, y down, 0 at the edge
// of the first tile, so a tile's centre is at j + 0.5, i + 0.5.

/** The distinct values, in order. */
const sorted = (values) => [...new Set(values)].sort((a, b) => a - b);

/**
 * A shape shrunk by `d` tiles one way: across the page (`across`, its
 * columns) or down it. In each band of the other way's lines, what the
 * rectangles cover is merged into runs, and each run loses d tiles at either
 * end -- and is gone where that leaves nothing.
 */
function shrinkAlong(rects, d, across) {
  const [a0, a1, b0, b1] = across ? ['i0', 'i1', 'j0', 'j1'] : ['j0', 'j1', 'i0', 'i1'];
  const cuts = sorted(rects.flatMap((r) => [r[a0], r[a1] + 1]));
  const out = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const lo = cuts[k];
    const hi = cuts[k + 1] - 1;
    // Every rectangle covers the whole band or none of it: the cuts are its edges.
    const spans = rects.filter((r) => r[a0] <= lo && r[a1] >= hi).map((r) => [r[b0], r[b1]]).sort((p, q) => p[0] - q[0]);
    let run = null;
    const flush = () => {
      if (run && run[0] + d <= run[1] - d) out.push({ [a0]: lo, [a1]: hi, [b0]: run[0] + d, [b1]: run[1] - d });
    };
    for (const [s, e] of spans) {
      if (run && s <= run[1] + 1) run[1] = Math.max(run[1], e);
      else {
        flush();
        run = [s, e];
      }
    }
    flush();
  }
  return out;
}

/**
 * The tiles of a shape at least `d` tiles in from its edge, every way and
 * diagonally: those whose square of 2d+1 tiles a side lies wholly on it. A
 * square is a run across and a run down, so the shape is shrunk across and
 * then down, which is exact however the shape turns: an L shrunk keeps its
 * inside corner square, where shrinking each of its rectangles alone would
 * leave a notch or an overlap.
 */
export function erode(shape, d) {
  if (d <= 0) return shape.slice();
  return shrinkAlong(shrinkAlong(shape, d, true), d, false);
}

/**
 * The middle of the outermost line of a shape's tiles: each stretch of its
 * edge moved half a tile in, as straight runs, through the tiles' centres. At
 * an outside corner a run stops half a tile short of the edge's end, and at
 * an inside corner it goes half a tile past it, so the runs meet at the
 * corner tile's centre. Where the shape is one tile thick, the edges either
 * side of it give the same run, which is kept once.
 *
 * @returns [{ x0, y0, x1, y1 }], each across the page (y0 = y1) or down it
 *   (x0 = x1), x0 <= x1 and y0 <= y1, in tile units; a lone tile is a point.
 */
export function centreLine(shape) {
  if (!shape.length) return [];
  const xs = sorted(shape.flatMap((p) => [p.j0, p.j1 + 1]));
  const ys = sorted(shape.flatMap((p) => [p.i0, p.i1 + 1]));
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const xAt = new Map(xs.map((x, k) => [x, k]));
  const yAt = new Map(ys.map((y, k) => [y, k]));
  // The cells between those lines, each wholly on the shape or wholly off it.
  const cells = Array.from({ length: ny }, () => new Uint8Array(nx));
  for (const p of shape) {
    for (let a = yAt.get(p.i0); a < yAt.get(p.i1 + 1); a++) cells[a].fill(1, xAt.get(p.j0), xAt.get(p.j1 + 1));
  }
  const on = (a, b) => a >= 0 && b >= 0 && a < ny && b < nx && cells[a][b] === 1;
  const runs = [];
  // Across the page, where the cell above an edge and the one below differ:
  // `a` the line of cells on the shape, `o` the one off it.
  for (let k = 0; k <= ny; k++) {
    let b = 0;
    while (b < nx) {
      const up = on(k - 1, b);
      if (up === on(k, b)) {
        b++;
        continue;
      }
      const [a, o] = up ? [k - 1, k] : [k, k - 1];
      let e = b;
      while (e + 1 < nx && on(a, e + 1) && !on(o, e + 1)) e++;
      // Past the end the shape goes on (an inside corner), or stops (outside).
      const x0 = xs[b] + (on(a, b - 1) ? -0.5 : 0.5);
      const x1 = xs[e + 1] + (on(a, e + 1) ? 0.5 : -0.5);
      const y = ys[k] + (up ? -0.5 : 0.5);
      runs.push({ x0, y0: y, x1, y1: y });
      b = e + 1;
    }
  }
  // Down the page, where the cell left of an edge and the one right differ.
  for (let k = 0; k <= nx; k++) {
    let a = 0;
    while (a < ny) {
      const left = on(a, k - 1);
      if (left === on(a, k)) {
        a++;
        continue;
      }
      const [b, o] = left ? [k - 1, k] : [k, k - 1];
      let e = a;
      while (e + 1 < ny && on(e + 1, b) && !on(e + 1, o)) e++;
      const y0 = ys[a] + (on(a - 1, b) ? -0.5 : 0.5);
      const y1 = ys[e + 1] + (on(e + 1, b) ? 0.5 : -0.5);
      const x = xs[k] + (left ? -0.5 : 0.5);
      runs.push({ x0: x, y0, x1: x, y1 });
      a = e + 1;
    }
  }
  return mergeRuns(runs);
}

/**
 * Runs on one line joined where they overlap or touch, across the page
 * first, then down it, each in order; and a point kept only where no run
 * passes through it.
 */
export function mergeRuns(runs) {
  const groups = new Map();
  const points = [];
  for (const r of runs) {
    const across = r.y0 === r.y1 && r.x1 > r.x0;
    const down = r.x0 === r.x1 && r.y1 > r.y0;
    if (!across && !down) {
      points.push(r);
      continue;
    }
    const key = across ? `x ${r.y0}` : `y ${r.x0}`;
    if (!groups.has(key)) groups.set(key, { across, at: across ? r.y0 : r.x0, spans: [] });
    groups.get(key).spans.push(across ? [r.x0, r.x1] : [r.y0, r.y1]);
  }
  const out = [];
  const order = [...groups.values()].sort((p, q) => (p.across === q.across ? p.at - q.at : p.across ? -1 : 1));
  for (const g of order) {
    const merged = [];
    for (const [a, b] of g.spans.sort((p, q) => p[0] - q[0] || p[1] - q[1])) {
      const last = merged[merged.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else merged.push([a, b]);
    }
    for (const [a, b] of merged) out.push(g.across ? { x0: a, y0: g.at, x1: b, y1: g.at } : { x0: g.at, y0: a, x1: g.at, y1: b });
  }
  const seen = new Set();
  for (const p of points) {
    const key = `${p.x0} ${p.y0}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!out.some((r) => p.x0 >= r.x0 && p.x0 <= r.x1 && p.y0 >= r.y0 && p.y0 <= r.y1)) out.push({ x0: p.x0, y0: p.y0, x1: p.x0, y1: p.y0 });
  }
  return out;
}

/**
 * Where a tray `depth` lines of tiles in from the walls runs, on a floor of
 * `shape`: its centre line, as straight runs in tile units, and how long it
 * is in tiles. No runs where the floor has no line of tiles that deep.
 */
export function trayPath(shape, depth) {
  const runs = shape && shape.length ? centreLine(erode(shape, Math.max(1, depth) - 1)) : [];
  let length = 0;
  for (const r of runs) length += r.x1 - r.x0 + r.y1 - r.y0;
  return { runs, length };
}

/** The tray's band: each run as a rectangle `w` wide about it, as far past each end, so corners are square. */
export function bandOf(runs, w) {
  const h = w / 2;
  return runs.map((r) => ({ x: r.x0 - h, y: r.y0 - h, w: r.x1 - r.x0 + w, h: r.y1 - r.y0 + w }));
}

/**
 * The edge of what some rectangles cover together, as straight runs: every
 * line between a part they cover and a part they do not, inside corners and
 * holes included, and nothing where two of them overlap. Each run is across
 * the page or down it, x0 <= x1 and y0 <= y1.
 */
export function outlineOf(rects) {
  if (!rects.length) return [];
  const xs = sorted(rects.flatMap((r) => [r.x, r.x + r.w]));
  const ys = sorted(rects.flatMap((r) => [r.y, r.y + r.h]));
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const xAt = new Map(xs.map((x, k) => [x, k]));
  const yAt = new Map(ys.map((y, k) => [y, k]));
  const cells = Array.from({ length: ny }, () => new Uint8Array(nx));
  for (const r of rects) {
    for (let a = yAt.get(r.y); a < yAt.get(r.y + r.h); a++) cells[a].fill(1, xAt.get(r.x), xAt.get(r.x + r.w));
  }
  const on = (a, b) => a >= 0 && b >= 0 && a < ny && b < nx && cells[a][b] === 1;
  const out = [];
  for (let a = 0; a <= ny; a++) {
    let run = null;
    for (let b = 0; b < nx; b++) {
      if (on(a - 1, b) === on(a, b)) run = null;
      else if (run) run.x1 = xs[b + 1];
      else {
        run = { x0: xs[b], y0: ys[a], x1: xs[b + 1], y1: ys[a] };
        out.push(run);
      }
    }
  }
  for (let b = 0; b <= nx; b++) {
    let run = null;
    for (let a = 0; a < ny; a++) {
      if (on(a, b - 1) === on(a, b)) run = null;
      else if (run) run.y1 = ys[a + 1];
      else {
        run = { x0: xs[b], y0: ys[a], x1: xs[b], y1: ys[a + 1] };
        out.push(run);
      }
    }
  }
  return out;
}

/** The longest run of a path, where its name goes: the first of the longest, or null. */
export function longestRun(runs) {
  let best = null;
  for (const r of runs) if (!best || r.x1 - r.x0 + r.y1 - r.y0 > best.x1 - best.x0 + best.y1 - best.y0) best = r;
  return best;
}

/**
 * What a tile room's trays run round, as its rows (r) and tile numbers (c)
 * of tiles: the room's outline, or its extent; or, where it gives neither,
 * the one rectangle its grid is from above -- as far as anything stands on
 * a tile or is marked on the floor. Null when there is nothing to go round.
 *
 * `packed` is the racks the viewer's pack switch stood on tiles in the room
 * (DV-048), each with its tiles in `el.packed.cover`: a room with no walls
 * grows round them as it is drawn, so its trays do too. The file's own
 * reading of the room (its warnings, dcplan) passes none.
 */
export function trayFloor(tiles, packed = []) {
  const floor = tiles.floor;
  if (floor && floor.shape) return floor.shape;
  let r0 = Infinity;
  let r1 = -Infinity;
  let c0 = Infinity;
  let c1 = -Infinity;
  const reach = (a, b, c, d) => {
    r0 = Math.min(r0, a);
    c0 = Math.min(c0, b);
    r1 = Math.max(r1, c);
    c1 = Math.max(c1, d);
  };
  for (const el of [...tiles.racks, ...tiles.devices]) {
    const { row, col } = el.tile;
    reach(row, col, row + (el.span ? el.span.rows : 1) - 1, col + (el.span ? el.span.cols : 1) - 1);
  }
  for (const el of packed) {
    const { cover } = el.packed;
    reach(cover.r0, cover.c0, cover.r1, cover.c1);
  }
  if (floor) for (const a of [...floor.columns, ...floor.doors, ...floor.nogo]) reach(a.r0, a.c0, a.r1, a.c1);
  return r0 <= r1 ? [{ r0, c0, r1, c1 }] : null;
}

/** Areas of tiles as the shape the functions above take: rows down, tile numbers across. */
export const asShape = (areas) => areas.map((a) => ({ i0: a.r0, i1: a.r1, j0: a.c0, j1: a.c1 }));

/**
 * How long a tray is, round its ring: { tiles, mm }, or null when it is not
 * drawn -- deeper than its floor goes, or a floor with nothing to go round.
 * The same whichever corner tile_start= puts tile A1 in. `packed` as for
 * trayFloor: the ring the drawing gives the tray, with pack on (DV-048).
 */
export function trayRun(tray, packed = []) {
  const room = tray.parent;
  if (!tray.tray || !room || !room.tiles) return null;
  const floor = trayFloor(room.tiles, packed);
  if (!floor) return null;
  const path = trayPath(asShape(floor), tray.tray.depth);
  if (!path.runs.length) return null;
  return { tiles: path.length, mm: path.length * room.tiles.mm };
}

/** A tray's run as the inspector says it: in metres, or in feet in a room whose tile= is in inches or feet. */
export function runText(mm, imperial = false) {
  if (imperial) return `${Math.round(mm / 304.8)} ft`;
  return `${(Math.round(mm / 100) / 10).toFixed(1)} m`;
}

/** Which line of tiles a tray runs on, as the inspector says it: the line against the walls, the 2nd line from them ... */
export function lineText(depth) {
  if (depth === 1) return 'the line of tiles against the walls';
  const teen = depth % 100 >= 11 && depth % 100 <= 13;
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[depth % 10] || 'th';
  return `the ${depth}${suffix} line of tiles from the walls`;
}
