// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Canvas renderer.
//
// Everything is drawn in world coordinates through a single camera transform.
// Three things keep it usable on a datacenter with hundreds of thousands of
// elements: subtree culling against the viewport, a level-of-detail cutoff that
// stops recursing once a container is a few pixels wide, and a link cache keyed
// by the topology version so cable geometry is only recomputed when the shape
// of the view actually changes.

import { labelOf, padOf, PLAN_PITCH, RACK_W } from './layout.js';
import { tileRowLetters } from './parse.js';
import { colorFor, contrastInk, ramp } from './palette.js';
import { groupFill } from './groups.js';
import { formatValue, isStandardized, overlayValue, zRangeOf, zScore } from './results.js';
import { distanceTo, piecesOf, routeCables } from './route.js';
import { cableFigure } from './traffic.js';

// The two looks. THEME is whichever is in force, filled in place by
// setTheme, so every draw reads the current one. Since DV-044 they are the
// project site's drawing sheet, as css/app.css is: dark a blueprint, light
// drafting vellum, each with its drafting grid. What a colour MEANS is not
// here -- the overlay ramps and the verdicts are js/palette.js's, and they
// are drawn as they always were.
const THEMES = {
  dark: {
    bg: '#0f2238',
    // The drafting grid behind the floor: a line every minor step, a
    // heavier one every fifth, as the site's sheet has.
    gridMinor: 'rgba(196,219,245,0.055)',
    gridMajor: 'rgba(196,219,245,0.11)',
    // The edge marker for a reading the colour ramp could not reach.
    offScale: '#f0f6fc',
    containerFill: 'rgba(201,215,230,0.025)',
    containerStroke: 'rgba(201,215,230,0.22)',
    labelBand: 'rgba(201,215,230,0.07)',
    leafFill: '#1d3858',
    // Every box is edged in the sheet's rule colour, so a box reads whatever
    // its fill -- a ramp's darkest stop is close to the blueprint itself.
    leafStroke: 'rgba(201,215,230,0.30)',
    ink: '#e6edf5',
    inkDim: '#a8bacd',
    // The selection is drawn in white with a soft glow, apart from the
    // yellow the page marks things up in and from every reading's colour.
    selected: '#ffffff',
    selectedGlow: 'rgba(255,255,255,0.32)',
    picked: '#ff6bd5',
    // What the editor's line makes (DV-036): a dashed outline over a wash,
    // kept apart from the selection, the picks and the hover by its dashes
    // as well as its colour, and drawn over a band of the background so it
    // reads on whatever colour an overlay gives the box under it.
    lit: '#22d3ee',
    litFill: 'rgba(34,211,238,0.16)',
    // A rack the viewer stood on a free tile itself (DV-048): a dashed edge,
    // in the ink, since nothing about it is wrong -- its line gives no tile.
    packed: 'rgba(230,237,245,0.78)',
    hover: 'rgba(230,237,245,0.8)',
    hoverCable: '#ffffff',
    gaugeTrack: 'rgba(0,0,0,0.55)',
    // A figure printed on a cable: light on a dark tab, over whatever runs under it.
    cableLabelBg: 'rgba(12,28,47,0.85)',
    cableLabelInk: '#f0f6fc',
    match: '#6cb6ff',
    emptyFill: 'rgba(201,215,230,0.04)',
    // A rack or a floor device big enough on screen to have them (DV-044):
    // its shadow on the sheet, and the light along its top edge.
    shadow: 'rgba(2,9,20,0.55)',
    rackBody: '#1f3550',
    edgeLit: 'rgba(255,255,255,0.18)',
    // The tiles of a hall seen from above (DV-021), under its racks.
    tileLine: 'rgba(201,215,230,0.10)',
    // From above (DV-023): the bar on a rack's front edge; and its aisles,
    // from either side (DV-026), kept faint (DV-030): a hint of blue or red
    // under the racks, named in a softened ink, so an aisle reads as hot or
    // cold without outweighing the racks either side of it.
    front: '#e6edf5',
    coldFill: 'rgba(79,163,255,0.10)',
    coldInk: 'rgba(150,205,255,0.68)',
    coldLine: 'rgba(121,192,255,0.32)',
    hotFill: 'rgba(255,123,114,0.10)',
    hotInk: 'rgba(255,175,166,0.68)',
    hotLine: 'rgba(255,161,152,0.32)',
    // The floor itself (DV-024): its walls, the building's columns, its
    // doors, and the tiles kept clear.
    wall: 'rgba(230,237,245,0.75)',
    column: '#5f7694',
    columnLine: 'rgba(15,34,56,0.6)',
    doorFill: 'rgba(63,185,80,0.16)',
    door: '#3fb950',
    nogoFill: 'rgba(255,166,87,0.07)',
    nogoLine: 'rgba(255,166,87,0.38)',
    nogoInk: '#ffa657',
    // Cable trays round the walls (DV-032): one colour each, in the order the
    // room lists them, none a door's, a no-go area's or an aisle's.
    trays: ['#bc8cff', '#39c5cf', '#e3b341', '#f778ba'],
    // Colour by (DV-031): how strongly a row takes the colour of the group
    // most of its devices are in -- its floor, and its title band.
    tingeFloor: 0.12,
    tingeBand: 0.32,
  },
  light: {
    bg: '#f2efe6',
    gridMinor: 'rgba(36,74,110,0.065)',
    gridMajor: 'rgba(36,74,110,0.13)',
    offScale: '#1c1f23',
    containerFill: 'rgba(36,49,63,0.025)',
    containerStroke: 'rgba(36,49,63,0.30)',
    labelBand: 'rgba(36,49,63,0.06)',
    leafFill: '#e2dccb',
    leafStroke: 'rgba(36,49,63,0.45)',
    ink: '#1c1f23',
    inkDim: '#4d535b',
    // In ink, never the red pencil: red on this sheet means a failure.
    selected: '#14202e',
    selectedGlow: 'rgba(20,32,46,0.22)',
    picked: '#d6249f',
    lit: '#0e7490',
    litFill: 'rgba(14,116,144,0.14)',
    packed: 'rgba(28,31,35,0.72)',
    hover: 'rgba(36,49,63,0.85)',
    hoverCable: '#000000',
    gaugeTrack: 'rgba(0,0,0,0.15)',
    cableLabelBg: 'rgba(253,252,248,0.9)',
    cableLabelInk: '#1c1f23',
    match: '#0969da',
    emptyFill: 'rgba(36,49,63,0.04)',
    shadow: 'rgba(80,66,36,0.24)',
    rackBody: '#e6e1d3',
    edgeLit: 'rgba(255,255,255,0.7)',
    tileLine: 'rgba(36,74,110,0.15)',
    front: '#24313f',
    coldFill: 'rgba(9,105,218,0.08)',
    coldInk: 'rgba(5,80,174,0.68)',
    coldLine: 'rgba(9,105,218,0.30)',
    hotFill: 'rgba(194,54,31,0.08)',
    hotInk: 'rgba(150,30,20,0.68)',
    hotLine: 'rgba(194,54,31,0.30)',
    wall: 'rgba(36,49,63,0.78)',
    column: '#8f8b7e',
    columnLine: 'rgba(242,239,230,0.7)',
    doorFill: 'rgba(26,127,55,0.12)',
    door: '#1a7f37',
    nogoFill: 'rgba(188,76,0,0.06)',
    nogoLine: 'rgba(188,76,0,0.36)',
    nogoInk: '#953800',
    trays: ['#8250df', '#1b7c83', '#9a6700', '#bf3989'],
    tingeFloor: 0.10,
    tingeBand: 0.28,
  },
};
const THEME = { ...THEMES.dark };

// Labels are drawn at px/scale world units, so they render at exactly px
// SCREEN pixels: the ceiling is what a label can grow to, however far you
// zoom. It used to be 11-13, which meant zooming in to read something never
// made it any bigger. Sized from each element's on-screen height, so text
// grows with the zoom and stops where a rack label would start shouting.
const TEXT_MAX = 30;

// The names written on a tile room's floor -- its doors, its no-go areas and
// its hot and cold aisles (DV-030) -- are notes on the floor, not labels of
// what stands on it, so they stop well short of that: no larger than this on
// screen, however far you zoom, and 0.4 of the height they are given.
export const FLOOR_NAME_MAX = 13;
const floorNamePx = (space) => Math.min(FLOOR_NAME_MAX, space * 0.4);

// Enough to read a floor at a glance; past this the marks are the noise.
const MAX_ENDPOINT_MARKS = 4000;

const KIND_TINTS = {
  dark: {
    dc: 'rgba(201,215,230,0.03)',
    room: 'rgba(201,215,230,0.03)',
    row: 'rgba(201,215,230,0.03)',
    rack: 'rgba(201,215,230,0.05)',
  },
  light: {
    dc: 'rgba(36,49,63,0.025)',
    room: 'rgba(36,49,63,0.025)',
    row: 'rgba(36,49,63,0.03)',
    rack: 'rgba(36,49,63,0.045)',
  },
};

// The lettering on the canvas: the page's DIN-like stack (DV-044), local
// fonts only.
const LETTER = '"Bahnschrift", "DIN Alternate", "DIN 2014", "D-DIN", "Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif';

// How long Fit and a click in the tree take to fly the camera (DV-044).
export const GLIDE_MS = 280;

// Whether a camera move may glide: not where the reader asks for reduced
// motion, and not in a hidden page, which draws no frames to glide through.
function mayGlide() {
  if (typeof matchMedia !== 'function' || typeof document === 'undefined') return false;
  if (document.hidden) return false;
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// A rack, or a device standing on the floor, at least this many pixels
// across on screen is drawn with depth (DV-044): rounded corners, a shadow
// and a lit top edge. Below it, a flat box as before, so a quarter of a
// million elements at a glance pay nothing for it.
export const DEPTH_PX = 24;

// A name written on a floor device seen from above (DV-044) is a note on the
// plan, no larger than this on screen, and sized to the tile it is on.
const PLAN_NAME_MAX = 15;
const KIND_TINT = { ...KIND_TINTS.dark };

/** The look the canvas draws in: 'dark' or 'light'. */
export function setTheme(name) {
  const which = THEMES[name] ? name : 'dark';
  Object.assign(THEME, THEMES[which]);
  Object.assign(KIND_TINT, KIND_TINTS[which]);
  return which;
}

export class Renderer {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = state;
    this.camera = { x: 0, y: 0, scale: 1 };
    // A glide under way (DV-044): see fit and stepFlight.
    this.flight = null;
    this.hover = null;
    // The cable(s) under the pointer, as pickCable found them, or null.
    this.hoverCable = null;
    this.linkCache = { version: -1, nets: new Map(), total: 0 };
    this.stats = { drawn: 0, links: 0, flows: 0 };
  }

  // ------------------------------------------------------------- coordinates

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.dpr = dpr;
  }

  screenToWorld(sx, sy) {
    return { x: sx / this.camera.scale + this.camera.x, y: sy / this.camera.scale + this.camera.y };
  }

  panBy(dxScreen, dyScreen) {
    this.camera.x -= dxScreen / this.camera.scale;
    this.camera.y -= dyScreen / this.camera.scale;
  }

  zoomAt(sx, sy, factor) {
    const before = this.screenToWorld(sx, sy);
    this.camera.scale = Math.min(60, Math.max(0.002, this.camera.scale * factor));
    const after = this.screenToWorld(sx, sy);
    this.camera.x += before.x - after.x;
    this.camera.y += before.y - after.y;
  }

  /**
   * What is drawn for an element: itself, or the closed container -- or the
   * rack seen from above (DV-021) -- that stands in for it; null when the
   * filter hides it. An element inside one was not laid out, so its own box
   * is where it stood the last time it was.
   */
  standIn(el) {
    const s = this.state;
    return el && typeof s.drawnEndpoint === 'function' ? s.drawnEndpoint(el) : el;
  }

  /**
   * The camera on an element, or on the whole layout. With `glide` (DV-044)
   * it flies there over GLIDE_MS rather than jumping, unless the reader asks
   * for reduced motion or the page is hidden: stepFlight moves it, a frame at
   * a time, and nothing is drawn once it has landed.
   */
  fit(el, { glide = false } = {}) {
    const target = (el && this.standIn(el)) || el || this.state.model.root;
    if (!target || !target.box) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const margin = 24;
    const fitted = Math.min((w - margin * 2) / target.box.w, (h - margin * 2) / target.box.h);
    const scale = Math.min(60, Math.max(0.002, fitted));
    const to = {
      scale,
      x: target.box.x + target.box.w / 2 - w / 2 / scale,
      y: target.box.y + target.box.h / 2 - h / 2 / scale,
    };
    this.flight = null;
    if (glide && mayGlide() && w > 0 && h > 0) {
      const { x, y, scale: s } = this.camera;
      this.flight = { from: { x, y, scale: s }, to, t0: null, w, h, last: { x, y, scale: s } };
      return;
    }
    Object.assign(this.camera, to);
  }

  /**
   * One step of a glide: true when it moved the camera, so the frame is to be
   * drawn. The centre travels in a straight line and the zoom by equal
   * ratios, eased out. A pan or a zoom by hand while it flies (the camera
   * not where the glide left it) ends it there.
   */
  stepFlight(now) {
    const f = this.flight;
    if (!f) return false;
    const c = this.camera;
    if (c.x !== f.last.x || c.y !== f.last.y || c.scale !== f.last.scale) {
      this.flight = null;
      return false;
    }
    if (f.t0 === null) f.t0 = now;
    const t = Math.min(1, Math.max(0, (now - f.t0) / GLIDE_MS));
    if (t >= 1 || !mayGlide()) {
      Object.assign(c, f.to);
      this.flight = null;
      return true;
    }
    const e = 1 - (1 - t) ** 3;
    const { from, to, w, h } = f;
    const centre = (o) => ({ x: o.x + w / 2 / o.scale, y: o.y + h / 2 / o.scale });
    const a = centre(from);
    const b = centre(to);
    const scale = Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * e);
    c.scale = scale;
    c.x = a.x + (b.x - a.x) * e - w / 2 / scale;
    c.y = a.y + (b.y - a.y) * e - h / 2 / scale;
    f.last = { x: c.x, y: c.y, scale: c.scale };
    return true;
  }

  // ------------------------------------------------------------------ picking

  pick(sx, sy) {
    const p = this.screenToWorld(sx, sy);
    const root = this.state.model.root;
    if (!root || !root.box) return null;
    let found = null;
    const walk = (el) => {
      const b = el.box;
      if (p.x < b.x || p.y < b.y || p.x > b.x + b.w || p.y > b.y + b.h) return;
      found = el;
      // Only recurse where the renderer would also have recursed.
      if (b.w * this.camera.scale < LOD_RECURSE) return;
      // A tile room is picked the way it is drawn: its rows, then over them
      // the racks, so a rack wins over a row whose box it stands in.
      const tiles = el.tileView;
      if (tiles) {
        for (const level of tiles.levels) {
          const lb = level.box;
          if (p.x >= lb.x && p.y >= lb.y && p.x <= lb.x + lb.w && p.y <= lb.y + lb.h) found = level;
        }
        // A cable tray round the walls (DV-032) by its band, not its box,
        // which takes in the whole room: over the rows, under the racks.
        for (const { el: tray } of tiles.trays || []) {
          const tb = tray.box;
          if (tb && tray.band && tray.band.rects.some((r) => p.x >= tb.x + r.x && p.y >= tb.y + r.y
            && p.x <= tb.x + r.x + r.w && p.y <= tb.y + r.y + r.h)) found = tray;
        }
        for (const item of tiles.items) walk(item);
        return;
      }
      for (const child of el.shown || []) walk(child);
    };
    walk(root);
    return found;
  }

  /**
   * The cable under the pointer: the drawn cables nearest it, within a few
   * pixels -- more than one where they share a lane or a port's stub, since
   * there they are drawn as one line. Inside a device's own box the device
   * wins unless the pointer is right on a cable.
   *
   * @returns { net, cables: [{ cable, member }], x, y } -- each an edge or a
   *          splice as laid out (member: the splice member whose own stub it
   *          is) -- or null.
   */
  pickCable(sx, sy, insideDevice = false) {
    const cache = this.linkCache;
    if (!cache || !cache.nets || !cache.nets.size) return null;
    const p = this.screenToWorld(sx, sy);
    const scale = this.camera.scale;
    const tol = (insideDevice ? CABLE_HIT_INSIDE : CABLE_HIT) / scale;
    const index = this.cableIndex();
    const curved = this.state.curvedCables !== false && cache.total <= CURVE_LIMIT;
    let best = Infinity;
    let found = [];
    const { boxes, cables } = index;
    for (let i = 0; i < cables.length; i++) {
      const k = i * 4;
      if (p.x < boxes[k] - tol || p.x > boxes[k + 2] + tol || p.y < boxes[k + 1] - tol || p.y > boxes[k + 3] + tol) continue;
      const cable = cables[i];
      let near = Infinity;
      let member = null;
      for (const piece of piecesOf(cable, cache.ports, curved)) {
        const d = distanceTo(piece, p.x, p.y);
        if (d < near) { near = d; member = piece.member || null; }
      }
      if (near > tol) continue;
      // Cables drawn along one line are all under the pointer at once.
      if (near < best - TIE) { best = near; found = [{ cable, member }]; }
      else if (near <= best + TIE) found.push({ cable, member });
    }
    if (!found.length) return null;
    return { net: found[0].cable.net, cables: found, x: p.x, y: p.y };
  }

  /**
   * Every laid-out cable with the box it can be drawn inside, built once per
   * link cache the first time the pointer asks: its ends' boxes, widened by
   * how far a lane and a curve reach out of them.
   */
  cableIndex() {
    const cache = this.linkCache;
    if (cache.index) return cache.index;
    const enabled = new Set();
    for (const net of this.state.model.nets.values()) if (net.enabled) enabled.add(net.name);
    const cables = [];
    for (const [name, routed] of cache.nets) {
      if (!enabled.has(name)) continue;
      for (const cable of routed.cables) cables.push(cable);
    }
    const boxes = new Float64Array(cables.length * 4);
    cables.forEach((cable, i) => {
      const ends = cable.members ? [...cable.members, cable.to] : [cable.a, cable.b];
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const el of ends) {
        const b = el.box;
        if (!b) continue;
        x0 = Math.min(x0, b.x);
        y0 = Math.min(y0, b.y);
        x1 = Math.max(x1, b.x + b.w);
        y1 = Math.max(y1, b.y + b.h);
      }
      boxes.set([x0 - CABLE_REACH * 2, y0, x1 + CABLE_REACH * 2, y1], i * 4);
    });
    cache.index = { cables, boxes };
    return cache.index;
  }

  // ------------------------------------------------------------------ drawing

  draw() {
    this.resize();
    const ctx = this.ctx;
    const { scale } = this.camera;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, w, h);
    this.drawSheetGrid(w, h);
    ctx.setTransform(this.dpr * scale, 0, 0, this.dpr * scale,
      -this.camera.x * scale * this.dpr, -this.camera.y * scale * this.dpr);

    this.view = {
      x0: this.camera.x,
      y0: this.camera.y,
      x1: this.camera.x + w / scale,
      y1: this.camera.y + h / scale,
    };

    ctx.lineJoin = 'miter';
    ctx.textBaseline = 'middle';
    this.stats.drawn = 0;
    this.stats.flows = 0;
    this.stats.labels = 0;
    this.stats.lit = 0;
    // Endpoints of whatever connections are on screen, so the eye does not
    // have to trace a hairline to find where it lands. Only filled when the
    // set is a selective one -- see markEndpoint.
    this.endpoints = new Map();

    const root = this.state.model.root;
    if (root && root.box) {
      // The grid is the sheet's, around the drawing: under the layout it is
      // cleared, so what is drawn there reads as it always did.
      ctx.fillStyle = THEME.bg;
      ctx.fillRect(root.box.x, root.box.y, root.box.w, root.box.h);
      this.drawElement(root);
    }
    this.drawLinks();
    this.drawSwitchGauges();
    this.drawFindings();
    this.drawTakenOut();
    this.drawFlows();
    this.drawEndpoints();
    this.drawCableLabels();
    this.drawSelection();
  }

  /**
   * The drafting grid behind the floor (DV-044), as the site's sheet has
   * one: a minor line every step and a heavier one every fifth, fixed to
   * the floor so it pans and zooms with it. The step is a power of five of
   * a fifth of a rack's width, whichever is 12 to 60 pixels on screen, and
   * the minor lines fade in as they open out, so a zoom never jumps. A
   * hundred or two lines a frame, whatever the size of the layout.
   */
  drawSheetGrid(w, h) {
    const ctx = this.ctx;
    const { x, y, scale } = this.camera;
    let cell = RACK_W / 5;
    while (cell * scale < 12) cell *= 5;
    while (cell * scale >= 60) cell /= 5;
    const step = cell * scale;
    const lines = (from, size, along, major) => {
      ctx.beginPath();
      for (let i = Math.floor(from / cell); ; i++) {
        const at = Math.round((i * cell - from) * scale) + 0.5;
        if (at > size) break;
        if ((((i % 5) + 5) % 5 === 0) !== major) continue;
        if (along === 'x') { ctx.moveTo(at, 0); ctx.lineTo(at, h); } else { ctx.moveTo(0, at); ctx.lineTo(w, at); }
      }
      ctx.stroke();
    };
    ctx.lineWidth = 1;
    ctx.globalAlpha = Math.min(1, Math.max(0, (step - 12) / 18));
    ctx.strokeStyle = THEME.gridMinor;
    lines(x, w, 'x', false);
    lines(y, h, 'y', false);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = THEME.gridMajor;
    lines(x, w, 'x', true);
    lines(y, h, 'y', true);
  }

  /**
   * Depth for a box big enough on screen to show it (DV-044): a soft shadow
   * on the sheet under it, from three offset fills rather than a blur, which
   * a canvas does slowly. Drawn before the box, so the box covers its own.
   */
  drawShadow(b, r) {
    const ctx = this.ctx;
    const px = 1 / this.camera.scale;
    const was = ctx.globalAlpha;
    ctx.fillStyle = THEME.shadow;
    for (const [d, a] of [[4.5, 0.22], [2.5, 0.3], [1, 0.45]]) {
      ctx.globalAlpha = was * a;
      ctx.beginPath();
      ctx.roundRect(b.x + d * px * 0.4, b.y + d * px, b.w, b.h, r);
      ctx.fill();
    }
    ctx.globalAlpha = was;
  }

  /** The light along a deep box's top edge (DV-044), over whatever fills it. */
  drawEdgeLit(b) {
    const ctx = this.ctx;
    const px = 1 / this.camera.scale;
    ctx.fillStyle = THEME.edgeLit;
    ctx.fillRect(b.x + px, b.y + px * 0.5, b.w - 2 * px, px * 1.2);
  }

  intersects(b) {
    const v = this.view;
    return b.x + b.w >= v.x0 && b.x <= v.x1 && b.y + b.h >= v.y0 && b.y <= v.y1;
  }

  /**
   * Draws an element and, where it is big enough, what is in it. frameOnly
   * draws a container without its contents: a tile room draws its rows that
   * way first and its racks over them, since a row there is a box around
   * racks that stand where their tiles are.
   */
  drawElement(el, frameOnly = false) {
    const b = el.box;
    if (!this.intersects(b)) return;

    const { scale } = this.camera;
    const sw = b.w * scale;
    const sh = b.h * scale;
    const state = this.state;
    const dim = state.dimUnmatched && !el.match;

    this.stats.drawn++;

    // Below a couple of pixels there is nothing to say; paint one flat block.
    if (sw < 2.5 || sh < 2.5) {
      const overlays = state.activeOverlays;
      this.ctx.globalAlpha = dim ? 0.18 : 1;
      this.ctx.fillStyle = (overlays.length && this.readingColor(overlays[0], el)) || this.groupFill(el) || THEME.leafFill;
      this.ctx.fillRect(b.x, b.y, b.w, b.h);
      this.ctx.globalAlpha = 1;
      return;
    }

    const children = el.shown || [];
    // An empty rack is drawn as a rack -- its frame and the name in its band
    // -- not as one solid device the height of forty-two of them. Seen from
    // above (a footprint, DV-021), every rack is one block, as a closed one is.
    const isLeaf = children.length === 0 && (el.footprint || !(el.kind === 'rack' && !el.children.length));

    this.ctx.globalAlpha = dim ? 0.16 : 1;

    if (isLeaf) {
      // A collapsed container shows its name AND its readings. Give the name
      // the top strip and the readings the rest: centred readings used to
      // print straight through the name on a short box.
      let nameH = 0;
      if (el.children.length && state.activeOverlays.length && sh > 16) {
        const namePx = Math.min(TEXT_MAX, Math.max(7, sh * 0.28));
        nameH = Math.min(b.h * 0.5, (namePx * 1.5) / scale);
      }
      // A rack or a floor device standing on its own (DV-044) is drawn with
      // depth once it is big enough: its shadow, its corners rounded, and a
      // lit top edge. What fills it -- a reading's colour above all -- is
      // painted flat inside, as ever; the depth is all at its edges.
      const deep = sw >= DEPTH_PX && sh >= DEPTH_PX && (el.footprint || el.kind === 'rack');
      const r = deep ? Math.min(4 / scale, Math.min(b.w, b.h) * 0.12) : 0;
      if (deep) {
        if (!dim) this.drawShadow(b, r);
        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.roundRect(b.x, b.y, b.w, b.h, r);
        this.ctx.clip();
      }
      this.paintSlices(el, b.x, b.y + nameH, b.w, b.h - nameH, sw, sh - nameH * scale, true);
      if (deep) {
        this.drawEdgeLit(b);
        this.ctx.restore();
        this.ctx.strokeStyle = THEME.leafStroke;
        this.ctx.lineWidth = 1 / scale;
        this.ctx.beginPath();
        this.ctx.roundRect(b.x, b.y, b.w, b.h, r);
        this.ctx.stroke();
      } else if (sh > 3 && sw > 3) {
        this.ctx.strokeStyle = THEME.leafStroke;
        this.ctx.lineWidth = 0.6 / scale;
        this.ctx.strokeRect(b.x, b.y, b.w, b.h);
      }
      if (el.footprint && el.facing) this.drawFront(el.facing, b, sw, sh);
      this.drawLeafName(el, b, sw, sh, this.groupFill(el));
    } else {
      // A rack from the front (DV-044): its shadow, and its frame rounded,
      // once it is big enough to show them; its devices draw over it flat.
      const deep = el.kind === 'rack' && sw >= DEPTH_PX && sh >= DEPTH_PX;
      if (deep) {
        const r = Math.min(4 / scale, Math.min(b.w, b.h) * 0.12);
        if (!dim) this.drawShadow(b, r);
        // A body of its own under the shadow first, so the rack's faint tint
        // is not over its shadow, and the floor between racks still reads
        // apart from them.
        this.ctx.fillStyle = THEME.rackBody;
        this.ctx.beginPath();
        this.ctx.roundRect(b.x, b.y, b.w, b.h, r);
        this.ctx.fill();
      }
      this.ctx.fillStyle = KIND_TINT[el.kind] || THEME.containerFill;
      this.ctx.fillRect(b.x, b.y, b.w, b.h);
      // Colour by (DV-031): a row takes a faint tinge of the group most of
      // its devices are in, on its floor -- what shows between its racks --
      // and its title band, so a hall's rows read apart from far off.
      const tinge = el.kind === 'row' ? this.groupFill(el) : null;
      if (tinge) this.tinge(tinge, THEME.tingeFloor, b.x, b.y, b.w, b.h);
      this.ctx.strokeStyle = THEME.containerStroke;
      this.ctx.lineWidth = 1 / scale;
      this.ctx.strokeRect(b.x, b.y, b.w, b.h);

      const band = labelOf(el.kind);
      if (band > 0 && band * scale > 3) {
        this.ctx.fillStyle = THEME.labelBand;
        this.ctx.fillRect(b.x, b.y, b.w, band);
        if (tinge) this.tinge(tinge, THEME.tingeBand, b.x, b.y, b.w, band);
        // The name takes only the width it needs and the readings take the
        // rest: painting both across the whole band printed one over the other.
        const used = this.drawLabel(el, b.x, b.y, b.w, band, sw, band * scale);
        const restW = b.w - used;
        if (restW > 0) {
          this.paintSlices(el, b.x + used, b.y, restW, band, restW * scale, band * scale, false);
        }
      }
    }

    this.ctx.globalAlpha = 1;

    if (!isLeaf && !frameOnly && sw >= LOD_RECURSE) {
      const tiles = el.tileView;
      if (tiles) this.drawTiles(el, tiles);
      else for (const child of children) this.drawElement(child);
    }
    // Stood on its tile by packing (DV-048), not by its line: a dashed edge
    // just inside its own, over what is in it.
    if (el.packed && sw > 6 && sh > 6) this.drawPacked(b);
  }

  /** The dashed edge of a packed rack (DV-048), inside its box `b`. */
  drawPacked(b) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const inset = 1.5 / scale;
    ctx.save();
    ctx.globalAlpha = this.state.dimUnmatched ? 0.5 : 1;
    ctx.strokeStyle = THEME.packed;
    ctx.lineWidth = 1.3 / scale;
    ctx.setLineDash([4 / scale, 3 / scale]);
    ctx.strokeRect(b.x + inset, b.y + inset, Math.max(0, b.w - 2 * inset), Math.max(0, b.h - 2 * inset));
    ctx.restore();
  }

  /**
   * A tile room's contents: the letters and numbers of its grid, the frames
   * of the rows in it, then everything drawn whole over them -- closed rows
   * first, so no rack is ever painted over.
   */
  drawTiles(room, tiles) {
    if (tiles.grid.plan) this.drawTileFloor(room, tiles.grid, tiles.floor ? tiles.floor.shape : null);
    for (const aisle of tiles.aisles || []) if (aisle.kind) this.drawAisle(room, aisle);
    // The cable trays (DV-032) go over the tiles kept clear and under the
    // rest of the floor, so drawFloorMarks draws them where it has a floor.
    if (tiles.floor) this.drawFloorMarks(room, tiles.floor, tiles.trays);
    else if (tiles.trays && tiles.trays.length) this.drawTrays(tiles.trays);
    this.drawTileAxes(room, tiles);
    if (tiles.scale) this.drawScaleBar(room, tiles.scale);
    for (const level of tiles.levels) this.drawElement(level, true);
    for (const item of tiles.items) this.drawElement(item);
    for (const label of tiles.labels || []) this.drawGridLabel(room, label);
  }

  /**
   * A label on the floor (DV-034), over the tiles it names and whatever
   * stands on them: its text along the longer side of its tiles, as large as
   * they leave room for and no larger than any other label, with a halo in
   * the background's colour so it reads over racks and their readings.
   */
  drawGridLabel(room, label) {
    const scale = this.camera.scale;
    const b = { x: room.box.x + label.box.x, y: room.box.y + label.box.y, w: label.box.w, h: label.box.h };
    if (!this.intersects(b)) return;
    const down = b.h > b.w;
    const long = down ? b.h : b.w;
    const short = down ? b.w : b.h;
    const px = Math.min(TEXT_MAX, Math.min(short, RACK_W) * scale * 0.3);
    if (px < 7) return;
    const ctx = this.ctx;
    ctx.font = `${px / scale}px ${LETTER}`;
    const text = this.fitText(label.text, long * 0.92);
    if (!text) return;
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    if (down) ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3 / scale;
    ctx.strokeStyle = THEME.bg;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = THEME.ink;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  /**
   * A name and, after it, its element's label (DV-034) in `ink`, on one line
   * in the font already set: the name fitted first, the label in what is
   * left, and only when the name is whole. From x (left) or centred on it.
   * Returns the width drawn.
   */
  nameThenLabel(name, label, x, y, maxW, centred, ink) {
    const ctx = this.ctx;
    const shown = this.fitText(name, maxW);
    if (!shown) return 0;
    const nameW = ctx.measureText(shown).width;
    const gap = ctx.measureText('  ').width;
    const lab = shown === name ? this.fitText(label, maxW - nameW - gap) : '';
    const total = nameW + (lab ? gap + ctx.measureText(lab).width : 0);
    const x0 = centred ? x - total / 2 : x;
    const align = ctx.textAlign;
    const nameInk = ctx.fillStyle;
    ctx.textAlign = 'left';
    ctx.fillText(shown, x0, y);
    if (lab) {
      ctx.fillStyle = ink;
      ctx.fillText(lab, x0 + nameW + gap, y);
      ctx.fillStyle = nameInk;
    }
    ctx.textAlign = align;
    return total;
  }

  /**
   * A rack's front seen from above (DV-023): a bar along the edge of its
   * square that its facing= names -- the top edge for north -- so which way
   * it faces reads at a glance, over its readings as well as its plain fill.
   */
  drawFront(side, b, sw, sh) {
    if (sw < 6 || sh < 6) return;
    const short = Math.min(b.w, b.h);
    const t = Math.min(short * 0.25, Math.max(1.5 / this.camera.scale, short * 0.1));
    const ctx = this.ctx;
    ctx.fillStyle = THEME.front;
    if (side === 'north') ctx.fillRect(b.x, b.y, b.w, t);
    else if (side === 'south') ctx.fillRect(b.x, b.y + b.h - t, b.w, t);
    else if (side === 'west') ctx.fillRect(b.x, b.y, t, b.h);
    else ctx.fillRect(b.x + b.w - t, b.y, t, b.h);
  }

  /**
   * A cold aisle (DV-023) or an area of hot floor (DV-052), from above or
   * from the front (DV-026): the floor tinted, and its name in it, across it
   * or, for one that runs down the page, along it. An aisle is one box; hot
   * floor, and a cold aisle hot floor reaches into, is the rectangles it is
   * made of, tinted once each, and the line round them.
   */
  drawAisle(room, aisle) {
    const scale = this.camera.scale;
    const b = { x: room.box.x + aisle.box.x, y: room.box.y + aisle.box.y, w: aisle.box.w, h: aisle.box.h };
    if (!this.intersects(b) || b.w * scale < 3 || b.h * scale < 3) return;
    const ctx = this.ctx;
    const cold = aisle.kind === 'cold';
    const [ox, oy] = [room.box.x, room.box.y];
    ctx.fillStyle = cold ? THEME.coldFill : THEME.hotFill;
    if (aisle.rects) for (const r of aisle.rects) ctx.fillRect(ox + r.x, oy + r.y, r.w, r.h);
    else ctx.fillRect(b.x, b.y, b.w, b.h);
    // Its edge, in its own colour (DV-044): an aisle reads as a panel on
    // the floor, a contained one most of all.
    ctx.strokeStyle = cold ? THEME.coldLine : THEME.hotLine;
    ctx.lineWidth = 1 / scale;
    if (aisle.outline) {
      ctx.beginPath();
      for (const s of aisle.outline) {
        ctx.moveTo(ox + s.x0, oy + s.y0);
        ctx.lineTo(ox + s.x1, oy + s.y1);
      }
      ctx.stroke();
    } else ctx.strokeRect(b.x, b.y, b.w, b.h);
    if (aisle.labelled || !aisle.name) return;   // a label of the file's own names it (DV-034)
    const n = aisle.name;
    const across = aisle.along === 'x';
    // The name is sized as a door's or a no-go area's is, from the room the
    // aisle leaves it, and no larger than they are.
    const px = floorNamePx((across ? n.h : n.w) * scale);
    if (px < 7) return;
    ctx.font = `${px / scale}px ${LETTER}`;
    const text = this.fitText(`${cold ? 'cold' : 'hot'} aisle`, (across ? n.w : n.h) * 0.9);
    if (!text) return;
    ctx.fillStyle = cold ? THEME.coldInk : THEME.hotInk;
    ctx.textAlign = 'center';
    const cx = room.box.x + n.x + n.w / 2;
    const cy = room.box.y + n.y + n.h / 2;
    if (across) {
      ctx.fillText(text, cx, cy);
      return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  /**
   * The scale bar under a tile room seen from above whose tile= gives the
   * tile's real size (DV-022): a round length cut into segments, every other
   * one filled, with 0 under its start, the length under its end, and the
   * tile's size beside it. Only once it is long enough on screen to read.
   */
  drawScaleBar(room, bar) {
    const scale = this.camera.scale;
    if (bar.w * scale < 24) return;
    const x = room.box.x + bar.x;
    const y = room.box.y + bar.y;
    const v = this.view;
    if (x > v.x1 || x + bar.w < v.x0 || y > v.y1 || y + bar.h + bar.textH < v.y0) return;
    const ctx = this.ctx;
    const seg = bar.w / bar.segments;
    ctx.fillStyle = THEME.inkDim;
    for (let i = 0; i < bar.segments; i += 2) ctx.fillRect(x + i * seg, y, seg, bar.h);
    ctx.strokeStyle = THEME.inkDim;
    ctx.lineWidth = 1 / scale;
    ctx.strokeRect(x, y, bar.w, bar.h);
    const px = Math.min(TEXT_MAX, bar.textH * scale * 0.8);
    if (px < 6) return;
    ctx.font = `${px / scale}px ${LETTER}`;
    const textY = y + bar.h + bar.textH / 2;
    ctx.textAlign = 'left';
    ctx.fillText('0', x, textY);
    ctx.textAlign = 'right';
    ctx.fillText(bar.label, x + bar.w, textY);
    // The tile's own size, to the right of the bar, in what room is left.
    ctx.textAlign = 'left';
    const from = x + bar.w + bar.textH / 2;
    const text = this.fitText(bar.tile, room.box.x + room.box.w - padOf(room.kind) - from);
    if (text) ctx.fillText(text, from, y + bar.h / 2);
  }

  /**
   * What a tile room's line says is on its floor, seen from above (DV-024):
   * the tiles kept clear, hatched; its doors, tinted, each with its opening
   * in the wall; the building's columns, solid; and the walls round its
   * outline (or its extent), over all of them but the openings. Racks and
   * devices are drawn over the lot. The room's cable trays (DV-032) are
   * drawn over the tiles kept clear, and under its doors, columns and walls.
   */
  drawFloorMarks(room, floor, trays = null) {
    const scale = this.camera.scale;
    const ctx = this.ctx;
    const font = (px) => `${px / scale}px ${LETTER}`;
    const at = (b) => ({ x: room.box.x + b.x, y: room.box.y + b.y, w: b.w, h: b.h });
    // A word in the middle of a box, once there is room to read it.
    const name = (text, b, ink) => {
      const px = floorNamePx(b.h * scale);
      if (px < 7) return;
      ctx.font = font(px);
      const fitted = this.fitText(text, b.w * 0.9);
      if (!fitted) return;
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.fillText(fitted, b.x + b.w / 2, b.y + b.h / 2);
    };
    for (const area of floor.nogo) {
      const b = at(area);
      if (!this.intersects(b)) continue;
      ctx.fillStyle = THEME.nogoFill;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      // Hatched at 45 degrees, every quarter of a tile, inside the area: only
      // the part in view, and only while the lines stand apart on screen.
      const step = PLAN_PITCH / 4;
      if (step * scale >= 3) {
        const v = this.view;
        const x0 = Math.max(b.x, v.x0);
        const y0 = Math.max(b.y, v.y0);
        const x1 = Math.min(b.x + b.w, v.x1);
        const y1 = Math.min(b.y + b.h, v.y1);
        ctx.save();
        ctx.beginPath();
        ctx.rect(b.x, b.y, b.w, b.h);
        ctx.clip();
        ctx.beginPath();
        // Each line is where x + y is the same; these are the ones that cross the part in view.
        const from = Math.max(1, Math.ceil((x0 + y0 - b.x - b.y) / step));
        for (let k = from, d = k * step; d < x1 + y1 - b.x - b.y; d = ++k * step) {
          ctx.moveTo(b.x + d, b.y);
          ctx.lineTo(b.x + d - b.h, b.y + b.h);
        }
        ctx.strokeStyle = THEME.nogoLine;
        ctx.lineWidth = 1 / scale;
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = THEME.nogoLine;
      ctx.lineWidth = 1 / scale;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      name('no-go', b, THEME.nogoInk);
    }
    if (trays && trays.length) this.drawTrays(trays);
    for (const door of floor.doors) {
      const b = at(door.box);
      if (!this.intersects(b)) continue;
      ctx.fillStyle = THEME.doorFill;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      name('door', b, THEME.door);
    }
    // A column solid, with a cross through it, as a plan draws one: it reads
    // as the building, never as a rack without a name.
    for (const area of floor.columns) {
      const b = at(area);
      if (!this.intersects(b)) continue;
      ctx.fillStyle = THEME.column;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      if (b.w * scale < 6 || b.h * scale < 6) continue;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.moveTo(b.x + b.w, b.y);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.strokeStyle = THEME.columnLine;
      ctx.lineWidth = 1.5 / scale;
      ctx.stroke();
    }
    // The walls: at least a pixel and a half on screen, and as thick as the
    // gap between two tiles once that is more.
    const thick = Math.max(1.5 / scale, (PLAN_PITCH - RACK_W) * 1.25);
    const line = (w) => {
      ctx.moveTo(room.box.x + w.x0, room.box.y + w.y0);
      ctx.lineTo(room.box.x + w.x1, room.box.y + w.y1);
    };
    if (floor.walls.length) {
      ctx.beginPath();
      for (const w of floor.walls) line(w);
      ctx.strokeStyle = THEME.wall;
      ctx.lineWidth = thick;
      ctx.lineCap = 'square';
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    // Each door is an opening in its wall, in the door's own colour.
    const openings = floor.doors.flatMap((d) => d.openings);
    if (openings.length) {
      ctx.beginPath();
      for (const w of openings) line(w);
      ctx.strokeStyle = THEME.door;
      ctx.lineWidth = thick;
      ctx.stroke();
    }
  }

  /**
   * A tile room's cable trays round its walls, from above (DV-032): each a
   * band along its line of tiles, as wide as its width=, tinted in a colour
   * of its own (its color=, or the next of the theme's), with its edge dashed
   * where it is overhead -- as a plan dashes what is above it -- and solid
   * where it is under the floor; its name and width along its longest
   * straight run, once the band is wide enough on screen to read it. Only
   * those in view. The racks are drawn over them.
   */
  drawTrays(trays) {
    const scale = this.camera.scale;
    const ctx = this.ctx;
    const state = this.state;
    for (const { el, index } of trays) {
      const b = el.box;
      const band = el.band;
      if (!b || !band || !this.intersects(b)) continue;
      const color = el.attrs.color || THEME.trays[index % THEME.trays.length];
      const dim = state.dimUnmatched && !el.match;
      ctx.beginPath();
      for (const r of band.rects) ctx.rect(b.x + r.x, b.y + r.y, r.w, r.h);
      ctx.fillStyle = color;
      ctx.globalAlpha = dim ? 0.06 : 0.22;
      ctx.fill();
      ctx.globalAlpha = dim ? 0.3 : 1;
      ctx.beginPath();
      for (const e of band.outline) {
        ctx.moveTo(b.x + e.x0, b.y + e.y0);
        ctx.lineTo(b.x + e.x1, b.y + e.y1);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5 / scale;
      ctx.setLineDash(el.tray.level === 'overhead' ? [6 / scale, 4 / scale] : []);
      ctx.stroke();
      ctx.setLineDash([]);
      const l = band.label;
      const across = l.y0 === l.y1;
      const px = Math.min(TEXT_MAX, band.width * scale * 0.6);
      if (px >= 7) {
        ctx.font = `${px / scale}px ${LETTER}`;
        const text = this.fitText(`${el.name} · ${el.tray.width.text}`, (across ? l.x1 - l.x0 : l.y1 - l.y0) * 0.9);
        if (text) {
          ctx.fillStyle = color;
          ctx.textAlign = 'center';
          const cx = b.x + (l.x0 + l.x1) / 2;
          const cy = b.y + (l.y0 + l.y1) / 2;
          if (across) ctx.fillText(text, cx, cy);
          else {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText(text, 0, 0);
            ctx.restore();
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  /**
   * The floor of a tile room seen from above: an outline for each tile in
   * view, so an empty tile reads as floor and the racks as standing on it --
   * only those inside its outline (or its extent) where its line gives one
   * (DV-024). Only once a tile is big enough on screen to be worth a line.
   */
  drawTileFloor(room, grid, shape = null) {
    if (!grid.rows || !grid.cols || grid.colPitch * this.camera.scale < 6) return;
    const v = this.view;
    const gx = room.box.x + grid.x;
    const gy = room.box.y + grid.y;
    // The tile at a distance into the grid, held to 0..most.
    const tileAt = (from, pitch, most) => Math.max(0, Math.min(most, Math.floor(from / pitch)));
    const c0 = tileAt(v.x0 - gx, grid.colPitch, grid.cols);
    const c1 = tileAt(v.x1 - gx, grid.colPitch, grid.cols - 1);
    const r0 = tileAt(v.y0 - gy, grid.rowPitch, grid.rows);
    const r1 = tileAt(v.y1 - gy, grid.rowPitch, grid.rows - 1);
    if (c0 > c1 || r0 > r1) return;
    const ctx = this.ctx;
    const size = RACK_W;
    const pieces = shape ? [...shape].sort((a, b) => a.j0 - b.j0) : null;
    ctx.beginPath();
    for (let r = r0; r <= r1; r++) {
      if (!pieces) {
        for (let c = c0; c <= c1; c++) ctx.rect(gx + c * grid.colPitch, gy + r * grid.rowPitch, size, size);
        continue;
      }
      // Each tile of this line inside the floor once, however many of its
      // rectangles cover it.
      let from = c0;
      for (const p of pieces) {
        if (r < p.i0 || r > p.i1) continue;
        for (let c = Math.max(from, p.j0); c <= Math.min(c1, p.j1); c++) ctx.rect(gx + c * grid.colPitch, gy + r * grid.rowPitch, size, size);
        from = Math.max(from, p.j1 + 1);
      }
    }
    ctx.strokeStyle = THEME.tileLine;
    ctx.lineWidth = 1 / this.camera.scale;
    ctx.stroke();
  }

  /**
   * The row letters down the side of a tile room and the tile numbers along
   * its top, so which way each runs (tile_start=) can be read off the
   * drawing. Only those in view are drawn, and only once there is room to
   * read them.
   */
  drawTileAxes(room, { grid, side }) {
    if (!grid.rows && !side) return;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const v = this.view;
    const font = (px) => `${px / scale}px ${LETTER}`;
    const gx = room.box.x + grid.x;
    const gy = room.box.y + grid.y;
    ctx.fillStyle = THEME.inkDim;
    ctx.textAlign = 'center';
    const topPx = grid.axisTop * scale * 0.8;
    // Seen from above, the first line's rows have their bands between the
    // numbers and the racks.
    const stripY = gy - (grid.lead || 0) - grid.axisTop / 2;
    if (grid.cols && topPx >= 6 && grid.colPitch * scale >= 14 && stripY >= v.y0 - grid.axisTop && stripY <= v.y1 + grid.axisTop) {
      ctx.font = font(Math.min(TEXT_MAX, topPx));
      const first = Math.max(0, Math.floor((v.x0 - gx) / grid.colPitch));
      const last = Math.min(grid.cols - 1, Math.ceil((v.x1 - gx) / grid.colPitch));
      for (let i = first; i <= last; i++) {
        const n = grid.flipX ? grid.colMax - i : grid.colMin + i;
        const text = this.fitText(String(n), grid.colPitch * 0.95);
        if (text) ctx.fillText(text, gx + i * grid.colPitch + RACK_W / 2, stripY);
      }
    }
    // The letters are the same size as the numbers, and as easy to read.
    const stripX = gx - grid.axisSide / 2;
    if (grid.rows && topPx >= 6 && stripX >= v.x0 - grid.axisSide && stripX <= v.x1 + grid.axisSide) {
      ctx.font = font(Math.min(TEXT_MAX, topPx));
      const mid = grid.rackTop + grid.tallest / 2;
      const first = Math.max(0, Math.floor((v.y0 - gy - mid) / grid.rowPitch));
      const last = Math.min(grid.rows - 1, Math.ceil((v.y1 - gy) / grid.rowPitch));
      for (let i = first; i <= last; i++) {
        const n = grid.flipY ? grid.rowMax - i : grid.rowMin + i;
        const text = this.fitText(tileRowLetters(n), grid.axisSide * 0.9);
        if (text) ctx.fillText(text, stripX, gy + i * grid.rowPitch + mid);
      }
    }
    // What stands beside the grid is there because it has no tile: say so.
    if (side && grid.cols && topPx >= 6) {
      ctx.font = font(Math.min(TEXT_MAX, topPx));
      ctx.textAlign = 'left';
      ctx.fillText('no tile', room.box.x + side.x, stripY);
    }
  }

  /**
   * A collapsed container keeps its name on screen; a plain leaf shows its id
   * once it is big enough and no overlay text is occupying the space.
   */
  /**
   * Trim text to fit a width, with an ellipsis. Canvas's own fillText maxWidth
   * CONDENSES the glyphs instead of clipping, which is what made long names
   * read as squashed. Assumes ctx.font is already set.
   */
  fitText(text, maxWidth) {
    const ctx = this.ctx;
    if (maxWidth <= 0) return '';
    if (ctx.measureText(text).width <= maxWidth) return text;
    // Cut by code point, not by UTF-16 index. slice() through a surrogate
    // pair leaves half a character, which draws as a replacement box -- and
    // the array is only built on the minority of labels that need cutting.
    const chars = [...text];
    let lo = 0;
    let hi = chars.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(`${chars.slice(0, mid).join('')}…`).width <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return lo > 0 ? `${chars.slice(0, lo).join('')}…` : '';
  }

  drawLeafName(el, b, sw, sh, fill = null) {
    const collapsed = el.children.length > 0;
    const overlaysShown = this.state.activeOverlays.length > 0;
    if (!collapsed && overlaysShown) return;   // slice values own the space
    if (sh < 8 || sw < 26) return;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const px = Math.min(TEXT_MAX, Math.max(7, sh * (collapsed ? 0.28 : 0.6)));
    ctx.font = `${px / scale}px ${LETTER}`;
    // On a group's colour (DV-031) the ink is whichever of dark and light
    // reads on it; without one, the theme's own, as it always was.
    ctx.fillStyle = overlaysShown ? 'rgba(255,255,255,0.95)' : fill ? this.inkOn(fill) : THEME.ink;
    if (overlaysShown) {
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 3 * this.dpr;
    }
    // Its label (DV-034) in the dimmer ink -- but on a group's colour that
    // grey all but vanishes, so there it takes the name's ink, which reads.
    const labelInk = overlaysShown ? 'rgba(255,255,255,0.75)' : fill ? this.inkOn(fill) : THEME.inkDim;
    // From above, with no readings over it, a rack or a floor device is named
    // as the plan names it (DV-044), whatever is inside it.
    if (el.footprint && !el.label && !overlaysShown) {
      this.drawPlanName(el, b, sh);
    } else if (el.label && collapsed) {
      const pad = 2.5 / scale;
      const name = `${el.name} [+${countDescendants(el)}]`;
      const top = b.y + (px * 0.75) / scale;
      const room = b.w - pad * 2;
      // After its name when both fit on the line; else, in a block with the
      // height for it -- a closed rack from the front is tall and narrow --
      // on a line of its own under the name. Never under a name cut short.
      const shown = this.fitText(name, room);
      if (shown !== name || ctx.measureText(`${name}  ${el.label}`).width <= room || sh < px * 2.4) {
        this.nameThenLabel(name, el.label, b.x + pad, top, room, false, labelInk);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(name, b.x + pad, top);
        ctx.fillStyle = labelInk;
        ctx.fillText(this.fitText(el.label, room), b.x + pad, top + (px * 1.15) / scale);
      }
    } else if (el.label) {
      // Its label under its name once there is height for two lines; else
      // after it, on the one.
      const twoPx = Math.min(TEXT_MAX, sh * 0.34);
      if (twoPx >= 7) {
        ctx.font = `${twoPx / scale}px ${LETTER}`;
        ctx.textAlign = 'center';
        const step = (twoPx * 0.62) / scale;
        ctx.fillText(this.fitText(el.name, b.w * 0.94), b.x + b.w / 2, b.y + b.h / 2 - step);
        ctx.fillStyle = labelInk;
        ctx.fillText(this.fitText(el.label, b.w * 0.94), b.x + b.w / 2, b.y + b.h / 2 + step);
      } else {
        this.nameThenLabel(el.name, el.label, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.94, true, labelInk);
      }
    } else if (collapsed) {
      ctx.textAlign = 'left';
      const pad = 2.5 / scale;
      ctx.fillText(this.fitText(`${el.name} [+${countDescendants(el)}]`, b.w - pad * 2),
                   b.x + pad, b.y + (px * 0.75) / scale);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(this.fitText(el.name, b.w * 0.94), b.x + b.w / 2, b.y + b.h / 2);
    }
    ctx.shadowBlur = 0;
  }

  /**
   * A floor device's name from above (DV-044): the part of it that tells it
   * from the others in its room (AI_HC_42_P150_56 among AI_HC_42_... is
   * P150_56), at a size its tile can hold, no larger than a note on the plan.
   * Only where even that will not fit at a readable size is it shortened
   * further, to the shortest end of it that is still unique, and only then
   * cut short. The full name is the inspector's and the tooltip's.
   */
  drawPlanName(el, b, sh) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const short = planNames(el);
    const room = b.w * 0.86;
    const fit = (text) => {
      let px = Math.min(PLAN_NAME_MAX, sh * 0.3);
      ctx.font = `600 ${px / scale}px ${LETTER}`;
      const wide = ctx.measureText(text).width;
      if (wide > room) px *= room / wide;
      return px;
    };
    let text = short.name;
    let px = fit(text);
    if (px < 7 && short.tail !== text) {
      text = short.tail;
      px = fit(text);
    }
    if (px < 7) {
      px = 7;
      text = this.fitText(text, room);
    }
    if (!text) return;
    ctx.font = `600 ${px / scale}px ${LETTER}`;
    ctx.textAlign = 'center';
    ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2);
  }

  /**
   * What colour by (DV-031) fills an element with, or null: its own color=
   * or its group's colour, while colour by is on and no overlay is shown --
   * readings paint over every other colour, so the groups step aside.
   */
  groupFill(el) {
    const groups = this.state.colour;
    if (!groups || this.state.activeOverlays.length) return null;
    return groupFill(groups, el);
  }

  /** A colour laid over a box at `alpha` of its strength, under whatever dims it. */
  tinge(color, alpha, x, y, w, h) {
    const ctx = this.ctx;
    const was = ctx.globalAlpha;
    ctx.globalAlpha = was * alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = was;
  }

  /**
   * The ink that reads on a fill: any colour the canvas takes, a name
   * (`teal`) as much as a hex, read back from the canvas as a hex first.
   */
  inkOn(fill) {
    const inks = this.inks || (this.inks = new Map());
    let ink = inks.get(fill);
    if (!ink) {
      const was = this.ctx.fillStyle;
      this.ctx.fillStyle = fill;
      const hex = this.ctx.fillStyle;
      this.ctx.fillStyle = was;
      ink = contrastInk(String(hex));
      inks.set(fill, ink);
    }
    return ink;
  }

  readingColor(overlay, el) {
    const reading = overlayValue(overlay, el);
    return reading ? colorFor(overlay, reading) : null;
  }

  /**
   * Paint the active overlays as side-by-side vertical slices. With no overlays
   * this is the element's plain fill; with N it is N equal columns, which is how
   * several test results are read at once.
   */
  paintSlices(el, x, y, w, h, sw, sh, isLeaf) {
    const ctx = this.ctx;
    const overlays = this.state.activeOverlays;
    // Colour by (DV-031) fills what it groups; anything it says nothing
    // about keeps its colour= or the plain fill. Off while an overlay is shown.
    const base = (isLeaf && this.groupFill(el)) || el.attrsEff.color || (isLeaf ? THEME.leafFill : null);

    if (!overlays.length) {
      if (base) { ctx.fillStyle = base; ctx.fillRect(x, y, w, h); }
      return;
    }

    const sliceW = w / overlays.length;
    const sliceSW = sw / overlays.length;
    const showText = this.state.showValues && sliceSW > 26 && sh > 8;

    for (let i = 0; i < overlays.length; i++) {
      const overlay = overlays[i];
      const reading = overlayValue(overlay, el);
      const color = reading ? colorFor(overlay, reading) : null;
      const sx = x + sliceW * i;

      ctx.fillStyle = color || base || THEME.emptyFill;
      ctx.fillRect(sx, y, sliceW, h);

      // Past the end of the ramp the colour stops changing, so -3.1σ and
      // -4.8σ paint identically and the difference disappears at exactly the
      // extreme worth looking at. A bar on the edge it ran off says which
      // ones the scale could not reach; `fit` on the card makes them spread
      // out again.
      // Gated on the element being big enough to see, the way the value
      // labels above already are: a 1U node at a fitted zoom is two pixels
      // tall, and a marker on it would be sub-pixel and round away to
      // nothing. Off-scale is a thing you read once you are close enough to
      // read anything.
      if (reading && reading.numeric && sh > 6 && isStandardized(overlay)
          && overlay.stats && overlay.stats.sd) {
        const z = zScore(overlay, reading.value);
        if (Math.abs(z) > zRangeOf(overlay)) {
          const bar = Math.max(2 / this.camera.scale, h * 0.12);
          ctx.fillStyle = THEME.offScale;
          ctx.fillRect(sx, z > 0 ? y : y + h - bar, sliceW, bar);
        }
      }

      if (!reading || !showText) continue;

      const text = formatValue(overlay, reading.value);
      const twoLines = sh > 22 && overlays.length <= 6;
      const px = Math.min(TEXT_MAX, Math.max(7, sh * (twoLines ? 0.34 : 0.55)));
      ctx.fillStyle = contrastInk(color);
      ctx.textAlign = 'center';
      ctx.font = `${px / this.camera.scale}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const cx = sx + sliceW / 2;
      const room = sliceW * 0.9;      // a gap either side of every reading
      if (twoLines) {
        const lead = px * 1.15 / this.camera.scale;
        ctx.globalAlpha *= 0.75;
        ctx.fillText(this.fitText(overlay.short, room), cx, y + h / 2 - lead / 2);
        ctx.globalAlpha /= 0.75;
        ctx.fillText(this.fitText(text, room), cx, y + h / 2 + lead / 2);
      } else {
        ctx.fillText(this.fitText(text, room), cx, y + h / 2);
      }
    }

    // Hairlines between slices so adjacent readings stay distinguishable.
    if (overlays.length > 1 && sliceSW > 4) {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.75 / this.camera.scale;
      ctx.beginPath();
      for (let i = 1; i < overlays.length; i++) {
        ctx.moveTo(x + sliceW * i, y);
        ctx.lineTo(x + sliceW * i, y + h);
      }
      ctx.stroke();
    }
  }

  /** Draws the container's name in its band. Returns the width it used. */
  drawLabel(el, x, y, w, h, sw, sh) {
    if (sh < 7 || sw < 24) return 0;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const overlaid = this.state.activeOverlays.length > 0;
    // The band holds the name at ~0.72 of its height on its own; sharing it
    // with readings, the name steps back so both stay legible.
    const px = Math.min(TEXT_MAX, Math.max(7, sh * (overlaid ? 0.58 : 0.72)));
    ctx.font = `${px / scale}px ${LETTER}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = overlaid ? 'rgba(255,255,255,0.92)' : THEME.ink;

    let text = el.name;
    if (el.collapsed) text = `${el.name}  [+${countDescendants(el)}]`;

    const pad = 4 / scale;
    // With readings in the band the name is capped so it can never crowd them
    // out; alone it may use the lot.
    const room = (overlaid ? w * 0.42 : w) - pad * 2;
    // Its label (DV-034) after its name, in the dimmer ink, in the same room.
    if (el.label) {
      const used = this.nameThenLabel(text, el.label, x + pad, y + h / 2, room, false, overlaid ? 'rgba(255,255,255,0.7)' : THEME.inkDim);
      return used ? Math.min(w, used + pad * 2) : 0;
    }
    const shown = this.fitText(text, room);
    if (!shown) return 0;
    ctx.fillText(shown, x + pad, y + h / 2);
    return Math.min(w, ctx.measureText(shown).width + pad * 2);
  }

  // -------------------------------------------------------------------- links

  /**
   * Lay the cables out again if what they depend on has moved. The cache
   * depends on the topology version and the zoom bucket -- at a far zoom,
   * links aggregate up to the blocks the LOD cutoff actually paints -- and on
   * the isolated element, since routes are laid out for the cables actually
   * shown and sharing a lane is decided by which those are.
   */
  syncLinkCache() {
    const state = this.state;
    const bucket = Math.round(Math.log2(this.camera.scale) * 2);
    // Picks win over "only this element's cables": with two or more picked,
    // what is drawn is what runs between them.
    const routes = state.between ? state.between() : null;
    const keep = routes ? routes.links : null;
    const only = !keep && state.isolateLinks ? state.selected : null;
    // Traffic on the cables, or failing that their capacity, redraws every
    // piece by what passes through it -- a different layout of the same
    // cables, so the cache is keyed by it too.
    const load = state.cableView ? state.cableView() : null;
    const capacity = !load && !!state.capacityView;
    const cache = this.linkCache;
    if (cache.version !== state.version || cache.bucket !== bucket || cache.only !== only
        || cache.keep !== keep || cache.load !== load || cache.capacity !== capacity) {
      this.rebuildLinkCache(bucket, only, keep, load, capacity);
      // What was hovered belongs to the layout just replaced.
      this.hoverCable = null;
    }
  }

  drawLinks() {
    const state = this.state;
    const enabled = [...state.model.nets.values()].filter((n) => n.enabled);
    this.stats.links = 0;
    // Laid out even with every net off, so the pointer finds nothing.
    this.syncLinkCache();
    if (!enabled.length) return;

    const routes = state.between ? state.between() : null;
    const keep = routes ? routes.links : null;
    const only = !keep && state.isolateLinks ? state.selected : null;

    const ctx = this.ctx;
    const scale = this.camera.scale;
    // Round caps fill the corner where a stub turns into its lane.
    ctx.lineCap = 'round';

    // Dense views fade automatically so a hyperscale fabric reads as a haze,
    // not a solid sheet; zooming in restores full opacity as edges drop out.
    const density = Math.min(1, 1500 / Math.max(1, this.linkCache.total));
    // Stubs, lanes and crossings are a few segments per cable, so the cap on
    // what one frame strokes is a few times the cable cap.
    const maxSegments = state.maxLinksDrawn * 4;

    for (const net of enabled) {
      const routed = this.linkCache.nets.get(net.name);
      if (!routed) continue;

      // Counted per cable, not per segment, which is the number the status
      // line has always meant.
      let drawn = 0;
      for (const cable of routed.cables) {
        if (!this.cableVisible(cable)) continue;
        drawn++;
        if (keep) {
          // Between picks, every end is worth finding.
          if (cable.members) for (const m of cable.members) this.markEndpoint(m, net.color);
          else this.markEndpoint(cable.a, net.color);
          this.markEndpoint(cable.members ? cable.to : cable.b, net.color);
          continue;
        }
        if (!only) continue;
        if (cable.members) {
          // Through a splice: each member's own cable, end to end.
          for (const m of cable.members) {
            if (sharesLineage(m, only) || sharesLineage(cable.to, only)) {
              this.markEndpoint(m, net.color);
              this.markEndpoint(cable.to, net.color);
            }
          }
        } else {
          this.markEndpoint(cable.a, net.color);
          this.markEndpoint(cable.b, net.color);
        }
      }
      this.stats.links += drawn;

      const alpha = Math.max(0.02, state.linkOpacity * density);
      ctx.strokeStyle = net.color;
      ctx.globalAlpha = alpha;
      if (net.style === 'dashed') ctx.setLineDash([5 / scale, 4 / scale]);
      else ctx.setLineDash([]);
      // Drawn by traffic or capacity, a piece's key is its style rather than
      // a bare width: its own colour (or the net's), and idle pieces quieter
      // than busy ones, which must not fade to a haze with the rest.
      const styled = (key) => {
        if (typeof key === 'number') return key;
        ctx.strokeStyle = key.color || net.color;
        ctx.globalAlpha = key.idle ? alpha * 0.6 : Math.max(0.75, alpha);
        return key.width;
      };

      // Stroked a batch at a time per line width. Within a stroke,
      // overlapping pieces paint once rather than piling up opacity where
      // cables share a lane -- but one stroke over a whole hyperscale fabric
      // is far slower to rasterise than the same lines in batches.
      // A piece shorter than a pixel on screen is skipped: at a far zoom the
      // stubs and lanes are fractions of a pixel beside their boxes, and
      // stroking them draws nothing but the cost.
      const tiny = 0.75 / scale;
      let budget = maxSegments;
      for (const [key, segs] of routed.segs) {
        ctx.lineWidth = styled(key) / scale;
        let batch = 0;
        ctx.beginPath();
        for (let i = 0; i < segs.length && budget > 0; i += 4) {
          const x0 = segs[i];
          const y0 = segs[i + 1];
          const x1 = segs[i + 2];
          const y1 = segs[i + 3];
          if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < tiny) continue;
          if (!this.segmentVisible(x0, y0, x1, y1)) continue;
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          budget--;
          if (++batch === STROKE_BATCH) {
            ctx.stroke();
            ctx.beginPath();
            batch = 0;
          }
        }
        if (batch) ctx.stroke();
      }

      // Crossings between containers: curves, or straight lines when the
      // Networks panel says so -- or when the view is so dense its cables
      // fade to a haze, where a curve costs half as much again to stroke and
      // cannot be told from a line. Culled by the box round their points.
      const curved = state.curvedCables !== false && this.linkCache.total <= CURVE_LIMIT;
      for (const [key, pts] of routed.curves || []) {
        ctx.lineWidth = styled(key) / scale;
        let batch = 0;
        ctx.beginPath();
        for (let i = 0; i < pts.length && budget > 0; i += 8) {
          const x0 = pts[i];
          const y0 = pts[i + 1];
          const x1 = pts[i + 6];
          const y1 = pts[i + 7];
          const xs = curved ? [x0, pts[i + 2], pts[i + 4], x1] : [x0, x1];
          const lo = Math.min(...xs);
          const hi = Math.max(...xs);
          if (hi - lo + Math.abs(y1 - y0) < tiny) continue;
          if (!this.segmentVisible(lo, Math.min(y0, y1), hi, Math.max(y0, y1))) continue;
          ctx.moveTo(x0, y0);
          if (curved) ctx.bezierCurveTo(pts[i + 2], pts[i + 3], pts[i + 4], pts[i + 5], x1, y1);
          else ctx.lineTo(x1, y1);
          budget--;
          if (++batch === STROKE_BATCH) {
            ctx.stroke();
            ctx.beginPath();
            batch = 0;
          }
        }
        if (batch) ctx.stroke();
      }

      if (routed.markers.length) this.drawSplices(net, routed.markers);
    }

    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /**
   * Values on the cables: one figure on each cable drawn by what it carries
   * -- its load the busier way, an average the higher way, or the change --
   * at the middle of its crossing (or its longest straight run), where the
   * figure fits along it and clear of every other. The biggest go first, so
   * where they crowd it is the small ones that give way. With "values on
   * the cables" ticked in the Cable load panel.
   */
  drawCableLabels() {
    const state = this.state;
    if (!state.traffic || !state.traffic.labels) return;
    const cache = this.linkCache;
    if (!cache || !cache.load || !cache.ports) return;
    const view = cache.load;
    const items = [];
    for (const net of cache.nets.values()) {
      for (const cable of net.cables) {
        const t = cable.members ? cable.t && cable.t.trunk : cable.t;
        const fig = t ? labelFigure(view, t) : null;
        if (fig) items.push({ cable, fig });
      }
    }
    if (!items.length) return;
    items.sort((x, y) => Math.abs(y.fig.amount) - Math.abs(x.fig.amount));
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const curved = state.curvedCables !== false && cache.total <= CURVE_LIMIT;
    const px = CABLE_LABEL_PX / scale;
    const pad = 3 / scale;
    ctx.save();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.font = `${px}px ${LETTER}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const placed = [];
    let shown = 0;
    for (const { cable, fig } of items) {
      if (shown >= CABLE_LABEL_MAX) break;
      const spot = labelSpot(cable, cache.ports, curved);
      if (!spot) continue;
      const text = cableFigure(view, fig.amount, fig.change, fig.sigma);
      if (!text) continue;
      const w = ctx.measureText(text).width + pad * 2;
      const h = px + pad;
      // Along a run shorter than the figure it would sit across other
      // cables, saying nothing about this one. A run up a lane needs only
      // the figure's height, twice over.
      if (spot.len < (spot.upright ? h * 2 : w)) continue;
      const box = { x0: spot.x - w / 2, y0: spot.y - h / 2, x1: spot.x + w / 2, y1: spot.y + h / 2 };
      if (box.x1 < this.view.x0 || box.x0 > this.view.x1 || box.y1 < this.view.y0 || box.y0 > this.view.y1) continue;
      if (placed.some((p) => p.x0 < box.x1 && box.x0 < p.x1 && p.y0 < box.y1 && box.y0 < p.y1)) continue;
      placed.push(box);
      shown++;
      ctx.fillStyle = THEME.cableLabelBg;
      ctx.fillRect(box.x0, box.y0, w, h);
      ctx.fillStyle = THEME.cableLabelInk;
      ctx.fillText(text, spot.x, spot.y);
    }
    ctx.restore();
    this.stats.labels = shown;
  }

  /**
   * How full each switch on screen is, with load on the cables: a gauge
   * along the foot of its box, filled as far as it is busy and coloured the
   * way a cable that full is -- the contended colour when it is full and
   * holding flows back, itself or at one of its ports.
   */
  drawSwitchGauges() {
    const state = this.state;
    const loads = state.switchLoads ? state.switchLoads() : null;
    if (!loads || !loads.size) return;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    ctx.save();
    ctx.setLineDash([]);
    for (const [el, rec] of loads) {
      // The fuller way of the two: what it switches, or the packets it passes.
      const util = Math.max(rec.util ?? -1, rec.ppsUtil ?? -1);
      if (util < 0 || state.drawnEndpoint(el) !== el) continue;
      const b = el.box;
      if (!b || !this.intersects(b) || b.w * scale < GAUGE_MIN_PX) continue;
      const h = Math.max(2.5 / scale, Math.min(b.h * 0.22, 6 / scale));
      const y = b.y + b.h - h;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = THEME.gaugeTrack;
      ctx.fillRect(b.x, y, b.w, h);
      const full = rec.held > 0 || (rec.packets && rec.packets.held > 0) || rec.fullPorts > 0 || util > 1.0005;
      ctx.fillStyle = full && util >= 0.9995 ? LOAD_COLORS.over : loadColor(Math.min(1, util));
      ctx.globalAlpha = 1;
      ctx.fillRect(b.x, y, b.w * Math.min(1, util), h);
      // A full port on a switch that is not full itself: a tick at the end.
      if (rec.fullPorts && util < 0.9995) {
        ctx.fillStyle = LOAD_COLORS.over;
        ctx.fillRect(b.x + b.w - h, y, h, h);
      }
    }
    ctx.restore();
  }

  /**
   * A mark in the top corner of every server with a finding: red for the
   * critical ones (a failed check, soft lockups, kernel errors), amber for
   * drops, the contended colour where the load holds its traffic back. A
   * server inside a collapsed rack marks the rack.
   */
  drawFindings() {
    const state = this.state;
    if (!state.findings || !state.showFindings) return;
    const { hosts } = state.findings();
    if (!hosts.size) return;
    const worst = new Map();
    const rank = (list) => (list.some((f) => f.severity === 'critical') ? 3
      : list.some((f) => f.kind !== 'contention') ? 2 : 1);
    for (const [el, list] of hosts) {
      const shown = state.drawnEndpoint(el);
      if (!shown) continue;
      worst.set(shown, Math.max(worst.get(shown) || 0, rank(list)));
    }
    const ctx = this.ctx;
    const scale = this.camera.scale;
    ctx.save();
    for (const [el, r] of worst) {
      const b = el.box;
      if (!b || !this.intersects(b) || b.w * scale < 6) continue;
      const s = Math.min(b.h * 0.9, b.w * 0.4, FINDING_PX / scale);
      ctx.fillStyle = FINDING_COLORS[r];
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w - s, b.y);
      ctx.lineTo(b.x + b.w, b.y);
      ctx.lineTo(b.x + b.w, b.y + s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * What-if: what is taken out stays on the floor, marked as out. A cable is
   * a dashed red line between the two ends it joined; an element is crossed
   * through. Drawn whatever the cable view, so taking something out always
   * shows.
   */
  drawTakenOut() {
    const state = this.state;
    if (!state.takenOut || !state.down || !(state.down.els.size || state.down.links.size)) return;
    const { els, links } = state.takenOut();
    const ctx = this.ctx;
    const scale = this.camera.scale;
    ctx.save();
    ctx.strokeStyle = TAKEN_OUT;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2 / scale;
    ctx.setLineDash([5 / scale, 4 / scale]);
    for (const link of links) {
      const a = state.drawnEndpoint(link.a);
      const b = state.drawnEndpoint(link.b);
      if (!a || !b || a === b || !a.box || !b.box) continue;
      const ax = a.box.x + a.box.w / 2;
      const ay = a.box.y + a.box.h / 2;
      const bx = b.box.x + b.box.w / 2;
      const by = b.box.y + b.box.h / 2;
      if (!this.segmentVisible(ax, ay, bx, by)) continue;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      const r = 4 / scale;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(mx - r, my - r);
      ctx.lineTo(mx + r, my + r);
      ctx.moveTo(mx + r, my - r);
      ctx.lineTo(mx - r, my + r);
      ctx.stroke();
      ctx.setLineDash([5 / scale, 4 / scale]);
    }
    ctx.setLineDash([]);
    for (const el of els) {
      // Inside a collapsed rack it is the rack that shows; crossing that out
      // would say the whole rack was taken out.
      if (state.drawnEndpoint(el) !== el) continue;
      const b = el.box;
      if (!b || !this.intersects(b)) continue;
      ctx.lineWidth = 2 / scale;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.moveTo(b.x + b.w, b.y);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * A splice marker: a slim, rounded, see-through bar in the net's own
   * colour beside the cables it gathers, with those cables drawn converging
   * inside it. It belongs to the cable layer -- it toggles with its net and
   * carries no label -- and it is deliberately unlike a device, which is a
   * filled grey box with a name.
   */
  drawSplices(net, markers) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    ctx.setLineDash([]);
    const alpha = Math.max(0.5, this.state.linkOpacity);

    for (const m of markers) {
      if (!this.boxVisible(m)) continue;
      const w = m.x1 - m.x0;
      const h = m.y1 - m.y0;

      ctx.globalAlpha = alpha * 0.3;
      ctx.fillStyle = net.color;
      if (w * scale < 3) {
        // Too narrow to draw inside: a solid bar says the same thing.
        ctx.globalAlpha = alpha;
        ctx.fillRect(m.x0, m.y0, Math.max(w, 1.5 / scale), h);
        continue;
      }
      const r = Math.min(w / 2, h / 2);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(m.x0, m.y0, w, h, r);
      else ctx.rect(m.x0, m.y0, w, h);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = net.color;
      ctx.lineWidth = 1 / scale;
      ctx.stroke();

      // The cables coming together, which is the whole point of the marker.
      ctx.lineWidth = m.w / scale;
      ctx.beginPath();
      for (const y of m.entries) {
        ctx.moveTo(m.inner, y);
        ctx.lineTo(m.outer, m.exit);
      }
      ctx.stroke();
    }
  }

  /**
   * Measured host-to-host flows, drawn as their own layer.
   *
   * These are NOT cables: mx and iperf measure end to end, so a flow between
   * two servers in one rack really crossed server -> ToR -> server, two hops.
   * They are drawn dashed and curved so they never read as a fabric, coloured
   * by the overlay's own ramp at the flow's value.
   */
  drawFlows() {
    const state = this.state;
    // Enabled as well: the flow checkbox is only reachable inside a ticked
    // overlay's body, so drawing them for an unticked one would put curves on
    // the floor with no visible control to remove them.
    const layers = [...state.overlays.values()].filter((o) => o.enabled && o.drawFlows && o.hasFlows);
    if (!layers.length) return;

    const ctx = this.ctx;
    const scale = this.camera.scale;
    const only = state.isolateLinks ? state.selected : null;
    ctx.lineCap = 'round';
    ctx.setLineDash([6 / scale, 4 / scale]);

    for (const overlay of layers) {
      for (const [key, flows] of overlay.flowsByEl) {
        const from = state.model.byKey.get(key);
        if (!from) continue;
        for (const flow of flows) {
          const to = flow.peerEl;
          if (!to || to === from) continue;
          if (only && !sharesLineage(from, only) && !sharesLineage(to, only)) continue;

          const a = state.drawnEndpoint(from);
          const b = state.drawnEndpoint(to);
          if (!a || !b || a === b || !a.box || !b.box) continue;
          const ax = a.box.x + a.box.w / 2;
          const ay = a.box.y + a.box.h / 2;
          const bx = b.box.x + b.box.w / 2;
          const by = b.box.y + b.box.h / 2;
          if (!this.segmentVisible(ax, ay, bx, by)) continue;

          ctx.strokeStyle = colorFor(overlay, { numeric: flow.numeric, value: flow.value }) || '#c986ff';
          ctx.globalAlpha = Math.max(0.25, state.linkOpacity);
          ctx.lineWidth = 2.2 / scale;
          // Bowed away from the straight line, so a flow and the cable under
          // it stay separable even when the pair is directly wired.
          const mx = (ax + bx) / 2 + (ay - by) * 0.12;
          const my = (ay + by) / 2 + (bx - ax) * 0.12;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.quadraticCurveTo(mx, my, bx, by);
          ctx.stroke();
          this.markEndpoint(a, ctx.strokeStyle);
          this.markEndpoint(b, ctx.strokeStyle);
          this.stats.flows++;
        }
      }
    }

    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** Remember an element as one end of a drawn connection. First colour wins. */
  markEndpoint(el, color) {
    if (!el || !el.box || this.endpoints.size >= MAX_ENDPOINT_MARKS) return;
    if (!this.endpoints.has(el)) this.endpoints.set(el, color);
  }

  /**
   * A soft halo on each end of the connections being shown. Deliberately
   * quiet -- a thin outline just outside the element's own edge, plus a faint
   * wash -- so it reads at a glance without competing with the selection
   * outline or the overlay colours inside the box.
   */
  drawEndpoints() {
    if (!this.endpoints.size) return;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    ctx.setLineDash([]);

    for (const [el, color] of this.endpoints) {
      const b = el.box;
      if (!this.intersects(b)) continue;
      const pad = 1.5 / scale;

      // Too small to outline legibly: a dot beside it carries the same news.
      if (b.w * scale < 5 || b.h * scale < 5) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = color;
        const r = 2.5 / scale;
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, b.y + b.h / 2, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      ctx.globalAlpha = 0.14;
      ctx.fillStyle = color;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4 / scale;
      ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
    }
    ctx.globalAlpha = 1;
  }

  segmentVisible(ax, ay, bx, by) {
    const v = this.view;
    return Math.max(ax, bx) >= v.x0 && Math.min(ax, bx) <= v.x1 &&
           Math.max(ay, by) >= v.y0 && Math.min(ay, by) <= v.y1;
  }

  /** The same test for anything carrying x0, y0, x1, y1 bounds. */
  boxVisible(b) {
    const v = this.view;
    return b.x1 >= v.x0 && b.x0 <= v.x1 && b.y1 >= v.y0 && b.y0 <= v.y1;
  }

  /**
   * Whether any of a cable can be on screen: the span of the boxes at its
   * ends, widened by the lanes beside them. Loose on purpose -- it decides
   * what is counted, not what is drawn.
   */
  cableVisible(cable) {
    const ends = cable.members ? [cable.members[0], cable.members[cable.members.length - 1], cable.to]
                               : [cable.a, cable.b];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const el of ends) {
      const b = el.box;
      if (b.x < x0) x0 = b.x;
      if (b.y < y0) y0 = b.y;
      if (b.x + b.w > x1) x1 = b.x + b.w;
      if (b.y + b.h > y1) y1 = b.y + b.h;
    }
    const v = this.view;
    return x1 + CABLE_REACH >= v.x0 && x0 - CABLE_REACH <= v.x1 && y1 >= v.y0 && y0 <= v.y1;
  }

  /**
   * Collapse every link down to the pair of blocks actually painted, merging
   * duplicates into one counted edge, so a collapsed rack shows one thick cable
   * rather than forty coincident thin ones -- then lay every cable out along
   * the lanes beside the blocks it joins.
   */
  rebuildLinkCache(bucket, only = null, keep = null, load = null, capacity = false) {
    const state = this.state;
    const scale = this.camera.scale;
    const seen = new Map();
    const edges = [];
    const lodCache = new Map();

    // What one link adds to the piece it is drawn in, a to b and b to a: its
    // routed traffic and utilization -- or, drawing capacity, its gbps= both
    // ways, and again in the slot the utilization takes, which keeps the
    // largest along a piece: a lane is as wide as the fastest cable in it.
    const measured = !!(load || capacity);
    const share = (link) => {
      if (capacity) return [link.gbps || 0, link.gbps || 0, link.gbps || null];
      return load.share(link);
    };
    // The value kept along a piece is the one furthest from nothing: the
    // fullest cable, or the biggest change either way.
    const worse = (a, b) => (b === null ? a : a === null || Math.abs(b) > Math.abs(a) ? b : a);
    // What the figure printed on a cable is made from, beside its width: an
    // average's values times the flow behind them, to be divided by that
    // flow once every cable drawn as one is in -- and, comparing, the
    // change, signed.
    const compare = load && load.compare;
    const figures = (t, link, fwd) => {
      if (load && load.value) {
        const [vx, vy] = load.value(link);
        t.vab += fwd ? vx : vy;
        t.vba += fwd ? vy : vx;
      }
      if (compare) {
        const c = compare.get(link);
        if (c) t.delta += c.delta;
      }
    };

    // The block actually painted for an endpoint: its outermost collapsed
    // ancestor, or the container the LOD cutoff stopped recursing at.
    const paintedBlock = (el) => {
      const drawn = state.drawnEndpoint(el);
      if (!drawn) return null;
      const hit = lodCache.get(drawn);
      if (hit !== undefined) return hit;
      let block = drawn;
      const chain = [];
      for (let p = drawn; p; p = p.parent) chain.push(p);
      for (let i = chain.length - 1; i >= 0; i--) {
        if (chain[i].box && chain[i].box.w * scale < LOD_RECURSE) { block = chain[i]; break; }
      }
      lodCache.set(drawn, block);
      return block;
    };

    // a and b are the blocks painted for link.a and link.b, in that order,
    // which is what orients the link's two directions onto the edge's.
    const addEdge = (net, a, b, link) => {
      const key = a.key < b.key ? `${net} ${a.key} ${b.key}` : `${net} ${b.key} ${a.key}`;
      let edge = seen.get(key);
      if (edge) {
        edge.count++;
        // The cables it stands for, for the tooltip: one is the common case.
        (edge.more || (edge.more = [])).push(link);
      } else {
        edge = { net, a, b, count: 1, link, t: measured ? { ab: 0, ba: 0, worst: null, vab: 0, vba: 0, delta: 0 } : undefined };
        seen.set(key, edge);
        edges.push(edge);
      }
      if (!measured) return;
      const [x, y, u] = share(link);
      const fwd = a === edge.a;
      edge.t.ab += fwd ? x : y;
      edge.t.ba += fwd ? y : x;
      edge.t.worst = worse(edge.t.worst, u);
      figures(edge.t, link, fwd);
    };

    // Spliced cables are gathered per splice first: whether one still draws
    // as a splice depends on what its members are painted as.
    const spliced = new Map();

    // What-if: a cable taken out is not drawn as a cable; drawTakenOut marks
    // where it was.
    const down = state.isDown && (state.down && (state.down.els.size || state.down.links.size));
    for (const link of state.model.links) {
      const net = state.model.nets.get(link.net);
      if (!net || !net.enabled) continue;
      if (down && state.isDown(link)) continue;
      const a = paintedBlock(link.a);
      const b = paintedBlock(link.b);
      if (!a || !b || a === b) continue;
      if (keep && !keep.has(link)) continue;
      // "Only this element's links": an edge survives when either end is the
      // selection, inside it, or the collapsed block standing in for it.
      if (only && !sharesLineage(a, only) && !sharesLineage(b, only)) continue;
      const sp = link.splice;
      if (!sp) { addEdge(link.net, a, b, link); continue; }
      const toIsA = sp.to === link.a;
      let rec = spliced.get(sp);
      if (!rec) spliced.set(sp, (rec = { sp, to: toIsA ? a : b, members: new Map(), links: [] }));
      const member = toIsA ? b : a;
      rec.members.set(member, (rec.members.get(member) || 0) + 1);
      rec.links.push({ link, a, b, member, toIsA });
    }

    const splices = [];
    for (const { sp, to, members, links } of spliced.values()) {
      const blocks = [...members.keys()];
      // Still a splice while its members are drawn as themselves. Once they
      // are all inside one collapsed block, the splice is inside it too and
      // what is left is that block's cable to the ToR.
      const parent = blocks[0].parent;
      const intact = blocks.every((m) => sp.members.includes(m) && m.parent === parent);
      if (intact) {
        const splice = { net: sp.net, members: blocks, to, count: blocks.length, links };
        if (measured) {
          // Each member's own cable into the marker, and the one trunk on from
          // it, which carries all of theirs.
          const ends = new Map();
          const trunk = { ab: 0, ba: 0, worst: null, vab: 0, vba: 0, delta: 0 };
          for (const { link, member, toIsA } of links) {
            const [x, y, u] = share(link);
            figures(trunk, link, !toIsA);
            const sent = toIsA ? y : x;
            const got = toIsA ? x : y;
            let end = ends.get(member);
            if (!end) ends.set(member, (end = { out: 0, in: 0, worst: null }));
            end.out += sent;
            end.in += got;
            end.worst = worse(end.worst, u);
            trunk.ab += sent;
            trunk.ba += got;
            trunk.worst = worse(trunk.worst, u);
          }
          splice.t = { members: ends, trunk };
        }
        splices.push(splice);
      } else {
        for (const { link, a, b } of links) addEdge(sp.net, a, b, link);
      }
    }

    const order = new Map();
    let i = 0;
    for (const net of state.model.nets.values()) if (net.enabled) order.set(net.name, i++);
    const widthOf = (name, count, trunk) => {
      const net = state.model.nets.get(name);
      const base = net ? net.width : 1;
      if (trunk) return base * SPLICE_TRUNK;
      return base * (count > 1 ? Math.min(4, 1 + Math.log2(count)) : 1);
    };
    const styleOf = measured ? cableStyler(load, capacity) : null;
    const routed = routeCables(edges, splices, (name) => order.get(name) ?? 0, widthOf, styleOf);

    let total = 0;
    for (const net of routed.nets.values()) total += net.cables.length;
    this.linkCache = {
      version: state.version, bucket, only, keep, load, capacity, nets: routed.nets, total, ports: routed.ports,
    };
  }

  // ---------------------------------------------------------------- selection

  /** The hovered cable, outlined along every piece it is drawn with. */
  drawHoverCable() {
    const hit = this.hoverCable;
    const cache = this.linkCache;
    if (!hit || !cache || !cache.ports) return;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const curved = this.state.curvedCables !== false && cache.total <= CURVE_LIMIT;
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = THEME.hoverCable;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2 / scale;
    for (const { cable, member } of hit.cables) {
      for (const piece of piecesOf(cable, cache.ports, curved)) {
        // A splice member's cable is its own stub and the trunk it joins.
        if (member && piece.member && piece.member !== member) continue;
        ctx.beginPath();
        if (piece.box) {
          const b = piece.box;
          ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
          continue;
        }
        if (piece.pts) {
          const p = piece.pts;
          ctx.moveTo(p[0], p[1]);
          ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
        } else {
          ctx.moveTo(piece.x0, piece.y0);
          ctx.lineTo(piece.x1, piece.y1);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * What is drawn for the elements the editor's line makes (DV-036): each
   * one's stand-in, once however many of them it stands in for, grouped by
   * the container it stands in, each group with the box round its members.
   * Worked out once per highlight and topology version -- a collapse, the
   * filter or the plan view bumps it -- never per frame: one line in
   * mega.dc makes 204,800 servers, drawn as 5,120 racks.
   *
   * @returns { groups: [{ box, items }], first, count } or null
   */
  litShapes() {
    const lit = this.state.lit;
    if (!lit || !lit.els.length) return null;
    const cache = this.litCache;
    if (cache && cache.lit === lit && cache.version === this.state.version) return cache.value;
    const seen = new Set();
    const byParent = new Map();
    let first = null;
    for (const el of lit.els) {
      const shown = this.standIn(el);
      if (!shown || !shown.box || seen.has(shown)) continue;
      seen.add(shown);
      if (!first) first = shown;
      const b = shown.box;
      let group = byParent.get(shown.parent);
      if (!group) {
        group = { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h, items: [] };
        byParent.set(shown.parent, group);
      } else {
        group.x0 = Math.min(group.x0, b.x);
        group.y0 = Math.min(group.y0, b.y);
        group.x1 = Math.max(group.x1, b.x + b.w);
        group.y1 = Math.max(group.y1, b.y + b.h);
      }
      group.items.push(shown);
    }
    const groups = [...byParent.values()].map((g) => ({
      box: { x: g.x0, y: g.y0, w: g.x1 - g.x0, h: g.y1 - g.y0 }, items: g.items,
    }));
    const value = seen.size ? { groups, first, count: seen.size } : null;
    this.litCache = { lit, version: this.state.version, value };
    return value;
  }

  /** Whether any of what the editor's line makes is on the screen now. */
  litInView() {
    const shapes = this.litShapes();
    if (!shapes) return false;
    const { scale } = this.camera;
    const v = {
      x0: this.camera.x, y0: this.camera.y,
      x1: this.camera.x + this.canvas.clientWidth / scale, y1: this.camera.y + this.canvas.clientHeight / scale,
    };
    const meets = (b) => b.x + b.w >= v.x0 && b.x <= v.x1 && b.y + b.h >= v.y0 && b.y <= v.y1;
    return shapes.groups.some((g) => meets(g.box) && g.items.some((el) => meets(el.box)));
  }

  /**
   * The highlight (DV-036): a wash over each stand-in and a dashed outline
   * round it, on a band of the background. One path each, culled by group
   * and then by box; a group smaller than a few pixels on the screen is
   * drawn as the one box round it, so a far-out view draws a box per rack
   * row, not one per server.
   */
  drawLit() {
    const shapes = this.litShapes();
    if (!shapes) return;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const fill = new Path2D();
    const edge = new Path2D();
    let n = 0;
    const add = (el) => {
      const b = el.box;
      if (el.band) {
        // A cable tray (DV-032): its band, not the whole room its box takes in.
        for (const r of el.band.rects) fill.rect(b.x + r.x, b.y + r.y, r.w, r.h);
        for (const e of el.band.outline) {
          edge.moveTo(b.x + e.x0, b.y + e.y0);
          edge.lineTo(b.x + e.x1, b.y + e.y1);
        }
      } else {
        fill.rect(b.x, b.y, b.w, b.h);
        edge.rect(b.x, b.y, b.w, b.h);
      }
      n++;
    };
    const SMALL = 4;   // px
    for (const group of shapes.groups) {
      const gb = group.box;
      if (!this.intersects(gb)) continue;
      if (group.items.length > 1 && gb.w * scale < SMALL && gb.h * scale < SMALL) {
        fill.rect(gb.x, gb.y, gb.w, gb.h);
        edge.rect(gb.x, gb.y, gb.w, gb.h);
        n++;
        continue;
      }
      for (const el of group.items) if (this.intersects(el.box)) add(el);
    }
    this.stats.lit = n;
    if (!n) return;
    ctx.save();
    ctx.fillStyle = THEME.litFill;
    ctx.fill(fill);
    ctx.setLineDash([]);
    ctx.strokeStyle = THEME.bg;
    ctx.lineWidth = 4 / scale;
    ctx.stroke(edge);
    ctx.setLineDash([5 / scale, 3 / scale]);
    ctx.strokeStyle = THEME.lit;
    ctx.lineWidth = 2 / scale;
    ctx.stroke(edge);
    ctx.restore();
  }

  drawSelection() {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    this.drawHoverCable();
    // Under the picks and the selection, which are drawn over it.
    this.drawLit();
    // Picks: a solid outline and their number, so the inspector's list and
    // the floor can be matched up.
    const picked = this.state.picked || [];
    // A cable tray (DV-032) is outlined round its band; anything else round its box.
    const outline = (el) => {
      const b = el.box;
      if (!el.band) {
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        return;
      }
      ctx.beginPath();
      for (const e of el.band.outline) {
        ctx.moveTo(b.x + e.x0, b.y + e.y0);
        ctx.lineTo(b.x + e.x1, b.y + e.y1);
      }
      ctx.stroke();
    };
    picked.forEach((pick, i) => {
      const el = this.standIn(pick);
      if (!el || !el.box || !this.intersects(el.box)) return;
      const b = el.box;
      ctx.setLineDash([]);
      ctx.strokeStyle = THEME.picked;
      ctx.lineWidth = 2.5 / scale;
      outline(el);
      const px = 11 / scale;
      ctx.font = `bold ${px}px ${LETTER}`;
      const label = String(i + 1);
      const w = ctx.measureText(label).width + 6 / scale;
      ctx.fillStyle = THEME.picked;
      ctx.fillRect(b.x, b.y - px * 1.3, w, px * 1.3);
      ctx.fillStyle = '#0d1117';
      ctx.textAlign = 'left';
      ctx.fillText(label, b.x + 3 / scale, b.y - px * 0.62);
    });
    for (const [which, color, width] of [
      [this.hover, THEME.hover, 1.5],
      [this.state.selected, THEME.selected, 2.5],
    ]) {
      const el = this.standIn(which);
      if (!el || !el.box || !this.intersects(el.box)) continue;
      // The selection is ringed with a soft glow (DV-044): wide, faint
      // strokes under the line itself, clipped to the outside of the box so
      // that a reading painted in the box keeps its exact colour, however
      // small the box is.
      if (which === this.state.selected) {
        ctx.save();
        if (!el.band) {
          const v = this.view;
          const b = el.box;
          ctx.beginPath();
          ctx.rect(v.x0 - 1, v.y0 - 1, v.x1 - v.x0 + 2, v.y1 - v.y0 + 2);
          ctx.rect(b.x, b.y, b.w, b.h);
          ctx.clip('evenodd');
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = THEME.selectedGlow;
        for (const [wide, a] of [[10, 0.35], [6, 0.6]]) {
          ctx.globalAlpha = a;
          ctx.lineWidth = wide / scale;
          outline(el);
        }
        ctx.restore();
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width / scale;
      ctx.setLineDash([]);
      outline(el);
    }
  }
}

// ------------------------------------------------------------ plan names
// What each floor device in a room is called on the plan (DV-044): its name
// less the leading parts it shares with another name in the room, so long
// as that leaves it apart from every other there; and, for a tile too small
// even for that, the shortest end of its name no other in the room ends
// with. Worked out once per room, the first time one of its devices is drawn
// from above.

const PLAN_NAMES = new WeakMap();
const SPLIT = /(?<=[_\-.\s/:])/;

/**
 * The short names of a room's floor devices, for names unique in the room:
 * for each, `name` -- what is left once the leading parts it shares with
 * another name are taken off, never the same as another's -- and `tail`,
 * the fewest parts from its end that no other name ends with. Both are the
 * end of the name they stand for, cut only where a `_ - . / :` or a space
 * ends a part, and both are the whole name where nothing shorter will do.
 */
export function planLabels(names) {
  const parts = names.map((n) => String(n).split(SPLIT));
  const prefixes = new Map();
  const tails = new Map();
  for (const p of parts) {
    for (let k = 1; k < p.length; k++) {
      const pre = p.slice(0, k).join('');
      prefixes.set(pre, (prefixes.get(pre) || 0) + 1);
    }
    for (let k = 1; k <= p.length; k++) {
      const tail = p.slice(p.length - k).join('');
      tails.set(tail, (tails.get(tail) || 0) + 1);
    }
  }
  // How many leading parts each loses: the most it shares with another.
  const cuts = parts.map((p) => {
    for (let k = p.length - 1; k >= 1; k--) {
      if ((prefixes.get(p.slice(0, k).join('')) || 0) > 1) return k;
    }
    return 0;
  });
  const strip = (t) => t.replace(/^[_\-.\s/:]+/, '');
  const label = (i) => strip(parts[i].slice(cuts[i]).join('')) || String(names[i]);
  // Two that come out the same (A_1_x and B_2_x both x) each keep a part
  // more, until none is left the same as another.
  for (;;) {
    const seen = new Map();
    names.forEach((_, i) => {
      const l = label(i);
      if (!seen.has(l)) seen.set(l, []);
      seen.get(l).push(i);
    });
    const clash = [...seen.values()].filter((g) => g.length > 1 && g.some((i) => cuts[i] > 0));
    if (!clash.length) break;
    for (const g of clash) for (const i of g) if (cuts[i] > 0) cuts[i]--;
  }
  return parts.map((p, i) => {
    const name = label(i);
    let tail = name;
    for (let k = 1; k <= p.length - cuts[i]; k++) {
      const t = strip(p.slice(p.length - k).join(''));
      if (t && (tails.get(p.slice(p.length - k).join('')) || 0) === 1) { tail = t; break; }
    }
    return { name, tail: tail.length < name.length ? tail : name };
  });
}

function planNames(el) {
  let room = el.parent;
  while (room && room.kind !== 'room' && room.parent) room = room.parent;
  if (!room) return { name: el.name, tail: el.name };
  let names = PLAN_NAMES.get(room);
  if (!names) {
    names = new Map();
    const all = [];
    const walk = (node) => {
      for (const c of node.children || []) {
        if (c.footprint || c.kind === 'rack') all.push(c);
        else walk(c);
      }
    };
    walk(room);
    const labels = planLabels(all.map((e) => e.name));
    all.forEach((e, i) => names.set(e, labels[i]));
    PLAN_NAMES.set(room, names);
  }
  return names.get(el) || { name: el.name, tail: el.name };
}

const LOD_RECURSE = 9;   // stop descending once a container is this many px wide
const GAUGE_MIN_PX = 8;  // a switch narrower than this on screen gets no gauge
// A finding's corner mark, at most this many pixels on a side, and its colour
// by the worst finding there: contention only, drops, critical.
const FINDING_PX = 11;
export const FINDING_COLORS = { 1: '#ff40ff', 2: '#f0b429', 3: '#ff4d4d' };

// How close the pointer must be to a cable, in screen pixels, for it to be
// the cable that is hovered -- and, inside a device's own box, where the
// device is what the pointer is most likely after.
const CABLE_HIT = 5;
const CABLE_HIT_INSIDE = 1.5;
// Cables closer to the pointer than this to each other are one line.
const TIE = 1e-6;

// Cable load colours. Utilization runs green to red across 0-100%; past 100%
// is its own colour, since demand above what the cable carries is a different
// finding from a cable that is merely full. With contention, nothing is past
// full, and the colour marks the cables that are full and holding flows back. Loaded cables with no gbps= are
// grey, beside ones that have one; with no capacity anywhere (or a load that
// is not in bits, or a card set to z-score), each cable is its own value on
// the card's palette instead: valueStep and valueColor.
export const LOAD_COLORS = { over: '#ff40ff', unknown: '#9aa4b2' };
const TAKEN_OUT = '#ff5c5c';
export const loadColor = (util) => (util > 1.0005 ? LOAD_COLORS.over : ramp('health', util));
// A change, -1..1 of the scale: red where more is carried than before (or
// than the model said), blue where less, pale where nothing moved.
export const changeColor = (v) => ramp('rdbu', 0.5 - Math.max(-1, Math.min(1, v)) / 2);

/**
 * Where a cable's own value sits along its card's palette, 0 to 1, in
 * twentieths -- a few dozen styles, however many cables, as "how full" has:
 * from `tone`, which is a z-score across ±zRange σ (clamped past it), or
 * already 0 to 1 from the lowest cable to the highest.
 */
export function valueStep(scale, tone) {
  if (!Number.isFinite(tone)) return 0.5;
  const t = scale.std !== 'off'
    ? (Math.max(-scale.zRange, Math.min(scale.zRange, tone)) + scale.zRange) / (2 * scale.zRange)
    : Math.max(0, Math.min(1, tone));
  return Math.round(t * 20) / 20;
}
/** A step along the card's palette as the card paints it: turned round for higher=good. */
export const valueColor = (scale, step) => ramp(scale.palette, scale.invert ? 1 - step : step);
const MIN_LOAD_W = 1.25;
const MAX_LOAD_W = 7;

/**
 * How wide a cable of this capacity is drawn: on a log scale, because port
 * speeds come in steps of 2.5 to 4 -- 1G, 10G, 25G, 100G, 400G -- and each
 * step should read as one step wider, not swamp the one below.
 */
export const capacityWidth = (gbps) => Math.round(
  Math.min(8.5, Math.max(MIN_LOAD_W, MIN_LOAD_W + 0.85 * Math.log2(Math.max(1, gbps)))) * 2) / 2;

/**
 * The style for each piece of cable drawn by traffic or capacity, interned so
 * the router can group pieces by it: a few dozen distinct styles, however
 * many pieces. Width is the traffic (or capacity) on a square-root scale
 * against the busiest piece in view, so a lane that gathers sixteen cables
 * reads heavier than one, without one trunk flattening everything else.
 */
function cableStyler(load, capacity) {
  const styles = new Map();
  // rank orders the strokes: idle first, then the fuller (or faster) on top,
  // so a full cable is never painted over by a quiet one beside it.
  const intern = (width, color, idle, rank) => {
    const key = `${width}|${color}|${idle ? 1 : 0}`;
    let style = styles.get(key);
    if (!style) styles.set(key, (style = { width, color, idle, rank }));
    return style;
  };
  const colour = load ? load.colour : 'capacity';
  // Shared out, nothing carries more than it can: a full cable is the
  // contended one, and takes the colour that past full has without it.
  const contended = !!(load && load.contention);
  const span = (load && load.span) || 1;
  const scale = colour === 'value' ? load.scale : null;
  const widthOf = (f) => Math.round((MIN_LOAD_W + (MAX_LOAD_W - MIN_LOAD_W) * Math.sqrt(f)) * 2) / 2;
  const styler = (amount, worst, max) => {
    // Drawing capacity, `worst` is the fastest cable along the piece.
    if (capacity) return worst ? intern(capacityWidth(worst), null, false, worst) : intern(1, null, true, -1);
    if (scale && worst !== null) {
      // Each cable its own value on the card's scale -- the highest along
      // the piece, or by z-score the furthest from the mean either way. A
      // cable whose counters read zero has a value too, and its colour: at
      // the narrowest a load is drawn, not idle.
      const step = valueStep(scale, worst);
      const f = amount > 0 && max > 0 ? Math.min(1, amount / max) : 0;
      // The most unusual on top: by z-score, furthest from the middle.
      const rank = scale.std !== 'off' ? Math.abs(step - 0.5) : step;
      return intern(widthOf(f), valueColor(scale, step), false, rank);
    }
    if (!(amount > 0) || !(max > 0)) return intern(1, null, true, -1);
    const f = Math.min(1, amount / max);
    const width = widthOf(f);
    if (colour === 'average') {
      // An average: the highest along the piece, up the range from the
      // lowest anywhere to the highest.
      if (worst === null) return intern(width, LOAD_COLORS.unknown, false, 0);
      const v = Math.round(Math.max(0, Math.min(1, worst)) * 10) / 10;
      return intern(width, ramp('plasma', 0.3 + 0.7 * v), false, v);
    }
    if (colour === 'diff') {
      if (worst === null) return intern(width, LOAD_COLORS.unknown, false, 0);
      const v = Math.round(Math.max(-1, Math.min(1, worst / span)) * 20) / 20;
      return intern(width, changeColor(v), false, Math.abs(v));
    }
    if (worst !== null) {
      const u = worst > 1.0005 || (contended && worst >= 0.9995) ? 2 : Math.round(worst * 20) / 20;
      return intern(width, u > 1 ? LOAD_COLORS.over : ramp('health', u), false, u);
    }
    // Against a capacity, a cable with none is the grey that says so; so is
    // a piece with no value to colour it by.
    return intern(width, LOAD_COLORS.unknown, false, 0);
  };
  // By z-score, a stretch of lane where a port's cables fan out takes the
  // furthest from the mean either way, as every other piece does, rather
  // than the highest.
  styler.signed = !!(scale && scale.std !== 'off');
  return styler;
}

// The one cable on from a splice is drawn heavier than the ones gathered into
// it: it is the same cable as each of them and stands for all of them.
const SPLICE_TRUNK = 1.6;

// Past this many cables in view the crossings are drawn straight: dense
// enough to fade to a haze, where curves cost and show nothing.
const CURVE_LIMIT = 10000;

// Segments per stroke() call. Big enough that a rack's lanes go in one,
// small enough that rasterising a stroke stays cheap.
const STROKE_BATCH = 512;
// Figures on the cables: their size on screen, and the most one frame prints.
const CABLE_LABEL_PX = 10;
const CABLE_LABEL_MAX = 400;

/**
 * The figure a cable's label prints, from what it was drawn with: { amount,
 * change } or null where there is nothing to say -- a cable carrying
 * nothing, or one that did not move.
 */
export function labelFigure(view, t) {
  if (view.compare) return t.delta ? { amount: t.delta, change: true } : null;
  // "values as z-score" on the card: the cable's z-score, as the switches
  // print theirs -- the furthest out, where several are drawn as one.
  if (view.colour === 'value' && view.scale && view.scale.std === 'values') {
    return t.worst === null || t.worst === undefined ? null : { amount: t.worst, change: false, sigma: true };
  }
  if (view.colour === 'average') {
    // The average over every cable drawn as one, the higher way.
    const ab = t.ab > 1e-12 ? t.vab / t.ab : null;
    const ba = t.ba > 1e-12 ? t.vba / t.ba : null;
    if (ab === null && ba === null) return null;
    return { amount: ab === null ? ba : ba === null ? ab : Math.max(ab, ba), change: false };
  }
  const amount = Math.max(t.ab, t.ba);
  return amount > 0 ? { amount, change: false } : null;
}

/**
 * Where a cable's label goes: the middle of its crossing, or of its longest
 * straight run, with how long that run is -- the room the label has.
 */
function labelSpot(cable, ports, curved) {
  let best = null;
  for (const piece of piecesOf(cable, ports, curved)) {
    // A splice member's own stub, or the marker: the label is the trunk's.
    if (piece.box || piece.member) continue;
    if (piece.pts) {
      const p = piece.pts;
      const len = Math.hypot(p[6] - p[0], p[7] - p[1]);
      const x = (p[0] + 3 * p[2] + 3 * p[4] + p[6]) / 8;
      const y = (p[1] + 3 * p[3] + 3 * p[5] + p[7]) / 8;
      // A crossing is where a cable is most its own: it wins at any length.
      if (!best || !best.curve || len > best.len) best = { x, y, len, curve: true };
      continue;
    }
    if (best && best.curve) continue;
    const dx = Math.abs(piece.x1 - piece.x0);
    const dy = Math.abs(piece.y1 - piece.y0);
    const len = Math.hypot(dx, dy);
    if (!best || len > best.len) {
      best = { x: (piece.x0 + piece.x1) / 2, y: (piece.y0 + piece.y1) / 2, len, curve: false, upright: dy > dx };
    }
  }
  return best;
}

// How far beside its boxes a cable's lanes can reach, for deciding whether
// it is on screen. Lanes sit a few world units out; this is generous.
const CABLE_REACH = 24;

/** True when `el` is `sel`, inside it, or an ancestor standing in for it. */
export function sharesLineage(el, sel) {
  for (let p = el; p; p = p.parent) if (p === sel) return true;
  for (let p = sel; p; p = p.parent) if (p === el) return true;
  return false;
}

/**
 * Every cable in an element's subtree, per net, split into the ones that stay
 * inside it and the ones that leave. Links hang off the leaf devices, so a
 * rack or a room has none of its own and this is the only way to count them.
 */
export function linkSummary(el) {
  const byNet = new Map();
  const seen = new Set();
  const inside = (x) => {
    for (let p = x; p; p = p.parent) if (p === el) return true;
    return false;
  };
  const walk = (node) => {
    for (const link of node.links) {
      if (seen.has(link)) continue;
      seen.add(link);
      let rec = byNet.get(link.net);
      if (!rec) byNet.set(link.net, (rec = { inside: 0, out: 0, gbpsIn: 0, gbpsOut: 0, unknown: 0, speeds: new Set() }));
      const internal = inside(link.a) && inside(link.b);
      if (internal) rec.inside++;
      else rec.out++;
      // What the cables can carry, kept apart the same way: for a rack, its
      // servers' cables against its uplinks is the oversubscription.
      if (!link.gbps) rec.unknown++;
      else {
        rec.speeds.add(link.gbps);
        if (internal) rec.gbpsIn += link.gbps;
        else rec.gbpsOut += link.gbps;
      }
    }
    for (const child of node.children) walk(child);
  };
  walk(el);
  return byNet;
}

/**
 * Every splice in an element's subtree, per net. A splice is a harness, not
 * an element: each member's link carries the splice it runs through, so like
 * the cables themselves they are found by walking down to the leaves.
 */
export function spliceSummary(el) {
  const byNet = new Map();
  const walk = (node) => {
    for (const link of node.links) {
      const sp = link.splice;
      if (!sp) continue;
      let set = byNet.get(sp.net);
      if (!set) byNet.set(sp.net, (set = new Set()));
      set.add(sp);
    }
    for (const child of node.children) walk(child);
  };
  walk(el);
  return byNet;
}

export function countDescendants(el) {
  if (el.descendantCount !== undefined) return el.descendantCount;
  let n = 0;
  for (const child of el.children) n += 1 + countDescendants(child);
  el.descendantCount = n;
  return n;
}

export { THEME };
