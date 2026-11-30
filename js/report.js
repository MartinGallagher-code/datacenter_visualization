// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The load report: what each file handed over actually did. The warnings list
// says what was wrong *inside* a file; this says whether the file arrived at
// all, which is the question a viewer that quietly drops one leaves you unable
// to answer. Pure text and levels, so the wording is testable.
//
// Levels: 'ok' it worked, 'note' it worked but not the way you would guess,
// 'warn' something you asked for did not happen.

const DETAIL_LINES = 20;   // per file, before the rest becomes a count

export const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

/** A results warning names its file: "line 5:" alone is ambiguous with two. */
export const prefixed = (name, warning) => (name ? `${name} — ${warning}` : warning);

function detail(name, warnings) {
  const lines = warnings.slice(0, DETAIL_LINES).map((w) => prefixed(name, w));
  if (warnings.length > lines.length) lines.push(`… and ${warnings.length - lines.length} more`);
  return lines;
}

/**
 * What one results file did. Every file's overlays are its own -- two files
 * that carry the same test name are two overlays, never one -- so the case
 * worth spelling out is the quiet one: a file that produced nothing at all.
 */
export function resultsFileNotice(name, { fresh, reloaded = 0, samples, warnings, wide = false }) {
  const label = name || 'pasted results';
  const lines = detail(name, warnings);

  if (!fresh.length) {
    const why = warnings.length
      ? `${plural(warnings.length, 'line')} could not be read`
      : 'no data lines in it (empty, or all comments)';
    // A re-read replaces what the file brought before, so a file that has
    // since been emptied takes its old metrics with it. Silently losing them
    // would be the same class of surprise this report exists to end.
    const lost = reloaded ? ` — and the ${plural(reloaded, 'metric')} it loaded before are gone with it` : '';
    return { level: 'warn', text: `${label}: nothing loaded — ${why}${lost}`, lines };
  }

  const summary = `${label}: ${plural(fresh.length, 'metric')}, ${plural(samples, 'sample')}`;
  const notes = [];
  // Which reader read it. A wide table's metrics are its column headings and
  // are shared with the rest of the folder, so "one metric per column, and it
  // may already have had samples in it" is the difference worth naming.
  if (wide) notes.push('read as a wide TSV table, one metric per column');
  // Loading the same file twice replaces it rather than counting it twice,
  // which is worth saying: nothing was added the second time.
  if (reloaded) {
    notes.push(wide
      ? 're-read, replacing the rows it loaded before'
      : `re-read, replacing the ${plural(reloaded, 'metric')} it loaded before`);
  }
  // "warnings", not "lines skipped": a warning can be a line that could not be
  // read at all, or a token on a line that loaded fine, and calling the second
  // one a skipped line sends you looking for missing data that is right there.
  if (warnings.length) notes.push(plural(warnings.length, 'warning'));

  return {
    level: warnings.length ? 'warn' : reloaded ? 'note' : 'ok',
    text: notes.length ? `${summary} — ${notes.join(', ')}` : summary,
    lines,
  };
}

export function layoutNotice(name, elements, warnings) {
  return {
    level: warnings.length ? 'warn' : 'ok',
    text: `${name}: ${plural(elements, 'element')}`
      + (warnings.length ? `, ${plural(warnings.length, 'warning')}` : ''),
    // Through detail(), like a results file: this used to slice to the cap
    // and drop the rest without the "… and N more" line, so a layout with a
    // hundred warnings showed twenty and looked like it had twenty.
    lines: detail('', warnings),
  };
}

// A floor plan whose cables took this long to wire, most of it in testing
// link ends against every element, says so (DV-014).
export const SLOW_LINKS_MS = 2000;
const SLOW_SCAN_TESTS = 10000000;   // ends tested x elements: about a second

/**
 * Said after a load whose cables were slow to wire because their ends could
 * not be looked up: what made it slow and how to write it so it is not. The
 * page cannot say anything while the parse runs, so it says it afterwards;
 * the next load of the same file is no quicker, but the reason is no longer
 * a guess. Null for a quick load, or one slow for another reason (a floor
 * of half a million cables is slow to wire however its ends are written).
 */
export function slowLinksNotice(name, stats, elements) {
  if (!stats || stats.ms < SLOW_LINKS_MS || !stats.scans || stats.scans * elements < SLOW_SCAN_TESTS) return null;
  const s = stats.ms < 10000 ? (stats.ms / 1000).toFixed(1) : Math.round(stats.ms / 1000);
  return {
    level: 'note',
    text: `${name ? `${name}: ` : ''}wiring the cables took ${s} s, testing ${plural(stats.scans, 'link end')} `
      + `against every one of the ${plural(elements, 'element')}`,
    lines: [
      'A link end written with a wildcard (* or ?), a tag (+tag or ^tag) or a ! is tested against '
        + 'every element, once for each different way it is written.',
      'Written as path=, name=, id= or any key=value with no wildcard, or as a bare name or path, '
        + 'it is looked up instead: a file of 46,000 such lines opens in a second or two.',
    ],
  };
}

/**
 * A viewer holds one floor plan, so handing it two silently used the last and
 * dropped the rest. It still uses the last; it no longer says nothing.
 */
export function droppedLayoutsNotice(names) {
  const kept = names[names.length - 1];
  return {
    level: 'warn',
    text: `${names.length} layout files at once, and a viewer holds one floor plan: `
      + `${kept} is the one on screen. Ignored: ${names.slice(0, -1).join(', ')}`,
    lines: [],
  };
}
