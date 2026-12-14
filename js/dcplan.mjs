// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// dcplan: a .dc layout's floor plan as a drawing -- DXF for a CAD program,
// or an SVG drawing sheet to print to scale.
//
// The command line around js/floorplan.js, the module the viewer's Export
// plan control uses, so the two write the same file. It is Node, as
// dccompact is, because the only .dc parser is the viewer's.
//
// Run from a checkout as tools/dcplan; installed with pip, `dcplan` runs
// this file with the Node it finds on PATH.

import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

import { floorPlan, PAPER, PAPERS, today, toDXF, toPDF, toSVG } from './floorplan.js';
import { parseLayout } from './parse.js';
import { VERSION } from './version.js';

const PROG = 'dcplan';

export const VERSION_NOTICE = `${PROG} ${VERSION}
Copyright (C) 2026 Martin J. Gallagher
License: GPL-3.0-or-later <https://www.gnu.org/licenses/gpl-3.0.html>
This is free software: you are free to change and redistribute it.
There is no warranty, to the extent permitted by law.
`;

const USAGE = `usage: ${PROG} [-o FILE] [-f dxf|pdf|svg] [--room ROOM] [--paper SIZE] [--scale N] [--date DATE] [-q] [FILE]\n`;

export const HELP = `${USAGE}
Draw a .dc layout's floor plan: every layout=tiles room seen from above, at
its real size, as a CAD drawing (DXF) or drawing sheets to print (PDF, SVG).

Each rack is its footprint in millimetres, from the tile it stands on and
its footprint=, on tiles as big as the room's tile= says (600 mm where it
says nothing, which the sheet notes). Around the racks: the room's walls,
doors, columns and tiles kept clear, equipment standing on the floor, which
way racks face and the hot and cold aisles marked on the floor, the faint tile
grid with its row letters and tile numbers, the overall dimensions, a scale
bar, a north arrow (north is the top of the sheet, as in the plan view) and
a title block. What has no tile is listed in the notes, not drawn.

Each room is drawn at the largest of 1:50, 1:100, 1:200, 1:500 ... at which
it fits the sheet. Rooms share a sheet where they fit on it at the same
scale and their title blocks agree; otherwise each takes a sheet of its own,
so one run draws every tile room. A DXF holds every sheet, side by side; a
PDF holds every sheet, a page each; an SVG holds one, so -o hall.svg writes
hall-1.svg, hall-2.svg ... when there are several. The title block's company=, project=, drawing_title=,
drawing_no=, drawing_rev=, drawing_date=, drawn_by=, checked_by= and
approved_by= come from the file: the dc line, or a line above the room.

It draws the file and nothing else: no results, no filter, nothing closed,
so the same file gives the same drawing (but for the date).

  FILE                  the .dc file; - or none reads standard input
  -o, --output FILE     write the drawing to FILE, not standard output; a
                        name ending .dxf, .pdf or .svg says which to write; SVG
                        sheets, when there are several, go to FILE-1.svg,
                        FILE-2.svg ...
  -f, --format FORMAT   dxf: AutoCAD R12 DXF, in millimetres, on named
                        layers, which every CAD program opens; pdf: every
                        sheet a page, A3 (by default), to print at 100% at
                        the scale each states; svg: a sheet sized in
                        millimetres, to print at 100% the same way
      --room ROOM       draw only this tile room (its id, name or path);
                        every tile room, on as many sheets as it takes,
                        without it
      --paper SIZE      ${Object.keys(PAPERS).join(', ')}, landscape (default ${PAPER})
      --scale N         draw every room at 1:N; by default each at the
                        largest of 1:50, 1:100, 1:200, 1:500 ... it fits at
      --date DATE       the date in the title block, over the file's
                        drawing_date= (default: that, or today)
  -q, --quiet           no report on standard error
  -h, --help            show this help, then exit
  -V, --version         show version, copyright and licence, then exit

Exit status: 0 when the drawing is written; 1 when the file cannot be read,
or has no tile room with anything on its floor; 2 for a mistake on the
command line, or SVG sheets to standard output, which holds only one.

  ${PROG} hall.dc -o hall.dxf
  ${PROG} hall.dc -o hall.pdf
  ${PROG} hall.dc -o hall.svg --paper A1
  ${PROG} -f svg --room HC42 < hall.dc > hc42.svg
`;

const defaultIo = {
  readFile: (path) => readFileSync(path, 'utf8'),
  readStdin: () => readFileSync(0, 'utf8'),
  writeFile: (path, text) => writeFileSync(path, text),
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
  today: () => today(),
};

/** Why a read or write failed, in words rather than an errno. */
function failure(err) {
  if (!err || !err.code) return String(err && err.message ? err.message : err);
  return {
    ENOENT: 'no such file or directory',
    EACCES: 'permission denied',
    EISDIR: 'is a directory',
    ENOTDIR: 'a part of the path is not a directory',
  }[err.code] || err.message;
}

const FORMATS = ['dxf', 'pdf', 'svg'];

/**
 * The command. Returns the exit status rather than exiting, so it can be
 * called with an `io` of its own.
 */
export function main(argv, io = defaultIo) {
  let output = null;
  let format = null;
  let room = null;
  let paper = PAPER;
  let scale = null;
  let date = null;
  let quiet = false;
  const files = [];
  const usage = (why) => {
    io.err(`${USAGE}${PROG}: ${why}\n`);
    return 2;
  };
  // An option and its value, as -o FILE, --output FILE or --output=FILE.
  const valued = { '-o': 'output', '--output': 'output', '-f': 'format', '--format': 'format', '--room': 'room', '--paper': 'paper', '--scale': 'scale', '--date': 'date' };
  const set = (name, value) => {
    if (name === 'output') output = value;
    else if (name === 'format') format = value;
    else if (name === 'room') room = value;
    else if (name === 'paper') paper = value;
    else if (name === 'scale') scale = value;
    else date = value;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') { files.push(...argv.slice(i + 1)); break; }
    if (arg === '-h' || arg === '--help') { io.out(HELP); return 0; }
    if (arg === '-V' || arg === '--version') { io.out(VERSION_NOTICE); return 0; }
    if (arg === '-q' || arg === '--quiet') { quiet = true; continue; }
    if (valued[arg]) {
      if (i + 1 >= argv.length) return usage(`${arg} needs a value`);
      set(valued[arg], argv[++i]);
      continue;
    }
    const eq = arg.indexOf('=');
    if (arg.startsWith('--') && eq > 0 && valued[arg.slice(0, eq)]) { set(valued[arg.slice(0, eq)], arg.slice(eq + 1)); continue; }
    if ((arg.startsWith('-o') || arg.startsWith('-f')) && arg.length > 2) { set(valued[arg.slice(0, 2)], arg.slice(2)); continue; }
    if (arg.startsWith('-') && arg !== '-') return usage(`no such option: ${arg}`);
    files.push(arg);
  }
  if (files.length > 1) return usage(`one file at a time, and this is ${files.length}: ${files.join(' ')}`);
  if (output === '') return usage('-o needs a file name');
  if (format !== null) {
    format = format.toLowerCase();
    if (!FORMATS.includes(format)) return usage(`-f is dxf, pdf or svg, not ${format}`);
  } else if (output) {
    const ext = (/\.([^./\\]+)$/.exec(output) || [])[1];
    format = ext ? ext.toLowerCase() : null;
    if (!FORMATS.includes(format)) return usage(`${output} does not end .dxf, .pdf or .svg -- say which to write with -f dxf, -f pdf or -f svg`);
  } else {
    return usage('say which to write: -f dxf, -f pdf or -f svg (or -o FILE ending .dxf, .pdf or .svg)');
  }
  if (!PAPERS[String(paper).toUpperCase()]) return usage(`--paper is ${Object.keys(PAPERS).join(', ')}, not ${paper}`);
  if (scale !== null) {
    const m = /^\s*(?:1\s*:\s*)?(\d+(?:\.\d+)?)\s*$/.exec(scale);
    const n = m ? Number(m[1]) : NaN;
    if (!(n >= 1 && n <= 1000000)) return usage(`--scale is N for 1:N, a number from 1 to 1000000 -- not ${scale}`);
    scale = n;
  }
  if (date !== null && /[\u0000-\u001f]/.test(date)) return usage('--date may not hold a control character');

  const file = files[0] && files[0] !== '-' ? files[0] : null;
  const name = file || 'standard input';
  let text;
  try {
    text = file ? io.readFile(file) : io.readStdin();
  } catch (err) {
    io.err(`${PROG}: ${name}: ${failure(err)}\n`);
    return 1;
  }
  if (text.includes('\u0000')) {
    io.err(`${PROG}: ${name}: not a text file, so not a .dc layout\n`);
    return 1;
  }
  const model = parseLayout(text);
  if (!model.all.length) {
    io.err(`${PROG}: ${name}: no elements -- not a .dc layout, or one with nothing in it\n`);
    return 1;
  }
  let plan;
  try {
    plan = floorPlan(model, {
      paper, scale, room, date: date ?? io.today(), dateWins: date !== null, file: file ? basename(file) : '',
    });
  } catch (err) {
    io.err(`${PROG}: ${name}: ${err.message}\n`);
    return 1;
  }
  // A DXF and a PDF hold every sheet; an SVG one, so several sheets are several files.
  const many = format === 'svg' && plan.sheets.length > 1;
  if (many && !output) {
    return usage(`${name} draws on ${plan.sheets.length} sheets, and an SVG holds one: give -o FILE.svg, `
      + `and they are written as FILE-1.svg ... FILE-${plan.sheets.length}.svg`);
  }
  const outputs = format === 'dxf' ? [[output, toDXF(plan)]] : format === 'pdf' ? [[output, toPDF(plan)]]
    : plan.sheets.map((_, k) => [many ? sheetFile(output, k + 1) : output, toSVG(plan, k)]);
  for (const [path, drawing] of outputs) {
    try {
      if (path) io.writeFile(path, drawing);
      else io.out(drawing);
    } catch (err) {
      io.err(`${PROG}: ${path || 'standard output'}: ${failure(err)}\n`);
      return 1;
    }
  }
  if (!quiet) {
    const ids = (rooms) => rooms.map((r) => r.id).join(', ');
    const where = outputs.map(([path]) => path || 'standard output').join(', ');
    if (plan.sheets.length === 1) {
      const [s] = plan.sheets;
      io.err(`${PROG}: ${name}: ${s.rooms.length === 1 ? 'room' : 'rooms'} ${ids(s.rooms)} at 1:${s.scale} on ${plan.paper}, `
        + `${format.toUpperCase()} written to ${where}\n`);
    } else {
      io.err(`${PROG}: ${name}: rooms ${ids(plan.rooms)} on ${plan.sheets.length} sheets of ${plan.paper}, `
        + `${format.toUpperCase()} written to ${where}\n`);
      for (const s of plan.sheets) io.err(`  sheet ${s.number}: ${ids(s.rooms)} at 1:${s.scale}\n`);
    }
    for (const note of plan.notes.slice(1)) io.err(`  ${note}\n`);
  }
  return 0;
}

/** Sheet k's file: hall.svg's second sheet is hall-2.svg. */
export function sheetFile(path, k) {
  const m = /^(.*?)(\.[^./\\]*)?$/.exec(path);
  return `${m[1]}-${k}${m[2] || ''}`;
}

// Run as a program (`node js/dcplan.mjs`, which is what the pip-installed
// command does), not when tools/dcplan imports it.
const self = fileURLToPath(import.meta.url);
let invoked = '';
try { invoked = process.argv[1] ? realpathSync(process.argv[1]) : ''; } catch { /* not a file */ }
if (invoked === realpathSync(self)) {
  process.stdout.on('error', (err) => { if (err.code === 'EPIPE') process.exit(0); throw err; });
  process.exitCode = main(process.argv.slice(2));
}
