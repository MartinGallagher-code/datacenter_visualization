// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Selector predicates, shared by `link` rules in the DSL and by the UI filter box.
//
// A selector is a comma-separated AND-list of predicates:
//
//   +gpu              element (or an ancestor) carries the tag `gpu`
//   ^gpu              the tag is written on the element itself, not inherited
//   kind=rack         element kind
//   role=tor          attribute equals (glob-aware, inherited attrs count)
//   DH1/A/*           glob against id, name or full path
//   !+decom           negation of any predicate
//   +gpu|+fpga        OR between alternatives
//   id=u[01..20]      a range: the ids the same range makes, u01 to u20
//
// Globs work wherever a value is matched: `*` stands for any run of characters
// and `?` for exactly one, so `model=r76?` takes r760..r769 and `u??` the
// two-digit slots. Matching is case-insensitive throughout; datacenter
// inventories are typed by hand.
//
// So do ranges, written as a layout line writes them (`R[1..4,7..10]`,
// `[web|db]`, `r[01..04]/u[01..20]`): each stands for exactly what the same
// range makes as ids, padding and all, and the text around it is still
// glob-aware. Commas and bars inside the brackets belong to the range, not
// to the selector. A value that held brackets before ranges were read here
// (a name is free text) still matches as written, as well.

import { expand } from './expand.js';

export const hasGlob = (s) => /[*?]/.test(s);

const globBody = (glob) => glob.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  .replace(/\*/g, '.*')
  .replace(/\?/g, '.');
const literalBody = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function globToRegExp(glob) {
  return new RegExp(`^${globBody(glob)}$`, 'i');
}

const RANGE = /\[([^\]]*)\]/;

/** Whether a value holds a range in brackets. */
export const hasRange = (s) => RANGE.test(s);

/**
 * The pattern a range in brackets reads as, or null when one of its brackets
 * does not expand (it is then only ever text). Each bracket is the list of
 * what it expands to, in a regular expression rather than as every
 * combination: r[01..64]u[01..42] is one pattern, not 2,688 names.
 */
function rangeBody(pattern) {
  let body = '';
  let rest = pattern;
  let m;
  while ((m = RANGE.exec(rest))) {
    let alternatives;
    try { alternatives = expand(`[${m[1]}]`); } catch { return null; }
    if (!alternatives.length) return null;
    body += `${globBody(rest.slice(0, m.index))}(?:${alternatives.map(literalBody).join('|')})`;
    rest = rest.slice(m.index + m[0].length);
  }
  return body + globBody(rest);
}

/** A value as a pattern: globs, and ranges where it has any, as well as the text as written. */
export function patternRegExp(pattern) {
  const ranged = hasRange(pattern) ? rangeBody(pattern) : null;
  return new RegExp(`^(?:${globBody(pattern)}${ranged === null ? '' : `|${ranged}`})$`, 'i');
}

/**
 * Where a selector splits on `sep` -- its commas, then its bars -- leaving
 * alone those inside a range's brackets. A bracket never closed is only a
 * character, as it always was.
 */
export function splitOutside(text, sep) {
  const out = [];
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '[') {
      const close = text.indexOf(']', i + 1);
      if (close > 0) {
        cur += text.slice(i, close + 1);
        i = close;
        continue;
      }
    }
    if (c === sep) {
      out.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  out.push(cur);
  return out;
}

/**
 * Tag test for `+tag` / `^tag`. A plain tag stays a Set lookup -- this runs
 * per element per rule over hundreds of thousands of them -- and only a
 * pattern carrying `*` or `?` pays for the scan.
 */
export function tagMatcher(pattern, own, ranges = false) {
  const tag = pattern.toLowerCase();
  const pick = own ? (el) => el.tags : (el) => el.tagsAll;
  const ranged = ranges && hasRange(tag);
  if (!hasGlob(tag) && !ranged) return (el) => pick(el).has(tag);
  const re = ranged ? patternRegExp(tag) : globToRegExp(tag);
  return (el) => {
    for (const t of pick(el)) if (re.test(t)) return true;
    return false;
  };
}

/**
 * A test of one value against a pattern, made once per selector rather than
 * once per element: a plain value is compared, a glob or a range matched.
 */
function valueTest(pattern) {
  if (hasGlob(pattern) || hasRange(pattern)) {
    const re = patternRegExp(pattern);
    return (value) => value !== undefined && value !== null && re.test(String(value));
  }
  const want = String(pattern).toLowerCase();
  return (value) => value !== undefined && value !== null && String(value).toLowerCase() === want;
}

// One predicate, no commas, no pipes, no leading '!'.
function compileAtom(atom) {
  if (atom.startsWith('+')) return tagMatcher(atom.slice(1), false, true);
  if (atom.startsWith('^')) return tagMatcher(atom.slice(1), true, true);

  const eqAt = atom.indexOf('=');
  if (eqAt > 0) {
    const key = atom.slice(0, eqAt).toLowerCase();
    const test = valueTest(atom.slice(eqAt + 1));
    if (key === 'kind') return (el) => test(el.kind);
    if (key === 'id') return (el) => test(el.id);
    if (key === 'name') return (el) => test(el.name);
    if (key === 'path') return (el) => test(el.path);
    if (key === 'tag') return (el) => [...el.tagsAll].some(test);
    return (el) => test(el.attrsEff[key]);
  }

  // Bare token: glob over identity fields, and over the id of any ancestor so that
  // `DH1` selects everything in that room.
  const re = patternRegExp(atom);
  return (el) => {
    if (re.test(el.id) || re.test(el.name) || re.test(el.path)) return true;
    for (let p = el.parent; p; p = p.parent) if (re.test(p.id)) return true;
    return false;
  };
}

function compileTerm(term) {
  const alternatives = splitOutside(term, '|').filter(Boolean).map((alt) => {
    let negate = false;
    while (alt.startsWith('!')) { negate = !negate; alt = alt.slice(1); }
    const fn = compileAtom(alt);
    return negate ? (el) => !fn(el) : fn;
  });
  if (alternatives.length === 1) return alternatives[0];
  return (el) => alternatives.some((fn) => fn(el));
}

export function compileSelector(selector) {
  const terms = splitOutside(String(selector), ',').map((s) => s.trim()).filter(Boolean).map(compileTerm);
  if (!terms.length) return () => true;
  return (el) => terms.every((fn) => fn(el));
}
