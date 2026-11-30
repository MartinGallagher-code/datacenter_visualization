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
//
// Globs work wherever a value is matched: `*` stands for any run of characters
// and `?` for exactly one, so `model=r76?` takes r760..r769 and `u??` the
// two-digit slots. Matching is case-insensitive throughout; datacenter
// inventories are typed by hand.

export const hasGlob = (s) => /[*?]/.test(s);

export function globToRegExp(glob) {
  const body = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&')
                   .replace(/\*/g, '.*')
                   .replace(/\?/g, '.');
  return new RegExp(`^${body}$`, 'i');
}

/**
 * Tag test for `+tag` / `^tag`. A plain tag stays a Set lookup -- this runs
 * per element per rule over hundreds of thousands of them -- and only a
 * pattern carrying `*` or `?` pays for the scan.
 */
export function tagMatcher(pattern, own) {
  const tag = pattern.toLowerCase();
  const pick = own ? (el) => el.tags : (el) => el.tagsAll;
  if (!hasGlob(tag)) return (el) => pick(el).has(tag);
  const re = globToRegExp(tag);
  return (el) => {
    for (const t of pick(el)) if (re.test(t)) return true;
    return false;
  };
}

// Whether a value matches one pattern: no value never does, a wildcard is a
// glob, anything else equal without case. The expression is built once per
// pattern, not once per element it is tested on, which made a wildcard
// selector ten times slower than it needed to be.
function valueMatcher(pattern) {
  if (!hasGlob(pattern)) {
    const want = String(pattern).toLowerCase();
    return (value) => value !== undefined && value !== null && String(value).toLowerCase() === want;
  }
  const re = globToRegExp(pattern);
  return (value) => value !== undefined && value !== null && re.test(String(value));
}

// One predicate, no commas, no pipes, no leading '!'. selectorIndex, below,
// narrows the elements this is run on, and must agree with it.
function compileAtom(atom) {
  if (atom.startsWith('+')) return tagMatcher(atom.slice(1), false);
  if (atom.startsWith('^')) return tagMatcher(atom.slice(1), true);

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
  const re = globToRegExp(atom);
  return (el) => {
    if (re.test(el.id) || re.test(el.name) || re.test(el.path)) return true;
    for (let p = el.parent; p; p = p.parent) if (re.test(p.id)) return true;
    return false;
  };
}

function compileTerm(term) {
  const alternatives = term.split('|').filter(Boolean).map((alt) => {
    let negate = false;
    while (alt.startsWith('!')) { negate = !negate; alt = alt.slice(1); }
    const fn = compileAtom(alt);
    return negate ? (el) => !fn(el) : fn;
  });
  if (alternatives.length === 1) return alternatives[0];
  return (el) => alternatives.some((fn) => fn(el));
}

export function compileSelector(selector) {
  const terms = String(selector).split(',').map((s) => s.trim()).filter(Boolean).map(compileTerm);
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
// testing every element gets. The forms it narrows, none with a `*` or `?`:
//
//   path=X  id=X  name=X  kind=X  KEY=X    compared without case, as above
//   X                                      a bare token: the id, name or path,
//                                          or the id of any ancestor
//   A,B                                    the narrowest term that narrows
//   A|B                                    when every alternative narrows
//
// Tags and negations are not narrowed: `+gpu` is half the floor, and `!X` is
// everything but one device. A term like that beside one that narrows, as in
// `name=X,+gpu`, is narrowed by the other.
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
      if (key === 'tag' || hasGlob(val)) return null;
      return field(key, val);
    }
    return hasGlob(atom) ? null : token(atom);
  };

  // One term, as compileTerm reads it.
  const termList = (term) => {
    const lists = [];
    for (let alt of term.split('|').filter(Boolean)) {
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
    const terms = String(selector).split(',').map((s) => s.trim()).filter(Boolean);
    let best = null;
    for (const term of terms) {
      const list = termList(term);
      if (list && (!best || list.length < best.length)) best = list;
      if (best && !best.length) break;
    }
    return best;
  };
}
