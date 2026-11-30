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

// Whether a value matches one pattern: no value never does, a wildcard is a
// glob, a range is what it makes (patternRegExp), anything else equal without
// case. The expression is built once per pattern, not once per element it is
// tested on, which made a wildcard selector ten times slower than it needed
// to be.
function valueMatcher(pattern) {
  if (hasGlob(pattern) || hasRange(pattern)) {
    const re = patternRegExp(pattern);
    return (value) => value !== undefined && value !== null && re.test(String(value));
  }
  const want = String(pattern).toLowerCase();
  return (value) => value !== undefined && value !== null && String(value).toLowerCase() === want;
}

// One predicate, no commas, no pipes, no leading '!'. selectorIndex, below,
// narrows the elements this is run on, and must agree with it.
function compileAtom(atom) {
  if (atom.startsWith('+')) return tagMatcher(atom.slice(1), false, true);
  if (atom.startsWith('^')) return tagMatcher(atom.slice(1), true, true);

  const eqAt = atom.indexOf('=');
  if (eqAt > 0) {
    const key = atom.slice(0, eqAt).toLowerCase();
    const is = valueMatcher(atom.slice(eqAt + 1));
    if (key === 'kind') return (el) => is(el.kind);
    if (key === 'id') return (el) => is(el.id);
    if (key === 'name') return (el) => is(el.name);
    if (key === 'path') return (el) => is(el.path);
    if (key === 'tag') return (el) => [...el.tagsAll].some(is);
    return (el) => is(el.attrsEff[key]);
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

// ------------------------------------------------------------------ lookup
//
// Testing a selector costs a pass over every element on the floor, and a file
// wired one `link` line per cable pays that once per line: 35,000 lines on a
// floor of 12,000 devices took close to two minutes to load (DV-014). Nearly
// every one of those selectors names a device -- by path, name or id -- and
// an index finds it at once.
//
// selectorIndex(all) returns lookup(selector): the elements of `all` the
// selector could select, in the order of `all`, or null when it cannot narrow
// them down. It may return more than the selector selects, never fewer, so a
// caller still runs compileSelector over what it returns and gets exactly what
// testing every element gets. The forms it narrows, none with a `*` or `?`
// or a range in brackets:
//
//   path=X  id=X  name=X  kind=X  KEY=X    compared without case, as above
//   X                                      a bare token: the id, name or path,
//                                          or the id of any ancestor
//   A,B                                    the narrowest term that narrows
//   A|B                                    when every alternative narrows
//
// Tags and negations are not narrowed: `+gpu` is half the floor, and `!X` is
// everything but one device. Nor is a range (`id=u[01..20]`), which matches
// what it makes as well as its text as written. A term like that beside one
// that narrows, as in `name=X,+gpu`, is narrowed by the other. A selector is
// split on `,` and `|` only outside brackets, as compileSelector splits it.
//
// compileAtom above decides what matches, and this has to agree with it: a
// change to one is a change to both, and the tests compare the two on every
// form (tests/run.mjs, "selector lookup").

// A key for a bare token that two strings share whenever its regular
// expression, case-insensitive and not unicode, takes one for the other. Such
// a match is code unit by code unit, and the standard's Canonicalize never
// folds a unit above 127 onto one below it, so an ASCII unit only ever matches
// ASCII units, the ones equal to it in lower case. Every other unit is folded
// to one key, which only adds candidates for the compiled selector to refuse.
export function tokenKey(value) {
  const s = String(value);
  if (!/[^\x00-\x7f]/.test(s)) return s.toLowerCase();
  return s.replace(/[A-Z]/g, (c) => c.toLowerCase()).replace(/[^\x00-\x7f]/g, '\uffff');
}

export function selectorIndex(all) {
  const fields = new Map();     // key= -> Map(value in lower case -> elements)
  let tokens = null;            // tokenKey -> elements
  let rank = null;              // element -> place in `all`, for unions
  const NONE = [];

  const valueOf = (key) => {
    if (key === 'kind') return (el) => el.kind;
    if (key === 'id') return (el) => el.id;
    if (key === 'name') return (el) => el.name;
    if (key === 'path') return (el) => el.path;
    return (el) => el.attrsEff[key];
  };

  // Every element under the value it has for key=, as valueMatcher reads it:
  // an element without one matches no value.
  const field = (key, value) => {
    let map = fields.get(key);
    if (!map) {
      map = new Map();
      const get = valueOf(key);
      for (const el of all) {
        const v = get(el);
        if (v === undefined || v === null) continue;
        const k = String(v).toLowerCase();
        const list = map.get(k);
        if (list) list.push(el);
        else map.set(k, [el]);
      }
      fields.set(key, map);
    }
    return map.get(String(value).toLowerCase()) || NONE;
  };

  // Every element under the key of its id, its name, its path and the id of
  // each of its ancestors: what a bare token tests.
  const token = (atom) => {
    if (!tokens) {
      tokens = new Map();
      const add = (k, el) => {
        const list = tokens.get(k);
        if (!list) tokens.set(k, [el]);
        else if (list[list.length - 1] !== el) list.push(el);
      };
      const idKey = new Map();
      const idKeyOf = (el) => {
        let k = idKey.get(el);
        if (k === undefined) idKey.set(el, (k = tokenKey(el.id)));
        return k;
      };
      for (const el of all) {
        add(idKeyOf(el), el);
        add(tokenKey(el.name), el);
        add(tokenKey(el.path), el);
        for (let p = el.parent; p; p = p.parent) add(idKeyOf(p), el);
      }
    }
    return tokens.get(tokenKey(atom)) || NONE;
  };

  const union = (lists) => {
    if (!rank) {
      rank = new Map();
      all.forEach((el, i) => rank.set(el, i));
    }
    const seen = new Set();
    const out = [];
    for (const list of lists) for (const el of list) if (!seen.has(el)) { seen.add(el); out.push(el); }
    return out.sort((x, y) => rank.get(x) - rank.get(y));
  };

  // One predicate, as compileAtom reads it; null when it cannot narrow.
  const atomList = (atom) => {
    if (atom.startsWith('+') || atom.startsWith('^')) return null;
    const eqAt = atom.indexOf('=');
    if (eqAt > 0) {
      const key = atom.slice(0, eqAt).toLowerCase();
      const val = atom.slice(eqAt + 1);
      if (key === 'tag' || hasGlob(val) || hasRange(val)) return null;
      return field(key, val);
    }
    return hasGlob(atom) || hasRange(atom) ? null : token(atom);
  };

  // One term, as compileTerm reads it.
  const termList = (term) => {
    const lists = [];
    for (let alt of splitOutside(term, '|').filter(Boolean)) {
      let negate = false;
      while (alt.startsWith('!')) { negate = !negate; alt = alt.slice(1); }
      if (negate) return null;
      const list = atomList(alt);
      if (!list) return null;
      lists.push(list);
    }
    if (!lists.length) return NONE;   // a term of nothing but `|` matches nothing
    return lists.length === 1 ? lists[0] : union(lists);
  };

  return (selector) => {
    const terms = splitOutside(String(selector), ',').map((s) => s.trim()).filter(Boolean);
    let best = null;
    for (const term of terms) {
      const list = termList(term);
      if (list && (!best || list.length < best.length)) best = list;
      if (best && !best.length) break;
    }
    return best;
  };
}
