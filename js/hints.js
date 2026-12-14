// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Syntax hints for the layout editor: context-aware completions in the
// textarea (as you type, or Ctrl+Space) and a clickable syntax reference.
//
// `suggestionsFor` is pure -- (text, caret) in, options out -- so the logic is
// testable headless; `attachHints` and `renderReference` are the DOM around it.
// Completions come from two places: the grammar (kinds, the keys each line
// type takes, enumerated values like mode=) and the document itself (tags,
// attribute keys and values, net names, container kinds already in use), so
// the vocabulary of *this* layout is always on the list.

// What a #~detail line may not set, which it is never offered, the layouts
// layout= takes, the corners tile_start= takes, the sides facing= names, the
// sides and ends flush= names, the levels a tray's level= takes and what a
// #~aisle line calls an aisle: the
// parser's own lists, so the two cannot drift.
import { AISLE_KINDS, ANCHORS, APPLY_REFUSED, DETAIL_REFUSED, FACINGS, FLUSH_DEPTHS, FLUSH_MAGNETIC, FLUSH_SIDES, LAYOUTS, TILE_STARTS, TRAY_LEVELS } from './parse.js';

const KINDS = [
  ['dc', 'the root'],
  ['room', 'a hall; cols= shapes its grid, layout=tiles (on it or a line above it) stands its racks at their floor tiles'],
  ['row', 'lines racks up on a shared floor'],
  ['rack', 'stacks children into U-slots'],
  ['node', 'a device'],
  ['net', 'declare a fabric to draw'],
  ['link', 'wire a fabric by rule'],
  ['model', 'define a device once, for model= to use: model leaf u=1 +switch gbps=12800; * and ? in its name make it every model= the name matches'],
  ['apply', 'give settings to the elements a selector picks: apply kind=rack,id=A_HC_* footprint=600x1200mm'],
];

const ELEMENT_KEYS = [
  ['name=', 'display name; {room}{rack}{id} builds hostnames'],
  ['label=', 'words of your own after its name, wherever the name is drawn: label="Customer X" -- this element’s only, not what is in it'],
  ['id=', 'rename an expansion: id=u{id}'],
  ['u=', 'height in U: a rack’s slots, a device’s height, a container’s least'],
  ['w=', 'width in U, as u= is height: a device’s width, a container’s least'],
  ['at=', 'pin to a U-slot: at=42'],
  ['cols=', 'grid columns for a container'],
  ['cell=', 'the cell it takes in its parent’s grid, from 1 at the top left: cell=3; the others fill the rest in order'],
  ['dir=', 'layout direction: x or y'],
  ['gap=', 'space between children; 0 packs them'],
  ['align=', 'center, left or right: where each line of children sits'],
  ['spread=', 'yes: as wide as its parent, its children spaced evenly across it; inherited, and no turns it off beneath'],
  ['cables=', 'bus: cables meet it along its length, square to it; sides (the default): at its sides'],
  ['if=', 'make this line only where it holds: if={row}=1, if={row}!=1'],
  ['color=', 'fill colour: #4fa3ff, teal, rgb(1,2,3)'],
  ['seq=', 'count per enclosing kind (seq=room) or by name (seq=net)'],
  ['gbps=', 'a switch’s own forwarding capacity, or what a server’s NICs move each way, in Gb/s: gbps=12800'],
  ['pps=', 'packet rate, in packets a second: what a switch forwards, or a server sends and takes in (pps=8000000000)'],
  ['buffer=', 'a switch’s shared packet buffer: buffer=132MB -- what a burst can queue in before it drops'],
  ['ports=', 'a device’s ports, so many of so many Gb/s: ports=32x400,2x10 -- its cables are checked against them'],
  ['breakout=', 'the most ports of each speed it breaks out to, from its datasheet: breakout=200:64,100:128,50:144'],
  ['latency=', 'a switch’s own latency per packet, or a host’s NIC and stack: latency=900ns'],
  ['stream=', 'the most one connection carries on a server, in Gb/s -- one core’s worth: stream=40'],
  ['cpugbps=', 'what a server’s CPU can send and receive together, in Gb/s -- one budget for both: cpugbps=310'],
  ['rxcost=', 'how many times more receiving costs a server’s CPU than sending (1 unless set): rxcost=1.3'],
  ['cores=', 'how many cores a server gives the network, each carrying one connection at its stream=: cores=32'],
  ['busy=', 'the share of a server’s CPU other work takes, off its cpugbps= or its cores=: busy=20%'],
  ['model=', 'a device defined by a model line: its settings and tags are this one’s too'],
  ['addr=', 'the address the load tools reach a server at, when its name does not resolve: addr=10.1.{rack}.{id}'],
  ['layout=', 'tiles, on a room line or a line above rooms (the dc’s, for the whole site): each rack stands at its floor tile, from its grid=; rows turns it off for one room'],
  ['tile_start=', 'where tile A1 is in a layout=tiles room: top-left (the default), top-right, bottom-left or bottom-right; beside layout=tiles above rooms, for every room beneath'],
  ['grid=', 'the floor tile a rack, or a device outside any rack, stands on: its row letters (A to Z, then AA … ZZ, AAA), then its tile number along the row, as grid=R154'],
  ['front_grid=', 'another name for grid=, the same setting: front_grid=R154 -- a rack’s front-left tile, or the corner anchor= names'],
  ['tile=', 'how big a floor tile is, on a layout=tiles room line (or beside layout=tiles above rooms): tile=600mm, 60cm, 0.6m, 24in or 2ft -- the plan view is drawn to it'],
  ['footprint=', 'the floor a rack (or a device outside any rack) covers in a layout=tiles room, wide then deep seen from its face: footprint=1x2 tiles, 2.25x1 (part of a tile), or footprint=600x1200mm; on a row or room, every rack’s in it that gives none'],
  ['facing=', 'which way a rack’s front is from above: north, south, east or west (up, down, right, left on the page); on a row, every rack in it'],
  ['anchor=', 'which corner of a facing rack its grid= tile is, seen from its face: front-left (the default, NetBox’s), front-right, back-left or back-right; on a row, room or dc, every rack beneath'],
  ['flush=', 'which side and end of a facing rack smaller than its tiles it stands towards, seen from its face, as far as it fits -- against the edge of its tiles or the rack before it: left (the default) or right, back (the default) or front, or one of each, as flush=front-right; magnetic for its sides moves it towards the racks beside it; on a row, room or dc, every rack beneath, each half its own'],
  ['shift=', 'moves every rack and device beneath it in a layout=tiles room by whole tiles: shift=north, shift=west:2, shift=north,west -- for an inventory whose tiles are a whole tile or more off'],
  ['extent=', 'how big a layout=tiles room is, as two corner tiles: extent=A1..Z40 -- drawn that big, walls round it, whatever stands in it'],
  ['outline=', 'the shape of a layout=tiles room’s floor, as the rectangles of tiles it is: outline=A1..Z20,A21..M40'],
  ['columns=', 'the building’s columns in a layout=tiles room, on their tiles: columns=C5,C12,M5..M6'],
  ['doors=', 'the doors of a layout=tiles room, on their tiles in its walls: doors=A20'],
  ['nogo=', 'tiles of a layout=tiles room kept clear, where no rack may stand: nogo=K10..L12'],
  ['perimeter=', 'a cable tray round the walls of a layout=tiles room, on a line of its own under the room: perimeter=1 on the line of tiles against the walls, 2 the line in from it'],
  ['width=', 'how wide a cable tray (perimeter=) is: width=300mm, 45cm, 0.6m or 12in -- 300 mm unless it says'],
  ['level=', 'where a cable tray (perimeter=) runs: overhead (the default), drawn dashed, or underfloor, drawn solid'],
  // What a floor plan drawing's title block says (Export plan, dcplan): on
  // the dc line, or on a line above a tile room, the nearest one winning.
  ['company=', 'the company in the title block of a floor plan drawing (Export plan): on the dc line, or a line above a tile room'],
  ['project=', 'the project in the drawing’s title block: project="Hall C fit-out"'],
  ['drawing_title=', 'the drawing’s title in its title block: FLOOR PLAN unless it says'],
  ['drawing_no=', 'the drawing’s number in its title block: drawing_no=FP-042'],
  ['drawing_rev=', 'the drawing’s revision in its title block: drawing_rev=C'],
  ['drawing_date=', 'the date in the drawing’s title block, as written, rather than the day it is exported'],
  ['drawn_by=', 'who drew it, in the drawing’s title block: drawn_by="M. Gallagher"'],
  ['checked_by=', 'who checked it, in the drawing’s title block'],
  ['approved_by=', 'who approved it, in the drawing’s title block'],
];

const NET_KEYS = [
  ['label=', 'name shown in the panel'],
  ['color=#', 'cable color'],
  ['style=', 'solid or dashed'],
  ['width=', 'line width'],
  ['show=', 'true/false: start visible or unticked'],
  ['gbps=', 'what each cable carries, in Gb/s: gbps=100'],
  ['traffic=', 'no: drawn, but carries no routed traffic (mgmt)'],
  ['bond=', 'name: a host’s cables on nets with the same bond are one LACP bond: each connection keeps to one, by hash'],
  ['balance=', 'how a bond shares a flow: hash (each connection on one cable, the default) or even (every flow over them all)'],
];

// Every option a link rule takes, and only those. The parser's own LINK_OPTS
// is the list, and the suite checks the two match exactly -- offering one the
// parser does not take is the same fault as missing one, and both have
// happened: cap= was never offered, while bidir= and label= were offered
// after being read by nothing at all.
const LINK_KEYS = [
  ['scope=', 'group matches per rack/row/room/… before wiring'],
  ['mode=', 'star, mesh, chain, ring or pair'],
  ['cap=', 'stop after this many cables'],
  ['splice=', 'gather every N consecutive matches into one cable'],
  ['gbps=', 'what each of these cables carries, in Gb/s, over the net’s'],
  ['weight=', 'share of a flow at a fork, against the other cables (default 1)'],
  ['count=', 'cables per pair: a bundle of members, each of gbps= (count=6 gbps=400)'],
];

// A details line: what is unique to one element (by its path) or one cable
// (by its net and its two ends), applied as the file is read.
const DETAIL_LINES = [
  ['#~detail', 'what is unique to one element, by path: #~detail hall/a/r01/u05 serial=SN123 +asset9117'],
  ['#~cable', 'what is unique to one cable: #~cable data hall/a/r01/u05 hall/a/r01/leaf1 ports="eth0 <-> Ethernet5"'],
  ['#~label', 'a label on the floor, indented under a layout=tiles room: #~label C1..C40 "Cold aisle 3" -- over those tiles, taking none'],
  ['#~aisle', 'an aisle marked by hand, indented under a layout=tiles room: #~aisle C1..C40 cold -- those tiles tinted and named hot or cold'],
];
const CABLE_DETAIL_KEYS = [
  ['ports=', 'its two ports, the first end’s first: ports="eth0 <-> Ethernet5" -- shown when the cable is hovered'],
  ['note=', 'anything else about this one cable, shown when it is hovered'],
];

/**
 * Every word the editor completes: the line kinds, the keys of each line
 * type and the details lines. The book's reference is held to these
 * (datacenter-layout-viewer/coverage.mjs in MartinGallagher-code/books, at
 * the commit it pins), as the Syntax panel is held to the parser.
 */
export const completedWords = () => ({
  kinds: KINDS.map(([k]) => k),
  keys: [...new Set([...ELEMENT_KEYS, ...NET_KEYS, ...LINK_KEYS, ...CABLE_DETAIL_KEYS].map(([k]) => k.replace(/=.*$/, '=')))],
  details: DETAIL_LINES.map(([k]) => k),
});

const MODES = ['star', 'mesh', 'chain', 'ring', 'pair'];
const SPLICES = ['4', '2', '8'];   // the usual breakout ratios
const STYLES = ['solid', 'dashed'];
const YES_NO = ['yes', 'no', 'true', 'false'];
const DIRS = ['x', 'y'];
const ALIGNS = ['center', 'left', 'right'];
const SPREADS = ['yes', 'no'];
const TILE_SIZES = ['600mm', '24in', '500mm', '2ft'];          // the usual raised-floor tiles
const FOOTPRINTS = ['1x2', '2x2', '600x1200mm', '800x1200mm', '24x48in'];
// One tile each way, then the forms with a count and with two directions.
const SHIFTS = [...FACINGS, 'north:2', 'north,west'];
// A side, an end, or one of each (DV-038).
// The sides may be magnetic (DV-041), the ends never.
const FLUSH_SIDE_WORDS = [...FLUSH_SIDES, FLUSH_MAGNETIC];
const FLUSHES = [...FLUSH_SIDE_WORDS, ...FLUSH_DEPTHS, ...FLUSH_DEPTHS.flatMap((d) => FLUSH_SIDE_WORDS.map((s) => `${d}-${s}`))];
const PERIMETERS = ['1', '2', '3'];
const TRAY_WIDTHS = ['300mm', '450mm', '600mm', '12in'];   // the usual cable-tray widths
const SPEEDS = ['1', '10', '25', '40', '100', '200', '400', '800'];   // common port speeds, Gb/s

const IDENT = /^[a-z_][\w-]*$/i;

// What the document already says: container kinds, net names, tags, and
// attribute keys with the values they were given. The text is at most a few
// KB (a hyperscale campus is one page), so a full pass per keystroke is free.
function harvest(text) {
  const kinds = new Set();
  const models = new Set();
  const nets = new Set();
  const tags = new Set();
  const keys = new Set();
  const values = new Map();
  for (const raw of text.split('\n')) {
    let line = raw.trim();
    // A #~detail line's values are this layout's vocabulary too.
    const detail = /^#~detail\s+\S+\s*(.*)$/i.exec(line);
    if (detail) line = `#~detail ${detail[1]}`;
    else if (!line || line.startsWith('#')) continue;
    const tokens = line.split(/\s+/);
    const kind = tokens[0].toLowerCase();
    if (kind === 'net') {
      if (tokens[1] && !tokens[1].includes('=')) nets.add(tokens[1]);
    } else if (kind === 'model') {
      // A pattern (DV-049) is no value to give model=: what it matches is.
      if (tokens[1] && !tokens[1].includes('=') && !/[*?]/.test(tokens[1])) models.add(tokens[1]);
    } else if (kind !== 'link' && kind !== 'title' && kind !== 'apply' && !kind.startsWith('#')) {
      kinds.add(kind);
    }
    // An apply rule's selector (DV-050) picks by a value; it gives none.
    for (const t of tokens.slice(kind === 'apply' ? 2 : 1)) {
      if (t.startsWith('+')) {
        for (const tag of t.slice(1).split(',')) {
          if (tag && !/[={}]/.test(tag)) tags.add(tag);
        }
        continue;
      }
      // Selector spellings (^tag, !x, comma-joined terms) are not attributes.
      if (t.includes(',') || t.startsWith('^') || t.startsWith('!')) continue;
      const at = t.indexOf('=');
      if (at <= 0) continue;
      const k = t.slice(0, at).toLowerCase();
      if (!IDENT.test(k)) continue;
      keys.add(k);
      const v = t.slice(at + 1);
      if (v && !/["'{]/.test(v)) {
        let set = values.get(k);
        if (!set) values.set(k, (set = new Set()));
        if (set.size < 20) set.add(v);
      }
    }
  }
  return { kinds, models, nets, tags, keys, values };
}

function valueOptions(key, special, h) {
  const fixed = special[key];
  const pool = fixed || [...(h.values.get(key) || [])];
  const note = fixed ? '' : 'value used in this layout';
  return pool.map((v) => [`${key}=${v}`, note]);
}

/**
 * Completions for the token being typed at `caret`.
 * Returns { from, options: [{ text, note }] } or null when there is nothing
 * sensible to say (inside a comment, or no option matches).
 */
export function suggestionsFor(text, caret) {
  const before = text.slice(0, caret);
  const lineStart = before.lastIndexOf('\n') + 1;
  const line = before.slice(lineStart);
  const word = /[^\s]*$/.exec(line)[0];
  const from = caret - word.length;
  const prior = line.slice(0, line.length - word.length).trim();
  const priorTokens = prior ? prior.split(/\s+/) : [];
  // A comment says nothing, but for the details lines, which are written
  // the way a comment starts so that older readers skip them.
  const detailKind = priorTokens.length ? /^#~(detail|cable)$/i.exec(priorTokens[0]) : null;
  // And an aisle marked on the floor (DV-056): hot or cold, after its tiles.
  const aisleLine = priorTokens.length > 0 && /^#~aisle$/i.test(priorTokens[0]);
  if (line.trimStart().startsWith('#') && !detailKind && !aisleLine && !(!priorTokens.length && word.startsWith('#~'))) return null;
  const h = harvest(text);

  let options = [];
  if (!priorTokens.length && word.startsWith('#')) {
    options = [...DETAIL_LINES];
  } else if (aisleLine) {
    if (priorTokens.length === 2) options = AISLE_KINDS.map((k) => [k, `the tiles ${priorTokens[1]} are a ${k} aisle`]);
  } else if (detailKind) {
    const eq = word.indexOf('=');
    const key = eq > 0 ? word.slice(0, eq).toLowerCase() : null;
    if (detailKind[1].toLowerCase() === 'cable') {
      // A net, then the paths of the two ends, then what it gives.
      if (priorTokens.length === 1) options = [...h.nets].map((n) => [n, 'the cable’s net']);
      else if (priorTokens.length >= 4 && !key) options = [...CABLE_DETAIL_KEYS];
    } else if (priorTokens.length >= 2) {
      // After the path: this layout's own keys and tags, never one that
      // places the element.
      if (key) options = DETAIL_REFUSED.has(key) ? [] : valueOptions(key, {}, h);
      else {
        for (const k of h.keys) if (!DETAIL_REFUSED.has(k)) options.push([`${k}=`, 'attribute used in this layout']);
        for (const t of h.tags) options.push([`+${t}`, 'tag used in this layout']);
      }
    }
  } else if (!priorTokens.length) {
    options = [...KINDS];
    for (const k of h.kinds) {
      if (!KINDS.some(([t]) => t === k)) options.push([k, 'container kind used in this layout']);
    }
  } else {
    const kind = priorTokens[0].toLowerCase();
    const eq = word.indexOf('=');
    const key = eq > 0 ? word.slice(0, eq).toLowerCase() : null;
    // Right after the kind is the id position (attributes are legal there too,
    // since the id is optional) -- the one place a beginner goes quiet, so it
    // offers example ids and range shapes ahead of the keys.
    const idPosition = priorTokens.length === 1 && !key;

    if (kind === 'net') {
      if (key) {
        options = valueOptions(key, { style: STYLES, show: YES_NO, traffic: YES_NO, gbps: SPEEDS, balance: ['hash', 'even'] }, h);
      } else {
        options = [];
        if (idPosition) {
          for (const n of ['data', 'mgmt', 'storage', 'uplink']) {
            if (!h.nets.has(n)) options.push([n, 'a name for this fabric — then label= color=']);
          }
        }
        options.push(...NET_KEYS);
      }
    } else if (kind === 'apply' && priorTokens.length === 1) {
      // An apply rule's selector (DV-050), written as a link rule's is.
      if (key) options = valueOptions(key, { kind: [...h.kinds] }, h);
      else {
        options = [['kind=rack,id=', 'the racks whose ids match: kind=rack,id=A_HC_*']];
        for (const t of h.tags) options.push([`+${t}`, 'elements with this tag']);
        options.push(['kind=', 'match by kind: kind=rack']);
        for (const k of h.keys) options.push([`${k}=`, 'match by attribute']);
      }
    } else if (kind === 'link') {
      if (key) {
        options = valueOptions(key, {
          mode: MODES, scope: ['dc', ...h.kinds], splice: SPLICES, gbps: SPEEDS,
        }, h);
      } else if (priorTokens.length === 1) {
        options = [...h.nets].map((n) => [n, 'fabric declared with net']);
      } else {
        // A selector position: tags, attribute terms, then the rule options.
        options = [...h.tags].map((t) => [`+${t}`, 'elements with this tag']);
        options.push(['kind=', 'match by kind: kind=rack']);
        for (const k of h.keys) options.push([`${k}=`, 'match by attribute']);
        options.push(...LINK_KEYS);
      }
    } else {
      if (key) {
        options = valueOptions(key, {
          dir: DIRS, align: ALIGNS, spread: SPREADS, layout: LAYOUTS, tile_start: TILE_STARTS,
          tile: TILE_SIZES, footprint: FOOTPRINTS, facing: FACINGS, flush: FLUSHES, anchor: ANCHORS, shift: SHIFTS,
          perimeter: PERIMETERS, width: TRAY_WIDTHS, level: TRAY_LEVELS,
          seq: [...h.kinds], ...(h.models.size ? { model: [...h.models] } : {}),
        }, h);
      } else {
        options = [];
        if (idPosition) {
          options.push(
            ['R[01..12]', 'a range id: twelve of these, zero-padded'],
            ['A..D', 'letter range'],
            ['[1..4,7..10]', 'segments skip a numbering gap'],
            ['u[01..20]', 'twenty, u01…u20'],
          );
        }
        options.push(...ELEMENT_KEYS);
        for (const k of h.keys) {
          if (!ELEMENT_KEYS.some(([t]) => t.slice(0, -1) === k)) {
            options.push([`${k}=`, 'attribute used in this layout']);
          }
        }
        for (const t of h.tags) options.push([`+${t}`, 'tag used in this layout']);
      }
      // What an apply rule cannot give (DV-050): it is matched by them.
      if (kind === 'apply') options = options.filter(([t]) => !APPLY_REFUSED.has(t.slice(0, t.indexOf('=')).toLowerCase()));
    }
  }

  const w = word.toLowerCase();
  const matched = options
    .filter(([t]) => t.toLowerCase().startsWith(w) && t !== word)
    .map(([t, note]) => ({ text: t, note: note || '' }));
  return matched.length ? { from, options: matched } : null;
}

// ------------------------------------------------------------------ popup

/**
 * Wire the completion popup and Tab-indent onto a textarea. The popup opens
 * as a word is typed and on Ctrl+Space; arrows move, Enter/Tab accept,
 * Escape closes. Accepting an option fires an `input` event so the caller's
 * ordinary re-parse path runs.
 */
export function attachHints(textarea) {
  const popup = document.createElement('div');
  popup.className = 'suggest';
  popup.hidden = true;
  textarea.parentElement.append(popup);

  const measure = document.createElement('canvas').getContext('2d');
  let current = null;   // { from, options }
  let selected = 0;

  const close = () => { popup.hidden = true; current = null; };

  const caretXY = () => {
    const style = getComputedStyle(textarea);
    measure.font = `${style.fontSize} ${style.fontFamily}`;
    const before = textarea.value.slice(0, textarea.selectionStart);
    const lineStart = before.lastIndexOf('\n') + 1;
    const lineNo = before.slice(0, lineStart).split('\n').length - 1;
    const lineText = before.slice(lineStart).replace(/\t/g, '  ');
    return {
      x: parseFloat(style.paddingLeft) + measure.measureText(lineText).width - textarea.scrollLeft,
      y: parseFloat(style.paddingTop) + (lineNo + 1) * parseFloat(style.lineHeight) - textarea.scrollTop,
    };
  };

  const render = () => {
    popup.textContent = '';
    current.options.slice(0, 12).forEach((opt, i) => {
      const row = document.createElement('div');
      row.className = `suggest-item${i === selected ? ' sel' : ''}`;
      const t = document.createElement('span');
      t.className = 'suggest-text';
      t.textContent = opt.text;
      row.append(t);
      if (opt.note) {
        const n = document.createElement('span');
        n.className = 'suggest-note';
        n.textContent = opt.note;
        row.append(n);
      }
      row.addEventListener('pointerdown', (e) => { e.preventDefault(); accept(opt); });
      popup.append(row);
    });
    const { x, y } = caretXY();
    popup.style.left = `${Math.max(0, Math.min(x, textarea.clientWidth - 240))}px`;
    popup.style.top = `${y + 2}px`;
    popup.hidden = false;
  };

  const open = () => {
    current = suggestionsFor(textarea.value, textarea.selectionStart);
    if (!current) { close(); return; }
    selected = 0;
    render();
  };

  const accept = (opt) => {
    // Accepting a kind at the start of a line also takes the space after it,
    // so the id-position suggestions appear without another keystroke; a
    // completed `key=` likewise flows straight into its values.
    const atLineStart = /(^|\n)[ \t]*$/.test(textarea.value.slice(0, current.from));
    const isKind = atLineStart && !opt.text.includes('=') && !opt.text.startsWith('+');
    textarea.setRangeText(opt.text + (isKind ? ' ' : ''), current.from, textarea.selectionStart, 'end');
    close();
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    if (opt.text.endsWith('=') || isKind) open();
  };

  textarea.addEventListener('keydown', (e) => {
    if (!popup.hidden && current) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = Math.min(current.options.length, 12);
        selected = (selected + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
        render();
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        accept(current.options[selected]);
        return;
      }
      if (e.key === 'Escape') {
        e.stopPropagation();   // close the popup, not the whole field
        close();
        return;
      }
    }
    if (e.key === ' ' && e.ctrlKey) {
      e.preventDefault();
      open();
      return;
    }
    // The format is indentation-based, so Tab indents instead of leaving.
    if (e.key === 'Tab') {
      e.preventDefault();
      textarea.setRangeText('  ', textarea.selectionStart, textarea.selectionEnd, 'end');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  textarea.addEventListener('input', (e) => {
    // Auto-open while a word is being typed; anything else closes quietly.
    if (e.inputType && e.inputType.startsWith('insert') && e.data && /\S/.test(e.data)) open();
    else close();
  });
  textarea.addEventListener('blur', close);
  textarea.addEventListener('pointerdown', close);
}

// -------------------------------------------------------------- reference

// Each row is [snippet, note, inline?]: block snippets insert on their own
// line, inline ones (range specs, selector pieces) land at the caret.
const REFERENCE = [
  ['Elements', 'Every line: <kind> <id> [key=value …] [+tag …]. Indentation nests; any word is a container kind.', [
    ['dc DC1 name="My Datacenter"', 'the root'],
    ['room R1 name="Room 1" cols=2', 'cols= shapes its grid'],
    ['row A..D', 'letter range: four rows'],
    ['rack R[01..12] u=42', 'padded range; u= is the rack’s slots'],
    ['rack R[1..4,7..10] u=42', 'segments skip a numbering gap'],
    ['node tor at=42 role=tor +switch', 'pinned to U42'],
    ['node u[01..20] role=server +x86', 'auto-fills the lowest free slots'],
    ['node [7..15x2] id=u{id} at={id} role=server', 'every other U-slot, pinned'],
    ['node u[01..40] name={room}{rack}{id}', 'flat hostnames like wr12r06u15'],
    ['dcm [1..2] name=dcm-{dcm}', 'a kind’s own placeholder: dcm-1, dcm-2'],
  ]],
  ['Layout', 'Shape a container; none of these inherit except spread=.', [
    ['cols=1', 'one column: children stacked', true],
    ['room 1 cell=6', 'at cell 6 of its parent’s grid, counted from 1 at the top left; the others fill the free cells in order'],
    ['dir=x', 'one line, left to right', true],
    ['align=center', 'centre each line (or right)', true],
    ['gap=0', 'no gutter between children', true],
    ['node pdu u=4', 'u= is height in U, anywhere'],
    ['node PANEL w=96 u=8', 'w= is width in U, on the same scale: a box as wide as what it stands for'],
    ['node BUSWAY w=200 cables=bus +switch', 'a busway along a row: each rack’s cable drops straight onto it'],
    ['cage C u=60', 'a container at least 60U tall'],
    ['row [1..4] cols=1 align=center', 'a row stacked: network layer over its racks'],
    ['room DH1 spread=yes', 'each row as wide as the room, its racks spaced evenly from edge to edge; inherited by all beneath'],
    ['spread=no', 'not this one or anything beneath it (spread=yes further down turns it on again)', true],
  ]],
  ['Floor tiles', 'A room with layout=tiles stands each rack, and each device outside a rack, at its floor tile; empty tiles and empty rows of tiles are gaps. Racks may share a tile where they fit, but never overlap: the first listed keeps its place. None of these inherit but facing=, flush= and anchor=, a row’s footprint= is its racks’, shift= adds up from the room down, and layout=tiles, tile_start= and tile= on a line above rooms reach every room beneath it.', [
    ['room HC42 layout=tiles', 'racks by floor tile: the room is as big as its outermost racks'],
    ['dc B42 layout=tiles tile_start=bottom-right tile=600mm', 'every room in the site a tile room, A1 bottom right, 600 mm tiles: on the dc line, or any line above rooms; a room’s own wins'],
    ['room OFFICE layout=rows', 'not this room: drawn as its file lists it, though a line above it says layout=tiles'],
    ['rack AI_HC_42_R154_73 u=48 grid=R154', 'on tile R154: row R down the side, tile 154 along the top -- its row letters, then its tile number'],
    ['front_grid=R154', 'another name for grid=, read exactly as it is', true],
    ['room HC42 layout=tiles tile_start=bottom-right', 'tile A1 in the bottom right corner (top-left unless it says)'],
    ['tile_start=top-right', 'or top-left, bottom-left, bottom-right', true],
    ['grid=AA7', 'after row Z: AA, BB … ZZ, then AAA', true],
    ['room HC42 layout=tiles tile=600mm', 'tiles 600 mm across: the plan view is drawn to scale, with a scale bar under the room'],
    ['tile=24in', 'or in mm, cm, m or ft: 600mm, 60cm, 0.6m, 2ft', true],
    ['rack AI_HC_42_Q157_68 u=48 grid=Q157 footprint=1x2', 'one tile across and two deep: from above it covers Q157 and R157'],
    ['footprint=800x1200mm', 'or its real size, rounded up to whole tiles and drawn as big as it is', true],
    ['footprint=2.25x1', 'or part of a tile: three tiles covered, drawn 2.25 wide; wide then deep seen from its face, so a rack facing east or west is wide along the letters', true],
    ['row R facing=south footprint=600x1070mm', 'every rack in row R 600 x 1070 mm: facing, each stands at its front-left tile (NetBox’s) and runs back from it, its back flush with the far edge of its tiles'],
    ['row R facing=south', 'every rack in row R has its front to the south -- the bottom edge from above, drawn as a bar'],
    ['facing=north', 'or south, east, west -- up, down, right, left on the page; a rack’s own wins over its row’s', true],
    ['row R facing=south footprint=2x2 anchor=back-right', 'grid= names each rack’s back-right tile, seen from its face, not its front-left: grid=Q155 covers Q154 to R155'],
    ['anchor=front-right', 'or front-left (the default), back-left, back-right; on a row, room or dc, every rack beneath; a rack’s own wins', true],
    ['row R facing=south footprint=800x1000mm flush=right', 'each rack in row R against the right edge of its tiles, seen from its face, the floor it leaves on its left; its back still on the far edge'],
    ['flush=front-right', 'or left, right, front, back, or one of each: its front on the near edge instead of its back; each half inherits on its own, from the rack’s line up', true],
    ['row R facing=south footprint=800x1070mm flush=left', 'on 600 mm tiles, racks at grid=R10, R11, R12 and R14 close up end to end: each stops against the rack before it, sharing its tile, or the edge of its own tiles, whichever it meets first'],
    ['flush=magnetic', 'its sides only: against the rack beside it, centred between two, centred in its tiles with none -- decided by the racks’ tiles, not the order they are listed in; flush=magnetic,front for its front on the near edge', true],
    ['#~aisle S1..S40 cold', 'indented under the tile room: tiles S1 to S40 are a cold aisle, tinted blue and named, from above, from the front and in Export plan; it takes no tile, and nothing is worked out from which way the racks face'],
    ['#~aisle hot T1..T40', 'or hot, tinted red; the kind first or the tiles first, one tile or a range as its two corners; aisles of one kind that touch are one aisle, and a #~label over one names it', true],
    ['row S facing=north shift=west', 'every rack in row S drawn one tile west of the tile its line gives: for an inventory a tile off'],
    ['shift=north:2,west', 'two tiles north and one west, on the page as drawn; a rack’s own shift= adds to its row’s and its room’s', true],
    ['room HC42 layout=tiles extent=A1..Z40', 'the room is rows A to Z, tiles 1 to 40, whatever stands in it: drawn that big, with walls round it'],
    ['outline=A1..Z20,A21..M40', 'a floor that is not a rectangle: the rectangles of tiles it is made of', true],
    ['columns=C5,C12,M5..M6', 'the building’s columns, on their tiles: a rack on one is reported', true],
    ['doors=A20', 'a door, on its tile: an opening in the wall from above', true],
    ['nogo=K10..L12', 'tiles kept clear, hatched from above: a rack on one is reported', true],
    ['tray PT1 name="Data tray" perimeter=1 width=300mm', 'a cable tray round the walls, over the line of tiles against them, on a line of its own under the room: drawn from above, named, its run measured'],
    ['tray PT2 name="Power tray" perimeter=2 width=450mm level=underfloor', 'one line of tiles further in, under the floor: drawn solid, where an overhead tray is dashed'],
    ['level=overhead', 'or underfloor; perimeter=3 is the third line of tiles in from the walls', true],
    ['node CRAH1 role=crah grid=A5 footprint=2x1', 'equipment that is not a rack stands on the floor too: a node outside any rack, at its tile'],
    ['ups UPS1 u=40 grid=C1', 'and so does a line of any kind of its own with nothing under it'],
  ]],
  ['Labels', 'Words of your own on the drawing. label= is an element’s own, drawn after its name; a #~label line stands on the floor of a layout=tiles room, over the tiles it names. Older readers skip #~label lines as comments.', [
    ['rack R03 u=42 label="Customer X"', 'after its name, from the front and from above, and in Export plan; searched, and in the inspector'],
    ['label="Do not power off"', 'on any element, or on its #~detail line; never passed down to what is in it', true],
    ['#~label C1..C40 "Cold aisle 3"', 'indented under the tile room: over tiles C1 to C40, along them, over whatever stands there; it takes no tile'],
    ['#~label F12 Spare', 'one tile; the words after the tiles are its text, quoted or not, and {room} and the like work in it'],
  ]],
  ['Title block', 'What the title block of a floor plan drawing says (Export plan, dcplan). Attributes like any other: on the dc line for the whole site, or on a line above a tile room or the room line itself, the nearest one winning.', [
    ['dc B42 name="Building 42" company="Acme Data Ltd" project="Hall C fit-out"', 'the company and the project, on every sheet'],
    ['drawn_by="M. Gallagher" checked_by="J. Doe" approved_by="A. Lee"', 'who drew it, checked it and approved it', true],
    ['room HC42 layout=tiles drawing_no=FP-042 drawing_rev=C', 'this room’s drawing number and revision'],
    ['drawing_title="HALL C, GROUND FLOOR"', 'the drawing’s title, FLOOR PLAN unless it says', true],
    ['drawing_date=2026-12-01', 'the date it gives, rather than the day it is exported', true],
  ]],
  ['Ranges', 'Expand in the id position; children are created once per expansion.', [
    ['[01..20]', 'zero-padding kept', true],
    ['[1..40x2]', 'step: 1 3 … 39', true],
    ['A..H', 'letters, bare or bracketed', true],
    ['[web|db|cache]', 'alternatives', true],
    ['[1..4,7..10]', 'comma-separated segments', true],
    ['r[1..2]-[a|b]', 'cartesian: r1-a r1-b r2-a r2-b', true],
  ]],
  ['Placeholders', 'In attribute values; resolve per expansion.', [
    ['{id}', 'this element’s id', true],
    ['{i}', '1-based expansion index', true],
    ['{parent}', 'the parent’s id', true],
    ['{room} {row} {rack}', 'the nearest of that kind: an enclosing one, or this line’s own', true],
    ['{seq}', 'counts on across every copy of the line, and the lines beside it: racks 1-5, 6-10, …', true],
    ['{seq:2}', 'any whole number, zero-padded to two digits', true],
  ]],
  ['Numbering', '{seq} counts on through every copy of a line, and the lines of one kind beside it.', [
    ['rack [1..20] id=R{seq:2} u=42', 'under row [1..4]: R01-R20, R21-R40, …'],
    ['seq=room', 'start the count again in every room (any enclosing kind)', true],
    ['seq=net', 'a count of its own, by name', true],
  ]],
  ['Conditions', 'if= makes a line only where it holds; an element not made gives its number back.', [
    ['if={row}=1', 'only in the first row', true],
    ['if={row}!=1', 'everywhere but the first row', true],
    ['if={row}=1|3', 'rows 1 and 3', true],
    ['if={room}=1,{row}=1', 'commas: all must hold', true],
    ['rack 12 id=R{seq:2} seq=room u=42 if={row}=1', 'rack 12 filled in row 1 only'],
  ]],
  ['Attributes and tags', 'key=value inherits downward (layout keys like u=, at=, name= do not); +tag adds tags children also carry.', [
    ['model=r760 region=us-east', 'free-form, inherited'],
    ['color=#ff9f43', 'an element’s own fill colour', true],
    ['+prod,gpu', 'two tags at once', true],
  ]],
  ['Networks', 'Declare a fabric, then wire it by rule — cables are never enumerated.', [
    ['net data label="Data / east-west" color=#4fa3ff', 'a fabric'],
    ['net mgmt style=dashed width=2', 'dashed, thicker'],
    ['net nica show=yes', 'start ticked, however many cables'],
    ['link data role=server role=tor scope=rack', 'star: per rack, servers to ToR'],
    ['link storage +storage,role=server scope=row mode=mesh', 'mesh within each row'],
    ['link uplink role=tor role=spine', 'every ToR to every spine'],
    ['link data role=server role=tor scope=rack splice=4', 'four servers per cable to the ToR'],
    ['link data role=tor role=spine cap=1000', 'cap=: stop after this many cables'],
    ['mode=star mode=mesh mode=chain mode=ring mode=pair', 'the five modes', true],
  ]],
  ['Capacity and traffic', 'What each cable carries, in Gb/s, and how a flow metric loaded onto the cables is shared out.', [
    ['net fabric gbps=100', 'every cable of the net carries 100 Gb/s'],
    ['link nica role=server role=tor scope=rack gbps=25', 'this rule’s cables, over the net’s'],
    ['net mgmt gbps=1 traffic=no', 'drawn, but carries none of the routed traffic'],
    ['net nica gbps=100 bond=nic', 'bonded with every net of bond=nic, as LACP layer3+4: each connection keeps to one NIC, many even them out'],
    ['net nica gbps=100 bond=nic balance=even', 'a bond that shares every flow evenly over its NICs, whatever the routing'],
    ['link fabric role=tor role=spine weight=2', 'twice the share of a flow where routes fork'],
    ['link plane1 role=spine role=superspine count=6 gbps=400', 'a bundle: six 400G members per pair, each hashed onto by itself'],
    ['+switch', 'only elements tagged switch forward traffic', true],
    ['node spine role=spine +switch gbps=12800', 'a switch that can forward 12.8 Tb/s in all, whatever its ports add up to'],
    ['node spine role=spine +switch pps=8000000000', 'and 8 billion packets a second: small packets can fill it before its bandwidth'],
    ['node s[1..16] role=server pps=20000000', 'a server that sends, and takes in, 20 million packets a second each way'],
    ['node leaf +switch buffer=132MB', 'a shared packet buffer: what bursts queue in before they drop'],
    ['node leaf +switch latency=900ns', 'its latency per packet, added up along a route between picks'],
    ['node s[1..16] role=server gbps=200', 'a server whose NICs move 200 Gb/s each way, whatever its cables add up to (a PCIe slot)'],
    ['node s[1..16] role=server stream=40', 'one connection carries at most 40 Gb/s, at either end: a flow of 4 connections, 160'],
    ['node s[1..16] role=server cpugbps=310', 'its CPU sends and receives 310 Gb/s together: 200 out and 110 in, or 155 each way'],
    ['node s[1..16] role=server cpugbps=310 rxcost=1.3', 'receiving costs it 1.3 times what sending does'],
    ['node s[1..16] role=server stream=8.5 cores=16', 'sixteen cores at 8.5 Gb/s a connection: 136 Gb/s sent and received together, under any cpugbps='],
    ['node s7 role=server busy=20%', 'a fifth of its CPU taken by other work: 248 of its 310 left for the network'],
    ['node s7 role=server addr=10.1.7.15', 'the address iperf, mx and netmesh reach it at; its name is still what their results say'],
    ['node leaf +switch ports=32x400,2x10', 'its ports: its cables are checked against them, breakout included (one 400G port is four 100G cables)'],
    ['node leaf +switch breakout=200:64,100:128,50:144', 'the datasheet’s most ports of each speed: no more cables of a speed than that'],
    ['gbps=1 gbps=10 gbps=25 gbps=40 gbps=100 gbps=200 gbps=400 gbps=800', 'common port speeds', true],
  ]],
  ['Device models', 'A datasheet written once: every element with model= its name takes its settings and tags, where it does not set its own. A name with * or ? in it is a pattern, the model of every model= it matches.', [
    ['model 7050DX4-32S u=1 +switch gbps=12800 pps=5300000000 buffer=132MB latency=900ns ports=32x400,2x10,1x1 breakout=400:32,200:64,100:128,50:144,40:64,25:128,10:130', 'Arista 7050DX4-32S, from its datasheet'],
    ['model 7060DX5-64S u=2 +switch gbps=25600 pps=10600000000 buffer=114MB latency=825ns ports=64x400,2x10,1x1 breakout=400:64,200:128,100:256,50:256,25:256,10:258', 'Arista 7060DX5-64S, from its datasheet'],
    ['model P2100G ports=2x100 gbps=200 pps=106000000', 'a Broadcom BCM57508 card, 2x100G: its line rate, and its DPDK packet rate at 64 B'],
    ['node leaf[1..8] model=7050DX4-32S', 'eight of them: 1U, forwarding, with its packet rate, buffer, latency and ports'],
    ['node s[1..16] role=server model=P2100G', 'servers with one such card each'],
    ['node leaf9 model=7050DX4-32S buffer=64MB', 'its own setting wins over the model’s'],
    ['model A_HC_* footprint=600x1200mm', 'a pattern: the model of every model= it matches, A_HC_45 and A_HC_65 alike; * is any run of characters, ? exactly one, case ignored'],
    ['model A_HC_8? footprint=800x1200mm', 'the nearest name wins: a model of exactly that name, then the pattern with more of the name written (this one, for A_HC_80), then the later line'],
  ]],
  ['Rules: apply', 'Settings for every element a selector picks, written as a link rule’s selector: each takes them where its own line does not say, over its model’s and a row’s. The later rule wins where two say one setting.', [
    ['apply kind=rack,id=A_HC_* footprint=600x1200mm', 'every rack whose id starts A_HC_ is 600 x 1200 mm'],
    ['apply kind=rack,id=AI_HC_42_R[154..160]_* facing=south', 'a range picks too: the racks R154 to R160'],
    ['apply kind=rack,id=*_NET_*,!+legacy model=NET800', 'a rule may give a model=, and that model applies; ! leaves some out'],
    ['apply kind=node,role=server +gpu', 'tags add up, rule after rule'],
  ]],
  ['Details', 'What is unique to one element or one cable, kept apart from the lines above so they can be ranges: applied as the file is read, as if written on the element’s line. Older readers skip these lines as comments.', [
    ['#~detail hall/a/r01/u05 serial=SN123 mac=b8:ce:f6:20:82:3c +asset9117', 'one element, by its path: any attribute or tag but those that place it (u=, at=, id=, ...)'],
    ['#~cable data hall/a/r01/u05 hall/a/r01/leaf1 ports="eth0 <-> Ethernet5"', 'one cable, by its net and its two ends: its ports, shown when it is hovered'],
    ['#~cable data hall/a/r01/leaf1 hall/net/n1/spine1 note="patched 2026-11"', 'a count=2 pair takes two such lines, the first for the first cable'],
  ]],
  ['Selectors', 'For link rules and the filter bar.', [
    ['+tag', 'tag (inherited too)', true],
    ['^tag', 'tag on the element itself', true],
    ['kind=rack', 'by kind', true],
    ['model=r76*', 'attribute; * is any run of characters', true],
    ['model=r762?', '? is exactly one character', true],
    ['+stor*', 'globs work on tags too', true],
    ['!+decom', 'negation', true],
    ['a|b', 'or', true],
    ['+gpu,role=server', 'comma is AND', true],
    ['id=u[01..12]', 'a range: exactly the ids it makes, u01 to u12 (link rules)', true],
    ['path=hall/a/r[01..04]/u[01..20]', 'ranges in a path; commas and bars inside them belong to the range', true],
  ]],
  ['Filter bar and generator hosts', 'The filter bar, and the load generator’s hosts box, take more: sections and boolean logic.', [
    ['in:A01', 'inside A01 (by id, name or path: in:H1/A01)', true],
    ['in:A[01..04]', 'ranges, the way a layout writes them', true],
    ['ht11r[01,05,07]u[7..11]', 'names by range or list, in a bare term too: u[7..11] finds u07 to u11', true],
    ['role=server (in:A01 or in:B[03..05])', 'and, or, not, and parentheses', true],
    ['role=server not +gpu', 'not binds tightest, then and (a space), then or', true],
  ]],
];

/** Every snippet the syntax reference offers, for the suite to hold it to the parser. */
export const referenceSnippets = () => REFERENCE.flatMap(([, , rows]) => rows.map(([snippet]) => snippet));

/** Build the clickable syntax reference into `host`. */
export function renderReference(host, insert) {
  host.textContent = '';
  const heading = document.createElement('h2');
  heading.textContent = 'Syntax — click to insert';
  host.append(heading);
  for (const [title, blurb, rows] of REFERENCE) {
    const h = document.createElement('h3');
    h.textContent = title;
    host.append(h);
    if (blurb) {
      const p = document.createElement('p');
      p.textContent = blurb;
      host.append(p);
    }
    for (const [snippet, note, inline] of rows) {
      const row = document.createElement('div');
      row.className = 'ref-row';
      row.title = 'Insert at the cursor';
      const code = document.createElement('code');
      code.textContent = snippet;
      row.append(code);
      if (note) {
        const n = document.createElement('span');
        n.className = 'ref-note';
        n.textContent = note;
        row.append(n);
      }
      row.addEventListener('click', () => insert(snippet, !inline));
      host.append(row);
    }
  }
}
