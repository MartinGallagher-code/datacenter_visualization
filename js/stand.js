// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Where a rack stands in the tiles it covers (DV-041). Racks may share a tile
// when they fit: what may not happen is two outlines overlapping. Each rack is
// placed once, here, as its room is read, and the plan view, the front view
// and Export plan all read the place it was given (el.spot), so they cannot
// disagree.
//
// Everything here is in tiles, on the page as it is drawn: x across it and y
// down it, whatever corner tile_start= puts tile A1 in. Tile c's left edge is
// at x = c, or at x = -c where the numbers run right to left, and the same for
// the rows down the page.
//
// - A rack stands as far towards the side and the end flush= names (its back
//   and its left side by default, seen from its face; the corner nearest A1
//   for a rack that does not face, and for a device on the floor) as it fits
//   within its tiles, clear of what was placed before it. It stops against the
//   edge of its tiles or against another rack, whichever it meets first; where
//   both are one line, it is the rack it stands against.
// - Its end is settled before its side: a row's racks keep their backs on one
//   line and close up along it.
// - flush=magnetic, for the sides only, is placed once every rack of the room
//   has its tiles, since which way it moves depends on the racks beside it.

/** How close two edges are to be one line, in tiles: far below a millimetre, far above rounding. */
export const EPS = 1e-6;

// A tile as one number, for the maps below: rows and numbers never reach it.
const ROW = 1 << 14;
const keyOf = (r, c) => r * ROW + c;

/**
 * The tiles a cover runs over, as a box on the page in tiles:
 * { x0, y0, x1, y1 }, the right and bottom edges exclusive.
 */
export function pageBox(cover, flipX, flipY) {
  const x0 = flipX ? -cover.c1 : cover.c0;
  const y0 = flipY ? -cover.r1 : cover.r0;
  return { x0, y0, x1: x0 + cover.c1 - cover.c0 + 1, y1: y0 + cover.r1 - cover.r0 + 1 };
}

/** Whether two boxes overlap by more than a line. */
const overlap = (a, b) => a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.y0 < b.y1 - EPS && b.y0 < a.y1 - EPS;

/**
 * Where a w x h outline stands in `box`, clear of every box in `others`: as
 * far towards the right (or else the left) as `right` says, and the bottom
 * (or else the top) as `bottom` says, the axis `first` ('x' or 'y') settled
 * first. Returns its top-left corner, { x, y }, or null where it fits nowhere.
 */
export function fitIn(box, w, h, others, { right = false, bottom = false, first = 'y' } = {}) {
  const len = { x: w, y: h };
  const high = { x: right, y: bottom };
  // Where it may stand along one axis, the nearest its own side first: that
  // edge of its tiles, and the far edge of each thing in the way.
  const stops = (axis, near) => {
    const lo = box[`${axis}0`];
    const hi = box[`${axis}1`] - len[axis];
    if (hi < lo - EPS) return [];
    const out = [high[axis] ? hi : lo];
    for (const o of near) {
      const p = high[axis] ? o[`${axis}0`] - len[axis] : o[`${axis}1`];
      if (p > lo - EPS && p < hi + EPS) out.push(Math.min(hi, Math.max(lo, p)));
    }
    out.sort((a, b) => (high[axis] ? b - a : a - b));
    return out.filter((p, i) => !i || Math.abs(p - out[i - 1]) > EPS);
  };
  const across = (o, axis, p) => o[`${axis}0`] < p + len[axis] - EPS && p < o[`${axis}1`] - EPS;
  const second = first === 'x' ? 'y' : 'x';
  for (const p of stops(first, others)) {
    const inWay = others.filter((o) => across(o, first, p));
    for (const q of stops(second, inWay)) {
      if (!inWay.some((o) => across(o, second, q))) return first === 'x' ? { x: p, y: q } : { x: q, y: p };
    }
  }
  return null;
}

/**
 * What an outline stands against on one of its sides -- 'x0' (its left edge
 * on the page), 'x1', 'y0' or 'y1': { rack } for the first of `others` that
 * touches it there, or { edge: true } where that side is on the edge of
 * `box`, or null for neither. Where both are one line, it is the rack.
 */
export function againstOn(rect, side, box, others) {
  const axis = side[0];
  const far = side[1] === '1';
  const at = rect[side];
  const other = axis === 'x' ? 'y' : 'x';
  for (const o of others) {
    if (Math.abs(o[`${axis}${far ? 0 : 1}`] - at) > EPS) continue;
    if (o[`${other}0`] < rect[`${other}1`] - EPS && rect[`${other}0`] < o[`${other}1`] - EPS) return { rack: o.el };
  }
  return Math.abs(box[side] - at) <= EPS ? { edge: true } : null;
}

/** What stands on the tiles of a box widened by `by` tiles each way, each once, in the order it was placed. */
function standingNear(tiles, cover, by = 0) {
  const seen = new Set();
  const out = [];
  for (let r = cover.r0 - by; r <= cover.r1 + by; r++) {
    for (let c = cover.c0 - by; c <= cover.c1 + by; c++) {
      for (const o of tiles.stand.get(keyOf(r, c)) || []) {
        if (seen.has(o)) continue;
        seen.add(o);
        out.push(o);
      }
    }
  }
  return out.sort((a, b) => a.n - b.n);
}

/** Puts an outline on the tiles of its cover, for what is placed after it. */
function addStanding(tiles, el, cover, rect) {
  const o = { el, ...rect, n: tiles.placed++ };
  for (let r = cover.r0; r <= cover.r1; r++) {
    for (let c = cover.c0; c <= cover.c1; c++) {
      const k = keyOf(r, c);
      const list = tiles.stand.get(k);
      if (list) list.push(o);
      else tiles.stand.set(k, [o]);
    }
  }
  return o;
}

/** The side of the page each of a rack's sides and ends is on: { left, right, front, back } as 'x0', 'x1', 'y0' or 'y1'. */
export function sidesOf(facing) {
  if (facing === 'south') return { left: 'x0', right: 'x1', front: 'y1', back: 'y0' };
  if (facing === 'north') return { left: 'x1', right: 'x0', front: 'y0', back: 'y1' };
  if (facing === 'east') return { left: 'y1', right: 'y0', front: 'x1', back: 'x0' };
  if (facing === 'west') return { left: 'y0', right: 'y1', front: 'x0', back: 'x1' };
  return null;
}

/** The axis on the page a rack's depth runs along: across it for one facing east or west, down it otherwise. */
export const depthAxis = (facing) => (facing === 'east' || facing === 'west' ? 'x' : 'y');

/**
 * Stands `el` on its tiles, as far as it fits towards the edges `f` names
 * (flushOf's { right, bottom }), its depth settled first. Returns { spot,
 * against } -- its place, in tiles from the top-left of its tiles on the page,
 * and what each of its sides stands against -- or { blockers }, what is in the
 * way, in the order it was placed, where it fits nowhere.
 */
export function standOnTiles(tiles, el, cover, { w, h }, f, facing) {
  const box = pageBox(cover, tiles.flipX, tiles.flipY);
  const near = standingNear(tiles, cover);
  const at = fitIn(box, w, h, near, { right: f.right, bottom: f.bottom, first: depthAxis(facing) });
  if (!at) return { blockers: near.filter((o) => overlap(o, box)).map((o) => o.el) };
  const rect = { x0: at.x, y0: at.y, x1: at.x + w, y1: at.y + h };
  const touching = standingNear(tiles, cover, 1);
  const against = {
    x: againstOn(rect, f.right ? 'x1' : 'x0', box, touching),
    y: againstOn(rect, f.bottom ? 'y1' : 'y0', box, touching),
  };
  addStanding(tiles, el, cover, rect);
  // (+ 0: never -0, which reads as a place of its own.)
  return { spot: { x: at.x - box.x0 + 0, y: at.y - box.y0 + 0, w, h }, against };
}

/** A new room's record of what stands on its tiles. */
export function newStanding() {
  return { stand: new Map(), placed: 0, magnetic: [] };
}

// ------------------------------------------------------------ flush=magnetic

/**
 * The racks beside a magnetic rack, by their tiles alone (so the order the
 * file lists them in does not matter): those whose tiles touch or share its
 * own, along the line its sides face, and overlap it across that line. Each
 * is on the side its tiles' middle is: { low, high }, each a list, low the
 * left or top of the page. A rack whose tiles are exactly as far along the
 * line as its own is on neither.
 */
function besideOf(item, coverAt) {
  const { box, axis } = item;
  const other = axis === 'x' ? 'y' : 'x';
  const mid = (b) => (b[`${axis}0`] + b[`${axis}1`]) / 2;
  const low = [];
  const high = [];
  const seen = new Set([item.el]);
  const { r0, c0, r1, c1 } = item.cover;
  const [dr, dc] = axis === 'x' ? [0, 1] : [1, 0];
  for (let r = r0 - dr; r <= r1 + dr; r++) {
    for (let c = c0 - dc; c <= c1 + dc; c++) {
      for (const n of coverAt.get(keyOf(r, c)) || []) {
        if (seen.has(n.el)) continue;
        seen.add(n.el);
        const b = n.box;
        if (!(b[`${other}0`] < box[`${other}1`] && box[`${other}0`] < b[`${other}1`])) continue;
        if (mid(b) < mid(box)) low.push(n.el);
        else if (mid(b) > mid(box)) high.push(n.el);
      }
    }
  }
  return { low, high };
}

/**
 * Places every flush=magnetic rack of a tile room, once all its racks have
 * their tiles. `pending` is [{ el, cover, size, f, facing, onClash }]: a rack
 * that fits nowhere is passed to onClash with what is in the way, and left
 * unplaced. Each moves along its sides only -- its end is where flush= puts
 * it, back by default -- towards the racks beside it: against the one when
 * there is one, centred between them when there are two, centred in its
 * tiles when there is none; as near as its tiles let it.
 *
 * Magnetic racks that share a tile push each other apart: they are settled
 * together, starting halfway between all packed one way and all packed the
 * other, and then each moved in turn towards its aim, as far as the others
 * let it, until none moves -- so the result is the same whatever order they
 * are listed in.
 */
export function settleMagnetic(tiles, pending, racks) {
  if (!pending.length) return;
  const { flipX, flipY } = tiles;
  // Every rack's tiles, magnetic or not: which way a magnetic rack moves.
  const coverAt = new Map();
  for (const rack of racks) {
    if (!rack.cover) continue;
    const entry = { el: rack, box: pageBox(rack.cover, flipX, flipY) };
    const { r0, c0, r1, c1 } = rack.cover;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const k = keyOf(r, c);
        const list = coverAt.get(k);
        if (list) list.push(entry);
        else coverAt.set(k, [entry]);
      }
    }
  }
  const items = [];
  pending.forEach((p, index) => {
    const box = pageBox(p.cover, flipX, flipY);
    const axis = depthAxis(p.facing) === 'x' ? 'y' : 'x';   // its sides face along this
    const len = axis === 'x' ? p.size.w : p.size.h;
    // Its end first, against what is not magnetic: where flush= puts it, or
    // the nearest to that it fits at all.
    const fixed = standingNear(tiles, p.cover);
    const at = fitIn(box, p.size.w, p.size.h, fixed, { right: p.f.right, bottom: p.f.bottom, first: depthAxis(p.facing) });
    if (!at) {
      p.onClash(fixed.filter((o) => overlap(o, box)).map((o) => o.el));
      return;
    }
    const other = axis === 'x' ? 'y' : 'x';
    const d0 = at[other];
    const d1 = d0 + (other === 'x' ? p.size.w : p.size.h);
    // Where along its sides it can stand clear of what is not magnetic: the
    // stretches between those things, and which of them it uses.
    const lo = box[`${axis}0`];
    const hi = box[`${axis}1`] - len;
    const inWay = fixed.filter((o) => o[`${other}0`] < d1 - EPS && d0 < o[`${other}1`] - EPS)
      .map((o) => [o[`${axis}0`], o[`${axis}1`]]).sort((a, b) => a[0] - b[0]);
    const gaps = [];
    let from = lo;
    for (const [a, b] of inWay) {
      if (a - len >= from - EPS) gaps.push([from, Math.min(hi, a - len)]);
      from = Math.max(from, b);
    }
    if (hi >= from - EPS) gaps.push([from, hi]);
    const usable = gaps.filter(([a, b]) => b >= a - EPS);
    if (!usable.length) {
      p.onClash(fixed.filter((o) => overlap(o, box)).map((o) => o.el));
      return;
    }
    items.push({ ...p, index, box, axis, other, len, d0, d1, gaps: usable, x: 0 });
  });
  for (const item of items) {
    const { low, high } = besideOf(item, coverAt);
    item.low = low;
    item.high = high;
    item.mode = low.length && high.length ? 'between' : low.length ? 'low' : high.length ? 'high' : 'centre';
    // Which stretch it uses: the one nearest its aim.
    const centre = (item.box[`${item.axis}0`] + item.box[`${item.axis}1`] - item.len) / 2;
    const g = item.mode === 'low' ? item.gaps[0] : item.mode === 'high' ? item.gaps[item.gaps.length - 1]
      : item.gaps.reduce((best, s) => {
        const d = (s2) => Math.max(0, s2[0] - centre, centre - s2[1]);
        return d(s) < d(best) ? s : best;
      });
    [item.lo, item.hi] = g;
    item.centre = centre;
  }
  // In order along their line, and which of them could meet: two magnetic
  // racks that share a tile and overlap across the line.
  const rank = (a, b) => (a.axis === b.axis ? 0 : a.axis === 'x' ? -1 : 1)
    || (a.box[`${a.axis}0`] + a.box[`${a.axis}1`]) - (b.box[`${b.axis}0`] + b.box[`${b.axis}1`])
    || a.index - b.index;
  items.sort(rank);
  const byEl = new Map(items.map((it, i) => [it.el, i]));
  const before = items.map(() => []);
  const after = items.map(() => []);
  items.forEach((it, i) => {
    const { r0, c0, r1, c1 } = it.cover;
    const seen = new Set();
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        for (const n of coverAt.get(keyOf(r, c)) || []) {
          const j = byEl.get(n.el);
          if (j === undefined || j <= i || seen.has(j)) continue;
          seen.add(j);
          const o = items[j];
          if (o.axis !== it.axis) continue;
          if (!(o.d0 < it.d1 - EPS && it.d0 < o.d1 - EPS)) continue;
          after[i].push(j);
          before[j].push(i);
        }
      }
    }
  });
  // All packed towards the low end, in order: one that cannot fit is in the
  // way of those before it.
  const alive = items.map(() => true);
  const L = items.map(() => 0);
  items.forEach((it, j) => {
    let x = it.lo;
    let by = null;
    for (const i of before[j]) {
      if (!alive[i]) continue;
      if (L[i] + items[i].len > x) {
        x = L[i] + items[i].len;
        by = i;
      }
    }
    if (x > it.hi + EPS) {
      alive[j] = false;
      const blockers = before[j].filter((i) => alive[i] && L[i] + items[i].len > it.lo + EPS).map((i) => items[i].el);
      it.onClash(blockers.length ? blockers : [items[by].el]);
      return;
    }
    L[j] = Math.min(x, it.hi);
  });
  // All packed towards the high end, from the other end; halfway between the two to start.
  const R = items.map(() => 0);
  for (let j = items.length - 1; j >= 0; j--) {
    if (!alive[j]) continue;
    let x = items[j].hi;
    for (const k of after[j]) if (alive[k]) x = Math.min(x, R[k] - items[j].len);
    R[j] = Math.max(x, L[j]);
  }
  items.forEach((it, j) => { it.x = (L[j] + R[j]) / 2; });
  const edgeOf = (el, high) => {
    const j = byEl.get(el);
    if (j !== undefined) {
      if (!alive[j]) return null;
      const it = items[j];
      return high ? it.x : it.x + it.len;
    }
    return null;
  };
  // What is not magnetic, beside it: its edge towards this rack, from where it was placed.
  const fixedEdge = (item, el, high) => {
    for (const o of standingNear(tiles, item.cover, 1)) if (o.el === el) return o[`${item.axis}${high ? 0 : 1}`];
    return null;
  };
  const nearest = (item, list, high) => {
    let best = null;
    for (const el of list) {
      const e = byEl.has(el) ? edgeOf(el, high) : fixedEdge(item, el, high);
      if (e === null) continue;
      if (best === null || (high ? e < best : e > best)) best = e;
    }
    return best;
  };
  const step = (j) => {
    const it = items[j];
    let lo = it.lo;
    let hi = it.hi;
    for (const i of before[j]) if (alive[i]) lo = Math.max(lo, items[i].x + items[i].len);
    for (const k of after[j]) if (alive[k]) hi = Math.min(hi, items[k].x - it.len);
    let aim;
    if (it.mode === 'low') aim = lo;
    else if (it.mode === 'high') aim = hi;
    else if (it.mode === 'centre') aim = it.centre;
    else {
      const a = nearest(it, it.low, false);
      const b = nearest(it, it.high, true);
      aim = a !== null && b !== null ? (a + b - it.len) / 2 : a !== null ? lo : b !== null ? hi : it.centre;
    }
    const x = Math.min(hi, Math.max(lo, aim));
    const moved = Math.abs(x - it.x);
    it.x = x;
    it.aim = aim;
    return moved;
  };
  for (let sweep = 0; sweep < 200; sweep++) {
    let moved = 0;
    if (sweep % 2 === 0) for (let j = 0; j < items.length; j++) { if (alive[j]) moved = Math.max(moved, step(j)); }
    else for (let j = items.length - 1; j >= 0; j--) { if (alive[j]) moved = Math.max(moved, step(j)); }
    if (moved < 1e-12) break;
  }
  // Placed, in the order they are listed: each on its tiles, for the
  // inspector with the racks it moved towards and what it reached. One that
  // would overlap another magnetic rack whose sides run the other way, which
  // never meets it above, is reported as any rack that does not fit.
  for (const it of [...items].sort((a, b) => a.index - b.index)) {
    if (!alive[byEl.get(it.el)]) continue;
    const pos = it.axis === 'x' ? { x: it.x, y: it.d0 } : { x: it.d0, y: it.x };
    const rect = { x0: pos.x, y0: pos.y, x1: pos.x + it.size.w, y1: pos.y + it.size.h };
    const crossed = standingNear(tiles, it.cover).filter((o) => overlap(o, rect));
    if (crossed.length) {
      it.onClash(crossed.map((o) => o.el));
      continue;
    }
    addStanding(tiles, it.el, it.cover, rect);
    it.rect = rect;
  }
  for (const it of items) {
    if (!it.rect) continue;
    const { rect } = it;
    const touching = standingNear(tiles, it.cover, 1).filter((o) => o.el !== it.el);
    // The racks beside it, the nearest first, those that fitted nowhere left out.
    const edge = new Map(touching.map((o) => [o.el, o]));
    const byNear = (list, high) => list.filter((el) => edge.has(el))
      .sort((a, b) => (high ? edge.get(a)[`${it.axis}0`] - edge.get(b)[`${it.axis}0`] : edge.get(b)[`${it.axis}1`] - edge.get(a)[`${it.axis}1`]));
    it.low = byNear(it.low, false);
    it.high = byNear(it.high, true);
    if (it.mode === 'between' && !(it.low.length && it.high.length)) it.mode = it.low.length ? 'low' : it.high.length ? 'high' : 'centre';
    const end = it.f[it.other === 'x' ? 'right' : 'bottom'];
    // Settled by halving and sweeping, so to a billionth of a tile: never
    // -0.000…1 for 0, which would read as a place of its own.
    const snap = (v) => Math.round(v * 1e9) / 1e9 + 0;
    it.done({
      spot: { x: snap(rect.x0 - it.box.x0), y: snap(rect.y0 - it.box.y0), w: it.size.w, h: it.size.h },
      magnetic: {
        mode: it.mode,
        // Where it aimed and stands are one: centred, for 'between' and 'centre'.
        aimed: it.aim === undefined || Math.abs(it.x - it.aim) <= EPS,
        low: it.low,
        high: it.high,
        lowAt: againstOn(rect, `${it.axis}0`, it.box, touching),
        highAt: againstOn(rect, `${it.axis}1`, it.box, touching),
      },
      against: { [it.other]: againstOn(rect, `${it.other}${end ? 1 : 0}`, it.box, touching) },
    });
  }
}

// ------------------------------------------------------------- the inspector

const nameOf = (el) => `${el.kind} ${el.name || el.id}`;

/**
 * What the inspector says a rack, or a device on the floor, with a footprint
 * stands against in its tiles (DV-041), or null when there is nothing to say.
 * For a rack that faces, its end and its side as flush= names them, each
 * against the edge of its tiles or the rack it stopped at -- the rack, where
 * the two are one line -- or, with flush=magnetic, which racks beside it it
 * moved towards and where that left it. For one that does not face, only the
 * racks it stopped at, since it stands towards tile A1 otherwise.
 */
export function standsText(el) {
  if (!el.spot || !el.span || !el.cover) return null;
  const against = el.against || {};
  const what = (a) => (a && a.rack ? `against ${nameOf(a.rack)}` : a && a.edge ? 'against the edge of its tiles' : null);
  const sides = el.kind === 'rack' && el.facing ? sidesOf(el.facing) : null;
  if (!sides) {
    const racks = [...new Set([against.x, against.y].filter((a) => a && a.rack).map((a) => a.rack))];
    return racks.length ? `against ${racks.map(nameOf).join(' and ')}` : null;
  }
  const deep = depthAxis(el.facing);
  const across = deep === 'x' ? 'y' : 'x';
  const f = el.flush || {};
  const end = f.depth || 'back';
  const parts = [];
  const atEnd = what(against[deep]);
  if (atEnd) parts.push(`its ${end} ${atEnd}`);
  const m = el.magnetic;
  if (m) {
    // Which of the page's two directions along its sides is its left.
    const lowIs = sides.left === `${across}0` ? 'left' : 'right';
    const highIs = lowIs === 'left' ? 'right' : 'left';
    const reached = (a, racks) => (a && a.rack && racks.includes(a.rack) ? `against ${nameOf(a.rack)}` : what(a) || 'as near as its tiles let it');
    if (m.mode === 'between') {
      parts.push(`its sides magnetic: ${m.aimed ? 'centred between' : 'between'} ${nameOf(m.low[0])} on its ${lowIs} and ${nameOf(m.high[0])} on its ${highIs}`
        + `${m.aimed ? '' : ', as near the middle as its tiles let it'}`);
    } else if (m.mode === 'low' || m.mode === 'high') {
      const [racks, at, dir] = m.mode === 'low' ? [m.low, m.lowAt, lowIs] : [m.high, m.highAt, highIs];
      parts.push(`its sides magnetic: towards ${nameOf(racks[0])} on its ${dir}, its ${dir} side ${reached(at, racks)}`);
    } else {
      parts.push(`its sides magnetic: nothing beside it, so ${m.aimed ? 'centred in its tiles' : 'as near the middle of its tiles as what stands there lets it'}`);
    }
  } else {
    const side = f.side === 'right' ? 'right' : 'left';
    const atSide = what(against[across]);
    if (atSide) parts.push(`its ${side} side ${atSide}`);
  }
  return parts.length ? parts.join(' · ') : null;
}

/** What stands on tile `row`, `col` of a tile room, in the order it was placed: the racks and devices whose outlines are on it. */
export function standingAt(tiles, row, col) {
  return (tiles.stand.get(keyOf(row, col)) || []).slice().sort((a, b) => a.n - b.n).map((o) => o.el);
}
