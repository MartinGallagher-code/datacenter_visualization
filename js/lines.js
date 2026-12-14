// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Which elements the lines of a layout make (DV-036): what Edit layout
// highlights for the line its cursor is on.
//
// Every element keeps the 1-based line that made it (`el.line`), so a line is
// found by asking every element once. That is done the first time a model is
// asked and kept with it, so moving the cursor costs a lookup, never a pass
// over the elements: one ranged line in mega.dc makes 204,800 of them.
//
// Three kinds of line point at elements without making them:
//   - an element line makes every element its ranges make, in every place
//     the lines above it put it, and none where its if= does not hold;
//   - `#~detail PATH` adds details to the element at PATH;
//   - `model NAME` defines a device for every element whose own line (or
//     #~detail) says model=NAME, or a name NAME matches when it holds * or ?
//     (DV-049), unless a nearer name takes it. Defined twice, the later line
//     is the one used, so the earlier one points at nothing.
//   - `apply SELECTOR ...` (DV-050) points at every element its selector
//     picked.
// Anything else -- a comment, a blank line, net, link, title, #~cable,
// #~label, #~aisle -- makes no element and points at none.

import { modelFor } from './parse.js';

const INDEXES = new WeakMap();

/** The model's elements by the line that makes them or points at them, built once per model. */
function indexOf(model) {
  let index = INDEXES.get(model);
  if (index) return index;
  const byLine = new Map();
  const add = (line, el) => {
    if (!line) return;
    const at = byLine.get(line);
    if (at) at.push(el);
    else byLine.set(line, [el]);
  };
  for (const el of model.all) add(el.line, el);
  const details = model.details && model.details.elements;
  if (details) for (const [el, detail] of details) add(detail.line, el);
  if (model.models && model.models.size) {
    // `attrs` is what the element's own line and its details say, with its
    // model's settings merged in: model= there is the element's own, never
    // one inherited from the rack it stands in. The model line it points at
    // is the one it took them from, a pattern's included (DV-049).
    for (const el of model.all) {
      const name = el.attrs && el.attrs.model;
      if (name === undefined || name === null) continue;
      const def = modelFor(model, name);
      if (def) add(def.line, el);
    }
  }
  if (model.applied && model.applied.size) {
    for (const [el, { lines }] of model.applied) for (const line of lines) add(line, el);
  }
  index = { byLine };
  INDEXES.set(model, index);
  return index;
}

/**
 * The elements lines `from` to `to` (1-based, both included) make or point
 * at, each once: line by line, and on each line in the order the layout
 * makes them.
 */
export function elementsOnLines(model, from, to = from) {
  if (!model || !model.all || !model.all.length) return [];
  const lo = Math.max(1, Math.min(from, to));
  const hi = Math.max(from, to);
  const { byLine } = indexOf(model);
  const lines = [];
  if (hi - lo + 1 <= byLine.size) {
    for (let line = lo; line <= hi; line++) {
      const els = byLine.get(line);
      if (els) lines.push(els);
    }
  } else {
    for (const [line, els] of byLine) if (line >= lo && line <= hi) lines.push(els);
  }
  // One line names each element once. Several can name one twice: its own
  // line and its #~detail, say.
  if (lines.length === 1) return [...lines[0]];
  const seen = new Set();
  for (const els of lines) for (const el of els) seen.add(el);
  return [...seen];
}

/**
 * The line, 1-based, that a character offset in `text` is on: the number of
 * line breaks before it, plus one.
 */
export function lineAt(text, offset) {
  let line = 1;
  const end = Math.min(offset, text.length);
  for (let at = text.indexOf('\n'); at !== -1 && at < end; at = text.indexOf('\n', at + 1)) line++;
  return line;
}

/**
 * The lines a textarea's selection touches: from the line its start is on
 * to the line its end is on. A selection that ends just after a line break
 * -- a whole line taken with its newline, as a triple-click takes it --
 * ends on that line, not on the next one it has not touched.
 */
export function selectedLines(text, start, end) {
  const s = Math.min(start, end);
  let e = Math.max(start, end);
  if (e > s && text[e - 1] === '\n') e--;
  const from = lineAt(text, s);
  if (e === s) return { from, to: from };
  let to = from;
  for (let at = text.indexOf('\n', s); at !== -1 && at < e; at = text.indexOf('\n', at + 1)) to++;
  return { from, to };
}
