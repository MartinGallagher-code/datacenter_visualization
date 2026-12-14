// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Parser for the .dc layout DSL.
//
// The format is indentation-based. Every line is
//
//     <kind> [<id-spec>] [key=value ...] [+tag ...]
//
// where <kind> is any word you like -- `room`, `row`, `rack`, `node` get special
// layout treatment, anything else (`pod`, `cage`, `suite`, ...) is drawn as a
// generic container. Ranges in the id-spec expand, and children of an expanded
// line are created once per expansion, which is what lets an entire datacenter
// fit on one page.
//
// Two directives are not elements:
//
//     net <name> [color=#rrggbb] [label="..."] [style=solid|dashed] [width=1]
//         [gbps=N] [traffic=no]
//     link <net> <selectorA> [<selectorB>] [scope=rack] [mode=star|mesh|chain|ring|pair]
//          [cap=N] [splice=N] [gbps=N] [weight=N]
//
// And the details part, what is unique to one element or one cable, kept out
// of the main lines so they can be written as ranges (DV-015):
//
//     #~detail <path> [key=value ...] [+tag ...]
//     #~cable <net> <path> <path> [key=value ...] [+tag ...]
//
// Each is applied as the file is read, exactly as if it were written on the
// element's own line (or the cable's), so search, filters, link rules and
// results files all see it. They start #~ so a reader that predates them
// skips them as comments: no file that does not use them changes meaning.
//
// Scale notes: a hyperscale campus is a few hundred thousand elements, so the
// element records lean on structural sharing -- inherited attributes live on the
// prototype chain and tag sets are shared between siblings with identical tags.

import { expand, subst } from './expand.js';
import { compileSelector, globToRegExp, hasGlob, selectorIndex } from './select.js';
import { asShape, trayFloor, trayPath } from './trays.js';
import { newStanding, settleMagnetic, standOnTiles } from './stand.js';

// What a link rule takes. `bidir` and `label` were in here and read by
// nothing: cables in this model are undirected -- a pair is deduped by a
// sorted key and drawn as one line, so there is no reverse to wire -- and a
// per-rule label reached every link object and no part of the UI. Both are
// gone rather than left looking like settings.
export const LINK_OPTS = new Set(['scope', 'mode', 'cap', 'splice', 'gbps', 'weight', 'count']);
const LINK_NUMBERS = { cap: [1, 100000000], splice: [2, 1000], count: [1, 1000] };
// What a cable can carry, and its share of the traffic at a fork. Both may be
// fractional: a 100 Mb/s mgmt port is gbps=0.1.
export const GBPS_RANGE = [0.001, 1000000];
const LINK_REALS = { gbps: GBPS_RANGE, weight: [0.01, 1000] };
const DEFAULT_CAP = 2000000;
// Attributes that describe *this* element only and must not cascade to children.
// gbps= on an element is a switch's own forwarding capacity, so a rack's
// would say nothing about its servers.
// A rack's grid= (or front_grid=, the same setting) is where that rack stands, its
// footprint= how much floor it covers, and a room's layout=, tile_start=,
// tile= and floor (extent=, outline=, columns=, doors=, nogo=) how that room
// is drawn, and a cable tray's perimeter= where it runs round the walls
// (DV-032): none of them says anything about what is inside. shift= moves
// what is beneath it, but by adding up every line's (shiftOf), not by being
// passed down: inherited, a row's shift= and its rack's would be one. Nor does cell=,
// the cell an element takes in its parent's grid: inherited, a room's cell=3
// would put every row and rack in it at cell 3 of their own grids.
const NON_INHERITED = new Set([
  'id', 'name', 'at', 'u', 'w', 'cols', 'dir', 'gap', 'label', 'size', 'seq', 'align', 'cables', 'if', 'gbps', 'pps',
  'buffer', 'ports', 'breakout', 'latency', 'stream', 'cpugbps', 'rxcost', 'busy', 'cores', 'addr',
  'layout', 'tile_start', 'grid', 'front_grid', 'cell', 'tile', 'footprint', 'shift',
  'extent', 'outline', 'columns', 'doors', 'nogo', 'perimeter',
]);

const DEFAULT_NET_COLORS = ['#4fa3ff', '#ff9f43', '#4dd4ac', '#c986ff', '#ff6b8b', '#f5d442'];

// Nets start visible up to this many total cables; beyond it they start
// unticked, as a hyperscale floor's first render should be the floor.
const AUTO_SHOW_LINKS = 20000;

const EMPTY_TAGS = new Set();
const NO_LINKS = [];

function tokenize(line) {
  const out = [];
  let cur = '';
  let quote = null;
  let started = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
      else cur += c;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; started = true; continue; }
    if (c === '#' && !started) break;          // whole-line or trailing comment
    if (c === ' ' || c === '\t') {
      if (started) { out.push(cur); cur = ''; started = false; }
      continue;
    }
    cur += c;
    started = true;
  }
  if (started) out.push(cur);
  // A quote left open runs to the end of the line, taking every setting after
  // it into one value: `"label="x" show=yes gbps=400` is a label reading
  // `x show=yes gbps=400`, and no capacity. Say so rather than let it pass.
  out.open = quote;
  return out;
}

/**
 * The option a mistyped word was most likely meant to be -- `gpbs` for
 * `gbps`, `rw` for `row` -- or null when nothing is close. Close is at most
 * two letters' edits, and fewer than half the word.
 */
function nearest(word, options) {
  const w = String(word).toLowerCase();
  let best = null;
  let bestD = Infinity;
  for (const option of options) {
    const o = String(option).toLowerCase();
    const prev = Array.from({ length: o.length + 1 }, (_, j) => j);
    for (let i = 1; i <= w.length; i++) {
      let diag = prev[0];
      prev[0] = i;
      for (let j = 1; j <= o.length; j++) {
        const up = prev[j];
        prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (w[i - 1] === o[j - 1] ? 0 : 1));
        // A swap of two neighbours (gpbs, gbps) is one slip, not two.
        if (i > 1 && j > 1 && w[i - 1] === o[j - 2] && w[i - 2] === o[j - 1]) {
          prev[j] = Math.min(prev[j], diag);
        }
        diag = up;
      }
    }
    const d = prev[o.length];
    if (d < bestD) { bestD = d; best = option; }
  }
  return bestD <= 2 && bestD < Math.max(2, w.length / 2) ? best : null;
}

function indentOf(line) {
  let n = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ' ') n += 1;
    else if (line[i] === '\t') n += 4;
    else break;
  }
  return n;
}

const isAttrToken = (t) => t.startsWith('+') || t.includes('=');

function readAttrs(tokens) {
  const attrs = {};
  const tags = [];
  for (const t of tokens) {
    if (t.startsWith('+')) {
      for (const tag of t.slice(1).split(',')) if (tag) tags.push(tag);
      continue;
    }
    const at = t.indexOf('=');
    if (at > 0) attrs[t.slice(0, at).toLowerCase()] = t.slice(at + 1);
    else tags.push(t);   // bare word in attribute position reads as a tag
  }
  return { attrs, tags };
}

// ---------------------------------------------------------------- syntax tree

// A details line: `#~detail` or `#~cable`, then the rest of the line read the
// way any line is. To every reader before them it is a comment.
export const DETAIL_LINE = /^[ \t]*#~(detail|cable)(?=[ \t]|$)/i;

// A label on the floor (DV-034): `#~label C1..C40 "Cold aisle 3"`, indented
// under the tile room it stands in, or under anything in that room. Unlike a
// details line it has a place in the tree -- the line it is indented under,
// made once per element that line makes -- but it is no element, and to every
// reader before it it is a comment, so no file that does not use it changes.
export const LABEL_LINE = /^[ \t]*#~label(?=[ \t]|$)/i;

// An aisle marked on the floor by hand (DV-056): `#~aisle C1..C40 cold`, its
// tiles and hot or cold. It has its place in the tree as a #~label does --
// indented under the tile room it is in, or under anything in that room --
// and, like one, it is a comment to every reader before it.
export const AISLE_LINE = /^[ \t]*#~aisle(?=[ \t]|$)/i;

function buildSyntaxTree(text, warnings) {
  const root = { kind: '@root', children: [], indent: -1, details: [] };
  const stack = [root];

  text.split(/\r?\n/).forEach((raw, lineNo) => {
    // A details line belongs to no element and takes no place in the tree,
    // the way a comment takes none: it is gathered here, wherever it stands.
    const detail = DETAIL_LINE.exec(raw);
    if (detail) {
      const tokens = tokenize(raw.slice(detail[0].length));
      if (tokens.open) {
        warnings.push(`line ${lineNo + 1}: a ${tokens.open} is never closed, so the rest of the line `
          + `became one value: ${tokens[tokens.length - 1]}`);
      }
      root.details.push({ kind: detail[1].toLowerCase(), tokens, line: lineNo + 1 });
      return;
    }
    // A label on the floor, or an aisle marked on it (DV-056), belongs to the
    // line it is indented under. That is found without popping anything: a
    // comment never closed a block, so the lines after it are read as if it
    // were not there.
    const label = LABEL_LINE.exec(raw);
    const aisle = label ? null : AISLE_LINE.exec(raw);
    if (label || aisle) {
      const tokens = tokenize(raw.slice((label || aisle)[0].length));
      if (tokens.open) {
        warnings.push(`line ${lineNo + 1}: a ${tokens.open} is never closed, so the rest of the line `
          + `became one value: ${tokens[tokens.length - 1]}`);
      }
      const indent = indentOf(raw);
      let at = stack.length - 1;
      while (at > 0 && indent <= stack[at].indent) at--;
      const under = stack[at];
      const list = label ? 'labels' : 'aisles';
      (under[list] || (under[list] = [])).push({ tokens, line: lineNo + 1 });
      return;
    }
    const tokens = tokenize(raw);
    if (!tokens.length) return;
    if (tokens.open) {
      warnings.push(`line ${lineNo + 1}: a ${tokens.open} is never closed, so the rest of the line `
        + `became one value: ${tokens[tokens.length - 1]}`);
    }
    const indent = indentOf(raw);

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1];

    const kind = tokens[0].toLowerCase();
    const rest = tokens.slice(1);
    const idSpec = rest.length && !isAttrToken(rest[0]) ? rest.shift() : null;
    const { attrs, tags } = readAttrs(rest);

    // `rest` is kept verbatim too: link rules are positional and may repeat a
    // key (`role=server role=tor`), which the attribute object cannot hold.
    const node = {
      kind, idSpec, attrs, tags, tokens: rest, children: [], indent, line: lineNo + 1, up: parent,
    };
    parent.children.push(node);
    stack.push(node);

    if (kind === 'link' && !idSpec) warnings.push(`line ${lineNo + 1}: link needs a network name`);
  });

  return root;
}

// --------------------------------------------------------------- materialize

/**
 * The numeric attributes, and what each will accept. A value outside its
 * range, or one that is not a number at all, used to be coerced in silence:
 * `u=abc` left the rack with no U grid, `at=0` and `at=-3` both became U1,
 * and `u=1e9` became 1, because parseInt stops at the `e`.
 */
// The numeric attributes, each with the range it means anything over. A rack
// of 1000U is already absurd; the ceiling is there to catch a typo, not to
// ration anyone. A cell is counted along every line of its parent's grid, so
// a container of a few thousand children has cells in the thousands.
export const NUMBERS = {
  u: [1, 1000], at: [1, 1000], size: [1, 1000], cols: [1, 1000], gap: [0, 1000], w: [1, 1000],
  cell: [1, 100000],
};
// A net's line width is the one number that may be fractional.
const NET_NUMBERS = { width: [0.1, 100], gbps: GBPS_RANGE };
// An element's gbps= -- a switch's forwarding capacity -- may be too.
// pps=: what a switch can forward in packets a second -- a packet-rate
// ceiling of its own, beside its gbps=. On a server, stream= is the most one
// connection carries (one core's worth), cpugbps= what its CPU can send and
// receive together, and rxcost= how much more receiving costs it than
// sending. Not cpu=: layouts already use that to name the part.
const ELEMENT_REALS = { gbps: GBPS_RANGE, pps: [1, 1e13], stream: GBPS_RANGE, cpugbps: GBPS_RANGE, rxcost: [0.1, 10] };
// cores=: how many cores a server gives the network, each carrying one
// connection at its stream=, so cores times stream= is a ceiling of its own.
const ELEMENT_WHOLE = { cores: [1, 100000] };
// A device's datasheet figures that carry a unit, each read by one function
// here so the check and every use agree.
const BYTE_UNITS = {
  b: 1, k: 1e3, kb: 1e3, m: 1e6, mb: 1e6, g: 1e9, gb: 1e9,
  kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3,
};
// Divisors, so 900ns reads as exactly 9e-7 s rather than 900 times 1e-9.
const TIME_UNITS = { ns: 1e9, us: 1e6, 'µs': 1e6, 'μs': 1e6, ms: 1e3, s: 1 };

/** A size in bytes -- `132MB`, `64MiB`, `1.5GB`, a bare number of bytes -- or null. */
export function readBytes(raw) {
  const m = /^\s*([0-9]*\.?[0-9]+(?:e[0-9]+)?)\s*([a-z]*)\s*$/i.exec(String(raw ?? ''));
  if (!m) return null;
  const unit = m[2].toLowerCase();
  const scale = unit ? BYTE_UNITS[unit] : 1;
  const n = Number(m[1]) * scale;
  return scale && Number.isFinite(n) && n > 0 ? n : null;
}

/** A time in seconds -- `900ns`, `0.9us`, `1ms`, a bare number of nanoseconds -- or null. */
export function readDuration(raw) {
  const m = /^\s*([0-9]*\.?[0-9]+(?:e[0-9]+)?)\s*([a-zµμ]*)\s*$/i.exec(String(raw ?? ''));
  if (!m) return null;
  const unit = m[2].toLowerCase();
  const per = unit ? TIME_UNITS[unit] : 1e9;
  const n = Number(m[1]) / per;
  return per && Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * A device's ports -- `32x400,2x10`: so many of each speed, in Gb/s (a
 * trailing G is fine) -- as [{ count, gbps }], or null.
 */
export function readPorts(raw) {
  const out = [];
  for (const part of String(raw ?? '').split(',')) {
    const m = /^\s*(\d+)\s*[x×*]\s*([0-9]*\.?[0-9]+)\s*g?\s*$/i.exec(part);
    if (!m) return null;
    const count = Number(m[1]);
    const gbps = Number(m[2]);
    if (!(count >= 1 && count <= 100000 && gbps > 0 && gbps <= GBPS_RANGE[1])) return null;
    out.push({ count, gbps });
  }
  return out.length ? out : null;
}

/**
 * The most cables of each speed a device's ports break out into, as a
 * datasheet's port table gives them -- `200:64,100:128,50:144` -- as a
 * Map(gbps -> count), or null.
 */
export function readBreakout(raw) {
  const out = new Map();
  for (const part of String(raw ?? '').split(',')) {
    const m = /^\s*([0-9]*\.?[0-9]+)\s*g?\s*:\s*(\d+)\s*$/i.exec(part);
    if (!m) return null;
    const gbps = Number(m[1]);
    const count = Number(m[2]);
    if (!(gbps > 0 && count >= 1)) return null;
    out.set(gbps, count);
  }
  return out.size ? out : null;
}

/**
 * A share of a server's CPU taken by other work -- `20%`, or a bare `20`
 * read as per cent -- as a fraction from 0 up to, not including, 1; or null.
 */
export function readShare(raw) {
  const m = /^\s*([0-9]*\.?[0-9]+)\s*%?\s*$/.exec(String(raw ?? ''));
  if (!m) return null;
  const n = Number(m[1]) / 100;
  return Number.isFinite(n) && n >= 0 && n < 1 ? n : null;
}

// Each of them, with what it says when it cannot be read.
const ELEMENT_UNITS = {
  buffer: [readBytes, 'not a size -- write it as 132MB, 64MiB or a number of bytes'],
  latency: [readDuration, 'not a time -- write it as 900ns, 0.9us or a number of nanoseconds'],
  ports: [readPorts, 'not a list of ports -- write it as 32x400,2x10: so many ports of so many Gb/s'],
  breakout: [readBreakout, 'not a breakout table -- write it as 200:64,100:128: the most ports of each speed'],
  busy: [readShare, 'not a share of the CPU -- write it as 20%: from 0 up to, not including, 100'],
};

function checkUnits(attrs, what, model, line) {
  for (const [key, [read, why]] of Object.entries(ELEMENT_UNITS)) {
    const raw = attrs[key];
    if (raw === undefined || read(raw) !== null) continue;
    warnOnce(model, `unit\u0000${line}\u0000${key}\u0000${raw}`, `line ${line}: ${what}: ${key}=${raw} is ${why} -- ignored`);
  }
}

// Everything a `net` line takes; `on=` is the old spelling of `show=`.
const NET_KEYS = ['label', 'color', 'style', 'width', 'show', 'on', 'gbps', 'traffic', 'bond', 'balance'];
// How a bond shares what it carries: hash keeps each connection on one cable,
// as LACP's layer3+4 policy does; even shares every flow over them all.
const BALANCES = ['hash', 'even'];

/**
 * One reading of a number attribute, so the check and the use cannot drift
 * apart. It was parseInt before, which stops at the first character it does
 * not like: `u=1e9` read as 1, and a validator agreeing with `Number` would
 * have called that fine. Out of range means the fallback, which is what the
 * warning promises.
 */
export function numAttr(raw, fallback, [least, most]) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < least || n > most) return fallback;
  return n;
}

export function intAttr(raw, fallback, range = [1, 1000]) {
  const n = numAttr(raw, null, range);
  return n === null ? fallback : Math.trunc(n);
}

function checkNumbers(attrs, what, model, line, table = NUMBERS, whole = true) {
  for (const [key, [least, most]] of Object.entries(table)) {
    const raw = attrs[key];
    if (raw === undefined) continue;
    const at = `line ${line}: ${what}: ${key}=${raw}`;
    const tag = `num\u0000${line}\u0000${key}\u0000${raw}`;
    const n = Number(raw);
    if (raw === '' || !Number.isFinite(n)) {
      warnOnce(model, tag, `${at} is not a number -- ignored`);
    } else if (n < least || n > most) {
      warnOnce(model, tag, `${at} is outside ${least}..${most} -- ignored`);
    } else if (whole && !Number.isInteger(n)) {
      warnOnce(model, tag, `${at} is not a whole number -- using ${Math.trunc(n)}`);
    }
  }
}

// Canvas ignores a colour it cannot parse and keeps the one set before it, so
// `color=blu` drew the element in the *previous* element's colour and `#fff1`
// in the previous net's. On a floor plan coloured by measurement that is a
// wrong answer, not a cosmetic slip, and nothing on screen says so.
const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FN_COLOR = /^[a-z][a-z-]*\(.*\)$/i;
const NAMED_COLORS = new Set((
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue '
  + 'blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk '
  + 'crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki '
  + 'darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen '
  + 'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue '
  + 'dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite '
  + 'gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki '
  + 'lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan '
  + 'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen '
  + 'lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen '
  + 'magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen '
  + 'mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream '
  + 'mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid '
  + 'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum '
  + 'powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown '
  + 'seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen '
  + 'steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow '
  + 'yellowgreen transparent currentcolor '
  // The CSS system colours. Nobody paints a rack in them, but they are real
  // and refusing a colour that works would be the same fault in reverse.
  + 'canvas canvastext buttonface buttontext linktext visitedtext activetext field fieldtext '
  + 'graytext highlight mark marktext selecteditem'
).split(' '));

export const isColor = (value) => HEX_COLOR.test(value) || FN_COLOR.test(value)
  || NAMED_COLORS.has(String(value).toLowerCase());

function checkColor(attrs, what, model, line) {
  const raw = attrs.color;
  if (raw === undefined || isColor(raw)) return;
  warnOnce(model, `color\u0000${line}\u0000${raw}`,
    `line ${line}: ${what}: color=${raw} is not a colour the browser reads -- ignored`);
  delete attrs.color;
}

// A row lays out along x unless it says y; every other spelling used to mean
// x without a word, so `dir=vertical` read as horizontal.
function checkDir(attrs, what, model, line) {
  const dir = attrs.dir;
  if (dir !== undefined && dir !== 'x' && dir !== 'y') {
    warnOnce(model, `dir\u0000${line}\u0000${dir}`,
      `line ${line}: ${what}: dir=${dir} is neither x nor y -- laid out along x`);
  }
}

// align= places each line of a container's children; anything else would be
// read as left without a word, which is the complaint that started it.
const ALIGNS = new Set(['left', 'center', 'centre', 'right']);
function checkAlign(attrs, what, model, line) {
  const align = attrs.align;
  if (align !== undefined && !ALIGNS.has(align)) {
    warnOnce(model, `align\u0000${line}\u0000${align}`,
      `line ${line}: ${what}: align=${align} is not left, center or right -- laid out from the left`);
  }
}

// spread=yes makes an element as wide as its parent and spaces its children
// across it; spread=no turns that off. It inherits, so a value it does not
// know would otherwise switch off a whole part of the floor without a word.
const SPREADS = new Set(['yes', 'no']);
function checkSpread(attrs, what, model, line) {
  const spread = attrs.spread;
  if (spread !== undefined && !SPREADS.has(String(spread).toLowerCase())) {
    warnOnce(model, `spread\u0000${line}\u0000${spread}`,
      `line ${line}: ${what}: spread=${spread} is not yes or no -- read as no, here and beneath`);
  }
}

// How cables meet an element: at its sides, into lanes beside it (the
// default), or along its length, as a bus.
const CABLES = new Set(['sides', 'bus']);
function checkCables(attrs, what, model, line) {
  const how = attrs.cables;
  if (how !== undefined && !CABLES.has(how)) {
    warnOnce(model, `cables\u0000${line}\u0000${how}`,
      `line ${line}: ${what}: cables=${how} is not sides or bus -- cables meet it at its sides`);
  }
}

// ---------------------------------------------------------------- floor tiles

// A room with layout=tiles stands each rack at its floor tile: grid= on the
// rack's own line, the letters of its row of tiles (along the side) and then
// its number along that row (along the top), as grid=R154. front_grid= is
// another name for it (DV-040). tile_start= on the room line names the
// corner where tile A1 is, so the letters and numbers can run either way.
// tile_row= and tile_col=, the row and the number written apart, were read
// until 3.0.0 (DV-040): a line in a tile room that still gives them is told
// the grid= to write, and they place nothing.
export const OLD_TILE_KEYS = ['tile_row', 'tile_col'];
export const TILE_STARTS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
// As many letters as a row may have (A to Z, AA to ZZ, ... ten of one letter
// is row 260), and the highest tile number. A hall 10,000 tiles across is
// already absurd; the ceilings are there to catch a typo.
export const TILE_ROW_LETTERS = 10;
export const TILE_COL_MAX = 10000;

/**
 * A row of tiles as a number: A to Z are 1 to 26, then AA, BB ... ZZ are 27 to
 * 52, AAA to ZZZ 53 to 78, and so on -- one letter, repeated. Case does not
 * matter. Returns the number, 'range' for more letters than a row may have,
 * or null for anything else (AB, R1, an empty value).
 */
export function tileRowNumber(raw) {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!/^([A-Z])\1*$/.test(s)) return null;
  if (s.length > TILE_ROW_LETTERS) return 'range';
  return (s.length - 1) * 26 + (s.charCodeAt(0) - 64);
}

/** The letters a row number is written with: 1 is A, 27 is AA, 53 is AAA. */
export function tileRowLetters(n) {
  const times = Math.floor((n - 1) / 26) + 1;
  return String.fromCharCode(65 + ((n - 1) % 26)).repeat(times);
}

/** A tile number: a whole number from 1. Returns it, 'range', or null. */
export function tileColNumber(raw) {
  const s = String(raw ?? '').trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= TILE_COL_MAX ? n : 'range';
}

/**
 * A floor tile written as one value: grid=R154 is row R of the tiles, tile
 * 154 along it. The letters at the front are the row of tiles and the number
 * after them the tile along it; a - or _ between the two is read too, as
 * exports often write one. Returns the two parts as written, { row, col },
 * for tileRowNumber and tileColNumber to read, or null when the value is not
 * letters and then a number.
 */
export function tileGrid(raw) {
  const m = /^\s*([A-Za-z]+)[-_]?(\d+)\s*$/.exec(String(raw ?? ''));
  return m ? { row: m[1], col: m[2] } : null;
}

/** Which tile a grid= value names, as a string two values naming one tile share (r154, R-154, R0154), or the value itself when it names none. */
function tileIdentity(raw) {
  const g = tileGrid(raw);
  const row = g ? tileRowNumber(g.row) : null;
  const col = g ? tileColNumber(g.col) : null;
  return typeof row === 'number' && typeof col === 'number' ? `${row}:${col}` : String(raw ?? '').trim().toUpperCase();
}

// The real size of a floor tile -- tile= on a layout=tiles room line -- and
// of a rack's footprint -- footprint= on a rack's line in one: a number and
// its unit. A tile is 600 mm, the standard raised-floor tile, unless its room
// says otherwise; only a room that says puts a scale bar under its plan view.
export const LENGTH_UNITS = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 };
export const TILE_MM = 600;
// A tile from 10 cm to 3 m. Outside that it is a typo, never a floor.
export const TILE_MM_RANGE = [100, 3000];
// The most tiles a footprint covers each way, and the least a real size may
// be: a rack 50 tiles long is already absurd, and one under 100 mm a slip.
export const FOOTPRINT_TILES = 50;
export const FOOTPRINT_MM_LEAST = 100;
// How far a real size may run over a whole number of tiles and still count
// as that many: a 24-inch rack (609.6 mm) stands on one 600 mm tile, not two.
export const FOOTPRINT_SLACK = 0.05;

/** A length with its unit -- 600mm, 60cm, 0.6m, 24in, 2ft -- in mm, or null. */
export function readLength(raw) {
  const m = /^\s*([0-9]*\.?[0-9]+)\s*([a-z]+)\s*$/i.exec(String(raw ?? ''));
  if (!m) return null;
  const per = LENGTH_UNITS[m[2].toLowerCase()];
  const n = Number(m[1]) * per;
  return per && Number.isFinite(n) ? n : null;
}

/**
 * A rack's footprint, wide and then deep: in tiles -- 1x2, or 2.25x1, which
 * is part of a tile (DV-040) -- or in real units -- 600x1200mm, where a unit
 * written on one side only is the other's too. Which way each runs on the
 * floor is readSpan's to say. Returns { w, d, mm }, with mm true when the two
 * are lengths in mm and false when they are counts of tiles; or null when it
 * is neither.
 */
export function readFootprint(raw) {
  const m = /^\s*([0-9]*\.?[0-9]+)\s*([a-z]*)\s*[x×*]\s*([0-9]*\.?[0-9]+)\s*([a-z]*)\s*$/i.exec(String(raw ?? ''));
  if (!m) return null;
  const a = m[2].toLowerCase();
  const b = m[4].toLowerCase();
  if (!a && !b) return { w: Number(m[1]), d: Number(m[3]), mm: false };
  const across = LENGTH_UNITS[a || b];
  const deep = LENGTH_UNITS[b || a];
  if (!across || !deep) return null;
  return { w: Number(m[1]) * across, d: Number(m[3]) * deep, mm: true };
}

// Which way a rack's front is (DV-023): facing= on the rack, or on a row (or
// any container) for every rack beneath it that does not say. The compass is
// the page's -- north is the top of the plan view as drawn, whatever corner
// tile_start= puts tile A1 in -- so up, down, right and left read as north,
// south, east and west. It inherits, so a value it cannot read is reported on
// its line and passed over: what is beneath faces as if it were not written.
export const FACINGS = ['north', 'south', 'east', 'west'];
const FACING_WORDS = new Map([
  ['north', 'north'], ['south', 'south'], ['east', 'east'], ['west', 'west'],
  ['up', 'north'], ['down', 'south'], ['right', 'east'], ['left', 'west'],
]);

/** A facing= value as the side of the page a rack's front is on -- north, south, east or west -- or null. */
export function facingSide(raw) {
  return FACING_WORDS.get(String(raw ?? '').trim().toLowerCase()) || null;
}

/**
 * Which way an element faces, and what says so: its own facing=, or the
 * nearest one above it that can be read. Returns { side, from }, or null
 * when nothing above it says.
 */
export function facingOf(el) {
  for (let p = el; p; p = p.parent) {
    const raw = p.attrs ? p.attrs.facing : undefined;
    if (raw === undefined) continue;
    const side = facingSide(raw);
    if (side) return { side, from: p };
  }
  return null;
}

function checkFacing(attrs, what, model, line) {
  const raw = attrs.facing;
  if (raw !== undefined && !facingSide(raw)) {
    warnOnce(model, `facing\u0000${line}\u0000${raw}`, `line ${line}: ${what}: facing=${raw} is not north, south, `
      + 'east or west (or up, down, right or left on the page) -- ignored, as if it were not written');
  }
}

// Where a footprint stands (DV-033). A rack's footprint= is its own line's,
// or else the nearest line's above it that says one: a row's, a room's, any
// line's, the way facing= is found, so a row of racks all the same size says
// it once. A device on the floor takes only its own. Without facing=, the
// tile a line gives is the footprint's corner nearest tile A1, and the
// footprint runs on from it along the numbers and the letters (DV-022). With
// facing=, it is the rack's front-left tile, seen looking at its face --
// NetBox's tile -- and the footprint runs back from it and on to the rack's
// right; anchor= names another corner (DV-040, below). One smaller than the
// tiles it covers (a real size, or part of a tile) is drawn with its back on
// the far edge of them and its left side on the tile's own left edge, so what
// it leaves of a tile is at its front and its right -- unless flush= says
// otherwise (DV-038, below).
//
// footprint=WxD is the rack's width and then its depth, seen from its face
// (DV-040): for a rack facing north or south W runs along the tile numbers
// and D along the row letters, and for one facing east or west the other way
// round. A rack that does not face, and a device on the floor, read it as
// they always did: along the numbers, then along the letters.

/** The line a rack takes its footprint= from: its own, or the nearest above it that has one; null when none. */
export function footprintFrom(el) {
  for (let p = el; p; p = p.parent) {
    if (p.attrs && p.attrs.footprint !== undefined) return p;
    if (el.kind !== 'rack') break;
  }
  return null;
}

/**
 * The tiles a footprint `cols` tiles along the numbers and `rows` along the
 * letters covers from the tile its line gives, `row` and `col`, as the lowest
 * and highest of each: { r0, c0, r1, c1 }. `facing` is the side its front is
 * on (north, south, east or west), or null; `flipX` and `flipY` are how
 * tile_start= runs the numbers and the letters on the page.
 */
export function coverFrom(row, col, rows, cols, facing, flipX, flipY) {
  // Where the footprint lies from the tile, on the page: how many tiles to
  // its left (ax, as a negative) and above it (ay) it starts.
  let ax;
  let ay;
  if (facing === 'south') [ax, ay] = [0, 1 - rows];               // the tile is its bottom left
  else if (facing === 'north') [ax, ay] = [1 - cols, 0];          // its top right
  else if (facing === 'east') [ax, ay] = [1 - cols, 1 - rows];     // its bottom right
  else if (facing === 'west') [ax, ay] = [0, 0];                   // its top left
  else [ax, ay] = [flipX ? 1 - cols : 0, flipY ? 1 - rows : 0];   // its corner nearest A1
  const sx = flipX ? -1 : 1;
  const sy = flipY ? -1 : 1;
  const ca = col + sx * ax;
  const cb = col + sx * (ax + cols - 1);
  const ra = row + sy * ay;
  const rb = row + sy * (ay + rows - 1);
  return { r0: Math.min(ra, rb), c0: Math.min(ca, cb), r1: Math.max(ra, rb), c1: Math.max(ca, cb) };
}

/**
 * Which edges of the tiles it covers a footprint smaller than them is drawn
 * against, on the page: { right, bottom }, each false for the left or top
 * edge. Facing, its back and its left side seen from its face, or the end and
 * the side `flush` names instead ({ side, depth }, as flushFrom gives it,
 * DV-038); otherwise the corner nearest tile A1, whatever `flush` says.
 */
export function flushOf(facing, flipX, flipY, flush = null) {
  const right = !!flush && flush.side === 'right';   // its right side, not its left
  const front = !!flush && flush.depth === 'front';  // its front, not its back
  // Each comment is where a facing rack stands without flush=: right takes it
  // to the other edge across its face, front to the other edge along it.
  if (facing === 'south') return { right, bottom: front };              // back up the page, left side on the left
  if (facing === 'north') return { right: !right, bottom: !front };     // back down the page, left side on the right
  if (facing === 'east') return { right: front, bottom: !right };       // back on the left, left side at the bottom
  if (facing === 'west') return { right: !front, bottom: right };       // back on the right, left side at the top
  return { right: !!flipX, bottom: !!flipY };
}

// Where a rack smaller than its tiles stands in them (DV-038): flush= on the
// rack, or on a row, a room or any line above it, says which of its sides
// and which of its ends, seen from its face, stand on the edges of its tiles:
// left or right, front or back, or one of each, as flush=front-right. Each
// half is found on its own, the way facing= is -- the rack's own line, then
// the nearest above it that names one -- so a row's flush=right keeps the
// front or back its room says. Without it a rack stands on its back and its
// left side, as DV-033 drew it. It needs facing=: left and front mean nothing
// with no face to see them from, so a rack that does not face stands at the
// corner nearest A1 whatever flush= says, and that is reported. The tiles a
// rack covers are the same either way; only where it stands in them moves.
//
// The side may also be magnetic (DV-041): the rack moves along its sides
// towards the racks beside it -- against the one there is, centred between
// two, centred in its tiles with none (stand.js). Only the sides: written
// where front or back would go -- beside left or right, or twice -- it is
// reported and passed over, and the rest of the value is used.
export const FLUSH_SIDES = ['left', 'right'];
export const FLUSH_DEPTHS = ['front', 'back'];
export const FLUSH_MAGNETIC = 'magnetic';

/**
 * A flush= value as { side, depth }: `side` left, right, magnetic or null,
 * `depth` front, back or null, at least one of them given. One word of each
 * at most, with - or , between them, in either order. A magnetic beside left
 * or right, or a second one, is one meant for the front or back, which it
 * cannot be: the value is read without it, and has misplaced: true. Null for
 * anything else.
 */
export function readFlush(raw) {
  let side = null;
  let depth = null;
  let misplaced = false;
  for (const word of String(raw ?? '').trim().toLowerCase().split(/\s*[-,]\s*/)) {
    const sideWord = FLUSH_SIDES.includes(word) || word === FLUSH_MAGNETIC;
    if (sideWord && !side) side = word;
    else if (sideWord && !misplaced && (word === FLUSH_MAGNETIC || side === FLUSH_MAGNETIC)) {
      if (word !== FLUSH_MAGNETIC) side = word;
      misplaced = true;
    } else if (FLUSH_DEPTHS.includes(word) && !depth) depth = word;
    else return null;
  }
  return misplaced ? { side, depth, misplaced } : { side, depth };
}

/**
 * Where a rack stands in its tiles, and what says so: { side, sideFrom,
 * depth, depthFrom }, each half from the nearest line, its own first, whose
 * flush= names one -- null for a half none does. Null when no line says.
 */
export function flushFrom(el) {
  let side = null;
  let sideFrom = null;
  let depth = null;
  let depthFrom = null;
  for (let p = el; p && !(side && depth); p = p.parent) {
    const f = p.attrs && p.attrs.flush !== undefined ? readFlush(p.attrs.flush) : null;
    if (!f) continue;
    if (f.side && !side) [side, sideFrom] = [f.side, p];
    if (f.depth && !depth) [depth, depthFrom] = [f.depth, p];
  }
  return side || depth ? { side, sideFrom, depth, depthFrom } : null;
}

function checkFlush(attrs, what, model, line) {
  const raw = attrs.flush;
  if (raw === undefined) return;
  const f = readFlush(raw);
  if (!f) {
    warnOnce(model, `flush\u0000${line}\u0000${raw}`, `line ${line}: ${what}: flush=${raw} is not left, right, magnetic, front or back, `
      + 'or one of left, right and magnetic with one of front and back, as flush=front-right -- ignored, as if it were not written');
  } else if (f.misplaced) {
    const used = f.depth ? `${f.side} and ${f.depth} are` : `${f.side} is`;
    warnOnce(model, `flush\u0000${line}\u0000${raw}`, `line ${line}: ${what}: flush=${raw}: magnetic goes with a rack's sides only, `
      + `and ${f.side} already names them, so it cannot be its front or back -- ignored: ${used} used`);
  }
}

// Which corner of a rack the tile its line gives is (DV-040): anchor= on the
// rack, or on a row, a room or any line above it -- the rack's own line,
// then the nearest above it that can be read, the way facing= is found. It is
// a corner of the rack's footprint, seen looking at its face, so facing=
// turns it: front-left, the default, is NetBox's tile (DV-033), and
// front-right, back-left and back-right are the other three. The rack covers
// exactly the tiles it would written with its front-left tile and no anchor=,
// and stands on that front-left tile (el.tile), which is what the front view,
// the aisles and Export plan read. Without facing= the corners mean nothing:
// the tile is the corner nearest tile A1 whatever anchor= says, and that is
// reported, once, on the line that gave it. A device on the floor has no face.
export const ANCHORS = ['front-left', 'front-right', 'back-left', 'back-right'];

/**
 * An anchor= value as { depth, side }: front or back, and left or right --
 * one of each, with -, / or , between them, either first, in any case. Null
 * for anything else.
 */
export function readAnchor(raw) {
  const words = String(raw ?? '').trim().toLowerCase().split(/\s*[-/,]\s*/);
  if (words.length !== 2) return null;
  let side = null;
  let depth = null;
  for (const word of words) {
    if (FLUSH_SIDES.includes(word) && !side) side = word;
    else if (FLUSH_DEPTHS.includes(word) && !depth) depth = word;
    else return null;
  }
  return side && depth ? { depth, side } : null;
}

/** An anchor as anchor= writes it: front-left. */
export const anchorText = ({ depth, side }) => `${depth}-${side}`;

/**
 * Which corner of a rack its tile is, and what says so: { depth, side, from },
 * from the rack's own anchor= or the nearest above it that can be read; null
 * when none says (it is then the front-left).
 */
export function anchorFrom(el) {
  for (let p = el; p; p = p.parent) {
    const raw = p.attrs ? p.attrs.anchor : undefined;
    if (raw === undefined) continue;
    const a = readAnchor(raw);
    if (a) return { ...a, from: p };
  }
  return null;
}

function checkAnchor(attrs, what, model, line) {
  const raw = attrs.anchor;
  if (raw !== undefined && !readAnchor(raw)) {
    warnOnce(model, `anchor\u0000${line}\u0000${raw}`, `line ${line}: ${what}: anchor=${raw} is not ${ANCHORS.slice(0, -1).join(', ')} or ${ANCHORS[ANCHORS.length - 1]} `
      + '(the corner of the rack its tile is, seen from its face) -- ignored, as if it were not written');
  }
}

/**
 * The front-left tile of a rack whose `anchor` corner is on tile `row`,
 * `col`: `rows` tiles along the letters and `cols` along the numbers,
 * facing `facing` on a page tile_start= runs as `flipX` and `flipY`. From
 * the corner it names it steps back across the rack's face to its left for
 * a right corner, and along its depth to its front for a back one. The tile
 * itself with no facing or no anchor.
 */
export function frontLeftOf(row, col, rows, cols, facing, anchor, flipX, flipY) {
  if (!anchor || !FACINGS.includes(facing)) return { row, col };
  const ns = facing === 'north' || facing === 'south';
  const wide = ns ? cols : rows;    // tiles across its face
  const deep = ns ? rows : cols;    // tiles from its front to its back
  // One step towards its front, and one towards its left, on the page: east
  // and south are positive, whatever corner tile A1 is in.
  const FRONT = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };
  const LEFT = { south: [-1, 0], north: [1, 0], east: [0, 1], west: [0, -1] };
  const back = anchor.depth === 'back' ? deep - 1 : 0;
  const right = anchor.side === 'right' ? wide - 1 : 0;
  const dx = FRONT[facing][0] * back + LEFT[facing][0] * right;
  const dy = FRONT[facing][1] * back + LEFT[facing][1] * right;
  return { row: row + (flipY ? -dy : dy), col: col + (flipX ? -dx : dx) };
}

// Moving what stands on the floor (DV-027): shift= on a tile room's line, on
// any container in it, or on the line of a rack or a device on the floor
// moves everything beneath it that stands on a tile, by whole tiles: for an
// inventory whose tiles are off by a whole tile or more. (NetBox's front-left
// tile needs none since DV-033: a rack that says which way it faces stands
// its footprint there itself.) The directions are facing='s, on the
// page as it is drawn, so tile_start= turns them as it turns facing=. Shifts
// add up, from a rack's own line to its room's, so shift= is not inherited as
// an ordinary attribute is: the lines that say so are found by shiftOf.

/**
 * A shift= value as how far it moves things on the page: { east, south },
 * in tiles, either of which may be negative (west, north). It is a direction
 * -- one tile -- or a direction, a colon and a number of tiles, and several
 * with commas between add up: north, west:2, north,west:2. Returns null for
 * anything else.
 */
export function readShift(raw) {
  let east = 0;
  let south = 0;
  for (const part of String(raw ?? '').split(',')) {
    const m = /^\s*([a-z]+)\s*(?::\s*(\d+))?\s*$/i.exec(part);
    const side = m ? facingSide(m[1]) : null;
    if (!side) return null;
    const n = m[2] === undefined ? 1 : Number(m[2]);
    if (n < 1 || n > TILE_COL_MAX) return null;
    if (side === 'north') south -= n;
    else if (side === 'south') south += n;
    else if (side === 'east') east += n;
    else east -= n;
  }
  return { east, south };
}

/** A shift as words: "1 tile west", "2 tiles north and 1 tile east", or "nowhere". */
export function shiftText({ east, south }) {
  const tiles = (n, way) => `${n} tile${n === 1 ? '' : 's'} ${way}`;
  const parts = [];
  if (south) parts.push(tiles(Math.abs(south), south < 0 ? 'north' : 'south'));
  if (east) parts.push(tiles(Math.abs(east), east < 0 ? 'west' : 'east'));
  return parts.join(' and ') || 'nowhere';
}

/**
 * How far an element on a tile room's floor is moved: the shift= on its own
 * line and on every line above it, up to its room's line, added up. Returns
 * { east, south, from }, from being the lines that said so, nearest first,
 * or null when none did. A value that cannot be read moves nothing (its line
 * has reported it).
 */
export function shiftOf(el) {
  let east = 0;
  let south = 0;
  const from = [];
  for (let p = el; p; p = p.parent) {
    const s = p.attrs && p.attrs.shift !== undefined ? readShift(p.attrs.shift) : null;
    if (s) {
      east += s.east;
      south += s.south;
      from.push(p);
    }
    if (p.kind === 'room') break;
  }
  return from.length ? { east, south, from } : null;
}

/**
 * Checks shift= on a line inside a tile room: a value that cannot be read, or
 * one on a line inside a rack -- the rack stands on the floor for everything
 * in it -- is reported and moves nothing. Outside a tile room shift= is a
 * note, as footprint= and tile= are there, and nothing is said about it.
 */
function checkShift(el, attrs, what, model, line) {
  const raw = attrs.shift;
  if (raw === undefined) return;
  let room = null;
  let inRack = null;
  for (let p = el; p; p = p.parent) {
    if (p !== el && p.kind === 'rack' && !inRack) inRack = p;
    if (p.kind === 'room') { room = p; break; }
  }
  if (!room || !room.tiles) return;
  if (!readShift(raw)) {
    warnOnce(model, `shift\u0000${line}\u0000${raw}`, `line ${line}: ${what}: shift=${raw} is not a direction -- write north, `
      + 'south, east or west (or up, down, right or left on the page), with :N for more than one tile, and commas '
      + 'between several, as shift=north or shift=west:2,north -- ignored, as if it were not written');
  } else if (inRack) {
    warnOnce(model, `shift\u0000${line}`, `line ${line}: ${what}: shift= moves what stands on the floor, and this `
      + `${el.kind} is in rack "${inRack.id}", which stands on the floor for it -- ignored; it goes on the rack's line, or its row's`);
  }
}

// The floor of a tile room itself (DV-024), on its line: how big it is --
// extent=, one rectangle of tiles -- its shape where that is not a rectangle
// -- outline=, the rectangles it is made of -- and what is on it that is not
// a rack: the building's columns, its doors, and the tiles kept clear
// (nogo=). Each takes tiles as grid= writes one, a range of them as its two
// corners (A1..Z40, or A1:Z40), and several with commas between.
export const FLOOR_KEYS = ['extent', 'outline', 'columns', 'doors', 'nogo'];
// The three that mark tiles of the floor, and what a rack on one is told.
const FLOOR_MARKS = { columns: 'where columns= puts a column', nogo: 'which nogo= keeps clear', doors: 'where doors= puts a door' };

/** A tile as the floor's messages name it: C5. */
const tileName = (row, col) => `${tileRowLetters(row)}${col}`;

/**
 * One tile -- C5 -- or a rectangle of them from one corner to the other --
 * A1..Z40, or A1:Z40, either corner first -- as { r0, c0, r1, c1 }, the rows
 * and tile numbers it runs between, lowest first. Returns 'range' for a tile
 * outside those a room can have (more than ten letters, or a number outside
 * 1..10000), or null for anything that is not one tile or two.
 */
export function readTileArea(raw) {
  const parts = String(raw ?? '').split(/\.\.|:/);
  if (parts.length > 2) return null;
  const tiles = [];
  for (const part of parts) {
    const g = tileGrid(part);
    if (!g) return null;
    const row = tileRowNumber(g.row);
    const col = tileColNumber(g.col);
    if (row === null || col === null) return null;
    if (row === 'range' || col === 'range') return 'range';
    tiles.push({ row, col });
  }
  const [a, b = a] = tiles;
  return { r0: Math.min(a.row, b.row), c0: Math.min(a.col, b.col), r1: Math.max(a.row, b.row), c1: Math.max(a.col, b.col) };
}

/** The part of two areas both cover, or null. */
function areaOverlap(a, b) {
  const r0 = Math.max(a.r0, b.r0);
  const r1 = Math.min(a.r1, b.r1);
  const c0 = Math.max(a.c0, b.c0);
  const c1 = Math.min(a.c1, b.c1);
  return r0 <= r1 && c0 <= c1 ? { r0, c0, r1, c1 } : null;
}

/** The first of some areas' tiles -- lowest row, then lowest number -- or null when there are none. */
function firstTile(areas) {
  let first = null;
  for (const a of areas) if (a && (!first || a.r0 < first.row || (a.r0 === first.row && a.c0 < first.col))) first = { row: a.r0, col: a.c0 };
  return first;
}

/**
 * The first tile of `area` -- lowest row, then lowest number -- that none of
 * `shape`'s areas covers, or null when they cover all of it. It cuts whole
 * rectangles, never counts tiles, so a hall of a million tiles costs what one
 * of four does.
 */
export function tileOutside(area, shape) {
  let left = [area];
  for (const s of shape) {
    const next = [];
    for (const a of left) {
      const o = areaOverlap(a, s);
      if (!o) {
        next.push(a);
        continue;
      }
      // What is left of it around the overlap: above, below, then either side.
      if (a.r0 < o.r0) next.push({ r0: a.r0, c0: a.c0, r1: o.r0 - 1, c1: a.c1 });
      if (o.r1 < a.r1) next.push({ r0: o.r1 + 1, c0: a.c0, r1: a.r1, c1: a.c1 });
      if (a.c0 < o.c0) next.push({ r0: o.r0, c0: a.c0, r1: o.r1, c1: o.c0 - 1 });
      if (o.c1 < a.c1) next.push({ r0: o.r0, c0: o.c1 + 1, r1: o.r1, c1: a.c1 });
    }
    left = next;
    if (!left.length) return null;
  }
  return firstTile(left);
}

/**
 * Reads what a layout=tiles room line says about its floor (DV-024), as
 * { extent, outline, columns, doors, nogo, shape }: the extent one area or
 * null, the rest lists of areas, each with the text it was written as, and
 * shape the floor the room is -- its outline, or its extent, or null when it
 * says neither. Null when the line says nothing about its floor, so a room
 * that does not is laid out exactly as before. What cannot be read is
 * reported and left out.
 */
function readFloor(attrs, what, model, line) {
  if (!FLOOR_KEYS.some((key) => attrs[key] !== undefined)) return null;
  const floor = { extent: null, outline: [], columns: [], doors: [], nogo: [], shape: null };
  const how = 'write a tile as C5, or a range of tiles as its two corners, A1..Z40';
  for (const key of FLOOR_KEYS) {
    const raw = attrs[key];
    if (raw === undefined) continue;
    const items = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
    const ignored = key === 'extent' ? 'ignored, so the room is as big as what stands in it'
      : key === 'outline' ? 'left out of the outline' : 'left out';
    const tag = (item) => `floor\u0000${line}\u0000${key}\u0000${item}`;
    if (!items.length) {
      warnOnce(model, tag(''), `line ${line}: ${what}: ${key}= names no tile -- ${how}; ignored`);
      continue;
    }
    if (key === 'extent' && items.length > 1) {
      warnOnce(model, tag(raw), `line ${line}: ${what}: extent=${raw} is more than one rectangle of tiles -- write a floor `
        + `that is not one rectangle as outline=, such as outline=A1..Z20,A21..M40; ${ignored}`);
      continue;
    }
    const said = (item) => (items.length > 1 ? `${item} in ${key}=${raw}` : `${key}=${raw}`);
    for (const item of items) {
      const area = readTileArea(item);
      if (area === null) {
        warnOnce(model, tag(item), `line ${line}: ${what}: ${said(item)} is not a tile or a range of tiles -- ${how}; ${ignored}`);
      } else if (area === 'range') {
        warnOnce(model, tag(item), `line ${line}: ${what}: ${said(item)} is outside the tiles a room can have `
          + `(A1 to ${tileName(TILE_ROW_LETTERS * 26, TILE_COL_MAX)}) -- ${ignored}`);
      } else {
        area.text = item;
        area.said = said(item);
        if (key === 'extent') floor.extent = area;
        else floor[key].push(area);
      }
    }
  }
  floor.shape = floor.outline.length ? floor.outline : floor.extent ? [floor.extent] : null;
  // An outline past the extent: the room is drawn as big as both, which is
  // seldom what either meant.
  if (floor.extent && floor.outline.length) {
    for (const a of floor.outline) {
      const t = tileOutside(a, [floor.extent]);
      if (t) {
        warnOnce(model, `floorx\u0000${line}\u0000${a.text}`, `line ${line}: ${what}: ${a.said} reaches past `
          + `extent=${floor.extent.text}, to tile ${tileName(t.row, t.col)} -- the room is drawn as big as both`);
      }
    }
  }
  // A column, door or tile kept clear off the floor the room says it is.
  if (floor.shape) {
    const edge = floor.outline.length ? 'outline' : 'extent';
    for (const key of Object.keys(FLOOR_MARKS)) {
      for (const a of floor[key]) {
        const t = tileOutside(a, floor.shape);
        if (!t) continue;
        const where = a.r0 === a.r1 && a.c0 === a.c1 ? `is outside the room's ${edge}`
          : `reaches outside the room's ${edge}, at tile ${tileName(t.row, t.col)}`;
        warnOnce(model, `floorx\u0000${line}\u0000${key}\u0000${a.text}`, `line ${line}: ${what}: ${a.said} ${where} -- drawn there all the same`);
      }
    }
  }
  return floor;
}

/**
 * What a rack or a device standing on `area` stands where it should not:
 * off the room's floor, or on a column, a tile kept clear or a door (DV-024).
 * Reported once, the first such tile, and drawn there all the same: the
 * file says it is there.
 */
function checkFloor(el, area, own, floor, where, model, line) {
  let found = null;
  if (floor.shape) {
    const t = tileOutside(area, floor.shape);
    if (t) found = [t, `which is outside its ${floor.outline.length ? 'outline' : 'extent'}`];
  }
  for (const key of Object.keys(FLOOR_MARKS)) {
    if (found) break;
    const t = firstTile(floor[key].map((a) => areaOverlap(area, a)));
    if (t) found = [t, FLOOR_MARKS[key]];
  }
  if (!found) return;
  const [t, why] = found;
  const mine = t.row === own.row && t.col === own.col ? 'is on' : 'covers';
  warnOnce(model, `tfloor\u0000${line}\u0000${t.row}\u0000${t.col}`, `line ${line}: ${el.kind} "${el.id}" ${mine} tile `
    + `${tileName(t.row, t.col)} in ${where}, ${why} -- drawn there all the same`);
}

// ------------------------------------------------------------------- labels

/**
 * An element's own label (DV-034): label="Customer X" on its line, or on its
 * details line, drawn after its name wherever the name is. It is this
 * element's only (NON_INHERITED), so a room's label is not every rack's.
 */
function readLabel(el, attrs, what, model, line) {
  if (attrs.label === undefined) return;
  const text = String(attrs.label).trim();
  if (!text) {
    warnOnce(model, `label\u0000${line}`, `line ${line}: ${what}: label= is empty -- write its text, `
      + 'as label="Customer X"; no label is drawn');
    return;
  }
  el.label = text;
}

/**
 * A label on the floor (DV-034), from a `#~label TILES text` line indented
 * under `el`: kept on the tile room `el` is, or is in, as the area of tiles
 * it stands over and its text. It takes no tile, so whatever stands there
 * still does. What cannot be drawn -- no tiles, no text, tiles that cannot be
 * read or that are off the room's floor, or no tile room to stand in -- is one
 * warning on its line, whichever of a range's rooms it was found in, and is
 * left out.
 */
function placeGridLabel(el, { tokens, line }, model) {
  const ctx = { ...contextFor(el), id: el.id, kind: el.kind };
  const [rawAt = '', ...words] = tokens;
  const at = subst(rawAt, ctx);
  const text = subst(words.join(' '), ctx).trim();
  noteUnresolved(at, '#~label', ctx, model, line);
  noteUnresolved(text, '#~label', ctx, model, line);
  const said = at ? `#~label ${at}` : '#~label';
  const warn = (why) => warnOnce(model, `glabel\u0000${line}`, `line ${line}: ${said}: ${why}; left out`);
  const how = 'write a tile as C5, or a range of tiles as its two corners, A1..Z40';
  if (!at) return warn(`names no tile -- write the tile or range it stands over, then its text: #~label C1..C40 "Cold aisle 3"`);
  let room = null;
  for (let p = el; p; p = p.parent) if (p.tiles) { room = p; break; }
  if (!room) return warn(`a label on the floor stands in a room with layout=tiles, and ${el.kind} "${el.id}" is in none`);
  if (at.includes(',')) return warn(`${at} is more than one place -- give each its own #~label line`);
  const area = readTileArea(at);
  if (area === null) return warn(`${at} is not a tile or a range of tiles -- ${how}`);
  if (area === 'range') return warn(`${at} is outside the tiles a room can have (A1 to ${tileName(TILE_ROW_LETTERS * 26, TILE_COL_MAX)})`);
  if (!text) return warn(`has no text -- write it after the tiles: #~label ${at} "Cold aisle 3"`);
  const floor = room.tiles.floor;
  if (floor && floor.shape) {
    const t = tileOutside(area, floor.shape);
    if (t) {
      const edge = floor.outline.length ? 'outline' : 'extent';
      return warn(area.r0 === area.r1 && area.c0 === area.c1 ? `it is outside the room's ${edge}`
        : `it reaches outside the room's ${edge}, at tile ${tileName(t.row, t.col)}`);
    }
  }
  room.tiles.labels.push({ ...area, text, at, line });
  return undefined;
}

/** The two things a #~aisle line can call an aisle (DV-056). */
export const AISLE_KINDS = ['hot', 'cold'];

/**
 * An aisle marked on the floor by hand (DV-056), from a `#~aisle TILES KIND`
 * line indented under `el`: kept on the tile room `el` is, or is in, as the
 * area of tiles it covers and its kind, hot or cold. The tiles and the kind
 * may come in either order, and the kind in any case. Nothing about it is
 * worked out from the racks: it is hot or cold because the line says so, and
 * it takes no tile, so whatever stands there still does. What cannot be
 * drawn -- no tiles, no kind, tiles that cannot be read or that are off the
 * room's floor, tiles an aisle of the other kind has already marked, or no
 * tile room to be in -- is one warning on its line, whichever of a range's
 * rooms it was found in, and is left out. Words after the tiles and the kind
 * are said once and not read; the aisle is still drawn.
 */
function placeGridAisle(el, { tokens, line }, model) {
  const ctx = { ...contextFor(el), id: el.id, kind: el.kind };
  const words = tokens.map((t) => subst(t, ctx).trim()).filter(Boolean);
  for (const w of words) noteUnresolved(w, '#~aisle', ctx, model, line);
  const k = words.findIndex((w) => AISLE_KINDS.includes(w.toLowerCase()));
  const kind = k >= 0 ? words[k].toLowerCase() : null;
  const [at = '', ...extra] = words.filter((_, i) => i !== k);
  const said = at ? `#~aisle ${at}` : '#~aisle';
  const warn = (why) => warnOnce(model, `gaisle\u0000${line}`, `line ${line}: ${said}: ${why}; left out`);
  const how = 'write a tile as C5, or a range of tiles as its two corners, A1..Z40';
  if (!at) return warn('names no tile -- write the tiles it covers, then hot or cold: #~aisle C1..C40 cold');
  let room = null;
  for (let p = el; p; p = p.parent) if (p.tiles) { room = p; break; }
  if (!room) return warn(`an aisle on the floor is in a room with layout=tiles, and ${el.kind} "${el.id}" is in none`);
  if (at.includes(',')) return warn(`${at} is more than one place -- give each its own #~aisle line`);
  const area = readTileArea(at);
  if (area === null) return warn(`${at} is not a tile or a range of tiles -- ${how}`);
  if (area === 'range') return warn(`${at} is outside the tiles a room can have (A1 to ${tileName(TILE_ROW_LETTERS * 26, TILE_COL_MAX)})`);
  if (!kind) {
    return warn(extra.length ? `${extra[0]} is not hot or cold -- an aisle is one or the other: #~aisle ${at} cold`
      : `says neither hot nor cold -- write which after the tiles: #~aisle ${at} cold`);
  }
  const floor = room.tiles.floor;
  if (floor && floor.shape) {
    const t = tileOutside(area, floor.shape);
    if (t) {
      const edge = floor.outline.length ? 'outline' : 'extent';
      return warn(area.r0 === area.r1 && area.c0 === area.c1 ? `it is outside the room's ${edge}`
        : `it reaches outside the room's ${edge}, at tile ${tileName(t.row, t.col)}`);
    }
  }
  for (const other of room.tiles.aisles) {
    const both = other.kind !== kind && areaOverlap(area, other);
    if (both) {
      return warn(`it marks tile ${tileName(both.r0, both.c0)} ${kind}, and line ${other.line} marks it ${other.kind} -- `
        + 'an aisle is hot or cold, not both');
    }
  }
  if (extra.length) {
    warnOnce(model, `gaisle\u0000${line}`, `line ${line}: ${said} ${kind}: ${extra.join(' ')} ${extra.length > 1 ? 'are' : 'is'} `
      + 'not read -- a #~aisle line is its tiles and hot or cold; name the aisle with a #~label over it');
  }
  room.tiles.aisles.push({ ...area, kind, at, line });
  return undefined;
}

/** How many tiles a length covers: whole tiles, letting off FOOTPRINT_SLACK of the last. */
export const tilesCovered = (mm, tile) => Math.max(1, Math.ceil(mm / tile - FOOTPRINT_SLACK));

/**
 * Reads tile= on a layout=tiles room line: the tile's real size, as
 * { mm, text, imperial } -- text as written (600 mm, 24 in), imperial when it
 * was written in inches or feet -- or null, having said why, when it cannot
 * be used.
 */
function readTileSize(raw, what, model, line) {
  const mm = readLength(raw);
  const at = `line ${line}: ${what}: tile=${raw}`;
  if (mm === null) {
    warnOnce(model, `tsize\u0000${line}\u0000${raw}`, `${at} is not a length -- write it with its unit, `
      + 'as tile=600mm, 60cm, 0.6m, 24in or 2ft -- ignored');
    return null;
  }
  const [least, most] = TILE_MM_RANGE;
  if (mm < least || mm > most) {
    warnOnce(model, `tsize\u0000${line}\u0000${raw}`, `${at} is outside ${least}mm..${most / 1000}m -- ignored`);
    return null;
  }
  const [, n, unit] = /^\s*([0-9]*\.?[0-9]+)\s*([a-z]+)\s*$/i.exec(String(raw));
  const u = unit.toLowerCase();
  return { mm, text: `${Number(n)} ${u}`, imperial: u === 'in' || u === 'ft' };
}

/**
 * Reads a footprint= for a rack (or a device on the floor) in a tile room,
 * and gives it its span: { cols, rows } -- the tiles it covers along the
 * numbers and along the letters -- and { w, d }, its size in tiles the same
 * two ways, which a real size or part of a tile makes a fraction (800 mm on
 * 600 mm tiles is 1.33 tiles, covering two; 2.25 tiles covers three). Its
 * first number runs along the numbers and its second along the letters,
 * unless `turn` -- a rack facing east or west, whose width runs along the
 * letters and its depth along the numbers (DV-040). A value that cannot be
 * used is reported once, on `line`, naming `who` -- the line that wrote it,
 * which for a footprint a rack takes from a row is the row's -- and saying
 * `one`, and the rack covers one tile.
 */
function readSpan(el, raw, room, who, model, line, one = '-- ignored, so it covers one tile', turn = false) {
  const f = readFootprint(raw);
  const at = `line ${line}: ${who}: footprint=${raw}`;
  const tag = `foot\u0000${line}\u0000${raw}`;
  if (!f) {
    warnOnce(model, tag, `${at} is not a footprint -- write it in tiles wide and deep, as footprint=1x2 or 2.25x1, `
      + `or in real units, as footprint=600x1200mm (mm, cm, m, in or ft) ${one}`);
    return;
  }
  const tile = room.tiles.mm;
  const tileText = room.tiles.size ? room.tiles.size.text : `${TILE_MM} mm`;
  // A count of tiles may be part of one (DV-040), with the slack and the
  // least a real size has: the least is a length, so it is that many mm of
  // the room's tiles.
  if (f.mm ? f.w < FOOTPRINT_MM_LEAST || f.d < FOOTPRINT_MM_LEAST
    : f.w * tile < FOOTPRINT_MM_LEAST || f.d * tile < FOOTPRINT_MM_LEAST) {
    warnOnce(model, tag, f.mm ? `${at} is less than ${FOOTPRINT_MM_LEAST}mm one way ${one}`
      : `${at} is less than ${FOOTPRINT_MM_LEAST}mm one way, on tiles of ${tileText} ${one}`);
    return;
  }
  const w = f.mm ? f.w / tile : f.w;
  const d = f.mm ? f.d / tile : f.d;
  const across = tilesCovered(w, 1);
  const deep = tilesCovered(d, 1);
  if (across > FOOTPRINT_TILES || deep > FOOTPRINT_TILES) {
    warnOnce(model, tag, f.mm ? `${at} covers more than ${FOOTPRINT_TILES} tiles one way, on tiles of ${tileText} ${one}`
      : `${at} covers more than ${FOOTPRINT_TILES} tiles one way ${one}`);
    return;
  }
  // Drawn at its size, held to the tiles it covers: the slack lets a 24-inch
  // rack stand on one 600 mm tile, and it is drawn on that one.
  const a = { n: across, size: Math.min(w, across) };
  const b = { n: deep, size: Math.min(d, deep) };
  const [x, y] = turn ? [b, a] : [a, b];
  el.span = { cols: x.n, rows: y.n, w: x.size, d: y.size };
}

// The layouts a room is drawn by (DV-016, DV-029): tiles stands each rack at
// its floor tile; rows is how a room is drawn without one -- as its file
// lists it, rows stacked -- and is there to turn off a layout=tiles that a
// line above the room passes down, as spread=no turns off spread=yes.
export const LAYOUTS = ['tiles', 'rows'];

/** Whether a line has a room line anywhere beneath it, as the file is written. */
function roomLineBelow(syn) {
  if (syn.roomBelow === undefined) syn.roomBelow = syn.children.some((c) => c.kind === 'room' || roomLineBelow(c));
  return syn.roomBelow;
}

/** Whether an element has a room anywhere beneath it, as it was made. */
function roomBelow(el) {
  for (const c of el.children) if (c.kind === 'room' || roomBelow(c)) return true;
  return false;
}

/** The warning for layout= on a line that has no room beneath it, once a line. */
function layoutNotAbove(el, raw, what, model, line) {
  warnOnce(model, `layout\u0000${line}\u0000${raw}`, `line ${line}: ${what}: layout=${raw} is for a room line, or a line `
    + `with room lines beneath it, and this ${el.kind} has none beneath it -- ignored`);
}

/** tile_start= on a line that says where tile A1 is: the corner, or top-left, having said why. */
function readTileStart(raw, what, model, line) {
  const s = String(raw).toLowerCase();
  if (TILE_STARTS.includes(s)) return s;
  warnOnce(model, `tstart\u0000${line}\u0000${raw}`, `line ${line}: ${what}: `
    + `tile_start=${raw} is not ${TILE_STARTS.join(', ')} -- tile A1 is at the top left`);
  return 'top-left';
}

/**
 * Reads layout=, tile_start= and tile= on a line, and makes a room a tile
 * room where it asks to be one, or where the nearest line above it that says
 * layout= says tiles (DV-029): the dc's line, a building's, any line with
 * room lines beneath it. A tile room's tile_start= and tile= are likewise its
 * own line's, or the nearest written on a line above it that is a tile room
 * or says layout=tiles. layout= on a line with no room line beneath it, or
 * with a value that is not a layout, is reported and changes nothing.
 *
 * `below` says whether the file has a room line beneath this one; whether
 * one was made there is known only once its children are, and checked then.
 * With every room tiled from the viewer (model.tilesAll, DV-048), each such
 * line reads as if it said layout=tiles, and model.tilesForced says whether
 * that read anything the file does not.
 */
function readTileRoom(el, attrs, what, model, line, below) {
  const raw = attrs.layout;
  const isRoom = el.kind === 'room';
  // The layout this line says itself, if it is one the viewer knows.
  let own = null;
  if (raw !== undefined) {
    const value = String(raw).toLowerCase();
    if (!LAYOUTS.includes(value)) {
      warnOnce(model, `layout\u0000${line}\u0000${raw}`, `line ${line}: ${what}: layout=${raw} is not a layout `
        + 'this viewer knows -- layout=tiles stands the racks of a room at their floor tiles, and layout=rows '
        + 'draws it as its file lists it; ignored');
    } else if (!isRoom && !below) {
      layoutNotAbove(el, raw, what, model, line);
    } else {
      own = value;
    }
  }
  // A room's layout: its own, or the nearest a line above it says.
  let from = own ? el : null;
  if (isRoom && !from) {
    for (let p = el.parent; p; p = p.parent) {
      if (p.layoutSaid) { from = p; break; }
    }
  }
  let layoutOf = from === el ? own : from ? from.layoutSaid : null;
  if (own) el.layoutSaid = own;
  // Every room tiled from the viewer (DV-048): each room line, and each line
  // above room lines, read as if it said layout=tiles. What the file says is
  // still what is passed down (layoutSaid), and what it said wrong is still
  // said, so where forcing changes nothing -- no room the file does not tile,
  // no tile_start=, tile= or floor key on a line above them the file would
  // not read -- this reading is the file's own, warnings and all, and
  // model.tilesForced stays false: the viewer then needs no second reading
  // for the file's warnings.
  let forced = false;
  if (model.tilesAll && (isRoom || below) && layoutOf !== 'tiles') {
    layoutOf = 'tiles';
    forced = true;
    if (isRoom || attrs.tile_start !== undefined || attrs.tile !== undefined
      || FLOOR_KEYS.some((key) => attrs[key] !== undefined)) model.tilesForced = true;
  }
  if (layoutOf === 'tiles') {
    // Said here, on a tile room's line or one above rooms that says
    // layout=tiles: passed down to every tile room beneath, nearest first.
    const start = attrs.tile_start === undefined ? undefined : readTileStart(attrs.tile_start, what, model, line);
    const size = attrs.tile === undefined ? undefined : readTileSize(attrs.tile, what, model, line);
    if (start !== undefined || size !== undefined) el.tileSaid = { start, size };
    if (!isRoom) {
      // The floor is one room's, and goes on that room's own line.
      for (const key of FLOOR_KEYS) {
        if (attrs[key] === undefined) continue;
        warnOnce(model, `floor\u0000${line}\u0000${key}`, `line ${line}: ${what}: ${key}= is part of the floor of one `
          + `room, and goes on the line of each room it is for, not on a ${el.kind} line above them -- ignored here`);
      }
      return;
    }
    // The nearest tile_start= and tile= written, here or above.
    let startFrom = start === undefined ? null : el;
    let sizeFrom = size === undefined ? null : el;
    for (let p = el.parent; p && (!startFrom || !sizeFrom); p = p.parent) {
      if (!p.tileSaid) continue;
      if (!startFrom && p.tileSaid.start !== undefined) startFrom = p;
      if (!sizeFrom && p.tileSaid.size !== undefined) sizeFrom = p;
    }
    const corner = startFrom ? (startFrom === el ? start : startFrom.tileSaid.start) : 'top-left';
    const tile = sizeFrom ? (sizeFrom === el ? size : sizeFrom.tileSaid.size) : null;
    el.tiles = {
      start: corner,
      flipX: corner.endsWith('right'),
      flipY: corner.startsWith('bottom'),
      size: tile,           // tile=, read: { mm, text, imperial }, or null when no line gives one
      mm: tile ? tile.mm : TILE_MM,
      racks: [],            // the racks that stand on a tile, in the order they were listed
      devices: [],          // and the devices outside any rack that do (DV-024)
      // Where each rack and device stands in its tiles, as they are placed
      // (DV-041): the outlines on each tile, and the flush=magnetic racks
      // that wait for every rack's tiles to be known (stand.js).
      ...newStanding(),
      floor: readFloor(attrs, what, model, line),   // its extent, outline, columns, doors and nogo, or null
      trays: [],            // its cable trays round the walls (DV-032), in the order they were listed
      labels: [],           // its #~label lines (DV-034): { r0, c0, r1, c1, text, at, line }, in file order
      aisles: [],           // its #~aisle lines (DV-056): { r0, c0, r1, c1, kind, at, line }, in file order
      // The lines that made it one and gave its tile_start= and tile=: its
      // own, or one above it (DV-029), for the inspector. Null where none did,
      // and where the viewer's tiles switch did (forced, DV-048).
      from: forced ? null : from,
      forced,
      startFrom,
      sizeFrom,
    };
    return;
  }
  // The floor keys describe a tile room's floor, and a room without
  // layout=tiles has none to describe.
  if (el.kind === 'room') {
    for (const key of FLOOR_KEYS) {
      if (attrs[key] === undefined) continue;
      warnOnce(model, `floor\u0000${line}\u0000${key}`, `line ${line}: ${what}: ${key}= is part of the floor of a room `
        + 'with layout=tiles, and this line has none -- ignored');
    }
  }
  if (attrs.tile_start !== undefined) {
    warnOnce(model, `tstart\u0000${line}`, `line ${line}: ${what}: tile_start= says where tile A1 is in a room `
      + 'with layout=tiles, and this line has none -- ignored');
  }
  // On any other line tile= is a note, as it always was -- a rack's own
  // tile=R154 included -- but a room has only one use for it.
  if (attrs.tile !== undefined && el.kind === 'room') {
    warnOnce(model, `tsize\u0000${line}`, `line ${line}: ${what}: tile= is the size of the floor tiles in a room `
      + 'with layout=tiles, and this line has none -- ignored');
  }
}

// What becomes of a footprint= that cannot be used, on a line above the racks (DV-033).
const BENEATH = '-- ignored, so the racks beneath it that take it cover one tile';

// The kinds that hold what stands on the floor, and never stand on it themselves.
const FLOOR_HOLDERS = new Set(['dc', 'room', 'row']);

/**
 * Takes a rack off its tiles, for one with flush=magnetic that fitted nowhere
 * once every rack of its room was read: drawn beside the grid, as if its
 * line gave no tile it could stand on.
 */
function unplace(el, tiles) {
  const at = tiles.racks.indexOf(el);
  if (at >= 0) tiles.racks.splice(at, 1);
  for (const key of ['tile', 'cover', 'flush', 'anchor', 'spot', 'against', 'magnetic', 'tileGiven', 'tileShift']) {
    if (el[key] !== undefined) el[key] = undefined;
  }
}

/** Places the flush=magnetic racks of every tile room (DV-041), once the whole file is read. */
function settleRooms(model) {
  for (const el of model.all) {
    if (el.tiles && el.tiles.magnetic.length) settleMagnetic(el.tiles, el.tiles.magnetic, el.tiles.racks);
    if (el.tiles) el.tiles.magnetic = [];
  }
}

/**
 * Stands a rack in a tile room at its tile, or says why it cannot. A rack
 * with no tile, or one already taken, is drawn beside the grid: the first
 * rack listed on a tile keeps it. A device outside every rack -- a CRAH, a
 * PDU, a UPS -- stands on the floor the same way when its line gives it a
 * tile (DV-024), and is drawn beside the grid, as it always was, when it
 * gives none. A device is a node, or a line of any kind of its own (crah,
 * pdu, ups) with nothing under it: `leaf` says whether the line has lines
 * under it. Anything else carrying the values is reported, since they place
 * what stands on the floor and nothing else.
 */
function placeOnTile(el, attrs, what, model, line, leaf = true) {
  // grid= and front_grid= are one setting (DV-040): the keys this line wrote
  // it with, grid= first, and the first is the one read. Every message names
  // the key the line wrote.
  const gridKeys = ['grid', 'front_grid'].filter((key) => attrs[key] !== undefined);
  const gridKey = gridKeys[0];
  let room = null;
  let inRack = null;
  for (let p = el; p; p = p.parent) {
    if (p !== el && p.kind === 'rack' && !inRack) inRack = p;
    if (p.kind === 'room') { room = p; break; }
  }
  if (!room || !room.tiles) return;
  const where = `room "${room.id}" (layout=tiles)`;
  // A length in tile= below the room's line was meant for the room: a note
  // (tile=R154 on a rack) is left alone, as it is everywhere else.
  if (el !== room && attrs.tile !== undefined && readLength(attrs.tile) !== null) {
    warnOnce(model, `tsize\u0000${line}`, `line ${line}: ${what}: tile=${attrs.tile} is the size of the floor tiles, `
      + `and goes on the line of ${where} -- ignored here`);
  }
  // So was anything about the floor itself.
  if (el !== room) {
    for (const key of FLOOR_KEYS) {
      if (attrs[key] === undefined) continue;
      warnOnce(model, `floor\u0000${line}\u0000${key}`, `line ${line}: ${what}: ${key}= is part of the floor of a room, `
        + `and goes on the line of ${where} -- ignored here`);
    }
  }
  const device = !el.tray && !inRack && el.kind !== 'rack' && (el.kind === 'node' || (leaf && !FLOOR_HOLDERS.has(el.kind)));
  // tile_row= and tile_col= are no longer read (DV-040). Said once, on each
  // line in the room that gives either -- a rack, a device, a row, a cable
  // tray, the room's own -- with the grid= that says the same where the line
  // gives both: kept as ordinary values, they would place nothing and say
  // nothing, and a file written for 2.x would be drawn otherwise without a word.
  const old = OLD_TILE_KEYS.filter((key) => attrs[key] !== undefined);
  if (old.length) {
    const said = old.map((key) => `${key}=${attrs[key]}`).join(' and ');
    const are = old.length === 2 ? 'are' : 'is';
    const joined = old.length === 2 ? `${String(attrs.tile_row).trim()}${String(attrs.tile_col).trim()}` : null;
    const stands = el.kind === 'rack' || device;
    let then;
    if (!stands) {
      then = 'a tile is written as one value, grid=R154, on the line of the rack or device that stands on it -- ignored';
    } else if (gridKey) {
      then = `${gridKey}=${attrs[gridKey]} places it -- ignored, and ${old.length === 2 ? 'they' : 'it'} can go`;
    } else if (joined && tileGrid(joined)) {
      then = `write grid=${joined} in their place -- ignored, so it is drawn beside the grid`;
    } else {
      then = 'write its tile as one value, as grid=R154 -- ignored, so it is drawn beside the grid';
    }
    warnOnce(model, `told\u0000${line}`, `line ${line}: ${el.kind} ${what}: ${said} ${are} no longer read (3.0.0): ${then}`);
  }
  // A cable tray runs round the walls (DV-032), and stands on no one tile:
  // readTray has said what of a tile its line gave.
  if (el.tray) return;
  if (el.kind !== 'rack' && !device) {
    const which = 'a rack, or a device outside any rack,';
    const isnt = inRack ? `and this ${el.kind} is in rack "${inRack.id}", which stands on the floor for it -- ignored`
      : FLOOR_HOLDERS.has(el.kind) ? `and this is a ${el.kind} -- ignored; `
        : `and this ${el.kind} has lines under it, so it holds what stands on the floor -- ignored; `;
    const goes = (they) => (inRack ? '' : `${they} on the line of each rack or device in it`);
    if (gridKey) {
      const two = gridKeys.length === 2;
      warnOnce(model, `gnot\u0000${line}`, `line ${line}: ${what}: ${keyList(gridKeys)} ${two ? 'stand' : 'stands'} ${which} at its tile, `
        + `${isnt}${goes(two ? 'they go' : 'it goes')}`);
    }
    // Above the racks it is theirs (DV-033): checked here, on its own line,
    // so a value that cannot be used is said once, whatever takes it.
    if (attrs.footprint !== undefined && !inRack) {
      readSpan({ kind: el.kind }, attrs.footprint, room, `${el.kind} ${what}`, model, line, BENEATH);
    } else if (attrs.footprint !== undefined) {
      warnOnce(model, `fnot\u0000${line}`, `line ${line}: ${what}: footprint= is the floor ${which} covers, ${isnt}`);
    }
    // And so are a line above the racks' flush= (DV-038) and anchor=
    // (DV-040): one in a rack is not.
    if (attrs.flush !== undefined && inRack) {
      warnOnce(model, `flnot\u0000${line}`, `line ${line}: ${what}: flush= is where a rack stands in the tiles it covers, ${isnt}`);
    }
    if (attrs.anchor !== undefined && inRack) {
      warnOnce(model, `anot\u0000${line}`, `line ${line}: ${what}: anchor= is which corner of a rack its tile is, ${isnt}`);
    }
    return;
  }
  // A device on the floor has no face to see its sides from (DV-038), or its corners (DV-040).
  if (device && attrs.flush !== undefined) {
    warnOnce(model, `flnot\u0000${line}`, `line ${line}: ${what}: flush= is where a rack stands in the tiles it covers, `
      + `seen from its face, and this ${el.kind} is not a rack -- ignored; a device on the floor stands at the corner of its tiles nearest tile A1`);
  }
  if (device && attrs.anchor !== undefined) {
    warnOnce(model, `anot\u0000${line}`, `line ${line}: ${what}: anchor= is which corner of a rack its tile is, `
      + `seen from its face, and this ${el.kind} is not a rack -- ignored; the tile a device on the floor gives is the corner of its tiles nearest tile A1`);
  }
  // A device that says nothing of a tile is drawn beside the grid, as it
  // always was, and nothing is said about it (beyond tile_row= and
  // tile_col=, above).
  if (device && !gridKey && attrs.footprint === undefined) return;
  const kind = el.kind;
  // Which way a rack faces (DV-023), found before its footprint is read:
  // footprint= is its width and its depth seen from its face, so a rack
  // facing east or west has its width along the letters (DV-040).
  const facing = kind === 'rack' ? facingOf(el) : null;
  const turn = !!facing && (facing.side === 'east' || facing.side === 'west');
  // Read whether or not it has a tile: one drawn beside the grid is drawn
  // at its footprint there too. A rack's is its own line's or the nearest
  // above it (DV-033); a device's only its own.
  const from = footprintFrom(el);
  const footprint = from ? from.attrs.footprint : undefined;
  const fromText = from && from !== el ? ` (from ${from.kind} "${from.id}", line ${from.line})` : '';
  if (from === el) readSpan(el, footprint, room, `${kind} ${what}`, model, line, undefined, turn);
  else if (from) readSpan(el, footprint, room, `${from.kind} "${from.id}"`, model, from.line, BENEATH, turn);
  if (el.span) el.spanFrom = from;
  const beside = '-- drawn beside the grid';
  if (!gridKey) {
    // A line that gives tile_row= or tile_col= has been told so, above.
    if (!old.length) warnOnce(model, `tnone\u0000${line}`, `line ${line}: ${kind} ${what} in ${where} has no grid= ${beside}`);
    return;
  }
  const gridRaw = attrs[gridKey];
  if (gridKeys.length === 2 && tileIdentity(attrs.grid) !== tileIdentity(attrs.front_grid)) {
    warnOnce(model, `gfront\u0000${line}`, `line ${line}: ${kind} ${what}: grid=${attrs.grid} and front_grid=${attrs.front_grid} `
      + 'name different tiles -- they are one setting, and grid= is used');
  }
  const g = tileGrid(gridRaw);
  if (!g) {
    warnOnce(model, `grid\u0000${line}\u0000${gridRaw}`, `line ${line}: ${kind} ${what}: ${gridKey}=${gridRaw} is not `
      + `a floor tile -- write its row letters and then its tile number, such as ${gridKey}=R154 ${beside}`);
    return;
  }
  let row = tileRowNumber(g.row);
  let col = tileColNumber(g.col);
  let bad = false;
  if (row === null || row === 'range') {
    warnOnce(model, `trow\u0000${line}\u0000${g.row}`, `line ${line}: ${kind} ${what}: ${gridKey}=${gridRaw}: its row ${g.row} `
      + (row === null ? 'is not a row of tiles -- write one letter, or one letter repeated (A to Z, then AA to ZZ, AAA ...)'
        : `is more than ${TILE_ROW_LETTERS} letters`) + ` ${beside}`);
    bad = true;
  }
  if (col === null || col === 'range') {
    warnOnce(model, `tcol\u0000${line}\u0000${g.col}`, `line ${line}: ${kind} ${what}: ${gridKey}=${gridRaw}: its tile ${g.col} `
      + (col === null ? 'is not a tile number -- write a whole number from 1' : `is outside 1..${TILE_COL_MAX}`)
      + ` ${beside}`);
    bad = true;
  }
  if (bad) return;
  // Moved by shift= (DV-027), its own and every line's above it to the room's,
  // before anything else uses the tile: the page's directions are turned to
  // letters and numbers the way tile_start= runs them. A rack moved off the
  // floor has no tile to stand on.
  const moved = shiftOf(el);
  let given = null;
  if (moved && (moved.east || moved.south)) {
    const to = {
      row: row + (room.tiles.flipY ? -moved.south : moved.south),
      col: col + (room.tiles.flipX ? -moved.east : moved.east),
    };
    if (to.row < 1 || to.col < 1 || to.row > TILE_ROW_LETTERS * 26 || to.col > TILE_COL_MAX) {
      const by = moved.from.map((p) => (p === el ? 'its own line' : `${p.kind} "${p.id}"`)).join(' and ');
      warnOnce(model, `tshift\u0000${line}`, `line ${line}: ${kind} ${what}: tile ${tileName(row, col)} moved `
        + `${shiftText(moved)} (shift= on ${by}) is off the floor, before row A or tile 1 or past the last tile -- drawn beside the grid`);
      return;
    }
    given = { row, col };
    row = to.row;
    col = to.col;
  }
  // The tiles its footprint covers (DV-033): from its tile as the corner
  // nearest A1, or, for a rack that says which way it faces, as its front
  // left -- or as the corner anchor= names (DV-040), turned to its front-left
  // tile first, so everything after this reads one tile however it was
  // written. One that would run off the floor either way is not used, and it
  // stands on the tile its line gives.
  const { flipX, flipY } = room.tiles;
  const anchor = kind === 'rack' ? anchorFrom(el) : null;
  const corner = anchor && facing && el.span && (anchor.depth === 'back' || anchor.side === 'right') ? anchor : null;
  let cover = { r0: row, c0: col, r1: row, c1: col };
  let named = null;   // the tile its line gives, where that is not its front-left
  if (el.span) {
    const fl = corner ? frontLeftOf(row, col, el.span.rows, el.span.cols, facing.side, corner, flipX, flipY) : { row, col };
    const c = coverFrom(fl.row, fl.col, el.span.rows, el.span.cols, facing && facing.side, flipX, flipY);
    const before = c.r0 < 1 || c.c0 < 1;
    if (before || c.r1 > TILE_ROW_LETTERS * 26 || c.c1 > TILE_COL_MAX) {
      const by = corner && corner.from !== el ? ` (anchor= from ${corner.from.kind} "${corner.from.id}", line ${corner.from.line})` : '';
      const as = facing ? ` as its ${corner ? anchorText(corner) : 'front-left'} tile${by}, facing ${facing.side},` : '';
      warnOnce(model, `foot\u0000${line}\u0000${footprint}`, `line ${line}: ${kind} ${what}: footprint=${footprint}${fromText} `
        + `from tile ${tileName(row, col)}${as} runs ${before ? 'off the floor, before row A or tile 1'
          : `past the last tile (${tileRowLetters(TILE_ROW_LETTERS * 26)}, ${TILE_COL_MAX})`} -- ignored, so it covers one tile`);
      el.span = null;
      el.spanFrom = null;
    } else {
      cover = c;
      if (corner) {
        named = { row, col };
        row = fl.row;
        col = fl.col;
      }
    }
  }
  // The tile its line gives, which the messages below name it by.
  const own = named || { row, col };
  // Where in its tiles it stands (DV-038): flush=, its own or from above.
  // Seen from its face, so a rack with no facing= cannot use it, and that is
  // said once, on the line that wrote it, whatever number of racks take it.
  const flush = kind === 'rack' && el.span ? flushFrom(el) : null;
  // Racks may share a tile when they fit (DV-041): what may not happen is
  // two outlines overlapping. It stands as far towards the side and the end
  // flush= names as it fits, against the edge of its tiles or what was
  // placed before it -- so the first listed keeps its place, and one that
  // fits nowhere is reported, once, and drawn beside the grid. A rack whose
  // sides are magnetic is placed once every rack of the room is read, since
  // which way it moves is the racks' beside it.
  const side = facing ? facing.side : null;
  const size = { w: el.span ? el.span.w : 1, h: el.span ? el.span.d : 1 };
  const edges = kind === 'rack' ? flushOf(side, flipX, flipY, flush) : flushOf(null, flipX, flipY);
  const magnetic = !!(flush && side && flush.side === FLUSH_MAGNETIC);
  // A rack moved by shift= is named at the tile it was moved to, and where from.
  const was = given ? tileName(given.row, given.col) : '';
  const movedText = !given ? '' : named ? ` (its ${anchorText(corner)} tile, moved there from ${was} by shift=)` : ` (moved there from ${was} by shift=)`;
  const onTiles = cover.r0 === cover.r1 && cover.c0 === cover.c1
    ? `is on tile ${tileName(own.row, own.col)}${movedText}`
    : `covers tiles ${tileName(cover.r0, cover.c0)} to ${tileName(cover.r1, cover.c1)} from tile ${tileName(own.row, own.col)}${movedText}`;
  const clash = (blockers) => {
    const inWay = blockers.slice(0, 3).map((b) => `${b.kind} "${b.id}"${b.line ? ` (line ${b.line})` : ''}`);
    if (blockers.length > 3) inWay.push(`${blockers.length - 3} more`);
    const list = inWay.length > 1 ? `${inWay.slice(0, -1).join(', ')} and ${inWay[inWay.length - 1]}` : inWay[0];
    const stand = blockers.length > 1 ? 'stand' : 'stands';
    warnOnce(model, `ttaken\u0000${line}\u0000${own.row * (TILE_COL_MAX + 1) + own.col}`, `line ${line}: ${kind} "${el.id}" ${onTiles} `
      + `in ${where}, and ${list} already ${stand} there -- racks and devices may share a tile, but not overlap, `
      + `and it fits nowhere in its tiles, so "${el.id}" is drawn beside the grid`);
  };
  if (!magnetic) {
    const placed = standOnTiles(room.tiles, el, cover, size, edges, side);
    if (!placed.spot) {
      clash(placed.blockers);
      return;
    }
    el.spot = placed.spot;
    el.against = placed.against;
  }
  (device ? room.tiles.devices : room.tiles.racks).push(el);
  el.tile = { row, col };
  el.cover = cover;
  if (flush) {
    el.flush = flush;
    for (const from of new Set(facing ? [] : [flush.sideFrom, flush.depthFrom].filter(Boolean))) {
      warnOnce(model, `flface\u0000${from === el ? line : from.line}`, from === el
        ? `line ${line}: ${kind} ${what}: flush=${from.attrs.flush} is seen from the rack's face, and it has no facing= -- `
          + 'ignored: it stands at the corner of its tiles nearest tile A1'
        : `line ${from.line}: ${from.kind} "${from.id}": flush=${from.attrs.flush} is seen from a rack's face, and rack "${el.id}" `
          + `(line ${line}) takes it with no facing= -- ignored for it, and for every other rack beneath it with none: `
          + 'they stand at the corner of their tiles nearest tile A1');
    }
  }
  if (magnetic) {
    room.tiles.magnetic.push({
      el,
      cover,
      size,
      f: edges,
      facing: side,
      onClash: (blockers) => {
        clash(blockers);
        unplace(el, room.tiles);
      },
      done: ({ spot, against, magnetic: m }) => {
        el.spot = spot;
        el.against = against;
        el.magnetic = m;
      },
    });
  }
  // Which corner of it its tile is (DV-040), for the inspector: the tile its
  // line gives, where anchor= makes that one other than its front-left. Seen
  // from its face, so a rack with no facing= cannot use it, said as flush= is.
  if (kind === 'rack' && el.span && anchor) {
    if (named) {
      el.anchor = { depth: anchor.depth, side: anchor.side, from: anchor.from, tile: named };
    } else if (!facing) {
      const by = anchor.from;
      el.anchor = { depth: anchor.depth, side: anchor.side, from: by, tile: null };
      warnOnce(model, `aface\u0000${by === el ? line : by.line}`, by === el
        ? `line ${line}: ${kind} ${what}: anchor=${by.attrs.anchor} is a corner seen from the rack's face, and it has no facing= -- `
          + `ignored: its ${gridKey}= is the corner of its tiles nearest tile A1`
        : `line ${by.line}: ${by.kind} "${by.id}": anchor=${by.attrs.anchor} is a corner seen from a rack's face, and rack "${el.id}" `
          + `(line ${line}) takes it with no facing= -- ignored for it, and for every other rack beneath it with none: `
          + 'the tile each gives is the corner of its tiles nearest tile A1');
    }
  }
  // Where its line put it, and what moved it, for the inspector.
  if (given) {
    el.tileGiven = given;
    el.tileShift = moved;
  }
  // Standing where the room's floor says nothing should (DV-024): reported,
  // and drawn there all the same.
  if (room.tiles.floor) checkFloor(el, cover, own, room.tiles.floor, where, model, line);
}

// Perimeter cable trays (DV-032): a tray, or a ladder rack, round the walls of
// a tile room, inside them, which cables come into the hall along and drop
// off into the rows. One is a line of its own, of any kind (tray, ladder ...),
// directly under the room's line, with nothing under it, that says
// perimeter=N: it runs along the Nth line of tiles in from the walls -- 1 is
// the line against them -- round every corner. width= is how wide it is (300
// mm unless it says) and level= whether it is overhead (unless it says) or
// underfloor. It follows the room's outline, or its extent, or, in a room that
// gives neither, the edge of its grid; trays.js works out where.
export const TRAY_LEVELS = ['overhead', 'underfloor'];
export const TRAY_WIDTH_MM = 300;
// A tray from 25 mm to 3 m wide. Outside that it is a typo, never a tray.
export const TRAY_WIDTH_RANGE = [25, 3000];
// What places a rack or a device on one tile, which a tray has no use for.
const TRAY_REFUSED = ['grid', 'front_grid', 'footprint', 'anchor', 'shift'];

/** perimeter= as how many lines of tiles in from the walls a tray runs: a whole number from 1, or null. */
export function readTrayDepth(raw) {
  const s = String(raw ?? '').trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= TILE_COL_MAX ? n : null;
}

/** Keys as a sentence names them: grid=, footprint= and shift=. */
const keyList = (keys) => {
  const k = keys.map((key) => `${key}=`);
  return k.length < 2 ? k.join('') : `${k.slice(0, -1).join(', ')} and ${k[k.length - 1]}`;
};

/**
 * Makes a line with perimeter= a cable tray round the walls of its tile room
 * (DV-032), as el.tray = { depth, width: { mm, text, imperial }, level }, on
 * the room's tiles.trays rather than standing on a tile. Outside a tile room
 * perimeter= is a note, as footprint= is. A rack, a row, a line with lines
 * under it, one in a rack or one not directly under the room's line is
 * reported and stays what it was. width= and level= are read from the tray's
 * own line (its details and its model= included), never from a line above
 * it; a value that cannot be read is reported and the tray is drawn as if it
 * were not written.
 */
function readTray(el, attrs, what, model, line, leaf) {
  const raw = attrs.perimeter;
  if (raw === undefined) return;
  let room = null;
  let inRack = null;
  for (let p = el; p; p = p.parent) {
    if (p !== el && p.kind === 'rack' && !inRack) inRack = p;
    if (p.kind === 'room') { room = p; break; }
  }
  if (!room || !room.tiles) return;
  const where = `room "${room.id}" (layout=tiles)`;
  const isnt = inRack ? `this ${el.kind} is in rack "${inRack.id}"`
    : el.kind === 'rack' ? 'this is a rack, which stands on a tile'
      : FLOOR_HOLDERS.has(el.kind) ? `this is a ${el.kind}`
        : !leaf ? `this ${el.kind} has lines under it`
          : el.parent !== room ? `this ${el.kind} is in ${el.parent.kind} "${el.parent.id}"` : null;
  if (isnt) {
    warnOnce(model, `traynot\u0000${line}`, `line ${line}: ${what}: perimeter= makes a line a cable tray round the walls `
      + `of ${where}, written on a line of its own directly under the room's line, and ${isnt} -- ignored`);
    return;
  }
  const depth = readTrayDepth(raw);
  if (depth === null) {
    warnOnce(model, `tdepth\u0000${line}\u0000${raw}`, `line ${line}: ${what}: perimeter=${raw} is not a line of tiles in `
      + 'from the walls -- write a whole number from 1, the line against them, as perimeter=1; read as 1');
  }
  let width = { mm: TRAY_WIDTH_MM, text: `${TRAY_WIDTH_MM} mm`, imperial: false };
  if (attrs.width !== undefined) {
    const mm = readLength(attrs.width);
    const [least, most] = TRAY_WIDTH_RANGE;
    const at = `line ${line}: ${what}: width=${attrs.width}`;
    const fallback = `ignored, so it is ${TRAY_WIDTH_MM} mm wide`;
    if (mm === null) {
      warnOnce(model, `twidth\u0000${line}\u0000${attrs.width}`, `${at} is not a length -- write it with its unit, `
        + `as width=300mm, 30cm, 0.3m or 12in -- ${fallback}`);
    } else if (mm < least || mm > most) {
      warnOnce(model, `twidth\u0000${line}\u0000${attrs.width}`, `${at} is outside ${least}mm..${most / 1000}m -- ${fallback}`);
    } else {
      const [, n, unit] = /^\s*([0-9]*\.?[0-9]+)\s*([a-z]+)\s*$/i.exec(String(attrs.width));
      const u = unit.toLowerCase();
      width = { mm, text: `${Number(n)} ${u}`, imperial: u === 'in' || u === 'ft' };
    }
  }
  let level = TRAY_LEVELS[0];
  if (attrs.level !== undefined) {
    const v = String(attrs.level).trim().toLowerCase();
    if (TRAY_LEVELS.includes(v)) level = v;
    else {
      warnOnce(model, `tlevel\u0000${line}\u0000${attrs.level}`, `line ${line}: ${what}: level=${attrs.level} is not `
        + `${TRAY_LEVELS.join(' or ')} -- read as ${TRAY_LEVELS[0]}`);
    }
  }
  const tileKeys = TRAY_REFUSED.filter((key) => attrs[key] !== undefined);
  if (tileKeys.length) {
    warnOnce(model, `traytile\u0000${line}`, `line ${line}: ${what}: ${keyList(tileKeys)} place${tileKeys.length === 1 ? 's' : ''} `
      + 'what stands on a tile, and this is a cable tray (perimeter=), which runs round the walls -- ignored');
  }
  el.tray = { depth: depth ?? 1, width, level, what };
  room.tiles.trays.push(el);
}

/**
 * Once everything in a tile room is on its floor: a tray that cannot be drawn
 * -- one deeper than the floor has lines of tiles in from its walls, or one
 * in a room with nothing to go round -- is reported on its line.
 */
function checkTrays(room, model) {
  const floor = trayFloor(room.tiles);
  const shape = floor ? asShape(floor) : null;
  for (const el of room.tiles.trays) {
    const { depth, what } = el.tray;
    const line = el.line;
    if (!shape) {
      warnOnce(model, `tnofloor\u0000${line}`, `line ${line}: ${what}: a cable tray runs round the walls of room "${room.id}", `
        + 'which has no extent= or outline=, and nothing on a tile to draw its grid round -- the tray is not drawn');
    } else if (!trayPath(shape, depth).runs.length) {
      warnOnce(model, `tdeep\u0000${line}\u0000${depth}`, `line ${line}: ${what}: perimeter=${depth} is more lines of tiles `
        + `in from the walls than room "${room.id}" has -- the tray is not drawn`);
    }
  }
}

/**
 * Gives an element the cell its line names in its parent's grid, or says why
 * it cannot have it. Cells count from 1 at the top left, along the first line
 * and then down; layout.js fills the cells nobody names with the other
 * children, in file order. The first element listed on a cell keeps it, and a
 * second one fills the next free cell as if it named none -- once a line,
 * however many parents the line is made under. A rack places what is in it by
 * U slot, and the top of the floor plan has no parent's grid, so a cell means
 * nothing there and is reported. In a layout=tiles room the tiles place every
 * rack and rows are drawn around them: a cell there is not used, and nothing
 * about it is reported, two on one cell included, because a merged inventory
 * may well carry both on every rack. (What a tile room draws beside its grid
 * is laid out as anywhere else, so a cell inside that still counts.)
 */
function claimCell(el, attrs, what, model, line) {
  if (attrs.cell === undefined) return;
  // checkNumbers has said what is wrong with a value that is not a cell.
  const n = intAttr(attrs.cell, 0, NUMBERS.cell);
  if (!n) return;
  const parent = el.parent;
  if (!parent || parent.kind === 'rack') {
    warnOnce(model, `cnot\u0000${line}`, `line ${line}: ${what}: cell= places an element in its parent's grid, and `
      + (parent ? `this is inside rack "${parent.id}", which places what is in it by U slot (at=)`
        : 'this is the top of the floor plan, which has no parent') + ' -- ignored');
    return;
  }
  const taken = parent.cellTaken || (parent.cellTaken = new Map());
  const first = taken.get(n);
  if (first) {
    let room = parent;
    while (room && room.kind !== 'room') room = room.parent;
    if (room && room.tiles) return;
    const same = first.line === line
      ? ' (this line makes several elements and gives every one the same cell: cell={i} numbers them 1, 2, 3 ...)'
      : '';
    warnOnce(model, `ctaken\u0000${line}\u0000${n}`, `line ${line}: ${el.kind} "${el.id}" names cell ${n} `
      + `in ${parent.kind} "${parent.id}", and ${first.kind} "${first.id}"${first.line ? ` (line ${first.line})` : ''} `
      + `already does -- one element per cell, so "${el.id}" fills the next free cell${same}`);
    return;
  }
  taken.set(n, el);
  el.cell = n;
  parent.cellGrid = true;
}

const quoteTokens = (list) => list.map((t) => `"${t}"`).join(', ');

/** The path a new element takes: its parent's and its id, or that with #2, #3, ... when it is taken. */
function claimKey(parent, id, model, line) {
  const key = parent ? `${parent.key}/${id}` : id;
  if (!model.byKey.has(key)) return key;
  let n = 2;
  while (model.byKey.has(`${key}#${n}`)) n++;
  model.warnings.push(
    `${line ? `line ${line}: ` : ''}duplicate path "${key}" renamed to "${key}#${n}"`);
  return `${key}#${n}`;
}

function makeElement(kind, id, key, parent, attrs, tags, model) {
  // Tag sets are shared: siblings with the same own-tags reuse one Set.
  const parentTags = parent ? parent.tagsAll : EMPTY_TAGS;
  let own = EMPTY_TAGS;
  let tagsAll = parentTags;
  if (tags.length) {
    const cacheKey = tags.join('\u0000');
    const cache = parent ? (parent.tagCache || (parent.tagCache = new Map())) : model.rootTagCache;
    const hit = cache.get(cacheKey);
    if (hit) {
      own = hit.own;
      tagsAll = hit.all;
    } else {
      own = new Set();
      for (const t of tags) own.add(String(t).toLowerCase());
      tagsAll = new Set(parentTags);
      for (const t of own) tagsAll.add(t);
      cache.set(cacheKey, { own, all: tagsAll });
    }
  }

  // Inherited attributes live on the prototype chain, so an element with no own
  // attributes costs nothing. `attrsInherit` is what children see: it hides this
  // element's non-inheritable keys.
  const parentInherit = parent ? parent.attrsInherit : null;
  const attrKeys = Object.keys(attrs);
  let attrsEff;
  let attrsInherit;
  if (!attrKeys.length) {
    attrsEff = parentInherit || {};
    attrsInherit = attrsEff;
  } else {
    attrsEff = parentInherit ? Object.create(parentInherit) : {};
    let anyNonInherited = false;
    for (const k of attrKeys) {
      attrsEff[k] = attrs[k];
      if (NON_INHERITED.has(k)) anyNonInherited = true;
    }
    if (anyNonInherited) {
      attrsInherit = parentInherit ? Object.create(parentInherit) : {};
      for (const k of attrKeys) if (!NON_INHERITED.has(k)) attrsInherit[k] = attrs[k];
    } else {
      attrsInherit = attrsEff;
    }
  }

  const el = {
    kind,
    id,
    key,
    path: key,
    name: attrs.name || id,
    parent: parent || null,
    depth: parent ? parent.depth + 1 : 0,
    children: [],
    tags: own,
    tagsAll,
    attrs,
    attrsEff,
    attrsInherit,
    links: NO_LINKS,
    collapsed: false,
    match: true,
    keep: true,
    box: null,
  };

  if (parent) parent.children.push(el);
  model.byKey.set(key, el);
  model.all.push(el);
  return el;
}

function contextFor(parent) {
  const ctx = Object.create(null);
  if (parent) {
    const chain = [];
    for (let p = parent; p; p = p.parent) chain.push(p);
    for (let i = chain.length - 1; i >= 0; i--) ctx[chain[i].kind] = chain[i].id;
    ctx.parent = parent.id;
    ctx.path = parent.path;
  }
  return ctx;
}

const PLACEHOLDER = /\{[^{}]*\}/;

// The placeholders every line has, which a kind of the same name never hides.
const CONTEXT_NAMES = new Set(['id', 'i', 'i0', 'n', 'seq', 'kind', 'parent', 'path']);

// What {seq} counts. Lines of one kind side by side in one block share a
// count -- a row's rack line split in three, so the middle four racks can
// hold something else, still numbers its racks 1-20, then 21-40 in the next
// row -- and a line with seq=NAME joins the count of that name instead,
// wherever it sits. Keyed by syntax nodes, which are new on every parse, so
// every count starts again with each one.
const blockCounts = new WeakMap();   // syntax parent -> kind -> count
const namedCounts = new WeakMap();   // model -> seq= name -> count
const SEQ_USE = /\{seq(?::\d+)?\}/;

function nextSeq(syn, attrs, model, parent) {
  let counts;
  let key;
  if (attrs.seq) {
    counts = namedCounts.get(model);
    if (!counts) namedCounts.set(model, (counts = new Map()));
    // seq=room names an enclosing kind: one count per room, starting again
    // in each, the way scope=room groups a link rule. Kept per kind of what
    // is counted, so racks and servers numbered per room keep two counts.
    // Any other word is a count of that name, shared wherever it is used.
    let scope = null;
    for (let p = parent; p; p = p.parent) if (p.kind === attrs.seq) { scope = p; break; }
    key = scope ? `\u0000${scope.key}\u0000${syn.kind}` : attrs.seq;
  } else {
    const block = syn.up || syn;
    counts = blockCounts.get(block);
    if (!counts) blockCounts.set(block, (counts = new Map()));
    key = syn.kind;
  }
  const n = (counts.get(key) || 0) + 1;
  counts.set(key, n);
  // An element whose if= turns out false is not made, and gives its number
  // back, so the next one made takes it and the numbers stay in order.
  return { n, giveBack: () => counts.set(key, n - 1) };
}

/**
 * Whether a line's if= holds for the element about to be made. Clauses are
 * `{placeholder}=value` or `!=`, joined by commas, all of which must hold;
 * a value may list alternatives with | and use the * and ? globs a selector
 * does, and matching is case-insensitive like everywhere else. Each side is
 * substituted on its own, so an id holding a comma cannot split a clause.
 */
function conditionHolds(raw, ctx, model, line) {
  for (const clause of raw.split(',')) {
    const neq = clause.indexOf('!=');
    const at = neq >= 0 ? neq : clause.indexOf('=');
    if (at <= 0) {
      warnOnce(model, `if\u0000${line}\u0000${raw}`, `line ${line}: if=${raw}: each condition is `
        + '{placeholder}=value or {placeholder}!=value, joined by commas -- ignored');
      return true;
    }
    const left = subst(clause.slice(0, at), ctx);
    const wanted = clause.slice(at + (neq >= 0 ? 2 : 1)).split('|').map((v) => subst(v, ctx));
    const hit = wanted.some((v) => (hasGlob(v) ? globToRegExp(v).test(left) : left.toLowerCase() === v.toLowerCase()));
    if (hit === (neq >= 0)) return false;
  }
  return true;
}

/**
 * A `{placeholder}` that survived substitution named something not in scope --
 * a typo like `{rak}`, or `{id}` used in an id spec, where the id does not
 * exist yet. It used to reach the floor plan as literal text: an element
 * actually called `p{i}`, repeated under every parent. Reported once per
 * line, with the names that WERE available, since the answer is almost
 * always one of them.
 */
const warnedOnce = new WeakMap();

/**
 * A warning about something *written* belongs to the line, not to each
 * element the line produced. materialize runs again under every parent and
 * once per expanded id, so `rack R[01..40] u=abc` inside four rows is one
 * mistake and 160 warnings -- enough to push every other warning out of the
 * load report, which caps its detail lines.
 */
function warnOnce(model, key, message) {
  let seen = warnedOnce.get(model);
  if (!seen) warnedOnce.set(model, (seen = new Set()));
  if (seen.has(key)) return;
  seen.add(key);
  model.warnings.push(message);
}

function noteUnresolved(text, what, ctx, model, line) {
  if (!PLACEHOLDER.test(text)) return;
  warnOnce(model, `ph\u0000${line}\u0000${text}`,
    `line ${line}: ${what} "${text}": no such placeholder here -- `
    + `this line can use ${Object.keys(ctx).sort().map((k) => `{${k}}`).join(' ')}`);
}

function materialize(syn, parent, model) {
  const baseCtx = contextFor(parent);
  const spec = syn.idSpec ? subst(syn.idSpec, baseCtx) : null;
  // The id spec is substituted before the ids exist, so {id} and {i} are not
  // available to it -- they belong on an attribute, as `id=u{id}` does.
  if (spec) noteUnresolved(spec, 'id', baseCtx, model, syn.line);

  let ids;
  try {
    ids = spec ? expand(spec) : [`${syn.kind}${(parent ? parent.children.length : 0) + 1}`];
  } catch (err) {
    model.warnings.push(`line ${syn.line}: ${err.message}`);
    return;
  }
  // A spec that expands to nothing takes the whole declaration with it, along
  // with everything indented under it -- `rack r[,]` used to leave no trace.
  if (!ids.length) {
    model.warnings.push(`line ${syn.line}: ${syn.kind} "${syn.idSpec}" expands to no ids -- `
      + 'nothing was created for this line or the lines under it');
    return;
  }

  const attrEntries = Object.entries(syn.attrs);
  // Only lines that number themselves take a number: a ToR line beside the
  // server line it shares a block with does not use one up.
  const usesSeq = attrEntries.some(([, v]) => SEQ_USE.test(v)) || syn.tags.some((t) => SEQ_USE.test(t));

  // A node holding other elements is almost always a slipped indent: a line at
  // the same depth as its rack becomes the rack's sibling, and everything below
  // it becomes the node's children -- racks empty out and the "contents" draw
  // beside them. A deliberate container should use a non-node kind (chassis,
  // shelf, ...), which draws as one and stays silent here.
  if (syn.kind === 'node' && syn.children.length) {
    const seen = model.nestedWarned || (model.nestedWarned = new Set());
    if (!seen.has(syn.line)) {
      seen.add(syn.line);
      const inner = syn.children[0];
      model.warnings.push(
        `line ${syn.line}: node "${syn.idSpec ?? syn.kind}" contains the lines below it`
        + ` (from line ${inner.line}) — nodes rarely contain elements; if the indentation`
        + ` slipped, children sit deeper than their parent and siblings align`);
    }
  }

  for (let i = 0; i < ids.length; i++) {
    const rawId = ids[i];
    // `{rack}` means the nearest rack -- and on a rack's own line that is the
    // rack itself, so `dcm [1,2] name=dcm-{dcm}` names dcm-1 and dcm-2. It
    // used to name only the enclosing ones, so a placeholder for the line's
    // own kind reached the floor plan as literal text. The built-in names
    // ({id}, {i}, {parent}, ...) still win over a kind that shares one.
    const ctx = { ...baseCtx };
    if (!CONTEXT_NAMES.has(syn.kind)) ctx[syn.kind] = rawId;
    // {i} restarts under every parent; {seq} carries on. `rack [1..5]
    // id=R{seq}` under `row [1..4]` is R1-R5, then R6-R10, ... -- numbers
    // unique across the floor from one line, not one block per row. seq=
    // may itself carry a placeholder (seq=row{row} counts per row), so the
    // count is taken from it once it is substituted, below.
    Object.assign(ctx, { id: rawId, i: i + 1, i0: i, n: ids.length, seq: 0, kind: syn.kind });
    let numbered = null;
    if (usesSeq) {
      const series = syn.attrs.seq !== undefined ? { seq: subst(syn.attrs.seq, ctx) } : {};
      numbered = nextSeq(syn, series, model, parent);
      ctx.seq = numbered.n;
    }
    let attrs = syn.attrs;
    let dynamic = false;
    for (const [, v] of attrEntries) if (v.includes('{')) { dynamic = true; break; }
    if (dynamic) {
      attrs = {};
      for (const [k, v] of attrEntries) {
        attrs[k] = subst(v, ctx);
        noteUnresolved(attrs[k], `${k}=`, ctx, model, syn.line);
      }
    }
    // if= makes the line's element only where it holds: one block for four
    // rows, and the first row's rack 12 filled while the others stand empty.
    // It is a decision about the line, not a fact about the element, so it
    // is not kept among the element's attributes.
    if (syn.attrs.if !== undefined) {
      if (!conditionHolds(syn.attrs.if, ctx, model, syn.line)) {
        if (numbered) numbered.giveBack();
        continue;
      }
      if (attrs === syn.attrs) attrs = { ...attrs };
      delete attrs.if;
    }
    const tags = syn.tags.some((t) => t.includes('{'))
      ? syn.tags.map((t) => {
        const out = subst(t, ctx);
        noteUnresolved(out, 'tag +', ctx, model, syn.line);
        return out;
      })
      : syn.tags;
    const id = attrs.id || rawId;

    // What was written, not what it expanded to: the warnings below name the
    // spec so a range of forty racks reads as the one line that needs editing.
    const wrote = `"${syn.idSpec ?? syn.kind}"`;
    checkDir(attrs, wrote, model, syn.line);
    checkAlign(attrs, wrote, model, syn.line);
    checkSpread(attrs, wrote, model, syn.line);
    checkFacing(attrs, wrote, model, syn.line);
    checkFlush(attrs, wrote, model, syn.line);
    checkAnchor(attrs, wrote, model, syn.line);
    checkCables(attrs, wrote, model, syn.line);
    checkNumbers(attrs, wrote, model, syn.line);
    checkNumbers(attrs, wrote, model, syn.line, ELEMENT_REALS, false);
    checkNumbers(attrs, wrote, model, syn.line, ELEMENT_WHOLE);
    checkUnits(attrs, wrote, model, syn.line);
    checkColor(attrs, wrote, model, syn.line);

    // What the details part gives this element, applied as if written at
    // the end of its line: after the line's own checks (the details line had
    // its own), and before its model's datasheet, which a line's values
    // override. A new object, never the line's: a range's elements share it.
    const key = claimKey(parent, id, model, syn.line);
    let ownTags = tags;
    const detail = model.detailsByPath ? model.detailsByPath.get(key) : undefined;
    if (detail) ({ attrs, tags: ownTags } = withDetail(attrs, tags, detail, model, syn.line));

    // What apply rules whose selectors picked it give it (DV-050): its own
    // where its line and its details do not say, so they win over its
    // model's, which come next -- and a rule may give it its model=.
    const given = model.applyByKey ? model.applyByKey.get(key) : undefined;
    let applied = null;
    if (given) {
      const took = [];
      for (const k of Object.keys(given.attrs)) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) took.push([k, given.attrs[k], given.from[k]]);
      }
      for (const [tag, line] of given.tags) if (!ownTags.includes(tag)) took.push([`+${tag}`, null, line]);
      attrs = { ...given.attrs, ...attrs };
      ownTags = [...given.tags.map(([tag]) => tag).filter((t) => !ownTags.includes(t)), ...ownTags];
      applied = { lines: given.lines, took };
    }

    // model= names a device defined once with a `model` line: its settings
    // and tags are this element's too, where it does not set its own.
    // Checked on the model's own line, not again on every device using it.
    // A model whose name is a pattern serves every model= it matches (DV-049).
    if (attrs.model !== undefined && model.models.size) {
      const def = modelFor(model, attrs.model);
      if (def) {
        attrs = { ...def.attrs, ...attrs };
        ownTags = [...def.tags, ...ownTags];
        if (model.modelsUsed) model.modelsUsed.add(def);
      } else {
        const guess = nearest(String(attrs.model), [...model.models.values()].map((d) => d.name));
        if (guess) {
          warnOnce(model, `model\u0000${syn.line}`, `line ${syn.line}: ${wrote}: model=${attrs.model} is not a model `
            + `defined here -- did you mean ${guess}? Kept as a note`);
        }
      }
    }

    const el = makeElement(syn.kind, id, key, parent, attrs, ownTags, model);
    if (detail) model.details.elements.set(el, detail);
    if (applied) model.applied.set(el, applied);
    readLabel(el, attrs, wrote, model, syn.line);
    readTileRoom(el, attrs, wrote, model, syn.line, roomLineBelow(syn));
    checkShift(el, attrs, wrote, model, syn.line);
    readTray(el, attrs, wrote, model, syn.line, !syn.children.length);
    placeOnTile(el, attrs, wrote, model, syn.line, !syn.children.length);
    claimCell(el, attrs, wrote, model, syn.line);
    // Which way a rack faces (DV-023): its own facing=, or the nearest one
    // above it that could be read. Only racks have a front to draw.
    if (el.kind === 'rack') {
      const facing = facingOf(el);
      if (facing) el.facing = facing.side;
    }

    // U-slot bookkeeping. Auto-placed children take the lowest run of free slots
    // that fits, so an explicitly placed `tor at=42` does not shove the rest of
    // the rack upward regardless of the order the lines are written in.
    if (parent && parent.kind === 'rack') {
      const used = parent.uUsed || (parent.uUsed = new Set());
      const size = intAttr(attrs.u ?? attrs.size, 1, NUMBERS.size);
      let at;
      if (attrs.at !== undefined) {
        at = intAttr(attrs.at, 1, NUMBERS.at);
      } else {
        at = 1;
        outer: for (;; at++) {
          for (let s = at; s < at + size; s++) if (used.has(s)) continue outer;
          break;
        }
      }
      for (let s = at; s < at + size; s++) used.add(s);
      el.uAt = at;
      el.uSize = size;

      // A node above the rack's declared height draws outside it -- usually an
      // at= copied from a taller rack's example. Warn on the node's own line,
      // which is the one to edit, and once per line however many racks the
      // enclosing range expanded to.
      const rackU = intAttr(parent.attrs.u, 0, NUMBERS.u);
      if (rackU && at + size - 1 > rackU) {
        const seen = model.overflowWarned || (model.overflowWarned = new Set());
        if (!seen.has(syn.line)) {
          seen.add(syn.line);
          model.warnings.push(
            `line ${syn.line}: node "${id}" reaches U${at + size - 1}, above rack "${parent.id}"`
            + ` u=${rackU} — raise the rack's u= or lower the node's at=`);
        }
      }
    }

    el.line = syn.line;
    if (syn.labels) for (const label of syn.labels) placeGridLabel(el, label, model);
    if (syn.aisles) for (const aisle of syn.aisles) placeGridAisle(el, aisle, model);
    for (const child of syn.children) materialize(child, el, model);
    // Which of its children took which cell matters only while they are made.
    if (el.cellTaken) el.cellTaken = undefined;
    // A tile room's trays (DV-032), now that everything in it is on its floor.
    if (el.tiles && el.tiles.trays.length) checkTrays(el, model);
    // layout= above room lines where no room was made (each an if= that did
    // not hold): reported once the whole file is made, if no element its
    // line made has a room beneath it.
    if (el.layoutSaid && el.kind !== 'room') {
      const lines = model.layoutAbove || (model.layoutAbove = new Map());
      const seen = lines.get(syn.line);
      if (!seen) lines.set(syn.line, { el, raw: attrs.layout, what: wrote, found: roomBelow(el) });
      else if (!seen.found) seen.found = roomBelow(el);
    }

    if (el.kind === 'rack') {
      // A u= that cannot be used falls back to 0, meaning "no declared
      // height" -- a negative one used to draw a rack of negative height.
      const declared = intAttr(el.attrs.u, 0, NUMBERS.u);
      let used = 0;
      for (const c of el.children) used = Math.max(used, (c.uAt || 1) + (c.uSize || 1) - 1);
      el.uHeight = declared || Math.max(used, 42);
      el.uUsed = undefined;
      el.tagCache = undefined;
    }
  }
}

/**
 * Labels on the floor (DV-034), and aisles marked on it (DV-056), written
 * where there is no floor: at the top of the file, under no line, or under a
 * net, link, title or model line, which draw nothing. Each is one warning,
 * and left out.
 */
const DIRECTIVES = new Set(['net', 'link', 'title', 'model']);
function strayLabels(syntax, model) {
  const stray = (node, why) => {
    for (const { line } of node.labels || []) {
      warnOnce(model, `glabel\u0000${line}`, `line ${line}: #~label ${why} -- indent it under the room with `
        + 'layout=tiles it stands in, or under anything in that room; left out');
    }
    for (const { line } of node.aisles || []) {
      warnOnce(model, `gaisle\u0000${line}`, `line ${line}: #~aisle ${why} -- indent it under the room with `
        + 'layout=tiles it is in, or under anything in that room; left out');
    }
  };
  stray(syntax, 'is under no line');
  const visit = (node) => {
    for (const child of node.children) {
      if (DIRECTIVES.has(child.kind)) stray(child, `is under a ${child.kind} line, which is not on the floor`);
      visit(child);
    }
  };
  visit(syntax);
}

// ------------------------------------------------------------------- details

// What a details line may not set. On an element: what places it, sizes it,
// numbers it or decides whether it is made at all -- its details say what it
// is, never where, so the floor plan is the same with or without them. A
// rack's tile (grid= or front_grid=), footprint=, facing=, flush=, anchor= and shift=, its room's layout=, tile_start=,
// tile= and floor (extent=, outline=, columns=, doors=, nogo=), a cable tray's
// perimeter= (DV-032), and the cell= an element takes in its parent's grid
// are where, too. (A tray's width= and level= say what it is, as a datasheet
// does, so its details may give them.)
// On a cable: its link rule's options, which make the cables.
export const DETAIL_REFUSED = new Set([
  'id', 'u', 'w', 'at', 'size', 'cols', 'dir', 'gap', 'align', 'seq', 'if', 'cables', 'model',
  'layout', 'tile_start', 'grid', 'front_grid', 'cell', 'spread', 'tile', 'footprint', 'facing', 'flush', 'anchor', 'shift',
  'extent', 'outline', 'columns', 'doors', 'nogo', 'perimeter',
]);
export const CABLE_DETAIL_REFUSED = LINK_OPTS;

/** "-- did you mean X?" for a path that differs from one there is only in its case, or ''. */
function pathHint(model, path) {
  if (!model.byLowerKey) {
    model.byLowerKey = new Map();
    for (const el of model.all) {
      const k = el.key.toLowerCase();
      if (!model.byLowerKey.has(k)) model.byLowerKey.set(k, el.key);
    }
  }
  const near = model.byLowerKey.get(String(path).toLowerCase());
  return near ? ` -- did you mean ${near}? Paths are matched as written` : '';
}

/**
 * The details lines, read and checked once each: element details by path,
 * and cable details in the order they are written. A mistake is reported on
 * its own line, and what it got wrong is left out rather than guessed at.
 */
function readDetails(lines, model) {
  const byPath = new Map();
  const cables = [];
  for (const d of lines) {
    const cable = d.kind === 'cable';
    const head = [];
    let i = 0;
    while (i < d.tokens.length && head.length < (cable ? 3 : 1) && !isAttrToken(d.tokens[i])) head.push(d.tokens[i++]);
    if (head.length < (cable ? 3 : 1)) {
      model.warnings.push(cable
        ? `line ${d.line}: #~cable needs a net and the paths of the cable's two ends, as in `
          + '#~cable data hall/a/r01/u05 hall/a/r01/leaf1 ports="eth0 <-> Ethernet5" -- ignored'
        : `line ${d.line}: #~detail needs the path of the element it is for, as in `
          + '#~detail hall/a/r01/u05 serial=SN123 -- ignored');
      continue;
    }
    const { attrs, tags } = readAttrs(d.tokens.slice(i));
    const what = `#~${d.kind} ${head.join(' ')}`;
    const refused = cable ? CABLE_DETAIL_REFUSED : DETAIL_REFUSED;
    // tile_row= and tile_col= are no longer read anywhere (DV-040), and a
    // details line never placed anything: said once, as the line's own.
    const old = cable ? [] : OLD_TILE_KEYS.filter((key) => attrs[key] !== undefined);
    if (old.length) {
      model.warnings.push(`line ${d.line}: ${what}: ${old.map((key) => `${key}=`).join(' and ')} ${old.length === 2 ? 'are' : 'is'} `
        + 'no longer read (3.0.0), and a tile is written as one value, grid=R154, on the element’s own line -- ignored');
      for (const key of old) delete attrs[key];
    }
    for (const key of Object.keys(attrs)) {
      if (!refused.has(key)) continue;
      model.warnings.push(`line ${d.line}: ${what}: ${key}= `
        + (cable ? 'makes the cables, so it belongs on the link line'
          : 'shapes the floor plan, so it belongs on the element’s own line')
        + ', not in the details -- ignored');
      delete attrs[key];
    }
    if (cable) {
      cables.push({ net: head[0], ends: [head[1], head[2]], attrs, tags: tags.map((t) => t.toLowerCase()), line: d.line });
      continue;
    }
    // Checked here, once, the way a model line is: what the element's own
    // line checks, it checks again only for the values written there.
    checkNumbers(attrs, what, model, d.line, ELEMENT_REALS, false);
    checkNumbers(attrs, what, model, d.line, ELEMENT_WHOLE);
    checkUnits(attrs, what, model, d.line);
    checkColor(attrs, what, model, d.line);
    const path = head[0];
    const had = byPath.get(path);
    if (had) {
      model.warnings.push(`line ${d.line}: ${what}: this element's details are on line ${had.line} already -- `
        + 'this line is ignored');
      continue;
    }
    byPath.set(path, { path, attrs, tags, line: d.line, used: false });
  }
  return { byPath, cables };
}

/**
 * A line's attributes and tags with its element's details added, as if they
 * were written at the end of the line. A key the line sets itself is kept as
 * the line has it, and said: two values for one key is a mistake, and which
 * one was meant cannot be known.
 */
function withDetail(attrs, tags, detail, model, line) {
  detail.used = true;
  const merged = { ...attrs };
  for (const key of Object.keys(detail.attrs)) {
    if (Object.prototype.hasOwnProperty.call(attrs, key)) {
      warnOnce(model, `detail\u0000${detail.line}\u0000${key}`, `line ${detail.line}: #~detail ${detail.path}: `
        + `${key}= is on the element's own line too (line ${line}) -- its ${key}=${attrs[key]} is kept`);
      continue;
    }
    merged[key] = detail.attrs[key];
  }
  return { attrs: merged, tags: detail.tags.length ? [...tags, ...detail.tags] : tags };
}

/** Element details that found no element, each said on its own line. */
function unusedDetails(byPath, model) {
  for (const d of byPath.values()) {
    if (d.used) continue;
    model.warnings.push(`line ${d.line}: #~detail ${d.path}: no element has that path${pathHint(model, d.path)} -- ignored`);
  }
}

/**
 * Each cable detail onto its cable: the cables of its net between its two
 * ends, in the order they were made, the first line to the first cable --
 * so the two cables of a count=2 pair take one line each.
 */
function applyCableDetails(cables, model) {
  if (!cables.length) return;
  const byPair = new Map();
  for (const link of model.links) {
    const key = `${link.net}\u0000${link.a.n}\u0000${link.b.n}`;
    const list = byPair.get(key);
    if (list) list.push(link);
    else byPair.set(key, [link]);
  }
  const taken = new Map();
  for (const c of cables) {
    const what = `#~cable ${c.net} ${c.ends.join(' ')}`;
    const missing = c.ends.find((p) => !model.byKey.has(p));
    if (missing !== undefined) {
      model.warnings.push(`line ${c.line}: ${what}: no element has the path ${missing}${pathHint(model, missing)} -- ignored`);
      continue;
    }
    const [from, to] = c.ends.map((p) => model.byKey.get(p));
    const [x, y] = from.n < to.n ? [from, to] : [to, from];
    const key = `${c.net}\u0000${x.n}\u0000${y.n}`;
    const list = byPair.get(key);
    if (!list) {
      model.warnings.push(`line ${c.line}: ${what}: ${model.nets.has(c.net) ? `no cable of net ${c.net} joins those two`
        : `there is no net called ${c.net}`} -- ignored`);
      continue;
    }
    const k = taken.get(key) || 0;
    if (k >= list.length) {
      model.warnings.push(`line ${c.line}: ${what}: ${list.length === 1 ? 'one cable joins' : `${list.length} cables join`} `
        + `those two on net ${c.net}, and this is detail line ${k + 1} for them -- ignored`);
      continue;
    }
    taken.set(key, k + 1);
    model.details.cables.set(list[k], { attrs: c.attrs, tags: c.tags, line: c.line, from, to });
  }
}

// --------------------------------------------------------------------- links

function groupKeyFor(el, scope) {
  if (!scope || scope === 'dc' || scope === '*') return '';
  for (let p = el; p; p = p.parent) if (p.kind === scope) return p.key;
  return null;   // element is outside the requested scope; it links to nothing
}

// Every warning that can name its source line does, so the editor can jump
// there when the line is clicked.
const at = (rule) => (rule.line ? `line ${rule.line}: ` : '');

/**
 * Why a scoped rule wired nothing, when it was the scope: each group holds
 * one side only. ToRs in the rack rows and spines in a row of their own share
 * no row, so `scope=row` pairs nothing. The kind that does hold both is the
 * nearest one the two have in common -- or none, and the rule wants no scope.
 */
function scopeAdvice(rule, a, b) {
  const plain = `check scope=${rule.scope}`;
  if (!a || !b || a === b) return plain;
  const mine = new Set();
  for (let p = a.parent; p; p = p.parent) mine.add(p);
  let common = null;
  for (let p = b.parent; p; p = p.parent) if (mine.has(p)) { common = p; break; }
  const holds = groupKeyFor(a, rule.scope) !== null && groupKeyFor(a, rule.scope) === groupKeyFor(b, rule.scope);
  if (holds) return plain;
  const where = common && common.parent ? `scope=${common.kind}, or ` : '';
  return `scope=${rule.scope} wires each ${rule.scope} on its own, and no ${rule.scope} holds both `
    + `"${rule.selA}" and "${rule.selB || rule.selA}" (${a.path} and ${b.path} are in different ones) -- `
    + `use ${where}no scope= at all`;
}

/**
 * The runs a `splice=N` rule gathers: N consecutive matches at a time, and
 * never across a parent -- a harness is cut for the servers in one rack, not
 * for the last two of one rack and the first two of the next. Consecutive
 * means physically, so rack children go in U order from the bottom, whatever
 * order the lines declaring them were written in.
 */
function spliceRuns(els, size) {
  const byParent = new Map();
  for (const el of els) {
    let list = byParent.get(el.parent);
    if (!list) byParent.set(el.parent, (list = []));
    list.push(el);
  }
  const runs = [];
  for (const list of byParent.values()) {
    list.sort((x, y) => ((x.uAt ?? Infinity) - (y.uAt ?? Infinity)) || x.n - y.n);
    for (let i = 0; i < list.length; i += size) runs.push(list.slice(i, i + size));
  }
  return runs;
}

// A file wired one `link` line per cable has tens of thousands of rules, and
// each tested its selectors against every element on the floor: minutes to
// load. Rules are wired from the few elements their selectors could select
// instead -- found in an index (selectorIndex), or, for a selector the index
// cannot narrow, by testing every element once for that selector rather than
// once per rule that names it. Either way the compiled selector still decides,
// so a rule wires exactly what it did when every element was tested.
//
// `scan` tests every element for every rule, as before; the tests compare the
// two.
const SCANNED_MAX = 4000000;   // elements kept from scans, ~32 MB at most

function buildLinks(rules, model, { scan = false } = {}) {
  const seen = new Set();
  const links = [];
  const splices = [];
  model.splices = splices;
  model.all.forEach((el, i) => { el.n = i; });
  let netIndex = 0;

  const started = performance.now();
  let scans = 0;
  const lookup = scan ? null : selectorIndex(model.all);
  const compiled = new Map();
  const compile = (selector) => {
    let match = compiled.get(selector);
    if (!match) compiled.set(selector, (match = compileSelector(selector)));
    return match;
  };
  // What a selector the index cannot narrow selects, tested once and kept
  // while there is room; past that, tested again when it is next named.
  const scanned = new Map();
  let kept = 0;
  const candidatesOf = (selector, match) => {
    const list = lookup(selector);
    if (list) return list;
    let hit = scanned.get(selector);
    if (hit) return hit;
    hit = model.all.filter(match);
    scans++;
    if (kept + hit.length <= SCANNED_MAX) {
      scanned.set(selector, hit);
      kept += hit.length;
    }
    return hit;
  };
  // Two lists in floor-plan order, as one.
  const merge = (x, y) => {
    if (!y.length || x === y) return x;
    if (!x.length) return y;
    const out = [];
    let i = 0;
    let j = 0;
    while (i < x.length && j < y.length) {
      if (x[i].n < y[j].n) out.push(x[i++]);
      else if (y[j].n < x[i].n) out.push(y[j++]);
      else { out.push(x[i++]); j++; }
    }
    while (i < x.length) out.push(x[i++]);
    while (j < y.length) out.push(y[j++]);
    return out;
  };

  for (const rule of rules) {
    netIndex++;
    // The last parseInt in the codebase, with the same failure the layout
    // attributes had: cap=abc was NaN, and `made >= NaN` is false forever, so
    // it meant no cap at all; cap=1e6 read as 1 and wired a single cable.
    const cap = intAttr(rule.cap, DEFAULT_CAP, LINK_NUMBERS.cap);
    const mode = rule.mode || (rule.selB ? 'star' : 'mesh');
    // A splice gathers the first selector's matches onto shared cables to the
    // second, so it means something only for a star between two selectors.
    // Anywhere else it would be quietly ignored, which reads as a rule that
    // worked and a drawing that forgot.
    let splice = intAttr(rule.splice, 0, LINK_NUMBERS.splice);
    if (splice && (mode !== 'star' || !rule.selB)) {
      model.warnings.push(`${at(rule)}net "${rule.net}": splice= gathers the first selector's `
        + 'matches onto cables to the second, so it needs two selectors and mode=star -- ignored');
      splice = 0;
    }
    // A cable's capacity is its rule's gbps=, or else its net's; a rule that
    // gives none and a net that gives none leave it unknown, which is not
    // zero -- the cable-load view says so rather than painting it full.
    const net = model.nets.get(rule.net);
    const gbps = numAttr(rule.gbps, null, LINK_REALS.gbps) ?? (net ? net.gbps : null);
    // count=: cables per pair -- a bundle's members, each its own cable of
    // gbps=, so a flow hashed onto one fills that one. A splice's cable is
    // shared by its members already, so a bundle of them means nothing.
    let count = intAttr(rule.count, 1, LINK_NUMBERS.count);
    if (count > 1 && splice) {
      model.warnings.push(`${at(rule)}net "${rule.net}": count= makes parallel cables between each pair, `
        + 'and a splice shares one cable between several -- count= ignored');
      count = 1;
    }
    const weight = numAttr(rule.weight, 1, LINK_REALS.weight);
    // A scope that names no kind in the layout groups nothing, so the rule
    // wires nothing: `scope=rw` for `scope=row`. Name the kinds there are.
    let badScope = false;
    if (rule.scope && rule.scope !== 'dc' && rule.scope !== '*' && !model.counts.has(rule.scope)) {
      badScope = true;
      const kinds = [...model.counts.keys()];
      const guess = nearest(rule.scope, kinds);
      model.warnings.push(`${at(rule)}net "${rule.net}": scope=${rule.scope} is not a kind in this layout`
        + `${guess ? ` -- did you mean scope=${guess}?` : ''} The kinds here are ${kinds.join(', ')}`);
    }
    let made = 0;
    let unpaired = 0;
    let matchedA = 0;
    let matchedB = 0;
    const matchA = compile(rule.selA);
    const matchB = rule.selB ? compile(rule.selB) : null;

    // Every element, or only those the two selectors could select: no other
    // element matches either, so testing it would change nothing.
    const candidates = scan ? model.all
      : merge(candidatesOf(rule.selA, matchA), matchB ? candidatesOf(rule.selB, matchB) : []);

    const groups = new Map();
    let firstA = null;
    let firstB = null;
    for (const el of candidates) {
      const a = matchA(el);
      const b = matchB ? matchB(el) : false;
      if (!a && !b) continue;
      if (a) { matchedA++; firstA = firstA || el; }
      if (b) { matchedB++; firstB = firstB || el; }
      const gk = groupKeyFor(el, rule.scope);
      if (gk === null) continue;
      let g = groups.get(gk);
      if (!g) groups.set(gk, (g = { a: [], b: [] }));
      if (a) g.a.push(el);
      if (b) g.b.push(el);
    }

    const emit = (a, b) => {
      if (!a || !b || a === b || made >= cap) return null;
      const [x, y] = a.n < b.n ? [a, b] : [b, a];
      const sig = netIndex * 0x100000000000 + x.n * 0x100000 + y.n;
      if (seen.has(sig)) return null;
      seen.add(sig);
      if (x.links === NO_LINKS) x.links = [];
      if (y.links === NO_LINKS) y.links = [];
      let first = null;
      for (let k = 0; k < count; k++) {
        const link = { net: rule.net, a: x, b: y, gbps, weight };
        links.push(link);
        x.links.push(link);
        y.links.push(link);
        first = first || link;
      }
      made++;
      return first;
    };

    for (const g of groups.values()) {
      const A = g.a;
      const B = matchB ? g.b : g.a;
      if (mode === 'star' && splice) {
        // Each run of matches shares one cable to each element on the other
        // side. The links stay what they are -- server to ToR, counted and
        // isolated as before -- and carry the splice they travel through.
        for (const group of spliceRuns(A, splice)) {
          for (const b of B) {
            const sp = { net: rule.net, to: b, members: [], links: [] };
            for (const a of group) {
              const link = emit(a, b);
              if (!link) continue;
              sp.members.push(a);
              sp.links.push(link);
            }
            // One cable is not a splice; a run of one is just a cable.
            if (sp.links.length < 2) continue;
            for (const link of sp.links) link.splice = sp;
            splices.push(sp);
          }
        }
      } else if (mode === 'star') {
        for (const a of A) for (const b of B) emit(a, b);
      } else if (mode === 'mesh') {
        for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) emit(A[i], A[j]);
      } else if (mode === 'chain' || mode === 'ring') {
        for (let i = 0; i + 1 < A.length; i++) emit(A[i], A[i + 1]);
        if (mode === 'ring' && A.length > 2) emit(A[A.length - 1], A[0]);
      } else if (mode === 'pair') {
        if (matchB) {
          // Pairing stops at the shorter side, and the surplus used to go
          // without a word: three servers and one ToR wired one cable and
          // ignored two, which reads as a rule that worked.
          for (let i = 0; i < Math.min(A.length, B.length); i++) emit(A[i], B[i]);
          unpaired += Math.abs(A.length - B.length);
        } else {
          // One selector pairs consecutive matches off (1-2, 3-4, ...); joining
          // A[i] to B[i] with B === A would pair every element with itself,
          // which emit drops -- a rule that could never wire anything.
          // An odd count leaves one over, and that is inherent rather than a
          // mistake: five things cannot be paired. Only two selectors of
          // different lengths are worth reporting -- there the rule asked for
          // a correspondence between sets that do not correspond.
          for (let i = 0; i + 1 < A.length; i += 2) emit(A[i], A[i + 1]);
        }
      } else {
        model.warnings.push(`${at(rule)}unknown link mode "${mode}"`);
      }
    }

    if (made >= cap) model.warnings.push(`${at(rule)}net "${rule.net}": link rule hit the cap of ${cap}`);

    // Counted across every scope group and said once: with scope=rack this is
    // the same mistake forty times over, not forty mistakes.
    if (unpaired) {
      model.warnings.push(`${at(rule)}net "${rule.net}": mode=pair takes the first match of `
        + `each selector, then the second, and so on -- the two sides are different `
        + `lengths, so ${unpaired} element${unpaired === 1 ? '' : 's'} had nothing to pair `
        + `with and ${unpaired === 1 ? 'was' : 'were'} left unwired. `
        + 'mode=star wires every one of them to every element on the other side.');
    }

    // A mistyped selector matches nothing and the rule silently wires nothing,
    // which reads as "no cables" rather than "typo" -- so say which it was.
    if (!matchedA) {
      model.warnings.push(`${at(rule)}net "${rule.net}": selector "${rule.selA}" matched no elements`);
    } else if (matchB && !matchedB) {
      model.warnings.push(`${at(rule)}net "${rule.net}": selector "${rule.selB}" matched no elements`);
    } else if (!made && !badScope) {
      model.warnings.push(
        `${at(rule)}net "${rule.net}": rule matched ${matchedA + matchedB} elements but wired nothing`
        + (rule.scope ? ` — ${scopeAdvice(rule, firstA, firstB || firstA)}` : ''));
    }
  }

  // How long wiring took, and how many selectors had to be tested against
  // every element to do it: a slow load can then say why (slowLinksNotice).
  model.linkStats = { rules: rules.length, scans: scan ? rules.length : scans, ms: performance.now() - started };
  return links;
}

// ---------------------------------------------------------------------- main

/**
 * Does this text open like a floor plan?
 *
 * For a file whose *name* says nothing -- no extension, or one this viewer
 * does not know -- so that `floor` is read as the layout it is rather than as
 * a results file that turns out to hold nothing. Deliberately narrow: a
 * layout's root line, and nothing else. Every other file keeps being read the
 * way its contents say, which is what makes the name not matter.
 */
export function looksLikeLayout(text) {
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    return /^(dc|title|model|apply)\s+\S/i.test(line);
  }
  return false;
}

// An apply rule (DV-050): `apply SELECTOR settings...` gives every element
// the selector picks the settings and tags after it, wherever the element's
// own line does not say. The selector is the line's first token, written as a
// link rule's is; the rest is read as a model line is, and checked once,
// here. A rule may not say what decides which elements there are or what
// they are called, since it is matched against them.
export const APPLY_REFUSED = new Set(['id', 'if', 'seq']);

function readApplyRule(child, model) {
  const line = child.line;
  const selector = child.idSpec ?? child.tokens[0];
  if (child.children.length) {
    model.warnings.push(`line ${line}: apply holds nothing, so the lines under it (from line ${child.children[0].line}) `
      + 'are read as if they were not indented under it');
  }
  if (!selector) {
    model.warnings.push(`line ${line}: apply needs a selector and the settings it gives, as in `
      + 'apply kind=rack,id=A_HC_* footprint=600x1200mm');
    return null;
  }
  const what = `apply "${selector}"`;
  const { attrs, tags } = readAttrs(child.idSpec !== null ? child.tokens : child.tokens.slice(1));
  for (const key of Object.keys(attrs)) {
    if (!APPLY_REFUSED.has(key)) continue;
    model.warnings.push(`line ${line}: ${what}: ${key}= decides which elements there are or what they are called, `
      + 'and a rule picks from them, so it cannot give it -- ignored');
    delete attrs[key];
  }
  if (!Object.keys(attrs).length && !tags.length) {
    model.warnings.push(`line ${line}: ${what} gives nothing -- write the settings after the selector, `
      + 'as in apply kind=rack,id=A_HC_* footprint=600x1200mm');
    return null;
  }
  checkNumbers(attrs, what, model, line);
  checkNumbers(attrs, what, model, line, ELEMENT_REALS, false);
  checkNumbers(attrs, what, model, line, ELEMENT_WHOLE);
  checkUnits(attrs, what, model, line);
  checkColor(attrs, what, model, line);
  checkDir(attrs, what, model, line);
  checkAlign(attrs, what, model, line);
  checkSpread(attrs, what, model, line);
  checkFacing(attrs, what, model, line);
  checkFlush(attrs, what, model, line);
  checkAnchor(attrs, what, model, line);
  checkCables(attrs, what, model, line);
  return { selector, attrs, tags, line };
}

// Which elements each rule picks, in `first`, the file made without them, and
// what each element is given, by its key: the later rule's setting where two
// say one, and every rule's tags. A rule that picks nothing is reported on
// its line.
function matchApplyRules(rules, first, model) {
  const byKey = new Map();
  const lookup = selectorIndex(first.all);
  for (const rule of rules) {
    const match = compileSelector(rule.selector);
    const candidates = lookup(rule.selector) || first.all;
    let picked = 0;
    for (const el of candidates) {
      if (!match(el)) continue;
      picked++;
      let given = byKey.get(el.key);
      if (!given) byKey.set(el.key, (given = { attrs: {}, from: {}, tags: [], lines: [] }));
      for (const [k, v] of Object.entries(rule.attrs)) {
        given.attrs[k] = v;
        given.from[k] = rule.line;
      }
      for (const tag of rule.tags) if (!given.tags.some(([t]) => t === tag)) given.tags.push([tag, rule.line]);
      given.lines.push(rule.line);
    }
    if (!picked) {
      model.warnings.push(`line ${rule.line}: apply "${rule.selector}": its selector picks no element, `
        + 'so it gives nothing its settings');
    }
  }
  return byKey;
}

// A `model` line whose name holds * or ? is a pattern (DV-049): `model
// A_HC_* footprint=600x1200mm` is the model of every element whose model=
// it matches, A_HC_45 and A_HC_65 alike, * any run of characters and ? one,
// case ignored, as in a selector. A name defined exactly wins over every
// pattern; of two patterns that match, the one with more characters that are
// not * or ? (the nearer the name it is), and of those the later line.
const MODEL_PATTERNS = new WeakMap();

/** A layout's pattern models, best first, built once per set of models. */
function modelPatterns(models) {
  let patterns = MODEL_PATTERNS.get(models);
  if (patterns) return patterns;
  patterns = [];
  for (const def of models.values()) {
    if (!hasGlob(def.name)) continue;
    patterns.push({ def, re: globToRegExp(def.name), literal: def.name.replace(/[*?]/g, '').length });
  }
  patterns.sort((a, b) => b.literal - a.literal || b.def.line - a.def.line);
  MODEL_PATTERNS.set(models, patterns);
  return patterns;
}

/**
 * The `model` line a model= value takes its settings from, as { name,
 * attrs, tags, line }: the model of that name, else the best pattern model
 * that matches it (DV-049). Null when none does, or the layout has none.
 */
export function modelFor(model, name) {
  const models = model && model.models;
  if (!models || !models.size || name === undefined || name === null) return null;
  const text = String(name);
  const exact = models.get(text.toLowerCase());
  if (exact) return exact;
  for (const p of modelPatterns(models)) if (p.re.test(text)) return p.def;
  return null;
}

// A pattern model that gives nothing its settings is reported once, on its
// own line: no model= matches it, or every one it matches takes a model whose
// name is nearer (an exact one, or a pattern with more of the name written).
function unusedPatterns(model, used) {
  const patterns = modelPatterns(model.models);
  if (!patterns.length) return;
  const named = new Set();
  for (const el of model.all) if (el.attrs.model !== undefined) named.add(String(el.attrs.model));
  for (const { def, re } of patterns) {
    if (used.has(def)) continue;
    const matched = [...named].filter((n) => re.test(n));
    if (!matched.length) {
      model.warnings.push(`line ${def.line}: model "${def.name}": no element's model= matches it, so it gives nothing its settings`);
    } else {
      const shown = matched.slice(0, 3).join(', ') + (matched.length > 3 ? ` and ${matched.length - 3} more` : '');
      model.warnings.push(`line ${def.line}: model "${def.name}": every model= it matches (${shown}) `
        + 'takes a model whose name is nearer, so it gives nothing its settings');
    }
  }
}

// `scan`: wire every link rule by testing every element, as before the index
// (buildLinks). For the tests, which compare the two; nothing else sets it.
//
// `tiles: 'all'` reads every room as a tile room (DV-048): the viewer's tiles
// switch set to every room, for a file that does not say layout=tiles, or
// says it of only some rooms. It is as if every room line, and every line
// with room lines beneath it, said layout=tiles in place of whatever layout=
// it says -- so a rack's grid= places it, and tile_start=, tile= and the
// floor's keys are read from the lines that write them, nearest first, as in
// any tile room. The warnings it raises are this reading's, not the file's:
// the viewer shows the file's own (app.js). Anything else reads the file as
// it is.
//
// `probe`: make the elements and stop, with no apply rules (DV-050): what
// a file's apply rules are matched against. Nothing outside this file sets it.
export function parseLayout(text, { scan = false, tiles = null, probe = false } = {}) {
  const warnings = [];
  const model = {
    // Every room read as a tile room (DV-048), whatever the file says; and
    // whether that made any room one, or read anything, the file does not.
    tilesAll: tiles === 'all',
    tilesForced: false,
    byKey: new Map(),
    all: [],
    nets: new Map(),
    links: [],
    splices: [],
    warnings,
    title: 'datacenter',
    rootTagCache: new Map(),
    // Devices defined once by a `model` line, by name in lower case.
    models: new Map(),
    // What apply rules gave (DV-050): element -> { lines, took }, the rule
    // lines whose selectors picked it and each [key, value, line] it took.
    applied: new Map(),
    // What the details part gave: element -> its #~detail line, cable ->
    // its #~cable line, each { attrs, tags, line } (a cable's with from, to).
    details: { elements: new Map(), cables: new Map() },
  };

  const syntax = buildSyntaxTree(text, warnings);
  const linkRules = [];
  const applyRules = [];
  const elementNodes = [];

  // Every spelling of yes and no a person actually writes. Returns null for
// anything else, so the caller can say so instead of guessing.
const YES = new Set(['true', 'yes', 'y', 'on', '1']);
const NO = new Set(['false', 'no', 'n', 'off', '0']);
const truthy = (value) => {
  const v = String(value).trim().toLowerCase();
  if (YES.has(v)) return true;
  if (NO.has(v)) return false;
  return null;
};

// Pull `net` / `link` / `title` directives out of the tree wherever they appear.
  const sift = (node, into) => {
    for (const child of node.children) {
      if (child.kind === 'net') {
        const name = child.idSpec || 'net';
        // show=/on= decides visibility outright; without it the call is made
        // after the links are built (null = decide by size, below).
        const explicit = child.attrs.show ?? child.attrs.on;
        // `=== 'true'` was the whole vocabulary, so `show=yes`, `show=1` and
        // `show=on` all meant *hidden* -- the exact opposite of what they say.
        // Anything unrecognised now says so rather than quietly meaning no.
        let enabled = null;
        if (explicit !== undefined) {
          enabled = truthy(explicit);
          if (enabled === null) {
            model.warnings.push(`line ${child.line}: net "${name}": `
              + `show=${explicit} is neither yes nor no -- deciding by size instead`);
          }
        }
        // Only solid and dashed are drawn; anything else silently drew solid.
        const style = child.attrs.style;
        if (style !== undefined && style !== 'solid' && style !== 'dashed') {
          model.warnings.push(`line ${child.line}: net "${name}": `
            + `style=${style} is neither solid nor dashed -- drawn solid`);
        }
        checkNumbers(child.attrs, `net "${name}"`, model, child.line, NET_NUMBERS, false);
        checkColor(child.attrs, `net "${name}"`, model, child.line);
        // A net takes a handful of settings, and anything else on its line was
        // dropped without a word -- `gpbs=400` is no capacity at all, and the
        // cable-load view then has nothing to set the traffic against.
        for (const key of Object.keys(child.attrs)) {
          if (NET_KEYS.includes(key)) continue;
          const guess = nearest(key, NET_KEYS);
          model.warnings.push(`line ${child.line}: net "${name}": ${key}= is not a net setting`
            + `${guess ? ` -- did you mean ${guess}=?` : ''} A net takes `
            + `${NET_KEYS.filter((k) => k !== 'on').map((k) => `${k}=`).join(' ')}`);
        }
        // traffic=no: the net is there to be drawn, not to carry what the
        // cable-load view routes -- out-of-band mgmt beside a data fabric,
        // which would otherwise take an equal share of every flow it ties with.
        let traffic = true;
        if (child.attrs.traffic !== undefined) {
          traffic = truthy(child.attrs.traffic);
          if (traffic === null) {
            model.warnings.push(`line ${child.line}: net "${name}": `
              + `traffic=${child.attrs.traffic} is neither yes nor no -- it carries traffic`);
            traffic = true;
          }
        }
        // balance=: how a bond shares a flow over its cables.
        let balance = 'hash';
        if (child.attrs.balance !== undefined) {
          const b = String(child.attrs.balance).toLowerCase();
          if (BALANCES.includes(b)) balance = b;
          else {
            model.warnings.push(`line ${child.line}: net "${name}": balance=${child.attrs.balance} is neither `
              + `${BALANCES.join(' nor ')} -- hashing each connection`);
          }
          if (!child.attrs.bond) {
            model.warnings.push(`line ${child.line}: net "${name}": balance= says how a bond shares, and this net has no bond=`);
          }
        }
        model.nets.set(name, {
          name,
          label: child.attrs.label || name,
          color: child.attrs.color || DEFAULT_NET_COLORS[model.nets.size % DEFAULT_NET_COLORS.length],
          style: child.attrs.style || 'solid',
          width: numAttr(child.attrs.width, 1, NET_NUMBERS.width),
          gbps: numAttr(child.attrs.gbps, null, NET_NUMBERS.gbps),
          traffic,
          // bond=: a host's cables on nets with the same bond are one bond;
          // balance= how it shares a flow over them -- each connection on
          // one cable by its hash, or every flow over them all.
          bond: child.attrs.bond || null,
          balance,
          enabled,
          // Where the net line is (the later one, when there are two): a net
          // only link rules name has none, which is how dcfabric links tells
          // a net it may not declare from one that is the layout's own.
          line: child.line,
        });
      } else if (child.kind === 'link') {
        const positional = [];
        const opts = {};
        for (const tok of child.tokens) {
          const eqAt = tok.indexOf('=');
          const key = eqAt > 0 ? tok.slice(0, eqAt).toLowerCase() : null;
          if (key && LINK_OPTS.has(key)) opts[key] = tok.slice(eqAt + 1);
          else positional.push(tok);
        }
        checkNumbers(opts, `net "${child.idSpec}"`, model, child.line, LINK_NUMBERS);
        checkNumbers(opts, `net "${child.idSpec}"`, model, child.line, LINK_REALS, false);
        const selA = positional.shift();
        const selB = positional.shift();
        // A rule wires at most two selectors and dropped the rest without a
        // word. An option nobody recognises lands here -- `scoope=rack` is
        // indistinguishable from selecting on an attribute called `scoope`,
        // so it cannot be named as a typo, but a third selector can be
        // counted, and counting it catches the same mistake.
        if (positional.length) {
          model.warnings.push(`line ${child.line}: net "${child.idSpec}": a link rule wires two `
            + `selectors, so ${quoteTokens(positional)} did nothing -- `
            + `known options are ${[...LINK_OPTS].join(', ')}`);
        }
        linkRules.push({ net: child.idSpec, line: child.line, selA, selB, ...opts });
      } else if (child.kind === 'title') {
        model.title = child.idSpec || child.attrs.name || model.title;
      } else if (child.kind === 'apply') {
        const rule = readApplyRule(child, model);
        if (rule) applyRules.push(rule);
      } else if (child.kind === 'model') {
        // A device defined once -- a switch's datasheet -- for every element
        // that says model= its name. Its settings are checked here, once.
        const name = child.idSpec;
        if (!name) {
          model.warnings.push(`line ${child.line}: model needs a name, as in model 7050dx4 u=1 +switch gbps=12800`);
        } else {
          if (model.models.has(name.toLowerCase())) {
            model.warnings.push(`line ${child.line}: model "${name}" is defined twice -- the later one is used`);
          }
          const what = `model "${name}"`;
          checkNumbers(child.attrs, what, model, child.line);
          checkNumbers(child.attrs, what, model, child.line, ELEMENT_REALS, false);
          checkNumbers(child.attrs, what, model, child.line, ELEMENT_WHOLE);
          checkUnits(child.attrs, what, model, child.line);
          checkColor(child.attrs, what, model, child.line);
          checkFacing(child.attrs, what, model, child.line);
          checkFlush(child.attrs, what, model, child.line);
          checkAnchor(child.attrs, what, model, child.line);
          model.models.set(name.toLowerCase(), { name, attrs: { ...child.attrs }, tags: child.tags, line: child.line });
          MODEL_PATTERNS.delete(model.models);
        }
      } else {
        into.push(child);
        continue;
      }
      sift(child, into);   // directives may still nest elements underneath them
    }
  };
  sift(syntax, elementNodes);
  strayLabels(syntax, model);
  const details = readDetails(syntax.details, model);
  model.detailsByPath = details.byPath.size ? details.byPath : null;

  // A single top-level element becomes the root; otherwise (several elements,
  // or one line that itself expands to several) synthesise one around them.
  let rootSyn = { kind: 'dc', idSpec: model.title, attrs: {}, tags: [], children: elementNodes, line: 0 };
  if (elementNodes.length === 1) {
    const only = elementNodes[0];
    let n = 1;
    try { n = only.idSpec ? expand(only.idSpec).length : 1; } catch { n = 1; }
    if (n === 1) rootSyn = only;
  }

  // Apply rules (DV-050) are matched against the elements the file makes
  // without them, and what they give is then part of each as it is made.
  if (applyRules.length && !probe) model.applyByKey = matchApplyRules(applyRules, parseLayout(text, { probe: true, tiles }), model);
  model.modelsUsed = new Set();
  if (elementNodes.length) materialize(rootSyn, null, model);
  if (probe) return model;
  model.applyByKey = undefined;
  unusedPatterns(model, model.modelsUsed);
  model.modelsUsed = undefined;
  settleRooms(model);
  if (model.layoutAbove) {
    for (const [line, { el, raw, what, found }] of model.layoutAbove) if (!found) layoutNotAbove(el, raw, what, model, line);
    model.layoutAbove = undefined;
  }
  if (model.detailsByPath) unusedDetails(model.detailsByPath, model);
  model.detailsByPath = undefined;
  model.root = model.all[0] || null;
  if (model.root) model.title = model.root.name;

  // Per-kind tally, in first-seen (outermost-first) order: the one-line answer
  // to "did the expansion produce what I meant" -- 48 racks, not 480.
  model.counts = new Map();
  for (const el of model.all) model.counts.set(el.kind, (model.counts.get(el.kind) || 0) + 1);

  const rules = linkRules.filter((r) => r.net && r.selA);
  for (const rule of rules) {
    if (!model.nets.has(rule.net)) {
      model.nets.set(rule.net, {
        name: rule.net,
        label: rule.net,
        color: DEFAULT_NET_COLORS[model.nets.size % DEFAULT_NET_COLORS.length],
        style: 'solid',
        width: 1,
        gbps: null,
        traffic: true,
        enabled: null,
        line: null,
      });
    }
  }
  model.links = buildLinks(rules, model, { scan });
  applyCableDetails(details.cables, model);
  model.byLowerKey = undefined;
  checkPorts(model);

  // A declared fabric that draws nothing looks like a broken rule, so nets
  // start visible -- except on a floor big enough that half a million cables
  // would swamp the first render, where they start unticked as before.
  // `show=true`/`show=false` (or `on=`) on the net line overrides either way.
  for (const net of model.nets.values()) {
    if (net.enabled === null) net.enabled = model.links.length <= AUTO_SHOW_LINKS;
  }
  model.resolve = makeResolver(model);
  return model;
}

// --------------------------------------------------------------------- ports

// How many cables one port can break out into: eight lanes on a 200G and
// faster port (QSFP-DD, OSFP), four on 40-100G (QSFP), one below.
const lanesOf = (gbps) => (gbps >= 200 ? 8 : gbps >= 40 ? 4 : 1);

/**
 * Whether a device's cables fit its ports=, breakout included: each cable
 * takes a port at least as fast, and a port can be broken out into as many
 * cables of one speed as its lanes and its speed allow -- a 400G port is
 * four 100G cables, or two 200G, or eight 50G. Cables are placed fastest
 * first, each on a port already broken out to its speed where one has room,
 * else on the slowest free port that is fast enough. A cable with no gbps=
 * takes a whole port of any speed. Where the device has a breakout= --
 * its datasheet's most ports of each speed, a limit of the chip's as much
 * as of the cages -- no more cables of a speed than that, and no more in
 * all than the largest of them.
 *
 * @returns { needed, have, faster, over } -- the ports the cables need, the
 *          ports there are, the speed of a cable no port is fast enough for
 *          (or null), and a speed with more cables than breakout= allows,
 *          { gbps, count, max } (or null); or null where the device has no
 *          readable ports=
 */
export function portsUsed(el) {
  const spec = readPorts(el.attrs && el.attrs.ports);
  if (!spec) return null;
  const free = [];
  for (const { count, gbps } of spec) for (let i = 0; i < count; i++) free.push(gbps);
  free.sort((a, b) => a - b);
  const have = free.length;
  const open = [];   // ports broken out: { gbps, lane, left }
  const cables = el.links.map((link) => link.gbps || 0).sort((a, b) => b - a);
  let needed = 0;
  let faster = null;
  for (const g of cables) {
    const shared = g ? open.find((p) => p.lane === g && p.left > 0) : null;
    if (shared) { shared.left--; continue; }
    needed++;
    const at = free.findIndex((speed) => speed >= g);
    if (at < 0) {
      if (g && !spec.some((p) => p.gbps >= g) && faster === null) faster = g;
      continue;
    }
    const speed = free.splice(at, 1)[0];
    const fits = g ? Math.min(lanesOf(speed), Math.floor(speed / g)) : 1;
    if (fits > 1) open.push({ gbps: speed, lane: g, left: fits - 1 });
  }
  let over = null;
  const table = readBreakout(el.attrs.breakout);
  if (table) {
    const bySpeed = new Map();
    for (const g of cables) if (g) bySpeed.set(g, (bySpeed.get(g) || 0) + 1);
    for (const [gbps, count] of bySpeed) {
      const max = table.get(gbps);
      if (max !== undefined && count > max && !over) over = { gbps, count, max };
    }
    let most = 0;
    for (const n of table.values()) most = Math.max(most, n);
    if (!over && cables.length > most) over = { gbps: null, count: cables.length, max: most };
  }
  return { needed, have, faster, over };
}

// Every device with a ports= its cables do not fit, said once per line.
function checkPorts(model) {
  const byLine = new Map();
  for (const el of model.all) {
    if (!el.attrs || el.attrs.ports === undefined || !el.links.length) continue;
    const use = portsUsed(el);
    if (!use || (use.needed <= use.have && use.faster === null && !use.over)) continue;
    const list = byLine.get(el.line) || [];
    list.push([el, use]);
    byLine.set(el.line, list);
  }
  for (const [line, list] of byLine) {
    const [el, use] = list[0];
    const many = list.length > 1 ? `${list.length} devices, ${el.id} among them: ` : '';
    // The plainest reason first: a cable too fast, a speed past its
    // datasheet figure, then too few ports in all.
    let why;
    if (use.faster !== null) why = `${many}${el.id} has a ${use.faster}G cable and no port that fast (ports=${el.attrs.ports})`;
    else if (use.over && use.over.gbps !== null) {
      why = `${many}${el.id} has ${use.over.count} cables of ${use.over.gbps}G, and breaks out to ${use.over.max} of them at most (breakout=${el.attrs.breakout})`;
    } else if (use.needed > use.have) {
      why = `${many}${el.id}'s ${el.links.length} cables need ${use.needed} ports, breakout included, and it has ${use.have} (ports=${el.attrs.ports})`;
    } else if (use.over.gbps === null) {
      why = `${many}${el.id} has ${use.over.count} cables, and breaks out to ${use.over.max} at most (breakout=${el.attrs.breakout})`;
    } else {
      why = `${many}${el.id} has ${use.over.count} cables of ${use.over.gbps}G, and breaks out to ${use.over.max} of them at most (breakout=${el.attrs.breakout})`;
    }
    model.warnings.push(`${line ? `line ${line}: ` : ''}${why}`);
  }
}

// Result files should not have to spell out full paths, so targets resolve by
// exact path, then unique path suffix, then element name. The indexes are built
// on first use: most sessions never resolve anything until results are loaded.
function makeResolver(model) {
  let byLowerKey = null;
  let byLowerName = null;
  let suffixIndex = null;

  let nameCounts = null;

  const build = () => {
    byLowerKey = new Map();
    byLowerName = new Map();
    nameCounts = new Map();
    suffixIndex = new Map();
    for (const el of model.all) {
      byLowerKey.set(el.key.toLowerCase(), el);
      const n = el.name.toLowerCase();
      nameCounts.set(n, (nameCounts.get(n) || 0) + 1);
      if (!byLowerName.has(n)) byLowerName.set(n, el);
      const parts = el.key.toLowerCase().split('/');
      for (let i = 1; i < parts.length; i++) {
        const suffix = parts.slice(i).join('/');
        const bucket = suffixIndex.get(suffix);
        if (bucket) bucket.push(el);
        else suffixIndex.set(suffix, [el]);
      }
    }
  };

  const cache = new Map();

  /**
   * The element a target names, and how many it could have named.
   *
   * A short target is the normal way to write a results file, and short
   * names repeat: a floor of forty racks has forty `u01`s and forty `tor`s.
   * When one matches several the first still wins -- there is nothing better
   * to do -- but `count` says so, and the caller reports it. Silently
   * attributing every reading to whichever element happened to be built
   * first paints one rack and leaves the other thirty-nine grey, which
   * reads as "not measured" rather than "you did not say which".
   */
  const resolveWhere = (target) => {
    if (!target) return { el: null, count: 0 };
    if (!byLowerKey) build();
    const t = String(target).trim().toLowerCase();
    const hit = cache.get(t);
    if (hit) return hit;
    let el = byLowerKey.get(t) || null;
    let count = el ? 1 : 0;      // a full path names exactly one element
    if (!el) {
      const suffix = suffixIndex.get(t);
      if (suffix && suffix.length === 1) {
        [el] = suffix;
        count = 1;
      } else if (byLowerName.has(t)) {
        el = byLowerName.get(t);
        count = nameCounts.get(t) || 1;
      } else if (suffix && suffix.length) {
        [el] = suffix;
        count = suffix.length;
      }
    }
    const found = { el, count };
    cache.set(t, found);
    return found;
  };

  model.resolveWhere = resolveWhere;
  return (target) => resolveWhere(target).el;
}
