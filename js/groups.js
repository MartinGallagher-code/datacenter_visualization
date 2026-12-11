// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Colour by (DV-031): every device of a floor plan put in a group -- by its
// kind, by its name with the numbers taken out, by its tags, or by the value
// of one attribute -- and every group given a colour, so the spines, the
// storage and the GPU servers of a hall stand apart without a colour written
// on any line. Nothing is written to the file: it is a way of looking at it.
//
// Only devices are grouped and counted: the elements with nothing in them
// that are not racks (an empty rack is drawn as a rack, so it is no device).
// A container takes the colour of the group most of the devices in it are
// in, which is what a closed rack, a rack seen from above, or a block at a
// far zoom is filled with, and what a row's faint tinge is.
//
// Everything here is worked out once per layout and choice, never per frame:
// the renderer reads a Map. Pure, so tests/run.mjs can import it.

import { modelFor } from './parse.js';

// The automatic colours, in the order the groups take them: one hue per slot,
// stepped for each theme's floor. The order passes the colour-blind and
// normal-vision separation checks on both floors (#0d1117 and #f6f8fa) for
// any two neighbouring slots; four light-theme slots are under 3:1 against the
// floor, so a device keeps its outline and its name, and the legend and the
// inspector name every group. Red is last, the slot the fewest layouts reach:
// red is also what a failed reading looks like.
export const GROUP_COLORS = {
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
};

// Past the last slot, the rest of the groups share one grey: a ninth hue
// would be too close to one of the eight to tell apart.
export const OTHER_COLOR = { dark: '#6e7681', light: '#8c959f' };

// The three ways of grouping that are not an attribute's value.
export const GROUP_KINDS = ['kind', 'name', 'tag'];

// Keys that place or size an element, or are its colour: grouping by them
// says nothing about what a device is.
const LAYOUT_KEYS = new Set([
  'id', 'name', 'at', 'u', 'w', 'cols', 'dir', 'gap', 'label', 'size', 'seq', 'align', 'if',
  'layout', 'tile_start', 'grid', 'front_grid', 'cell', 'tile', 'footprint', 'shift',
  'extent', 'outline', 'columns', 'doors', 'nogo', 'spread', 'facing', 'flush', 'anchor', 'color',
]);

const CONTAINER_KINDS = new Set(['dc', 'room', 'row', 'rack']);

/**
 * Whether an element is a device: nothing in it, and not a rack, row, room or
 * dc -- nor a cable tray round a room's walls (perimeter=, DV-032), which is
 * drawn in its own colour and is no device to count in a group.
 */
export const isDevice = (el) => el.children.length === 0 && !CONTAINER_KINDS.has(el.kind) && !el.tray;

/** A name with each run of digits as `#`: leaf1..leaf8 are all `leaf#`. */
export const namePattern = (name) => String(name).replace(/\d+/g, '#');

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/**
 * What a device can be coloured by in this layout: kind, name and tag (tag
 * only if a device has one), then role= and model= where devices have them,
 * then every other attribute a device has, A-Z. Each with how many devices
 * have it.
 */
export function colourChoices(model) {
  let devices = 0;
  let tagged = 0;
  const counts = new Map();
  for (const el of model.all) {
    if (!isDevice(el)) continue;
    devices++;
    if (el.tagsAll.size) tagged++;
    // attrsEff holds the inherited ones on its prototype chain.
    for (const k in el.attrsEff) {
      if (LAYOUT_KEYS.has(k)) continue;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  if (!devices) return [];
  const out = [
    { key: 'kind', devices },
    { key: 'name', devices },
  ];
  if (tagged) out.push({ key: 'tag', devices: tagged });
  const first = ['role', 'model'].filter((k) => counts.has(k));
  const rest = [...counts.keys()].filter((k) => !first.includes(k) && !GROUP_KINDS.includes(k)).sort();
  for (const k of [...first, ...rest]) out.push({ key: k, devices: counts.get(k) });
  return out;
}

/**
 * Tags every device carries, which tell no device from another: left out of
 * a device's tag group, so `+prod` on the dc does not put itself in front of
 * every group's name.
 */
function commonTags(model) {
  let common = null;
  for (const el of model.all) {
    if (!isDevice(el)) continue;
    if (!common) common = new Set(el.tagsAll);
    else for (const t of common) if (!el.tagsAll.has(t)) common.delete(t);
    if (!common.size) break;
  }
  return common || new Set();
}

/**
 * How a device's group is read under a key: (device) -> [value to group by,
 * what to call it], or null for a device the key says nothing about (no tag
 * but the common ones, no such attribute). Values group whatever their case,
 * as the filter matches them. Each reader keeps what it has worked out, by
 * name, by value or by tag set -- sets are shared between siblings -- since a
 * campus repeats a few dozen of each a quarter of a million times.
 */
function groupReader(key, common) {
  if (key === 'kind') {
    const seen = new Map();
    return (el) => seen.get(el.kind) || set(seen, el.kind, [el.kind.toLowerCase(), el.kind]);
  }
  if (key === 'name') {
    const seen = new Map();
    return (el) => seen.get(el.name) || set(seen, el.name, patternOf(el.name));
  }
  if (key === 'tag') {
    const seen = new Map();
    return (el) => {
      const hit = seen.get(el.tagsAll);
      if (hit !== undefined) return hit;
      const tags = [...el.tagsAll].filter((t) => !common.has(t)).sort();
      const text = tags.map((t) => `+${t}`).join(' ');
      return set(seen, el.tagsAll, tags.length ? [text, text] : null);
    };
  }
  const seen = new Map();
  return (el) => {
    const v = el.attrsEff[key];
    if (v === undefined || v === null || v === '') return null;
    return seen.get(v) || set(seen, v, [String(v).toLowerCase(), String(v)]);
  };
}

function set(map, k, v) {
  map.set(k, v);
  return v;
}

function patternOf(name) {
  const p = namePattern(name);
  return [p.toLowerCase(), p];
}

/** A group as the inspector names it: `role=tor`, `kind node`, `name u#`, or its tags. */
export function groupName(key, g) {
  if (g.none) return g.label;
  if (key === 'tag') return g.label;
  return GROUP_KINDS.includes(key) ? `${key} ${g.label}` : `${key}=${g.label}`;
}

const byWord = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/**
 * Every device of a model in a group under `key`, and every group a colour.
 *
 * Groups are ranked by how many devices they have, most first, and a tie by
 * their value (in natural order, so u2 before u10): the order the legend
 * lists them in, and the order they take the colours in. So the same file
 * colours the same way on every load, whatever order its lines are in. A
 * group the user gave a colour of its own (`edits`, value -> colour) keeps it
 * and takes no slot; the rest take the slots in rank order, and those past
 * the last share OTHER_COLOR. Devices the key says nothing about are one more
 * group, `none`, last, and keep the plain device grey.
 *
 * @returns {{ key, groups, none, ofEl: Map, modeOf: Map, common: Set, devices }}
 *   groups: [{ value, label, count, first, last, slot, edited, other, none, fill }],
 *   ranked, with `none` (if any device is in it) at the end;
 *   ofEl: device -> its group; modeOf: container -> the group most of the
 *   devices in it are in (ties to the higher-ranked group).
 *   `fill` is filled in by setGroupTheme, which this calls for `theme`.
 */
export function groupColours(model, key, { edits = null, theme = 'dark' } = {}) {
  const common = key === 'tag' ? commonTags(model) : new Set();
  const groupOf = groupReader(key, common);
  const byValue = new Map();
  const ofEl = new Map();
  let none = null;
  let devices = 0;
  for (const el of model.all) {
    if (!isDevice(el)) continue;
    devices++;
    const got = groupOf(el);
    let g;
    if (!got) {
      if (!none) none = { value: '', label: key === 'tag' ? 'no tag' : `no ${key}`, count: 0, first: el.name, last: el.name, none: true };
      g = none;
    } else {
      g = byValue.get(got[0]);
      if (!g) {
        g = { value: got[0], label: got[1], count: 0, first: el.name, last: el.name, none: false };
        byValue.set(got[0], g);
      }
    }
    g.count++;
    g.last = el.name;
    ofEl.set(el, g);
  }

  const groups = [...byValue.values()].sort((a, b) => b.count - a.count || byWord(a.label, b.label));
  const own = edits || {};
  let slot = 0;
  for (const g of groups) {
    g.edited = has(own, g.value) ? own[g.value] : null;
    g.slot = -1;
    g.other = false;
    if (g.edited) continue;
    if (slot < GROUP_COLORS.dark.length) g.slot = slot++;
    else g.other = true;
  }
  if (none) {
    none.edited = null;
    none.slot = -1;
    none.other = false;
    groups.push(none);
  }
  groups.forEach((g, i) => { g.rank = i; });

  const result = { key, groups, none, ofEl, modeOf: modeOfContainers(model, ofEl), common, devices };
  setGroupTheme(result, theme);
  return result;
}

/**
 * The group most of the devices in each container are in. Worked out from
 * the bottom up in one pass: the model lists every element after its parent,
 * so walking it backwards meets every child before its parent.
 */
function modeOfContainers(model, ofEl) {
  const counts = new Map();   // container -> Map(group -> devices)
  const modeOf = new Map();
  const all = model.all;
  for (let i = all.length - 1; i >= 0; i--) {
    const el = all[i];
    const parent = el.parent;
    const g = ofEl.get(el);
    if (g) {
      if (parent) bump(counts, parent, g, 1);
      continue;
    }
    const mine = counts.get(el);
    if (!mine) continue;
    let best = null;
    let most = 0;
    for (const [group, n] of mine) {
      if (n > most || (n === most && group.rank < best.rank)) { best = group; most = n; }
    }
    modeOf.set(el, best);
    if (parent) for (const [group, n] of mine) bump(counts, parent, group, n);
    counts.delete(el);
  }
  return modeOf;
}

function bump(counts, el, group, n) {
  let m = counts.get(el);
  if (!m) counts.set(el, (m = new Map()));
  m.set(group, (m.get(group) || 0) + n);
}

/**
 * Give every group the colour it is drawn in on this theme's floor: its own
 * colour if the user chose one, else its slot's, else the shared grey; none
 * is drawn as a plain device (null).
 */
export function setGroupTheme(result, theme) {
  const which = GROUP_COLORS[theme] ? theme : 'dark';
  for (const g of result.groups) {
    if (g.none) g.fill = null;
    else if (g.edited) g.fill = g.edited;
    else if (g.slot >= 0) g.fill = GROUP_COLORS[which][g.slot];
    else g.fill = OTHER_COLOR[which];
  }
  result.theme = which;
  return result;
}

/** An element's own color=: on its line, its model's line or its details line. Inherited ones are not its own. */
export const ownColour = (el) => (has(el.attrs, 'color') ? el.attrs.color : null);

/**
 * What an element is filled with under colour by, or null for its usual
 * fill: its own color= first, then its group (a device) or the group most of
 * the devices in it are in (a container).
 */
export function groupFill(result, el) {
  if (!result) return null;
  const own = ownColour(el);
  if (own) return own;
  const g = result.ofEl.get(el) || result.modeOf.get(el);
  return g ? g.fill : null;
}

/** The ancestor an inherited attribute comes from: the nearest that writes it on its own line. */
function ancestorWith(el, key) {
  for (let p = el.parent; p; p = p.parent) if (has(p.attrs, key)) return p;
  return null;
}

/**
 * Where an element's colour comes from, in words, for the inspector: its own
 * color= (and which line gave it), the group colour by put it in, or the
 * colour it inherits. `model` is the parsed layout, for its models and its
 * details part. Null when nothing colours it.
 */
export function colourSource(result, el, model) {
  const own = ownColour(el);
  if (own) {
    let where = 'its own color=';
    const detail = model && model.details ? model.details.elements.get(el) : null;
    const def = model ? modelFor(model, el.attrs.model) : null;
    const rule = model && model.applied ? model.applied.get(el) : null;
    const ruled = rule ? rule.took.find(([k, v]) => k === 'color' && v === own) : null;
    if (detail && detail.attrs.color === own) where = `color= from its details line (line ${detail.line})`;
    else if (ruled) where = `color= from apply line ${ruled[2]}`;
    else if (def && def.attrs.color === own) where = `color= from its model ${def.name}`;
    return { fill: own, text: result ? `${own} — ${where}, which colour by does not change` : `${own} — ${where}` };
  }
  const inherited = el.attrsEff.color;
  const from = inherited ? ancestorWith(el, 'color') : null;
  const fromText = from ? ` from ${from.kind} ${from.name}` : '';
  if (!result) {
    return inherited ? { fill: inherited, text: `${inherited} — color=${fromText}` } : null;
  }
  const device = result.ofEl.get(el);
  const g = device || result.modeOf.get(el);
  if (!g) return null;
  const by = `colour by ${result.key}`;
  const named = groupName(result.key, g);
  let text = device ? `${named} (${by})` : `most devices in it: ${named} (${by})`;
  // Colour by has nothing to say about it: it is drawn as it would be without.
  if (g.none) {
    if (inherited) return { fill: inherited, text: `${text}: its color=${inherited}${fromText}` };
    return { fill: null, text: device ? `${text}: drawn plain` : text };
  }
  if (g.other) text += ': the grey the groups past the eighth share';
  else if (g.edited) text += ': a colour you chose';
  if (inherited) text += `; its color=${inherited}${fromText} gives way`;
  return { fill: g.fill, text };
}
