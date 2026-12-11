// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

//
// This program is free software: you can redistribute it and/or modify it under
// the terms of the GNU General Public License as published by the Free Software
// Foundation, either version 3 of the License, or (at your option) any later
// version. This program is distributed WITHOUT ANY WARRANTY; see the GNU General
// Public License (LICENSE, or <https://www.gnu.org/licenses/>) for details.
//
// SPDX-License-Identifier: GPL-3.0-or-later

// Headless test suite: node tests/run.mjs
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { expand, subst } from '../js/expand.js';
import { compileSelector, tokenKey } from '../js/select.js';
import { FORMS, wiredFloor, wiredLayout, wiredLines } from './wired.mjs';
import {
  parseLayout, isColor, looksLikeLayout, LINK_OPTS, NUMBERS, portsUsed, readBreakout, readBytes, readDuration, readPorts,
  TILE_COL_MAX, TILE_ROW_LETTERS, TILE_STARTS, tileColNumber, tileGrid, tileRowLetters, tileRowNumber,
  DETAIL_REFUSED, FOOTPRINT_TILES, readFootprint, readLength, TILE_MM, tilesCovered, FACINGS, facingOf, facingSide,
  readShift, shiftOf, shiftText,
  FLOOR_KEYS, readTileArea, tileOutside, LAYOUTS,
  coverFrom, flushOf, footprintFrom, FLUSH_DEPTHS, FLUSH_SIDES, flushFrom, readFlush,
  ANCHORS, anchorFrom, anchorText, frontLeftOf, readAnchor,
  readTrayDepth, TRAY_LEVELS, TRAY_WIDTH_MM, modelFor,
} from '../js/parse.js';
import { bandOf, erode, lineText, longestRun, outlineOf, runText, trayPath, trayRun } from '../js/trays.js';
import {
  parseResults, bindOverlay, overlayValue, AGGREGATIONS, extent,
  recomputeStats, zScore, formatValue, unitFor, zRangeOf, paletteOf, invertedOf, overlayKey,
  valueWithUnit, NO_VALUE, recomputeDomain, readNumber, clearOverlayCache,
  readingText, offScale, tailIsOdd, NORMAL_BEYOND_2SD, receivedFlow,
} from '../js/results.js';
import { drawnAs, layout, packedIn, padOf, PLAN_PITCH, planSize, RACK_W, scaleBar, tileAisles, U_PX, wallsOf } from '../js/layout.js';
import { fitIn, pageBox, standingAt, standsText } from '../js/stand.js';
import { routesBetween } from '../js/paths.js';
import { elementsOnLines, lineAt, selectedLines } from '../js/lines.js';
import {
  Renderer, capacityWidth, changeColor, FINDING_COLORS, labelFigure, LOAD_COLORS, linkSummary, loadColor, planLabels, setTheme, sharesLineage, spliceSummary, THEME,
} from '../js/render.js';
import {
  betweenPicks, biggestChanges, bitRate, burstRisk, busiest, cableKeys, cablesOf, compareLoads, countersOf, devicesOf,
  adaptiveWeights, averageTraffic, cableFigure, BUFFER_ALPHA, CONNECTION_LIMITS, EXPLAIN, explainResults, sendersOver, FRAMING_BYTES, IMIX_BYTES, PACKET_PICKS, contend, pathLatency, switchBuffer, switchLatency, switchPps, CONTEND_LIMITS, estimateFlows, findingKind, findingsOf, flowsOf, flowsOver, formatGbps, GEN_LIMITS,
  generateFlows, hostCapacity, hostLimits, HOST_SPLITS, splitFiles, splitHosts, busyable, busyOf, layersOf, EXPLAIN_PATTERNS, pairedFlows, randomTakeouts, takeoutCandidates,
  counterparts, counterpartLevels,
  hostsFor, hostsOf, loadable, loadUnit, mergeResults, packetGb, reachKinds, readsAsLoad, routeEstimate, routeTraffic,
  switchCapacity, switchLoads, testFlows, trafficKind, utilOf, viewOf as cableView,
} from '../js/traffic.js';
import { CURVE_REACH, FAN_GAP, LANE, SPLICE_W, distanceTo, piecesOf } from '../js/route.js';
import { compileQuery, applyFilter } from '../js/filter.js';
import { ramp, categoricalColor, colorFor, contrastInk, PALETTE_NAMES } from '../js/palette.js';
import { EXAMPLES } from '../js/examples.js';
import { referenceSnippets, suggestionsFor } from '../js/hints.js';
import { VERSION } from '../js/version.js';
import {
  compactLayout, drawingDifference, drawingOf, rangeSpec, reportLines, sameDrawing, STANDARD_KEYS,
} from '../js/compact.js';
import { checkAdded, resolveNames, unsafePath } from '../js/dclinks.mjs';
import {
  colourChoices, colourSource, GROUP_COLORS, groupColours, groupFill, groupName, isDevice, namePattern, OTHER_COLOR, ownColour,
  setGroupTheme,
} from '../js/groups.js';
import {
  classify, formatSize, matchesFilter, namedAsData, pathLabel, readable, sortEntries, treeFromFiles,
} from '../js/browse.js';
import {
  droppedLayoutsNotice, layoutNotice, prefixed, resultsFileNotice, slowLinksNotice, SLOW_LINKS_MS,
} from '../js/report.js';
import {
  AREA_PORT_STEP, apartPattern, bindProblem, buildIperf, buildMx, buildNetmesh, hostConnections, hostToken, mergeAreas, mxSizes, mxWorkers, rateGroups, RUN_BUILDERS, RUN_TOOLS,
  runPairs, runProblem, runScript, runTar, runWhy, scriptName, tagged, tarball, tarName, tcpPayloadShare,
} from '../js/runfiles.js';
import { asFile, layoutSha, modelBlock, readStamp, runStamp, sha256 } from '../js/stamp.js';
import {
  CAD_CHAR_W, dxfText, dxfTextSize, floorPlan, LAYERS, lengthText, pdfCodes, pdfTextSize, planFileName, shelve, splitName, tileRooms, TITLE_FIELDS, toDXF, toPDF, toSVG,
  xmlText,
} from '../js/floorplan.js';
import { sheetFile } from '../js/dcplan.mjs';
import { PROBE_SCRIPT, PROBE_TAR, probeFiles, probeSummary, TOOL_PORTS } from '../js/probe.js';
import {
  AGENT_PEGGED, PROBE_BYTES, agentCeiling, areaTags, areaTarget, compareNow, compareSummary, filePairs, isRoundTrip, livePairs, loadOf, mergeRuns,
  overlayNamed, roundTrips, roundTripSummary, runFilesOf, runSetup, runSummary, scopeOf,
} from '../js/loadgen.js';
import { applyNetOverrides, forgetOverlay, keepNetOverrides, uniqueLabels, urlLabel } from '../js/keep.js';
import {
  cableTip, formatBytes, formatLoad, formatPps, formatTime, hostTip, switchColor, switchTip,
} from '../js/ui.js';
import {
  compareHosts, compareLatency, compareMtu, compareRuns, comparisonResults, modelPairs, modelResults, suspects,
} from '../js/compare.js';
import {
  columnLetter, commonDomain, layoutFromHosts, looksLikeTime, looksLikeWideTsv, markOf,
  matchesPattern, placeHost, readWideTsv, recordsSince, slugify, splitFlow, splitPreamble,
  tailRecords, timeValue,
} from '../js/tsv.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
let count = 0;

// Sections that need a tool the machine may not have are skipped, so the
// suite still runs somewhere without python3. `--strict` turns each skip
// into a failure, which is what CI passes: a run that goes green because it
// quietly tested nothing is worse than no run at all.
const STRICT = process.argv.includes('--strict');

function ok(cond, name) {
  count++;
  if (!cond) {
    failures++;
    console.error(`  FAIL  ${name}`);
  }
}

// The layers of a drawing with no labels on it: every one but LABELS (DV-034),
// which a drawing has only when something is on it.
const PLAIN_LAYERS = LAYERS.filter((l) => l.name !== 'LABELS');

function skip(what, why) {
  if (!STRICT) {
    console.log(`  ${what}: skipped (${why})`);
    return;
  }
  count++;
  failures++;
  console.error(`  FAIL  ${what}: ${why} -- and --strict says every section must run`);
}
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}  (${JSON.stringify(a)} != ${JSON.stringify(b)})`);

// ------------------------------------------------------------------- expand
eq(expand('R[01..04]'), ['R01', 'R02', 'R03', 'R04'], 'padded range');
eq(expand('u[1..7x3]'), ['u1', 'u4', 'u7'], 'stepped range');
eq(expand('A..C'), ['A', 'B', 'C'], 'bare letter range');
eq(expand('[a|b|c]'), ['a', 'b', 'c'], 'alternatives');
eq(expand('r[1..2]-[a|b]'), ['r1-a', 'r1-b', 'r2-a', 'r2-b'], 'cartesian');
eq(expand('plain'), ['plain'], 'no-op');
eq(expand('[10..8]'), ['10', '9', '8'], 'descending');
eq(expand('R[1..4,7..10]'), ['R1', 'R2', 'R3', 'R4', 'R7', 'R8', 'R9', 'R10'], 'segmented range');
eq(expand('[7..11x2,25..26]'), ['7', '9', '11', '25', '26'], 'stepped segments');
eq(expand('[01..02,07..08]'), ['01', '02', '07', '08'], 'segments keep padding');
eq(expand('[a|b,X..Y]'), ['a', 'b', 'X', 'Y'], 'segments mix with alternatives');
eq(subst('Hall {id} of {dc}', { id: 'H1', dc: 'MEGA' }), 'Hall H1 of MEGA', 'subst');
eq(subst('{missing}', {}), '{missing}', 'subst leaves unknown keys');

// -------------------------------------------------------------------- parse
const small = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
eq(small.warnings, [], 'small.dc parses clean');
eq(small.all.length, 1157, 'small.dc element count');
ok(small.links.length > 3000, 'small.dc links built');
eq(small.title, 'Acme IAD1', 'title from root name');
eq([...small.nets.keys()], ['data', 'mgmt', 'storage'], 'nets');

const u5 = small.resolve('DH1/A/R01/u05');
ok(u5 && u5.kind === 'node', 'resolve by suffix');
eq(u5.uAt, 5, 'auto U placement');
ok(u5.tagsAll.has('prod') && u5.tagsAll.has('gpu'), 'tag inheritance');
eq(u5.attrsEff.region, 'us-east', 'attribute inheritance');
eq(u5.attrsEff.cpu, 'epyc-9654', 'own attribute');
ok(small.resolve('dh1/a/r01/U05') === u5, 'case-insensitive resolve');

const tor = small.resolve('DH1/A/R01/tor');
eq(tor.uAt, 42, 'pinned U slot');
ok(tor.uAt === 42 && u5.uAt === 5, 'pinned slot does not displace auto slots');
ok(tor.links.some((l) => l.net === 'data'), 'tor on data net');
ok(tor.links.some((l) => (l.a.id === 'spine' || l.b.id === 'spine')), 'tor uplinks to spine');

const rack = small.resolve('DH1/A/R01');
eq(rack.uHeight, 42, 'rack height');
eq(rack.children.length, 21, 'rack children');

// Duplicate ids get renamed, with a warning.
const dup = parseLayout('room X\n  rack A\n  rack A\n');
ok(dup.warnings.length === 1 && dup.byKey.has('X/A#2'), 'duplicate path renamed');

// Order independence of link/net directives, generic kinds.
const generic = parseLayout('pod P[1..2]\n  shelf S[1..3]\n    node n[1..4]\nnet x\nlink x kind=node scope=shelf mode=ring\n');
eq(generic.all.length, 1 + 2 + 6 + 24, 'generic kinds materialize');
eq(generic.links.length, 6 * 4, 'ring links per shelf');

// Empty text is an empty model, not a synthetic lone box: the viewer starts
// blank and the editor's first keystroke is what brings elements into being.
{
  const empty = parseLayout('');
  eq(empty.all.length, 0, 'empty text parses to an empty model');
  eq(empty.root, null, 'empty model has no root');
}

// Per-kind tally, the sanity check that the expansion multiplied as intended.
eq([...small.counts], [['dc', 1], ['room', 3], ['row', 9], ['rack', 52], ['node', 1092]],
   'per-kind counts in outermost-first order');

// Segmented ranges: numbering with holes stays one declaration, and expands
// to exactly what the two-block spelling would have.
{
  const rows3 = parseLayout(readFileSync(join(root, 'examples/three-rows.dc'), 'utf8'));
  eq(rows3.warnings, [], 'three-rows.dc parses clean');
  eq([rows3.counts.get('rack'), rows3.counts.get('node')], [24, 216], 'three-rows.dc counts');
  eq(rows3.resolve('ROOM1/A/R7/u25').uAt, 25, 'segmented node pinned to its slot');
  ok(!rows3.resolve('ROOM1/A/R5'), 'the gap racks are not declared');

  const seg = parseLayout('row A\n  rack R[1..2,7..8]\n    node n[1..2]\n');
  const two = parseLayout('row A\n  rack R[1..2]\n    node n[1..2]\n  rack R[7..8]\n    node n[1..2]\n');
  eq(seg.all.map((e) => e.key), two.all.map((e) => e.key), 'segments equal the two-block spelling');
}

// A link rule that wires nothing says why, instead of leaving a silently
// empty fabric: a typo'd selector is named, and a rule whose matches were
// all one-sided within its scope is reported too.
{
  const typo = parseLayout('rack A\n  node n1 role=server\nnet x\nlink x role=sever role=tor\n');
  ok(typo.warnings.some((w) => w.includes('"role=sever" matched no elements')),
     'zero-match first selector warns');
  const oneWay = parseLayout('rack A\n  node n[1..2] role=server\nnet x\nlink x role=server role=tor\n');
  ok(oneWay.warnings.some((w) => w.includes('"role=tor" matched no elements')),
     'zero-match second selector warns');
  const oneSided = parseLayout(
    'row A\n  rack R1\n    node n1 role=server\n  rack R2\n    node m1 role=tor\n'
    + 'net x\nlink x role=server role=tor scope=rack\n');
  ok(oneSided.warnings.some((w) => w.includes('wired nothing') && w.includes('scope=rack')),
     'matched-but-unwired rule warns with its scope');
  eq(oneSided.links.length, 0, 'and indeed wired nothing');
}

// A node line at the same indent as its rack becomes the rack's SIBLING, and
// the deeper lines below become the node's children -- the rack empties out
// and its "contents" draw beside it. Nodes rarely contain elements, so that
// shape warns; a deliberate container uses a non-node kind and stays silent.
{
  const slipped = parseLayout(
    'row A\n  rack r[1..2] u=18\n  node tor at=18\n    node u[1..16]\n');
  eq(slipped.resolve('A/r1').children.length, 0, 'the mis-indented rack is empty');
  eq(slipped.warnings.length, 1, 'and one warning says so');
  ok(slipped.warnings[0].includes('node "tor" contains') && slipped.warnings[0].includes('indentation'),
     'the warning names the node and points at indentation');
  const chassis = parseLayout('rack A u=18\n  chassis c1 u=4\n    node blade[1..4]\n');
  eq(chassis.warnings, [], 'a non-node container kind nests silently');
}

// A node pinned above its rack's declared height draws outside the rack --
// the shape an at= copied from a taller rack makes -- so it warns, once per
// declaration rather than once per expanded rack.
{
  const tall = parseLayout('row A\n  rack r[1..10] u=11\n    node tor at=42\n    node u[1..8]\n');
  eq(tall.warnings.length, 1, 'one overflow warning for ten expanded racks');
  ok(tall.warnings[0].includes('"tor" reaches U42') && tall.warnings[0].includes('u=11'),
     'the warning names the node, its slot and the rack height');
  const fits = parseLayout('rack A u=11\n  node tor at=11\n  node u[1..8]\n');
  eq(fits.warnings, [], 'a tor at the top of a short rack is fine');
  const undeclared = parseLayout('rack A\n  node top at=60\n');
  eq(undeclared.warnings, [], 'no declared height, no overflow to judge');
}

// Declared nets start visible on a modest floor -- a fabric that draws
// nothing reads as a broken rule -- and start unticked past the auto-show
// ceiling; show=/on= on the net line overrides in either direction.
{
  ok([...small.nets.values()].every((n) => n.enabled), 'small.dc nets start visible');
  const pick = parseLayout(
    'rack A\n  node n[1..3] role=server\n'
    + 'net x show=false\nnet y\n'
    + 'link x role=server mode=mesh\nlink y role=server mode=mesh\n');
  ok(!pick.nets.get('x').enabled, 'show=false keeps a net unticked');
  ok(pick.nets.get('y').enabled, 'an undeclared preference starts visible');
}

// pair with one selector pairs consecutive matches off; with B === A the old
// A[i]-B[i] joining paired every element with itself and never wired anything.
{
  const paired = parseLayout('rack A\n  node n[1..5] role=server\nnet x\nlink x role=server mode=pair\n');
  eq(paired.warnings, [], 'single-selector pair parses clean');
  eq(paired.links.map((l) => `${l.a.id}-${l.b.id}`), ['n1-n2', 'n3-n4'],
     'consecutive matches pair off, the odd one out stays unwired');
}

// --------------------------------------------------------------- selectors
{
  const sel = (s) => small.all.filter(compileSelector(s)).length;
  eq(sel('kind=rack'), 52, 'kind selector');
  ok(sel('+storage,role=server') === 80, 'tag+attr AND');
  ok(sel('role=tor|role=spine') === sel('role=tor') + sel('role=spine'), 'OR');
  ok(sel('DH2') > 0 && sel('DH2') < small.all.length, 'ancestor glob');
  ok(sel('!kind=node') === small.all.length - sel('kind=node'), 'negation');

  // `?` stands for exactly one character, `*` for any run, in every form a
  // value is matched -- attributes, kind, id, name, path, bare tokens and
  // tags. `?` is the one that separates r760 from r7625.
  // `?` is one character where `*` is any run: the model here is r7625, so
  // `r762?` reaches it and `r76?` cannot, while `r76*` takes it either way.
  eq(sel('model=r762?'), sel('model=r7625'), 'model=r762? reaches the five-character model');
  eq(sel('model=r76?'), 0, 'model=r76? is one character short of r7625');
  ok(sel('model=r76*') > 0, 'where model=r76* still takes it');
  eq(sel('kind=rac?'), sel('kind=rack'), 'kind glob with ?');
  eq(sel('id=u1?'), 400, 'id=u1? is the ten ids u10..u19, in all 40 server racks');
  eq(sel('id=u?'), 0, 'and one ? cannot span a two-digit id');
  eq(sel('path=IAD1/DH1/A/R01/u0?'), 9, 'path glob with ? (paths carry the root)');
  // A bare token also matches through ancestors, so a rack glob keeps the
  // rack's contents; what matters here is that ? counts characters.
  ok(sel('R??') > 0, 'bare R?? matches the three-character rack ids');
  eq(sel('R?'), 0, 'bare R? does not');

  // Tags took an exact Set lookup, so no wildcard reached them at all.
  eq(sel('+stora?e'), sel('+storage'), '+tag accepts ?');
  eq(sel('+stor*'), sel('+storage'), '+tag accepts *');
  eq(sel('^switc?'), sel('^switch'), '^tag globs against own tags only');
  ok(sel('^pro?') < sel('+pro?'), 'and ^ keeps inherited tags out where + takes them');
  eq(sel('+nosuch?'), 0, 'a glob matching no tag matches nothing');
}

// -------------------------------------------------------------------- hints
// Editor completions: the grammar plus this document's own vocabulary.
{
  const doc = 'dc D1\n  room R1\n    row A..B +compute\n      rack R[1..2] u=42\n'
    + '        node tor at=42 role=tor +switch\n        node u[01..05] role=server model=r760\n'
    + 'net data color=#4fa3ff\nlink data role=server role=tor scope=rack\n';
  const sug = (extra) => {
    const text = doc + extra;
    const s = suggestionsFor(text, text.length);
    return s ? s.options.map((o) => o.text) : [];
  };
  ok(suggestionsFor('', 0).options.some((o) => o.text === 'rack'), 'kinds at line start');
  ok(sug('        node u10 ro').includes('role='), 'attribute keys, harvested and filtered');
  ok(sug('        node u10 role=').includes('role=server'), 'attribute values harvested from the doc');
  ok(sug('        node u10 +').includes('+switch'), 'tags harvested from the doc');
  ok(sug('        node u10 di').includes('dir='), 'layout keys offered');
  ok(sug('link ').includes('data'), 'net names after link');
  ok(sug('net ').includes('mgmt') && !sug('net ').includes('data'),
     'fresh fabric names in the id position, ones already declared excluded');
  ok(sug('net x sh').includes('show='), 'net visibility key offered');
  ok(sug('net x show=').includes('show=false'), 'net visibility values');
  ok(sug('rack ').includes('R[01..12]') && sug('rack ').includes('[1..4,7..10]'),
     'range examples in the id position');
  ok(sug('rack ').includes('u='), 'and the keys still follow them');
  ok(sug('link data +compute mode=').includes('mode=mesh'), 'link modes enumerated');
  ok(sug('link data +compute scope=').includes('scope=rack'), 'scope offers the kinds in the doc');
  ok(sug('net x sty').includes('style='), 'net keys');
  ok(sug('net x style=').includes('style=dashed'), 'net style values');
  eq(sug('# a comment abo'), [], 'no suggestions inside a comment');
  eq(suggestionsFor(doc + 'nonsense zz', doc.length + 'nonsense zz'.length), null,
     'nothing matching returns null');
}

// ------------------------------------------------------------------ results
const rawOverlays = parseResults(readFileSync(join(root, 'examples/small-results.tsv'), 'utf8'));
eq([...rawOverlays.keys()], ['temp_c', 'iperf_gbps', 'fio_kiops', 'burnin'], 'overlay names');

const temp = bindOverlay(rawOverlays.get('temp_c'), small);
eq(temp.unresolved, [], 'all targets resolve');
eq(temp.unit, 'C', 'meta unit');
eq(temp.min, 24, 'meta min');
ok(temp.numeric, 'numeric overlay');

const nodeReading = overlayValue(temp, u5);
eq(nodeReading.samples, 2, 'two runs per node');
const rackReading = overlayValue(temp, rack);
eq(rackReading.samples, 40, 'rack aggregates raw samples');
const roomReading = overlayValue(temp, small.resolve('DH1'));
eq(roomReading.samples, 960, 'room aggregates raw samples');

temp.agg = 'max'; temp.cache.clear();
const maxReading = overlayValue(temp, rack);
temp.agg = 'min'; temp.cache.clear();
ok(maxReading.value > overlayValue(temp, rack).value, 'max > min');
temp.agg = 'mean'; temp.cache.clear();

// Aggregation math.
const v = [2, 4, 8];
ok(Math.abs(AGGREGATIONS.harmonic.fn(v) - 24 / 7) < 1e-9, 'harmonic mean');
ok(Math.abs(AGGREGATIONS.geomean.fn(v) - 4) < 1e-9, 'geometric mean');
eq(AGGREGATIONS.median.fn([1, 9, 5]), 5, 'median');
eq(AGGREGATIONS.count.fn(v), 3, 'count');
eq(AGGREGATIONS.range.fn(v), 6, 'range');

// Quoted values keep their spaces: a `label="Inlet temp"` that split on the
// space would leave the overlay labelled `"Inlet`, and both the format's own
// documentation and every importer write labels that way.
const quoted = parseResults('!test temp_c unit=C label="Inlet temp"\ntemp_c\tDH1/A/R01/u05\t61.2 run="nightly 01"\n');
eq(quoted.get('temp_c').meta.label, 'Inlet temp', 'quoted !test label keeps its spaces');
eq(quoted.get('temp_c').samples[0].meta.run, 'nightly 01', 'quoted sample metadata too');
eq(quoted.get('temp_c').samples[0].value, 61.2, 'the value ahead of it still parses');

const burnin = bindOverlay(rawOverlays.get('burnin'), small);
ok(!burnin.numeric, 'text overlay');
const failRack = small.resolve('DH1/B/R04');
eq(overlayValue(burnin, failRack).value, 'FAIL', 'worst verdict wins upward');

// -------------------------------------------------------------- results json
// The JSON forms must land on exactly the same overlay shape as the text one,
// so every JSON case below is asserted against its `test target value` twin.
const asText = parseResults('temp_c\tDH1/A/R01/u05\t61.2\nburnin\tDH1/A/R01/u05\tPASS\n');
const asNdjson = parseResults(
  '{"test":"temp_c","target":"DH1/A/R01/u05","value":61.2}\n' +
  '{"test":"burnin","target":"DH1/A/R01/u05","value":"PASS"}\n');
eq([...asNdjson.keys()], [...asText.keys()], 'ndjson yields the same tests');
eq(asNdjson.get('temp_c').samples, asText.get('temp_c').samples, 'ndjson sample matches text');
eq(asNdjson.get('burnin').samples, asText.get('burnin').samples, 'ndjson text value matches');

const jsonWarnings = [];
const doc = parseResults(JSON.stringify({
  tests: { temp_c: { unit: 'C', higher: 'bad' } },
  samples: [
    { test: 'temp_c', target: 'DH1/A/R01/u05', value: 61.2, meta: { run: 'nightly' } },
    { test: 'temp_c', target: 'DH1/A/R01/u06', value: '58' },
  ],
}), new Map(), jsonWarnings);
eq(jsonWarnings, [], 'document form parses clean');
eq(doc.get('temp_c').meta, { unit: 'C', higher: 'bad' }, 'tests block sets metadata');
eq(doc.get('temp_c').samples.length, 2, 'document samples');
eq(doc.get('temp_c').samples[0].meta, { run: 'nightly' }, 'per-sample meta kept');
ok(doc.get('temp_c').samples[1].numeric && doc.get('temp_c').samples[1].value === 58,
   'quoted number is numeric, matching the text format');

const bang = parseResults('{"!test":"temp_c","unit":"C","min":15,"max":95}\n' +
                          '{"test":"temp_c","target":"DH1/A/R01/u05","value":61.2}\n');
eq(bang.get('temp_c').meta, { unit: 'C', min: '15', max: '95' }, '!test object sets metadata');
eq(bang.get('temp_c').samples.length, 1, '!test object is not a sample');

const arrayDoc = parseResults('[{"test":"t","target":"a","value":1}]');
eq(arrayDoc.get('t').samples.length, 1, 'bare array of samples');

// A JSON file that is broken should say so rather than silently importing zero.
const badWarnings = [];
parseResults('{"test":"t","target":"a","value":1}\n{oops\n', new Map(), badWarnings);
eq(badWarnings.length, 1, 'one warning for one bad ndjson line');
ok(badWarnings[0].includes('line 2'), 'bad ndjson line is numbered');

const missing = [];
parseResults('{"test":"t","value":1}\n', new Map(), missing);
ok(missing[0].includes('target'), 'missing target is reported');

// Sniffing must not steal files that merely mention a brace.
const braced = parseResults('# {not json}\ntemp_c\tDH1/A/R01/u05\t61.2\n');
eq(braced.get('temp_c').samples.length, 1, 'comment starting with { stays text');

// ------------------------------------------------------------ standardizing
// z = (value - mean) / sd over the measured elements, so a colour means the
// same thing whatever a metric's units or range happen to be.
{
  // Four hosts at 10, 20, 30, 40: mean 25, population sd 11.180.
  const raw = parseResults(
    'zt\tDH1/A/R01/u01\t10\nzt\tDH1/A/R01/u02\t20\n'
    + 'zt\tDH1/A/R01/u03\t30\nzt\tDH1/A/R01/u04\t40\n');
  const ov = bindOverlay(raw.get('zt'), small);
  eq(ov.standardize, 'off', 'standardizing is off until asked for');
  eq(ov.stats, null, 'and nothing is measured until then');

  recomputeStats(ov, small);
  eq(ov.stats.n, 4, 'the population is the measured elements');
  eq(ov.stats.mean, 25, 'mean');
  ok(Math.abs(ov.stats.sd - Math.sqrt(125)) < 1e-9, 'population standard deviation');

  ok(Math.abs(zScore(ov, 25)) < 1e-9, 'the mean is zero sigma');
  ok(Math.abs(zScore(ov, 40) - 15 / Math.sqrt(125)) < 1e-9, 'the top host is +1.34 sigma');
  eq(zScore(ov, 10), -zScore(ov, 40), 'and the bottom is its mirror');

  // The population is what was measured, whatever kind it is. Samples that
  // land on racks used to measure nothing -- recomputeStats assumed `node` --
  // and a null stats paints every element the middle of the ramp.
  const rackly = bindOverlay(parseResults(
    'rk\tDH1/A/R01\t10\nrk\tDH1/A/R02\t20\nrk\tDH1/A/R03\t30\n').get('rk'), small);
  ok(recomputeStats(rackly, small), 'a metric measured on racks has a population');
  eq(rackly.stats.n, 3, 'the three measured racks, and only those');
  eq(rackly.stats.mean, 20, 'their mean');

  // A container that inherits its children's samples is not one of them: only
  // elements with a reading of their own count, or every row and room would
  // join the population its children already form.
  eq(ov.stats.n, 4, 'inherited container readings stay out of the population');

  // A metric with no spread cannot divide: everything is average, not NaN.
  const flat = bindOverlay(parseResults('f\tDH1/A/R01/u01\t7\nf\tDH1/A/R01/u02\t7\n').get('f'), small);
  recomputeStats(flat, small);
  eq(flat.stats.sd, 0, 'no spread');
  eq(zScore(flat, 7), 0, 'and z is 0 rather than a division by zero');

  // "values as z-score" replaces the printed number and its unit; the two
  // colour modes leave the number alone.
  ov.unit = 'C';
  ov.standardize = 'values';
  eq(formatValue(ov, 40), '+1.34', 'the value printed becomes the z-score');
  eq(formatValue(ov, 10), '-1.34', 'signed both ways');
  eq(unitFor(ov), 'σ', 'and it is labelled in sigma');
  ov.standardize = 'colour';
  eq(formatValue(ov, 40), '40', 'colouring by z leaves the value alone');
  eq(unitFor(ov), 'C', 'and its unit alone');

  // Colour comes from z against +/- zRange, so the mean sits mid-ramp and a
  // value one sd out lands the same fraction along on any metric.
  ov.palette = 'viridis';
  ov.invert = false;
  ov.zRange = 2;
  const mid = colorFor(ov, { numeric: true, value: 25 });
  eq(mid, ramp('viridis', 0.5), 'the mean is the middle of the ramp');
  const hot = colorFor(ov, { numeric: true, value: 25 + Math.sqrt(125) });
  eq(hot, ramp('viridis', 0.75), '+1 sigma is three quarters along with zRange 2');
  ov.standardize = 'off';
  ov.min = 0; ov.max = 100;
  eq(colorFor(ov, { numeric: true, value: 25 }), ramp('viridis', 0.25),
     'and switching off returns to the raw min..max mapping');

  // "standardize all" overrides every metric without overwriting any of them:
  // the card still shows what it was set to, and switching back off restores
  // exactly that.
  eq(ov.stdMode, 'off', 'with both off, nothing is standardized');
  ov.standardizeAll = 'values';
  eq(ov.standardize, 'off', 'the override leaves the metric\'s own setting alone');
  eq(ov.stdMode, 'values', 'but what is in force is the override');
  eq(formatValue(ov, 40), '+1.34', 'so the value prints as a z-score');
  eq(unitFor(ov), 'σ', 'in sigma');
  eq(colorFor(ov, { numeric: true, value: 25 }), ramp('viridis', 0.5),
     'and the colour comes from z, not from min..max');

  // A metric asked for something of its own loses to the override, and gets
  // it back when the override lifts.
  ov.standardize = 'colour';
  eq(ov.stdMode, 'values', 'the override wins while it is on');
  ov.standardizeAll = 'off';
  eq(ov.stdMode, 'colour', 'and the metric has kept its own setting throughout');
  eq(formatValue(ov, 40), '40', 'which colours by z but leaves the number alone');

  // 'off' is the one value the override does not impose: it is the absence of
  // an override, not a mode that forces raw values on a metric.
  ov.standardize = 'values';
  ov.standardizeAll = 'off';
  eq(ov.stdMode, 'values', 'switching the override off does not force a metric raw');
}

// ------------------------------------------------------- the shared z scale
// Standardising puts two metrics on the same numbers. It does not, on its
// own, put them on the same colours: a per-metric palette, a per-metric
// spread, or a `higher=bad`/`higher=good` inversion each paint the same
// z-score differently on each metric. The shared scale is what fixes that.
{
  const rows = (test, vals) => vals.map((v, i) => `${test}\tDH1/A/R01/u0${i + 1}\t${v}`).join('\n') + '\n';
  // Two metrics with different units, different spreads, and opposite senses:
  // temperature where higher is bad, throughput where higher is good.
  const temp = bindOverlay(parseResults(rows('temp', [10, 20, 30, 40])).get('temp'), small);
  const gbps = bindOverlay(parseResults(rows('gbps', [80, 85, 90, 95])).get('gbps'), small);
  temp.palette = 'health'; temp.invert = false; temp.zRange = 3;
  gbps.palette = 'health'; gbps.invert = true;  gbps.zRange = 2;   // higher=good
  for (const o of [temp, gbps]) { o.standardizeAll = 'colour'; recomputeStats(o, small); }

  // The top host of each is +1.34 sigma. Unshared, they come out different
  // colours -- which is the bug: one metric's best host and another's worst
  // read the same, and its own +2 sigma reads as its opposite.
  const topTemp = () => colorFor(temp, { numeric: true, value: 40 });
  const topGbps = () => colorFor(gbps, { numeric: true, value: 95 });
  ok(topTemp() !== topGbps(), 'unshared, the same z-score is two different colours');

  const shared = { palette: 'rdbu', zRange: 3 };
  temp.zShared = shared;
  gbps.zShared = shared;
  eq(topTemp(), topGbps(), 'shared, the same z-score is the same colour on both');
  eq(colorFor(temp, { numeric: true, value: 25 }), colorFor(gbps, { numeric: true, value: 87.5 }),
     'and so is the mean of each');
  eq(topTemp(), ramp('rdbu', 0.5 + 1.34164078649987 / 6), 'from the shared palette and spread');

  // The shared scale reaches the legend too, or the card would advertise a
  // ramp the map is not drawn with.
  eq(paletteOf(temp), 'rdbu', 'the legend uses the shared palette');
  eq(invertedOf(gbps), false, 'and drops the higher=good inversion that broke the match');
  eq(zRangeOf(gbps), 3, 'and the shared spread, not the metric\'s own 2');

  // Unticking it hands every metric back exactly what it had.
  temp.zShared = null;
  gbps.zShared = null;
  eq(paletteOf(gbps), 'health', 'unshared, the metric has its own palette back');
  eq(invertedOf(gbps), true, 'its own direction');
  eq(zRangeOf(gbps), 2, 'and its own spread');

  // It is a standardising concern only: a raw metric is never touched by it.
  gbps.standardizeAll = 'off';
  gbps.standardize = 'off';
  gbps.zShared = shared;
  eq(paletteOf(gbps), 'health', 'a metric that is not standardised keeps its palette');
  eq(colorFor(gbps, { numeric: true, value: 95 }),
     ramp('health', 1 - (95 - gbps.min) / (gbps.max - gbps.min)),
     'and its raw min..max mapping, inversion and all');
}

// ------------------------------------------------------------ large results
// A results file is one sample per line, so an ordinary few-MB file carries
// hundreds of thousands of samples -- and the root element holds every one of
// them. Math.min(...v) passes each as an argument and dies at roughly a
// hundred thousand with "Maximum call stack size exceeded", which read as the
// file simply refusing to load. Nothing here may spread a sample array.
{
  const many = [];
  for (let i = 0; i < 400000; i++) many.push((i * 7919) % 100000);
  eq(extent(many)[0], 0, 'extent finds the minimum of 400k values');
  ok(extent(many)[1] > 99000, 'and the maximum');
  eq(AGGREGATIONS.min.fn(many), extent(many)[0], 'the min aggregation survives the same array');
  eq(AGGREGATIONS.max.fn(many), extent(many)[1], 'so does max');
  eq(AGGREGATIONS.range.fn(many), extent(many)[1] - extent(many)[0], 'and range');

  // End to end: a results file with more samples than the spread limit binds
  // and reads, rather than throwing on the way in.
  const lines = [];
  for (let i = 0; i < 150000; i++) lines.push(`bulk\tDH1/A/R01/u05\t${i % 500}`);
  const bulk = parseResults(`${lines.join('\n')}\n`);
  eq(bulk.get('bulk').samples.length, 150000, '150k samples parse');
  const bound = bindOverlay(bulk.get('bulk'), small);
  eq([bound.min, bound.max], [0, 499], 'and the domain comes out of them');
  ok(overlayValue(bound, small.resolve('DH1/A/R01/u05')).samples === 150000,
     'with every sample on the element');

  // The same overflow, twice more: a random load of 150k flows pushed into
  // one array with push(...flows), and a layout range with a long segment.
  eq(expand('s[1..300000,7]').length, 300001, 'a range with a 300k segment expands');

  // So every argument spread in the viewer is listed here, with why it is
  // small. A new one fails until it is either a loop or added with its bound.
  const smallSpreads = new Map([
    ['app.js', ['lines.push(...switchTip(', 'fn(...args)']],          // a tooltip's lines; a debounce's arguments
    ['hints.js', ['options.push(...NET_KEYS)', 'options.push(...LINK_KEYS)', 'options.push(...ELEMENT_KEYS)']],
    ['paths.js', ['Math.min(...layer)']],                             // one hop's parallel cables
    ['render.js', ['Math.min(...xs)', 'Math.max(...xs)']],            // a curve's four points
    ['ui.js', ['Math.max(...y.l)', 'Math.max(...x.l)']],              // a cable's two directions
  ]);
  const spreads = [];
  for (const file of readdirSync(join(root, 'js')).filter((f) => f.endsWith('.js'))) {
    readFileSync(join(root, 'js', file), 'utf8').split('\n').forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return;
      for (const m of line.matchAll(/[\w\]]\((\.\.\.)/g)) {
        const known = smallSpreads.get(file) || [];
        if (!known.some((k) => line.includes(k))) spreads.push(`${file}:${i + 1}: ${line.trim()}`);
      }
    });
  }
  eq(spreads, [], 'no argument spread in js/ that could be handed a hundred thousand items');
}

// ----------------------------------------------------------- overlay source
// Overlays belong to the file they came from, one file each. Two files that
// carry the same test name are two overlays with two sets of samples -- never
// one merged overlay, which would answer a question nobody asked.
{
  const into = new Map();
  parseResults('temp_c\tDH1/A/R01/u05\t61\n', into, [], 'nightly.tsv');
  parseResults('temp_c\tDH1/A/R01/u06\t62\niops\tDH1/A/R01/u05\t900\n', into, [], 'fio.tsv');

  eq([...into.keys()].length, 3, 'two files sharing a test name make three overlays, not two');
  const nightly = into.get(overlayKey('nightly.tsv', 'temp_c'));
  const fio = into.get(overlayKey('fio.tsv', 'temp_c'));
  eq(nightly.source, 'nightly.tsv', 'each knows its own file');
  eq(fio.source, 'fio.tsv', 'and so does the other');
  eq(nightly.name, 'temp_c', 'both keep the test name for their label');
  eq(fio.name, 'temp_c', 'both of them');
  eq(nightly.samples.length, 1, 'the samples do not merge across files');
  eq(fio.samples.length, 1, 'either way');
  eq(into.get(overlayKey('fio.tsv', 'iops')).source, 'fio.tsv', 'a test in one file records it');
  eq(into.source, '', 'the parse leaves no source marker behind');

  // Concatenating runs into ONE file is still how a metric accumulates: that
  // is one file, and one overlay.
  const one = new Map();
  parseResults('temp_c\tDH1/A/R01/u05\t61\ntemp_c\tDH1/A/R01/u06\t62\n', one, [], 'all.tsv');
  eq([...one.keys()].length, 1, 'one file carrying two runs is one overlay');
  eq(one.get(overlayKey('all.tsv', 'temp_c')).samples.length, 2, 'holding both samples');

  // Binding carries the file through to the panel, which groups by it.
  const bound = bindOverlay(into.get(overlayKey('fio.tsv', 'iops')), small);
  eq(bound.source, 'fio.tsv', 'the file survives binding');
  eq(bound.key, overlayKey('fio.tsv', 'iops'), 'and so does the key the panel maps by');

  // A file that is not named still parses; the panel treats it as one group.
  const anon = new Map();
  parseResults('t\ta\t1\n', anon);
  eq(anon.get('t').source, '', 'an unnamed load records no source');
  eq(anon.get('t').key, 't', 'and is keyed by the test name alone');
}


// ------------------------------------------------------------------ wide TSV
// The second reader: a table of `Timestamp host var...`, which is what a
// monitoring script already writes. Everything here is about telling it apart
// from the results format without touching that format, and about the two
// things the table can say that the results format cannot: an unnamed column,
// and a host that is really a pair.

// A name the filter box can take. Every one of these used to be untypeable at
// the metric it names: a space is two terms, a slash is a glob, a leading
// digit parses as a bare word.
eq(slugify('iperf Mb/s (out)'), 'iperf_mb_s_out', 'spaces, a slash and brackets fold to one word');
eq(slugify('RTT p99'), 'rtt_p99', 'and the case goes, since filter keys ignore it');
eq(slugify('temp_c'), 'temp_c', 'a name that was already fine is left alone');
eq(slugify('50th pct'), '_50th_pct', 'a leading digit gains an underscore, or the key is not a key');
eq(slugify('%%%'), 'metric', 'a name of nothing but punctuation still has to be called something');
eq(slugify(''), 'metric', 'and so does no name at all');
ok(/^[A-Za-z_][\w.-]*$/.test(slugify('98.5 %ile / peak')), 'every slug is a key the filter can read');

// Detection. This is the load-bearing part: read a results file as a table
// and every column of it becomes a metric named after somebody's hostname.
ok(looksLikeWideTsv('Timestamp\thost\ta\tb\n2026-09-16T12:00:00\th1\t1\t2\n'), 'a named header is a table');
ok(looksLikeWideTsv('# Timestamp\thost\ta\n2026-09-16T12:00:00\th1\t1\n'), 'even commented out');
ok(looksLikeWideTsv('2026-09-16T12:00:00\th1\t1\t2\n'), 'a timestamp and a host need no header');
ok(looksLikeWideTsv('1757980800\th1\t1\t2\n'), 'epoch seconds count as a timestamp');
ok(!looksLikeWideTsv('temp_c\tDH1/A/R01/u01\t26.1\trun=nightly-01\n'), 'a results line is not a table');
ok(!looksLikeWideTsv('!test temp_c unit=C\ntemp_c\tu01\t26\n'), 'and neither is one with a !test line');
ok(looksLikeWideTsv('!test rtt unit=ms\nTimestamp\thost\trtt\n2026-09-16T12:00:00\th1\t5\n'),
   'though a !test line above a table does not make it one: the rows decide');
ok(!looksLikeWideTsv('temp_c u01 26\n'), 'nor one written with spaces');
ok(!looksLikeWideTsv('{"test":"a","target":"b","value":1}'), 'nor JSON');
ok(!looksLikeWideTsv('2026-09-16T12:00:00\t1\t2\n'), 'a number where the host goes is not a host');

// A stamp is not always a date. A script counts its passes as often as it
// stamps them, and read strictly, `1  host_1  5` fell through to the results
// format -- where the first field is the *test name*, so every stamp in the
// file became a metric of its own, each holding one sample. The pair is what
// makes the loose reading safe: a number in the first field and a name in the
// second is a shape `<test> <target> <value>` does not have.
ok(looksLikeWideTsv('1\thost_1\t5\n2\thost_1\t6\n'), 'a counter is a stamp, given a host beside it');
ok(looksLikeWideTsv('1.5\thost_1\t5\n'), 'and so is a fractional one');
ok(!looksLikeWideTsv('1\t2\t3\n'), 'but a number where the host goes is still not a host');
ok(!looksLikeTime('1'), 'while "is this an instant" on its own stays a narrow question');

// Tabs are what let a heading be `rtt (us)`; a row with no tab in it at all is
// a table somebody typed or awk wrote, and refusing to read one is refusing
// the format for the sake of a rule about it.
ok(looksLikeWideTsv('1 host_1 5\n2 host_1 6\n'), 'a space-separated table is a table');
ok(looksLikeWideTsv('Timestamp host rtt cpu\n1 host_1 5 40\n'), 'header and all');
ok(!looksLikeWideTsv('temp_c u01 26.1\ntemp_c u02 27.4\n'), 'and a results file written with spaces still is one');
ok(!looksLikeWideTsv('temp_c DH1/A/R01/u01 26.1 run=nightly-01\n'), 'extra key=value fields included');
ok(!looksLikeTime('26.1'), 'a reading is not an instant');
ok(!looksLikeTime('123456789'), 'and nine digits is just a number');
eq(timeValue('1757980800'), 1757980800000, 'epoch seconds become milliseconds');
eq(timeValue('nonsense'), null, 'and a stamp that is not one says so');

eq([0, 1, 25, 26, 27].map(columnLetter), ['A', 'B', 'Z', 'AA', 'AB'], 'unnamed columns get letters');

// The whole of the reported case, end to end: three rows, one host, a counter
// for a stamp and no header. One metric with three samples -- not three
// metrics with one each, and not a metric named after the time.
{
  for (const [how, text] of [
    ['tab-separated', '1\thost_1\t5\n2\thost_1\t6\n3\thost_1\t3\n'],
    ['space-separated', '1 host_1 5\n2 host_1 6\n3 host_1 3\n'],
  ]) {
    const rows = [];
    const read = readWideTsv(text, (name, sample) => rows.push({ name, sample }), []);
    eq(read.columns.map((c) => c.name), ['A'], `${how}: one unnamed column is one metric`);
    eq(read.hosts, ['host_1'], `${how}: one host`);
    eq(rows.map((r) => r.sample.value), [5, 6, 3], `${how}: three samples of it`);
    eq(rows.map((r) => r.sample.meta.time), ['1', '2', '3'],
       `${how}: with the stamp kept on each, since it is data and not a name`);
  }

  // The arrow survives being split on whitespace, which it does not do by
  // itself: `host_1 -> host_2` is three fields to `split(/\s+/)`.
  const flows = [];
  readWideTsv('1 host_1 -> host_2 5\n', (name, sample) => flows.push(sample), []);
  eq(flows[0].target, 'host_1', 'a space-separated flow still starts where it starts');
  eq(flows[0].meta.peer, 'host_2', 'and still names its far end');
}

eq(splitFlow('a -> b'), { host: 'a', peer: 'b', via: [] }, 'an arrow is a pair');
eq(splitFlow('a→b'), { host: 'a', peer: 'b', via: [] }, 'whichever arrow is typed');
eq(splitFlow('a -> b -> c').via, ['b'], 'a path keeps its hops');
eq(splitFlow('plain'), { host: 'plain', peer: '' }, 'and a host on its own is still a host');

{
  const warnings = [];
  const rows = [];
  const read = readWideTsv([
    '# a script writing a row per host per pass',
    'Timestamp\thost\trtt (us)\tloss %\tverdict',
    '2026-09-16T12:00:00\twr01r01u01\t184.2\t0.01\tpass',
    '2026-09-16T12:00:10\twr01r01u02\t191\t\tfail',
    '2026-09-16T12:00:20\twr01r01u01 -> wr01r02u01\t410\t1.2\tpass',
  ].join('\n'), (name, sample, column) => rows.push({ name, sample, column }), warnings);

  eq(warnings, [], 'a well-formed table reads without a word');
  eq(read.hosts, ['wr01r01u01', 'wr01r01u02', 'wr01r02u01'], 'every host, the far end of a flow included');
  eq(read.columns.map((c) => c.name), ['rtt', 'loss %', 'verdict'], 'one metric per column');
  eq(read.columns.map((c) => c.unit), ['us', '%', ''], 'a bracketed unit and a trailing % are units');
  eq(read.columns.map((c) => c.slug), ['rtt', 'loss', 'verdict'], 'and each carries its filter name');
  eq(rows.length, 8, 'a blank cell is not a sample: eight values in nine cells');
  eq(rows[0].sample.value, 184.2, 'numbers read as numbers');
  eq(rows[2].sample.numeric, false, 'and a verdict stays a verdict');
  eq(rows[0].sample.meta.time, '2026-09-16T12:00:00', 'every sample keeps its stamp');
  eq(rows[5].sample.target, 'wr01r01u01', 'a flow belongs to the host it started at');
  eq(rows[5].sample.meta.peer, 'wr01r02u01', 'with the far end as its peer, which is what draws it');

  // A header that arrives again mid-file is the next day's: concatenated
  // days each bring one, and a column that moved between them must not be
  // read under its old neighbour's name.
  const moved = [];
  readWideTsv([
    'Timestamp\thost\ta\tb',
    '2026-09-16T12:00:00\th1\t1\t2',
    'Timestamp\thost\tb\ta',
    '2026-09-16T12:00:10\th1\t3\t4',
  ].join('\n'), (name, sample) => moved.push([name, sample.value]), []);
  eq(moved, [['a', 1], ['b', 2], ['b', 3], ['a', 4]], 'the second header is read, not ignored');

  // An unnamed table is still a table.
  const letters = [];
  readWideTsv('2026-09-16T12:00:00\th1\t5\t6\n', (name) => letters.push(name), []);
  eq(letters, ['A', 'B'], 'with its columns named after letters');

  // A short line in a table is a truncated write -- the usual cause is
  // reading a file while it is being appended to -- and filing whatever it
  // does hold against the wrong column would be worse than skipping it.
  const short = [];
  const shortWarnings = [];
  readWideTsv('Timestamp\thost\ta\n2026-09-16T12:00:00\n2026-09-16T12:00:10\th1\t7\n',
    (name, sample) => short.push(sample.value), shortWarnings);
  eq(short, [7], 'the truncated row is skipped');
  eq(shortWarnings.length, 1, 'and reported rather than dropped in silence');
}

// tail -n, for a file that is appended to all day. The records go; everything
// that describes them stays, or the units and the column names scroll off the
// top and every metric comes back called A.
{
  const text = ['# note', '!test x unit=C', 'Timestamp\thost\trtt',
    '2026-09-16T12:00:00\th1\t1', '2026-09-16T12:00:10\th1\t2',
    '2026-09-16T12:00:20\th1\t3'].join('\n');
  const kept = tailRecords(text, 2).split('\n');
  eq(kept.slice(0, 3), ['# note', '!test x unit=C', 'Timestamp\thost\trtt'],
     'the header, the comment and the !test line survive the tail');
  eq(kept.slice(3), ['2026-09-16T12:00:10\th1\t2', '2026-09-16T12:00:20\th1\t3'],
     'and the last two records are the last two records');
  eq(tailRecords(text, 0), text, 'no limit means the whole file');
  eq(tailRecords(text, 99), text, 'and a limit past the end is no limit');
}

// Appending rather than replacing: the same file read again, with only the
// records it has gained taken from it. The mark left between two reads is the
// last few records themselves, because a dashboard reads the *tail* of a file
// and an offset into the file is a number it never has.
{
  const head = 'Timestamp\thost\trtt';
  const row = (i) => `2026-09-16T12:00:${String(i).padStart(2, '0')}\th1\t${100 + i}`;
  const file = (n) => [head, ...Array.from({ length: n }, (_, i) => row(i))].join('\n');

  const first = recordsSince(file(5), null);
  eq(first.records, 5, 'the first read of a file is all of it');
  eq(first.missed, false, 'with nothing missed, since there was nothing to miss');
  eq(first.mark.length, 3, 'and it leaves the last few records as the mark');

  const second = recordsSince(file(8), first.mark);
  eq(second.records, 3, 'the next read takes only what was added');
  eq(splitPreamble(second.text).head, [head],
     'carrying the header, so the records can be parsed on their own');
  eq(splitPreamble(second.text).data, [row(5), row(6), row(7)], 'and only the new records');

  const quiet = recordsSince(file(8), second.mark);
  eq(quiet.records, 0, 'a file nobody wrote to has nothing new in it');
  eq(quiet.text, '', 'so there is nothing to parse');
  eq(quiet.mark, second.mark, 'and the mark stays where it was, rather than being lost');

  // Reading only the tail is the normal case, and it means the older half of
  // the mark has scrolled out of the window by the next pass. The last record
  // of it is still enough to say where we were.
  const window = tailRecords(file(10), 4);
  const slid = recordsSince(window, second.mark);
  eq(slid.records, 2, 'a mark half out of the window still lines up on what is left of it');
  eq(slid.missed, false, 'which is not a gap');
  eq(splitPreamble(slid.text).data, [row(8), row(9)], 'and takes exactly the records after it');

  // Grown by more than the window, or rewritten from the top: there is
  // nothing to line up with, and taking the rows anyway would count some of
  // them twice. The caller replaces the file instead, and is told why.
  const jumped = recordsSince(tailRecords(file(40), 4), second.mark);
  eq(jumped.missed, true, 'a jump past the window is reported, not guessed at');
  eq(jumped.records, 4, 'with what is there now handed over to replace the file');

  // A table sampling on a timer writes the same line twice the moment two
  // passes measure the same values. One row is not an identity; three are.
  const same = [head, 'a\tb\t1', 'a\tb\t1', 'a\tb\t1', 'a\tb\t1'].join('\n');
  const dup = recordsSince(same, null);
  eq(dup.records, 4, 'four identical records are four records');
  eq(recordsSince(same, dup.mark).records, 0, 'and reading them again adds none of them');
  eq(markOf(['a', 'b', 'c', 'd', 'e']), ['c', 'd', 'e'], 'the mark is the last three records');
  eq(markOf(['a']), ['a'], 'or as many as there are');
}

// A floor plan read out of the names, for data whose floor plan is not
// written yet. Never built on its own -- the button in the Structure panel
// asks for it -- and built from the names in *any* results file, not only a
// table's: a results target is a path through a floor plan somebody wrote.
eq(placeHost('wr12r06u15'), { room: 'wr12', row: '', rack: 'r06', node: 'u15' },
   'letter-and-digit runs are a room, a rack and a machine');
eq(placeHost('dc1-hall2-r03-u05'), { room: 'dc1', row: 'hall2', rack: 'r03', node: 'u05' },
   'separators say the same thing, with a row between the room and the rack');
eq(placeHost('DH1/A/R01/u05'), { room: 'DH1', row: 'A', rack: 'R01', node: 'u05' },
   'a results target is already a path, and keeps the row it names');
eq(placeHost('a/b/c/d/e'), { room: 'a-b', row: 'c', rack: 'd', node: 'e' },
   'anything deeper folds into the room, which has space for a longer name');
eq(placeHost('rack01-server05'), { room: '', row: '', rack: 'rack01', node: 'server05' },
   'two parts are a rack and a machine');
eq(placeHost('mailserver'), { room: '', row: '', rack: 'hosts', node: 'mailserver' },
   'and a name with no structure in it goes in a rack of its own');
eq(commonDomain(['a.dc.example.com', 'b.dc.example.com']), 'dc.example.com',
   'a tail two hosts share is a domain, not two levels of structure');
eq(commonDomain(['a.one.example.com', 'b.two.example.com']), 'example.com', 'as far as it is shared');
eq(commonDomain(['wr01r01u01', 'wr01r01u02']), '', 'and hosts with no dots have no domain');

{
  const hosts = ['wr12r06u15', 'wr12r06u16', 'wr12r07u02', 'db-primary',
                 'mail.a.example.com', 'web.a.example.com'];
  const plan = parseLayout(layoutFromHosts(hosts));
  eq(plan.warnings, [], 'the generated plan parses without a warning of its own');
  for (const host of hosts) ok(plan.resolve(host), `results still resolve to ${host}`);
  eq(plan.resolve('wr12r06u15').key, 'DATA/wr12/A/r06/u15', 'placed under the room and rack in its name');

  // A results file's targets build a plan too: they are paths, and the rows
  // in them are rows. Nothing about this is particular to a table.
  const fromTargets = parseLayout(layoutFromHosts(['DH1/A/R01/u05', 'DH1/A/R01/u06', 'DH1/B/R02/tor']));
  eq(fromTargets.warnings, [], 'a plan built from results targets parses clean');
  eq(fromTargets.resolve('DH1/A/R01/u05').key, 'DATA/DH1/A/R01/u05',
     'and puts the room, the row and the rack where the target said they were');
  eq(fromTargets.counts.get('row'), 2, 'the rows named in the targets are the rows');
  eq(plan.resolve('mail.a.example.com').parent.kind, 'rack', 'and a domain is not two levels of rack');

  // Two hosts that reduce to one id are two elements, not one renamed by the
  // duplicate-path rule -- which would have taken a host off the floor.
  const clash = parseLayout(layoutFromHosts(['r01-u01', 'r01.u01']));
  eq(clash.warnings, [], 'names that collide are numbered apart, not warned about');
  ok(clash.resolve('r01-u01') !== clash.resolve('r01.u01'), 'and stay two machines');
  eq(clash.all.filter((e) => e.kind === 'node').length, 2, 'both machines are on the floor');

  // A name full of range syntax is a name, not a range: `[`, `..` and `|`
  // all mean something in a layout id, and expanding one would scatter a
  // host across elements that do not exist.
  const odd = parseLayout(layoutFromHosts(['rack[1]-u|01', 'a..b']));
  eq(odd.warnings, [], 'a hostname carrying range syntax does not expand');
  ok(odd.resolve('rack[1]-u|01'), 'and still answers to its own name');
}

// The guard on all of the above. Detection decides which reader a file gets,
// so loosening it is the one change here that can quietly re-read a file that
// was working: every results file in this repository is checked against the
// format it actually is. `1 host_1 5` was the loosening that made this worth
// writing down.
{
  const shouldBeWide = new Set([
    'examples/dual-plane-peers.tsv',
    // dcfabric's input: timestamp, host, port and two rates, which is a
    // table. (Its neighbour table beside it is no results file at all, and
    // is read as one only in that it is not a table.)
    'examples/fabric/rates.tsv',
    'examples/live/flows.tsv',
    'examples/live/room-wr01.tsv',
    'examples/live/room-wr02.tsv',
  ]);
  const listing = spawnSync('find', ['examples', 'tests/fixtures', '-type', 'f'],
    { cwd: root, encoding: 'utf8' });
  const files = (listing.stdout || '').trim().split('\n')
    .filter((f) => /\.(tsv|csv|ndjson)$/.test(f)).sort();
  ok(files.length >= 10, `there are results files to check  (${files.length})`);
  for (const file of files) {
    const wide = looksLikeWideTsv(readFileSync(join(root, file), 'utf8'));
    ok(wide === shouldBeWide.has(file),
       `${file} reads as ${shouldBeWide.has(file) ? 'a table' : 'a results file'}`);
  }
}

// Which files in a folder a dashboard is made of: the same rule the browse
// panel filters by, so what is listed and what is loaded cannot disagree.
ok(matchesPattern('mx-2026-09-16.tsv', '*.tsv'), 'a glob matches by shape');
ok(!matchesPattern('notes.txt', '*.tsv'), 'and rejects what it does not match');
ok(matchesPattern('room-wr01.tsv', 'room'), 'a bare word is a substring, as in the panel');

// ------------------------------------------------- a table read into overlays
// The wide reader hands its rows to the same overlays every other format
// produces -- and, unlike every other format, several files share them: a
// folder of tables is one dashboard, not one dashboard per file.
{
  const flat = parseLayout(readFileSync(join(root, 'examples/hostnames.dc'), 'utf8'));
  const into = new Map();
  const warnings = [];
  const group = 'live/*.tsv';
  parseResults('Timestamp\thost\trtt (us)\n2026-09-16T12:00:00\twr01r01u01\t180\n',
    into, warnings, 'live/a.tsv', { group });
  parseResults('Timestamp\thost\trtt (us)\tcpu\n2026-09-16T12:00:00\twr01r01u02\t190\t40\n',
    into, warnings, 'live/b.tsv', { group });

  eq(warnings, [], 'two tables read without complaint');
  eq([...into.values()].map((o) => o.name).sort(), ['cpu', 'rtt'],
     'a column of the same name in two files is one metric');
  const rtt = into.get(overlayKey(group, 'rtt'));
  eq(rtt.samples.length, 2, 'carrying the samples of both');
  eq(rtt.samples.map((s) => s.meta.file), ['live/a.tsv', 'live/b.tsv'],
     'each sample still knows which file it came from, which is what lets one be re-read');
  eq(rtt.source, group, 'and the metric is filed under the folder they share');

  const bound = bindOverlay(rtt, flat);
  eq(bound.unit, 'us', 'a bracketed unit reaches the overlay');
  eq(bound.slug, 'rtt', 'and so does the name the filter takes');
  eq(bound.unresolved, [], 'the hosts resolve against a layout that names them');
  ok(bound.wide, 'the overlay knows it came from a table');

  // A table may carry the results format's own `!test` line, so a column can
  // be given a unit, a palette or a range without a second syntax for it --
  // and is checked by the same code, which is the point of sharing it.
  const declaredTable = new Map();
  const tableWarnings = [];
  parseResults([
    '!test rtt unit=ms higher=bad palette=turbo',
    '!test rtt pallete=turbo',
    'Timestamp\thost\trtt (us)',
    '2026-09-16T12:00:00\twr01r01u01\t5',
  ].join('\n'), declaredTable, tableWarnings, 'live/c.tsv', { group });
  const declaredRtt = bindOverlay(declaredTable.get(overlayKey(group, 'rtt')), flat);
  eq(declaredRtt.unit, 'ms', 'a declared unit beats the one read off the heading');
  eq(declaredRtt.palette, 'turbo', 'and a declared palette reaches the overlay');
  eq(tableWarnings.length, 1, 'a typo on one is reported');
  ok(tableWarnings[0].startsWith('tsv line 2: !test rtt: unknown key "pallete"'),
     `naming the line of the table it was written on  (${tableWarnings[0]})`);

  // A metric from any other format still carries a slug: every card shows one,
  // and `iperf Mb/s (out)` is exactly the name a results file can also write.
  const classic = new Map();
  parseResults('!test rtt_p99 label="RTT p99 (us)"\nrtt_p99\twr01r01u01\t1\n', classic, [], 'r.tsv');
  eq(bindOverlay(classic.get(overlayKey('r.tsv', 'rtt_p99')), flat).slug, 'rtt_p99',
     'a results file\'s metric has one too');
  const declared = new Map();
  parseResults('!test "odd name" slug=odd\n', declared, [], 'r.tsv');
  eq(bindOverlay(declared.get(overlayKey('r.tsv', 'odd name')), flat).slug, 'odd',
     'and slug= on a !test line overrides the derived one');
}

// -------------------------------------------------------------- flow data
// mx and iperf measure a host PAIR, and those samples carry `peer=`. They are
// kept whole beside the aggregate, because the aggregate is exactly what
// hides the pair: a host with four flows reads as one number.
{
  const flat = parseLayout(readFileSync(join(root, 'examples/hostnames.dc'), 'utf8'));
  const raw = parseResults(readFileSync(join(root, 'tests/fixtures/mx-export/results.tsv'), 'utf8'));

  const peers = bindOverlay(raw.get('mx_peer_pps'), flat);
  ok(peers.hasFlows, 'a per-peer overlay carries flows');
  const host = flat.resolve('wr01r01u01');
  const flows = peers.flowsByEl.get(host.key);
  eq(flows.map((f) => f.peer), ['wr01r01u02', 'wr01r02u01'], 'both of the host\'s flows are kept');
  ok(flows.every((f) => f.peerEl), 'and each peer resolves to an element to draw to');
  // The aggregate reduces them to one number -- the thing the flows recover.
  eq(overlayValue(peers, host).samples, 2, 'the host reading aggregates the same two');

  // A per-host overlay has no flows at all, so nothing offers to draw them.
  ok(!bindOverlay(raw.get('mx_pps'), flat).hasFlows, 'a per-host overlay carries none');

  // iperf writes the same shape, so one code path serves both tools.
  const iperf = parseResults(readFileSync(join(root, 'tests/fixtures/iperf-overlay.tsv'), 'utf8'));
  const out = bindOverlay(iperf.get('iperf_mbps_out'), flat);
  ok(out.hasFlows, 'iperf per-direction throughput carries flows too');
  eq(out.flowsByEl.get(flat.resolve('wr01r01u01').key).map((f) => [f.peer, f.value]),
     [['wr01r01u02', 1000], ['wr01r02u01', 800]],
     'each direction keeps the peer it was measured against');

  // `peer=` selects the hosts that measured a flow to a given host, which no
  // attribute lookup can do -- it lives in sample metadata.
  const overlays = new Map([['mx_peer_pps', peers]]);
  const ctx = {
    hasOverlay: (n) => overlays.has(n),
    readingsOf: () => [],
    flowsOf: (el) => {
      const out2 = [];
      for (const ov of overlays.values()) {
        const f = ov.flowsByEl.get(el.key);
        if (f) for (const one of f) out2.push({ overlay: ov, ...one });
      }
      return out2;
    },
  };
  const hits = (q) => applyFilter(flat, compileQuery(q, ctx));
  eq(hits('peer=wr01r01u02'), 1, 'peer= finds the host that measured to it');
  eq(hits('peer=wr01r02*'), 2, 'peer= globs like every other selector');
  eq(hits('peer=nosuch'), 0, 'and matches nothing when no flow went there');
  applyFilter(flat, null);
}

// ------------------------------------------------------------- link summary
// Cables hang off the leaf devices, so a rack or a room carries none of its
// own: the only way to answer "what is wired to this rack" is the subtree.
{
  eq(small.resolve('DH1/A/R01').links.length, 0, 'a rack has no links of its own');
  const rack = linkSummary(small.resolve('DH1/A/R01'));
  // 20 servers x (data + mgmt) to their own ToR stay inside; the ToR's four
  // spine uplinks leave.
  const counted = (rec) => ({ inside: rec.inside, out: rec.out });
  eq(counted(rack.get('data')), { inside: 20, out: 4 }, 'rack data cables, inside vs leaving');
  eq(counted(rack.get('mgmt')), { inside: 20, out: 0 }, 'mgmt stays within the rack');

  // A room rolls its racks up, and the storage mesh that spans a row is
  // internal at room level though it leaves each rack.
  const room = linkSummary(small.resolve('DH1'));
  ok(room.get('data').inside > rack.get('data').inside, 'the room counts every rack below it');
  eq(linkSummary(small.resolve('DH1/E')).get('storage').out, 0,
     'the storage mesh is internal to its row');

  // A leaf agrees with its own link list.
  const tor = small.resolve('DH1/A/R01/tor');
  const leaf = linkSummary(tor);
  eq([...leaf.values()].reduce((n, r) => n + r.inside + r.out, 0), tor.links.length,
     'a leaf summary matches its link list');

  // Isolation keeps an element, its subtree and the blocks standing in for it.
  const u5 = small.resolve('DH1/A/R01/u05');
  ok(sharesLineage(u5, small.resolve('DH1/A/R01')), 'a node is kept by its rack');
  ok(sharesLineage(small.resolve('DH1/A/R01'), u5), 'and a collapsed rack by its node');
  ok(!sharesLineage(u5, small.resolve('DH1/B/R01')), 'an unrelated rack is not');
}

// ------------------------------------------------------------------- filter
const overlays = new Map([['temp_c', temp], ['burnin', burnin]]);
// A test name can name more than one overlay now: two files each carrying
// `temp_c` stay separate, and `temp_c>70` means any of them reads over 70.
const ctx = {
  hasOverlay: (n) => [...overlays.values()].some((o) => o.name === n),
  readingsOf: (n, el, direct) => {
    const out = [];
    for (const o of overlays.values()) {
      if (o.name !== n) continue;
      if (direct && !o.direct.has(el.key)) continue;
      const reading = overlayValue(o, el);
      if (reading) out.push(reading);
    }
    return out;
  },
};
const hits = (q) => applyFilter(small, compileQuery(q, ctx));
eq(hits('kind:rack'), 52, 'filter kind');
eq(hits('burnin=FAIL'), 20, 'overlay equality matches only measured elements');
ok(hits('temp_c>60') > 0 && hits('temp_c>60') < 100, 'overlay comparison');
ok(hits('+storage model=jbod*') === 80, 'tag + attr glob');
ok(hits('u05 | u06') === hits('u05') + hits('u06'), 'filter OR');
// Sections and boolean logic: in:, layout ranges, and/or/not, parentheses.
{
  const n = (q) => small.all.filter(compileQuery(q, ctx)).length;
  const servers = (q) => small.all.filter(compileQuery(q, ctx)).filter((el) => el.attrsEff.role === 'server').length;
  eq(servers('role=server in:DH1/A'), 120, 'in: takes a path: the 120 servers of DH1’s row A');
  eq(servers('role=server in:A'), 120 + 240, 'by id, every A: DH1’s and DH2’s');
  eq(servers('role=server in:DH1/[A..B]'), 240, 'a range of rows, the way a layout writes one');
  eq(servers('role=server in:DH1/A/R[01..03]'), 60, 'and of racks');
  eq(servers('role=server (in:DH1/A or in:DH2/B)'), 120 + 240, 'or between parenthesised groups');
  eq(servers('role=server in:DH1/A or role=server in:DH2/B'), 120 + 240, 'or binds looser than and');
  eq(servers('role=server in:DH1 not in:DH1/[A..D]'), 80, 'not: hall 1’s servers outside the compute rows are its storage');
  eq(servers('role=server and not (in:DH1 or in:DH2)'), 0, 'not over a group');
  // small.dc's servers are named for where they are (DH1-A-R01-u05), so a
  // name= range is written as the name is (DV-047).
  eq(n('name=DH1-A-R01-u[01..02] in:DH1/A/R01'), 2, 'ranges in name=');
  eq(n('u[01..03] in:DH1/A/R01'), 3, 'and in a bare term: three servers by name');
  eq(n('u[1..3] in:DH1/A/R01'), 3, 'a number in a range matches however it is padded: [1..3] finds u01');
  eq(n('name=DH1-A-R01-u[1,5,9] in:DH1/A/R01'), 3, 'lists too, after name= as bare');
  eq(n('u[1, 5, 9] in:DH1/A/R01'), 3, 'spaces inside the brackets are only spacing');
  eq(n('u[ 1 .. 3 ] in:DH1/A/R01'), 3, 'around a range too');
  eq(servers('role=server in:DH1/A/R[01, 02, 03]'), 60, 'and in in:');
  eq(servers('*/R[01,04]/u[7,9] in:DH1/A'), 4, 'two ranges in one term, against the path: two racks, two servers each');
  eq(n('u[5..6]'), hits('u05') + hits('u06') - small.all.filter((el) => /u0[56]./.test(el.id)).length,
     'a range is whole names, never a part of one');
  eq(servers('role=server in:DH1/A/R[1..3]'), 60, 'and in in:, so R[1..3] is R01 to R03');
  eq(n('u05 | u06'), hits('u05') + hits('u06'), 'a bare | still joins the two terms beside it');
  eq(n('+gpu u05 | u06'), small.all.filter((el) => el.tagsAll.has('gpu') && /u0[56]/.test(el.id)).length,
     'and binds tighter than the space around it');
  eq(n('"or"'), small.all.filter((el) => /or/i.test([el.id, el.name, el.kind, ...el.tagsAll,
    ...Object.entries(el.attrsEff).flat()].join(' '))).length, 'a quoted or is a word to search for');
  eq(servers('role=server (in:DH1/A'), 120, 'a missing ) closes at the end');
  eq(servers('in:DH1/A) role=server'), 120, 'and a stray one is passed over');
}

applyFilter(small, compileQuery('burnin=FAIL', ctx));
ok(small.resolve('DH1/B/R04').keep && !small.resolve('DH1/A/R01').match, 'keep flags');
applyFilter(small, null);

// ------------------------------------------------------------------- layout
const size = layout(small.root, () => true);
ok(size.w > 100 && size.h > 100, 'layout produces a world');
ok(u5.box.w > 0 && u5.box.h > 0, 'leaf boxes placed');
ok(u5.box.y > tor.box.y, 'U42 tor sits above U5 server');
ok(u5.box.x >= rack.box.x && u5.box.x + u5.box.w <= rack.box.x + rack.box.w, 'node inside rack');

rack.collapsed = true;
layout(small.root, () => true);
eq(rack.shown.length, 0, 'collapsed rack hides children');
rack.collapsed = false;
layout(small.root, () => true);

// u= is the height in U everywhere. In a rack it was already the slots a
// device fills and the rack's own capacity; anywhere else it was silently
// ignored, so a PDU in a cage drew the same box with u=4 as without.
{
  const tall = parseLayout(['dc D',
    '  cage C', '    node pdu u=4', '    node plain',
    '  cage room u=60', '    node x',
    '  cage full u=2', '    node a', '    node b', '    node c',
    '  row R u=60', '    rack r u=10', '      node n u=2',
  ].join('\n'));
  eq(tall.warnings, [], 'u= outside a rack parses clean');
  layout(tall.root);
  const box = (k) => tall.byKey.get(k).box;
  eq(box('D/C/pdu').h, 4 * U_PX, 'a device outside a rack is as many U tall as its u= says');
  eq(box('D/C/plain').h, 12, 'and one without u= keeps the default');
  eq(box('D/room').h, 60 * U_PX, 'a container is at least its u= tall');
  ok(box('D/full').h > 2 * U_PX, 'but never too short for what it holds');
  const row = box('D/R');
  const r = box('D/R/r');
  eq(row.h, 60 * U_PX, 'a row takes its u= too');
  eq(row.y + row.h - (r.y + r.h), 9, 'with its racks still standing on the floor, the room above them');
  eq(r.h, 13 + 10 * U_PX + 2 * 5, 'a rack is still as tall as its slots');
  eq(box('D/R/r/n').h, 2 * U_PX, 'and a device in it as tall as the slots it fills');
  tall.byKey.get('D/room').collapsed = true;
  layout(tall.root);
  eq(box('D/room').h, 62, 'collapsed, a container keeps its compact size');
}

// w= is the width in U, on the same scale, as u= is the height: a device
// exactly that wide, a container at least that wide; in a rack, the rack's
// width holds.
{
  const wide = parseLayout(['dc D',
    '  cage C', '    node die w=40 u=20', '    node plain',
    '  cage room w=60', '    node x',
    '  cage full w=2 dir=x', '    node a', '    node b', '    node c',
    '  row R w=80', '    rack r u=10 w=40', '      node n w=30',
    '  cage kid w=10', '    cage inner', '      node y',
  ].join('\n'));
  eq(wide.warnings, [], 'w= parses clean');
  ok(/w=0 is outside 1\.\.1000/.test(parseLayout('node x w=0').warnings.join('\n')), 'w= is checked against its range');
  ok(/w=2\.5 is not a whole number/.test(parseLayout('node x w=2.5').warnings.join('\n')), 'and is a whole number');
  layout(wide.root);
  const box = (k) => wide.byKey.get(k).box;
  eq([box('D/C/die').w, box('D/C/die').h], [40 * U_PX, 20 * U_PX], 'a device is as wide as its w= says, as tall as its u=');
  eq(box('D/C/plain').w, 64, 'and one without w= keeps the default');
  eq(box('D/room').w, 60 * U_PX, 'a container is at least its w= wide');
  ok(box('D/full').w > 3 * 64, 'but never too narrow for what it holds');
  eq(box('D/R').w, 80 * U_PX, 'a row takes its w= too');
  eq([box('D/R/r').w, box('D/R/r/n').w], [64, 64 - 2 * 5], 'a rack, and what is in it, keep the rack’s width');
  eq(box('D/kid/inner').w, 120, 'and w= is not inherited by what is inside');
}

// A row lays its racks out in one line, and used to ignore cols= while doing
// it: a row holding a network layer above its racks drew the two side by side
// however it was asked. cols= (or dir=y) makes a row a grid like any other.
{
  const rows = parseLayout(['dc D',
    '  row A cols=1', '    network net dir=x', '      spine [1..2]', '    servers srv dir=x', '      rack [1..3] u=8',
    '  row B', '    rack [1..3] u=8',
  ].join('\n'));
  eq(rows.warnings, [], 'a row with cols= parses clean');
  layout(rows.root);
  const box = (k) => rows.byKey.get(k).box;
  ok(box('D/A/net').y + box('D/A/net').h <= box('D/A/srv').y
     && box('D/A/net').x === box('D/A/srv').x, 'row cols=1 stacks its network layer above its racks');
  eq(new Set(rows.byKey.get('D/A/srv').children.map((r) => r.box.y)).size, 1,
     'and dir=x keeps the racks under it in one line');
  eq(new Set(rows.byKey.get('D/B').children.map((r) => r.box.y)).size, 1,
     'a row without cols= is still one line of racks');
  ok(box('D/B/2').x > box('D/B/1').x, 'side by side, in order');

  // align= places each line of a container's children: a narrow network
  // layer centred over the racks below it, instead of against the left.
  const placed = (align) => {
    const m = parseLayout(['dc D', `  row A cols=1 ${align}`, '    network net dir=x', '      spine [1..2]',
      '    servers srv dir=x', '      rack [1..8] u=8'].join('\n'));
    layout(m.root);
    return { warnings: m.warnings, net: m.byKey.get('D/A/net').box, srv: m.byKey.get('D/A/srv').box };
  };
  const mid = (b) => b.x + b.w / 2;
  const left = placed('');
  ok(left.net.x === left.srv.x, 'with no align=, a line starts at the left');
  const centred = placed('align=center');
  eq(centred.warnings, [], 'align=center parses clean');
  eq(mid(centred.net), mid(centred.srv), 'align=center puts the network layer over the middle of the racks');
  eq(mid(placed('align=centre').net), mid(centred.net), 'and centre is the same word');
  const right = placed('align=right');
  eq(right.net.x + right.net.w, right.srv.x + right.srv.w, 'align=right lines up the right edges');
  const odd = placed('align=middle');
  ok(odd.warnings.some((w) => /align=middle is not left, center or right -- laid out from the left/.test(w)),
     'an align= it does not know is reported');
  eq(odd.net.x, left.net.x, 'and laid out from the left, as it says');
}

// ----------------------------------------------------------- cable routing
// Cables used to run centre to centre, so a server's data and mgmt cables left
// from one point and lay on top of each other all the way to the ToR. They
// leave from a side now, into a lane beside the device, with a device's nets
// on opposite sides. These go through the renderer's own cache rebuild, the
// path the canvas uses, with a canvas that is never drawn on.
const viewOf = (model) => ({
  model, version: 1, isolateLinks: false, selected: null,
  drawnEndpoint: (node) => drawnAs(node),
});
const routeOf = (model, only = null) => {
  const r = new Renderer({ getContext: () => null }, viewOf(model));
  r.camera.scale = 4;          // close enough that every device is drawn as itself
  r.rebuildLinkCache(0, only);
  return r.linkCache;
};
const segsOf = (cache, net) => {
  const out = [];
  const routed = cache.nets.get(net);
  if (routed) {
    for (const [w, flat] of routed.segs) {
      for (let i = 0; i < flat.length; i += 4) out.push({ w, x0: flat[i], y0: flat[i + 1], x1: flat[i + 2], y1: flat[i + 3] });
    }
  }
  return out;
};
{
  const m = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
  layout(m.root);
  const cache = routeOf(m);
  const port = cache.ports;
  const u05 = m.resolve('DH1/A/R01/u05');
  const tor = m.resolve('DH1/A/R01/tor');
  const rack = m.resolve('DH1/A/R01');
  const b = u05.box;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;

  const data = port(u05, 'data');
  const mgmt = port(u05, 'mgmt');
  ok(data && mgmt && data.side === -mgmt.side, 'a server with two nets has them leave opposite sides');
  eq(data.edge, data.side > 0 ? b.x + b.w : b.x, 'and leaves from the edge of its box');
  eq(data.y, cy, 'at its middle height');
  eq(Math.min(data.lane, mgmt.lane), LANE, 'into a lane just beside it');

  // Nothing leaves from the middle any more, and nothing crosses the box to
  // get out of it.
  const touching = [...segsOf(cache, 'data'), ...segsOf(cache, 'mgmt')]
    .filter((sg) => (sg.y0 === cy || sg.y1 === cy) && sg.y0 === sg.y1);
  ok(touching.length >= 2, 'both of its cables are drawn at its height');
  ok(touching.every((sg) => Math.max(sg.x0, sg.x1) <= b.x || Math.min(sg.x0, sg.x1) >= b.x + b.w),
     'every stub stays outside the box it leaves');
  ok(!touching.some((sg) => sg.x0 === cx || sg.x1 === cx), 'no cable starts at the centre');

  // The rack's servers and its ToR share one data lane: the bus beside them.
  const torData = port(tor, 'data');
  eq([torData.side, torData.lane], [data.side, data.lane], 'the ToR puts data on the same side, in the same lane');
  const busX = data.side > 0 ? b.x + b.w + data.lane : b.x - data.lane;
  const bus = segsOf(cache, 'data').filter((sg) => sg.x0 === busX && sg.x1 === busX
    && sg.y0 >= rack.box.y && sg.y1 <= rack.box.y + rack.box.h);
  eq(bus.length, 1, 'twenty servers to one ToR draw one lane, merged, not twenty overlapping ones');
  const u01 = m.resolve('DH1/A/R01/u01');
  ok(bus.length && Math.min(bus[0].y0, bus[0].y1) <= tor.box.y + tor.box.h / 2
     && Math.max(bus[0].y0, bus[0].y1) >= u01.box.y + u01.box.h / 2,
     'and it runs from the lowest server to the ToR');
  ok(busX > rack.box.x && busX < rack.box.x + rack.box.w, 'inside the rack frame, beside the servers');

  // A third net still gets a lane of its own: storage servers carry data,
  // mgmt and storage, and no two of them may draw on the same line.
  const d01 = m.resolve('DH1/E/R01/d01');
  const three = ['data', 'mgmt', 'storage'].map((n) => port(d01, n));
  ok(three.every(Boolean), 'a storage server has a port on each of its three nets');
  const where = three.map((p) => p.side * p.lane);
  eq(new Set(where).size, 3, 'each net in its own lane');
  ok(three[0].side === -three[1].side, 'its first two nets still on opposite sides');

  // Racks carrying the same nets agree with each other, so an uplink leaves
  // its ToR on the side the spine's own lane is on.
  const spine = m.resolve('MDF/S1/SP1/spine');
  eq(port(spine, 'data').side, torData.side, 'a spine and a ToR put data on the same side');

  // Two fabrics between the same pair of devices used to be told apart by a
  // two-pixel offset; now they leave opposite sides and never coincide.
  // Crossings between containers are curves: each leaves its port sideways,
  // the way its stub points, and the cables sharing a port fan out along its
  // lane instead of meeting in one spot.
  const curves = [];
  for (const [w, pts] of cache.nets.get('data').curves) {
    for (let i = 0; i < pts.length; i += 8) curves.push({ w, p: pts.slice(i, i + 8) });
  }
  const torX = torData.edge + torData.side * torData.lane;
  const uplinks = curves.filter(({ p }) => p[0] === torX && Math.abs(p[1] - torData.y) <= tor.box.h / 2);
  eq(uplinks.length, 4, 'the ToR\u2019s four uplinks are drawn as curves from its lane');
  ok(uplinks.every(({ p }) => p[1] === p[3] && Math.sign(p[2] - p[0]) === torData.side),
     'each leaving sideways, the way the ToR\u2019s data stub points');
  ok(uplinks.every(({ p }) => Math.abs(p[2] - p[0]) <= CURVE_REACH), 'and bending within a short reach of the lane');
  const starts = uplinks.map(({ p }) => p[1]).sort((x, y) => x - y);
  eq(new Set(starts).size, 4, 'fanned out: no two uplinks leave from the same point');
  ok(starts.every((y, i) => i === 0 || Math.abs(y - starts[i - 1] - FAN_GAP) < 1e-9)
     && starts[3] - starts[0] <= tor.box.h, 'spaced evenly within the ToR\u2019s height');
  ok(!segsOf(cache, 'data').some((sg) => sg.x0 === torX && sg.x1 !== torX && sg.y0 !== sg.y1),
     'and no straight crossing is left among the plain segments');

  const dataX = new Set(segsOf(cache, 'data').flatMap((sg) => [sg.x0, sg.x1]));
  ok(!segsOf(cache, 'mgmt').some((sg) => sg.x0 === sg.x1 && dataX.has(sg.x0) && sg.x0 > rack.box.x
     && sg.x0 < rack.box.x + rack.box.w), 'mgmt never runs in data’s lane');
}

// ------------------------------------------------------- floor tiles (DV-016)
// A room with layout=tiles stands each rack at its floor tile: grid=, its
// row letters down the page and then its tile number across, from the corner
// tile_start= names. Empty tiles and empty rows of tiles are gaps, and the
// room is as big as its outermost racks.
{
  const tileRoom = (lines, room = 'room H layout=tiles') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const boxOf = (m, key) => m.byKey.get(key).box;

  // Letters: A to Z are 1 to 26, then AA, BB ... ZZ, then AAA ... -- one
  // letter, repeated, as the owner's halls are lettered.
  eq(['A', 'Z', 'AA', 'BB', 'ZZ', 'AAA', 'ZZZ', 'r', 'aa', ' R '].map(tileRowNumber), [1, 26, 27, 28, 52, 53, 78, 18, 27, 18],
     'tile rows: A-Z, then AA-ZZ, then AAA-ZZZ, in any case');
  eq(['AB', 'R1', '', '1', 'A-', 'ÄÄ', undefined].map(tileRowNumber), [null, null, null, null, null, null, null],
     'and nothing else reads as a row: AB is not a doubled letter');
  eq([tileRowNumber('A'.repeat(TILE_ROW_LETTERS)), tileRowNumber('A'.repeat(TILE_ROW_LETTERS + 1))], [235, 'range'],
     'more letters than a row may have is out of range, not unreadable');
  let roundTrip = true;
  for (let n = 1; n <= TILE_ROW_LETTERS * 26; n++) if (tileRowNumber(tileRowLetters(n)) !== n) roundTrip = false;
  ok(roundTrip, 'every row number is written in letters that read back as it');
  eq(['1', '154', '007', String(TILE_COL_MAX), '0', String(TILE_COL_MAX + 1), '1.5', '-3', 'x', ''].map(tileColNumber),
     [1, 154, 7, TILE_COL_MAX, 'range', 'range', null, null, null, null], 'tile numbers: whole, from 1');

  // A1, A3 and C2, listed out of order: each at its tile, with A2 and the
  // whole of row B left as gaps.
  const m = tileRoom([
    'rack c2 u=42 grid=C2',
    'rack a3 u=42 grid=A3',
    'rack a1 u=42 grid=A1',
  ]);
  eq(m.warnings, [], 'a tile room parses clean');
  layout(m.root);
  const [a1, a3, c2] = ['D/H/a1', 'D/H/a3', 'D/H/c2'].map((k) => boxOf(m, k));
  const { grid } = m.byKey.get('D/H').tileView;
  eq([grid.rows, grid.cols, grid.rowMin, grid.rowMax, grid.colMin, grid.colMax], [3, 3, 1, 3, 1, 3],
     'the grid is rows A to C and tiles 1 to 3: from the outermost racks');
  eq(a1.y, a3.y, 'A1 and A3 stand in one line');
  eq(a3.x - a1.x, 2 * grid.colPitch, 'A3 is two tiles across from A1');
  ok(a3.x - (a1.x + a1.w) >= RACK_W, 'with room for a rack between them: A2 is a gap');
  eq(c2.x - a1.x, grid.colPitch, 'C2 is one tile across from A1');
  // The pitch of a line, from a room that does have a rack in row B.
  const withB = tileRoom(['rack a1 u=42 grid=A1', 'rack b1 u=42 grid=B1']);
  layout(withB.root);
  const pitch = boxOf(withB, 'D/H/b1').y - boxOf(withB, 'D/H/a1').y;
  ok(pitch > a1.h, 'one line of racks below the next: further apart than a rack is tall');
  eq(c2.y - a1.y, 2 * pitch, 'C2 is two lines below A1: row B is an empty line as tall as the others');
  const room = boxOf(m, 'D/H');
  ok(a1.x > room.x && a1.y > room.y && c2.y + c2.h < room.y + room.h && a3.x + a3.w < room.x + room.w,
     'every rack is inside its room');
  eq([a1.w, a1.h], [RACK_W, 13 + 42 * U_PX + 2 * 5], 'and drawn the size a rack always is');

  // A letter no rack names is an empty row too, I and O included.
  const skipped = tileRoom(['rack h u=42 grid=H1', 'rack j u=42 grid=J1']);
  layout(skipped.root);
  eq(boxOf(skipped, 'D/H/j').y - boxOf(skipped, 'D/H/h').y, 2 * pitch, 'a letter skipped (I) is an empty row, not left out');
  const doubled = tileRoom(['rack z u=42 grid=Z1', 'rack bb u=42 grid=BB1']);
  layout(doubled.root);
  eq(boxOf(doubled, 'D/H/bb').y - boxOf(doubled, 'D/H/z').y, 2 * pitch, 'after Z comes AA, then BB: BB is two lines below Z');

  // The room is as big as its racks, whatever their numbers: tiles 150 to
  // 152 make the same room as tiles 1 to 3.
  const far = tileRoom([
    'rack c2 u=42 grid=R151',
    'rack a3 u=42 grid=P152',
    'rack a1 u=42 grid=P150',
  ]);
  layout(far.root);
  eq(['D/H', 'D/H/a1', 'D/H/a3', 'D/H/c2'].map((k) => boxOf(far, k)), ['D/H', 'D/H/a1', 'D/H/a3', 'D/H/c2'].map((k) => boxOf(m, k)),
     'P150 to R152 is the same room, laid out the same, as A1 to C3');

  // tile_start= names the corner where tile A1 is.
  const corner = (start) => {
    const c = tileRoom(['rack a1 u=42 grid=A1', 'rack b2 u=42 grid=B2'],
      `room H layout=tiles${start ? ` tile_start=${start}` : ''}`);
    layout(c.root);
    const p = boxOf(c, 'D/H/a1');
    const q = boxOf(c, 'D/H/b2');
    return { warnings: c.warnings, right: p.x > q.x, below: p.y > q.y };
  };
  eq(corner(''), { warnings: [], right: false, below: false }, 'with no tile_start=, A1 is at the top left');
  eq(TILE_STARTS.map((s) => corner(s)), [
    { warnings: [], right: false, below: false },
    { warnings: [], right: true, below: false },
    { warnings: [], right: false, below: true },
    { warnings: [], right: true, below: true },
  ], 'tile_start=top-left, top-right, bottom-left and bottom-right put A1 in that corner');
  eq(corner('TOP-RIGHT').right, true, 'in any case');
  const middle = corner('middle');
  ok(middle.warnings.length === 1 && /line 2: "H": tile_start=middle is not top-left, top-right, bottom-left, bottom-right -- tile A1 is at the top left/.test(middle.warnings[0]),
     'a tile_start= it does not know is reported once');
  eq([middle.right, middle.below], [false, false], 'and the room is drawn from the top left, as it says');

  // Rows sit in a tile room as a level above the racks. The tiles say where
  // every rack stands; each row is the smallest box around its racks, so it
  // can still be picked, searched and closed.
  const rows = tileRoom([
    'row P', '  rack p1 u=42 grid=P1', '  rack p3 u=42 grid=P3',
    'row Q', '  rack q2 u=42 grid=Q2',
    'pod X', '  row R', '    rack r1 u=42 grid=R1',
  ]);
  eq(rows.warnings, [], 'rows, and deeper levels, in a tile room parse clean');
  layout(rows.root);
  const rb = (k) => boxOf(rows, `D/H/${k}`);
  eq([rb('P/p1').y, rb('P/p3').x - rb('P/p1').x], [rb('P/p3').y, 2 * grid.colPitch], 'racks in a row still stand at their tiles');
  eq(rb('Q/q2').x - rb('P/p1').x, grid.colPitch, 'and the next row’s racks at theirs');
  eq(rb('P'), { x: rb('P/p1').x - 9, y: rb('P/p1').y - 15 - 9, w: rb('P/p3').x + RACK_W + 9 - (rb('P/p1').x - 9), h: 15 + 9 + rb('P/p1').h + 9 },
     'a row is the smallest box around its racks, with a row’s own band and padding');
  ok(rb('Q').y >= rb('P').y + rb('P').h, 'two rows of tiles, two rows that do not overlap');
  ok(rb('X/R/r1').y - rb('P/p1').y === 2 * pitch && rb('X/R/r1').x === rb('P/p1').x, 'a rack deeper down (pod, row) stands at its tile too');
  ok(rb('X').x <= rb('X/R').x && rb('X').y <= rb('X/R').y && rb('X').x + rb('X').w >= rb('X/R').x + rb('X/R').w,
     'and the pod is a box around its row');
  const view = rows.byKey.get('D/H').tileView;
  eq(view.levels.map((l) => l.id), ['P', 'Q', 'X', 'R'], 'its rows are the frames, outermost first');
  eq(view.items.map((l) => l.id), ['p1', 'p3', 'q2', 'r1'], 'and its racks are drawn over them');

  // Rows whose racks interleave overlap, and every rack still stands at its
  // own tile; the renderer picks the rack, not the row drawn behind it.
  const mixed = tileRoom([
    'row odd', '  rack t1 u=42 grid=A1', '  rack t3 u=42 grid=A3',
    'row even', '  rack t2 u=42 grid=A2', '  rack t4 u=42 grid=A4',
  ]);
  layout(mixed.root);
  const mb = (k) => boxOf(mixed, `D/H/${k}`);
  eq([mb('odd/t3').x - mb('odd/t1').x, mb('even/t2').x - mb('odd/t1').x, mb('even/t4').x - mb('odd/t1').x],
     [2 * grid.colPitch, grid.colPitch, 3 * grid.colPitch], 'interleaved rows: every rack at its own tile');
  ok(mb('even').x < mb('odd').x + mb('odd').w, 'and the two rows’ boxes overlap, as they must');
  const picker = new Renderer({ getContext: () => null }, viewOf(mixed));
  const t3 = mb('odd/t3');
  eq(picker.pick(t3.x + t3.w / 2, t3.y + t3.h - 2)?.key, 'D/H/odd/t3', 'a rack in the overlap is picked, not the other row');
  eq(picker.pick(mb('even').x + 2, mb('even').y + 2)?.key, 'D/H/even', 'and a row is picked by its band');

  // Drawn in two passes: every row's frame, then every rack over them, so a
  // row drawn later never paints over a rack.
  {
    const draw = new Renderer({ getContext: () => null }, { ...viewOf(mixed), activeOverlays: [], dimUnmatched: false });
    const sink = new Proxy({}, {
      get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : () => {}),
      set: (t, k, v) => { t[k] = v; return true; },
    });
    draw.ctx = sink;
    draw.camera.scale = 2;
    draw.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
    draw.stats = { drawn: 0 };
    const calls = [];
    const own = draw.drawElement.bind(draw);
    draw.drawElement = (el, frameOnly) => { calls.push(`${el.id}${frameOnly ? ' frame' : ''}`); return own(el, frameOnly); };
    draw.drawElement(mixed.root);
    eq(calls, ['D', 'H', 'odd frame', 'even frame', 't1', 't3', 't2', 't4'], 'the rows’ frames, then every rack, each once');
    const printed = [];
    sink.fillText = (text) => printed.push(text);
    const labelled = tileRoom(['rack a u=42 grid=B7', 'rack b u=42 grid=D9'], 'room H layout=tiles tile_start=bottom-right');
    layout(labelled.root);
    const hall = labelled.byKey.get('D/H');
    draw.drawTileAxes(hall, hall.tileView);
    eq(printed, ['9', '8', '7', 'D', 'C', 'B'], 'its tile numbers along the top and its row letters down the side, running from tile_start=');
  }

  // Closing a row leaves every other rack where it stands; the closed row
  // covers its own racks' tiles, and opens again where it was.
  {
    const before = ['P/p1', 'P/p3', 'Q/q2', 'X/R/r1'].map(rb);
    rows.byKey.get('D/H/P').collapsed = true;
    layout(rows.root);
    eq([rb('Q/q2'), rb('X/R/r1')], [before[2], before[3]], 'closing a row moves no other rack');
    eq(rb('P'), { x: before[0].x - 9, y: before[0].y - 15 - 9, w: before[1].x + RACK_W + 9 - (before[0].x - 9), h: 15 + 9 + before[0].h + 9 },
       'a closed row covers the tiles its racks stand on');
    eq(rows.byKey.get('D/H').tileView.items.map((l) => l.id), ['P', 'q2', 'r1'], 'drawn under the racks still shown');
    rows.byKey.get('D/H/P').collapsed = false;
    rows.byKey.get('D/H').collapsed = true;
    layout(rows.root);
    eq([boxOf(rows, 'D/H').w, boxOf(rows, 'D/H').h, rows.byKey.get('D/H').tileView], [190, 62, null],
       'closing the room closes it to its compact size');
    rows.byKey.get('D/H').collapsed = false;
    layout(rows.root);
    eq(['P/p1', 'P/p3', 'Q/q2', 'X/R/r1'].map(rb), before, 'and opening it again puts every rack back on its tile');
    // A rack the filter hides leaves its tile empty; the room keeps its shape.
    // As the filter hides them: the rack, and the row with nothing left in it.
    const roomBox = boxOf(rows, 'D/H');
    layout(rows.root, (el) => el.id !== 'q2' && el.id !== 'Q');
    eq([rb('P/p1'), rb('P/p3'), rb('X/R/r1'), boxOf(rows, 'D/H')], [before[0], before[1], before[3], roomBox],
       'filtered out, a rack leaves a gap: nothing moves, and the room is the same size');
  }

  // Problems are warnings, one per line, naming what was written. Each rack
  // that cannot stand on a tile is drawn beside the grid.
  {
    const bad = tileRoom([
      'rack ok u=42 grid=A1',
      'rack twice u=42 grid=a1',
      'rack none[1..3] u=42',
      'rack half u=42 grid=B',
      'rack word u=42 grid=AB2',
      'rack num u=42 grid=B2.5',
      'rack big u=42 grid=B0',
      'rack long u=42 grid=AAAAAAAAAAA3',
      'row R grid=C1',
      '  rack r u=42 grid=C4',
    ]);
    eq(bad.warnings, [
      'line 4: rack "twice" is on tile A1 in room "H" (layout=tiles), and rack "ok" (line 3) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "twice" is drawn beside the grid',
      'line 5: rack "none[1..3]" in room "H" (layout=tiles) has no grid= -- drawn beside the grid',
      'line 6: rack "half": grid=B is not a floor tile -- write its row letters and then its tile number, such as grid=R154 -- drawn beside the grid',
      'line 7: rack "word": grid=AB2: its row AB is not a row of tiles -- write one letter, or one letter repeated (A to Z, then AA to ZZ, AAA ...) -- drawn beside the grid',
      'line 8: rack "num": grid=B2.5 is not a floor tile -- write its row letters and then its tile number, such as grid=R154 -- drawn beside the grid',
      'line 9: rack "big": grid=B0: its tile 0 is outside 1..10000 -- drawn beside the grid',
      'line 10: rack "long": grid=AAAAAAAAAAA3: its row AAAAAAAAAAA is more than 10 letters -- drawn beside the grid',
      'line 11: "R": grid= stands a rack, or a device outside any rack, at its tile, and this is a row -- ignored; it goes on the line of each rack or device in it',
    ], 'each problem is one warning on its own line, three racks with no tile included');
    layout(bad.root);
    const hall = bad.byKey.get('D/H');
    const onGrid = hall.tileView.items.filter((el) => el.tile).map((el) => el.id);
    eq(onGrid, ['ok', 'r'], 'the first rack listed keeps its tile, and only racks with a readable tile are on the grid');
    const right = Math.max(...onGrid.map((id) => { const b = bad.all.find((e) => e.id === id).box; return b.x + b.w; }));
    const besideIds = ['twice', 'none1', 'none2', 'none3', 'half', 'word', 'num', 'big', 'long'];
    ok(besideIds.every((id) => bad.byKey.get(`D/H/${id}`).box.x > right), 'and every other rack is drawn beside the grid, to its right');
    eq(hall.tileView.side.y, hall.tileView.grid.y, 'starting level with the top of the grid');
  }

  // A tile room with no tiles at all, and a row whose racks have none.
  {
    const none = tileRoom(['row A', '  rack [1..3] u=42', 'rack r u=42 grid=A1', 'node pdu u=4']);
    layout(none.root);
    const nb = (k) => boxOf(none, `D/H/${k}`);
    eq(new Set(['A/1', 'A/2', 'A/3'].map((k) => nb(k).y)).size, 1, 'a row with no rack on a tile is drawn beside the grid whole, a line of racks');
    ok(nb('A').x > nb('r').x + RACK_W && nb('pdu').x > nb('r').x + RACK_W, 'beside the grid, as is a device standing in the room itself');
    const empty = tileRoom(['rack [1..2] u=42']);
    layout(empty.root);
    ok(boxOf(empty, 'D/H/2').x > boxOf(empty, 'D/H/1').x && empty.byKey.get('D/H').tileView.grid.cols === 0,
       'with no tiles at all there is no grid, and the racks are still drawn');
  }

  // The keys say where a rack stands and how a room is drawn, and nothing
  // about what is inside: none of them is inherited.
  {
    const kept = tileRoom(['row A', '  rack r u=4 grid=A1', '    node n', '  rack s u=4 front_grid=A3', '    node n'], 'room H layout=tiles tile_start=top-right');
    const n = kept.byKey.get('D/H/A/r/n');
    eq([n.attrsEff.grid, n.attrsEff.layout, n.attrsEff.tile_start, kept.byKey.get('D/H/A/s/n').attrsEff.front_grid], [undefined, undefined, undefined, undefined],
       'a rack’s tile, grid= or front_grid=, and its room’s layout, do not reach what is in it');
    eq([kept.byKey.get('D/H/A/r').attrs.grid, kept.byKey.get('D/H/A/s').attrs.front_grid], ['A1', 'A3'], 'and stay on the rack, for the inspector');
  }

  // Asked for where it means nothing, each is reported, and nothing else.
  {
    const odd = parseLayout(['dc D', '  room H layout=grid', '    rack a grid=A1',
      '  room K tile_start=top-left', '  row L layout=tiles', '    rack b'].join('\n'));
    eq(odd.warnings, [
      'line 2: "H": layout=grid is not a layout this viewer knows -- layout=tiles stands the racks of a room at their floor tiles, and layout=rows draws it as its file lists it; ignored',
      'line 4: "K": tile_start= says where tile A1 is in a room with layout=tiles, and this line has none -- ignored',
      'line 5: "L": layout=tiles is for a room line, or a line with room lines beneath it, and this row has none beneath it -- ignored',
    ], 'layout= other than tiles, layout=tiles off a room line, and tile_start= without it are each reported');
    eq(odd.byKey.get('D/H').tiles, undefined, 'and none of them makes a tile room');
    eq(parseLayout('dc D\n  room H LAYOUT=Tiles\n    rack a grid=A1').warnings, [], 'layout=tiles in any case');
  }

  // A file without layout=tiles draws exactly as before, tile values or not:
  // the values are notes until the room line asks for them.
  {
    const plainText = ['dc D', '  room H', '    row A', '      rack r[1..3] u=42', '        node n', '    row B', '      rack s[1..2] u=42'];
    const tagged = plainText.map((l) => (/rack /.test(l) ? `${l} grid=Q{i}` : l));
    const before = parseLayout(plainText.join('\n'));
    const after = parseLayout(tagged.join('\n'));
    eq(after.warnings, [], 'tile values with no layout=tiles are not reported');
    layout(before.root);
    layout(after.root);
    eq(after.all.map((el) => el.box), before.all.map((el) => el.box), 'and change no box anywhere');
  }

  // As fast as plain rows: a hall of 26 rows by 160 tiles holding 2,000
  // racks, against the same racks in plain rows.
  {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const tiled = ['dc D', '  room H layout=tiles'];
    const plain = ['dc D', '  room H'];
    let made = 0;
    for (let r = 0; r < 26 && made < 2000; r++) {
      tiled.push(`    row ${letters[r]}`);
      plain.push(`    row ${letters[r]}`);
      for (let c = 1; c <= 160 && made < 2000; c++) {
        if ((r * 7 + c * 3) % 13 < 4) continue;   // about a third of the tiles left empty
        tiled.push(`      rack ${letters[r]}${c} u=42 grid=${letters[r]}${c}`);
        plain.push(`      rack ${letters[r]}${c} u=42`);
        made++;
      }
    }
    const big = parseLayout(tiled.join('\n'));
    const flat = parseLayout(plain.join('\n'));
    eq([big.warnings, big.byKey.get('D/H').tiles.racks.length], [[], 2000], '2,000 racks, each on a tile');
    const time = (model) => {
      const runs = [];
      for (let i = 0; i < 7; i++) {
        const t0 = performance.now();
        layout(model.root);
        runs.push(performance.now() - t0);
      }
      return runs.sort((x, y) => x - y)[3];
    };
    const tiledMs = time(big);
    const plainMs = time(flat);
    console.log(`  floor tiles: 2,000 racks in a 26 x 160 hall lay out in ${tiledMs.toFixed(1)} ms; in plain rows ${plainMs.toFixed(1)} ms`);
    ok(tiledMs < plainMs * 4 + 20, `a tile room lays out in a time comparable to plain rows  (${tiledMs.toFixed(1)} ms against ${plainMs.toFixed(1)} ms)`);
    const g = big.byKey.get('D/H').tileView.grid;
    eq([g.rows, g.cols], [Math.max(...[...new Set(big.byKey.get('D/H').tiles.racks.map((x) => x.tile.row))]), 160], 'and its grid is every row and tile its racks use');
  }

  // A tile says where a rack is, so the details part (DV-015) may not set
  // one, as it may not set u= or at=; and dccompact keeps every tile value
  // on its rack's own line, wherever a serial beside it goes.
  {
    const withDetails = tileRoom(['rack r u=42 grid=A1', 'rack s u=42 grid=A2',
      '#~detail D/H/s grid=A9 serial=SN2', '#~detail D/H tile_start=top-right', '#~detail D/H/r front_grid=A9']);
    eq(withDetails.warnings, [
      'line 5: #~detail D/H/s: grid= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
      'line 6: #~detail D/H: tile_start= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
      'line 7: #~detail D/H/r: front_grid= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
    ], 'a details line setting a tile, grid= or front_grid=, or where tile A1 is, is reported');
    eq([withDetails.byKey.get('D/H/s').tile, withDetails.byKey.get('D/H/s').attrs.serial, withDetails.byKey.get('D/H').tiles.start],
       [{ row: 1, col: 2 }, 'SN2', 'top-left'], 'and the rack stands where its own line says; the rest of the details still apply');
    const hallText = ['dc D', '  room H layout=tiles tile_start=bottom-left', '    row A',
      ...[1, 2, 3, 4].map((n) => `      rack a${n} u=42 serial=SN${n} grid=A${n * 2}`)].join('\n');
    const compacted = compactLayout(hallText);
    const short = compacted.text;
    eq(sameDrawing(short, hallText), null, 'dccompact on a tile hall draws the same');
    eq([compacted.report.reverted, compacted.report.left.map((l) => l.why)], [[], [2, 4, 6].map((n) => `the next rack line differs from it in grid= (A${n}, A${n + 2}), which the viewer reads`)],
       'and says the tile is why its lines stay apart, rather than trying a rewrite and undoing it');
    ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/grid=|tile_|layout=/.test(l)),
       'and moves no tile value, layout= or tile_start= into the details part');
    eq(parseLayout(short).byKey.get('D/H').tiles.racks.map((r) => `${r.id}:${r.tile.col}`), ['a1:2', 'a2:4', 'a3:6', 'a4:8'],
       'so every rack still stands on its tile');
  }

  // The editor offers the keys, and the values the parser takes: the
  // parser's own list of corners.
  {
    const offer = (text) => (suggestionsFor(text, text.length) || { options: [] }).options.map((o) => o.text);
    const doc = 'dc D\n  room H ';
    ok(['layout=', 'tile_start='].every((k) => offer(doc).includes(k)), 'the editor offers layout= and tile_start= on a room line');
    eq(offer(`${doc}layout=`), ['layout=tiles', 'layout=rows'], 'and layout=tiles, and layout=rows to turn off one from above');
    eq(offer(`${doc}tile_start=`), TILE_STARTS.map((s) => `tile_start=${s}`), 'and every corner tile_start= takes, and only those');
    ok(['grid=', 'front_grid='].every((k) => offer('dc D\n  room H layout=tiles\n    rack r ').includes(k)),
       'and grid= and front_grid= on a rack line');
    ok(!offer('dc D\n  room H layout=tiles\n    rack r tile_').some((t) => /^tile_(row|col)=/.test(t)),
       'and never tile_row= or tile_col=, which are no longer read (DV-040)');
  }

  // The example floor plan loads clean, and the shorter file dccompact
  // writes for it draws the same.
  {
    const text = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
    const ex = parseLayout(text);
    eq(ex.warnings, [], 'examples/tiles.dc loads with no warnings');
    const hall = ex.byKey.get('B42/HC42');
    ok(hall.tiles && hall.tiles.racks.length === ex.all.filter((el) => el.kind === 'rack').length, 'every rack in it stands on a tile');
    layout(ex.root);
    eq([hall.tileView.grid.rows, hall.tileView.grid.cols], [7, 11], 'rows O to U and tiles 149 to 159: the hall is as big as its outline, and S is an empty row');
    const ab = (name) => ex.all.find((el) => el.id === name).box;
    eq([ab('AI_HC_42_R154_73').x - ab('AI_HC_42_P150_56').x, ab('AI_HC_42_R154_73').y - ab('AI_HC_42_P150_56').y],
       [4 * hall.tileView.grid.colPitch, 2 * hall.tileView.grid.rowPitch], 'R154 stands four tiles across from P150, two rows down');
    eq(sameDrawing(compactLayout(text).text, text), null, 'the shorter file dccompact writes for it draws the same');
    // Cables join the racks where they now stand: every ToR's uplinks leave
    // from its own side, on its tile, and so do every server's.
    const cache = routeOf(ex);
    const touches = (net, el) => {
      const b = el.box;
      return segsOf(cache, net).some((sg) => [[sg.x0, sg.y0], [sg.x1, sg.y1]].some(([x, y]) =>
        (Math.abs(x - b.x) < 1e-6 || Math.abs(x - (b.x + b.w)) < 1e-6) && y >= b.y && y <= b.y + b.h));
    };
    const tors = ex.all.filter((el) => el.attrs.role === 'tor');
    const servers = ex.all.filter((el) => el.attrs.role === 'server');
    eq([tors.length, tors.filter((el) => touches('uplink', el)).length], [21, 21], 'every ToR’s uplinks start at its side, where its rack stands');
    eq(servers.filter((el) => touches('data', el)).length, 84, 'and every server’s cable at its own');
  }
}

// ------------------------------------------------- a tile as one value (DV-020)
// grid=R154: the letters at the front are the row of tiles, the number after
// them the tile along it. front_grid= is another name for it (DV-040), and
// tile_row= and tile_col=, the two written apart, are no longer read.
{
  const tileRoom = (lines, room = 'room H layout=tiles') => {
    const m = parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
    layout(m.root);
    return m;
  };
  const boxes = (m) => m.all.map((el) => el.box && [el.box.x, el.box.y, el.box.w, el.box.h]);
  const tileOf = (m, key = 'D/H/r') => m.byKey.get(key).tile;

  eq(['R154', 'r154', 'AA12', 'zz3', 'R-154', 'R_154', ' R154 '].map(tileGrid),
     [['R', '154'], ['r', '154'], ['AA', '12'], ['zz', '3'], ['R', '154'], ['R', '154'], ['R', '154']].map(([row, col]) => ({ row, col })),
     'grid= splits into its row letters and its tile number');
  eq(['154', 'R', 'R15A', 'R--154', 'R 154', '', undefined].map(tileGrid), [null, null, null, null, null, null, null],
     'and anything that is not letters then a number does not split');

  // The same hall, written with grid= and with front_grid=, draws the same,
  // every rack on the tile 2.x put it on when its line said
  // tile_row=C tile_col=2 (recorded from main at 2.4.0).
  const twoWays = (rows) => rows.map(([id, row, col]) => [`rack ${id} u=42 front_grid=${row}${col}`, `rack ${id} u=42 grid=${row}${col}`]);
  const racks = twoWays([['c2', 'C', 2], ['a3', 'A', 3], ['a1', 'A', 1], ['aa7', 'AA', 7], ['zz9', 'zz', 9]]);
  const front = tileRoom(['row A', ...racks.map(([f]) => `  ${f}`)]);
  const grid = tileRoom(['row A', ...racks.map(([, g]) => `  ${g}`)]);
  eq([grid.warnings, front.warnings], [[], []], 'a tile room written with grid=, or with front_grid=, parses clean');
  eq(['c2', 'a3', 'a1', 'aa7', 'zz9'].map((id) => grid.byKey.get(`D/H/A/${id}`).tile),
     [{ row: 3, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 1 }, { row: 27, col: 7 }, { row: 52, col: 9 }],
     'each rack on the tile tile_row= and tile_col= gave it before 3.0.0');
  eq(boxes(front), boxes(grid), 'and front_grid= draws exactly as grid= does');
  eq(['R-154', 'R_154', 'r154'].map((g) => tileOf(tileRoom([`rack r u=42 grid=${g}`]))), [1, 2, 3].map(() => ({ row: 18, col: 154 })),
     'grid=R-154, grid=R_154 and grid=r154 are all tile R154');

  // What it cannot read is reported once, and the rack drawn beside the grid.
  const bad = (g) => {
    const m = tileRoom([`rack r u=42 grid=${g}`]);
    return [m.warnings, tileOf(m)];
  };
  const notTile = (g) => `line 3: rack "r": grid=${g} is not a floor tile -- write its row letters and then its tile number, such as grid=R154 -- drawn beside the grid`;
  for (const g of ['154', 'R', 'R15A']) eq(bad(g), [[notTile(g)], undefined], `grid=${g} is reported, and the rack has no tile`);
  eq(bad('AB12'), [['line 3: rack "r": grid=AB12: its row AB is not a row of tiles -- write one letter, or one letter repeated (A to Z, then AA to ZZ, AAA ...) -- drawn beside the grid'], undefined],
     'grid=AB12: AB is not a row of tiles');
  eq(bad('R0'), [['line 3: rack "r": grid=R0: its tile 0 is outside 1..10000 -- drawn beside the grid'], undefined], 'grid=R0 is out of range');
  eq(bad(`R${TILE_COL_MAX + 1}`)[1], undefined, 'and so is a tile past the highest');
  eq(bad(`${'A'.repeat(TILE_ROW_LETTERS + 1)}1`)[0], [`line 3: rack "r": grid=${'A'.repeat(TILE_ROW_LETTERS + 1)}1: its row ${'A'.repeat(TILE_ROW_LETTERS + 1)} is more than ${TILE_ROW_LETTERS} letters -- drawn beside the grid`],
     'and a row of more letters than a row may have');
  eq(tileRoom(['rack r u=42 grid=R154', 'rack r2 u=42 grid=R15A']).byKey.get('D/H').tileView.items.map((el) => el.id), ['r', 'r2'],
     'a rack it cannot place is drawn beside the grid, after the ones on tiles');

  // grid= and front_grid= on one line (DV-040): one setting, so silent when
  // they name one tile; when they do not, reported once, and grid= is used.
  eq(tileRoom(['rack r u=42 grid=R154 front_grid=R154']).warnings, [], 'grid= and front_grid= naming one tile say nothing');
  eq(tileRoom(['rack r u=42 grid=r154 front_grid=R-0154']).warnings, [], 'in another case, with a dash or a leading zero too');
  const differs = tileRoom(['rack r u=42 grid=R154 front_grid=T150']);
  eq([differs.warnings, tileOf(differs)], [['line 3: rack "r": grid=R154 and front_grid=T150 name different tiles -- they are one setting, and grid= is used'], { row: 18, col: 154 }],
     'naming different tiles: reported once, and the rack stands at grid=\'s R154');
  const badGrid = tileRoom(['rack r u=42 grid=R15A front_grid=R7']);
  eq([badGrid.warnings, tileOf(badGrid)], [[
    'line 3: rack "r": grid=R15A and front_grid=R7 name different tiles -- they are one setting, and grid= is used',
    'line 3: rack "r": grid=R15A is not a floor tile -- write its row letters and then its tile number, such as grid=R154 -- drawn beside the grid',
  ], undefined], 'an unreadable grid= beside front_grid=: both said, and the rack is drawn beside the grid');
  // Every warning about the tile names the key the line wrote.
  const frontBad = (g) => tileRoom([`rack r u=42 front_grid=${g}`]).warnings;
  eq([frontBad('R15A'), frontBad('AB12'), frontBad('R0')], [
    ['line 3: rack "r": front_grid=R15A is not a floor tile -- write its row letters and then its tile number, such as front_grid=R154 -- drawn beside the grid'],
    ['line 3: rack "r": front_grid=AB12: its row AB is not a row of tiles -- write one letter, or one letter repeated (A to Z, then AA to ZZ, AAA ...) -- drawn beside the grid'],
    ['line 3: rack "r": front_grid=R0: its tile 0 is outside 1..10000 -- drawn beside the grid'],
  ], 'front_grid= that cannot be read is reported naming front_grid=');
  eq(tileRoom(['row R front_grid=R1', '  rack r u=42 grid=R2', 'row S grid=S1 front_grid=S1', '  rack s u=42 grid=S2']).warnings, [
    'line 3: "R": front_grid= stands a rack, or a device outside any rack, at its tile, and this is a row -- ignored; it goes on the line of each rack or device in it',
    'line 5: "S": grid= and front_grid= stand a rack, or a device outside any rack, at its tile, and this is a row -- ignored; they go on the line of each rack or device in it',
  ], 'front_grid= on a row is reported as grid= is, naming it');
  const moved = tileRoom(['row R shift=east', '  rack r u=42 front_grid=R154 footprint=2x2 facing=south anchor=back-right', '  rack s u=42 grid=R160 footprint=2x2 facing=south anchor=back-right']);
  eq([moved.warnings, ['r', 's'].map((id) => [moved.byKey.get(`D/H/R/${id}`).tile, moved.byKey.get(`D/H/R/${id}`).cover])],
     [[], [[{ row: 19, col: 154 }, { r0: 18, c0: 154, r1: 19, c1: 155 }], [{ row: 19, col: 160 }, { r0: 18, c0: 160, r1: 19, c1: 161 }]]],
     'with shift= and anchor=, front_grid= moves and turns as grid= does');

  // tile_row= and tile_col= are no longer read (DV-040): each line in a tile
  // room that gives either is told so once, with the grid= to write where it
  // gives both, and they place nothing.
  const told = tileRoom(['rack r u=42 tile_row=R tile_col=154', 'rack s u=42 grid=S154 tile_row=S tile_col=154', 'rack t u=42 tile_row=T',
    'rack v u=42 tile_col=5 tile_row=V', 'rack w u=42 tile_row=AB tile_col=3', 'row X tile_row=X', '  rack x u=42 grid=X1',
    'tray PT perimeter=1 tile_row=A tile_col=1', 'rack y u=42 grid=Y1', '  node n tile_col=3', 'node crah tile_row=Z tile_col=2']);
  eq(told.warnings, [
    'line 3: rack "r": tile_row=R and tile_col=154 are no longer read (3.0.0): write grid=R154 in their place -- ignored, so it is drawn beside the grid',
    'line 4: rack "s": tile_row=S and tile_col=154 are no longer read (3.0.0): grid=S154 places it -- ignored, and they can go',
    'line 5: rack "t": tile_row=T is no longer read (3.0.0): write its tile as one value, as grid=R154 -- ignored, so it is drawn beside the grid',
    'line 6: rack "v": tile_row=V and tile_col=5 are no longer read (3.0.0): write grid=V5 in their place -- ignored, so it is drawn beside the grid',
    'line 7: rack "w": tile_row=AB and tile_col=3 are no longer read (3.0.0): write grid=AB3 in their place -- ignored, so it is drawn beside the grid',
    'line 8: row "X": tile_row=X is no longer read (3.0.0): a tile is written as one value, grid=R154, on the line of the rack or device that stands on it -- ignored',
    'line 10: tray "PT": tile_row=A and tile_col=1 are no longer read (3.0.0): a tile is written as one value, grid=R154, on the line of the rack or device that stands on it -- ignored',
    'line 12: node "n": tile_col=3 is no longer read (3.0.0): a tile is written as one value, grid=R154, on the line of the rack or device that stands on it -- ignored',
    'line 13: node "crah": tile_row=Z and tile_col=2 are no longer read (3.0.0): write grid=Z2 in their place -- ignored, so it is drawn beside the grid',
  ], 'each line that gives either is told once, naming the grid= to write where it gives both; a row, a tray and a node in a rack once too');
  eq(['r', 's', 't', 'v', 'w', 'crah'].map((id) => tileOf(told, `D/H/${id}`)), [undefined, { row: 19, col: 154 }, undefined, undefined, undefined, undefined],
     'and they place nothing: only the rack with grid= stands on a tile');
  eq(told.byKey.get('D/H/r').attrs.tile_row, 'R', 'kept as an ordinary value, for the inspector');
  const asDetail = tileRoom(['rack r u=42 grid=A1', '#~detail D/H/r tile_row=B tile_col=2 serial=SN1', '#~detail D/H tile_col=4']);
  eq([asDetail.warnings, tileOf(asDetail), asDetail.byKey.get('D/H/r').attrs.serial], [[
    'line 4: #~detail D/H/r: tile_row= and tile_col= are no longer read (3.0.0), and a tile is written as one value, grid=R154, on the element’s own line -- ignored',
    'line 5: #~detail D/H: tile_col= is no longer read (3.0.0), and a tile is written as one value, grid=R154, on the element’s own line -- ignored',
  ], { row: 1, col: 1 }, 'SN1'], 'on a details line, told once and left out; the rest of the details still apply');
  const rowsRoom = parseLayout(['dc D', '  room H', '    row A tile_row=A', '      rack r u=42 tile_row=A tile_col=1'].join('\n'));
  eq(rowsRoom.warnings, [], 'in a room drawn as rows nothing is said: tile values are notes there');
  const converted = 'rack r u=42 tile_row=R tile_col=154 status=active'.replace(/tile_row=([A-Za-z]+) tile_col=([^ ]+)/g, 'grid=$1$2');
  eq([converted, tileOf(tileRoom([converted]))], ['rack r u=42 grid=R154 status=active', { row: 18, col: 154 }], 'the README\'s one-line conversion gives the grid= that stands it on R154');

  // One rack per tile, across the two names.
  const twice = tileRoom(['rack r u=42 front_grid=R154', 'rack s u=42 grid=R154']);
  eq(twice.warnings, ['line 4: rack "s" is on tile R154 in room "H" (layout=tiles), and rack "r" (line 3) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "s" is drawn beside the grid'],
     'a rack by grid= on a tile already taken is reported');

  // Racks only, and only in a tile room.
  eq(tileRoom(['row R grid=R1', '  rack r u=42 grid=R1']).warnings,
     ['line 3: "R": grid= stands a rack, or a device outside any rack, at its tile, and this is a row -- ignored; it goes on the line of each rack or device in it'], 'grid= on a row is reported');
  const outside = parseLayout(['dc D', '  room H', '    rack r u=42 grid=R154', '    rack s u=42'].join('\n'));
  const plain = parseLayout(['dc D', '  room H', '    rack r u=42', '    rack s u=42'].join('\n'));
  layout(outside.root);
  layout(plain.root);
  eq([outside.warnings, outside.byKey.get('D/H/r').tile, boxes(outside)], [[], undefined, boxes(plain)],
     'outside a tile room, grid= places nothing and says nothing');
  eq(outside.byKey.get('D/H/r').attrs.grid, 'R154', 'and is kept as a note for the inspector');

  // It is the rack's own: not inherited, not from a details line, kept on
  // its line by dccompact.
  const inherit = parseLayout(['dc D', '  room H layout=tiles', '    row R grid=R1', '      rack r u=42'].join('\n'));
  eq(inherit.byKey.get('D/H/R/r').attrsEff.grid, undefined, 'grid= is not inherited');
  const detail = tileRoom(['rack r u=42 grid=R1', 'rack s u=42 grid=R2', '#~detail D/H/s grid=R9 serial=SN2']);
  eq(detail.warnings, ['line 5: #~detail D/H/s: grid= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored'],
     'a details line setting grid= is reported');
  eq([tileOf(detail, 'D/H/s'), detail.byKey.get('D/H/s').attrs.serial], [{ row: 18, col: 2 }, 'SN2'], 'and the rack stands where its own line says');
  const hallText = ['dc D', '  room H layout=tiles', '    row A',
    ...[1, 2, 3, 4].map((n) => `      rack a${n} u=42 serial=SN${n} grid=A${n * 2}`)].join('\n');
  const short = compactLayout(hallText).text;
  eq(sameDrawing(short, hallText), null, 'dccompact on a hall written with grid= draws the same');
  ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\bgrid=/.test(l)), 'and moves no grid= into the details part');
  ok(STANDARD_KEYS.has('grid'), 'grid is a key dccompact keeps on the line');

  // The editor offers it on a rack line, and the Syntax panel shows it.
  const offer = (text) => (suggestionsFor(text, text.length) || { options: [] }).options.map((o) => o.text);
  ok(offer('dc D\n  room H layout=tiles\n    rack r ').includes('grid='), 'the editor offers grid= on a rack line');
  ok(referenceSnippets().some((s) => /\bgrid=R154\b/.test(s)), 'and the Syntax panel shows it');
}

// ------------------------------------------------------- the plan view (DV-021)
// layout(root, isVisible, { plan: true }) draws every layout=tiles room from
// above: the tiles square, each rack the square of its tile with nothing laid
// out in it, rows still boxed around their racks. Everything else, and the
// whole of the front view, is laid out as it always was.
{
  const tileRoom = (lines, room = 'room H layout=tiles') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const boxOf = (m, key) => ({ ...m.byKey.get(key).box });
  const allBoxes = (m) => JSON.stringify(m.all.map((el) => [el.key, el.box]));
  const plan = (m) => layout(m.root, undefined, { plan: true });

  const m = tileRoom([
    'rack c2 u=42 grid=C2',
    'rack a3 u=42 grid=A3',
    'rack a1 u=42 grid=A1',
    '  node tor at=42 role=tor',
  ]);
  layout(m.root);
  const front = allBoxes(m);
  const frontRoom = boxOf(m, 'D/H');
  const tor = m.byKey.get('D/H/a1/tor');
  eq(drawnAs(tor).key, 'D/H/a1/tor', 'from the front, a device in a rack is drawn as itself');

  plan(m);
  const hall = m.byKey.get('D/H');
  const { grid } = hall.tileView;
  const [a1, a3, c2] = ['D/H/a1', 'D/H/a3', 'D/H/c2'].map((k) => boxOf(m, k));
  eq([grid.plan, grid.colPitch, grid.rowPitch], [true, RACK_W + 2, RACK_W + 2], 'from above the tiles are square');
  eq([a1, a3, c2].map((b) => [b.w, b.h]), [[RACK_W, RACK_W], [RACK_W, RACK_W], [RACK_W, RACK_W]], 'and each rack is the square of its tile');
  eq(['D/H/a1', 'D/H/a3', 'D/H/c2'].map((k) => [m.byKey.get(k).footprint, m.byKey.get(k).shown.length]), [[true, 0], [true, 0], [true, 0]],
     'with nothing laid out in it: a rack from above is one block');
  eq([a3.x - a1.x, a3.y - a1.y, c2.x - a1.x, c2.y - a1.y], [2 * grid.colPitch, 0, grid.colPitch, 2 * grid.rowPitch],
     'every rack on its tile: A2 is a gap, and row B an empty line one tile deep');
  eq(drawnAs(tor).key, 'D/H/a1', 'a device in a rack seen from above is drawn as its rack');
  const planRoom = boxOf(m, 'D/H');
  ok(planRoom.h * 3 < frontRoom.h && Math.abs(planRoom.w - frontRoom.w) < frontRoom.w / 5,
     `the room is about as wide as from the front and a fraction as tall  (${planRoom.w} x ${planRoom.h}, from the front ${frontRoom.w} x ${frontRoom.h})`);
  ok(a1.x > planRoom.x && a1.y > planRoom.y && c2.y + c2.h < planRoom.y + planRoom.h && a3.x + a3.w < planRoom.x + planRoom.w,
     'every rack is inside its room');

  layout(m.root);
  eq(allBoxes(m), front, 'turned back to the front, every element is where it was before');
  eq(m.all.filter((el) => el.footprint).length, 0, 'and no rack is drawn as a block any more');

  // tile_start= turns the plan the way it turns the front view.
  const corner = (start, asPlan) => {
    const c = tileRoom(['rack a1 u=42 grid=A1', 'rack b2 u=42 grid=B2'], `room H layout=tiles tile_start=${start}`);
    if (asPlan) plan(c); else layout(c.root);
    const p = boxOf(c, 'D/H/a1');
    const q = boxOf(c, 'D/H/b2');
    return { right: p.x > q.x, below: p.y > q.y };
  };
  eq(TILE_STARTS.map((st) => corner(st, true)), TILE_STARTS.map((st) => corner(st, false)), 'every tile_start= corner is the same corner from above');

  // Rows keep their frames around their racks; a closed row still covers
  // its racks' tiles and moves nothing else.
  const rows = tileRoom([
    'row P', '  rack p1 u=42 grid=P1', '  rack p3 u=42 grid=P3',
    'row Q', '  rack q2 u=42 grid=R2',
  ]);
  plan(rows);
  const rb = (k) => boxOf(rows, `D/H/${k}`);
  const [p1, p3] = [rb('P/p1'), rb('P/p3')];
  const frame = { x: p1.x - 9, y: p1.y - 15 - 9, w: p3.x + RACK_W + 9 - (p1.x - 9), h: 15 + 9 + RACK_W + 9 };
  eq(rb('P'), frame, 'a row is boxed around its racks, its band above them');
  ok(rb('Q').y + 15 <= rb('Q/q2').y && rb('Q').y >= p1.y + RACK_W, 'and a row two lines down has its band in the aisle between');
  const q2 = rb('Q/q2');
  rows.byKey.get('D/H/P').collapsed = true;
  plan(rows);
  eq([rb('P'), rb('Q/q2')], [frame, q2], 'closed, a row covers the tiles its racks stand on, and nothing else moves');
  rows.byKey.get('D/H/P').collapsed = false;

  // The grid's numbers stand above the first line's band, not on it.
  {
    const draw = new Renderer({ getContext: () => null }, { ...viewOf(rows), activeOverlays: [], dimUnmatched: false });
    const rects = [];
    const printed = [];
    const sink = new Proxy({}, {
      get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : () => {}),
      set: (t, k, v) => { t[k] = v; return true; },
    });
    sink.rect = (...r) => rects.push(r);
    sink.fillText = (text, x, y) => printed.push([text, y]);
    draw.ctx = sink;
    draw.camera.scale = 2;
    draw.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
    draw.stats = { drawn: 0 };
    plan(rows);
    const room = rows.byKey.get('D/H');
    draw.drawTiles(room, room.tileView);
    const numbers = printed.filter(([text]) => /^\d+$/.test(text));
    eq(numbers.map(([text]) => text), ['1', '2', '3'], 'the tile numbers run along the top');
    ok(numbers.every(([, y]) => y < rb('P').y), 'above the band of the first line’s row');
    eq(rects.length, room.tileView.grid.rows * room.tileView.grid.cols, 'and every tile of the floor is outlined, empty or not');
    rects.length = 0;
    layout(rows.root);
    draw.drawTiles(room, room.tileView);
    eq(rects.length, 0, 'from the front the floor is not drawn');

    // A rack from above is drawn as one block: what is in it is not drawn.
    const calls = [];
    const own = draw.drawElement.bind(draw);
    draw.drawElement = (el, frameOnly) => { calls.push(el.id); return own(el, frameOnly); };
    layout(m.root);
    draw.state = { ...viewOf(m), activeOverlays: [], dimUnmatched: false };
    draw.drawElement(m.root);
    ok(calls.includes('tor'), 'from the front the ToR in rack a1 is drawn');
    calls.length = 0;
    const painted = [];
    const ownPaint = draw.paintSlices.bind(draw);
    draw.paintSlices = (el, ...rest) => { painted.push([el.id, rest[rest.length - 1]]); return ownPaint(el, ...rest); };
    plan(m);
    draw.drawElement(m.root);
    ok(calls.includes('a1') && !calls.includes('tor'), 'from above only its rack is');
    ok(['a1', 'a3', 'c2'].every((id) => painted.some(([p, leaf]) => p === id && leaf === true)),
       'each rack painted whole with its readings, as a closed rack is');
  }

  // What has no tile is still drawn beside the grid, its racks as squares.
  {
    const none = tileRoom(['row A', '  rack [1..2] u=42', 'rack r u=42 grid=A1', 'rack loose u=42']);
    plan(none);
    const nb = (k) => boxOf(none, `D/H/${k}`);
    ok(nb('A').x > nb('r').x + RACK_W && nb('loose').x > nb('r').x + RACK_W, 'beside the grid');
    eq([nb('A/1'), nb('A/2'), nb('loose')].map((b) => [b.w, b.h]), [[RACK_W, RACK_W], [RACK_W, RACK_W], [RACK_W, RACK_W]],
       'and a rack there is a square too, in a row or not');
    eq(nb('A/1').y, nb('A/2').y, 'a row of them still one line');
  }

  // A layout with no tile room lays out the same either way, and so does a
  // room beside a tile room.
  {
    const small = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
    layout(small.root);
    const before = allBoxes(small);
    plan(small);
    eq(allBoxes(small), before, 'examples/small.dc, which has no tile room, is the same from above');
    const two = parseLayout(['dc D', '  room T layout=tiles', '    rack t u=42 grid=A1', '  room F', '    row A', '      rack f u=42', '        node n'].join('\n'));
    layout(two.root);
    const f = boxOf(two, 'D/F/A/f');
    plan(two);
    eq([boxOf(two, 'D/F/A/f').w, boxOf(two, 'D/F/A/f').h], [f.w, f.h], 'a rack in a room without layout=tiles keeps its front');
    eq(drawnAs(two.byKey.get('D/F/A/f/n')).key, 'D/F/A/f/n', 'and what is in it is drawn');
  }

  // The example hall from above: every rack a square on its tile, and every
  // ToR's uplinks leave from its rack's square.
  {
    const ex = parseLayout(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
    plan(ex);
    const racks = ex.all.filter((el) => el.kind === 'rack');
    // Its two spine racks are a tile across and deeper than one (DV-022):
    // spine 1 1070 mm, its row's footprint, and spine 2 two tiles, its own
    // (DV-033). Both face south from their tile in row R, their front left,
    // and run back into row Q, so their backs are level, on Q's top edge.
    const round = (v) => Math.round(v * 1000) / 1000;
    const deep = racks.filter((r) => r.span);
    eq(deep.map((r) => r.id), ['AI_HC_42_R157_68', 'AI_HC_42_R158_69'], 'examples/tiles.dc: the spine racks have a footprint');
    eq(racks.filter((r) => !r.span && r.footprint && r.box.w === RACK_W && r.box.h === RACK_W).length, racks.length - 2,
       'examples/tiles.dc: every other rack a square');
    eq(deep.map((r) => [r.footprint, r.box.w, round(r.box.h)]), [[true, RACK_W, round((1070 / 600) * PLAN_PITCH - 2)], [true, RACK_W, 2 * PLAN_PITCH - 2]],
       'and each spine a tile across, spine 1 1070 mm deep and spine 2 two tiles');
    const ab = (name) => ex.all.find((el) => el.id === name).box;
    const [s1, s2, q155] = ['AI_HC_42_R157_68', 'AI_HC_42_R158_69', 'AI_HC_42_Q155_67'].map(ab);
    eq([round(s1.y), round(s1.y + s1.h) < round(s2.y + s2.h)], [round(s2.y), true],
       'spine 1\'s back is level with spine 2\'s, on the top edge of row Q, and what it leaves of tile R157 is at its front');
    eq(round(s1.y), round(q155.y), 'which is where row Q\'s racks start');
    const g = ex.byKey.get('B42/HC42').tileView.grid;
    eq([ab('AI_HC_42_R154_73').x - ab('AI_HC_42_P150_56').x, ab('AI_HC_42_R154_73').y - ab('AI_HC_42_P150_56').y],
       [4 * g.colPitch, 2 * g.rowPitch], 'R154 four tiles across from P150 and two rows down, as from the front');
    const cache = routeOf(ex);
    const touches = (net, el) => {
      const b = el.box;
      return segsOf(cache, net).some((sg) => [[sg.x0, sg.y0], [sg.x1, sg.y1]].some(([x, y]) =>
        (Math.abs(x - b.x) < 1e-6 || Math.abs(x - (b.x + b.w)) < 1e-6) && y >= b.y && y <= b.y + b.h));
    };
    const torRacks = ex.all.filter((el) => el.attrs.role === 'tor').map((el) => el.parent);
    eq([torRacks.length, torRacks.filter((r) => touches('uplink', r)).length], [21, 21], 'every rack’s uplinks leave from its square');
  }
}

// ----------------------------------------------------- tiling turned off (DV-039)
// layout(root, isVisible, { tiles: false }) lays every layout=tiles room out
// in rows, as the same text with layout=tiles taken out would be: every shown
// element's box where that file puts it, no tile marks (tileView) and no
// cable tray's band. The file and what the parser made of it are not changed,
// so tiles: true -- the default -- draws the tiles again exactly as before,
// and the plan view, which draws only tile rooms, has nothing to draw.
{
  const strip = (text) => text.replace(/[ \t]+layout=tiles\b/gi, '');
  // Every shown element, in drawing order: its box, and whether it carries
  // tile marks or a tray's band. What is hidden or closed away is not drawn.
  const drawn = (m) => {
    const out = [];
    const walk = (el) => {
      out.push([el.key, el.box && [el.box.x, el.box.y, el.box.w, el.box.h], !!el.tileView, !!el.band]);
      for (const child of el.shown || []) walk(child);
    };
    walk(m.root);
    return JSON.stringify(out);
  };
  const hall = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
  const lines = (...l) => l.join('\n');
  const cases = [
    ['examples/tiles.dc', hall],
    ['examples/labels.dc', readFileSync(join(root, 'examples/labels.dc'), 'utf8')],
    ['tiles.dc with racks filtered out', hall, (el) => !/R15[46]/.test(el.id)],
    ['tiles.dc with a row closed', hall, undefined, (m) => { m.all.find((el) => el.kind === 'row').collapsed = true; }],
    ['layout=tiles on the dc line, inherited by both rooms', lines(
      'dc D layout=tiles',
      '  room A',
      '    row R',
      '      rack a1 u=42 grid=A1',
      '      rack a3 u=42 grid=A3',
      '    rack lone u=42',
      '  room B',
      '    rack b1 u=42 grid=B2',
      '    crah c1 u=40 grid=C1',
      '    tray T perimeter=1 width=300mm')],
    ['a tile room in a tile room, with spread= and cell=', lines(
      'dc D',
      '  room A layout=tiles extent=A1:D6',
      '    row R spread=yes',
      '      rack a1 u=42 grid=A1',
      '      rack a3 u=42 grid=A3 cell=2',
      '    room inner layout=tiles',
      '      rack z u=42 grid=A1',
      '  room plain spread=yes',
      '    row S',
      '      rack s1 u=42')],
    ['spread=yes from the dc line, into a tile room', lines(
      'dc D spread=yes',
      '  room A layout=tiles',
      '    row R',
      '      rack a1 u=42 grid=A1',
      '    row Q',
      '      rack q1 u=42 grid=C4',
      '      rack q2 u=42')],
    ['spread=yes widening a tile room alone on its line, once it is in rows', lines(
      'dc D spread=yes cols=1',
      '  room A layout=tiles',
      '    rack a1 u=42 grid=A1',
      '  room W',
      '    row R',
      '      rack w1 u=42',
      '      rack w2 u=42',
      '      rack w3 u=42',
      '      rack w4 u=42',
      '      rack w5 u=42')],
    ['a tile room with nothing on its floor yet', lines('dc D', '  room A layout=tiles extent=A1:C3', '  room B', '    rack b u=42')],
  ];
  for (const [name, text, isVisible, prep] of cases) {
    const read = (t) => {
      const m = parseLayout(t);
      if (prep) prep(m);
      return m;
    };
    const m = read(text);
    const rows = read(strip(text));
    const warnings = JSON.stringify(m.warnings);
    const rooms = m.all.filter((el) => el.tiles).map((el) => el.key);
    ok(rooms.length > 0 && !rows.all.some((el) => el.tiles), `${name}: a tile room, and none once layout=tiles is taken out`);
    layout(m.root, isVisible);
    const tiled = drawn(m);
    layout(m.root, isVisible, { tiles: true });
    eq(drawn(m), tiled, `${name}: tiles: true is the default -- nothing moves`);
    // From above and then from the front first, so what a tiled layout leaves
    // on an element (a tray's band, a rack's footprint) is there to be cleared.
    layout(m.root, isVisible, { plan: true });
    layout(m.root, isVisible, { tiles: false });
    layout(rows.root, isVisible);
    eq(drawn(m), drawn(rows), `${name}: tiles: false lays it out as the file with layout=tiles taken out`);
    ok(drawn(m) !== tiled, `${name}: which is not how it is drawn on its tiles`);
    ok(!m.all.some((el) => el.tileView || el.band || el.footprint), `${name}: no tile marks, tray band or rack drawn from above is left`);
    layout(m.root, isVisible, { plan: true, tiles: false });
    eq(drawn(m), drawn(rows), `${name}: and with plan: true too -- with tiling off there is nothing to draw from above`);
    layout(m.root, isVisible);
    eq(drawn(m), tiled, `${name}: turned on again, every element is back where it was on its tiles`);
    eq([JSON.stringify(m.warnings), m.all.filter((el) => el.tiles).map((el) => el.key)], [warnings, rooms],
       `${name}: and the file never changed: the same warnings, the same tile rooms`);
  }

  // A room that is not a tile room is laid out the same either way: its size,
  // and where everything in it is inside it.
  const mixed = parseLayout(lines(
    'dc D',
    '  room T layout=tiles',
    '    rack t1 u=42 grid=A1',
    '    rack t9 u=42 grid=D9',
    '  room P cols=2',
    '    row R',
    '      rack p1 u=42',
    '      rack p2 u=24',
    '    row S',
    '      rack p3 u=42'));
  const inside = (m) => {
    const p = m.byKey.get('D/P').box;
    return JSON.stringify(m.all.filter((el) => el.key.startsWith('D/P')).map((el) => [el.key, el.box.x - p.x, el.box.y - p.y, el.box.w, el.box.h]));
  };
  layout(mixed.root);
  const plain = inside(mixed);
  const tileW = mixed.byKey.get('D/T').box.w;
  layout(mixed.root, undefined, { tiles: false });
  eq(inside(mixed), plain, 'a room that is not a tile room lays out the same with tiling off');
  ok(mixed.byKey.get('D/T').box.w < tileW, `while the tile room beside it closes up its empty tiles  (${mixed.byKey.get('D/T').box.w} < ${tileW})`);

  // examples/tiles.dc, as the viewer's own test shows it: R154 and R156 have
  // an empty tile, R155, between them, and none in rows; its cable trays are
  // drawn from above as bands, and in rows as a box each, in the room.
  const ex = parseLayout(hall);
  const [r154, r156] = ['AI_HC_42_R154_73', 'AI_HC_42_R156_74'].map((id) => ex.all.find((el) => el.id === id));
  layout(ex.root);
  const pitch = r156.box.x - r154.box.x;
  ok(pitch > 2 * r154.box.w, `on its tiles, R156 is two tiles along from R154  (${pitch})`);
  layout(ex.root, undefined, { plan: true });
  const trays = ex.all.filter((el) => el.tray);
  ok(trays.length > 0 && trays.every((el) => el.band), `from above, its ${trays.length} cable trays are bands round the walls`);
  layout(ex.root, undefined, { tiles: false });
  const [p150, p151] = ['AI_HC_42_P150_56', 'AI_HC_42_P151_57'].map((id) => ex.all.find((el) => el.id === id).box);
  ok(r156.box.x - r154.box.x === p151.x - p150.x && r154.box.y === r156.box.y,
     `in rows, R156 stands right beside R154, a rack's step along as P151 is from P150  (${r156.box.x - r154.box.x}, ${p151.x - p150.x})`);
  ok(trays.every((el) => !el.band && el.box && drawnAs(el) === el), 'and each tray is a box of its own, drawn and outlined as one');
}

// ---------------------------------- every room tiled, and packing (DV-048)
// parseLayout(text, { tiles: 'all' }) reads every room as a tile room: as if
// every room line, and every line with room lines beneath it, said
// layout=tiles. Every element is then where that file puts it, front and
// plan, whatever it was written with. layout(..., { pack: true }) stands
// each rack a tile room would draw beside the grid on free tiles inside the
// room instead, as el.packed, leaving the file's own reading alone.
{
  const lines = (...l) => l.join('\n');
  // Every line that can say layout= saying layout=tiles: what tiling every room means.
  const sayTiles = (text) => {
    const rows = text.split('\n');
    const indent = (l) => l.length - l.trimStart().length;
    return rows.map((l, i) => {
      const t = l.trim();
      if (!t || t.startsWith('#')) return l;
      let above = false;
      for (let j = i + 1; j < rows.length && (!rows[j].trim() || indent(rows[j]) > indent(l)); j++) {
        if (/^room\b/.test(rows[j].trim())) above = true;
      }
      if (!/^room\b/.test(t) && !above) return l;
      const bare = l.replace(/\s+layout=\S+/g, '');
      const [head, ...rest] = bare.trim().split(/\s+/);
      return `${' '.repeat(indent(l))}${[head, rest[0], 'layout=tiles', ...rest.slice(1)].filter((w) => w !== undefined).join(' ')}`;
    }).join('\n');
  };
  const drawn = (m) => {
    const out = [];
    const walk = (el) => {
      out.push([el.key, el.box && [el.box.x, el.box.y, el.box.w, el.box.h], !!el.tileView]);
      for (const child of el.shown || []) walk(child);
    };
    walk(m.root);
    return JSON.stringify(out);
  };
  const placed = (m) => JSON.stringify(m.all.filter((el) => el.tile).map((el) => [el.key, el.tile, el.cover, el.spot]));
  const cases = [
    ['racks on tiles, one with no grid=', lines(
      'dc D',
      '  room H',
      '    row A',
      '      rack r1 u=42 grid=A1',
      '      rack r2 u=42',
      '      rack r3 u=42 grid=A3')],
    ['footprint=, facing=, anchor= and flush=', lines(
      'dc D',
      '  room H extent=A1..F12',
      '    row A facing=south footprint=1x2 flush=right',
      '      rack a1 u=42 grid=B1',
      '      rack a2 u=42 grid=B2 anchor=back-right',
      '    row C facing=north footprint=800x1200mm',
      '      rack c1 u=42 grid=D1',
      '      rack c2 u=42 grid=D3 flush=magnetic',
      '    rack lone u=42 grid=F6 facing=east footprint=1x2',
      '    crah k1 u=40 grid=F10 footprint=2x1')],
    ['a floor: extent=, outline=, columns=, doors= and nogo=, and tile_start= and tile= on the dc line', lines(
      'dc D tile_start=bottom-right tile=24in',
      '  room H extent=A1..H20 outline=A1..H10,A11..D20 columns=C5 doors=A1..A2 nogo=H9..H10',
      '    row A',
      '      rack a1 u=42 grid=B3',
      '      rack a2 u=42 grid=B4',
      '    tray T perimeter=1 width=300mm')],
    ['a room that says layout=rows, under a building that says it too', lines(
      'dc D',
      '  building B layout=rows tile_start=bottom-left',
      '    room R1 layout=rows',
      '      rack x u=42 grid=C2',
      '    room R2',
      '      rack y u=42 grid=A1',
      '      rack z u=42 grid=A1')],
  ];
  for (const [name, text] of cases) {
    const forced = parseLayout(text, { tiles: 'all' });
    const said = parseLayout(sayTiles(text));
    const file = parseLayout(text);
    ok(forced.all.filter((el) => el.kind === 'room').every((el) => el.tiles), `${name}: every room is a tile room`);
    eq(placed(forced), placed(said), `${name}: every rack and device stands where the file with layout=tiles written in puts it`);
    for (const plan of [false, true]) {
      layout(forced.root, undefined, { plan });
      layout(said.root, undefined, { plan });
      eq(drawn(forced), drawn(said), `${name}: and is drawn there, ${plan ? 'from above' : 'from the front'}`);
    }
    ok(forced.tilesForced, `${name}: which reads the file otherwise than it is`);
    eq(JSON.stringify(file.all.filter((el) => el.tiles).map((el) => el.key)), JSON.stringify(parseLayout(text).all.filter((el) => el.tiles).map((el) => el.key)),
       `${name}: the default reading is the file's, as before`);
  }
  // The rows room says what it is to the inspector: tiled by the switch, not by a line.
  const rowsRoom = parseLayout(cases[3][1], { tiles: 'all' }).byKey.get('D/B/R1').tiles;
  eq([rowsRoom.forced, rowsRoom.from, rowsRoom.start], [true, null, 'bottom-left'],
     'a room tiled by the switch is marked so, names no line as making it one, and takes tile_start= from the line above it');
  const mixed = parseLayout(lines('dc D', '  room T layout=tiles', '    rack t1 u=42 grid=A1', '  room P', '    rack p1 u=42 grid=B2'), { tiles: 'all' });
  eq([mixed.byKey.get('D/T').tiles.forced, mixed.byKey.get('D/P').tiles.forced], [false, true], 'a room the file tiles is not marked as forced');

  // Where every room is tiled already, tiling every room reads the file as it
  // is: the same model, warnings and all, and no second reading is needed.
  for (const f of ['examples/tiles.dc', 'examples/labels.dc', 'examples/gallery/hyperscale/hall.dc', 'examples/gallery/colocation/floor.dc']) {
    const text = readFileSync(join(root, f), 'utf8');
    const a = parseLayout(text, { tiles: 'all' });
    const b = parseLayout(text);
    ok(!a.tilesForced, `${f}: every room tiled already, so tiling every room changes nothing`);
    eq([JSON.stringify(a.warnings), placed(a)], [JSON.stringify(b.warnings), placed(b)], `${f}: the same warnings, and every rack where it was`);
  }
  const small = readFileSync(join(root, 'examples/small.dc'), 'utf8');
  ok(parseLayout(small, { tiles: 'all' }).tilesForced, 'examples/small.dc, with rooms it does not tile, is read otherwise');
  // tile_start= on a line above the rooms is read only when tiling it changes something.
  ok(parseLayout(lines('dc D tile_start=bottom-left', '  room T layout=tiles', '    rack t1 u=42 grid=A1'), { tiles: 'all' }).tilesForced,
     'a tile_start= the file does not read, on a line above tile rooms, is read otherwise');
  ok(!parseLayout(lines('dc D layout=tiles tile_start=bottom-left', '  room T', '    rack t1 u=42 grid=A1'), { tiles: 'all' }).tilesForced,
     'and one it reads is not');
  // A file with no room line has nothing to tile.
  const roomless = parseLayout(lines('dc D', '  row R', '    rack a u=42 grid=A1'), { tiles: 'all' });
  ok(!roomless.all.some((el) => el.tiles) && !roomless.tilesForced, 'a layout with no room line has no room to tile');

  // ------------------------------------------------------------- packing
  const probe = lines(
    'dc D',
    '  room H layout=tiles extent=A1..C6',
    '    row A',
    '      rack r1 u=42 grid=A1',
    '      rack r2 u=42',
    '      rack r3 u=42 grid=A3',
    '    row B',
    '      rack r4 u=42');
  const at = (m, id) => {
    const el = m.all.find((e) => e.id === id);
    const t = el.packed ? el.packed.tile : el.tile;
    return t ? `${tileRowLetters(t.row)}${t.col}` : 'beside';
  };
  const ids = (m) => m.all.filter((el) => el.kind === 'rack').map((el) => el.id);
  const where = (m) => ids(m).map((id) => `${id} ${at(m, id)}`);
  const m = parseLayout(probe);
  const warnings = JSON.stringify(m.warnings);
  layout(m.root);
  eq(where(m), ['r1 A1', 'r2 beside', 'r3 A3', 'r4 beside'], 'pack off: the racks with no tile are drawn beside the grid, as before');
  ok(!!m.byKey.get('D/H').tileView.side, 'in the block right of the tiles');
  const off = drawn(m);
  layout(m.root, undefined, { pack: false });
  eq(drawn(m), off, 'pack: false is the default');
  layout(m.root, undefined, { pack: true });
  eq(where(m), ['r1 A1', 'r2 A2', 'r3 A3', 'r4 C1'],
     'pack on: r2, listed between A1 and A3, fills the gap at A2; row B, with no tile, takes a line of its own inside the extent, an aisle from row A');
  eq(m.byKey.get('D/H').tileView.side, null, 'and nothing is left beside the grid');
  const r2 = m.all.find((el) => el.id === 'r2');
  eq([r2.tile, r2.cover, r2.spot], [undefined, undefined, undefined], 'the file’s reading is untouched: r2 still has no tile of its own');
  eq(JSON.stringify(m.warnings), warnings, 'nor are its warnings');
  // Packed, a rack is drawn exactly as one the file stands on that tile is.
  const given = parseLayout(probe.replace('rack r2 u=42', 'rack r2 u=42 grid=A2').replace('rack r4 u=42', 'rack r4 u=42 grid=C1'));
  for (const plan of [false, true]) {
    layout(m.root, undefined, { pack: true, plan });
    layout(given.root, undefined, { plan });
    eq(drawn(m), drawn(given), `packed, r2 and r4 are drawn as if their lines said grid=A2 and grid=C1, ${plan ? 'from above' : 'from the front'}`);
  }
  layout(m.root, undefined, { pack: true, plan: true });
  const fromAbove = where(m);
  layout(m.root, undefined, { pack: true });
  eq(where(m), fromAbove, 'packing puts each rack on the same tile from the front and from above');
  const once = drawn(m);
  layout(m.root, undefined, { pack: true });
  eq(drawn(m), once, 'laid out again, it packs the same');
  layout(m.root);
  eq([drawn(m), m.all.some((el) => el.packed)], [off, false], 'pack off again: as before, with no packing left on any rack');
  // Hidden, closed or open, nothing else moves: packing is over every rack, shown or not.
  layout(m.root, undefined, { pack: true });
  const boxOf = (mm, id) => JSON.stringify(mm.all.find((el) => el.id === id).box);
  const before = ['r1', 'r3', 'r4'].map((id) => boxOf(m, id));
  layout(m.root, (el) => el.id !== 'r2', { pack: true });
  eq(['r1', 'r3', 'r4'].map((id) => boxOf(m, id)), before, 'filtering r2 out moves no other rack');
  eq(at(m, 'r4'), 'C1', 'and r4 keeps its tile');
  m.byKey.get('D/H/A').collapsed = true;
  layout(m.root, undefined, { pack: true });
  eq(boxOf(m, 'r4'), before[2], 'closing row A moves nothing in row B');
  m.byKey.get('D/H/A').collapsed = false;

  // The rules: never on what the file stands on a tile, never on a column, a
  // door or a tile kept clear, never off the floor; whole tiles, no overlap,
  // each footprint honoured; what fits nowhere stays beside the grid.
  const roomOf = (el) => { let p = el.parent; while (p && !p.tiles) p = p.parent; return p; };
  const check = (mm, name) => {
    let fine = true;
    for (const room of mm.all.filter((el) => el.tiles)) fine = checkRoom(mm, room, name) && fine;
    ok(fine, `${name}: every packed rack on whole free tiles of the floor, none overlapping, each footprint honoured`);
  };
  const checkRoom = (mm, room, name) => {
    const floor = room.tiles.floor;
    const tilesOf = (c) => { const out = []; for (let r = c.r0; r <= c.r1; r++) for (let k = c.c0; k <= c.c1; k++) out.push([r, k]); return out; };
    const inside = (a, [r, c]) => r >= a.r0 && r <= a.r1 && c >= a.c0 && c <= a.c1;
    const seen = new Map();
    for (const el of [...room.tiles.racks, ...room.tiles.devices]) for (const t of tilesOf(el.cover)) seen.set(t.join(), el.id);
    let fine = true;
    for (const el of mm.all.filter((e) => e.packed && roomOf(e) === room)) {
      const { cover } = el.packed;
      const want = el.span ? [el.span.rows, el.span.cols] : [1, 1];
      if (cover.r1 - cover.r0 + 1 !== want[0] || cover.c1 - cover.c0 + 1 !== want[1]) { fine = false; ok(false, `${name}: ${el.id} covers its footprint`); }
      for (const t of tilesOf(cover)) {
        const why = seen.has(t.join()) ? `on ${seen.get(t.join())}`
          : floor && floor.shape && !floor.shape.some((a) => inside(a, t)) ? 'off the floor'
            : floor && [...floor.columns, ...floor.doors, ...floor.nogo].some((a) => inside(a, t)) ? 'on a column, door or tile kept clear' : null;
        if (why) { fine = false; ok(false, `${name}: ${el.id} stands ${why} at ${tileRowLetters(t[0])}${t[1]}`); }
        seen.set(t.join(), el.id);
      }
    }
    return fine;
  };
  const floor = parseLayout(lines(
    'dc D',
    '  room H layout=tiles outline=A1..D8,E1..F4 columns=C3 doors=A8 nogo=A6..A7',
    '    crah k1 u=40 grid=D8',
    '    row A facing=south',
    '      rack a1 u=42 grid=A1',
    '      rack a2 u=42',
    '      rack a3 u=42',
    '      rack a4 u=42 grid=A4',
    '      rack a5 u=42',
    '      rack a6 u=42',
    '      rack a7 u=42',
    '      rack a8 u=42',
    '    row C facing=north footprint=1x2',
    '      rack c1 u=42',
    '      rack c2 u=42',
    '      rack c3 u=42',
    '    rack taken u=42 grid=A1',
    '    rack off u=42 grid=A1 shift=north:3'));
  layout(floor.root, undefined, { pack: true });
  check(floor, 'a floor with an outline, a column, a door, tiles kept clear and a device');
  eq(where(floor).slice(0, 8), ['a1 A1', 'a2 A2', 'a3 A3', 'a4 A4', 'a5 A5', 'a6 F1', 'a7 F2', 'a8 F3'],
     'row A fills its gaps along its line; with the rest of it kept clear and a door, it goes on along a new line, F, an aisle from the CRAH on D');
  eq(where(floor).slice(8, 11).map((s) => s.split(' ')[1] !== 'beside'), [true, true, true],
     'row C, with no line left that has an aisle either side, takes the first free tiles there are');
  ok(!floor.byKey.get('D/H').tileView.side, 'and every rack found a place');
  for (const plan of [true, false]) {
    layout(floor.root, undefined, { pack: true, plan });
    check(floor, `the same, ${plan ? 'from above' : 'from the front'}`);
  }
  const full = parseLayout(lines(
    'dc D',
    '  room H layout=tiles extent=A1..A3',
    '    row A',
    '      rack r1 u=42 grid=A1',
    '      rack r2 u=42',
    '      rack r3 u=42 grid=A3',
    '      rack r4 u=42',
    '    rack r5 u=42 grid=A1'));
  layout(full.root, undefined, { pack: true });
  eq(where(full), ['r1 A1', 'r2 A2', 'r3 A3', 'r4 beside', 'r5 beside'],
     'in a full room, what finds no free tile stays beside the grid, the second rack on a taken tile among them');
  ok(!!full.byKey.get('D/H').tileView.side, 'under "no tile"');
  check(full, 'a full room');
  const second = parseLayout(lines('dc D', '  room H layout=tiles extent=A1..B4', '    rack r1 u=42 grid=A1', '    rack r2 u=42 grid=A1'));
  layout(second.root, undefined, { pack: true });
  eq(where(second), ['r1 A1', 'r2 A2'], 'a second rack on a taken tile is packed: in a room two lines deep, with no line an aisle from A, on the first free tile');
  const roomy = parseLayout(lines('dc D', '  room H layout=tiles extent=A1..E4', '    rack r1 u=42 grid=A1', '    rack r2 u=42 grid=A1'));
  layout(roomy.root, undefined, { pack: true });
  eq(where(roomy), ['r1 A1', 'r2 C1'], 'and in a deeper one on a new line, an aisle after the last');

  // With every room tiled, a file with no grid= at all is packed a row to a
  // line, an empty line between each, from tile A1 -- a room with no walls
  // grows to hold them.
  const bare = parseLayout(lines(
    'dc D',
    '  room H',
    '    row A',
    '      rack a1 u=42',
    '      rack a2 u=42',
    '    row B',
    '      rack b1 u=42',
    '      rack b2 u=42',
    '      rack b3 u=42',
    '    rack lone u=42',
    '  room G',
    '    row X',
    '      rack x1 u=42'), { tiles: 'all' });
  layout(bare.root, undefined, { pack: true });
  eq(where(bare), ['a1 A1', 'a2 A2', 'b1 C1', 'b2 C2', 'b3 C3', 'lone E1', 'x1 A1'], 'every row a line of tiles, an aisle between each');
  check(bare, 'a file with no grid=');
  layout(bare.root, undefined, { pack: true, plan: true });
  eq(bare.byKey.get('D/H').tileView.grid.rows, 5, 'from above, five lines of tiles: three rows and the two aisles between');

  // A cable tray round the walls (DV-032) of a room with no walls runs round
  // the room as it is drawn: with pack on, round the racks pack stood in it
  // too. Its run, as the inspector gives it, is the ring that is drawn, and
  // as long as the same racks given those tiles in the file make it, from
  // above and from the front. The file's own reading is unchanged.
  const trayed = lines(
    'dc D',
    '  room H layout=tiles',
    '    tray T perimeter=1',
    '    row A',
    '      rack r1 u=42 grid=A1',
    '      rack r2 u=42',
    '      rack r3 u=42 grid=A3',
    '    row B',
    '      rack r4 u=42',
    '      rack r5 u=42');
  const trayGiven = trayed.replace('rack r2 u=42', 'rack r2 u=42 grid=A2')
    .replace('rack r4 u=42', 'rack r4 u=42 grid=C1').replace('rack r5 u=42', 'rack r5 u=42 grid=C2');
  const runOf = (text, opts) => {
    const tm = parseLayout(text);
    layout(tm.root, undefined, opts);
    const tray = tm.all.find((el) => el.id === 'T');
    const packedHere = packedIn(tm.byKey.get('D/H'));
    return [packedHere.map((el) => el.id), trayRun(tray, packedHere), tray.band ? tray.band.tiles : null, tm.warnings.length];
  };
  eq(runOf(trayed, { plan: true }), [[], { tiles: 2, mm: 1200 }, 2, 3], 'pack off: the tray runs round A1 to A3, the racks the file stands on tiles');
  eq(runOf(trayed, { plan: true, pack: true }), [['r2', 'r4', 'r5'], { tiles: 8, mm: 4800 }, 8, 3],
     'pack on: round A1 to C3, with r2 on A2 and row B on C1 and C2 -- the run the inspector gives is the 8 tiles of the ring drawn');
  eq(runOf(trayGiven, { plan: true }), [[], { tiles: 8, mm: 4800 }, 8, 0], 'as long as the file giving them those tiles makes it');
  eq(runOf(trayed, { pack: true }).slice(0, 3), [['r2', 'r4', 'r5'], { tiles: 8, mm: 4800 }, null], 'and the same from the front, where the tray is not drawn');
  eq(trayRun(parseLayout(trayed).all.find((el) => el.id === 'T')), { tiles: 2, mm: 1200 }, 'read from the file alone, as Export plan and dcplan do: the racks it stands on tiles');
  // A room whose only racks are packed has a grid only with pack on, and the
  // tray round it then: its run is the ring drawn. The file's warning that
  // it is not drawn stays, as every warning does.
  const bareTray = lines('dc D', '  room H layout=tiles', '    tray T perimeter=1', '    row A', '      rack a1 u=42', '      rack a2 u=42',
    '    row B', '      rack b1 u=42', '      rack b2 u=42');
  eq(runOf(bareTray, { plan: true }).slice(1), [null, null, 5], 'nothing on a tile, pack off: no grid, no tray, no run');
  eq(runOf(bareTray, { plan: true, pack: true }).slice(1), [{ tiles: 6, mm: 3600 }, 6, 5], 'pack on: the tray round A1 to C2, and its run the 6 tiles drawn');
  // A room with walls is the same size either way, and so is its tray.
  const walled = trayed.replace('room H layout=tiles', 'room H layout=tiles extent=A1..E6');
  eq(runOf(walled, { plan: true, pack: true }).slice(1, 3), runOf(walled, { plan: true }).slice(1, 3), 'a room with walls: the same ring, pack or not');
  eq(packedIn(parseLayout(trayed).byKey.get('D/H')), [], 'and packedIn of a room never laid out with pack on is empty');

  // Speed: packing a big tile room is a pass over its racks, not its tiles squared.
  const big = ['dc D', '  room H layout=tiles extent=A1..Z120'];
  for (let r = 0; r < 12; r++) {
    big.push(`    row R${r}`);
    for (let c = 1; c <= 100; c++) big.push(`      rack r${r}_${c} u=42${c % 3 ? ` grid=${tileRowLetters(2 * r + 1)}${c}` : ''}`);
  }
  const bm = parseLayout(big.join('\n'));
  const t0 = performance.now();
  layout(bm.root, undefined, { pack: true });
  const ms = performance.now() - t0;
  eq(bm.all.filter((el) => el.packed).length, 12 * 33, 'a hall of 1,200 racks, a third with no tile: every one packed');
  ok(ms < 1500, `and laid out, packing them, in ${ms.toFixed(0)} ms`);
  check(bm, 'the big hall');
}

// ------------------------------------------ tile size and footprints (DV-022)
// tile= on a layout=tiles room line is how big its floor tiles really are,
// and footprint= on a rack how much of the floor it covers: in tiles, or in
// real units rounded up to whole tiles. From above a rack covers every tile
// of its footprint and is drawn as big as it is, and a room with tile= has a
// scale bar under it; from the front nothing moves.
{
  const tileRoom = (lines, room = 'room H layout=tiles') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const plan = (m) => layout(m.root, undefined, { plan: true });
  const boxOf = (m, key) => ({ ...m.byKey.get(key).box });
  const spanOf = (m, key) => m.byKey.get(key).span || null;
  const allBoxes = (m) => JSON.stringify(m.all.map((el) => [el.key, el.box]));
  const round = (v) => (v === null ? null : Math.round(v * 1000) / 1000);

  // A length is a number and its unit; a footprint two numbers, in tiles or
  // with a unit, a unit on one side counting for both.
  eq(['600mm', '60cm', '0.6m', '24in', '2ft', '600 MM', ' 1.5m ', '.5m'].map((v) => round(readLength(v))),
     [600, 600, 600, 609.6, 609.6, 600, 1500, 500], 'tile sizes in mm, cm, m, in and ft');
  eq(['600', 'mm', '6O0mm', '600yd', '', '1e3mm', '-600mm', '600 m m', undefined].map(readLength),
     [null, null, null, null, null, null, null, null, null], 'and nothing without a unit it knows');
  const fp = (v) => { const f = readFootprint(v); return f && [round(f.w), round(f.d), f.mm]; };
  eq(['1x2', '2×1', '3*4', '1X2', ' 2 x 2 '].map(fp), [[1, 2, false], [2, 1, false], [3, 4, false], [1, 2, false], [2, 2, false]],
     'a footprint in tiles: across, then deep');
  eq(['600x1200mm', '600mmx1200mm', '600mmx1200', '60x120cm', '0.6x1.2m', '24x48in', '2x4ft', '600 mm x 1200 mm', '24inx1200mm'].map(fp),
     [[600, 1200, true], [600, 1200, true], [600, 1200, true], [600, 1200, true], [600, 1200, true], [609.6, 1219.2, true],
      [609.6, 1219.2, true], [600, 1200, true], [609.6, 1200, true]], 'and in real units, in mm');
  eq(['big', '1x', 'x2', '1x2x3', '600x1200yd', '1,2', '', '1xx2', '1x2 tiles'].map(fp), [null, null, null, null, null, null, null, null, null],
     'and nothing else');
  eq([[1200, 600], [609.6, 600], [800, 600], [600, 609.6], [100, 600], [631, 600], [1800, 600], [1830, 600]].map(([mm, t]) => tilesCovered(mm, t)),
     [2, 1, 2, 1, 1, 2, 3, 3], 'a real size covers whole tiles, the last 5% of a tile let off');

  // tile= on a tile room's line.
  const sized = (v) => tileRoom(['rack a grid=A1'], `room H layout=tiles tile=${v}`);
  const sizeOf = (m) => { const t = m.byKey.get('D/H').tiles; return [round(t.mm), t.size && t.size.text, t.size && t.size.imperial]; };
  eq(['600mm', '60cm', '0.6m', '24in', '2ft', '500MM'].map((v) => sizeOf(sized(v))),
     [[600, '600 mm', false], [600, '60 cm', false], [600, '0.6 m', false], [609.6, '24 in', true], [609.6, '2 ft', true], [500, '500 mm', false]],
     'tile= gives the room its tile, as written');
  ok(['600mm', '24in'].every((v) => !sized(v).warnings.length), 'and parses clean');
  eq(sizeOf(tileRoom(['rack a grid=A1'])), [TILE_MM, null, null], 'with none, a tile is 600 mm and the room has no size of its own');
  eq(['600', '5m', '50mm', 'R154'].map((v) => sized(v).warnings),
     [['line 2: "H": tile=600 is not a length -- write it with its unit, as tile=600mm, 60cm, 0.6m, 24in or 2ft -- ignored'],
      ['line 2: "H": tile=5m is outside 100mm..3m -- ignored'],
      ['line 2: "H": tile=50mm is outside 100mm..3m -- ignored'],
      ['line 2: "H": tile=R154 is not a length -- write it with its unit, as tile=600mm, 60cm, 0.6m, 24in or 2ft -- ignored']],
     'a tile= that is not a length, or is out of range, is reported');
  eq(sizeOf(sized('5m')), [TILE_MM, null, null], 'and ignored');
  const elsewhere = parseLayout(['dc D', '  room H tile=600mm', '    rack r u=42 tile=600mm', '  room T layout=tiles',
    '    row R tile=0.6m', '      rack s u=42 grid=A1 tile=R154', '      rack t u=42 grid=A2 tile=24in'].join('\n'));
  eq(elsewhere.warnings, [
    'line 2: "H": tile= is the size of the floor tiles in a room with layout=tiles, and this line has none -- ignored',
    'line 5: "R": tile=0.6m is the size of the floor tiles, and goes on the line of room "T" (layout=tiles) -- ignored here',
    'line 7: "t": tile=24in is the size of the floor tiles, and goes on the line of room "T" (layout=tiles) -- ignored here',
  ], 'tile= on a room without layout=tiles, and a length in tile= inside a tile room, are reported');
  eq([elsewhere.byKey.get('D/H/r').attrs.tile, elsewhere.byKey.get('D/T/R/s').attrs.tile], ['600mm', 'R154'],
     'tile= anywhere else is the note it always was: on a rack outside a tile room, and tile=R154 on one inside');
  eq(elsewhere.byKey.get('D/T').tiles.size, null, 'and a row inside the room does not size its tiles');

  // footprint= on a rack.
  const feet = tileRoom(['rack a grid=A1 footprint=1x2', 'rack b grid=A3 footprint=600x1200mm', 'rack c grid=A5 footprint=800x1200mm',
    'rack d grid=A8 footprint=24x48in', 'rack e grid=A10 footprint=3x1', 'rack f grid=A13'], 'room H layout=tiles');
  eq(feet.warnings, [], 'racks with footprints in every form parse clean');
  const sp = (s) => s && [s.cols, s.rows, round(s.w), round(s.d)];
  eq(['a', 'b', 'c', 'd', 'e', 'f'].map((k) => sp(spanOf(feet, `D/H/${k}`))),
     [[1, 2, 1, 2], [1, 2, 1, 2], [2, 2, 1.333, 2], [1, 2, 1, 2], [3, 1, 3, 1], null],
     'each covers whole tiles, its real size held to them; with none, a rack has no span and covers one tile');
  const inches = tileRoom(['rack a grid=A1 footprint=24x48in', 'rack b grid=A3 footprint=600x1200mm'], 'room H layout=tiles tile=24in');
  eq(['a', 'b'].map((k) => sp(spanOf(inches, `D/H/${k}`))), [[1, 2, 1, 2], [1, 2, 0.984, 1.969]],
     'a real size counts against the room\'s own tile: 600 x 1200 mm on 24-inch tiles is one by two');

  const badFeet = tileRoom([
    'rack a grid=A1 footprint=big', 'rack b grid=A2 footprint=1x0.1', 'rack c grid=A3 footprint=0x2',
    `rack d grid=A4 footprint=1x${FOOTPRINT_TILES + 1}`, 'rack e grid=A5 footprint=60x1200mm', 'rack f grid=A6 footprint=600x40m',
    `rack g grid=A${TILE_COL_MAX} footprint=2x1`, 'rack h grid=ZZZZZZZZZZ1 footprint=1x2', 'row R footprint=1x2', '  rack r grid=B1',
    'rack loose footprint=2x2',
  ]);
  eq(badFeet.warnings, [
    'line 3: rack "a": footprint=big is not a footprint -- write it in tiles wide and deep, as footprint=1x2 or 2.25x1, or in real units, as footprint=600x1200mm (mm, cm, m, in or ft) -- ignored, so it covers one tile',
    'line 4: rack "b": footprint=1x0.1 is less than 100mm one way, on tiles of 600 mm -- ignored, so it covers one tile',
    'line 5: rack "c": footprint=0x2 is less than 100mm one way, on tiles of 600 mm -- ignored, so it covers one tile',
    'line 6: rack "d": footprint=1x51 covers more than 50 tiles one way -- ignored, so it covers one tile',
    'line 7: rack "e": footprint=60x1200mm is less than 100mm one way -- ignored, so it covers one tile',
    'line 8: rack "f": footprint=600x40m covers more than 50 tiles one way, on tiles of 600 mm -- ignored, so it covers one tile',
    'line 9: rack "g": footprint=2x1 from tile A10000 runs past the last tile (ZZZZZZZZZZ, 10000) -- ignored, so it covers one tile',
    'line 10: rack "h": footprint=1x2 from tile ZZZZZZZZZZ1 runs past the last tile (ZZZZZZZZZZ, 10000) -- ignored, so it covers one tile',
    'line 13: rack "loose" in room "H" (layout=tiles) has no grid= -- drawn beside the grid',
  ], 'each footprint= that cannot be used is reported on its line');
  eq(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((k) => [spanOf(badFeet, `D/H/${k}`), !!badFeet.byKey.get(`D/H/${k}`).tile]),
     ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(() => [null, true]), 'and ignored: each rack still stands on its tile, covering that one');
  eq(sp(spanOf(badFeet, 'D/H/loose')), [2, 2, 2, 2], 'a rack with no tile keeps its footprint, to be drawn beside the grid at it');

  // Part of a tile (DV-040): a count of tiles is a length of that many
  // tiles, with the 5% a real size is let off and the least it may be, in
  // the room's own tile=.
  const parts = (room) => tileRoom(['rack a grid=A1 footprint=2.25x1', 'rack b grid=A5 footprint=2.04x1', 'rack c grid=A8 footprint=0.5x1',
    'rack d grid=A10 footprint=1x0.16', `rack e grid=A12 footprint=1x${FOOTPRINT_TILES}.02`, `rack f grid=A14 footprint=1x${FOOTPRINT_TILES}.5`,
    'rack g grid=A16 footprint=1.05x1', 'rack h grid=A18 footprint=1.06x1'], room);
  const six = parts('room H layout=tiles');
  eq(six.warnings, [
    'line 6: rack "d": footprint=1x0.16 is less than 100mm one way, on tiles of 600 mm -- ignored, so it covers one tile',
    `line 8: rack "f": footprint=1x${FOOTPRINT_TILES}.5 covers more than ${FOOTPRINT_TILES} tiles one way -- ignored, so it covers one tile`,
  ], 'part tiles parse; under 100 mm (0.16 of a 600 mm tile is 96 mm) or covering more than 50 tiles is reported');
  eq(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((k) => sp(spanOf(six, `D/H/${k}`))),
     [[3, 1, 2.25, 1], [2, 1, 2, 1], [1, 1, 0.5, 1], null, [1, FOOTPRINT_TILES, 1, FOOTPRINT_TILES], null, [1, 1, 1, 1], [2, 1, 1.06, 1]],
     '2.25 covers three tiles and is drawn 2.25 wide; 2.04 and 1.05 are let off to two and one; 0.5 covers one, drawn half; 50.02 is 50');
  const metre = parts('room H layout=tiles tile=1m');
  eq([metre.warnings.length, sp(spanOf(metre, 'D/H/d'))], [1, [1, 1, 1, 0.16]], 'on 1 m tiles, 0.16 of a tile is 160 mm, and is read');
  const twin = (f) => {
    const m = parseLayout(['dc D', '  room H layout=tiles tile=600mm', `    rack a grid=A1 footprint=${f}`].join('\n'));
    layout(m.root, undefined, { plan: true });
    const a = m.byKey.get('D/H/a');
    return [a.span.cols, a.span.rows, round(a.span.w), round(a.span.d), a.cover, a.box];
  };
  eq(twin('2.25x1'), twin('1350x600mm'), 'footprint=2.25x1 on 600 mm tiles covers and is drawn from above exactly as footprint=1350x600mm');
  eq(sp(spanOf(badFeet, 'D/H/R/r')), [1, 2, 1, 2], 'and footprint= on a row is its racks\' (DV-033), not a misplaced value');
  const outside = parseLayout(['dc D', '  room H', '    rack r u=42 footprint=nonsense', '    rack s u=42 footprint=1x2'].join('\n'));
  eq([outside.warnings, spanOf(outside, 'D/H/r'), spanOf(outside, 'D/H/s'), outside.byKey.get('D/H/s').attrs.footprint],
     [[], null, null, '1x2'], 'outside a tile room footprint= is a note, unread, as a tile is');

  // Not inherited as an attribute is -- a rack takes a footprint= from the
  // nearest line above it that says one (DV-033), but nothing shows it as its
  // own -- not from a details line, and from a model line if it says.
  const kept = parseLayout(['dc D', '  room H layout=tiles tile=600mm', '    row R footprint=1x2', '      rack r u=42 grid=A1',
    '      rack s u=42 grid=A3 footprint=1x2', '#~detail D/H/R/r footprint=2x2 serial=SN1', '#~detail D/H tile=24in'].join('\n'));
  eq([kept.byKey.get('D/H/R').attrsEff.tile, kept.byKey.get('D/H/R/r').attrsEff.tile, kept.byKey.get('D/H/R/r').attrsEff.footprint,
    kept.byKey.get('D/H/R/s').attrsInherit.footprint], [undefined, undefined, undefined, undefined],
     'neither tile= nor footprint= is inherited');
  eq(kept.warnings.filter((w) => /#~detail/.test(w)), [
    'line 6: #~detail D/H/R/r: footprint= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
    'line 7: #~detail D/H: tile= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
  ], 'a details line setting either is reported');
  eq([sp(spanOf(kept, 'D/H/R/r')), kept.byKey.get('D/H/R/r').spanFrom.key, kept.byKey.get('D/H/R/r').attrs.serial, kept.byKey.get('D/H').tiles.size.text],
     [[1, 2, 1, 2], 'D/H/R', 'SN1', '600 mm'], 'and the rack takes its row\'s footprint, not its details line\'s, and the room its own tile=');
  ok(['tile', 'footprint'].every((k) => DETAIL_REFUSED.has(k) && STANDARD_KEYS.has(k)), 'both are keys a details line may not set, and dccompact keeps on the line');
  const modelled = parseLayout(['model deep-rack footprint=1x2', 'dc D', '  room H layout=tiles', '    rack r u=42 grid=A1 model=deep-rack'].join('\n'));
  eq([modelled.warnings, sp(spanOf(modelled, 'D/H/r'))], [[], [1, 2, 1, 2]], 'a model line can give a rack model its footprint');

  // Racks may share a tile only where they fit (DV-041): a footprint of
  // whole tiles fills them, so nothing else fits there. The first listed
  // keeps them all, and an overlap is reported once, naming both racks and
  // the tiles the later one covers.
  const clash = tileRoom([
    'rack a grid=A1 footprint=2x2',       // A1 A2 B1 B2
    'rack b grid=B2',                      // on a tile a covers
    'rack c grid=A1 footprint=2x2',       // on a's own tile, and three more
    'rack d grid=C1 footprint=1x1',
    'rack e grid=D1 footprint=3x1',       // D1 D2 D3
    'rack f grid=C2 footprint=1x3',       // C2, then D2, which e covers
    'rack g grid=A4',
    'rack h grid=A3 footprint=2x1',       // A3, then A4, where g is
  ]);
  eq(clash.warnings, [
    'line 4: rack "b" is on tile B2 in room "H" (layout=tiles), and rack "a" (line 3) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "b" is drawn beside the grid',
    'line 5: rack "c" covers tiles A1 to B2 from tile A1 in room "H" (layout=tiles), and rack "a" (line 3) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "c" is drawn beside the grid',
    'line 8: rack "f" covers tiles C2 to E2 from tile C2 in room "H" (layout=tiles), and rack "e" (line 7) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "f" is drawn beside the grid',
    'line 10: rack "h" covers tiles A3 to A4 from tile A3 in room "H" (layout=tiles), and rack "g" (line 9) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "h" is drawn beside the grid',
  ], 'every overlap reported once, on the later rack\'s line, naming both racks and the tiles the later one covers');
  eq(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((k) => !!clash.byKey.get(`D/H/${k}`).tile), [true, false, false, true, true, false, true, false],
     'the first listed keeps its tiles; the later rack has none, and is drawn beside the grid');
  const owner = (letters, n) => standingAt(clash.byKey.get('D/H').tiles, tileRowNumber(letters), n).map((el) => el.id).join(' ') || null;
  eq([['A', 1], ['A', 2], ['B', 1], ['B', 2], ['C', 2], ['A', 3], ['D', 3]].map(([r, n]) => owner(r, n)),
     ['a', 'a', 'a', 'a', null, null, 'e'], 'a rack drawn beside the grid takes none of its tiles');

  // From above: the rack covers its tiles, drawn as big as it is.
  const hall = tileRoom([
    'rack a grid=A1 footprint=1x2', 'rack b grid=A2', 'rack c grid=A3 footprint=800x1200mm', 'rack d grid=A5 footprint=2x1',
    'rack z grid=C7',
  ], 'room H layout=tiles tile=600mm');
  layout(hall.root);
  const front = allBoxes(hall);
  const frontGrid = { ...hall.byKey.get('D/H').tileView.grid };
  const bare = tileRoom(['rack a grid=A1', 'rack b grid=A2', 'rack c grid=A3', 'rack d grid=A5', 'rack z grid=C7']);
  layout(bare.root);
  // From the front each rack is as wide as it really stands along its line
  // (DV-041): one tile across, exactly as without a footprint; c and d wider.
  const fronts = JSON.parse(front);
  const bares = JSON.parse(allBoxes(bare));
  const pick = (list, k) => list.find(([key]) => key === `D/H/${k}`)[1];
  eq(['a', 'b', 'z'].map((k) => pick(fronts, k)), ['a', 'b', 'z'].map((k) => pick(bares, k)),
     'from the front a rack one tile across in a hall with tile= and footprints draws exactly as one without');
  const pitch = hall.byKey.get('D/H').tileView.grid.colPitch;
  eq([round(pick(fronts, 'c').w), pick(fronts, 'd').w, pick(fronts, 'c').x, pick(fronts, 'd').x],
     [round((800 / 600) * pitch - (pitch - RACK_W)), 2 * pitch - (pitch - RACK_W), pick(bares, 'c').x, pick(bares, 'd').x],
     'and one wider than a tile as wide as it is, 800 mm a third wider, 2x1 two tiles less the gap, from its own tile');
  eq([frontGrid.rows, frontGrid.cols, hall.byKey.get('D/H').tileView.scale], [3, 7, null], 'its grid as big as its racks\' own tiles, and no scale bar');

  plan(hall);
  const view = hall.byKey.get('D/H').tileView;
  const g = view.grid;
  const room = boxOf(hall, 'D/H');
  // Where a one-tile rack on a tile would stand, from the grid alone.
  const square = (row, col) => ({
    x: room.x + g.x + (g.flipX ? g.colMax - col : col - g.colMin) * g.colPitch,
    y: room.y + g.y + (g.flipY ? g.rowMax - row : row - g.rowMin) * g.rowPitch,
  });
  const hb = (k) => boxOf(hall, `D/H/${k}`);
  eq([g.rowPitch, g.colPitch, PLAN_PITCH], [RACK_W + 2, RACK_W + 2, RACK_W + 2], 'the tiles are still square');
  eq([hb('a').w, hb('a').h, hb('d').w, hb('d').h], [RACK_W, 2 * PLAN_PITCH - 2, 2 * PLAN_PITCH - 2, RACK_W],
     'a footprint in tiles covers them exactly, as that many racks\' squares would');
  eq([hb('a').x, hb('a').y, hb('a').y + hb('a').h], [square(1, 1).x, square(1, 1).y, square(2, 1).y + RACK_W],
     '1x2 on A1: from A1 down to the bottom of B1');
  eq([round(hb('c').w), hb('c').h, hb('c').x, hb('c').y], [round((800 / 600) * PLAN_PITCH - 2), 2 * PLAN_PITCH - 2, square(1, 3).x, square(1, 3).y],
     '800 x 1200 mm on A3: a third wider than a tile, two deep, from its own tile');
  eq([hb('b').w, hb('b').h], [RACK_W, RACK_W], 'a rack with no footprint is still the square of its tile');
  eq(planSize(hall.byKey.get('D/H/b')), { w: RACK_W, h: RACK_W }, 'and planSize says so');

  // Every tile_start= corner: a footprint covers exactly the squares of the
  // tiles it covers, and a real size stands at the corner of its own tile.
  const cornerCheck = (start) => {
    const c = tileRoom(['rack a grid=B2 footprint=2x3', 'rack r grid=C5 footprint=900x1200mm', 'rack o grid=A1', 'rack q grid=F7'], `room H layout=tiles tile_start=${start}`);
    plan(c);
    const cg = c.byKey.get('D/H').tileView.grid;
    const cr = c.byKey.get('D/H').box;
    const sq = (row, col) => {
      const x = cr.x + cg.x + (cg.flipX ? cg.colMax - col : col - cg.colMin) * cg.colPitch;
      const y = cr.y + cg.y + (cg.flipY ? cg.rowMax - row : row - cg.rowMin) * cg.rowPitch;
      return { x0: x, y0: y, x1: x + RACK_W, y1: y + RACK_W };
    };
    const union = (tiles) => tiles.map(([r, n]) => sq(r, n)).reduce((u, b) => ({
      x0: Math.min(u.x0, b.x0), y0: Math.min(u.y0, b.y0), x1: Math.max(u.x1, b.x1), y1: Math.max(u.y1, b.y1),
    }));
    const rect = (k) => { const b = c.byKey.get(`D/H/${k}`).box; return { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h }; };
    const covered = [];
    for (let r = 2; r <= 4; r++) for (let n = 2; n <= 3; n++) covered.push([r, n]);
    const own = sq(3, 5);
    const rr = rect('r');
    const atCorner = (cg.flipX ? rr.x1 === own.x1 : rr.x0 === own.x0) && (cg.flipY ? rr.y1 === own.y1 : rr.y0 === own.y0);
    return [c.warnings.length, JSON.stringify(rect('a')) === JSON.stringify(union(covered)), atCorner,
      round(rr.x1 - rr.x0) === round(1.5 * PLAN_PITCH - 2) && rr.y1 - rr.y0 === 2 * PLAN_PITCH - 2];
  };
  eq(TILE_STARTS.map(cornerCheck), TILE_STARTS.map(() => [0, true, true, true]),
     'from every tile_start= corner, a footprint covers its tiles along the numbers and letters, and a real size starts at its own tile');

  // The grid reaches the farthest footprint; a closed row covers its racks'
  // footprints; a rack beside the grid is drawn at its footprint.
  const reach = tileRoom(['row P', '  rack p grid=A1 footprint=2x3', '  rack q grid=A4', 'row Q', '  rack s grid=E1', 'rack loose u=42 footprint=2x1']);
  plan(reach);
  const rg = reach.byKey.get('D/H').tileView.grid;
  eq([rg.rows, rg.cols, rg.rowMax, rg.colMax], [5, 4, 5, 4], 'from above the grid reaches as far as the farthest footprint');
  const rb = (k) => boxOf(reach, `D/H/${k}`);
  const p = rb('P/p');
  const pFrame = rb('P');
  ok(pFrame.x < p.x && pFrame.y + 15 < p.y && pFrame.y + pFrame.h > p.y + p.h, 'a row is boxed around its racks\' whole footprints');
  reach.byKey.get('D/H/P').collapsed = true;
  plan(reach);
  eq(rb('P'), pFrame, 'and closed, it covers them, nothing else moving');
  reach.byKey.get('D/H/P').collapsed = false;
  plan(reach);
  eq([rb('loose').w, rb('loose').h], [2 * PLAN_PITCH - 2, RACK_W], 'a rack with no tile is drawn beside the grid at its footprint');
  ok(rb('loose').x > rb('P/p').x + rb('P/p').w, 'to the right of the grid');

  // The scale bar: only from above, only with tile=.
  eq(scaleBar({ mm: 600, text: '600 mm', imperial: false }, PLAN_PITCH, 9 * PLAN_PITCH - 2),
     { w: 2 * (PLAN_PITCH / 600) * 1000, h: 5, segments: 2, label: '2 m', tile: 'tile 600 mm', textH: 14 },
     'nine 600 mm tiles: a 2 m bar, the longest round length in half the grid');
  eq(['label', 'segments'].map((k) => scaleBar({ mm: 600, text: '600 mm', imperial: false }, PLAN_PITCH, RACK_W)[k]), ['0.5 m', 5],
     'one tile: half a metre, the shortest there is, in five');
  const feetBar = scaleBar({ mm: 609.6, text: '24 in', imperial: true }, PLAN_PITCH, 9 * PLAN_PITCH - 2);
  eq([feetBar.label, feetBar.segments, round(feetBar.w), feetBar.tile], ['5 ft', 5, round(5 * PLAN_PITCH / 2), 'tile 24 in'],
     'tiles in inches: a bar in feet, two feet to a tile');
  eq(['label', 'segments'].map((k) => scaleBar({ mm: 600, text: '600 mm', imperial: false }, PLAN_PITCH, 200 * PLAN_PITCH)[k]), ['50 m', 5],
     'a big hall, a long bar');
  const bar = view.scale;
  eq([bar.label, bar.tile, bar.x, round(bar.w)], ['2 m', 'tile 600 mm', g.x, round(2000 / 600 * PLAN_PITCH)],
     'the hall, seven tiles across, has a 2 m bar, under its first tile');
  const lowest = Math.max(...hall.all.filter((el) => el.parent && el.parent.key === 'D/H').map((el) => el.box.y + el.box.h - room.y));
  ok(bar.y > lowest && bar.y + bar.h + bar.textH <= room.h - padOf('room'), `under everything else in the room, and inside it  (${bar.y}, ${lowest}, ${room.h})`);
  plan(bare);
  eq(bare.byKey.get('D/H').tileView.scale, null, 'a room without tile= has no scale bar from above either');
  layout(hall.root);
  eq(allBoxes(hall), front, 'turned back to the front, every element is where it was');

  // The renderer draws it: its segments, 0, the length and the tile.
  {
    plan(hall);
    const draw = new Renderer({ getContext: () => null }, { ...viewOf(hall), activeOverlays: [], dimUnmatched: false });
    const filled = [];
    const printed = [];
    const sink = new Proxy({}, {
      get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : () => {}),
      set: (t, k, v) => { t[k] = v; return true; },
    });
    sink.fillRect = (...r) => filled.push(r);
    sink.fillText = (text) => printed.push(text);
    draw.ctx = sink;
    draw.camera.scale = 2;
    draw.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
    draw.stats = { drawn: 0 };
    const h = hall.byKey.get('D/H');
    draw.drawScaleBar(h, h.tileView.scale);
    ok(['0', '2 m', 'tile 600 mm'].every((t) => printed.includes(t)), `the bar says 0, 2 m and the tile's size  (${printed})`);
    eq(filled.map(([x, y, w, hh]) => [round(x - h.box.x - bar.x), round(y - h.box.y - bar.y), round(w), hh]), [[0, 0, round(bar.w / 2), 5]],
       'and fills the first of its two segments');
    printed.length = 0;
    draw.drawTiles(h, h.tileView);
    ok(printed.includes('2 m'), 'drawn with the room\'s tiles');
    printed.length = 0;
    draw.camera.scale = 0.1;
    draw.drawScaleBar(h, h.tileView.scale);
    eq(printed, [], 'and not at all once too small to read');
  }

  // dccompact keeps both on their lines and draws the same.
  const text = ['dc D', '  room H layout=tiles tile=600mm', '    row A',
    ...[1, 2, 3, 4].map((n) => `      rack a${n} u=42 serial=SN${n} grid=A${n * 2} footprint=1x2`)].join('\n');
  const short = compactLayout(text).text;
  eq(sameDrawing(short, text), null, 'dccompact on a hall with tile= and footprints draws the same');
  ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\b(tile|footprint)=/.test(l)), 'and moves neither into the details part');
  const short2 = parseLayout(short);
  eq([short2.warnings, short2.all.filter((el) => el.span).length, short2.byKey.get('D/H').tiles.size.text], [[], 4, '600 mm'],
     'which keeps every footprint and the tile');

  // The editor offers both, with their usual values.
  const offer = (t) => (suggestionsFor(t, t.length) || { options: [] }).options.map((o) => o.text);
  ok(offer('dc D\n  room H layout=tiles ').includes('tile='), 'the editor offers tile= on a room line');
  ok(offer('dc D\n  room H layout=tiles tile=').includes('tile=600mm') && offer('dc D\n  room H layout=tiles tile=').includes('tile=24in'),
     'with 600mm and 24in');
  ok(offer('dc D\n  room H layout=tiles\n    rack r foot').includes('footprint='), 'and footprint= on a rack line');
  ok(['footprint=1x2', 'footprint=600x1200mm'].every((v) => offer('dc D\n  room H layout=tiles\n    rack r footprint=').includes(v)),
     'with footprints in tiles and in mm');
  ok(referenceSnippets().some((s) => /\btile=600mm\b/.test(s)) && referenceSnippets().some((s) => /\bfootprint=1x2\b/.test(s)),
     'and the Syntax panel shows both');
  ok(!offer('dc D\n  room H\n#~detail D/H foo=1 ').some((t) => /^(tile|footprint)=/.test(t)), 'and never on a details line');
}

// ----------------------------------------- facing, and hot and cold aisles (DV-023)
// facing= says which side of a rack its front is on, from above: on the rack,
// or on a row (or any container) for every rack beneath it that does not say.
// North is the top of the page as drawn, whatever corner tile_start= names.
// From above, each rack's front is a bar on that edge, and an empty line of
// tiles between two lines of racks is a cold aisle where the fronts on both
// sides face it, a hot one where the backs do, and left unmarked otherwise.
{
  const tileRoom = (lines, room = 'room H layout=tiles') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const plan = (m, isVisible) => layout(m.root, isVisible, { plan: true });
  const facings = (m) => m.all.filter((el) => el.kind === 'rack').map((el) => `${el.id}:${el.facing || '-'}`).join(' ');
  // Each aisle as along, its lines and its kind: xB:cold is row B, across the page, cold.
  const aislesOf = (m, isVisible) => {
    plan(m, isVisible);
    return m.byKey.get('D/H').tileView.aisles.map((a) => `${a.along}${a.lines.join('')}:${a.kind || '-'}`).join(' ');
  };
  const allBoxes = (m) => JSON.stringify(m.all.map((el) => [el.key, el.box]));

  // The words: the compass, or the page.
  eq(['north', 'South', ' EAST ', 'west', 'up', 'Down', 'right', 'LEFT'].map(facingSide),
     ['north', 'south', 'east', 'west', 'north', 'south', 'east', 'west'],
     'facing= reads north, south, east and west, and up, down, right and left on the page, in any case');
  eq(['', 'n', 'front', 'rear', 'sideways', 'north-east', 'constructor', '__proto__', 'toString', undefined, null].map(facingSide),
     Array(11).fill(null), 'and nothing else, however it is spelt');
  eq(FACINGS, ['north', 'south', 'east', 'west'], 'the four sides, for the editor');

  // On a row, for every rack in it; a rack's own wins; one that cannot be
  // read is reported on its line and passed over, as if not written.
  const m = tileRoom([
    'row A facing=south',
    '  rack a1 grid=A1',
    '  rack a2 grid=A2 facing=north',
    '  rack a3 grid=A3 facing=sideways',
    'row B facing=nowhere',
    '  rack b1 grid=C1',
    'row C',
    '  rack c1 grid=E1 facing=Left',
    '  rack [2..3] grid=E{id} facing=bogus',
  ]);
  const bad = 'is not north, south, east or west (or up, down, right or left on the page) -- ignored, as if it were not written';
  eq(m.warnings, [`line 6: "a3": facing=sideways ${bad}`, `line 7: "B": facing=nowhere ${bad}`, `line 11: "[2..3]": facing=bogus ${bad}`],
     'each facing= that is not a direction is reported once, on its line');
  eq(facings(m), 'a1:south a2:north a3:south b1:- c1:west 2:- 3:-',
     'a row\'s facing= is every rack\'s in it; a rack\'s own wins, and one ignored leaves its row\'s');
  const a3 = facingOf(m.byKey.get('D/H/A/a3'));
  eq([a3.side, a3.from.key, facingOf(m.byKey.get('D/H/A/a2')).from.key, facingOf(m.byKey.get('D/H/B/b1'))],
     ['south', 'D/H/A', 'D/H/A/a2', null], 'facingOf says which way, and which line says so');
  eq(m.byKey.get('D/H/A/a1').attrsEff.facing, 'south', 'facing= is inherited, as an ordinary attribute is');
  const high = tileRoom(['rack a grid=A1', 'row R', '  rack b grid=A2', '  rack c grid=A3 facing=down'], 'room H layout=tiles facing=east');
  eq([high.warnings, facings(high)], [[], 'a:east b:east c:south'], 'from the room, or anything above, down to every rack');
  const modelled = parseLayout(['model deep facing=up', 'model odd facing=out', 'dc D', '  room H layout=tiles', '    rack r grid=A1 model=deep'].join('\n'));
  eq([modelled.warnings, facings(modelled)], [[`line 2: model "odd": facing=out ${bad}`], 'r:north'],
     'a model line can give a rack its facing, and is checked on its own line');
  const detailed = parseLayout(['dc D', '  room H layout=tiles', '    row A facing=south', '      rack r grid=A1', '#~detail D/H/A/r facing=north serial=SN1'].join('\n'));
  eq([detailed.warnings, facings(detailed)],
     [['line 5: #~detail D/H/A/r: facing= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored'], 'r:south'],
     'a details line may not set it: it shapes the floor plan');
  ok(DETAIL_REFUSED.has('facing') && STANDARD_KEYS.has('facing'), 'it is a key a details line may not set, and one dccompact keeps on its line');
  const outside = parseLayout(['dc D', '  room H', '    row R facing=south', '      rack r u=42'].join('\n'));
  eq([outside.warnings, facings(outside)], [[], 'r:south'], 'outside a tile room it is read, and draws nothing');

  // The aisles: B between A (fronts down, to it) and C (fronts up, to it) is
  // cold; D between C (backs down, to it) and E (backs up) hot; F, where
  // row G's racks face both ways, neither.
  const hall = (start) => tileRoom([
    'row A facing=south', '  rack a1 grid=A1', '  rack a2 grid=A2',
    'row C facing=north', '  rack c1 grid=C1', '  rack c2 grid=C2',
    'row E facing=south', '  rack e1 grid=E1', '  rack e2 grid=E2',
    'row G', '  rack g1 grid=G1 facing=north', '  rack g2 grid=G2 facing=south',
  ], `room H layout=tiles tile_start=${start}`);
  const tl = hall('top-left');
  eq(tl.warnings, [], 'a hall of facing rows parses clean');
  eq(aislesOf(tl), 'xB:cold xD:hot xF:-', 'fronts both towards it: cold; backs both: hot; mixed: unmarked');
  // North is the top of the page as drawn: from a bottom corner row A is at
  // the bottom, so the same racks face the other way across each aisle.
  eq(TILE_STARTS.map((s) => aislesOf(hall(s))),
     TILE_STARTS.map((s) => (s.startsWith('bottom') ? 'xF:- xD:cold xB:hot' : 'xB:cold xD:hot xF:-')),
     'under every tile_start= corner, the aisles are read as the page is drawn');

  // Unmarked: a side that says nothing, or faces along the aisle.
  eq(aislesOf(tileRoom(['rack a grid=A1 facing=south', 'rack c grid=C1'])), 'xB:-', 'a rack that does not say which way it faces leaves its aisle unmarked');
  eq(aislesOf(tileRoom(['rack a grid=A1 facing=east', 'rack c grid=C1 facing=north'])), 'xB:-', 'and so does one facing along it');
  eq(aislesOf(tileRoom(['rack a1 grid=A1 facing=south', 'rack a2 grid=A2 facing=south', 'rack a3 grid=A3', 'rack c grid=C1 facing=north'])), 'xB:-',
     'every rack along it counts, not only those opposite one another');
  eq(aislesOf(tileRoom(['rack a grid=A1 facing=south', 'rack d grid=D1 facing=north'])), 'xBC:cold', 'two empty lines side by side are one aisle');
  eq(aislesOf(tileRoom(['rack a grid=A1 facing=south', 'rack b grid=B1 facing=south'])), '', 'no empty line, no aisle');
  eq(aislesOf(tileRoom(['rack a grid=A1 facing=south', 'rack a3 grid=A3 facing=north'])), 'y2:-', 'an empty column between racks facing up and down is neither');

  // Down the page: an empty column of tiles between racks facing east and west.
  const cols = (start) => tileRoom(['rack a1 grid=A1 facing=east', 'rack b1 grid=B1 facing=right', 'rack a3 grid=A3 facing=west', 'rack b3 grid=B3 facing=left'],
    `room H layout=tiles tile_start=${start}`);
  eq(TILE_STARTS.map((s) => aislesOf(cols(s))), TILE_STARTS.map((s) => (s.endsWith('right') ? 'y2:hot' : 'y2:cold')),
     'an aisle down the page, from every corner: tile 1 on the right turns the same racks\' backs to it');

  // A footprint counts every tile it covers: the 1x2 rack facing south from
  // B1, its front left, reaches back to row A, so its front is what faces the
  // aisle in row C, and a2's does not.
  const deep = tileRoom(['rack a1 grid=B1 facing=south footprint=1x2', 'rack a2 grid=A2 facing=north', 'rack d1 grid=D1 facing=north', 'rack d2 grid=D2 facing=north']);
  eq(aislesOf(deep), 'xC:cold', 'a footprint counts every tile it covers');
  const deepAisle = deep.byKey.get('D/H').tileView.aisles[0];
  eq([deepAisle.from, deepAisle.to, deepAisle.start, deepAisle.end], [2, 2, 0, 1], 'the aisle runs as far along as the racks either side of it');
  eq(tileAisles({ racks: [], flipX: false, flipY: false }), [], 'a room with no rack on a tile has no aisle');

  // Nothing moves when something is hidden: the aisles are the floor's.
  const shown = aislesOf(tl);
  eq(aislesOf(tl, (el) => el.id !== 'c1' && el.id !== 'g2'), shown, 'a rack the filter hides still counts');
  tl.byKey.get('D/H/C').collapsed = true;
  eq(aislesOf(tl), shown, 'and a closed row\'s racks still count');
  tl.byKey.get('D/H/C').collapsed = false;

  // Where each is drawn: between the racks either side, as far along as they
  // reach, with room for its name clear of the rows' frames.
  plan(tl);
  const room = tl.byKey.get('D/H');
  const [b] = room.tileView.aisles;
  const box = (k) => tl.byKey.get(`D/H/${k}`).box;
  eq([room.box.x + b.box.x, room.box.y + b.box.y, room.box.x + b.box.x + b.box.w, room.box.y + b.box.y + b.box.h],
     [box('A/a1').x, box('A/a1').y + box('A/a1').h, box('A/a2').x + box('A/a2').w, box('C/c1').y],
     'from the bottom of row A\'s racks to the top of row C\'s, from the first rack to the last');
  ok(b.name.y > b.box.y && b.name.y + b.name.h <= box('C').y - room.box.y && b.name.h > 20,
     `its name in the aisle, above row C's band  (${JSON.stringify(b.name)}, row C at ${box('C').y - room.box.y})`);
  const turned = cols('top-left');
  plan(turned);
  const down = turned.byKey.get('D/H').tileView.aisles[0];
  const tbox = (k) => turned.byKey.get(`D/H/${k}`).box;
  const troom = turned.byKey.get('D/H').box;
  eq([troom.x + down.box.x, troom.y + down.box.y, troom.x + down.box.x + down.box.w, troom.y + down.box.y + down.box.h],
     [tbox('a1').x + tbox('a1').w, tbox('a1').y, tbox('a3').x, tbox('b3').y + tbox('b3').h], 'and one down the page between the columns of racks');

  // From the front (DV-026) the same aisles are marked, each in the gap where
  // its empty lines are drawn, a line of racks tall.
  const front = (m, isVisible) => {
    layout(m.root, isVisible);
    return m.byKey.get('D/H').tileView.aisles;
  };
  const aislesFront = (m, isVisible) => front(m, isVisible).map((a) => `${a.along}${a.lines.join('')}:${a.kind || '-'}`).join(' ');
  eq(TILE_STARTS.map((s) => aislesFront(hall(s))), TILE_STARTS.map((s) => aislesOf(hall(s))),
     'from the front, the same aisles as from above, hot, cold or neither, under every tile_start= corner');
  eq(TILE_STARTS.map((s) => aislesFront(cols(s))), TILE_STARTS.map((s) => aislesOf(cols(s))), 'and the same down the page');
  eq(aislesFront(tl, (el) => el.id !== 'c1' && el.id !== 'g2'), aislesFront(tl), 'a rack the filter hides still counts from the front too');
  const [fb] = front(tl);
  eq([room.box.x + fb.box.x, room.box.y + fb.box.y, room.box.x + fb.box.x + fb.box.w, room.box.y + fb.box.y + fb.box.h],
     [box('A/a1').x, box('A').y + box('A').h, box('A/a2').x + box('A/a2').w, box('C').y],
     'from the front, from the foot of row A\'s frame to the top of row C\'s, from the first rack to the last');
  ok(fb.name.y >= fb.box.y && fb.name.y + fb.name.h <= fb.box.y + fb.box.h && fb.name.h > box('A/a1').h,
     `its name in the empty line, as tall as a line of racks  (${JSON.stringify(fb.name)}, a rack ${box('A/a1').h} tall)`);
  const [fdown] = front(turned);
  const froom = turned.byKey.get('D/H').box;
  eq([froom.x + fdown.box.x, froom.x + fdown.box.x + fdown.box.w], [tbox('a1').x + tbox('a1').w, tbox('a3').x],
     'one down the page fills the gap between the columns of racks');
  ok(froom.y + fdown.box.y <= tbox('a1').y && froom.y + fdown.box.y + fdown.box.h >= tbox('b3').y + tbox('b3').h,
     'and is as tall as the lines of racks along it');
  // From the front a rack stands in the line of its own tile, as wide as it
  // is along it (DV-041), so a footprint reaching past the racks' last line
  // makes the front's grid shorter than the plan's. The aisle stays between
  // the racks either side, as wide as their footprints along the line, from
  // every corner -- including those that count from the far end of the grid. Both face the aisle in row B, and c's tile is its front
  // left (DV-033), so it covers C1 to D2 from every corner: from the top,
  // facing up the page, its front left is on the right; from the bottom,
  // facing down, on the left.
  for (const s of TILE_STARTS) {
    const top = s.startsWith('top');
    const col = (s.endsWith('left') === top) ? 2 : 1;
    const m2 = tileRoom([`rack a grid=A${col} facing=${top ? 'south' : 'north'}`, `rack c grid=C${col} facing=${top ? 'north' : 'south'} footprint=2x2`],
      `room H layout=tiles tile_start=${s}`);
    plan(m2);
    const [pa] = m2.byKey.get('D/H').tileView.aisles;
    const [fa] = front(m2);
    const r2 = m2.byKey.get('D/H').box;
    const [ra, rc] = ['a', 'c'].map((k) => m2.byKey.get(`D/H/${k}`).box);
    const [upper, lower] = ra.y < rc.y ? [ra, rc] : [rc, ra];
    const c = m2.byKey.get('D/H/c').cover;
    const from = r2.y + fa.box.y;
    const to = from + fa.box.h;
    eq([m2.warnings, [c.r0, c.c0, c.r1, c.c1], `${fa.lines.join('')}:${fa.kind}`, r2.x + fa.box.x, fa.box.w, rc.w, pa.box.w > 1.5 * RACK_W],
       [[], [3, 1, 4, 2], 'B:cold', Math.min(ra.x, rc.x), rc.w, 2 * (RACK_W + 7) - 7, true],
       `from ${s}, a footprint two tiles across is two tiles wide from the front, and the aisle as wide as it, as from above`);
    ok(from >= upper.y + upper.h && to <= lower.y && from - (upper.y + upper.h) < 40 && lower.y - to < 40,
       `and fills the gap between the racks either side  (${s}: aisle ${from}..${to}, racks end ${upper.y + upper.h} and start ${lower.y})`);
  }
  // A grid bigger than its racks (DV-024): an extent= past them on every
  // side and a CRAH on the floor. The aisle from the front is still the one
  // from above, in the gap between the racks either side, from every corner:
  // across the page, and down it. Each rack faces the aisle, so the 2x2
  // footprint runs back from it, away from the aisle (DV-033).
  for (const s of TILE_STARTS) {
    const roomLine = `room H layout=tiles tile_start=${s} extent=A1..H7`;
    const [top, left] = [s.startsWith('top'), s.endsWith('left')];
    const across = tileRoom([`rack a grid=C3 facing=${top ? 'south' : 'north'}`, `rack c grid=E3 facing=${top ? 'north' : 'south'} footprint=2x2`,
      'crah K u=40 grid=G6'], roomLine);
    const down = tileRoom([`rack w grid=C2 facing=${left ? 'east' : 'west'}`, `rack e grid=C4 facing=${left ? 'west' : 'east'} footprint=2x2`,
      'crah K u=40 grid=G6'], roomLine);
    for (const [m2, keys, line] of [[across, ['a', 'c'], 'D'], [down, ['w', 'e'], '3']]) {
      plan(m2);
      const [pa] = m2.byKey.get('D/H').tileView.aisles;
      const [fa] = front(m2);
      const r2 = m2.byKey.get('D/H').box;
      const [r0, r1] = keys.map((k) => m2.byKey.get(`D/H/${k}`).box);
      const [x0, y0, x1, y1] = [r2.x + fa.box.x, r2.y + fa.box.y, r2.x + fa.box.x + fa.box.w, r2.y + fa.box.y + fa.box.h];
      eq([m2.warnings, fa.lines.join(''), !!fa.kind, fa.kind], [[], line, true, pa.kind],
         `from ${s}, with an extent= and a CRAH past the racks, the aisle from the front is ${line}, ${pa.kind} as from above`);
      if (line === 'D') {
        const [upper, lower] = r0.y < r1.y ? [r0, r1] : [r1, r0];
        ok(x0 === Math.min(r0.x, r1.x) && x1 === Math.max(r0.x + r0.w, r1.x + r1.w) && y0 >= upper.y + upper.h && y1 <= lower.y
           && y0 - (upper.y + upper.h) < 40 && lower.y - y1 < 40,
           `and lies between the racks either side, under them alone  (${s}: aisle ${x0},${y0}..${y1}, racks at x ${r0.x}, end ${upper.y + upper.h} and start ${lower.y})`);
      } else {
        const [left, right] = r0.x < r1.x ? [r0, r1] : [r1, r0];
        ok(x0 >= left.x + left.w && x1 <= right.x && x0 - (left.x + left.w) < 40 && right.x - x1 < 40
           && y0 <= r0.y && y1 >= r0.y + r0.h && y1 - y0 < 2 * r0.h,
           `and lies between the columns of racks either side, a line of racks tall  (${s}: aisle ${x0}..${x1}, ${y0}..${y1}; racks end ${left.x + left.w} and start ${right.x}, at y ${r0.y})`);
      }
    }
  }

  // And every box is where it was.
  layout(tl.root);
  const bare = tileRoom(['row A', '  rack a1 grid=A1', '  rack a2 grid=A2', 'row C', '  rack c1 grid=C1', '  rack c2 grid=C2',
    'row E', '  rack e1 grid=E1', '  rack e2 grid=E2', 'row G', '  rack g1 grid=G1', '  rack g2 grid=G2']);
  layout(bare.root);
  eq(allBoxes(tl), allBoxes(bare), 'from the front a hall with facing= draws exactly as one without');
  eq(aislesFront(bare), 'xB:- xD:- xF:-', 'and without facing= no aisle is marked from the front either');
  plan(tl);
  plan(bare);
  eq(allBoxes(tl), allBoxes(bare), 'and from above every box is where it was too');
  eq(aislesOf(bare), 'xB:- xD:- xF:-', 'without facing= no aisle is marked');

  // The renderer: a bar on each rack's front edge, and the aisles tinted and
  // named; without facing=, neither.
  const rendered = (model) => {
    plan(model);
    const draw = new Renderer({ getContext: () => null }, { ...viewOf(model), activeOverlays: [], dimUnmatched: false });
    const filled = [];
    const printed = [];
    const sink = new Proxy({}, {
      get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : () => {}),
      set: (t, k, v) => { t[k] = v; return true; },
    });
    sink.fillRect = (...r) => filled.push([sink.fillStyle, ...r]);
    sink.fillText = (text) => printed.push(text);
    draw.ctx = sink;
    draw.camera.scale = 2;
    draw.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
    draw.stats = { drawn: 0 };
    const fronts = [];
    const aisles = [];
    const front = draw.drawFront.bind(draw);
    const aisle = draw.drawAisle.bind(draw);
    draw.drawFront = (side, bx, ...rest) => { fronts.push([side, bx]); front(side, bx, ...rest); };
    draw.drawAisle = (r, a) => { aisles.push(a.kind); aisle(r, a); };
    draw.drawElement(model.root);
    return { filled, printed, fronts, aisles };
  };
  const seen = rendered(tl);
  eq(seen.fronts.length, 8, 'every rack that faces somewhere has its front drawn');
  eq(seen.aisles, ['cold', 'hot'], 'the cold aisle and the hot one are drawn, the mixed one is not');
  ok(seen.printed.includes('cold aisle') && seen.printed.includes('hot aisle'), `and named  (${seen.printed.join(', ')})`);
  // The bars filled inside a rack's square, by the edge each lies on.
  const near = (p, q) => Math.abs(p - q) < 1e-6;
  const bar = (k) => {
    const bx = box(k);
    return seen.filled.filter(([, x, y, w, h]) => (near(w, bx.w) || near(h, bx.h)) && (w < bx.w - 1e-6 || h < bx.h - 1e-6)
      && x >= bx.x - 1e-6 && y >= bx.y - 1e-6 && x + w <= bx.x + bx.w + 1e-6 && y + h <= bx.y + bx.h + 1e-6)
      .map(([, x, y, w, h]) => (h < bx.h - 1e-6
        ? (near(y, bx.y) ? 'top' : near(y + h, bx.y + bx.h) ? 'bottom' : '?')
        : (near(x, bx.x) ? 'left' : near(x + w, bx.x + bx.w) ? 'right' : '?')));
  };
  eq([bar('A/a1'), bar('C/c1'), bar('E/e2'), bar('G/g1'), bar('G/g2')], [['bottom'], ['top'], ['bottom'], ['top'], ['bottom']],
     'south is the bottom edge of the square and north the top');
  const tc = rendered(turned);
  eq([tc.aisles, tc.fronts.map(([side]) => side).join(' ')], [['cold'], 'east east west west'], 'an aisle down the page is drawn too');
  const plain = rendered(bare);
  eq([plain.fronts.length, plain.aisles.length], [0, 0], 'without facing= no front and no aisle is drawn');
  const seenAgain = rendered(tl);
  layout(tl.root);
  const fromFront = new Renderer({ getContext: () => null }, { ...viewOf(tl), activeOverlays: [], dimUnmatched: false });
  let frontsDrawn = 0;
  fromFront.drawFront = () => { frontsDrawn++; };
  const frontAisles = [];
  const frontPrinted = [];
  const frontAisle = fromFront.drawAisle.bind(fromFront);
  fromFront.drawAisle = (r, a) => { frontAisles.push(a.kind); frontAisle(r, a); };
  fromFront.ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  fromFront.camera.scale = 2;
  fromFront.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
  fromFront.stats = { drawn: 0 };
  fromFront.ctx.fillText = (text) => frontPrinted.push(text);
  fromFront.drawElement(tl.root);
  eq([seenAgain.fronts.length, frontsDrawn], [8, 0], 'and from the front no rack has a front bar: it is seen from the front');
  eq(frontAisles, ['cold', 'hot'], 'but its cold aisle and its hot one are drawn from the front too, and the mixed one is not');
  ok(frontPrinted.includes('cold aisle') && frontPrinted.includes('hot aisle'), `and named  (${frontPrinted.join(', ')})`);

  // The example hall: rows R and T face each other across row S.
  const ex = parseLayout(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  eq(ex.warnings, [], 'examples/tiles.dc loads clean with facing=');
  const exRacks = ex.all.filter((el) => el.kind === 'rack');
  eq(['P', 'Q', 'R', 'T'].map((r) => [...new Set(exRacks.filter((el) => el.parent.id === r && !el.span).map((el) => el.facing || '-'))].join()),
     ['-', '-', 'south', 'north'], 'rows R and T face each other; P and Q say nothing');
  eq(exRacks.filter((el) => el.span).map((el) => el.facing), ['south', 'south'], 'the spines in row Q face south on their own lines');
  layout(ex.root, undefined, { plan: true });
  const exHall = ex.all.find((el) => el.tileView);
  eq(exHall.tileView.aisles.map((a) => `${a.along}${a.lines.join('')}:${a.kind}`), ['xS:cold'], 'and row S between them is a cold aisle');
  layout(ex.root);
  const exRow = (r) => ex.all.find((el) => el.kind === 'row' && el.id === r).box;
  const [exS] = exHall.tileView.aisles;
  eq([`${exS.along}${exS.lines.join('')}:${exS.kind}`, exHall.box.y + exS.box.y, exHall.box.y + exS.box.y + exS.box.h],
     ['xS:cold', exRow('R').y + exRow('R').h, exRow('T').y], 'from the front too, between the frames of rows R and T');

  // dccompact keeps facing= on its lines and draws the same.
  const text = ['dc D', '  room H layout=tiles', '    row A facing=south',
    ...[1, 2, 3, 4].map((n) => `      rack a${n} u=42 serial=SN${n} grid=A${n}`), '    row C facing=north',
    ...[1, 2, 3, 4].map((n) => `      rack c${n} u=42 serial=SN${n + 4} grid=C${n}${n === 4 ? ' facing=south' : ''}`)].join('\n');
  const short = compactLayout(text).text;
  eq(sameDrawing(short, text), null, 'dccompact on a hall with facing= draws the same');
  ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\bfacing=/.test(l)), 'and moves no facing= into the details part');
  eq(facings(parseLayout(short)), facings(parseLayout(text)), 'and every rack faces the way it did');

  // The editor offers it, with the four sides, and the Syntax panel shows it.
  const offer = (t) => (suggestionsFor(t, t.length) || { options: [] }).options.map((o) => o.text);
  ok(offer('dc D\n  room H layout=tiles\n    row R fac').includes('facing='), 'the editor offers facing= on a row line');
  ok(offer('dc D\n  room H layout=tiles\n    rack r fac').includes('facing='), 'and on a rack line');
  eq(offer('dc D\n  room H layout=tiles\n    rack r facing='), ['facing=north', 'facing=south', 'facing=east', 'facing=west'], 'with the four sides');
  ok(referenceSnippets().some((s) => /\bfacing=south\b/.test(s)) && referenceSnippets().some((s) => /\bfacing=north\b/.test(s)),
     'and the Syntax panel shows it');
  ok(!offer('dc D\n  room H\n#~detail D/H foo=1 ').some((t) => /^facing=/.test(t)), 'and never on a details line');
}

// ------------------------------------------ moving what is on the floor (DV-027)
// shift= on a tile room's line, on any container in it, or on the line of a
// rack or a device on the floor, moves everything beneath it that stands on a
// tile, by whole tiles, on the page as drawn: for an inventory's tiles that
// are off by whole tiles. (NetBox's front-left tile needs none since DV-033,
// for a rack that says which way it faces.) Shifts add up, from a rack's own
// line to its room's.
{
  const tileRoom = (lines, room = 'room H layout=tiles') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const at = (m) => m.all.filter((el) => el.kind === 'rack' || el.tile)
    .map((el) => `${el.id}:${el.tile ? `${tileRowLetters(el.tile.row)}${el.tile.col}` : '-'}`).join(' ');

  // The value: a direction, :N for more than one tile, commas between several.
  eq(['north', 'South', ' up ', 'down', 'east', 'right', 'WEST', 'left', 'north:2', 'west : 3', 'north,west:2', 'north,south', 'east:10000'].map(readShift),
     [[0, -1], [0, 1], [0, -1], [0, 1], [1, 0], [1, 0], [-1, 0], [-1, 0], [0, -2], [-3, 0], [-2, -1], [0, 0], [10000, 0]].map(([east, south]) => ({ east, south })),
     'shift= reads the eight directions in any case, :N, and several added up');
  eq(['', ' ', 'n', 'north:0', 'north:-1', 'north:1.5', 'north;west', 'north west', 'northwest', 'north:', ':2', 'north,', 'east:10001',
    'front', 'constructor', '__proto__', '2', undefined, null].map(readShift), new Array(19).fill(null),
     'and nothing else: no direction, a count of 0 or more than the tiles a row may have, or anything left over');
  eq([shiftText({ east: -1, south: 0 }), shiftText({ east: 1, south: -2 }), shiftText({ east: 0, south: 0 })],
     ['1 tile west', '2 tiles north and 1 tile east', 'nowhere'], 'shiftText says how far, in words');

  // The owner's NetBox rows: 2x2 racks facing each other, at NetBox's tiles,
  // each its front left, seen from its face. Since DV-033 a rack that says
  // which way it faces stands there itself, so they go in as given, with no
  // shift=, and cover the tiles the same racks written at their corners
  // nearest A1, saying nothing of which way they face, cover.
  const room = 'room H layout=tiles tile=600mm';
  const netbox = tileRoom(['row N facing=south', '  rack N01 grid=B1 footprint=2x2', '  rack N02 grid=B3 footprint=2x2',
    'row S facing=north', '  rack S01 grid=D2 footprint=2x2', '  rack S02 grid=D4 footprint=2x2'], room);
  const corners = tileRoom(['row N', '  rack N01 grid=A1 footprint=2x2', '  rack N02 grid=A3 footprint=2x2',
    'row S', '  rack S01 grid=D1 footprint=2x2', '  rack S02 grid=D3 footprint=2x2'], room);
  const covers = (m) => m.all.filter((el) => el.cover)
    .map(({ id, cover: c }) => `${id}:${tileRowLetters(c.r0)}${c.c0}-${tileRowLetters(c.r1)}${c.c1}`).join(' ');
  eq([netbox.warnings, at(netbox), covers(netbox)], [[], 'N01:B1 N02:B3 S01:D2 S02:D4', 'N01:A1-B2 N02:A3-B4 S01:D1-E2 S02:D3-E4'],
     'NetBox front-left tiles B1, B3 (facing south) and D2, D4 (facing north) go in as given, and cover A1 to B4 and D1 to E4');
  eq(covers(netbox), covers(corners), 'the tiles the same racks written at their corners nearest A1 cover');
  const boxes = (m) => {
    layout(m.root, undefined, { plan: true });
    return JSON.stringify(m.all.map((el) => [el.key, el.box]));
  };
  eq(boxes(netbox), boxes(corners), 'and from above they draw where those do');
  eq(netbox.byKey.get('D/H').tileView.aisles.map((a) => `${a.along}${a.lines.join('')}:${a.kind}`), ['xC:cold'], 'level, across a cold aisle in row C');
  // A file written for 1.77.0, which moved NetBox's tiles to those corners
  // with shift=, is moved twice now: what that runs off the floor is said.
  eq(tileRoom(['row N facing=south shift=north', '  rack N01 grid=B1 footprint=2x2'], room).warnings,
     ['line 4: rack "N01": footprint=2x2 from tile A1 as its front-left tile, facing south, runs off the floor, before row A or tile 1 -- ignored, so it covers one tile'],
     'a row still shifted as 1.77.0 asked is moved twice, and what runs off the floor is reported');
  const shifted = tileRoom(['row N facing=south shift=east', '  rack N01 grid=B1 footprint=2x2'], room);
  const n01 = shifted.byKey.get('D/H/N/N01');
  eq([shifted.warnings, n01.tile, n01.tileGiven, n01.tileShift.east, n01.tileShift.south, n01.tileShift.from.map((p) => p.key), n01.cover],
     [[], { row: 2, col: 2 }, { row: 2, col: 1 }, 1, 0, ['D/H/N'], { r0: 1, c0: 2, r1: 2, c1: 3 }],
     'a moved rack keeps the tile its line gives, and what moved it, for the inspector; its footprint stands at the tile it was moved to');
  const c01 = corners.byKey.get('D/H/N/N01');
  eq([c01.tileGiven, c01.tileShift], [undefined, undefined], 'and a rack nothing moved has neither');
  eq([n01.attrsEff.shift, shifted.byKey.get('D/H/N').attrsEff.shift], [undefined, 'east'], 'shift= is not inherited as an ordinary attribute is');

  // North is up the page under every tile_start= corner, as for facing=.
  for (const s of TILE_STARTS) {
    const m = tileRoom(['rack ref grid=C3', 'rack moved grid=C3 shift=north,east'], `room H layout=tiles tile_start=${s}`);
    layout(m.root, undefined, { plan: true });
    const [ref, moved] = ['ref', 'moved'].map((k) => m.byKey.get(`D/H/${k}`).box);
    const want = `${s.startsWith('bottom') ? 'D' : 'B'}${s.endsWith('right') ? 2 : 4}`;
    eq([m.warnings, at(m), moved.y < ref.y, moved.x > ref.x], [[], `ref:C3 moved:${want}`, true, true],
       `from ${s}, shift=north,east moves C3 to ${want}: up the page and to the right`);
  }

  // Shifts add up, from a rack's own line to its room's; a device on the
  // floor moves as a rack does.
  const sum = tileRoom(['row R shift=east:2', '  rack r grid=C1 shift=north,north', '  rack q grid=E1', '  node crah grid=G1 footprint=2x1'],
    'room H layout=tiles shift=south');
  eq([sum.warnings, at(sum)], [[], 'r:B3 q:F3 crah:H3'], 'the room\'s, the row\'s and the rack\'s own shift= add up, and a device on the floor moves too');
  eq(shiftOf(sum.byKey.get('D/H/R/r')).from.map((p) => p.key), ['D/H/R/r', 'D/H/R', 'D/H'], 'shiftOf names the lines, nearest first');
  eq(shiftOf(tileRoom(['rack r grid=A1']).byKey.get('D/H/r')), null, 'and is null when none says');
  const back = tileRoom(['row R shift=north', '  rack r grid=C1 shift=south']);
  eq([back.warnings, at(back), back.byKey.get('D/H/R/r').tileGiven], [[], 'r:C1', undefined], 'shifts that cancel out move nothing');

  // What cannot be used is reported, on its line.
  const bad = tileRoom(['row R shift=east', '  rack a grid=C1 shift=bogus', '  rack b grid=C5', '    node x shift=north']);
  eq(bad.warnings, [
    'line 4: "a": shift=bogus is not a direction -- write north, south, east or west (or up, down, right or left on the page), '
      + 'with :N for more than one tile, and commas between several, as shift=north or shift=west:2,north -- ignored, as if it were not written',
    'line 6: "x": shift= moves what stands on the floor, and this node is in rack "b", which stands on the floor for it -- ignored; it goes on the rack\'s line, or its row\'s',
  ], 'a value that is not a direction, and shift= inside a rack, are reported');
  eq(at(bad), 'a:C2 b:C6', 'and ignored: the row\'s still moves its racks');
  const off = tileRoom(['row R shift=north:2', '  rack a grid=B1', '  rack b grid=C1', '  rack c grid=Z1 shift=west']);
  eq(off.warnings, [
    'line 4: rack "a": tile B1 moved 2 tiles north (shift= on row "R") is off the floor, before row A or tile 1 or past the last tile -- drawn beside the grid',
    'line 6: rack "c": tile Z1 moved 2 tiles north and 1 tile west (shift= on its own line and row "R") is off the floor, before row A or tile 1 or past the last tile -- drawn beside the grid',
  ], 'a rack moved off the floor is reported, naming what moved it');
  eq(at(off), 'a:- b:A1 c:-', 'and drawn beside the grid');
  const edge = tileRoom([`rack a grid=A${TILE_COL_MAX} shift=east`, `rack b grid=${tileRowLetters(TILE_ROW_LETTERS * 26)}1 shift=south`]);
  eq([edge.warnings.length, at(edge)], [2, 'a:- b:-'], 'and so is one moved past the last tile either way');
  const outside = parseLayout(['dc D', '  room H', '    row R shift=whatever', '      rack r u=42 shift=north'].join('\n'));
  eq([outside.warnings, outside.byKey.get('D/H/R').attrsEff.shift], [[], 'whatever'], 'outside a tile room it is a note, and nothing is said');

  // Every check of the tile uses the tile it was moved to.
  const clash = tileRoom(['rack a grid=A1', 'rack b grid=B1 shift=north', 'rack c grid=C3 footprint=2x1', 'rack d grid=D2 shift=north footprint=2x1']);
  eq(clash.warnings, [
    'line 4: rack "b" is on tile A1 (moved there from B1 by shift=) in room "H" (layout=tiles), and rack "a" (line 3) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "b" is drawn beside the grid',
    'line 6: rack "d" covers tiles C2 to C3 from tile C2 (moved there from D2 by shift=) in room "H" (layout=tiles), and rack "c" (line 5) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "d" is drawn beside the grid',
  ], 'what may share a tile is worked out from the tiles it was moved to, and says where from');
  const floor = tileRoom(['rack a grid=C1 shift=north'], 'room H layout=tiles columns=B1');
  ok(floor.warnings.length === 1 && /tile B1\b/.test(floor.warnings[0]) && /column/.test(floor.warnings[0]),
     `and so do the floor's checks: moved onto a column  (${JSON.stringify(floor.warnings)})`);
  const big = tileRoom(['rack a grid=B2 footprint=2x2 shift=north,west'], 'room H layout=tiles extent=A1..B2');
  eq([big.warnings, at(big)], [[], 'a:A1'], 'a footprint runs on from the tile it was moved to');

  // A model line may give it; a details line may not; dccompact keeps it on its line.
  const modelled = parseLayout(['model big footprint=2x2 shift=north', 'dc D', '  room H layout=tiles', '    rack r grid=B1 model=big'].join('\n'));
  eq([modelled.warnings, at(modelled)], [[], 'r:A1'], 'a model line can give a rack its shift=');
  const detailed = parseLayout(['dc D', '  room H layout=tiles', '    rack r grid=B1', '#~detail D/H/r shift=north serial=SN1'].join('\n'));
  eq([detailed.warnings, at(detailed)],
     [['line 4: #~detail D/H/r: shift= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored'], 'r:B1'],
     'a details line may not set it');
  ok(DETAIL_REFUSED.has('shift') && STANDARD_KEYS.has('shift'), 'it is a key a details line may not set, and one dccompact keeps on its line');
  const text = ['dc D', '  room H layout=tiles', '    row N facing=south shift=east',
    ...[1, 3, 5, 7].map((n) => `      rack n${n} u=42 serial=SN${n} grid=B${n} footprint=2x2`), '    row S facing=north shift=east',
    ...[1, 3, 5, 7].map((n) => `      rack s${n} u=42 serial=SN${n + 8} grid=D${n + 1} footprint=2x2`)].join('\n');
  eq(parseLayout(text).warnings, [], 'a hall shifted a tile east, every rack on the floor');
  const short = compactLayout(text).text;
  eq(sameDrawing(short, text), null, 'dccompact on a hall with shift= draws the same');
  ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\bshift=/.test(l)), 'and moves no shift= into the details part');
  eq(at(parseLayout(short)), at(parseLayout(text)), 'and every rack stands where it did');

  // The editor offers it, with its directions, and the Syntax panel shows it.
  const offer = (t) => (suggestionsFor(t, t.length) || { options: [] }).options.map((o) => o.text);
  ok(offer('dc D\n  room H layout=tiles\n    row R shi').includes('shift='), 'the editor offers shift= on a row line');
  ok(offer('dc D\n  room H layout=tiles\n    rack r shi').includes('shift='), 'and on a rack line');
  eq(offer('dc D\n  room H layout=tiles\n    rack r shift='),
     ['shift=north', 'shift=south', 'shift=east', 'shift=west', 'shift=north:2', 'shift=north,west'], 'with the four directions, a count and two at once');
  ok(offer('dc D\n  room H layout=tiles\n    rack r shift=').every((t) => readShift(t.slice('shift='.length))), 'every one of which it reads');
  ok(referenceSnippets().some((s) => /\bshift=west\b/.test(s)) && referenceSnippets().some((s) => /\bshift=north:2,west\b/.test(s)),
     'and the Syntax panel shows it');
  ok(!offer('dc D\n  room H\n#~detail D/H foo=1 ').some((t) => /^shift=/.test(t)), 'and never on a details line');
}

// ------------------------- facing footprints, and footprints from above (DV-033)
// ------------------------- and where in its tiles a rack stands, flush= (DV-038)
// A rack that says which way it faces stands its footprint at its front-left
// tile, seen looking at its face -- NetBox's tile -- and it runs back from it;
// one smaller than its tiles is drawn flush at its back, its left side on its
// tile's left edge. A rack that does not face, and a device on the floor,
// stand as before, at the corner nearest A1. footprint= on a row, a room or
// any line above a rack is every rack's beneath it that gives none.
{
  const tileRoom = (lines, room = 'room H layout=tiles tile=600mm') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const sp = (s) => s && [s.cols, s.rows];
  const round3 = (v) => Math.round(v * 1000) / 1000;
  const name = (r, c) => `${tileRowLetters(r)}${c}`;
  const covers = (el) => (el.cover ? `${name(el.cover.r0, el.cover.c0)}-${name(el.cover.r1, el.cover.c1)}` : '-');

  // Which edges: facing, its back and its left side seen from its face;
  // otherwise the corner nearest A1, as tile_start= puts it.
  eq(['south', 'north', 'east', 'west'].map((f) => flushOf(f, true, true)),
     [{ right: false, bottom: false }, { right: true, bottom: true }, { right: false, bottom: true }, { right: true, bottom: false }],
     'flushOf: south back up and left side left; north back down, left side right; east back left, left side down; west back right, left side up -- whatever the corner');
  eq([[false, false], [true, false], [false, true], [true, true]].map(([x, y]) => flushOf(null, x, y)),
     [{ right: false, bottom: false }, { right: true, bottom: false }, { right: false, bottom: true }, { right: true, bottom: true }],
     'and with no facing, the corner nearest A1');
  eq(coverFrom(5, 5, 1, 1, 'north', true, false), { r0: 5, c0: 5, r1: 5, c1: 5 }, 'coverFrom: one tile is its own tile, whatever it faces');
  eq([null, 'south', 'north', 'east', 'west'].map((f) => coverFrom(5, 5, 3, 2, f, false, false)).map(({ r0, c0, r1, c1 }) => `${name(r0, c0)}-${name(r1, c1)}`),
     ['E5-G6', 'C5-E6', 'E4-G5', 'C4-E5', 'E5-G6'],
     'from the top-left corner, two across and three deep from E5: on from it with no facing; facing, back from its front left');

  // Where it is drawn, from above and on the drawing, under every corner and
  // facing: a footprint 1300 x 1500 mm on 600 mm tiles covers 3 x 3 tiles and
  // fills part of both, so every edge shows. The tile its line gives is the
  // square at its front left; its back is on the far edge of the 3 x 3 tiles.
  const placed = (b, t, P, S, facing, flipX, flipY) => {
    const near = (a, c) => Math.abs(a - c) < 1e-6;
    const within = (v, lo) => v > lo + 1e-6 && v < lo + S - 1e-6;
    if (facing === 'south') return near(b.x, t.x) && near(b.y, t.y - 2 * P) && within(b.y + b.h, t.y);
    if (facing === 'north') return near(b.x + b.w, t.x + S) && near(b.y + b.h, t.y + 2 * P + S) && within(b.y, t.y);
    if (facing === 'east') return near(b.y + b.h, t.y + S) && near(b.x, t.x - 2 * P) && within(b.x + b.w, t.x);
    if (facing === 'west') return near(b.y, t.y) && near(b.x + b.w, t.x + 2 * P + S) && within(b.x, t.x);
    return (flipX ? near(b.x + b.w, t.x + S) : near(b.x, t.x)) && (flipY ? near(b.y + b.h, t.y + S) : near(b.y, t.y));
  };
  const FACES = [null, 'south', 'north', 'east', 'west'];
  const at = (s, f) => tileRoom([`rack r grid=E5 footprint=1300x1500mm${f ? ` facing=${f}` : ''}`], `room H layout=tiles tile=600mm tile_start=${s} extent=A1..J10`);
  for (const s of TILE_STARTS) {
    const fromAbove = FACES.map((f) => {
      const m = at(s, f);
      layout(m.root, undefined, { plan: true });
      const room = m.byKey.get('D/H').box;
      const g = m.byKey.get('D/H').tileView.grid;
      const t = {
        x: room.x + g.x + (g.flipX ? g.colMax - 5 : 5 - g.colMin) * g.colPitch,
        y: room.y + g.y + (g.flipY ? g.rowMax - 5 : 5 - g.rowMin) * g.rowPitch,
      };
      return [m.warnings.length, placed(m.byKey.get('D/H/r').box, t, PLAN_PITCH, RACK_W, f, g.flipX, g.flipY)];
    });
    eq(fromAbove, FACES.map(() => [0, true]),
       `from ${s}, from above: facing, E5 is the rack's front left and its back is on the far edge of its tiles; not facing, E5 is its corner nearest A1`);
    const onPaper = FACES.map((f) => {
      const m = at(s, f);
      const p = floorPlan(m, { date: '2026-12-04' });
      const g = p.sheets[0].grids[0];
      const [it] = p.sheets[0].items.filter((i) => i.key === 'D/H/r' && i.layer === 'RACKS');
      const b = { x: it.pts[0][0] - g.x, y: it.pts[0][1] - g.y, w: it.pts[1][0] - it.pts[0][0], h: it.pts[2][1] - it.pts[1][1] };
      const [flipX, flipY] = [s.endsWith('right'), s.startsWith('bottom')];
      const t = { x: (flipX ? 10 - 5 : 5 - 1) * 600, y: (flipY ? 10 - 5 : 5 - 1) * 600 };
      return [round3(b.w), round3(b.h), placed(b, t, 600, 600, f, flipX, flipY)];
    });
    // 1300 wide and 1500 deep seen from its face (DV-040): turned on the
    // page for a rack facing east or west, whose depth runs along the numbers.
    eq(onPaper, FACES.map((f) => (f === 'east' || f === 'west' ? [1500, 1300, true] : [1300, 1500, true])),
       `and on the drawing Export plan and dcplan write, in mm, 1300 wide and 1500 deep: 1500 x 1300 on the page facing east or west`);
  }

  // From the front nothing moves: a rack stands on the tile its line gives.
  const front = at('top-left', 'south');
  layout(front.root, undefined, { plan: false });
  const fg = front.byKey.get('D/H').tileView.grid;
  eq([fg.rowMin, fg.colMin, front.byKey.get('D/H/r').tile], [1, 1, { row: 5, col: 5 }], 'from the front the rack stands on E5, its own tile');

  // A footprint from above: the row's, the room's, the dc's, nearest first,
  // and a rack's own over them all. A device on the floor takes only its own.
  const up = parseLayout(['dc D footprint=1x3', '  room H layout=tiles footprint=1x2', '    row A footprint=2x1',
    '      rack a1 grid=A1', '      rack a2 grid=A5 footprint=1x1', '    row B', '      rack b1 grid=C1', '    node crah grid=H1',
    '  room G layout=tiles', '    rack g grid=A1'].join('\n'));
  eq(up.warnings, [], 'footprint= on a dc, a room and a row parse clean');
  eq(['D/H/A/a1', 'D/H/A/a2', 'D/H/B/b1', 'D/H/crah', 'D/G/g'].map((k) => {
    const el = up.byKey.get(k);
    return [sp(el.span), el.spanFrom ? el.spanFrom.key : null, covers(el)];
  }), [[[2, 1], 'D/H/A', 'A1-A2'], [[1, 1], 'D/H/A/a2', 'A5-A5'], [[1, 2], 'D/H', 'C1-D1'], [null, null, 'H1-H1'], [[1, 3], 'D', 'A1-C1']],
     'each rack takes the nearest footprint= above it, its own first; the CRAH none');
  eq([footprintFrom(up.byKey.get('D/H/A/a1')).key, footprintFrom(up.byKey.get('D/H/crah'))], ['D/H/A', null], 'footprintFrom names the line');
  eq([up.byKey.get('D/H/A/a1').attrsEff.footprint, up.byKey.get('D/H/A').attrsInherit.footprint], [undefined, undefined],
     'and nothing shows it among a rack\'s own attributes');
  const facingRow = tileRoom(['row R facing=north footprint=600x1070mm', '  rack r1 grid=C1', '  rack r2 grid=C2']);
  eq([facingRow.warnings, ['r1', 'r2'].map((k) => covers(facingRow.byKey.get(`D/H/R/${k}`)))], [[], ['C1-D1', 'C2-D2']],
     'a row facing north, 1070 mm deep: each rack covers its tile and the one behind it, down the page');

  // What cannot be used is said once, on the line that wrote it.
  const bad = tileRoom(['row R footprint=junk', '  rack r1 grid=A1', '  rack r2 grid=A2', 'row S facing=south footprint=1x2', '  rack s1 grid=A5', '  rack s2 grid=C5']);
  eq(bad.warnings, [
    'line 3: row "R": footprint=junk is not a footprint -- write it in tiles wide and deep, as footprint=1x2 or 2.25x1, or in real units, as footprint=600x1200mm (mm, cm, m, in or ft) -- ignored, so the racks beneath it that take it cover one tile',
    'line 7: rack "s1": footprint=1x2 (from row "S", line 6) from tile A5 as its front-left tile, facing south, runs off the floor, before row A or tile 1 -- ignored, so it covers one tile',
  ], 'a row\'s value that cannot be read is reported once, on the row\'s line; one that runs a rack off the floor, on the rack\'s');
  eq(['R/r1', 'R/r2', 'S/s1', 'S/s2'].map((k) => [sp(bad.byKey.get(`D/H/${k}`).span), covers(bad.byKey.get(`D/H/${k}`))]),
     [[null, 'A1-A1'], [null, 'A2-A2'], [null, 'A5-A5'], [[1, 2], 'B5-C5']], 'and those racks cover one tile; the others take it');
  const huge = parseLayout(['dc D footprint=600x40m', '  room H layout=tiles tile=600mm', '    rack a grid=A1', '    rack b grid=A2'].join('\n'));
  eq(huge.warnings, ['line 1: dc "D": footprint=600x40m covers more than 50 tiles one way, on tiles of 600 mm -- ignored, so the racks beneath it that take it cover one tile'],
     'one too big for the room is reported once, on the line above that gave it');
  const inRack = tileRoom(['rack r grid=A1', '  node n footprint=2x2']);
  eq(inRack.warnings, ['line 4: "n": footprint= is the floor a rack, or a device outside any rack, covers, and this node is in rack "r", which stands on the floor for it -- ignored'],
     'inside a rack it is still reported: the rack stands on the floor for what is in it');

  // dccompact keeps a row's footprint= on the row, and the hall draws the same.
  const hallText = ['dc D', '  room H layout=tiles tile=600mm', '    row R facing=south footprint=600x1070mm',
    ...[1, 2, 3, 4].map((n) => `      rack r${n} u=42 grid=B${n}`), '    row T facing=north footprint=600x1070mm',
    ...[1, 2, 3, 4].map((n) => `      rack t${n} u=42 grid=D${n}`)].join('\n');
  const short = compactLayout(hallText).text;
  eq(sameDrawing(short, hallText), null, 'dccompact on a hall whose rows give their racks a footprint draws the same');
  ok(/row R .*footprint=600x1070mm/.test(short) && /row T .*footprint=600x1070mm/.test(short), 'and keeps each footprint= on its row');

  // ----------------------- where in its tiles a rack stands: flush= (DV-038)
  // Which side and which end of a facing rack smaller than its tiles stand on
  // their edges, seen from its face: left and back without it, as above. Each
  // half comes from the nearest line, the rack's own first, that names it.
  eq(['left', 'Right', 'front', 'back', 'front-right', 'right,front', ' back - left ', 'BACK-RIGHT'].map(readFlush), [
    { side: 'left', depth: null }, { side: 'right', depth: null }, { side: null, depth: 'front' }, { side: null, depth: 'back' },
    { side: 'right', depth: 'front' }, { side: 'right', depth: 'front' }, { side: 'left', depth: 'back' }, { side: 'right', depth: 'back' },
  ], 'readFlush: a side, an end, or one of each, with - or , between them, either way round, in any case');
  eq(['', 'up', 'east', 'centre', 'left-right', 'front-back', 'front-', '-left', 'front-left-back', 'front right', null, undefined].map(readFlush),
     Array(12).fill(null), 'and nothing else');
  eq([FLUSH_SIDES, FLUSH_DEPTHS], [['left', 'right'], ['front', 'back']], 'the two halves and their words');
  const F = (s) => (s ? readFlush(s) : null);
  const corner = ({ right, bottom }) => `${bottom ? 'bottom' : 'top'}-${right ? 'right' : 'left'}`;
  for (const [flipX, flipY] of [[false, false], [true, false], [false, true], [true, true]]) {
    eq(['south', 'north', 'east', 'west'].map((f) => [null, 'back-left', 'left', 'back', 'right', 'front', 'front-right'].map((s) => corner(flushOf(f, flipX, flipY, F(s))))), [
      ['top-left', 'top-left', 'top-left', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
      ['bottom-right', 'bottom-right', 'bottom-right', 'bottom-right', 'bottom-left', 'top-right', 'top-left'],
      ['bottom-left', 'bottom-left', 'bottom-left', 'bottom-left', 'top-left', 'bottom-right', 'top-right'],
      ['top-right', 'top-right', 'top-right', 'top-right', 'bottom-right', 'top-left', 'bottom-left'],
    ], `flushOf with flush=, flipX ${flipX} flipY ${flipY}: right takes a rack to the far edge across its face, front to the near edge along it; left and back are as without`);
  }
  eq([[false, false], [true, false], [false, true], [true, true]].map(([x, y]) => corner(flushOf(null, x, y, F('front-right')))),
     ['top-left', 'top-right', 'bottom-left', 'bottom-right'], 'and with no facing, the corner nearest A1 whatever flush= says');

  // Drawn, from above and on paper, for every corner, facing and flush=: the
  // page edges are worked out here from which edge is each facing's back and
  // left side, not from flushOf. The 1300 x 1500 mm rack covers 3 x 3 tiles
  // of 600 mm whatever its flush=, and leaves floor both ways, so it must
  // touch exactly the two edges named and stand short of the other two.
  const BACK = { south: 'top', north: 'bottom', east: 'left', west: 'right' };
  const LEFT = { south: 'left', north: 'right', east: 'bottom', west: 'top' };
  const OPP = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  const sidesFor = (f, fl, flipX, flipY) => {
    if (!f) return [flipY ? 'bottom' : 'top', flipX ? 'right' : 'left'];
    const w = F(fl) || {};
    return [w.depth === 'front' ? OPP[BACK[f]] : BACK[f], w.side === 'right' ? OPP[LEFT[f]] : LEFT[f]];
  };
  const against = (b, a, sides) => {
    const gap = { top: b.y - a.y0, bottom: a.y1 - (b.y + b.h), left: b.x - a.x0, right: a.x1 - (b.x + b.w) };
    return Object.entries(gap).every(([k, g]) => (sides.includes(k) ? Math.abs(g) < 1e-6 : g > 1e-6));
  };
  const FLUSHES = [null, 'left', 'back', 'back-left', 'right', 'front', 'front-right', 'front-left', 'back-right'];
  // The tiles a rack covers, from above, in the page's coordinates (after layout).
  const planArea = (m, roomKey, r) => {
    const room = m.byKey.get(roomKey).box;
    const g = m.byKey.get(roomKey).tileView.grid;
    const { r0, c0, r1, c1 } = r.cover;
    const x0 = room.x + g.x + (g.flipX ? g.colMax - c1 : c0 - g.colMin) * g.colPitch;
    const y0 = room.y + g.y + (g.flipY ? g.rowMax - r1 : r0 - g.rowMin) * g.rowPitch;
    return { x0, y0, x1: x0 + (c1 - c0) * g.colPitch + RACK_W, y1: y0 + (r1 - r0) * g.rowPitch + RACK_W };
  };
  const atFlush = (s, f, fl) => tileRoom([`rack r grid=E5 footprint=1300x1500mm${f ? ` facing=${f}` : ''}${fl ? ` flush=${fl}` : ''}`],
    `room H layout=tiles tile=600mm tile_start=${s} extent=A1..J10`);
  for (const s of TILE_STARTS) {
    const [flipX, flipY] = [s.endsWith('right'), s.startsWith('bottom')];
    const wrong = [];
    for (const f of FACES) {
      const plain = at(s, f).byKey.get('D/H/r').cover;
      for (const fl of FLUSHES) {
        const sides = sidesFor(f, fl, flipX, flipY);
        const m = atFlush(s, f, fl);
        const r = m.byKey.get('D/H/r');
        const said = `${f || 'no facing'} flush=${fl}`;
        if (m.warnings.length !== (f || !fl ? 0 : 1)) wrong.push(`${said}: ${m.warnings.length} warnings`);
        if (JSON.stringify(r.cover) !== JSON.stringify(plain)) wrong.push(`${said}: covers ${covers(r)}`);
        layout(m.root, undefined, { plan: true });
        if (!against(r.box, planArea(m, 'D/H', r), sides)) wrong.push(`${said}: from above, not against ${sides}`);
        const { r0, c0, r1, c1 } = r.cover;
        const p = floorPlan(m, { date: '2026-12-08' });
        const pg = p.sheets[0].grids[0];
        const [it] = p.sheets[0].items.filter((i) => i.key === 'D/H/r' && i.layer === 'RACKS');
        const b = { x: it.pts[0][0] - pg.x, y: it.pts[0][1] - pg.y, w: it.pts[1][0] - it.pts[0][0], h: it.pts[2][1] - it.pts[1][1] };
        const px = (flipX ? 10 - c1 : c0 - 1) * 600;
        const py = (flipY ? 10 - r1 : r0 - 1) * 600;
        const on = { x0: px, y0: py, x1: px + (c1 - c0 + 1) * 600, y1: py + (r1 - r0 + 1) * 600 };
        if (!against(b, on, sides)) wrong.push(`${said}: on paper, not against ${sides}`);
        const [pw, ph] = f === 'east' || f === 'west' ? [1500, 1300] : [1300, 1500];   // wide x deep from its face (DV-040)
        if (round3(b.w) !== pw || round3(b.h) !== ph) wrong.push(`${said}: on paper ${round3(b.w)} x ${round3(b.h)}`);
      }
    }
    eq(wrong, [], `from ${s}: every facing and flush=, from above and on paper, against the edges its back or front and its left or right side say, covering the same tiles`);
  }

  // flush= left, back or not at all draws exactly what DV-033 drew; and the
  // aisles between rows do not move for any flush=. From the front a rack
  // moves along its line as it does from above (DV-041), and its end is
  // across the page, so front or back moves nothing there.
  const hallOf = (n, s) => parseLayout(['dc D', `  room H layout=tiles tile=600mm extent=A1..H8${n ? ` flush=${n}` : ''}`,
    `    row R facing=south footprint=800x1000mm${s ? ` flush=${s}` : ''}`, '      rack r1 grid=B1', '      rack r2 grid=B3',
    '    row T facing=north footprint=800x1000mm', '      rack t1 grid=E1', '      rack t2 grid=E3'].join('\n'));
  const boxesOf = (m, plan) => {
    layout(m.root, undefined, { plan });
    return JSON.stringify(m.all.map((el) => [el.key, el.box, el.cover || null]));
  };
  const asIs = hallOf(null, null);
  eq([['left', null], ['back', null], ['back-left', 'left'], [null, 'back-left']].map(([n, s]) => boxesOf(hallOf(n, s), true) === boxesOf(asIs, true)),
     [true, true, true, true], 'left, back or both draw from above what no flush= draws');
  eq(['right', 'front', 'front-right'].map((n) => boxesOf(hallOf(n, null), true) === boxesOf(asIs, true)), [false, false, false],
     'and right or front do not');
  eq(['right', 'front', 'front-right'].map((n) => boxesOf(hallOf(n, null), false) === boxesOf(asIs, false)), [false, true, false],
     'from the front, a rack moves along its line for flush=right, and not for flush=front');
  const aisles = (m) => JSON.stringify(tileAisles(m.byKey.get('D/H').tiles));
  eq(aisles(hallOf('front-right', 'left')), aisles(asIs), 'and the aisle between the rows is the same');

  // From above: a dc's, a room's, a row's, a rack's own, each half on its own.
  const tree = parseLayout(['dc D flush=front', '  room H layout=tiles tile=600mm flush=right',
    '    row A facing=south footprint=800x1000mm flush=left', '      rack a1 grid=B1', '      rack a2 grid=B3 flush=back-right',
    '    row B facing=north footprint=800x1000mm', '      rack b1 grid=E2', '      rack b2 grid=E4 flush=up',
    '  room G layout=tiles tile=600mm', '    rack g1 grid=B1 facing=south footprint=800x1000mm', '    rack g2 grid=B5 facing=south'].join('\n'));
  eq(tree.warnings, ['line 8: "b2": flush=up is not left, right, magnetic, front or back, or one of left, right and magnetic with one of front and back, as flush=front-right -- ignored, as if it were not written'],
     'flush= on a dc, a room, a row and a rack parse clean; a value that cannot be read is reported, once, on its line');
  const halves = (k) => {
    const f = tree.byKey.get(k).flush;
    return f ? [f.side, f.sideFrom && f.sideFrom.key, f.depth, f.depthFrom && f.depthFrom.key] : null;
  };
  eq(['D/H/A/a1', 'D/H/A/a2', 'D/H/B/b1', 'D/H/B/b2', 'D/G/g1', 'D/G/g2'].map(halves), [
    ['left', 'D/H/A', 'front', 'D'], ['right', 'D/H/A/a2', 'back', 'D/H/A/a2'], ['right', 'D/H', 'front', 'D'], ['right', 'D/H', 'front', 'D'],
    [null, null, 'front', 'D'], null,
  ], 'each half from the nearest line that names it, the rack\'s own first; one that cannot be read is passed over; a rack that fills one tile has none');
  eq([flushFrom(tree.byKey.get('D/H/B/b1')).sideFrom.key, flushFrom(parseLayout('dc D\n  rack r').byKey.get('D/r'))], ['D/H', null], 'flushFrom names the line, and is null when none says');
  layout(tree.root, undefined, { plan: true });
  eq([['D/H/A/a1', 'south'], ['D/H/A/a2', 'south'], ['D/H/B/b1', 'north'], ['D/G/g1', 'south']].map(([k, f]) => {
    const r = tree.byKey.get(k);
    const w = r.flush;
    return against(r.box, planArea(tree, k.split('/').slice(0, 2).join('/'), r), sidesFor(f, [w.depth, w.side].filter(Boolean).join('-'), false, false));
  }), [true, true, true, true], 'and each is drawn from above against the edges its two halves say');

  // A rack that does not face cannot use it: said once, on the line that wrote it.
  const noFace = (room) => parseLayout(['dc D', `  room H layout=tiles tile=600mm${room}`, '    row R footprint=800x1000mm', '      rack r1 grid=A1',
    '      rack r2 grid=A3', '      rack r3 grid=A5 flush=front', '      rack r4 grid=D1 facing=south', '    rack q grid=G1 flush=back'].join('\n'));
  const nf = noFace(' flush=right');
  eq(nf.warnings, [
    'line 2: room "H": flush=right is seen from a rack\'s face, and rack "r1" (line 4) takes it with no facing= -- ignored for it, and for every other rack beneath it with none: they stand at the corner of their tiles nearest tile A1',
    'line 6: rack "r3": flush=front is seen from the rack\'s face, and it has no facing= -- ignored: it stands at the corner of its tiles nearest tile A1',
  ], 'a rack with no facing= that takes flush= is reported once for each line that wrote it; a rack that fills its tile, not at all');
  const placedAt = (m) => {
    layout(m.root, undefined, { plan: true });
    return ['r1', 'r2', 'r3'].map((k) => JSON.stringify([m.byKey.get(`D/H/R/${k}`).cover, m.byKey.get(`D/H/R/${k}`).box]));
  };
  eq(placedAt(nf), placedAt(noFace('')), 'and those racks stand where they would with no flush=, at the corner nearest A1');
  eq(nf.byKey.get('D/H/R/r4').flush.side, 'right', 'a rack in the same room that faces takes it');

  // Nowhere else is it anything: in a rack, on a device, in the details.
  eq(tileRoom(['rack r grid=A1 facing=south', '  node n flush=right', 'node crah grid=C1 footprint=2x1 flush=left']).warnings, [
    'line 4: "n": flush= is where a rack stands in the tiles it covers, and this node is in rack "r", which stands on the floor for it -- ignored',
    'line 5: "crah": flush= is where a rack stands in the tiles it covers, seen from its face, and this node is not a rack -- ignored; a device on the floor stands at the corner of its tiles nearest tile A1',
  ], 'in a rack, or on a device on the floor, it is reported');
  eq(parseLayout(['dc D', '  room H layout=tiles', '    rack r grid=A1', '#~detail D/H/r flush=right'].join('\n')).warnings, [
    'line 4: #~detail D/H/r: flush= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
  ], 'a details line may not set it');
  ok(DETAIL_REFUSED.has('flush'), 'flush= is among what a details line may not set');
  const withModel = parseLayout(['model deep u=42 footprint=800x1000mm flush=front-right', 'model odd u=42 flush=sideways', 'dc D', '  room H layout=tiles tile=600mm',
    '    rack m1 model=deep grid=B1 facing=south', '    rack m2 model=deep grid=B4 facing=south flush=left'].join('\n'));
  eq(withModel.warnings, ['line 2: model "odd": flush=sideways is not left, right, magnetic, front or back, or one of left, right and magnetic with one of front and back, as flush=front-right -- ignored, as if it were not written'],
     'a model line\'s flush= is checked on its own line');
  eq(['m1', 'm2'].map((k) => { const f = withModel.byKey.get(`D/H/${k}`).flush; return [f.side, f.depth]; }), [['right', 'front'], ['left', null]],
     'and a rack that names the model takes it, as its own; one whose line gives its own flush= takes none of the model\'s, as for any value a model gives');

  // dccompact keeps flush= where it was written, and the hall draws the same.
  const flushHall = ['dc D', '  room H layout=tiles tile=600mm flush=front', '    row R facing=south footprint=600x1070mm flush=right',
    ...[1, 2, 3, 4].map((n) => `      rack r${n} u=42 grid=B${n}${n === 2 ? ' flush=left' : ''}`), '    row T facing=north footprint=600x1070mm',
    ...[1, 2, 3, 4].map((n) => `      rack t${n} u=42 grid=D${n}`)].join('\n');
  const shortFlush = compactLayout(flushHall).text;
  eq(sameDrawing(shortFlush, flushHall), null, 'dccompact on a hall with flush= draws the same');
  ok(/room H .*flush=front/.test(shortFlush) && /row R .*flush=right/.test(shortFlush) && /flush=left/.test(shortFlush), 'and keeps each flush= on its line');
  const compacted = parseLayout(shortFlush);
  eq(['R/r1', 'R/r2', 'T/t1'].map((k) => compacted.byKey.get(`D/H/${k}`).flush).map((f) => [f.side, f.depth]),
     [['right', 'front'], ['left', 'front'], [null, 'front']], 'and each rack in it takes the same flush= it did');
}

// ------------------------------ which corner of a rack its tile is, anchor= (DV-040)
// ---------------------- and footprint= as wide and deep from the face (DV-040)
// anchor= says which corner of a rack's footprint the tile its line gives
// is, seen looking at its face; front-left, the default, is what every rack
// did before. The rack covers exactly the tiles of its front-left twin, under
// every tile_start= corner, and stands on that twin's tile. footprint= is
// wide and then deep from the face, so on a rack facing east or west its
// width runs along the letters.
{
  const tileRoom = (lines, room = 'room H layout=tiles tile=600mm') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const name = (r, c) => `${tileRowLetters(r)}${c}`;
  const covers = (el) => (el.cover ? `${name(el.cover.r0, el.cover.c0)}-${name(el.cover.r1, el.cover.c1)}` : '-');
  const tileText = (el) => (el.tile ? name(el.tile.row, el.tile.col) : '-');

  // Reading it: two words, one of front and back and one of left and right.
  eq(['front-left', 'Back/Right', 'right,front', 'LEFT-back', ' back - left ', 'front , right'].map(readAnchor),
     [['front', 'left'], ['back', 'right'], ['front', 'right'], ['back', 'left'], ['back', 'left'], ['front', 'right']].map(([depth, side]) => ({ depth, side })),
     'readAnchor: front or back with left or right, -, / or , between, either word first, any case');
  eq(['front', 'left', 'left-right', 'front-back', 'up-left', 'front-left-back', 'front left', '', undefined].map(readAnchor), Array(9).fill(null),
     'and nothing else is a corner');
  eq([ANCHORS, ANCHORS.map(readAnchor).map(anchorText)], [['front-left', 'front-right', 'back-left', 'back-right'], ANCHORS],
     'the four corners, written back as anchor= writes them');

  // Every corner, facing and tile_start=: the rack named by any corner of
  // its footprint covers the tiles of the rack named by its front-left tile,
  // stands on that tile, and is drawn from the front and from above in the
  // same place. Which tile is which corner is worked out here from the
  // compass, as the README says it: facing south the back is up the page
  // and the right to the east; north, down and west; east, west and north;
  // west, east and south.
  const COMPASS = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
  const BACK_RIGHT = { south: ['north', 'east'], north: ['south', 'west'], east: ['west', 'north'], west: ['east', 'south'] };
  const cornerOf = (cover, facing, anchor, flipX, flipY) => {
    const [back, right] = BACK_RIGHT[facing].map((d) => COMPASS[d]);
    const page = (r, c) => [flipX ? -c : c, flipY ? -r : r];
    const score = ([x, y], [dx, dy]) => x * dx + y * dy;
    let best = null;
    for (const r of [cover.r0, cover.r1]) {
      for (const c of [cover.c0, cover.c1]) {
        const p = page(r, c);
        const s = (anchor.depth === 'back' ? 1 : -1) * score(p, back) * 1000 + (anchor.side === 'right' ? 1 : -1) * score(p, right);
        if (!best || s > best.s) best = { s, row: r, col: c };
      }
    }
    return { row: best.row, col: best.col };
  };
  const wrong = [];
  for (const s of TILE_STARTS) {
    const room = `room H layout=tiles tile=600mm tile_start=${s} extent=A1..L12`;
    for (const f of ['south', 'north', 'east', 'west']) {
      const twin = tileRoom([`rack r u=42 grid=F6 footprint=2x3 facing=${f}`], room);
      const t = twin.byKey.get('D/H/r');
      const { flipX, flipY } = twin.byKey.get('D/H').tiles;
      for (const a of ANCHORS) {
        const at = cornerOf(t.cover, f, readAnchor(a), flipX, flipY);
        const m = tileRoom([`rack r u=42 grid=${name(at.row, at.col)} footprint=2x3 facing=${f} anchor=${a}`], room);
        const r = m.byKey.get('D/H/r');
        const said = `${s}, facing ${f}, anchor=${a} at ${name(at.row, at.col)}`;
        if (m.warnings.length) wrong.push(`${said}: ${m.warnings.join('; ')}`);
        if (covers(r) !== covers(t) || tileText(r) !== tileText(t)) wrong.push(`${said}: covers ${covers(r)} on ${tileText(r)}, not ${covers(t)} on ${tileText(t)}`);
        if (JSON.stringify(r.span) !== JSON.stringify(t.span)) wrong.push(`${said}: span ${JSON.stringify(r.span)}`);
        const named = a === 'front-left' ? undefined : JSON.stringify({ depth: readAnchor(a).depth, side: readAnchor(a).side, from: 'D/H/r', tile: at });
        const got = r.anchor && JSON.stringify({ depth: r.anchor.depth, side: r.anchor.side, from: r.anchor.from.key, tile: r.anchor.tile });
        if (got !== named) wrong.push(`${said}: anchor ${got}`);
        for (const plan of [false, true]) {
          layout(twin.root, undefined, { plan });
          const want = JSON.stringify(t.box);
          layout(m.root, undefined, { plan });
          if (JSON.stringify(r.box) !== want) wrong.push(`${said}: drawn at ${JSON.stringify(r.box)} ${plan ? 'from above' : 'from the front'}, not ${want}`);
        }
        // And on paper: everything Export plan (and dcplan) draws for it --
        // its outline, its front bar, its name -- is what it draws for its twin.
        const paper = (mm) => JSON.stringify(floorPlan(mm, { date: '2026-12-09' }).sheets.map((sh) => sh.items.filter((i) => i.key === 'D/H/r')));
        const onPaper = paper(m);
        if (onPaper !== paper(twin) || onPaper === '[[]]') wrong.push(`${said}: on paper ${onPaper}`);
        if (frontLeftOf(at.row, at.col, t.span.rows, t.span.cols, f, readAnchor(a), flipX, flipY).row !== t.tile.row
            || frontLeftOf(at.row, at.col, t.span.rows, t.span.cols, f, readAnchor(a), flipX, flipY).col !== t.tile.col) wrong.push(`${said}: frontLeftOf`);
      }
    }
  }
  eq(wrong, [], 'every corner, facing and tile_start=: the rack covers its front-left twin\'s tiles, stands on its tile and is drawn where it is, from the front, from above and on paper');
  eq(frontLeftOf(5, 5, 2, 3, null, readAnchor('back-right'), false, false), { row: 5, col: 5 }, 'frontLeftOf with no facing is the tile itself');
  eq(frontLeftOf(5, 5, 2, 3, 'south', null, false, false), { row: 5, col: 5 }, 'and with no anchor');

  // The README's example.
  const readme = tileRoom(['row R facing=south footprint=2x2 anchor=back-right', '  rack a u=42 grid=Q155']);
  const plainA = tileRoom(['row R facing=south footprint=2x2', '  rack a u=42 grid=R154']);
  eq([readme.warnings, covers(readme.byKey.get('D/H/R/a')), tileText(readme.byKey.get('D/H/R/a'))], [[], 'Q154-R155', 'R154'],
     'the README: Q155 is the back-right tile of a rack facing south, which covers Q154 to R155 and stands on R154');
  layout(readme.root, undefined, { plan: true });
  layout(plainA.root, undefined, { plan: true });
  eq(readme.byKey.get('D/H/R/a').box, plainA.byKey.get('D/H/R/a').box, 'exactly as rack a grid=R154 with no anchor= is drawn');

  // Inherited: the nearest line that names it, the rack's own first; one
  // that cannot be read is reported on its line and passed over.
  const tree = parseLayout(['dc D anchor=back-left', '  room H layout=tiles tile=600mm anchor=front-right', '    row A facing=south footprint=2x2 anchor=back-right',
    '      rack a1 u=42 grid=B2', '      rack a2 u=42 grid=B6 anchor=front-left', '      rack a3 u=42 grid=B10 anchor=sideways',
    '    row C facing=south footprint=2x2', '      rack c1 u=42 grid=F2', '  room G layout=tiles tile=600mm facing=north footprint=2x2', '    rack g1 u=42 grid=C3'].join('\n'));
  eq(tree.warnings, ['line 6: "a3": anchor=sideways is not front-left, front-right, back-left or back-right (the corner of the rack its tile is, seen from its face) -- ignored, as if it were not written'],
     'anchor= on a dc, a room, a row and a rack parse clean; a value that cannot be read is reported on its line');
  eq(['D/H/A/a1', 'D/H/A/a2', 'D/H/A/a3', 'D/H/C/c1', 'D/G/g1'].map((k) => {
    const el = tree.byKey.get(k);
    const a = anchorFrom(el);
    return [anchorText(a), a.from.key, covers(el), tileText(el)];
  }), [
    ['back-right', 'D/H/A', 'B1-C2', 'C1'], ['front-left', 'D/H/A/a2', 'A6-B7', 'B6'], ['back-right', 'D/H/A', 'B9-C10', 'C9'],
    ['front-right', 'D/H', 'E1-F2', 'F1'], ['back-left', 'D', 'B2-C3', 'B3'],
  ], 'each rack takes the nearest, its own first, and covers the tiles that corner gives: south back-right B2 is front-left C1; north back-left C3 is front-left B3');
  eq(anchorFrom(parseLayout('dc D\n  rack r').byKey.get('D/r')), null, 'anchorFrom is null when no line says');

  // Off the floor from the corner named: reported naming the corner, and
  // the rack covers the one tile its line gives.
  const off = tileRoom(['rack r u=42 grid=A1 facing=north footprint=2x2 anchor=back-right', 'row S facing=north anchor=back-right', '  rack s u=42 grid=A5 footprint=2x2']);
  eq([off.warnings, ['D/H/r', 'D/H/S/s'].map((k) => [covers(off.byKey.get(k)), tileText(off.byKey.get(k))])], [[
    'line 3: rack "r": footprint=2x2 from tile A1 as its back-right tile, facing north, runs off the floor, before row A or tile 1 -- ignored, so it covers one tile',
    'line 5: rack "s": footprint=2x2 from tile A5 as its back-right tile (anchor= from row "S", line 4), facing north, runs off the floor, before row A or tile 1 -- ignored, so it covers one tile',
  ], [['A1-A1', 'A1'], ['A5-A5', 'A5']]], 'a footprint that runs off the floor from its corner is reported, naming the corner and where anchor= came from, and covers one tile');

  // A rack that does not face cannot use it: said once, on the line that
  // wrote it, and it stands as it would with no anchor=.
  const noFace = (a) => parseLayout(['dc D', '  room H layout=tiles tile=600mm', `    row R footprint=2x2${a ? ' anchor=back-right' : ''}`, '      rack r1 u=42 grid=B2',
    '      rack r2 u=42 grid=B5', `      rack r3 u=42 grid=B8${a ? ' anchor=front-right' : ''}`, '      rack r4 u=42 grid=F2 facing=south',
    `    rack q u=42 grid=H1 footprint=2x1${a ? ' anchor=back-left' : ''}`, `    rack p u=42 grid=K1${a ? ' anchor=back-right' : ''}`].join('\n'));
  const nf = noFace(true);
  eq(nf.warnings, [
    'line 3: row "R": anchor=back-right is a corner seen from a rack\'s face, and rack "r1" (line 4) takes it with no facing= -- ignored for it, and for every other rack beneath it with none: the tile each gives is the corner of its tiles nearest tile A1',
    'line 6: rack "r3": anchor=front-right is a corner seen from the rack\'s face, and it has no facing= -- ignored: its grid= is the corner of its tiles nearest tile A1',
    'line 8: rack "q": anchor=back-left is a corner seen from the rack\'s face, and it has no facing= -- ignored: its grid= is the corner of its tiles nearest tile A1',
  ], 'a rack with no facing= that takes anchor= is reported once for each line that wrote it; a rack that fills one tile, not at all');
  const nfPlain = noFace(false);
  eq(['R/r1', 'R/r2', 'R/r3', 'q', 'p'].map((k) => covers(nf.byKey.get(`D/H/${k}`))), ['R/r1', 'R/r2', 'R/r3', 'q', 'p'].map((k) => covers(nfPlain.byKey.get(`D/H/${k}`))),
     'and those racks cover what they would with no anchor=, from the corner nearest A1');
  eq([covers(nf.byKey.get('D/H/R/r4')), tileText(nf.byKey.get('D/H/R/r4'))], ['F1-G2', 'G1'], 'a rack in the same row that faces takes it: F2 is its back-right tile');
  eq(nf.byKey.get('D/H/R/r3').anchor.tile, null, 'and the inspector is told it was not used');

  // Nowhere else is it anything: in a rack, on a device, on a tray, in the
  // details. A model line gives it as it gives footprint=.
  eq(tileRoom(['rack r u=42 grid=A1 facing=south', '  node n anchor=back-right', 'node crah grid=C1 footprint=2x1 anchor=back-left']).warnings, [
    'line 4: "n": anchor= is which corner of a rack its tile is, and this node is in rack "r", which stands on the floor for it -- ignored',
    'line 5: "crah": anchor= is which corner of a rack its tile is, seen from its face, and this node is not a rack -- ignored; the tile a device on the floor gives is the corner of its tiles nearest tile A1',
  ], 'in a rack, or on a device on the floor, it is reported');
  eq(tileRoom(['tray PT perimeter=1 anchor=back-right', 'rack r u=42 grid=C3']).warnings.filter((w) => /anchor=/.test(w)).length, 1, 'on a cable tray, reported once');
  eq(parseLayout(['dc D', '  room H layout=tiles', '    rack r u=42 grid=A1', '#~detail D/H/r anchor=back-right'].join('\n')).warnings, [
    'line 4: #~detail D/H/r: anchor= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
  ], 'a details line may not set it');
  ok(DETAIL_REFUSED.has('anchor') && DETAIL_REFUSED.has('front_grid') && !DETAIL_REFUSED.has('tile_row'), 'anchor= and front_grid= are among what a details line may not set; tile_row= no longer is');
  const withModel = parseLayout(['model deep u=42 footprint=2x2 anchor=back-right', 'model odd u=42 anchor=up', 'dc D', '  room H layout=tiles tile=600mm',
    '    rack m1 model=deep grid=B2 facing=south', '    rack m2 model=deep grid=E2 facing=south anchor=front-left'].join('\n'));
  eq(withModel.warnings, ['line 2: model "odd": anchor=up is not front-left, front-right, back-left or back-right (the corner of the rack its tile is, seen from its face) -- ignored, as if it were not written'],
     'a model line\'s anchor= is checked on its own line');
  eq(['m1', 'm2'].map((k) => covers(withModel.byKey.get(`D/H/${k}`))), ['B1-C2', 'D2-E3'],
     'and a rack that names the model takes it; one whose line gives its own anchor= takes its own');

  // dccompact keeps anchor= where it was written, and the hall draws the same.
  const anchorHall = ['dc D', '  room H layout=tiles tile=600mm anchor=back-left', '    row R facing=south footprint=2x2 anchor=back-right',
    ...[1, 2, 3].map((n) => `      rack r${n} u=42 serial=SN${n} grid=B${n * 3}${n === 2 ? ' anchor=front-right' : ''}`), '    row T facing=north footprint=2x2',
    ...[1, 2, 3].map((n) => `      rack t${n} u=42 serial=TN${n} grid=F${n * 3}`)].join('\n');
  const shortAnchor = compactLayout(anchorHall).text;
  eq(sameDrawing(shortAnchor, anchorHall), null, 'dccompact on a hall with anchor= draws the same');
  ok(/room H .*anchor=back-left/.test(shortAnchor) && /row R .*anchor=back-right/.test(shortAnchor) && /rack r2 .*anchor=front-right/.test(shortAnchor),
     'and keeps each anchor= on its line');
  ok(shortAnchor.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\b(anchor|front_grid)=/.test(l)), 'and moves no anchor= into the details part');
  ok(STANDARD_KEYS.has('anchor') && STANDARD_KEYS.has('front_grid') && !STANDARD_KEYS.has('tile_row') && !STANDARD_KEYS.has('tile_col'),
     'anchor and front_grid are keys dccompact keeps on the line; tile_row and tile_col are not');

  // The editor offers it, and the Syntax panel shows it.
  const offer = (text) => (suggestionsFor(text, text.length) || { options: [] }).options.map((o) => o.text);
  const rackLine = 'dc D\n  room H layout=tiles\n    rack r ';
  ok(offer(rackLine).includes('anchor=') && offer(rackLine).includes('front_grid='), 'the editor offers anchor= and front_grid= on a rack line');
  ok(!offer(rackLine).includes('tile_row=') && !offer(rackLine).includes('tile_col='), 'and no longer tile_row= or tile_col=');
  eq(offer(`${rackLine}anchor=`).sort(), ANCHORS.map((a) => `anchor=${a}`).sort(), 'and the four corners after anchor=');
  ok(referenceSnippets().some((s) => /\banchor=back-right\b/.test(s)) && referenceSnippets().some((s) => /\bfront_grid=R154\b/.test(s)),
     'the Syntax panel shows anchor= and front_grid=');

  // footprint= is wide and then deep seen from the face: facing east or
  // west, the width runs along the letters and the depth along the numbers.
  const turned = tileRoom(['rack e u=42 grid=C3 facing=east footprint=1x2', 'rack w u=42 grid=G3 facing=west footprint=1x2', 'rack s u=42 grid=K3 facing=south footprint=1x2',
    'rack n u=42 grid=K8 facing=north footprint=1x2', 'rack x u=42 grid=O3 footprint=1x2', 'node crah grid=S3 footprint=1x2',
    'rack em u=42 grid=C10 facing=east footprint=600x1200mm', 'rack wm u=42 grid=G10 facing=west footprint=600x1200mm']);
  eq([turned.warnings, ['e', 'w', 's', 'n', 'x', 'crah', 'em', 'wm'].map((k) => {
    const el = turned.byKey.get(`D/H/${k}`);
    return [el.span.cols, el.span.rows, covers(el)];
  })], [[], [
    [2, 1, 'C2-C3'], [2, 1, 'G3-G4'], [1, 2, 'J3-K3'], [1, 2, 'K8-L8'], [1, 2, 'O3-P3'], [1, 2, 'S3-T3'],
    [2, 1, 'C9-C10'], [2, 1, 'G10-G11'],
  ]], 'facing east or west, footprint=1x2 is one tile wide along the letters and two deep along the numbers; facing north or south, with no facing, and on a device, as before');
  const fromRow = tileRoom(['row R footprint=1x2', '  rack e u=42 grid=C3 facing=east', '  rack s u=42 grid=C6 facing=south']);
  eq(['e', 's'].map((k) => covers(fromRow.byKey.get(`D/H/R/${k}`))), ['C2-C3', 'B6-C6'], 'a footprint from the row turns with each rack\'s own facing');
  layout(turned.root, undefined, { plan: true });
  const across = tileRoom(['rack xm u=42 grid=C3 footprint=1200x600mm']);
  layout(across.root, undefined, { plan: true });
  const size = (m, k) => [m.byKey.get(`D/H/${k}`).box.w, m.byKey.get(`D/H/${k}`).box.h];
  eq([size(turned, 'em'), size(turned, 'wm')], [size(across, 'xm'), size(across, 'xm')],
     'from above, 600 x 1200 mm facing east or west is drawn 1200 mm along the numbers and 600 along the letters, as 1200 x 600 mm with no facing is');
  ok(size(across, 'xm')[0] > size(across, 'xm')[1], 'which is wider across the page than it is deep');
}

// ---------------------------- racks that share a tile, and flush=magnetic (DV-041)
// Racks may share a tile where their outlines fit: what may not happen is two
// outlines overlapping, and the rack listed first keeps its place. Each stands
// as far towards the side and the end flush= names as it fits, against the
// edge of its tiles or a rack placed before it -- the rack, where the two are
// one line. flush=magnetic moves a rack along its sides towards the racks
// beside it, found by their tiles, so the order they are listed in does not
// matter. The plan view, the front view and Export plan all read the one
// place it was given (el.spot), so they cannot disagree.
{
  const tileRoom = (lines, room = 'room H layout=tiles tile=600mm') => parseLayout(['dc D', `  ${room}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const mm = (tiles) => Math.round(tiles * 600 * 1000) / 1000;
  const get = (m, key) => m.byKey.get(`D/H/${key}`);
  // Where it stands on the page, in mm from the corner of tile 0: [x, y, w, h].
  const onPage = (m, key) => {
    const el = get(m, key);
    if (!el.cover) return null;
    const { flipX, flipY } = m.byKey.get('D/H').tiles;
    const b = pageBox(el.cover, flipX, flipY);
    return [mm(b.x0 + el.spot.x), mm(b.y0 + el.spot.y), mm(el.spot.w), mm(el.spot.h)];
  };
  const says = (m, key) => standsText(get(m, key));

  // fitIn, on its own: the nearest place to the corner asked for, clear of
  // what is there, its depth (`first`) settled before its side.
  const tile = { x0: 0, y0: 0, x1: 1, y1: 1 };
  const halfLeft = { x0: 0, y0: 0, x1: 0.5, y1: 1 };
  const backBand = { x0: 0, y0: 0, x1: 1, y1: 0.25 };
  eq([fitIn(tile, 0.5, 1, []), fitIn(tile, 0.5, 1, [], { right: true }), fitIn(tile, 0.5, 1, [halfLeft]), fitIn(tile, 0.5, 1, [halfLeft], { right: true }),
    fitIn(tile, 0.6, 1, [halfLeft]), fitIn(tile, 0.5, 0.5, [backBand]), fitIn(tile, 0.5, 0.5, [backBand], { bottom: true }), fitIn(tile, 2, 1, [])],
  [{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: 0 }, null, { x: 0, y: 0.25 }, { x: 0, y: 0.5 }, null],
     'fitIn: towards the corner asked for, beside what is there, against it, or nowhere');

  // The 800 mm row: four racks 800 mm wide on 600 mm tiles, three of them
  // over four tiles, the fourth on tiles of its own after a gap. Each covers
  // two tiles along the line, and shares one with its neighbour.
  const LINE = [10, 11, 12, 14];
  const row800 = (facing, start, flush, order) => {
    const down = facing === 'east' || facing === 'west';   // the line runs down the page
    const grid = (n) => (down ? `${tileRowLetters(n)}18` : `R${n}`);
    return tileRoom([`row R facing=${facing} footprint=800x1070mm flush=${flush}`,
      ...order.map((i) => `  rack r${i} u=42 grid=${grid(LINE[i - 1])}`)], `room H layout=tiles tile=600mm tile_start=${start}`);
  };
  // For each rack, in mm: how far its edge towards r1 is from the edge of
  // r1's tiles on the side away from the rest, and how far its back is from
  // the back of its tiles; its length along the line and its depth. Null for
  // a rack that fits nowhere.
  const alongRow = (m, facing) => [1, 2, 3, 4].map((i) => {
    const el = get(m, `R/r${i}`);
    if (!el.cover) return null;
    if (!get(m, 'R/r1').cover || !get(m, 'R/r4').cover) return 'r1 or r4 fits nowhere, so there is nothing to measure from';
    const { flipX, flipY } = m.byKey.get('D/H').tiles;
    const down = facing === 'east' || facing === 'west';
    const [a, d] = down ? ['y', 'x'] : ['x', 'y'];
    const first = pageBox(get(m, 'R/r1').cover, flipX, flipY);
    const last = pageBox(get(m, 'R/r4').cover, flipX, flipY);
    const onwards = last[`${a}0`] > first[`${a}0`];   // r4 is further down or across the page than r1
    const b = pageBox(el.cover, flipX, flipY);
    const at = { x: b.x0 + el.spot.x, y: b.y0 + el.spot.y };
    const len = { x: el.spot.w, y: el.spot.h };
    const along = onwards ? at[a] - first[`${a}0`] : first[`${a}1`] - (at[a] + len[a]);
    const backHigh = facing === 'north' || facing === 'west';
    const back = backHigh ? b[`${d}1`] - (at[d] + len[d]) : at[d] - b[`${d}0`];
    return [mm(along), mm(back), mm(len[a]), mm(len[d])];
  });
  // The side that moves a rack towards r1: towards the low end of the page's
  // line, or the high end where tile_start= runs the numbers (or the letters)
  // backwards.
  const LOW_SIDE = { south: 'left', north: 'right', east: 'right', west: 'left' };
  for (const start of TILE_STARTS) {
    for (const facing of FACINGS) {
      const down = facing === 'east' || facing === 'west';
      const m0 = row800(facing, start, 'left', [1]);
      const flipped = down ? m0.byKey.get('D/H').tiles.flipY : m0.byKey.get('D/H').tiles.flipX;
      const toR1 = flipped ? (LOW_SIDE[facing] === 'left' ? 'right' : 'left') : LOW_SIDE[facing];
      const s = `tile_start=${start}, facing ${facing}, flush=${toR1}`;
      const inOrder = row800(facing, start, toR1, [1, 2, 3, 4]);
      eq([inOrder.warnings, alongRow(inOrder, facing)], [[], [[0, 0, 800, 1070], [800, 0, 800, 1070], [1600, 0, 800, 1070], [2400, 0, 800, 1070]]],
         `${s}: the 800 mm row listed from r1 stands end to end, 800 mm apart to the millimetre, its backs on one line`);
      eq(says(inOrder, 'R/r4'), `its back against the edge of its tiles · its ${toR1} side against rack r3`,
         `${s}: r4's side is on the edge of its tiles and against r3 at once, and it is r3 that is named`);
      const reversed = row800(facing, start, toR1, [4, 3, 2, 1]);
      eq([reversed.warnings.length, /rack "r2" .* rack "r3" \(line 5\) already stands there/.test(reversed.warnings[0]), alongRow(reversed, facing)],
         [1, true, [[0, 0, 800, 1070], null, [1200, 0, 800, 1070], [2400, 0, 800, 1070]]],
         `${s}: listed the other way, r3 keeps its place on its own tiles first, so r2 fits nowhere and is reported, naming r3`);
      const magnetic = [[1, 2, 3, 4], [4, 3, 2, 1], [2, 4, 1, 3]].map((order) => {
        const m = row800(facing, start, 'magnetic', order);
        return [m.warnings, alongRow(m, facing)];
      });
      eq(magnetic, [0, 1, 2].map(() => [[], [[0, 0, 800, 1070], [800, 0, 800, 1070], [1600, 0, 800, 1070], [2400, 0, 800, 1070]]]),
         `tile_start=${start}, facing ${facing}: with flush=magnetic the row closes up end to end whatever order its racks are listed in`);
    }
  }

  // Two racks half a tile wide share one tile, side by side; a third fits
  // nowhere, is reported once, and is drawn beside the grid.
  const halves = tileRoom(['rack a u=42 grid=A1 facing=south footprint=300x600mm', 'rack b u=42 grid=A1 facing=south footprint=300x600mm',
    'rack c u=42 grid=A1 facing=south footprint=300x600mm']);
  eq([halves.warnings, ['a', 'b', 'c'].map((k) => onPage(halves, k))], [[
    'line 5: rack "c" is on tile A1 in room "H" (layout=tiles), and rack "a" (line 3) and rack "b" (line 4) already stand there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "c" is drawn beside the grid',
  ], [[600, 600, 300, 600], [900, 600, 300, 600], null]], 'two half-tile racks share tile A1, side by side; a third is reported, naming both, and stands on no tile');
  eq(standingAt(halves.byKey.get('D/H').tiles, 1, 1).map((el) => el.id), ['a', 'b'], 'and tile A1 holds the two, in the order they were placed');
  layout(halves.root);
  layout(halves.root, undefined, { plan: true });
  eq(halves.warnings.length, 1, 'and laying it out, either view, reports nothing more');
  ok(get(halves, 'c').box && !get(halves, 'c').tile, 'c is drawn, beside the grid');

  // Each flush= value, every facing: against the edge of its tiles, against
  // a rack at its side, and against a rack at its end.
  const VALUES = ['left', 'right', 'front', 'back', 'front-left', 'front-right', 'back-left', 'back-right'];
  for (const facing of FACINGS) {
    for (const v of VALUES) {
      const f = flushOf(facing, false, false, readFlush(v));
      const end = v.includes('front') ? 'front' : 'back';
      const side = v.includes('right') ? 'right' : 'left';
      const down = facing === 'east' || facing === 'west';
      const [sideAxis, endAxis] = down ? ['y', 'x'] : ['x', 'y'];
      const high = { x: f.right, y: f.bottom };
      const s = `facing ${facing}, flush=${v}`;
      const alone = tileRoom([`rack x u=42 grid=B2 facing=${facing} footprint=250x250mm flush=${v}`]);
      const spot = (m) => { const el = get(m, 'x'); return { x: mm(el.spot.x), y: mm(el.spot.y) }; };
      eq([alone.warnings, spot(alone), says(alone, 'x')], [[], { x: high.x ? 350 : 0, y: high.y ? 350 : 0 },
        `its ${end} against the edge of its tiles · its ${side} side against the edge of its tiles`], `${s}: alone, in the corner of its tile flush= names`);
      const bySide = tileRoom([`rack w u=42 grid=B2 facing=${facing} footprint=250x250mm flush=${v}`, `rack x u=42 grid=B2 facing=${facing} footprint=250x250mm flush=${v}`]);
      eq([bySide.warnings, spot(bySide)[sideAxis], spot(bySide)[endAxis], says(bySide, 'x')],
        [[], high[sideAxis] ? 100 : 250, high[endAxis] ? 350 : 0, `its ${end} against the edge of its tiles · its ${side} side against rack w`],
        `${s}: after a rack in that corner, beside it on the same tile, its ${end} still on the edge`);
      const byEnd = tileRoom([`rack w u=42 grid=B2 facing=${facing} footprint=600x250mm flush=${v}`, `rack x u=42 grid=B2 facing=${facing} footprint=250x250mm flush=${v}`]);
      eq([byEnd.warnings, spot(byEnd)[endAxis], says(byEnd, 'x')], [[], high[endAxis] ? 100 : 250, `its ${end} against rack w · its ${side} side against the edge of its tiles`],
        `${s}: after a rack across the whole tile at that end, against it`);
    }
  }
  // Where the edge of its tiles and a rack are one line, it is the rack.
  const oneLine = tileRoom(['rack w u=42 grid=A1', 'rack z u=42 grid=A3', 'rack v u=42 grid=A5',
    'rack x u=42 grid=A2 facing=south footprint=300x300mm flush=left', 'rack y u=42 grid=A4 facing=south footprint=300x300mm flush=right',
    'rack u u=42 grid=B5 facing=south footprint=300x300mm']);
  eq([oneLine.warnings, ['x', 'y', 'u'].map((k) => says(oneLine, k))], [[], [
    'its back against the edge of its tiles · its left side against rack w',
    'its back against the edge of its tiles · its right side against rack v',
    'its back against rack v · its left side against the edge of its tiles',
  ]], 'a rack on the edge of its tiles where a rack on the next tile stands is against that rack, at its side or its end');
  eq(['w', 'z', 'v'].map((k) => says(oneLine, k)), [null, null, null], 'a whole-tile rack that does not face has nothing to say');

  // flush=magnetic, for the sides only.
  const mag = (lines, facing = 'south') => tileRoom(lines.map((l) => (l.startsWith('rack x') ? `${l} facing=${facing} footprint=300x600mm flush=magnetic` : l)));
  const none = mag(['rack x u=42 grid=A2']);
  eq([none.warnings, onPage(none, 'x'), says(none, 'x')], [[], [1350, 600, 300, 600],
    'its back against the edge of its tiles · its sides magnetic: nothing beside it, so centred in its tiles'], 'magnetic with nothing beside it: centred in its tiles');
  const one = mag(['rack w u=42 grid=A1', 'rack x u=42 grid=A2']);
  eq([one.warnings, onPage(one, 'x'), says(one, 'x')], [[], [1200, 600, 300, 600],
    'its back against the edge of its tiles · its sides magnetic: towards rack w on its left, its left side against rack w'], 'magnetic with one rack beside it: against it');
  const oneLater = mag(['rack x u=42 grid=A2', 'rack w u=42 grid=A3']);
  eq([oneLater.warnings, onPage(oneLater, 'x'), says(oneLater, 'x')], [[], [1500, 600, 300, 600],
    'its back against the edge of its tiles · its sides magnetic: towards rack w on its right, its right side against rack w'],
     'and towards it even when it is listed after: which way is found by the tiles, not the order of the file');
  const north = mag(['rack w u=42 grid=A1', 'rack x u=42 grid=A2'], 'north');
  eq([onPage(north, 'x'), says(north, 'x')], [[1200, 600, 300, 600],
    'its back against the edge of its tiles · its sides magnetic: towards rack w on its right, its right side against rack w'], 'facing north, the same rack is on its right');
  const two = mag(['rack w u=42 grid=A1', 'rack z u=42 grid=A3', 'rack x u=42 grid=A2']);
  eq([two.warnings, onPage(two, 'x'), says(two, 'x')], [[], [1350, 600, 300, 600],
    'its back against the edge of its tiles · its sides magnetic: centred between rack w on its left and rack z on its right'], 'magnetic between two racks: centred between them');
  const pair = (order) => {
    const lines = { a: 'rack a u=42 grid=A1 facing=south footprint=300x600mm flush=magnetic', b: 'rack b u=42 grid=A2 facing=south footprint=300x600mm flush=magnetic' };
    const m = tileRoom(order.map((k) => lines[k]));
    return [m.warnings, onPage(m, 'a'), onPage(m, 'b'), says(m, 'a'), says(m, 'b')];
  };
  eq([pair(['a', 'b']), pair(['b', 'a'])], [0, 1].map(() => [[], [900, 600, 300, 600], [1200, 600, 300, 600],
    'its back against the edge of its tiles · its sides magnetic: towards rack b on its right, its right side against rack b',
    'its back against the edge of its tiles · its sides magnetic: towards rack a on its left, its left side against rack a']),
     'two magnetic racks on neighbouring tiles meet at the line between them, listed in either order');
  const misplaced = tileRoom(['rack x u=42 grid=A1 facing=south footprint=300x600mm flush=left-magnetic',
    'rack y u=42 grid=A3 facing=south footprint=300x600mm flush=front-magnetic', 'rack z u=42 grid=A5 facing=south footprint=300x300mm flush=magnetic-back-magnetic']);
  eq([misplaced.warnings, onPage(misplaced, 'x'), onPage(misplaced, 'y'), !!get(misplaced, 'x').magnetic, !!get(misplaced, 'y').magnetic], [[
    'line 3: "x": flush=left-magnetic: magnetic goes with a rack\'s sides only, and left already names them, so it cannot be its front or back -- ignored: left is used',
    'line 5: "z": flush=magnetic-back-magnetic: magnetic goes with a rack\'s sides only, and magnetic already names them, so it cannot be its front or back -- ignored: magnetic and back are used',
  ], [600, 600, 300, 600], [1950, 600, 300, 600], false, true],
     'magnetic beside left or right, or twice, is reported and passed over, the rest used; front-magnetic is magnetic sides and the front');
  const inherited = tileRoom(['row R facing=south footprint=300x300mm flush=magnetic', '  rack a u=42 grid=A1', '  rack b u=42 grid=A2 flush=front']);
  eq([inherited.warnings, !!get(inherited, 'R/a').magnetic, onPage(inherited, 'R/a'), !!get(inherited, 'R/b').magnetic, onPage(inherited, 'R/b')],
    [[], true, [900, 600, 300, 300], true, [1200, 900, 300, 300]],
     'flush=magnetic on a row is every rack\'s in it; a rack\'s own flush=front keeps the magnetic sides it inherits');

  // A device on the floor shares a tile as a rack does.
  const crah = tileRoom(['node CRAH1 role=crah grid=A1 footprint=300x600mm', 'rack r u=42 grid=A1 facing=south footprint=300x600mm']);
  eq([crah.warnings, onPage(crah, 'CRAH1'), onPage(crah, 'r'), says(crah, 'r'), standingAt(crah.byKey.get('D/H').tiles, 1, 1).map((el) => el.id)],
    [[], [600, 600, 300, 600], [900, 600, 300, 600], 'its back against the edge of its tiles · its left side against node CRAH1', ['CRAH1', 'r']],
     'a CRAH half a tile wide and a rack share its tile, the rack beside it');

  // From the front: racks at their real widths and places along the line.
  const TILE_PITCH = RACK_W + 7;   // one tile along a line, from the front
  const front = (m, keys) => {
    layout(m.root);
    return keys.map((k) => get(m, k).box);
  };
  const row = front(row800('south', 'top-left', 'left', [1, 2, 3, 4]), ['R/r1', 'R/r2', 'R/r3', 'R/r4']);
  const wide = (800 / 600) * TILE_PITCH - 7;
  eq(row.map((b) => Math.round(b.w * 1e6) / 1e6), [1, 2, 3, 4].map(() => Math.round(wide * 1e6) / 1e6), 'from the front, each rack of the 800 mm row is 800 mm wide');
  eq(row.slice(1).map((b, i) => Math.round((b.x - (row[i].x + row[i].w)) * 1e6) / 1e6), [7, 7, 7], 'and they stand end to end, as racks one tile wide do');
  eq(row.map((b) => b.y), [row[0].y, row[0].y, row[0].y, row[0].y], 'on one line');
  const planRow = row800('south', 'top-left', 'left', [1, 2, 3, 4]);
  layout(planRow.root, undefined, { plan: true });
  const above = ['R/r1', 'R/r2', 'R/r3', 'R/r4'].map((k) => get(planRow, k).box);
  eq(above.map((b, i) => Math.round(((b.x - above[0].x) / PLAN_PITCH - (row[i].x - row[0].x) / TILE_PITCH) * 1e9) / 1e9), [0, 0, 0, 0],
     'and from the front each stands as far along the line as it does from above');
  const halfFront = front(tileRoom(['rack a u=42 grid=A1 facing=south footprint=300x600mm', 'rack b u=42 grid=A1 facing=south footprint=300x600mm']), ['a', 'b']);
  eq([halfFront.map((b) => b.w), halfFront[1].x - halfFront[0].x], [[TILE_PITCH / 2 - 7, TILE_PITCH / 2 - 7], TILE_PITCH / 2],
     'two half-tile racks on one tile, from the front: half a tile apart, each as wide as half a tile');
  const whole = front(tileRoom(['rack p1 u=42 grid=A1', 'rack p2 u=42 grid=A2 facing=south', 'rack p3 u=42 grid=A3 facing=north flush=right']), ['p1', 'p2', 'p3']);
  eq([whole.map((b) => b.w), whole[1].x - whole[0].x, whole[2].x - whole[1].x], [[RACK_W, RACK_W, RACK_W], TILE_PITCH, TILE_PITCH],
     'racks a tile wide, from the front, exactly as they always were: RACK_W wide, a tile apart');

  // Export plan puts every rack and device where the plan view does.
  const samePlace = (m) => {
    layout(m.root, undefined, { plan: true });
    const paper = floorPlan(m, { date: '2026-12-09' });
    const drawn = new Map();
    for (const sheet of paper.sheets) {
      for (const item of sheet.items) {
        if (item.t !== 'poly' || !item.key || !item.fill) continue;
        const xs = item.pts.map((p) => p[0]);
        const ys = item.pts.map((p) => p[1]);
        drawn.set(item.key, { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
      }
    }
    const bad = [];
    let n = 0;
    for (const room of tileRooms(m)) {
      const T = room.tiles.mm;
      const on = m.all.filter((el) => el.cover && el.box && drawn.has(el.key) && el.key.startsWith(`${room.key}/`));
      if (!on.length) continue;
      const [p0, b0] = [drawn.get(on[0].key), on[0].box];
      for (const el of on) {
        const p = drawn.get(el.key);
        const b = el.box;
        const r = (v) => Math.round(v * 1e6) / 1e6;
        const fromPaper = [r((p.x - p0.x) / T), r((p.y - p0.y) / T), r(p.w / T), r(p.h / T)];
        const fromPlan = [r((b.x - b0.x) / PLAN_PITCH), r((b.y - b0.y) / PLAN_PITCH), r((b.w + PLAN_PITCH - RACK_W) / PLAN_PITCH), r((b.h + PLAN_PITCH - RACK_W) / PLAN_PITCH)];
        n++;
        if (JSON.stringify(fromPaper) !== JSON.stringify(fromPlan)) bad.push([el.key, fromPaper, fromPlan]);
      }
    }
    return [n, bad];
  };
  const everything = tileRoom(['node CRAH1 role=crah grid=A1 footprint=300x600mm', 'rack r u=42 grid=A1 facing=south footprint=300x600mm',
    'row R facing=south footprint=800x1070mm', ...LINE.map((n, i) => `  rack r${i + 1} u=42 grid=R${n}`),
    'row M facing=north footprint=300x600mm flush=magnetic', '  rack m1 u=42 grid=E1', '  rack m2 u=42 grid=E2', '  rack m3 u=42 grid=E4']);
  eq(samePlace(everything), [9, []], 'Export plan puts each rack and device that shares a tile, an 800 mm rack and a magnetic one exactly where the plan view does');
  const tilesExample = parseLayout(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  const [n, bad] = samePlace(tilesExample);
  ok(n > 20 && !bad.length, `and every rack and device of examples/tiles.dc (${n} of them; ${JSON.stringify(bad.slice(0, 3))})`);

  // Every example stands every rack where main did: in the corner of its
  // tiles flushOf names, and nothing is reported that was not before. (A
  // rack that shares a tile is new; no example has one.)
  for (const file of readdirSync(join(root, 'examples'), { recursive: true }).filter((f) => f.endsWith('.dc')).sort()) {
    const m = parseLayout(readFileSync(join(root, 'examples', file), 'utf8'));
    const moved = [];
    for (const room of tileRooms(m)) {
      const { flipX, flipY } = room.tiles;
      for (const el of m.all.filter((x) => x.cover && x.key.startsWith(`${room.key}/`))) {
        const f = el.kind === 'rack' ? flushOf(el.facing, flipX, flipY, el.flush) : flushOf(null, flipX, flipY);
        const cols = el.cover.c1 - el.cover.c0 + 1;
        const rows = el.cover.r1 - el.cover.r0 + 1;
        const w = el.span ? el.span.w : 1;
        const h = el.span ? el.span.d : 1;
        const was = { x: f.right ? cols - w : 0, y: f.bottom ? rows - h : 0, w, h };
        const r = (v) => Math.round(v * 1e9) / 1e9;
        if (JSON.stringify([r(el.spot.x), r(el.spot.y), r(el.spot.w), r(el.spot.h)]) !== JSON.stringify([r(was.x), r(was.y), r(was.w), r(was.h)])) moved.push(el.key);
      }
    }
    eq([moved, m.warnings.filter((w) => /already stands? there|magnetic/.test(w))], [[], []], `examples/${file}: every rack and device stands where it did on main`);
  }
}

// ---------------------------------- the floor itself, and what stands on it (DV-024)
// A layout=tiles room's line can say what its floor is: extent=, how big (one
// rectangle of tiles), outline=, its shape where that is not a rectangle (the
// rectangles it is made of), and what is on it that is not a rack: columns=,
// doors= and nogo= (tiles kept clear). A node outside any rack -- a CRAH, a
// PDU, a UPS -- stands on a tile with grid= as a rack does, and is drawn in
// both views. A rack or device on a column, a door, a tile kept clear or off
// the floor is reported, and drawn there all the same.
{
  const room = (line, lines = []) => parseLayout(['dc D', `  ${line}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const plan = (m, isVisible) => layout(m.root, isVisible, { plan: true });
  const allBoxes = (m) => JSON.stringify(m.all.map((el) => [el.key, el.box]));
  const bare = (a) => a && { r0: a.r0, c0: a.c0, r1: a.r1, c1: a.c1 };

  // Tiles, and ranges of them, as grid= writes a tile.
  eq(['C5', 'A1..Z40', 'Z40..A1', 'A40:Z1', ' b2 ', 'AA10'].map(readTileArea).map(bare), [
    { r0: 3, c0: 5, r1: 3, c1: 5 }, { r0: 1, c0: 1, r1: 26, c1: 40 }, { r0: 1, c0: 1, r1: 26, c1: 40 },
    { r0: 1, c0: 1, r1: 26, c1: 40 }, { r0: 2, c0: 2, r1: 2, c1: 2 }, { r0: 27, c0: 10, r1: 27, c1: 10 },
  ], 'a tile, or two corners either way round, with .. or :, in any case');
  eq(['', 'C', '5', 'C5..D6..E7', 'C5..', '1A', 'ABC1', 'C5-D6', null, undefined].map(readTileArea), Array(10).fill(null),
     'and nothing else');
  eq(['A0', 'A10001', 'A1..A0'].map(readTileArea), ['range', 'range', 'range'], 'a tile no room can have is out of range');
  eq(FLOOR_KEYS, ['extent', 'outline', 'columns', 'doors', 'nogo'], 'the five keys of the floor');

  // What of an area a shape leaves out: the first tile, by row then number.
  const A = (r0, c0, r1, c1) => ({ r0, c0, r1, c1 });
  eq(tileOutside(A(1, 1, 2, 2), [A(1, 1, 2, 2)]), null, 'an area its shape covers has nothing outside it');
  eq(tileOutside(A(1, 1, 2, 2), [A(1, 1, 1, 2)]), { row: 2, col: 1 }, 'the first tile left out, row by row');
  eq(tileOutside(A(1, 1, 3, 3), [A(1, 1, 3, 1), A(1, 2, 1, 3), A(2, 2, 3, 3)]), null, 'however many pieces cover it');
  eq(tileOutside(A(2, 2, 3, 4), [A(1, 1, 3, 3)]), { row: 2, col: 4 }, 'part of it out');
  eq(tileOutside(A(5, 5, 5, 5), []), { row: 5, col: 5 }, 'no shape covers nothing');
  const t0 = Date.now();
  eq(tileOutside(A(1, 1, 260, 10000), [A(1, 1, 130, 10000), A(131, 1, 260, 10000)]), null, 'a hall of millions of tiles');
  ok(Date.now() - t0 < 50, 'is worked out by its rectangles, not tile by tile');

  // The walls round a floor made of rectangles, in the page's tile lines.
  eq(wallsOf([]), [], 'no floor, no wall');
  eq(wallsOf([{ i0: 0, i1: 1, j0: 0, j1: 1 }]), [
    { x0: 0, y0: 0, x1: 2, y1: 0 }, { x0: 0, y0: 2, x1: 2, y1: 2 }, { x0: 0, y0: 0, x1: 0, y1: 2 }, { x0: 2, y0: 0, x1: 2, y1: 2 },
  ], 'a square of four tiles: four walls, each one straight run');
  const len = (ws) => ws.reduce((s, w) => s + Math.abs(w.x1 - w.x0) + Math.abs(w.y1 - w.y0), 0);
  const ell = wallsOf([{ i0: 0, i1: 1, j0: 0, j1: 2 }, { i0: 2, i1: 3, j0: 0, j1: 0 }]);
  eq([ell.length, len(ell), ell.every((w) => w.x0 === w.x1 || w.y0 === w.y1)], [6, 14, true], 'an L: six walls, all the way round');
  eq(wallsOf([{ i0: 0, i1: 1, j0: 0, j1: 1 }, { i0: 0, i1: 1, j0: 1, j1: 2 }]).length, 4, 'two rectangles that overlap are one floor, with no wall between');
  const ring = wallsOf([{ i0: 0, i1: 0, j0: 0, j1: 2 }, { i0: 2, i1: 2, j0: 0, j1: 2 }, { i0: 1, i1: 1, j0: 0, j1: 0 }, { i0: 1, i1: 1, j0: 2, j1: 2 }]);
  eq([ring.length, len(ring)], [8, 16], 'a floor round a hole has walls round the hole too');

  // The room line: read, and what cannot be is reported and left out.
  const good = room('room H layout=tiles extent=A1..E10 outline=A1..E6,A7..C10 columns=B2,D5..D6 doors=E1 nogo=C9..C10');
  eq(good.warnings, [], 'a room line with all five parses clean');
  const fl = good.byKey.get('D/H').tiles.floor;
  eq([bare(fl.extent), fl.outline.map(bare), fl.columns.map(bare), fl.doors.map(bare), fl.nogo.map(bare), fl.shape === fl.outline],
     [A(1, 1, 5, 10), [A(1, 1, 5, 6), A(1, 7, 3, 10)], [A(2, 2, 2, 2), A(4, 5, 4, 6)], [A(5, 1, 5, 1)], [A(3, 9, 3, 10)], true],
     'each as its rectangles of tiles; the floor is the outline');
  eq(room('room H layout=tiles extent=A1..B2').byKey.get('D/H').tiles.floor.shape.map(bare), [A(1, 1, 2, 2)], 'or the extent, without one');
  eq(room('room H layout=tiles columns=B2').byKey.get('D/H').tiles.floor.shape, null, 'and neither, with only marks on it');
  eq(room('room H layout=tiles', ['rack r grid=A1']).byKey.get('D/H').tiles.floor, null, 'a room line that says nothing of its floor has none');
  const how = 'write a tile as C5, or a range of tiles as its two corners, A1..Z40';
  eq(room('room H layout=tiles extent=A1..B2,C3..D4 columns=C5,foo outline=A1..C3,X nogo=A0 doors=,').warnings, [
    'line 2: "H": extent=A1..B2,C3..D4 is more than one rectangle of tiles -- write a floor that is not one rectangle as outline=, '
      + 'such as outline=A1..Z20,A21..M40; ignored, so the room is as big as what stands in it',
    `line 2: "H": X in outline=A1..C3,X is not a tile or a range of tiles -- ${how}; left out of the outline`,
    `line 2: "H": foo in columns=C5,foo is not a tile or a range of tiles -- ${how}; left out`,
    `line 2: "H": doors= names no tile -- ${how}; ignored`,
    'line 2: "H": nogo=A0 is outside the tiles a room can have (A1 to ZZZZZZZZZZ10000) -- left out',
    'line 2: "H": C5 in columns=C5,foo is outside the room\'s outline -- drawn there all the same',
  ], 'each value that is not a tile or a range is reported, once, and what is left is used');
  eq(room('room H layout=tiles extent=A1..C3 outline=A1..D3,A1..B4').warnings, [
    'line 2: "H": A1..D3 in outline=A1..D3,A1..B4 reaches past extent=A1..C3, to tile D1 -- the room is drawn as big as both',
    'line 2: "H": A1..B4 in outline=A1..D3,A1..B4 reaches past extent=A1..C3, to tile A4 -- the room is drawn as big as both',
  ], 'an outline past the extent is reported');
  eq(room('room H layout=tiles extent=A1..C3 columns=D1 nogo=C3..D4 doors=A1').warnings, [
    'line 2: "H": columns=D1 is outside the room\'s extent -- drawn there all the same',
    'line 2: "H": nogo=C3..D4 reaches outside the room\'s extent, at tile C4 -- drawn there all the same',
  ], 'and so is a column, door or tile kept clear off the floor');
  eq(room('room H extent=A1..C3 columns=D1', ['rack r u=42']).warnings, [
    'line 2: "H": extent= is part of the floor of a room with layout=tiles, and this line has none -- ignored',
    'line 2: "H": columns= is part of the floor of a room with layout=tiles, and this line has none -- ignored',
  ], 'a room that is not a tile room has no floor to describe');
  eq(room('room H layout=tiles', ['row R columns=A1', '  rack r grid=A1 nogo=B2']).warnings, [
    'line 3: "R": columns= is part of the floor of a room, and goes on the line of room "H" (layout=tiles) -- ignored here',
    'line 4: "r": nogo= is part of the floor of a room, and goes on the line of room "H" (layout=tiles) -- ignored here',
  ], 'and the floor goes on the room\'s own line, not under it');
  eq(parseLayout(['dc D', '  room H layout=tiles', '    rack r grid=A1', '#~detail D/H extent=A1..B2 nogo=A1'].join('\n')).warnings, [
    'line 4: #~detail D/H: extent= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
    'line 4: #~detail D/H: nogo= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored',
  ], 'a details line may not set it');
  ok(FLOOR_KEYS.every((k) => DETAIL_REFUSED.has(k) && STANDARD_KEYS.has(k)), 'all five are keys a details line may not set, and dccompact keeps on their line');

  // Equipment on the floor: a node outside any rack, at its tile.
  const kit = room('room H layout=tiles', ['rack r grid=A1', '  node n grid=B1 footprint=2x1 front_grid=B2', 'node c grid=A1',
    'node d grid=C1 footprint=2x1', 'rack s grid=C2', 'node e grid=D', 'node f footprint=9x9', 'node g', 'row R', '  node p grid=E1']);
  eq(kit.warnings, [
    'line 4: "n": grid= and front_grid= stand a rack, or a device outside any rack, at its tile, and this node is in rack "r", which stands on the floor for it -- ignored',
    'line 4: "n": footprint= is the floor a rack, or a device outside any rack, covers, and this node is in rack "r", which stands on the floor for it -- ignored',
    'line 5: node "c" is on tile A1 in room "H" (layout=tiles), and rack "r" (line 3) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "c" is drawn beside the grid',
    'line 7: rack "s" is on tile C2 in room "H" (layout=tiles), and node "d" (line 6) already stands there -- racks and devices may share a tile, but not overlap, and it fits nowhere in its tiles, so "s" is drawn beside the grid',
    'line 8: node "e": grid=D is not a floor tile -- write its row letters and then its tile number, such as grid=R154 -- drawn beside the grid',
    'line 9: node "f" in room "H" (layout=tiles) has no grid= -- drawn beside the grid',
  ], 'a node in a rack is placed by its rack; one on a tile already taken, or with half a tile, is reported');
  const kh = kit.byKey.get('D/H');
  eq([kh.tiles.racks.map((el) => el.id), kh.tiles.devices.map((el) => el.id)], [['r'], ['d', 'p']],
     'the floor\'s devices are the nodes outside any rack that stand on a tile, in a row or not');
  eq([kit.byKey.get('D/H/d').tile, kit.byKey.get('D/H/d').span, kit.byKey.get('D/H/R/p').tile, kit.byKey.get('D/H/g').tile],
     [{ row: 3, col: 1 }, { cols: 2, rows: 1, w: 2, d: 1 }, { row: 5, col: 1 }, undefined],
     'each at its tile, at its footprint; one that names none is not on the floor, and nothing is said of it');
  eq(kit.byKey.get('D/H/r/n').tile, undefined, 'a node in a rack never stands on a tile of its own');

  // A line of any kind of its own with nothing under it is a device too: a
  // crah, a pdu, a ups. A line with lines under it holds what stands on the
  // floor, and so does a row, a room or a dc, whatever is under it; a node
  // stands whatever is under it, as it did.
  const kinds = room('room H layout=tiles', ['crah C1 grid=A1 footprint=2x1', 'ups U1 u=40 grid=B1', 'pdu [1..2] grid=C{id}',
    'cage K grid=D1', '  rack k1 grid=D2', 'row E grid=E1', 'rack r grid=F1', '  pdu inner grid=F2', 'node n grid=G1', '  node s', 'rpp R9']);
  const holds = 'so it holds what stands on the floor -- ignored; it goes on the line of each rack or device in it';
  eq(kinds.warnings.filter((w) => /grid=/.test(w)), [
    `line 6: "K": grid= stands a rack, or a device outside any rack, at its tile, and this cage has lines under it, ${holds}`,
    'line 8: "E": grid= stands a rack, or a device outside any rack, at its tile, and this is a row -- ignored; it goes on the line of each rack or device in it',
    'line 10: "inner": grid= stands a rack, or a device outside any rack, at its tile, and this pdu is in rack "r", which stands on the floor for it -- ignored',
  ], 'a line with lines under it, an empty row and a device in a rack are reported; devices of a kind of their own are not');
  const kh2 = kinds.byKey.get('D/H');
  eq(kh2.tiles.devices.map((el) => `${el.kind} ${el.id}`), ['crah C1', 'ups U1', 'pdu 1', 'pdu 2', 'node n'],
     'a crah, a ups and both pdus of a range stand on the floor, and a node with a line under it still does');
  eq([kh2.tiles.racks.map((el) => el.id), kinds.byKey.get('D/H/K').tile, kinds.byKey.get('D/H/E').tile, kinds.byKey.get('D/H/R9').tile],
     [['k1', 'r'], undefined, undefined, undefined], 'what a cage holds stands; the cage, the row and a device that gives no tile do not');
  layout(kinds.root);
  const kb = (k) => kinds.byKey.get(`D/H/${k}`).box;
  eq([kb('U1').w, kb('U1').h, kb('C1').h], [RACK_W, 40 * U_PX, 42 * U_PX], 'from the front, a cabinet as tall as its u= (or 42U), as a node is');
  plan(kinds);
  eq([kb('C1').w, kb('C1').h, kinds.byKey.get('D/H/C1').footprint], [planSize(kinds.byKey.get('D/H/C1')).w, RACK_W, true], 'from above, its footprint');

  // A rack or device where the floor says nothing should be: reported, and drawn there.
  const marked = room('room H layout=tiles columns=B2 nogo=B4 doors=A1 outline=A1..B5,C1..C2',
    ['rack r grid=B2', 'rack q grid=B3 footprint=2x1', 'node c grid=A1', 'rack o grid=C3', 'rack z grid=C1 footprint=1x2', 'rack k grid=A3']);
  const there = 'in room "H" (layout=tiles)';
  eq(marked.warnings, [
    `line 3: rack "r" is on tile B2 ${there}, where columns= puts a column -- drawn there all the same`,
    `line 4: rack "q" covers tile B4 ${there}, which nogo= keeps clear -- drawn there all the same`,
    `line 5: node "c" is on tile A1 ${there}, where doors= puts a door -- drawn there all the same`,
    `line 6: rack "o" is on tile C3 ${there}, which is outside its outline -- drawn there all the same`,
    `line 7: rack "z" covers tile D1 ${there}, which is outside its outline -- drawn there all the same`,
  ], 'on a column, a tile kept clear, a door, or off the outline: each reported, the first such tile');
  eq(['r', 'q', 'c', 'o', 'z', 'k'].map((id) => marked.byKey.get(`D/H/${id}`).tile),
     [{ row: 2, col: 2 }, { row: 2, col: 3 }, { row: 1, col: 1 }, { row: 3, col: 3 }, { row: 3, col: 1 }, { row: 1, col: 3 }],
     'and each still stands where its line says');
  eq(room('room H layout=tiles extent=A1..B2', ['rack r grid=C1']).warnings,
     [`line 3: rack "r" is on tile C1 ${there}, which is outside its extent -- drawn there all the same`], 'off the extent too');
  eq(room('room H layout=tiles extent=A1..B2 columns=C1', ['rack r grid=C1']).warnings.slice(-1),
     [`line 3: rack "r" is on tile C1 ${there}, which is outside its extent -- drawn there all the same`],
     'off the floor and on a column: off the floor is what is said');

  // The grid: as big as the extent and the outline, from either side; from
  // above as far as anything marked on it too.
  const grid = (m) => {
    const g = m.byKey.get('D/H').tileView.grid;
    return [g.rows, g.cols, g.rowMin, g.colMin];
  };
  const big = room('room H layout=tiles extent=A1..E10', ['rack r grid=B2']);
  layout(big.root);
  eq(grid(big), [5, 10, 1, 1], 'extent=A1..E10: five lines of ten tiles from the front');
  plan(big);
  eq(grid(big), [5, 10, 1, 1], 'and from above');
  const shaped = room('room H layout=tiles outline=B2..C4,D2..F3 columns=H9', ['rack r grid=C3']);
  layout(shaped.root);
  eq(grid(shaped), [5, 3, 2, 2], 'an outline: as far as its rectangles reach; a column off it adds nothing from the front');
  plan(shaped);
  eq(grid(shaped), [7, 8, 2, 2], 'from above it does: it is drawn');
  const empty = room('room H layout=tiles extent=A1..C3');
  layout(empty.root);
  eq(grid(empty), [3, 3, 1, 1], 'a hall with nothing in it yet is drawn its own size');
  ok(empty.byKey.get('D/H').box.h > 3 * 42 * U_PX, 'its lines as tall as a rack, from the front');
  plan(empty);
  eq([grid(empty), empty.byKey.get('D/H').tileView.floor.walls.length], [[3, 3, 1, 1], 4], 'and from above, walls and all');
  const stub = room('room H layout=tiles columns=B2');
  layout(stub.root);
  eq(stub.byKey.get('D/H').tileView, undefined, 'one that says only where a column is has no size: it is drawn as an empty room was');

  // A file that says none of it draws as before; a floor that adds no tile
  // moves nothing either.
  const lines = ['row A', '  rack a1 grid=A1', '  rack a2 grid=A2 footprint=1x2', 'row C', '  rack c1 grid=C1', '  rack c3 grid=C3', 'node x'];
  const plainRoom = room('room H layout=tiles', lines);
  const sameRoom = room('room H layout=tiles extent=A1..C3 columns=B3 doors=C2 nogo=B1', lines);
  eq(sameRoom.warnings, [], 'a floor that agrees with what stands on it parses clean');
  layout(plainRoom.root);
  layout(sameRoom.root);
  eq([plainRoom.byKey.get('D/H').tileView.floor, plainRoom.byKey.get('D/H').tiles.devices], [null, []], 'without the keys there is no floor and no device');
  eq(allBoxes(sameRoom), allBoxes(plainRoom), 'from the front a floor that adds no tile moves nothing');
  plan(plainRoom);
  plan(sameRoom);
  eq(allBoxes(sameRoom), allBoxes(plainRoom), 'and from above neither');
  eq(plainRoom.byKey.get('D/H').tileView.floor, null, 'and without the keys nothing of the floor is drawn');
  eq(plainRoom.byKey.get('D/H/x').tile, undefined, 'a node with no tile is beside the grid, as it was');

  // Devices: from the front a cabinet on its tile, as tall as its u= (or a
  // 42U rack's slots), standing on the floor of its line as the racks do;
  // from above its footprint, exactly where a rack's would be.
  const devs = room('room H layout=tiles', ['rack a u=42 grid=A1', 'node c u=20 grid=A2', 'node d grid=A3', 'node e grid=A4 footprint=2x1']);
  eq(devs.warnings, [], 'racks and devices side by side parse clean');
  layout(devs.root);
  const db = (k) => devs.byKey.get(`D/H/${k}`).box;
  eq([db('c').w, db('c').h, db('d').w, db('d').h], [RACK_W, 20 * U_PX, RACK_W, 42 * U_PX], 'from the front, a cabinet as tall as its u=, or 42U');
  eq(['c', 'd', 'e'].map((k) => db(k).y + db(k).h), Array(3).fill(db('a').y + db('a').h), 'standing on the floor the rack stands on');
  eq(db('c').x - db('a').x, devs.byKey.get('D/H').tileView.grid.colPitch, 'one tile along');
  ok(devs.byKey.get('D/H').tileView.items.includes(devs.byKey.get('D/H/e')), 'and drawn with the racks');
  for (const start of TILE_STARTS) {
    const asDevice = room(`room H layout=tiles tile_start=${start}`, ['rack a grid=B2', 'node e grid=A4 footprint=2x3']);
    const asRack = room(`room H layout=tiles tile_start=${start}`, ['rack a grid=B2', 'rack e grid=A4 footprint=2x3']);
    plan(asDevice);
    plan(asRack);
    eq(allBoxes(asDevice).replace(/D\/H\/e/g, 'E'), allBoxes(asRack).replace(/D\/H\/e/g, 'E'),
       `from above, a device is exactly where a rack of its footprint would be (${start})`);
  }
  plan(devs);
  eq([db('e').w, db('e').h], [planSize(devs.byKey.get('D/H/e')).w, RACK_W], 'its footprint, two tiles across');
  eq(devs.byKey.get('D/H/e').shown, [], 'not its contents');

  // The aisles stay between the racks when the floor is bigger than they are.
  for (const start of TILE_STARTS) {
    const ab = (extra) => {
      const m = room(`room H layout=tiles tile_start=${start}${extra}`, ['rack a grid=B2 facing=south', 'rack d grid=D2 facing=north']);
      plan(m);
      const h = m.byKey.get('D/H');
      const [a] = h.tileView.aisles;
      const r = m.byKey.get('D/H/a').box;
      return a && [a.kind, a.lines.join(''), h.box.x + a.box.x - r.x, h.box.y + a.box.y - r.y, a.box.w, a.box.h];
    };
    eq(ab(' extent=A1..G9'), ab(''), `the aisle is where it was against its racks, in a hall bigger than they are (${start})`);
  }

  // From above: the walls along the middle of the gap round the floor's
  // edge tiles, each column, door and tile kept clear on its tiles, a door's
  // opening where it meets the wall; from the front none of it.
  const drawn = room('room H layout=tiles extent=A1..C3 doors=A1,B1,B2,C2..C3 columns=B3 nogo=A2..A3');
  plan(drawn);
  const dh = drawn.byKey.get('D/H');
  const g = dh.tileView.grid;
  const f = dh.tileView.floor;
  const tileBox = (i, j, n = 1, k = 1) => ({ x: g.x + j * g.colPitch, y: g.y + i * g.rowPitch, w: (k - 1) * g.colPitch + RACK_W, h: (n - 1) * g.rowPitch + RACK_W });
  const gap = (g.colPitch - RACK_W) / 2;
  eq(f.walls, [
    { x0: g.x - gap, y0: g.y - gap, x1: g.x + 3 * g.colPitch - gap, y1: g.y - gap },
    { x0: g.x - gap, y0: g.y + 3 * g.rowPitch - gap, x1: g.x + 3 * g.colPitch - gap, y1: g.y + 3 * g.rowPitch - gap },
    { x0: g.x - gap, y0: g.y - gap, x1: g.x - gap, y1: g.y + 3 * g.rowPitch - gap },
    { x0: g.x + 3 * g.colPitch - gap, y0: g.y - gap, x1: g.x + 3 * g.colPitch - gap, y1: g.y + 3 * g.rowPitch - gap },
  ], 'four walls round three by three tiles, in the gap outside them');
  eq([f.columns, f.nogo], [[tileBox(1, 2)], [tileBox(0, 1, 1, 2)]], 'a column on its tile, the tiles kept clear on theirs');
  eq(f.doors.map((d) => d.box), [tileBox(0, 0), tileBox(1, 0), tileBox(1, 1), tileBox(2, 1, 1, 2)], 'each door on its tiles');
  eq(f.doors.map((d) => d.openings.length), [2, 1, 0, 2], 'a door in a corner opens both walls, one in the middle of the floor none');
  eq(f.doors[1].openings, [{ x0: g.x - gap, y0: g.y + g.rowPitch - gap, x1: g.x - gap, y1: g.y + 2 * g.rowPitch - gap }],
     'the opening is the stretch of wall beside the door');
  const flipped = room('room H layout=tiles tile_start=bottom-right extent=A1..C3 columns=A1 doors=C3');
  plan(flipped);
  const ff = flipped.byKey.get('D/H').tileView;
  eq([ff.floor.columns[0].x, ff.floor.columns[0].y], [ff.grid.x + 2 * ff.grid.colPitch, ff.grid.y + 2 * ff.grid.rowPitch],
     'tile_start= turns the marks with the tiles: A1 is at the bottom right');
  eq([ff.floor.doors[0].box.x, ff.floor.doors[0].box.y, ff.floor.doors[0].openings.length], [ff.grid.x, ff.grid.y, 2], 'and C3 at the top left');
  layout(drawn.root);
  eq(dh.tileView.floor, null, 'from the front the floor is not drawn: walls and marks are a plan');

  // The renderer: the floor's tiles only inside its outline; then the tiles
  // kept clear (hatched), the doors and the columns, named; then the walls.
  const sinkOf = (model, { scale = 2 } = {}) => {
    const draw = new Renderer({ getContext: () => null }, { ...viewOf(model), activeOverlays: [], dimUnmatched: false });
    const seen = { rects: 0, filled: [], printed: [], strokes: [], moves: 0 };
    const sink = new Proxy({}, {
      get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : () => {}),
      set: (t, k, v) => { t[k] = v; return true; },
    });
    sink.fillRect = (...r) => seen.filled.push([sink.fillStyle, ...r]);
    sink.fillText = (text) => seen.printed.push(text);
    sink.moveTo = () => { seen.moves++; };
    sink.stroke = () => { seen.strokes.push([sink.strokeStyle, seen.moves]); seen.moves = 0; };
    sink.beginPath = () => { seen.moves = 0; };
    draw.ctx = sink;
    draw.camera.scale = scale;
    draw.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
    draw.stats = { drawn: 0 };
    const tiles = draw.drawTileFloor.bind(draw);
    draw.drawTileFloor = (...args) => {
      const rect = sink.rect;
      sink.rect = () => { seen.rects++; };
      tiles(...args);
      sink.rect = rect;
    };
    const marks = draw.drawFloorMarks.bind(draw);
    seen.marks = 0;
    draw.drawFloorMarks = (...args) => { seen.marks++; marks(...args); };
    draw.drawElement(model.root);
    return seen;
  };
  const hall = room('room H layout=tiles outline=A1..B5,C1..C2 columns=B2 doors=A3 nogo=B4..B5', ['rack r grid=A1', 'node crah grid=C1 footprint=2x1']);
  eq(hall.warnings, [], 'a hall with an outline, a column, a door, tiles kept clear and a CRAH parses clean');
  plan(hall);
  const seen = sinkOf(hall);
  eq([seen.marks, seen.rects], [1, 12], 'from above the floor is drawn: twelve tiles, those inside the outline, not fifteen');
  const at = (b) => [b.x + hall.byKey.get('D/H').box.x, b.y + hall.byKey.get('D/H').box.y, b.w, b.h];
  const hf = hall.byKey.get('D/H').tileView.floor;
  const fills = (colour) => seen.filled.filter(([c]) => c === colour).map(([, ...r]) => r);
  eq([fills(THEME.column), fills(THEME.doorFill), fills(THEME.nogoFill)], [[at(hf.columns[0])], [at(hf.doors[0].box)], [at(hf.nogo[0])]],
     'the column, the door and the tiles kept clear, each filled on its own tiles');
  ok(seen.printed.includes('no-go') && seen.printed.includes('door'), `and named  (${seen.printed.join(', ')})`);
  eq(seen.strokes.filter(([c]) => c === THEME.wall).map(([, n]) => n), [hf.walls.length], 'the walls, in one stroke');
  eq([hf.walls.length, seen.strokes.filter(([c]) => c === THEME.door).map(([, n]) => n)], [6, [1]], 'six walls round the L, and the door\'s opening in its own colour');
  ok(seen.strokes.some(([c]) => c === THEME.nogoLine) && seen.strokes.some(([c]) => c === THEME.columnLine), 'the hatching and the column\'s cross');
  layout(hall.root);
  eq(sinkOf(hall).marks, 0, 'from the front none of it is drawn');
  plan(plainRoom);
  const before = sinkOf(plainRoom);
  eq([before.marks, before.rects], [0, 9], 'a room that says nothing of its floor draws every tile of its grid, as before, and no marks');

  // The example hall: an outline with a corner cut out, two columns, a door,
  // a strip kept clear and two CRAH units, all on the floor and none in the way.
  const ex = parseLayout(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  eq(ex.warnings, [], 'examples/tiles.dc loads clean with its floor');
  const exHall = ex.byKey.get('B42/HC42');
  eq([exHall.tiles.devices.map((el) => el.id), exHall.tiles.floor.outline.length, exHall.tiles.floor.columns.length,
    exHall.tiles.floor.doors.length, exHall.tiles.floor.nogo.length], [['CRAH1', 'CRAH2', 'PDU1'], 2, 2, 1, 1],
     'two CRAH units and a PDU on the floor; an outline of two rectangles, two columns, a door, a strip kept clear');
  plan(ex);
  eq([exHall.tileView.floor.walls.length, exHall.tileView.floor.doors[0].openings.length], [6, 1], 'from above: six walls, the door an opening in one');
  ok(sinkOf(ex, { scale: 1 }).marks === 1, 'and drawn');

  // dccompact keeps the floor on the room's line and the devices on theirs.
  const text = ['dc D', '  room H layout=tiles extent=A1..C4 columns=B2 doors=C1 nogo=A4', '    row A',
    ...[1, 2, 3].map((n) => `      rack a${n} u=42 serial=SN${n} grid=A${n}`), '    node crah1 role=crah serial=SN9 grid=C3 footprint=2x1',
    '    node crah2 role=crah serial=SN8 grid=B3'].join('\n');
  eq(parseLayout(text).warnings, [], 'a hall for dccompact parses clean');
  const short = compactLayout(text).text;
  eq(sameDrawing(short, text), null, 'dccompact on a hall with a floor and devices on it draws the same');
  ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\b(extent|outline|columns|doors|nogo|grid|footprint)=/.test(l)),
     'and moves none of it into the details part');
  const shortHall = parseLayout(short).byKey.get('D/H');
  eq([shortHall.tiles.devices.map((el) => el.id), bare(shortHall.tiles.floor.extent)], [['crah1', 'crah2'], A(1, 1, 3, 4)], 'the devices still stand, the floor is as big');

  // The editor offers the five keys, and the Syntax panel shows them.
  const offer = (t) => (suggestionsFor(t, t.length) || { options: [] }).options.map((o) => o.text);
  ok(FLOOR_KEYS.every((k) => offer('dc D\n  room H layout=tiles ').includes(`${k}=`)), 'the editor offers the five on a room line');
  ok(['grid=', 'footprint='].every((k) => offer('dc D\n  room H layout=tiles\n    node n ').includes(k)), 'and grid= and footprint= on a node line');
  ok(!offer('dc D\n  room H\n#~detail D/H foo=1 ').some((t) => FLOOR_KEYS.some((k) => t.startsWith(`${k}=`))), 'and never on a details line');
  const snippets = referenceSnippets();
  ok(FLOOR_KEYS.every((k) => snippets.some((s) => new RegExp(`\\b${k}=[A-Z]`).test(s))), 'the Syntax panel shows each with a value');
  ok(snippets.some((s) => /^node \S+ .*\bgrid=[A-Z]+\d/.test(s)), 'and a node standing on the floor');
  ok(snippets.some((s) => /^(?!node |rack )[a-z]+ \S+ .*\bgrid=[A-Z]+\d/.test(s)), 'and a device of a kind of its own');
}

// ------------------------------------------- the floor plan as a drawing (DV-025)
// Export plan, and tools/dcplan: every layout=tiles room seen from above, at
// its real size in millimetres, as DXF (for a CAD program) or an SVG sheet
// (to print at the scale it states). A drawing pass of its own, from the
// tiles alone: nothing loaded, filtered or closed changes it.
{
  // A DXF file read back: its sections, and its entities with their group codes.
  const dxfRead = (text) => {
    const lines = text.split('\n');
    if (lines[lines.length - 1] === '') lines.pop();
    const pairs = [];
    for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([lines[i].trim(), lines[i + 1]]);
    const sections = pairs.filter(([c], k) => c === '2' && pairs[k - 1] && pairs[k - 1][1] === 'SECTION').map(([, v]) => v);
    const at = pairs.findIndex(([c, v], k) => c === '2' && v === 'ENTITIES' && pairs[k - 1][1] === 'SECTION');
    const entities = [];
    let cur = null;
    for (let k = at + 1; k < pairs.length; k++) {
      const [c, v] = pairs[k];
      if (c === '0') {
        if (v === 'ENDSEC') break;
        if (v === 'VERTEX' && cur) { cur.vertices.push({}); continue; }
        if (v === 'SEQEND') { cur = null; continue; }
        cur = { type: v, codes: {}, vertices: [] };
        entities.push(cur);
        continue;
      }
      if (!cur) continue;
      const into = cur.vertices.length ? cur.vertices[cur.vertices.length - 1] : cur.codes;
      if (!(c in into)) into[c] = v;
    }
    const layers = [];
    for (let k = 0; k + 2 < pairs.length; k++) if (pairs[k][0] === '0' && pairs[k][1] === 'LAYER' && pairs[k + 1][0] === '2') layers.push(pairs[k + 1][1]);
    return { lines, pairs, sections, entities, layers };
  };
  // A closed polyline's box, in the DXF's own millimetres.
  const boxOf = (e) => {
    const xs = e.vertices.map((v) => Number(v['10']));
    const ys = e.vertices.map((v) => Number(v['20']));
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };
  // Well-formed XML, near enough to tell: every tag closed in order, and
  // every & an entity.
  const wellFormed = (xml) => {
    const body = xml.replace(/^<\?xml[^?]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
    const stack = [];
    for (const m of body.matchAll(/<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g)) {
      if (m[1]) { if (stack.pop() !== m[2]) return `</${m[2]}> closes the wrong tag`; } else if (!m[4]) stack.push(m[2]);
    }
    if (stack.length) return `${stack.join(', ')} left open`;
    if (/<(?![\/A-Za-z!?])/.test(body)) return 'a bare <';
    if (/&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(body)) return 'a bare &';
    const tags = body.match(/<[^>]*>/g) || [];
    if (tags.join('').length + body.replace(/<[^>]*>/g, '').length !== body.length) return 'unbalanced angle brackets';
    return null;
  };
  const DATE = '2026-12-03';
  const hallText = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
  const hall = parseLayout(hallText);
  const plan = floorPlan(hall, { date: DATE, file: 'tiles.dc' });
  const dxf = toDXF(plan);
  const svg = toSVG(plan);
  const D = dxfRead(dxf);

  // The example hall, at 1:50 on A3: every rack its footprint in mm, touching its neighbours.
  eq([plan.paper, plan.sheets.length, plan.sheets[0].scale, plan.sheets[0].w, plan.sheets[0].h], ['A3', 1, 50, 420 * 50, 297 * 50], 'tiles.dc: one A3 sheet, at 1:50, the largest scale it fits');
  const racks = new Map(D.entities.filter((e) => e.type === 'POLYLINE' && e.codes['8'] === 'RACKS').map((e, k) => [hall.byKey.get('B42/HC42').tiles.racks[k].id, boxOf(e)]));
  eq(racks.size, hall.byKey.get('B42/HC42').tiles.racks.length, 'one outline for every rack on a tile');
  const p150 = racks.get('AI_HC_42_P150_56');
  const p151 = racks.get('AI_HC_42_P151_57');
  const q150 = racks.get('AI_HC_42_Q150_62');
  eq([p150.w, p150.h, p151.x - p150.x, p150.x + p150.w === p151.x, q150.y + q150.h === p150.y], [600, 600, 600, true, true],
     'a rack is a 600 mm tile, and racks on neighbouring tiles touch, along a row and across one (DXF y runs up)');
  const [s1, s2] = ['AI_HC_42_R157_68', 'AI_HC_42_R158_69'].map((id) => racks.get(id));
  eq([[s1.w, s1.h], [s2.w, s2.h]], [[600, 1070], [600, 1200]], 'its row\'s footprint=600x1070mm is 600 x 1070, and footprint=1x2 600 x 1200');
  eq([s1.y + s1.h, s1.y > s2.y], [s2.y + s2.h, true],
     'facing south, both backs are on the far edge of their tiles, and spine 1 leaves 130 mm of floor at its front (DXF y runs up)');
  const grid = plan.sheets[0].grids[0];
  const top = plan.model.h;
  eq([p150.x - grid.x, top - (p150.y + p150.h) - grid.y], [600, 600], 'P150 is one tile in from the grid\'s corner at O149, both ways');
  eq([grid.w, grid.h, grid.tile], [11 * 600, 7 * 600, 600], 'the grid: tiles 149 to 159 across, rows O to U down');
  ok(D.entities.some((e) => e.type === 'TEXT' && e.codes['8'] === 'DIMENSIONS' && e.codes['1'] === '6600')
     && D.entities.some((e) => e.type === 'TEXT' && e.codes['8'] === 'DIMENSIONS' && e.codes['1'] === '4200'), 'its overall dimensions, 6600 by 4200');

  // DXF: R12 ASCII, its sections in order, a layer table, millimetres, each
  // group code on a line of its own, and the end.
  eq(D.sections, ['HEADER', 'TABLES', 'BLOCKS', 'ENTITIES'], 'DXF: the four sections, in order');
  ok(D.lines.length % 2 === 0 && D.pairs.every(([c]) => /^-?\d+$/.test(c)), 'every value follows its group code, each on its own line');
  eq(dxf.slice(-12), '0\nENDSEC\n0\nEOF\n'.slice(-12), 'and it ends 0 / EOF');
  ok(dxf.includes('$ACADVER\n1\nAC1009\n') && dxf.includes('$INSUNITS\n70\n4\n'), 'AutoCAD R12, in millimetres');
  ok(/^[\x20-\x7e\n]*$/.test(dxf), 'plain ASCII throughout');
  eq(D.layers, ['0', ...PLAIN_LAYERS.map((l) => l.name)], 'every layer in the layer table');
  ok(D.entities.every((e) => D.layers.includes(e.codes['8'])), 'and every shape on one of them');
  const onLayer = (name) => D.entities.filter((e) => e.codes['8'] === name).length;
  eq(['RACKS', 'RACK-NAMES', 'RACK-FRONTS', 'EQUIPMENT', 'WALLS', 'DOORS', 'COLUMNS', 'NOGO', 'AISLES-COLD', 'GRID', 'GRID-LABELS', 'DIMENSIONS', 'TITLE', 'SCALE', 'TRAYS', 'TRAY-NAMES'].map((l) => onLayer(l) > 0),
     Array(16).fill(true), 'racks, their names and fronts, equipment, walls, doors, columns, no-go, the cold aisle, the grid, its labels, dimensions, title block, scale bar and the cable tray each on a layer');
  eq(onLayer('AISLES-HOT'), 0, 'and no hot aisle, as there is none');
  eq(D.entities.filter((e) => e.type === 'ARC' && e.codes['8'] === 'DOORS').length, 1, 'the door on U150 swings into the hall');

  // The sheet: sized in mm for A3, so it prints at its stated scale, and well formed.
  ok(svg.includes('width="420mm" height="297mm" viewBox="0 0 420 297"'), 'SVG: an A3 sheet in millimetres, one unit a millimetre');
  eq(wellFormed(svg), null, 'well-formed XML');
  ok(PLAIN_LAYERS.filter((l) => l.name !== 'AISLES-HOT').every((l) => svg.includes(`<g id="${l.name.toLowerCase()}"`)), 'each layer a group');
  const rackRect = /<polygon points="([\d.]+),([\d.]+) ([\d.]+),[\d.]+ [\d.]+,([\d.]+)/.exec(svg.slice(svg.indexOf('<g id="racks"')));
  eq([Math.round((rackRect[3] - rackRect[1]) * 50), Math.round((rackRect[4] - rackRect[2]) * 50)], [600, 600], 'a rack is 12 mm on paper: 600 mm at 1:50');
  ok(svg.includes('font-size="2.5"') && /SCALE 1:50 AT A3/.test(svg), 'and it says its scale');

  // The title block, and the notes.
  const titled = D.entities.filter((e) => e.type === 'TEXT' && e.codes['8'] === 'TITLE').map((e) => e.codes['1']);
  ok(['Building 42 (B42)', 'Hall HC (HC42)', 'FLOOR PLAN', '1:50', 'A3 landscape', DATE, 'tiles.dc', `datacenter_visualization ${VERSION}`].every((s) => titled.includes(s)),
     'the title block: site, room, what it is, scale, sheet, date, source file and the viewer\'s version');
  eq(plan.notes, ['Dimensions in millimetres.', 'Hall HC (HC42): tiles 600 mm square.',
    'Cable trays: dashed overhead, solid under the floor; each named with its width and its run round the walls, L.'],
    'the notes: the unit, the tile size, and how a cable tray is drawn');
  ok(D.entities.some((e) => e.type === 'TEXT' && e.codes['8'] === 'SCALE' && e.codes['1'] === 'N'), 'a north arrow');

  // The same file, the same drawing; the date is all that moves.
  eq([toDXF(floorPlan(parseLayout(hallText), { date: DATE, file: 'tiles.dc' })), toSVG(floorPlan(parseLayout(hallText), { date: DATE, file: 'tiles.dc' }))], [dxf, svg], 'the same file draws the same, twice over');
  eq(toDXF(floorPlan(hall, { date: '1999-01-01', file: 'tiles.dc' })).replace('1999-01-01', DATE), dxf, 'and another date changes only the date');

  // Nothing on top of the layout changes it: results, a filter, closed rows, the plan view.
  const busy = parseLayout(hallText);
  layout(busy.root, (el) => !/P15[01]/.test(el.id), { plan: true });
  for (const el of busy.all) if (el.kind === 'row') el.collapsed = true;
  layout(busy.root, (el) => el.kind !== 'node', { plan: false });
  const temps = parseResults(busy.all.filter((el) => el.kind === 'node').map((el, k) => `temp_c\t${el.key}\t${40 + (k % 30)}`).join('\n'));
  bindOverlay(temps.get('temp_c'), busy);
  eq([toDXF(floorPlan(busy, { date: DATE, file: 'tiles.dc' })), toSVG(floorPlan(busy, { date: DATE, file: 'tiles.dc' }))], [dxf, svg],
     'with results loaded, racks hidden and rows closed, the drawing is the same');

  // tile_start= puts A1 in its corner, and a footprint runs on from its tile
  // the way the letters and numbers run; north is the top of the sheet.
  const cornerOf = (start) => {
    const m = parseLayout(['dc D', `  room H layout=tiles tile_start=${start}`, '    rack a grid=A1 footprint=2x1', '    rack c grid=C4'].join('\n'));
    const p = floorPlan(m, { date: DATE });
    const g = p.sheets[0].grids[0];
    const [a] = p.sheets[0].items.filter((it) => it.key === 'D/H/a').map((it) => ({ x: it.pts[0][0] - g.x, y: it.pts[0][1] - g.y, w: it.pts[1][0] - it.pts[0][0], h: it.pts[2][1] - it.pts[1][1] }));
    return [a.x, a.y, a.w, a.h, g.w, g.h];
  };
  eq(TILE_STARTS.map(cornerOf), [
    [0, 0, 1200, 600, 2400, 1800], [1200, 0, 1200, 600, 2400, 1800], [0, 1200, 1200, 600, 2400, 1800], [1200, 1200, 1200, 600, 2400, 1800],
  ], 'A1 at each corner tile_start= names, its footprint running from it along the numbers (y down the sheet here)');
  const front = (start) => floorPlan(parseLayout(['dc D', `  room H layout=tiles tile_start=${start}`, '    rack a grid=A1 facing=north', '    rack c grid=B2'].join('\n')), { date: DATE })
    .sheets[0].items.filter((it) => it.layer === 'RACK-FRONTS').map((it) => [it.y1 === it.y2, it.y1 < it.y2 + 1]);
  eq(TILE_STARTS.map(front), Array(4).fill([[true, true]]), 'facing=north is a line along the top edge, whichever corner A1 is in');

  // Real sizes, and a room without tile=.
  const sized = (line, rack) => {
    const m = parseLayout(['dc D', `  room H layout=tiles ${line}`, `    rack a grid=A1 ${rack}`, '    rack b grid=A3'].join('\n'));
    const p = floorPlan(m, { date: DATE });
    const box = boxOf(dxfRead(toDXF(p)).entities.find((e) => e.type === 'POLYLINE' && e.codes['8'] === 'RACKS'));
    const r = (v) => Math.round(v * 1000) / 1000;
    return [r(box.w), r(box.h), r(p.sheets[0].grids[0].tile), p.notes[1]];
  };
  eq(sized('tile=600mm', 'footprint=800x1200mm'), [800, 1200, 600, 'H: tiles 600 mm square.'], 'footprint=800x1200mm measures 800 x 1200');
  eq(sized('', 'footprint=800x1200mm'), [800, 1200, 600, 'H gives no tile=, so its tiles are drawn 600 mm square, the standard raised-floor tile.'],
     'a room with no tile= is drawn on 600 mm tiles, and the sheet says so');
  eq(sized('tile=24in', ''), [609.6, 609.6, 609.6, 'H: tiles 24 in square.'], 'a 24 in tile is 609.6 mm');
  const feet = floorPlan(parseLayout(['dc D', '  room H layout=tiles tile=2ft', '    rack a grid=A1', '    rack b grid=A10'].join('\n')), { date: DATE });
  ok(feet.sheets[0].items.some((it) => it.layer === 'DIMENSIONS' && it.s === '20\'-0"') && feet.sheets[0].items.some((it) => it.layer === 'SCALE' && / ft$/.test(it.s || '')),
     'a room whose tile is in feet is dimensioned in feet and inches, with a scale bar in feet');
  eq([lengthText(6600, false), lengthText(609.6, false), lengthText(6096, true), lengthText(7366, true)], ['6600', '609.6', '20\'-0"', '24\'-2"'], 'lengths as the drawing writes them');

  // What has no tile is never drawn at a false place: the notes name it.
  const loose = parseLayout(['dc D', '  room H layout=tiles', '    rack a grid=A1', '    rack b grid=A1', '    rack c', '    node d', '    row R', '      rack e'].join('\n'));
  const lp = floorPlan(loose, { date: DATE });
  eq(lp.sheets[0].items.filter((it) => it.layer === 'RACKS').map((it) => it.key), ['D/H/a'], 'only the rack on a tile is drawn');
  eq(lp.notes[2], 'Not drawn in H, having no tile: b, c, d, e.', 'the rest are named in the notes');
  ok(toSVG(lp).includes('Not drawn in H, having no tile: b, c, d, e.'), 'on the sheet');

  // Names with spaces, &, <, >, quotes and letters beyond ASCII come through.
  const odd = 'Rück & <Co> "q" ^1 %%x';
  const named = parseLayout(['dc S name="Ørsted & Søn"', `  room H layout=tiles name="O'Brien's <Ü>"`, `    rack r1 name='${odd}' grid=A1`, '    rack r2 grid=A2'].join('\n'));
  eq(named.warnings, [], 'a hall with awkward names parses clean');
  const np = floorPlan(named, { date: DATE });
  const nsvg = toSVG(np);
  const ndxf = toDXF(np);
  eq(wellFormed(nsvg), null, 'its sheet is well-formed XML');
  const [part1, part2] = splitName(odd);
  ok(nsvg.includes(`>${xmlText(part1)}</tspan>`) && nsvg.includes(`>${xmlText(part2)}</tspan>`) && xmlText(`${part1} ${part2}`) === 'Rück &amp; &lt;Co&gt; &quot;q&quot; ^1 %%x'
     && nsvg.includes('Ørsted &amp; Søn') && nsvg.includes('O&apos;BRIEN&apos;S &lt;Ü&gt; (H)'), 'and holds the names escaped, letters as they are');
  ok(ndxf.includes(`\n${dxfText(odd)}\n`) && /^[\x20-\x7e\n]*$/.test(ndxf), 'its DXF holds them in ASCII');
  eq(dxfText(odd), 'R\\U+00FCck & <Co> "q" ^ 1 %%%%%%x', 'DXF text: \\U+ for a letter beyond ASCII, a caret as "^ ", a %% tripled');
  eq([dxfText('50%'), dxfText('a\tb'), dxfText('中'), dxfText('😀')], ['50%', 'a b', '\\U+4E2D', '?'], 'a lone % as it is, a control character a space');
  eq(xmlText(`${odd} 'a'`), 'Rück &amp; &lt;Co&gt; &quot;q&quot; ^1 %%x &apos;a&apos;', 'XML text escapes the five');

  // On paper a long name is cut in two at a break, to be read; in the DXF it stays whole.
  eq([splitName('AI_HC_42_P150_56'), splitName('rack-a07'), splitName('short'), splitName('nobreakshere'), splitName('Hall East 2')],
     [['AI_HC_42_', 'P150_56'], ['rack-', 'a07'], null, null, ['Hall ', 'East 2'].map((s) => s.trim())], 'a name cut at the break nearest its middle');
  ok(svg.includes('<tspan x="') && svg.includes('>AI_HC_42_</tspan>') && svg.includes('>P150_56</tspan>'), 'the sheet prints AI_HC_42_P150_56 on two lines');
  ok(D.entities.some((e) => e.type === 'TEXT' && e.codes['8'] === 'RACK-NAMES' && e.codes['1'] === 'AI_HC_42_P150_56'), 'the DXF holds it whole');

  // tools/dcplan: the same files as the module, and its errors.
  {
    const tool = (args, input) => spawnSync(process.execPath, [join(root, 'tools', 'dcplan'), ...args], { encoding: 'utf8', input });
    const help = tool(['--help']);
    ok(help.status === 0 && help.stdout.startsWith('usage: dcplan') && help.stdout.includes('--paper'), 'dcplan --help exits 0 and prints its usage and options');
    const dir = mkdtempSync(join(tmpdir(), 'dcplan-'));
    try {
      const run = tool([join(root, 'examples/tiles.dc'), '-o', join(dir, 'hall.dxf'), '--date', DATE]);
      eq([run.status, run.stderr.split('\n')[0]], [0, `dcplan: ${join(root, 'examples/tiles.dc')}: room HC42 at 1:50 on A3, DXF written to ${join(dir, 'hall.dxf')}`], 'dcplan -o hall.dxf writes a DXF, and says so');
      eq(readFileSync(join(dir, 'hall.dxf'), 'utf8'), dxf, 'the same DXF the module draws');
      const sheet = tool(['-f', 'svg', '--date', DATE, '-q', join(root, 'examples/tiles.dc')]);
      eq([sheet.status, sheet.stdout, sheet.stderr], [0, svg, ''], '-f svg writes the same sheet to standard output, quietly with -q');
      const piped = tool(['-o', join(dir, 'hall.svg'), '--date', DATE, '-q'], hallText);
      ok(piped.status === 0 && readFileSync(join(dir, 'hall.svg'), 'utf8') === toSVG(floorPlan(hall, { date: DATE, file: '' })), 'from standard input too, with no file to name');
      const a1 = tool(['-f', 'dxf', '--paper', 'A1', '--scale', '1:20', '--room', 'HC42', '--date', DATE, '-q', join(root, 'examples/tiles.dc')]);
      ok(a1.status === 0 && a1.stdout === toDXF(floorPlan(hall, { paper: 'A1', scale: 20, room: 'HC42', date: DATE, file: 'tiles.dc' })), '--paper, --scale 1:N and --room');
      const none = tool(['-f', 'svg', join(root, 'examples/small.dc')]);
      eq([none.status, none.stdout, none.stderr], [1, '', `dcplan: ${join(root, 'examples/small.dc')}: this layout has no layout=tiles room, and only a tile room has a place on the floor to draw\n`],
         'a file with no tile room: a clear error, exit 1, nothing written');
      eq(tool(['-f', 'svg', join(dir, 'missing.dc')]).status, 1, 'a file that is not there: exit 1');
      for (const [args, why] of [[[join(root, 'examples/tiles.dc')], 'say which to write'], [['-o', 'x.png'], 'does not end .dxf, .pdf or .svg'], [['-f', 'png'], '-f is dxf, pdf or svg'],
        [['-f', 'svg', '--paper', 'B5'], '--paper is'], [['-f', 'svg', '--scale', '0'], '--scale is N'], [['--bogus'], 'no such option'], [['-f', 'svg', 'a.dc', 'b.dc'], 'one file at a time']]) {
        const r = tool(args);
        ok(r.status === 2 && r.stderr.startsWith('usage: dcplan') && r.stderr.includes(why), `dcplan ${args.join(' ')}: exit 2, ${why}`);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  // Several rooms on one sheet, one of them chosen, and the errors.
  const two = parseLayout(['dc D', '  room H1 layout=tiles', '    rack a grid=A1', '  room H2 layout=tiles name="Hall 2"', '    rack b grid=B2', '  room H3 layout=tiles', '  room F', '    rack f'].join('\n'));
  const tp = floorPlan(two, { date: DATE });
  eq([tp.rooms.map((r) => r.id), tp.sheets.length, tp.sheets[0].grids.length, tp.notes.at(-1)], [['H1', 'H2'], 1, 2, 'H3 is not drawn: nothing stands on a tile in it.'],
     'every tile room with something on its floor, two small ones on one sheet');
  eq(floorPlan(two, { room: 'Hall 2' }).rooms.map((r) => r.id), ['H2'], 'or one, by name');
  eq(floorPlan(two, { room: 'd/h1' }).rooms.map((r) => r.id), ['H1'], 'or by path, in any case');
  const thrown = (fn) => { try { fn(); return null; } catch (err) { return err.message; } };
  eq(thrown(() => floorPlan(parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8')))),
     'this layout has no layout=tiles room, and only a tile room has a place on the floor to draw', 'a layout with no tile room says so');
  eq(thrown(() => floorPlan(two, { room: 'H3' })), 'nothing stands on a tile in room H3, and no extent= or outline= says how big the floor is -- there is nothing to draw', 'an empty one too');
  eq(thrown(() => floorPlan(two, { room: 'nope' })), 'no layout=tiles room is called "nope" -- the tile rooms are H1, H2, H3', 'and a room that is not there');
  eq(thrown(() => floorPlan(two, { paper: 'B5' })), 'no paper called B5 -- the sheet is A3, A2, A1, A0', 'and a paper there is none of');
  eq(floorPlan(hall, { scale: 5 }).notes.at(-1), 'At 1:5 Hall HC (HC42) does not fit the A3 sheet.', 'and a scale too large for the sheet is noted');
  eq([floorPlan(hall, { scale: 200 }).sheets[0].scale, floorPlan(hall, { paper: 'a1' }).paper], [200, 'A1'], 'a scale and a paper can be chosen');
  eq([planFileName(plan, hall, 'dxf'), planFileName(tp, two, 'svg')], ['HC42-floor-plan.dxf', 'D-floor-plan.svg'], 'a file named for its room, or for the layout');

  // Facing rows, an outline, a column and a CRAH: each on its own layer, in both formats.
  const kit = parseLayout(['dc D', '  room H layout=tiles extent=A1..F6 columns=F6 doors=A3 nogo=F1', '    row B facing=south', '      rack b1 grid=B2', '      rack b2 grid=B3',
    '    row D facing=north', '      rack d1 grid=D2', '      rack d2 grid=D3', '    crah C1 grid=F3 footprint=2x1'].join('\n'));
  const kp = floorPlan(kit, { date: DATE });
  const kd = dxfRead(toDXF(kp));
  const ks = toSVG(kp);
  for (const layer of ['RACK-FRONTS', 'AISLES-COLD', 'WALLS', 'COLUMNS', 'DOORS', 'NOGO', 'EQUIPMENT', 'EQUIPMENT-NAMES']) {
    ok(kd.entities.some((e) => e.codes['8'] === layer) && ks.includes(`<g id="${layer.toLowerCase()}"`), `${layer}: in the DXF and on the sheet`);
  }
  ok(kd.entities.some((e) => e.type === 'TEXT' && e.codes['8'] === 'EQUIPMENT-NAMES' && e.codes['1'] === 'CRAH'), 'the CRAH named as one');
  ok(kd.entities.some((e) => e.type === 'TEXT' && e.codes['8'] === 'AISLES-COLD' && e.codes['1'] === 'COLD AISLE'), 'the rows facing each other make a cold aisle');
  const hot = floorPlan(parseLayout(['dc D', '  room H layout=tiles', '    row B facing=north', '      rack b1 grid=B2', '    row D facing=south', '      rack d1 grid=D2'].join('\n')), { date: DATE });
  ok(hot.sheets[0].items.some((it) => it.layer === 'AISLES-HOT' && it.s === 'HOT AISLE'), 'and backs to each other a hot one');

  // A 2,000-rack hall: drawn in well under a few seconds, at a scale that fits.
  const big = ['dc D', '  room H layout=tiles tile=600mm'];
  for (let r = 1; r <= 50; r++) for (let c = 1; c <= 40; c++) big.push(`    rack ${tileRowLetters(r)}${c} grid=${tileRowLetters(r)}${c}`);
  const bigModel = parseLayout(big.join('\n'));
  const t0 = Date.now();
  const bp = floorPlan(bigModel, { date: DATE });
  const bigDxf = toDXF(bp);
  const bigSvg = toSVG(bp);
  const bigPdf = toPDF(bp);
  const took = Date.now() - t0;
  eq([bp.sheets[0].items.filter((it) => it.layer === 'RACKS').length, bp.sheets[0].scale], [2000, 200], 'a 2,000-rack hall: every rack, at 1:200');
  ok(took < 3000, `in ${took} ms`);
  ok(dxfRead(bigDxf).entities.length > 4000 && wellFormed(bigSvg) === null && bigPdf.endsWith('%%EOF\n'), 'every file whole');

  // ---- Round 2: the title block's fields from the .dc, and several sheets.

  // The fields are attributes like any other: on the dc line for the site,
  // above the room, or on its own line, the nearest one winning.
  const titledText = ['dc S name="Site" company="Acme & Co" project="Fit-out <2027>" drawn_by="M. Gallagher" checked_by="J. Doe" approved_by="A. Lee"',
    '  zone Z drawing_rev=A drawing_no=FP-000',
    '    room H layout=tiles drawing_no=FP-042 drawing_title="HALL C, GROUND FLOOR" drawing_date=2026-11-30',
    '      rack r1 grid=A1', '      rack r2 grid=A2'].join('\n');
  const titledHall = parseLayout(titledText);
  eq(titledHall.warnings, [], 'the title-block fields are attributes like any other: nothing to warn of');
  const tdp = floorPlan(titledHall, { date: DATE, file: 'site.dc' });
  const tbOf = (p) => dxfRead(toDXF(p)).entities.filter((e) => e.type === 'TEXT' && e.codes['8'] === 'TITLE').map((e) => e.codes['1']);
  const tb = tbOf(tdp);
  eq(['Acme & Co', 'Fit-out <2027>', 'HALL C, GROUND FLOOR', 'FP-042', 'A', 'M. Gallagher', 'J. Doe', 'A. Lee', '2026-11-30', '1 OF 1', '1:50', 'A3 landscape', 'site.dc', 'Site (S)', 'H']
    .filter((v) => !tb.includes(v)), [], 'the title block: company, project, title, number, revision, drawn, checked, approved, date, sheet, scale, paper, file, site and room');
  ok(!tb.includes('FP-000') && !tb.includes('FLOOR PLAN') && !tb.includes(DATE),
     'the room line\'s drawing_no= over the zone\'s, drawing_title= over FLOOR PLAN, drawing_date= over today');
  eq(['COMPANY', 'PROJECT', 'SITE', 'ROOM', 'DRAWING', 'DRAWING NO.', 'REV', 'SCALE', 'PAPER', 'SHEET', 'DRAWN', 'CHECKED', 'APPROVED', 'DATE', 'FROM', 'SOFTWARE']
    .filter((l) => !tb.includes(l)), [], 'every field labelled');
  eq(floorPlan(titledHall, { date: DATE, dateWins: true }).sheets[0].fields.date, DATE, 'dcplan --date wins over drawing_date=');
  const tsv = toSVG(tdp);
  ok(tsv.includes('>Acme &amp; Co</text>') && tsv.includes('>Fit-out &lt;2027&gt;</text>') && wellFormed(tsv) === null, 'the sheet holds them, escaped');
  // A file that gives none: the labels, FLOOR PLAN, and no empty text.
  ok(titled.includes('FLOOR PLAN') && titled.includes('COMPANY') && !titled.includes(''), 'a file with no fields: FLOOR PLAN, the labels, the empty boxes left empty');
  ok(D.entities.every((e) => e.type !== 'TEXT' || /\S/.test(e.codes['1'])), 'and no TEXT with nothing in it');
  // The editor offers them, and the Syntax panel shows each (the suite's
  // check that it teaches every key offered covers them too).
  {
    const offer = (t) => (suggestionsFor(t, t.length) || { options: [] }).options.map((o) => o.text);
    eq(TITLE_FIELDS.filter((k) => !offer('dc D ').includes(`${k}=`)), [], 'the editor offers the nine title-block fields on the dc line');
    eq(TITLE_FIELDS.filter((k) => !offer('dc D\n  room H layout=tiles ').includes(`${k}=`)), [], 'and on a room line');
    eq(TITLE_FIELDS.filter((k) => !referenceSnippets().some((s) => new RegExp(`\\b${k}=\\S`).test(s))), [], 'the Syntax panel shows each with a value');
  }

  // Text that has to fit -- a rack's name in its rack, a field in its box --
  // fits in a CAD program's wider font too: narrower first, then smaller.
  {
    const fitted = plan.sheets[0].items.filter((it) => it.t === 'text' && it.fit);
    const over = fitted.filter((it) => {
      const { h, wf } = dxfTextSize(it);
      return [...it.s].length * CAD_CHAR_W * h * wf > it.fit + 1e-6 || wf < 0.7 || h > it.h + 1e-9;
    });
    eq([fitted.length > 30, over.map((it) => it.s)], [true, []], 'every fitted name and field stays inside its space in the DXF');
    const name = D.entities.find((e) => e.type === 'TEXT' && e.codes['1'] === 'AI_HC_42_P150_56');
    const item = fitted.find((it) => it.s === 'AI_HC_42_P150_56');
    eq([name.codes['41'], Number(name.codes['40']) < item.h], ['0.7', true], 'a long rack name: 0.7 wide, and smaller than on the sheet, which cuts it in two');
    eq(dxfTextSize({ s: 'a', h: 100, fit: 500 }), { h: 100, wf: 1 }, 'a short one as it is');
  }

  // Several sheets: each room at the largest scale it fits; rooms share a
  // sheet where they fit at the same scale and their title blocks agree,
  // first fit in file order; otherwise a sheet each.
  const sheetsText = ['dc D', '  room H1 layout=tiles', '    rack a grid=A1', '    rack b grid=B4', '  room H2 layout=tiles', '    rack c grid=C2',
    '  room BIG layout=tiles extent=A1..Z60', '    rack z grid=Z60', '  room H3 layout=tiles', '    rack d grid=A1',
    '  room H4 layout=tiles drawing_no=FP-2', '    rack e grid=A1', '  room H5 layout=tiles'].join('\n');
  const sheetsModel = parseLayout(sheetsText);
  const sp = floorPlan(sheetsModel, { date: DATE, file: 'sheets.dc' });
  eq(sp.sheets.map((s) => [s.number, s.of, s.scale, s.rooms.map((r) => r.id)]), [[1, 3, 50, ['H1', 'H2', 'H3']], [2, 3, 100, ['BIG']], [3, 3, 50, ['H4']]],
     'small rooms share a sheet at 1:50; the big one has one of its own at 1:100; one whose title block differs, its own');
  eq([sp.sheets[0].notes.at(-1), sp.sheets[1].notes.some((n) => /H5/.test(n)), sp.notes.at(-1)],
     ['H5 is not drawn: nothing stands on a tile in it.', false, 'H5 is not drawn: nothing stands on a tile in it.'], 'an empty room is noted on the first sheet');
  const spd = dxfRead(toDXF(sp));
  const frames = spd.entities.filter((e) => e.type === 'POLYLINE' && e.codes['8'] === 'SHEET').map(boxOf);
  eq(frames.map((b) => [b.x, b.y, b.w, b.h]), [[500, 500, 400 * 50, 277 * 50], [21000 + 1000, 1000, 400 * 100, 277 * 100], [21000 + 42000 + 500, 500, 400 * 50, 277 * 50]],
     'the DXF: every sheet in model space, side by side, edge to edge, bottoms level, each its own frame at its scale');
  eq(['1 OF 3', '2 OF 3', '3 OF 3'].map((s) => spd.entities.filter((e) => e.type === 'TEXT' && e.codes['1'] === s).length), [1, 1, 1], 'SHEET 1 OF 3, 2 OF 3 and 3 OF 3');
  const spText = toDXF(sp);
  ok(spText.startsWith('999\nFloor plan, 3 sheets of A3 (1:50, 1:100, 1:50), side by side,') && spText.includes('\n$EXTMAX\n10\n84000.0\n20\n29700.0\n'),
     'it says so at the top, and its extent is all three');
  ok(spText.includes('\n$PLIMMAX\n10\n420.0\n20\n297.0\n') && spText.includes('\n$PSVPSCALE\n40\n0.02\n'), 'the paper and the print scale: the first sheet\'s');
  eq(spd.layers.length, PLAIN_LAYERS.length + 1, 'the same layers');
  ok(/\nLTYPE\n2\nDASHED-100\n70\n0\n3\nDashed __ __ __\n72\n65\n73\n2\n40\n3\.0\n49\n2\.0\n49\n-1\.0\n/.test(spText), 'a sheet at 1:100 dashes with a DASHED of its own, twice as long');
  const svgs = sp.sheets.map((_, k) => toSVG(sp, k));
  ok(svgs.every((x) => wellFormed(x) === null) && /SCALE 1:100 AT A3/.test(svgs[1]) && svgs[1].includes('>2 OF 3</text>') && svgs[1].includes('<title>Floor plan: BIG, sheet 2 of 3</title>'),
     'the SVG: a sheet a file, each at its own scale');
  eq((() => { try { toSVG(sp, 3); return null; } catch (err) { return err.message; } })(), 'there is no sheet 4: the drawing is 3 sheets', 'and a sheet there is none of says so');
  eq([planFileName(sp, sheetsModel, 'dxf'), planFileName(sp, sheetsModel, 'svg', 1), planFileName(plan, hall, 'svg', 0)],
     ['D-floor-plan.dxf', 'D-floor-plan-2.svg', 'HC42-floor-plan.svg'], 'file names: one DXF; an SVG a sheet, numbered where there are several');
  ok(floorPlan(sheetsModel, { scale: 100 }).sheets.every((s) => s.scale === 100), 'a scale asked for is every room\'s');
  const offSheet = floorPlan(sheetsModel, { scale: 20 });
  eq([offSheet.sheets.find((s) => s.rooms[0].id === 'BIG').rooms.length, offSheet.notes.at(-1)], [1, 'At 1:20 BIG does not fit the A3 sheet.'], 'a room too big for it at that scale has its sheet to itself, and the notes say so');

  // Shelves: eight rooms of 6 x 1.8 m fill two shelves of two on an A3 at 1:50, and then a second sheet.
  const eight = parseLayout(['dc D', ...Array.from({ length: 8 }, (_, k) => [`  room R${k + 1} layout=tiles`, `    rack a${k + 1} grid=A1`, `    rack b${k + 1} grid=C10`]).flat()].join('\n'));
  const ep = floorPlan(eight, { date: DATE });
  eq(ep.sheets.map((s) => s.rooms.length), [4, 4], 'eight rooms: four to a sheet');
  const g4 = ep.sheets[0].grids;
  eq([new Set(g4.map((g) => g.x)).size, new Set(g4.map((g) => g.y)).size, g4[0].y === g4[1].y, g4[0].x === g4[2].x], [2, 2, true, true], 'two on a shelf, two shelves');
  ok(g4.every((a, i) => g4.every((b, j) => i === j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)), 'and none over another');
  eq(shelve([{ w: 100, h: 10 }, { w: 100, h: 30 }, { w: 100, h: 10 }], 230), { at: [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 0, y: 50 }], w: 220, h: 60 }, 'shelve: along, then down');

  // dcplan: one run draws every sheet; SVG sheets are numbered files; its date wins.
  {
    const tool = (args, input) => spawnSync(process.execPath, [join(root, 'tools', 'dcplan'), ...args], { encoding: 'utf8', input });
    const dir = mkdtempSync(join(tmpdir(), 'dcplan-'));
    try {
      writeFileSync(join(dir, 'sheets.dc'), sheetsText);
      writeFileSync(join(dir, 'site.dc'), titledText);
      const run = tool([join(dir, 'sheets.dc'), '-o', join(dir, 'out.svg'), '--date', DATE]);
      eq([run.status, run.stderr.split('\n').slice(0, 4)], [0, [
        `dcplan: ${join(dir, 'sheets.dc')}: rooms H1, H2, BIG, H3, H4 on 3 sheets of A3, SVG written to ${[1, 2, 3].map((k) => join(dir, `out-${k}.svg`)).join(', ')}`,
        '  sheet 1: H1, H2, H3 at 1:50', '  sheet 2: BIG at 1:100', '  sheet 3: H4 at 1:50']], 'dcplan -o out.svg: out-1.svg, out-2.svg and out-3.svg, and which rooms are on each');
      const want = floorPlan(sheetsModel, { date: DATE, dateWins: true, file: 'sheets.dc' });
      eq([1, 2, 3].map((k) => readFileSync(join(dir, `out-${k}.svg`), 'utf8') === toSVG(want, k - 1)), [true, true, true], 'each the module\'s sheet');
      const one = tool([join(dir, 'sheets.dc'), '-o', join(dir, 'out.dxf'), '--date', DATE, '-q']);
      ok(one.status === 0 && readFileSync(join(dir, 'out.dxf'), 'utf8') === toDXF(want), 'and -o out.dxf one DXF with every sheet');
      const piped = tool(['-f', 'svg', join(dir, 'sheets.dc')]);
      ok(piped.status === 2 && piped.stdout === '' && piped.stderr.includes('draws on 3 sheets, and an SVG holds one: give -o FILE.svg'), 'SVG sheets to standard output: exit 2, asking for -o');
      ok(tool(['-f', 'svg', '-q', '--room', 'BIG', join(dir, 'sheets.dc')]).status === 0, 'one room to standard output is one sheet, and fine');
      const dated = tool(['-f', 'dxf', '-q', join(dir, 'site.dc')]);
      const redated = tool(['-f', 'dxf', '-q', '--date', DATE, join(dir, 'site.dc')]);
      ok(dated.stdout.includes('\n2026-11-30\n') && !redated.stdout.includes('\n2026-11-30\n') && redated.stdout.includes(`\n${DATE}\n`),
         'the file\'s drawing_date=, unless --date gives another');
      const pdfRun = tool([join(dir, 'sheets.dc'), '-o', join(dir, 'out.pdf'), '--date', DATE]);
      ok(pdfRun.status === 0 && readFileSync(join(dir, 'out.pdf'), 'utf8') === toPDF(want) && pdfRun.stderr.includes(`PDF written to ${join(dir, 'out.pdf')}`),
         'dcplan -o out.pdf: one PDF of every sheet, the module\'s');
      const pdfOut = tool(['-f', 'pdf', '-q', '--date', DATE, join(dir, 'sheets.dc')]);
      ok(pdfOut.status === 0 && pdfOut.stdout === toPDF(want), 'which, being one file, can go to standard output');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    eq([sheetFile('hall.svg', 2), sheetFile('a.b/hall.v2.svg', 1), sheetFile('a.b/hall', 3)], ['hall-2.svg', 'a.b/hall.v2-1.svg', 'a.b/hall-3'], 'the sheets\' file names');
  }

  // ---- Round 3: one PDF of every sheet, to print; and a sheet is one site.

  // A PDF read back as a reader reads it: every offset the xref gives is its
  // object, every stream is as long as it says, the trailer and startxref
  // agree, and nothing but ASCII, so the offsets are bytes.
  const PT = 72 / 25.4;
  const pdfRead = (text) => {
    const problems = [];
    if (!text.startsWith('%PDF-1.5\n')) problems.push('header');
    if (!/^[\n\x20-\x7e]*$/.test(text)) problems.push('not ASCII');
    const sx = /startxref\n(\d+)\n%%EOF\n$/.exec(text);
    if (!sx) return { problems: ['no startxref'], objects: new Map(), pages: [] };
    const xref = Number(sx[1]);
    const head = /^xref\n0 (\d+)\n0000000000 65535 f \n/.exec(text.slice(xref));
    if (!head) return { problems: ['startxref'], objects: new Map(), pages: [] };
    const size = Number(head[1]);
    const objects = new Map();
    for (let k = 1; k < size; k++) {
      const entry = text.slice(xref + head[0].length + (k - 1) * 20, xref + head[0].length + k * 20);
      const at = Number(entry.slice(0, 10));
      if (!/^\d{10} 00000 n \n$/.test(entry) || !text.startsWith(`${k} 0 obj\n`, at)) problems.push(`object ${k}`);
      objects.set(k, text.slice(at + `${k} 0 obj\n`.length, text.indexOf('\nendobj\n', at)));
    }
    for (const [k, body] of objects) {
      const s = /^<< \/Length (\d+) >>\nstream\n/.exec(body);
      if (s && body.length - s[0].length !== Number(s[1]) + '\nendstream'.length) problems.push(`stream ${k}`);
    }
    if (!new RegExp(`trailer\\n<< /Size ${size} /Root 1 0 R /Info 4 0 R >>\\nstartxref`).test(text)) problems.push('trailer');
    const kids = (/\/Kids \[([^\]]*)\]/.exec(objects.get(2) || '') || ['', ''])[1].split(' 0 R').map((s) => s.trim()).filter(Boolean).map(Number);
    const pages = kids.map((k) => {
      const page = objects.get(k) || '';
      return { box: (/\/MediaBox \[([^\]]*)\]/.exec(page) || [])[1], content: objects.get(Number((/\/Contents (\d+) 0 R/.exec(page) || [])[1])) || '' };
    });
    return { problems, objects, pages };
  };

  const pdf = toPDF(plan);
  const R = pdfRead(pdf);
  eq([R.problems, R.pages.length, R.pages[0].box], [[], 1, '0 0 1190.551 841.89'], 'the PDF: whole, as a reader reads it, one page, A3 landscape in points');
  ok(pdf === toPDF(floorPlan(hall, { date: DATE, file: 'tiles.dc' })), 'the same bytes every time');
  ok(pdf.replaceAll(DATE, '2027-01-01') === toPDF(floorPlan(hall, { date: '2027-01-01', file: 'tiles.dc' })), 'but for the date');
  ok(pdf.startsWith(`%PDF-1.5\n% Floor plan, 1:50 on A3, written by datacenter_visualization ${VERSION}\n`), 'saying what it is at the top');
  eq(PLAIN_LAYERS.map((_, i) => R.objects.get(5 + i)), PLAIN_LAYERS.map((l) => `<< /Type /OCG /Name (${l.name}) >>`), 'each of the drawing\'s layers a PDF layer, which a reader can turn off');
  ok(pdf.includes(`/OCProperties << /OCGs [${PLAIN_LAYERS.map((_, i) => `${5 + i} 0 R`).join(' ')}]`) && R.pages[0].content.includes(`/OC /L${PLAIN_LAYERS.findIndex((l) => l.name === 'RACKS')} BDC`), 'and the page draws in them');
  // Every rack at its size and place: 600 mm at 1:50 is 12 mm on paper, 34.016 pt.
  const racksOn = (content, layer) => {
    const part = content.slice(content.indexOf(`/OC /L${PLAIN_LAYERS.findIndex((l) => l.name === layer)} BDC`));
    return [...part.slice(0, part.indexOf('EMC')).matchAll(/([\d.]+) ([\d.]+) m ([\d.]+) ([\d.]+) l ([\d.]+) ([\d.]+) l ([\d.]+) ([\d.]+) l b/g)]
      .map((m) => m.slice(1).map(Number)).map(([x0, y0, x1, , , y2]) => [x0, y0, x1 - x0, y0 - y2]);
  };
  const want = plan.sheets[0].items.filter((it) => it.layer === 'RACKS').map(({ pts: [[x0, y0], [x1], [, y2]] }) => [x0 / 50 * PT, (297 - y0 / 50) * PT, (x1 - x0) / 50 * PT, (y2 - y0) / 50 * PT]);
  const got = racksOn(R.pages[0].content, 'RACKS');
  eq([got.length, got.filter(([, , w, h]) => Math.abs(w - 12 * PT) < 0.002 && Math.abs(h - 12 * PT) < 0.002).length > 10,
    got.every((g, k) => g.every((v, j) => Math.abs(v - want[k][j]) < 0.002))], [want.length, true, true], 'every rack where the sheet has it, to a thousandth of a point; 600 mm a 34.016 pt square at 1:50');
  ok(['(FLOOR PLAN) Tj', '(1 OF 1) Tj', '(A3 landscape) Tj', `(${DATE}) Tj`, '(tiles.dc) Tj', `(datacenter_visualization ${VERSION}) Tj`, '(AI_HC_42_) Tj', '(P150_56) Tj', '(COLD AISLE) Tj']
    .every((s) => pdf.includes(s)), 'the title block, the aisle, and a long rack name in two lines, as on the SVG sheet');
  eq(planFileName(plan, hall, 'pdf'), 'HC42-floor-plan.pdf', 'saved as the room\'s floor plan');

  // Its text: Helvetica, which every reader has, so nothing is embedded; it
  // holds the letters of Western Europe, and a letter it has not loses its
  // mark, or is a ?. The SVG and the DXF keep every letter.
  eq([pdfCodes('Aé€—'), pdfCodes('ő'), pdfCodes('Ж')], [[65, 0xe9, 0x80, 0x97], [0x6f], [0x3f]], 'Helvetica\'s letters; one with a mark it lacks, without it; any other, ?');
  const oddPlan = floorPlan(parseLayout('dc S name="Süd (A)" company="Ő Ж € x"\n  room H layout=tiles\n    rack r grid=A1'), { date: DATE });
  oddPlan.sheets[0].items.push({ t: 'text', layer: 'NOTES', x: 0, y: 0, h: 100, s: 'back\\slash', align: 'left', valign: 'baseline', rot: 0 });
  const oddPdf = toPDF(oddPlan);
  ok(pdfRead(oddPdf).problems.length === 0 && oddPdf.includes('(S\\374d \\(A\\) \\(S\\)) Tj') && oddPdf.includes('(O ? \\200 x) Tj') && oddPdf.includes('(back\\\\slash) Tj'),
     'in a PDF string: brackets and backslashes escaped, the rest past ASCII in octal');
  ok(oddPdf.includes('/Title <FEFF0046006C006F006F007200200070006C0061006E003A00200048>'), 'the document\'s title in UTF-16, as PDF has it');
  // Text with a space to fit fits it, by Helvetica's own widths: narrower to
  // 70%, then smaller.
  eq([pdfTextSize(pdfCodes('MMMM'), 2, 0).scale, Math.round(pdfTextSize(pdfCodes('MMMM'), 2, 5).scale), Math.round(pdfTextSize(pdfCodes('MMMM'), 2, 3).size * 1000) / 1000],
     [100, 75, 3.646], 'a text in its space as it is; one 4/3 too long 75% wide; one twice too long 70%, and smaller');
  {
    const fitted = plan.sheets[0].items.filter((it) => it.t === 'text' && (it.fit || (it.wrap && it.wrap.fit)));
    const over = fitted.flatMap((it) => (it.wrap ? it.wrap.lines.map((s) => [s, it.wrap.h, it.wrap.fit]) : [[it.s, it.h, it.fit]]))
      .filter(([s, h, fit]) => pdfTextSize(pdfCodes(s), h / 50, fit / 50).long > (fit / 50) * PT + 1e-6);
    eq([fitted.length > 30, over], [true, []], 'every fitted name and field stays inside its space in the PDF');
  }

  // Several sheets: one PDF, a page each, in order, each at its own scale.
  const spPdf = toPDF(sp);
  const SR = pdfRead(spPdf);
  eq([SR.problems, SR.pages.length, SR.pages.map((p) => ['1 OF 3', '2 OF 3', '3 OF 3'].filter((s) => p.content.includes(`(${s}) Tj`)))], [[], 3, [['1 OF 3'], ['2 OF 3'], ['3 OF 3']]],
     'the three sheets: one PDF of three pages, in order');
  ok(SR.pages[1].content.includes('(SCALE 1:100 AT A3) Tj') && spPdf.includes('% Floor plan, 3 sheets of A3 (1:50, 1:100, 1:50), written by'), 'each at its own scale, as it says at the top');
  eq([planFileName(sp, sheetsModel, 'pdf'), pdfRead(toPDF(floorPlan(sheetsModel, { paper: 'A2', date: DATE }))).pages[0].box], ['D-floor-plan.pdf', '0 0 1683.78 1190.551'],
     'one file, D-floor-plan.pdf; on A2, A2 pages');

  // A sheet is one drawing: rooms of two sites never share one.
  const twoSites = parseLayout(['dc A', '  room H1 layout=tiles', '    rack a grid=A1', 'dc B', '  room H2 layout=tiles', '    rack b grid=A1', '  room H3 layout=tiles', '    rack c grid=A1'].join('\n'));
  eq(floorPlan(twoSites, { date: DATE }).sheets.map((s) => s.rooms.map((r) => r.id)), [['H1'], ['H2', 'H3']], 'two sites: a sheet each, the rooms of one together');
}

// ------------------------------------------- cable trays round the walls (DV-032)
// A line of its own directly under a layout=tiles room's line, with nothing
// under it, that says perimeter=N is a cable tray along the Nth line of tiles
// in from the walls, round every corner of the floor: width= how wide (300 mm
// unless it says), level= overhead (dashed) or underfloor (solid). Drawn from
// above and on paper; from the front, not at all. Worked out on the floor's
// rectangles, never tile by tile.
{
  const R = (i0, i1, j0, j1) => ({ i0, i1, j0, j1 });
  const total = (runs) => runs.reduce((s, r) => s + Math.abs(r.x1 - r.x0) + Math.abs(r.y1 - r.y0), 0);

  // The geometry: the centre line of the Nth ring of tiles in from the edge.
  const box = trayPath([R(0, 3, 0, 4)], 1);
  eq([box.runs.length, box.length, total(box.runs)], [4, 14, 14], 'a floor 4 tiles by 5: the first ring is four straight runs, 14 tiles round');
  eq(box.runs.map((r) => [r.x0, r.y0, r.x1, r.y1]).sort(), [[0.5, 0.5, 0.5, 3.5], [0.5, 0.5, 4.5, 0.5], [0.5, 3.5, 4.5, 3.5], [4.5, 0.5, 4.5, 3.5]].sort(),
     'along the middle of the tiles against the edge');
  eq(trayPath([R(0, 3, 0, 4)], 2).length, 6, 'the second ring, one tile in: 6 tiles round');
  eq(trayPath([R(0, 3, 0, 4)], 3).runs, [], 'and there is no third: nothing is left that far in');
  eq(trayPath([R(0, 0, 0, 5)], 1), { runs: [{ x0: 0.5, y0: 0.5, x1: 5.5, y1: 0.5 }], length: 5 }, 'a strip one tile wide is one run, end to end');
  eq(trayPath([R(0, 0, 0, 0)], 1).length, 0, 'and a single tile a point');
  const ell = [R(0, 4, 0, 9), R(0, 1, 10, 14)];
  eq([trayPath(ell, 1).length, trayPath(ell, 2).length], [36, 18], 'an L turns at its inside corner: 36 tiles round, and 18 one line in');
  eq(trayPath([R(0, 4, 0, 9), R(0, 1, 5, 14)], 1).length, 36, 'the same L from rectangles that overlap');
  eq(erode([R(0, 4, 0, 9), R(0, 1, 10, 14)], 1).map((r) => [r.i0, r.i1, r.j0, r.j1]), [[1, 3, 1, 8]], 'the floor one line in: its arm, two tiles deep, is gone');
  const ring = bandOf(trayPath([R(0, 3, 0, 4)], 1).runs, 1);
  eq(outlineOf(ring).length, 8, 'a band one tile wide round a rectangle: an outline outside and one inside');
  eq(longestRun(trayPath([R(0, 3, 0, 4)], 1).runs), { x0: 0.5, y0: 0.5, x1: 4.5, y1: 0.5 }, 'its name goes on its longest run');
  const t0 = Date.now();
  eq(trayPath([R(0, 259, 0, 9999), R(260, 519, 0, 4999)], 1).length, 2 * (519 + 9999), 'a hall of millions of tiles');
  ok(Date.now() - t0 < 50, 'is worked out on its rectangles, not tile by tile');

  // The line: read.
  const hall = (lines, roomLine = 'room H layout=tiles extent=A1..E10') => parseLayout(['dc D', `  ${roomLine}`, ...lines.map((l) => `    ${l}`)].join('\n'));
  const two = hall(['tray T1 name="Data tray" perimeter=1 width=300mm', 'ladder T2 perimeter=2 width=18in level=underfloor', 'rack a u=42 grid=A1']);
  const T = (m, id) => m.byKey.get(`D/H/${id}`);
  eq(two.warnings, [], 'two trays, of any kind, parse clean');
  eq([T(two, 'T1').tray, T(two, 'T2').tray].map(({ depth, width, level }) => ({ depth, width, level })), [
    { depth: 1, width: { mm: 300, text: '300 mm', imperial: false }, level: 'overhead' },
    { depth: 2, width: { mm: 457.2, text: '18 in', imperial: true }, level: 'underfloor' },
  ], 'each with its line of tiles, its width as written and its level');
  const tiles = two.byKey.get('D/H').tiles;
  eq([tiles.trays.map((t) => t.id), tiles.devices.map((d) => d.id), T(two, 'T1').tile], [['T1', 'T2'], [], undefined],
     'on the room\'s trays, not standing on a tile');
  eq([TRAY_LEVELS, TRAY_WIDTH_MM, ['1', '2', ' 3 ', '0', '-1', '1.5', 'x', ''].map(readTrayDepth)], [['overhead', 'underfloor'], 300, [1, 2, 3, null, null, null, null, null]],
     'its levels, the width it has unless it says, and a line of tiles as a whole number from 1');
  eq(hall(['tray T[1..2] perimeter={i}']).byKey.get('D/H').tiles.trays.map((t) => [t.id, t.tray.depth]), [['T1', 1], ['T2', 2]], 'a range makes several');
  const modelled = parseLayout(['model t450 width=450mm level=underfloor', 'dc D', '  room H layout=tiles extent=A1..E10', '    tray T model=t450 perimeter=1'].join('\n'));
  eq([modelled.warnings, T(modelled, 'T').tray.width.mm, T(modelled, 'T').tray.level], [[], 450, 'underfloor'], 'a model line can give its width and level');
  const same = hall(['tray T1 perimeter=1', 'tray T2 perimeter=1']);
  eq([same.warnings, same.byKey.get('D/H').tiles.trays.length], [[], 2], 'two trays on one line of tiles are two trays');
  const dt = parseLayout(['dc D', '  room H layout=tiles extent=A1..E10', '    tray T1 perimeter=1', '#~detail D/H/T1 perimeter=2 width=450mm level=underfloor'].join('\n'));
  eq([dt.warnings, T(dt, 'T1').tray.depth, T(dt, 'T1').tray.width.mm, T(dt, 'T1').tray.level],
     [['line 4: #~detail D/H/T1: perimeter= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored'], 1, 450, 'underfloor'],
     'a details line may not set perimeter=, and may give width= and level=');
  ok(DETAIL_REFUSED.has('perimeter') && STANDARD_KEYS.has('perimeter') && STANDARD_KEYS.has('width') && STANDARD_KEYS.has('level'),
     'perimeter= is a key a details line may not set, and dccompact keeps all three on their line');

  // What cannot be read is reported, and the rest drawn.
  eq(hall(['tray T perimeter=x width=3 level=under grid=A1 footprint=2x1']).warnings, [
    'line 3: "T": perimeter=x is not a line of tiles in from the walls -- write a whole number from 1, the line against them, as perimeter=1; read as 1',
    'line 3: "T": width=3 is not a length -- write it with its unit, as width=300mm, 30cm, 0.3m or 12in -- ignored, so it is 300 mm wide',
    'line 3: "T": level=under is not overhead or underfloor -- read as overhead',
    'line 3: "T": grid= and footprint= place what stands on a tile, and this is a cable tray (perimeter=), which runs round the walls -- ignored',
  ], 'a value it cannot read is reported, and the default taken');
  const wide = hall(['tray T perimeter=1 width=5m']);
  eq([wide.warnings, T(wide, 'T').tray.width.mm], [['line 3: "T": width=5m is outside 25mm..3m -- ignored, so it is 300 mm wide'], 300], 'a width no tray has is a typo');
  eq(hall(['tray T perimeter=4']).warnings, ['line 3: "T": perimeter=4 is more lines of tiles in from the walls than room "H" has -- the tray is not drawn'],
     'a tray further in than the floor goes is reported');
  eq(hall(['tray T perimeter=3']).warnings, [], 'but the middle line of a floor five tiles deep is one straight run');
  eq(hall(['tray T perimeter=1'], 'room H layout=tiles').warnings,
     ['line 3: "T": a cable tray runs round the walls of room "H", which has no extent= or outline=, and nothing on a tile to draw its grid round -- the tray is not drawn'],
     'and so is one in a room with nothing to go round');
  const notTray = (lines, roomLine) => { const m = hall(lines, roomLine); return [m.warnings, m.byKey.get('D/H').tiles.trays.length]; };
  const said = (what, isnt, line = 3) => `line ${line}: ${what}: perimeter= makes a line a cable tray round the walls of room "H" (layout=tiles), written on a line of its own directly under the room's line, and ${isnt} -- ignored`;
  eq(notTray(['rack r u=42 grid=A1 perimeter=1']), [[said('"r"', 'this is a rack, which stands on a tile')], 0], 'a rack is not a tray');
  eq(notTray(['row R perimeter=1', '  rack r u=42 grid=A1']), [[said('"R"', 'this is a row')], 0], 'nor is a row');
  eq(notTray(['row R', '  tray T perimeter=1']), [[said('"T"', 'this tray is in row "R"', 4)], 0], 'nor a line in one');
  eq(notTray(['rack r u=42 grid=A1', '  node n at=1 perimeter=1']), [[said('"n"', 'this node is in rack "r"', 4)], 0], 'nor one in a rack');
  eq(notTray(['tray T perimeter=1', '  node n']), [[said('"T"', 'this tray has lines under it')], 0], 'nor a line with lines under it');
  eq(notTray(['rack a u=42 grid=A1'], 'room H layout=tiles extent=A1..E10 perimeter=1')[0], [said('"H"', 'this is a room', 2)], 'nor the room itself');
  eq(hall(['row R perimeter=1', '  rack a u=42 grid=A1'], 'room H layout=tiles extent=A1..E10 perimeter=1').byKey.get('D/H/R/a').attrsEff.perimeter, undefined,
     'and what is under a line with perimeter= does not inherit it');
  const device = hall(['tray PT3 width=300mm', 'tray PT4 u=10 grid=C5']);
  eq([device.warnings, device.byKey.get('D/H').tiles.trays.length, device.byKey.get('D/H').tiles.devices.map((d) => d.id), T(device, 'PT3').tray],
     [[], 0, ['PT4'], undefined], 'a line without perimeter= is what it was: a device, beside the grid or on its tile');
  const plain = parseLayout(['dc D', '  room H', '    tray T perimeter=1'].join('\n'));
  eq([plain.warnings, plain.byKey.get('D/H/T').tray, plain.byKey.get('D/H/T').attrsEff.perimeter], [[], undefined, '1'], 'outside a tile room it is a note, and nothing is said');

  // From above: a band along its line of tiles, as wide as it is; from the front, nothing.
  const lines = ['tray T1 perimeter=1 width=600mm', 'tray T2 perimeter=2 width=300mm level=underfloor', 'rack a u=42 grid=A1', 'rack c u=42 grid=B2', 'node CRAH grid=E10'];
  const m = hall(lines, 'room H layout=tiles tile=600mm extent=A1..E10');
  layout(m.root, () => true, { plan: true });
  const [a, c, t1, t2] = ['a', 'c', 'T1', 'T2'].map((id) => T(m, id));
  eq([t1.box.x, t1.box.y, t1.box.w, t1.box.h, t1.band.tiles], [a.box.x - (c.box.x - a.box.x - a.box.w) / 2, a.box.y - (c.box.y - a.box.y - a.box.h) / 2, 10 * (c.box.x - a.box.x), 5 * (c.box.y - a.box.y), 26],
     'a tray 600 mm wide on 600 mm tiles covers the tiles against the walls, to the middle of the gaps round them: 26 tiles round');
  eq([t1.box.y + t1.band.label.y0, t2.box.x + t2.band.rects.find((r) => r.h > r.w).x + t2.band.width / 2],
     [a.box.y + a.box.h / 2, c.box.x + c.box.w / 2], 'each along the middle of its line of tiles: the first through A1, the second through B2');
  eq([t2.band.width * 2, t2.band.tiles], [c.box.x - a.box.x, 18], 'the second half a tile wide, 18 tiles round');
  eq(m.byKey.get('D/H').tileView.trays.map((t) => [t.el.id, t.index]), [['T1', 0], ['T2', 1]], 'both drawn, each in its own colour');
  ok(drawnAs(t1) === t1, 'and each is drawn as itself');
  const without = hall(lines.slice(2), 'room H layout=tiles tile=600mm extent=A1..E10');
  const boxes = (mm) => JSON.stringify(mm.all.filter((el) => !el.tray).map((el) => [el.key, el.box]));
  for (const plan of [true, false]) {
    layout(m.root, () => true, { plan });
    layout(without.root, () => true, { plan });
    eq(boxes(m), boxes(without), `the trays move nothing, ${plan ? 'from above' : 'from the front'}`);
  }
  eq([t1.box, t1.band, m.byKey.get('D/H').shown.some((k) => k.tray), drawnAs(t1)], [null, null, false, null], 'from the front a tray is not drawn, and takes no room');

  // tile_start= turns the floor, and the tray with it.
  const turned = (start) => {
    const tm = parseLayout(['dc D', `  room H layout=tiles tile_start=${start} outline=A1..E10,A11..B15`, '    tray T perimeter=1'].join('\n'));
    layout(tm.root, () => true, { plan: true });
    return T(tm, 'T');
  };
  const [tl, br] = [turned('top-left'), turned('bottom-right')];
  eq([tl.band.tiles, br.band.tiles, br.box.w === tl.box.w && br.box.h === tl.box.h], [36, 36, true], 'an L, the same length round from either corner');
  const half = (b, r) => [r.x + r.w / 2, r.y + r.h / 2];
  const turnedRects = br.band.rects.map((r) => half(br.box, r)).map(([x, y]) => [br.box.w - x, br.box.h - y]).map(String).sort();
  eq(turnedRects, tl.band.rects.map((r) => half(tl.box, r)).map(String).sort(), 'and from the bottom right its band is the top left\'s, turned half round');

  // A room with no walls: round the edge of the grid its racks make.
  const loose = hall(['tray T perimeter=1', 'rack a u=42 grid=B2', 'rack b u=42 grid=D6'], 'room H layout=tiles');
  eq([loose.warnings, trayRun(T(loose, 'T'))], [[], { tiles: 12, mm: 7200 }], 'without extent= or outline=, round the grid\'s edge: B2 to D6, 12 tiles, 7.2 m on 600 mm tiles');
  eq([runText(7200), runText(76800), runText(76800, true)], ['7.2 m', '76.8 m', '252 ft'], 'its run as the inspector says it');
  eq([1, 2, 3, 4, 11, 12, 13, 21, 22, 103, 111].map(lineText), ['the line of tiles against the walls', ...['2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '103rd', '111th']
    .map((n) => `the ${n} line of tiles from the walls`)], 'and its line of tiles');
  eq(trayRun(T(hall(['tray T perimeter=9']), 'T')), null, 'and none for a tray that is not drawn');

  // On paper: at its real size, dashed overhead and solid underfloor, named with its width and run.
  const DATE = '2026-12-04';
  const drawn = floorPlan(m, { date: DATE });
  const dxf = toDXF(drawn);
  const pairs = [];
  const L = dxf.split('\n');
  for (let i = 0; i + 1 < L.length; i += 2) pairs.push([L[i].trim(), L[i + 1]]);
  const ents = [];
  for (let k = pairs.findIndex(([code, v]) => code === '2' && v === 'ENTITIES') + 1, cur = null; k < pairs.length; k++) {
    const [code, v] = pairs[k];
    if (code === '0') {
      if (v === 'ENDSEC') break;
      if (v === 'VERTEX' && cur) { cur.vertices.push({}); continue; }
      cur = { type: v, codes: {}, vertices: [] };
      ents.push(cur);
      continue;
    }
    const into = cur.vertices.length ? cur.vertices[cur.vertices.length - 1] : cur.codes;
    if (!(code in into)) into[code] = v;
  }
  const trayLines = ents.filter((e) => e.codes['8'] === 'TRAYS');
  eq([trayLines.length, trayLines.every((e) => e.type === 'LINE'), trayLines.filter((e) => /^DASHED/.test(e.codes['6'] || '')).length], [16, true, 8],
     'DXF: each band an outline outside and in, eight lines each, on TRAYS; the overhead one dashed, the one under the floor solid');
  eq(ents.filter((e) => e.codes['8'] === 'TRAY-NAMES').map((e) => e.codes['1']), ['T1 600 L=15600', 'T2 300 L=10800'],
     'each named on TRAY-NAMES with its width and its run, in millimetres');
  const xs = trayLines.flatMap((e) => [Number(e.codes['10']), Number(e.codes['11'])]);
  const ys = trayLines.flatMap((e) => [Number(e.codes['20']), Number(e.codes['21'])]);
  const rack = ents.find((e) => e.codes['8'] === 'RACKS');
  const rx = rack.vertices.map((v) => Number(v['10']));
  const ry = rack.vertices.map((v) => Number(v['20']));
  const span = (vs) => vs.reduce((s, v) => [Math.min(s[0], v), Math.max(s[1], v)], [Infinity, -Infinity]);
  eq([span(xs)[0], span(ys)[1], span(xs)[1] - span(xs)[0], span(ys)[1] - span(ys)[0]], [span(rx)[0], span(ry)[1], 6000, 3000],
     'the 600 mm tray covers tile A1 to its edges, as rack a does, and runs 6 m by 3 m round the floor');
  ok(dxf === toDXF(floorPlan(m, { date: DATE })), 'the same bytes every time');
  const svg = toSVG(drawn);
  ok(svg.includes('<g id="trays"') && svg.includes('<g id="tray-names"') && svg.includes('>T1 600 L=15600</text>'), 'SVG: the trays and their names, each a group');
  const pdf = toPDF(drawn);
  const trayLayer = LAYERS.findIndex((l) => l.name === 'TRAYS');
  ok(trayLayer > LAYERS.findIndex((l) => l.name === 'NOGO') && trayLayer < LAYERS.findIndex((l) => l.name === 'RACKS') && pdf.includes(`/OC /L${trayLayer} BDC`),
     'PDF: drawn on its own layer, over the floor and under the racks');
  ok(drawn.notes.includes('Cable trays: dashed overhead, solid under the floor; each named with its width and its run round the walls, L.'), 'and the notes say how a tray is drawn');
  const inches = hall(['tray T perimeter=1 width=12in', 'rack a u=42 grid=A1'], 'room H layout=tiles tile=24in extent=A1..E10');
  const named = /\nTEXT\n8\nTRAY-NAMES\n[\s\S]*?\n1\n([^\n]*)/.exec(toDXF(floorPlan(inches, { date: DATE })));
  eq(named && named[1], `T ${lengthText(304.8, true)} L=${lengthText(26 * 609.6, true)}`, 'in feet and inches in a room whose tiles are');
  ok(/\n8\nTRAYS\n/.test(dxf) && /\n8\nTRAY-NAMES\n/.test(dxf) && !/\n8\nTRAY(S|-NAMES)\n/.test(toDXF(floorPlan(without, { date: DATE }))) && floorPlan(without, { date: DATE }).notes.every((n) => !/tray/i.test(n)),
     'a room without one: nothing on either layer, and nothing in the notes');

  // dccompact keeps a tray a tray.
  const text = ['dc D', '  room H layout=tiles tile=600mm extent=A1..E10', '    tray T1 name="Data tray" perimeter=1 width=600mm serial=TR1',
    '    tray T2 perimeter=2 width=300mm level=underfloor serial=TR2', ...[1, 2, 3, 4].map((n) => `    rack r${n} u=42 serial=SN${n} grid=C${n + 2}`)].join('\n');
  const short = compactLayout(text).text;
  eq(sameDrawing(short, text), null, 'dccompact on a hall with trays draws the same');
  ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\b(perimeter|width|level)=/.test(l)), 'and moves none of the three into the details part');
  eq(parseLayout(short).byKey.get('D/H').tiles.trays.map((t) => [t.id, t.tray.depth, t.tray.width.mm, t.tray.level]),
     [['T1', 1, 600, 'overhead'], ['T2', 2, 300, 'underfloor']], 'and both trays are what they were');

  // The editor offers the three, with values it reads, and the Syntax panel shows them.
  const offer = (t) => (suggestionsFor(t, t.length) || { options: [] }).options.map((o) => o.text);
  const at = 'dc D\n  room H layout=tiles\n    tray T ';
  ok(['perimeter=', 'width=', 'level='].every((k) => offer(at).includes(k)), 'the editor offers perimeter=, width= and level= on a line');
  eq(offer(`${at}level=`), ['level=overhead', 'level=underfloor'], 'level= with its two values');
  ok(offer(`${at}perimeter=`).length && offer(`${at}perimeter=`).every((t) => readTrayDepth(t.slice('perimeter='.length))), 'perimeter= with lines of tiles it reads');
  ok(offer(`${at}width=`).length && offer(`${at}width=`).every((t) => readLength(t.slice('width='.length)) >= 25), 'width= with widths it reads');
  const panel = referenceSnippets().join('\n');
  ok(/\bperimeter=1\b/.test(panel) && /\bwidth=300mm\b/.test(panel) && /\blevel=underfloor\b/.test(panel), 'and the Syntax panel shows them');
  ok(!offer('dc D\n  room H\n#~detail D/H foo=1 ').some((t) => /^perimeter=/.test(t)), 'never perimeter= on a details line');

  // The example hall's overhead tray, round its L.
  const example = parseLayout(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  const pt1 = example.byKey.get('B42/HC42/PT1');
  eq([example.warnings, pt1.tray.depth, pt1.tray.width.mm, pt1.tray.level, trayRun(pt1)], [[], 1, 300, 'overhead', { tiles: 32, mm: 19200 }],
     'examples/tiles.dc: PT1, 300 mm wide and overhead, 19.2 m round the hall, in at the stair core\'s corner');
}

// ------------------------------------------- layout=tiles above the room (DV-029)
// layout=tiles on the dc's line, or on any line with room lines beneath it,
// makes every room beneath it a tile room, as if each room line said it; a
// room's own layout= wins, then the nearest line above it, and layout=rows
// turns it off for one room. tile_start= and tile= beside it pass down too.
{
  const DATE = '2026-12-04';
  // One site, written with layout=tiles on the dc's line and on each room's.
  // a3 faces south and is two tiles deep, so from B3, its front-left tile
  // (2.0.0, DV-033), it covers A3 and B3, or B3 and C3 under bottom-right: on
  // the floor under both corners.
  const site = (onDc, extra = '') => [
    `dc D${onDc ? ` layout=tiles${extra}` : ''}`,
    `  room A${onDc ? '' : ` layout=tiles${extra}`}`,
    '    row R facing=south',
    '      rack a1 u=42 grid=A1',
    '      rack a3 u=42 grid=B3 footprint=1x2',
    '        node n',
    '      rack loose u=42',
    `  room B${onDc ? '' : ` layout=tiles${extra}`} extent=A1..D6 columns=B2`,
    '    rack b1 u=42 grid=C4',
    '    rack b2 u=42 grid=B2',
    '    node CRAH role=crah grid=D1',
  ].join('\n');
  const boxes = (m, opts) => { layout(m.root, undefined, opts); return m.all.map((el) => [el.key, el.box && { ...el.box }]); };
  for (const extra of ['', ' tile_start=bottom-right tile=24in']) {
    const up = parseLayout(site(true, extra));
    const each = parseLayout(site(false, extra));
    const what = extra ? ', with tile_start= and tile= beside it' : '';
    eq([!!up.byKey.get('D/A').tiles, !!up.byKey.get('D/B').tiles], [true, true], `dc D layout=tiles makes both its rooms tile rooms${what}`);
    eq(up.warnings, each.warnings, `and warns exactly as layout=tiles on each room line${what}`);
    eq(up.warnings.length, 2, 'the rack with no tile, and the rack on a column, once each');
    eq(['D/A/R/a1', 'D/A/R/a3', 'D/A/R/loose', 'D/B/b1', 'D/B/b2', 'D/B/CRAH'].map((k) => up.byKey.get(k).tile),
       ['D/A/R/a1', 'D/A/R/a3', 'D/A/R/loose', 'D/B/b1', 'D/B/b2', 'D/B/CRAH'].map((k) => each.byKey.get(k).tile), `every rack and device on the same tile${what}`);
    eq(['start', 'mm', 'flipX', 'flipY'].map((k) => up.byKey.get('D/A').tiles[k]), ['start', 'mm', 'flipX', 'flipY'].map((k) => each.byKey.get('D/A').tiles[k]),
       `the same corner and tile size${what}`);
    eq(boxes(up), boxes(each), `the same boxes from the front${what}`);
    eq(boxes(up, { plan: true }), boxes(each, { plan: true }), `and from above${what}`);
    const [pu, pe] = [floorPlan(up, { date: DATE }), floorPlan(each, { date: DATE })];
    eq([toDXF(pu) === toDXF(pe), toSVG(pu) === toSVG(pe), toPDF(pu) === toPDF(pe)], [true, true, true], `the same Export plan: DXF, SVG and PDF${what}`);
    eq(tileRooms(up).map((r) => r.key), ['D/A', 'D/B'], 'and floorplan finds both rooms');
  }
  {
    const up = parseLayout(site(true, ' tile_start=bottom-right tile=24in'));
    const A = up.byKey.get('D/A').tiles;
    eq([A.start, Math.round(A.mm * 10) / 10, A.from.key, A.startFrom.key, A.sizeFrom.key], ['bottom-right', 609.6, 'D', 'D', 'D'],
       'tile_start= and tile= on the dc line reach the room, and it says which line made it a tile room');
    const own = parseLayout(site(false)).byKey.get('D/A').tiles;
    eq([own.from.key, own.startFrom, own.sizeFrom], ['D/A', null, null], 'a room that says it itself was made one by its own line');
  }

  // Only the rooms beneath the line that says it: a building's reaches its
  // own rooms and no others.
  const twoBuildings = parseLayout(['dc D', '  building B1 layout=tiles', '    room H', '      rack a grid=A1',
    '    room [J,K]', '      rack b grid=B1', '  building B2', '    room L', '      rack c grid=A1'].join('\n'));
  eq(twoBuildings.warnings, [], 'layout=tiles on a building line is not reported');
  eq(['D/B1/H', 'D/B1/J', 'D/B1/K', 'D/B2/L'].map((k) => !!twoBuildings.byKey.get(k).tiles), [true, true, true, false],
     'every room under building B1 is a tile room, and the room under B2 is not');
  eq([twoBuildings.byKey.get('D/B1/H/a').tile, twoBuildings.byKey.get('D/B2/L/c').tile], [{ row: 1, col: 1 }, undefined],
     'so its racks stand at their tiles, and B2’s do not');

  // Nearest wins: a room's own layout=, then the nearest line above it.
  {
    const m = parseLayout(['dc D layout=tiles tile_start=bottom-left', '  room A', '  room B layout=rows', '  building C layout=rows',
      '    room E', '    room F layout=tiles', '  building G', '    room H', '  room I layout=tiles tile_start=top-right',
      '    room J'].join('\n'));
    eq(m.warnings, [], 'layout=rows and layout=tiles anywhere above rooms parse clean');
    const tiled = (k) => (m.byKey.get(k).tiles ? m.byKey.get(k).tiles.start : null);
    eq(['D/A', 'D/B', 'D/C/E', 'D/C/F', 'D/G/H', 'D/I', 'D/I/J'].map(tiled),
       ['bottom-left', null, null, 'bottom-left', 'bottom-left', 'top-right', 'top-right'],
       'a room’s layout=rows beats the dc’s tiles, and a building’s; a room’s own tiles beat its building’s rows; a room inside a tile room is one too, nearest tile_start= first');
    eq([m.byKey.get('D/C/F').tiles.from.key, m.byKey.get('D/C/F').tiles.startFrom.key, m.byKey.get('D/I/J').tiles.from.key],
       ['D/C/F', 'D', 'D/I'], 'and each says which line made it one, and which gave where A1 is');
    const flipped = parseLayout(['dc D layout=rows', '  building B layout=tiles', '    room H'].join('\n'));
    eq([flipped.warnings, !!flipped.byKey.get('D/B/H').tiles], [[], true], 'a building’s layout=tiles beats the dc’s layout=rows');
    const unknown = parseLayout(['dc D layout=tiles', '  room H layout=grid'].join('\n'));
    eq([unknown.warnings.length, !!unknown.byKey.get('D/H').tiles], [1, true], 'a layout= that is not one is reported, and reads as if not written');
  }

  // Where it has no room beneath it, it is reported once on its line and
  // changes nothing: a row, a rack, a device, a dc with no room under it.
  {
    const m = parseLayout(['dc D', '  room H layout=tiles', '    row [R,S] layout=tiles', '      rack r[1..3] grid={row}{i} layout=tiles',
      '        node n layout=tiles', '    node CRAH grid=C1 layout=rows'].join('\n'));
    eq(m.warnings, [
      'line 3: "[R,S]": layout=tiles is for a room line, or a line with room lines beneath it, and this row has none beneath it -- ignored',
      'line 4: "r[1..3]": layout=tiles is for a room line, or a line with room lines beneath it, and this rack has none beneath it -- ignored',
      'line 5: "n": layout=tiles is for a room line, or a line with room lines beneath it, and this node has none beneath it -- ignored',
      'line 6: "CRAH": layout=rows is for a room line, or a line with room lines beneath it, and this node has none beneath it -- ignored',
    ], 'layout= on a row, a rack and a device inside a room is reported once a line');
    eq([m.byKey.get('D/H').tiles.racks.length, m.byKey.get('D/H').tiles.devices.length], [6, 1], 'and the room still stands its racks and its CRAH at their tiles');
    const noRoom = parseLayout(['dc D layout=tiles', '  hall X', '    row R', '      rack r grid=A1'].join('\n'));
    eq(noRoom.warnings, ['line 1: "D": layout=tiles is for a room line, or a line with room lines beneath it, and this dc has none beneath it -- ignored'],
       'a dc with no room line beneath it (a hall is not a room) is reported');
    eq(noRoom.all.filter((el) => el.tiles).length, 0, 'and makes no tile room');
    const plain = parseLayout(['dc D', '  hall X', '    row R', '      rack r grid=A1'].join('\n'));
    layout(plain.root);
    layout(noRoom.root);
    eq(noRoom.all.map((el) => el.box), plain.all.map((el) => el.box), 'and draws exactly as without it');
    // Room lines written beneath it, none of them made: reported once the
    // file is made, and only where no element its line made has a room.
    const gone = parseLayout(['dc D', '  building [1..2] layout=tiles', '    room H if={building}=3', '      rack r grid=A1'].join('\n'));
    eq(gone.warnings, ['line 2: "[1..2]": layout=tiles is for a room line, or a line with room lines beneath it, and this building has none beneath it -- ignored'],
       'a line whose room lines an if= leaves out is reported, once');
    const half = parseLayout(['dc D', '  building [1..2] layout=tiles', '    room H if={building}=1', '      rack r grid=A1'].join('\n'));
    eq([half.warnings, !!half.byKey.get('D/1/H').tiles], [[], true], 'and one whose line made a room under one building and not the other is not');
  }

  // A room that inherits it reads its own tile_start=, tile= and floor
  // keys as one that says it, with no "this line has none"; the floor keys
  // on the line above are its own rooms' and are reported there.
  {
    const m = parseLayout(['dc D layout=tiles tile_start=top-right tile=600mm', '  building B tile=24in layout=tiles',
      '    room H tile_start=bottom-left extent=A1..C3 nogo=B2', '      rack r grid=B2', '  room K tile=2ft', '    rack s grid=A1'].join('\n'));
    eq(m.warnings, ['line 4: rack "r" is on tile B2 in room "H" (layout=tiles), which nogo= keeps clear -- drawn there all the same'],
       'no "this line has none" for tile_start=, tile= or extent= on a room that inherits layout=tiles');
    const H = m.byKey.get('D/B/H').tiles;
    const K = m.byKey.get('D/K').tiles;
    eq([H.start, Math.round(H.mm * 10) / 10, H.floor.extent.text, H.from.key, H.startFrom.key, H.sizeFrom.key],
       ['bottom-left', 609.6, 'A1..C3', 'D/B', 'D/B/H', 'D/B'], 'its own tile_start= and extent=, and the nearest tile= above it');
    eq([K.start, Math.round(K.mm * 10) / 10, K.startFrom.key, K.sizeFrom.key], ['top-right', 609.6, 'D', 'D/K'], 'a room’s own tile= beats the dc’s');
    const floorUp = parseLayout(['dc D layout=tiles extent=A1..B2 tile_start=nowhere tile=3cm', '  room H', '    rack r grid=A1'].join('\n'));
    eq(floorUp.warnings, [
      'line 1: "D": tile_start=nowhere is not top-left, top-right, bottom-left, bottom-right -- tile A1 is at the top left',
      'line 1: "D": tile=3cm is outside 100mm..3m -- ignored',
      'line 1: "D": extent= is part of the floor of one room, and goes on the line of each room it is for, not on a dc line above them -- ignored here',
    ], 'on the dc line: a tile_start= or tile= that cannot be read, and a floor key, each reported once');
    eq([floorUp.byKey.get('D/H').tiles.start, floorUp.byKey.get('D/H').tiles.mm, floorUp.byKey.get('D/H').tiles.floor], ['top-left', TILE_MM, null],
       'and the room is laid out as if they were not written');
    const noLayout = parseLayout(['dc D tile_start=bottom-right', '  room H layout=tiles', '    rack r grid=A1'].join('\n'));
    eq([noLayout.warnings, noLayout.byKey.get('D/H').tiles.start],
       [['line 1: "D": tile_start= says where tile A1 is in a room with layout=tiles, and this line has none -- ignored'], 'top-left'],
       'tile_start= on a line above rooms that does not say layout=tiles is reported, as before, and passes nothing down');
  }

  // layout stays on its line: not inherited, not in the details, and
  // dccompact neither hoists it nor pushes it down.
  {
    const m = parseLayout(['dc D layout=tiles tile_start=top-right', '  room H', '    row R', '      rack r grid=A1', '        node n',
      '#~detail D layout=rows serial=SN1'].join('\n'));
    eq(['D/H', 'D/H/R', 'D/H/R/r', 'D/H/R/r/n'].map((k) => [m.byKey.get(k).attrsEff.layout, m.byKey.get(k).attrsEff.tile_start]),
       [[undefined, undefined], [undefined, undefined], [undefined, undefined], [undefined, undefined]],
       'the rooms, rows, racks and devices beneath it do not get layout= or tile_start= among their attributes');
    eq(m.warnings, ['line 6: #~detail D: layout= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored'],
       'a details line setting layout= is still refused');
    eq([m.byKey.get('D').attrs.serial, !!m.byKey.get('D/H').tiles], ['SN1', true], 'and the dc line’s own layout=tiles still makes the room a tile room');
    const text = ['dc D layout=tiles tile_start=bottom-left', '  room H', '    row A',
      ...[1, 2, 3, 4].map((n) => `      rack a${n} u=42 serial=SN${n} grid=A${n * 2}`), '  room K', '    row A',
      ...[1, 2].map((n) => `      rack k${n} u=42 serial=SN${n + 4} grid=B${n}`)].join('\n');
    const short = compactLayout(text).text;
    eq(sameDrawing(short, text), null, 'dccompact on a site with layout=tiles on its dc line draws the same');
    eq([short.split('\n')[0], short.split('\n').filter((l) => /layout=/.test(l)).length], ['dc D layout=tiles tile_start=bottom-left', 1],
       'and keeps layout=tiles on the dc line, and on no other');
    eq(parseLayout(short).byKey.get('D/K').tiles.racks.map((r) => `${r.id}:${tileRowLetters(r.tile.row)}${r.tile.col}`), ['k1:B1', 'k2:B2'],
       'so every rack still stands on its tile');
  }

  // A whole site of rooms with no tile values: one warning a rack line,
  // however many racks it makes.
  {
    const lines = ['dc D layout=tiles'];
    for (let h = 1; h <= 4; h++) lines.push(`  room H${h}`, '    row R[1..6]', '      rack r[1..10] u=42');
    const m = parseLayout(lines.join('\n'));
    eq([m.all.filter((el) => el.tiles).length, m.warnings.length], [4, 4], '4 rooms of 240 racks with no tiles: 4 warnings, one a rack line');
    eq(m.warnings[0], 'line 4: rack "r[1..10]" in room "H1" (layout=tiles) has no grid= -- drawn beside the grid', 'each the one a room line would give');
  }

  // The editor offers both layouts, and the Syntax panel shows each, with
  // layout=tiles on a dc line.
  {
    const offer = (text) => (suggestionsFor(text, text.length) || { options: [] }).options.map((o) => o.text);
    eq(offer('dc D layout='), LAYOUTS.map((v) => `layout=${v}`), 'the editor offers layout=tiles and layout=rows on a dc line');
    eq(offer('dc D\n  building B\n    room H layout='), ['layout=tiles', 'layout=rows'], 'and on a room line');
    const snippets = referenceSnippets();
    ok(snippets.some((s) => /^dc \S+ layout=tiles\b/.test(s)), 'the Syntax panel shows layout=tiles on a dc line');
    ok(snippets.some((s) => /\blayout=rows\b/.test(s)), 'and layout=rows');
  }
  // With DV-032 (1.78.0): a room that is a tile room because of the dc's line
  // takes cable trays round its walls as one whose own line says it does.
  {
    const trays = (onDc) => parseLayout([
      `dc D${onDc ? ' layout=tiles' : ''}`,
      `  room H${onDc ? '' : ' layout=tiles'} extent=A1..E10`,
      '    tray T1 perimeter=1 width=300mm',
      '    ladder T2 perimeter=2 level=underfloor',
      '    rack a u=42 grid=C5',
    ].join('\n'));
    const [up, each] = [trays(true), trays(false)];
    const of = (m) => m.byKey.get('D/H').tiles.trays.map((el) => [el.key, el.tray.depth, el.tray.width.mm, el.tray.level]);
    eq([up.warnings, of(up)], [[], [['D/H/T1', 1, 300, 'overhead'], ['D/H/T2', 2, 300, 'underfloor']]],
       'trays in a room that takes layout=tiles from the dc line: read, with no warning');
    eq([each.warnings, of(each)], [up.warnings, of(up)], 'the same trays as with layout=tiles on the room line');
    const [pu, pe] = [floorPlan(up, { date: DATE }), floorPlan(each, { date: DATE })];
    eq([toDXF(pu) === toDXF(pe), toSVG(pu) === toSVG(pe), toPDF(pu) === toPDF(pe)], [true, true, true], 'and drawn the same on the exported plan');
  }
  // With DV-034 (1.79.0): #~label lines in a room that is a tile room because
  // of the dc's line are kept on its floor, as in one whose own line says it.
  {
    const labelled = (onDc) => parseLayout([
      `dc D${onDc ? ' layout=tiles' : ''}`,
      `  room H${onDc ? '' : ' layout=tiles'} extent=A1..E10`,
      '    #~label C1..C10 "Cold aisle 1"',
      '    rack a u=42 grid=A1',
      '      #~label B1 "Under a rack"',
    ].join('\n'));
    const [up, each] = [labelled(true), labelled(false)];
    const of = (m) => m.byKey.get('D/H').tiles.labels.map(({ r0, c0, r1, c1, text, at }) => [r0, c0, r1, c1, text, at]);
    eq([up.warnings, of(up)], [[], [[3, 1, 3, 10, 'Cold aisle 1', 'C1..C10'], [2, 1, 2, 1, 'Under a rack', 'B1']]],
       'floor labels in a room that takes layout=tiles from the dc line: kept, with no warning');
    eq([each.warnings, of(each)], [up.warnings, of(up)], 'the same labels as with layout=tiles on the room line');
  }
}

// ------------------------------------------------------- named cells (DV-017)
// cell= stands an element at a numbered cell of its parent's grid: from 1 at
// the top left, along the first line, then on down. Its siblings that name
// no cell fill the free cells in file order, skipping the taken ones, and a
// container where any child names a cell is drawn as a true grid: each
// column as wide as its widest child, each line as tall as its tallest.
{
  const parse = (lines) => parseLayout(lines.join('\n'));
  const boxOf = (m, key) => m.byKey.get(key).box;
  // Where each element stands, as [line, column], read from the boxes alone:
  // the lines by their tops and the columns by their left edges, across all
  // of them, so a column only counts as one when it really lines up.
  const cellsOf = (m, keys) => {
    const boxes = keys.map((k) => boxOf(m, k));
    const tops = [...new Set(boxes.map((b) => b.y))].sort((a, b) => a - b);
    const lefts = [...new Set(boxes.map((b) => b.x))].sort((a, b) => a - b);
    return boxes.map((b) => [tops.indexOf(b.y), lefts.indexOf(b.x)]);
  };
  const rooms = ['DC/1', 'DC/2', 'DC/3', 'DC/4', 'DC/5'];
  const owners = (cell, inside = []) => {
    const m = parse(['dc DC cols=3', `  room 1 cell=${cell}`, ...inside, '  room 2', ...inside, '  room 3', ...inside,
      '  room 4', ...inside, '  room 5', ...inside]);
    layout(m.root);
    return m;
  };

  // The owner's example: a dc of five rooms, three to a line.
  const at3 = owners(3);
  eq(at3.warnings, [], 'cell= parses clean');
  eq(at3.byKey.get('DC/1').cell, 3, 'and is the cell the element takes');
  eq(cellsOf(at3, rooms), [[0, 2], [0, 0], [0, 1], [1, 0], [1, 1]],
     'cell=3 on room 1: rooms 2, 3, 1 on the first line, rooms 4, 5 on the second');
  const at6 = owners(6);
  eq(cellsOf(at6, rooms), [[1, 2], [0, 0], [0, 1], [0, 2], [1, 0]],
     'cell=6 on room 1: rooms 2, 3, 4 on the first line; room 5, an empty cell, room 1 on the second');
  const pitch = boxOf(at6, 'DC/3').x - boxOf(at6, 'DC/2').x;
  eq(boxOf(at6, 'DC/1').x - boxOf(at6, 'DC/5').x, 2 * pitch, 'cell 5 is a gap one room wide');
  eq([boxOf(at6, 'DC/1').x, boxOf(at6, 'DC/5').x], [boxOf(at6, 'DC/4').x, boxOf(at6, 'DC/2').x],
     'and the columns line up: room 1 under room 4, room 5 under room 2');
  eq(boxOf(at6, 'DC').w, boxOf(owners(3), 'DC').w, 'the grid is three columns either way');

  // Every level: a row in a room, a rack in a row, a node in a cage with no
  // cols= (five children: three columns). Each counts in its own parent's
  // grid, and what is inside it moves with it, nothing more.
  {
    const text = (cell) => ['dc D',
      '  room H cols=2', `    row A${cell}`, '      rack a[1..2] u=42', '        node n', '    row B', '      rack b1 u=42', '    row C', '      rack c1 u=42',
      '  room J', '    row R cols=3', `      rack r1 u=42${cell}`, '        node n', '      rack r[2..4] u=42',
      '  cage K', `    node a${cell}`, '    node [b,c,d,e]'];
    const plain = parse(text(''));
    const m = parse(text(' cell=4'));
    eq(m.warnings, [], 'cells at every level parse clean');
    layout(plain.root);
    layout(m.root);
    eq(cellsOf(m, ['D/H/B', 'D/H/C', 'D/H/A']), [[0, 0], [0, 1], [1, 1]], 'a row at cell 4 of a room with cols=2: rows B and C on the first line, A on the right of the second');
    eq(cellsOf(m, ['D/J/R/r2', 'D/J/R/r3', 'D/J/R/r4', 'D/J/R/r1']), [[0, 0], [0, 1], [0, 2], [1, 0]], 'a rack at cell 4 of a row with cols=3: the start of its second line');
    eq(cellsOf(m, ['D/K/b', 'D/K/c', 'D/K/d', 'D/K/a', 'D/K/e']), [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]],
       'a node at cell 4 of a cage of five with no cols= (three columns): the start of the second line, e after it');
    const inside = (model, at, keys) => keys.map((k) => {
      const b = boxOf(model, k);
      const p = boxOf(model, at);
      return [b.x - p.x, b.y - p.y, b.w, b.h];
    });
    const rowA = ['D/H/A/a1', 'D/H/A/a2', 'D/H/A/a1/n', 'D/H/A/a2/n'];
    eq(inside(m, 'D/H/A', rowA), inside(plain, 'D/H/A', rowA), 'the racks in row A stand where they did in it');
    eq(inside(m, 'D/J/R/r1', ['D/J/R/r1/n']), inside(plain, 'D/J/R/r1', ['D/J/R/r1/n']), 'and the node in rack r1 where it did in that');
  }

  // Not inherited: a room's cell places the room, and nothing in it.
  {
    const m = parse(['dc D cols=2', '  room R cell=2 cols=3', '    row A', '      rack a u=42', '    row B', '      rack b u=42', '  room S']);
    eq([m.byKey.get('D/R').cell, m.byKey.get('D/R/A').cell, m.byKey.get('D/R/A').attrsEff.cell, m.byKey.get('D/R/A/a').attrsEff.cell],
       [2, undefined, undefined, undefined], 'cell= on a room is not seen by its rows or racks');
    layout(m.root);
    eq(cellsOf(m, ['D/S', 'D/R']), [[0, 0], [0, 1]], 'room S fills cell 1, room R stands at cell 2');
    eq(cellsOf(m, ['D/R/A', 'D/R/B']), [[0, 0], [0, 1]], 'and its rows fill its own grid in file order');
    eq(m.byKey.get('D/R').cellGrid, undefined, 'a container none of whose children names a cell is no cell grid');
  }

  // A parent with no cols= counts the cell in the columns it has: one in a
  // room, one line with dir=x and in a plain row, one column with dir=y.
  {
    const m = parse(['dc D',
      '  room H', '    row A cell=3', '      rack a u=42', '    row B', '      rack b u=42', '    row C', '      rack c u=42',
      '  cage X dir=x', '    node a cell=5', '    node [b,c]',
      '  cage Y dir=y', '    node a cell=2', '    node [b,c]',
      '  row P', '    rack p1 u=20 cell=4', '    rack p[2..3] u=42']);
    eq(m.warnings, [], 'cells in parents with no cols= parse clean');
    layout(m.root);
    eq(cellsOf(m, ['D/H/B', 'D/H/C', 'D/H/A']), [[0, 0], [1, 0], [2, 0]], 'in a room, cell 3 is the third row down');
    eq(cellsOf(m, ['D/X/b', 'D/X/c', 'D/X/a']), [[0, 0], [0, 1], [0, 2]], 'with dir=x, all on one line');
    const xPitch = boxOf(m, 'D/X/c').x - boxOf(m, 'D/X/b').x;
    eq(boxOf(m, 'D/X/a').x - boxOf(m, 'D/X/c').x, 3 * xPitch, 'and a cell past the last child lengthens the line: cells 3 and 4 are gaps');
    eq(cellsOf(m, ['D/Y/b', 'D/Y/a', 'D/Y/c']), [[0, 0], [1, 0], [2, 0]], 'with dir=y, one column: cell 2 is the second down');
    const [p1, p2, p3] = ['D/P/p1', 'D/P/p2', 'D/P/p3'].map((k) => boxOf(m, k));
    ok(p2.x < p3.x && p3.x < p1.x, 'in a plain row, the racks in order along one line: p2, p3, then p1 at cell 4');
    eq(p1.x - p3.x, 2 * (p3.x - p2.x), 'with cell 3 a gap one rack wide');
    eq([p1.y + p1.h, p3.y + p3.h], [p2.y + p2.h, p2.y + p2.h], 'still standing on one floor, the short rack too');
  }

  // A true grid: columns as wide as their widest child, lines as tall as
  // their tallest, and an empty line or column as big as the biggest child.
  {
    const m = parse(['dc D', '  cage C cols=3',
      '    node a w=40', '    node b w=10', '    node c w=20 u=6', '    node d w=10', '    node e w=30 cell=12']);
    eq(m.warnings, [], 'children of different sizes parse clean');
    layout(m.root);
    const [a, b, c, d, e] = ['a', 'b', 'c', 'd', 'e'].map((k) => boxOf(m, `D/C/${k}`));
    const gap = 18;
    eq([d.x, e.x], [a.x, c.x], 'the columns line up: d under a, e under c');
    eq([b.x - a.x, c.x - b.x], [40 * U_PX + gap, 10 * U_PX + gap], 'each column as wide as its widest child');
    eq([d.y - a.y, e.y - d.y], [6 * U_PX + gap, (12 + gap) + (6 * U_PX + gap)],
       'each line as tall as its tallest (d’s as tall as d); cell 12 grows the grid to four lines, the empty third as tall as the tallest child');
    const cage = boxOf(m, 'D/C');
    eq(cage.x + cage.w - (e.x + 30 * U_PX), 13, 'the last column is as wide as e, the widest in it');
    const empty = parse(['dc D', '  cage C cols=4', '    node a w=40', '    node b w=10 cell=4']);
    layout(empty.root);
    eq(boxOf(empty, 'D/C/b').x - boxOf(empty, 'D/C/a').x, 3 * (40 * U_PX + gap), 'an empty column is as wide as the widest child');
  }

  // Mistakes are reported once a line, naming what was written.
  {
    const m = parse(['dc D cols=3',
      '  room a cell=2', '  room b cell=2',
      '  cage C', '    node n[1..3] cell=1',
      '  room z0 cell=0', '  room z1 cell=-1', '  room z2 cell=7.5', '  room z3 cell=abc', '  room z4 cell=100001',
      '  rack r u=42', '    node s at=5 cell=2']);
    eq(m.warnings, [
      'line 3: room "b" names cell 2 in dc "D", and room "a" (line 2) already does -- one element per cell, so "b" fills the next free cell',
      'line 5: node "n2" names cell 1 in cage "C", and node "n1" (line 5) already does -- one element per cell, so "n2" fills the next free cell'
        + ' (this line makes several elements and gives every one the same cell: cell={i} numbers them 1, 2, 3 ...)',
      'line 6: "z0": cell=0 is outside 1..100000 -- ignored',
      'line 7: "z1": cell=-1 is outside 1..100000 -- ignored',
      'line 8: "z2": cell=7.5 is not a whole number -- using 7',
      'line 9: "z3": cell=abc is not a number -- ignored',
      'line 10: "z4": cell=100001 is outside 1..100000 -- ignored',
      'line 12: "s": cell= places an element in its parent\'s grid, and this is inside rack "r", which places what is in it by U slot (at=) -- ignored',
    ], 'two on one cell, a range giving all the same cell, values that are no cell, and a cell inside a rack');
    eq(['D/a', 'D/b', 'D/z2', 'D/C/n1', 'D/C/n2', 'D/r/s'].map((k) => m.byKey.get(k).cell), [2, undefined, 7, 1, undefined, undefined],
       'the first listed keeps the cell, the second has none; 7.5 is cell 7; a node in a rack has none');
    eq(m.byKey.get('D/r/s').uAt, 5, 'the node stands at its U slot');
    layout(m.root);
    eq(cellsOf(m, ['D/C/n1', 'D/C/n2', 'D/C/n3']), [[0, 0], [0, 1], [1, 0]], 'n1 keeps cell 1; n2 and n3 fill cells 2 and 3, two to a line');
    const ranged = parse(['dc D', '  row [1..4] cols=2', '    rack r[1..3] u=42 cell=1']);
    eq(ranged.warnings.length, 1, 'a range line under four rows that gives every rack cell 1 is one warning, not eight');
    eq(parse(['dc D cell=2', '  room a']).warnings,
       ['line 1: "D": cell= places an element in its parent\'s grid, and this is the top of the floor plan, which has no parent -- ignored'],
       'a cell on the top of the plan is reported');
    eq(parse(['dc D cols=2', '  room [1..3] cell={i}']).warnings, [], 'cell={i} gives each element of a range its own cell');
  }

  // The most precise placement wins: a rack on its floor tile stands there
  // whatever its cell says, and so does the row around it, with no word.
  {
    const hall = (cell) => parse(['dc D', '  room H layout=tiles', `    row A${cell}`,
      `      rack a1 u=42 grid=A2${cell}`, `      rack a2 u=42 grid=A1${cell}`,
      `    rack x u=42 grid=B1${cell}`]);
    const plainHall = hall('');
    const celled = hall(' cell=1');
    eq(celled.warnings, [], 'a cell in a tile room is not reported, not even two on one cell: a merged inventory may carry both');
    layout(plainHall.root);
    layout(celled.root);
    eq(celled.all.map((el) => el.box), plainHall.all.map((el) => el.box), 'and changes no box: the tiles place every rack');
  }

  // Hiding: a named cell stays empty, so nothing moves; a child that names
  // none closes up, as now. Collapsing a child keeps every child in its cell.
  {
    const mid = owners(3);
    const shown = rooms.map((k) => ({ ...boxOf(mid, k) }));
    layout(mid.root, (el) => el.id !== '1');
    eq(rooms.slice(1).map((k) => boxOf(mid, k)), shown.slice(1),
       'room 1 at cell 3 hidden: cell 3 stays empty, and rooms 4 and 5 stay on the second line rather than closing up');
    const far = owners(9);
    const whole = { ...boxOf(far, 'DC') };
    layout(far.root, (el) => el.id !== '1');
    eq([boxOf(far, 'DC').w, boxOf(far, 'DC').h], [whole.w, whole.h], 'room 1 at cell 9 hidden: the grid keeps its third line, empty');
    const m = owners(6, ['    row A', '      rack r[1..2] u=42']);
    const before = rooms.map((k) => ({ ...boxOf(m, k) }));
    const size = { ...boxOf(m, 'DC') };
    layout(m.root, (el) => el.id !== '1');
    eq(rooms.slice(1).map((k) => boxOf(m, k)), before.slice(1), 'room 1 at cell 6 hidden: the other rooms stay where they were');
    eq([boxOf(m, 'DC').w, boxOf(m, 'DC').h], [size.w, size.h], 'and cell 6 stays, empty: the grid keeps its size');
    layout(m.root, (el) => el.id !== '3');
    eq(cellsOf(m, ['DC/2', 'DC/4', 'DC/5', 'DC/1']), [[0, 0], [0, 1], [0, 2], [1, 2]],
       'room 3 hidden: rooms 4 and 5 close up into its place, room 1 stays at cell 6');
    layout(m.root);
    const cells = cellsOf(m, rooms);
    m.byKey.get('DC/2').collapsed = true;
    layout(m.root);
    eq(cellsOf(m, rooms), cells, 'room 2 collapsed: every room keeps its cell');
    m.byKey.get('DC/2').collapsed = false;
    layout(m.root);
    eq(rooms.map((k) => boxOf(m, k)), before, 'and opened again, everything is back where it was');
  }

  // align= moves the grid as one block, so its columns stay lined up.
  {
    const offsets = (how) => {
      const m = parse(['dc D', `  cage C cols=3 w=200${how ? ` align=${how}` : ''}`, '    node a', '    node b w=30', '    node c cell=5']);
      layout(m.root);
      const c0 = boxOf(m, 'D/C');
      return ['a', 'b', 'c'].map((k) => boxOf(m, `D/C/${k}`).x - c0.x);
    };
    const left = offsets('');
    const center = offsets('center');
    const right = offsets('right');
    eq(left[2], left[1], 'c, at cell 5, stands under b');
    const shift = center[0] - left[0];
    ok(shift > 0 && center.every((x, i) => x - left[i] === shift), `align=center moves every child of the grid by the same amount  (${center} from ${left})`);
    ok(right.every((x, i) => x - left[i] === 2 * shift), `and align=right by twice that  (${right})`);
  }

  // Where a cell is, never what: a details line may not set one, and
  // dccompact keeps it on the element's own line.
  {
    const m = parse(['dc D cols=2', '  room a', '  room b', '#~detail D/a cell=2 serial=SN1']);
    eq(m.warnings, ['line 4: #~detail D/a: cell= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored'],
       'a details line setting cell= is reported');
    eq([m.byKey.get('D/a').cell, m.byKey.get('D/a').attrs.serial], [undefined, 'SN1'], 'and left out; the rest of the details still apply');
    const text = ['dc D cols=3', '  room r1 cell=6 serial=A1', ...[2, 3, 4, 5].map((n) => `  room r${n} serial=A${n}`)].join('\n');
    const short = compactLayout(text).text;
    eq(sameDrawing(short, text), null, 'dccompact on a file with cells draws the same');
    ok(/^\s*room r1\b.*\bcell=6\b/m.test(short), `and keeps cell=6 on room r1's own line  (${short.split('\n').find((l) => /\br1\b/.test(l))})`);
    ok(short.split('\n').filter((l) => /^\s*#~detail/.test(l)).every((l) => !/\bcell=/.test(l)), 'and moves no cell= into the details part');
    ok(STANDARD_KEYS.has('cell'), 'cell is a key dccompact keeps on the line');
  }

  // Still one pass: a container of 5,000 children, every tenth naming a
  // cell, lays out in a time comparable to the same one with none.
  {
    const n = 5000;
    const make = (cells) => {
      const lines = ['dc D', '  cage C cols=50'];
      for (let i = 1; i <= n; i++) lines.push(`    node n${i}${cells && i % 10 === 0 ? ` cell=${n - i + 1}` : ''}`);
      return parse(lines);
    };
    const celled = make(true);
    const flat = make(false);
    eq([celled.warnings, celled.all.filter((el) => el.cell).length], [[], n / 10], '500 of 5,000 children name a cell');
    const time = (model) => {
      const runs = [];
      for (let i = 0; i < 7; i++) {
        const t0 = performance.now();
        layout(model.root);
        runs.push(performance.now() - t0);
      }
      return runs.sort((x, y) => x - y)[3];
    };
    const celledMs = time(celled);
    const flatMs = time(flat);
    console.log(`  named cells: 5,000 children, 500 of them named, lay out in ${celledMs.toFixed(1)} ms; with none named ${flatMs.toFixed(1)} ms`);
    ok(celledMs < flatMs * 4 + 20, `a container with named cells lays out in a time comparable to one without  (${celledMs.toFixed(1)} ms against ${flatMs.toFixed(1)} ms)`);
    eq(boxOf(celled, 'D/C/n5000').x, boxOf(celled, 'D/C/n1').x - (boxOf(celled, 'D/C/n2').x - boxOf(celled, 'D/C/n1').x),
       'n5000 at cell 1, n1 in the next free cell');
    const far = parse(['dc D', '  cage C cols=1', '    node a', '    node b cell=100000']);
    const t0 = performance.now();
    layout(far.root);
    const farMs = performance.now() - t0;
    ok(farMs < 500 && boxOf(far, 'D/C/b').y - boxOf(far, 'D/C/a').y === 99999 * (12 + 18),
       `the furthest cell there is draws, as far down as it says  (${farMs.toFixed(1)} ms)`);
  }

  // The editor offers the key.
  {
    const offer = (text) => (suggestionsFor(text, text.length) || { options: [] }).options.map((o) => o.text);
    ok(offer('dc D cols=3\n  room H ').includes('cell='), 'the editor offers cell= on an element line');
    ok(referenceSnippets().some((s) => /\bcell=\d/.test(s)), 'and the Syntax panel shows it');
  }

  // The example loads clean, draws the owner's example, and its cables
  // reach the racks where they now stand.
  {
    const text = readFileSync(join(root, 'examples/cells.dc'), 'utf8');
    const ex = parseLayout(text);
    eq(ex.warnings, [], 'examples/cells.dc loads with no warnings');
    layout(ex.root);
    eq(cellsOf(ex, rooms), [[1, 2], [0, 0], [0, 1], [0, 2], [1, 0]], 'room 1 at cell 6: rooms 2, 3, 4, then room 5 and a gap');
    const [r3, r4] = ['DC/2/A/R3', 'DC/2/A/R4'].map((k) => boxOf(ex, k));
    const rackPitch = r3.x - boxOf(ex, 'DC/2/A/R2').x;
    eq(r4.x - r3.x, 2 * rackPitch, 'rack R4 at cell 5 of its row: a gap where the fourth rack would be');
    eq(sameDrawing(compactLayout(text).text, text), null, 'the shorter file dccompact writes for it draws the same');
    const cache = routeOf(ex);
    const touches = (net, el) => {
      const b = el.box;
      return segsOf(cache, net).some((sg) => [[sg.x0, sg.y0], [sg.x1, sg.y1]].some(([x, y]) =>
        (Math.abs(x - b.x) < 1e-6 || Math.abs(x - (b.x + b.w)) < 1e-6) && y >= b.y && y <= b.y + b.h));
    };
    const spines = ex.all.filter((el) => el.attrs.role === 'spine');
    const tors = ex.all.filter((el) => el.attrs.role === 'tor');
    eq([spines.length, spines.filter((el) => touches('data', el)).length], [2, 2], 'both spines, in room 1 at cell 6, have their cables at their sides');
    eq([tors.length, tors.filter((el) => touches('data', el)).length], [13, 13], 'and so does every ToR, R4 at its cell too');
  }

  // A file with no cell values takes none of this: no container in any
  // example is a cell grid but the one that asks to be.
  {
    const dcFiles = (dir) => readdirSync(join(root, dir), { recursive: true }).filter((f) => String(f).endsWith('.dc'))
      .map((f) => join(dir, String(f)));
    const grids = [];
    for (const file of [...dcFiles('examples'), ...dcFiles('tests/fixtures')]) {
      if (file.endsWith('cells.dc')) continue;
      const m = parseLayout(readFileSync(join(root, file), 'utf8'));
      if (m.all.some((el) => el.cellGrid || el.cell)) grids.push(file);
    }
    eq(grids, [], 'no other example or fixture has a cell, so each draws exactly as it did');
  }
}

// ------------------------------------------------------------ spread (DV-019)
// spread=yes makes an element as wide as the room inside its parent, where it
// is alone on its line of its parent's children, and spaces each line of its
// own children across its whole width: the first at its left edge, the last
// at its right, equal gaps between. It inherits; spread=no turns it off for
// an element and everything beneath it. Only widths and x move.
{
  const parse = (lines) => parseLayout(lines.join('\n'));
  const laid = (lines) => {
    const m = parse(lines);
    layout(m.root);
    return m;
  };
  const boxOf = (m, key) => m.byKey.get(key).box;
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const right = (b) => b.x + b.w;
  // Every gap between neighbours in a line, left to right.
  const gapsOf = (m, keys) => keys.slice(1).map((k, i) => boxOf(m, k).x - right(boxOf(m, keys[i])));
  const allBoxes = (m) => m.all.map((el) => el.box && [el.box.x, el.box.y, el.box.w, el.box.h]);
  const yh = (m) => m.all.map((el) => el.box && [el.box.y, el.box.h]);

  // A room of three rows of six, three and two racks.
  const hall = (room = '', b = '', c = '') => ['dc D', `  room R${room}`, '    row A', '      rack [1..6] u=8',
    `    row B${b}`, '      rack [1..3] u=8', `    row C${c}`, '      rack [1..2] u=8'];
  const plain = laid(hall());
  const spread = laid(hall(' spread=yes'));
  eq(spread.warnings, [], 'spread=yes parses clean');
  const inside = boxOf(spread, 'D/R').w - 2 * padOf('room');
  for (const row of ['A', 'B', 'C']) {
    const box = boxOf(spread, `D/R/${row}`);
    eq([box.x, box.w], [boxOf(spread, 'D/R').x + padOf('room'), inside], `row ${row} is as wide as the room's inside`);
  }
  eq(boxOf(spread, 'D/R').w, boxOf(plain, 'D/R').w, 'the room itself is no wider: its widest row already filled it');
  {
    const b = boxOf(spread, 'D/R/B');
    const [r1, r3] = [boxOf(spread, 'D/R/B/1'), boxOf(spread, 'D/R/B/3')];
    eq([r1.x, right(r3)], [b.x + padOf('row'), right(b) - padOf('row')], 'row B: its first rack at the left edge, its last at the right');
    const gaps = gapsOf(spread, ['D/R/B/1', 'D/R/B/2', 'D/R/B/3']);
    ok(gaps.every((g) => near(g, gaps[0])) && gaps[0] > gapsOf(plain, ['D/R/B/1', 'D/R/B/2'])[0], `and the same gap between each pair, wider than before  (${gaps})`);
    eq(gapsOf(spread, ['D/R/A/1', 'D/R/A/2']), gapsOf(plain, ['D/R/A/1', 'D/R/A/2']), 'row A, the widest, keeps its gaps');
  }
  eq(yh(spread), yh(plain), 'no height and no y moves');
  ok(spread.all.filter((el) => el.kind === 'rack').every((el) => el.box.w === RACK_W), 'every rack keeps its width');
  ok(spread.all.filter((el) => el.kind === 'rack').every((el, i) => near(el.box.y, plain.all.filter((p) => p.kind === 'rack')[i].box.y)),
     'and stands where it stood, top to bottom');

  // spread=no turns it off for one row and everything in it; spread=yes on
  // one row alone spreads that row and nothing beside it.
  {
    const off = laid(hall(' spread=yes', '', ' spread=no'));
    eq(boxOf(off, 'D/R/C').w, boxOf(plain, 'D/R/C').w, 'spread=no on row C keeps it its own width');
    eq(['D/R/C/1', 'D/R/C/2'].map((k) => boxOf(off, k).x), ['D/R/C/1', 'D/R/C/2'].map((k) => boxOf(plain, k).x), 'and its racks where they were');
    eq(boxOf(off, 'D/R/B').w, inside, 'while row B still spreads');
    const one = laid(hall('', ' spread=yes'));
    eq([boxOf(one, 'D/R/B').w, boxOf(one, 'D/R/C').w], [inside, boxOf(plain, 'D/R/C').w], 'spread=yes on row B alone: B spreads, C does not');
    const nest = (k) => laid(['dc D', '  room R spread=yes', `    cage K cols=1${k}`, '      cage L cols=1', '        node a w=60',
      '        cage M spread=yes', '          node b', '          node c', '      node wide w=100']);
    const [on, again] = [nest(''), nest(' spread=no')];
    const pad = padOf('cage');
    eq(boxOf(on, 'D/R/K/L').w, boxOf(on, 'D/R/K').w - 2 * pad, 'with spread on, cage L fills cage K');
    eq(boxOf(again, 'D/R/K/L').w, 60 * U_PX + 2 * pad, 'beneath spread=no on K, cage L stays as wide as what is in it');
    eq(boxOf(again, 'D/R/K/L/M').w, 60 * U_PX, 'and spread=yes further down turns it on again: M fills L');
    ok(boxOf(again, 'D/R/K/L/M').w > boxOf(laid(['dc D', '  cage M', '    node b', '    node c']), 'D/M').w,
       'M is wider than it measures on its own');
  }

  // A file with no spread=yes lays out exactly as before, and spread=no
  // alone changes nothing.
  eq(allBoxes(laid(hall('', '', ' spread=no'))), allBoxes(plain), 'spread=no with no spread=yes above changes nothing');

  // A row stacked with cols=1: the network layer over the racks widens to
  // their width, and its spines run edge to edge.
  {
    const row = (attrs) => laid(['dc D', `  row A cols=1${attrs}`, '    network net dir=x', '      spine [1..3]',
      '    servers srv dir=x', '      rack [1..8] u=8']);
    const m = row(' spread=yes');
    const [net, srv] = [boxOf(m, 'D/A/net'), boxOf(m, 'D/A/srv')];
    eq([net.x, net.w], [srv.x, srv.w], 'the network layer is as wide as the racks below it');
    const spines = ['D/A/net/1', 'D/A/net/2', 'D/A/net/3'];
    eq([boxOf(m, spines[0]).x, right(boxOf(m, spines[2]))], [net.x + padOf('network'), right(net) - padOf('network')], 'its spines run from edge to edge');
    const gaps = gapsOf(m, spines);
    ok(near(gaps[0], gaps[1]), `with equal gaps  (${gaps})`);
    const centred = row(' align=center spread=yes');
    eq(boxOf(centred, 'D/A/net').w, srv.w, 'align=center does not stop a spreading layer widening');
  }

  // What keeps its size: a device, w= included; a collapsed container; a
  // rack and its U slots; a layout=tiles room.
  {
    const m = laid(['dc D cols=1 spread=yes', '  node panel w=20', '  cage wide w=200', '    node a', '  cage shut', '    node b']);
    eq(boxOf(m, 'D/panel').w, 20 * U_PX, 'a device keeps its w=');
    const shut = parse(['dc D cols=1 spread=yes', '  cage wide w=200', '    node a', '  cage shut', '    node b']);
    shut.byKey.get('D/shut').collapsed = true;
    layout(shut.root);
    eq(boxOf(shut, 'D/shut').w, 190, 'a collapsed container keeps its compact size');
    const rack = laid(['dc D cols=1 spread=yes', '  cage wide w=200', '    node a', '  rack R u=8', '    node n u=2', '    node m at=8']);
    eq([boxOf(rack, 'D/R').w, boxOf(rack, 'D/R/n').w], [RACK_W, RACK_W - 2 * padOf('rack')], 'a rack alone on its line keeps its width, and its nodes theirs');
    const tiles = (s) => laid(['dc D cols=1' + s, '  cage wide w=400', '    node a', '  room H layout=tiles', '    row A',
      '      rack r1 u=8 grid=A1', '      rack r2 u=8 grid=A3']);
    const [t0, t1] = [tiles(''), tiles(' spread=yes')];
    eq(['D/H', 'D/H/A', 'D/H/A/r1', 'D/H/A/r2'].map((k) => boxOf(t1, k)), ['D/H', 'D/H/A', 'D/H/A/r1', 'D/H/A/r2'].map((k) => boxOf(t0, k)),
       'a layout=tiles room and its racks are drawn as without spread');
  }

  // Named cells: the columns stay lined up, and the grid spans the width.
  {
    const m = laid(['dc D cols=1', '  cage wide w=300', '    node x', '  cage C cols=3 spread=yes', '    node a', '    node b w=30',
      '    node c cell=5', '    node d']);
    const c = boxOf(m, 'D/C');
    eq(c.w, boxOf(m, 'D/wide').w, 'a cell grid that spreads is as wide as its parent\'s inside');
    eq(boxOf(m, 'D/C/c').x, boxOf(m, 'D/C/b').x, 'c, at cell 5, still stands under b');
    eq(boxOf(m, 'D/C/a').x, c.x + padOf('cage'), 'the first column at the left edge');
    eq(right(boxOf(m, 'D/C/d')) <= right(c) - padOf('cage') + 1e-9, true, 'and nothing past the right edge');
    eq(right(boxOf(m, 'D/C/d')), right(c) - padOf('cage'), 'd, alone in the last column, ends at the right edge');
    const plainGrid = laid(['dc D cols=1', '  cage wide w=300', '    node x', '  cage C cols=3', '    node a', '    node b w=30',
      '    node c cell=5', '    node d']);
    const step = (mm) => [boxOf(mm, 'D/C/b').x - boxOf(mm, 'D/C/a').x, boxOf(mm, 'D/C/d').x - boxOf(mm, 'D/C/b').x];
    const [s0, s1] = [step(plainGrid), step(m)];
    ok(near(s1[0] - s0[0], s1[1] - s0[1]) && s1[0] > s0[0], `the spare width goes equally between the columns  (${s0} -> ${s1})`);
  }

  // A value it does not know is reported once and read as no.
  {
    const m = laid(hall(' spread=maybe'));
    eq(m.warnings, ['line 2: "R": spread=maybe is not yes or no -- read as no, here and beneath'], 'spread=maybe is reported');
    eq(allBoxes(m), allBoxes(plain), 'and read as no');
    eq(laid(hall(' spread=YES')).warnings, [], 'case does not matter');
    eq(allBoxes(laid(hall(' spread=Yes'))), allBoxes(spread), 'spread=Yes is spread=yes');
  }

  // Where, never what: a details line may not set it, and dccompact keeps it
  // on the element's own line.
  {
    const m = parse(['dc D', '  room a', '#~detail D/a spread=yes serial=SN1']);
    eq(m.warnings, ['line 3: #~detail D/a: spread= shapes the floor plan, so it belongs on the element’s own line, not in the details -- ignored'],
       'a details line setting spread= is reported');
    eq([m.byKey.get('D/a').attrs.spread, m.byKey.get('D/a').attrs.serial], [undefined, 'SN1'], 'and left out; the rest still applies');
    const text = ['dc D', '  room R spread=yes', ...[1, 2, 3].map((n) => `    row r${n} serial=S${n}\n      rack [1..${n}] u=8`)].join('\n');
    const short = compactLayout(text).text;
    eq(sameDrawing(short, text), null, 'dccompact on a file with spread= draws the same');
    ok(/^\s*room R\b.*\bspread=yes\b/m.test(short), 'and keeps spread=yes on the room line');
    ok(STANDARD_KEYS.has('spread'), 'spread is a key dccompact keeps on the line');
  }

  // The editor offers it and its values, and the Syntax panel shows it.
  {
    const offer = (text) => (suggestionsFor(text, text.length) || { options: [] }).options.map((o) => o.text);
    ok(offer('dc D\n  room H ').includes('spread='), 'the editor offers spread= on an element line');
    eq(offer('dc D\n  room H spread='), ['spread=yes', 'spread=no'], 'with yes and no');
    ok(referenceSnippets().some((s) => /\bspread=yes\b/.test(s)), 'and the Syntax panel shows it');
  }

  // Still one pass each way: the big example with spread=yes lays out in a
  // time comparable to it without.
  {
    const text = readFileSync(join(root, 'examples/mega.dc'), 'utf8');
    // Its halls drawn in rows rather than at their tiles (tiles=off), as
    // spread= leaves a tile room as it is. The best of three passes each way:
    // at 518,000 elements (DV-043) one collection of the suite's heap can
    // land in a single pass and take a second on its own.
    const time = (src) => {
      const m = parseLayout(src);
      layout(m.root, () => true, { tiles: false });
      let best = Infinity;
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now();
        layout(m.root, () => true, { tiles: false });
        best = Math.min(best, performance.now() - t0);
      }
      return [best, m];
    };
    const [base] = time(text);
    const [with_, m] = time(text.replace(/^(dc \S+)/m, '$1 spread=yes'));
    ok(with_ < base * 3 + 50, `examples/mega.dc with spread=yes lays out in ${with_.toFixed(0)} ms (${base.toFixed(0)} ms without)`);
    ok(m.all.filter((el) => el.kind === 'row').every((el, i, rows) => el.box.w === rows[0].box.w || el.parent !== rows[0].parent),
       'and every row in a hall is as wide as the others');
  }
}

// -------------------------------------------------------- routes between picks
// Pick two or more elements and the viewer draws only what connects them:
// each network that joins them on its own, by its shortest routes and every
// equally short alternative. A route only crosses networks when no single
// one joins the two -- a server's mgmt cable is not a way onto the data
// fabric just because both reach the same ToR.
{
  const m = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
  const between = (...paths) => routesBetween(paths.map((p) => m.resolve(p)));
  const summary = (r) => r.pairs.map((p) => p.routes.map((x) => `${x.net}:${x.hops}`).join(' '));

  const rack = between('DH1/A/R01/u05', 'DH1/A/R01/u07');
  eq(summary(rack), ['data:2 mgmt:2'], 'two servers in one rack: both networks meet at their ToR');
  eq(rack.links.size, 4, 'four cables: each server to the ToR, on each net');

  const rows = between('DH1/A/R01/u05', 'DH1/B/R03/u07');
  eq(summary(rows), ['data:4'], 'in different rows: only data reaches, up to the spines and down');
  eq(rows.nets.get('data'), 10, 'by every spine, since each gives an equally short route');
  ok(![...rows.links].some((l) => l.net === 'mgmt'), 'and no route borrows a mgmt cable to reach the data fabric');

  eq(summary(between('DH1/E/R01/d01', 'DH1/E/R02/d03')), ['data:4 storage:1'],
     'every network that joins them is shown, each by its own shortest route');
  eq(summary(between('DH1/A/R01', 'DH1/B/R03')), ['data:2'], 'a rack stands for everything in it: two racks, their uplinks');
  eq(between('DH1/A/R01/u05', 'DH1/A/R01/tor', 'MDF/S1/SP1/spine').pairs.length, 3, 'three picks are three pairs');

  const dataOff = routesBetween([m.resolve('DH1/A/R01/u05'), m.resolve('DH1/B/R03/u07')], (net) => net !== 'data');
  eq([dataOff.pairs[0].routes.length, dataOff.links.size], [0, 0], 'with data unticked, the two have no route');

  // A layout that gives each tier its own net is only connected across them.
  const d = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const tiers = routesBetween([d.resolve('P1/A/R01/s1'), d.resolve('P2/A/R04/s8')]);
  eq([tiers.pairs[0].mixed, tiers.pairs[0].routes[0].hops], [true, 6],
     'where no one net joins them, the route crosses networks: NIC, TOR uplink, plane, and back');
  ok(['nica', 'fabric', 'plane1'].every((n) => tiers.nets.has(n)), 'over every tier it climbs');
}

// ------------------------------------------------------- capacity and traffic
// gbps= says what a cable carries; a flow metric loaded onto the cables is
// routed over the fabric the way it would travel -- shortest routes, shared
// where they fork, through switches only -- and summed onto every cable.
{
  const text = [
    'dc D',
    '  rack R1 u=10',
    '    node tor role=tor +switch',
    '    node s[1..2] role=server',
    '  rack R2 u=10',
    '    node tor role=tor +switch',
    '    node s[1..2] role=server',
    '  rack SP u=10',
    '    node spine[1..2] role=spine +switch',
    'net data gbps=25',
    'net up gbps=100',
    'net mgmt gbps=1 traffic=no',
    'link data role=server role=tor scope=rack',
    'link mgmt role=server role=tor scope=rack',
    'link up role=tor spine1',
    'link up role=tor spine2 gbps=300 weight=3',
  ].join('\n');
  const m = parseLayout(text);
  eq(m.warnings, [], 'capacity, weight and traffic= parse without a word');
  eq([m.nets.get('data').gbps, m.nets.get('up').gbps, m.nets.get('mgmt').traffic], [25, 100, false],
     'a net carries its gbps= and traffic=no');
  const up1 = m.links.find((l) => l.net === 'up' && l.b.name === 'spine1');
  const up2 = m.links.find((l) => l.net === 'up' && l.b.name === 'spine2');
  eq([up1.gbps, up1.weight, up2.gbps, up2.weight], [100, 1, 300, 3],
     'a link rule’s gbps= and weight= override the net’s, and default to it and to 1');
  const bad = parseLayout('dc D\n  node a\n  node b\nnet x gbps=fast traffic=sometimes\nlink x a b gbps=-1 weight=0');
  eq(bad.warnings.length, 4, 'a gbps=, weight= or traffic= that is not one is reported');
  eq([bad.nets.get('x').gbps, bad.nets.get('x').traffic, bad.links[0].gbps, bad.links[0].weight], [null, true, null, 1],
     'and falls back: no capacity, carries traffic, weight 1');

  // Units: the factor to Gb/s, from unit= or else the metric's name.
  eq([bitRate('Gb/s'), bitRate('Mbps'), bitRate('MB/s'), bitRate('kbit/s'), bitRate('bps'), bitRate('pps')],
     [1, 0.001, 0.008, 1e-6, 1e-9, null], 'bit and byte rates read as Gb/s, and pps does not');
  eq(loadUnit({ unit: '', name: 'iperf_mbps_out' }).toGbps, 0.001, 'a unit can come from the metric’s name');
  eq(loadUnit({ unit: '', name: 'Gb/s' }).toGbps, 1, 'or be the whole name, as a wide TSV column is');
  const pps = loadUnit({ unit: 'pps', name: 'mx_pps' });
  eq([pps.ok, pps.toGbps], [true, null], 'packets a second load the cables, but against no capacity');
  // Any flow metric goes on the cables (DV-007): what does not add up along
  // a path is averaged there instead of refused.
  const pctFlow = loadUnit({ unit: '%', name: 'iperf_rel_median' });
  eq([pctFlow.ok, pctFlow.toGbps, pctFlow.combine], [true, null, 'mean'], 'a percentage does not add up along a path: it is averaged');
  eq(loadUnit({ unit: 'us', name: 'rtt' }).combine, 'mean', 'and so is a latency');
  eq([loadUnit({ unit: '', name: 'uplink/s' }).combine, loadUnit({ unit: 'pps', name: 'p' }).combine,
    loadUnit({ unit: 'GB', name: 'v' }).combine], ['sum', 'sum', 'sum'], 'a number with no unit, a rate and a volume add up');
  ok(!loadUnit({ unit: '%', name: 'cpu' }, 'hosts').ok, 'a per-host percentage still cannot be sent anywhere');

  const overlayOf = (results) => bindOverlay([...parseResults(results).values()][0], m);
  const ov = overlayOf([
    '!test gbps unit=Gb/s',
    'gbps R1/s1 18 peer=R2/s1',
    'gbps R1/s1 22 peer=R2/s1',
    'gbps R1/s2 5 peer=nowhere',
  ].join('\n'));
  ok(loadable(ov), 'a flow metric in Gb/s can load the cables');
  const { flows, unresolved } = flowsOf(ov, m);
  eq(flows.map((f) => [f.src.name, f.dst.path, f.value]), [['s1', 'D/R2/s1', 20]],
     'one flow per pair, its samples reduced by the metric’s aggregation');
  eq(unresolved, 1, 'a peer the layout does not have is counted');

  const at = (r, link) => r.loads.get(link) || [0, 0];
  const s1 = m.resolve('R1/s1');
  const nic = s1.links.find((l) => l.net === 'data');
  const mgmt = s1.links.find((l) => l.net === 'mgmt');
  const r1tor = m.resolve('R1/tor');
  const upOf = (spine) => r1tor.links.find((l) => l.net === 'up' && l.b.name === spine);

  const even = routeTraffic(m, flows, { split: 'even' });
  eq([even.routed, even.delivered, even.unrouted.length], [1, 20, 0], 'the flow is routed whole');
  const sent = nic.a === s1 ? at(even, nic)[0] : at(even, nic)[1];
  eq(sent, 20, 'its NIC cable carries all of it, in the direction it was sent');
  eq(Math.min(...at(even, nic)), 0, 'and nothing the other way: a cable is full duplex');
  eq(utilOf(nic, at(even, nic), 1), 0.8, '20 Gb/s on a 25G cable is 80% used');
  eq(at(even, mgmt), [0, 0], 'a traffic=no net carries none of it, though it reaches the same ToR');
  eq([Math.max(...at(even, upOf('spine1'))), Math.max(...at(even, upOf('spine2')))], [5, 15],
     'where routes fork it is shared by weight=: one share to spine1, three to spine2');

  const byCap = routeTraffic(m, flows, { split: 'capacity' });
  eq([Math.max(...at(byCap, upOf('spine1'))), Math.max(...at(byCap, upOf('spine2')))], [2, 18],
     'split by capacity, the 300G uplink at weight 3 takes nine shares to the 100G one’s one');

  const rolls = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    const r = routeTraffic(m, flows, { split: 'hashed', seed });
    const a = Math.max(...at(r, upOf('spine1')));
    const b = Math.max(...at(r, upOf('spine2')));
    ok((a === 20 && b === 0) || (a === 0 && b === 20), `hashed, seed ${seed}: the whole flow takes one uplink`);
    rolls.add(a ? 'spine1' : 'spine2');
  }
  eq(rolls.size, 2, 'and another seed can put it on the other');
  const again = routeTraffic(m, flows, { split: 'hashed', seed: 7 });
  eq([...again.loads].map(([l, x]) => x), [...routeTraffic(m, flows, { split: 'hashed', seed: 7 }).loads].map(([l, x]) => x),
     'the same seed always rolls the same way');

  // Not routed, and why.
  const lonely = parseLayout('dc D\n  node a +switch\n  node b +switch\n  node c\nnet x\nlink x a b');
  const ab = routeTraffic(lonely, [
    { id: 0, src: lonely.resolve('a'), dst: lonely.resolve('c'), value: 1 },
    { id: 1, src: lonely.resolve('a'), dst: lonely.resolve('a'), value: 1 },
  ]);
  eq(ab.unrouted.map((u) => u.why), ['c has no cables', 'from an element to itself'], 'a flow that cannot go says why');

  // Only switches forward: a dual-homed server is not a path between its two
  // ToRs, even where it ties with the one through a spine.
  const dual = parseLayout([
    'dc D',
    '  node tora +switch',
    '  node torb +switch',
    '  node spine +switch',
    '  node x',
    '  node y',
    '  node h',
    'net n gbps=10',
    'link n x tora',
    'link n y torb',
    'link n h tora',
    'link n h torb',
    'link n tora spine',
    'link n torb spine',
  ].join('\n'));
  const xy = routeTraffic(dual, [{ id: 0, src: dual.resolve('x'), dst: dual.resolve('y'), value: 8 }]);
  const h = dual.resolve('h');
  eq(h.links.map((l) => Math.max(...(xy.loads.get(l) || [0, 0]))), [0, 0],
     'nothing passes through a host, however short the way through it');
  eq(xy.switches, 3, 'the switches are the elements tagged +switch');
  const ring = parseLayout('dc D\n  node sw +switch\n  node p\n  node q\n  node r\nnet n\nlink n p q\nlink n q r\nlink n p sw');
  eq(routeTraffic(ring, [{ id: 0, src: ring.resolve('p'), dst: ring.resolve('r'), value: 1 }]).unrouted.map((u) => u.why),
     ['no route through +switch elements'], 'servers cabled only to each other do not forward, and it says so');
  const untagged = parseLayout('dc D\n  node a\n  node b\n  node c\nnet n\nlink n a b\nlink n b c');
  const abc = routeTraffic(untagged, [{ id: 0, src: untagged.resolve('a'), dst: untagged.resolve('c'), value: 1 }]);
  eq([abc.switches, abc.routed], [0, 1], 'a layout that tags nothing +switch forwards through everything');

  // What an element's cables carry: a rack's are its uplinks.
  const rack = cablesOf(m.resolve('R1'), even, 1);
  eq([...rack.keys()], ['up'], 'a container’s cables are the ones leaving it');
  const upRec = rack.get('up');
  eq([upRec.cables, upRec.gbps, upRec.out, upRec.in], [2, 400, 20, 0], 'with their capacity and the traffic out and in');
  ok(busiest(even, 1, 1)[0].link === nic, 'the busiest cable is the fullest one');
  eq([formatGbps(25), formatGbps(1600), formatGbps(0.1), formatGbps(2.5)], ['25G', '1.6T', '100M', '2.5G'],
     'capacities print the way they are written');

  // Between picks: the narrowest hop's capacity bounds what two can move.
  const pick = routesBetween([m.resolve('R1/s1'), m.resolve('R2/s2')], (net) => net === 'data' || net === 'up');
  eq(pick.pairs[0].routes.map((r) => [r.net, r.hops, r.gbps]), [['data + up', 4, 25]],
     'two servers can move at most what one NIC carries');
  const racks = routesBetween([m.resolve('R1'), m.resolve('R2')], (net) => net === 'up');
  eq(racks.pairs[0].routes.map((r) => r.gbps), [400], 'two racks: their uplinks, all together');

  // Drawn: a lane carries every cable along it, and is coloured by the
  // fullest of them.
  layout(m.root);
  const rerouted = routeTraffic(m, [
    { id: 0, src: m.resolve('R1/s1'), dst: m.resolve('R1/s2'), value: 10 },
    { id: 1, src: m.resolve('R1/s2'), dst: m.resolve('R2/s1'), value: 25 },
  ]);
  const r = new Renderer({ getContext: () => null }, viewOf(m));
  r.camera.scale = 4;
  r.rebuildLinkCache(0, null, null, cableView({
    view: 'model', views: ['model'], model: { loads: rerouted.loads, toGbps: 1, unit: 'Gb/s' }, anyCapacity: true,
  }), false);
  const styles = [...r.linkCache.nets.get('data').segs.keys()];
  ok(styles.every((s) => typeof s === 'object' && s.width >= 1), 'drawn by traffic, every piece has a style');
  const busy = styles.filter((s) => !s.idle);
  ok(busy.some((s) => s.color === LOAD_COLORS.over || s.color === loadColor(1)), 'a full cable is drawn full');
  ok(busy.some((s) => s.color === loadColor(0.4)), 'a 40% one as 40%');
  const widest = Math.max(...busy.map((s) => s.width));
  ok(widest > Math.min(...busy.map((s) => s.width)), 'and what carries more is drawn wider');
  ok(styles.some((s) => s.idle), 'idle cables stay, quieter');
  ok(![...r.linkCache.nets.get('mgmt').segs.keys()].some((s) => !s.idle), 'traffic=no draws idle');

  r.rebuildLinkCache(0, null, null, null, true);
  const capStyles = [...r.linkCache.nets.get('up').segs.keys(), ...r.linkCache.nets.get('data').segs.keys()];
  eq(Math.max(...capStyles.map((s) => s.width)), capacityWidth(300), 'drawing capacity, the fastest cable is the widest');
  ok(capacityWidth(25) < capacityWidth(100) && capacityWidth(100) < capacityWidth(400), 'each step of port speed one step wider');

  // The example pair: an incast past what two NICs can take.
  const d = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  eq(d.warnings, [], 'examples/dual-plane.dc parses clean with its capacities');
  const dov = bindOverlay([...parseResults(readFileSync(join(root, 'examples/dual-plane-flows.tsv'), 'utf8')).values()][0], d);
  const dflows = flowsOf(dov, d).flows;
  const dr = routeTraffic(d, dflows, { split: 'even' });
  eq([dr.routed, dr.unrouted.length], [17, 0], 'its flows all route');
  const top = busiest(dr, 1, 3);
  eq(top.map((row) => Math.round(row.util * 100)), [160, 160, 80], 'the incast is 160% of the NICs it lands on');
  eq(top[0].link.b.path.endsWith('R02/s5') || top[0].link.a.path.endsWith('R02/s5'), true, 'at R02/s5');
}

// ------------------------------------------- host and peer, any metric (DV-007)
// A table written `timestamp host peer metric ...` is flows; a column of what
// each host received runs from the peer to the host; a metric that does not
// add up is averaged on each cable; and each cable can print one figure.
{
  // The reader: the peer column, and the metrics after it.
  const warnings = [];
  const rows = [];
  const read = readWideTsv([
    'timestamp\thost\tpeer\tuplink/s\tdownlink/s\trtt (us)',
    '2026-11-06T12:00:00\ta\tb\t40\t5\t180',
    '2026-11-06T12:00:10\ta\tb\t38\t\t185',
    '2026-11-06T12:00:00\tb\t\t7\t1\t',
  ].join('\n'), (name, sample) => rows.push({ name, sample }), warnings);
  eq(warnings, [], 'a host-and-peer table reads without a word');
  eq(read.peer, true, 'its third column is the peer');
  eq(read.columns.map((c) => [c.name, c.unit]), [['uplink/s', ''], ['downlink/s', ''], ['rtt', 'us']],
     'and the metrics start after it, units and all');
  eq(read.hosts, ['a', 'b'], 'a peer is a host too');
  eq(rows.filter((r) => r.sample.meta.peer === 'b').map((r) => r.name),
     ['uplink/s', 'downlink/s', 'rtt', 'uplink/s', 'rtt'], 'every reading of a row names its peer, and a blank cell is no reading');
  eq(rows.filter((r) => r.sample.target === 'b').map((r) => [r.name, r.sample.meta.peer]),
     [['uplink/s', undefined], ['downlink/s', undefined]], 'a blank peer cell is a reading of the host alone');
  for (const heading of ['Peer', 'dst', 'Dest', 'destination', 'remote', 'to']) {
    const seen = [];
    readWideTsv(`Timestamp\thost\t${heading}\tx\n1\ta\tb\t5\n`, (name, sample) => seen.push([name, sample.meta.peer]), []);
    eq(seen, [['x', 'b']], `a third column headed ${heading} is the peer`);
  }
  for (const heading of ['peers', 'pier', 'rtt']) {
    const seen = [];
    readWideTsv(`Timestamp\thost\t${heading}\tx\n1\ta\tb\t5\n`, (name) => seen.push(name), []);
    eq(seen, [heading, 'x'], `one headed ${heading} is a metric, as it always was`);
  }
  const bare = [];
  const bareRead = readWideTsv('1\ta\tb\t5\n', (name, sample) => bare.push([name, sample.value, sample.meta.peer]), []);
  eq([bare, bareRead.peer], [[['A', 'b', undefined], ['B', 5, undefined]], false],
     'with no header there is nothing to name a peer column: the third is a metric');
  // A header adopted part-way moves where the metrics start: what was read
  // before it must not lend its column to what comes after.
  const moved = [];
  readWideTsv('1\ta\t5\n# timestamp\thost\tpeer\tx\n2\ta\tb\t6\n', (name, sample) => moved.push([name, sample.value, sample.meta.peer]), []);
  eq(moved, [['A', 5, undefined], ['x', 6, 'b']], 'a commented header that brings a peer column starts the metrics again');
  const both = [];
  const bothWarnings = [];
  readWideTsv('Timestamp\thost\tpeer\tx\n1\ta -> c\tb\t5\n2\ta -> B\tb\t6\n',
    (name, sample) => both.push(sample.meta.peer), bothWarnings);
  eq(both, ['b', 'b'], 'an arrow and a peer column both: the peer column is the one read');
  eq(bothWarnings.length, 1, 'and where they disagree, it says so once');
  ok(/peer column is the one read/.test(bothWarnings[0] || ''), `in words  (${bothWarnings[0]})`);

  // Which way a column ran.
  eq(['downlink/s', 'rx_gbps', 'bytesReceived', 'Inbound Mb/s', 'download', 'iperf_mbps_in', 'uplink/s', 'tx_rx_ratio', 'rtt', 'login_ms']
    .map((n) => receivedFlow(n)), [true, true, true, true, true, false, false, false, false, false],
  'a name that says received runs peer to host; bare in, sent words, and anything else do not');
  eq([receivedFlow('uplink', 'in'), receivedFlow('downlink', 'out'), receivedFlow('downlink', 'IN')], [true, false, true],
     'dir= on the !test line wins over the name');
  const dirWarn = [];
  parseResults('!test x dir=sideways cable=avg\nx a 1 peer=b\n', new Map(), dirWarn);
  eq(dirWarn.length, 2, 'a dir= or cable= that is not one of its values is reported');

  // The table as overlays on a layout, each metric its own way.
  const lay = parseLayout([
    'dc D',
    '  rack R1 u=10',
    '    node tor role=tor +switch',
    '    node a role=server',
    '    node c role=server',
    '  rack R2 u=10',
    '    node tor role=tor +switch',
    '    node b role=server',
    '  rack SP u=10',
    '    node spine[1..2] role=spine +switch',
    'net data gbps=25',
    'net up gbps=100',
    'link data role=server role=tor scope=rack',
    'link up role=tor role=spine',
  ].join('\n'));
  eq(lay.warnings, [], 'the little two-rack fabric parses clean');
  layout(lay.root);
  const table = [
    '!test uplink/s unit=Gb/s',
    'timestamp\thost\tpeer\tuplink/s\tdownlink/s\trtt (us)\tskew',
    '2026-11-06T12:00:00\ta\tb\t20\t4\t180\t-5',
    '2026-11-06T12:00:10\ta\tb\t20\t\t185\t-5',
    '2026-11-06T12:00:00\tc\tb\t10\t2\t100\t5',
  ].join('\n');
  const byName = new Map([...parseResults(table).values()].map((o) => [o.name, bindOverlay(o, lay)]));
  eq([...byName.keys()], ['uplink/s', 'downlink/s', 'rtt', 'skew'], 'one overlay a column, the peer column none');
  eq([...byName.values()].map((o) => [o.hasFlows, o.received]),
     [[true, false], [true, true], [true, false], [true, false]], 'every one is flows, and only the downlink was received');
  const pairs = (o, opts) => flowsOf(o, lay, opts).flows.map((f) => [f.src.name, f.dst.name, f.value]);
  eq(pairs(byName.get('uplink/s')), [['a', 'b', 20], ['c', 'b', 10]], 'an uplink runs host to peer');
  eq(pairs(byName.get('downlink/s')), [['b', 'a', 4], ['b', 'c', 2]], 'a downlink runs peer to host: the peer sent it');
  eq(pairs(byName.get('skew')), [['a', 'b', 0], ['c', 'b', 5]], 'traffic is never below nothing');
  eq(pairs(byName.get('skew'), { signed: true }), [['a', 'b', -5], ['c', 'b', 5]], 'but an average may be of anything');
  eq([loadUnit(byName.get('uplink/s')).toGbps, loadUnit(byName.get('downlink/s')).toGbps], [1, null],
     'a unit on its !test line sets it against gbps=; a column with none loads in its own terms');
  eq(loadUnit(byName.get('rtt')).combine, 'mean', 'a latency column is averaged');
  const forced = bindOverlay([...parseResults('!test rtt unit=us cable=sum\nrtt a 1 peer=b\n').values()][0], lay);
  eq([forced.combine, loadUnit(forced).combine, loadUnit({ ...byName.get('uplink/s'), combine: 'mean' }).combine],
     ['sum', 'sum', 'mean'], 'cable= says otherwise, either way');
  const meanBits = loadUnit({ name: 'gbps', unit: 'Gb/s', combine: 'mean' });
  eq([meanBits.toGbps, meanBits.unit], [null, 'Gb/s'], 'an averaged bit rate is set against no capacity, and keeps its unit');

  // Averaged on the cables: each cable the mean of the flows across it,
  // each counted by the share of it that crosses.
  const rtt = flowsOf(byName.get('rtt'), lay, { signed: true }).flows;
  eq(rtt.map((f) => f.value), [182.5, 100], 'each pair its own aggregation first');
  const avg = averageTraffic(lay, rtt, { split: 'even' });
  ok(avg.averaged, 'an averaged routing says so');
  const at = (r, link, from) => {
    const l = r.loads.get(link) || [0, 0];
    return link.a === from ? l[0] : l[1];
  };
  const nicOf = (name) => lay.resolve(name).links.find((l) => l.net === 'data');
  const r1tor = lay.resolve('R1/tor');
  const ups = r1tor.links.filter((l) => l.net === 'up');
  eq(at(avg, nicOf('a'), lay.resolve('a')), 182.5, 'a cable only one flow crosses shows that flow');
  eq(at(avg, nicOf('b'), lay.resolve('R2/tor')), 141.25, 'one both cross shows their mean');
  eq(at(avg, nicOf('b'), lay.resolve('b')), 0, 'and the way nothing goes shows nothing');
  eq(ups.map((l) => at(avg, l, r1tor)), [141.25, 141.25], 'split evenly over two uplinks, each half of each flow still averages to the mean');
  eq(ups.map((l) => (avg.weights.get(l) || [0, 0])[l.a === r1tor ? 0 : 1]), [1, 1], 'and is over one flow’s worth each');
  const sum = routeTraffic(lay, rtt, { split: 'even' });
  eq(at(sum, nicOf('b'), lay.resolve('R2/tor')), 282.5, 'added up instead, the same cable reads their sum');
  for (let seed = 1; seed <= 6; seed++) {
    const hashed = averageTraffic(lay, rtt, { split: 'hashed', seed });
    const seen = ups.map((l) => at(hashed, l, r1tor)).filter((v) => v > 0).sort((x, y) => x - y);
    ok(JSON.stringify(seen) === JSON.stringify([141.25]) || JSON.stringify(seen) === JSON.stringify([100, 182.5]),
       `hashed, seed ${seed}: an uplink is the mean of the flows it took  (${JSON.stringify(seen)})`);
    eq(at(hashed, nicOf('b'), lay.resolve('R2/tor')), 141.25, `hashed, seed ${seed}: where they meet again, still their mean`);
  }
  const adaptive = averageTraffic(lay, rtt, { split: 'adaptive' });
  eq(at(adaptive, nicOf('b'), lay.resolve('R2/tor')), 141.25, 'adaptive routing balances flows, not their values');
  const signed = averageTraffic(lay, flowsOf(byName.get('skew'), lay, { signed: true }).flows, { split: 'even' });
  eq(at(signed, nicOf('b'), lay.resolve('R2/tor')), 0, 'a mean of -5 and 5 is 0, not 2.5');

  // The view of an average: width by the flows across, colour by the
  // average, from the lowest to the highest.
  const view = cableView({
    view: 'model', views: ['model'], anyCapacity: true,
    model: { loads: avg.loads, toGbps: null, unit: 'us', averaged: true, result: avg },
  });
  eq([view.colour, view.averaged, view.toGbps, view.low, view.high], ['average', true, null, 100, 182.5],
     'an average is its own colouring, against no capacity, over its own range');
  const aShare = view.share(nicOf('a'));
  eq([Math.max(aShare[0], aShare[1]), aShare[2]], [1, 1], 'the highest average is the top of the range, over one flow');
  eq([view.share(nicOf('c'))[2], view.share(nicOf('b'))[2]], [0, 0.5], 'the lowest the bottom, and the rest along it');
  const v = view.value(nicOf('b'));
  eq(Math.max(v[0], v[1]), 282.5, 'its value is the average times the flow behind it');

  // Drawn: averages coloured along the range, and nothing grey for want of
  // a capacity an average never had.
  const draw = new Renderer({ getContext: () => null }, viewOf(lay));
  draw.camera.scale = 4;
  draw.rebuildLinkCache(0, null, null, view, false);
  const avgStyles = [...draw.linkCache.nets.get('data').segs.keys()].filter((st) => !st.idle);
  ok(avgStyles.length && avgStyles.every((st) => st.color !== LOAD_COLORS.unknown), 'an average is never the no-capacity grey');
  ok(avgStyles.some((st) => st.color === ramp('plasma', 1)) && avgStyles.some((st) => st.color === ramp('plasma', 0.3)),
     'the highest and lowest averages take the two ends of the ramp');
  // A load that is not in bits, on a layout with gbps=: coloured against the
  // busiest cable, as the key says, not grey (it used to be grey).
  const counts = routeTraffic(lay, flowsOf(byName.get('downlink/s'), lay).flows, { split: 'even' });
  draw.rebuildLinkCache(0, null, null, cableView({
    view: 'model', views: ['model'], anyCapacity: true, model: { loads: counts.loads, toGbps: null, unit: '' },
  }), false);
  const countStyles = [...draw.linkCache.nets.get('data').segs.keys()].filter((st) => !st.idle);
  eq([countStyles.length > 0, countStyles.some((st) => st.color === LOAD_COLORS.unknown)], [true, false],
     'a load not in bits is coloured against the busiest cable even where cables have gbps=');

  // The figure on a cable.
  eq(labelFigure({ colour: 'average' }, { ab: 2, ba: 0, vab: 300, vba: 0 }), { amount: 150, change: false }, 'an average’s figure is its mean');
  eq(labelFigure({ colour: 'average' }, { ab: 1, ba: 1, vab: 100, vba: 180 }), { amount: 180, change: false }, 'the higher way of the two');
  eq(labelFigure({ colour: 'average' }, { ab: 0, ba: 0, vab: 0, vba: 0 }), null, 'and no flows, no figure');
  eq(labelFigure({ colour: 'util' }, { ab: 5, ba: 7 }), { amount: 7, change: false }, 'a load’s is the busier way');
  eq(labelFigure({ colour: 'util' }, { ab: 0, ba: 0 }), null, 'an idle cable has none');
  eq(labelFigure({ compare: new Map() }, { ab: 5, ba: 7, delta: -3 }), { amount: -3, change: true }, 'comparing, the change');
  eq(labelFigure({ compare: new Map() }, { ab: 5, ba: 7, delta: 0 }), null, 'and a cable that did not move has none');
  eq([
    cableFigure({ toGbps: 1 }, 12.4), cableFigure({ toGbps: 0.001 }, 40000), cableFigure({ toGbps: null, unit: 'us' }, 141.25),
    cableFigure({ toGbps: null, unit: '' }, 0.0123), cableFigure({ toGbps: null, unit: 'pps' }, 12345),
    cableFigure({ changeToGbps: 1 }, -3, true), cableFigure({ changeToGbps: null, changeUnit: '%' }, 2.5, true),
    cableFigure({ toGbps: null, unit: 'ms' }, -0.5), cableFigure({ toGbps: 1 }, NaN),
  ], ['12.4G', '40G', '141 us', '0.012', '12.3k pps', '−3G', '+2.5 %', '−0.5 ms', ''],
  'a figure is short: Gb/s as a capacity is written, anything else in its own unit, a change signed');

  // Printed: one figure a cable, where it fits, the biggest first, none on
  // top of another -- through the renderer, with a stand-in for the canvas.
  const printed = [];
  const fakeCtx = {
    save() {}, restore() {}, setLineDash() {}, fillRect() {},
    measureText: (text) => ({ width: (text.length * 6) / draw.camera.scale }),
    fillText: (text, x, y) => printed.push({ text, x, y }),
  };
  draw.ctx = fakeCtx;
  draw.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
  draw.state.traffic = { labels: false };
  draw.rebuildLinkCache(0, null, null, view, false);
  draw.drawCableLabels();
  eq(printed.length, 0, 'nothing is printed until asked for');
  draw.state.traffic.labels = true;
  // Close enough that even the short run from a server to the ToR beside it
  // has room for its figure.
  draw.camera.scale = 30;
  draw.rebuildLinkCache(0, null, null, view, false);
  draw.drawCableLabels();
  ok(printed.length > 0 && printed.every((p) => /^\d+(\.\d+)? us$/.test(p.text)), `asked for, averages are printed in their unit  (${printed.map((p) => p.text).join(', ')})`);
  ok(['183 us', '141 us', '100 us'].every((text) => printed.some((p) => p.text === text)),
     `each cable its own figure  (${printed.map((p) => p.text).join(', ')})`);
  eq(draw.stats.labels, printed.length, 'and the frame counts them');
  printed.length = 0;
  draw.camera.scale = 0.05;
  draw.rebuildLinkCache(0, null, null, view, false);
  draw.drawCableLabels();
  eq(printed.length, 0, 'zoomed out until no figure fits along its cable, none is printed');

  // The example, examples/dual-plane-peers.tsv over examples/dual-plane.dc:
  // both ends report, so the uplink and the downlink are the same traffic.
  const dual = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const exWarnings = [];
  const ex = new Map([...parseResults(readFileSync(join(root, 'examples/dual-plane-peers.tsv'), 'utf8'), new Map(), exWarnings).values()]
    .map((o) => [o.name, bindOverlay(o, dual)]));
  eq(exWarnings, [], 'the example reads without a word');
  eq([...ex.keys()].sort(), ['downlink/s', 'retransmits/s', 'rtt', 'uplink/s'], 'a metric a column, after the peer');
  eq([...ex.values()].map((o) => o.unresolved.length), [0, 0, 0, 0], 'every host and peer is on the floor plan');
  const flowSet = (o) => flowsOf(o, dual).flows.map((f) => `${f.src.path}>${f.dst.path}=${f.value}`).sort();
  eq(flowSet(ex.get('downlink/s')), flowSet(ex.get('uplink/s')), 'the downlink, turned round, is the uplink exactly');
  eq(flowsOf(ex.get('uplink/s'), dual).flows.filter((f) => f.value === 19).length, 8, 'R01 sends each of R03 19 Gb/s, the mean of 20 and 18');
  const exUp = routeTraffic(dual, flowsOf(ex.get('uplink/s'), dual).flows, { split: 'even' });
  const exDown = routeTraffic(dual, flowsOf(ex.get('downlink/s'), dual).flows, { split: 'even' });
  eq([...exDown.loads].map(([l, x]) => [l.a.path, l.b.path, x]), [...exUp.loads].map(([l, x]) => [l.a.path, l.b.path, x]),
     'and they load every cable the same, each way');
  const exRtt = averageTraffic(dual, flowsOf(ex.get('rtt'), dual, { signed: true }).flows, { split: 'even' });
  const slow = dual.resolve('R01/s5');
  const near = (v) => Math.round(v * 1e6) / 1e6;
  eq(slow.links.map((l) => near(Math.max(...(exRtt.loads.get(l) || [0, 0])))), [48, 48], 'the slow pair’s own cables average 48 us');
  ok([...exRtt.loads.values()].every(([x, y]) => near(x) <= 48 && near(y) <= 48), 'and nothing averages more than its slowest flow');
}

// --------------------------------------------- cables by their own value (DV-011)
// With no gbps= -- or a metric that is not a bit rate -- a cable was coloured
// by the load of the lane it ran along against the busiest lane. One cable is
// a small share of that, so nearly every cable came out the same purple-
// magenta, and the card's z-score never reached the cables at all. Each cable
// is its own value now, the busier way: on the card's palette from the lowest
// cable to the highest, or by z-score against the other cables. The checks
// are written once, over the modules they are given, so the mutations after
// them can show that each fails without the fix.
const modulesIn = async (dir) => {
  const at = (name) => import(pathToFileURL(join(dir, name)).href);
  const [parse, results, lay, render, traffic, palette, ui] = await Promise.all(
    ['parse.js', 'results.js', 'layout.js', 'render.js', 'traffic.js', 'palette.js', 'ui.js'].map(at));
  return { parse, results, lay, render, traffic, palette, ui };
};
function cableColourChecks(js) {
  const out = [];
  const check = (cond, name) => out.push([name, !!cond]);
  const same = (a, b, name) => check(JSON.stringify(a) === JSON.stringify(b), `${name}  (${JSON.stringify(a)} != ${JSON.stringify(b)})`);
  const { Renderer: Draw, LOAD_COLORS: COLOURS, loadColor: fullColour, labelFigure: figureOf } = js.render;
  const rampOf = js.palette.ramp;

  // Two racks of ten servers and a spine. No gbps= unless asked for.
  const floor = (gbps = '') => {
    const m = js.parse.parseLayout([
      'dc D',
      '  rack R1 u=42', '    node tor at=42 role=tor +switch', '    node s[01..10] role=server',
      '  rack R2 u=42', '    node tor at=42 role=tor +switch', '    node s[01..10] role=server',
      '  rack SP u=10', '    node spine role=spine +switch',
      `net data ${gbps}`, 'net up',
      'link data role=server role=tor scope=rack', 'link up role=tor spine',
    ].join('\n'));
    js.lay.layout(m.root);
    return m;
  };
  // A card of counters, each row what a switch sent towards a neighbour.
  const cardOf = (m, rows, head = 'unit=Gb/s') => js.results.bindOverlay([...js.results.parseResults([
    `!test cable_traffic ${head} label="Cable traffic"`,
    ...rows.map(([from, v, to, net = 'data']) => `cable_traffic ${from} ${v} link=${to} net=${net}`),
  ].join('\n')).values()][0], m);
  const server = (rack, i) => `${rack}/s${String(i).padStart(2, '0')}`;
  const tens = Array.from({ length: 10 }, (_, i) => i + 1);
  // Drawn on the cables, as the renderer lays them out for the canvas.
  const draw = (m, card, anyCapacity = false) => {
    const unit = js.traffic.loadUnit(card, 'cables');
    const view = js.traffic.viewOf({
      view: 'measured', views: ['measured'], anyCapacity,
      counters: { overlay: card, kind: 'cables', loads: js.traffic.countersOf(card, m).loads, toGbps: unit.toGbps, unit: unit.unit },
    });
    const r = new Draw({ getContext: () => null }, viewOf(m));
    r.camera.scale = 4;
    r.rebuildLinkCache(0, null, null, view, false);
    const find = (net, hit) => {
      for (const [style, s] of r.linkCache.nets.get(net).segs) {
        for (let i = 0; i < s.length; i += 4) if (hit(s[i], s[i + 1], s[i + 2], s[i + 3])) return style;
      }
      return {};
    };
    const port = (path, net) => r.linkCache.ports(m.resolve(path), net);
    return {
      view, r, scale: view.scale || {},
      styles: (net = 'data') => [...r.linkCache.nets.get(net).segs.keys()],
      // A device's own stub, from its port out to its lane: its cables alone.
      stub(path, net = 'data') {
        const P = port(path, net);
        return find(net, (x0, y0, x1, y1) => x0 === P.start && y0 === P.y && y1 === P.y && x1 !== x0);
      },
      // The run of lane into a rack's ToR, which every cable of the rack runs along.
      intoTor(rack) {
        const T = port(`${rack}/tor`, 'data');
        const x = T.edge + T.side * T.lane;
        return find('data', (x0, y0, x1, y1) => x0 === x && x1 === x && (y0 === T.y || y1 === T.y));
      },
      // The stretch of lane a port's cables fan out along.
      fan(path, net) {
        const P = port(path, net);
        const x = P.edge + P.side * P.lane;
        return find(net, (x0, y0, x1, y1) => x0 === x && x1 === x && y0 < P.y && y1 > P.y);
      },
    };
  };
  const stubColours = (d, rack = 'R1') => tens.map((i) => d.stub(server(rack, i)).color);
  // The key's notes, for a view coloured by value (and none for any other).
  const keyOf = (dd) => (dd.view.colour === 'value' ? js.ui.valueKey(dd.view) : { ends: [], notes: [] });

  // The owner's case: counters on cables with no gbps=, 1 to 10 on R1's
  // servers, and 5.5 on one cable alone in R2.
  const m = floor();
  const rows = [...tens.map((i) => ['R1/tor', i, server('R1', i)]), ['R2/tor', 5.5, server('R2', 1)]];
  const card = cardOf(m, rows);
  const d = draw(m, card);
  same([d.view.colour, d.scale.low, d.scale.high, d.scale.n], ['value', 1, 10, 11],
    'no gbps=: the cables are coloured by their own values, from the lowest (1) to the highest (10) of 11');
  const along = (t, palette = 'viridis') => rampOf(palette, Math.round(t * 20) / 20);
  same(stubColours(d), tens.map((v) => along((v - 1) / 9)),
    'cables carrying 1 to 10 take the card’s palette in order, the quietest its first colour and the busiest its last');
  same(new Set(stubColours(d)).size, 10, 'ten loads, ten colours');
  check(d.styles().every((st) => st.color !== COLOURS.over), 'and none is drawn in the over colour');
  same([d.stub(server('R2', 1)).color, d.intoTor('R2').color], [along(0.5), along(0.5)],
    'a cable of 5.5 alone in its rack is the middle colour, and so is the lane it runs along alone');
  same(d.intoTor('R1').color, along(1), 'a lane is the colour of its highest cable: R1’s, into its ToR, the 10’s');
  same([d.intoTor('R1').width, d.intoTor('R2').width, d.stub(server('R1', 1)).width], [7, 3, 2],
    'widths are still the load against the busiest piece: the lane of 55 the widest, 5.5 and 1 narrower');
  // The same cable alone in its rack, the others' range unchanged.
  const alone = draw(m, cardOf(m, [['R1/tor', 4, server('R1', 4)], ['R2/tor', 1, server('R2', 1)], ['R2/tor', 10, server('R2', 10)]]));
  same([alone.stub(server('R1', 4)).color, alone.intoTor('R1').color], [d.stub(server('R1', 4)).color, d.stub(server('R1', 4)).color],
    'a cable of 4 is the same colour alone in its rack as beside six busier cables, and its lane alone is too');

  // A metric that is not a bit rate, with and without gbps= on the cables.
  const pps = draw(m, cardOf(m, rows, 'unit=pps'));
  same([pps.view.colour, pps.view.toGbps], ['value', null], 'a pps metric is coloured by its own values too');
  same(stubColours(pps), stubColours(d), 'pps: 1 to 10 in order along the palette');
  check(pps.styles().every((st) => st.color !== COLOURS.over), 'pps: never the over colour');
  const mg = floor('gbps=25');
  const ppsCap = draw(mg, cardOf(mg, rows, 'unit=pps'), true);
  same([ppsCap.view.colour, ppsCap.stub(server('R1', 10)).color], ['value', along(1)],
    'pps on cables that have a gbps=: still its own values, which no capacity can be set against');

  // The card's palette and its direction.
  const bad = draw(m, cardOf(m, rows, 'unit=Gb/s higher=bad'));
  same([bad.stub(server('R1', 1)).color, bad.stub(server('R1', 10)).color], [rampOf('health', 0), rampOf('health', 1)],
    'higher=bad: green for the quietest cable and red for the busiest, as its switches go');
  const good = draw(m, cardOf(m, rows, 'unit=Gb/s higher=good'));
  same([good.stub(server('R1', 1)).color, good.stub(server('R1', 10)).color], [rampOf('health', 1), rampOf('health', 0)],
    'higher=good turns it round');
  card.palette = 'magma';
  const magma = draw(m, card);
  same([magma.stub(server('R1', 10)).color, d.scale.palette], [rampOf('magma', 1), 'viridis'],
    'a new palette on the card is a new view in that palette; a view already made keeps what it was made with');

  // The renderer lays the cables out again whenever the view it is handed is
  // a new one, which is what a changed card setting makes (app.js keys the
  // view on them) -- and not otherwise.
  let shown = d.view;
  const live = new Draw({ getContext: () => null }, { ...viewOf(m), cableView: () => shown });
  live.camera.scale = 4;
  live.syncLinkCache();
  const laid = live.linkCache;
  live.syncLinkCache();
  check(live.linkCache === laid, 'the same view: the cables are not laid out again');
  shown = magma.view;
  live.syncLinkCache();
  check(live.linkCache !== laid && live.linkCache.load === magma.view,
    'a new view, from a card setting changed, lays them out again on the next frame');

  // Colour by z-score: against the cables, never the card's switches.
  card.palette = 'rdbu';
  card.standardize = 'colour';
  card.zRange = 3;
  card.zShared = null;
  card.stats = { mean: 1000, sd: 1, n: 2, zMin: 0, zMax: 0, wide: 0 };   // the switches', nothing to do with the cables
  const sd = Math.sqrt(7.5);
  const round9 = (v) => Math.round(v * 1e9) / 1e9;
  const z = draw(m, card);
  same([z.view.colour, z.scale.std, z.scale.mean, round9(z.scale.sd)], ['value', 'colour', 5.5, round9(sd)],
    'colour by z-score: against the cables’ own mean and spread, not the card’s switches');
  same(z.stub(server('R2', 1)).color, rampOf('rdbu', 0.5), 'a cable at the cables’ mean is the middle of the ramp');
  const zAt = (v, range) => along((Math.max(-range, Math.min(range, (v - 5.5) / sd)) + range) / (2 * range), 'rdbu');
  same(stubColours(z), tens.map((v) => zAt(v, 3)), 'and every cable by how far it sits from the mean, ±3σ at the ends');
  card.zRange = 4.5 / sd;
  const ends = draw(m, card);
  same([ends.stub(server('R1', 1)).color, ends.stub(server('R1', 10)).color], [rampOf('rdbu', 0), rampOf('rdbu', 1)],
    'a cable at −zRange σ is the first colour, and one at +zRange σ the last');
  card.zRange = 1;
  const clamped = draw(m, card);
  same([clamped.stub(server('R1', 9)).color, clamped.stub(server('R1', 10)).color], [rampOf('rdbu', 1), rampOf('rdbu', 1)],
    'past the end of the range a cable clamps to the end colour');
  same([clamped.scale.off, Math.round(Math.abs(clamped.scale.worst) * 1000) / 1000], [4, Math.round((4.5 / sd) * 1000) / 1000],
    'and is counted as off the scale, with the furthest out');
  const offKey = keyOf(clamped);
  same(offKey.ends, ['≤ −1σ', '≥ +1σ'], 'the key’s ends are the σ range');
  check(offKey.notes.some((n) => /^4 cables past ±1σ, the furthest at [+−]1\.64σ/.test(n)),
    `and it says how many are off the scale  (${offKey.notes.join(' | ')})`);
  card.zRange = 3;
  card.palette = 'magma';
  card.invert = true;
  card.zShared = { palette: 'viridis', zRange: 2 };
  const shared = draw(m, card);
  same([shared.scale.palette, shared.scale.zRange, shared.scale.invert, shared.scale.shared],
    ['viridis', 2, false, true], 'the panel’s shared z scale wins over the card’s own palette, range and direction');
  same(shared.stub(server('R1', 10)).color, along((4.5 / sd + 2) / 4), 'and colours the cables');
  card.zShared = null;
  card.invert = false;
  card.palette = 'rdbu';
  const flatCard = cardOf(m, tens.map((i) => ['R1/tor', 4, server('R1', i)]));
  flatCard.standardize = 'colour';
  const flat = draw(m, flatCard);
  same([flat.scale.sd, new Set(stubColours(flat)).size, stubColours(flat)[0]], [0, 1, along(0.5)],
    'cables that all carry the same are all the middle colour');
  check(keyOf(flat).notes.some((n) => /^Every cable carries the same/.test(n)), 'and the key says so');

  // Values as z-score: σ on the cables.
  card.standardize = 'values';
  const sigma = draw(m, card);
  same(figureOf(sigma.view, { ab: 10, ba: 0, worst: 1.25 }), { amount: 1.25, change: false, sigma: true },
    'values as z-score: a cable’s figure is its z-score');
  same([js.traffic.cableFigure(sigma.view, -4.5 / sd, false, true), js.traffic.cableFigure(sigma.view, 0.5, false, true)], ['−1.64σ', '+0.50σ'],
    'printed signed, in σ, as the card prints it');
  const printed = [];
  sigma.r.ctx = {
    save() {}, restore() {}, setLineDash() {}, fillRect() {},
    measureText: (text) => ({ width: (text.length * 6) / sigma.r.camera.scale }),
    fillText: (text) => printed.push(text),
  };
  sigma.r.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
  sigma.r.state.traffic = { labels: true };
  sigma.r.camera.scale = 30;
  sigma.r.rebuildLinkCache(0, null, null, sigma.view, false);
  sigma.r.drawCableLabels();
  check(printed.length > 0 && printed.every((t) => /^[+−]\d+\.\d\dσ$/.test(t)), `and on the cables, every figure is in σ  (${printed.join(', ')})`);
  check(printed.includes('+1.64σ'), 'the busiest cable prints +1.64σ');
  card.standardize = 'off';
  const back = draw(m, card);
  same([back.scale.std, stubColours(back)], ['off', tens.map((v) => along((v - 1) / 9, 'rdbu'))],
    'turning z-score off puts the cables back on the palette, lowest to highest');

  // By z-score a lane, and a fan of cables at a port, take their most
  // unusual cable either way -- and a counter that read zero is a value.
  const zRows = [['R1/tor', 0, server('R1', 1)], ...tens.slice(1).map((i) => ['R1/tor', 6, server('R1', i)]),
    ['R2/tor', 6, server('R2', 1)], ['R2/tor', 7, server('R2', 2)], ['R1/tor', 1, 'SP/spine', 'up'], ['R2/tor', 7, 'SP/spine', 'up']];
  const zCard = cardOf(m, zRows);
  zCard.standardize = 'colour';
  const zd = draw(m, zCard);
  const zero = zd.stub(server('R1', 1));
  same([zero.idle, zero.width], [false, 1.5], 'by z-score, a counter that read zero is drawn as a value, at the narrowest');
  same(zd.intoTor('R1').color, zero.color, 'and R1’s lane takes its colour: its most unusual cable, though the lowest');
  same(zd.fan('SP/spine', 'up').color, zd.stub('R1/tor', 'up').color,
    'where the spine’s two uplinks fan out, the one furthest from the mean colours it, not the higher');
  check(zd.fan('SP/spine', 'up').color !== zd.stub('R2/tor', 'up').color, 'the two uplinks are different colours');

  // With gbps=: how full stays the default, and the card's z-score wins.
  const mc = floor('gbps=10');
  const capCard = cardOf(mc, [...tens.map((i) => ['R1/tor', i, server('R1', i)]), ['R2/tor', 12, server('R2', 1)]]);
  const howFull = draw(mc, capCard, true);
  same(howFull.view.colour, 'util', 'with gbps=, how full is still the default');
  same([howFull.stub(server('R1', 5)).color, howFull.stub(server('R2', 1)).color], [fullColour(0.5), COLOURS.over],
    'half full reads half full, and past its gbps= is the over colour');
  capCard.standardize = 'colour';
  const zCap = draw(mc, capCard, true);
  same([zCap.view.colour, zCap.scale.std], ['value', 'colour'], 'z-score on the card colours them by z-score instead');
  check(zCap.styles().every((st) => st.color !== COLOURS.over), 'and nothing is the over colour then');
  check(keyOf(zCap).notes.some((n) => /Set it back to off to see how full/.test(n)), 'the key says how to see how full they are');
  capCard.standardize = 'off';
  same(draw(mc, capCard, true).view.colour, 'util', 'turning it off puts how full back');

  // Comparing and averaging are coloured as they were, whatever the card says.
  const flowsLoad = { loads: js.traffic.countersOf(card, m).loads, toGbps: 1, unit: 'Gb/s', overlay: card };
  card.standardize = 'colour';
  same(js.traffic.viewOf({ view: 'diff', views: ['diff'], anyCapacity: false, model: flowsLoad, counters: { ...flowsLoad } }).colour, 'diff',
    'measured against the model is still coloured by the difference');
  card.standardize = 'off';
  return out;
}
{
  const real = await modulesIn(join(root, 'js'));
  for (const [name, pass] of cableColourChecks(real)) ok(pass, name);
  // The mutations the ticket names, each made to a copy of the modules:
  // every one must make a check above fail, or the checks prove nothing.
  const mutant = async (file, needle, patch) => {
    const dir = mkdtempSync(join(tmpdir(), 'dv011-'));
    try {
      cpSync(join(root, 'js'), dir, { recursive: true });
      const path = join(dir, file);
      const text = readFileSync(path, 'utf8');
      if (!text.includes(needle)) return null;
      writeFileSync(path, text.replace(needle, patch));
      try {
        return cableColourChecks(await modulesIn(dir)).filter(([, pass]) => !pass).map(([name]) => name);
      } catch (err) {
        return [`threw: ${err.message}`];
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const failing = (names, re) => !!names && names.some((n) => re.test(n));
  const summed = await mutant('render.js', 'const step = valueStep(scale, worst);',
    'const step = valueStep({ ...scale, std: \'off\' }, max > 0 ? amount / max : 0);');
  ok(failing(summed, /in order/) && failing(summed, /alone in its rack/),
    `mutation: the lane's summed load as the colour source again fails the in-order and alone checks  (${summed && summed.length} failed)`);
  const noZ = await mutant('traffic.js', "const std = isStandardized(overlay) ? overlay.stdMode : 'off';", "const std = 'off';");
  ok(failing(noZ, /colour by z-score/) && failing(noZ, /colours them by z-score instead/) && failing(noZ, /prints \+1\.64σ/),
    `mutation: ignoring the card's z-score setting fails the z-score checks  (${noZ && noZ.length} failed)`);
  const highest = await mutant('route.js', 'if (o.signed) worst = worse(worst, t.worst);', 'if (false) worst = worse(worst, t.worst);');
  ok(failing(highest, /fan out/), `mutation: a fan of cables taking the highest by z-score fails the fan check  (${highest && highest.length} failed)`);
  const idleZero = await mutant('render.js', 'if (scale && worst !== null) {', 'if (scale && worst !== null && amount > 0) {');
  ok(failing(idleZero, /read zero/), `mutation: a zero drawn idle fails the zero check  (${idleZero && idleZero.length} failed)`);
}

// ------------------------------------------- host totals, counters and what-if
// A per-host total has no destination, so one is estimated; interface
// counters are measured and go straight onto their cables; and anything can
// be taken out to see where its traffic goes.
{
  const text = [
    'dc D',
    '  rack R1 u=10',
    '    node tor role=tor +switch',
    '    node s[1..2] role=server',
    '  rack R2 u=10',
    '    node tor role=tor +switch',
    '    node s[1..2] role=server',
    '  rack SP u=10',
    '    node spine[1..2] role=spine +switch',
    'net data gbps=25',
    'net up gbps=100',
    'link data role=server role=tor scope=rack',
    'link up role=tor role=spine',
    'link up role=tor spine2',
  ].join('\n');
  const m = parseLayout(text);
  const bind = (results) => bindOverlay([...parseResults(results).values()][0], m);
  const other = (link, node) => (link.a === node ? link.b : link.a);

  // Which way a metric loads the cables.
  const totals = bind('!test egress unit=Gb/s\negress R1/s1 10\negress R1/s2 10\negress R2/s1 20\negress R2 99');
  eq(trafficKind(totals), 'hosts', 'a metric with neither peer= nor link= is per-host totals');
  ok(loadable(totals), 'and a total in Gb/s can load the cables, estimated');
  ok(!loadable(bind('!test temp unit=C\ntemp R1/s1 40')), 'a temperature cannot');
  ok(!loadable(bind('!test count\ncount R1/s1 4')), 'nor a bare count, with no rate to it');
  ok(loadable(bind('!test req unit=pps\nreq R1/s1 4')), 'packets a second can, without a capacity');

  const { hosts, skipped } = hostsOf(totals, m);
  eq([hosts.map((h) => [h.el.path, h.value]), skipped],
     [[['D/R1/s1', 10], ['D/R1/s2', 10], ['D/R2/s1', 20]], 1],
     'the hosts are the devices measured; a reading on a rack is left out and counted');

  // Gravity: s1 sends its 10 to s2 and R2/s1 in proportion to their 10 and
  // 20, so a third and two thirds -- and every host's total leaves it whole.
  const sentBy = (r, el) => el.links.reduce((sum, l) => sum + ((r.loads.get(l) || [0, 0])[l.a === el ? 0 : 1]), 0);
  const gravity = routeEstimate(m, hosts, { spread: 'gravity' });
  ok(hosts.every((h) => Math.abs(sentBy(gravity, h.el) - h.value) < 1e-9), 'each host sends exactly its total');
  eq([gravity.estimated, gravity.missed.count, Math.round(gravity.delivered * 1e6) / 1e6], [true, 0, 40],
     'all of it routed, and the result says it is an estimate');
  const r1s1 = m.resolve('R1/s1');
  const r1s2 = m.resolve('R1/s2');
  const r2s1 = m.resolve('R2/s1');
  const into = (r, el) => el.links.reduce((sum, l) => sum + ((r.loads.get(l) || [0, 0])[l.a === el ? 1 : 0]), 0);
  // R2/s1 receives 10*20/30 from each of the R1 servers.
  ok(Math.abs(into(gravity, r2s1) - 40 / 3) < 1e-9, 'a busy host draws more of the others’ traffic');
  ok(Math.abs(into(gravity, r1s2) - (10 * 10 / 30 + 20 * 10 / 20)) < 1e-9, 'and a quiet one less');
  const even = routeEstimate(m, hosts, { spread: 'even' });
  ok(Math.abs(into(even, r2s1) - 10) < 1e-9, 'spread evenly, each other host gets the same share');
  eq(routeEstimate(m, hosts, { split: 'hashed' }).split, 'even', 'an estimate is never hashed onto one path');

  // Counters: link= names the neighbour; parallel cables share by capacity;
  // dir=in is what was received; a cable reported from both ends is averaged.
  const counters = bind([
    '!test port unit=Gb/s',
    'port R1/tor 60 link=spine2',
    'port R1/tor 30 link=spine1',
    'port spine1 50 link=R1/tor dir=in',
    'port R1/tor 5 link=R1/s1 dir=in',
    'port R1/tor 7 link=R2/s1',
    'port R1/tor 1 link=nowhere',
  ].join('\n'));
  eq(trafficKind(counters), 'cables', 'link= makes a metric interface counters');
  ok(counters.hasCables && !counters.hasFlows, 'kept per cable, not as flows');
  const measured = countersOf(counters, m);
  const tor = m.resolve('R1/tor');
  const toSpine = (name) => tor.links.filter((l) => other(l, tor).name === name);
  const fromTor = (l) => (l.a === tor ? measured.loads.get(l)[0] : measured.loads.get(l)[1]);
  eq(toSpine('spine2').map(fromTor), [30, 30], 'two parallel cables share what the port counted');
  eq(fromTor(toSpine('spine1')[0]), 40, 'both ends reporting one direction are averaged, not added');
  const nic = r1s1.links[0];
  eq(nic.a === r1s1 ? measured.loads.get(nic)[0] : measured.loads.get(nic)[1], 5,
     'dir=in is what the device received: the server sent it');
  eq([measured.unmatched.map((u) => [u.from.name, u.to.name]), measured.unresolved], [[['tor', 's1']], 1],
     'a counter between two elements with no cable is listed, one naming nothing counted');

  // What-if: take a spine out and its share moves to the other.
  const flows = [{ id: 0, src: r1s1, dst: r2s1, value: 20 }];
  const before = routeTraffic(m, flows, {});
  const spine1 = m.resolve('spine1');
  const after = routeTraffic(m, flows, { down: { els: [spine1], links: [] } });
  ok(spine1.links.every((l) => !after.loads.has(l)), 'nothing crosses what is taken out');
  const peakOn = (r, el) => el.links.reduce((x, l) => Math.max(x, ...(r.loads.get(l) || [0, 0])), 0);
  // Three uplinks from R1's ToR, one to spine1 and two to spine2: a third
  // each, then half each of the two that are left.
  eq([peakOn(before, m.resolve('spine2')), peakOn(after, m.resolve('spine2'))].map((x) => Math.round(x * 1000) / 1000),
     [6.667, 10], 'the traffic it carried moves to what is left');
  const rack = routeTraffic(m, flows, { down: { els: [m.resolve('R1')], links: [] } });
  eq(rack.unrouted.map((u) => u.why), ['taken out'], 'taking out a rack takes its servers’ flows with it');
  const cut = routeTraffic(m, flows, { down: { els: [], links: [r1s1.links[0]] } });
  eq(cut.unrouted.map((u) => u.why), ['no route through +switch elements'], 'a server whose one cable is out has no route');

  const cmp = compareLoads(after.loads, before.loads);
  const top = biggestChanges(cmp, 2);
  ok(top.length === 2 && top.every((row) => Math.abs(row.delta) > 0), 'the comparison ranks the cables that changed');
  ok(cmp.largest > 0 && cmp.largest === Math.abs(top[0].delta), 'and knows the biggest change');

  // The view the cables draw: model, change, measured, measured-less-model.
  const src = (r) => ({ loads: r.loads, toGbps: 1, unit: 'Gb/s' });
  const change = cableView({ view: 'change', views: [], model: src(after), base: src(before), anyCapacity: true });
  eq(change.colour, 'diff', 'a comparison is coloured by its change');
  const upTo2 = m.resolve('R1/tor').links.find((l) => other(l, m.resolve('R1/tor')).name === 'spine2');
  const [, , moved] = change.share(upTo2);
  ok(moved > 0 && Math.abs(moved - (10 - 20 / 3) / 100) < 1e-9, 'as a share of the cable’s capacity');
  const model = cableView({ view: 'model', views: [], model: src(after), anyCapacity: true });
  eq([model.colour, model.share(r1s1.links[0])[2]], ['util', 0.8], 'the model is coloured by utilization');

  // Cables are remembered by key across a re-parse, so a what-if survives
  // every keystroke in the editor.
  const again = parseLayout(text);
  const k1 = cableKeys(m).byLink.get(upTo2);
  const same = cableKeys(again).byKey.get(k1);
  ok(same && same.net === 'up' && same.a.path === upTo2.a.path && same.b.path === upTo2.b.path,
     'a cable’s key names the same cable in the next parse');
  const twins = cableKeys(m);
  const parallel = toSpine('spine2').map((l) => twins.byLink.get(l));
  ok(parallel[0] !== parallel[1], 'and parallel cables are told apart');

  // Routes between picks go round what is taken out.
  const picks = [r1s1, r2s1];
  eq(routesBetween(picks).pairs[0].routes.map((r) => r.hops), [4], 'two servers in different racks: four hops');
  const noSpines = routesBetween(picks, () => true, (l) => l.a.name !== 'spine1' && l.b.name !== 'spine1'
    && l.a.name !== 'spine2' && l.b.name !== 'spine2');
  eq(noSpines.pairs[0].routes.length, 0, 'with both spines out they have no route');

  // The drawing leaves out what is taken out, and colours a change.
  layout(m.root);
  const view = { ...viewOf(m), down: { els: new Set([spine1.key]), links: new Set() } };
  view.isDown = (l) => l.a === spine1 || l.b === spine1;
  const r = new Renderer({ getContext: () => null }, view);
  r.camera.scale = 4;
  r.rebuildLinkCache(0);
  const drawn = [...r.linkCache.nets.get('up').cables];
  ok(drawn.length && drawn.every((e) => e.a !== spine1 && e.b !== spine1), 'a taken-out spine’s cables are not drawn');
  ok(changeColor(1) !== changeColor(-1) && changeColor(0) !== changeColor(1), 'more and less are different colours');

  // The examples: counters and totals for the dual-plane floor.
  const d = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const dbind = (file) => bindOverlay([...parseResults(readFileSync(join(root, file), 'utf8')).values()][0], d);
  const dc = countersOf(dbind('examples/dual-plane-counters.tsv'), d);
  eq([dc.unmatched.length, dc.unresolved], [0, 0], 'every example counter lands on a cable');
  const dh = hostsOf(dbind('examples/dual-plane-hosts.tsv'), d);
  const de = routeEstimate(d, dh.hosts, {});
  eq([dh.hosts.length, de.missed.count], [32, 0], 'the example totals estimate onto every server');
  const dflows = flowsOf(dbind('examples/dual-plane-flows.tsv'), d).flows;
  const dmodel = routeTraffic(d, dflows, {});
  const worst = biggestChanges(compareLoads(dc.loads, dmodel.loads), 1)[0];
  ok(worst.link.net === 'fabric' && Math.round(worst.delta) === 120,
     'and its counters disagree with the model most on one R01 uplink: 200 measured, 80 modelled');
}

// ------------------------------------------- a snippet that routed nothing
// Traffic reached the ToRs and went no further. Three slips on four lines:
// `gpbs=` for `gbps=`, a stray quote that took the rest of a line into the
// label, and `scope=rw` for `scope=row` -- and only the last one said
// anything, and then only that the rule wired nothing.
{
  const floor = [
    'dc D',
    '  row A',
    '    rack R[1..2] u=10',
    '      node tor nic=a role=tor +switch',
    '      node s[1..4] role=server',
    '  row S',
    '    rack SP u=10',
    '      node spine1 role=spine +switch',
  ];
  const typed = parseLayout([...floor,
    'net nica label="NIC a" show=yes gpbs=100',
    'net spine-a "label="spine-nic_a" show=yes gpbs=400',
    'link nica scope=rack role=server role=tor,nic=a splice=4',
    'link spine-a scope=rw role=tor,nic=a role=spine*',
  ].join('\n'));
  eq(typed.warnings.length, 3, 'three slips, three warnings');
  ok(/line 10: a " is never closed, so the rest of the line became one value: label=spine-nic_a show=yes gpbs=400/
    .test(typed.warnings[0]), 'a quote left open says what it swallowed');
  ok(/line 9: net "nica": gpbs= is not a net setting -- did you mean gbps=\?/.test(typed.warnings[1]),
     'a mistyped net setting is named, with what it was meant to be');
  ok(/line 12: net "spine-a": scope=rw is not a kind in this layout -- did you mean scope=row\? The kinds here are dc, row, rack, node/
    .test(typed.warnings[2]), 'a scope that names no kind says which kinds there are');
  ok(!typed.warnings.some((w) => /wired nothing/.test(w)), 'and the same slip is not reported twice');

  // Spelled right, scope=row still pairs nothing: the ToRs are in row A and
  // the spine in row S, and each row is wired on its own.
  const spelled = parseLayout([...floor,
    'net nica label="NIC a" show=yes gbps=100',
    'net spine-a label="spine-nic_a" show=yes gbps=400',
    'link nica scope=rack role=server role=tor,nic=a splice=4',
    'link spine-a scope=row role=tor,nic=a role=spine*',
  ].join('\n'));
  eq([spelled.nets.get('nica').gbps, spelled.nets.get('spine-a').gbps], [100, 400], 'gbps= spelled right is a capacity');
  eq(spelled.warnings.length, 1, 'one thing left to say');
  ok(/scope=row wires each row on its own, and no row holds both "role=tor,nic=a" and "role=spine\*" .* use no scope= at all/
    .test(spelled.warnings[0]), 'that the scope keeps the two sides apart, and what to use instead');
  const lost = routeTraffic(spelled, [{ id: 0, src: spelled.resolve('R1/s1'), dst: spelled.resolve('R2/s1'), value: 50 }]);
  eq(lost.unrouted.map((u) => u.why), ['no route through +switch elements'], 'with no uplinks, the flow stops at the ToR');

  const fixed = parseLayout([...floor,
    'net nica label="NIC a" show=yes gbps=100',
    'net spine-a label="spine-nic_a" show=yes gbps=400',
    'link nica scope=rack role=server role=tor,nic=a splice=4',
    'link spine-a role=tor,nic=a role=spine*',
  ].join('\n'));
  eq(fixed.warnings, [], 'without the scope, nothing to report');
  const up = routeTraffic(fixed, [{ id: 0, src: fixed.resolve('R1/s1'), dst: fixed.resolve('R2/s1'), value: 50 }]);
  const uplink = [...up.loads.keys()].find((l) => l.net === 'spine-a');
  eq([up.routed, uplink && utilOf(uplink, up.loads.get(uplink), 1)], [1, 0.125],
     'and the flow climbs to the spine: 50G on a 400G uplink');

  // A room in common is offered as the scope that holds both.
  const rooms = parseLayout(['dc D', '  room H', '    row A', '      rack R u=4',
    '        node tor role=tor +switch', '    row S', '      rack SP u=4', '        node spine role=spine +switch',
    'net up', 'link up role=tor role=spine scope=row'].join('\n'));
  ok(/use scope=room, or no scope= at all/.test(rooms.warnings[0] || ''), 'where a room holds both, it says so');

  // Close is close: nothing is guessed for a word that is nothing like a setting.
  const far = parseLayout('dc D\n  node a\nnet x speed=100');
  ok(far.warnings.length === 1 && !/did you mean/.test(far.warnings[0]) && /speed= is not a net setting/.test(far.warnings[0]),
     'an unknown setting with no near match is named without a guess');
}

// ------------------------------------------- traffic between the picks
// Picks decide which cables are drawn; these decide which traffic is counted
// on them: only a metric's flows between the picks, or a test flow sent from
// the first pick to the second.
{
  const m = parseLayout([
    'dc D',
    '  row A cols=2',
    '    rack R[1..2] u=24',
    '      node tor at=24 role=tor +switch',
    '      node s[1..8] u=2 role=server',
    '  row S',
    '    rack SP u=10',
    '      node spine[1..4] role=spine +switch',
    'net nic gbps=100',
    'net up gbps=400',
    'link nic scope=rack role=server role=tor splice=4',
    'link up role=tor role=spine',
  ].join('\n'));
  const r1s1 = m.resolve('R1/s1');
  const r2s1 = m.resolve('R2/s1');
  const r1 = m.resolve('R1');

  // Which flows are between the picks: from inside one to inside another.
  const only = betweenPicks([r1s1, r2s1]);
  eq([only(r1s1, r2s1), only(r2s1, r1s1), only(r1s1, m.resolve('R2/s2')), only(r1s1, r1s1)], [true, true, false, false],
     'a flow is between the picks when it runs from one to another, either way');
  const racks = betweenPicks([r1, m.resolve('R2')]);
  ok(racks(m.resolve('R1/s5'), m.resolve('R2/s8')) && !racks(m.resolve('R1/s5'), m.resolve('R1/s6')),
     'a rack picked holds everything in it, and a flow inside one rack is not between two');

  // A test flow from one server to another is one flow; from a rack, shared.
  const one = testFlows([r1s1, r2s1], 100);
  eq(one.map((f) => [f.src.path, f.dst.path, f.value]), [['D/A/R1/s1', 'D/A/R2/s1', 100]], 'server to server: one flow');
  eq(devicesOf(r1).length, 9, 'a rack stands for its ToR and its servers');
  const spread = testFlows([r1, r2s1], 90);
  eq([spread.length, Math.round(spread.reduce((sum, f) => sum + f.value, 0))], [9, 90],
     'from a rack, the test flow is shared over its devices, and still adds up');
  eq(testFlows([r1s1], 100), [], 'one pick sends nothing');

  // Even split shares the uplinks; hashed keeps the flow whole on every cable,
  // so the server's cable and the uplink it takes carry the same.
  const peak = (r, net) => Math.max(...[...r.loads].filter(([l]) => l.net === net).map(([, x]) => Math.max(...x)));
  const even = routeTraffic(m, one, { split: 'even' });
  eq([peak(even, 'nic'), peak(even, 'up')], [100, 25], 'even split: a quarter on each of four uplinks');
  const hashed = routeTraffic(m, one, { split: 'hashed', seed: 2 });
  eq([peak(hashed, 'nic'), peak(hashed, 'up')], [100, 100], 'hashed: the same on every cable of its one path');

  // On top of a metric: the two add up, cable by cable.
  const other = routeTraffic(m, [{ id: 0, src: m.resolve('R1/s2'), dst: m.resolve('R2/s2'), value: 40 }], { split: 'hashed', seed: 2 });
  const both = mergeResults(other, hashed);
  eq([both.routed, both.delivered], [2, 140], 'two routings merge their counts');
  ok([...both.loads].every(([l, x]) => {
    const a = other.loads.get(l) || [0, 0];
    const b = hashed.loads.get(l) || [0, 0];
    return x[0] === a[0] + b[0] && x[1] === a[1] + b[1];
  }), 'and their loads add up on every cable');
  eq(mergeResults(null, hashed), hashed, 'merging into nothing is the routing itself');

  // A per-host estimate narrowed to the picks keeps only their pairs.
  const hosts = [r1s1, r2s1, m.resolve('R1/s2')].map((el) => ({ el, value: 30 }));
  const all = routeEstimate(m, hosts, {});
  const picked = routeEstimate(m, hosts, { only });
  ok(picked.delivered < all.delivered && picked.routed === 2, 'narrowed, an estimate routes only the pairs between the picks');
  ok(Math.abs(picked.delivered - 2 * (30 * 30 / 60)) < 1e-9, 'each at the share it has in the whole estimate');
}

// --------------------------------------------------------- load generator
// A made-up load for a fabric with nothing measured: every host sends, in a
// pattern, and it is routed like any metric.
{
  const m = parseLayout([
    'dc D',
    '  row A cols=2',
    '    rack R[1..2] u=24',
    '      node tor at=24 role=tor +switch',
    '      node s[1..4] u=2 role=server',
    '  row S',
    '    rack SP u=10',
    '      node spine[1..2] role=spine +switch',
    'net nic gbps=25',
    'net mgmt traffic=no',
    'net up gbps=100',
    'link nic scope=rack role=server role=tor',
    'link mgmt scope=rack role=server role=tor',
    'link up role=tor role=spine',
  ].join('\n'));
  const { hosts, untagged } = hostsFor(m);
  eq([hosts.length, untagged], [8, false], 'the hosts are the devices with cables that are not +switch');
  eq(hostsFor(m, (el) => el.name === 's1').hosts.map((h) => h.path), ['D/A/R1/s1', 'D/A/R2/s1'],
     'a filter names the hosts instead');
  ok(hostsFor(parseLayout('dc D\n  node a\n  node b\nnet x\nlink x name=a name=b')).untagged,
     'with nothing tagged +switch, every device with cables is a host, and it says so');
  eq(hostCapacity(m, m.resolve('R1/s1')), 25, 'a host’s capacity is its traffic-carrying cables: mgmt is traffic=no');
  eq(reachKinds(hosts), ['rack', 'row'], 'a load can be kept out of a host’s rack or row, innermost first');
  ok(hostsFor(m, (el) => el.parent === m.resolve('R1')).hosts.every((el) => !el.tagsAll.has('switch')),
     'a filter naming a rack takes its servers, never its ToRs');
  const rackOnly = generateFlows(m, { pattern: 'all', value: 50, unit: '%' }, { match: (el) => el.parent === m.resolve('R1') });
  ok(rackOnly.flows.every((f) => !f.src.tagsAll.has('switch') && !f.dst.tagsAll.has('switch')) && Math.abs(rackOnly.offered / rackOnly.senders - 12.5) < 1e-9,
     'so 50% of the NICs is half of what each server sends one way, and nothing comes down from a ToR');

  const peak = (r, net) => Math.max(0, ...[...r.loads].filter(([l]) => l.net === net).map(([, x]) => Math.max(...x)));
  // All-to-all at half of each NIC: every server's cable half full.
  const all = generateFlows(m, { pattern: 'all', value: 50, unit: '%' });
  eq([all.flows.length, all.senders, Math.round(all.offered * 1e9) / 1e9, all.why], [56, 8, 100, ''], 'all-to-all: every host to every other');
  ok(all.flows.every((f) => f.gen && f.id >= 2000000), 'generated flows have ids of their own');
  const routed = routeTraffic(m, all.flows, { split: 'even' });
  ok(Math.abs(peak(routed, 'nic') - 12.5) < 1e-9, 'at 50% of a 25G NIC, a server’s cable carries 12.5 each way');
  const apart = generateFlows(m, { pattern: 'all', value: 50, unit: '%', reach: 'rack' });
  eq(apart.flows.length, 32, 'outside its own rack: each server only to the other rack’s four');
  ok(apart.flows.every((f) => f.src.parent !== f.dst.parent), 'and no flow stays inside a rack');

  // Units: a bit rate in another bit rate's terms, and what will not add up.
  eq(generateFlows(m, { pattern: 'all', value: 7, unit: 'Gb/s' }).offered, 56, 'Gb/s from each host');
  const inMbps = generateFlows(m, { pattern: 'all', value: 7, unit: 'Gb/s' }, { base: { toGbps: 0.001, unit: 'Mb/s' } });
  ok(Math.abs(inMbps.offered - 56000) < 1e-6, 'on top of a metric in Mb/s, 7 Gb/s is 7000 of its units');
  ok(/pps cannot be added to Gb\/s/.test(generateFlows(m, { pattern: 'all', value: 7, unit: 'pps' }, { base: { toGbps: 1, unit: 'Gb/s' } }).why),
     'pps cannot ride on Gb/s, and it says so');
  ok(/is a bit rate, and pps is not/.test(generateFlows(m, { pattern: 'all', value: 50, unit: '%' }, { base: { toGbps: null, unit: 'pps' } }).why),
     'nor a share of the NICs on a metric in pps');
  const bare = parseLayout('dc D\n  node a\n  node b\nnet x\nlink x name=a name=b');
  eq(generateFlows(bare, { pattern: 'all', value: 50, unit: '%' }).noCapacity, 2,
     'a host whose cables have no gbps= sends nothing at a % of it, and is counted');

  // Random: a seeded choice of peers, a new seed a new choice.
  const rand = generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 2, seed: 1 });
  eq([rand.flows.length, rand.offered], [16, 80], 'random: two peers each, the same total');
  ok(rand.flows.every((f) => f.src !== f.dst), 'never itself');
  eq(generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 2, seed: 1 }).flows.map((f) => f.dst.path),
     rand.flows.map((f) => f.dst.path), 'the same seed, the same peers');
  ok(generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 2, seed: 2 }).flows.map((f) => f.dst.path).join()
     !== rand.flows.map((f) => f.dst.path).join(), 'a new seed, new peers');

  // Random peers are balanced: every host sends to N and is sent to by N.
  const balanced = generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 3, seed: 5 });
  const count = (key) => {
    const c = new Map();
    for (const f of balanced.flows) c.set(f[key], (c.get(f[key]) || 0) + 1);
    return [...new Set(c.values())];
  };
  eq([count('src'), count('dst')], [[3], [3]], 'random peers: every host sends to three and receives from three');
  ok(balanced.flows.every((f) => f.src !== f.dst)
     && new Set(balanced.flows.map((f) => `${f.src.key}>${f.dst.key}`)).size === balanced.flows.length,
     'never itself, and never the same peer twice');
  const out = generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 2, seed: 5, reach: 'rack' });
  ok(out.flows.every((f) => f.src.parent !== f.dst.parent) && out.flows.length === 16, 'and outside its own rack when asked');

  // Within: each rack a load of its own, and nothing above its ToRs.
  const inside = generateFlows(m, { pattern: 'all', value: 50, unit: '%', reach: 'in:rack' });
  eq([inside.flows.length, inside.senders], [24, 8], 'within its own rack: each server to the other three of its rack');
  ok(inside.flows.every((f) => f.src.parent === f.dst.parent), 'and no flow leaves its rack');
  const kept = generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 2, seed: 5, reach: 'in:rack' });
  ok(kept.flows.length === 16 && kept.flows.every((f) => f.src.parent === f.dst.parent), 'random peers within the rack, two each');
  eq(generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 9, seed: 5, reach: 'in:rack' }).flows.length, 24,
     'as many peers as a rack has, and no more');
  eq(generateFlows(m, { pattern: 'ring', value: 10, unit: 'Gb/s', reach: 'in:rack' }).flows.map((f) => [f.src.parent === f.dst.parent]).length, 8,
     'a ring in every rack');
  const rows = generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 2, seed: 5, reach: 'in:row' });
  ok(rows.flows.length === 16 && rows.flows.every((f) => f.src.parent.parent === f.dst.parent.parent), 'within its own row likewise');
  ok(/no rack holds two/.test(generateFlows(m, { pattern: 'all', value: 10, unit: 'Gb/s', reach: 'in:rack' },
    { match: (el) => el.name === 's1' }).why), 'with one host a rack, nothing to send within one, and it says so');

  // Incast: everyone into one server, which is where it overflows.
  const into = m.resolve('R1/s1');
  const incast = generateFlows(m, { pattern: 'incast', value: 10, unit: 'Gb/s' }, { target: into });
  eq([incast.flows.length, incast.offered], [7, 70], 'incast: every other host sends to the target');
  const filled = routeTraffic(m, incast.flows, { split: 'even' });
  const down = [...filled.loads].find(([l]) => l.net === 'nic' && (l.a === into || l.b === into));
  ok(Math.abs(Math.max(...down[1]) - 70) < 1e-9 && utilOf(down[0], down[1], 1) > 2.7, 'and the target’s own cable takes all of it');
  ok(/pick or select/.test(generateFlows(m, { pattern: 'incast', value: 10, unit: 'Gb/s' }).why), 'incast needs a target');
  eq(generateFlows(m, { pattern: 'incast', value: 10, unit: 'Gb/s' }, { target: m.resolve('R2') }).flows.length, 20,
     'into a rack, each sender shares its load over the rack’s devices');

  // Per peer: every flow carries the whole amount, so more peers is more
  // load -- where in all, more peers only spread the same load thinner.
  const perPeer = (peers) => generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', per: 'peer', peers, seed: 1 });
  eq([perPeer(2).flows.length, perPeer(2).offered], [16, 160], 'per peer: 10 Gb/s to each of two peers is 20 from each host');
  eq(perPeer(3).offered, 240, 'and a third peer adds a third');
  ok(perPeer(3).flows.every((f) => f.value === 10), 'every flow carries the whole amount');
  eq(generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 3, seed: 1 }).offered, 80,
     'in all, three peers send what two did');
  eq(generateFlows(m, { pattern: 'all', value: 1, unit: 'Gb/s', per: 'peer' }).offered, 56, 'all-to-all per host: 1 Gb/s to each of the seven others');
  eq(generateFlows(m, { pattern: 'incast', value: 10, unit: 'Gb/s', per: 'peer' }, { target: m.resolve('R2') }).offered, 200,
     'incast per device: 10 Gb/s from each of four senders to each of the rack’s five devices');
  ok(Math.abs(generateFlows(m, { pattern: 'all', value: 5, unit: '%', per: 'peer' }).offered - 8 * 7 * 1.25) < 1e-9,
     'and a share of the NICs to each peer: 5% of a 25G NIC is 1.25 to each');

  // Too big to route here says so instead of hanging the page.
  const saved = GEN_LIMITS.flows;
  GEN_LIMITS.flows = 20;
  ok(/too many to route here/.test(generateFlows(m, { pattern: 'all', value: 1, unit: 'Gb/s' }).why), 'a load too big to route is refused, with why');
  GEN_LIMITS.flows = saved;
  ok(/the amount is 0/.test(generateFlows(m, { pattern: 'all', value: 0, unit: 'Gb/s' }).why), 'and so is nothing at all');

  // The flows over a cable add up to what is drawn on it, however it is split.
  const uplink = m.links.find((l) => l.net === 'up' && l.a === m.resolve('R1/tor'));
  for (const split of ['even', 'capacity', 'hashed', 'polarized', 'adaptive']) {
    const opts = { split, seed: 3 };
    const r = routeTraffic(m, all.flows, opts);
    const load = r.loads.get(uplink) || [0, 0];
    const over = flowsOver(m, all.flows, [uplink], opts);
    ok(Math.abs(over.amount - (load[0] + load[1])) < 1e-9, `${split}: the flows over a cable add up to its load`);
    ok(over.flows.every((x) => x.flow.src.parent !== x.flow.dst.parent), `${split}: and only flows between racks cross an uplink`);
  }
  const lane = m.links.filter((l) => l.net === 'nic' && (l.a.parent === m.resolve('R1') || l.b.parent === m.resolve('R1')));
  const inRack = flowsOver(m, all.flows, lane, { split: 'even' });
  ok(inRack.flows.every((x) => x.amount <= x.flow.value + 1e-12), 'a flow over two of the cables asked about counts once');
  eq(inRack.count, all.flows.filter((f) => f.src.parent === m.resolve('R1') || f.dst.parent === m.resolve('R1')).length,
     'every flow into or out of the rack crosses its servers’ cables');
}

// -------------------------------------------------------------- contention
// A cable carries no more than its capacity. What the flows offer past it is
// shared out the way TCP shares it -- max-min fair -- and a flow held back at
// one full cable carries less on every other cable it crosses.
{
  // The textbook case: two flows share a 10G cable, and one of them also
  // crosses a 2G one. That one is held to 2 there; the other takes the 8
  // left, not an even 5.
  const t = parseLayout(['dc D', '  node a +switch', '  node b +switch', '  node c +switch', '  node h1', '  node h2', '  node h3',
    'net x', 'link x name=h1 name=a gbps=100', 'link x name=h2 name=a gbps=100', 'link x name=a name=b gbps=10',
    'link x name=b name=c gbps=2', 'link x name=b name=h3 gbps=100'].join('\n'));
  const two = [{ id: 0, src: t.resolve('h1'), dst: t.resolve('h3'), value: 10 }, { id: 1, src: t.resolve('h2'), dst: t.resolve('c'), value: 10 }];
  const r = contend(t, two, { toGbps: 1 });
  eq(r.contention.flows.map((f) => [f.src.name, Math.round(f.value * 1e9) / 1e9, f.wanted]), [['h1', 8, 10], ['h2', 2, 10]],
     'max-min fair: the flow held at the 2G cable gets 2, the other the 8 left of the 10G');
  eq(r.contention.flows.map((f) => f.heldAt && `${f.heldAt.a.name}-${f.heldAt.b.name}`), ['a-b', 'b-c'], 'each flow knows where it is held back');
  eq([r.contention.held, r.contention.full.size, Math.round(r.contention.carried * 1e9) / 1e9, r.contention.wanted], [2, 2, 10, 20],
     'two flows held back at two full cables: 10 carried of 20 offered');
  const ab = t.links.find((l) => l.a.name === 'a' && l.b.name === 'b');
  ok(Math.abs(r.loads.get(ab)[0] - 10) < 1e-9 && r.contention.offered.get(ab)[0] === 20,
     'a cable carries its capacity, and remembers the 20 offered it');
  // Without a bit rate there is nothing to set against a gbps=.
  eq(contend(t, two, { toGbps: null }).contention.held, 0, 'a load that is not a bit rate fills nothing');

  // Over a real fabric, under every split: nothing past full, and what the
  // flows offered is what routeTraffic routes.
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const gen = generateFlows(m, { pattern: 'all', value: 150, unit: '%' });
  for (const split of ['even', 'capacity', 'hashed', 'polarized', 'adaptive']) {
    const opts = { split, seed: 3 };
    const c = contend(m, gen.flows, { ...opts, toGbps: 1 });
    const offered = routeTraffic(m, gen.flows, opts);
    ok([...c.loads].every(([l, x]) => !l.gbps || Math.max(...x) <= l.gbps * (1 + 1e-9)), `${split}: no cable carries more than it can`);
    ok([...offered.loads].every(([l, x]) => {
      const y = c.contention.offered.get(l);
      return y && Math.abs(y[0] - x[0]) < 1e-6 && Math.abs(y[1] - x[1]) < 1e-6;
    }), `${split}: what is offered is routed as without contention`);
    ok(c.contention.carried < c.contention.wanted && c.contention.held > 0, `${split}: at 150% of the NICs, flows are held back`);
    // The flows over a cable, at what each carries, add up to what it carries.
    const busy = [...c.contention.full.keys()][0];
    const over = flowsOver(m, c.contention.flows, [busy], opts);
    const load = c.loads.get(busy);
    ok(Math.abs(over.amount - (load[0] + load[1])) < 1e-6, `${split}: the flows over a full cable add up to what it carries`);
  }
  const even = contend(m, gen.flows, { split: 'even', toGbps: 1 });
  eq(Math.round(even.contention.carried * 1e6) / 1e6, 1600, 'evenly split, every server’s two NICs are full: 32 × 50G carried');
  eq(even.contention.full.size, 64, 'and every one of those 64 cables is a full one, holding flows back');

  // Incast: every sender held to its share of the target's cables.
  const into = m.resolve('R01/s1');
  const incast = generateFlows(m, { pattern: 'incast', value: 10, unit: 'Gb/s' }, { target: into });
  const c = contend(m, incast.flows, { split: 'even', toGbps: 1 });
  ok(c.contention.flows.every((f) => Math.abs(f.value - 50 / 31) < 1e-9), 'incast: 31 senders share the target’s 50G evenly');
  ok(c.contention.flows.every((f) => f.heldAt && (f.heldAt.a === into || f.heldAt.b === into)), 'held back at the target’s own cables');
  const up = m.links.find((l) => l.net === 'fabric' && (c.loads.get(l) || [0, 0])[0] + (c.loads.get(l) || [0, 0])[1] > 0);
  ok(Math.max(...c.loads.get(up)) < Math.max(...c.contention.offered.get(up)) / 5,
     'and an uplink on the way carries what fits into the target, not what was offered');

  // An estimate's pairs as flows route as routeEstimate routes them.
  const hosts = hostsFor(m).hosts.slice(0, 6).map((el, i) => ({ el, value: 5 + i }));
  const pairs = estimateFlows(hosts, { spread: 'gravity' });
  const routedPairs = routeTraffic(m, pairs, { split: 'hashed' });
  const estimate = routeEstimate(m, hosts, {});
  ok(pairs.every((f) => f.split === 'even' && f.estimate) && Math.abs(routedPairs.delivered - estimate.delivered) < 1e-9,
     'estimated pairs carry the estimate, and are never hashed');
  ok([...estimate.loads].every(([l, x]) => {
    const y = contend(m, pairs, { split: 'hashed', toGbps: 1 }).contention.offered.get(l);
    return y && Math.abs(y[0] - x[0]) < 1e-9 && Math.abs(y[1] - x[1]) < 1e-9;
  }), 'and contend routes them the estimate’s way, whatever the split');

  // Too many crossings to share out here: null, and the caller shows offered.
  const saved = CONTEND_LIMITS.crossings;
  CONTEND_LIMITS.crossings = 10;
  ok(contend(m, gen.flows, { toGbps: 1 }) === null, 'too much to share out is refused, not left to hang the page');
  CONTEND_LIMITS.crossings = saved;
}

// ----------------------------------------------------------- more patterns
// shift and ring are permutations; one to many is incast turned round;
// hotspot is a share to a target over a random background.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const hosts = hostsFor(m).hosts;
  const each = (flows, key) => [...new Set([...flows.reduce((c, f) => c.set(f[key], (c.get(f[key]) || 0) + 1), new Map()).values()])];
  const shift = generateFlows(m, { pattern: 'shift', value: 10, unit: 'Gb/s' });
  eq([shift.flows.length, each(shift.flows, 'src'), each(shift.flows, 'dst'), shift.shift], [32, [1], [1], 16],
     'shift: half the hosts on by default, each sending to one and sent to by one');
  ok(shift.flows.every((f) => hosts.indexOf(f.dst) === (hosts.indexOf(f.src) + 16) % 32), 'k places on, in the layout’s order');
  ok(generateFlows(m, { pattern: 'shift', value: 10, unit: 'Gb/s', shift: 3 }).flows[0].dst === hosts[3], 'k as given');
  const ring = generateFlows(m, { pattern: 'ring', value: 10, unit: 'Gb/s' });
  ok(ring.flows.length === 32 && ring.flows.every((f) => hosts.indexOf(f.dst) === (hosts.indexOf(f.src) + 1) % 32), 'ring: each to the next');
  const s1 = m.resolve('R01/s1');
  const out = generateFlows(m, { pattern: 'outcast', value: 31, unit: 'Gb/s' }, { target: s1 });
  ok(out.flows.length === 31 && out.flows.every((f) => f.src === s1 && f.value === 1), 'one to many: the target sends to every other host');
  ok(/pick or select who sends/.test(generateFlows(m, { pattern: 'outcast', value: 1, unit: 'Gb/s' }).why), 'and needs its sender');
  const hot = generateFlows(m, { pattern: 'hotspot', value: 10, unit: 'Gb/s', hot: 30, peers: 2, seed: 1 }, { target: s1 });
  const toHot = hot.flows.filter((f) => f.dst === s1).reduce((sum, f) => sum + f.value, 0);
  ok(toHot >= 31 * 3 - 1e-9, `hotspot: every other host sends 30% of its 10 to the target, and random peers may add to it  (${toHot})`);
  ok(Math.abs(hot.offered - (31 * 3 + 32 * 7)) < 1e-9, 'and the rest to random peers, every host its whole amount');
  ok(new Set(hot.flows.map((f) => f.id)).size === hot.flows.length, 'with an id each');
}

// ------------------------------------------------------------ packet rates
// pps= on a switch: a packet-rate ceiling of its own. Small packets fill it
// while its bandwidth has room, and contention holds the flows back there.
{
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node spine1 at=6 u=2 role=spine plane=1 +switch', 'node spine1 at=6 u=2 role=spine plane=1 +switch pps=2000000')
    .replace('node spine2 at=2 u=2 role=spine plane=2 +switch', 'node spine2 at=2 u=2 role=spine plane=2 +switch pps=2000000');
  const m = parseLayout(text);
  eq(m.warnings, [], 'pps= is an element setting');
  // Every server to the other rack's, a million 64-byte packets a second each.
  const plain = generateFlows(m, { pattern: 'all', value: 1000000, unit: 'pps', reach: 'rack' }, { base: { toGbps: null, unit: 'pps' } });
  const flows = plain.flows.map((f) => ({ ...f, value: f.value * packetGb(64), pps: f.value }));
  const c = contend(m, flows, { split: 'even', toGbps: 1 });
  const sw = switchLoads(m, c.loads, 1, c.contention);
  const spine = sw.get(m.resolve('SP1/spine1'));
  ok(spine.util < 0.1 && Math.abs(spine.ppsUtil - 1) < 1e-6 && spine.packets.held > 0,
     `the spine is out of packets with its bandwidth nearly idle  (${(spine.util * 100).toFixed(1)}% of bits, ${(spine.ppsUtil * 100).toFixed(0)}% of packets)`);
  ok(c.contention.held > 0 && c.contention.packets.full.size === 4, 'and all four spines hold flows back');
  ok(spine.packets.offered > spine.packets.through, 'what was offered is more than it passes');
  // A load that does not know its packets cannot fill a packet rate.
  const bits = contend(m, flows.map(({ pps, ...f }) => f), { split: 'even', toGbps: 1 });
  eq([bits.contention.held, bits.contention.packets.full.size], [0, 0], 'a load in bits alone leaves pps= alone');
}

// pps= on a server: what it can send, and separately take in, each second.
// Its own packets hold its flows back before any switch is involved.
{
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node s[1..8] u=2 role=server +x86', 'node s[1..8] u=2 role=server +x86 pps=500000');
  const m = parseLayout(text);
  eq(m.warnings, [], 'pps= on a server');
  const s1 = m.resolve('R01/s1');
  eq(Number(s1.attrs.pps), 500000, 'set on each server the range makes');
  const plain = generateFlows(m, { pattern: 'all', value: 1000000, unit: 'pps', reach: 'rack' }, { base: { toGbps: null, unit: 'pps' } });
  const flows = plain.flows.map((f) => ({ ...f, value: f.value * packetGb(64), pps: f.value }));
  const c = contend(m, flows, { split: 'even', toGbps: 1 });
  const hosts = c.contention.packets.hosts;
  ok(c.contention.held > 0 && c.contention.packets.hostsFull.size > 0, 'servers out of packets hold their flows back');
  ok([...hosts.values()].every((h) => h.out[0] <= 500000 * (1 + 1e-6) && h.in[0] <= 500000 * (1 + 1e-6)),
     'no server sends or takes in more than its pps=');
  const one = hosts.get(s1);
  ok(one && one.out[1] > one.out[0] && Math.abs(one.out[0] - 500000) < 1, `and a full one sends exactly its rate  (${one && Math.round(one.out[0])} of ${one && Math.round(one.out[1])} offered)`);
  eq(c.contention.packets.full.size, 0, 'no switch is short of packets: the servers were');
  const bits = contend(m, flows.map(({ pps, ...f }) => f), { split: 'even', toGbps: 1 });
  eq([bits.contention.held, bits.contention.packets.hostsFull.size], [0, 0], 'a load in bits alone leaves a server’s pps= alone');
}

// ------------------------------------------------------------ device models
// A switch's datasheet, written once with a model line and used by name:
// every element with model= takes its settings and tags where it does not
// set its own -- the ones that do not inherit (u=, gbps=, pps=) included.
{
  const text = `model 7050DX4-32S u=1 +switch gbps=12800 pps=5300000000 buffer=132MB latency=900ns ports=32x400,2x10,1x1 breakout=400:32,200:64,100:128,50:144,40:64,25:128,10:130
dc D
  rack R u=42
    node leaf[1..2] model=7050DX4-32S
    node leaf3 model=7050dx4-32s buffer=64MB
    node other model=some-note
  rack S u=42
    node s[1..8] role=server
net up gbps=100
link up role=server leaf*
`;
  const m = parseLayout(text);
  eq(m.warnings, [], 'a model line and its uses parse clean');
  ok(looksLikeLayout(text), 'and a file that starts with one is a layout');
  const leaf = m.resolve('R/leaf1');
  eq([leaf.attrs.gbps, leaf.attrs.pps, leaf.attrs.buffer, leaf.uSize, leaf.tagsAll.has('switch')],
     ['12800', '5300000000', '132MB', 1, true], 'the model’s settings and tags are the element’s');
  eq([switchBuffer(leaf), switchLatency(leaf), switchPps(leaf)], [132e6, 900e-9, 5.3e9], 'and read as the datasheet says');
  eq(switchBuffer(m.resolve('R/leaf3')), 64e6, 'an element’s own setting wins, and the name is matched in any case');
  eq(m.resolve('R/other').attrs.model, 'some-note', 'a model= no model line defines is kept as a note');
  ok(/model=7050DX4-32 is not a model defined here -- did you mean 7050DX4-32S\?/.test(parseLayout(text.replace('model=7050DX4-32S', 'model=7050DX4-32')).warnings.join('\n')),
     'and one a letter off a defined name is named as a typo');
  ok(/model needs a name/.test(parseLayout('model u=1\ndc D').warnings.join('\n')), 'a model line needs a name');
  ok(/model "x" is defined twice/.test(parseLayout('model x u=1\nmodel x u=2\ndc D').warnings.join('\n')), 'and is defined once');
  const bad = parseLayout('model x buffer=lots latency=soon ports=many breakout=all\ndc D\n  node n model=x').warnings.join('\n');
  ok(['buffer=lots is not a size', 'latency=soon is not a time', 'ports=many is not a list of ports', 'breakout=all is not a breakout table']
    .every((w) => bad.includes(w)) && (bad.match(/line 1:/g) || []).length === 4,
     'a setting that cannot be read is named once, on the model’s line');
  eq([readBytes('132MB'), readBytes('64MiB'), readBytes('1.5GB'), readBytes('4096'), readBytes('x')],
     [132e6, 64 * 1024 ** 2, 1.5e9, 4096, null], 'sizes read as a datasheet writes them');
  const times = [readDuration('900ns'), readDuration('0.9us'), readDuration('0.9µs'), readDuration('1ms'), readDuration('825')];
  ok([900e-9, 900e-9, 900e-9, 1e-3, 825e-9].every((t, i) => Math.abs(times[i] - t) < 1e-15) && readDuration('soon') === null,
     'times too, a bare number in nanoseconds');
  eq(readPorts('32x400,2x10G'), [{ count: 32, gbps: 400 }, { count: 2, gbps: 10 }], 'ports as so many of a speed');
  eq([...readBreakout('200:64,100:128')], [[200, 64], [100, 128]], 'and a breakout table as the most of each speed');
}


// ---------------------------------------------------- pattern models (DV-049)
// A model whose name holds * or ? is the model of every model= it matches, so
// a family of rack types says its footprint once. The nearest name wins: the
// exact one, then the pattern with more of the name written, then the later
// line; and an element takes one model line, never two.
{
  const text = `model A_HC_* footprint=600x1200mm color=teal +hc
model A_HC_8? footprint=800x1200mm
model A_HC_99 u=52
model b_?? footprint=1x2
dc D
  room HC42 layout=tiles tile=600mm
    row R facing=south footprint=2x2
      rack r45 u=48 grid=R154 model=A_HC_45
      rack r65 u=48 grid=R156 model=a_hc_65
      rack r80 u=48 grid=R158 model=A_HC_80
      rack r81 u=48 grid=R161 model=A_HC_81 footprint=1x1
      rack r99 grid=R163 model=A_HC_99
      rack rb u=48 grid=R165 model=B_12
      rack rbb u=48 grid=R167 model=B_123
`;
  const m = parseLayout(text);
  const at = (id) => m.all.find((el) => el.id === id);
  const said = (t) => parseLayout(t).warnings.join('\n');
  const foot = (id) => { const f = footprintFrom(at(id)); return f ? [f.id, f.attrs.footprint] : null; };
  eq(m.warnings, [], 'pattern models and their uses parse clean');
  eq(foot('r45'), ['r45', '600x1200mm'], 'model A_HC_* gives A_HC_45 its footprint, the rack’s own, over its row’s');
  eq([at('r45').attrs.color, at('r45').tagsAll.has('hc')], ['teal', true], 'and its other settings and its tags');
  eq(foot('r65'), ['r65', '600x1200mm'], 'case ignored, as model names always were');
  eq([at('r45').cover, at('r65').cover].map((c) => [c.r1 - c.r0 + 1, c.c1 - c.c0 + 1]), [[2, 1], [2, 1]],
     'each covers one tile across and two deep');
  eq(foot('r80'), ['r80', '800x1200mm'], 'A_HC_8? has more of the name written than A_HC_*, so it wins for A_HC_80');
  eq([at('r80').attrs.color, at('r80').tagsAll.has('hc')], [undefined, false], 'and A_HC_* fills in nothing it does not say');
  eq(foot('r81'), ['r81', '1x1'], 'a rack’s own footprint= wins over its pattern model’s');
  eq([at('r99').attrs.u, foot('r99')], ['52', ['R', '2x2']], 'a model of the exact name wins over every pattern, which add nothing: the row’s footprint');
  eq(foot('rb'), ['rb', '1x2'], 'each ? is one character: b_?? takes B_12');
  eq(foot('rbb'), ['R', '2x2'], 'and not B_123');
  eq(at('rbb').attrs.model, 'B_123', 'which is kept as a note, as a model= no model line serves always was');
  ok(/model=A_HC_4 is not a model defined here -- did you mean A_HC_\*\?/.test(said('model A_HC_* u=1\ndc D\n  node n model=A_HC_4')) === false
    && /model=A_HC4 is not a model defined here -- did you mean A_HC_\*\?/.test(said('model A_HC_* u=1\ndc D\n  node n model=A_HC4')),
     'and one a letter off a pattern is named as a typo of it');
  eq([modelFor(m, 'a_hc_45').name, modelFor(m, 'A_HC_80').name, modelFor(m, 'A_HC_99').name, modelFor(m, 'zz'), modelFor(m, undefined)],
     ['A_HC_*', 'A_HC_8?', 'A_HC_99', null, null], 'modelFor: the model line a model= takes, or none');
  eq(modelFor(parseLayout('dc D'), 'x'), null, 'and none in a layout with no models');

  const lines = (n) => elementsOnLines(m, n).map((el) => el.id);
  eq([lines(1), lines(2), lines(3), lines(4)], [['r45', 'r65'], ['r80', 'r81'], ['r99'], ['rb']],
     'Edit layout: a pattern’s line is every element it gave its settings to');
  eq(colourSource(null, at('r45'), m).text, 'teal — color= from its model A_HC_*', 'colour by names the pattern a colour came from');

  ok(/line 1: model "X_\*": no element's model= matches it/.test(said('model X_* u=1\ndc D\n  node n model=Y')),
     'a pattern no model= matches is reported on its line');
  ok(/line 1: model "A\*": every model= it matches \(AB\) takes a model whose name is nearer/.test(said('model A* u=1\nmodel AB u=2\ndc D\n  node n model=AB')),
     'and so is one every match of which takes a nearer name');
  const tie = parseLayout('model A?C u=1\nmodel AB? u=2\ndc D\n  node n model=ABC');
  eq(tie.resolve('n').attrs.u, '2', 'two patterns as long: the later line wins');
  ok(/line 1: model "A\?C": every model= it matches \(ABC\)/.test(tie.warnings.join('\n')), 'and the earlier gives nothing');
  ok(!/model=ABD is not a model/.test(said('model A* u=1\ndc D\n  node n model=ABD')), 'a model= a pattern matches is no typo');
  eq(parseLayout('model R7* u=3\ndc D\n  node n model=R7*').resolve('n').attrs.u, '3',
     'a model= spelled as the pattern is, as before 3.5.0, still takes it');
  ok(/model "a_hc_\*" is defined twice/.test(said('model A_HC_* u=1\nmodel a_hc_* u=2\ndc D')), 'a pattern defined twice is said, as a name is');

  const offer = (t) => (suggestionsFor(t, t.length) || { options: [] }).options.map((o) => o.text);
  const opts = offer(`${text}      rack rx model=`);
  ok(opts.includes('model=A_HC_99') && !opts.some((o) => /[*?]/.test(o)), 'the editor offers model names for model=, never a pattern');

  const short = compactLayout(text).text;
  eq(sameDrawing(short, text), null, 'dccompact’s shorter file draws the same');
  ok(['model A_HC_* ', 'model A_HC_8? ', 'model b_?? '].every((l) => short.includes(l)), 'and keeps the pattern model lines as written');
}

// ------------------------------------------------------------------- ports
// ports= checks a device's cables against what it has: each cable takes a
// port at least as fast, a fast port breaks out into several slower cables,
// and breakout= caps each speed at the datasheet's figure.
{
  const layout = (n, gbps, more = '') => parseLayout(`model sw +switch ports=32x400,2x10,1x1 breakout=400:32,200:64,100:128,50:144,40:64,25:128,10:130 ${more}
dc D
  rack R u=42
    node leaf model=sw
  rack S u=300
    node s[1..${n}] role=server
net up gbps=${gbps}
link up role=server leaf
`);
  const use = (m) => portsUsed(m.resolve('R/leaf'));
  eq(use(layout(32, 400)), { needed: 32, have: 35, faster: null, over: null }, 'thirty-two 400G cables fill the 400G ports');
  eq(use(layout(128, 100)).needed, 32, 'four 100G cables to a 400G port');
  eq(layout(128, 100).warnings, [], 'and 128 of them fit');
  ok(/leaf has 129 cables of 100G, and breaks out to 128 of them at most/.test(layout(129, 100).warnings.join('\n')), 'a 129th does not');
  const fast = layout(33, 400).warnings.join('\n');
  ok(/leaf has 33 cables of 400G, and breaks out to 32 of them at most/.test(fast) && !/need \d+ ports/.test(fast),
     'too many of one speed is said as that, not as ports in all -- the SFP+ and management ports cannot take a 400G cable');
  ok(/leaf's 33 cables need 33 ports, breakout included, and it has 32/.test(
    parseLayout(`dc D\n  node leaf +switch ports=32x400\n  rack S u=300\n    node s[1..33] role=server\nnet up gbps=400\nlink up role=server leaf`).warnings.join('\n')),
  'more cables than ports is named');
  ok(/leaf has a 800G cable and no port that fast/.test(layout(1, 800).warnings.join('\n')), 'a cable faster than any port is named');
  eq(use(layout(2, 10)).needed, 2, '10G cables take the SFP+ ports first');
  const many = parseLayout(`dc D\n  rack R u=42\n    node leaf[1..4] +switch ports=1x100\n  node s[1..2] role=server\nnet up gbps=100\nlink up role=server leaf*`);
  eq(many.warnings.length, 1, 'said once for the line, however many devices it made');
  ok(/4 devices, leaf1 among them/.test(many.warnings[0]), 'and how many');
}

// ------------------------------------------------------------- buffers
// A burst's excess queues at the switch sending onto the cable; buffer= is
// what it has to hold it, shared by every port overflowing there at once.
{
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace(/(node tor[ab] at=\d+ role=tor nic=[ab] \+switch)/g, '$1 buffer=2MB');
  const m = parseLayout(text);
  eq(m.warnings, [], 'buffer= on the ToRs');
  const r = routeTraffic(m, generateFlows(m, { pattern: 'all', value: 50, unit: '%' }).flows, { split: 'even' });
  const fates = (us) => {
    const c = {};
    for (const x of burstRisk(r.loads, 1, 2.5, us * 1e-6)) c[x.fate] = (c[x.fate] || 0) + 1;
    return c;
  };
  // A 25G NIC at half full, in a 2.5x burst: 6.25 Gb/s over, 78 KB in 100 us,
  // against 2 MB shared by the eight ports overflowing at its ToR.
  const [first] = burstRisk(r.loads, 1, 2.5, 100e-6);
  ok(Math.abs(first.need - 78125) < 1 && Math.abs(first.have - 2e6 * BUFFER_ALPHA / (1 + 8 * BUFFER_ALPHA)) < 1,
     `the excess and the port's share of the buffer  (${Math.round(first.need)} B of ${Math.round(first.have)} B)`);
  eq(fates(100), { absorbed: 64 }, 'a 100 µs burst fits every ToR’s buffer');
  eq(fates(1000), { drops: 64 }, 'a millisecond one does not');
  const bare = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const plain = routeTraffic(bare, generateFlows(bare, { pattern: 'all', value: 50, unit: '%' }).flows, { split: 'even' });
  ok(burstRisk(plain.loads, 1, 2.5).every((x) => x.fate === 'unknown' || x.fate === 'host'), 'with no buffer=, nothing is said to fit or drop');
}

// ------------------------------------------------------------------ latency
// The floor of a packet's trip: each switch's latency=, and each cable's
// time to send it -- once per run of cut-through hops, again wherever a
// switch must hold the whole packet because the cable out is faster.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8').replace(/\+switch/g, '+switch latency=900ns'));
  const [s1, s2, far] = ['R01/s1', 'R01/s2', 'R02/s1'].map((p) => m.resolve(p));
  const near = pathLatency(m, s1, s2, 64);
  ok(Math.abs(near.min - (900e-9 + (130 * 8) / 25e9)) < 1e-12 && near.switches === 1 && near.unknown === 0,
     `in one rack: the ToR's 900 ns and 64 B (130 on the wire) onto 25G  (${near.min * 1e9} ns)`);
  const across = pathLatency(m, s1, far, 1500);
  const sendOn25 = (1566 * 8) / 25e9;
  ok(Math.abs(across.min - (3 * 900e-9 + 2 * sendOn25)) < 1e-12 && across.min === across.max && across.routes === 8,
     `across racks, the ToR stores the packet where 25G steps up to 100G: two 25G sends and three switches  (${(across.min * 1e6).toFixed(3)} µs)`);
  const own = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const none = pathLatency(own, own.resolve('R01/s1'), own.resolve('R02/s1'), 64);
  eq([none.switches, none.unknown], [3, 3], 'switches with no latency= are counted, and said so');
  eq(pathLatency(m, s1, s1, 64), null, 'no trip to itself');
}

// --------------------------------------------------------------- IMIX
// The default packet size: simple IMIX's average frame, in payload terms.
{
  const frame = (7 * 64 + 4 * 594 + 1518) / 12;
  eq(IMIX_BYTES, Math.round(frame + 20 - FRAMING_BYTES), `IMIX is the 7:4:1 mix's ${frame.toFixed(1)}-byte average frame, as payload`);
  eq(PACKET_PICKS.map(([b]) => b), [64, IMIX_BYTES, 1500], 'offered beside the smallest and the largest');
}

// ------------------------------------------------------- what bursts lose
// A burst past what the buffer holds loses the excess: the panel counts it.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace(/(node tor[ab] at=\d+ role=tor nic=[ab] \+switch)/g, '$1 buffer=2MB'));
  const r = routeTraffic(m, generateFlows(m, { pattern: 'all', value: 50, unit: '%' }).flows, { split: 'even' });
  const [x] = burstRisk(r.loads, 1, 2.5, 1e-3);
  // 781 KB queues on a 25G downlink in a millisecond, 222 KB fits: the rest
  // is lost, of 3.9 MB sent onto it that way and as much the other.
  const lost = 781250 - 2e6 / 9;
  ok(x.fate === 'drops' && Math.abs(x.lost - lost) < 1 && Math.abs(x.sent - 2 * 3906250) < 1,
     `a millisecond burst loses what its share of the buffer cannot hold  (${Math.round(x.lost)} of ${Math.round(x.sent)} B)`);
  ok(burstRisk(r.loads, 1, 2.5, 100e-6).every((y) => y.lost === 0), 'one that fits loses nothing');
}

// --------------------------------------------------- latency under a load
// The queues a load builds: rho/(1-rho) packet times on a cable rho full,
// and a full one as long as its port's share of the buffer takes to drain.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8').replace(/\+switch/g, '+switch latency=900ns buffer=2MB'));
  const [a, b] = ['R01/s1', 'R02/s1'].map((p) => m.resolve(p));
  const at = (value) => {
    const r = routeTraffic(m, generateFlows(m, { pattern: 'all', value, unit: '%' }).flows, { split: 'even' });
    return pathLatency(m, a, b, 1500, { load: { loads: r.loads, toGbps: 1 } });
  };
  const idle = pathLatency(m, a, b, 1500);
  eq(idle.loaded, null, 'with no load, only the floor');
  const [low, high] = [at(10), at(90)];
  ok(low.min === idle.min && low.loaded.min > idle.min && high.loaded.min > low.loaded.min,
     `the fuller the cables, the longer the wait  (${(idle.min * 1e6).toFixed(2)} → ${(low.loaded.min * 1e6).toFixed(2)} → ${(high.loaded.min * 1e6).toFixed(2)} µs)`);
  const c = contend(m, generateFlows(m, { pattern: 'all', value: 150, unit: '%' }).flows, { split: 'even', toGbps: 1 });
  const full = pathLatency(m, a, b, 1500, { load: { loads: c.loads, toGbps: 1 } });
  const drain = (2e6 / 9) * 8 / 25e9;
  ok(full.loaded.full === 1 && full.loaded.hosts === 1 && full.loaded.unbounded === 0 && full.loaded.max <= idle.min + drain * 1.0001 + 1e-6,
     `full, a ToR's downlink holds a packet as long as its share of 2 MB takes to drain  (${(full.loaded.min * 1e6).toFixed(1)} µs)`);
  const bare = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const cb = contend(bare, generateFlows(bare, { pattern: 'all', value: 150, unit: '%' }).flows, { split: 'even', toGbps: 1 });
  eq(pathLatency(bare, bare.resolve('R01/s1'), bare.resolve('R02/s1'), 1500, { load: { loads: cb.loads, toGbps: 1 } }).loaded.unbounded, 1,
     'with no buffer=, a full cable is said to have no ceiling known');
}

// ------------------------------------------------------- a server's NICs
// gbps= on a server: what its NICs move each way, whatever its cables add up
// to; latency= on one: its NIC and stack, at either end of a trip.
{
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node s[1..8] u=2 role=server +x86', 'node s[1..8] u=2 role=server +x86 gbps=20 latency=2us');
  const m = parseLayout(text);
  eq(m.warnings, [], 'gbps= and latency= on servers');
  const c = contend(m, generateFlows(m, { pattern: 'all', value: 50, unit: '%' }).flows, { split: 'even', toGbps: 1 });
  const hosts = c.contention.hosts;
  ok(hosts.full.size === 32 && [...hosts.through.values()].every((h) => h.out[0] <= 20 + 1e-6 && h.in[0] <= 20 + 1e-6),
     'servers asked for 25 hold to their 20 each way, and say so');
  const s1 = m.resolve('R01/s1');
  ok(Math.abs(hosts.through.get(s1).out[1] - 25) < 1e-9, 'having offered 25');
  const lat = pathLatency(m, s1, m.resolve('R01/s2'), 64);
  const plain = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const base = pathLatency(plain, plain.resolve('R01/s1'), plain.resolve('R01/s2'), 64);
  ok(Math.abs(lat.min - base.min - 4e-6) < 1e-12, 'a latency= at each end adds both to the trip');
}

// ------------------------------------------------------- explaining results
// Per-server results read backwards: if every server tried the same load,
// which cables would hold them back to exactly what they measured? Checked
// against results made by the forward model from a cable known to be bad.
{
  const fresh = () => parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const bad = (m) => m.links.find((l) => l.net === 'fabric' && [l.a, l.b].includes(m.resolve('R02/tora'))
    && [l.a, l.b].includes(m.resolve('SP1/spine1')));
  // Results the way a test run would give them: the load offered, one cable
  // at 30G of its 100G, shared out.
  const measure = (m, gen, value) => {
    const link = bad(m);
    const was = link.gbps;
    link.gbps = 30;
    try {
      const c = contend(m, generateFlows(m, { ...gen, value, unit: 'Gb/s', per: 'host' }).flows, { split: 'even', toGbps: 1 });
      const got = new Map();
      for (const f of c.contention.flows) got.set(f.src, (got.get(f.src) || 0) + f.value);
      return [...got].map(([el, v]) => ({ el, value: v }));
    } finally {
      link.gbps = was;
    }
  };

  // The senders over each cable each way, in one pass, as flowsOver finds them one at a time.
  const m0 = fresh();
  const flows = generateFlows(m0, { pattern: 'random', peers: 3, seed: 5, value: 40, unit: 'Gb/s', per: 'host' }).flows;
  const ways = m0.links.filter((l) => l.net === 'fabric').flatMap((link) => [{ link, from: link.a }, { link, from: link.b }]);
  const one = sendersOver(m0, flows, ways, { split: 'even' });
  ok(ways.every((w, k) => {
    const each = new Set(flowsOver(m0, flows, [w.link], { split: 'even', from: new Map([[w.link, w.from]]) }).flows.map((o) => o.flow.src));
    return each.size === one[k].size && [...each].every((x) => one[k].has(x));
  }), 'sendersOver finds, in one pass, the senders flowsOver finds over each cable each way');

  const m = fresh();
  const gen = { pattern: 'random', peers: 3, seed: 5 };
  const x = await explainResults(m, measure(m, gen, 40), { gen, split: 'even' });
  const [s] = x.suspects;
  ok(x.suspects.length === 1 && s.link === bad(m) && s.verdict === 'degraded' && Math.abs(s.capacity - 30) < 3,
     `random peers: the one bad cable, running at the 30G of its 100G it was set to  (${x.suspects.length} named, ${s && s.capacity.toFixed(1)}G)`);
  ok(x.target === 40 && x.short === s.hosts.length && x.alone.length === 0 && x.fit.within === x.fit.n,
     `every short server explained by it, and the whole set reproduced  (${x.fit.within} of ${x.fit.n})`);
  ok(m.links.every((l) => l.gbps === (l.net === 'fabric' ? 100 : l.gbps)) && bad(m).gbps === 100, 'and the layout is left as it was');
  ok(x instanceof Object && typeof explainResults(m, [], {}).then === 'function', 'it works in turns, giving the page its own between passes');
  const overfull = [...x.loads].filter(([l, v]) => l !== s.link && l.gbps && Math.max(...v) > l.gbps * (1 + 1e-6));
  eq(overfull.length, 0, 'what the cables carry in it is shared out: none past its capacity but the suspect');

  // All-to-all: one bad cable slows everyone, the best included, so the
  // target is searched above the best result.
  const all = await explainResults(m, measure(m, { pattern: 'all' }, 40), { gen: { pattern: 'all' }, split: 'even' });
  ok(all.target > all.best && all.suspects.some((v) => v.link === bad(m) && Math.abs(v.capacity - 30) < 3),
     `all-to-all: the best was held back too, and the bad cable is found  (target ${all.target.toFixed(1)} above ${all.best.toFixed(1)})`);

  // A server slow on its own is no cable's doing.
  const alone = await explainResults(m, hostsFor(m).hosts.map((el, i) => ({ el, value: i === 5 ? 12 : 40 })), { gen, split: 'even' });
  eq([alone.suspects.length, alone.alone.length, alone.alone[0] === hostsFor(m).hosts[5]], [0, 1, true],
     'a server short on its own is held back by itself');
  eq((await explainResults(m, hostsFor(m).hosts.map((el) => ({ el, value: 40 })), { gen, split: 'even' })).suspects, [],
     'every server at the target: nothing to explain');
  ok(/fewer than two/.test((await explainResults(m, [{ el: hostsFor(m).hosts[0], value: 1 }], { gen })).why), 'one reading is not enough');
  ok(EXPLAIN.budget > 0, 'and there is a time budget');

  // Per-host totals paired as the test paired them: each server's total to
  // its peers, a few flows each where every pair would be a million.
  const totals = hostsFor(m).hosts.map((el, i) => ({ el, value: 10 + i }));
  const paired = pairedFlows(m, totals, { layers: [{ pattern: 'random', peers: 3 }], layerSeed: 2 });
  const sentBy = new Map();
  for (const f of paired.flows) sentBy.set(f.src, (sentBy.get(f.src) || 0) + f.value);
  ok(paired.flows.length === 96 && totals.every((h) => Math.abs(sentBy.get(h.el) - h.value) < 1e-9) && paired.flows.every((f) => f.estimate),
     'paired to three peers: 96 flows, and every server sends exactly its total');
  const twoWays = pairedFlows(m, totals, { layers: [{ pattern: 'random', peers: 2, reach: 'in:rack', share: 1 }, { pattern: 'random', peers: 2, share: 3 }], layerSeed: 2 });
  const inRack = twoWays.flows.filter((f) => f.src.parent === f.dst.parent).reduce((a, f) => a + f.value, 0);
  const totalSent = twoWays.flows.reduce((a, f) => a + f.value, 0);
  ok(inRack >= totalSent * 0.25 - 1e-9 && Math.abs(totalSent - totals.reduce((a, h) => a + h.value, 0)) < 1e-6,
     'and in layers: a quarter of it at least inside the rack, all of it sent');

  // Layers: two tests run at once, each its own peers, scope and share --
  // iperf to three peers inside the rack, mx to three outside it.
  eq(EXPLAIN_PATTERNS, ['all', 'random', 'shift', 'ring'], 'every server can be assumed to send in any pattern with no target');
  const spec = { layers: [{ pattern: 'random', peers: 3, reach: 'in:rack', share: 50 }, { pattern: 'random', peers: 3, reach: 'rack', share: 50 }], layerSeed: 5 };
  const layers = layersOf(spec);
  ok(layers.length === 2 && layers[0].seed === 5 && layers[1].seed !== 5 && layers[1].reach === 'rack',
     'layers keep their own scope, each with peers of its own');
  eq(layersOf({ gen: { pattern: 'incast', peers: 0, seed: 9 } }), [{ pattern: 'random', peers: 1, reach: 'any', shift: undefined, share: 1, seed: 9 }],
     'with no layers, the generator’s settings are one -- a targeted pattern read as random peers');
  const layered = [];
  for (const l of layers) {
    for (const f of generateFlows(m, { ...l, value: 20, unit: 'Gb/s', per: 'host' }).flows) layered.push({ ...f, id: 2000000 + layered.length });
  }
  const link = bad(m);
  link.gbps = 30;
  let mixed;
  try {
    mixed = contend(m, layered, { split: 'even', toGbps: 1 });
  } finally {
    link.gbps = 100;
  }
  const sums = new Map();
  for (const f of mixed.contention.flows) sums.set(f.src, (sums.get(f.src) || 0) + f.value);
  const readings = [...sums].map(([el, value]) => ({ el, value }));
  const two = await explainResults(m, readings, { ...spec, split: 'even' });
  ok(two.suspects.length === 1 && two.suspects[0].link === link && Math.abs(two.suspects[0].capacity - 30) < 3 && two.fit.within === 32,
     `explained in the same two layers: the bad cable at its 30G, every server reproduced  (${two.suspects.map((v) => v.capacity.toFixed(1))}, ${two.fit.within} of 32)`);
  eq(two.layers.map((l) => [l.reach, l.share]), [['in:rack', 50], ['rack', 50]], 'and it says which layers it assumed');
  const single = await explainResults(m, readings, { layers: [{ pattern: 'random', peers: 3 }], layerSeed: 5, split: 'even' });
  ok(single.fit.within < two.fit.within, `in one layer anywhere instead, it fits worse  (${single.fit.within} of 32)`);
}

// ---------------------------------------------------- a server's own limits
// stream= caps each connection at either end, one core's worth; cpugbps= is
// one budget for sending and receiving together, receiving at rxcost= times
// the cost. Both hold flows back in contention as a cable does, and explain
// reads them back out of results that stop at one figure.
{
  const m = parseLayout(`
net fabric gbps=100
node tor +switch
node a role=server stream=30
node b role=server cpugbps=120 rxcost=2
node c role=server cpu=epyc-9654
link fabric role=server tor
`);
  eq(m.warnings, [], 'stream=, cpugbps= and rxcost= are element keys, and cpu= still names the part');
  const [a, b, c] = ['a', 'b', 'c'].map((n) => m.resolve(n));
  const lim = (el) => { const x = hostLimits(el); return [x.stream, x.cpu, x.rxcost]; };
  eq([lim(a), lim(b), lim(c)], [[30, null, 1], [null, 120, 2], [null, null, 1]],
     'hostLimits reads them, receiving costing what sending does unless it says');
  ok(/rxcost=50 is outside/.test(parseLayout('node x rxcost=50').warnings.join('\n')), 'rxcost= is checked against its range');
  const one = (flows, o = {}) => contend(m, flows, { toGbps: 1, ...o });
  const f = (src, dst, value, id = 1) => ({ id, src, dst, value });
  let r = one([f(a, c, 80)]);
  eq([r.contention.flows[0].value, r.contention.flows[0].wanted, r.contention.flows[0].heldAt === a, r.contention.hosts.streams.get(a)],
     [30, 80, true, 1], 'one connection of a stream=30 server carries 30 of the 80 it wanted, held back by the server itself');
  eq(one([f(a, c, 80)], { connections: 2 }).contention.flows[0].value, 60, 'two connections carry twice that, kept whole by an even split');
  eq(one([f(a, c, 80)], { connections: 2, split: 'hashed' }).contention.flows[0].value, 60, 'and as two hashed connections, each capped');
  eq(one([f(c, a, 80)]).contention.flows[0].value, 30, 'stream= holds at the receiving end too');
  eq(contend(m, [f(a, c, 80)], {}).contention.flows[0].value, 80, 'a load that is not a bit rate has no stream= to set against');
  r = one([f(b, c, 80), f(c, b, 80, 2)]);
  eq([...r.contention.flows.map((x) => x.value), r.contention.hosts.cpuFull.get(b), r.contention.hosts.cpu.get(b)],
     [40, 40, 2, [120, 240]], 'cpugbps=120 at rxcost=2: sending 40 and receiving 40 fill it, holding both flows back');
  r = one([f(b, c, 100)]);
  eq([r.contention.flows[0].value, r.contention.hosts.cpuFull.size], [100, 0], 'sending alone, it reaches its NIC');

  // busy=: a share of the CPU other work takes, off its cpugbps=.
  const busyM = parseLayout(`
net fabric gbps=100
node tor +switch
node b role=server cpugbps=120 rxcost=2 busy=25%
node c role=server busy=40
link fabric role=server tor
`);
  eq(busyM.warnings, [], 'busy= takes a share, with or without its %');
  ok(/busy=150 is not a share of the CPU/.test(parseLayout('node x busy=150').warnings.join('\n')), 'and 100% or more is refused, with why');
  const [bb, bc] = ['b', 'c'].map((n) => busyM.resolve(n));
  eq([hostLimits(bb).cpu, hostLimits(bb).idle, hostLimits(bb).busy, hostLimits(bc).busy, hostLimits(bc).cpu],
     [90, 120, 0.25, 0.4, null], 'a quarter busy leaves 90 of 120; busy with no cpugbps= has nothing to take from');
  r = contend(busyM, [f(bb, bc, 80), f(bc, bb, 80, 2)], { toGbps: 1 });
  eq(r.contention.flows.map((x) => x.value), [30, 30], 'so sending and receiving at rxcost=2 come to 30 each, not 40');
  r = contend(busyM, [f(bb, bc, 80), f(bc, bb, 80, 2)], { toGbps: 1, busy: new Map([[bb, 0.5]]) });
  eq(r.contention.flows.map((x) => x.value), [20, 20], 'a measured share, given, wins over busy=: half of 120 is 20 each');
  ok(hostLimits(bb, new Map([[bb, 0.5]])).busyFrom, 'and says it was measured');

  // cores=: the cores a server gives the network, each carrying one
  // connection at its stream=. Cores times stream= is a CPU ceiling beside
  // cpugbps=, the lower of the two holding; and a run's cores per server
  // (hostLimits' third argument, contend's opts.cores) caps it again.
  const coresM = parseLayout(`
net fabric gbps=400
node tor +switch
model box16 stream=10 cores=16
node a role=server stream=10 cores=4
node b role=server stream=10 cores=8 cpugbps=50
node c role=server
node d role=server stream=10 cores=4 busy=50%
node e role=server model=box16
link fabric role=server tor
`);
  eq(coresM.warnings, [], 'cores= is an element key, on a model line too');
  ok(/cores=0 is outside 1\.\.100000/.test(parseLayout('node x cores=0').warnings.join('\n')), 'cores= is checked against its range');
  ok(/cores=2\.5 is not a whole number/.test(parseLayout('node x cores=2.5').warnings.join('\n')), 'and is a whole number');
  const [ca, cb, cc, cd, ce] = ['a', 'b', 'c', 'd', 'e'].map((n) => coresM.resolve(n));
  const cl = (el, busy = null, cap = 0) => { const x = hostLimits(el, busy, cap); return [x.cores, x.coreGbps, x.cpu, x.byCores]; };
  eq([cl(ca), cl(cb), cl(cc), cl(cd), cl(ce)],
     [[4, 40, 40, true], [8, 80, 50, false], [null, null, null, false], [4, 40, 20, true], [16, 160, 160, true]],
     'four cores at stream=10 send and receive 40; cpugbps=50 under eight; none with no cores=; busy= comes off them; and from a model');
  eq([cl(ca, null, 2), cl(cb, null, 2), cl(cc, null, 6), cl(ce, null, 64)],
     [[2, 20, 20, true], [2, 20, 20, true], [6, null, null, false], [16, 160, 160, true]],
     'cores per server caps them, never raises them, and with no stream= sets no ceiling');
  const fc = (src, dst, value, id = 1) => ({ id, src, dst, value });
  r = contend(coresM, [fc(ca, cc, 80)], { toGbps: 1, connections: 8, split: 'even' });
  eq([r.contention.flows[0].value, r.contention.hosts.cpuFull.get(ca)], [40, 1],
     'eight connections would carry 80, but four cores carry four of them: 40, held at the server’s CPU');
  r = contend(coresM, [fc(ca, cc, 80)], { toGbps: 1, connections: 8, split: 'even', cores: 2 });
  eq(r.contention.flows[0].value, 20, 'two cores per server for the run: 20');
  r = contend(coresM, [fc(ca, cc, 80), fc(cc, ca, 80, 2)], { toGbps: 1, connections: 8, split: 'even' });
  eq(r.contention.flows.map((x) => x.value), [20, 20], 'sending and receiving share the cores, as they share cpugbps=');

  // Host splits: one list of hosts as several that share none, each way
  // splitHosts knows; picks and rules that overlap are refused, never given
  // to one of them.
  {
  const m = parseLayout(['dc D', '  row A', '    rack r[1..3] u=10', '      node h[1..4] role=server name={rack}{id} plane={id}',
    '      node t role=tor +switch name={rack}tor', '  row S', '    rack SP u=4', '      node spine role=spine +switch',
    'net nic gbps=100', 'net up gbps=400', 'link nic scope=rack role=server role=tor', 'link up role=tor role=spine'].join('\n'));
  const hosts = hostsFor(m).hosts;
  const ctx = { compile: (rule) => compileQuery(rule, {}), picks: [] };
  const show = (sp) => sp.why || `${sp.groups.map((g) => `${g.name}[${g.hosts.map((h) => h.name).join(',')}]`).join(' ')}${sp.left ? ` left ${sp.left}` : ''}`;
  const split = (spec, c = ctx) => show(splitHosts(m, hosts, spec, c));
  eq(HOST_SPLITS, ['none', 'container', 'picks', 'rules', 'blocks', 'size', 'interleave', 'random', 'attr'], 'the ways a list splits');
  eq(split({ by: 'none' }), `all[${hosts.map((h) => h.name).join(',')}]`, 'no split is one group of them all');
  eq(split({ by: 'container', kind: 'rack' }), 'r1[r1h1,r1h2,r1h3,r1h4] r2[r2h1,r2h2,r2h3,r2h4] r3[r3h1,r3h2,r3h3,r3h4]', 'each rack its own');
  eq(split({ by: 'blocks', n: 5 }), 'g1[r1h1,r1h2,r1h3] g2[r1h4,r2h1,r2h2] g3[r2h3,r2h4] g4[r3h1,r3h2] g5[r3h3,r3h4]',
     'into five runs of neighbours, as even as they go, the first a host longer');
  eq(split({ by: 'size', n: 5 }), 'g1[r1h1,r1h2,r1h3,r1h4,r2h1] g2[r2h2,r2h3,r2h4,r3h1,r3h2] g3[r3h3,r3h4]', 'runs of five, the last what is left');
  eq(split({ by: 'interleave', n: 4 }), 'g1[r1h1,r2h1,r3h1] g2[r1h2,r2h2,r3h2] g3[r1h3,r2h3,r3h3] g4[r1h4,r2h4,r3h4]',
     'dealt a host at a time: every group spans every rack');
  const dealt = splitHosts(m, hosts, { by: 'random', n: 3, seed: 1 }, ctx);
  eq(dealt.groups.map((g) => g.hosts.length), [4, 4, 4], 'at random: three even groups');
  eq(new Set(dealt.groups.flatMap((g) => g.hosts)).size, 12, 'every host in exactly one');
  ok(split({ by: 'random', n: 3, seed: 1 }) === show(dealt) && split({ by: 'random', n: 3, seed: 2 }) !== show(dealt),
     'the same seed deals the same, another seed deals again');
  ok(dealt.groups.every((g) => g.hosts.every((h, i) => !i || hosts.indexOf(g.hosts[i - 1]) < hosts.indexOf(h))), 'each in the layout’s order');
  eq(split({ by: 'attr', key: 'plane' }), 'plane=h1[r1h1,r2h1,r3h1] plane=h2[r1h2,r2h2,r3h2] plane=h3[r1h3,r2h3,r3h3] plane=h4[r1h4,r2h4,r3h4]',
     'a group for each value of an attribute');
  ok(/name the attribute/.test(split({ by: 'attr' })), 'and says so with none named');
  eq(split({ by: 'rules', rules: 'in:r1 ; in:r2' }), 'in:r1[r1h1,r1h2,r1h3,r1h4] in:r2[r2h1,r2h2,r2h3,r2h4] left 4',
     'each rule its own, and the hosts no rule holds left out');
  eq(split({ by: 'rules', rules: 'in:r1\nr1h1' }), 'in:r1 and r1h1 share hosts (r1h1 is in both): each host belongs to one group',
     'rules that overlap are refused, saying where');
  const pick = (name) => m.all.find((el) => el.name === name);
  eq(split({ by: 'picks' }, { ...ctx, picks: [pick('r1'), pick('r2h1')] }), 'r1[r1h1,r1h2,r1h3,r1h4] r2h1[r2h1] left 7', 'each pick its own: a rack, a server');
  eq(split({ by: 'picks' }, { ...ctx, picks: [pick('r1'), pick('r1h2')] }), 'r1 and r1h2 share hosts (r1h2 is in both): each host belongs to one group',
     'a server inside a picked rack is refused, not given to either');
  ok(/pick the groups/.test(split({ by: 'picks' })), 'and with nothing picked, says how');
  eq(splitHosts(m, hosts, { by: 'blocks', n: 50 }, ctx).groups.length, 12, 'never more groups than hosts, and none empty');

  // Peers only within each group: every flow stays inside one.
  const groups = splitHosts(m, hosts, { by: 'interleave', n: 3 }, ctx).groups.map((g) => g.hosts);
  const groupOf = new Map(groups.flatMap((g, i) => g.map((el) => [el, i])));
  let made = generateFlows(m, { pattern: 'all', value: 10, unit: 'Gb/s' }, { groups });
  eq([made.flows.length, made.flows.every((f) => groupOf.get(f.src) === groupOf.get(f.dst))], [3 * 4 * 3, true],
     'all to all within each of three groups of four: 36 flows, none between groups');
  eq(new Set(made.flows.map((f) => f.id)).size, made.flows.length, 'each flow its own id');
  made = generateFlows(m, { pattern: 'random', peers: 2, value: 10, unit: 'Gb/s', seed: 3 }, { groups });
  ok(made.flows.length === 24 && made.flows.every((f) => groupOf.get(f.src) === groupOf.get(f.dst)), 'random peers chosen within each group');
  made = generateFlows(m, { pattern: 'ring', value: 10, unit: 'Gb/s' }, { groups });
  ok(made.flows.length === 12 && made.flows.every((f) => groupOf.get(f.src) === groupOf.get(f.dst)), 'a ring round each group');
  made = generateFlows(m, { pattern: 'all', value: 10, unit: 'Gb/s', reach: 'rack' }, { groups });
  // Interleaved, each group of four holds two of one rack: 12 pairs less those 2.
  ok(made.flows.length === 3 * 10 && made.flows.every((f) => f.src.parent !== f.dst.parent && groupOf.get(f.src) === groupOf.get(f.dst)),
     `and outside its own rack still holds inside a group  (${made.flows.length})`);
  ok(/peers within each group: all, random, shift or ring/.test(generateFlows(m, { pattern: 'incast', value: 10, unit: 'Gb/s' }, { groups, target: pick('r1h1') }).why),
     'a pattern with one target has no peers to keep inside');

  // As files: a hosts list a group, and all of them grouped, [group] headers
  // as model_network's hosts.txt has them.
  const files = splitFiles(splitHosts(m, hosts, { by: 'attr', key: 'plane' }, ctx).groups, (el) => el.name);
  eq(files.map((f) => f.name), ['hosts-grouped.txt', 'hosts-plane-h1.txt', 'hosts-plane-h2.txt', 'hosts-plane-h3.txt', 'hosts-plane-h4.txt'],
     'a file a group, named for it, and one grouped file');
  eq(files[1].text, 'r1h1\nr2h1\nr3h1\n', 'a host a line');
  ok(files[0].text.startsWith('[plane=h1]\nr1h1\nr2h1\nr3h1\n[plane=h2]\n'), 'the grouped file, a [group] header each');
  eq(splitFiles([{ name: 'in:r1', hosts: [hosts[0]] }, { name: 'in:r1', hosts: [hosts[1]] }], (el) => el.name).map((f) => f.name),
     ['hosts-grouped.txt', 'hosts-in_r1.txt', 'hosts-in_r1-2.txt'], 'names that would clash kept apart');
  }

  // A per-server CPU metric, read as each server's busy share.
  const cpuRaw = parseResults('!test cpu_util unit=%\ncpu_util\tb\t35\ncpu_util\tc\t100\n!test cpu_frac\ncpu_frac\tb\t0.35\n'
    + '!test egress_gbps unit=Gb/s\negress_gbps\tb\t10\n');
  const bindTo = (name) => bindOverlay(cpuRaw.get(name), busyM);
  eq([busyable(bindTo('cpu_util')), busyable(bindTo('cpu_frac')), busyable(bindTo('egress_gbps'))], [true, true, false],
     'a per-host metric in per cent, or unitless and named for the CPU, can say how busy; a rate cannot');
  eq([...busyOf(bindTo('cpu_util'), busyM)].map(([el, v]) => [el.id, v]), [['b', 0.35], ['c', 0.99]],
     'per cent read as a share, and a whole 100% kept just short of it');
  eq([...busyOf(bindTo('cpu_frac'), busyM)].map(([el, v]) => [el.id, v]), [['b', 0.35]], 'a unitless share of at most 1 read as it is');

  // Results that stop at one figure, from servers limited by stream=, read
  // back on a layout that does not say so: the servers' own limit.
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8');
  const plain = parseLayout(text);
  const limited = parseLayout(text.replace(/role=server/, 'role=server stream=10'));
  const gen = { pattern: 'random', peers: 3, seed: 5 };
  const c2 = contend(limited, generateFlows(limited, { ...gen, value: 80, unit: 'Gb/s', per: 'host' }).flows, { split: 'even', toGbps: 1 });
  const got = new Map();
  for (const x of c2.contention.flows) got.set(x.src.path, (got.get(x.src.path) || 0) + x.value);
  eq([...new Set(got.values())], [30], 'three peers of one 10G connection each: every server at 30');
  const x = await explainResults(plain, hostsFor(plain).hosts.map((el) => ({ el, value: got.get(el.path) })), { gen, split: 'even' });
  ok(x.short === 0 && x.own && x.own.at === 30 && x.own.carries > 30 && x.own.same === 32,
     `explained: all 32 stop at 30, where the network carries ${x.own && x.own.carries}`);
  eq(x.own && [x.own.flows, x.own.connections, x.own.stream, x.own.cpu], [3, 1, 10, 60],
     'and stream=10 (three flows of one connection) or cpugbps=60 would reproduce it');
  const y = await explainResults(limited, hostsFor(limited).hosts.map((el) => ({ el, value: got.get(el.path) })), { gen, split: 'even' });
  eq([y.short, y.own], [0, null], 'with stream=10 written, the layout already explains it: nothing to say');
  const spread = await explainResults(plain, hostsFor(plain).hosts.map((el, i) => ({ el, value: 10 + i })), { gen, split: 'even' });
  eq(spread.own, null, 'results spread out are not one shared limit');

  // Two servers busy elsewhere: short, and the layout's own limits already
  // hold them there -- their load, not a cable.
  const cpuText = text.replace(/role=server/, 'role=server cpugbps=60');
  const cpuM = parseLayout(cpuText);
  const servers = hostsFor(cpuM).hosts;
  const busyMap = new Map([[servers[3], 0.5], [servers[20], 0.5]]);
  const c3 = contend(cpuM, generateFlows(cpuM, { ...gen, value: 30, unit: 'Gb/s', per: 'host' }).flows, { split: 'even', toGbps: 1, busy: busyMap });
  const got3 = new Map();
  for (const v of c3.contention.flows) got3.set(v.src, (got3.get(v.src) || 0) + v.value);
  const z = await explainResults(cpuM, servers.map((el) => ({ el, value: got3.get(el) })), { gen, split: 'even', busy: busyMap });
  ok(z.short >= 2 && z.suspects.length === 0 && z.alone.length === 0
     && z.ownLoad.some((o) => o.el === servers[3] && o.busy === 0.5) && z.ownLoad.some((o) => o.el === servers[20]),
     `servers busy elsewhere are short by their own load, with no cable to blame  (${z.short} short, ${z.ownLoad.length} by their own load)`);
}

// ------------------------------------------------------------ counterparts
// What sits where an element does in every row (rack, room, ...), of its
// class: what the inspector's expected figures average over.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const tor = m.resolve('R01/tora');
  eq(counterpartLevels(tor), ['rack', 'row', 'pod', 'room'], 'the kinds of container it sits in, innermost first');
  eq(counterparts(m, tor, 'rack').map((e) => e.path.split('/').slice(-2).join('/')), ['R01/tora', 'R02/tora', 'R03/tora', 'R04/tora'],
     'in every rack: every ToR a, and never a spine or superspine in the same place');
  eq(counterparts(m, tor, 'row').map((e) => e.path.split('/').slice(-2).join('/')), ['R01/tora', 'R03/tora'],
     'in every row: the first rack’s ToR a of each');
  eq(counterparts(m, m.resolve('R02/s3'), 'rack').length, 4, 'the third server of every rack');
  eq(counterparts(m, tor, 'room').map((e) => e.path), [tor.path], 'one room: only itself');
}

// ------------------------------------------------------- random take-outs
// Servers, racks and switches taken out at random: so many, or a per cent,
// among all of a kind or those a filter names, the same seed the same draw.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const pool = takeoutCandidates(m);
  eq([pool.servers.length, pool.racks.length, pool.switches.length > 0], [32, 8, true],
     'the pools: every server, every rack with a cabled device in it (the switches’ racks too), every switch');
  ok(pool.servers.every((el) => !el.tagsAll.has('switch')) && pool.switches.every((el) => el.tagsAll.has('switch')),
     'a server is never a switch, nor a switch a server');
  const spec = { servers: { amount: 25, unit: '%' }, racks: { amount: 1 }, switches: { amount: 2, unit: '#' } };
  const a = randomTakeouts(m, spec, 7);
  eq([a.servers.length, a.racks.length, a.switches.length], [8, 1, 2], '25% of 32 servers is 8; one rack; two switches');
  eq(new Set(a.servers).size, 8, 'never the same one twice');
  eq(randomTakeouts(m, spec, 7).servers.map((el) => el.path), a.servers.map((el) => el.path), 'the same seed, the same draw');
  ok(randomTakeouts(m, spec, 8).servers.map((el) => el.path).join() !== a.servers.map((el) => el.path).join(), 'a new seed, a new draw');
  eq(randomTakeouts(m, { servers: { amount: 500 } }, 1).servers.length, 32, 'no more than there are');
  const tors = randomTakeouts(m, { switches: { amount: 100, unit: '%' } }, 1, { switches: (el) => /^tor/.test(el.id) });
  ok(tors.switches.length === tors.of.switches && tors.switches.every((el) => /^tor/.test(el.id)), 'among those a filter names');
  // Taken out, a server's flows lose their route and its cables carry nothing.
  const gen = generateFlows(m, { pattern: 'random', peers: 2, value: 10, unit: 'Gb/s', seed: 3 });
  const before = routeTraffic(m, gen.flows, { split: 'even' });
  const after = routeTraffic(m, gen.flows, { split: 'even', down: { els: a.servers, links: [] } });
  ok(after.missed.count > before.missed.count && a.servers.every((el) => el.links.every((l) => !after.loads.get(l))),
     `taken out, a server’s flows have no route and its cables carry nothing  (${after.missed.count} lost)`);
}

// ------------------------------------------------------------------ bursts
// A steady average that fits can still overflow in a clump: burstRisk lists
// the cables a burst of N times the average would overflow, fullest first.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const r = routeTraffic(m, generateFlows(m, { pattern: 'all', value: 50, unit: '%' }).flows, { split: 'even' });
  eq(burstRisk(r.loads, 1, 1).length, 0, 'steady, nothing is flagged');
  const two = burstRisk(r.loads, 1, 2.5);
  ok(two.length > 0 && two.every((x) => x.util * 2.5 > 1) && two[0].util >= two[two.length - 1].util,
     `a 2.5× burst overflows the half-full NICs, fullest first  (${two.length})`);
  eq(burstRisk(r.loads, 1, 1.5).length, 0, 'and a 1.5× burst on 50% fits');
  eq(burstRisk(r.loads, null, 4).length, 0, 'a load that is not a bit rate has no capacity to overflow');
}

// ----------------------------------------------------------------- bundles
// count= on a link rule: that many cables per pair, the members of a bundle.
// Four repeated rules and one rule with count=4 wire the same fabric.
{
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8');
  const four = parseLayout(text);
  const lines = text.split('\n').filter((l) => !/^link plane[12] /.test(l));
  lines.push('link plane1 role=spine,plane=1 role=superspine,plane=1 count=4',
    'link plane2 role=spine,plane=2 role=superspine,plane=2 count=4');
  const counted = parseLayout(lines.join('\n'));
  eq(counted.warnings, [], 'count= is a link option');
  const planes = (m) => m.links.filter((l) => l.net.startsWith('plane')).length;
  eq([planes(counted), planes(four)], [96, 96], 'count=4 makes the four cables per pair that four rules did');
  const spine = counted.resolve('SP1/spine1');
  eq(spine.links.filter((l) => l.net === 'plane1').length, 24, 'a spine 1: four cables to each of six superspines');
  ok(/count= ignored/.test(parseLayout(`${text}\nlink nica role=server role=tor,nic=a scope=rack splice=4 count=2`).warnings.join('\n')),
     'and count= on a splice is refused, with why');
}

// ------------------------------------------------------- one path per flow
// Hashed and polarized each put a connection on one path; polarized hashes
// alike at every tier. Adaptive spreads every flow by where there is room,
// so it never leaves the busiest uplink fuller than hashing does.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const gen = generateFlows(m, { pattern: 'random', value: 20, unit: 'Gb/s', peers: 2, seed: 7, reach: 'rack' });
  const fullest = (split, net) => {
    const r = routeTraffic(m, gen.flows, { split, seed: 5 });
    let worst = 0;
    for (const [l, x] of r.loads) if (l.net === net) worst = Math.max(worst, x[0] / l.gbps, x[1] / l.gbps);
    return worst;
  };
  ok(fullest('adaptive', 'fabric') <= fullest('hashed', 'fabric') + 1e-9 && fullest('adaptive', 'fabric') < fullest('hashed', 'fabric'),
     `adaptive leaves the busiest uplink emptier than hashing  (${fullest('adaptive', 'fabric').toFixed(2)} vs ${fullest('hashed', 'fabric').toFixed(2)})`);
  const once = routeTraffic(m, gen.flows, { split: 'polarized', seed: 5 });
  const again = routeTraffic(m, gen.flows, { split: 'polarized', seed: 5 });
  ok([...once.loads].every(([l, x]) => { const y = again.loads.get(l); return y && y[0] === x[0] && y[1] === x[1]; }),
     'polarized is as repeatable as hashed');
  eq(once.delivered, gen.offered, 'and every flow still arrives');
}

// Adaptive routing, as switches do it: each leans on its emptier cables
// until its choices are about as full as each other. Where the fabric is
// even, that is the even split. With one uplink degraded to 40G, the ToR
// moves its traffic onto the full-speed one, which an even split cannot;
// but a switch sees only its own cables, so where the trouble is further
// on -- an uplink out, its spine's other ToRs unaware -- it is no better.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const flows = generateFlows(m, { pattern: 'all', value: 40, unit: '%' }).flows;
  const worst = (r) => {
    let w = 0;
    for (const [l, x] of r.loads) if (l.net === 'fabric') w = Math.max(w, x[0] / l.gbps, x[1] / l.gbps);
    return w;
  };
  const even = worst(routeTraffic(m, flows, { split: 'even' }));
  const adaptive = worst(routeTraffic(m, flows, { split: 'adaptive' }));
  ok(Math.abs(even - adaptive) < 0.02, `all to all on an even fabric, adaptive is the even split  (${adaptive.toFixed(3)} vs ${even.toFixed(3)})`);
  const tora = m.resolve('R01/tora');
  const uplink = m.links.find((l) => l.net === 'fabric' && [l.a, l.b].includes(tora) && [l.a, l.b].includes(m.resolve('SP1/spine1')));
  const was = uplink.gbps;
  uplink.gbps = 40;
  try {
    const evenSlow = worst(routeTraffic(m, flows, { split: 'even' }));
    const adaptiveSlow = worst(routeTraffic(m, flows, { split: 'adaptive' }));
    ok(adaptiveSlow < evenSlow - 0.1, `one uplink at 40G, adaptive moves off it  (${adaptiveSlow.toFixed(3)} vs ${evenSlow.toFixed(3)})`);
    const w = adaptiveWeights(m, flows, { split: 'adaptive' });
    const c = contend(m, flows, { split: 'adaptive', toGbps: 1, weights: w });
    const r = routeTraffic(m, flows, { split: 'adaptive', weights: w });
    ok([...r.loads].every(([l, x]) => {
      const y = c.contention.offered.get(l);
      return y && Math.abs(y[0] - x[0]) < 1e-9 && Math.abs(y[1] - x[1]) < 1e-9;
    }), 'contend routes adaptively as routeTraffic does, given the same weights');
  } finally {
    uplink.gbps = was;
  }
  const down = { els: [], links: [uplink] };
  const evenCut = worst(routeTraffic(m, flows, { split: 'even', down }));
  const adaptiveCut = worst(routeTraffic(m, flows, { split: 'adaptive', down }));
  ok(Math.abs(evenCut - adaptiveCut) < 0.02, `with the uplink out, no switch that has a choice sees it: adaptive is no better  (${adaptiveCut.toFixed(3)})`);
}

// -------------------------------------------------------------- connections
// Real traffic between two hosts is one or more connections, and ECMP
// hashes each one on its own: one connection per flow is hashing's worst
// case, many come out near the even split. Contention shares out by
// connection, and sums them back into the flow.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const gen = generateFlows(m, { pattern: 'shift', value: 50, unit: '%' });
  const worst = (r) => {
    let w = 0;
    for (const [l, x] of r.loads) if (l.net === 'fabric') w = Math.max(w, x[0] / l.gbps, x[1] / l.gbps);
    return w;
  };
  const one = worst(routeTraffic(m, gen.flows, { split: 'hashed', seed: 3 }));
  const many = worst(routeTraffic(m, gen.flows, { split: 'hashed', seed: 3, connections: 32 }));
  const even = worst(routeTraffic(m, gen.flows, { split: 'even' }));
  ok(many < one && many - even < (one - even) / 2,
     `32 connections a flow hash far nearer the even split than one  (${many.toFixed(2)} vs ${one.toFixed(2)}, even ${even.toFixed(2)})`);
  eq(worst(routeTraffic(m, gen.flows, { split: 'even', connections: 32 })), even, 'an even split is the same however many');
  const r = routeTraffic(m, gen.flows, { split: 'hashed', seed: 3, connections: 8 });
  eq([r.routed, r.delivered], [gen.flows.length, gen.offered], 'every flow is still routed once, and all of it');
  const c = contend(m, gen.flows, { split: 'hashed', seed: 3, connections: 8, toGbps: 1 });
  eq(c.contention.flows.length, gen.flows.length, 'contention hands back flows, not connections');
  ok([...r.loads].every(([l, x]) => {
    const y = c.contention.offered.get(l);
    return y && Math.abs(y[0] - x[0]) < 1e-9 && Math.abs(y[1] - x[1]) < 1e-9;
  }), 'and routes the connections as routeTraffic does');
  const link = [...r.loads.keys()].find((l) => l.net === 'fabric');
  const over = flowsOver(m, gen.flows, [link], { split: 'hashed', seed: 3, connections: 8 });
  const load = r.loads.get(link);
  ok(Math.abs(over.amount - (load[0] + load[1])) < 1e-9, 'the flows over a cable add up to it, connection by connection');
  // A full cable shares out by connection: a flow of eight beside one of
  // one gets eight shares of it.
  const [a, b, z] = [m.resolve('R01/s1'), m.resolve('R01/s2'), m.resolve('R01/s3')];
  const both = [{ id: 1, src: a, dst: z, value: 100 }, { id: 2, src: b, dst: z, value: 100 }];
  const solo = contend(m, both, { split: 'even', toGbps: 1 }).contention.flows.map((f) => Math.round(f.value));
  eq(solo[0], solo[1], 'one connection each, they share the cable into the third server evenly');
  ok(CONNECTION_LIMITS.max >= 32, 'up to a few dozen connections');
}

// ------------------------------------------------------------------- bonds
// bond= on nets: a host's cables on nets of one bond carry the flows from or
// to it. As LACP (layer3+4) does, a hashed connection keeps to one NIC, so
// only many connections even the NICs out; split evenly, every flow is
// shared over them by capacity.
{
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace(/^(net nica .*)$/m, '$1 bond=nic').replace(/^(net nicb .*)$/m, '$1 bond=nic');
  const m = parseLayout(text);
  eq(m.warnings, [], 'bond= is a net setting');
  eq([m.nets.get('nica').bond, m.nets.get('nicb').bond, m.nets.get('fabric').bond], ['nic', 'nic', null], 'and it is read');
  ok(/bnd= is not a net setting -- did you mean bond=\?/.test(parseLayout(text.replace('bond=nic', 'bnd=nic')).warnings.join('\n')),
     'and a misspelt one is named');

  const servers = hostsFor(m).hosts;
  const nics = (r, s) => {
    const each = (net) => {
      const link = s.links.find((l) => l.net === net);
      const x = r.loads.get(link) || [0, 0];
      return link.a === s ? x : [x[1], x[0]];
    };
    return [each('nica'), each('nicb')];
  };
  const gap = (r) => Math.max(...servers.map((s) => {
    const [a, b] = nics(r, s);
    return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  }));
  const gen = generateFlows(m, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 3, seed: 2 });
  for (const split of ['even', 'capacity', 'hashed', 'polarized', 'adaptive']) {
    const r = routeTraffic(m, gen.flows, { split, seed: 4 });
    const hashed = split !== 'even' && split !== 'capacity';
    ok(hashed ? gap(r) >= 10 - 1e-9 : gap(r) < 1e-9 && r.routed === gen.flows.length,
       hashed ? `${split}: one connection a flow, LACP leaves a NIC a whole flow busier than its pair`
         : `${split}: every server's two NICs send and receive exactly the same`);
    const c = contend(m, gen.flows, { split, seed: 4, toGbps: 1 });
    ok([...r.loads].every(([l, x]) => {
      const y = c.contention.offered.get(l);
      return y && Math.abs(y[0] - x[0]) < 1e-9 && Math.abs(y[1] - x[1]) < 1e-9;
    }), `${split}: and contend routes the legs as routeTraffic does`);
    const cable = servers[5].links.find((l) => l.net === 'nicb');
    const over = flowsOver(m, gen.flows, [cable], { split, seed: 4 });
    const load = r.loads.get(cable) || [0, 0];
    ok(Math.abs(over.amount - (load[0] + load[1])) < 1e-9
       && (hashed ? over.flows.every((x) => Math.abs(x.amount - x.flow.value) < 1e-9) : over.count === 6),
       hashed ? `${split}: the flows over one NIC are whole ones` : `${split}: the flows over one NIC are the server's six, half of each`);
  }
  // balance=even: the bond shares every flow over its NICs, hashed or not.
  const evenText = text.replace(/bond=nic/g, 'bond=nic balance=even');
  const even = parseLayout(evenText);
  eq(even.warnings, [], 'balance=even on a bond');
  for (const split of ['hashed', 'polarized', 'adaptive']) {
    const r = routeTraffic(even, gen.flows.map((f) => ({ ...f, src: even.resolve(f.src.key), dst: even.resolve(f.dst.key) })), { split, seed: 4 });
    const sv = hostsFor(even).hosts;
    const worst = Math.max(...sv.map((s) => {
      const [a, b] = ['nica', 'nicb'].map((net) => {
        const link = s.links.find((l) => l.net === net);
        const x = r.loads.get(link) || [0, 0];
        return link.a === s ? x : [x[1], x[0]];
      });
      return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
    }));
    ok(worst < 1e-9, `${split}, balance=even: every server's two NICs carry exactly the same, one connection a flow or not`);
  }
  ok(/balance=fair is neither hash nor even/.test(parseLayout(text.replace('bond=nic', 'bond=nic balance=fair')).warnings.join('\n')),
     'a balance= it does not know is named');
  ok(/balance= says how a bond shares, and this net has no bond=/.test(
    parseLayout(text.replace(/^(net fabric .*)$/m, '$1 balance=even')).warnings.join('\n')), 'and one on a net with no bond');
  // Many connections a flow, LACP evens the NICs out.
  const lacp = (conns) => gap(routeTraffic(m, gen.flows, { split: 'hashed', seed: 4, connections: conns }));
  ok(lacp(64) < lacp(1) / 3, `64 connections a flow bring the NICs near even  (${lacp(64).toFixed(2)} apart, against ${lacp(1).toFixed(2)})`);
  // Unbonded and hashed, one flow rides one NIC: the two are apart by a flow.
  const plain = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const loose = routeTraffic(plain, generateFlows(plain, { pattern: 'random', value: 10, unit: 'Gb/s', peers: 3, seed: 2 }).flows,
    { split: 'hashed', seed: 4 });
  ok(gap(loose) >= 10 || Math.max(...hostsFor(plain).hosts.map((s) => {
    const a = loose.loads.get(s.links.find((l) => l.net === 'nica')) || [0, 0];
    const b = loose.loads.get(s.links.find((l) => l.net === 'nicb')) || [0, 0];
    return Math.abs(Math.max(...a) - Math.max(...b));
  })) >= 10, 'without bond=, hashed flows leave one NIC a whole flow busier');

  // NIC a to NIC a: the legs keep to their side, so between two servers on
  // one pair of ToRs nothing goes up to a spine.
  const [s1, s2] = [m.resolve('R01/s1'), m.resolve('R01/s2')];
  const pair = routeTraffic(m, [{ id: 1, src: s1, dst: s2, value: 10 }], { split: 'even' });
  eq([...pair.loads.keys()].map((l) => l.net).sort(), ['nica', 'nica', 'nicb', 'nicb'], 'in one rack, each NIC’s half stays on its own ToR');
  const nets = [...routeTraffic(m, [{ id: 1, src: s1, dst: s2, value: 10 }], { split: 'hashed' }).loads.keys()].map((l) => l.net);
  ok(nets.length === 2 && nets[0] === nets[1], `hashed, the one connection keeps to one side  (${nets.join(', ')})`);

  // Take a ToR out and the bond's other cable carries all of it.
  const tora = m.resolve('R01/tora');
  const failed = routeTraffic(m, gen.flows, { split: 'hashed', seed: 4, down: { els: [tora], links: [] } });
  const [a, b] = nics(failed, s1);
  ok(a[0] === 0 && a[1] === 0 && Math.abs(b[0] - 10) < 1e-9, `with its ToR a out, a server sends all of its 10 on NIC b  (${b[0]})`);

  // An estimate between hosts is bonded too.
  const est = routeEstimate(m, servers.map((el, i) => ({ el, value: 10 + i })), { spread: 'gravity' });
  ok(gap(est) < 1e-9, 'an estimate splits each server evenly over its NICs');
}

// ------------------------------------------------------------- full switches
// How full a switch is: what passes through it against what it can pass --
// its own gbps= where given, else its ports. A gbps= of its own is a limit
// contention shares out like a cable's.
{
  const text = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node spine1 at=6 u=2 role=spine plane=1 +switch', 'node spine1 at=6 u=2 role=spine plane=1 +switch gbps=150');
  const m = parseLayout(text);
  eq(m.warnings, [], 'gbps= on a switch parses clean');
  const spine = m.resolve('SP1/spine1');
  eq([switchCapacity(spine), switchCapacity(m.resolve('SP1/spine2'))], [150, null], 'it is that switch’s alone');
  const racked = parseLayout('dc D\n  rack R gbps=400\n    node s');
  eq(racked.resolve('R/s').attrsEff.gbps, undefined, 'a rack’s gbps= is not inherited by what is in it');
  ok(/gbps=fast is not a number/.test(parseLayout('dc D\n  node t +switch gbps=fast').warnings[0] || ''), 'and a bad one is reported');

  const gen = generateFlows(m, { pattern: 'all', value: 50, unit: '%', reach: 'rack' });
  const c = contend(m, gen.flows, { split: 'hashed', seed: 1, toGbps: 1 });
  ok(c.contention.switches.get(spine) > 0, 'a switch of 150G with more offered holds flows back itself');
  const loads = switchLoads(m, c.loads, 1, c.contention);
  const rec = loads.get(spine);
  ok(Math.abs(rec.through - 150) < 1e-6 && rec.declared === 150 && Math.abs(rec.util - 1) < 1e-9 && rec.held > 0,
     'and is full: 150 through of the 150 it can forward');
  const tor = loads.get(m.resolve('R01/tora'));
  eq([tor.declared, tor.capacity, tor.ports], [null, 500, 11], 'a ToR with no gbps= of its own is set against its ports: 8 × 25G, the peer’s 100G and 2 × 100G up');
  ok(tor.util > 0 && tor.util < 1, 'and is part full');
  ok(!loads.has(m.resolve('R01/s1')), 'a server is not a switch');
  eq(switchLoads(m, routeTraffic(m, gen.flows, { split: 'hashed', seed: 1 }).loads, 1).get(spine).held, 0,
     'without contention, nothing is held back');
}

// ---------------------------------------------- servers make the load
// The generator reading a per-host metric: each server sends what it says.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const s1 = m.resolve('R01/s1');
  const amounts = (el) => (el.parent === s1.parent && el.name !== 'tora' && el.name !== 'torb' ? 10 : null);
  const g = generateFlows(m, { pattern: 'all', value: 200 }, { amounts });
  eq([g.senders, Math.round(g.offered * 1e6) / 1e6, g.noReading], [8, 160, 24], 'each host sends what its reading says, here at 200% of it, and the rest are counted');
  ok(/cannot be added to pps/.test(generateFlows(m, { pattern: 'all', value: 100 }, { amounts, base: { toGbps: null, unit: 'pps' } }).why),
     'read as Gb/s, it cannot ride on a metric in pps');
  eq(Math.round(generateFlows(m, { pattern: 'all', value: 200, per: 'peer' }, { amounts }).offered * 1e6) / 1e6, 160,
     'a reading is the host’s total: per peer does not multiply it');

  const raw = parseResults('!test egress unit=Gb/s\negress\tR01/s1\t30\n!test nic_util unit=%\nnic_util\tR01/s1\t40\n'
    + '!test temp unit=C\ntemp\tR01/s1\t40\n');
  const asLoad = (name) => readsAsLoad(bindOverlay(raw.get(name), m));
  eq([asLoad('egress') && asLoad('egress').percent, asLoad('nic_util') && asLoad('nic_util').percent, asLoad('temp')], [false, true, null],
     'a rate reads as Gb/s, a percentage as a share of the NICs, a temperature not at all');

  // Duplex totals: a rate that adds both directions, as iperf --bidir gives
  // it. Read whole, a server sends more than its NICs carry -- 77G of 50G --
  // which a measurement cannot, so it is counted as a suspect.
  const iperf = parseResults('!test iperf_total_mbps unit=Mb/s\niperf_total_mbps\tR01/s1\t77000\niperf_total_mbps\tR01/s2\t30000\n'
    + '!test iperf_bidir_mbps unit=Mb/s\niperf_bidir_mbps\tR01/s1\t77000\n'
    + '!test xfer_mbps unit=Mb/s duplex=yes\nxfer_mbps\tR01/s1\t77000\n'
    + '!test duplex_rate_mbps unit=Mb/s duplex=no\nduplex_rate_mbps\tR01/s1\t30000\n');
  const bound = (name) => bindOverlay(iperf.get(name), m);
  eq(['iperf_total_mbps', 'iperf_bidir_mbps', 'xfer_mbps', 'duplex_rate_mbps'].map((n) => bound(n).duplex), [false, true, true, false],
     'duplex is read from the name (bidir, duplex) or from duplex= on the !test line, which wins');
  const whole = hostsOf(bound('iperf_total_mbps'), m);
  eq([whole.duplex, whole.over.length, whole.over[0] && whole.over[0].el.name, Math.round(whole.over[0].gbps)], [false, 1, 'R01s1', 77],
     'read as sent, the 77G server reads past its 50G, and is counted');
  const halved = hostsOf(bound('iperf_total_mbps'), m, true);
  eq([halved.hosts.map((h) => h.value), halved.over.length], [[38500, 15000], 0], 'read as duplex, each is half, and none is past its cables');
  eq(hostsOf(bound('xfer_mbps'), m).hosts[0].value, 38500, 'duplex=yes halves it by itself');
  const asSent = readsAsLoad(bound('xfer_mbps'));
  eq([asSent.duplex, asSent.toGbps], [true, 0.0005], 'and the generator reads it at half: 38.5G of 77,000 Mb/s');
  eq(readsAsLoad(bound('xfer_mbps'), false).toGbps, 0.001, 'unless told it is not');
}

// ---------------------------------------------------------- packet sizes
// A packet rate becomes a bit rate once its packets have a size: mx export's
// header says them (run shape), and bytes= / reply_bytes= say them anywhere.
{
  const mxText = readFileSync(join(root, 'examples/mx/mx-results.tsv'), 'utf8');
  const parsed = parseResults(mxText, new Map(), [], 'mx-results.tsv');
  const get = (name) => [...parsed.values()].find((o) => o.name === name);
  const m = parseLayout(readFileSync(join(root, 'examples/mx/floor.dc'), 'utf8'));
  const peer = bindOverlay(get('mx_peer_pps'), m);
  eq([peer.bytes, peer.replyBytes], [256, 4096], 'the run shape in mx export’s header sizes its packet rates');
  eq(bindOverlay(get('mx_loss'), m).bytes, null, 'and nothing that is not in pps');
  // mx's own request rate on the wire: 80,000 requests of 256 bytes, framing
  // included, is 0.2061 Gb/s -- which is what packetGb makes of it.
  ok(Math.abs(80000 * packetGb(256) - 0.2061) < 1e-4, 'a packet is its payload and 66 bytes of framing on the wire');
  const own = parseResults('# run shape: 64 bytes out -> 512 bytes back\n!test p_pps unit=pps bytes=1000 reply_bytes=0\np_pps\tr01/tor\t5\n',
    new Map(), [], 'own.tsv');
  const p = bindOverlay([...own.values()][0], m);
  eq([p.bytes, p.replyBytes], [1000, 0], 'bytes= and reply_bytes= on the !test line win over the header');
}

// --------------------------------------------------------------- findings
// What went wrong, server by server: the files' drops, lockups, errors and
// verdicts beside the load's contention -- and whether the load explains a
// drop.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  const bind = (path) => [...parseResults(readFileSync(join(root, path), 'utf8')).values()].map((r) => bindOverlay(r, m));
  const health = bind('examples/dual-plane-health.tsv');
  const flows = bind('examples/dual-plane-flows.tsv');
  eq(health.map((o) => findingKind(o)), ['drops', 'lockups', 'errors', 'verdict'],
     'a metric’s kind is read from its name, from finding=, or from FAIL and WARN in its text');
  eq(findingKind(flows[0]), null, 'a flow metric is not a finding');
  const named = (text) => findingKind(bindOverlay([...parseResults(text).values()][0], m));
  eq([named('tcp_retrans_pct\tR01/s1\t2\n'), named('hung_tasks\tR01/s1\t1\n'), named('mce_count\tR01/s1\t1\n'),
    named('!test x_drops finding=no\nx_drops\tR01/s1\t1\n'), named('temp_c\tR01/s1\t60\n')],
     ['drops', 'lockups', 'errors', null, null], 'retransmits drop, hung tasks lock up, an MCE is an error; finding=no and a temperature are neither');

  // Without a load: only the files speak, and a drop is neither explained nor not.
  const alone = findingsOf(m, health, null);
  eq(alone.groups.map((g) => [g.kind, g.hosts.length, g.severity]),
     [['errors', 1, 'critical'], ['lockups', 2, 'critical'], ['verdict', 2, 'critical'], ['drops', 2, 'warn']],
     'the health file’s findings, grouped, a zero reading and an OK verdict left out');
  ok(alone.hosts.get(m.resolve('R02/s5')).every((f) => f.explained === undefined), 'with no load, a drop is not judged');

  // With the flows loaded and shared out: the incast target's drops are
  // explained, R03/s7's are not.
  const offered = flowsOf(flows[0], m).flows;
  const result = contend(m, offered, { split: 'even', toGbps: 1 });
  const found = findingsOf(m, [...health, ...flows], { result, loads: result.loads, toGbps: 1, unit: 'Gb/s' });
  const drop = (path) => found.hosts.get(m.resolve(path)).find((f) => f.kind === 'drops');
  eq([drop('R02/s5').explained, drop('R03/s7').explained], [true, false], 'a drop where the load is held back is explained; one with room is not');
  ok(/with room/.test(drop('R03/s7').text), 'and says so');
  const groupOf = (kind) => found.groups.find((g) => g.kind === kind);
  eq([groupOf('drops').explained, groupOf('drops').unexplained], [1, 1], 'the drops group counts each');
  eq(groupOf('contention').hosts.length, 9, 'the incast target and its eight senders are held back');
  ok(/receives 50Gb\/s of the 80Gb\/s offered to it by 8 senders \(incast\)/.test(
    found.hosts.get(m.resolve('R02/s5')).find((f) => f.kind === 'contention').text), 'the target says it is an incast');

  // Without contention, offering past a NIC is the finding instead.
  const plain = routeTraffic(m, offered, { split: 'even' });
  const over = findingsOf(m, [], { result: plain, loads: plain.loads, toGbps: 1, unit: 'Gb/s' });
  ok(/offered 160% of what its NIC carries/.test(over.hosts.get(m.resolve('R02/s5'))[0].text), 'without contention, a NIC offered past full');
}

// ------------------------------------------------------------- bus cables
// cables=bus: an element met along its length, as a register meets the bus
// running past it on a die -- each cable arriving square at the bus's facing
// edge, at the point nearest the device, and two buses joined edge to edge
// where they overlap. Anything else still leaves from a side into a lane.
{
  const text = ['dc D',
    '  chip C dir=y',
    '    regs R dir=x',
    '      node r1 +switch', '      node r2 +switch', '      node r3 +switch',
    '    node bus w=80 +switch cables=bus',
    '    node bus2 w=60 +switch cables=bus',
    '    node under +switch',
    'net n gbps=10',
    'link n name=bus name=r1|r2|r3|under|bus2',
  ].join('\n');
  const m = parseLayout(text);
  eq(m.warnings, [], 'cables=bus parses clean');
  ok(/cables=wide is not sides or bus/.test(parseLayout('node x cables=wide').warnings.join('\n')), 'any other cables= is reported');
  ok(parseLayout('chip C cables=bus\n  node x').resolve('x').attrs.cables === undefined, 'and is not inherited');
  layout(m.root);
  const r = new Renderer({ getContext: () => null }, { ...viewOf(m), curvedCables: true });
  r.camera.scale = 4;
  r.rebuildLinkCache(0);
  const routed = r.linkCache.nets.get('n');
  const box = (n) => m.resolve(n).box;
  const bus = box('bus');
  const toBus = (n) => routed.cables.find((c) => [c.a, c.b].includes(m.resolve(n)) && [c.a, c.b].includes(m.resolve('bus')));
  const curveOf = (cable) => piecesOf(cable, r.linkCache.ports, true).find((p) => p.pts).pts;
  for (const n of ['r1', 'r2', 'r3']) {
    const pts = curveOf(toBus(n));
    const dev = box(n);
    eq([pts[7], pts[6] >= bus.x && pts[6] <= bus.x + bus.w], [bus.y, true], `${n} above the bus meets its top edge, within its length`);
    ok(pts[6] > dev.x - 6 && pts[6] < dev.x + dev.w + 6, `${n}'s cable arrives beside ${n}, not at the bus's end  (${pts[6].toFixed(1)}, ${n} at ${dev.x}-${dev.x + dev.w})`);
    eq([pts[4], pts[5] < pts[7]], [pts[6], true], `and square to the bus: straight down onto it`);
  }
  const xs = ['r1', 'r2', 'r3'].map((n) => curveOf(toBus(n))[6]);
  ok(xs[0] < xs[1] && xs[1] < xs[2], 'three devices meet the bus at three points, in their order');
  const below = curveOf(toBus('under'));
  eq(below[7], bus.y + bus.h, 'a device below the bus meets its bottom edge');
  const join = curveOf(toBus('bus2'));
  const b2 = box('bus2');
  eq([join[1], join[7], join[0] === join[6]], [bus.y + bus.h, b2.y, true], 'two buses join edge to edge, straight across');
  ok(join[0] >= Math.max(bus.x, b2.x) && join[0] <= Math.min(bus.x + bus.w, b2.x + b2.w), 'where they overlap');
  // Found under the pointer by the same curve it is drawn with.
  const pts = curveOf(toBus('r2'));
  const mid = (k) => (pts[k] + 3 * pts[k + 2] + 3 * pts[k + 4] + pts[k + 6]) / 8;
  const toScreen = (x, y) => [(x - r.camera.x) * r.camera.scale, (y - r.camera.y) * r.camera.scale];
  const hit = r.pickCable(...toScreen(mid(0), mid(1)));
  ok(hit && hit.cables.some((c) => c.cable === toBus('r2')), 'the pointer on a cable to a bus finds it');
  // Without cables=bus, the same cables meet the bus at its side, into a lane.
  const plain = parseLayout(text.replace(' cables=bus', '').replace(' cables=bus', ''));
  layout(plain.root);
  const rp = new Renderer({ getContext: () => null }, { ...viewOf(plain), curvedCables: true });
  rp.camera.scale = 4;
  rp.rebuildLinkCache(0);
  const side = rp.linkCache.nets.get('n').cables.find((c) => [c.a, c.b].includes(plain.resolve('r1')));
  const sidePts = piecesOf(side, rp.linkCache.ports, true).find((p) => p.pts).pts;
  const pb = plain.resolve('bus').box;
  ok(sidePts[6] < pb.x || sidePts[6] > pb.x + pb.w, 'and without it, a cable still meets the bus beside it, as before');
}

// ------------------------------------------------------------ cable hover
// The cable under the pointer, found by the same pieces it is drawn with: a
// crossing by its curve, cables sharing a stub all at once, and inside a
// device only right on the line.
{
  const m = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
  layout(m.root);
  const r = new Renderer({ getContext: () => null }, { ...viewOf(m), curvedCables: true });
  r.camera.scale = 4;
  r.rebuildLinkCache(0);
  const toScreen = (x, y) => [(x - r.camera.x) * r.camera.scale, (y - r.camera.y) * r.camera.scale];
  const routed = r.linkCache.nets.get('data');
  const crossing = routed.cables.find((c) => !c.members && c.a.parent !== c.b.parent);
  const pieces = piecesOf(crossing, r.linkCache.ports, true);
  const curve = pieces.find((p) => p.pts);
  ok(!!curve, 'a crossing between racks is drawn as a curve');
  // Halfway along the curve, well away from every box.
  const mid = (k) => (curve.pts[k] + 3 * curve.pts[k + 2] + 3 * curve.pts[k + 4] + curve.pts[k + 6]) / 8;
  const hit = r.pickCable(...toScreen(mid(0), mid(1)));
  ok(hit && hit.cables.length === 1 && hit.cables[0].cable === crossing, 'the pointer on a crossing finds that cable');
  ok(distanceTo(curve, mid(0), mid(1)) < 1e-6, 'and is on the curve it is drawn with');
  ok(hit.cables[0].cable.link && hit.cables[0].cable.link.net === 'data', 'which knows the model’s cable it stands for');
  ok(r.pickCable(...toScreen(m.root.box.x - 100, m.root.box.y - 100)) === null, 'away from every cable, none is found');

  // A ToR's stub carries every cable of the net it has: all of them at once.
  const tor = m.resolve('DH1/A/R01/tor');
  const P = r.linkCache.ports(tor, 'data');
  const stub = r.pickCable(...toScreen((P.start + P.start + P.side * P.lane) / 2, P.y));
  ok(stub && stub.cables.length > 1 && stub.cables.every(({ cable }) => cable.a === tor || cable.b === tor),
     'on a ToR’s stub, every cable through it is under the pointer');

  // Inside a device the device wins, unless the pointer is right on a cable.
  const u05 = m.resolve('DH1/A/R01/u05');
  const Q = r.linkCache.ports(u05, 'data');
  const near = toScreen(Q.start - Q.side * 0.6, Q.y);
  ok(r.pickCable(...near, false) !== null && r.pickCable(...near, true) === null,
     'a pointer just inside a server’s box is the server’s, not its cable’s');

  // Spliced cables: a member's own stub is that member's cable.
  const s = parseLayout(['dc D', '  rack R u=10', '    node tor at=10 role=tor +switch', '    node u[1..4] role=server',
    'net data', 'link data role=server role=tor splice=4'].join('\n'));
  layout(s.root);
  const rs = new Renderer({ getContext: () => null }, { ...viewOf(s), curvedCables: true });
  rs.camera.scale = 4;
  rs.rebuildLinkCache(0);
  const splice = rs.linkCache.nets.get('data').cables.find((c) => c.members);
  ok(!!splice && splice.links.length === 4, 'a splice knows the four cables it gathers');
  const u2 = s.resolve('R/u2');
  const own = piecesOf(splice, rs.linkCache.ports, true).find((p) => p.member === u2);
  const at = [(own.x0 + own.x1) / 2, own.y0].map((v, i) => (v - (i ? rs.camera.y : rs.camera.x)) * rs.camera.scale);
  const member = rs.pickCable(...at);
  ok(member && member.cables[0].member === u2, 'on a member’s stub, the cable is that member’s own');
}

// ------------------------------------------------------------------ splices
// `splice=N` gathers every N consecutive matches of the first selector onto
// one cable to each element of the second: a breakout harness, four servers
// to one ToR port. The links stay what they were; each carries its splice.
{
  const floor = (opts = '') => `dc D
  room H
    row A
      rack R[1..2] u=42
        node tor at=42 role=tor
        node u[01..17] role=server
net data
net mgmt style=dashed
link data role=server role=tor scope=rack ${opts}
link mgmt role=server role=tor scope=rack
`;
  const plain = parseLayout(floor());
  const spliced = parseLayout(floor('splice=4'));
  eq(spliced.warnings, [], 'a splice parses clean');
  eq(spliced.links.length, plain.links.length, 'splicing changes no link: every server is still wired to its ToR');
  // 17 servers: four runs of four, and one left over -- a run of one is a
  // cable, not a splice.
  eq(spliced.splices.length, 8, 'four splices per rack of seventeen');
  ok(spliced.splices.every((sp) => sp.members.length === 4 && sp.links.length === 4 && sp.net === 'data'),
     'each gathering four cables of its own net');
  const r1 = spliced.splices.filter((sp) => sp.to.parent.id === 'R1');
  eq(r1.map((sp) => sp.members.map((x) => x.id).join(' ')),
     ['u01 u02 u03 u04', 'u05 u06 u07 u08', 'u09 u10 u11 u12', 'u13 u14 u15 u16'],
     'consecutive servers, from the bottom of the rack');
  ok(spliced.splices.every((sp) => sp.links.every((l) => l.splice === sp)), 'each link knows its splice');
  const u17 = spliced.resolve('R1/u17');
  ok(u17.links.every((l) => !l.splice), 'the one left over is cabled on its own');
  ok(spliced.links.filter((l) => l.net === 'mgmt').every((l) => !l.splice), 'and an unspliced net is untouched');

  // Consecutive means physically: the runs follow the U slots, not the order
  // the lines were written in.
  const shuffled = parseLayout(`dc D
  rack R u=42
    node tor at=42 role=tor
    node c at=3 role=server
    node a at=1 role=server
    node d at=4 role=server
    node b at=2 role=server
net data
link data role=server role=tor splice=2
`);
  eq(shuffled.splices.map((sp) => sp.members.map((x) => x.id).join(' ')), ['a b', 'c d'],
     'runs follow the U slots, not the declaration order');

  // A harness is cut for one rack: with a scope wider than the rack, runs
  // still never span two of them -- and a server wired to two ToRs gets a
  // harness to each.
  const wide = parseLayout(`dc D
  row A
    rack R[1..2] u=42
      node tor at=42 role=tor
      node u[1..6] role=server
net data
link data role=server role=tor scope=row splice=4
`);
  eq(wide.splices.length, 8, 'two racks x two runs x two ToRs');
  ok(wide.splices.every((sp) => sp.members.every((x) => x.parent === sp.members[0].parent)),
     'no run crosses from one rack into the next');
  eq(wide.splices.map((sp) => sp.members.length).sort(), [2, 2, 2, 2, 4, 4, 4, 4],
     'six servers make a run of four and a run of two');

  // splice= means something only for a star between two selectors; anywhere
  // else it would be silently dropped, which reads as a rule that worked.
  const misuse = (rule) => parseLayout(`dc D\n  rack R\n    node u[1..8] role=server\n    node tor role=tor\nnet data\n${rule}\n`);
  const meshed = misuse('link data role=server splice=4');
  ok(meshed.warnings.some((w) => /splice= .* needs two selectors and mode=star -- ignored/.test(w)),
     'one selector: splice= is reported and ignored');
  eq(meshed.splices.length, 0, 'and nothing is spliced');
  ok(misuse('link data role=server role=tor mode=pair splice=4').warnings.some((w) => /needs two selectors and mode=star/.test(w)),
     'a mode other than star: reported too');
  ok(misuse('link data role=server role=tor splice=1').warnings.some((w) => /splice=1 is outside 2\.\.1000 -- ignored/.test(w)),
     'a splice of one is no splice, and says so');
  ok(misuse('link data role=server role=tor splice=four').warnings.some((w) => /splice=four is not a number/.test(w)),
     'a splice that is not a number says so');
  eq(misuse('link data role=server role=tor splice=1').splices.length, 0, 'and splices nothing');

  // The inspector's view of it.
  const u05 = spliced.resolve('R1/u05');
  const mine = spliceSummary(u05).get('data');
  ok(mine && mine.size === 1 && [...mine][0].members.includes(u05), 'a member sees the splice it is in');
  const atTor = spliceSummary(spliced.resolve('R1/tor')).get('data');
  eq(atTor && atTor.size, 4, 'a ToR sees the four that arrive at it');
  eq(spliceSummary(spliced.resolve('R1')).get('data').size, 4, 'and so does its rack');

  // Drawn: a marker beside each run, the members' stubs ending at it, and one
  // cable from it to the ToR along a lane beyond it.
  layout(spliced.root);
  const cache = routeOf(spliced);
  const routed = cache.nets.get('data');
  eq(routed.markers.length, 8, 'one marker per splice');
  const run = r1[1];
  const ys = run.members.map((x) => x.box.y + x.box.h / 2);
  const right = Math.max(...run.members.map((x) => x.box.x + x.box.w));
  const left = Math.min(...run.members.map((x) => x.box.x));
  const marker = routed.markers.find((mk) => ys.every((y) => mk.entries.includes(y)));
  ok(marker, 'the marker for u05-u08 carries their four cables');
  if (marker) {
    ok(marker.x0 >= right || marker.x1 <= left, 'it sits beside the servers, not on them');
    ok(ys.every((y) => y > marker.y0 && y < marker.y1), 'spanning all four');
    eq(Math.round((marker.x1 - marker.x0) * 100) / 100, SPLICE_W, 'and is slim: a marker, not a device');
    const segs = segsOf(cache, 'data');
    ok(ys.every((y) => segs.some((sg) => sg.y0 === y && sg.y1 === y
       && Math.min(sg.x0, sg.x1) <= Math.min(marker.inner, marker.outer) + 1e-9
       && Math.max(sg.x0, sg.x1) >= Math.min(marker.inner, marker.outer) - 1e-9)),
       'each member’s stub runs to the marker');
    // (The second rack's harnesses sit at the same heights, so only the
    // segments leaving this marker count.)
    const out = segs.filter((sg) => sg.y0 === marker.exit && sg.y1 === marker.exit
      && (sg.x0 === marker.outer || sg.x1 === marker.outer));
    ok(out.length === 1 && out[0].w > 1, 'one heavier cable leaves it');
    const torPort = cache.ports(run.to, 'data');
    const busX = torPort.side > 0 ? right + torPort.lane : left - torPort.lane;
    ok(torPort.side > 0 ? busX > marker.x1 : busX < marker.x0, 'to a lane outside the markers');
    ok(segs.some((sg) => sg.x0 === busX && sg.x1 === busX
       && Math.min(sg.y0, sg.y1) <= run.to.box.y + run.to.box.h / 2), 'which runs up to the ToR');
  }
  eq(routed.cables.length, 10, 'eight spliced cables and the two left over');

  // "Only this element's cables" through a splice: the one member's cable,
  // its marker, and the ToR -- not the other three servers on the harness.
  const alone = routeOf(spliced, u05).nets.get('data');
  eq(alone.markers.length, 1, 'isolating a member keeps its splice');
  eq(alone.markers[0].entries.length, 1, 'with only its own cable going in');

  // Collapse the rack and the splices are inside it: nothing is left to
  // draw between the rack and itself.
  spliced.resolve('R1').collapsed = true;
  layout(spliced.root);
  eq(routeOf(spliced).nets.get('data').markers.length, 4, 'a collapsed rack draws none of its splices');
  spliced.resolve('R1').collapsed = false;

  // A harness to a ToR in another rack, with its servers' rack collapsed,
  // folds into that rack's one thicker cable.
  const eor = parseLayout(`dc D
  row A
    rack N u=42
      node eor at=42 role=tor
    rack R u=42
      node u[1..8] role=server
net data
link data role=server role=tor splice=4
`);
  eor.resolve('A/R').collapsed = true;
  layout(eor.root);
  const folded = routeOf(eor).nets.get('data');
  eq(folded.markers.length, 0, 'collapsed members draw no marker');
  eq(folded.cables.map((c) => c.count), [8], 'their eight cables merge into one, as unspliced ones do');
}

// examples/dual-plane.dc is a topology written out in prose at the top of
// the file. These pin the wiring to that prose, so a change to how rules
// expand cannot quietly turn the example into a different fabric.
{
  const m = parseLayout(readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8'));
  eq(m.warnings, [], 'dual-plane.dc parses clean');
  const perNet = {};
  for (const l of m.links) perNet[l.net] = (perNet[l.net] || 0) + 1;
  eq(perNet, { nica: 32, nicb: 32, peer: 4, fabric: 16, plane1: 48, plane2: 48 },
     'dual-plane: 32 servers per NIC, 4 TOR pairs, 4 TORs x 2 spines per pod, 2 x 6 x 4 per plane');
  eq(m.splices.length, 16, 'dual-plane: two harnesses per NIC per rack');
  const peers = (el) => el.links.map((l) => `${l.net}:${(l.a === el ? l.b : l.a).id}`).sort();
  const tora = m.resolve('P2/A/R03/tora');
  eq(peers(tora).filter((p) => !p.startsWith('nica:')), ['fabric:spine1', 'fabric:spine2', 'peer:torb'],
     'dual-plane: TOR a takes NIC a, its TOR b, and both of its pod\u2019s spines');
  ok(m.splices.every((sp) => sp.to.attrsEff.nic === (sp.net === 'nica' ? 'a' : 'b')),
     'dual-plane: NIC a harnesses end at TOR a, NIC b at TOR b');
  const spine1 = m.resolve('P1/S/SP1/spine1');
  const up = spine1.links.filter((l) => l.net === 'plane1').map((l) => (l.a === spine1 ? l.b : l.a));
  eq(up.length, 24, 'dual-plane: a spine 1 runs four cables to each of six superspines');
  ok(up.every((x) => x.attrsEff.plane === '1'), 'dual-plane: all of them in plane 1');
}

// ------------------------------------------------------------------ palette
ok(ramp('viridis', 0) !== ramp('viridis', 1), 'ramp varies');
eq(ramp('viridis', -5), ramp('viridis', 0), 'ramp clamps');
eq(categoricalColor('PASS'), categoricalColor('pass'), 'categorical case-insensitive');
ok(/^#|^rgb/.test(colorFor(temp, { numeric: true, value: 30 })), 'colorFor numeric');
ok(contrastInk('#ffffff') !== contrastInk('#000000'), 'contrast ink flips');

// -------------------------------------------------------------------- scale
{
  const t0 = Date.now();
  const mega = parseLayout(readFileSync(join(root, 'examples/mega.dc'), 'utf8'));
  const parseMs = Date.now() - t0;
  eq(mega.warnings, [], 'mega.dc parses clean');
  ok(mega.all.length > 500000, `mega scale (${mega.all.length} elements)`);
  ok(mega.links.length > 1000000, `mega links (${mega.links.length})`);
  ok([...mega.nets.values()].every((n) => !n.enabled),
     'past the auto-show ceiling, nets start unticked');
  const t1 = Date.now();
  layout(mega.root, () => true);
  const layoutMs = Date.now() - t1;
  ok(parseMs < 20000, `mega parse time ${parseMs}ms`);
  ok(layoutMs < 5000, `mega layout time ${layoutMs}ms`);
  console.log(`  mega: ${mega.all.length} elements, ${mega.links.length} links, parse ${parseMs}ms, layout ${layoutMs}ms`);

  // Colour by (DV-031) is worked out once per layout and choice, never per
  // frame: what that once costs on the biggest example, by each way of
  // grouping. A frame only looks a group up.
  const times = {};
  for (const key of ['kind', 'name', 'tag', 'role', 'model']) {
    const t = Date.now();
    const groups = groupColours(mega, key);
    times[key] = Date.now() - t;
    ok(groups.devices > 500000 && groups.ofEl.size === groups.devices, `colour by ${key} groups every mega device  (${groups.devices})`);
  }
  const worst = Math.max(...Object.values(times));
  ok(worst < 3000, `colour by on mega is worked out in under 3 s for any key  (${JSON.stringify(times)} ms)`);
  ok(worst < parseMs, `and in less time than parsing it takes  (${worst} ms against ${parseMs} ms)`);
  const role = groupColours(mega, 'role');
  eq(role.groups.map((g) => [g.label, g.count]), [['server', 486400], ['tor', 15360], ['fan-wall', 416], ['spine', 128], ['core', 8]],
     'mega by role: its five roles');

  // The scale test is the biggest thing in examples/, in elements and in
  // cables, the gallery included (DV-043).
  let biggest = { elements: [0, ''], cables: [0, ''] };
  for (const file of readdirSync(join(root, 'examples'), { recursive: true }).filter((f) => f.endsWith('.dc') && f !== 'mega.dc')) {
    const m = parseLayout(readFileSync(join(root, 'examples', file), 'utf8'));
    if (m.all.length > biggest.elements[0]) biggest.elements = [m.all.length, file];
    if (m.links.length > biggest.cables[0]) biggest.cables = [m.links.length, file];
  }
  ok(mega.all.length > biggest.elements[0], `mega.dc has more elements than any other example  (${mega.all.length}; next ${biggest.elements[1]}, ${biggest.elements[0]})`);
  ok(mega.links.length > biggest.cables[0], `and more cables  (${mega.links.length}; next ${biggest.cables[1]}, ${biggest.cables[0]})`);

  // Its halls are tile rooms: every rack and fan wall on its tiles, and the
  // plan view and Export plan draw the campus from above.
  const halls = tileRooms(mega);
  eq(halls.length, 17, 'mega.dc: sixteen halls and the meet-me room, each laid out at its floor tiles');
  const onFloor = mega.all.filter((el) => el.attrs.grid !== undefined).length;
  eq(halls.reduce((n, r) => n + r.tiles.racks.length + r.tiles.devices.length, 0), onFloor, `every rack and fan wall stands on its tiles  (${onFloor})`);
  const t2 = Date.now();
  layout(mega.root, () => true, { plan: true });
  const planMs = Date.now() - t2;
  ok(planMs < 5000, `mega.dc lays out from above in ${planMs} ms`);
  const t3 = Date.now();
  const megaPlan = floorPlan(mega, { date: '2026-12-09', file: 'mega.dc' });
  const megaSvg = toSVG(megaPlan);
  const drawMs = Date.now() - t3;
  ok(megaPlan.sheets.length > 0 && megaSvg.includes('</svg>'), `and Export plan draws it  (${megaPlan.sheets.length} sheet${megaPlan.sheets.length === 1 ? '' : 's'}, ${drawMs} ms)`);
  console.log(`  mega plan: layout ${planMs}ms, drawing ${drawMs}ms`);
  console.log(`  mega colour by: ${Object.entries(times).map(([k, v]) => `${k} ${v}ms`).join(', ')}`);

  // And a frame -- what a pan redraws -- costs no more with it on: drawn as
  // the page opens mega, its racks closed, fitted, with a canvas that draws
  // nothing so only the renderer's own work is timed.
  for (const el of mega.all) if (el.kind === 'rack') el.collapsed = true;
  layout(mega.root, () => true);
  const noop = () => {};
  const ctx = {
    fillRect: noop, strokeRect: noop, fillText: noop, measureText: () => ({ width: 1 }), save: noop, restore: noop, beginPath: noop,
    moveTo: noop, lineTo: noop, stroke: noop, rect: noop, clip: noop, translate: noop, rotate: noop, setLineDash: noop, fill: noop,
    fillStyle: '#000000', strokeStyle: '', globalAlpha: 1, font: '', textAlign: '', lineWidth: 1, shadowBlur: 0, shadowColor: '',
  };
  const b = mega.root.box;
  const frame = (colour) => {
    const r = new Renderer({ getContext: () => null }, { ...viewOf(mega), activeOverlays: [], dimUnmatched: false, showValues: true, colour });
    r.ctx = ctx;
    r.camera.scale = 1200 / b.w;
    r.view = { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
    r.stats = { drawn: 0 };
    r.dpr = 1;
    r.drawElement(mega.root);
    const t = performance.now();
    for (let i = 0; i < 10; i++) r.drawElement(mega.root);
    return [(performance.now() - t) / 10, r.stats.drawn / 11];
  };
  const [off, drawn] = frame(null);
  const [on] = frame(role);
  ok(on < off * 3 + 5, `a mega frame with colour by on costs no more than a few ms over one with it off  (${on.toFixed(1)} ms against ${off.toFixed(1)} ms, ${drawn} blocks drawn)`);
  console.log(`  mega frame: ${off.toFixed(1)} ms, with colour by ${on.toFixed(1)} ms (${drawn} blocks)`);
}

// ----------------------------------------------------------------- dcimport
// The fixtures under tests/fixtures/ are real output: the netmesh reports came
// from agents actually probing over loopback, and the header of each is the
// one that tool writes today. They are the contract this importer is written
// against, so a schema change upstream fails here rather than in a silently
// empty overlay.
const python = spawnSync('python3', ['--version'], { encoding: 'utf8' });
if (python.error) {
  skip('dcimport', 'no python3');
} else {
  const fixtures = join(root, 'tests/fixtures');
  const dcimport = (args) => {
    const run = spawnSync('python3', [join(root, 'tools/dcimport'), '-', ...args],
                          { encoding: 'utf8' });
    return { out: run.stdout || '', err: run.stderr || '', code: run.status };
  };
  const samplesOf = (text) => text.split('\n')
    .filter((l) => l && !l.startsWith('!test'));

  // netmesh: per-peer rows become one sample each, carrying their peer.
  const nm = dcimport(['--tidy', join(fixtures, 'netmesh-reports')]);
  eq(nm.code, 0, 'dcimport netmesh exits 0');
  ok(/^!test rtt_p50 .*higher=bad/m.test(nm.out), 'netmesh declares rtt_p50 metadata');
  ok(samplesOf(nm.out).every((l) => l.split('\t').length >= 3), 'netmesh samples are tab-separated');
  ok(nm.out.includes('peer=wr01r01u02'), 'netmesh keeps the peer it measured');
  ok(/^agent_cpu\t/m.test(nm.out), 'netmesh agent cpu comes from its dir=host row');

  // The edges of a run are not a mesh: c comes up one 5 s report after a and b
  // and goes down one before, and a's and b's probes to it then go unanswered
  // -- 100% loss on a network that lost nothing. Imported, those rows are left
  // out, as netmesh's own summary leaves them out; --whole-run keeps them.
  const edgeDir = mkdtempSync(join(tmpdir(), 'dcimport-edges-'));
  const head = readFileSync(join(fixtures, 'netmesh-reports/wr01r01u01.csv'), 'utf8').split('\n')[0];
  const span = { a: [1000, 1060], b: [1000, 1060], c: [1005, 1055] };
  for (const [host, [lo, hi]] of Object.entries(span)) {
    const rows = [head];
    for (let t = lo; t <= hi; t += 5) {
      for (const peer of Object.keys(span)) {
        if (peer === host) continue;
        const up = t > span[peer][0] && t <= span[peer][1];
        rows.push([t, host, 'tx', peer, 'udp', 64, 10, 50, up ? 50 : 0, up ? '0.000' : '100.000',
          40, 60, 58, 90, 120, 5, 9000, 'confirmed', '', '', '', ''].join(','));
      }
      rows.push([t, host, 'host', '*', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 12, '', '', ''].join(','));
    }
    writeFileSync(join(edgeDir, `${host}.csv`), `${rows.join('\n')}\n`);
  }
  const lossOf = (out) => samplesOf(out).filter((l) => l.startsWith('loss\t')).map((l) => Number(l.split('\t')[2]));
  const edged = dcimport(['--tidy', edgeDir, '--no-meta', '--whole-run']);
  ok(lossOf(edged.out).some((v) => v === 100), 'every row: the seconds c was not up read as 100% loss');
  const steady = dcimport(['--tidy', edgeDir, '--no-meta']);
  eq(steady.code, 0, 'dcimport exits 0 on a run with edges');
  ok(lossOf(steady.out).length > 0 && lossOf(steady.out).every((v) => v === 0), 'measured while every agent ran: no loss');
  ok(/^# dcimport measured while every agent was running; left out: the first 10s, while the agents started and the last 10s, while they stopped$/m.test(steady.out),
     `and the file says what was left out  (${steady.out.split('\n')[0]})`);
  ok(/left out: the first 10s/.test(steady.err), 'as does the summary');
  rmSync(edgeDir, { recursive: true, force: true });

  // --reduce collapses each host's peers to one median sample per metric.
  const full = dcimport(['--tidy', join(fixtures, 'netmesh-reports'), '--no-meta']);
  const cut = dcimport(['--tidy', join(fixtures, 'netmesh-reports'), '--no-meta', '--reduce']);
  ok(samplesOf(cut.out).length < samplesOf(full.out).length, '--reduce emits fewer samples');
  eq(samplesOf(cut.out).filter((l) => l.startsWith('rtt_p50\twr01r01u01\t')).length, 1,
     '--reduce leaves one sample per host per metric');
  ok(!cut.out.includes('peer='), '--reduce drops the per-peer provenance it collapsed');

  // iperf_orchestrator writes this format itself (`export-overlay`), so there
  // is no importer for it either: it knows the whole run, so it can score a
  // direction against the run's median, compare a pair's two directions, and
  // say how much of a host's mesh measured at all. Kept here as the contract
  // that export is written against.
  const native = readFileSync(join(fixtures, 'iperf-overlay.tsv'), 'utf8');
  const nativeOverlays = parseResults(native);
  eq([...nativeOverlays.keys()], [
    'iperf_mbps_out', 'iperf_mbps_in', 'iperf_mbps_duplex', 'iperf_gbytes',
    'iperf_rel_median', 'iperf_asymmetry', 'iperf_state', 'iperf_status',
    'iperf_fail_kind', 'iperf_ok_pct', 'iperf_peers', 'iperf_coverage',
    'iperf_tests', 'iperf_cpu_peak', 'iperf_cpu_mean', 'iperf_cpu_softirq',
    'iperf_cpu_sys', 'iperf_cpu_user', 'iperf_cpu_idle_floor',
    'iperf_bind_iface',
  ], 'export-overlay declares its overlays in reading order');

  // A host in the run's server list that produced no row at all. Without a
  // sample it would render exactly like a host that was never part of the
  // test, so the roll call says NO-DATA and it gets 0% success. The roll
  // call is its own per-host overlay, the way `mx export` keeps mx_state
  // apart from its per-peer overlays, so the two never reduce together.
  const roll = nativeOverlays.get('iperf_state');
  eq(roll.samples.filter((smp) => smp.value === 'NO-DATA').map((smp) => smp.target),
     ['wr01r02u02'], 'the host that never reported says so');
  ok(roll.samples.some((smp) => smp.value === 'TESTED'), 'and the ones that ran say that');
  ok(!nativeOverlays.get('iperf_status').samples.some((smp) => smp.value === 'NO-DATA'),
     'the per-direction verdict overlay carries no per-host value');

  // Coverage against the peers a host was planned to reach, the readable
  // form of a raw peer count (mx_coverage does the same for a layered run).
  const cov = nativeOverlays.get('iperf_coverage').samples
    .find((smp) => smp.target === 'wr01r01u01');
  eq([cov.value, cov.meta.of], [66.67, '3'], 'two of three planned peers reached');
  ok(!nativeOverlays.get('iperf_mbps_out').samples.some((smp) => smp.target === 'wr01r02u02'),
     'and no throughput is invented for it');

  // Bytes add over time where rates do not, so this total is exact in every
  // mode: 1.25 + 1.1 + 1.0 + 0.9 GB across wr01r01u01's four flows.
  const bytes = nativeOverlays.get('iperf_gbytes').samples
    .find((smp) => smp.target === 'wr01r01u01');
  eq(bytes.value, 4.25, 'total data carried per host');

  // Verdict overlays are categorical, and the failure kind is its own
  // overlay so a floor can be coloured by *why* rather than by pass/fail.
  const kinds = nativeOverlays.get('iperf_fail_kind');
  eq(kinds.samples.map((smp) => smp.value), ['NO_SUMMARY'],
     'only the failures, valued by their status');
  ok(nativeOverlays.get('iperf_status').samples.some(
       (smp) => smp.meta && smp.meta.log && smp.meta.err),
     'a failed direction carries its error text and the log to open');

  // Metadata is the difference between a readable first render and a puzzle,
  // so it has to survive the parser intact.
  const relMeta = nativeOverlays.get('iperf_rel_median').meta;
  eq(relMeta.label, 'Throughput vs run median', 'multi-word label survives');
  // Median, not min: on a mesh every host's worst direction is the one to
  // the sick host, so a min aggregation reddens the whole floor and hides
  // the host that is actually slow.
  eq([relMeta.palette, relMeta.min, relMeta.max, relMeta.agg],
     ['rdbu', '0', '200', 'median'], 'relative throughput diverges around 100%');
  eq(nativeOverlays.get('iperf_cpu_peak').meta.max, '100',
     'percentages state their real scale rather than auto-fitting');

  // The direction that produced no number is a FAIL verdict, not a zero.
  ok(/^iperf_status\twr01r01u02\tFAIL\t.*status=NO_SUMMARY/m.test(native),
     'an unmeasured direction is exported as a verdict');
  for (const name of ['iperf_mbps_out', 'iperf_mbps_in', 'iperf_mbps_duplex']) {
    ok(!nativeOverlays.get(name).samples.some((smp) => smp.value === 0),
       `${name} invents no zero for an unmeasured direction`);
  }

  // That export and dcimport's output can be loaded side by side: they name
  // their overlays distinctly, so the two never overwrite each other.
  const mixed = parseResults(native + nm.out);
  ok(mixed.has('iperf_mbps_out') && mixed.has('rtt_p50'),
     'export-overlay and dcimport overlays coexist in one results file');

  // A field separated by a comma is as split as one separated by a space, so
  // a host named "a,b" wrote a line reading back as target "a" with the text
  // value "b" -- the whitespace half of the rule was enforced, the comma half
  // was not. A peer's name is data from someone else's report rather than
  // something typed here, so that one is quoted through instead of refused.
  {
    const header = readFileSync(join(fixtures, 'netmesh-reports/wr01r01u01.csv'), 'utf8')
      .split('\n')[0];
    const dir = mkdtempSync(join(tmpdir(), 'dcimport-'));
    const report = (host, peer) => {
      writeFileSync(join(dir, 'x.csv'), `${header}\n1787941142,${host},tx,${peer},udp,64,50,`
        + '101,100,0.990,72,261,256,384,381,59,9000,confirmed,,,,\n');
      return dcimport(['--tidy', dir]);
    };

    const commaHost = report('"a,b"', 'wr01r01u02');
    ok(commaHost.code !== 0 && commaHost.err.includes('comma'),
       'a host name carrying a comma is refused, as a space already was');

    for (const [label, peer] of [['a space', '"peer two"'], ['a comma', '"a,b"']]) {
      const run = report('goodhost', peer);
      eq(run.code, 0, `a peer carrying ${label} still imports`);
      const back = parseResults(run.out, new Map(), [], 'imported.tsv');
      const sample = [...back.values()][0].samples[0];
      eq(sample.target, 'goodhost', `and the target survives it (${label})`);
      eq(sample.value, 256, `so does the value (${label})`);
      eq(sample.meta.peer, peer.replace(/"/g, ''), `and the peer's own name (${label})`);
    }
    const clean = [];
    parseResults(report('goodhost', '"peer two"').out, new Map(), clean, 'imported.tsv');
    eq(clean, [], 'the quoted line reads back without a word of complaint');
    rmSync(dir, { recursive: true, force: true });
  }

  // A file that is not a netmesh report fails loudly -- and the mx and iperf
  // reports this tool deliberately no longer reads say where they belong.
  const wrong = dcimport(['--tidy', join(root, 'examples/small-results.tsv')]);
  ok(wrong.code !== 0 && wrong.err.includes('not a netmesh report'),
     'unknown report header is rejected');

  // End to end: importer output -> parseResults -> bound against a real
  // layout, with every target resolving to an element.
  const flat = parseLayout(readFileSync(join(root, 'examples/hostnames.dc'), 'utf8'));
  const imported = parseResults(nm.out);
  const rtt = bindOverlay(imported.get('rtt_p50'), flat);
  eq(rtt.unresolved, [], 'every imported netmesh target resolves in the layout');
  eq(rtt.unit, 'us', 'metadata survives the round trip');
  ok(rtt.numeric && rtt.sampleCount > 0, 'imported overlay binds numerically');
  const host = flat.resolve('wr01r01u01');
  ok(overlayValue(rtt, host).value > 0, 'imported value lands on its element');
  ok(overlayValue(rtt, host.parent).samples >= overlayValue(rtt, host).samples,
     'rack aggregates the raw samples beneath it');

  const status = bindOverlay(nativeOverlays.get('iperf_status'), flat);
  eq(status.unresolved, [], 'every export-overlay target resolves in the layout');
  ok(!status.numeric, 'iperf_status is a verdict overlay');
  eq(overlayValue(status, flat.resolve('wr01r01u02')).value, 'FAIL',
     'a host with one failed direction reads FAIL');

  // The derived overlays land on elements and aggregate the way their
  // metadata says they should: half of wr01r01u02's mesh failed, and its
  // rack must carry that number upward rather than the healthier host's.
  // Coverage is the worse of a host's two sides: wr01r01u02 received both
  // directions aimed at it but only one of the two it sent got through.
  const okPct = bindOverlay(nativeOverlays.get('iperf_ok_pct'), flat);
  eq(okPct.agg, 'min', 'coverage aggregates to the worst host');
  eq(overlayValue(okPct, flat.resolve('wr01r01u02')).value, 50,
     'a host that failed half of what it sent reads 50%');
  const rack = flat.resolve('wr01r01u02').parent;
  ok(overlayValue(okPct, rack).value < 100,
     'and its rack carries that downward, not the healthy host average');

  // A verdict overlay reduces to the worst thing beneath it, and a host that
  // never answered has to count as one of the worst: otherwise collapsing the
  // rack it sits in hides it again, which is what exporting NO-DATA was for.
  const rollUp = parseResults(
    'st\twr01r01u01\tTESTED\nst\twr01r01u02\tTESTED\nst\twr01r01u03\tNO-DATA\n');
  const rollBound = bindOverlay(rollUp.get('st'), flat);
  eq(overlayValue(rollBound, flat.resolve('wr01r01u03').parent).value, 'NO-DATA',
     'one silent host is still visible with its rack collapsed');

  const asym = bindOverlay(nativeOverlays.get('iperf_asymmetry'), flat);
  eq(asym.agg, 'max', 'asymmetry aggregates to the worst pair');
  eq(overlayValue(asym, flat.resolve('wr01r01u01')).value, 12,
     '1000 vs 880 Mb/s on one pair is 12% apart');

  // Duplex load is what a host carried at once: the fixture's flows share a
  // test window, so wr01r01u01's 1000 + 800 out and 880 + 720 in add up.
  const duplex = bindOverlay(nativeOverlays.get('iperf_mbps_duplex'), flat);
  eq(overlayValue(duplex, flat.resolve('wr01r01u01')).value, 3400,
     'concurrent flows add into one duplex figure');
  const rackLoad = overlayValue(duplex, flat.resolve('wr01r01u01').parent);
  ok(rackLoad.value > 0, 'and a rack sums the hosts beneath it');
}

// ----------------------------------------------------------------- dclinks
// The viewer's side of `dcfabric links` (DV-010): which element each name
// is, and the check that the .dc written is the old one plus exactly the
// cables added. The check is the safety net under everything dcfabric
// writes, so it is tested here on its own, with what it must refuse.
{
  eq([unsafePath('hall/r1/leaf1'), unsafePath('d/r/a b'), unsafePath('d/sw?1'), unsafePath('d/sw*1'), unsafePath('a,b'), unsafePath('a|b'), unsafePath('p#2')],
     [null, 'a space', 'a "?"', 'a "*"', 'a comma', 'a "|"', null], 'a path= selector cannot carry a space, a wildcard, a comma or a "|"');
  const text = 'dc d\n  rack r1\n    node tor +switch\n    node a name=Alpha\n  rack r2\n    node tor +switch\n    node b\nlink data a b\n';
  const res = resolveNames({ text, net: 'data', names: ['alpha', 'TOR', 'r2/b', 'r1', 'nope'], pairs: [['alpha', 'r2/b'], ['alpha', 'TOR']] });
  eq([res.names.alpha.path, res.names['r2/b'].path, res.names.r1.children, res.names.nope.found], ['d/r1/a', 'd/r2/b', 2, false],
     'resolve: by name=, by a tail, a container, and not there');
  eq([res.names.TOR.count, res.names.TOR.some], [2, ['d/r1/tor', 'd/r2/tor']], 'an ambiguous name, with the elements it could be');
  eq(res.existing, [['alpha', 'r2/b', 1]], 'the cables already there between two named devices');
  eq(res.nets, { data: { line: null, gbps: null } }, 'and the nets, a net with no net line having no line');
  eq(resolveNames({ text: '# nothing\n', names: ['a'] }).elements, 0, 'no elements: said, not guessed at');

  const base = 'dc d\n  rack r\n    node a\n    node b\n    node c\nnet data gbps=10\n';
  const check = (after, added) => checkAdded({ before: base, after, net: 'data', added });
  eq(check(`${base}link data path=d/r/a path=d/r/b count=2\n`, [['d/r/a', 'd/r/b', 2, null]]).problem, null, 'check: exactly the cables meant is fine');
  ok(/3 cables were meant .* and it has 2/.test(check(`${base}link data path=d/r/a path=d/r/b count=2\n`, [['d/r/a', 'd/r/b', 3, null]]).problem),
     'one cable short is refused');
  ok(/cable 1/.test(check(`${base}link data path=d/r/a path=d/r/c\n`, [['d/r/a', 'd/r/b', 1, null]]).problem || ''),
     'a cable to the wrong device is refused');
  ok(/cable/.test(check(`${base}link data d/r/a r\n`, [['d/r/a', 'd/r/b', 1, null]]).problem || ''),
     'a bare selector that wires the rack as well is refused');
  ok(/new warning/.test(check(`${base}link data path=d/r/a path=d/r/b\nlink data nothing-here d/r/c\n`, [['d/r/a', 'd/r/b', 1, null]]).problem || ''),
     'a new warning is refused');
  ok(/5 elements became 6/.test(check(`${base.replace('    node c\n', '    node c\n    node z\n')}link data path=d/r/a path=d/r/b\n`, [['d/r/a', 'd/r/b', 1, null]]).problem || ''),
     'an element more is refused');
  ok(/net data is drawn differently/.test(check(`${base}net data gbps=20\nlink data path=d/r/a path=d/r/b\n`, [['d/r/a', 'd/r/b', 1, null]]).problem || ''),
     'a second net line, which silently replaces the first one\'s settings, is refused');
  ok(/became/.test(check(`${base}link data path=d/r/a path=d/r/b gbps=5\n`, [['d/r/a', 'd/r/b', 1, null]]).problem || ''),
     'a cable carrying other than what was meant is refused');
  const tight = 'dc d\n  rack r\n    node a ports=1x100\n    node b\n    node c\n';
  const ports = checkAdded({ before: tight, after: `${tight}link data path=d/r/a path=d/r/b\nlink data path=d/r/a path=d/r/c\n`, net: 'data',
    added: [['d/r/a', 'd/r/b', 1, null], ['d/r/a', 'd/r/c', 1, null]] });
  eq([ports.problem, ports.ports.length], [null, 1], 'a ports= overflow is not refused, and is handed back to be said');

  // A rule of two exact path= selectors is looked up rather than tested
  // against every element. It has to wire exactly what testing every
  // element does (`scan`), and what `path=X,path=X`, which selects the same,
  // wires when every element is tested.
  const floor = 'dc d\n  row w\n    rack r[1..3]\n      node u[1..3]\n  rack R1\n    node u1\n  rack r1 scope=x\n';
  const rules = [
    'link a path=d/w/r1/u1 path=d/w/r2/u2', 'link a path=D/W/R3/U3 path=d/w/r1/u1 count=2', 'link a path=d/R1/u1 path=d/w/r1/u2',
    'link a path=d/w/r1/u1 path=d/nowhere', 'link a path=d/w/r2/u1', 'link a path=d/w/r1/u3 path=d/w/r2/u3 scope=row',
    'link a path=d/w/r1/u3 path=d/w/r2/u3 scope=rack', 'link a path=d/w/r1 path=d/w/r2/u1 mode=chain', 'link a path=d/w/r1/u1 path=d/w/r1/u1',
    'link a path=d/r1 path=d/w/r3/u3',
  ];
  const wire = (text, opts) => { const m = parseLayout(text, opts); return [m.links.map((l) => `${l.net} ${l.a.path} ${l.b.path}`), m.warnings.map((w) => w.replace(/"[^"]*"/g, '"…"'))]; };
  const slow = rules.map((r) => r.replace(/path=(\S+)/g, 'path=$1,path=$1'));
  eq(wire(`${floor}${rules.join('\n')}\n`), wire(`${floor}${slow.join('\n')}\n`, { scan: true }),
     'a rule of exact paths, looked up, wires what testing every element wires: case, two of a path, none, scope, a container');
  eq(wire(`${floor}${rules.join('\n')}\n`), wire(`${floor}${rules.join('\n')}\n`, { scan: true }),
     'and the same rules, every element tested');
}

// ----------------------------------------------------------- selector lookup
// DV-014: a floor wired one link line per cable took minutes to load when its
// ends were anything but an exact path=, because every line tested both its
// selectors against every element: 35,000 lines on 12,611 elements, close to
// two minutes. Rules are now wired from an index (selectorIndex), and a
// selector the index cannot narrow is tested against every element once, not
// once per line. The compiled selector still decides, so a rule has to wire
// exactly what testing every element for it wires: parseLayout's `scan`.
// Every case here is compared with that -- the cables, in order, with their
// speeds and splices, and every warning.
{
  const wiring = (text, opts) => {
    const m = parseLayout(text, opts);
    return {
      links: m.links.map((l) => `${l.net} ${l.a.path} ${l.b.path} ${l.gbps} ${l.weight}`
        + `${l.splice ? ` splice to ${l.splice.to.path} of ${l.splice.members.length}` : ''}`),
      warnings: m.warnings,
      splices: m.splices.length,
    };
  };
  const same = (text, name) => {
    const fast = wiring(text);
    eq(fast, wiring(text, { scan: true }), name);
    return fast;
  };

  // Every example floor plan, as shipped.
  const examples = readdirSync(join(root, 'examples'), { recursive: true }).filter((f) => f.endsWith('.dc')).sort();
  ok(examples.length >= 10, `the examples are found (${examples.length})`);
  for (const file of examples) same(readFileSync(join(root, 'examples', file), 'utf8'), `looked up, ${file} wires what testing every element wires`);

  // Every form a selector takes, on a floor built to trip a lookup: two racks
  // whose names differ only in case and a third that repeats one (renamed
  // R01#2 and keeping its id), inherited attributes, names in Greek and German,
  // a Kelvin sign that lower-cases to k but is not k to a regular expression,
  // and a dotted capital I that lower-cases to two characters.
  const floor = [
    'net a gbps=10', 'net b',
    'dc d',
    '  hall H1 name="Hall One" region=EU +prod',
    '    row A',
    '      rack R01 u=10',
    '        node u01 role=server name=web01 +gpu',
    '        node u02 role=server name=WEB02',
    '        node tor role=tor +switch name=TorA',
    '      rack r01 u=10',
    '        node u01 role=server name=Straße',
    '        node u02 role=server name=ΣΊΣΥΦΟΣ',
    '        node u03 role=server name=\u212a-one',
    '        node u04 role=server name=\u0130stanbul +gpu',
    '        node tor role=tor +switch',
    '      rack R01 u=10',
    '        node u01 role=server',
    '    row B',
    '      rack B1 u=10 constructor=x',
    '        node u[01..04] role=server name=b{id}',
    '        node tor role=tor +switch',
    '  hall H2',
    '    row A',
    '      rack R01 u=10',
    '        node u01 role=server +gpu',
    '        node u02 role=server',
    '',
  ].join('\n').replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  // Ranges in selectors (DV-015) on the same floor. The index must not take a
  // range for an exact value, nor split a selector at a comma or bar inside
  // its brackets: each of these wires cables, and wires what testing every
  // element wires.
  const RANGE_RULES = [
    'link a id=u[01..02] id=tor scope=rack', 'link a path=d/H1/A/R01/u[01..02] path=d/H1/A/R01/tor',
    'link a path=d/H1/A/r01/u[01..04] path=d/H1/A/r01/tor', 'link a u[01..03] tor scope=rack',
    'link a id=u[01,03] id=tor scope=rack', 'link a id=u[01..02,04] tor scope=rack', 'link a name=[web01|WEB02] name=TorA',
    'link a name=bu[01..04] role=tor scope=rack', 'link a R[01..01],role=server tor scope=rack', 'link a id=u[01..02]|name=TorA kind=rack',
    'link a id=u[01..04],name=b* role=tor scope=rack', 'link a d/H1/A/R01/u[01..02] TorA', 'link b kind=node,id=u[02..04] role=tor scope=row',
  ];
  // And these wire nothing, the same both ways: a bracket never closed is
  // only a character, and one that does not expand matches only as written.
  const RANGE_NONE = ['link a name=web[01 tor', 'link a id=u[x..1] tor', 'link a id=u[01..02 tor'];
  const rules = [
    // Looked up: exact path=, name=, id=, kind=, key=value, bare tokens.
    'link a path=d/H1/A/R01/u01 path=d/H1/A/R01/tor', 'link a PATH=D/h1/a/r01/U02 path=d/h1/a/r01/tor',
    'link a name=web01 name=toRa', 'link a id=u01 id=tor', 'link a web01 TorA', 'link a d/H1/A/R01/u01 tor scope=rack',
    'link a R01 tor', 'link b R01 tor scope=rack', 'link a H1 H2', 'link a A tor scope=row', 'link a kind=node,role=server kind=rack',
    'link a region=eu role=tor', 'link a REGION=Eu,role=server role=tor scope=row', 'link b constructor=x tor',
    'link b __proto__=x tor', 'link b tostring=x tor', 'link a straße σίσυφος', 'link a STRASSE tor', 'link a name=σίσυφος name=TORA',
    'link a k-one tor', 'link a name=k-one tor', 'link a istanbul tor', 'link a name=i\\u0307stanbul tor', 'link a \u212a-one tor',
    'link a name=web01,name=WEB01 tor', 'link a !!name=web01 tor', 'link a name=web01|name=web02|R01#2 tor',
    'link a name=b* role=tor scope=rack', 'link a d/H2 d/H1/A/R01/tor', 'link a =web01 tor', 'link a name= tor', 'link a id=u0 tor',
    // Not looked up: wildcards, tags, negations, a selector of nothing.
    'link a +gpu +switch', 'link a ^gpu tor', 'link a !kind=node tor scope=rack', 'link a tag=GPU tor',
    'link a name=web01|+gpu tor', 'link a d/H1/A/R01/u0? tor', 'link a , tor', 'link a | tor', 'link a name=nothere tor',
    'link a +nothere tor', 'link a role=server,!name=web01 tor scope=row', 'link a u* tor scope=rack',
    // Not looked up either: ranges (DV-015), which match what they make, with
    // commas and bars inside the brackets that belong to the range.
    ...RANGE_RULES,
    // Modes, splices, counts and caps.
    'link b role=server mode=mesh scope=rack', 'link b role=server mode=chain scope=row', 'link b role=server mode=ring',
    'link b role=server mode=pair', 'link b role=server role=tor mode=pair scope=hall', 'link b role=server role=tor splice=2 scope=rack',
    'link b role=server role=tor count=3 gbps=25 weight=2', 'link b role=server role=tor cap=3', 'link b name=web01|name=WEB02|Straße mode=mesh',
    'link b role=server role=tor scope=rw',
  ].map((r) => r.replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))));
  const all = same(`${floor}${rules.join('\n')}\n`, 'every form of selector, looked up, wires what testing every element wires');
  ok(all.links.length > 200 && all.warnings.length > 5, `and the case has cables and warnings to compare (${all.links.length}, ${all.warnings.length})`);
  for (const rule of rules) same(`${floor}${rule}\n${rule}\n`, `looked up as tested, twice over: ${rule}`);
  for (const rule of RANGE_RULES) {
    ok(same(`${floor}${rule}\n`, `a range, looked up as tested: ${rule}`).links.length > 0, `and it wires cables: ${rule}`);
  }
  for (const rule of RANGE_NONE) eq(same(`${floor}${rule}\n`, `looked up as tested: ${rule}`).links.length, 0, `and wires nothing: ${rule}`);
  // The end that is not TorA: a cable keeps its ends in floor-plan order.
  const picks = (selector) => parseLayout(`${floor}link a ${selector} name=TorA\n`).links
    .map((l) => (l.a.name === 'TorA' ? l.b : l.a).path);
  eq(picks('STRASSE'), [], 'a bare STRASSE is not Straße: the expression compares letter by letter');
  eq(picks('σίσυφος'), ['d/H1/A/r01/u02'], 'but σίσυφος finds ΣΊΣΥΦΟΣ, final sigma and all');
  eq([picks('k-one'), picks('name=k-one')], [[], ['d/H1/A/r01/u03']],
     'the Kelvin sign is k to name=, which lower-cases, and not to a bare token');
  eq([picks('istanbul'), picks('name=i\u0307stanbul')], [[], ['d/H1/A/r01/u04']],
     'a dotted capital I is not i to a bare token, and is i and a dot to name=');

  // The lookup may hand over more than a selector picks, never less: for a bare
  // token, an ASCII code unit has to match only ASCII ones, as tokenKey assumes.
  let crossed = 0;
  for (let u = 128; u < 0x10000; u++) if (/^[\x00-\x7f]$/i.test(String.fromCharCode(u))) crossed++;
  eq(crossed, 0, 'no code unit above 127 matches an ASCII one without case, so tokenKey may fold them all to one key');
  let wrong = 0;
  for (let a = 0; a < 128; a++) {
    const re = new RegExp(`^\\x${a.toString(16).padStart(2, '0')}$`, 'i');
    for (let b = 0; b < 128; b++) {
      if (re.test(String.fromCharCode(b)) !== (tokenKey(String.fromCharCode(a)) === tokenKey(String.fromCharCode(b)))) wrong++;
    }
  }
  eq(wrong, 0, 'and two ASCII units match without case exactly when tokenKey gives them one key');

  // The generated floor in every form of line, small enough to test every element.
  for (const form of [...Object.keys(FORMS), 'mixed']) {
    const text = wiredLayout({ rows: 2, racks: 3, servers: 4, lines: 300, form });
    const got = same(text, `a floor wired one line per cable, written ${form}: looked up as tested`);
    eq([got.links.length, got.warnings.length], [300, 0], `every one of its 300 lines is a cable (${form})`);
  }

  // A selector the index cannot narrow is tested against every element once,
  // however many lines name it; one it can is never tested against them all.
  const stats = (lines) => parseLayout(wiredFloor({ rows: 2, racks: 3, servers: 4 }) + lines.join('\n')).linkStats;
  eq(stats(Array(500).fill('link data +server name=leaf-r01-k01')).scans, 1, 'a tag on 500 lines is tested once');
  eq(stats(['link data srv-r01-k01-s0* leaf-r01-k01', 'link data srv-r01-k02-s0* leaf-r01-k01']).scans, 2, 'two wildcards, two tests');
  eq(stats(wiredLines({ rows: 2, racks: 3, servers: 4, lines: 300, form: 'mixed' }).trim().split('\n')).scans, 0,
     'every exact form is looked up: none is tested against every element');

  // The owner's file: 2.5 MB, 46,000 lines, every form in turn, on 12,611
  // elements. Testing every element took 109 s to parse it; looked up,
  // about a second. The ceiling is far above that, for CI.
  const big = wiredLayout({ lines: 46000, form: 'mixed' });
  const t0 = Date.now();
  const wired = parseLayout(big);
  const ms = Date.now() - t0;
  ok(big.length > 2400000, `the generated file is the size of the owner's (${big.length} bytes)`);
  eq([wired.all.length, wired.links.length, wired.warnings.length], [12611, 46000, 0], 'it has every element and every cable');
  ok(ms < 15000, `a 2.5 MB floor wired one line per cable parses in ${ms}ms (ceiling 15 s; minutes before DV-014)`);
  // A wildcard on every line cannot be looked up, but its expression is
  // built once per selector now, not once per element tested: 500 such lines
  // took 7 s and take under one.
  const globbed = wiredLayout({ lines: 500, form: 'name' }).replace(/^(link data name=\S+) (name=\S+)$/gm, '$1* $2*');
  const t1 = Date.now();
  const g = parseLayout(globbed);
  const globMs = Date.now() - t1;
  eq([g.links.length, g.warnings.length], [500, 0], 'a wildcard on every line still wires every cable');
  ok(globMs < 5000, `500 wildcard lines parse in ${globMs}ms (ceiling 5 s; 7 s before DV-014)`);
  console.log(`  wired: ${big.length.toLocaleString()} bytes, ${wired.links.length} links, parse ${ms}ms; 500 wildcard lines ${globMs}ms`);

  // A load that was slow for this reason says so afterwards, and what to write instead.
  eq(slowLinksNotice('f.dc', { rules: 9, scans: 0, ms: 9000 }, 250000), null, 'slow, but nothing tested against every element: not this note');
  eq(slowLinksNotice('f.dc', { rules: 9, scans: 9, ms: SLOW_LINKS_MS - 1 }, 250000), null, 'quick enough: nothing to say');
  eq(slowLinksNotice('f.dc', { rules: 9, scans: 2, ms: 3000 }, 1000), null, 'two tests of a small floor did not make it slow');
  const slowNote = slowLinksNotice('f.dc', { rules: 9000, scans: 9000, ms: 14200 }, 12611);
  eq([slowNote.level, slowNote.text], ['note', 'f.dc: wiring the cables took 14 s, testing 9,000 link ends against every one of the 12,611 elements'],
     'a slow one says how long, and why');
  ok(slowNote.lines.some((l) => /wildcard/.test(l)) && slowNote.lines.some((l) => /path=, name=, id=/.test(l)),
     'and what is slow to write, and what is quick');
  eq(slowLinksNotice('', { rules: 1, scans: 1000, ms: 2500 }, 20000).text,
     'wiring the cables took 2.5 s, testing 1,000 link ends against every one of the 20,000 elements', 'a load with no name says it without one');
}

// ----------------------------------------------------------------- dcfabric
// A neighbour table -- host, port, neighbor, port, the shape LLDP gives --
// becomes a .dc of switches and cables, and per-port rates become the switch
// counters drawn on those cables (BN-003). Every check reads the tool's
// output with the viewer's own parser, so what is pinned is what the viewer
// does with the file, not how the file happens to look.
if (python.error) {
  skip('dcfabric', 'no python3');
} else {
  // Runs the package found under `pkg` -- the checkout's, or a mutated copy.
  const runFabric = (args, pkg = join(root, 'python')) => {
    const run = spawnSync('python3', ['-c',
      'import sys; sys.path.insert(0, sys.argv.pop(1)); from dcviz.dcfabric import main; sys.exit(main())',
      pkg, ...args], { encoding: 'utf8' });
    return { out: run.stdout || '', err: run.stderr || '', code: run.status };
  };
  const work = mkdtempSync(join(tmpdir(), 'dcfabric-'));
  let made = 0;
  const file = (text, name = `t${++made}.tsv`) => {
    const path = join(work, name);
    writeFileSync(path, text);
    return path;
  };
  const tsv = (...rows) => `${rows.map((r) => r.join('\t')).join('\n')}\n`;
  const linkLines = (text) => text.split('\n').filter((l) => l.startsWith('link '));
  const parsed = (text) => parseLayout(text);
  const fabricOf = (rows, args = [], pkg) => runFabric(['layout', file(tsv(...rows)), ...args], pkg);
  // Both checks the mutations below must break, written once.
  const bothEnds = [['leaf1', 'Eth49', 'spine1', 'Eth1'], ['spine1', 'Eth1', 'leaf1', 'Eth49']];
  const listedTwiceIsOne = (pkg) => {
    const run = fabricOf(bothEnds, [], pkg);
    return run.code === 0 && parsed(run.out).links.length === 1;
  };
  const parallel = [
    ['leaf1', 'Eth49', 'spine1', 'Eth1'], ['leaf1', 'Eth50', 'spine1', 'Eth2'],
    ['spine1', 'Eth1', 'leaf1', 'Eth49'], ['spine1', 'Eth2', 'leaf1', 'Eth50'],
  ];
  const parallelTable = file(tsv(...parallel), 'parallel.tsv');
  const parallelRates = file(tsv(['timestamp', 'host', 'port', 'uplink', 'downlink'],
    ['1', 'leaf1', 'Eth49', '10', '1'], ['1', 'leaf1', 'Eth50', '30', '2']), 'parallel-rates.tsv');
  // The ticket's case: two ports from leaf1 to spine1 sent 10 and 30. Their
  // cables must carry 40 between them -- one sample per port averages to 20.
  const tenAndThirty = (pkg) => {
    const layout = runFabric(['layout', parallelTable], pkg);
    const counters = runFabric(['counters', parallelTable, parallelRates], pkg);
    if (layout.code !== 0 || counters.code !== 0) return null;
    const m = parsed(layout.out);
    const bound = bindOverlay([...parseResults(counters.out).values()][0], m);
    const loads = countersOf(bound, m).loads;
    const leaf = m.resolve('leaf1');
    let sent = 0;
    for (const link of leaf.links) sent += (loads.get(link) || [0, 0])[link.a === leaf ? 0 : 1];
    return sent;
  };
  const bracketRefused = (pkg) => {
    const run = fabricOf([['leaf[1]', 'Eth49', 'spine1', 'Eth1']], [], pkg);
    return run.code === 1 && run.out === '' && /line 1: switch name "leaf\[1\]".*"\[" reads as a range/.test(run.err);
  };

  // The worked example is exactly what the tool writes, so the files beside
  // the README never drift from the tool that made them.
  const ex = (name) => join(root, 'examples/fabric', name);
  const exLayout = runFabric(['layout', ex('neighbors.tsv'), '--gbps', '100', '--name', 'Leaf-spine example']);
  eq([exLayout.code, exLayout.out === readFileSync(ex('fabric.dc'), 'utf8')], [0, true],
     'dcfabric layout writes examples/fabric/fabric.dc as it is checked in');
  ok(/^dcfabric: 6 switches, 2 tiers and 20 cables from 40 rows$/m.test(exLayout.err),
     `and says what it read  (${exLayout.err.trim()})`);
  const exCounters = runFabric(['counters', ex('neighbors.tsv'), ex('rates.tsv')]);
  eq([exCounters.code, exCounters.out === readFileSync(ex('counters.tsv'), 'utf8')], [0, true],
     'dcfabric counters writes examples/fabric/counters.tsv as it is checked in');
  eq(exCounters.err.trim(), 'dcfabric: 120 samples (60 sent, 60 received) at 3 times, from 120 rate rows',
     'with nothing left out to report');

  // The viewer loads the example with no warnings: every switch a +switch
  // node, each port pair one cable, and both ends' rows one cable, not two.
  const exModel = parsed(exLayout.out);
  eq(exModel.warnings, [], 'the example fabric loads with no warnings');
  eq(exModel.links.length, 20, 'one cable per port pair, though each is listed from both ends');
  const nodes = exModel.all.filter((el) => el.kind === 'node');
  eq([nodes.length, nodes.every((el) => el.tags.has('switch'))], [6, true], 'every host and neighbour is a +switch node');
  eq(exModel.all.filter((el) => el.kind === 'tier').map((el) => el.path), ['fabric/spine', 'fabric/leaf'],
     'spines drawn above the leaves they outnumber');
  const exBound = bindOverlay([...parseResults(exCounters.out).values()][0], exModel);
  eq([exBound.unresolved, exBound.ambiguous, exBound.unit], [[], [], 'Gb/s'], 'every counter names one switch, in the unit its headings give');
  const exMeasured = countersOf(exBound, exModel);
  eq([exMeasured.cables, exMeasured.unmatched.length, exMeasured.unresolved], [20, 0, 0], 'and lands on a cable');
  const between = (a, b) => exModel.resolve(a).links.filter((l) => (l.a.id === b || l.b.id === b));
  const fromTo = (a, b) => between(a, b).reduce((sum, l) => sum + exMeasured.loads.get(l)[l.a.id === a ? 0 : 1], 0);
  eq([fromTo('leaf1', 'spine1'), fromTo('spine1', 'leaf1'), fromTo('leaf4', 'spine2')].map((x) => Math.round(x * 1e9) / 1e9),
     [40, 24, 120], 'each pair of cables carries what its ports sent, added up and averaged over the three readings');

  // The totals match the input: every port's rate is in exactly one sample.
  {
    const rows = readFileSync(ex('rates.tsv'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).slice(1);
    const input = rows.reduce((sum, l) => { const c = l.split('\t'); return sum + Number(c[3]) + Number(c[4]); }, 0);
    const output = exCounters.out.split('\n').filter((l) => l.startsWith('port_rate\t'))
      .reduce((sum, l) => sum + Number(l.split('\t')[2]), 0);
    eq(Math.round(output * 1e6) / 1e6, Math.round(input * 1e6) / 1e6, 'the samples add up to every rate in the file');
  }

  // A cable listed from both ends is one cable; N port pairs are N cables.
  ok(listedTwiceIsOne(), 'a cable both ends list is one cable');
  eq(parsed(fabricOf([bothEnds[0]]).out).links.length, 1, 'as is one listed from one end');
  const par = runFabric(['layout', parallelTable]);
  eq(linkLines(par.out), ['link data leaf1 spine1 count=2  # Eth49 <-> Eth1, Eth50 <-> Eth2'],
     'two port pairs between two switches: one rule, count=2, naming the ports');
  eq(parsed(par.out).links.length, 2, 'which the viewer draws as two parallel cables');

  // The same table with a header, without one, with blank lines and
  // comments, and with CRLF line endings: the same cables.
  {
    const rows = [['leaf1', 'Ethernet1/49', 'spine1', 'Ethernet1/1'], ['leaf2', 'swp1', 'spine1', 'Ethernet1/2']];
    const plain = linkLines(runFabric(['layout', file(tsv(...rows))]).out);
    eq(plain.length, 2, 'a table with no header row');
    for (const [label, text] of [
      ['a header row', tsv(['host', 'port', 'neighbor', 'port'], ...rows)],
      ['the request\'s own header, typo and all', tsv(['host', 'port', 'neighnor', 'port2'], ...rows)],
      ['blank lines and comments', `# from lldpctl\n\n${tsv(...rows)}\n# end\n`],
      ['CRLF line endings', tsv(['Host', 'Port', 'Neighbor', 'Port'], ...rows).replace(/\n/g, '\r\n')],
      ['a byte-order mark', `\ufeff${tsv(...rows)}`],
    ]) {
      eq(linkLines(runFabric(['layout', file(text)]).out), plain, `the same cables from ${label}`);
    }
    const spaced = runFabric(['layout', file('leaf1  Eth1   spine1  Eth2\n')]);
    eq(linkLines(spaced.out), ['link data leaf1 spine1  # Eth1 <-> Eth2'], 'a row with no tab splits at runs of spaces');
    const tabbed = runFabric(['layout', file(tsv(['leaf1', 'TenGigabitEthernet 1/1', 'spine1', 'Ethernet 2']))]);
    eq(linkLines(tabbed.out), ['link data leaf1 spine1  # TenGigabitEthernet 1/1 <-> Ethernet 2'],
       'and a tab-separated row keeps a port name that has a space');
  }

  // Names: dots and dashes go through as they are; anything the grammar
  // would read as something else is refused, naming it and its line.
  {
    const dotted = fabricOf([['sw-01.dc1', 'Eth1', 'core_a:1', 'Eth9']]);
    const m = parsed(dotted.out);
    eq([dotted.code, m.warnings, m.links.length], [0, [], 1], 'names with dots, dashes, underscores and colons load');
    ok(m.resolve('sw-01.dc1') && m.resolve('core_a:1'), 'and are the switches results name');
    for (const [name, says] of [
      ['leaf[1]', '"\\[" reads as a range'], ['leaf{1}', '"\\{" reads as a placeholder'],
      ['a|b', '"\\|" reads as a list of alternatives'], ['a,b', '"," reads as a separator'],
      ['sw 1', 'a space reads as a separator'], ['r1..3', '"\\.\\." reads as a range'],
      ['tor*', '"\\*" reads as a wildcard'], ['a=b', '"=" reads as a setting'], ['DC/r1', '"/" reads as a path'],
    ]) {
      const run = fabricOf([['leaf1', 'Eth1', 'spine1', 'Eth1'], ['spine1', 'Eth2', name, 'Eth3']]);
      ok(run.code === 1 && run.out === '' && new RegExp(`line 2: switch name "${name.replace(/[[\]{}|.*]/g, '\\$&')}".*${says}`).test(run.err),
         `"${name}" is refused, by name and line, and nothing is written  (${run.err.trim()})`);
    }
    ok(bracketRefused(), 'a bracketed name is refused rather than becoming a range of one');
    const clash = fabricOf([['Leaf1', 'Eth1', 'spine1', 'Eth1'], ['spine1', 'Eth1', 'leaf1', 'Eth1']]);
    ok(clash.code === 1 && /line 2: "leaf1" is "Leaf1" \(line 1\) in other letters/.test(clash.err),
       'two spellings of one name are refused: the viewer would make them one switch');
    const both = fabricOf([['leaf1', 'Eth1', 'spine1', 'Eth1'], ['leaf1.dc1', 'Eth1', 'spine1', 'Eth2']]);
    ok(both.code === 0 && /"leaf1" and "leaf1.dc1" are both here, as two switches/.test(both.err),
       'a short name beside its long one is drawn as two, and said');
    // A switch called `fabric` cannot share the floor plan's id: a bare
    // selector would match the container and everything in it.
    const named = fabricOf([['fabric', 'Eth1', 'leaf', 'Eth1'], ['leaf', 'Eth2', 'leaf1', 'Eth2']]);
    const nm = parsed(named.out);
    eq([nm.warnings, nm.links.length, nm.resolve('fabric').kind, nm.resolve('leaf').kind], [[], 2, 'node', 'node'],
       'a switch named like a container keeps its own name, and the container steps aside');
  }

  // Rows that contradict each other are reported by line, and the cables
  // they disagree about are not drawn -- unless one is listed by both ends.
  {
    const stale = fabricOf([
      ['leaf1', 'Eth1', 'spine1', 'Eth1'], ['spine1', 'Eth1', 'leaf1', 'Eth1'], ['leaf1', 'Eth1', 'spine2', 'Eth9'],
    ]);
    eq(linkLines(stale.out), ['link data leaf1 spine1  # Eth1 <-> Eth1'], 'a stale row loses to the cable both ends list');
    ok(/leaf1 Eth1 is cabled to spine1 Eth1 \(lines 1 and 2\); spine2 Eth9 \(line 3\) -- drew spine1 Eth1, which both its ends list/.test(stale.err),
       `and is named  (${stale.err.split('\n')[0]})`);
    const twice = fabricOf([['leaf1', 'Eth1', 'spine1', 'Eth1'], ['leaf1', 'Eth1', 'spine2', 'Eth1']]);
    eq([twice.code, linkLines(twice.out)], [0, []], 'one port against two neighbours, neither confirmed: neither drawn');
    ok(/leaf1 Eth1 is cabled to spine1 Eth1 \(line 1\); spine2 Eth1 \(line 2\) -- none of them is drawn/.test(twice.err),
       `and both rows are named  (${twice.err.split('\n')[0]})`);
    const disagree = fabricOf([['leaf1', 'Eth1', 'spine1', 'Eth1'], ['spine1', 'Eth1', 'leaf1', 'Eth7']]);
    eq(linkLines(disagree.out), [], 'the two ends naming different ports: not drawn');
    ok(/spine1 Eth1 is cabled to leaf1 Eth1 \(line 1\); leaf1 Eth7 \(line 2\) -- none of them is drawn/.test(disagree.err),
       `and both ends are named  (${disagree.err.split('\n')[0]})`);
    const odd = fabricOf([
      ['leaf1', 'Eth1', 'spine1', 'Eth1'], ['spine1', 'Eth2', 'leaf2', 'Eth1'], ['leaf2', 'Eth1', 'spine1', 'Eth2'],
      ['leaf1', 'Eth2', 'leaf1', 'Eth3'], ['leaf3', 'Eth1', '', ''], ['leaf2', 'Eth1', 'spine1', 'Eth2'],
    ]);
    eq(linkLines(odd.out).length, 2, 'and what is not contradicted is drawn');
    ok(/1 cable is listed by one end only, though the other end has rows of its own .*leaf1 Eth1 -- spine1 Eth1 \(line 1\)/.test(odd.err),
       'a cable one end lists and the other, though it has rows, does not: drawn, and said');
    ok(/1 row cables a switch to itself, which is not drawn: line 4/.test(odd.err), 'a switch cabled to itself is said');
    ok(/1 row names no neighbour, so no cable: line 5/.test(odd.err), 'as is a row with no neighbour');
    ok(/1 row repeats an earlier row of the same switch, and is one cable with it: line 6/.test(odd.err), 'and a repeated row');
    const short = fabricOf([['leaf1', 'Eth1', 'spine1']]);
    ok(short.code === 1 && /line 1: 3 columns, where a neighbour table has four/.test(short.err), 'a row with three columns is refused');
  }

  // Tiers: by kind of name, the most numerous at the bottom, and a tie
  // broken by distance from it -- superspines above the spines that feed
  // them, though there are as many of each. Servers go below the switches.
  {
    const rows = [];
    for (let l = 1; l <= 8; l++) for (let s = 1; s <= 4; s++) rows.push([`leaf${l}`, `Eth${48 + s}`, `spine${s}`, `Eth${l}`]);
    for (let s = 1; s <= 4; s++) for (let k = 0; k < 2; k++) rows.push([`spine${s}`, `Eth${33 + k}`, `ss${1 + ((s - 1) % 2) * 2 + k}`, `Eth${s}`]);
    for (let i = 1; i <= 4; i++) rows.push(['leaf1', `Eth${i}`, `srv${i}`, 'eth0']);
    const tiers = (run) => parsed(run.out).all.filter((el) => el.kind === 'tier').map((el) => el.id);
    const clos = fabricOf(rows, ['--server', 'srv*']);
    eq(tiers(clos), ['ss', 'spine', 'leaf', 'srv'], 'superspines, spines, leaves, and the servers below them');
    const cm = parsed(clos.out);
    eq([cm.resolve('srv1').attrs.role, cm.resolve('srv1').tags.has('switch'), cm.resolve('leaf1').tags.has('switch')],
       ['server', false, true], '--server makes a server, which forwards no one else\'s traffic');
    eq(tiers(fabricOf(rows, ['--tier', 'spine*,ss*', '--tier', 'leaf*'])), ['spine', 'leaf', 'other'],
       '--tier sets the rows, top first, and the rest go in one more');
    const wide = parsed(fabricOf(rows, ['--per-row', '3']).out).all.find((el) => el.id === 'leaf');
    eq(wide.attrs.cols, '3', 'a row longer than --per-row wraps');
    const gbps = fabricOf(rows, ['--gbps', '400', '--net', 'fabric']);
    eq([...parsed(gbps.out).nets.values()].map((n) => [n.name, n.gbps]), [['fabric', 400]], '--gbps and --net set the net');
    ok(fabricOf(rows, ['--net', 'a b']).code === 2, 'and a net name the grammar would misread is refused');
  }

  // Counters: what a port sent is link=, what it received dir=in; the ports
  // facing one neighbour are added up per reading.
  {
    const run = runFabric(['counters', parallelTable, parallelRates]);
    eq(run.out.split('\n').filter((l) => l.startsWith('port_rate')), [
      'port_rate\tleaf1\t40\tlink=spine1\tnet=data\tts=1',
      'port_rate\tleaf1\t3\tlink=spine1\tnet=data\tdir=in\tts=1',
    ], 'sent is link=, received is dir=in, each the two ports added up');
    eq(tenAndThirty(), 40, '10 and 30 Gb/s on two parallel cables draw 40 between them');
    ok(/^!test port_rate unit=Gb\/s label="Switch port counters" short=PORT$/m.test(run.out), 'Gb/s when the headings give no unit');
    ok(/the rate headings carry no unit: read as Gb\/s \(say --unit if not\)/.test(run.err), 'and says so');
    const units = (head, extra = []) => {
      const out = runFabric(['counters', parallelTable, file(tsv(['host', 'port', ...head],
        ['leaf1', 'Eth49', '1', '2'], ['leaf1', 'Eth50', '1', '2'])), ...extra]).out;
      return (/^!test port_rate unit=(\S+)/m.exec(out) || [])[1];
    };
    eq([units(['uplink (Mb/s)', 'downlink (Mb/s)']), units(['tx_gbps', 'rx_gbps']), units(['out', 'in'], ['--unit', 'bps'])],
       ['Mb/s', 'gbps', 'bps'], 'the unit comes from the headings, or --unit, and is carried to !test');
    const twoUnits = runFabric(['counters', parallelTable, file(tsv(['host', 'port', 'tx (Mb/s)', 'rx (Gb/s)'], ['leaf1', 'Eth49', '1', '2']))]);
    ok(twoUnits.code === 1 && /two units/.test(twoUnits.err), 'two units in one file are refused');
    const positional = runFabric(['counters', parallelTable, file('leaf1 Eth49 7 1\nleaf1 Eth50 3 1\n'), '--unit', 'Gb/s']);
    eq(positional.out.split('\n').filter((l) => l.startsWith('port_rate')),
       ['port_rate\tleaf1\t10\tlink=spine1\tnet=data', 'port_rate\tleaf1\t2\tlink=spine1\tnet=data\tdir=in'],
       'with no header: host, port, uplink, downlink, and no timestamp');

    // Not in the table, blank, not a number, negative, read twice: never
    // drawn, never zero, and a sum missing a port is not written short.
    const messy = runFabric(['counters', parallelTable, file(tsv(
      ['time', 'switch', 'interface', 'uplink (Gb/s)', 'downlink (Gb/s)'],
      ['1', 'leaf1', 'Eth49', '10', '1'], ['1', 'leaf1', 'Eth50', '', '2'],
      ['2', 'leaf1', 'Eth49', '10', 'n/a'], ['2', 'leaf1', 'Eth50', '30', '-5'],
      ['3', 'leaf1', 'Eth49', '10', '1'], ['3', 'leaf1', 'Eth49', '11', '1'], ['3', 'leaf1', 'Eth50', '30', '2'],
      ['3', 'leaf9', 'Eth1', '5', '5'], ['3', 'LEAF1', 'eth50', '30', '2'],
    ))]);
    eq(messy.out.split('\n').filter((l) => l.startsWith('port_rate')), [
      'port_rate\tleaf1\t3\tlink=spine1\tnet=data\tdir=in\tts=1',
      'port_rate\tleaf1\t40\tlink=spine1\tnet=data\tts=2',
    ], 'only the sums every port measured are written');
    ok(/1 port in t\d+\.tsv is not in the neighbour table, so not drawn: leaf9 Eth1 \(line 9\)/.test(messy.err),
       'a port the table does not have is counted and named');
    ok(/3 sums not written, .*leaf1 to spine1 at 1: Eth50 not measured, leaf1 to spine1 at 3: Eth49 read twice and leaf1 from spine1 at 3: Eth49 read twice/.test(messy.err),
       `a sum missing a port is said, not written short  (${messy.err.split('\n')[1]})`);
    ok(!/from spine1 at 2/.test(messy.err), 'and a time at which none of them was measured is simply not a sum');
    ok(/3 rates read as not measured, not as zero: 1 blank, 1 not a number, 1 negative/.test(messy.err),
       'blank, text and negative rates are not measured, and counted');
    ok(/1 port is read twice at one time with different values, so not used: leaf1 Eth49 at 3/.test(messy.err),
       'two different readings of one port at one time are not used');
    const nothing = runFabric(['counters', parallelTable, file(tsv(['leaf9', 'Eth1', '1', '1']))]);
    ok(nothing.code === 1 && nothing.out === '' && /nothing to draw/.test(nothing.err), 'rates that land nowhere write nothing and fail');
  }

  // The mutations the ticket names: each one, made to a copy of the tool,
  // has to make one of the checks above fail. A patch that no longer
  // applies fails here too, rather than quietly testing nothing.
  {
    const source = readFileSync(join(root, 'python/dcviz/dcfabric.py'), 'utf8');
    const mutant = (needle, patch) => {
      const pkg = mkdtempSync(join(work, 'mutant-'));
      mkdirSync(join(pkg, 'dcviz'));
      for (const f of readdirSync(join(root, 'python/dcviz')).filter((n) => n.endsWith('.py'))) {
        writeFileSync(join(pkg, 'dcviz', f), readFileSync(join(root, 'python/dcviz', f)));
      }
      const hits = source.split(needle).length - 1;
      writeFileSync(join(pkg, 'dcviz/dcfabric.py'), source.replace(needle, patch));
      return { pkg, hits };
    };
    const perPort = mutant(
      '                out.append("\\t".join(fields))\n                written[d] += 1\n',
      '                for v in values:\n                    fields[2] = trim(v)\n'
      + '                    out.append("\\t".join(fields))\n                    written[d] += 1\n');
    eq([perPort.hits, tenAndThirty(perPort.pkg) === 40], [1, false],
       'mutation: one sample per port instead of their sum fails the 10 + 30 = 40 check');
    const noDedupe = mutant('key = (near, far) if near < far else (far, near)', 'key = (near, far)');
    eq([noDedupe.hits, listedTwiceIsOne(noDedupe.pkg)], [1, false],
       'mutation: no dedupe of a cable listed from both ends fails the one-cable check');
    const brackets = mutant('NAME_EXTRA = set("._:@-")', 'NAME_EXTRA = set("._:@-[]")');
    eq([brackets.hits, bracketRefused(brackets.pkg)], [1, false],
       'mutation: letting a bracketed name through fails the refusal check');
  }

  // --help says what it is and where to read more; -o writes a file.
  {
    const help = runFabric(['--help']);
    ok(help.code === 0 && /neighbour table/.test(help.out) && /README's "dcfabric" section/.test(help.out), '--help says what it does');
    eq(runFabric([]).code, 2, 'no command is a usage error');
    const outPath = join(work, 'out.dc');
    const wrote = runFabric(['layout', parallelTable, '-o', outPath, '-q']);
    eq([wrote.code, wrote.out, wrote.err, linkLines(readFileSync(outPath, 'utf8')).length], [0, '', '', 1],
       '-o writes the file, and -q leaves stderr quiet when there is nothing to report');
    ok(runFabric(['layout', join(work, 'missing.tsv')]).code === 1, 'a table that is not there fails');
  }

  // Each cable's own speed, from a column headed gbps (DV-012, for
  // arista_tools AT-009): gbps= on its own link rule, a rule per speed, the
  // lower of two ends that differ, and --gbps only for the cables without.
  {
    const head = ['host', 'port', 'neighbor', 'port', 'gbps'];
    const speeds = (text) => parsed(text).links.map((l) => l.gbps).sort((x, y) => (x ?? -1) - (y ?? -1));
    const mixed = [head,
      ['leaf1', 'Eth49', 'spine1', 'Eth1', '100'], ['leaf1', 'Eth50', 'spine1', 'Eth2', '400'],
      ['spine1', 'Eth1', 'leaf1', 'Eth49', '100'], ['spine1', 'Eth2', 'leaf1', 'Eth50', '400'],
      ['leaf2', 'Eth49', 'spine1', 'Eth3', '10']];
    const mixedSpeeds = (pkg) => {
      const run = fabricOf(mixed, [], pkg);
      return run.code === 0 ? speeds(run.out) : null;
    };
    const disagree = [head, ['leaf1', 'Eth49', 'spine1', 'Eth1', '100'], ['spine1', 'Eth1', 'leaf1', 'Eth49', '40']];
    const lowerWins = (pkg) => {
      const run = fabricOf(disagree, [], pkg);
      return run.code === 0 && speeds(run.out).join() === '40';
    };
    {
      const run = fabricOf(mixed);
      eq([run.code, speeds(run.out)], [0, [10, 100, 400]], 'every cable carries the speed its rows give, as the viewer reads it');
      eq(linkLines(run.out), [
        'link data leaf1 spine1 gbps=100  # Eth49 <-> Eth1',
        'link data leaf1 spine1 gbps=400  # Eth50 <-> Eth2',
        'link data leaf2 spine1 gbps=10  # Eth49 <-> Eth3',
      ], 'a pair joined at two speeds gets a rule for each, slower first');
      ok(/^# 3 switches in 2 tiers, 3 cables between 2 pairs of switches\.$/m.test(run.out)
         && /^# "gbps" column: a pair joined at two speeds has a line for each\.$/m.test(run.out),
      'the header still counts pairs of switches, and says where gbps= came from');
      ok(/^dcfabric: 3 switches, 2 tiers and 3 cables from 5 rows; 3 cables have a speed of their own$/m.test(run.err)
         && !/no speed/.test(run.err), `and the summary says how many  (${run.err.trim()})`);
      eq(speeds(fabricOf(mixed, ['--gbps', '25']).out), [10, 100, 400], '--gbps does not touch a cable with a speed of its own');
    }
    {
      const run = fabricOf(disagree);
      eq(speeds(run.out), [40], 'two ends that give two speeds: the lower one');
      ok(/1 cable is given two speeds by its rows, so it has the lower one: leaf1 Eth49 -- spine1 Eth1 \(40 and 100 Gb\/s, lines 2 and 3\)/.test(run.err),
         `and it is said, with both speeds and their lines  (${run.err.split('\n')[0]})`);
      const one = fabricOf([head, ['leaf1', 'Eth49', 'spine1', 'Eth1', ''], ['spine1', 'Eth1', 'leaf1', 'Eth49', '100']]);
      eq([speeds(one.out), /two speeds/.test(one.err)], [[100], false], 'one end blank and one with a speed: that speed, and nothing to say');
    }
    {
      const odd = [head, ['leaf1', 'Eth49', 'spine1', 'Eth1', 'fast'], ['leaf2', 'Eth49', 'spine1', 'Eth2', ''],
        ['leaf3', 'Eth49', 'spine1', 'Eth3', '-5'], ['leaf4', 'Eth49', 'spine1', 'Eth4', 'nan'], ['leaf5', 'Eth49', 'spine1', 'Eth5']];
      const run = fabricOf(odd);
      eq([run.code, speeds(run.out)], [0, [null, null, null, null, null]], 'text, a negative, nan, a blank and a missing cell are no speed');
      ok(/3 rows have a "gbps" cell that is not a speed in Gb\/s \(a number from 0\.001 to 1000000\), so it is not used: lines 2, 4 and 5/.test(run.err),
         `the cells that are not a speed are named  (${run.err.split('\n')[0]})`);
      ok(/5 cables have no speed in the "gbps" column, so they have no capacity, and the viewer cannot say how full they are: leaf1 Eth49 -- spine1 Eth1/.test(run.err),
         'and the cables left with no speed are said');
      const filled = fabricOf(odd, ['--gbps', '25']);
      eq([speeds(filled.out), linkLines(filled.out).some((l) => /gbps=/.test(l))], [[25, 25, 25, 25, 25], false],
         'with --gbps they carry the net\'s, and no rule carries a gbps= of its own');
      ok(/5 cables have no speed in the "gbps" column, so they carry the net's gbps=25 \(--gbps\)/.test(filled.err), 'which is said');
      const part = fabricOf([head, ['leaf1', 'Eth49', 'spine1', 'Eth1', '100'], ['leaf2', 'Eth49', 'spine1', 'Eth2', '']], ['--gbps', '25']);
      eq(speeds(part.out), [25, 100], 'a speed of its own wins over --gbps, which fills the gap');
      ok(/1 cable has no speed in the "gbps" column, so it carries the net's gbps=25 \(--gbps\): leaf2 Eth49 -- spine1 Eth2/.test(part.err), 'one cable is said as one');
    }
    {
      // Only a heading that names Gb/s makes a column a speed: a fifth
      // column of anything else, or with no header, is ignored as before.
      const plain = [['host', 'port', 'neighbor', 'port'], ['leaf1', 'Eth49', 'spine1', 'Eth1'], ['leaf2', 'Eth49', 'spine1', 'Eth2']];
      const base = runFabric(['layout', file(tsv(...plain), 'same.tsv')]);
      const other = runFabric(['layout', file(tsv(['host', 'port', 'neighbor', 'port', 'cable'], ['leaf1', 'Eth49', 'spine1', 'Eth1', '7'],
        ['leaf2', 'Eth49', 'spine1', 'Eth2', '8']), 'same.tsv')]);
      const bare = runFabric(['layout', file(tsv(['leaf1', 'Eth49', 'spine1', 'Eth1', '100'], ['leaf2', 'Eth49', 'spine1', 'Eth2', '40']), 'same.tsv')]);
      eq([other.out, other.err, bare.out, bare.err], [base.out, base.err, base.out, base.err],
         'a fifth column headed otherwise, or with no header, changes nothing, byte for byte');
      const named = ['speed_gbps', 'Speed (Gb/s)', 'GBPS'].map((h) => speeds(runFabric(['layout', file(tsv(['host', 'port', 'neighbor', 'port', 'note', h],
        ['leaf1', 'Eth49', 'spine1', 'Eth1', 'x', '40']))]).out));
      eq(named, [[40], [40], [40]], 'speed_gbps, Speed (Gb/s) and GBPS each name it, after another column too');
    }
    {
      // The mutations: each one, made to a copy of the tool, has to make
      // one of the checks above fail.
      const source = readFileSync(join(root, 'python/dcviz/dcfabric.py'), 'utf8');
      const mutant = (needle, patch) => {
        const pkg = mkdtempSync(join(work, 'mutant-'));
        mkdirSync(join(pkg, 'dcviz'));
        for (const f of readdirSync(join(root, 'python/dcviz')).filter((n) => n.endsWith('.py'))) {
          writeFileSync(join(pkg, 'dcviz', f), readFileSync(join(root, 'python/dcviz', f)));
        }
        writeFileSync(join(pkg, 'dcviz/dcfabric.py'), source.replace(needle, patch));
        return { pkg, hits: source.split(needle).length - 1 };
      };
      eq([mixedSpeeds(), lowerWins()], [[10, 100, 400], true], 'the two checks the mutations must break pass on the tool itself');
      const noSpeed = mutant('tail = extra if gbps is None else " gbps=%s" % trim(gbps)', 'tail = extra');
      eq([noSpeed.hits, JSON.stringify(mixedSpeeds(noSpeed.pkg)) === '[10,100,400]'], [1, false],
         'mutation: leaving the speed off the rule fails the own-speed check');
      const higher = mutant('cable.gbps = min(speed for speed, _ in cable.speeds)', 'cable.gbps = max(speed for speed, _ in cable.speeds)');
      eq([higher.hits, lowerWins(higher.pkg)], [1, false], 'mutation: taking the higher of two ends fails the lower-one check');
    }
  }

  // ------------------------------------------------------ dcfabric links
  // The table's cables added to a .dc you already have, between its devices
  // (DV-010). The .dc side is the viewer's own parser, run with Node, so
  // Node is put on PATH the way an install would have it.
  {
    const nodePATH = `${dirname(process.execPath)}:${process.env.PATH || ''}`;
    const runLinks = (args, pkg = join(root, 'python'), env = {}) => {
      const run = spawnSync('python3', ['-c',
        'import sys; sys.path.insert(0, sys.argv.pop(1)); from dcviz.dcfabric import main; sys.exit(main())',
        pkg, 'links', ...args], { encoding: 'utf8', env: { ...process.env, PATH: nodePATH, ...env } });
      return { out: run.stdout || '', err: run.stderr || '', code: run.status };
    };
    const exl = (name) => join(root, 'examples/fabric-links', name);
    const floorText = readFileSync(exl('floor.dc'), 'utf8');
    const wiredText = readFileSync(exl('wired.dc'), 'utf8');
    // The cables a run added: the links after the input's own, by pair.
    const addedBy = (beforeText, afterText) => {
      const n = parseLayout(beforeText).links.length;
      const tally = new Map();
      for (const l of parseLayout(afterText).links.slice(n)) {
        const k = `${l.net} ${[l.a.path, l.b.path].sort().join(' ↔ ')}`;
        tally.set(k, (tally.get(k) || 0) + 1);
      }
      return Object.fromEntries([...tally].sort());
    };

    // The worked example is exactly what the tool writes.
    const exRun = runLinks([exl('neighbors.tsv'), exl('floor.dc')]);
    eq([exRun.code, exRun.out === wiredText], [0, true], 'dcfabric links writes examples/fabric-links/wired.dc as it is checked in');
    eq(exRun.err.trim().split('\n'), [
      'dcfabric: 5 rows (5 cables) have an end that is not in floor.dc, so not drawn -- 3 names are not there: b2u05, core1 and core2',
      'dcfabric: 16 pairs the table lists are already joined on net data in floor.dc, so nothing is added for them (--add-wired adds the table\'s cables anyway): leaf1 -- a1u01 (1 there, 1 in the table), leaf1 -- a1u02 (1 there, 1 in the table), leaf1 -- a1u03 (1 there, 1 in the table), leaf1 -- a1u04 (1 there, 1 in the table), leaf2 -- a2u01 (1 there, 1 in the table) and 11 more',
      'dcfabric: 20 cables between 10 pairs of devices added to floor.dc on net data, from 61 rows; 22 of 25 names in neighbors.tsv are devices there',
    ], 'and says on stderr what it left out and what it added, exactly');
    ok(wiredText.startsWith(floorText), 'the .dc it read is the start of the file it writes, byte for byte');

    // The same hall drawn by its floor tiles (DV-016) gets the same cables:
    // dcfabric links finds devices by name, and where a rack stands changes
    // no name. Every rack line gains its tile, and the rows a room.
    {
      const tileOf = { n1: 'A 1', n2: 'A 2', a1: 'C 1', a2: 'C 2', b1: 'D 1', b2: 'D 3' };
      const tiled = floorText.split('\n').map((line) => {
        if (/^dc /.test(line)) return `${line}\n  room H layout=tiles`;
        const rack = /^\s+rack (\S+)/.exec(line);
        const [row, col] = rack ? tileOf[rack[1]].split(' ') : [];
        return /^\s/.test(line) ? `  ${line}${rack ? ` grid=${row}${col}` : ''}` : line;
      }).join('\n');
      const tiledModel = parseLayout(tiled);
      eq([tiledModel.warnings, tiledModel.byKey.get('hall/H').tiles.racks.length], [[], 6], 'the hall, on tiles, loads clean');
      const runOn = (text) => {
        const at = file(text, 'floor.dc');
        const run = runLinks([exl('neighbors.tsv'), at]);
        return { code: run.code, err: run.err, out: run.out };
      };
      const plainRun = runOn(floorText);
      const tiledRun = runOn(tiled);
      const byName = (beforeText, afterText) => {
        const n = parseLayout(beforeText).links.length;
        return parseLayout(afterText).links.slice(n).map((l) => `${l.net} ${[l.a.name, l.b.name].sort().join(' ')}`).sort();
      };
      eq([tiledRun.code, tiledRun.err], [plainRun.code, plainRun.err], 'dcfabric links says the same of it');
      eq(byName(tiled, tiledRun.out), byName(floorText, plainRun.out), 'and adds the same 20 cables between the same switches');
      ok(tiledRun.out.startsWith(tiled), 'after the tile values, which it leaves as they are');
    }

    // Read back: every element, net and device model of the input as it
    // was, every cable it had, and the 20 added between the right switches.
    {
      const before = parseLayout(floorText);
      const after = parseLayout(wiredText);
      eq([before.warnings, after.warnings], [[], []], 'the floor plan loads with no warnings, before and after');
      const db = drawingOf(before);
      const da = drawingOf(after);
      eq([da.title, da.elements, da.nets, da.models], [db.title, db.elements, db.nets, db.models],
         'every element (path, attributes, tags and box), net and device model of the input, unchanged');
      const left = new Map();
      for (const c of da.cables) left.set(c, (left.get(c) || 0) + 1);
      ok(db.cables.every((c) => { const n = left.get(c) || 0; left.set(c, n - 1); return n > 0; }),
         'every cable the input had is still there');
      const pairs = addedBy(floorText, wiredText);
      eq(Object.keys(pairs).length, 10, 'cables added between ten pairs of devices');
      ok(Object.values(pairs).every((n) => n === 2), 'two port pairs each, so two cables each');
      eq([pairs['data hall/a/a1/leaf1 ↔ hall/net/n1/spine1'], pairs['data hall/a/a1/leaf1 ↔ hall/a/a2/leaf2']], [2, 2],
         'leaf1 to spine1 where they stand, and leaf1 to leaf2 across their racks');
      ok(after.links.slice(before.links.length).every((l) => l.a.tags.has('switch') && l.b.tags.has('switch') && l.gbps === 100),
         'switch to switch only, each carrying the gbps= of the .dc\'s own net data');
      ok(wiredText.includes('link data path=hall/a/a1/leaf1 path=hall/net/n1/spine1 count=2  # Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2'),
         'each rule selects its two devices by path, and names their ports, first device\'s port first');
      eq(wiredText.split('\n').filter((l) => /^net data\b/.test(l)).length, 1, 'and net data is the .dc\'s own line, not declared twice');
    }

    // Run again on what it wrote: the block is replaced, not added again --
    // with --add-wired too, which would otherwise add every cable twice.
    const twiceAddWired = (pkg) => {
      const first = runLinks([exl('neighbors.tsv'), exl('floor.dc'), '--add-wired'], pkg);
      const second = runLinks([exl('neighbors.tsv'), file(first.out, `first${++made}.dc`), '--add-wired'], pkg);
      return first.code === 0 && second.code === 0 && second.out === first.out;
    };
    {
      const again = runLinks([exl('neighbors.tsv'), exl('wired.dc')]);
      eq([again.code, again.out === wiredText], [0, true], 'run on its own output, it writes the same file: no cable doubled');
      ok(/replaced the cables an earlier run added on net data \(from neighbors\.tsv\)/.test(again.err), 'and says it replaced them');
      ok(twiceAddWired(), 'and with --add-wired, a second run still writes the same file');
    }

    // The counters the same table makes land on cables of the wired .dc.
    {
      const counters = runFabric(['counters', exl('neighbors.tsv'), join(root, 'examples/fabric/rates.tsv')]);
      eq([counters.code, counters.out === readFileSync(join(root, 'examples/fabric/counters.tsv'), 'utf8')], [0, true],
         'dcfabric counters with the same table writes examples/fabric/counters.tsv');
      const wired = parseLayout(wiredText);
      const bound = bindOverlay([...parseResults(counters.out).values()][0], wired);
      eq([bound.unresolved, bound.ambiguous], [[], []], 'every counter names one device of the wired .dc');
      const measured = countersOf(bound, wired);
      eq([measured.cables, measured.unmatched.length, measured.unresolved], [20, 0, 0],
         'and every sample draws on a cable, with no unmatched counters');
    }

    // Names are found the way the viewer finds a results file's target.
    const hallText = [
      'dc hall', '  row r1', '    rack ra u=42', '      node tor role=tor +switch', '      node leaf1 +switch',
      '      node s1 role=server name=Server-One', '    rack rb u=42', '      node tor role=tor +switch',
      '      node spine1 +switch', '    rack leafy u=42', '      node pdu1', '  row r2', '    rack x u=42',
      '      node spine2 +switch', '',
    ].join('\n');
    const hall = file(hallText, 'hall.dc');
    {
      const run = runLinks([file(tsv(
        ['leaf1', 'Eth1', 'hall/r2/x/spine2', 'Eth1'], ['rb/spine1', 'Eth2', 'SERVER-ONE', 'eth0'],
        ['tor', 'Eth3', 'rb/spine1', 'Eth3'], ['leafy', 'Eth4', 'leaf1', 'Eth4'],
      ), 'names.tsv'), hall]);
      eq(addedBy(hallText, run.out), {
        'data hall/r1/ra/leaf1 ↔ hall/r2/x/spine2': 1, 'data hall/r1/ra/s1 ↔ hall/r1/rb/spine1': 1,
      }, 'a bare id, a full path, a unique tail and a name= (in other letters) each find their device');
      ok(/1 name is more than one element in hall\.dc, so not wired -- name one by its path: tor \(2: hall\/r1\/ra\/tor, hall\/r1\/rb\/tor\)/.test(run.err),
         `a name two racks each have is refused, and both are named  (${run.err.split('\n').find((l) => /tor/.test(l))})`);
      ok(/1 name is a container in hall\.dc, not a device, so not wired: leafy \(rack hall\/r1\/leafy\)/.test(run.err),
         'a name that is a rack\'s id is not wired as that rack');
      ok(!parseLayout(run.out).links.some((l) => /leafy|tor/.test(l.a.path + l.b.path)), 'and no cable touches the rack, what it holds, or a tor');
      ok(/2 cables are not drawn, for a name not wired/.test(run.err), 'the cables of the names not wired are counted');
      ok(/: 2 cables between 2 pairs of devices added to hall\.dc on net data, from 4 rows; 4 of 6 names in names\.tsv are devices there$/m.test(run.err),
         `and the summary says how many names were devices  (${run.err.trim().split('\n').pop()})`);
      const pathed = run.out.split('\n').filter((l) => l.startsWith('link '));
      ok(pathed.length === 2 && pathed.every((l) => /^link data path=\S+ path=\S+  # /.test(l)), 'every rule selects by path=, never by a bare name');
    }
    {
      const run = runLinks([file(tsv(['leaf1', 'Eth1', 'spine1', 'Eth1'], ['ra/leaf1', 'Eth2', 'spine1', 'Eth2'])), hall]);
      ok(/two names for one device in hall\.dc, so neither is wired -- make the table name it one way: leaf1 and ra\/leaf1 \(hall\/r1\/ra\/leaf1\)/.test(run.err),
         'two names for one device: neither is wired, and both are said');
      eq([run.code, run.out], [0, hallText], 'and with nothing to add, the .dc is written as it was');
    }
    {
      // path= reads * and ? as wildcards and splits at a space, and compares
      // whatever the case: a path it cannot select exactly is refused.
      const oddText = 'dc d\n  rack r\n    node "a b"\n    node sw?1\n    node ok\n  rack A\n    node x\n  rack a\n    node x\n';
      const run = runLinks([file(tsv(['a b', 'Eth1', 'ok', 'Eth1'], ['sw?1', 'Eth2', 'ok', 'Eth2'], ['d/A/x', 'Eth3', 'ok', 'Eth3'])), file(oddText, 'odd.dc')]);
      ok(/3 names are a path a link rule cannot select exactly, so not wired: a b \(d\/r\/a b: a space\), d\/A\/x \(d\/a\/x: 2 elements have that path but for letter case\) and sw\?1 \(d\/r\/sw\?1: a "\?"\)/.test(run.err),
         `a path with a space or a wildcard, or two paths but for case, is refused  (${run.err.split('\n')[0]})`);
      eq(parseLayout(run.out).links.length, 0, 'and nothing is wired for them');
    }

    // Rows with an end outside the .dc: counted, the missing names named.
    {
      const rows = [['leaf1', 'Eth1', 'spine1', 'Eth1']];
      for (let i = 1; i <= 12; i++) rows.push(['spine1', `Eth${10 + i}`, `core${i}`, 'xe-0/0/0']);
      rows.push(['srv9', 'eth0', 'srv10', 'eth0']);
      const run = runLinks([file(tsv(...rows)), hall]);
      ok(/13 rows \(13 cables\) have an end that is not in hall\.dc, so not drawn -- 14 names are not there: core1, core2, core3, core4, core5, core6, core7, core8 and 6 more/.test(run.err),
         `one end or neither in the .dc: not drawn, counted, and the first few names given  (${run.err.split('\n')[0]})`);
      eq(addedBy(hallText, run.out), { 'data hall/r1/ra/leaf1 ↔ hall/r1/rb/spine1': 1 }, 'the row with both ends there is drawn');
      const proto = runLinks([file(tsv(['__proto__', 'Eth1', 'leaf1', 'Eth1'], ['constructor', 'Eth2', 'leaf1', 'Eth2'])), hall]);
      ok(proto.code === 0 && /2 names are not there: __proto__ and constructor/.test(proto.err),
         `a switch called __proto__ or constructor is a name like any other  (${proto.err.split('\n')[0]})`);
    }

    // Both ends' rows are one cable; N port pairs are N cables, at most
    // 1000 to a rule (count= takes 1..1000).
    {
      const both = runLinks([file(tsv(['leaf1', 'Eth49', 'spine1', 'Eth1'], ['spine1', 'Eth1', 'leaf1', 'Eth49'])), hall]);
      eq(addedBy(hallText, both.out), { 'data hall/r1/ra/leaf1 ↔ hall/r1/rb/spine1': 1 }, 'a cable both ends list is one cable');
      const rows = [];
      for (let i = 1; i <= 1001; i++) rows.push(['leaf1', `Eth${i}`, 'spine2', `Eth${i}`]);
      const many = runLinks([file(tsv(...rows)), hall]);
      eq(addedBy(hallText, many.out), { 'data hall/r1/ra/leaf1 ↔ hall/r2/x/spine2': 1001 }, '1001 port pairs are 1001 cables');
      eq(many.out.split('\n').filter((l) => l.startsWith('link ')).map((l) => (/count=(\d+)/.exec(l.split('#')[0]) || [0, '1'])[1]),
         ['1000', '1'], 'in two rules, since count= stops at 1000');
    }

    // Contradictions: the same reader as layout, so the same lines, and the
    // same cables left out.
    {
      const table = file(tsv(['leaf1', 'Eth1', 'spine1', 'Eth1'], ['spine1', 'Eth1', 'leaf1', 'Eth1'], ['leaf1', 'Eth1', 'spine2', 'Eth9'],
        ['leaf1', 'Eth2', 'spine1', 'Eth2'], ['leaf1', 'Eth2', 'spine2', 'Eth2']));
      const said = (run) => run.err.split('\n').filter((l) => /is cabled to/.test(l));
      const viaLayout = runFabric(['layout', table]);
      const viaLinks = runLinks([table, hall]);
      eq(said(viaLinks), said(viaLayout), 'contradictions are reported with the same lines layout reports');
      eq(said(viaLinks).length, 2, 'both of them');
      eq(addedBy(hallText, viaLinks.out), { 'data hall/r1/ra/leaf1 ↔ hall/r1/rb/spine1': 1 },
         'and the same cables are left out: only the one both its ends list is drawn');
    }

    // Pairs the .dc already joins on the net: said, left as they are, and
    // added beside the ones there only when asked.
    {
      const wiredHall = `${hallText}link data leaf1 spine2\n`;
      const dc = file(wiredHall, 'wired-hall.dc');
      const table = file(tsv(['leaf1', 'Eth1', 'spine2', 'Eth1'], ['leaf1', 'Eth2', 'spine2', 'Eth2'], ['leaf1', 'Eth3', 'spine1', 'Eth3']));
      const run = runLinks([table, dc]);
      eq(addedBy(wiredHall, run.out), { 'data hall/r1/ra/leaf1 ↔ hall/r1/rb/spine1': 1 }, 'a pair the .dc already wires gets nothing added');
      ok(/1 pair the table lists is already joined on net data in wired-hall\.dc, so nothing is added for it \(--add-wired adds the table's cables anyway\): leaf1 -- spine2 \(1 there, 2 in the table\)/.test(run.err),
         `and is said, with both counts  (${run.err.split('\n')[0]})`);
      const anyway = runLinks([table, dc, '--add-wired']);
      eq(addedBy(wiredHall, anyway.out), { 'data hall/r1/ra/leaf1 ↔ hall/r1/rb/spine1': 1, 'data hall/r1/ra/leaf1 ↔ hall/r2/x/spine2': 2 },
         '--add-wired adds the table\'s cables beside it');
      ok(/--add-wired: the table's cables are added beside the ones wired-hall\.dc already has: leaf1 -- spine2 \(1 there, 2 in the table\)/.test(anyway.err), 'and says so');
      const otherNet = runLinks([table, dc, '--net', 'oob']);
      eq(Object.values(addedBy(wiredHall, otherNet.out)).reduce((a, b) => a + b, 0), 3, 'a cable on another net is no reason to leave a pair out');
    }

    // The net: the .dc's own is used and never declared twice; a new one is
    // declared with --gbps; and none is declared where that would recolour
    // the nets only link rules name.
    {
      const withNet = `${hallText}net data label=Fabric gbps=40\n`;
      const own = runLinks([file(tsv(['leaf1', 'Eth1', 'spine2', 'Eth1'])), file(withNet, 'own-net.dc')]);
      eq(own.out.split('\n').filter((l) => /^net /.test(l)), ['net data label=Fabric gbps=40'], 'an existing net line is used, not declared again');
      eq(parseLayout(own.out).links.map((l) => l.gbps), [40], 'and its cables carry its gbps=');
      const faster = runLinks([file(tsv(['leaf1', 'Eth1', 'spine2', 'Eth1'])), file(withNet, 'own-net.dc'), '--gbps', '100']);
      eq([parseLayout(faster.out).nets.get('data').gbps, parseLayout(faster.out).links.map((l) => l.gbps)], [40, [100]],
         '--gbps on a net the .dc has goes on the rules: the net stays 40, the cables added carry 100');
      const fresh = runLinks([file(tsv(['leaf1', 'Eth1', 'spine2', 'Eth1']), 'fresh.tsv'), hall, '--gbps', '25']);
      eq(fresh.out.split('\n').filter((l) => /^net /.test(l)), ['net data label="Cables from fresh.tsv" gbps=25'], 'a net the .dc lacks is declared, with --gbps');
      const implicit = `${hallText}link mgmt leaf1 spine1\n`;
      const quiet = runLinks([file(tsv(['leaf1', 'Eth1', 'spine2', 'Eth1'])), file(implicit, 'implicit.dc'), '--gbps', '25']);
      const qm = parseLayout(quiet.out);
      eq([quiet.out.split('\n').filter((l) => /^net /.test(l)), qm.links.map((l) => [l.net, l.gbps])], [[], [['mgmt', null], ['data', 25]]],
         'beside a net with no net line, none is declared: --gbps goes on the rules');
      eq(qm.nets.get('mgmt').color, parseLayout(implicit).nets.get('mgmt').color, 'so mgmt keeps its colour');
      ok(/net data gets no net line: implicit\.dc's net mgmt has none either/.test(quiet.err), 'and says why');
    }

    // ports= is a real finding about the floor plan: said, not refused.
    {
      const tight = hallText.replace('node leaf1 +switch', 'node leaf1 +switch ports=1x100');
      const run = runLinks([file(tsv(['leaf1', 'Eth1', 'spine1', 'Eth1'], ['leaf1', 'Eth2', 'spine2', 'Eth2'])), file(tight, 'tight.dc')]);
      eq(run.code, 0, 'cables past a device\'s ports= are still added');
      ok(/with the cables added, the viewer says: line 5: leaf1's 2 cables need 2 ports, breakout included, and it has 1 \(ports=1x100\)/.test(run.err),
         `and the viewer's warning is passed on  (${run.err.split('\n')[0]})`);
    }

    // Each cable's own speed (DV-012): on its rule, by path, a rule per
    // speed, checked by the viewer's read-back like every other cable.
    {
      const withSpeeds = readFileSync(exl('neighbors.tsv'), 'utf8').split('\n').map((line) => {
        if (!line || line.startsWith('#')) return line;
        if (line.startsWith('host\t')) return `${line}\tgbps`;
        return `${line}\t${/Ethernet50\b/.test(line) ? 400 : 100}`;
      }).join('\n');
      const table = file(withSpeeds, 'speeds.tsv');
      const run = runLinks([table, exl('floor.dc')]);
      const added = parseLayout(run.out).links.slice(parseLayout(floorText).links.length);
      eq([run.code, added.length], [0, 20], 'the same 20 cables are added, and the read-back check passes');
      eq([added.filter((l) => l.gbps === 400).length, added.filter((l) => l.gbps === 100).length], [4, 16],
         'each carries the speed its rows give: 400 on the Ethernet50 cables, 100 on the rest');
      ok(run.out.split('\n').filter((l) => / gbps=400 /.test(l)).every((l) => /Ethernet50\b/.test(l)), 'and the 400s are the Ethernet50 ones');
      ok(run.out.includes('link data path=hall/a/a1/leaf1 path=hall/net/n1/spine1 gbps=100  # Ethernet49 <-> Ethernet1\n'
        + 'link data path=hall/a/a1/leaf1 path=hall/net/n1/spine1 gbps=400  # Ethernet50 <-> Ethernet2\n'),
      'a pair at two speeds is a rule for each, by path');
      ok(/; 20 cables have a speed of their own$/m.test(run.err), 'and the summary says how many');
      eq(run.out.split('\n').filter((l) => /^net data\b/.test(l)).length, 1, 'the .dc\'s own net is still not declared twice');

      const some = file(tsv(['host', 'port', 'neighbor', 'port', 'gbps'], ['leaf1', 'Eth1', 'spine2', 'Eth1', '400'], ['leaf1', 'Eth2', 'spine1', 'Eth2', '']), 'some.tsv');
      const fresh = runLinks([some, hall, '--gbps', '25']);
      const fm = parseLayout(fresh.out);
      eq([fresh.code, fm.nets.get('data')?.gbps, fm.links.map((l) => l.gbps).sort((x, y) => x - y)], [0, 25, [25, 400]],
         'a net it declares carries --gbps, for the cable with no speed; the other carries its own');
      ok(/1 cable added has no speed in the "gbps" column, so it carries --gbps \(25\): leaf1 Eth2 -- spine1 Eth2/.test(fresh.err), 'which is said');
      const withNet = file(`${hallText}net data label=Fabric gbps=40\n`, 'speed-net.dc');
      const own = runLinks([some, withNet]);
      eq(parseLayout(own.out).links.map((l) => l.gbps).sort((x, y) => x - y), [40, 400], 'on the .dc\'s own net, the cable with no speed carries the net\'s');
      ok(/so it carries net data's gbps=40/.test(own.err), 'and that is said');
      const none = runLinks([some, hall]);
      ok(/so it has no capacity, and the viewer cannot say how full it is/.test(none.err), 'with no speed anywhere, that is said too');
    }

    // The text: CRLF stays CRLF, a missing last newline is added, a byte-order
    // mark stays, and the block is found again in each.
    {
      const table = file(tsv(['leaf1', 'Eth1', 'spine2', 'Eth1']));
      for (const [label, text] of [
        ['CRLF line endings', hallText.replace(/\n/g, '\r\n')],
        ['no newline at the end', hallText.replace(/\n$/, '')],
        ['a byte-order mark', `﻿${hallText}`],
      ]) {
        const dc = file(text, `text${++made}.dc`);
        const once = runLinks([table, dc]);
        ok(once.code === 0 && once.out.startsWith(text) && Object.keys(addedBy(text.replace(/^﻿/, ''), once.out.replace(/^﻿/, ''))).length === 1,
           `${label}: the .dc as it was, then the cable`);
        if (label === 'CRLF line endings') ok(!/[^\r]\n/.test(once.out), 'and the block is written with CRLF too');
        const out = file(once.out, `again${made}.dc`);
        eq(runLinks([table, out]).out, once.out, `${label}: a second run writes the same file`);
      }
    }

    // What fails writes nothing, and says why, naming the file.
    {
      const table = file(tsv(['leaf1', 'Eth1', 'spine2', 'Eth1']));
      const target = join(work, 'never-written.dc');
      const failed = (run, re) => run.code === 1 && run.out === '' && re.test(run.err);
      const python3 = spawnSync('python3', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' }).stdout.trim();
      const noNode = spawnSync(python3, ['-c',
        'import sys; sys.path.insert(0, sys.argv.pop(1)); from dcviz.dcfabric import main; sys.exit(main())',
        join(root, 'python'), 'links', table, hall, '-o', target], { encoding: 'utf8', env: { ...process.env, PATH: '/nonexistent' } });
      ok(noNode.status === 1 && /dcfabric: needs Node\.js 18 or later for links/.test(noNode.stderr) && !existsSync(target),
         `with no Node, links says what it needs, exits 1 and writes nothing  (${(noNode.stderr || '').split('\n')[0]})`);
      for (const command of [['layout', table], ['counters', parallelTable, parallelRates]]) {
        const run = spawnSync(python3, ['-c',
          'import sys; sys.path.insert(0, sys.argv.pop(1)); from dcviz.dcfabric import main; sys.exit(main())',
          join(root, 'python'), ...command], { encoding: 'utf8', env: { ...process.env, PATH: '/nonexistent' } });
        eq(run.status, 0, `${command[0]} needs no Node`);
      }
      ok(failed(runLinks([table, join(work, 'missing.dc'), '-o', target]), /cannot read .*missing\.dc: No such file/) && !existsSync(target),
         'a .dc that is not there is named, and nothing is written');
      writeFileSync(join(work, 'latin.dc'), Buffer.from([0x64, 0x63, 0x20, 0xff, 0x0a]));
      ok(failed(runLinks([table, join(work, 'latin.dc')]), /latin\.dc is not UTF-8 text/), 'a .dc that is not UTF-8 is named');
      ok(failed(runLinks([table, file('# nothing here\n', 'empty.dc')]), /empty\.dc: no elements -- not a \.dc layout/), 'a .dc with no elements is named');
      ok(failed(runLinks([file('# just a comment\n', 'empty.tsv'), hall]), /empty\.tsv: no cables -- every row was blank, a comment or a header/),
         'an empty table is named');
      ok(failed(runLinks([table, file(`${hallText}\n# ---- dcfabric links: net data, from t.tsv ----\nlink data leaf1 spine1\n`, 'open.dc')]),
                /open\.dc: line 16 opens the cables an earlier dcfabric links added on net data, and nothing closes them/),
         'a block whose end line is gone is refused rather than guessed at');
      const help = runFabric(['links', '--help']);
      ok(help.code === 0 && /needs Node\.js/.test(help.out) && /README's\s+"dcfabric" section/.test(help.out) && /--add-wired/.test(help.out),
         'links --help says what it does, that it needs Node, and where to read more');
      ok(/dcfabric links\s+neighbors\.tsv floor\.dc/.test(runFabric(['--help']).out), 'and dcfabric --help lists it');
    }

    // The mutations: each, made to a copy of the tool, has to make one of
    // the checks above fail.
    {
      const source = readFileSync(join(root, 'python/dcviz/dcfabric.py'), 'utf8');
      const mutant = (needle, patch) => {
        const pkg = mkdtempSync(join(work, 'mutant-'));
        mkdirSync(join(pkg, 'dcviz'));
        for (const f of readdirSync(join(root, 'python/dcviz')).filter((n) => n.endsWith('.py'))) {
          writeFileSync(join(pkg, 'dcviz', f), readFileSync(join(root, 'python/dcviz', f)));
        }
        // The viewer's files, where an installed package keeps them.
        symlinkSync(root, join(pkg, 'dcviz', 'static'));
        const hits = source.split(needle).length - 1;
        writeFileSync(join(pkg, 'dcviz/dcfabric.py'), source.replace(needle, patch));
        return { pkg, hits };
      };
      const doubles = mutant('        tables.append(begin.group(2))\n', '        out.append(lines[i])\n        i += 1\n        continue\n');
      eq([doubles.hits, twiceAddWired(doubles.pkg)], [1, false],
         'mutation: keeping the earlier block fails the run-it-twice check');
      const racks = mutant('        elif r["children"]:\n', '        elif False:\n');
      const rack = racks.hits === 1 && runLinks([file(tsv(['leafy', 'Eth4', 'leaf1', 'Eth4'])), hall], racks.pkg);
      eq([racks.hits, rack && !parseLayout(rack.out).links.some((l) => /leafy/.test(l.a.path + l.b.path))], [1, false],
         'mutation: not refusing a container fails the a-rack-is-not-a-device check');
    }
  }
  rmSync(work, { recursive: true, force: true });
}

// ------------------------------------------------------- dcprobe's hosts.txt
{
  const m = parseLayout([
    'dc D', '  rack r u=10', '    node a role=server addr=10.0.0.1', '    node b role=server',
    '    node t role=tor +switch', 'net nic gbps=25', 'net mgmt gbps=1', 'link nic role=server role=tor', 'link mgmt role=server role=tor',
  ].join('\n'));
  const hosts = m.all.filter((el) => el.name === 'a' || el.name === 'b');
  const files = probeFiles(hosts, { speed: () => 25, bind: 'data', mtu: 9000, every: 15, whySlow: true });
  eq(files.files[0].text.split('\n').slice(1), ['a=10.0.0.1 gbps=25', 'b gbps=25', ''], 'hosts.txt: each host by the layout’s name, at its addr=, with its NIC’s speed');
  ok(files.commands.includes('dcprobe preflight --servers hosts.txt -o preflight.tsv --tools iperf --ports 5300,5310,5001 --bind data'),
     'preflight: iperf2 on every host, the run tools’ ports free, the --bind there');
  ok(files.commands.includes('dcprobe scan --servers hosts.txt -o host_status.tsv --nic data --mtu 9000 --why-slow'),
     'scan: the NIC the run will load, judged against its MTU, with why-slow when asked');
  ok(files.commands.some((c) => c.startsWith('# dcprobe watch') && c.includes('--every 15 --history host_history.tsv')), 'watch at the interval set');
  ok(!probeFiles(hosts, { tools: ['mx', 'netmesh'] }).commands.some((c) => c.includes('--tools')), 'mx and netmesh need only python3 on the hosts');
  eq(TOOL_PORTS, { mx: 5300, netmesh: 5310, iperf: 5001 }, 'the ports each tool listens on');
  // The layout goes with the scan, as it goes with a run.
  const withLayout = probeFiles(hosts, { speed: () => 25, model: { text: 'dc D\r\n  row A', name: 'floor.dc' } });
  eq(withLayout.files.map((f) => f.name), ['hosts.txt', 'model.dc'], 'the layout as model.dc, beside hosts.txt');
  eq(withLayout.files[1].text, 'dc D\n  row A\n', 'as the viewer hashes it');
  ok(withLayout.files[0].text.includes('\n# layout: floor.dc\n'), 'hosts.txt names it');
  ok(withLayout.commands.includes('dcprobe scan --servers hosts.txt --model model.dc -o host_status.tsv')
     && withLayout.commands.some((c) => c.startsWith('dcprobe preflight --servers hosts.txt --model model.dc'))
     && withLayout.commands.some((c) => c.startsWith('# dcprobe watch --servers hosts.txt --model model.dc')), 'and every pass writes it into its results');

  // As a run tool's files: a script, and an archive of it and hosts.txt.
  const script = runScript(files);
  ok(script.startsWith(`#!/usr/bin/env bash\n# ${PROBE_SCRIPT} -- dcprobe: how every host in the layout is doing.\n`), 'a script of its own name');
  ok(script.includes('command -v dcprobe >/dev/null 2>&1 || { echo "dcprobe is not on PATH: pip install datacenter-layout-viewer')
     && script.indexOf('command -v dcprobe') < script.indexOf('dcprobe preflight'), 'that says so before anything starts when dcprobe is not on PATH');
  const bash = spawnSync('bash', ['--version'], { encoding: 'utf8' });
  const tarOk = spawnSync('tar', ['--version'], { encoding: 'utf8' });
  if (bash.status !== 0 || tarOk.status !== 0) skip('probe-hosts.tar unpacked and run', 'bash or tar is not here');
  else {
    const dir = mkdtempSync(join(tmpdir(), 'probe-tar-'));
    writeFileSync(join(dir, PROBE_TAR), runTar(files, { mtime: Date.UTC(2026, 9, 28) }));
    const listed = spawnSync('tar', ['-tvf', join(dir, PROBE_TAR)], { encoding: 'utf8' });
    const lines = listed.stdout.trim().split('\n');
    eq(lines.map((l) => l.split(/\s+/).pop()), ['probe-hosts/', 'probe-hosts/hosts.txt', 'probe-hosts/probe-hosts.sh'],
       'probe-hosts.tar: a folder of its own, hosts.txt and the script');
    ok(/^-rwxr-xr-x/.test(lines[2]), 'the script executable');
    spawnSync('tar', ['-xf', join(dir, PROBE_TAR), '-C', dir]);
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'dcprobe'), '#!/bin/sh\necho "dcprobe $*"\n[ "$1" = preflight ] && exit 1\nexit 0\n');
    chmodSync(join(bin, 'dcprobe'), 0o755);
    const ran = spawnSync(join(dir, 'probe-hosts', PROBE_SCRIPT), [], { encoding: 'utf8', cwd: dir, env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
    eq([ran.status, ran.stdout.trim().split('\n').map((l) => l.split(' ').slice(0, 2).join(' '))], [0, ['dcprobe preflight', 'dcprobe scan']],
       'it runs as it comes out: preflight, then the scan, even when a host is not ready');
    const bare = spawnSync(join(dir, 'probe-hosts', PROBE_SCRIPT), [], { encoding: 'utf8', cwd: dir, env: { ...process.env, PATH: '/usr/bin:/bin' } });
    ok(bare.status === 1 && /dcprobe is not on PATH/.test(bare.stderr) && !bare.stdout, 'and without dcprobe, stops before anything starts');
    rmSync(dir, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------ dcprobe
// dcprobe reaches every host over ssh. Here a stand-in ssh runs the probe on
// this machine -- real /proc, real /sys -- and answers for two made-up hosts
// from canned output, so the numbers the verdicts turn on are known.
if (python.error) {
  skip('dcprobe', 'no python3');
} else {
  const dir = mkdtempSync(join(tmpdir(), 'dcprobe-'));
  const canned = (s) => [
    '@@meta', 'uptime 7200.5', 'loadavg 6.00 3.00 1.00 2/300 999', 'nproc 4', 'hostname r1h2',
    '@@stat1', 'cpu  1000 0 500 8000 100 0 0 0 0 0',
    '@@netdev1', 'Inter-|   Receive', ' face |bytes',
    '  eth1: 1000 10 0 5 0 0 0 0 2000 20 0 0 0 0 0 0',
    '@@softnet1', '00000100 00000002 00000003', '00000100 00000000 00000000',
    '@@ethtool1 eth1', '     rx_out_of_buffer: 10', '     rx_discards_phy: 0',
    '@@stat2', 'cpu  1600 0 700 8100 200 0 0 0 0 0',
    '@@netdev2', '  eth1: 1250001000 1010 1 25 0 0 0 0 2000 20 0 3 0 0 0 0',
    '@@softnet2', '00000200 0000000c 00000003', '00000100 00000000 00000000',
    '@@ethtool2 eth1', '     rx_out_of_buffer: 70', '     rx_discards_phy: 0',
    '@@meminfo', 'MemTotal: 16000000 kB', 'MemAvailable: 4000000 kB', 'SwapTotal: 1000 kB', 'SwapFree: 500 kB',
    '@@df', 'Filesystem 1024-blocks Used Available Capacity Mounted on',
    '/dev/sda1 100 97 3 97% /', 'tmpfs 100 100 0 100% /run', '/dev/sdb1 100 40 60 40% /data',
    '@@nics', `eth0|up|1000|1500|igb|1.2||`, `eth1|up|${s.speed}|${s.mtu}|mlx5_core|28.39.1002|10.20.0.12/24`, 'eth2|down|-1|1500|mlx5_core|28.39.1002|',
    '@@inventory', 'kernel 6.1.0-18-amd64', 'os Debian GNU/Linux 12 (bookworm)', 'cpu  AMD EPYC 7543 32-Core Processor',
    '@@top', 'mx 180.0 2.1', 'python3 12.5 0.4',
    '@@dmesg', '[ 3000.000000] mlx5_core 0000:41:00.0: link down', '[ 7000.100000] mlx5_core 0000:41:00.0 eth1: Link up',
    '[ 7100.200000] NETDEV WATCHDOG: eth1 (mlx5_core): transmit queue 3 timed out', '',
  ].join('\n');
  writeFileSync(join(dir, '10.0.0.1.out'), canned({ speed: 25000, mtu: 9000 }));   // reached at its addr=
  writeFileSync(join(dir, 'slow.out'), canned({ speed: 10000, mtu: 1500 }));
  writeFileSync(join(dir, 'ssh'), [
    '#!/bin/sh',
    'while [ $# -gt 0 ]; do case "$1" in -o) shift 2;; *) break;; esac; done',
    'host=${1#*@}; shift',
    '[ "$host" = down ] && { echo "ssh: connect to host down port 22: No route to host" >&2; exit 255; }',
    'case "$*" in *python3*) exec sh -c "$*";; esac',
    '[ -f "$(dirname "$0")/$host.out" ] && { cat >/dev/null; cat "$(dirname "$0")/$host.out"; exit 0; }',
    'exec sh -c "$*"', ''].join('\n'));
  chmodSync(join(dir, 'ssh'), 0o755);
  // why-slow's --json, as a stand-in: one critical finding.
  writeFileSync(join(dir, 'why_slow.py'), 'import json\nprint(json.dumps({"findings": [{"severity": "INFO", "title": "fine"}, '
    + '{"severity": "CRITICAL", "title": "memory exhausted", "detail": "MemAvailable 412 MB of 62.7 GB"}]}))\n');
  writeFileSync(join(dir, 'hosts.txt'), '# the layout\nfast=10.0.0.1 gbps=25 nic=eth1\nslow gbps=25 nic=10.20.\nlocal=127.0.0.1\ndown\n');
  const dcprobe = (args) => {
    const run = spawnSync('python3', [join(root, 'tools/dcprobe'), ...args, '--ssh', join(dir, 'ssh')],
                          { encoding: 'utf8', cwd: dir });
    return { err: run.stderr || '', code: run.status, text: () => readFileSync(join(dir, 'status.tsv'), 'utf8') };
  };
  const scan = dcprobe(['scan', '--servers', 'hosts.txt', '-o', 'status.tsv', '--why-slow', '--why-slow-file', 'why_slow.py',
    '--mtu', '9000', '--dmesg-since', '3600']);
  const text = scan.text();
  const value = (test, host, extra = '') => {
    const m = new RegExp(`^${test}\\t${host}\\t("[^"]*"|\\S+)\\tat=\\S+${extra}`, 'm').exec(text);
    return m ? m[1].replace(/^"|"$/g, '') : undefined;
  };
  eq(scan.code, 1, 'dcprobe scan exits 1 when a host does not answer');
  eq([value('probe_reach', 'down'), value('probe_why', 'down')], ['FAIL', 'ssh: connect to host down port 22: No route to host'],
     'a host that does not answer is a sample, with ssh’s reason -- never a gap');
  eq(['fast', 'slow', 'local'].map((h) => value('probe_reach', h)), ['PASS', 'PASS', 'PASS'], 'the rest answered');
  ok(Math.abs(Number(value('host_cpu_pct', 'fast')) - 80) < 1e-6 && Math.abs(Number(value('host_iowait_pct', 'fast')) - 10) < 1e-6,
     'CPU busy over the sample, iowait apart: 800 of 1000 jiffies busy, 100 waiting');
  eq([value('host_load1', 'fast'), value('host_load_per_core', 'fast')], ['6', '1.5'], 'load, and load a core');
  eq([value('host_mem_pct', 'fast'), value('host_swap_pct', 'fast'), value('inv_mem_gb', 'fast')], ['75', '50', '15'],
     'memory from MemAvailable, swap, and the box’s memory');
  ok(/^host_disk_pct\tfast\t97\tat=\S+\tmount=\/$/m.test(text), 'the fullest disk, tmpfs and /run aside');
  eq([value('host_softnet_drop_ps', 'fast'), value('host_softnet_squeeze_ps', 'fast')], ['10', '0'], 'the kernel’s backlog drops over the sample');
  ok(value('nic_rx_gbps', 'fast', '\\tnic=eth1') === '10' && value('nic_rx_drop_ps', 'fast', '\\tnic=eth1') === '20'
     && value('nic_tx_drop_ps', 'fast', '\\tnic=eth1') === '3' && value('nic_err_ps', 'fast', '\\tnic=eth1') === '1'
     && value('nic_ring_drop_ps', 'fast', '\\tnic=eth1') === '60', 'each NIC: what it moved, dropped and errored, and its ring drops, a second');
  ok(!/\tnic=eth0/.test(text.split('\n').filter((l) => /\t(fast|slow)\t/.test(l)).join('\n')), 'nic= judges only the NICs it names');
  eq(value('nic_check', 'fast'), 'PASS', 'at the layout’s 25G and the run’s MTU: as the layout says');
  ok(/^nic_check\tslow\tFAIL\tat=\S+\twhy="eth1 at 10G, the layout says 25G; eth1 MTU 1500, the run's is 9000"$/m.test(text),
     'a NIC slower than the layout, at another MTU: FAIL, and why');
  eq([value('inv_kernel', 'fast'), value('inv_os', 'fast'), value('inv_cpu', 'fast'), value('inv_cores', 'fast'),
    value('inv_nic_fw', 'fast', '\\tnic=eth1')],
  ['6.1.0-18-amd64', 'Debian GNU/Linux 12 (bookworm)', 'AMD EPYC 7543 32-Core Processor', '4', '28.39.1002'], 'what the host is');
  eq(value('host_top', 'fast'), 'mx 180.0% · python3 12.5%', 'its busiest processes');
  eq([value('host_kernel_errors', 'fast'), value('host_kernel_last', 'fast')], ['2', 'NETDEV WATCHDOG: eth1 (mlx5_core): transmit queue 3 timed out'],
     'kernel errors in the last hour, by their stamp against the uptime, and the last of them');
  eq([value('whyslow_verdict', 'fast'), value('whyslow_top', 'fast')], ['FAIL', 'memory exhausted: MemAvailable 412 MB of 62.7 GB'],
     'why-slow’s worst finding is the verdict, its first serious one kept');
  ok(Number(value('host_uptime_h', 'local')) > 0 && value('inv_kernel', 'local'), 'and this machine, probed for real');

  // The viewer reads every line of it, and the Findings list knows what each reports.
  const raw = new Map();
  const warnings = [];
  parseResults(text, raw, warnings, 'status.tsv');
  eq(warnings, [], 'a file the viewer reads without a warning');
  const byName = new Map([...raw.values()].map((o) => [o.name, o]));
  eq(['nic_rx_drop_ps', 'host_kernel_errors', 'nic_check', 'whyslow_verdict', 'host_cpu_pct'].map((n) => byName.get(n).meta.finding || ''),
     ['drops', 'errors', 'verdict', 'verdict', ''], 'drops, errors and verdicts say so for Findings; a gauge does not');
  eq(byName.get('host_cpu_pct').meta.agg, 'last', 'a watch file reads as now');

  // preflight: what would stop a run, host by host.
  writeFileSync(join(dir, 'pre.txt'), 'local=127.0.0.1\ndown\n');
  const pre = dcprobe(['preflight', '--servers', 'pre.txt', '-o', 'status.tsv', '--tools', 'sh,no-such-tool', '--ports', '1']);
  const preText = pre.text();
  ok(pre.code === 1 && /^preflight\tlocal\tFAIL\tat=\S+\twhy="no no-such-tool"$/m.test(preText)
     && /^preflight\tdown\tFAIL\tat=\S+\twhy="ssh: connect to host down port 22: No route to host"$/m.test(preText),
     `preflight: a missing tool, a host that does not answer  (${preText.split('\n').filter((l) => l.startsWith('preflight')).join(' | ')})`);
  ok(/^pre_skew_ms\tlocal\t[\d.]+\tat=\S+\tssh_ms=\d+$/m.test(preText) && /^pre_nofile\tlocal\t\d+/m.test(preText), 'the clock, and open files allowed');
  const preRaw = new Map();
  const preWarn = [];
  parseResults(preText, preRaw, preWarn, 'preflight.tsv');
  eq(preWarn, [], 'read without a warning too');

  // diff: what changed between two scans.
  writeFileSync(join(dir, 'later.tsv'), text.replace(/6\.1\.0-18-amd64/g, '6.1.0-21-amd64'));
  const diff = spawnSync('python3', [join(root, 'tools/dcprobe'), 'diff', join(dir, 'status.tsv'), join(dir, 'later.tsv')], { encoding: 'utf8' });
  ok(diff.status === 0 || diff.status === 1, 'diff runs');
  writeFileSync(join(dir, 'status.tsv'), text);
  const changed = spawnSync('python3', [join(root, 'tools/dcprobe'), 'diff', join(dir, 'status.tsv'), join(dir, 'later.tsv'), '-o', join(dir, 'chg.tsv')], { encoding: 'utf8' });
  ok(changed.status === 1 && /^fast\n  kernel: 6\.1\.0-18-amd64 -> 6\.1\.0-21-amd64$/m.test(changed.stdout)
     && /^probe_changed\tfast\t1\tat=\S+\twhat="kernel: 6\.1\.0-18-amd64 -> 6\.1\.0-21-amd64"$/m.test(readFileSync(join(dir, 'chg.tsv'), 'utf8')),
     `diff names what changed, host by host, and as a metric  (${changed.stdout.trim().split('\n').slice(0, 3).join(' | ')})`);
  // 256 hosts at once by default, as many as open files allow: under a
  // tight ulimit it says so and probes fewer at once -- every host still.
  ok(/--jobs JOBS\s+hosts probed at once \(default 256\)/.test(spawnSync('python3', [join(root, 'tools/dcprobe'), 'scan', '--help'], { encoding: 'utf8' }).stdout),
     'dcprobe probes 256 hosts at once by default');
  writeFileSync(join(dir, 'many.txt'), `${Array.from({ length: 120 }, (_, i) => `h${i}=127.0.0.1`).join('\n')}\n`);
  const tight = spawnSync('bash', ['-c', `ulimit -n 300 && python3 ${join(root, 'tools/dcprobe')} scan --servers many.txt -o many.tsv --sample 0.2 --ssh ${join(dir, 'ssh')}`],
                          { encoding: 'utf8', cwd: dir });
  ok(tight.status === 0 && /open files are limited to 300 here, so 59 hosts at once rather than 120/.test(tight.stderr)
     && (readFileSync(join(dir, 'many.tsv'), 'utf8').match(/^probe_reach\t\S+\tPASS/gm) || []).length === 120,
     `under ulimit -n 300: fewer at once, said so, and all 120 probed  (${tight.stderr.split('\n')[0]})`);
  const roomy = spawnSync('bash', ['-c', `ulimit -n 300 && python3 ${join(root, 'tools/dcprobe')} scan --servers hosts.txt -o status.tsv --quiet --ssh ${join(dir, 'ssh')}`],
                          { encoding: 'utf8', cwd: dir });
  ok(!/open files are limited/.test(roomy.stderr), 'and nothing said when the fleet fits anyway');
  writeFileSync(join(dir, 'status.tsv'), text);

  // --model: the layout, whole, in the results, as the viewer reads it back.
  writeFileSync(join(dir, 'model.dc'), 'dc D\r\n  rack r u=10\n\n    node fast\n');
  writeFileSync(join(dir, 'named.txt'), '# layout: floor.dc\nlocal=127.0.0.1\n');
  const stampedScan = dcprobe(['scan', '--servers', 'named.txt', '--model', 'model.dc', '-o', 'status.tsv']);
  const stamped = readStamp(stampedScan.text());
  ok(stampedScan.code === 0 && stamped.model.intact && stamped.model.name === 'floor.dc'
     && stamped.model.sha256 === layoutSha('dc D\n  rack r u=10\n\n    node fast\n') && stamped.model.text === 'dc D\n  rack r u=10\n\n    node fast\n',
     'dcprobe --model: the layout in the results, whole, named by hosts.txt, with the sha256 the viewer checks');
  ok(stamped.run.tool === 'dcprobe scan' && /^\d{4}-\d\d-\d\dT[\d:]+Z$/.test(stamped.run.made), 'and how it was made');
  const stampedRaw = new Map();
  const stampedWarn = [];
  parseResults(stampedScan.text(), stampedRaw, stampedWarn, 'host_status.tsv');
  eq(stampedWarn, [], 'a stamped scan reads without a warning');
  writeFileSync(join(dir, 'status.tsv'), text);

  // Read back on a floor plan: the lists worth a look.
  const floor = parseLayout(['dc D', '  rack r u=10', '    node fast role=server', '    node slow role=server', '    node local role=server',
    '    node down role=server'].join('\n'));
  const scanRaw = new Map();
  parseResults(text, scanRaw, [], 'host_status.tsv');
  const bound = new Map([...scanRaw.values()].map((o) => [o.name, bindOverlay(o, floor)]));
  const summary = probeSummary(bound, floor);
  eq([summary.probed, summary.answered], [4, 3], 'four probed, three answered');
  const group = (key) => (summary.groups.find((g) => g.key === key) || { hosts: [] }).hosts.map((h) => `${h.el.name}: ${h.text}`);
  eq(group('unreachable'), ['down: FAIL -- ssh: connect to host down port 22: No route to host'], 'who did not answer, and why');
  eq(group('nic'), ["slow: FAIL -- eth1 at 10G, the layout says 25G; eth1 MTU 1500, the run's is 9000"], 'whose NIC is not as the layout says, and how');
  eq(group('whyslow').map((t) => t.split(' -- ')[0]), ['fast: FAIL', 'slow: FAIL', 'local: FAIL'], 'why-slow’s failures, on every host it ran on');
  ok(group('disk').some((t) => /^fast: 97% -- /.test(t) || t === 'fast: 97%'), 'a disk nearly full');
  ok(group('kernel').some((t) => t.startsWith('fast: 2 -- NETDEV WATCHDOG')), 'kernel errors, with the last');
  eq(summary.groups[0].severity, 'critical', 'the serious lists first');
  eq(probeSummary(new Map(), floor), null, 'no scan, no summary');

  rmSync(dir, { recursive: true, force: true });
}

// ---------------------------------------------------------------- mx export
// matrix_orchestrator writes this format itself (`mx export`), so there is no
// importer to test -- what has to hold is that its output parses, binds and
// reads correctly here. The fixtures are real `mx export` output from agents
// run over loopback, in both the tab-separated and NDJSON forms.
{
  const flat = parseLayout(readFileSync(join(root, 'examples/hostnames.dc'), 'utf8'));
  for (const [name, file] of [['tsv', 'results.tsv'], ['ndjson', 'results.ndjson']]) {
    const warnings = [];
    const overlays = parseResults(
      readFileSync(join(root, 'tests/fixtures/mx-export', file), 'utf8'),
      new Map(), warnings);
    eq(warnings, [], `mx export ${name} parses clean`);
    ok(overlays.has('mx_pps') && overlays.has('mx_loss'),
       `mx export ${name} declares the headline overlays`);

    const pps = bindOverlay(overlays.get('mx_pps'), flat);
    eq(pps.unresolved, [], `every mx export ${name} target resolves in the layout`);
    eq(pps.unit, 'pps', `mx export ${name} carries units`);
    // A label with a space in it survives both forms intact.
    eq(pps.label, 'Requests sent', `mx export ${name} carries a readable label`);
    ok(pps.invert && pps.palette === 'health',
       `higher=good picks the health ramp for ${name}`);
    const host = flat.resolve('wr01r01u01');
    ok(overlayValue(pps, host).value > 1000, `mx export ${name} value lands on its node`);

    // Per-flow samples live under their own test, so a mean over the per-host
    // overlay can never quietly include per-peer rows.
    const peerLoss = bindOverlay(overlays.get('mx_peer_loss'), flat);
    eq(peerLoss.agg, 'max', `mx_peer_loss asks for max, the worst peer (${name})`);
    ok(overlays.get('mx_peer_loss').samples.every((sm) => sm.meta && sm.meta.peer),
       `every per-flow sample names its peer (${name})`);

    // A host in the matrix that never reported is exported as a state, which
    // is the one thing its (absent) report could not say.
    const state = bindOverlay(overlays.get('mx_state'), flat);
    ok(!state.numeric, `mx_state is a label overlay (${name})`);
    eq(overlayValue(state, flat.resolve('wr01r02u01')).value, 'NO-DATA',
       `a silent host is visible on the floor plan (${name})`);

    // An overlay appears only when the number behind it was measured, which
    // is the whole reason this export exists rather than an importer. In
    // this run wr01r02u01 never reported, so nobody can say how much of its
    // peers' traffic arrived -- and the loss split is absent rather than
    // guessed. The half that IS known from a host's own rows is present.
    ok(overlays.has('mx_request_gbps'),
       `requests on the wire are known from the host's own rows (${name})`);
    ok(!overlays.has('mx_forward_loss') && !overlays.has('mx_return_loss'),
       `the loss split stays out when a peer never reported (${name})`);
    const req = bindOverlay(overlays.get('mx_request_gbps'), flat);
    eq(req.unit, 'Gb/s', `mx_request_gbps carries its unit (${name})`);
    ok(overlayValue(req, host).value > 0, `and lands on its node (${name})`);
    // Nothing is exported as a zero it did not measure.
    for (const test of ['mx_served_pps', 'mx_egress_gbps', 'mx_request_gbps']) {
      ok(overlays.get(test).samples.every((sm) => sm.value !== 0),
         `${test} invents no zero (${name})`);
    }

    // Every overlay arrives dressed for display: the viewer should never
    // have to guess a precision, and a percentage should not auto-fit to
    // whatever this run happened to produce.
    const rel = bindOverlay(overlays.get('mx_rel_median'), flat);
    eq([rel.palette, rel.min, rel.max, rel.agg], ['rdbu', 0, 200, 'median'],
       `mx_rel_median diverges around 100% and a rack answers with its median (${name})`);
    const cpu = bindOverlay(overlays.get('mx_cpu'), flat);
    eq([cpu.min, cpu.max], [0, 100], `mx_cpu is pinned to its real scale (${name})`);
    ok(!cpu.autoDomain, `and does not auto-fit to the run (${name})`);
    eq(bindOverlay(overlays.get('mx_agent_cpu'), flat).agg, 'max',
       `the busiest worker stays the busiest when a rack collapses (${name})`);
    eq(bindOverlay(overlays.get('mx_rtt_p99'), flat).agg, 'max',
       `so does the worst peer's tail (${name})`);
    for (const test of ['mx_pps', 'mx_loss', 'mx_rtt_p99', 'mx_cpu']) {
      ok(overlays.get(test).meta.decimals !== undefined,
         `${test} states its precision (${name})`);
    }
  }
}

// ------------------------------------------------------------------- reckon
// binnacle's `reckon` grades a run against the hardware a layout declares and
// writes this format itself, the way `mx export` does. The fixture is reckon
// over a real mx run on loopback, graded against examples/mx/floor.dc, so
// what has to hold is that it parses, lands on the floor whose hardware it
// read, and carries what each overlay needs to read on its own.
{
  const floor = parseLayout(readFileSync(join(root, 'examples/mx/floor.dc'), 'utf8'));
  // The hardware is plain attributes: the viewer carries them, inherited, and
  // asks nothing more of them -- no warning, no new syntax.
  const server = floor.resolve('wr01r02u01');
  eq([server.attrsEff.nic_gbps, server.parent.attrsEff.uplinks,
      server.parent.attrsEff.uplink_gbps], ['25', '4', '100'],
     'the demo floor declares its hardware by inheritance');

  const warnings = [];
  const overlays = parseResults(
    readFileSync(join(root, 'tests/fixtures/reckon-overlay.tsv'), 'utf8'), new Map(), warnings);
  eq(warnings, [], 'the reckon overlay parses clean');
  for (const test of ['reckon_efficiency', 'reckon_expected', 'reckon_achieved',
                      'reckon_limit', 'reckon_verdict', 'reckon_nic_gbps',
                      'reckon_peer_efficiency'])
    ok(overlays.has(test), `reckon declares ${test}`);

  const eff = bindOverlay(overlays.get('reckon_efficiency'), floor);
  eq(eff.unresolved, [], 'every reckon target resolves in the floor it was graded against');
  eq([eff.unit, eff.palette, eff.min, eff.max, eff.agg], ['%', 'rdbu', 0, 200, 'median'],
     'efficiency diverges around 100%, as mx_achieved does');
  ok(overlayValue(eff, floor.resolve('wr01r01u01')).value > 90, 'and lands on its node');
  eq(bindOverlay(overlays.get('reckon_expected'), floor).unit, 'pps',
     'an mx run is expected in packets per second');

  // A label overlay, and a rack reads as its worst host: the one whose report
  // never arrived stays visible with the rack collapsed.
  const verdict = bindOverlay(overlays.get('reckon_verdict'), floor);
  ok(!verdict.numeric, 'reckon_verdict is a label overlay');
  const silent = floor.resolve('wr01r02u02');
  eq(overlayValue(verdict, silent).value, 'NO-DATA', 'a host that never reported says so');
  eq(overlayValue(verdict, silent.parent).value, 'NO-DATA',
     'and its rack still shows it, collapsed');

  const nic = bindOverlay(overlays.get('reckon_nic_gbps'), floor);
  eq(nic.unit, 'Gb/s', 'the NIC speed the model used carries its unit');
  eq(overlayValue(nic, server).value, 25, "and is the layout's own figure");
  ok(overlays.get('reckon_nic_gbps').samples.every((sm) => sm.meta.source === 'layout'),
     'and says where it came from');

  ok(overlays.get('reckon_peer_efficiency').samples.every((sm) => sm.meta && sm.meta.peer),
     'every per-flow sample names its peer');
  for (const [name, ov] of overlays)
    ok(ov.samples.every((sm) => sm.meta.run === 'loopback'), `${name} is tagged with its run`);

  // A second real run, reckoned with the one above as its --baseline: what
  // changed, in points, centred on "no change". The host that never reported
  // in the first run was still graded there on its peers' flows into it, so
  // it has a change; a value is the difference of two efficiencies, so it
  // can be negative, and a negative value has to paint, not be dropped.
  const changeWarnings = [];
  const changed = parseResults(
    readFileSync(join(root, 'tests/fixtures/reckon-change-overlay.tsv'), 'utf8'), new Map(),
    changeWarnings);
  eq(changeWarnings, [], 'the reckon change overlay parses clean');
  const change = bindOverlay(changed.get('reckon_change'), floor);
  eq(change.unresolved, [], 'every change target resolves in the floor');
  eq([change.unit, change.palette, change.min, change.max, change.agg],
     ['points', 'rdbu', -50, 50, 'median'], 'the change diverges around no change');
  eq(changed.get('reckon_change').meta.label, 'Efficiency change since run loopback',
     'and names the run it is measured from');
  ok(changed.get('reckon_change').samples.every((sm) => Number.isFinite(Number(sm.meta.then))),
     'every change carries what it was then');
  const fell = changed.get('reckon_change').samples.find((sm) => Number(sm.value) < 0);
  ok(fell, 'the fixture holds a fall');
  ok(overlayValue(change, floor.resolve(fell.target)).value < 0, 'and a fall paints as one');
  ok(changed.get('reckon_peer_change').samples.every((sm) => sm.meta.peer),
     'every per-flow change names its peer');
}

// ------------------------------------------------------------- examples/mx
// The demo pair is documentation that runs: floor.dc uses every construct the
// format has, and mx-results.tsv is real `mx export` output over it. If either
// drifts out of agreement with the other, the demo silently stops demoing.
{
  const floor = parseLayout(readFileSync(join(root, 'examples/mx/floor.dc'), 'utf8'));
  eq(floor.warnings, [], 'examples/mx/floor.dc parses clean');
  ok(floor.links.length > 300, `and wires its four nets (${floor.links.length} cables)`);
  eq([...floor.nets.keys()], ['data', 'uplink', 'mgmt', 'storage'], 'all four nets declared');
  // The pair rule wires the halls' ToRs to each other: 8 pairs, plus the
  // service cage's 5-link chain. It read 0 before zero-wire rules warned.
  eq(floor.links.filter((l) => l.net === 'mgmt').length, 13, 'the mgmt pair rule wires');

  const iperfFloor = parseLayout(readFileSync(join(root, 'examples/iperf/floor.dc'), 'utf8'));
  eq(iperfFloor.warnings, [], 'examples/iperf/floor.dc parses clean');
  ok(iperfFloor.links.length > 100, `and wires its five nets (${iperfFloor.links.length} cables)`);
  // Every naming form the layout uses has to be reachable from a results file.
  for (const target of ['wr01r01u01', 'wr01r09d01', 'wr02r01u11', 'sp1', 'web-1'])
    ok(floor.resolve(target), `${target} resolves in the demo floor`);

  const warnings = [];
  const demo = parseResults(
    readFileSync(join(root, 'examples/mx/mx-results.tsv'), 'utf8'), new Map(), warnings);
  eq(warnings, [], 'examples/mx/mx-results.tsv parses clean');
  for (const test of ['mx_pps', 'mx_rel_median', 'mx_line_util', 'mx_coverage',
                      'mx_forward_loss', 'mx_return_loss', 'mx_state', 'mx_peer_loss'])
    ok(demo.has(test), `the demo run carries ${test}`);

  const rel = bindOverlay(demo.get('mx_rel_median'), floor);
  eq(rel.unresolved, [], 'every demo sample lands on an element');
  // The slow rack is the point of the overlay: collapsed, it aggregates by
  // median, so it stays slow instead of averaging back to healthy.
  eq(overlayValue(rel, floor.resolve('wr01/A/r03')).value, 60, 'the slow rack reads 60%');
  eq(overlayValue(rel, floor.resolve('wr01/A/r01')).value, 100, 'a healthy rack reads 100%');

  const state = bindOverlay(demo.get('mx_state'), floor);
  eq(overlayValue(state, floor.resolve('wr01r04u06')).value, 'NO-DATA', 'the host that never started');
  eq(overlayValue(state, floor.resolve('wr01r04u05')).value, 'SILENT', 'the host that went quiet');
}

// ------------------------------------------------------------- file browser
eq(classify('floor.dc'), 'layout', 'a .dc is a layout');
eq(classify('FLOOR.LAYOUT'), 'layout', 'extensions are matched case-insensitively');
eq(classify('mx-run.tsv'), 'results', 'a .tsv is results');
eq(classify('notes.md'), 'other', 'anything else is neither');
eq(classify('archive.tsv.gz'), 'other', 'the extension has to be the last one');

// The extension is a hint for the listing and never the decision. Which
// reader a file gets is worked out from what is inside it, so a table written
// to `today.log`, `metrics.dat` or a file with no extension at all is the
// same table it would be in `today.tsv` -- and a viewer that will not open it
// is telling somebody their own data file is not one, on the evidence of its
// name.
eq(classify('today.log'), 'results', 'a log is where a table usually ends up');
eq(classify('metrics.dat'), 'results', 'and so is a .dat');
eq(classify('run47'), 'results', 'a file with no extension is offered, not hidden');
eq(classify('.gitignore'), 'other', 'though a dotfile is configuration, and stays out of the listing');
ok(readable('notes.md') && readable('run47') && readable('weird.qqq'),
   'anything that could be text can be opened');
ok(!readable('photo.png') && !readable('archive.tsv.gz') && !readable('lib.so'),
   'and only what cannot be text is refused');
ok(namedAsData('run.tsv') && namedAsData('today.log'), 'a name can say "data"');
ok(!namedAsData('run47') && !namedAsData('floor.dc'), 'or say nothing at all');

// What a name that says nothing leaves to the contents: a floor plan called
// `floor` is a floor plan, not a results file that turns out to hold nothing.
ok(looksLikeLayout('# a comment first\ndc DC1 name="X"\n  room R1\n'), 'a layout opens with its root');
ok(looksLikeLayout('title My Floor\ndc DC1\n'), 'or with a title line');
ok(!looksLikeLayout('1\thost_1\t5\n'), 'a table does not');
ok(!looksLikeLayout('temp_c\tu01\t26\n'), 'and neither does a results file');

eq(formatSize(0), '0 B', 'zero bytes');
eq(formatSize(1023), '1023 B', 'under a kilobyte stays in bytes');
eq(formatSize(1024), '1.0 KB', 'a kilobyte');
eq(formatSize(5 * 1024 * 1024 + 512 * 1024), '5.5 MB', 'megabytes keep a decimal');
eq(formatSize(300 * 1024 * 1024), '300 MB', 'past ten the decimal is noise');
eq(formatSize(undefined), '', 'an unread size prints nothing');

eq(sortEntries([
  { kind: 'file', name: 'b.tsv' },
  { kind: 'dir', name: 'zed' },
  { kind: 'file', name: 'a10.tsv' },
  { kind: 'file', name: 'a9.tsv' },
  { kind: 'dir', name: 'apples' },
]).map((e) => e.name), ['apples', 'zed', 'a9.tsv', 'a10.tsv', 'b.tsv'],
  'directories first, then names in numeric order');

ok(matchesFilter('mx-run-01.tsv', 'run'), 'a plain term is a substring');
ok(matchesFilter('MX-RUN.tsv', 'mx'), 'and case-insensitive');
ok(!matchesFilter('iperf.tsv', 'mx'), 'a term that is not there does not match');
ok(matchesFilter('anything', ''), 'an empty filter matches everything');
ok(matchesFilter('mx-run.tsv', 'mx*.tsv'), 'a * turns it into a glob');
ok(!matchesFilter('mx-run.tsv.bak', 'mx*.tsv'), 'and a glob is anchored at both ends');
ok(matchesFilter('r01.dc', 'r0?.dc'), '? is one character');
ok(matchesFilter('mx.run.tsv', 'mx.*'), 'a glob matches through a literal dot');
ok(!matchesFilter('mxrun.tsv', 'mx.*'), 'and that dot has to be there: it is not any-character');

{
  // The webkitdirectory fallback: one flat list, paths leading with the
  // chosen folder's own name, becomes the tree the panel walks.
  const file = (path, size) => ({ name: path.split('/').pop(), size, webkitRelativePath: path });
  const root = treeFromFiles([
    file('runs/floor.dc', 120),
    file('runs/mx/one.tsv', 4096),
    file('runs/mx/two.tsv', 8192),
    file('runs/README.md', 10),
  ]);
  eq(root.name, 'runs', 'the chosen folder is the root');
  eq(sortEntries([...root.children.values()]).map((e) => e.name), ['mx', 'floor.dc', 'README.md'],
    'the root holds one subdirectory and two files');
  const mx = root.children.get('mx');
  eq(mx.kind, 'dir', 'the subdirectory is a directory');
  eq([...mx.children.keys()], ['one.tsv', 'two.tsv'], 'and holds its own files');
  eq(mx.children.get('two.tsv').size, 8192, 'sizes come free with a FileList');

  // A plain multi-file selection carries no paths at all: everything is at
  // the root, and the root has no name to show.
  const flat = treeFromFiles([{ name: 'a.tsv', size: 1 }, { name: 'b.dc', size: 2 }]);
  eq(flat.name, '', 'no relative paths means an unnamed root');
  eq([...flat.children.keys()], ['a.tsv', 'b.dc'], 'with both files directly inside');
}

// ------------------------------------------------------- yes, no, and rubbish
// `=== 'true'` used to be the whole vocabulary for a flag, so every other
// spelling of yes meant no -- `show=yes` hid the net it asked to show.
{
  const floor = ['dc D', '  room R', '    rack r1 u=4', '      node tor at=4 role=tor',
                 '      node u[01..02] role=server'].join('\n');
  const netOf = (flag) => {
    const m = parseLayout(`${floor}\nnet data ${flag}\nlink data role=server role=tor scope=rack`);
    return [...m.nets.values()][0].enabled;
  };
  for (const yes of ['show=true', 'show=yes', 'show=y', 'show=on', 'show=1', 'on=yes']) {
    eq(netOf(yes), true, `${yes} shows the net`);
  }
  for (const no of ['show=false', 'show=no', 'show=n', 'show=off', 'show=0', 'on=no']) {
    eq(netOf(no), false, `${no} hides it`);
  }
  const odd = parseLayout(`${floor}\nnet data show=maybe\nlink data role=server role=tor scope=rack`);
  ok(odd.warnings.some((w) => w.includes('neither yes nor no')),
     'and a value that is neither says so rather than quietly meaning no');

  // The same for an overlay's invert=, and a min/max that is not a number at
  // all: NaN used to reach the ramp, where it paints everything one grey.
  const bound = (meta) => bindOverlay(parseResults(
    `!test t ${meta}\nt\tD/R/r1/u01\t10\nt\tD/R/r1/u02\t20\n`).get('t'),
    parseLayout(floor));
  eq(bound('invert=yes').invert, true, 'invert=yes inverts');
  eq(bound('invert=1').invert, true, 'so does invert=1');
  eq(bound('invert=no').invert, false, 'invert=no does not');
  eq(bound('min=abc').min, 10, 'a min that is not a number leaves the data domain alone');
  eq(bound('min=abc').autoDomain, true, 'and does not count as having set one');
  eq(bound('decimals=abc').decimals, null, 'nor does a decimals that is not a number');
  eq(bound('min=0 max=100').min, 0, 'a real min still overrides');
  eq(bound('min=0 max=100').autoDomain, false, 'and does count');
}

// ------------------------------------------------ placeholders that resolve
// A `{placeholder}` naming something not in scope used to reach the floor
// plan as literal text -- an element actually called `p{i}`, repeated under
// every parent, or a server named `{rak}u15`.
{
  const warnsOf = (src) => parseLayout(src).warnings.filter((w) => w.includes('placeholder'));

  // The forms the README documents all resolve, and say nothing.
  eq(warnsOf(['dc D', '  room wr12', '    rack r06 u=42',
              '      node [7..9] id=u{id} at={id} name={room}{rack}u{id} +row-{i}'].join('\n')),
     [], 'every documented placeholder resolves');

  const typo = warnsOf(['dc D', '  room wr12', '    rack r06 u=42',
                        '      node [1..20] name={rak}'].join('\n'));
  eq(typo.length, 1, 'a misspelt placeholder is reported once, not once per element');
  ok(typo[0].includes('{rack}'), 'and the message lists the names that would have worked');

  // {id} and {i} belong to an attribute: the id spec is substituted before
  // the ids exist, so a placeholder there can never resolve.
  const inSpec = warnsOf(['dc D', '  rack r[1..2] u=4', '    node p{i} at=1'].join('\n'));
  eq(inSpec.length, 1, 'a placeholder in an id spec is reported once across every parent');
  ok(inSpec[0].startsWith('line 3: id '), 'and names the id as where it sits');

  eq(warnsOf(['dc D', '  rack r[1..2] u=42', '    node [1..2] name={rak} +t{nope}'].join('\n')).length,
     2, 'two different mistakes on one line are two warnings');

  // A kind names the nearest element of that kind, and on its own line that
  // is the element itself: `{dcm}` on a dcm line used to reach the floor as
  // literal text, so `name=dcm-{dcm}` named every dcm "dcm-{dcm}".
  const own = parseLayout(['dc D', '  dcm [1,2] name=dcm-{dcm}', '    rack r1 name={dcm}-{rack}'].join('\n'));
  eq(own.warnings, [], "a placeholder for the line's own kind resolves");
  eq(own.all.filter((e) => e.kind === 'dcm').map((e) => e.name), ['dcm-1', 'dcm-2'],
     'dcm [1,2] name=dcm-{dcm} names dcm-1 and dcm-2');
  eq(own.all.filter((e) => e.kind === 'rack').map((e) => e.name), ['1-r1', '2-r1'],
     'the lines below still see it, beside their own kind');
  eq(parseLayout('dc D\n  dcm [1,2] name=dcm{dcm}\n').all.slice(1).map((e) => e.name), ['dcm1', 'dcm2'],
     'nothing is added between the text and the id: the hyphen is written');
  eq(parseLayout('dc D\n  pod A\n    pod B name={pod}\n      node n name={pod}\n').all.map((e) => e.name),
     ['D', 'A', 'B', 'B'], 'the nearest pod is the line itself, then the closest one around it');
  eq(parseLayout('dc D\n  parent P name={parent}\n').all[1].name, 'D',
     'a kind called like a built-in placeholder does not hide it');
  eq(warnsOf('dc D\n  dcm d{dcm}\n').length, 1, 'an id spec still cannot name the element it is creating');

  // {seq} counts on across every copy of a line, where {i} restarts under
  // each parent: racks numbered through the rows from one rack line, rather
  // than one block per row with the numbers typed into each.
  const rows = parseLayout(['dc D', '  room H', '    row [1..4]',
    '      rack [1..5] id=R{seq} u=42', '        node u[01..02] name={rack}{id}'].join('\n'));
  eq(rows.warnings, [], '{seq} resolves on an attribute');
  eq(rows.all.filter((e) => e.kind === 'row').map((r) => r.children.map((c) => c.id).join(' ')),
     ['R1 R2 R3 R4 R5', 'R6 R7 R8 R9 R10', 'R11 R12 R13 R14 R15', 'R16 R17 R18 R19 R20'],
     'four rows of five racks are numbered 1-5, 6-10, 11-15, 16-20');
  eq(rows.resolve('R12/u02') && rows.resolve('R12/u02').name, 'R12u02',
     'and the lines below see the number the rack was given');
  eq(parseLayout('dc D\n  row [1..2]\n    rack [1..3] id=R{seq:2}\n').all.filter((e) => e.kind === 'rack')
    .map((e) => e.id), ['R01', 'R02', 'R03', 'R04', 'R05', 'R06'], '{seq:2} pads to two digits, as R[01..06] would');
  // A row's rack line split in three, so the middle four racks can hold
  // something else, still numbers straight through: lines of one kind side
  // by side in one block share their count.
  const split = parseLayout(['dc D', '  row [1..2]', '    rack [1..8] id=R{seq:2}',
    '    rack [1..4] id=R{seq:2} +network', '    rack [1..8] id=R{seq:2}'].join('\n'));
  eq(split.all.filter((e) => e.kind === 'row').map((r) => r.children.map((c) => c.id).join(' ')),
     ['R01 R02 R03 R04 R05 R06 R07 R08 R09 R10 R11 R12 R13 R14 R15 R16 R17 R18 R19 R20',
      'R21 R22 R23 R24 R25 R26 R27 R28 R29 R30 R31 R32 R33 R34 R35 R36 R37 R38 R39 R40'],
     'three rack lines in a row share one count: 1-20, then 21-40');
  eq(split.all.filter((e) => e.tags.has('network')).map((e) => e.id), ['R09', 'R10', 'R11', 'R12',
     'R29', 'R30', 'R31', 'R32'], 'with the middle four of each row the ones the middle line made');
  eq(parseLayout('dc D\n  row [1..2]\n    rack [1..2] id=R{seq}\n    rack [1..2] id=N{seq} seq=net\n').all
    .filter((e) => e.kind === 'rack').map((e) => e.id), ['R1', 'R2', 'N1', 'N2', 'R3', 'R4', 'N3', 'N4'],
     'seq= gives a line a count of its own');
  eq(parseLayout('dc D\n  row A\n    rack [1..2] id=R{seq} seq=all\n  row B\n    rack [1..2] id=R{seq} seq=all\n')
    .all.filter((e) => e.kind === 'rack').map((e) => e.id), ['R1', 'R2', 'R3', 'R4'],
     'and lines in different blocks with the same seq= share one');
  // seq=room names an enclosing kind: the count starts again in every room,
  // as scope=room groups a link rule -- rooms whose ids repeat under
  // different dcms included, which seq={room} would have run together.
  const perRoom = parseLayout(['system S', '  dcm [1..2]', '    room [1..2]', '      row [1..2]',
    '        rack [1..2] id=R{seq} seq=room', '        rack [1..1] id=R{seq} seq=room +mid',
    '        rack [1..2] id=R{seq} seq=room', '          node u[1..2] name=s{seq} seq=room'].join('\n'));
  eq(perRoom.warnings, [], 'seq= naming an enclosing kind parses clean');
  eq(perRoom.all.filter((e) => e.kind === 'room').map((room) => room.children.flatMap((r) => r.children)
    .map((k) => k.id).join(' ')), Array(4).fill('R1 R2 R3 R4 R5 R6 R7 R8 R9 R10'),
     'seq=room numbers the racks of every room from 1, across its rows and its three rack lines');
  // The server line sits under the third rack line only: two rows of two
  // racks of two servers is eight to a room, counted apart from the racks.
  eq(perRoom.byKey.get('S/2/2/2/R10/u2').name, 's8',
     'and what it counts is kept per kind: servers numbered per room keep their own count');
  eq(parseLayout('dc D\n  row [1..2]\n    rack [1..2] id=R{seq} seq=room\n').all
    .filter((e) => e.kind === 'rack').map((e) => e.id), ['R1', 'R2', 'R3', 'R4'],
     'with no room around it, seq=room is just a count called room');
  // if= makes a line's element only where it holds, so one block can give
  // the first row's rack 12 something the other rows' do not have. An
  // element not made gives its number back, so the numbers stay in order.
  const only = parseLayout(['dc D', '  room [1..2]', '    row [1..3]',
    '      rack [1..11] id=R{seq:2} seq=room u=42',
    '      rack 12 id=R{seq:2} seq=room u=42 if={row}=1', '        node g[1..3] role=server',
    '      rack 12 id=R{seq:2} seq=room u=42 if={row}!=1',
    '      rack [1..8] id=R{seq:2} seq=room u=42'].join('\n'));
  eq(only.warnings, [], 'if= parses clean');
  const rowsOf = (room) => only.all.filter((e) => e.kind === 'row' && e.parent.id === room);
  eq(rowsOf('1').map((r) => `${r.children.length} ${r.children[0].id}-${r.children[19].id}`),
     ['20 R01-R20', '20 R21-R40', '20 R41-R60'], 'every row still has twenty racks, numbered in order');
  eq(rowsOf('1').map((r) => `${r.children[11].id}:${r.children[11].children.length}`), ['R12:3', 'R32:0', 'R52:0'],
     'only the first row\u2019s rack 12 has anything in it');
  eq(rowsOf('2')[0].children[11].children.length, 3, 'in every room');
  layout(only.root);
  // Row 1's rack 12 holds three servers; row 2's stands empty.
  const [full, bare] = [rowsOf('1')[0].children[11], rowsOf('1')[1].children[11]];
  eq(full.children.length > 0 && bare.children.length === 0, true, 'one rack 12 full, one empty');
  eq(bare.box.h, full.box.h, 'an empty rack is drawn as tall as a full one');
  full.collapsed = true;
  layout(only.root);
  eq(full.box.h, 44, 'while a rack collapsed by hand keeps its compact size');
  full.collapsed = false;
  ok(only.all.every((e) => e.attrs.if === undefined), 'if= is not kept as an attribute of what it made');
  eq(parseLayout('dc D\n  row [1..4]\n    rack r if={row}=1|3\n').all.filter((e) => e.kind === 'rack')
    .map((e) => e.parent.id), ['1', '3'], 'a value may list alternatives with |');
  eq(parseLayout('dc D\n  row [1..4]\n    rack r if={row}=1,{rack}=r\n').all.filter((e) => e.kind === 'rack')
    .length, 1, 'and conditions joined by commas must all hold');
  eq(parseLayout('dc D\n  rack r u=12\n    node [1..12] id=u{id} if={id}=1*\n').all.filter((e) => e.kind === 'node')
    .map((e) => e.id), ['u1', 'u10', 'u11', 'u12'], 'a value with * or ? is a glob, as in a selector');
  ok(parseLayout('dc D\n  rack r\n    node [1..3] if=nonsense\n').warnings
    .some((w) => /if=nonsense: each condition is \{placeholder\}=value/.test(w)), 'a condition it cannot read is reported');
  eq(parseLayout('dc D\n  rack r\n    node [1..3] if=nonsense\n').all.filter((e) => e.kind === 'node').length, 3,
     'and ignored, as it says');
  eq(parseLayout('dc D\n  row [1..2]\n    rack [1..2] id=R{seq} seq=r{row}\n').all
    .filter((e) => e.kind === 'rack').map((e) => e.id), ['R1', 'R2', 'R1', 'R2'],
     'a seq= with a placeholder counts per what it names: here, per row');
  eq(parseLayout('dc D\n  rack r u=42\n    node tor at=42\n    node u[1..3] name=s{seq}\n    node g[1..2] name=s{seq}\n')
    .all.filter((e) => e.kind === 'node').map((e) => e.name), ['tor', 's1', 's2', 's3', 's4', 's5'],
     'a line that does not number itself takes no number from the ones that do');
  eq(parseLayout('dc D\n  room [A|B]\n    row [1..2]\n      rack [1..2] id=R{seq}\n').all
    .filter((e) => e.kind === 'rack').map((e) => e.id).join(' '), 'R1 R2 R3 R4 R5 R6 R7 R8',
     'and keeps counting however deep the repetition goes');
  eq(parseLayout('dc D\n  rack r u=4\n    node [1..3] id=u{i:3}\n').all.slice(2).map((e) => e.id),
     ['u001', 'u002', 'u003'], 'any whole-number placeholder pads the same way');
  eq(parseLayout('dc D\n  room wr12\n    rack r1 name={room:6}\n').all[2].name, 'wr12',
     'and one that is not a number is left as it is');
  eq(warnsOf('dc D\n  rack R{seq}\n').length, 1, 'an id spec cannot count what it has not made yet');

  // Every layout the repo ships stays quiet, which is what makes the check
  // worth having: it has to fire on mistakes and not on the house style.
  for (const file of ['examples/small.dc', 'examples/mega.dc', 'examples/hostnames.dc',
                      'examples/three-rows.dc', 'examples/mx/floor.dc', 'examples/iperf/floor.dc',
                      'examples/splice.dc', 'examples/dual-plane.dc']) {
    eq(parseLayout(readFileSync(join(root, file), 'utf8')).warnings, [],
       `${file} parses without a word`);
  }
}

// --------------------------------------------- settings that do nothing
// An enumerated value outside its vocabulary used to mean the default,
// silently: higher=high read as higher=bad, style=dotted drew solid,
// dir=vertical laid out horizontally, and a misspelt !test key vanished.
// A setting that does nothing is worse than no setting: it looks like one
// that worked.
{
  const testWarn = (line) => {
    const w = [];
    parseResults(`${line}\n`, new Map(), w, 'f');
    return w[0] || '';
  };
  eq(testWarn('!test m unit=C higher=bad agg=p95 palette=turbo'), '', 'a valid !test line says nothing');
  ok(testWarn('!test m higher=high').includes('not one of bad, good'), 'higher= outside its two words');
  ok(testWarn('!test m palette=rainbow').includes('not one of'), 'a palette that does not exist');
  ok(testWarn('!test m agg=avg').includes('not one of'), 'an aggregation that does not exist');
  ok(testWarn('!test m pallete=turbo').includes('unknown key "pallete"'), 'a misspelt key');
  eq(testWarn('!test m invert=yes'), '', 'every accepted spelling of a flag stays quiet');

  const layoutWarn = (src) => (parseLayout(src).warnings[0] || '');
  eq(layoutWarn('dc D\n  row A dir=y\n'), '', 'dir=y is one of the two');
  ok(layoutWarn('dc D\n  row A dir=vertical\n').includes('neither x nor y'), 'dir= outside them');
  eq(layoutWarn('dc D\n  room R\nnet n style=dashed'), '', 'style=dashed is one of the two');
  ok(layoutWarn('dc D\n  room R\nnet n style=dotted').includes('neither solid nor dashed'),
     'style= outside them');

  // Every !test line the repo ships stays quiet, which is what makes the
  // check safe to have: it fires on mistakes, not on the house style.
  for (const file of ['examples/small-results.tsv', 'examples/hostnames-results.tsv',
                      'examples/mx/mx-results.tsv', 'examples/iperf/results.tsv']) {
    const w = [];
    parseResults(readFileSync(join(root, file), 'utf8'), new Map(), w, file);
    eq(w, [], `${file} parses without a word`);
  }
}

// ------------------------------------------------------------- load report
// Every way a file can arrive and do nothing has to say so. These are the
// silent ones: the viewer used to load two files and mention neither.
{
  const none = { fresh: [], samples: 0, warnings: [] };
  const empty = resultsFileNotice('empty.tsv', none);
  eq(empty.level, 'warn', 'a file with no data lines is a warning, not a shrug');
  ok(empty.text.includes('nothing loaded'), 'and says nothing loaded');
  ok(empty.text.includes('empty, or all comments'), 'with the reason it can be');

  const wrong = resultsFileNotice('wrong.csv',
    { ...none, warnings: ['results line 1: expected "test target value", got "host,temp"'] });
  eq(wrong.level, 'warn', 'a file in the wrong format is a warning');
  ok(wrong.text.includes('1 line could not be read'), 'counting the lines, singular');
  ok(wrong.lines[0].startsWith('wrong.csv — '), 'and its detail names the file');

  const clean = resultsFileNotice('monday.tsv', { fresh: ['temp', 'rh'], samples: 240, warnings: [] });
  eq(clean.level, 'ok', 'a clean load is ok');
  eq(clean.text, 'monday.tsv: 2 metrics, 240 samples', 'and says what it brought');

  // A second file carrying the same test names is its own load now, reported
  // as such -- it does not merge into the first, so there is nothing to
  // explain away.
  const second = resultsFileNotice('tuesday.tsv', { fresh: ['temp', 'rh'], samples: 240, warnings: [] });
  eq(second.level, 'ok', 'a second file with the same test names is an ordinary load');
  eq(second.text, 'tuesday.tsv: 2 metrics, 240 samples', 'reported under its own name');

  // Re-reading one file replaces what it brought before rather than counting
  // its samples twice, which is worth saying out loud.
  const again = resultsFileNotice('monday.tsv', { fresh: ['temp', 'rh'], reloaded: 2, samples: 240, warnings: [] });
  eq(again.level, 'note', 'a re-read is a note');
  ok(again.text.includes('re-read, replacing the 2 metrics it loaded before'), 'saying what it replaced');

  // A file emptied since it was last read takes its old metrics with it: the
  // re-read replaces, so there is nothing left, and that has to be said.
  const emptied = resultsFileNotice('monday.tsv', { fresh: [], reloaded: 2, samples: 0, warnings: [] });
  eq(emptied.level, 'warn', 'a re-read that loads nothing is a warning');
  ok(emptied.text.includes('the 2 metrics it loaded before are gone'), 'and names what went with it');

  // A wide table says which reader read it, because that changes what a
  // metric is: a column heading shared with the rest of the folder, rather
  // than a test name this file owns.
  const table = resultsFileNotice('live/room.tsv',
    { fresh: ['rtt', 'loss'], samples: 320, warnings: [], wide: true });
  eq(table.level, 'ok', 'a table is an ordinary load');
  ok(table.text.includes('read as a wide TSV table, one metric per column'), 'and says how it was read');
  const tableAgain = resultsFileNotice('live/room.tsv',
    { fresh: ['rtt'], reloaded: 1, samples: 320, warnings: [], wide: true });
  ok(tableAgain.text.includes('replacing the rows it loaded before'),
     're-reading one replaces its rows, not the metric the whole folder shares');

  const partial = resultsFileNotice('mixed.tsv',
    { fresh: ['a'], samples: 10, warnings: ['results line 9: bad'] });
  eq(partial.level, 'warn', 'a file that partly loaded still warns');
  ok(partial.text.includes('1 metric, 10 samples'), 'reporting what did land');
  ok(partial.text.includes('1 warning'), 'and that something on the way in was not understood');

  // Detail lines are capped: one broken generator can warn once per line.
  const many = resultsFileNotice('flood.tsv',
    { ...none, warnings: Array.from({ length: 500 }, (_, i) => `results line ${i + 1}: bad`) });
  eq(many.lines.length, 21, 'at most twenty detail lines, plus the tally');
  ok(many.lines[20].includes('480 more'), 'and the tally counts the rest');

  eq(prefixed('', 'results line 1: bad'), 'results line 1: bad', 'pasted text has no file to name');

  // A viewer holds one floor plan; handing it two used to drop one in silence.
  const two = droppedLayoutsNotice(['a.dc', 'b.dc', 'c.dc']);
  eq(two.level, 'warn', 'dropping a layout is a warning');
  ok(two.text.includes('c.dc is the one on screen'), 'naming the one that won');
  ok(two.text.includes('Ignored: a.dc, b.dc'), 'and the ones that did not');

  eq(layoutNotice('floor.dc', 1240, []).text, 'floor.dc: 1,240 elements', 'a layout reports its size');
  eq(layoutNotice('floor.dc', 5, ['line 2: x']).level, 'warn', 'a layout with warnings warns');
}

// --------------------------------------------- numbers that were not numbers
// Every numeric attribute used to be read with parseInt or parseFloat and a
// silent fallback, so junk became a plausible-looking floor plan: u=abc lost
// the rack's U grid, u=-5 drew it with negative height, u=1e9 read as 1 (
// parseInt stops at the "e"), and at=0 quietly became U1. The reader and the
// check are now the same function, which is what keeps u=1e9 honest -- a
// checker agreeing with Number() would have passed a value parseInt read as 1.
{
  const boxOf = (attr) => {
    const m = parseLayout(['dc D', '  room R', `    rack r1 ${attr}`,
                           '      node n at=1'].join('\n'));
    layout(m.root);
    return { h: m.byKey.get('D/R/r1').box.h, w: m.warnings };
  };

  eq(boxOf('u=10').w, [], 'a whole number in range says nothing');
  eq(boxOf('u=10').h, 73, 'and is the height that gets drawn');

  const dflt = boxOf('u=42').h;   // the height of a rack that declares nothing
  for (const [attr, phrase] of [['u=abc', 'is not a number'],
                                ['u=-5', 'is outside 1..1000'],
                                ['u=0', 'is outside 1..1000'],
                                ['u=1e9', 'is outside 1..1000'],
                                ['u=1001', 'is outside 1..1000']]) {
    const got = boxOf(attr);
    eq(got.w.length, 1, `${attr} is reported`);
    ok(got.w[0].includes(phrase) && got.w[0].includes('ignored'),
       `${attr}: ${phrase}, and the warning says ignored`);
    eq(got.h, dflt, `${attr} really is ignored, not half-applied`);
  }
  eq(boxOf('u=1000').h, 5023, 'the top of the range is still a rack you can draw');

  const frac = boxOf('u=42.5');
  ok(frac.w[0].includes('not a whole number') && frac.w[0].includes('using 42'),
     'a fraction is rounded down, and says which way it went');

  // at= picks the U a node sits on. Zero and negatives used to land on U1.
  const atWarn = (attr) => parseLayout(
    ['dc D', '  rack r1 u=10', `    node n ${attr}`].join('\n')).warnings;
  eq(atWarn('at=1'), [], 'the bottom U is a legal place to sit');
  ok(atWarn('at=0')[0].includes('outside 1..1000'), 'U0 does not exist');
  ok(atWarn('at=-3')[0].includes('outside 1..1000'), 'nor does a negative U');
  ok(atWarn('at=abc')[0].includes('is not a number'), 'nor does a word');

  // cols= is read in layout.js, a different file from the check. Reading it
  // there with parseInt made the warning a lie: cols=1e9 said "ignored" and
  // laid the room out in one column.
  const roomOf = (attr) => {
    const m = parseLayout(['dc D', `  room R ${attr}`, '    rack r[1..6] u=4'].join('\n'));
    layout(m.root);
    return { w: m.byKey.get('D/R').box.w, warnings: m.warnings };
  };
  eq(roomOf('cols=3').warnings, [], 'three columns is three columns');
  const free = roomOf('').w;
  for (const attr of ['cols=abc', 'cols=0', 'cols=1e9']) {
    eq(roomOf(attr).warnings.length, 1, `${attr} is reported`);
    eq(roomOf(attr).w, free, `${attr} lays out as if it had not been written`);
  }

  // A net's width is the one number allowed a fraction, so it must not be
  // told it is not whole.
  const netOf = (attr) => {
    const m = parseLayout(['dc D', '  room R', `net n ${attr}`].join('\n'));
    return { width: m.nets.get('n').width, warnings: m.warnings };
  };
  eq(netOf('width=0.5'), { width: 0.5, warnings: [] }, 'half a pixel wide is a fine net');
  eq(netOf('width=2').warnings, [], 'so is two');
  eq(netOf('').width, 1, 'and a net that says nothing is one');
  for (const attr of ['width=abc', 'width=0', 'width=1e9', 'width=']) {
    const got = netOf(attr);
    eq(got.warnings.length, 1, `${attr} is reported`);
    ok(got.warnings[0].startsWith('line 3: net "n":'), `${attr} names the net it is on`);
    eq(got.width, 1, `${attr} draws at the default width`);
  }

  // Every layout the repo ships stays quiet. A check that fires on the house
  // style is a check people learn to scroll past.
  for (const file of ['examples/small.dc', 'examples/mega.dc', 'examples/hostnames.dc',
                      'examples/three-rows.dc', 'examples/mx/floor.dc', 'examples/iperf/floor.dc',
                      'examples/splice.dc', 'examples/dual-plane.dc']) {
    eq(parseLayout(readFileSync(join(root, file), 'utf8')).warnings, [],
       `${file} has no number it cannot read`);
  }
}

// ------------------------------------------- numbers on a !test line
// The enumerated !test keys were checked; the numeric ones were not, and
// they were read with a different expression from the one that used them.
// decimals=-1 reached toFixed, which throws outside 0..100 -- so one bad
// character in a data file took down every value label on the floor plan.
// A trailing `max=` was quieter and worse: Number('') is 0, so the top of
// the colour scale became zero and the whole ramp read backwards.
{
  const plan = parseLayout(['dc D', '  rack r1 u=4', '    node n1 at=1',
                            '    node n2 at=2', '    node n3 at=3'].join('\n'));
  const bind = (metaLine) => {
    const w = [];
    const map = parseResults([metaLine, 'm n1 10.123', 'm n2 20', 'm n3 30'].join('\n') + '\n',
                             new Map(), w, 'f');
    return { o: bindOverlay(map.get(overlayKey('f', 'm')), plan), w };
  };
  const shown = (metaLine) => {
    const { o } = bind(metaLine);
    return formatValue(o, overlayValue(o, plan.byKey.get('D/r1/n1')).value);
  };

  eq(bind('!test m decimals=3').w, [], 'a whole number of decimals in range says nothing');
  eq(shown('!test m decimals=3'), '10.123', 'and is the number of places used');

  for (const bad of ['decimals=-1', 'decimals=200']) {
    const { o, w } = bind(`!test m ${bad}`);
    ok(w.length === 1 && w[0].includes('is outside 0..10'), `${bad} is reported`);
    eq(o.decimals, null, `${bad} leaves the automatic choice in place`);
    let threw = null;
    try { formatValue(o, 10.123); } catch (err) { threw = err; }
    eq(threw, null, `${bad} does not throw out of formatValue`);
  }
  ok(bind('!test m decimals=abc').w[0].includes('is not a number'), 'decimals=abc is reported');
  ok(bind('!test m decimals=2.7').w[0].includes('not a whole number'), 'decimals=2.7 is reported');
  eq(shown('!test m decimals=2.7'), '10.12', 'and rounds down, as it says');

  // Even an overlay assembled in code cannot make a label throw.
  eq(formatValue({ decimals: -1, min: 0, max: 1 }, 1.5), '2',
     'a hand-built overlay is clamped to the nearest legal place count');
  eq(formatValue({ decimals: 1e9, min: 0, max: 1 }, 1.5), '1.5', 'at the other end too');

  // min= and max= with nothing after them
  for (const bad of ['min=', 'max=', 'min=abc', 'max=1e999']) {
    const { o, w } = bind(`!test m ${bad}`);
    ok(w.length === 1 && w[0].includes('is not a number'), `${bad} is reported`);
    eq(o.autoDomain, true, `${bad} does not count as a declared domain`);
    eq([o.min, o.max], [10.123, 30], `${bad} leaves the domain the data's own`);
  }
  const good = bind('!test m min=0 max=100');
  eq(good.w, [], 'a real domain says nothing');
  eq([good.o.min, good.o.max, good.o.autoDomain], [0, 100, false], 'and is the domain used');

  // min and max are judged as a pair, and they may arrive on separate lines.
  ok(bind('!test m min=30 max=10').w.some((x) => x.includes('is above max=10')),
     'a scale that runs downhill is reported');
  ok(bind('!test m min=30 max=10').w.some((x) => x.includes('invert=yes')),
     'and points at the setting that flips a scale on purpose');
  ok(bind('!test m min=5 max=5').w.some((x) => x.includes('no width')),
     'a scale with no width is reported');
  const split = [];
  parseResults('!test m min=30\n!test m max=10\nm n1 1\n', new Map(), split, 'f');
  ok(split.some((x) => x.includes('is above max=10')),
     'min and max still pair up when written on different lines');
  const oneSided = [];
  parseResults('!test m min=30\nm n1 1\n', new Map(), oneSided, 'f');
  eq(oneSided, [], 'a min with no max is not half of anything');

  // Every !test line the repo ships stays quiet under the numeric checks too.
  for (const file of ['examples/small-results.tsv', 'examples/hostnames-results.tsv',
                      'examples/mx/mx-results.tsv', 'examples/iperf/results.tsv']) {
    const w = [];
    parseResults(readFileSync(join(root, file), 'utf8'), new Map(), w, file);
    eq(w, [], `${file} has no number it cannot read`);
  }
}

// ------------------------------------------- aggregations that do not apply
// geomean over a zero and harmonic over values that cancel are undefined,
// and they reached the canvas as the words "NaN" and "Infinity" printed
// beside an element -- in the same grey that means "never measured".
{
  const plan = parseLayout(['dc D', '  rack r1 u=4', '    node n1 at=1', '    node n2 at=2'].join('\n'));
  const agg = (name, values) => {
    const lines = [`!test m unit=C agg=${name}`, ...values.map((v) => `m n1 ${v}`), 'm n2 5'];
    const map = parseResults(`${lines.join('\n')}\n`, new Map(), [], 'f');
    const o = bindOverlay(map.get(overlayKey('f', 'm')), plan);
    return valueWithUnit(o, overlayValue(o, plan.byKey.get('D/r1/n1')).value);
  };
  eq(agg('geomean', [1, 2, 4]), '2C', 'a geometric mean that exists is printed with its unit');
  eq(agg('geomean', [0, 2, 4]), NO_VALUE, 'one that does not is not printed as NaN');
  eq(agg('geomean', [-1, 2, 4]), NO_VALUE, 'nor over a negative');
  eq(agg('harmonic', [-1, 1]), NO_VALUE, 'nor a harmonic mean of values that cancel');
  eq(agg('harmonic', [1, 2, 4]), '1.71C', 'the ordinary case is untouched');
  eq(agg('mean', [1, 2]), '1.5C', 'as is every other aggregation');

  // The unit belongs to the number: there is no such reading as "—C".
  ok(!agg('geomean', [0, 2]).includes('C'), 'no unit is printed where no number is');
}

// ------------------------------------------- ranges that expanded to nonsense
{
  // Padding is applied to the digits. Padding the absolute value dropped the
  // sign, so [-05..-01] came out as five positive ids counting downward.
  eq(expand('[-05..-01]'), ['-05', '-04', '-03', '-02', '-01'], 'a padded negative range keeps its sign');
  eq(expand('[-3..-1]'), ['-3', '-2', '-1'], 'an unpadded one always did');
  eq(expand('[01..05]'), ['01', '02', '03', '04', '05'], 'and padding still pads');
  eq(expand('[001..003]'), ['001', '002', '003'], 'to whatever width the low end sets');

  // A letter range walked the character codes, so [A..z] passed through
  // [ \ ] ^ _ ` -- ids named after punctuation, one of them a bracket.
  eq(expand('[A..D]'), ['A', 'B', 'C', 'D'], 'a letter range inside one alphabet is fine');
  eq(expand('[a..e]'), ['a', 'b', 'c', 'd', 'e'], 'in either case');
  for (const bad of ['[A..z]', '[a..C]', '[0..z]']) {
    let msg = '';
    try { expand(bad); } catch (err) { msg = err.message; }
    ok(msg.includes('not both'), `${bad} is refused rather than expanded through punctuation`);
  }
  // The parser turns that refusal into a warning on the line that caused it.
  const crossed = parseLayout(['dc D', '  room R', '    rack r[A..z]'].join('\n'));
  eq(crossed.warnings.length, 1, 'and the layout reports it once');
  ok(crossed.warnings[0].startsWith('line 3:'), 'against the line it is on');

  // A spec that expands to nothing took its whole subtree with it in silence.
  const vanished = parseLayout(['dc D', '  room R', '    rack r[,] u=4',
                                '      node n at=1'].join('\n'));
  ok(vanished.warnings.some((w) => w.includes('expands to no ids')),
     'a declaration that creates nothing says so');
  ok(vanished.warnings.some((w) => w.includes('the lines under it')),
     'and warns that the lines below went with it');
  eq(vanished.byKey.size, 2, 'the rack and its node really are gone');
}

// ------------------------------------------- metadata written as JSON
// NDJSON is the shape the docs tell tools to generate, and it was the one
// shape that accepted anything: applyJsonMeta wrote straight into the
// overlay, so "pallete", "higher": "high" and "decimals": -1 all landed
// without a word while their text spellings were reported.
{
  const warnOf = (text) => {
    const w = [];
    parseResults(text, new Map(), w, 'f');
    return w;
  };
  const nd = (obj) => `${JSON.stringify(obj)}\n{"test":"m","target":"n1","value":1}\n`;

  eq(warnOf(nd({ '!test': 'm', unit: 'C', higher: 'bad', decimals: 1 })), [],
     'a !test object with only known keys says nothing');
  ok(warnOf(nd({ '!test': 'm', pallete: 'turbo' }))[0].includes('unknown key "pallete"'),
     'a misspelt key in JSON is reported like a misspelt key in text');
  ok(warnOf(nd({ '!test': 'm', higher: 'high' }))[0].includes('not one of bad, good'),
     'so is a value outside its vocabulary');
  ok(warnOf(nd({ '!test': 'm', decimals: -1 }))[0].includes('outside 0..10'),
     'and a number outside its range');
  ok(warnOf(nd({ '!test': 'm', min: 30, max: 10 }))[0].includes('is above max=10'),
     'and a colour scale that runs backwards');
  ok(warnOf(nd({ '!test': 'm', label: { en: 'Temp' } }))[0].includes('has to be a number or a string'),
     'a value that is a structure has no reading as metadata, and is not dropped in silence');

  // The whole-document form declares metadata too, and names where it was.
  const doc = warnOf(JSON.stringify({
    tests: { m: { decimals: -1, agg: 'avg' } },
    samples: [{ test: 'm', target: 'n1', value: 1 }],
  }));
  eq(doc.length, 2, 'both mistakes in a tests{} block are reported');
  ok(doc.every((w) => w.startsWith('results.tests.m:')), 'and each says which test it was on');

  // One file reported its own lines two ways: "results line 2" for JSON that
  // would not parse, plain "line 2" for everything after it.
  const mixed = warnOf('{"!test":"m","pallete":"x"}\nnot json\n');
  ok(mixed.every((w) => w.startsWith('results line ')), 'every line of a file is numbered the same way');

  // The NDJSON the repo ships stays quiet.
  const shipped = [];
  parseResults(readFileSync(join(root, 'tests/fixtures/mx-export/results.ndjson'), 'utf8'),
               new Map(), shipped, 'results.ndjson');
  eq(shipped, [], 'tests/fixtures/mx-export/results.ndjson parses without a word');
}

// ------------------------------------------- one mistake, one warning
// A warning about something written belongs to the line, not to each element
// the line produced. materialize runs again under every parent and once per
// expanded id, so one typo in `rack R[01..40]` inside four rows was 160
// warnings -- more than the load report shows in total, so the mistake that
// mattered got pushed off the end by the one that had already been made.
{
  const wide = parseLayout(['dc D', '  room R', '    row A..D',
                            '      rack R[01..40] u=abc dir=vertical color=blu'].join('\n'));
  eq(wide.warnings.length, 3, 'three mistakes on one line are three warnings, not 480');
  ok(wide.warnings.every((w) => w.includes('"R[01..40]"')),
     'and each names what was written rather than one rack it became');
  eq(wide.byKey.size, 1 + 1 + 4 + 160, 'every rack is still there');

  // Substituted attributes differ per element, so they are deduped by value:
  // a real per-element mistake is still reported per distinct value.
  const perValue = parseLayout(['dc D', '  rack r[1..3] u=x{i}'].join('\n'));
  eq(perValue.warnings.length, 3, 'three different bad values are three warnings');
}

// ------------------------------------------- colours the canvas cannot read
// Assigning an unparseable colour to a canvas context is ignored and the
// previous one stays, so `color=blu` painted the element in whatever colour
// the element before it used, and a bad net colour drew that net in the
// previous net's. Nothing on screen said so.
{
  for (const good of ['#4fa3ff', '#fff', '#ffff', '#aabbccdd', 'red', 'rebeccapurple',
                      'transparent', 'rgb(1,2,3)', 'rgba(1,2,3,.5)', 'hsl(20 100% 50%)',
                      'oklch(0.5 0.1 30)', 'RED', '#4FA3FF']) {
    ok(isColor(good), `${good} is a colour`);
  }
  for (const bad of ['blu', '#gggggg', '#ff', '#fffff', '', 'reddish', '4fa3ff']) {
    ok(!isColor(bad), `${bad} is not`);
  }

  const netColor = (value) => {
    const m = parseLayout(['dc D', '  room R', `net n color=${value}`].join('\n'));
    return { color: m.nets.get('n').color, warnings: m.warnings };
  };
  eq(netColor('#4fa3ff').warnings, [], 'a good net colour says nothing');
  eq(netColor('#4fa3ff').color, '#4fa3ff', 'and is used');
  const badNet = netColor('blu');
  eq(badNet.warnings.length, 1, 'a bad one is reported');
  ok(badNet.warnings[0].includes('not a colour the browser reads'), 'in those words');
  ok(badNet.color !== 'blu', 'and the net falls back to a colour that draws');

  // An element keeps no colour it cannot be drawn in, so nothing downstream
  // can hand the canvas a value it will quietly ignore.
  const badEl = parseLayout(['dc D', '  rack r1 u=4 color=blu'].join('\n'));
  eq(badEl.warnings.length, 1, 'an element colour is checked the same way');
  eq(badEl.byKey.get('D/r1').attrsEff.color, undefined, 'and the bad value does not reach the canvas');
  const goodEl = parseLayout(['dc D', '  rack r1 u=4 color=#102030'].join('\n'));
  eq(goodEl.warnings, [], 'a good element colour says nothing');
  eq(goodEl.byKey.get('D/r1').attrsEff.color, '#102030', 'and survives');

  // Shorthand hex read as a plain 24-bit number: #fff came out 0x000fff, a
  // near-black blue, so the ink picked for it was white on white.
  eq(contrastInk('#fff'), contrastInk('#ffffff'), 'shorthand hex picks the same ink as the long form');
  eq(contrastInk('#000'), contrastInk('#000000'), 'at the dark end too');
  eq(contrastInk('#ffff'), contrastInk('#ffffff'), 'and #rgba drops its alpha');

  // Every layout the repo ships stays quiet under the colour check.
  for (const file of ['examples/small.dc', 'examples/mega.dc', 'examples/hostnames.dc',
                      'examples/three-rows.dc', 'examples/mx/floor.dc', 'examples/iperf/floor.dc',
                      'examples/splice.dc', 'examples/dual-plane.dc']) {
    eq(parseLayout(readFileSync(join(root, file), 'utf8')).warnings, [],
       `${file} has no colour it cannot draw`);
  }
}

// ------------------------------------------- a wildcard that found less
// The plain and the glob branch of a bare filter term kept their own field
// lists, and the glob's was missing attributes: `serv` found two servers and
// `*serv*` found none. Adding a wildcard is meant to widen a search.
{
  const plan = parseLayout(['dc D', '  room R', '    rack r1 u=10 model=r760',
                            '      node a1 at=1 role=tor +switch',
                            '      node b1 at=2 role=server-x +gpu',
                            '      node c1 at=3 role=server'].join('\n'));
  const ctx = { hasOverlay: () => false, readingsOf: () => [], flowsOf: () => [] };
  const hits = (q) => {
    const fn = compileQuery(q, ctx);
    return plan.all.filter((e) => (fn ? fn(e) : true)).map((e) => e.id);
  };
  eq(hits('r760'), hits('r76*'), 'a glob over an attribute value finds what the substring finds');
  eq(hits('serv'), hits('*serv*'), 'in either direction');
  eq(hits('serv').length, 2, 'and it is the two servers, not nothing');
  eq(hits('gp?'), ['b1'], 'a tag glob still works');
  eq(hits('D/R/*').length, 4, 'and so does a path glob, which only the glob branch has');
}

// ------------------------------------------- two files, one name
// Overlays are grouped by the name of the file they came from, and loading a
// file again replaces what it brought last time -- which is right for a
// re-read and wrong for a different file that happens to share a name. Two
// folders of results both hold `results.tsv`, and opening the second threw
// the first away with no warning at all, against the one rule the overlays
// have: a file's readings are that file's, and files never combine.
{
  eq(pathLabel([{ name: 'runs' }], 'results.tsv'), 'results.tsv',
     'a file in the open folder is called what it is called');
  eq(pathLabel([{ name: 'runs' }, { name: 'monday' }], 'results.tsv'), 'monday/results.tsv',
     'one in a subfolder carries the folder that tells it apart');
  eq(pathLabel([{ name: 'runs' }, { name: 'a' }, { name: 'b' }], 'r.tsv'), 'a/b/r.tsv',
     'however deep it sits');
  ok(pathLabel([{ name: 'runs' }, { name: 'monday' }], 'r.tsv')
     !== pathLabel([{ name: 'runs' }, { name: 'tuesday' }], 'r.tsv'),
     'and two runs of the same file are two different names');

  // Keyed by those labels, the two files stay two overlays.
  const plan = parseLayout(['dc D', '  rack r1 u=4', '    node n1 at=1', '    node n2 at=2'].join('\n'));
  const into = new Map();
  parseResults('!test m unit=C\nm n1 10\n', into, [], 'monday/results.tsv');
  parseResults('!test m unit=C\nm n2 20\n', into, [], 'tuesday/results.tsv');
  eq(into.size, 2, 'the same test from two paths is two overlays');
  const monday = bindOverlay(into.get(overlayKey('monday/results.tsv', 'm')), plan);
  const tuesday = bindOverlay(into.get(overlayKey('tuesday/results.tsv', 'm')), plan);
  eq(overlayValue(monday, plan.byKey.get('D/r1/n1')).value, 10, "monday keeps monday's reading");
  eq(overlayValue(tuesday, plan.byKey.get('D/r1/n2')).value, 20, 'and tuesday its own');
  eq(overlayValue(monday, plan.byKey.get('D/r1/n2')), null, 'neither has borrowed the other');
}

// ------------------------------------------- a domain that ignored the aggregation
// recomputeStats was taught to find its population through the overlay's own
// direct set rather than assuming a measurement lands on a `node`.
// recomputeDomain was not, so a layout measured at the rack matched nothing
// and kept the domain bindOverlay had built from the raw samples. Aggregation
// compresses: ten samples per rack spanning 15..90 average out to 45..60, and
// painting those four racks across a 15..90 ramp puts every one of them in
// the middle fifth of it -- washed out, and looking like it worked.
{
  const measured = (target) => {
    const plan = parseLayout(['dc D', '  room R', '    rack r[1..4] u=4',
                              '      node n[1..2] at={i}'].join('\n'));
    const rows = [];
    for (let r = 1; r <= 4; r++) {
      for (let s = 0; s < 10; s++) rows.push(`m ${target(r)} ${40 + r * 5 + (s % 2 ? -30 : 30)}`);
    }
    const map = parseResults(`!test m unit=C\n${rows.join('\n')}\n`, new Map(), [], 'f');
    const o = bindOverlay(map.get(overlayKey('f', 'm')), plan);
    const raw = [o.min, o.max];
    const changed = recomputeDomain(o, plan);
    return { raw, changed, domain: [o.min, o.max] };
  };

  const onRacks = measured((r) => `r${r}`);
  eq(onRacks.raw, [15, 90], 'bindOverlay starts from the extent of the raw samples');
  eq(onRacks.changed, true, 'a rack-measured layout has a population to measure');
  eq(onRacks.domain, [45, 60], 'and the ramp spans what the racks actually read');

  const onNodes = measured((r) => `r${r}/n1`);
  eq(onNodes.domain, [45, 60], 'a node-measured layout is unchanged by the fix');

  // The shipped example is measured at the node, so its domains must not move.
  const small = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
  const shipped = parseResults(readFileSync(join(root, 'examples/small-results.tsv'), 'utf8'),
                               new Map(), [], 'small-results.tsv');
  const temp = bindOverlay(shipped.get(overlayKey('small-results.tsv', 'temp_c')), small);
  recomputeDomain(temp, small);
  eq([temp.min, temp.max], [24, 72], 'examples/small-results.tsv still spans 24..72');
}

// ------------------------------------------- a box that lied about the scale
// The panel read its own inputs with Number(input.value), and Number('') is
// 0 -- so emptying the min box pinned the bottom of the colour scale to zero
// instead of leaving it alone, exactly what a trailing `max=` did in a file.
// Junk was worse than ignored: it stayed in the box while the scale kept
// something else, so the box no longer described the picture.
{
  eq(readNumber('', null), null, 'an empty box holds no number');
  eq(readNumber('   ', null), null, 'nor does a box of spaces');
  eq(readNumber('abc', null), null, 'nor one with a word in it');
  eq(readNumber('0', null), 0, 'but zero is a number a person can mean');
  eq(readNumber('-4.5', null), -4.5, 'and so is a negative one');
  eq(readNumber('1e999', null), null, 'infinity is not a scale end');
}

// ------------------------------------------- the × that removed nothing
// Overlays are keyed by file and test, since two files may carry the same
// test. removeOverlay deleted by overlay.name, which is only the label -- so
// the × on a metric card did nothing at all, silently, while the × on its
// file's header (which deletes by key) worked. Both go through one function
// now, and it takes the overlay rather than a key, so a caller cannot pick
// the wrong field again.
{
  const plan = parseLayout(['dc D', '  rack r1 u=4', '    node n1 at=1'].join('\n'));
  const into = new Map();
  parseResults('!test a\na n1 1\n!test b\nb n1 2\n', into, [], 'r.tsv');
  eq(into.size, 2, 'two metrics from one file');
  const bound = new Map();
  for (const [key, raw] of into) bound.set(key, bindOverlay(raw, plan));

  // What removeOverlay does: keep.js's forgetOverlay, on both maps.
  const one = bound.get(overlayKey('r.tsv', 'a'));
  ok(one.key !== one.name, 'a bound overlay is keyed by more than its name');
  eq(bound.has(one.name), false, 'so deleting by name would find nothing');
  const raw = new Map(into);
  const groupsOff = new Set(['r.tsv', 'other.tsv']);
  forgetOverlay(one, { raw, overlays: bound, groupsOff });
  eq([...bound.keys()], [overlayKey('r.tsv', 'b')], 'forgetting one removes exactly it');
  eq([...raw.keys()], [overlayKey('r.tsv', 'b')], 'from the raw metrics too');
  ok(groupsOff.has('r.tsv'), 'and its file, with a metric left, stays collapsed');
  forgetOverlay(bound.get(overlayKey('r.tsv', 'b')), { raw, overlays: bound, groupsOff });
  eq([bound.size, raw.size, [...groupsOff]], [0, 0, ['other.tsv']], 'the last of a file’s metrics takes its collapsed state with it');
  const nameOnly = new Map([['x', { name: 'x' }]]);
  forgetOverlay({ name: 'x' }, { raw: new Map(), overlays: nameOnly, groupsOff: new Set() });
  eq(nameOnly.size, 0, 'an overlay with no key is known by its name');
}

// ------------------------------------------- ?results= had the same collision
// The Files panel was taught that a file is known by its path. The URL
// loader still called every file by its last path segment, so
// ?results=runs/monday/results.tsv,runs/tuesday/results.tsv named both
// results.tsv and the second replaced the first.
{
  // keep.js's urlLabel, as app.js calls it with the page's address: two URLs
  // differing anywhere in their path give different names.
  const label = (url) => urlLabel(url, 'http://x/');
  eq(label('runs/monday/results.tsv'), 'runs/monday/results.tsv', 'the path is the name');
  ok(label('runs/monday/results.tsv') !== label('runs/tuesday/results.tsv'),
     'two runs of the same file are two names');
  eq(label('http://elsewhere/x/r.tsv'), 'x/r.tsv', 'an absolute URL keeps its path');
  ok(label('a/r.tsv') !== 'r.tsv', 'and the last segment alone is not it');
  eq(label('runs/a%20b/r.tsv'), 'runs/a b/r.tsv', 'escapes read as the characters they are');
  eq(urlLabel('runs/r.tsv', 'http://x/viewer/index.html?layout=a.dc'), 'viewer/runs/r.tsv', 'a relative URL is read against the page');
  eq(label('http://x/'), 'http://x/', 'a URL with no path is called what it is');
  eq(urlLabel('a.tsv', 'not a base'), 'a.tsv', 'and one that does not read is its own name');
}

// ------------------------------------------- gap=, which did nothing
// `gap` sat in the parser's NON_INHERITED list beside cols and dir -- the
// list that says "this is a layout key" -- and layout.js never read it. A
// person writing gap=0 got an attribute stored and no change on screen.
{
  const roomH = (attr) => {
    const m = parseLayout(['dc D', `  room R${attr}`, '    rack r[1..3] u=4'].join('\n'));
    layout(m.root);
    return { h: m.byKey.get('D/R').box.h, warnings: m.warnings };
  };
  const dflt = roomH('').h;
  ok(roomH(' gap=40').h > dflt, 'a bigger gap makes the room taller');
  ok(roomH(' gap=0').h < dflt, 'and zero packs it tighter -- zero is a real answer');
  eq(roomH(' gap=40').warnings, [], 'a gap in range says nothing');
  ok(roomH(' gap=abc').warnings[0].includes('is not a number'), 'junk is reported');
  ok(roomH(' gap=-1').warnings[0].includes('outside 0..1000'), 'and so is a negative gap');
  eq(roomH(' gap=abc').h, dflt, 'and neither changes the spacing');
  eq(roomH(' gap=0').warnings, [], 'zero is not mistaken for absent');
}

// ------------------------------------------- what the editor knows
// The completions teach the syntax, so a key the parser takes and the editor
// never offers is a feature nobody finds -- cap= on a link rule worked and
// was never suggested. The reverse is the same fault: bidir= and label= were
// suggested while nothing read them. These assertions are the guard, since
// the lists live in two files and will drift again otherwise.
{
  const offered = (text) => new Set((suggestionsFor(text, text.length) || { options: [] })
    .options.map((o) => o.text));

  const linkOpts = offered('net data\nlink data +a +b ');
  for (const key of LINK_OPTS) {
    ok(linkOpts.has(`${key}=`), `the editor offers ${key}= on a link rule`);
  }
  // And offers nothing else: teaching an option the parser does not take is
  // the same fault as missing one, and both have happened -- cap= was never
  // offered, while bidir= and label= were, after being read by nothing.
  // This layout declares no elements, so nothing is harvested from it and
  // the only `key=` completions left are the options and the kind selector.
  eq([...linkOpts].filter((t) => t.endsWith('=')).sort(),
     ['kind=', ...[...LINK_OPTS].map((k) => `${k}=`)].sort(),
     'the editor teaches exactly the options a link rule takes');

  const elementKeys = offered('dc D\n  room R\n    rack r1 ');
  // `size` is the old spelling of `u` and is deliberately not taught twice.
  for (const key of Object.keys(NUMBERS)) {
    if (key === 'size') continue;
    ok(elementKeys.has(`${key}=`), `the editor offers ${key}= on an element`);
  }
  for (const key of ['name', 'id', 'dir', 'color']) {
    ok(elementKeys.has(`${key}=`), `the editor offers ${key}=`);
  }

  // The Syntax panel teaches every option the editor completes. Options
  // were added to the completions and the parser and never to the panel --
  // the panel is what a person reads first, and it fell behind unnoticed.
  const panel = referenceSnippets().join('\n');
  const taught = [...elementKeys, ...offered('net data '), ...linkOpts].filter((t) => /=#?$/.test(t) && t !== 'kind=');
  for (const key of new Set(taught)) ok(panel.includes(key), `the Syntax panel shows ${key}`);
  for (const word of ['{seq}', '{seq:2}', 'seq=room', 'if=', 'align=center', 'splice=']) {
    ok(panel.includes(word), `the Syntax panel shows ${word}`);
  }
}

// ------------------------------------------- a target that named forty things
// Short targets are how a results file is normally written, and short names
// repeat: a floor of forty racks has forty u01s. The resolver picked the
// first and said nothing, so one rack coloured and thirty-nine stayed grey
// -- which reads as "not measured" rather than "you did not say which".
{
  const plan = parseLayout(['dc D', '  room R', '    rack r[1..3] u=4',
                            '      node u01 at=1', '      node tor at=4'].join('\n'));

  eq(plan.resolveWhere('D/R/r2/u01').count, 1, 'a full path names one element');
  eq(plan.resolveWhere('r2/u01').count, 1, 'and so does a suffix that only fits one');
  eq(plan.resolveWhere('u01').count, 3, 'a bare name that repeats reports how many it fits');
  eq(plan.resolveWhere('u01').el.key, 'D/R/r1/u01', 'and still resolves to the first');
  eq(plan.resolveWhere('nope').count, 0, 'a target that fits nothing fits nothing');
  eq(plan.resolveWhere('nope').el, null, 'and resolves to nothing');
  ok(plan.resolve('u01') === plan.resolveWhere('u01').el, 'resolve and resolveWhere agree');

  const map = parseResults('!test t unit=C\nt u01 50\nt r2/u01 60\nt ghost 70\n', new Map(), [], 'f');
  const o = bindOverlay(map.get(overlayKey('f', 't')), plan);
  eq(o.unresolved, ['ghost'], 'a target matching nothing is still reported');
  eq(o.ambiguous.length, 1, 'and one matching several is reported too');
  eq(o.ambiguous[0], { target: 'u01', count: 3, chosen: 'D/R/r1/u01' },
     'naming the target, how many it fits, and which one got the reading');

  // A layout with no repeats says nothing, which is what makes it worth having.
  const unique = parseLayout(['dc D', '  rack r1 u=4', '    node a at=1', '    node b at=2'].join('\n'));
  const clean = bindOverlay(
    parseResults('t a 1\nt b 2\n', new Map(), [], 'f').get(overlayKey('f', 't')), unique);
  eq(clean.ambiguous, [], 'unique targets are not ambiguous');

  // The shipped example is written with full paths and must stay quiet.
  const small = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
  const shipped = parseResults(readFileSync(join(root, 'examples/small-results.tsv'), 'utf8'),
                               new Map(), [], 'small-results.tsv');
  for (const raw of shipped.values()) {
    eq(bindOverlay(raw, small).ambiguous, [], `examples/small-results.tsv ${raw.name} is unambiguous`);
  }
}

// ------------------------------------------- dcadd could not write a label
// The format is written for `label="Inlet temp"`, the shipped examples use
// it, the conversion guide tells people to write it -- and the tool for
// writing these files refused any value with a space in it, so --meta could
// not set the one field that almost always needs one. dcimport had learnt to
// quote a year earlier; dcadd had not.
if (python.error) {
  skip('dcadd', 'no python3');
} else {
  const dcadd = (args) => {
    const run = spawnSync('python3', [join(root, 'tools/dcadd'), '/dev/null', ...args, '-n'],
      { encoding: 'utf8' });
    return { code: run.status, out: (run.stdout || '').trim(), err: (run.stderr || '').trim() };
  };
  const reads = (line) => {
    const w = [];
    const map = parseResults(`${line}\n`, new Map(), w, 'f');
    return { overlay: [...map.values()][0], warnings: w };
  };

  const meta = dcadd(['--meta', 'temp_c', 'unit=C', 'label=Inlet temp']);
  eq(meta.code, 0, 'a metadata label with a space is written, not refused');
  eq(meta.out, '!test\ttemp_c\tunit=C\tlabel="Inlet temp"', 'quoted on the way out');
  eq(reads(meta.out).overlay.meta.label, 'Inlet temp', 'and read back whole');
  eq(reads(meta.out).warnings, [], 'with nothing to report');

  const extra = dcadd(['temp_c', 'u01', '61.2', 'peer=rack a']);
  eq(extra.code, 0, 'so is an extra field with a space');
  eq(reads(extra.out).overlay.samples[0].meta.peer, 'rack a', 'and it survives the round trip');

  // No escape in the format, so the quote used is the one the value lacks.
  const dq = dcadd(['temp_c', 'u01', '1', 'note=say"hi"']);
  eq(dq.code, 0, 'a value holding a double quote is writable');
  eq(reads(dq.out).overlay.samples[0].meta.note, 'say"hi"', 'through the other quote character');
  const sq = dcadd(['temp_c', 'u01', '1', "note=it's here"]);
  eq(reads(sq.out).overlay.samples[0].meta.note, "it's here", 'and the same in reverse');
  const both = dcadd(['temp_c', 'u01', '1', 'note=a "b" c\'d']);
  eq(both.code, 1, 'a value needing both quotes cannot be written');
  ok(both.err.includes('no escape'), 'and says why rather than writing something wrong');

  // Still refuses what really cannot be written, and what is not key=value.
  ok(dcadd(['temp_c', 'a b', '1']).code === 1, 'a target with a space is still refused');
  ok(dcadd(['temp_c', 'u01', '1', 'bareword']).code === 1, 'an extra field must be key=value');
  ok(dcadd(['--meta', 'temp_c', 'label=']).code === 1, 'and an empty value is not a setting');

  // A stdin line that is not "target value" used to vanish. Comma-separated
  // input is every line of it: split() breaks on whitespace only.
  const fed = spawnSync('python3', [join(root, 'tools/dcadd'), '/dev/null', '--stdin', 'temp_c', '-n'],
    { encoding: 'utf8', input: 'u01 61.2\nu02,62.3\n\n# note\nu03\n' });
  eq((fed.stdout || '').trim(), 'temp_c\tu01\t61.2', 'the readable line is written');
  ok((fed.stderr || '').includes('skipped 2'), 'and the two unreadable ones are reported');
  ok((fed.stderr || '').includes("'u02,62.3'"), 'by content, so the cause is visible');
  ok(!(fed.stderr || '').includes('# note'), 'blank lines and comments are not "skipped"');
}

// ------------------------------------------------------------ release notes
// A release carries every version since the last one released, and its
// notes must say so: cut from its own changelog section alone, the first
// release after 1.0.1 described one pull request out of sixty-odd.
if (python.error) {
  skip('release notes', 'no python3');
} else {
  const script = join(root, '.github/release_notes.py');
  const notesFor = (...args) => {
    const r = spawnSync('python3', [script, ...args], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    return { code: r.status, out: r.stdout || '', err: (r.stderr || '').trim() };
  };
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  const headings = [...changelog.matchAll(/^## (\d+\.\d+\.\d+)\b/gm)].map((m) => m[1]);
  const newer = (a, b) => { const x = a.split('.').map(Number); const y = b.split('.').map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
  const since101 = headings.filter((v) => newer(v, '1.0.1') > 0 && newer(v, VERSION) <= 0);
  // The last release here is ten versions back, not 1.0.1. Every section
  // since 1.0.1 has outgrown the 120,000 characters the notes are kept
  // under -- 1.65.0 was the first to cross -- and leaving the oldest out is
  // the capped case further down, not this one.
  const base = headings[Math.min(10, headings.length - 1)];
  const sinceBase = headings.filter((v) => newer(v, base) > 0 && newer(v, VERSION) <= 0);

  const all = notesFor(VERSION, 'v1.0.0', 'v1.0.1', `v${base}`);
  eq(all.code, 0, `notes for this version, with 1.0.0, 1.0.1 and ${base} released`);
  ok(all.out.startsWith(`Everything since ${base}, the last release: ${sinceBase.length} versions, ${sinceBase[sinceBase.length - 1]} to ${VERSION}.`),
     `they say what they cover: ${sinceBase.length} versions since ${base}`);
  eq([...all.out.matchAll(/^## (\d+\.\d+\.\d+)/gm)].map((m) => m[1]), sinceBase, 'every section since the last release, newest first, and no older one');
  ok(all.out.trimEnd().endsWith('No dependencies either way.') && all.out.includes(`pip install datacenter-layout-viewer==${VERSION}`), 'and how to install it');
  eq(notesFor(VERSION, `v${base}`, 'v1.0.1', `v${VERSION}`, 'v9.9.9').out, all.out, 'its own tag, made before the notes, and any later one are ignored');

  const one = notesFor('1.0.1', 'v1.0.0');
  const own = changelog.split(/^## 1\.0\.1\b.*$/m)[1].split(/^## /m)[0].trim();
  ok(one.code === 0 && one.out.startsWith(own) && !one.out.includes('## '), 'one version since the last release: its own section, as before');
  ok(notesFor('1.0.1').out.startsWith('Every version up to 1.0.1: 2 of them, 1.0.0 on.'), 'nothing released yet: every version up to it');
  const missing = notesFor('0.9.0');
  ok(missing.code === 1 && /no '## 0\.9\.0' section/.test(missing.err), 'a version with no section is refused, before anything is published');

  const capped = spawnSync('python3', ['-c', [
    'import sys; sys.path.insert(0, sys.argv[1]); import release_notes as r',
    'print(r.notes(sys.argv[2], open(sys.argv[3]).read(), ["v1.0.1"], limit=20000))'].join('\n'),
  join(root, '.github'), VERSION, join(root, 'CHANGELOG.md')], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  const kept = [...capped.stdout.matchAll(/^## (\d+\.\d+\.\d+)/gm)].length;
  ok(capped.stdout.length <= 20000 && kept > 0 && kept < since101.length && capped.stdout.includes(`${VERSION} — `),
     `past the limit the oldest are left out (${kept} of ${since101.length} kept), the newest never`);
  ok(new RegExp(`…and ${since101.length - kept} older versions, back to 1\\.1\\.0: see \\[CHANGELOG\\.md\\]`).test(capped.stdout), 'and the notes say how many, and where they are');

  const workflow = readFileSync(join(root, '.github/workflows/release.yml'), 'utf8');
  const job = workflow.slice(workflow.indexOf('  github-release:'), workflow.indexOf('  pypi:'));
  ok(job.includes('python .github/release_notes.py "${{ needs.build.outputs.version }}" $released > notes.md'),
     'the release workflow makes its notes with it');
  ok(job.includes("released=$(gh release list --repo \"${{ github.repository }}\" --limit 1000 --json tagName --jq '.[].tagName')")
     && /GH_TOKEN: \$\{\{ github\.token \}\}/.test(job.slice(job.indexOf('Notes from the changelog'))),
     'counting as released only what has a GitHub release: a tag a failed run left behind is not one');

  // The build job: the tag is checked first and made last, so a run that
  // fails on the way leaves no tag. 1.54.1's run tagged, then failed.
  const build = workflow.slice(workflow.indexOf('  build:'), workflow.indexOf('  github-release:'));
  const at = (name) => build.indexOf(`- name: ${name}\n`);
  ok(at('Check the tag') > 0 && at('Check the tag') < at('Build') && at('Build') < at('Install the wheel and use it')
     && at('Install the wheel and use it') < at('Tag it'), 'release: check the tag, build, install and use the wheel, and only then tag');
  ok(/- name: Tag it\n\s+if: github\.event_name != 'push'/.test(build) && !build.slice(0, at('Tag it')).includes('git push'),
     'nothing is pushed before the wheel has been used, and a pushed tag is not made twice');
  // The wheel check's --version line is what dcviz prints. It once still
  // expected the format from before 4b675ab, and the 1.54.1 run failed on it.
  const expected = (build.match(/test "\$\(\/tmp\/env\/bin\/dcviz --version \| head -1\)" \\\n\s+= "([^"]+)"/) || [])[1];
  const printed = spawnSync('python3', ['-m', 'dcviz', '--version'], { encoding: 'utf8', env: { ...process.env, PYTHONPATH: join(root, 'python'), PYTHONDONTWRITEBYTECODE: '1' } });
  eq(expected && expected.replace('${{ steps.version.outputs.version }}', VERSION), (printed.stdout || '').split('\n')[0],
     'the release’s wheel check expects the --version line dcviz prints');
}

// ------------------------------------------- stats that outlived their aggregation
// Standardizing measures the mean and spread of the aggregated values, and
// the two standardize switches deliberately keep that measurement across an
// off/on cycle so flipping them is cheap. Changing the aggregation makes it
// a measurement of something else -- and while standardizing was off, the
// change did not drop it. The same metric on the same settings then coloured
// two different ways depending on the order the switches were clicked.
{
  const plan = parseLayout(['dc D', '  rack r1 u=6', '    node n1 at=1',
                            '    node n2 at=2', '    node n3 at=3'].join('\n'));
  const rows = [];
  for (const [n, vals] of [[1, [10, 90]], [2, [20, 20]], [3, [30, 30]]]) {
    for (const v of vals) rows.push(`m n${n} ${v}`);
  }
  const fresh = () => bindOverlay(
    parseResults(`!test m unit=C\n${rows.join('\n')}\n`, new Map(), [], 'f').get(overlayKey('f', 'm')),
    plan);

  // The app's three actions, as they behave after the fix.
  const setAgg = (o) => (agg) => {
    o.agg = agg;
    clearOverlayCache(o);
    if (o.stdMode !== 'off') recomputeStats(o, plan);
    else o.stats = null;
  };
  const on = (o) => () => {
    o.standardize = 'colour';
    if (o.stdMode !== 'off' && !o.stats) recomputeStats(o, plan);
  };
  const zOf = (o) => zScore(o, overlayValue(o, plan.byKey.get('D/r1/n1')).value);

  const direct = fresh();
  setAgg(direct)('max');
  on(direct)();
  const roundabout = fresh();
  setAgg(roundabout)('mean');
  on(roundabout)();
  roundabout.standardize = 'off';
  setAgg(roundabout)('max');
  on(roundabout)();

  eq(roundabout.stats.mean, direct.stats.mean, 'the mean belongs to the aggregation in force');
  eq(zOf(roundabout), zOf(direct), 'so the same settings give the same z either way round');
  ok(Math.abs(zOf(direct) - 1.4018) < 0.001, 'and it is the z of the maxima, not of the means');

  // Flipping standardizing off and on without touching the aggregation must
  // still reuse the measurement -- that is what the cache is for.
  const kept = fresh();
  on(kept)();
  const first = kept.stats;
  kept.standardize = 'off';
  on(kept)();
  ok(kept.stats === first, 'an off/on cycle alone still costs nothing');
}

// ------------------------------------------- a control with nothing to control
// Verdicts are not averaged: the text path takes the worst, then the most
// common, and never reads overlay.agg. The card offered all thirteen
// aggregations anyway, showed "mean" as the setting for a metric of PASS and
// FAIL, and every one of them produced the same answer.
{
  const plan = parseLayout(['dc D', '  rack r1 u=4', '    node n1 at=1'].join('\n'));
  const o = bindOverlay(
    parseResults('burnin n1 PASS\nburnin n1 FAIL\nburnin n1 PASS\n', new Map(), [], 'f')
      .get(overlayKey('f', 'burnin')), plan);
  eq(o.numeric, false, 'a metric of verdicts is not numeric');

  const seen = new Set();
  for (const agg of Object.keys(AGGREGATIONS)) {
    o.agg = agg;
    clearOverlayCache(o);
    seen.add(overlayValue(o, plan.byKey.get('D/r1/n1')).value);
  }
  eq([...seen], ['FAIL'], 'and no aggregation changes what it reads -- the worst verdict wins');
}

// ------------------------------------------- a layout's warnings lost their count
// detail() caps a results file's warnings and adds "… and N more".
// layoutNotice sliced to the same cap and added nothing, so a layout with a
// hundred warnings showed twenty and looked like it had twenty.
{
  const many = Array.from({ length: 100 }, (_, i) => `line ${i + 1}: x`);
  const n = layoutNotice('floor.dc', 5, many);
  eq(n.lines.length, 21, 'twenty detail lines, plus the tally');
  ok(n.lines[20].includes('80 more'), 'and the tally counts what is not shown');
  ok(n.text.includes('100 warnings'), 'the summary had the true count all along');
  eq(layoutNotice('floor.dc', 5, ['line 2: x']).lines, ['line 2: x'],
     'a short list is still shown whole, with no tally');
  eq(layoutNotice('floor.dc', 5, []).lines, [], 'and a clean layout has no lines at all');
}

// ------------------------------------------- a tick that followed you to another floor
// A net's checkbox has to outlive a re-parse: the editor re-parses on every
// keystroke and builds fresh net objects, so without a remembered choice the
// tick snapped back mid-edit. It was remembered by name and nothing else, so
// it also outlived loading a different file -- untick `mgmt` on one floor
// plan and the next one's `net mgmt show=yes` arrived hidden, its own
// instruction overruled by a decision about a document it never met.
//
// app.js holds that state and keep.js the rule it follows: the choice is
// kept while the layout's name is the same, and dropped when it changes.
{
  const overrides = new Map();
  let layoutName = '';
  // What loadLayoutText does, in the order it does it, with keep.js's rules.
  const load = (text, name) => {
    keepNetOverrides(overrides, name, layoutName);
    layoutName = name;
    const model = parseLayout(text);
    applyNetOverrides(model, overrides);
    return model;
  };
  const untick = (model, name) => { model.nets.get(name).enabled = false; overrides.set(name, false); };

  const A = 'dc A\n  rack r1 u=4\n    node n1 at=1\n    node n2 at=2\n'
    + 'net mgmt color=#888\nnet data color=#4fa3ff\nlink data n1 n2\nlink mgmt n1 n2\n';
  const B = 'dc B\n  rack r1 u=4\n    node n1 at=1\n    node n2 at=2\n'
    + 'net data color=#4fa3ff show=yes\nnet mgmt color=#888 show=yes\nlink data n1 n2\nlink mgmt n1 n2\n';

  const a = load(A, 'a.dc');
  eq(a.nets.get('mgmt').enabled, true, 'a small floor starts with its nets drawn');
  untick(a, 'mgmt');

  const edited = load(`${A}    node n3 at=3\n`, 'a.dc');
  eq(edited.nets.get('mgmt').enabled, false, 'editing the same layout keeps the tick as it was');
  eq(edited.nets.get('data').enabled, true, 'and leaves the others alone');

  const other = load(B, 'b.dc');
  eq(other.nets.get('mgmt').enabled, true, "another file's show=yes is not overruled");
  eq(overrides.size, 0, 'and nothing is carried over to be applied later');

  // A net the file no longer declares still drops out, as it always did.
  const shrunk = load(A, 'a.dc');
  untick(shrunk, 'mgmt');
  load('dc A\n  rack r1 u=4\n    node n1 at=1\nnet data color=#4fa3ff\n', 'a.dc');
  eq(overrides.has('mgmt'), false, 'a stale entry is dropped when its net goes');
}

// ------------------------------------------- link options that were not options
// bidir= and label= sat in LINK_OPTS and were read by nothing. Cables here
// are undirected -- a pair is deduped by a sorted key and drawn as one line,
// so there is no reverse to wire -- and a per-rule label reached every link
// object and no part of the UI. Both were accepted in silence, and the
// editor had been taught to suggest them.
{
  const wire = (rule) => {
    const m = parseLayout(['dc D', '  rack r1 u=10', '    node tor at=10 role=tor',
                           '    node s[1..3] at={i} role=server',
                           'net n color=#4fa3ff', rule].join('\n'));
    return { links: m.links.length, warnings: m.warnings };
  };

  eq(wire('link n role=server role=tor').warnings, [], 'an ordinary rule says nothing');
  eq(wire('link n role=server role=tor').links, 3, 'and wires the three servers to the ToR');

  for (const dead of ['bidir=yes', 'label=Uplink', 'scoope=rack']) {
    const got = wire(`link n role=server role=tor ${dead}`);
    eq(got.links, 3, `${dead} changes no cable`);
    eq(got.warnings.length, 1, `and ${dead} is reported`);
    ok(got.warnings[0].includes(`"${dead}"`), 'naming the token that did nothing');
    ok(got.warnings[0].includes('scope, mode, cap'), 'and the options that would have worked');
  }

  // cap was the last parseInt in the codebase, with the u=1e9 failure exactly:
  // NaN made `made >= cap` false forever, so cap=abc meant no cap at all, and
  // cap=1e6 read as 1 and wired a single cable.
  eq(wire('link n role=server role=tor cap=2').links, 2, 'a cap stops the rule');
  ok(wire('link n role=server role=tor cap=2').warnings[0].includes('hit the cap of 2'),
     'and says it did');
  const junk = wire('link n role=server role=tor cap=abc');
  eq(junk.links, 3, 'a cap that is not a number is no cap');
  ok(junk.warnings[0].includes('is not a number'), 'and is reported rather than assumed');
  const wide = wire('link n role=server role=tor cap=1e6');
  eq(wide.links, 3, 'cap=1e6 is a million, not one');
  eq(wide.warnings, [], 'and is a perfectly good cap');
  ok(wire('link n role=server role=tor cap=0').warnings[0].includes('outside 1..100000000'),
     'a cap of zero is not a cap, it is a typo');
  eq(wire('link n role=server role=tor cap=0').links, 3, 'and is ignored, not obeyed');

  // Every layout the repo ships stays quiet under the new link checks.
  for (const file of ['examples/small.dc', 'examples/mega.dc', 'examples/hostnames.dc',
                      'examples/three-rows.dc', 'examples/mx/floor.dc', 'examples/iperf/floor.dc',
                      'examples/splice.dc', 'examples/dual-plane.dc']) {
    eq(parseLayout(readFileSync(join(root, file), 'utf8')).warnings, [],
       `${file} wires without a word`);
  }
}

// ------------------------------------------- a label cut in half
// fitText sliced by UTF-16 index, so a cut that landed inside a surrogate
// pair left half a character -- which draws as a replacement box. Names come
// out of somebody's inventory, and emoji turn up in inventories.
{
  // The measurement is the canvas's; the cutting is ours, and that is what
  // is checked here: a prefix of the code points, never of the code units.
  const cutBy = (text, keep) => [...text].slice(0, keep).join('');
  const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/;

  const name = 'rack\u{1F525}\u{1F525}alpha';
  ok(lone.test(name.slice(0, 5)), 'slicing by code unit can leave half a character');
  for (let keep = 0; keep <= [...name].length; keep++) {
    ok(!lone.test(cutBy(name, keep)), `cutting to ${keep} code points leaves none`);
  }
  eq(cutBy(name, 5), 'rack\u{1F525}', 'and a cut after the first emoji keeps it whole');
  eq(cutBy('plain', 3), 'pla', 'ordinary text cuts exactly as before');
}

// ------------------------------------------- pair, between lists that do not pair
// mode=pair takes the first match of each selector, then the second. When
// the two sides are different lengths it stops at the shorter one and the
// surplus went without a word -- and the existing "wired nothing" warning
// only fires when a rule wires nothing at all, so a rule that wired two of
// eight looked like a rule that worked.
{
  const wire = (servers, tors, rule) => {
    const rows = ['dc D', '  room R', '    rack r[1..2] u=20'];
    for (let i = 1; i <= tors; i++) rows.push(`      node t${i} at=${20 - i} role=tor`);
    for (let i = 1; i <= servers; i++) rows.push(`      node s${i} at=${i} role=server`);
    rows.push('net n color=#4fa3ff', rule);
    const m = parseLayout(rows.join('\n'));
    return { links: m.links.length, warnings: m.warnings };
  };
  const PAIR = 'link n role=server role=tor scope=rack mode=pair';

  const even = wire(3, 3, PAIR);
  eq(even.warnings, [], 'two sides of the same length pair cleanly');
  eq(even.links, 6, 'and every one of them is wired');

  const lopsided = wire(3, 1, PAIR);
  eq(lopsided.links, 2, 'a shorter side stops the pairing there');
  eq(lopsided.warnings.length, 1, 'and that is reported');
  ok(lopsided.warnings[0].includes('4 elements'), 'counting the surplus across every scope group');
  ok(lopsided.warnings[0].includes('mode=star'), 'and naming the mode that would wire them all');
  ok(wire(5, 2, PAIR).warnings[0].includes('6 elements'), 'the count is the total, not the per-group one');

  // One selector is a different thing: five matches cannot be paired, and
  // the odd one out is inherent rather than a mistake.
  const odd = parseLayout('rack A\n  node n[1..5] role=server\nnet x\nlink x role=server mode=pair\n');
  eq(odd.warnings, [], 'an odd count on one selector is not a mistake to report');
  eq(odd.links.length, 2, 'and pairs what it can');

  // examples/mx/floor.dc pairs eight switches in one hall with eight in the
  // other; examples/iperf/floor.dc used to pair two spines with eight ToRs,
  // on a net its own star rule had already wired, leaving six racks with no
  // uplink and two duplicate cables to show for it.
  const iperf = parseLayout(readFileSync(join(root, 'examples/iperf/floor.dc'), 'utf8'));
  eq(iperf.warnings, [], 'examples/iperf/floor.dc wires every rack it declares');
  eq(iperf.links.filter((l) => l.net === 'uplink').length, 16,
     'every one of the eight ToRs reaches both spines');
}

// ------------------------------------------- how far out is "out"
// A z-score says how unusual and never how much, and the ramp clamps at
// ±zRange, so an element at -4.8σ painted exactly like one at -3.1σ -- the
// difference vanished at the one extreme worth looking at. Measured on the
// shipped example: iperf_gbps has twenty hosts past ±3σ, all the same colour.
{
  const plan = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
  const bound = (name) => {
    const raw = parseResults(readFileSync(join(root, 'examples/small-results.tsv'), 'utf8'),
                             new Map(), [], 'r.tsv');
    const o = bindOverlay(raw.get(overlayKey('r.tsv', name)), plan);
    o.standardize = 'colour';
    recomputeStats(o, plan);
    return o;
  };

  // The extremes are measured with the stats, since nothing else can say
  // where the tail actually reaches.
  const iperf = bound('iperf_gbps');
  ok(Math.abs(iperf.stats.zMin - -4.82) < 0.01, `iperf reaches -4.82σ  (${iperf.stats.zMin})`);
  ok(Math.abs(iperf.stats.zMax - 0.46) < 0.01, 'and only +0.46σ the other way');

  const off = offScale(iperf, plan);
  eq(off.count, 20, 'twenty hosts sit past the default ±3σ');
  ok(Math.abs(off.worst - -4.82) < 0.01, 'and the furthest is reported, signed');
  eq(off.range, 3, 'against the range actually in force');

  // Widening past the furthest point empties the tail -- which is what the
  // fit button does, and the only way those twenty become distinguishable.
  iperf.zRange = 5;
  const wide = offScale(iperf, plan);
  eq(wide.count, 0, 'nothing is clamped once the range covers the data');
  eq(wide.range, 5, 'and the answer is for the new range, not the memoised old one');

  // A metric whose tail is inside the scale says so.
  const fio = bound('fio_kiops');
  eq(offScale(fio, plan).count, 1, 'fio has one past ±3σ');
  ok(Math.abs(offScale(fio, plan).worst - 3.11) < 0.01, 'at +3.11σ');

  // The memo is keyed on what can change the answer, so it cannot go stale.
  const temp = bound('temp_c');
  const first = offScale(temp, plan);
  ok(offScale(temp, plan) === first, 'asking twice costs one walk');
  temp.zRange = 1;
  ok(offScale(temp, plan) !== first, 'and changing the range asks again');
  ok(offScale(temp, plan).count > first.count, 'a tighter range clamps more');
}

// ------------------------------------------- a reading needs both numbers
// The z-score alone cannot say how much: +2σ is 17C on one metric and 0.4%
// on another. In `values` mode the raw figure was recoverable from no
// surface at all -- element, tooltip and inspector all printed the z.
{
  const plan = parseLayout(['dc D', '  rack r1 u=6', '    node n1 at=1',
                            '    node n2 at=2', '    node n3 at=3'].join('\n'));
  const o = bindOverlay(parseResults('!test m unit=C\nm n1 10\nm n2 20\nm n3 30\n',
                                     new Map(), [], 'f').get(overlayKey('f', 'm')), plan);
  const n3 = plan.byKey.get('D/r1/n3');
  const val = () => overlayValue(o, n3).value;

  o.standardize = 'off';
  eq(readingText(o, val()), '30C', 'unstandardised, a reading is just the reading');
  eq(formatValue(o, val()), '30', 'and the floor plan shows the number');

  o.standardize = 'colour';
  recomputeStats(o, plan);
  eq(readingText(o, val()), '30C  +1.22σ', 'colouring by z puts the z beside the value');
  eq(formatValue(o, val()), '30', 'while the floor plan still shows the value');

  o.standardize = 'values';
  eq(readingText(o, val()), '30C  +1.22σ', 'and in values mode the raw figure comes back');
  eq(formatValue(o, val()), '+1.22', 'though the floor plan shows the z, as that mode asks');

  // σ is the unit of a z-score. A verdict has none, and "PASSσ" is not a
  // reading -- unitFor answers for the overlay, not for the value it labels.
  const verdict = bindOverlay(parseResults('v n1 PASS\n', new Map(), [], 'f')
    .get(overlayKey('f', 'v')), plan);
  verdict.standardize = 'values';
  eq(valueWithUnit(verdict, 'PASS'), 'PASS', 'a verdict is never given a sigma');
  eq(readingText(verdict, 'PASS'), 'PASS', 'through either printer');
}

// ------------------------------------------- is σ a fair yardstick here
// A shared z scale assumes one σ means the same thing on every metric, which
// holds only while their distributions are a similar shape. The panel rested
// on that and never stated it. The two-sigma tail against what a normal
// distribution puts there is the cheapest check, and it belongs with the
// stats because it is a property of the distribution, not of the ramp.
{
  const spread = (values) => {
    const plan = parseLayout(['dc D', `  rack r1 u=${values.length + 2}`]
      .concat(values.map((_, i) => `    node n${i + 1} at=${i + 1}`)).join('\n'));
    const o = bindOverlay(parseResults(`!test m unit=X\n${
      values.map((v, i) => `m n${i + 1} ${v}`).join('\n')}\n`, new Map(), [], 'f')
      .get(overlayKey('f', 'm')), plan);
    o.standardize = 'colour';
    recomputeStats(o, plan);
    return o.stats;
  };
  const near = (n, c, s) => Array.from({ length: n }, (_, i) => c + (i % 2 ? s : -s));

  eq(NORMAL_BEYOND_2SD, 0.0455, 'a normal distribution puts 4.55% beyond two sigma');

  // The count rides along with the mean and spread, in the same pass.
  const tight = spread(near(100, 10, 0.5));
  eq(tight.n, 100, 'the population is the measured elements');
  eq(tight.wide, 0, 'two clean clusters of one value have no tail at all');

  // A fixed ratio will not do, and this is the case that proves it: on twenty
  // elements the expected tail is 0.9, so one element either side doubles the
  // percentage and a ratio test marks noise as a finding.
  const small = spread([8, 9, 9, 10, 10, 10, 10, 10, 11, 11, 12, 7, 13, 10, 10, 10, 9, 11, 10, 10]);
  ok(small.wide / small.n > 2 * NORMAL_BEYOND_2SD,
     `twenty ordinary values can sit at twice normal by chance  (${small.wide}/${small.n})`);
  eq(tailIsOdd(small), false, 'and are not marked, because at that size it means nothing');

  // Once there are enough elements to tell, the shapes that make σ lie do get
  // caught: a split population (σ set by the gap, nothing in the tails) and a
  // fat tail (σ set by the bulk, too much outside it).
  eq(tailIsOdd(spread([...near(10, 10, 0.2), ...near(10, 100, 0.2)])), false,
     'a split population of twenty is still too small to call');
  eq(tailIsOdd(spread([...near(50, 10, 0.2), ...near(50, 100, 0.2)])), true,
     'at a hundred it is called');
  eq(tailIsOdd(spread([...near(90, 10, 0.2), 22, 24, 26, 28, 30, 21, 23, 25, 27, 29])), true,
     'and so is a fat tail at the same size');

  eq(tailIsOdd(null), false, 'no stats is not an odd shape');
  eq(tailIsOdd({ n: 100, sd: 0, wide: 0 }), false, 'nor is a metric with no spread to speak of');

  // Every metric the repo ships stays quiet: a mark that fires on ordinary
  // data is a mark people learn to ignore.
  const plan = parseLayout(readFileSync(join(root, 'examples/small.dc'), 'utf8'));
  for (const raw of parseResults(readFileSync(join(root, 'examples/small-results.tsv'), 'utf8'),
                                 new Map(), [], 'r.tsv').values()) {
    const o = bindOverlay(raw, plan);
    if (!o.numeric) continue;
    o.standardize = 'colour';
    recomputeStats(o, plan);
    eq(tailIsOdd(o.stats), false, `examples: ${o.name} is a shape σ describes fairly`);
  }
}

// ------------------------------- every example can be load-tested (DV-047)
// The load generator writes each tool's files by host name -- mx's matrix and
// netmesh's mesh label their rows and columns with it -- so a layout whose
// hosts share a name is refused. Seven examples were, examples/mx/floor.dc
// among them, the floor built for mx. Every example with hosts is held to it
// here, the next one included.
{
  // Floors with no wired servers have nothing to load.
  const NO_HOSTS = new Set(['fabric/fabric.dc', 'labels.dc', 'three-rows.dc']);
  // Floors to look at, not to load-test: the gallery names its machines in
  // words, as a floor plan for visitors would ("Database server 1"), which no
  // tool takes as a host. They are refused for that, and never for a clash.
  // Whether they should be load-testable too is the owner's to decide (DV-047).
  const IN_WORDS = new Set(['gallery/ai-cluster/hall.dc', 'gallery/edge/comms-room.dc', 'gallery/enterprise/server-room.dc',
    'gallery/hpc/cluster.dc', 'gallery/single-rack/rack.dc']);
  const files = readdirSync(join(root, 'examples'), { recursive: true }).filter((f) => f.endsWith('.dc')).map((f) => f.split(sep).join('/')).sort();
  ok(files.length >= 20, `every example layout is checked  (${files.length})`);
  for (const file of files) {
    const model = parseLayout(readFileSync(join(root, 'examples', file), 'utf8'));
    const { hosts } = hostsFor(model);
    const why = runProblem(hosts);
    ok(!/ called /.test(why), `examples/${file}: no two of its ${hosts.length.toLocaleString()} hosts share a name${why ? `  (${why})` : ''}`);
    if (NO_HOSTS.has(file)) eq(why, 'the load needs two hosts or more to run', `examples/${file} has no hosts to load, as expected`);
    else if (IN_WORDS.has(file)) ok(/the tools cannot take/.test(why), `examples/${file} names its machines in words, which no tool takes  (${why})`);
    else eq(why, '', `examples/${file}: the load generator can write all ${hosts.length.toLocaleString()} hosts into the tools' files`);
  }

  // The mx floor, end to end: all three tools' files, and dcprobe's.
  const floor = parseLayout(readFileSync(join(root, 'examples/mx/floor.dc'), 'utf8'));
  const { hosts } = hostsFor(floor);
  eq(hosts.length, 118, 'examples/mx/floor.dc: 118 hosts, both halls and the service cage');
  const made = runPairs(generateFlows(floor, { pattern: 'all', value: 1, unit: 'Gb/s' }).flows, { toGbps: 1, unit: 'Gb/s', sized: null });
  eq(made.hosts.length, 118, 'a load between every one of them');
  for (const tool of RUN_TOOLS) {
    eq(runWhy(tool, made), '', `examples/mx/floor.dc: ${tool} takes the load`);
    const built = RUN_BUILDERS[tool](made, { seconds: 60 });
    const text = built.files.map((f) => f.text).join('\n');
    ok(text.includes('wr02r05u01') && text.includes('wr02r01u01') && text.includes('wr01r01u01'),
       `and its files name row B of Hall 2 apart from row A, and from Hall 1  (${built.files.map((f) => f.name).join(', ')})`);
  }
  eq(runProblem(hosts), '', 'dcprobe’s panel takes the same hosts');
  const probe = probeFiles(hosts).files[0].text.split('\n').filter((line) => line && !line.startsWith('#'));
  eq([probe.length, new Set(probe).size], [118, 118], 'and its hosts.txt lists each of them once');

  // Renaming hosts must not move a reading: every results file that ships
  // with a layout still lands every sample on exactly one element.
  for (const [layout, results] of [
    ['small.dc', ['small-results.tsv']],
    ['hostnames.dc', ['hostnames-results.tsv']],
    ['dual-plane.dc', ['dual-plane-counters.tsv', 'dual-plane-flows.tsv', 'dual-plane-health.tsv', 'dual-plane-hosts.tsv', 'dual-plane-peers.tsv']],
    ['mx/floor.dc', ['mx/mx-results.tsv']],
    ['iperf/floor.dc', ['iperf/results.tsv']],
    ['fabric/fabric.dc', ['fabric/counters.tsv', 'fabric/rates.tsv']],
    ['fabric-links/wired.dc', ['fabric/counters.tsv']],
  ]) {
    const model = parseLayout(readFileSync(join(root, 'examples', layout), 'utf8'));
    for (const file of results) {
      for (const [name, ov] of parseResults(readFileSync(join(root, 'examples', file), 'utf8'), new Map(), [], file)) {
        const b = bindOverlay(ov, model);
        eq([b.unresolved.length, b.ambiguous.length], [0, 0], `examples/${file} on ${layout}: every ${name} reading lands on one element  (${ov.samples.length})`);
      }
    }
  }
}

// ------------------------------------------- the load, to run for real
{
  const m = parseLayout([
    'dc D',
    '  row A',
    '    rack r[1..2] u=10 addr=10.9.9.9',
    '      node h[1..3] role=server name={rack}{id}',
    '      node t role=tor +switch name={rack}tor',
    '  row S',
    '    rack SP u=4',
    '      node spine role=spine +switch',
    'net nic gbps=25',
    'net up gbps=100',
    'link nic scope=rack role=server role=tor',
    'link up role=tor role=spine',
  ].join('\n'));
  const h = (name) => m.all.find((el) => el.name === name);
  eq(hostToken(h('r1h1')), { name: 'r1h1', addr: 'r1h1' }, 'a host the tools reach by its name, when it has no addr=');
  ok(!('addr' in h('r1h1').attrsEff), 'and a rack’s addr= is not its servers’: an address is one device’s');

  const all = generateFlows(m, { pattern: 'all', value: 10, unit: 'Gb/s' });
  const made = runPairs(all.flows, { toGbps: 1, unit: 'Gb/s', sized: null });
  eq([made.hosts.length, made.pairs.length], [6, 30], 'every directed pair of six hosts, once');
  eq(made.hosts.map((el) => el.name), ['r1h1', 'r1h2', 'r1h3', 'r2h1', 'r2h2', 'r2h3'], 'in the layout’s order');
  ok(made.pairs.every((p) => Math.abs(p.gbps - 2) < 1e-9 && p.pps === 0 && p.back === 0), 'each at its share of the host’s 10 Gb/s');
  const twice = runPairs([...all.flows, ...all.flows], { toGbps: 1, unit: 'Gb/s', sized: null });
  ok(twice.pairs.length === 30 && twice.pairs.every((p) => Math.abs(p.gbps - 4) < 1e-9), 'two flows of a pair are one pair, at both rates');
  const out = runPairs(all.flows, { toGbps: 1, unit: 'Gb/s', sized: null }, (el) => el.parent === h('r1h1').parent);
  eq([out.pairs.length, out.dropped, out.hosts.length], [6, 24, 3], 'flows to or from a host taken out are left out: nothing runs there');

  // Sized: requests a second, each answered the other way.
  const sizedFlows = all.flows.slice(0, 1).map((f) => ({ ...f, value: 1000 }));
  const sized = runPairs(sizedFlows, { toGbps: null, unit: 'pps', sized: { bytes: 434, reply: 934 } });
  const there = sized.pairs.find((p) => p.src === sizedFlows[0].src);
  const back = sized.pairs.find((p) => p.dst === sizedFlows[0].src);
  ok(there.pps === 1000 && Math.abs(there.gbps - 0.004) < 1e-12, 'a sized request: its rate, and its bits at its size on the wire');
  ok(back && back.pps === 0 && Math.abs(back.back - 0.008) < 1e-12, 'and its reply, the other way, for a tool that has to send it itself');
  const odd = runPairs(all.flows, { toGbps: null, unit: '%', sized: null });
  eq(runWhy('mx', odd), 'this load is neither a bit rate nor a packet rate, so no tool can send it', 'a load in neither has nothing to give a tool');
  const unsized = runPairs(all.flows, { toGbps: null, unit: 'pps', sized: null });
  ok(runWhy('iperf', unsized).startsWith('iperf sends a bit rate'), 'iperf needs bits; packets with no size are mx’s');
  eq(runWhy('mx', unsized), '', 'which mx takes as they are');

  eq(runProblem([h('r1h1')]), 'the load needs two hosts or more to run', 'a load needs two ends');
  const same = parseLayout('dc D\n  rack a\n    node u1 role=server\n  rack b\n    node u1 role=server');
  ok(runProblem(same.all.filter((el) => el.kind === 'node')).startsWith('two hosts are both called u1'),
     'two hosts of one name cannot both be in a tool’s files: their results would land on one');
  const spaced = parseLayout('dc D\n  node a role=server name="web 1"\n  node b role=server');
  ok(runProblem(spaced.all.filter((el) => el.kind === 'node')).includes('web 1'), 'nor a name with a space in it');

  // DV-047: a clash says where the hosts are, and gives a name= that tells
  // them apart in this layout. The fixed {rack}{id} it used to suggest still
  // clashes where racks are numbered again in every row and every hall, as
  // examples/small.dc's were.
  eq(runProblem(same.all.filter((el) => el.kind === 'node')),
     'two hosts are both called u1 (D/a/u1 and D/b/u1): the tools tell hosts apart by name, so give each its own (name={rack}{id} tells the two apart)',
     'two hosts of one name: both their paths, and the name= that tells them apart');
  const rowsOf = (name) => parseLayout(['dc D', '  room [H1,H2]', '    row [A,B]', '      rack R[1..2] u=4', '        node tor at=4 role=tor +switch',
    `        node s[1..2] role=server${name ? ` ${name}` : ''}`, 'net nic', 'link nic scope=rack role=server role=tor'].join('\n'));
  const rowHosts = hostsFor(rowsOf('')).hosts;
  const told = runProblem(rowHosts);
  ok(told.startsWith('8 hosts are all called s1 (D/H1/A/R1/s1, D/H1/A/R2/s1, …), and 1 more name is shared: '),
     `many of one name: how many, the first two paths, and how many other names are shared  (${told})`);
  ok(told.endsWith('(name={room}{row}{rack}{id} tells all 16 apart)'), 'and the fewest levels that tell every one of them apart here');
  eq(apartPattern(rowHosts), 'name={room}{row}{rack}{id}', 'apartPattern: nearest first, a level at a time, until no two are alike');
  ok(runProblem(hostsFor(rowsOf('name={rack}{id}')).hosts).startsWith('4 hosts are all called R1s1 (D/H1/A/R1/s1, D/H1/B/R1/s1, …)'),
     'the old fixed hint, name={rack}{id}, still clashes on such a floor');
  eq(runProblem(hostsFor(rowsOf('name={room}{row}{rack}{id}')).hosts), '', 'and the name= the refusal gives does not');
  const held = parseLayout('dc D\n  rack a\n    node u1 role=server\n  rack b\n    node u1 role=server\n  rack c\n    node x role=server name=au1');
  ok(runProblem(held.all.filter((el) => el.kind === 'node')).endsWith('(name={dc}{rack}{id} tells the two apart)'),
     'a pattern that would give one of them a name another host already has goes a level further');
  const apartNot = parseLayout('dc D\n  rack a\n    node u1 role=server\n  cage c\n    node u1 role=server');
  ok(runProblem(apartNot.all.filter((el) => el.kind === 'node')).endsWith('so give each its own (with name=)'),
     'and where no level they share tells them apart, it suggests none rather than one that does not work');
  eq(apartPattern([]), '', 'no hosts, no pattern');

  // mx: a bit rate in full frames, a cell a pair's requests a second.
  const mx = buildMx(made, { seconds: 90, connections: 2, summary: 'all to all' });
  const matrix = mx.files[0];
  eq(matrix.name, 'matrix.csv', 'mx gets matrix.csv');
  const lines = matrix.text.trim().split('\n');
  eq(lines.slice(0, 3), [
    '# mx matrix v1 -- rows send, columns receive, cells are packets/sec',
    '# tx_size=1472 rx_size=32 port=5300',
    '# every request of 1472 bytes is answered with a reply of 32 bytes',
  ], 'in mx’s own header, a bit rate sent as full frames');
  const head = lines.find((l) => l.startsWith('src\\dst,'));
  eq(head, 'src\\dst,r1h1,r1h2,r1h3,r2h1,r2h2,r2h3', 'its hosts by the layout’s names');
  const pps = String(Math.round((2e9) / ((1472 + 66) * 8)));
  eq(lines[lines.length - 1], `r2h3,${[pps, pps, pps, pps, pps].join(',')}`, 'each cell 2 Gb/s in requests a second, the diagonal left empty');
  ok(lines.filter((l) => l.startsWith('#')).every((l) => !/=/.test(l) || /^# tx_size=/.test(l)),
     'and no comment says key=value but the config, which mx would read as config');
  ok(mx.commands.includes('mx run --matrix matrix.csv --for 90 --streams 2 --workers 9'),
     'run for as long as asked, a socket a connection, and the workers this load needs');
  // Workers, as mx hints sizes them: each host sends 5 x 162,549 requests a
  // second, so 2 x 812,744 / 200k + 1 = 9 -- past auto's 8, so said.
  ok(mx.notes.some((n) => /Each host needs about 9 mx worker processes .* the busiest host handles 812,744 requests a second .* so the run says --workers 9: auto stops at 8\. Each host needs 9 cores for them\./.test(n)),
     `and the notes say why  (${mx.notes.find((n) => /worker/.test(n))})`);
  const light = runPairs(all.flows, { toGbps: 0.1, unit: 'Gb/s', sized: null });
  const lightMx = buildMx(light, { seconds: 90, connections: 2 });
  ok(lightMx.commands.includes('mx run --matrix matrix.csv --for 90 --streams 2')
     && lightMx.notes.some((n) => /which --workers auto gives a host of 2 cores or more/.test(n)),
     'a light load: auto is enough, and the notes say how many cores it takes');
  eq(mxWorkers(light, { connections: 12 }).workers, 12, 'never fewer workers than the processes a flow');
  eq(mxWorkers(light, { connections: 12 }).flag, true, 'and more than auto runs, said');
  // The cores each host has for the run: a worker is a process, one a core.
  const set4 = mxWorkers(made, { connections: 2, cores: 4, coresOf: () => 4 });
  eq([set4.workers, set4.want, set4.set, set4.flag], [4, 9, true, true], 'cores per server says how many workers, outright');
  const mx4 = buildMx(made, { seconds: 90, connections: 2, cores: 4, coresOf: () => 4 });
  ok(mx4.commands.includes('mx run --matrix matrix.csv --for 90 --streams 2 --workers 4'), 'and the run says so, under auto’s 8 too');
  ok(mx4.notes.some((n) => /Each host runs 4 mx worker processes, one a core, as cores per server says \(--workers 4\)\. The load wants about 9 .* so 4 may not keep up\./.test(n)),
     `with what the load would want  (${mx4.notes.find((n) => /worker/.test(n))})`);
  const capped6 = mxWorkers(made, { connections: 2, coresOf: () => 6 });
  eq([capped6.workers, capped6.capped, capped6.flag], [6, true, false], 'a host’s cores= caps the estimate; six is auto’s to give');
  const mx6 = buildMx(made, { seconds: 90, connections: 2, coresOf: () => 6 });
  ok(mx6.commands.includes('mx run --matrix matrix.csv --for 90 --streams 2')
     && mx6.notes.some((n) => /wants about 9 .* gives its hosts 6 cores \(cores=\), and a worker is a core, so the run leaves --workers auto/.test(n)),
     `and the notes say what it wanted  (${mx6.notes.find((n) => /worker/.test(n))})`);
  ok(buildMx(made, { connections: 2, coresOf: (el) => (el.name === 'r1h1' ? 3 : 12) }).commands.some((c) => / --workers /.test(c)) === false
     && mxWorkers(made, { connections: 2, coresOf: (el) => (el.name === 'r1h1' ? 3 : 12) }).workers === 3,
     'the host with fewest cores sets it: mx runs the same number everywhere');
  // Six hosts all to all: five peers out and five in, two connections each.
  eq(hostConnections(made, 2), 20, 'the busiest host holds a pair’s connections for every peer, each way');
  const ip32 = buildIperf(made, { connections: 2, cores: 32, coresOf: () => 32 });
  ok(ip32.notes.some((n) => /The busiest host holds 20 connections \(2 a pair, sending and receiving\), each mostly one core’s work: so at most 20 of its 32 cores carry them\. Raise connections a flow to use more; iperf has no cores setting of its own\./.test(n)),
     `iperf: fewer connections than cores leaves cores idle  (${ip32.notes.find((n) => /busiest host holds/.test(n))})`);
  ok(buildIperf(made, { connections: 2, cores: 8, coresOf: () => 8 }).notes.some((n) => /over the 8 cores it has for the run: iperf has no cores setting of its own, and the kernel spreads them\./.test(n)),
     'and more than enough is the kernel’s to spread');
  ok(buildIperf(made, { connections: 2 }).notes.some((n) => /^The busiest host holds 20 connections .*work\.$/.test(n)), 'with no cores said, just the count');
  const nm4 = buildNetmesh(made, { connections: 2, cores: 4, coresOf: () => 4 });
  ok(nm4.notes.some((n) => /netmesh is one light agent process a host, whatever the cores: cores per server \(4\) goes to the mx run under it, as --workers\./.test(n))
     && nm4.commands.some((c) => /-- mx run .* --workers 4 --reports reports-mx$/.test(c)), 'netmesh: the cores go to the mx run under it');
  // Incast: the one receiving answers every request, so it is the busiest.
  const into = runPairs([{ src: h('r1h1'), dst: h('r2h1'), value: 1 }, { src: h('r1h2'), dst: h('r2h1'), value: 1 },
    { src: h('r1h3'), dst: h('r2h1'), value: 1 }], { toGbps: 1, unit: 'Gb/s', sized: null });
  eq(Math.round(mxWorkers(into).peak), Math.round(3e9 / ((1472 + 66) * 8)), 'the busiest host is the one answering every request');
  ok(mx.commands.includes('mx export --matrix matrix.csv --peers -o mx_results.tsv'), 'and exported for the viewer');
  const mxSized = buildMx(sized, {});
  ok(mxSized.files[0].text.includes('# tx_size=434 rx_size=934 port=5300') && mxSized.files[0].text.includes(',1000'),
     'a sized load keeps its sizes and its rate');
  const jumbo = buildMx(made, { mtu: 9000 }).files[0].text;
  ok(jumbo.includes('# tx_size=8972 rx_size=32 port=5300') && jumbo.includes(`,${Math.round(2e9 / ((8972 + 66) * 8))},`),
     'at MTU 9000, a bit rate goes as full jumbo frames: a sixth of the packets');
  eq(mxSizes(sized, 9000).tx, 434, 'and a sized load keeps its own size whatever the MTU');

  // iperf: one rate, one plan; -b each stream's share.
  const ip = buildIperf(made, { seconds: 90, connections: 2 });
  eq(ip.files.map((f) => f.name), ['iperf_plan.conf'], 'one rate is one plan');
  const plan = ip.files[0].text;
  // 2 Gb/s on the wire a pair, 1 a stream; iperf paces payload, 1448 bytes
  // of every 1538 on the wire at MTU 1500.
  eq(tcpPayloadShare(1500), 1448 / 1538, 'TCP payload at MTU 1500: 1448 bytes of every 1538 on the wire');
  eq(tcpPayloadShare(9000), 8948 / 9038, 'and at 9000, 8948 of 9038');
  ok(plan.includes('# port=5001 duration=90 streams=2\n# bandwidth=941.5m\n'),
     'its -b each stream’s share of the payload, so the cable carries exactly the model’s 1 Gb/s a stream -- in iperf2’s decimal m, its M being 2^20 -- in its own 128 KiB writes');
  ok(/# bandwidth=990m\n/.test(buildIperf(made, { connections: 2, mtu: 9000 }).files[0].text), 'at MTU 9000, less of it is headers');
  ok(/# bandwidth=470\.7k length=588\n/.test(buildIperf({ ...made, pairs: made.pairs.map((p) => ({ ...p, gbps: 0.0005 })) }, {}).files[0].text),
     'under a megabit, in decimal kilobits, written 10 ms at a time -- iperf2 refuses its 128 KiB writes at that rate');
  ok(/# bandwidth=94\.15m length=117685\n/.test(buildIperf({ ...made, pairs: made.pairs.map((p) => ({ ...p, gbps: 0.1 })) }, {}).files[0].text),
     'and 10 ms writes up to where they reach its own 128 KiB');
  ok(ip.notes.some((n) => /-b is 94\.1% of the model’s rate/.test(n)), 'and the notes say why');
  ok(plan.includes('src\\dst,r1h1,r1h2,r1h3,r2h1,r2h2,r2h3\nr1h1,,x,x,x,x,x\n'), 'and a pair grid of who sends to whom');
  ok(ip.commands.includes('iperf-orchestrator run --plan iperf_plan.conf --servers iperf_plan.conf --run-id dcviz --for 90'),
     'run from the plan, which is its own server list');
  ok(ip.commands.some((c) => c.startsWith('iperf-orchestrator export-overlay') && c.includes('--overlay-out iperf_results.tsv')),
     'and exported for the viewer');
  // Two rates: two plans, two ports, one results file.
  const mixed = { ...made, pairs: made.pairs.map((p, i) => ({ ...p, gbps: i % 2 ? 2 : 5 })) };
  const ip2 = buildIperf(mixed, {});
  eq(ip2.files.map((f) => f.name), ['iperf_plan-1.conf', 'iperf_plan-2.conf'], 'two rates are two plans');
  ok(ip2.files[0].text.includes('# port=5001') && ip2.files[1].text.includes('# port=5002'), 'each on a port of its own, to run at once');
  const exports = ip2.commands.filter((c) => c.includes('export-overlay'));
  ok(exports.length === 2 && !exports[0].includes('--overlay-append') && exports[1].includes('--overlay-append'),
     'both into one results file');
  // Runs at once each keep a remote directory of their own: a run ends by
  // removing its --remote-dir, and a host can be in both rates' runs.
  ok(ip2.files[0].text.includes('# remote_dir=/tmp/iperf_orchestrator-dcviz-1\n') && ip2.files[1].text.includes('# remote_dir=/tmp/iperf_orchestrator-dcviz-2\n'),
     'two rates at once: a remote directory each');
  ok(!ip.files[0].text.includes('remote_dir='), 'one run alone keeps the default');
  ok(ip2.notes.some((n) => /a run ends by removing its remote directory/.test(n)), 'and the notes say why');
  const many = rateGroups(made.pairs.map((p, i) => ({ ...p, gbps: 1 + i })));
  ok(many.length <= 8 && many.reduce((n, g) => n + g.pairs.length, 0) === 30, 'thirty rates are binned into eight runs at most, every pair in one');
  // An address the tools reach a host at, and the map back to its name.
  const addressed = parseLayout('dc D\n  node a role=server addr=10.0.0.1\n  node b role=server\nnet n gbps=10\nlink n name=a name=b');
  const madeA = runPairs(generateFlows(addressed, { pattern: 'all', value: 1, unit: 'Gb/s' }).flows, { toGbps: 1, unit: 'Gb/s', sized: null });
  const ipA = buildIperf(madeA, {});
  ok(ipA.files[0].text.includes('src\\dst,10.0.0.1,b'), 'iperf tests the address');
  eq(ipA.files[1] && ipA.files[1].text, '10.0.0.1 a\n', 'and hosts.map turns it back into the layout’s name');
  ok(ipA.commands.some((c) => c.includes('--overlay-map hosts.map')), 'for the export');
  ok(buildMx(madeA, {}).files[0].text.includes('src\\dst,a=10.0.0.1,b'), 'mx takes name=address');

  // netmesh: the pairs, probed.
  const nm = buildNetmesh(made, { seconds: 90, connections: 2 });
  ok(nm.files[0].text.includes('# size=64 port=5310 pps=10 flows=2\n'), 'netmesh probes ten a second, over as many flows as connections');
  ok(nm.files[0].text.includes('\nr1h1,,10,10,10,10,10\n'), 'every pair of the load');
  // What netmesh takes of the generator's settings, and what it does not:
  // never the load described as if netmesh sent it.
  const said = [...nm.notes, nm.files[0].text].join('\n');
  ok(!/offered|requests a second|Gb\/s/.test(said), 'netmesh’s notes and mesh.csv never describe a rate netmesh does not send');
  ok(/takes only which hosts talk to which -- 30 pairs among 6 hosts.*how long \(90 s\).*2 probe flows a pair \(flows=\)/.test(nm.notes[0]),
     'they say what it takes of the generator: the pairs, the seconds, the connections as flows');
  ok(/whatever the load’s rate: the rate, its unit, and the request and reply sizes go only to the mx run under it/.test(nm.notes[1])
     && /MTU 1500 is not given to netmesh/.test(nm.notes[2]), 'and what it does not: the rate and sizes, and the MTU');
  ok(/^# probed only: netmesh does not send the load or its rate$/m.test(nm.files[0].text), 'mesh.csv says so too');
  ok(nm.commands.some((c) => c.includes('--baseline 20 -- mx run')), 'idle first and then under the load, if you give it one');
  ok(nm.commands.filter((c) => !c.startsWith('#')).every((c) => !c.includes('--baseline')),
     'the run under the load is there to swap in, commented, so the script runs one netmesh run');

  // --bind: the NIC to load, where ssh goes over another -- a plan setting
  // for iperf, on the run for mx and netmesh, and the mx under netmesh too.
  eq(bindProblem(''), '', 'no --bind is fine');
  eq(bindProblem('eth1'), '', 'an interface name is a pattern');
  eq(bindProblem('10.20.'), '', 'so is part of an address');
  ok(/no spaces/.test(bindProblem('eth 1')) && /shell/.test(bindProblem('eth1;reboot')) && /shell/.test(bindProblem("e'1")),
     'a space, a quote or shell syntax is not');
  const ipB = buildIperf(made, { seconds: 90, connections: 2, bind: 'mlx5' });
  ok(ipB.files[0].text.includes('# bandwidth=941.5m\n# bind=mlx5\n'), 'iperf: bind= in the plan, which every command reads');
  ok(!ipB.commands.some((c) => c.includes('--bind')), 'so no command needs it');
  ok(ipB.notes.some((n) => /NIC matching mlx5/.test(n)), 'and the notes say which NIC the traffic rides');
  ok(!plan.includes('bind='), 'no bind= without one');
  ok(buildMx(made, { seconds: 90, connections: 2, bind: 'eth1' }).commands
    .includes('mx run --matrix matrix.csv --for 90 --streams 2 --workers 9 --bind eth1'), 'mx: --bind on the run');
  const nmB = buildNetmesh(made, { seconds: 90, connections: 2, bind: 'eth1' });
  ok(nmB.commands.includes('netmesh run --mesh mesh.csv --for 90 --bind eth1'), 'netmesh: --bind on the run');
  ok(nmB.commands.some((c) => c.includes('--baseline 20 --bind eth1 -- mx run') && c.endsWith('--streams 2 --workers 9 --bind eth1 --reports reports-mx')),
     'and on the mx run under it, with the workers its load needs, and reports of its own: both tools write reports/<host>.csv');

  // Areas: each a run of its own, on hosts of its own -- its own files, run
  // ids, remote directories and reports -- and several merged into one
  // script that checks each, starts them all at once and collects each.
  eq([tagged('matrix.csv', 'A'), tagged('reports', 'B'), tagged('/var/tmp/mx', 'A'), tagged('mx-run.tsv', ''), tagged('hosts.map', 'g1')],
     ['matrix-A.csv', 'reports-B', '/var/tmp/mx-A', 'mx-run.tsv', 'hosts-g1.map'], 'a file of an area’s own');
  const rack = (r) => runPairs(all.flows.filter((f) => f.src.name.startsWith(r) && f.dst.name.startsWith(r)), { toGbps: 1, unit: 'Gb/s', sized: null });
  const [areaA, areaB] = [rack('r1'), rack('r2')];
  const tiny = { text: 'dc D\n', name: 'tiny.dc' };
  const mxAreaA = buildMx(areaA, { seconds: 90, connections: 2, area: 'A', expected: 'e\n', model: tiny });
  const mxAreaB = buildMx(areaB, { seconds: 90, connections: 2, area: 'B', expected: 'e\n', model: tiny });
  eq(mxAreaA.files.map((f) => f.name), ['matrix-A.csv', 'model.dc', 'expected-A.tsv'], 'an area’s matrix and expected.tsv, named for it');
  ok(mxAreaA.commands.includes('mx run --matrix matrix-A.csv --for 90 --streams 2 --remote-dir /var/tmp/mx-A --reports reports-A')
     && mxAreaA.commands.includes('mx export --matrix matrix-A.csv --reports reports-A --peers -o mx_results-A.tsv')
     && mxAreaA.commands.some((c) => c.includes('cat expected-A.tsv') && c.endsWith('} > mx-run-A.tsv')),
     'its run keeps to its own remote directory and reports, and its run file is its own');
  const merged = mergeAreas([{ area: 'A', built: mxAreaA }, { area: 'B', built: mxAreaB }]);
  eq(merged.files.map((f) => f.name), ['matrix-A.csv', 'model.dc', 'expected-A.tsv', 'matrix-B.csv', 'expected-B.tsv'], 'the layout once');
  const step = (re) => merged.commands.findIndex((c) => re.test(c));
  ok(merged.commands.filter((c) => c.startsWith('started=')).length === 1 && step(/^started=/) < step(/^mx check --matrix matrix-A/)
     && step(/^mx check --matrix matrix-B/) < step(/^mx run --matrix matrix-A.* > mx-run-A\.log 2>&1 &$/)
     && step(/^mx run --matrix matrix-A/) < step(/^mx run --matrix matrix-B.* > mx-run-B\.log 2>&1 &$/)
     && step(/^mx run --matrix matrix-B/) < step(/^wait$/) && step(/^wait$/) < step(/^mx export --matrix matrix-A/)
     && step(/> mx-run-A\.tsv$/) < step(/> mx-run-B\.tsv$/),
     `when they began, each area's checks, every run at once, then each export and run file  (${merged.commands.filter((c) => !c.startsWith('#')).map((c) => c.split(' ').slice(0, 3).join(' ')).join(' | ')})`);
  ok(/^2 areas, each a load of its own on hosts of its own, run at the same time: A, B\./.test(merged.notes[0])
     && merged.notes.some((n) => n.startsWith('A: ')) && merged.notes.some((n) => n.startsWith('B: ')), 'the notes say so, and each area’s own');
  ok(spawnSync('bash', ['-n'], { input: runScript(merged) }).status === 0, 'and the script is one bash reads');
  const ipArea = buildIperf(areaA, { seconds: 90, area: 'A' });
  eq(ipArea.files.map((f) => f.name), ['iperf_plan-A.conf'], 'iperf: an area’s plan');
  ok(ipArea.files[0].text.includes('# remote_dir=/tmp/iperf_orchestrator-dcviz-A\n')
     && ipArea.commands.includes('iperf-orchestrator run --plan iperf_plan-A.conf --servers iperf_plan-A.conf --run-id dcviz-A --for 90')
     && ipArea.commands.some((c) => c.includes('--run-id dcviz-A') && c.includes('--overlay-run dcviz-A --overlay-out iperf_results-A.tsv')),
     'its run id, remote directory and results its own');
  const nmArea = buildNetmesh(areaA, { seconds: 90, area: 'A' });
  ok(nmArea.files[0].name === 'mesh-A.csv' && nmArea.commands.includes('netmesh run --mesh mesh-A.csv --for 90 --remote-dir /var/tmp/netmesh-A --reports reports-A')
     && nmArea.commands.includes('dcimport netmesh_results-A.tsv --tidy reports-A/')
     && nmArea.commands.some((c) => /^# netmesh run --mesh mesh-A\.csv --baseline 20 --remote-dir \/var\/tmp\/netmesh-A --reports reports-A -- mx run --matrix matrix-A\.csv .* --remote-dir \/var\/tmp\/mx-A --reports reports-mx-A$/.test(c)),
     'netmesh: its mesh, remote directory and reports, and the mx under it apart from both');
  // Areas sharing hosts: each run on ports of its own, and the notes say
  // which, and which versions stop only their own agents.
  ok(buildMx(areaB, { area: 'B', portOffset: 100 }).files[0].text.includes('# tx_size=1472 rx_size=32 port=5400\n')
     && buildNetmesh(areaB, { area: 'B', portOffset: 100 }).files[0].text.includes('# size=64 port=5410 ')
     && buildIperf(areaB, { area: 'B', portOffset: 100 }).files[0].text.includes('# port=5101 '),
     'an area’s ports, a hundred on for each area before it');
  const sharing = mergeAreas([{ area: 'A', built: buildMx(areaA, { area: 'A' }) }, { area: 'B', built: buildMx(areaB, { area: 'B', portOffset: 100 }) }], { shared: 3 });
  ok(/^2 areas, each a load of its own, run at the same time: A, B\./.test(sharing.notes[0])
     && /The areas share 3 hosts, so each area's run has ports of its own \(A 5300, B 5400\): open them all\. .*mx 1\.11\.2 or later/.test(sharing.notes[1]),
     `the notes say the hosts are shared, the ports, and the versions  (${sharing.notes[1]})`);
  ok(nmB.notes.some((n) => /an older netmesh takes only a whole address and refuses eth1/.test(n)), 'and the notes say which netmesh reads it as a NIC');
  ok(buildMx(made, { bind: 'eth[12]' }).commands.some((c) => c.endsWith("--bind 'eth[12]'")), 'a pattern the shell would expand goes quoted');
  ok(!buildMx(made, { bind: 'eth 1' }).commands.some((c) => c.includes('--bind eth')), 'and one that cannot be a pattern goes nowhere');

  // Two rates: the iperf runs go at once, in the background, and are waited for.
  const both = buildIperf(mixed, { seconds: 30 }).commands;
  ok(both.filter((c) => / run .*> iperf-run-\d\.log 2>&1 &$/.test(c)).length === 2 && both.includes('wait')
     && both.indexOf('wait') < both.findIndex((c) => c.includes('export-overlay')), 'two runs at once, each logged, and both done before the export');

  // The notes and commands as a script: every line not a command a comment.
  eq(scriptName('netmesh'), 'run-netmesh.sh', 'saved as run-<tool>.sh');
  const script = runScript(nm);
  ok(script.startsWith('#!/usr/bin/env bash\n'), 'a bash script');
  const preamble = ['cd "$(dirname "$0")" || exit 1', 'for f in mesh.csv; do',
    '  [ -f "$f" ] || { echo "$f is not beside this script: save it here first" >&2; exit 1; }', 'done'];
  const strays = script.split('\n').filter((line) => line && !line.startsWith('#') && !preamble.includes(line) && !nm.commands.includes(line));
  eq(strays, [], 'every line that is not a command is a comment');
  ok(nm.notes.every((note) => script.includes(`# ${note}`)) && script.includes('#   mesh.csv -- '), 'the notes and the files, as comments');
  // Run, with stand-ins for the tools that only say what they were asked.
  const bash = spawnSync('bash', ['--version'], { encoding: 'utf8' });
  if (bash.status !== 0) skip('a run-<tool>.sh run', 'bash is not here');
  else {
    const dir = mkdtempSync(join(tmpdir(), 'dcviz-script-'));
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    for (const tool of ['mx', 'iperf-orchestrator', 'netmesh', 'dcimport']) {
      writeFileSync(join(bin, tool), `#!/bin/sh\necho "${tool} $*"\n`);
      chmodSync(join(bin, tool), 0o755);
    }
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}` };
    const mxBuilt = buildMx(made, { seconds: 30, expected: '# model\n', model: { text: 'dc T\n', name: 'floor.dc' } });
    const runs = join(dir, 'runs');
    mkdirSync(runs);
    for (const f of mxBuilt.files) writeFileSync(join(runs, f.name), f.text);
    writeFileSync(join(runs, 'run-mx.sh'), runScript(mxBuilt));
    writeFileSync(join(runs, 'mx_results.tsv'), '');
    // From somewhere else: it runs where it was saved.
    const ran = spawnSync('bash', [join(runs, 'run-mx.sh')], { encoding: 'utf8', env, cwd: dir });
    eq([ran.status, ran.stdout.trim().split('\n')], [0, [
      'mx check --matrix matrix.csv', 'mx run --matrix matrix.csv --for 30 --streams 1 --workers 9', 'mx export --matrix matrix.csv --peers -o mx_results.tsv',
    ]], 'a script that runs its commands, in order, wherever it is run from');
    const runFile = readFileSync(join(runs, 'mx-run.tsv'), 'utf8');
    ok(runFile.startsWith('# model'), 'and collects the run with the model');
    const ranStamp = readStamp(runFile);
    ok(ranStamp && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(ranStamp.ran.started) && /Z$/.test(ranStamp.ran.finished)
       && ranStamp.ran.host && ranStamp.ran.mx === 'mx --version', `stamped with when, where and which mx  (${JSON.stringify(ranStamp && ranStamp.ran)})`);
    rmSync(join(runs, 'model.dc'));
    eq(spawnSync('bash', [join(runs, 'run-mx.sh')], { encoding: 'utf8', env, cwd: dir }).status, 0, 'and runs without model.dc');
    rmSync(join(runs, 'matrix.csv'));
    const missing = spawnSync('bash', [join(runs, 'run-mx.sh')], { encoding: 'utf8', env, cwd: dir });
    ok(missing.status === 1 && /matrix\.csv is not beside this script/.test(missing.stderr) && !missing.stdout,
       'and stops before anything starts when a file is not beside it');

    // All of it as one archive: tar reads it, and what comes out runs.
    eq(tarName('mx'), 'run-mx.tar', 'saved as run-<tool>.tar');
    const tar = spawnSync('tar', ['--version'], { encoding: 'utf8' });
    if (tar.status !== 0) skip('a run-<tool>.tar unpacked', 'tar is not here');
    else {
      writeFileSync(join(dir, 'run-mx.tar'), runTar(mxBuilt, { mtime: Date.UTC(2026, 9, 26) }));
      const listed = spawnSync('tar', ['-tvf', join(dir, 'run-mx.tar')], { encoding: 'utf8' });
      const lines = listed.stdout.trim().split('\n');
      eq([listed.status, lines.map((l) => l.split(/\s+/).pop())], [0, ['run-mx/', 'run-mx/matrix.csv', 'run-mx/model.dc', 'run-mx/expected.tsv', 'run-mx/run-mx.sh']],
         'tar reads it: a folder of its own, the tool’s files, the layout and its script');
      ok(/^-rwxr-xr-x/.test(lines[4]) && /^-rw-r--r--/.test(lines[1]), 'the script executable, the files not');
      const out = join(dir, 'unpacked');
      mkdirSync(out);
      eq(spawnSync('tar', ['-xf', join(dir, 'run-mx.tar'), '-C', out]).status, 0, 'and unpacks');
      eq(readFileSync(join(out, 'run-mx', 'matrix.csv'), 'utf8'), mxBuilt.files[0].text, 'byte for byte');
      writeFileSync(join(out, 'run-mx', 'mx_results.tsv'), '');
      const direct = spawnSync(join(out, 'run-mx', 'run-mx.sh'), [], { encoding: 'utf8', env, cwd: dir });
      eq([direct.status, direct.stdout.trim().split('\n').length], [0, 3], 'and its script runs as it comes out, no chmod');
    }
    rmSync(dir, { recursive: true, force: true });
  }
  // The archive's own shape: headers, padding, an end.
  const bytes = tarball([{ name: 'd/a', text: 'é' }], { dir: 'd', mtime: 0 });
  eq(bytes.length, 512 * 5, 'a folder header, a file header, its block, and two empty blocks');
  eq(new TextDecoder().decode(bytes.slice(512 + 124, 512 + 135)), '00000000002', 'sizes in bytes: é is two');
  let threw = false;
  try { tarball([{ name: `${'x'.repeat(101)}`, text: '' }]); } catch { threw = true; }
  ok(threw, 'a name too long for a tar header is refused, not cut');
}

// ------------------------------------------- a run against the model
{
  const m = parseLayout([
    'dc D',
    '  row A',
    '    rack r[1..2] u=10',
    '      node h[1..3] role=server name={rack}{id}',
    '      node t role=tor +switch name={rack}tor',
    '  row S',
    '    rack SP u=4',
    '      node spine role=spine +switch',
    'net nic gbps=25',
    'net up gbps=10',
    'link nic scope=rack role=server role=tor',
    'link up role=tor role=spine',
  ].join('\n'));
  const h = (name) => m.all.find((el) => el.name === name);
  // Every server 10 Gb/s, 2 to each of the other five: each rack's 10G uplink
  // is asked for 18G, so the cross-rack flows are held back there.
  const gen = generateFlows(m, { pattern: 'all', value: 10, unit: 'Gb/s' });
  const c = contend(m, gen.flows, { split: 'even', toGbps: 1 });
  const pairs = modelPairs(c.contention.flows, 1);
  const pairOf = (a, b) => pairs.get(`${h(a).key}\u0000${h(b).key}`);
  eq(pairs.size, 30, 'the model’s flows, a pair each');
  ok(Math.abs(pairOf('r1h1', 'r1h2').gbps - 2) < 1e-9 && pairOf('r1h1', 'r1h2').held.size === 0, 'inside a rack, all it asked');
  const cross = pairOf('r1h1', 'r2h1');
  ok(Math.abs(cross.offered - 2) < 1e-9 && Math.abs(cross.gbps - 10 / 9) < 1e-6 && cross.held.size === 1,
     `across the uplink, less than it asked, and where it is held  (${cross.gbps.toFixed(3)} of 2 at ${[...cross.held]})`);
  ok([...cross.held][0].includes('→'), 'held at a cable, named by its ends');

  // The model's figures as a file, and back.
  const text = modelResults(pairs, { summary: 'all to all', tool: 'iperf-orchestrator' });
  ok(/^!test\tmodel_gbps\tunit=Gb\/s/m.test(text) && /^!test\tmodel_held\t/m.test(text), 'the model as a results file');
  ok(!/model_pps/.test(text), 'with no requests a second for a bit rate it was not asked in');
  ok(!/model_payload_gbps/.test(text), 'and no payload figure unless a TCP tool is given it');
  const forTcp = modelResults(pairs, { payloadShare: 1448 / 1538 });
  const pay = /^model_payload_gbps\t\S+r1\/h1\t(\S+)\tpeer=\S+r1\/h2/m.exec(forTcp);
  ok(pay && Math.abs(Number(pay[1]) - 2 * 1448 / 1538) < 1e-5, 'for iperf, each flow’s payload: what TCP will report of it');
  const raw = new Map();
  const warnings = [];
  parseResults(text, raw, warnings, 'expected.tsv');
  eq(warnings, [], 'a file the viewer reads without a warning');
  const back = flowsOf(bindOverlay([...raw.values()].find((o) => o.name === 'model_gbps'), m), m).flows;
  ok(back.length === 30 && back.every((f) => Math.abs(f.value - pairs.get(`${f.src.key}\u0000${f.dst.key}`).gbps) < 1e-4),
     'and its flows read back as the model had them');
  ok(/^model_out_gbps\t/m.test(text) && /^model_in_gbps\t/m.test(text), 'with what each host sends and takes in');
  const mxText = modelResults(pairs, { txBytes: 1472 });
  const pps = /^model_pps\t\S+\t(\S+)\tpeer=\S+r1\/h2/m.exec(mxText);
  ok(pps && Math.abs(Number(pps[1]) - 2e9 / (1538 * 8)) < 1, 'a packet tool’s requests a second, at its packet size');

  // A random pattern to one peer, requests of 64 B answered by 500: r1h1
  // calls r2h1, so r2h1 -> r1h1 carries r1h1's replies and nothing else. It
  // has no requests a second -- read as requests, its 1000 replies of 500 B
  // were once 4354 of 64, and r2h1 was expected to send 5354.
  const req = { gen: true, id: 1, src: h('r1h1'), dst: h('r2h1'), value: 1000 * packetGb(64), pps: 1000 };
  const rep = { gen: true, id: 2, src: h('r2h1'), dst: h('r1h1'), value: 1000 * packetGb(500), pps: 1000, reply: true };
  const own = { gen: true, id: 3, src: h('r2h1'), dst: h('r1h2'), value: 1000 * packetGb(64), pps: 1000 };
  const replyPairs = modelPairs([req, rep, own], 1);
  const replyText = modelResults(replyPairs, { txBytes: 64 });
  const ppsOf = (name, a, b) => {
    const m = new RegExp(`^${name}\\t\\S+${a}\\t(\\S+)\\tpeer=\\S+${b}\\t`, 'm').exec(replyText);
    return m ? Number(m[1]) : null;
  };
  eq([ppsOf('model_pps', 'r1/h1', 'r2/h1'), ppsOf('model_offered_pps', 'r1/h1', 'r2/h1')], [1000, 1000], 'a request: its own rate');
  eq([ppsOf('model_pps', 'r2/h1', 'r1/h1'), ppsOf('model_offered_pps', 'r2/h1', 'r1/h1')], [null, null],
     'a pair only replies travel has no requests a second -- not its reply bits read as requests');
  ok(ppsOf('model_gbps', 'r2/h1', 'r1/h1') > 0, 'though its bits are still on the cables');
  eq(ppsOf('model_pps', 'r2/h1', 'r1/h2'), 1000, 'and r2h1 is expected to send its own 1000 a second, not 5354');
  ok(Math.abs(ppsOf('model_request_gbps', 'r1/h1', 'r2/h1') - 1000 * packetGb(64)) < 1e-9 && ppsOf('model_request_gbps', 'r2/h1', 'r1/h1') === 0,
     'with replies on, each flow’s requests alone too: what mx_request_gbps is set against');
  ok(Math.abs(ppsOf('model_gbps', 'r2/h1', 'r1/h1') - 1000 * packetGb(500)) < 1e-9, 'beside its bits with the replies');
  ok(!/model_request_gbps/.test(text.split('\n').filter((l) => !l.startsWith('!test')).join('\n')), 'and none without replies: the requests are all of it');
  // A bit rate, sent as a tool's packets, still turns into requests a second.
  const bitPairs = modelPairs([{ gen: true, id: 4, src: h('r1h1'), dst: h('r1h2'), value: 1 }], 1);
  ok(Math.abs(/^model_pps\t\S+\t(\S+)/m.exec(modelResults(bitPairs, { txBytes: 1472 }))[1] - 1e9 / (1538 * 8)) < 1,
     'a bit rate with no replies: its bits at the tool’s size, as before');

  // A run: r1h1's NIC gives 30%, r2h2 says nothing, one flow nobody planned.
  const model = new Map([...pairs].map(([key, p]) => [key, { src: p.src, dst: p.dst, value: p.gbps, offered: p.offered, held: p.held }]));
  const measured = new Map();
  for (const [key, p] of pairs) {
    if (p.src === h('r2h2')) continue;
    measured.set(key, { src: p.src, dst: p.dst, value: p.gbps * (p.src === h('r1h1') ? 0.3 : 1.05) });
  }
  measured.set(`${h('r1h2').key}\u0000${h('r1tor').key}`, { src: h('r1h2'), dst: h('r1tor'), value: 1 });
  const lossy = new Map([[`${h('r2h1').key}\u0000${h('r1h1').key}`, { src: h('r2h1'), dst: h('r1h1'), value: 3 }],
    [`${h('r1h2').key}\u0000${h('r1h3').key}`, { src: h('r1h2'), dst: h('r1h3'), value: 2 }]]);
  const r = compareRuns(model, measured, { tolerance: 15, lossy });
  eq(r.counts, { short: 5, over: 0, missing: 5, unplanned: 1, ok: 20 }, 'each flow as modeled, short, missing or unplanned');
  eq(r.silent.map((el) => el.name), ['r2h2'], 'a host the model has sending and the run has nothing from');
  eq(r.hosts.find((x) => x.el === h('r1h1')).verdict, 'short', 'and a host short as a whole');
  ok(r.unexpected.length === 5 && r.unexpected.every((f) => f.src === h('r1h1')), 'the unexpected are what fell short');
  eq(r.asModeled.map(([at, n]) => [at.replace(/D\/[AS]\//g, ''), n]).sort(), [['SP/spine→r2/t', 6], ['r2/t→SP/spine', 6]],
     'the uplinks held as the model said, the way the flows go along them -- the six of each the run kept to');
  eq(r.losses.map((l) => [l.src.name, l.expected]), [['r1h2', false], ['r2h1', true]],
     'loss where the model has room comes first: the loss the load does not explain');
  const strict = compareRuns(model, measured, { tolerance: 1 });
  ok(strict.counts.over === 20 && strict.counts.ok === 0, 'a tolerance of 1%: the 5% over is over');

  // Where to look: everything r1h1 sends fell short, and nothing else did --
  // the host, rather than its cable inside it.
  const route = (flows) => routeTraffic(m, flows, { split: 'even' }).loads;
  const brief = (list) => list.map((x) => (x.kind === 'cable' ? `${x.from.name}→${x.to.name}` : `${x.kind}:${x.el.name}:${x.side || ''}`));
  const found = suspects(r, route);
  eq(brief(found), ['place:r1h1:src'], 'the host whose every flow fell short, and nothing a good flow shares');
  eq([found[0].short, found[0].fine], [5, 0], 'five short, none that kept up');
  eq(suspects(compareRuns(model, model), route), [], 'no short flows, nowhere to look');
  // A rack's uplink at 30%: what leaves r1 for r2 fell short, what stays
  // inside it did not, so neither rack is the answer -- the cable is.
  const uplink = new Map();
  for (const [key, p] of pairs) {
    const away = p.src.parent === h('r1h1').parent && p.dst.parent !== h('r1h1').parent;
    uplink.set(key, { src: p.src, dst: p.dst, value: p.gbps * (away ? 0.3 : 1) });
  }
  eq(brief(suspects(compareRuns(model, uplink), route)), ['r1tor→spine', 'spine→r2tor'],
     'the uplink the short flows cross, and the way on; not the racks, whose own flows kept up');
  // Two whole racks short: the racks, not each of their servers.
  const racks = new Map();
  for (const [key, p] of pairs) racks.set(key, { src: p.src, dst: p.dst, value: p.gbps * (p.src.name.startsWith('r1') ? 0.3 : 1) });
  const rackFound = suspects(compareRuns(model, racks), route);
  ok(rackFound[0].kind === 'place' && rackFound[0].el === h('r1h1').parent && rackFound.every((x) => x.kind !== 'place' || x.el === h('r1h1').parent || x.side === 'dst'),
     `a rack whose every flow fell short is named once, its servers and switches inside it  (${brief(rackFound)})`);

  // Per host only.
  const hosts = compareHosts(new Map([[h('r1h1'), 10], [h('r1h2'), 10]]), new Map([[h('r1h1'), 9.5], [h('r2h1'), 3]]));
  eq(hosts.map((x) => [x.el.name, x.verdict]), [['r1h1', 'ok'], ['r1h2', 'silent'], ['r2h1', 'unplanned']], 'hosts alone: as modeled, silent, unplanned');

  // The comparison as a file: each host's share of the model, and its verdict.
  const vs = comparisonResults(r, { summary: ['a line'] });
  ok(/^vs_model_pct\t\S+r1\/h1\t30$/m.test(vs) && /^vs_model_verdict\t\S+r2\/h2\tsilent$/m.test(vs), 'what each host sent as a share of the model, and its verdict');
  const raw2 = new Map();
  const w2 = [];
  parseResults(vs, raw2, w2, 'vs-model.tsv');
  eq(w2, [], 'a file the viewer reads back');

  // The run files carry the model, and the step that brings the run back with it.
  const made = runPairs(gen.flows, { toGbps: 1, unit: 'Gb/s', sized: null });
  const withModel = buildMx(made, { expected: text });
  ok(withModel.files.some((f) => f.name === 'expected.tsv' && f.text === text), 'a tool’s files carry the model’s figures');
  const collect = withModel.commands.find((c) => c.endsWith('} > mx-run.tsv'));
  ok(collect && collect.startsWith('{\n  cat expected.tsv\n') && collect.includes('\n  cat mx_results.tsv\n'), 'and collect the run with them into one file');
  ok(['started', 'finished', 'host'].every((k) => collect.includes(`echo "#~ran ${k} `)) && collect.includes('$(mx --version 2>&1 | head -n 1)')
     && withModel.commands[1] === 'started=$(date -u +%Y-%m-%dT%H:%M:%SZ)', 'stamped with when the run began and ended, where, and which mx ran it');
  ok(buildIperf(made, { expected: text }).commands.some((c) => c.includes('$(iperf-orchestrator --version'))
     && buildNetmesh(made, { expected: text }).commands.some((c) => c.includes('$(netmesh --version')), 'each tool its own version');
  ok(!buildMx(made, {}).files.some((f) => f.name === 'expected.tsv'), 'not when there is no model to carry');

  // The layout itself goes with the run files, as model.dc: kept, never needed to run.
  const layoutText = 'dc T\r\n  row A\n';
  const kept = buildMx(made, { expected: text, model: { text: layoutText, name: 'floor.dc' } });
  const dc = kept.files.find((f) => f.name === 'model.dc');
  eq(dc && dc.text, 'dc T\n  row A\n', 'the layout as model.dc, line ends as \\n');
  ok(dc.keep && /floor\.dc/.test(dc.note) && /for f in matrix\.csv expected\.tsv; do/.test(runScript(kept))
     && /#   model\.dc -- .*not needed to run it/.test(runScript(kept)), 'kept with the run, and not a file the script waits for');
  ok(buildNetmesh(made, { model: { text: layoutText } }).files.some((f) => f.name === 'model.dc'), 'with or without the model’s figures');
  ok(!buildMx(made, { expected: text }).files.some((f) => f.name === 'model.dc'), 'and none when there is no layout');

  // Stamps: the layout, whole, in the model's figures; how the load was set up.
  for (const sample of ['', 'abc', 'x'.repeat(55), 'y'.repeat(64), 'é漢🙂\n'.repeat(300)]) {
    eq(sha256(sample), createHash('sha256').update(sample, 'utf8').digest('hex'), `sha256 of ${sample.length} characters, as sha256sum has it`);
  }
  eq(layoutSha(layoutText), createHash('sha256').update(asFile(layoutText)).digest('hex'), 'a layout’s sha256 is model.dc’s');
  const block = modelBlock(layoutText, { name: 'floor plan.dc' });
  ok(block.startsWith(`#~model sha256=${layoutSha(layoutText)} lines=2 name=floor plan.dc\n#~ dc T\n#~   row A\n#~end model`), 'the layout as #~ lines');
  const stamped = `${text}${runStamp({ made: '2026-10-28T10:00:00Z', load: 'all  to\nall', bind: '', mtu: 9000 })}\n${block}\n`
    + '#~ran started 2026-10-28T10:01:00Z\n#~ran mx mx 1.11.1\n';
  const read = readStamp(stamped);
  eq([read.model.text, read.model.name, read.model.intact], ['dc T\n  row A\n', 'floor plan.dc', true], 'read back whole, named, and intact');
  eq([read.run, read.ran], [{ made: '2026-10-28T10:00:00Z', load: 'all to all', mtu: '9000' }, { started: '2026-10-28T10:01:00Z', mx: 'mx 1.11.1' }],
     'with how it was made and how it ran, empty settings left out');
  eq(readStamp(stamped.replace('#~   row A', '#~   row B')).model.intact, false, 'a layout edited since is not intact');
  const cut = readStamp(stamped.replace('#~   row A\n', ''));
  eq([cut.model.complete, cut.model.intact], [false, false], 'nor is one cut short');
  eq(readStamp(text), null, 'a file with no stamp has none');
  const rawStamped = new Map();
  const wStamped = [];
  parseResults(stamped, rawStamped, wStamped, 'expected.tsv');
  const samples = (overlays) => [...overlays].map(([k, o]) => `${k} ${o.samples.length}`).sort();
  eq([wStamped, samples(rawStamped)], [[], samples(raw)], 'and a stamped file reads exactly as one without');
  ok(!looksLikeWideTsv(stamped), 'still a results file, not a table');

  // Round trips: the fabric's, from the layout, and a prober's against it.
  const shared = { shared: {} };
  const trips = new Map();
  for (const [key, p] of pairs) {
    const there = pathLatency(m, p.src, p.dst, 64, shared);
    const back = pathLatency(m, p.dst, p.src, 64, shared);
    const alone = pathLatency(m, p.src, p.dst, 64);
    ok(there.min === alone.min && there.max === alone.max && there.routes === alone.routes, `a shared cache changes no trip  (${p.src.name}→${p.dst.name})`);
    trips.set(key, { idle: (there.min + there.max) / 2 + (back.min + back.max) / 2, loaded: null });
  }
  const rttText = modelResults(pairs, { rtt: trips, mtu: 9000 });
  ok(/^!test\tmodel_rtt_us\tunit=us\thigher=bad/m.test(rttText) && /^!test\tmodel_path_mtu\tunit=B/m.test(rttText), 'a prober’s model: each pair’s round trip and the MTU');
  ok(!/^model_rtt_load_us\t/m.test(rttText), 'and no loaded round trip when there was no load');
  ok(!/model_rtt/.test(text) && !/model_path_mtu/.test(text), 'neither for a rate tool');
  const rawRtt = new Map();
  const wRtt = [];
  parseResults(rttText, rawRtt, wRtt, 'expected.tsv');
  eq(wRtt, [], 'a prober’s expected.tsv the viewer reads');
  const rttBack = flowsOf(bindOverlay([...rawRtt.values()].find((o) => o.name === 'model_rtt_us'), m), m).flows;
  ok(rttBack.length === 30 && rttBack.every((f) => Math.abs(f.value * 1e-6 - trips.get(`${f.src.key}\u0000${f.dst.key}`).idle) < 1e-11),
     'its round trips read back in microseconds');

  // Every pair 40 µs beyond the fabric -- the hosts' stacks -- and r1h1's
  // trips three times that: its pairs are slow, the rest are not.
  const rttModel = new Map([...trips].map(([key, t]) => [key, { src: pairs.get(key).src, dst: pairs.get(key).dst, value: t.idle }]));
  const rttMeasured = new Map();
  for (const [key, mm] of rttModel) {
    if (mm.src === h('r2h2')) continue;
    const slow = mm.src === h('r1h1');
    rttMeasured.set(key, { src: mm.src, dst: mm.dst, value: mm.value + (slow ? 120e-6 : 40e-6) });
  }
  const lat = compareLatency(rttModel, rttMeasured, { tolerance: 20 });
  ok(Math.abs(lat.common - 40e-6) < 1e-12, `what every pair has beyond the fabric, found  (${(lat.common * 1e6).toFixed(2)} µs)`);
  eq(lat.counts, { short: 5, over: 0, missing: 5, unplanned: 0, ok: 20 }, 'each pair as expected, slow or not measured');
  ok(lat.unexpected.length === 5 && lat.unexpected.every((f) => f.src === h('r1h1')), 'the slow ones are r1h1’s');
  eq(lat.silent.map((el) => el.name), ['r2h2'], 'a host that answered nothing');
  eq(compareLatency(rttModel, rttModel).common, 0, 'a run that is the fabric alone has nothing common to add');
  const latFound = suspects(lat, route);
  ok(latFound.length && latFound[0].kind === 'place' && latFound[0].el === h('r1h1'), `where to look: r1h1  (${brief(latFound)})`);
  const latVs = comparisonResults(lat, { summary: ['a line'] });
  ok(/^!test\tvs_model_rtt_pct\tunit=%\thigher=bad/m.test(latVs) && /^vs_model_rtt_verdict\t\S+r1\/h1\tslow$/m.test(latVs),
     'as a file: each host’s round trip as a share of the model, slow rather than short');
  const rawLat = new Map();
  const wLat = [];
  parseResults(latVs, rawLat, wLat, 'vs-model.tsv');
  eq(wLat, [], 'and the viewer reads it back');

  // Path MTU: one pair carrying 1500 on a 9000 fabric.
  const mtus = new Map([...rttModel].map(([key, mm]) => [key, { src: mm.src, dst: mm.dst, value: mm.src === h('r1h3') && mm.dst === h('r2h3') ? 1500 : 9000 }]));
  const small = compareMtu(mtus, 9000);
  eq(small.small.map((f) => [f.src.name, f.dst.name, f.measured]), [['r1h3', 'r2h3', 1500]], 'the one path under the fabric’s MTU');
  eq(compareMtu(mtus, 1500).small, [], 'and none under a 1500 fabric');
}

// ------------------------------------------------------- compaction (DV-009)
// A generated layout lists everything a line at a time; dccompact and the
// editor's Compact button write it shorter. Nothing it writes is trusted:
// the result is parsed again and compared with the original, and these
// tests hold it to that -- each shape a range can take, the lines it must
// leave alone, every example, every generator, and the check itself, which
// has to fail when the floor plan does change.
{
  const compactOf = (text, opts) => compactLayout(text, opts);
  const same = (a, b) => sameDrawing(a, b) === null;
  // The same, but for the details the cables gained from their link lines'
  // comments, which the original carries only as comments.
  const sameButCableDetails = (a, b) => {
    const strip = (d) => ({ ...d, cables: d.cables.map((c) => c.split('\u0001').slice(0, 6).join('\u0001')).sort() });
    return drawingDifference(strip(drawingOf(parseLayout(a))), strip(drawingOf(parseLayout(b)))) === null;
  };

  // The range writer is expand.js run backwards: each shape it reads.
  const nums = (lo, hi, pad = 0, step = 1) => {
    const out = [];
    for (let v = lo; v <= hi; v += step) out.push(String(v).padStart(pad, '0'));
    return out;
  };
  eq(rangeSpec(nums(1, 40, 2).map((v) => `u${v}`)), 'u[01..40]', 'range: padded numbers');
  eq(rangeSpec(nums(1, 42).map((v) => `u${v}`)), 'u[1..42]', 'range: unpadded, across a change of width');
  eq(rangeSpec(nums(1, 39, 0, 2)), '[1..39x2]', 'range: a step');
  eq(rangeSpec(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']), '[A..H]', 'range: letters');
  eq(rangeSpec(['R1', 'R2', 'R3', 'R4', 'R7', 'R8', 'R9', 'R10']), 'R[1..4,7..10]', 'range: numbers with a gap');
  eq(rangeSpec(['web', 'db', 'cache']), '[web|db|cache]', 'range: alternatives');
  eq(rangeSpec(['r10', 'r20', 'r30']), 'r[10..30x10]', 'range: digits beside the varying part belong to it');
  eq(rangeSpec(['5', '4', '3']), '[5..3]', 'range: counting down');
  eq(rangeSpec(['1', '3', '4', '5']), '[1,3..5]', 'range: a pair that would start a longer run is not a range of its own');
  eq(rangeSpec(['u9', 'u010']), null, 'range: numbers not padded alike are no range');
  eq(rangeSpec(['a', 'a']), null, 'range: an id twice is no range');
  eq(rangeSpec(['a[1]', 'b']), null, 'range: an id holding range syntax is no range');
  eq(rangeSpec(['x..y', 'z']), null, 'range: nor one holding ..');
  for (const ids of [nums(1, 40, 2), nums(7, 15, 0, 2).concat(nums(25, 31, 0, 2)), ['A', 'C', 'E'], ['web', 'db'], ['n-1', 'n-2', 'n-10']]) {
    const spec = rangeSpec(ids);
    eq(spec === null ? null : expand(spec), ids, `range: ${spec} expands back to exactly its ids`);
  }

  // Each shape, as lines of a layout.
  const shapes = [
    ['padded', ['u01', 'u02', 'u03'], 'node u[01..03] role=server'],
    ['unpadded', ['u8', 'u9', 'u10'], 'node u[8..10] role=server'],
    ['stepped', ['u1', 'u3', 'u5', 'u7'], 'node u[1..7x2] role=server'],
    ['letters', ['A', 'B', 'C'], 'node [A..C] role=server'],
    ['gaps', ['R1', 'R2', 'R4', 'R5'], 'node R[1..2,4..5] role=server'],
    ['alternatives', ['web', 'db', 'cache'], 'node [web|db|cache] role=server'],
  ];
  for (const [what, ids, want] of shapes) {
    const text = `dc D\n  rack r u=42\n${ids.map((id) => `    node ${id} role=server`).join('\n')}\n`;
    const out = compactOf(text);
    ok(out.changed && out.text.split('\n').includes(`    ${want}`), `compact: ${what} ids become one line  (${out.text.split('\n')[2]})`);
    ok(same(text, out.text), `compact: and the ${what} range draws the same`);
  }

  // Siblings that hold the same are written once, under a range.
  {
    const text = 'dc D\n  row A\n    rack r01 u=8\n      node u01\n      node u02\n    rack r02 u=8\n      node u01\n      node u02\n';
    const out = compactOf(text);
    eq(out.text, 'dc D\n  row A\n    rack r[01..02] u=8\n      node u[01..02]\n', 'compact: two racks that hold the same are one, written once');
  }

  // What must be left as it is.
  const kept = [
    ['numbers padded differently', 'dc D\n  node u9\n  node u010\n', /not padded alike/],
    ['an attribute that differs', 'dc D\n  node u1 role=a\n  node u2 role=b\n', null],
    ['a tag a link rule names', 'dc D\n  node u1 +a\n  node u2 +b\nlink n +a +b\n', /tags \(\+a, \+b\)/],
    ['a name that differs', 'dc D\n  node u1 name=web\n  node u2 name=db\n', /name= \(web, db\), which results files find/],
    ['a child that differs', 'dc D\n  rack r1\n    node a\n  rack r2\n    node b\n', null],
    ['a comment between', 'dc D\n  node u1\n  # the next one is spare\n  node u2\n', null],
    ['{i}', 'dc D\n  node u1 name=x{i}\n  node u2 name=x{i}\n', /\{i\}/],
    ['{n}', 'dc D\n  node u1 label={n}\n  node u2 label={n}\n', /\{n\}/],
    ['{seq} below', 'dc D\n  rack r1\n    node [1..2] id=s{seq}\n  rack r2\n    node [1..2] id=s{seq}\n', /\{seq\}/],
    ['an id written twice', 'dc D\n  node u1\n  node u1\n', /twice/],
    ['no id', 'dc D\n  node role=x\n  node role=x\n', /no id/],
    ['a placeholder in the id', 'dc D\n  rack r1\n    node {rack}a\n    node {rack}b\n', /placeholder/],
  ];
  for (const [what, text, why] of kept) {
    const out = compactOf(text);
    eq(out.text, text, `compact leaves it as written: ${what}`);
    if (why) ok(out.report.left.some((l) => why.test(l.why)), `and says why: ${what}  (${JSON.stringify(out.report.left)})`);
  }
  // A line between two others keeps them apart: only neighbours merge.
  {
    const text = 'dc D\n  node u1\n  rack x\n  node u2\n';
    eq(compactOf(text).text, text, 'compact: only neighbouring lines merge, so the order never changes');
    eq(compactOf('dc D\n  node u1\n  node x\n  node u2\n').text, 'dc D\n  node [u1|x|u2]\n',
       'compact: and lines that do merge keep their order in the range');
  }

  // The lines that are left alone unless the result checks out: these do.
  {
    const text = 'dc D\n  row [A..B]\n    rack r1 if={row}=A\n    rack r2 if={row}=A\n    rack r3 id=R{seq}\n    rack r4 id=R{seq}\n';
    const out = compactOf(text);
    ok(out.text.includes('rack r[1..2] if={row}=A') && out.text.includes('rack r[3..4] id=R{seq}'),
       `compact: if= and {seq} on the line itself merge  (${out.text.split('\n').slice(2).join(' | ')})`);
    ok(same(text, out.text), 'compact: and draw the same, which the check confirms');
  }

  // Comments on merged lines: kept above, with the id they were on, or dropped.
  {
    const text = 'dc D\n  node u1  # spare\n  node u2\n  node u3  # bad fan\n';
    eq(compactOf(text).text, 'dc D\n  # u1: spare\n  # u3: bad fan\n  node u[1..3]\n', 'compact: comments go above the merged line');
    eq(compactOf(text, { comments: 'drop' }).text, 'dc D\n  node u[1..3]\n', 'compact: or are dropped when asked');
    const one = 'dc D\n  node u1  # spare\n  node u2  # spare\n';
    eq(compactOf(one).text, 'dc D\n  node u[1..2]  # spare\n', 'compact: a comment every line shares stays on the line');
  }

  // Placeholders: the names Build from data writes become one template.
  {
    const plan = layoutFromHosts(readFileSync(join(root, 'examples/live/room-wr01.tsv'), 'utf8').split('\n')
      .filter((l) => /^\d{4}-/.test(l)).map((l) => l.split('\t')[1]));
    const out = compactOf(plan);
    const body = out.text.slice(out.text.indexOf('dc DATA'));
    eq(body, 'dc DATA name="Hosts in the data" +generated\n\n  room wr01\n    row A\n'
      + '      rack r[01..02] u=8\n        node u[01..08] name={room}{rack}{id} +generated\n',
       'compact: Build from data for room-wr01 is the five lines it says');
    ok(same(plan, out.text), 'compact: and draws the same: 21 elements with the same names');
    const ranges = compactOf(plan, { placeholders: false });
    ok(!ranges.text.includes('{') && ranges.text.split('\n').length === plan.split('\n').length,
       'compact: with no placeholders, names that differ keep their lines');
  }

  // Every generated plan, from every live example.
  for (const file of readdirSync(join(root, 'examples/live')).filter((f) => f.endsWith('.tsv'))) {
    const hosts = [];
    for (const line of readFileSync(join(root, 'examples/live', file), 'utf8').split('\n')) {
      if (!/^\d{4}-/.test(line)) continue;
      const cell = line.split('\t')[1];
      for (const host of cell.split('->')) hosts.push(host.trim());
    }
    const plan = layoutFromHosts(hosts);
    const out = compactOf(plan);
    ok(out.changed && out.report.linesAfter < out.report.linesBefore,
       `compact: the plan built from ${file} is shorter  (${out.report.linesBefore} → ${out.report.linesAfter})`);
    ok(same(plan, out.text), `compact: and draws the same as the plan built from ${file}`);
    eq(compactOf(out.text).text, out.text, `compact: and compacting it again changes nothing  (${file})`);
  }

  // Every example: checked, no longer than it was, and a fixed point.
  for (const file of ['examples', 'examples/fabric', 'examples/iperf', 'examples/mx']
    .flatMap((dir) => readdirSync(join(root, dir)).filter((f) => f.endsWith('.dc')).map((f) => `${dir}/${f}`))) {
    const text = readFileSync(join(root, file), 'utf8');
    const t0 = Date.now();
    const out = compactOf(text);
    const ms = Date.now() - t0;
    // The details part is written a line an element and a cable, so a file
    // can grow; what it holds besides is never longer.
    ok(out.report.linesAfter - out.report.detailsAfter <= out.report.linesBefore - out.report.detailsBefore,
       `compact: ${file}'s main lines are no more than they were  (${out.report.linesBefore} → ${out.report.linesAfter}, `
       + `${out.report.detailsAfter} of them details)`);
    if (!out.changed) {
      eq(out.text, text, `compact: ${file} has nothing to compact, and comes back as it was`);
    } else {
      ok(out.report.commentsToDetails ? sameButCableDetails(text, out.text) : same(text, out.text),
         `compact: ${file} draws the same compacted${out.report.commentsToDetails ? ', its cables now with their ports' : ''}`);
      eq(compactOf(out.text).text, out.text, `compact: and compacting ${file} again changes nothing`);
    }
    // mega.dc is 518,000 elements and 1,148,000 cables: the README says how
    // long that takes, and this is the ceiling nobody should see.
    if (file === 'examples/mega.dc') ok(ms < 60000, `compact: mega.dc in ${ms}ms`);
  }

  // dcfabric's fabric: switches into ranges, and link lines into two rules
  // whose selectors pick out exactly the switches. The bare `leaf*` would
  // also take the tier called leaf and the dc named "Leaf-spine example",
  // and make 42 cables rather than 20.
  {
    const text = readFileSync(join(root, 'examples/fabric/fabric.dc'), 'utf8');
    const out = compactOf(text, { comments: 'drop' });
    ok(out.text.includes('node leaf[1..4] role=switch +switch') && out.text.includes('node spine[1..2] role=switch +switch'),
       'compact: the fabric’s switches are two ranges');
    ok(out.text.includes('link data kind=node,id=leaf* mode=pair count=2')
       && out.text.includes('link data kind=node,id=leaf* kind=node,id=spine* count=2'),
       `compact: and its ten link lines two rules  (${out.text.split('\n').filter((l) => l.startsWith('link')).join(' | ')})`);
    ok(same(text, out.text), 'compact: the same 9 elements and 20 cables');
    eq(parseLayout(`${text.replace(/^link data .*$/gm, '')}\nlink data leaf* mode=pair count=2\nlink data leaf* spine* count=2\n`)
      .links.length, 42, 'compact: (the bare glob really does make 42 cables)');
    ok(!/^link \S+ (?:[^ ]+ )?(?:leaf|spine)\*/m.test(out.text), 'compact: and no bare glob is written');
    const kept = compactOf(text, { details: false });
    ok(kept.text.includes('# leaf1 spine1: Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2'),
       'compact: with no details part, each folded line’s port comment is kept above, with the pair it named');
    eq(kept.report.commentsKept, 10, 'compact: all ten of them');
  }

  // A pair written twice is two cables, which no one rule makes.
  {
    const text = 'dc D\n  node a[1..2]\n  node b[1..2]\nlink n a1 b1\nlink n a1 b1\nlink n a2 b2\n';
    const out = compactOf(text);
    ok(same(text, out.text) && out.text.includes('link n a1 b1\nlink n a1 b1'), 'compact: a pair written twice stays twice');
  }

  // A fully listed floor -- every element a line, every cable a line --
  // compacts back to about the size it was written at.
  {
    const listed = (model, text) => {
      const out = [];
      for (const el of model.all) {
        const attrs = Object.entries(el.attrs).map(([k, v]) => ` ${k}=${/[\s"'#]/.test(v) ? `"${v}"` : v}`).join('');
        out.push(`${'  '.repeat(el.depth)}${el.kind} ${el.id}${attrs}${[...el.tags].map((t) => ` +${t}`).join('')}`);
      }
      for (const line of text.split('\n')) if (/^net\s/.test(line)) out.push(line);
      const pairs = new Map();
      for (const l of model.links) {
        const k = `${l.net} path=${l.a.path} path=${l.b.path}`;
        pairs.set(k, (pairs.get(k) || 0) + 1);
      }
      for (const [k, n] of pairs) out.push(`link ${k}${n > 1 ? ` count=${n}` : ''}`);
      return `${out.join('\n')}\n`;
    };
    const written = readFileSync(join(root, 'examples/small.dc'), 'utf8');
    const full = listed(parseLayout(written), written);
    const out = compactOf(full);
    ok(full.split('\n').length > 4900, `compact: small.dc fully listed is ${full.split('\n').length} lines`);
    ok(out.report.linesAfter <= written.split('\n').length,
       `compact: and compacts back to no more than the ${written.split('\n').length} it is written in  (${out.report.linesAfter})`);
    ok(same(full, out.text), 'compact: drawing the same 1,157 elements and 3,832 cables');
    ok(out.text.includes('row [A..D] +compute') && out.text.includes('link data id=tor id=u* scope=rack'),
       'compact: rows written once, and scope= found for the cables in each rack');
  }

  // A rewrite that does not read back the same is undone, line for line.
  // Two switches of one port each, two cables each: as two lines the parser
  // warns about each; as one line it warns once for both, which is not the
  // same report -- so they stay two lines, and the hosts still merge.
  {
    const text = 'dc D\n  node sw1 ports=1x100\n  node sw2 ports=1x100\n  node h1\n  node h2\nlink n id=h* id=sw*\n';
    const out = compactOf(text);
    ok(out.text.includes('  node sw1 ports=1x100\n  node sw2 ports=1x100\n') && out.text.includes('node h[1..2]'),
       `compact: a merge that changes what the parser reports is undone, and only that one  (${out.text.replace(/\n/g, ' | ')})`);
    ok(out.report.reverted.length === 1 && /warning/.test(out.report.reverted[0].why),
       `compact: and the report says which and why  (${JSON.stringify(out.report.reverted)})`);
    ok(same(text, out.text), 'compact: what is written draws the same');
  }

  // The check has to be able to fail. Each mutation of a compacted fabric
  // changes something on the floor plan, and each must be caught.
  {
    const text = readFileSync(join(root, 'examples/fabric/fabric.dc'), 'utf8');
    const short = compactOf(text, { comments: 'drop' }).text;
    const mutants = [
      ['an attribute', short.replace('node leaf[1..4] role=switch', 'node leaf[1..4] role=server')],
      ['a tag', short.replace('node spine[1..2] role=switch +switch', 'node spine[1..2] role=switch +switch +core')],
      ['a cable', short.replace('mode=pair count=2', 'mode=pair count=3')],
      ['which pairs are wired', short.replace('mode=pair count=2', 'mode=chain count=2')],
      ['the order of two siblings', short.replace('node leaf[1..4]', 'node leaf[2,1,3..4]')],
      ['a size', short.replace('dc fabric name="Leaf-spine example" cols=1', 'dc fabric name="Leaf-spine example" cols=2')],
      ['the title', short.replace('Leaf-spine example', 'Leaf and spine')],
      ['a net', short.replace('gbps=100', 'gbps=40')],
    ];
    for (const [what, mutant] of mutants) {
      ok(mutant !== short, `check: the ${what} mutation applies`);
      ok(sameDrawing(text, mutant) !== null, `check: changing ${what} is caught  (${sameDrawing(text, mutant)})`);
    }
    ok(sameDrawing(text, short) === null, 'check: and the compacted fabric itself passes');
  }

  // The report.
  {
    const out = compactOf(readFileSync(join(root, 'examples/fabric/fabric.dc'), 'utf8'));
    const lines = reportLines(out.report);
    eq(lines[0], '29 lines → 39 lines, 20 of them details; the same 9 elements and 20 cables, checked',
       'report: lines, how many are details, elements and cables');
    ok(lines.includes('6 lines merged into 2 ranges') && lines.includes('10 link lines folded into 2 rules'),
       `report: what was merged  (${lines.join(' | ')})`);
    eq(reportLines(compactOf('dc D\n  node a\n').report)[0], '2 lines, 2 elements and 0 cables: nothing to compact',
       'report: and when there is nothing to do');
  }

  // dccompact: the command. Node, so no python3 is needed to run it.
  {
    const tool = (args, input) => spawnSync(process.execPath, [join(root, 'tools', 'dccompact'), ...args],
      { encoding: 'utf8', input });
    const help = tool(['--help']);
    eq(help.status, 0, 'dccompact --help exits 0');
    ok(help.stdout.startsWith('usage: dccompact') && help.stdout.includes('--drop-comments'), 'and prints the usage and its options');
    const fabricText = readFileSync(join(root, 'examples/fabric/fabric.dc'), 'utf8');
    const piped = tool([], fabricText);
    eq(piped.status, 0, 'dccompact reads standard input');
    eq(piped.stdout, compactLayout(fabricText).text, 'and writes the compacted layout to standard output');
    ok(/^dccompact: standard input: 29 lines → 39 lines, 20 of them details/.test(piped.stderr),
       `with the report on standard error  (${piped.stderr.split('\n')[0]})`);
    eq(tool(['-q', '-'], fabricText).stderr, '', '-q says nothing');
    eq(tool(['--drop-comments', join(root, 'examples/fabric/fabric.dc')]).stdout,
       compactLayout(fabricText, { comments: 'drop' }).text, '--drop-comments, from a file');
    const dir = mkdtempSync(join(tmpdir(), 'dccompact-'));
    try {
      const into = join(dir, 'short.dc');
      const wrote = tool(['-o', into, join(root, 'examples/fabric/fabric.dc')]);
      eq([wrote.status, wrote.stdout], [0, ''], '-o writes a file and nothing to standard output');
      eq(readFileSync(into, 'utf8'), compactLayout(fabricText).text, 'and the file holds the compacted layout');
      const missing = tool([join(dir, 'nope.dc')]);
      eq(missing.status, 1, 'a file that is not there exits 1');
      ok(/nope\.dc: no such file/.test(missing.stderr), `and says so  (${missing.stderr.trim()})`);
      eq(tool([dir]).status, 1, 'a directory exits 1');
      writeFileSync(join(dir, 'bin.dc'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2]));
      const binary = tool([join(dir, 'bin.dc')]);
      ok(binary.status === 1 && /not a text file/.test(binary.stderr), 'a file that is not text exits 1');
      const empty = tool([], '# nothing here\nnet data\n');
      ok(empty.status === 1 && /no elements/.test(empty.stderr), 'a file with no floor plan in it exits 1');
      eq(tool(['--frobnicate']).status, 2, 'an option it does not know exits 2');
      eq(tool(['a.dc', 'b.dc']).status, 2, 'and so do two files');
      eq(tool(['-o']).status, 2, 'and -o with no file');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

// ------------------------------------------------- the details part (DV-015)
// What is unique to one element or one cable, kept apart from the main lines
// as #~detail and #~cable lines and applied as the file is read; ranges in
// link selectors; and dccompact moving what keeps lines apart into the
// details part, so that the lines merge and the links fold.
{
  const compactOf = (text, opts) => compactLayout(text, opts);
  const same = (a, b) => sameDrawing(a, b) === null;
  const warns = (m, re) => m.warnings.some((w) => re.test(w));
  const mainLines = (t) => t.split('\n').filter((l) => l.trim() && !l.trimStart().startsWith('#'));

  // Applied exactly as if written on the element's own line.
  {
    const inline = ['dc hall', '  rack r1 u=8 owner=ops serial=R1 +cage7',
      '    node u1 role=server serial=SN1 mac=aa +asset1 name=web1', '    node u2 role=server'].join('\n');
    const split = ['dc hall', '  rack r1 u=8', '    node u1 role=server', '    node u2 role=server',
      '#~detail hall/r1 owner=ops serial=R1 +cage7', '#~detail hall/r1/u1 serial=SN1 mac=aa +asset1 name=web1'].join('\n');
    eq(sameDrawing(inline, split), null, 'details: an element given values by #~detail is the element written with them on its line');
    const m = parseLayout(split);
    const u1 = m.byKey.get('hall/r1/u1');
    const u2 = m.byKey.get('hall/r1/u2');
    eq([u1.name, u1.attrs.serial, u1.attrsEff.owner, [...u1.tagsAll].sort()], ['web1', 'SN1', 'ops', ['asset1', 'cage7']],
       'details: its name, its own values, and what it inherits');
    eq([u2.attrsEff.owner, u2.attrsEff.serial, [...u2.tagsAll]], ['ops', 'R1', ['cage7']],
       'details: a rack’s are inherited by what it holds, and a node takes none of its sibling’s');
    eq(m.warnings, [], 'details: and there is nothing to warn of');
    eq(m.details.elements.get(u1).line, 6, 'details: the model knows which line gave them');
    eq(m.all.filter(compileSelector('serial=SN1')).map((el) => el.path), ['hall/r1/u1'],
       'details: a selector finds an element by a value from its details line');
    ok(m.resolve('web1') === u1, 'details: and a results file by a name= from it');
    eq(parseLayout(`${split}\nnet n\nlink n +asset1 role=server,!+asset1\n`).links.length, 1,
       'details: a link rule selects on a tag from a details line');
    const range = parseLayout('dc D\n  node u[1..3] role=x\n#~detail D/u2 serial=S2 +t2\n');
    eq(range.all.slice(1).map((el) => [el.attrs.serial ?? '', [...el.tags].join()]), [['', ''], ['S2', 't2'], ['', '']],
       'details: one element of a range takes them, and its siblings, which share its line, do not');
    // Wherever a details line stands, it takes no place in the tree.
    const between = parseLayout('dc D\n  rack r1\n#~detail D/r1/u1 serial=1\n    node u1\n');
    eq([between.byKey.get('D/r1/u1') && between.byKey.get('D/r1/u1').attrs.serial, between.warnings],
       ['1', []], 'details: a details line between a rack and what it holds leaves the rack holding it');
    // No word is taken from the element kinds: only #~detail and #~cable mean anything.
    const kinds = parseLayout('dc D\n  detail x\n  cable y\n# detail D/x serial=1\n#~details D/x serial=2\n');
    eq(kinds.all.map((el) => [el.kind, el.attrs.serial ?? '']), [['dc', ''], ['detail', ''], ['cable', '']],
       'details: a kind called detail or cable is still a kind, and # detail and #~details are still comments');
  }

  // Cable details: one line a cable, the first to the first of a pair.
  {
    const m = parseLayout(['dc D', '  node a', '  node b', 'net n', 'net m', 'link n a b count=2', 'link m a b',
      '#~cable n D/b D/a ports="Ethernet1 <-> eth0"', '#~cable n D/a D/b ports="eth1 <-> Ethernet2" +spare',
      '#~cable m D/a D/b note=mgmt'].join('\n'));
    const of = (net) => m.links.filter((l) => l.net === net).map((l) => m.details.cables.get(l))
      .map((d) => d && [d.from.id, d.to.id, d.attrs, d.tags]);
    eq(of('n'), [['b', 'a', { ports: 'Ethernet1 <-> eth0' }, []], ['a', 'b', { ports: 'eth1 <-> Ethernet2' }, ['spare']]],
       'details: a count=2 pair’s two cables take one #~cable line each, in order, whichever end is named first');
    eq(of('m'), [['a', 'b', { note: 'mgmt' }, []]], 'details: and a cable of another net between the same two, its own');
    eq(m.warnings, [], 'details: with nothing to warn of');
  }

  // Mistakes: each said on its own line, and what it got wrong left out.
  {
    const m = parseLayout([
      'dc D', '  rack r1', '    node u1 role=x', '    node u2 role=x', 'net n', 'link n u1 r1',
      '#~detail D/r1/u9 serial=1',             // 7
      '#~detail D/R1/u1 serial=1',             // 8
      '#~detail D/r1/u1 serial=1 u=4 at=2',    // 9
      '#~detail D/r1/u1 mac=2',                // 10
      '#~detail serial=3',                     // 11
      '#~cable n D/r1/u1 D/r1 ports=x gbps=4', // 12
      '#~cable n D/r1/u1 D/r1 ports=y',        // 13
      '#~cable n D/r1/u1 D',                   // 14
      '#~cable x D/r1/u1 D/r1',                // 15
      '#~cable n D/r1/u1 D/nope',              // 16
      '#~cable n D/r1/u1',                     // 17
      '#~detail D/r1/u2 role=y rack=1',        // 18
      '#~detail D/r1 gbps=fast',               // 19
    ].join('\n'));
    const expect = [
      [/^line 7: #~detail D\/r1\/u9: no element has that path -- ignored$/, 'a path no element has'],
      [/^line 8: #~detail D\/R1\/u1: no element has that path -- did you mean D\/r1\/u1\?/, 'one that differs only in case, with the one meant'],
      [/^line 9: #~detail D\/r1\/u1: u= shapes the floor plan/, 'u=, which places the element'],
      [/^line 9: #~detail D\/r1\/u1: at= shapes the floor plan/, 'and at='],
      [/^line 10: #~detail D\/r1\/u1: this element's details are on line 9 already/, 'a path given details twice'],
      [/^line 11: #~detail needs the path/, 'a details line with no path'],
      [/^line 12: #~cable n D\/r1\/u1 D\/r1: gbps= makes the cables/, 'a cable detail that would change the cable'],
      [/^line 13: .*one cable joins those two on net n, and this is detail line 2/, 'more cable details than cables'],
      [/^line 14: .*no cable of net n joins those two/, 'two ends no cable joins'],
      [/^line 15: .*there is no net called x/, 'a net there is not'],
      [/^line 16: .*no element has the path D\/nope/, 'an end no element is'],
      [/^line 17: #~cable needs a net and the paths/, 'a cable detail with one end'],
      [/^line 18: #~detail D\/r1\/u2: role= is on the element's own line too \(line 4\) -- its role=x is kept/, 'a value its own line gives too'],
      [/^line 19: #~detail D\/r1: gbps=fast is not a number/, 'a value the viewer reads, checked as on a line'],
    ];
    for (const [re, what] of expect) ok(warns(m, re), `details: said, with its line: ${what}  (${m.warnings.filter((w) => /^line /.test(w)).length} said)`);
    const u1 = m.byKey.get('D/r1/u1');
    const u2 = m.byKey.get('D/r1/u2');
    eq([u1.attrs, u1.uSize, u2.attrs], [{ role: 'x', serial: '1' }, 1, { role: 'x', rack: '1' }],
       'details: what is wrong is left out, and the rest applied');
    eq(m.details.cables.get(m.links[0]).attrs, { ports: 'x' }, 'details: a cable keeps the rest of its line');
  }

  // Ranges in link selectors: exactly what the same range makes as ids.
  {
    const m = parseLayout('dc D\n  rack r[01..04]\n    node u[01..12]\n    node "[spare]"\n    node spare\n');
    const n = (sel) => m.all.filter(compileSelector(sel)).length;
    eq(n('id=u[01..10]'), 40, 'selector ranges: id=u[01..10], ten ids in each of four racks');
    eq(n('id=u[1..10]'), 4, 'selector ranges: padded as the range is, so u[1..10] takes u10 but not u01');
    eq(n('path=D/r[01..02]/u[01..03]'), 6, 'selector ranges: two in one path');
    eq(n('id=u[01..02,11],kind=node'), 12, 'selector ranges: a comma inside the brackets belongs to the range');
    eq(n('id=u[01|05]|id=u12'), 12, 'selector ranges: and so does a bar');
    eq(n('name=[spare]'), 8, 'selector ranges: a name that already holds brackets still matches as written (and spare, which the range makes)');
    eq(n('id=R[1..4'), 0, 'selector ranges: a bracket never closed is only a character');
    eq(n('id=u[x..1]'), 0, 'selector ranges: a range that does not expand matches only as written');
    eq(n('+x[1..2]'), 0, 'selector ranges: in a tag too');
    const wired = parseLayout('dc D\n  rack r[1..2]\n    node u[01..20]\n    node lf\nnet n\nlink n id=u[01..12] id=lf scope=rack\n');
    eq(wired.links.length, 24, 'selector ranges: a link rule wires exactly the ends its range names');
  }

  // The floor from DV-015's research: four racks, a leaf and twenty servers
  // each, and a link line for every server's cable to its leaf.
  const floor = ({ unique = false, comments = false, names = false, split = false } = {}) => {
    const pad = (v) => String(v).padStart(2, '0');
    const lines = ['dc hall', '  row a'];
    let asset = 9100;
    for (let r = 1; r <= 4; r++) {
      lines.push(`    rack r0${r} u=42`, `      node leaf${r} at=42 role=leaf +switch`);
      if (split) lines.push(`      node lfb at=41 role=leaf +switch`);
      for (let u = 1; u <= 20; u++) {
        // A serial is the maker's, nothing the layout's ids could write.
        const extra = (unique ? ` serial=SN${(r * 7919 + u * 104729) % 1000003} mac=b8:ce:f6:${r}0:82:${pad(u)} +asset${asset++}` : '')
          + (names ? ` name=web-${['prod', 'test'][u % 2]}-${r * 20 + u}` : '');
        lines.push(`      node u${pad(u)} role=server${extra}`);
      }
    }
    lines.push('', 'net data');
    for (let r = 1; r <= 4; r++) {
      for (let u = 1; u <= 20; u++) {
        const leaf = split && u > 12 ? 'lfb' : `leaf${r}`;
        lines.push(`link data path=hall/a/r0${r}/u${pad(u)} path=hall/a/r0${r}/${leaf}${comments ? `  # eth0 <-> Ethernet${u}` : ''}`);
      }
    }
    return `${lines.join('\n')}\n`;
  };
  const sameButCableDetails = (a, b) => {
    const strip = (d) => ({ ...d, cables: d.cables.map((c) => c.split('\u0001').slice(0, 6).join('\u0001')).sort() });
    return drawingDifference(strip(drawingOf(parseLayout(a))), strip(drawingOf(parseLayout(b)))) === null;
  };
  {
    const plain = compactOf(floor());
    const text = floor({ unique: true, comments: true });
    const full = compactOf(text);
    eq(mainLines(full.text), mainLines(plain.text),
       'compact: with its own serial, MAC and tag on every server and a port on every cable, the floor has the main lines it has without them');
    eq(mainLines(full.text).length, 16, `compact: sixteen of them  (${full.report.linesBefore} → ${full.report.linesAfter})`);
    ok(sameButCableDetails(text, full.text), 'compact: and draws the same');
    eq([full.report.moved, full.report.details, full.report.commentsToDetails], [240, { elements: 80, cables: 80 }, 80],
       'compact: 240 values to 80 #~detail lines, and 80 ports to 80 #~cable lines');
    const m = parseLayout(full.text);
    eq([m.byKey.get('hall/a/r03/u17').attrs, [...m.byKey.get('hall/a/r03/u17').tags]],
       [{ role: 'server', serial: `SN${(3 * 7919 + 17 * 104729) % 1000003}`, mac: 'b8:ce:f6:30:82:17' }, ['asset9156']],
       'compact: each server keeps its own values');
    const ports = new Set(m.links.map((l) => m.details.cables.get(l)).filter(Boolean).map((d) => `${d.from.path} ${d.to.path} ${d.attrs.ports}`));
    ok(ports.size === 80 && ports.has('hall/a/r02/u07 hall/a/r02/leaf2 eth0 <-> Ethernet7'),
       `compact: and every cable its port, between the two ends its line named first and second  (${ports.size})`);
    eq(m.warnings, [], 'compact: the details part reads back with nothing to warn of');
    ok(new RegExp(`^#~detail hall/a/r01/u01 serial=SN${7919 + 104729} mac=b8:ce:f6:10:82:01 \\+asset9100$`, 'm').test(full.text),
       'compact: a #~detail line gives the values in the order its line had them');
    eq(compactOf(full.text).text, full.text, 'compact: and compacting it again changes nothing');
    ok(reportLines(full.report).some((l) => /^240 values that kept lines apart moved to 80 #~detail lines/.test(l)),
       `compact: the report says what moved  (${reportLines(full.report).join(' | ')})`);

    // The check has to be able to fail on a detail, too.
    const elementsOnly = floor({ unique: true });
    const short = compactOf(elementsOnly).text;
    eq(sameDrawing(elementsOnly, short), null, 'check: the compacted floor with its serials passes');
    const mutations = [
      ['a serial changed', short.replace(`serial=SN${7919 + 104729} `, 'serial=SN1 ')],
      ['a details line dropped', short.replace(/^#~detail hall\/a\/r04\/u20 .*\n/m, '')],
      ['a tag dropped', short.replace(' +asset9100', '')],
      ['details given to another element', short.replace('#~detail hall/a/r01/u01 ', '#~detail hall/a/r01/leaf1 ')],
    ];
    for (const [what, mutated] of mutations) ok(mutated !== short && sameDrawing(elementsOnly, mutated) !== null, `check: fails when ${what}`);
    const cables = (t) => drawingOf(parseLayout(t)).cables;
    ok(JSON.stringify(cables(full.text)) !== JSON.stringify(cables(full.text.replace('Ethernet7"', 'Ethernet8"'))),
       'check: and when a cable’s port changes');
    ok(JSON.stringify(cables(full.text)) !== JSON.stringify(cables(full.text.replace(/^#~cable .*\n/m, ''))),
       'check: or a #~cable line goes');
  }
  {
    // What stays: name=, which results files find elements by, and anything a link rule names.
    const named = compactOf(floor({ names: true }));
    eq(mainLines(named.text).length, mainLines(floor({ names: true })).length - 79, 'compact: a name= not made from ids keeps its lines, and only the links fold');
    ok(named.report.left.some((l) => /name= \(web-test-21, web-prod-22\), which results files find elements by/.test(l.why)),
       `compact: and the report says which value, and why it stays  (${JSON.stringify(named.report.left[0])})`);
    const rule = compactOf(`${floor({ unique: true })}net mgmt\nlink mgmt mac=b8:ce:f6:10:82:01 path=hall/a/r01/leaf1\n`);
    ok(!rule.text.includes('#~detail')
       && rule.report.left.some((l) => /mac= \(b8:ce:f6:10:82:01, b8:ce:f6:10:82:02\), which a link rule or a model line names/.test(l.why)),
       `compact: a key a link rule selects on stays on its line, and the report says so  (${JSON.stringify(rule.report.left[0])})`);
    // A value placeholders can write is written with them, not moved.
    const lifted = compactOf(floor().replace(/^(      node u(\d\d) role=server)$/gm, '$1 host=r-u$2'));
    ok(!lifted.text.includes('#~detail') && lifted.text.includes('node u[01..20] role=server host=r-{id}'),
       'compact: a value that only repeats the id becomes a placeholder, and stays on the line'
       + `  (${mainLines(lifted.text).find((l) => l.includes('u[01'))})`);
    const off = compactOf(floor({ unique: true, comments: true }), { details: false });
    ok(!off.text.includes('#~') && off.text.includes('# path=hall/a/r01/u01 path=hall/a/r01/leaf1: eth0 <-> Ethernet1'),
       'compact: details: false keeps every value on its line, and the ports as comments');
    const dropped = compactOf(floor({ comments: true }), { comments: 'drop' });
    ok(!dropped.text.includes('#~') && dropped.report.commentsDropped === 80, 'compact: --drop-comments drops the ports, as it did');
  }
  {
    // Ranges where a glob takes too many ends and a list would be long.
    const text = floor({ split: true });
    const out = compactOf(text);
    const rules = out.text.split('\n').filter((l) => l.startsWith('link'));
    eq(rules, ['link data id=u[01..12] id=leaf* scope=rack', 'link data id=u[13..20] id=lfb scope=rack'],
       'compact: servers 1-12 to one leaf and 13-20 to another fold into two rules, by range');
    ok(same(text, out.text), 'compact: making exactly the cables the lines did');
    ok(!rules.some((l) => /id=u\*/.test(l)), 'compact: and id=u*, which would take every server, is not written');
    eq(compactOf(out.text).text, out.text, 'compact: and compacting them again changes nothing');
  }
  // The two fabric examples: every port kept as a cable detail, the same cables.
  for (const file of ['examples/fabric/fabric.dc', 'examples/fabric-links/wired.dc']) {
    const text = readFileSync(join(root, file), 'utf8');
    const out = compactOf(text);
    ok(sameButCableDetails(text, out.text), `compact: ${file}: the same elements and cables`);
    const want = [];
    const before = parseLayout(text);
    for (const line of text.split('\n')) {
      const mm = /^link data (\S+) (\S+) count=2\s+# (.*)$/.exec(line);
      if (!mm) continue;
      const end = (sel) => before.all.find(compileSelector(sel)).path;
      for (const ports of mm[3].split(', ')) want.push(`${end(mm[1])} ${end(mm[2])} ${ports}`);
    }
    const m = parseLayout(out.text);
    const got = m.links.map((l) => m.details.cables.get(l)).filter(Boolean).map((d) => `${d.from.path} ${d.to.path} ${d.attrs.ports}`);
    eq([got.length, got.sort()], [20, want.sort()], `compact: ${file}: every port kept, on its own cable, the first end’s first`);
    eq(compactOf(out.text).text, out.text, `compact: ${file}: and compacting it again changes nothing`);
  }
  // Time: compacted, a floor with unique values parses no slower than its
  // long form, which is a line per server and per cable.
  {
    const pad = (v) => String(v).padStart(2, '0');
    const lines = ['dc hall', '  row a'];
    for (let r = 1; r <= 40; r++) {
      lines.push(`    rack r${pad(r)} u=48`, '      node leaf at=48 role=leaf +switch');
      for (let u = 1; u <= 40; u++) lines.push(`      node u${pad(u)} role=server serial=S${r}x${u} +a${r}x${u}`);
    }
    lines.push('net data');
    for (let r = 1; r <= 40; r++) for (let u = 1; u <= 40; u++) lines.push(`link data path=hall/a/r${pad(r)}/u${pad(u)} path=hall/a/r${pad(r)}/leaf  # eth0 <-> Ethernet${u}`);
    const long = `${lines.join('\n')}\n`;
    const t0 = Date.now();
    const out = compactOf(long);
    const compactMs = Date.now() - t0;
    const parseMs = (t) => {
      let best = Infinity;
      for (let i = 0; i < 3; i++) { const t1 = performance.now(); parseLayout(t); best = Math.min(best, performance.now() - t1); }
      return best;
    };
    const [a, b] = [parseMs(long), parseMs(out.text)];
    eq(mainLines(out.text).length, 7, `compact: 1,600 servers with their own values come down to seven main lines, in ${compactMs}ms`);
    ok(b <= a * 1.5 + 25, `compact: and parse no slower than the long file  (${Math.round(a)}ms long, ${Math.round(b)}ms compacted)`);
    ok(compactMs < 30000, `compact: in ${compactMs}ms`);
  }
  // The help says it.
  {
    const help = spawnSync(process.execPath, [join(root, 'tools', 'dccompact'), '--help'], { encoding: 'utf8' }).stdout;
    ok(help.includes('--no-details') && help.includes('#~detail') && help.includes('#~cable'), 'dccompact --help describes the details part and --no-details');
    const off = spawnSync(process.execPath, [join(root, 'tools', 'dccompact'), '--no-details', '-q'], { encoding: 'utf8', input: floor({ unique: true }) });
    ok(off.status === 0 && !off.stdout.includes('#~'), 'dccompact --no-details writes no details part');
  }
}

// ------------------------------------------------------- labels (DV-034)
// label= is an element's own words, drawn after its name; a #~label line is
// words on the floor of a layout=tiles room, over the tiles it names. Neither
// moves anything, and a file with neither draws exactly as it did.
{
  const parse = (lines) => parseLayout(lines.join('\n'));
  const warned = (m, line) => m.warnings.filter((w) => w.startsWith(`line ${line}:`));
  const hall = (extra, room = 'room H layout=tiles extent=A1..F10') => ['dc D', `  ${room}`, ...extra.map((l) => `    ${l}`)];

  // An element's own label: read, trimmed, kept on it alone.
  const m = parse([
    'dc D label="Site"',
    '  room H layout=tiles extent=A1..F10',
    '    row A label="Production"',
    '      rack r1 u=42 grid=A1 label="  Customer X  "',
    '        node u01 role=server',
    '      rack r2 u=42 grid=A2',
    '      rack r3 u=42 grid=A3 label=""',
    '#~detail D/H/A/r2 label="Do not power off"',
  ]);
  eq([m.byKey.get('D').label, m.byKey.get('D/H/A').label, m.byKey.get('D/H/A/r1').label], ['Site', 'Production', 'Customer X'],
    'label= on any line is that element\'s label, trimmed');
  eq([m.byKey.get('D/H').label, m.byKey.get('D/H/A/r1/u01').label, m.byKey.get('D/H/A/r1/u01').attrsEff.label], [undefined, undefined, undefined],
    'and it is never passed down: not to the room under the dc, nor to a rack\'s devices');
  eq(m.byKey.get('D/H/A/r2').label, 'Do not power off', 'a #~detail line may give one');
  eq([m.byKey.get('D/H/A/r3').label, warned(m, 7).length], [undefined, 1], 'an empty label= is one warning on its line, and no label');
  ok(warned(m, 7)[0].includes('label= is empty'), 'saying so');
  const query = { hasOverlay: () => false, readingsOf: () => [], flowsOf: () => [] };
  eq(m.all.filter(compileQuery('customer', query)).map((el) => el.key), ['D/H/A/r1'], 'a search finds an element by its label');

  // A label on the floor: its tiles and its text, kept on its tile room.
  const g = parse([
    'dc D',
    '  room H[1..2] layout=tiles extent=A1..F10',
    '    #~label C1..C10 "Cold aisle {room}"',
    '    #~label F10..E9 Two words',
    '    row A',
    '      rack r1 u=42 grid=A1',
    '        #~label B1 "Under a rack"',
  ]);
  eq(g.warnings, [], 'a good #~label line is no warning');
  eq(g.byKey.get('D/H1').tiles.labels.map(({ r0, c0, r1, c1, text, at, line }) => [r0, c0, r1, c1, text, at, line]), [
    [3, 1, 3, 10, 'Cold aisle H1', 'C1..C10', 3],
    [5, 9, 6, 10, 'Two words', 'F10..E9', 4],
    [2, 1, 2, 1, 'Under a rack', 'B1', 7],
  ], 'one tile or a range, either corner first; the words after the tiles are its text, and {room} works in it');
  eq(g.byKey.get('D/H2').tiles.labels.map((l) => l.text), ['Cold aisle H2', 'Two words', 'Under a rack'], 'a ranged room makes each of its labels');
  eq(g.all.map((el) => el.key), parse(hall(['row A', '  rack r1 u=42 grid=A1'], 'room H[1..2] layout=tiles extent=A1..F10')).all.map((el) => el.key),
    'and no label is an element');

  // A comment to the tree: the lines after it are read as if it were not there.
  const after = ['dc D', '  room H layout=tiles', '    row A', '      rack r1 u=42 grid=A1', '  #~label A1 x', '        node u01', '      rack r2 u=42 grid=A2'];
  eq(parse(after).all.map((el) => el.key), parse(after.filter((l) => !l.includes('#~label'))).all.map((el) => el.key),
    'a #~label line closes no block: the lines under it belong where they did');

  // It takes no tile.
  const t = parse(hall(['#~label A1 "On a rack"', 'rack r1 u=42 grid=A1', 'rack r2 u=42 grid=A2']));
  eq([t.warnings, t.byKey.get('D/H/r1').tile], [[], { row: 1, col: 1 }], 'a rack still stands on a tile with a label on it, with no warning');

  // What cannot be drawn: one warning on its line, and left out.
  const bad = [
    ['#~label', 'names no tile'],
    ['#~label C1', 'has no text'],
    ['#~label C1,C2 two places', 'more than one place'],
    ['#~label Q "no tile"', 'not a tile or a range of tiles'],
    ['#~label A99999 big', 'outside the tiles a room can have'],
    ['#~label Z1 off', 'outside the room\'s extent'],
    ['#~label E9..G9 across', 'reaches outside the room\'s extent, at tile G9'],
  ];
  for (const [line, says] of bad) {
    const b = parse(hall([line, 'rack r1 u=42 grid=A1'], 'room H[1..2] layout=tiles extent=A1..F10'));
    eq([b.warnings.length, warned(b, 3).length, b.byKey.get('D/H1').tiles.labels.length], [1, 1, 0], `${line}: one warning on its line, in a range of two rooms, and no label`);
    ok(warned(b, 3)[0].includes(says) && warned(b, 3)[0].endsWith('left out'), `${line}: ${says}`);
  }
  const outline = parse(hall(['#~label E8 off', 'rack r1 u=42 grid=A1'], 'room H layout=tiles outline=A1..F6,A7..C10'));
  ok(warned(outline, 3).length === 1 && warned(outline, 3)[0].includes('outside the room\'s outline'), 'off the outline: one warning');
  const nowhere = parse(['dc D', '#~label A1 top', 'net n1', '  #~label A1 under-net', '  room P', '    #~label A1 "in a plain room"']);
  eq([warned(nowhere, 2).length, warned(nowhere, 4).length, warned(nowhere, 6).length, nowhere.warnings.length], [1, 1, 1, 3],
    'under no line, under a net line, or in a room without layout=tiles: one warning each');
  ok(warned(nowhere, 6)[0].includes('room with layout=tiles') && warned(nowhere, 4)[0].includes('under a net line'), 'each saying why');

  // Laid out: over its tiles, from above and from the front, moving nothing.
  const lines = ['rack a1 u=42 grid=A1 facing=south', 'rack a4 u=42 grid=A4 facing=south', 'rack c1 u=42 grid=C1 facing=north', 'rack c4 u=42 grid=C4 facing=north'];
  for (const plan of [false, true]) {
    const bare = parse(hall(lines));
    const with2 = parse(hall(['#~label B1..B4 "Cold aisle"', '#~label F2 Spare', ...lines]));
    layout(bare.root, undefined, { plan });
    layout(with2.root, undefined, { plan });
    const view = plan ? 'from above' : 'from the front';
    eq(JSON.stringify(with2.all.map((el) => [el.key, el.box])), JSON.stringify(bare.all.map((el) => [el.key, el.box])), `${view}, labels move nothing`);
    const room = with2.byKey.get('D/H');
    const [aisle, spare] = room.tileView.labels;
    const a1 = with2.byKey.get('D/H/a1');
    const a4 = with2.byKey.get('D/H/a4');
    const g2 = room.tileView.grid;
    eq([aisle.box.x, aisle.box.w, aisle.box.y], [a1.rel.x, a4.rel.x + RACK_W - a1.rel.x, g2.y + g2.rowPitch],
      `${view}, a label is over its tiles: as wide as tiles 1 to 4, in line B`);
    eq([spare.box.w, plan ? spare.box.h : spare.box.h > g2.tallest], [RACK_W, plan ? RACK_W : true],
      `${view}, one tile: a tile wide, and a tile deep from above or a line tall from the front`);
    eq(room.tileView.aisles.filter((a) => a.kind).map((a) => !!a.labelled), [true], `${view}, a label over the middle of an aisle names it`);
  }
  const grows = parse(['dc D', '  room H layout=tiles', '    #~label D1 far', '    rack a1 u=42 grid=A1']);
  layout(grows.root, undefined, { plan: true });
  eq(grows.byKey.get('D/H').tileView.grid.rows, 4, 'with no extent, the grid reaches a label, as it does an extent');

  // Export plan: a layer of their own, only when there are any.
  const ex = parseLayout(readFileSync(join(root, 'examples', 'labels.dc'), 'utf8'));
  eq(ex.warnings, [], 'examples/labels.dc reads with no warnings');
  const xp = floorPlan(ex, { date: '2026-12-04' });
  const onLabels = xp.sheets[0].items.filter((it) => it.layer === 'LABELS' && it.t === 'text');
  eq(onLabels.map((it) => it.s).sort(), ['Cable route', 'Cold aisle H1-C', 'Customer X cage', 'Do not power off', 'Hot aisle', 'Hot aisle', 'Spare'],
    'Export plan: every label on the LABELS layer, the floor\'s, a rack\'s and the room\'s');
  eq(onLabels.filter((it) => it.rot === 90).map((it) => it.s), ['Cable route'], 'one down the page runs along it');
  ok(xp.layers.some((l) => l.name === 'LABELS') && toDXF(xp).includes('\n2\nLABELS\n70\n0\n'), 'and the drawing has the layer');
  ok(toSVG(xp).includes('<g id="labels"') && toPDF(xp).includes('/Name (LABELS)'), 'in the SVG and the PDF too');
  ok(!xp.sheets[0].items.some((it) => it.s === 'COLD AISLE'), 'an aisle a label names does not say COLD AISLE under it');
  const plain = floorPlan(parseLayout(readFileSync(join(root, 'examples', 'tiles.dc'), 'utf8')), { date: '2026-12-04' });
  eq(plain.layers.map((l) => l.name), PLAIN_LAYERS.map((l) => l.name), 'a drawing with no labels has no LABELS layer');

  // The editor offers both, and the Syntax panel shows both.
  const offers = (text) => (suggestionsFor(text, text.length) || { options: [] }).options.map((o) => o.text);
  ok(offers('dc D\n  room H layout=tiles\n    #~').includes('#~label'), 'the editor offers #~label');
  ok(offers('dc D\n  rack r1 la').includes('label='), 'and label= on an element line');
  ok(referenceSnippets().some((s) => /^#~label C1\.\.C40 "/.test(s)) && referenceSnippets().some((s) => /^rack .*\blabel="[^"]+"/.test(s)),
    'and the Syntax panel shows both');

  // Compaction and dcfabric links keep them, and notice one lost.
  const kept = ['dc D', '  room H layout=tiles extent=A1..D8', '    #~label B1..B8 "Cold aisle"', '    row A'];
  for (let i = 1; i <= 4; i++) kept.push(`      rack r${i} u=42${i === 3 ? ' label="Customer X"' : ''}`, '        node u01 role=server');
  const text = kept.join('\n');
  const small2 = compactLayout(text);
  ok(small2.changed && small2.text.includes('#~label B1..B8 "Cold aisle"') && small2.text.includes('label="Customer X"'), 'compaction keeps both kinds');
  eq(sameDrawing(text, small2.text), null, 'and draws the same');
  ok(/floor label 1/.test(sameDrawing(text, text.replace('    #~label B1..B8 "Cold aisle"\n', ''))), 'a lost label on the floor is a difference');
  eq(checkAdded({ before: text, after: text, net: 'x', added: [] }).problem, null, 'dcfabric links: labels kept is the drawing as before');
  ok(/floor label 1: D\/H "Cold aisle" became D\/H "Hot aisle"/.test(checkAdded({ before: text, after: text.replace('"Cold aisle"', '"Hot aisle"'), net: 'x', added: [] }).problem),
    'and one changed is not');
  ok(/element \d+: D\/H\/A\/r3 rack/.test(checkAdded({ before: text, after: text.replace(' label="Customer X"', ''), net: 'x', added: [] }).problem || ''), 'nor is an element\'s label lost');
}

// ------------------------------------------------------- colour by (DV-031)
// Every device in a group -- its kind, its name with the numbers out, its
// tags, or one attribute's value -- and every group a colour: the same on
// every load, whatever order the file is in; past the palette, one grey; a
// colour chosen by hand kept; and an element's own color= first.
{
  eq([namePattern('leaf1'), namePattern('leaf12'), namePattern('wr01r01u40'), namePattern('tor'), namePattern('Hall 3')],
     ['leaf#', 'leaf#', 'wr#r#u#', 'tor', 'Hall #'], 'a name with its numbers taken out');

  const TEXT = [
    'model sw color=#123456 +switch',
    'dc D +prod',
    '  row A',
    '    rack r[1..2] u=10',
    '      node tor at=10 role=tor model=sw',
    '      node u[1..3] role=server',
    '  row B color=teal',
    '    rack s u=12',
    '      node leaf[1..8] role=leaf',
    '      node own role=leaf color=#abcdef',
    '      node bare',
    '  row C',
    '    rack empty u=4',
    '#~detail D/A/r1/u1 color=#00ff00',
  ];
  const m = parseLayout(TEXT.join('\n'));
  eq(m.warnings, [], 'the colour by layout parses clean');
  const at = (path) => m.byKey.get(path);
  ok(isDevice(at('D/A/r1/u1')) && !isDevice(at('D/C/empty')) && !isDevice(at('D/A')),
     'a device: nothing in it, and not a rack -- an empty rack is a rack');
  {
    // A cable tray round the walls (DV-032) has nothing under it, but it is no
    // device: colour by leaves it out of every group, and it keeps its colour.
    const trays = parseLayout(['dc D', '  room H layout=tiles extent=A1..E10', '    tray T1 perimeter=1',
      '    rack a u=42 grid=C5', '      node n role=server'].join('\n'));
    const tray = trays.byKey.get('D/H/T1');
    ok(tray.tray && !isDevice(tray) && isDevice(trays.byKey.get('D/H/a/n')), 'a cable tray is not a device');
    eq(groupColours(trays, 'kind').groups.map((g) => [g.label, g.count]), [['node', 1]],
       'colour by kind counts no tray');
    eq(groupColours(trays, 'role').groups.map((g) => [g.label, g.count]), [['server', 1]],
       'and colour by role puts no tray under "no role"');
    eq(groupFill(groupColours(trays, 'role'), tray), null, 'a tray takes no group colour');
  }

  eq(colourChoices(m).map((c) => c.key), ['kind', 'name', 'tag', 'role', 'model'],
     'what to colour by: kind, name, tag, then role= and model=; color= is not offered');
  eq(colourChoices(parseLayout('')), [], 'and nothing, with no device');
  eq(colourChoices(parseLayout('dc D\n  rack r u=4\n    node n zone=west cpu=x\n')).map((c) => c.key), ['kind', 'name', 'cpu', 'zone'],
     'tag only where a device has one; other attributes A-Z');

  // By role: ranked by how many, most first, each taking the next slot.
  const role = groupColours(m, 'role');
  eq(role.groups.map((g) => [g.label, g.count, g.slot, g.fill]),
     [['leaf', 9, 0, GROUP_COLORS.dark[0]], ['server', 6, 1, GROUP_COLORS.dark[1]], ['tor', 2, 2, GROUP_COLORS.dark[2]], ['no role', 1, -1, null]],
     'by role: most devices first, a colour each, and the device with none last, drawn plain');
  eq(role.devices, 18, 'every device counted once');
  eq([groupName('role', role.groups[0]), groupName('kind', { label: 'node' }), groupName('tag', { label: '+a +b' }), groupName('role', role.none)],
     ['role=leaf', 'kind node', '+a +b', 'no role'], 'a group as the inspector names it');

  // The same file, its lines in another order, colours the same way.
  const swapped = parseLayout([TEXT[0], TEXT[1], ...TEXT.slice(6, 13), ...TEXT.slice(2, 6), TEXT[13]].join('\n'));
  eq(swapped.warnings, [], 'the same layout with its rows the other way round parses clean');
  const fills = (r) => Object.fromEntries(r.groups.map((g) => [g.label, g.fill]));
  eq(fills(groupColours(swapped, 'role')), fills(role), 'the same groups take the same colours, whatever order the file lists them in');
  eq(fills(groupColours(parseLayout(TEXT.join('\n')), 'role')), fills(role), 'and on every load');

  // The other ways of grouping.
  eq(groupColours(m, 'kind').groups.map((g) => [g.label, g.count]), [['node', 18]], 'by kind: one kind of device here');
  eq(groupColours(m, 'name').groups.map((g) => [g.label, g.count, g.first, g.last]),
     [['leaf#', 8, 'leaf1', 'leaf8'], ['u#', 6, 'u1', 'u3'], ['tor', 2, 'tor', 'tor'], ['bare', 1, 'bare', 'bare'], ['own', 1, 'own', 'own']],
     'by name: the numbers taken out, ties in A-Z, with the first and last name each pattern stands for');
  const tag = groupColours(m, 'tag');
  eq([tag.groups.map((g) => [g.label, g.count]), [...tag.common]], [[['+switch', 2], ['no tag', 16]], ['prod']],
     'by tag: +prod is on every device, so it is left out, and the rest have none but it');
  eq(groupColours(m, 'model').groups.map((g) => [g.label, g.count]), [['sw', 2], ['no model', 16]], 'by model=, its own or none');
  eq(groupColours(parseLayout('dc D\n  rack r u=9\n    node a role=Spine\n    node b role=spine\n    node c role=SPINE\n'), 'role').groups.map((g) => [g.label, g.count]),
     [['Spine', 3]], 'values group whatever their case, called what the first one says');

  // More groups than colours: the rest share one grey.
  const many = parseLayout(`dc D\n  rack r u=20\n${Array.from({ length: 11 }, (_, i) => `    node n${i} role=r${String.fromCharCode(97 + i)}`).join('\n')}\n`);
  const lots = groupColours(many, 'role');
  eq([lots.groups.filter((g) => g.slot >= 0).length, lots.groups.filter((g) => g.other).map((g) => [g.label, g.fill])],
     [GROUP_COLORS.dark.length, [['ri', OTHER_COLOR.dark], ['rj', OTHER_COLOR.dark], ['rk', OTHER_COLOR.dark]]],
     'eleven groups: eight colours, and the last three share the grey');
  eq(new Set(lots.groups.filter((g) => g.slot >= 0).map((g) => g.fill)).size, GROUP_COLORS.dark.length, 'no two of the eight alike');

  // Chosen by hand: kept, and it takes no slot from the rest.
  const edited = groupColours(m, 'role', { edits: { server: '#ff0000' } });
  eq(edited.groups.map((g) => [g.label, g.fill, !!g.edited]),
     [['leaf', GROUP_COLORS.dark[0], false], ['server', '#ff0000', true], ['tor', GROUP_COLORS.dark[1], false], ['no role', null, false]],
     'a colour chosen for server is kept, and tor takes the slot server would have');
  const pinned = groupColours(many, 'role', { edits: { rk: '#010203' } });
  eq(pinned.groups.find((g) => g.value === 'rk').fill, '#010203', 'one past the eighth, chosen by hand, has its own colour');

  // Both themes: the same slot, stepped for each floor.
  const light = groupColours(m, 'role', { theme: 'light' });
  eq(light.groups.map((g) => g.slot), role.groups.map((g) => g.slot), 'the same slots in the light theme');
  eq(light.groups.map((g) => g.fill), [GROUP_COLORS.light[0], GROUP_COLORS.light[1], GROUP_COLORS.light[2], null], 'each in its light step');
  setGroupTheme(light, 'dark');
  eq(fills(light), fills(role), 'and switched back to dark, the dark ones again');
  eq(GROUP_COLORS.dark.length, GROUP_COLORS.light.length, 'as many colours in each theme');
  for (const which of ['dark', 'light']) {
    const inks = GROUP_COLORS[which].map((c) => contrastInk(c));
    ok(inks.every((ink) => /^#(0d1117|ffffff)$/.test(ink)), `a label on every ${which} group colour gets dark or light ink by contrastInk  (${inks.join(' ')})`);
  }

  // Containers: the group most of their devices are in.
  eq([role.modeOf.get(at('D/A/r1')).label, role.modeOf.get(at('D/A')).label, role.modeOf.get(at('D/B')).label, role.modeOf.get(at('D')).label],
     ['server', 'server', 'leaf', 'leaf'], 'a rack, a row and the dc take the group most of the devices in them are in');
  ok(!role.modeOf.has(at('D/C')) && !role.modeOf.has(at('D/C/empty')), 'a row with no device in it takes none');
  // Whichever way round the rack lists them, a tie goes the same way.
  for (const [first, second] of [['x', 'y'], ['y', 'x']]) {
    const tie = groupColours(parseLayout(`dc D\n  rack r u=9\n    node a role=${first}\n    node b role=${second}\n  rack s u=9\n    node c role=y\n`), 'role');
    eq(tie.modeOf.get(tie.ofEl.keys().next().value.parent).label, 'y', `a tie goes to the bigger group overall  (${first} listed first)`);
  }

  // What wins: an element's own color= -- its line, its model's, its
  // details line's -- then its group; an inherited one gives way.
  eq([ownColour(at('D/B/s/own')), ownColour(at('D/A/r1/tor')), ownColour(at('D/A/r1/u1')), ownColour(at('D/B/s/leaf1'))],
     ['#abcdef', '#123456', '#00ff00', null], 'its own color=: on its line, from its model, from its details line; not one inherited from its row');
  eq([groupFill(role, at('D/B/s/own')), groupFill(role, at('D/A/r1/tor')), groupFill(role, at('D/A/r1/u1'))],
     ['#abcdef', '#123456', '#00ff00'], 'its own colour beats colour by');
  eq(groupFill(role, at('D/B/s/leaf1')), GROUP_COLORS.dark[0], 'a color= inherited from its row gives way to its group');
  eq(groupFill(role, at('D/B/s/bare')), null, 'one colour by says nothing about keeps its usual fill (the renderer falls back to its color=)');
  eq([groupFill(role, at('D/A/r2')), groupFill(role, at('D/B/s'))], [GROUP_COLORS.dark[1], GROUP_COLORS.dark[0]], 'a container: its devices’ group');
  eq(groupFill(null, at('D/B/s/leaf1')), null, 'colour by off: nothing to say');

  const said = (path) => colourSource(role, at(path), m).text;
  eq([said('D/B/s/own'), said('D/A/r1/tor'), said('D/A/r1/u1')],
     ['#abcdef — its own color=, which colour by does not change',
      '#123456 — color= from its model sw, which colour by does not change',
      '#00ff00 — color= from its details line (line 14), which colour by does not change'],
     'the inspector says where an own colour came from');
  eq(said('D/A/r1/u2'), 'role=server (colour by role)', 'and a group colour, by what');
  eq(said('D/B/s/leaf2'), 'role=leaf (colour by role); its color=teal from row B gives way', 'and an inherited one giving way');
  eq([said('D/B/s/bare'), colourSource(role, at('D/B/s/bare'), m).fill], ['no role (colour by role): its color=teal from row B', 'teal'],
     'with no role, it keeps the colour it inherits');
  eq(said('D/A'), 'most devices in it: role=server (colour by role)', 'a container: the group most of its devices are in');
  eq(colourSource(groupColours(many, 'role'), many.byKey.get('D/r/n10'), many).text, 'role=rk (colour by role): the grey the groups past the eighth share',
     'and one past the eighth says it shares the grey');
  eq(colourSource(null, at('D/B/s/leaf1'), m), { fill: 'teal', text: 'teal — color= from row B' }, 'colour by off: an inherited colour, and where from');
  eq(colourSource(null, at('D/A/r1/u2'), m), null, 'and nothing to say about a plain device');

  // The renderer: a device filled with its group's colour, a row tinged,
  // the ink picked for the fill -- and nothing of it while an overlay is
  // shown, or with colour by off.
  const fillsDrawn = (state, el, how = 'slices') => {
    const draw = new Renderer({ getContext: () => null }, { ...viewOf(m), activeOverlays: [], dimUnmatched: false, showValues: true, ...state });
    const rects = [];
    const sink = new Proxy({ globalAlpha: 1, fillStyle: '' }, {
      get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : k === 'fillRect'
        ? () => rects.push([t.fillStyle, Math.round(t.globalAlpha * 100) / 100]) : () => {}),
      set: (t, k, v) => { t[k] = v; return true; },
    });
    draw.ctx = sink;
    draw.camera.scale = 4;
    draw.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
    draw.stats = { drawn: 0 };
    draw.dpr = 1;
    if (how === 'slices') draw.paintSlices(el, 0, 0, 10, 10, 40, 40, true);
    else draw.drawElement(el, true);
    return rects;
  };
  layout(m.root);
  eq(fillsDrawn({ colour: role }, at('D/A/r1/u2')), [[GROUP_COLORS.dark[1], 1]], 'a server is filled with its group’s colour');
  eq(fillsDrawn({ colour: role }, at('D/B/s/own')), [['#abcdef', 1]], 'one with its own color= with that');
  eq(fillsDrawn({ colour: null }, at('D/A/r1/u2')), [[THEME.leafFill, 1]], 'colour by off: the plain device fill, as before');
  eq(fillsDrawn({ colour: null }, at('D/B/s/leaf1')), [['teal', 1]], 'and an inherited color= as before');
  eq(fillsDrawn({ colour: role }, at('D/B/s/bare')), [['teal', 1]], 'a device colour by says nothing about keeps its inherited color=');
  {
    const r = new Renderer({ getContext: () => null }, { ...viewOf(m), activeOverlays: [{}], colour: role });
    eq(r.groupFill(at('D/A/r1/u2')), null, 'while an overlay is shown, the groups step aside: readings paint over them');
  }
  const row = fillsDrawn({ colour: role }, at('D/A'), 'element');
  ok(row.some(([c, a]) => c === GROUP_COLORS.dark[1] && a === THEME.tingeFloor) && row.some(([c, a]) => c === GROUP_COLORS.dark[1] && a === THEME.tingeBand),
     `a row takes a faint tinge of its devices’ group, on its floor and its band  (${JSON.stringify(row)})`);
  ok(THEME.tingeFloor < 0.2 && THEME.tingeBand < 0.4, 'a tinge, not a fill');
  eq(fillsDrawn({ colour: null }, at('D/A'), 'element').filter(([c]) => c === GROUP_COLORS.dark[1]), [], 'with colour by off, no tinge');
  const rack = fillsDrawn({ colour: role }, at('D/A/r1'), 'element');
  ok(!rack.some(([c]) => c === GROUP_COLORS.dark[1]), 'an open rack is not tinged: only devices and rows');
  {
    const r = new Renderer({ getContext: () => null }, { ...viewOf(m), activeOverlays: [], colour: role });
    const sink = { fillStyle: '' };
    r.ctx = sink;
    eq([r.inkOn('#ffffff'), r.inkOn(GROUP_COLORS.dark[0]), r.inkOn('#000000')], ['#0d1117', contrastInk(GROUP_COLORS.dark[0]), '#ffffff'],
       'a name on a group colour is in the ink that reads on it');
  }
  {
    // A device's label= (DV-034) on its group's colour: in the ink its name
    // takes there, not the theme's dim grey, which all but vanishes on it.
    const lm = parseLayout(['dc D', '  rack r u=4', '    node n role=server label="GPU 7"'].join('\n'));
    const n = lm.byKey.get('D/r/n');
    const inks = (colour) => {
      const r = new Renderer({ getContext: () => null }, { ...viewOf(lm), activeOverlays: [], colour });
      const printed = [];
      const sink = new Proxy({ fillStyle: '' }, {
        get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 })
          : k === 'fillText' ? (text) => printed.push([text, t.fillStyle]) : () => {}),
        set: (t, k, v) => { t[k] = v; return true; },
      });
      r.ctx = sink;
      r.camera.scale = 1;
      r.drawLeafName(n, { x: 0, y: 0, w: 200, h: 40 }, 200, 40, r.groupFill(n));
      return printed;
    };
    const fill = GROUP_COLORS.dark[0];
    eq(inks(groupColours(lm, 'role')), [['n', contrastInk(fill)], ['GPU 7', contrastInk(fill)]],
       'a label on a group colour is in the ink that reads on it, as its name is');
    eq(inks(null), [['n', THEME.ink], ['GPU 7', THEME.inkDim]], 'colour by off: the label in the dim ink, as before');
  }
}

// ---------------------------------------------------- every module parses
// The imports at the top of this file reach every module in js/ but one,
// directly or through another: app.js is the page itself and runs against a
// DOM the moment it loads, so nothing here imports it, and a syntax error in
// it passed this suite whole. DV-005 did exactly that -- an edit dropped a
// doc comment's opening `/**` from app.js, this suite went green, and the
// page never loaded. So every js/*.js is parsed here as the ES module
// index.html loads it as, whether or not anything here imports it.
//
// Not with `node --check js/app.js`: with no package.json in the tree, Node
// guesses each file's module type, and on Node 22 that guess swallows the
// error -- the plain check exits 0 on the very file that broke the page.
// The source goes in on stdin with --input-type=module instead, which really
// fails. Node then calls the file [stdin], so the report puts its name back.
{
  const parses = (source) => {
    const run = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: source, encoding: 'utf8' });
    return { ok: !run.error && run.status === 0, why: run.error ? run.error.message : (run.stderr || '') };
  };
  // Node's message up to and including the error itself: the location, the
  // offending line with its caret, and "SyntaxError: ..." -- not the stack
  // of Node's own checker under it.
  const reason = (why, file) => {
    const lines = why.replace(/\[stdin\]/g, `js/${file}`).split('\n');
    const end = lines.findIndex((line) => /^\w*Error\b/.test(line));
    return (end < 0 ? lines.slice(0, 3) : lines.slice(0, end + 1)).filter((line) => line.trim()).join('\n        ');
  };

  // First the checker itself. If a Node update made this way of checking
  // lenient too, every file below would pass and prove nothing -- so it has
  // to reject a module that is plainly broken, and one that only a module
  // forbids (strict mode, which an ES module always is), before its word on
  // the real files counts for anything.
  ok(!parses('export const a = 1;\nfoo bar\n').ok,
     'the module check rejects a module that does not parse  (if not, it is not checking, and nothing below means anything)');
  ok(!parses('with (Math) max(1, 2);\n').ok,
     'and parses as a module, not as a script  (`with` is a syntax error only in a module)');
  ok(parses("import x from './x.js';\nexport const a = x;\n").ok,
     'and accepts a good one, without resolving its imports');

  const modules = readdirSync(join(root, 'js')).filter((f) => f.endsWith('.js')).sort();
  ok(modules.includes('app.js'), `app.js, which nothing here imports, is among those checked  (${modules.length} in js/)`);
  for (const file of modules) {
    const result = parses(readFileSync(join(root, 'js', file), 'utf8'));
    ok(result.ok, `js/${file} parses as an ES module${result.ok ? '' : `\n        ${reason(result.why, file)}`}`);
  }
}

// ---------------------------------------------------- a hang costs minutes
// A page that never loads sends the browser suite through every test into a
// timeout, and a CI job with no timeout-minutes of its own gets GitHub's
// default of six hours. Each job in every workflow states a ceiling, so a
// hang ends in minutes and the red mark says which job hung. Every workflow,
// not only tests.yml: release.yml went without one until the Pages workflow
// came, and this read only tests.yml (DV-042).
{
  const jobsOf = (workflow) => {
    const jobs = workflow.slice(workflow.search(/^jobs:$/m)).split(/^ {2}(?=[\w-]+:$)/m).slice(1);
    return jobs.map((job) => [job.slice(0, job.indexOf(':')), job]);
  };
  const workflows = readdirSync(join(root, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f)).sort();
  ok(['pages.yml', 'release.yml', 'tests.yml'].every((f) => workflows.includes(f)),
     `every workflow is read  (${workflows.join(', ')})`);
  const expected = { 'tests.yml': ['version', 'modules', 'browser', 'package'], 'release.yml': ['build', 'github-release', 'pypi'], 'pages.yml': ['build', 'deploy'] };
  for (const file of workflows) {
    const jobs = jobsOf(readFileSync(join(root, '.github/workflows', file), 'utf8'));
    const names = jobs.map(([name]) => name);
    if (expected[file]) {
      ok(expected[file].every((name) => names.includes(name)), `${file}'s jobs are all found  (${names.join(', ')})`);
    }
    ok(jobs.length > 0, `${file} has jobs to check`);
    for (const [name, job] of jobs) {
      const minutes = Number((job.match(/^ {4}timeout-minutes: (\d+)$/m) || [])[1]);
      ok(minutes > 0, `the ${name} job in ${file} has a timeout-minutes  (${minutes || 'none'})`);
    }
  }
  // The check itself: a job without one is caught, and one with it is not.
  const sample = 'jobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n  b:\n    runs-on: x\n    steps:\n      - run: y\n        timeout-minutes: 3\n';
  eq(jobsOf(sample).map(([name, job]) => [name, /^ {4}timeout-minutes: (\d+)$/m.test(job)]), [['a', true], ['b', false]],
     'a step\'s timeout-minutes is not taken for its job\'s');
}

// ------------------------------------------------------------------ version
// One number for the whole project, written in two places because no file is
// readable from both a browser module graph and a Python interpreter. Two
// readers for one value is the shape of nearly every bug this suite has
// caught, so the pair is pinned here: every other place the number appears
// -- pyproject.toml, the tools' --version, the release workflow, the About
// box -- reads one of the two rather than restating it, and this section
// fails the moment that stops being true.
{
  ok(/^\d+\.\d+\.\d+$/.test(VERSION), `js/version.js VERSION is a semver (${VERSION})`);

  const pyInit = readFileSync(join(root, 'python/dcviz/__init__.py'), 'utf8');
  const pyVersion = (pyInit.match(/^__version__ = "([^"]+)"$/m) || [])[1];
  eq(pyVersion, VERSION, 'python/dcviz/__init__.py agrees with js/version.js');

  // The newest heading in the changelog is this version: a release with no
  // entry is a release nobody can read the diff of.
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  const headings = [...changelog.matchAll(/^## (\d+\.\d+\.\d+)/gm)].map((m) => m[1]);
  eq(headings[0], VERSION, 'CHANGELOG.md leads with this version');
  eq(headings.length, new Set(headings).size, 'and lists each version once');

  // pyproject reads __version__ rather than carrying a third copy. Assert the
  // indirection itself, because a literal there would pass every other check
  // in this section and still ship the wrong number on PyPI.
  const pyproject = readFileSync(join(root, 'pyproject.toml'), 'utf8');
  ok(/^\s*dynamic = \["version"\]$/m.test(pyproject), 'pyproject takes its version dynamically');
  ok(/^path = "python\/dcviz\/__init__\.py"$/m.test(pyproject), 'and reads it from the package');
  ok(!new RegExp(`^version = "${VERSION.replace(/\./g, '\\\\.')}"`, 'm').test(pyproject),
     'and states no copy of its own');

  // The README is the front page and the PyPI description both, so it does
  // state the number in prose -- which makes it the one copy a tool cannot
  // derive. Pin it here rather than letting the front page advertise the
  // version before last.
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  eq((readme.match(/^Current version \*\*(\d+\.\d+\.\d+)\*\*/m) || [])[1], VERSION,
     'README.md states this version');

  // The release workflow reads __version__ out of the same file this section
  // does, with its own regex, in a place nothing else exercises until the
  // one moment it matters. Two readers for one value again -- so run the
  // workflow's reader here and require it to agree.
  const release = readFileSync(join(root, '.github/workflows/release.yml'), 'utf8');
  const reader = (release.match(/re\.search\(r'([^']+)', pathlib/) || [])[1];
  ok(reader, 'release.yml reads the version with a regex this test can find');
  eq((pyInit.match(new RegExp(reader.replace(/\\"/g, '"'))) || [])[1], VERSION,
     "and that regex still finds it  (it runs at release time, where a miss is expensive)");

  // The button has to stay a button. An input here is a thing to get wrong
  // at the one moment nobody wants a puzzle.
  ok(/^  workflow_dispatch:$/m.test(release), 'release.yml is dispatchable with no inputs');
  ok(!/^\s+inputs:$/m.test(release), 'and asks for nothing when you click it');

  // Badges. A badge is a claim on the front page that nothing else checks,
  // which makes it the exact shape this section exists for: the version one
  // is served by PyPI and self-corrects, but the rest are typed, so they are
  // pinned to what they claim about.
  // One parse, reused: alt text -> the href the image sits behind.
  const badges = new Map([...readme.matchAll(/^\[!\[([^\]]+)\]\((https:\/\/[^)]+)\)\]\(([^)]+)\)$/gm)]
    .map((m) => [m[1], { img: m[2], href: m[3] }]));
  const badge = (alt) => (badges.get(alt) || {}).img || '';

  // "python 3.9+" has to be the floor pyproject actually claims, and the
  // classifiers PyPI filters on have to start at the same number. A badge
  // saying 3.9 over a package that needs 3.11 sends people to an install
  // error.
  const floor = (pyproject.match(/^requires-python = ">=(\d+\.\d+)"$/m) || [])[1];
  eq(badge('Python'), `https://img.shields.io/badge/python-${floor}%2B-blue.svg`,
     `the python badge states requires-python  (${floor}+)`);
  ok(pyproject.includes(`"Programming Language :: Python :: ${floor}",`),
     `and ${floor} is among the classifiers PyPI filters on`);

  // The dependency badge is the project's headline property. CI proves it on
  // an installed wheel; this proves the claim is still one pyproject makes.
  ok(/^dependencies = \[\]$/m.test(pyproject), 'the "dependencies: none" badge is true of pyproject');
  ok(badge('dependencies').includes('dependencies-none'), 'and is the badge shown');

  // The licence badge, the LICENSE file and pyproject are three statements of
  // one fact, and the PyPI page renders the middle one.
  ok(badge('License: GPL-3.0-or-later').includes('GPL--3.0--or--later'),
     'the licence badge says GPL-3.0-or-later');
  ok(/^license = "GPL-3\.0-or-later"$/m.test(pyproject), 'and pyproject agrees');

  // The tests badge has to point at the workflow that exists, under the name
  // that workflow reports itself by, or it renders "no status" forever.
  ok(badge('tests').includes('/actions/workflows/tests.yml/badge.svg'), 'the tests badge names tests.yml');
  ok(readFileSync(join(root, '.github/workflows/tests.yml'), 'utf8').includes('\nname: tests\n'),
     'and that workflow is the one called "tests"');

  // Every badge points somewhere a PyPI reader can follow. README is the
  // package's long description, where a relative href is a dead link.
  eq(badges.size, 6, 'all six badges parse');
  ok([...badges.values()].every((b) => b.href.startsWith('https://')),
     'and every badge links absolutely');

  // The About box is written from js/version.js, not typed into index.html.
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  ok(/<span id="version"/.test(html), 'index.html has a slot for the version');
  ok(!html.includes(VERSION), 'and no hard-coded copy of the number');

  // dccompact is Node, and runs wherever this suite does.
  {
    const run = spawnSync(process.execPath, [join(root, 'tools', 'dccompact'), '--version'], { encoding: 'utf8' });
    eq(run.status, 0, 'tools/dccompact --version exits 0');
    eq((run.stdout || '').split('\n')[0], `dccompact ${VERSION}`, 'tools/dccompact reports the project version');
    ok((run.stdout || '').includes('License: GPL-3.0-or-later'), 'tools/dccompact --version states the licence');
    ok((run.stdout || '').includes('Copyright (C) 2026 Martin J. Gallagher'), 'tools/dccompact --version names the copyright holder');
    const pyproject = readFileSync(join(root, 'pyproject.toml'), 'utf8');
    ok(/^dccompact = "dcviz\.dccompact:main"$/m.test(pyproject), 'pyproject installs dccompact');
  }
  // So is dcplan (DV-025).
  {
    const run = spawnSync(process.execPath, [join(root, 'tools', 'dcplan'), '--version'], { encoding: 'utf8' });
    eq(run.status, 0, 'tools/dcplan --version exits 0');
    eq((run.stdout || '').split('\n')[0], `dcplan ${VERSION}`, 'tools/dcplan reports the project version');
    ok((run.stdout || '').includes('License: GPL-3.0-or-later') && (run.stdout || '').includes('Copyright (C) 2026 Martin J. Gallagher'), 'tools/dcplan --version states the licence and the copyright holder');
    ok(/^dcplan = "dcviz\.dcplan:main"$/m.test(readFileSync(join(root, 'pyproject.toml'), 'utf8')), 'pyproject installs dcplan');
    ok(readFileSync(join(root, 'docs/releasing.md'), 'utf8').includes('`dcplan --version`'), 'docs/releasing.md lists dcplan --version');
  }

  if (python.error) {
    skip('version: the tools', 'no python3');
  } else {
    // What `--version` prints, through the shims a checkout actually runs.
    // GNU convention puts the *package* version in that line, which is why
    // dcadd's own 1.0 and dcimport's 1.2 are gone: two components of one
    // tree reporting two numbers told a bug reporter nothing.
    for (const tool of ['dcadd', 'dcimport', 'dcfabric']) {
      const run = spawnSync(join(root, 'tools', tool), ['--version'], { encoding: 'utf8' });
      eq(run.status, 0, `tools/${tool} --version exits 0`);
      eq((run.stdout || '').split('\n')[0],
         `${tool} ${VERSION}`,
         `tools/${tool} reports the project version`);
      ok((run.stdout || '').includes('License: GPL-3.0-or-later'),
         `tools/${tool} --version states the licence`);
      ok((run.stdout || '').includes('Copyright (C) 2026 Martin J. Gallagher'),
         `tools/${tool} --version names the copyright holder`);
    }

    // dccompact installed with pip is a Python command that runs the Node
    // one; its --version needs no Node, and its work is the Node tool's.
    const env0 = { ...process.env, PYTHONPATH: join(root, 'python'), PYTHONDONTWRITEBYTECODE: '1' };
    const wrapped = spawnSync('python3', ['-m', 'dcviz.dccompact', '--version'], { encoding: 'utf8', env: env0 });
    eq((wrapped.stdout || '').split('\n')[0], `dccompact ${VERSION}`, 'the pip dccompact reports the project version');
    const viaPython = spawnSync('python3', ['-m', 'dcviz.dccompact', '-q', join(root, 'examples/fabric/fabric.dc')],
      { encoding: 'utf8', env: { ...env0, PATH: `${dirname(process.execPath)}:${process.env.PATH || ''}` } });
    eq(viaPython.status, 0, 'and compacts with the Node it finds on PATH');
    eq(viaPython.stdout, compactLayout(readFileSync(join(root, 'examples/fabric/fabric.dc'), 'utf8')).text,
       'writing what the Node tool writes');
    // An empty PATH, so no node; python3 itself by its full path.
    const python3 = spawnSync('python3', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' }).stdout.trim();
    const noNode = spawnSync(python3, ['-m', 'dcviz.dccompact', join(root, 'examples/fabric/fabric.dc')],
      { encoding: 'utf8', env: { ...env0, PATH: '/nonexistent' } });
    ok(noNode.status === 1 && /needs Node\.js/.test(noNode.stderr), 'and with no Node, says what it needs and exits 1');
    // And dcplan, the same way (DV-025).
    const planVer = spawnSync('python3', ['-m', 'dcviz.dcplan', '--version'], { encoding: 'utf8', env: env0 });
    eq((planVer.stdout || '').split('\n')[0], `dcplan ${VERSION}`, 'the pip dcplan reports the project version');
    const planned = spawnSync('python3', ['-m', 'dcviz.dcplan', '-q', '-f', 'dxf', '--date', '2026-12-03', join(root, 'examples/tiles.dc')],
      { encoding: 'utf8', env: { ...env0, PATH: `${dirname(process.execPath)}:${process.env.PATH || ''}` } });
    eq([planned.status, planned.stdout], [0, toDXF(floorPlan(parseLayout(readFileSync(join(root, 'examples/tiles.dc'), 'utf8')), { date: '2026-12-03', file: 'tiles.dc' }))],
       'and draws what the Node tool draws');
    const planNoNode = spawnSync(python3, ['-m', 'dcviz.dcplan', '-f', 'dxf', join(root, 'examples/tiles.dc')], { encoding: 'utf8', env: { ...env0, PATH: '/nonexistent' } });
    ok(planNoNode.status === 1 && /needs Node\.js/.test(planNoNode.stderr), 'and with no Node, says what it needs and exits 1');

    // The dcviz CLI only exists once something is installed, so it is run out
    // of the source tree the way the wheel will import it.
    const env = { ...process.env, PYTHONPATH: join(root, 'python') };
    const cli = (...args) => spawnSync('python3', ['-m', 'dcviz', ...args],
                                       { encoding: 'utf8', env });
    const ver = cli('--version');
    eq(ver.status, 0, 'python3 -m dcviz --version exits 0');
    eq((ver.stdout || '').split('\n')[0], `dcviz ${VERSION}`,
       'dcviz reports the project version');
    ok((ver.stdout || '').includes('License: GPL-3.0-or-later'),
       'dcviz --version states the licence');
    ok((ver.stdout || '').includes('Copyright (C) 2026 Martin J. Gallagher'),
       'dcviz --version names the copyright holder');

    // `dcviz path` is how serve.py finds the viewer. From a checkout that is
    // the repository root; from a wheel it is dcviz/static/. Getting this
    // wrong ships a package that installs and then serves nothing, which no
    // other test in this repo would notice.
    const where = cli('path');
    eq(where.status, 0, 'dcviz path exits 0');
    eq((where.stdout || '').trim(), root, 'and finds the viewer at the repository root');

    // A bare `dcviz` is a usage error, not a crash and not a silent success.
    eq(cli().status, 2, 'dcviz with no subcommand exits 2');
  }
}

// ------------------------------------------- the load generator's areas, as loadgen.js has them
// These lived in app.js, where only the browser suite reached them. A wrong
// answer here makes run files that look valid: two areas loading one host,
// a target reaching into another area, two runs on one port.
{
  const m = parseLayout([
    'dc D', '  row A', '    rack r[1..2] u=10', '      node h[1..3] role=server name={rack}{id}',
    '      node t role=tor +switch name={rack}tor', '  row S', '    rack SP u=4', '      node spine role=spine +switch',
    'net nic gbps=100', 'net up gbps=400', 'link nic scope=rack role=server role=tor', 'link up role=tor role=spine',
  ].join('\n'));
  const h = (name) => m.all.find((el) => el.name === name);
  const hostsIn = (filter) => {
    if (filter === 'BROKEN') return { hosts: [], set: new Set(), why: 'it does not parse' };
    const text = (filter || '').trim();
    const hosts = hostsFor(m, text ? compileQuery(text, {}) : null).hosts;
    return { hosts, set: new Set(hosts), why: '' };
  };

  eq(areaTags([{ name: 'A' }, { name: '' }, { name: 'web tier!' }, { name: 'A' }, { name: '' }]), ['A', 'B', 'web_tier', 'A-2', 'E'],
     'an area’s tag: its name as a file takes it, a letter with none, and never one twice');

  // No host in two areas, unless sharing is on.
  const apart = scopeOf([{ name: 'A', hosts: 'in:r1' }, { name: 'B', hosts: 'in:r2' }], hostsIn, false);
  eq(apart.why, '', 'two areas on hosts of their own run');
  eq([apart.sets[0].size, apart.sets[1].size, apart.shared], [3, 3, 0], 'each its own three hosts, none shared');
  const overlap = scopeOf([{ name: 'A', hosts: 'in:r1' }, { name: 'B', hosts: '' }], hostsIn, false);
  eq(overlap.why, 'areas A and B share hosts (r1h1 is in both): give each area hosts of its own, or let areas share hosts'
     + ' -- B has no hosts filter, so takes every host', 'a host in two areas is refused, naming it, and the area that takes every host');
  const both = scopeOf([{ name: 'A', hosts: '' }, { name: 'B', hosts: '' }], hostsIn, false);
  ok(/-- A and B have no hosts filter, so take every host$/.test(both.why), 'and both, when neither has a filter');
  const shared = scopeOf([{ name: 'A', hosts: 'in:r1' }, { name: 'B', hosts: '' }, { name: 'C', hosts: 'in:r1' }], hostsIn, true);
  eq([shared.why, shared.share, shared.shared], ['', true, 3], 'sharing on: allowed, and each shared host counted once however many areas take it');
  ok(/^area B: its hosts filter does not read: it does not parse$/.test(
    scopeOf([{ name: 'A', hosts: 'in:r1' }, { name: 'B', hosts: 'BROKEN' }], hostsIn, false).why), 'a filter that does not read is said, by area');

  // A target only inside its own area -- and, apart, in no other.
  const [r1h1, r2h1, r1tor] = [h('r1h1'), h('r2h1'), h('r1tor')];
  ok(areaTarget(null, 0, [r2h1, r1h1]) === r2h1, 'one load: the first pick');
  ok(areaTarget(null, 0, []) === null, 'and none with nothing picked');
  ok(areaTarget(apart, 0, [r2h1, r1h1]) === r1h1, 'area A’s target is the first pick inside A');
  ok(areaTarget(apart, 1, [r2h1, r1h1]) === r2h1, 'and B’s inside B');
  ok(areaTarget(apart, 0, [r2h1]) === null, 'an area with no pick of its own has no target, rather than one in another area');
  const rack1 = m.all.find((el) => el.kind === 'rack' && el.id === 'r1');
  const rack2 = m.all.find((el) => el.kind === 'rack' && el.id === 'r2');
  const spread = scopeOf([{ name: 'A', hosts: 'in:r1' }, { name: 'B', hosts: 'r1h1|in:r2' }], hostsIn, true);
  ok(areaTarget(spread, 1, [rack1]) === rack1, 'sharing hosts, a rack that reaches into the area will do');
  ok(areaTarget(apart, 0, [rack2, rack1]) === rack1, 'apart, a rack inside the area');
  ok(areaTarget({ ...spread, share: false }, 0, [rack1]) === null, 'and not one that is also in another area');
  ok(r1tor && areaTarget(apart, 0, [r1tor]) === null, 'a switch is not inside an area of hosts');

  // Several areas' runs as one.
  const runA = { tag: 'A', flows: 6, hosts: 4, senders: 3, offered: 60, noCapacity: 0, noReading: 0, why: '', made: [1, 2], pattern: 'all' };
  const runB = { tag: 'B', flows: 0, hosts: 3, senders: 0, offered: 0, noCapacity: 1, noReading: 2, untagged: true, why: 'nothing to send', made: [], pattern: 'ring' };
  const merged = mergeRuns([runA, runB], 1);
  eq([merged.flows, merged.hosts, merged.senders, merged.offered, merged.noCapacity, merged.noReading, merged.untagged, merged.why, merged.made, merged.pattern],
     [6, 7, 3, 60, 1, 2, true, '', [1, 2], 'ring'], 'areas’ runs add up, with the one shown’s settings');
  ok(merged.areas.length === 2 && merged.areas[0] === runA && merged.areas[1] === runB, 'each run kept under areas');
  eq(mergeRuns([{ ...runA, flows: 0, why: 'no hosts' }, runB], 0).why, 'A: no hosts · B: nothing to send', 'nothing to send anywhere: each area says why');
  eq(mergeRuns([runA], 5).tag, 'A', 'an index past the end shows the first');

  // Each area a run of its own; on shared hosts, ports a hundred apart.
  const gen = generateFlows(m, { pattern: 'all', value: 10, unit: 'Gb/s' });
  const rate = { toGbps: 1, unit: 'Gb/s', sized: null };
  const inRack = (r) => gen.flows.filter((f) => f.src.name.startsWith(r) && f.dst.name.startsWith(r));
  const areaRun = { areas: [{ tag: 'A', flows: 6, made: inRack('r1'), rate }, { tag: 'B', flows: 6, made: inRack('r2'), rate }, { tag: 'C', flows: 0, made: [], rate }] };
  const offsets = (shared) => {
    const seen = [];
    const got = runFilesOf('mx', areaRun, { shared, build: (one, made, port) => { seen.push([one.tag, port]); return buildMx(made, { area: one.tag, portOffset: port }); } });
    return { seen, got };
  };
  const sharing = offsets(3);
  eq(sharing.seen, [['A', 0], ['B', AREA_PORT_STEP]], 'on shared hosts each area’s run is AREA_PORT_STEP ports past the one before');
  eq(AREA_PORT_STEP, 100, 'which is a hundred');
  ok(/port=5400/.test(sharing.got.built.files.find((f) => f.name === 'matrix-B.csv').text), 'and B’s matrix listens there');
  ok(/The areas share 3 hosts/.test(sharing.got.built.notes.join('\n')), 'and the notes say they share');
  eq(offsets(0).seen, [['A', 0], ['B', 0]], 'apart, every area on the tool’s own ports');
  const third = { areas: [areaRun.areas[2], areaRun.areas[2], areaRun.areas[0], areaRun.areas[1]] };
  const later = [];
  runFilesOf('mx', third, { shared: 1, build: (one, made, port) => { later.push(port); return buildMx(made, { area: one.tag, portOffset: port }); } });
  eq(later, [200, 300], 'the step goes by the area’s place, even past areas with nothing to send');
  eq(runFilesOf('mx', { areas: [areaRun.areas[2], areaRun.areas[2]] }, { build: () => null }).why, 'no area has anything to send', 'no area with flows: why');
  const one = runFilesOf('mx', { areas: [areaRun.areas[0], areaRun.areas[2]] }, { build: (a, made) => ({ only: a.tag, n: made.pairs.length }) });
  eq(one.built.only, 'A', 'one area with flows: its files alone, not merged');
  const dupe = parseLayout('dc D\n  rack r1 u=4\n    node s1 at=1 role=server\n  rack r2 u=4\n    node s1 at=1 role=server\n'
    + 'net nic gbps=10\nlink nic name=s1 name=s1\n');
  const [a1, a2] = dupe.all.filter((el) => el.name === 's1');
  const twin = [{ id: 1, src: a1, dst: a2, value: 1 }];
  ok(/^area A: two hosts are both called s1/.test(runFilesOf('mx', { areas: [{ tag: 'A', flows: 1, made: twin, rate }, areaRun.areas[1]] }, { build: () => ({}) }).why),
     'a tool refusing one area’s hosts names the area');
  const single = runFilesOf('iperf', { made: inRack('r1'), rate }, { build: (run, made, port) => ({ port, n: made.pairs.length }) });
  eq([single.built.port, single.dropped], [0, 0], 'one load: its files, on the tool’s ports');
  const out = (el) => el === h('r1h1');
  eq(runFilesOf('iperf', { made: inRack('r1'), rate }, { out, build: () => ({}) }).dropped, 4, 'flows to and from a host taken out are dropped, and counted');

  // The summary and setup a run file carries.
  eq(runSummary({ tag: 'B', pattern: 'random', value: 40, unit: 'Gb/s', per: 'host' }, { peers: 1, hosts: 'in:r2' }),
     'area B: the random pattern to 1 peer, 40 Gb/s from each host, hosts in:r2', 'what an area’s run says it is');
  eq(runSummary({ pattern: 'all', from: 'x', value: 80, per: 'peer' }, { peers: 3, hosts: '' }),
     'the all pattern, 80% of a metric to each peer', 'and a load read off a metric');
  const setup = runSetup({
    tool: 'mx', summary: 's', mtu: 9000, made: new Date('2026-11-04T10:00:00.123Z'), viewer: 'v', layoutName: '',
    seconds: 60, connections: 2, cores: 0, bind: 'eth1', out: ['D/b', 'D/a'], outCables: ['up:z-y', 'nic:a-b'],
  });
  eq(setup, {
    made: '2026-11-04T10:00:00Z', viewer: 'v', tool: 'mx', layout: '(the editor)', load: 's', area: '', seconds: 60, connections: 2,
    cores: '', mtu: 9000, bind: 'eth1', out: 'D/a D/b', out_cables: 'nic:a-b up:z-y',
  }, 'the run’s setup: to the second, what was taken out sorted, the editor when the layout has no name');

  // The model's pairs for a load: one area's, and none to anything taken out.
  const view = { flows: gen.flows.map((f) => ({ ...f, area: f.src.name.startsWith('r1') ? 'A' : 'B' })), toGbps: 1 };
  eq(livePairs(view).size, 30, 'every pair of the load');
  eq(livePairs(view, 'A').size, 15, 'or one area’s');
  eq(livePairs(view, '', out).size, 20, 'none to or from a host taken out');
}

// ------------------------------------------- measured against the model, as loadgen.js has it
{
  const m = parseLayout([
    'dc D', '  row A', '    rack r[1..2] u=10', '      node h[1..3] role=server name={rack}{id}',
    '      node t role=tor +switch name={rack}tor', '  row S', '    rack SP u=4', '      node spine role=spine +switch',
    'net nic gbps=25', 'net up gbps=100', 'link nic scope=rack role=server role=tor', 'link up role=tor role=spine',
  ].join('\n'));
  const load = (text, name) => {
    const into = new Map();
    parseResults(text, into, [], name);
    return [...into.values()].map((raw) => bindOverlay(raw, m));
  };
  const expected = load('!test model_gbps unit=Gb/s\nmodel_gbps\tr1h1\t10\tpeer=r1h2\nmodel_gbps\tr1h2\t10\tpeer=r1h1\n', 'expected.tsv');
  const measured = load('!test mx_egress_gbps unit=Gb/s\nmx_egress_gbps\tr1h1\t10\tpeer=r1h2\nmx_egress_gbps\tr1h2\t4\tpeer=r1h1\n'
    + '!test mx_agent_cpu unit=%\nmx_agent_cpu\tr1h2\t97\nmx_agent_cpu\tr1h1\t20\n', 'run.tsv');
  const overlays = [...expected, ...measured];
  const egress = measured.find((o) => o.name === 'mx_egress_gbps');
  ok(overlayNamed(overlays, 'model_gbps', 'expected.tsv') === expected[0], 'a metric found by name and file');
  eq(overlayNamed(overlays, 'model_gbps', 'run.tsv'), null, 'and not from another file');
  const pairs = filePairs(expected[0], overlays, m);
  eq([...pairs.values()].map((p) => [p.src.name, p.dst.name, p.gbps]), [['r1h1', 'r1h2', 10], ['r1h2', 'r1h1', 10]], 'expected.tsv as the model’s pairs');
  const ctx = {
    model: m, overlays, mtu: 1500, traffic: { split: 'even', connections: 1, seed: 1, contention: true, key: '' },
    underLoad: false, isOut: null, downKey: '', takenOut: () => ({ els: new Set(), links: [] }),
  };
  const cmp = compareNow(egress, expected[0], null, 15, ctx);
  eq(cmp.modelName, 'expected.tsv', 'set against the file');
  eq([cmp.result.counts.ok, cmp.result.counts.short], [1, 1], 'one flow as modeled, one short of it');
  ok(cmp.ceiling.length === 1 && /every one of the 1 host that fell short had its agent at 90% of a core or more \(mx_agent_cpu: r1h2\)/.test(cmp.ceiling[0]),
     `the agent pegged on the host that fell short is said  (${cmp.ceiling[0]})`);
  eq(agentCeiling(cmp.result, egress, expected), [], 'no agent_cpu loaded: no caveat');
  eq(AGENT_PEGGED, 90, 'pegged at 90% of a core');

  // A prober's round trip.
  const rtt = load('!test rtt_p50 unit=us\nrtt_p50\tr1h1\t30\tpeer=r2h1\n', 'mesh.tsv')[0];
  ok(isRoundTrip(rtt) && !isRoundTrip(egress), 'a round trip is a latency per pair named for one');
  const trips = compareNow(rtt, null, null, 15, { ...ctx, overlays: [rtt] });
  eq([trips.kind, trips.modelName, trips.result.flows.length], ['latency', 'the layout', 1], 'set against the layout alone, with no model loaded');
  const pair = new Map([['k', { src: m.all.find((el) => el.name === 'r1h1'), dst: m.all.find((el) => el.name === 'r2h1') }]]);
  const fabric = roundTrips(pair, null, ctx).get('k');
  ok(fabric && fabric.idle > 0 && fabric.loaded === null, `the fabric’s own round trip, idle  (${fabric && fabric.idle})`);
  eq(PROBE_BYTES, 64, 'for a 64-byte probe');
  eq(loadOf(null), null, 'no load, nothing to queue behind');
  eq(loadOf({ loads: 'L', toGbps: 1, packets: { bytes: 9 } }), { loads: 'L', toGbps: 1, packetBytes: 9 }, 'a load as pathLatency takes it');
}

// ------------------------------------------- what a comparison says, as loadgen.js words it
// The sentences the Compare panel shows, from comparisons built by hand. The
// latency= suggestion is the one figure the viewer tells the owner to write
// back into the model, so it is pinned to the digit.
{
  const hosts = (...verdicts) => verdicts.map((verdict) => ({ verdict }));
  const counts = (ok, short = 0, over = 0, missing = 0, unplanned = 0) => ({ ok, short, over, missing, unplanned });
  const rate = (unit, result, ceiling) => ({ kind: 'rate', unit, result, ceiling });

  eq(compareSummary(rate('Gb/s', {
    totals: { measured: 7.5, model: 10 }, flows: [{}, {}], tolerance: 15, counts: counts(1, 1),
    hosts: hosts('ok', 'short', 'over', 'silent', 'gone'),
  }, ['every host that fell short had its agent pegged'])), [
    '7.5Gb/s measured, of the 10Gb/s the model expects on the same flows: 75%',
    '2 flows, within 15%: 1 as modeled, 1 short of it',
    '5 hosts: 1 as modeled, 1 short, 1 over, 1 with nothing measured',
    'every host that fell short had its agent pegged',
  ], 'Gb/s per flow: the share, the flows, the hosts (silent ones said, unknown verdicts not counted) and the ceiling');

  eq(compareSummary(rate('pps', {
    totals: { measured: 1e6, model: 4e6 }, flows: [], tolerance: 10, counts: counts(3, 2, 1, 4, 5),
    hosts: hosts('short', 'short', 'over'),
  })), [
    '1 Mpps measured, of the 4 Mpps the model expects on the same hosts: 25%',
    '0 flows, within 10%: 3 as modeled, 2 short of it, 1 beat it, 4 not measured, 5 not in the model',
    '3 hosts: 0 as modeled, 2 short, 1 over',
  ], 'pps per host: every kind of flow counted, and no silent hosts said');

  eq(compareSummary(rate('pps', {
    totals: { measured: 12000, model: 0 }, flows: [], tolerance: 15, hosts: Array.from({ length: 1200 }, () => ({ verdict: 'ok' })),
  })), ['1,200 hosts: 1200 as modeled, 0 short, 0 over'], 'nothing modeled and no counts: the hosts alone');

  const trip = (result, extra = {}) => ({ kind: 'latency', measured: { name: 'rtt_p50' }, under: false, mtu: null, result, ...extra });
  const busy = trip({
    totals: { measured: 30e-6, model: 4e-6 }, common: 26e-6, counts: counts(1, 2, 3, 4, 5), flows: Array.from({ length: 1200 }, () => ({})), tolerance: 15,
  }, { under: true, mtu: { mtu: 9000, small: [] } });
  eq(roundTripSummary(busy), [
    'rtt_p50: 30 µs for the middle pair; the fabric accounts for 4 µs with the load’s queues, and 26 µs is common to every pair -- the hosts’ stacks and the prober',
    'to put that in the model: latency=6.5us on the servers (a round trip crosses both ends’ stacks twice)',
    '1,200 pairs, within 15%: 1 as expected, 2 slower, 3 faster, 4 not measured, 5 not in the model',
    'every path carries the fabric’s 9000-byte MTU',
  ], 'a round trip under load: the common part a quarter per stack crossing, every count, and no path small');
  eq(compareSummary(busy), roundTripSummary(busy), 'compareSummary hands a round trip to roundTripSummary');

  const idle = (small) => trip({
    totals: { measured: 5e-4, model: 2e-3 }, common: 0, counts: counts(2), flows: [{}, {}], tolerance: 20,
  }, small ? { mtu: { mtu: 1500, small } } : {});
  eq(roundTripSummary(idle(null)), [
    'rtt_p50: 500 µs for the middle pair; the fabric accounts for 2 ms, and 0 ns is common to every pair -- the hosts’ stacks and the prober',
    '2 pairs, within 20%: 2 as expected',
  ], 'nothing common: no latency= to suggest, and no MTU line without a path MTU');
  eq(roundTripSummary(idle(['k'])).at(-1), '1 pair with a path MTU under the fabric’s 1500', 'one pair under the fabric’s MTU');
  eq(roundTripSummary(idle(['k', 'l', 'm'])).at(-1), '3 pairs with a path MTU under the fabric’s 1500', 'several');
}

// ------------------------------------------- one batch's clashing file names, as keep.js numbers them
{
  const labels = (...names) => {
    const items = names.map((label) => ({ label }));
    return [uniqueLabels(items), items.map((i) => i.label)];
  };
  eq(labels('a.tsv', 'b.tsv'), [[], ['a.tsv', 'b.tsv']], 'no clash: nothing renamed');
  eq(labels('a.tsv', 'a.tsv', 'b.tsv'), [['a.tsv'], ['a.tsv', 'a.tsv (2)', 'b.tsv']], 'one clash: the second numbered from (2)');
  eq(labels('x', 'x', 'x'), [['x'], ['x', 'x (2)', 'x (3)']], 'three of one label: named once, numbered on');
}

// --------------------------------------------------------- ui formatters
// The numbers the viewer prints: load, packet rate, buffer size and latency.
// A wrong unit here gives a page that looks right, so each is pinned at its
// unit boundaries, and the tooltip builders with hand-made records.
{
  // formatLoad: a bit rate goes through formatGbps; anything else keeps its unit.
  const bits = { toGbps: 1, unit: 'Gb/s' };
  eq([formatLoad(bits, 0), formatLoad(bits, 0.5), formatLoad(bits, 1), formatLoad(bits, 400), formatLoad(bits, 1000), formatLoad(bits, 3200)],
     ['0Gb/s', '500Mb/s', '1Gb/s', '400Gb/s', '1Tb/s', '3.2Tb/s'], 'formatLoad: a bit rate at its M/G/T boundaries');
  eq(formatLoad({ toGbps: 1e-3, unit: 'Mb/s' }, 2500), '2.5Gb/s', 'formatLoad: Mb/s converted to Gb/s first');
  eq(formatLoad(bits, -40), '-40Gb/s', 'formatLoad: a negative bit rate');
  eq([formatLoad({ toGbps: null, unit: '%' }, 42), formatLoad({ toGbps: null, unit: '%' }, 4.5), formatLoad({ toGbps: null, unit: '%' }, 0.25)],
     ['42.00 %', '4.50 %', '0.250 %'], 'formatLoad: another unit, at formatNum’s three precisions');
  eq(formatLoad({ toGbps: null, unit: '' }, 150), '150', 'formatLoad: no unit, no trailing space');
  eq(formatLoad({ unit: 'ms' }, 7), '7.00 ms', 'formatLoad: toGbps missing reads as not a bit rate');
  eq(formatLoad({ toGbps: null, unit: 'x' }, NaN), '— x', 'formatLoad: a non-finite value prints a dash, not NaN');

  // formatPps: pps, Mpps, Gpps.
  eq([formatPps(0), formatPps(999), formatPps(12000), formatPps(999999)], ['0 pps', '999 pps', '12,000 pps', '999,999 pps'],
     'formatPps: below a million, whole packets with en-US grouping');
  eq([formatPps(1e6), formatPps(4.7e6), formatPps(999.9e6), formatPps(1e9), formatPps(8e9), formatPps(1.25e9)],
     ['1 Mpps', '4.7 Mpps', '999.9 Mpps', '1 Gpps', '8 Gpps', '1.3 Gpps'], 'formatPps: at and past 1e6 and 1e9');
  eq(formatPps(-5), '-5 pps', 'formatPps: a negative rate stays in pps');

  // formatBytes: B, KB, MB, GB.
  eq([formatBytes(0), formatBytes(1), formatBytes(999), formatBytes(1000), formatBytes(640000), formatBytes(999949)],
     ['0 B', '1 B', '999 B', '1 KB', '640 KB', '999.9 KB'], 'formatBytes: bytes and kilobytes');
  eq([formatBytes(1e6), formatBytes(1.2e6), formatBytes(123456789), formatBytes(1e9), formatBytes(32e9)],
     ['1 MB', '1.2 MB', '123.5 MB', '1 GB', '32 GB'], 'formatBytes: megabytes and gigabytes');
  eq(formatBytes(-5), '-5 B', 'formatBytes: a negative size stays in bytes');

  // formatTime: ns, µs, ms, negative times by their size.
  eq([formatTime(0), formatTime(1e-9), formatTime(940e-9), formatTime(999e-9)], ['0 ns', '1 ns', '940 ns', '999 ns'],
     'formatTime: nanoseconds');
  eq([formatTime(1e-6), formatTime(3.7e-6), formatTime(999e-6)], ['1 µs', '3.7 µs', '999 µs'], 'formatTime: microseconds');
  eq([formatTime(1e-3), formatTime(1.2e-3), formatTime(2.5)], ['1 ms', '1.2 ms', '2500 ms'], 'formatTime: milliseconds, never seconds');
  eq([formatTime(-2e-3), formatTime(-3.7e-6), formatTime(-940e-9)], ['-2 ms', '-3.7 µs', '-940 ns'],
     'formatTime: a negative time is scaled by its size');

  // switchColor: how full, and the contended colour when it holds flows back.
  eq(switchColor({ util: 0.5 }), loadColor(0.5), 'switchColor: half full');
  eq(switchColor({ util: 0.2, ppsUtil: 0.7 }), loadColor(0.7), 'switchColor: the fuller of bandwidth and packets');
  eq(switchColor({}), loadColor(0), 'switchColor: nothing known reads as empty');
  eq(switchColor({ util: 1.0005 }), loadColor(1), 'switchColor: rounding past full is still full, not over');
  eq(switchColor({ util: 1.2 }), LOAD_COLORS.over, 'switchColor: over capacity');
  eq(switchColor({ util: 0.1, held: 2 }), LOAD_COLORS.over, 'switchColor: holding flows back');
  eq(switchColor({ util: 0.1, packets: { held: 1 } }), LOAD_COLORS.over, 'switchColor: out of packets');
  ok(LOAD_COLORS.over !== loadColor(1), 'switchColor: the contended colour differs from full');

  // switchTip.
  const gview = { toGbps: 1, unit: 'Gb/s' };
  eq(switchTip({ capacity: 3200, through: 800, util: 0.25, declared: 0, held: 0, fullPorts: 0, ports: 32 }, gview),
     ['switching 800Gb/s of the 3.2T its ports carry (25%)'], 'switchTip: what its ports carry');
  eq(switchTip({ capacity: 0, through: 40, util: null, ports: 4 }, gview),
     ['switching 40Gb/s, its ports’ capacity unknown (no gbps=)'], 'switchTip: no gbps= anywhere');
  eq(switchTip({ capacity: 1600, through: 1600, util: 1, declared: 1600, portGbps: 3200, held: 3, fullPorts: 2, ports: 32 }, gview), [
    'switching 1.6Tb/s of the 1.6T it can forward (100%)',
    'full — holding back 3 flows itself',
    '2 of 32 ports full',
    'its ports add up to 3.2T: oversubscribed 2:1',
  ], 'switchTip: declared, full, oversubscribed');
  eq(switchTip({ capacity: 100, through: 10, util: 0.1, held: 1 }, gview)[1], 'full — holding back 1 flow itself', 'switchTip: one flow, singular');
  eq(switchTip({ capacity: 100, through: 10, util: 0.1, pps: 2e9, packets: { through: 1.5e9, offered: 2.5e9, held: 4 }, ppsUtil: 0.75 }, gview), [
    'switching 10Gb/s of the 100G its ports carry (10%)',
    'passing 1.5 Gpps of the 2 Gpps it can (75%), of 2.5 Gpps offered',
    'out of packets — holding back 4 flows itself',
  ], 'switchTip: its packet rate, held back');
  eq(switchTip({ capacity: 100, through: 10, util: 0.1, pps: 4.7e6 }, gview)[1],
     'can pass 4.7 Mpps: no load here knows its packets — give pps a packet size', 'switchTip: a pps= with no packet size');

  // A hand-built fabric: two hosts on one switch, one net.
  const node = (path, attrs = {}, tags = []) => ({
    name: path.split('/').pop(), path, attrs, links: [], tags: new Set(tags), tagsAll: new Set(tags),
  });
  const h1 = node('dc/r1/h1', { gbps: 50 });
  const h2 = node('dc/r1/h2', { pps: 2e6 });
  const tor = node('dc/r1/tor', {}, ['switch']);
  const l1 = { a: h1, b: tor, gbps: 100, net: 'data' };
  const l2 = { a: h2, b: tor, gbps: 100, net: 'data' };
  const lmgmt = { a: h1, b: tor, net: 'mgmt' };
  h1.links.push(l1, lmgmt);
  h2.links.push(l2);
  tor.links.push(l1, l2, lmgmt);
  const st = {
    model: { nets: new Map([['data', { name: 'data', label: 'Data' }], ['mgmt', { name: 'mgmt', traffic: false }]]), all: [h1, h2, tor] },
    traffic: {},
  };
  const loads = new Map([[l1, [40, 10]], [l2, [10, 40]]]);
  const v = { loads, toGbps: 1, unit: 'Gb/s', contention: null, model: null };

  // hostTip.
  eq(hostTip(st, h1, null), [], 'hostTip: no view, nothing');
  eq(hostTip(st, h1, { ...v, compare: new Map() }), [], 'hostTip: nothing for a comparison');
  eq(hostTip(st, h1, v), [
    'sending 40Gb/s · receiving 10Gb/s — 40% of its 100G',
    'its NICs: 80% of the 50G they can move each way',
  ], 'hostTip: a host, against its cable and its own gbps= (the traffic=false net left out)');
  eq(hostTip(st, tor, v), [
    'sending 50Gb/s · receiving 50Gb/s — 25% of its 200G',
    '  Data to r1/h1: out 10Gb/s · in 40Gb/s · 40%',
    '  Data to r1/h2: out 40Gb/s · in 10Gb/s · 40%',
  ], 'hostTip: a switch, cable by cable');
  eq(hostTip(st, h2, v), [
    'sending 10Gb/s · receiving 40Gb/s — 40% of its 100G',
    'can pass 2 Mpps each way: no load here knows its packets — give pps a packet size',
  ], 'hostTip: a pps= with no packet size');
  eq(hostTip(st, h1, { ...v, loads: new Map() }), ['no traffic on its cables'], 'hostTip: idle');
  const held = {
    offered: new Map([[l1, [60, 10]]]),
    full: new Map([[l1, [2, 0]]]),
    hosts: { full: new Map([[h1, { out: 2, in: 0 }]]) },
  };
  const flows = [
    { src: h1, dst: h2, value: 40, wanted: 60 },
    { src: h2, dst: h1, value: 10, wanted: 10 },
    { src: h1, dst: h2, value: 0, wanted: 0 },
  ];
  eq(hostTip(st, h1, { ...v, contention: held, model: { flows } }), [
    'sending 40Gb/s, of 60Gb/s offered · receiving 10Gb/s — 40% of its 100G',
    'its NICs: 80% of the 50G they can move each way — full, holding back 2 flows itself',
    '2 flows out, 1 in · 1 held back by a full cable',
  ], 'hostTip: shared out, with what it offered and its flows');

  // cableTip.
  const hit = { net: 'data', cables: [{ cable: { a: h1, b: tor, link: l1 } }] };
  eq(cableTip(st, hit, null, null), ['Data: r1/h1 ↔ r1/tor', '1 cable · 100G'], 'cableTip: no load, what it is');
  eq(cableTip(st, hit, v, null), [
    'Data: r1/h1 ↔ r1/tor', '1 cable · 100G',
    'r1/h1 → r1/tor: 40Gb/s', 'r1/tor → r1/h1: 10Gb/s',
    '40% full, the busier way',
  ], 'cableTip: its load each way');
  eq(cableTip(st, hit, { ...v, loads: new Map() }, null)[2], 'carrying nothing', 'cableTip: idle');
  eq(cableTip(st, hit, { ...v, loads: new Map([[l1, [130, 0]]]) }, null)[4],
     '130% full, the busier way — more offered than it can carry', 'cableTip: over');
  eq(cableTip(st, hit, { ...v, contention: held }, null).slice(2), [
    'r1/h1 → r1/tor: 40Gb/s, of 60Gb/s offered', 'r1/tor → r1/h1: 10Gb/s',
    'full — holding back 2 flows crossing it',
  ], 'cableTip: shared out, full');
  eq(cableTip(st, hit, { ...v, model: {} }, 'pending').at(-1), 'flows over it: …', 'cableTip: flows pending');
  eq(cableTip(st, hit, { ...v, model: { toGbps: 1 } }, { count: 7, flows: [
    { flow: { src: h1, dst: h2, value: 30, wanted: 45 }, amount: 30 },
    { flow: { src: h1, dst: h2, value: 10, wanted: 10, test: true }, amount: 10 },
  ] }).slice(5), [
    'flows over it: 7',
    '  r1/h1 → r1/h2  30Gb/s of 45Gb/s',
    '  r1/h1 → r1/h2  10Gb/s  (test flow)',
    '  … and 2 more',
  ], 'cableTip: the flows over it');
  const two = { net: 'data', cables: [{ cable: { a: h1, b: tor, link: l1 } }, { cable: { a: h2, b: tor, link: l2 } }] };
  eq(cableTip(st, two, v, null), [
    'Data: r1/tor ↔ r1/h1, r1/h2', '2 cables · 100G each, 200G in all',
    'out of r1/tor: 50Gb/s', 'into r1/tor: 50Gb/s',
    'the fullest is 40% full, the busier way',
  ], 'cableTip: one port’s cables, drawn as one');
  eq(cableTip(st, { net: 'mgmt', cables: [{ cable: { a: h1, b: tor, link: lmgmt } }] }, null, null),
     ['mgmt: r1/h1 ↔ r1/tor', '1 cable · no gbps='], 'cableTip: a net with no label, a cable with no gbps=');
}

// ------------------------------------------------- the editor's line (DV-036)
// What Edit layout highlights for the line its cursor is on: every element
// the line makes, in every place the lines above it put it, and what a
// #~detail or model line points at.
{
  const text = [
    'title Lines',                                   // 1
    'model fast u=2 +switch gbps=400',               // 2
    'model slow u=1',                                // 3
    'dc D',                                          // 4
    '  # a comment',                                 // 5
    '',                                              // 6
    '  row A..B',                                    // 7
    '    rack R[01..04] u=42',                       // 8
    '      node tor at=42 role=tor model=fast',      // 9
    '      node u[01..20] role=server',              // 10
    '      node gpu if={rack}=R02 u=4',              // 11
    '  row C',                                       // 12
    '    rack S1 u=42 model=slow',                   // 13
    '      node n1',                                 // 14
    '#~detail D/C/S1/n1 serial=SN1',                 // 15
    '#~cable data D/A/R01/u01 D/A/R01/tor',          // 16
    'net data gbps=25',                              // 17
    'link data role=server role=tor scope=rack',     // 18
    'model slow u=2',                                // 19: defined again, the later is used
  ].join('\n');
  const m = parseLayout(text);
  const paths = (from, to) => elementsOnLines(m, from, to).map((el) => el.path);
  eq(paths(4), ['D'], 'a plain element line: its one element');
  eq(paths(7), ['D/A', 'D/B'], 'a ranged row: both rows');
  eq(paths(8).length, 8, 'rack R[01..04] under row A..B: four racks in each row, eight');
  eq(paths(8).slice(0, 4), ['D/A/R01', 'D/A/R02', 'D/A/R03', 'D/A/R04'], 'in the order the layout makes them');
  eq(paths(10).length, 160, 'node u[01..20] under them: twenty in each of the eight racks');
  ok(paths(10).every((p) => /^D\/[AB]\/R0[1-4]\/u\d\d$/.test(p)), 'all of them nodes u01 to u20');
  eq(paths(11), ['D/A/R02/gpu', 'D/B/R02/gpu'], 'an if= line: only where it holds');
  for (const [line, what] of [[1, 'a title'], [5, 'a comment'], [6, 'a blank line'], [16, 'a #~cable'], [17, 'a net'], [18, 'a link']]) {
    eq(paths(line), [], `${what} line makes no element`);
  }
  eq(paths(15), ['D/C/S1/n1'], 'a #~detail line: the element at its path');
  eq(paths(2), [...m.all.filter((el) => el.kind === 'node' && el.id === 'tor').map((el) => el.path)],
     'a model line: every element whose own line says model= its name');
  eq(paths(2).length, 8, 'the eight tors');
  eq(paths(3), [], 'a model defined twice: the earlier line is not the one used');
  eq(paths(19), ['D/C/S1'], 'the later one is, for the rack whose own line names it, not the node in it');
  eq(paths(12, 14), ['D/C', 'D/C/S1', 'D/C/S1/n1'], 'a range of lines: what each of them makes');
  eq(paths(14, 12), paths(12, 14), 'either way round');
  eq(paths(13, 15), ['D/C/S1', 'D/C/S1/n1'], 'an element its own line and its #~detail both name, once');
  eq(paths(1, 19).length, m.all.length, 'every line: every element, once');
  eq(paths(99), [], 'past the end: nothing');
  eq(paths(0), [], 'line 0, the dc a layout without one is given: nothing');
  eq(elementsOnLines(parseLayout(''), 1), [], 'an empty layout: nothing');

  // Every element of every example is found under its own line, and every
  // line names only what it makes or points at.
  const examples = readdirSync(join(root, 'examples'), { recursive: true }).filter((f) => f.endsWith('.dc')).sort();
  for (const file of examples) {
    const src = readFileSync(join(root, 'examples', file), 'utf8');
    const model = parseLayout(src);
    // A Set per line, asked once: mega.dc's line 33 alone is 204,800
    // elements, and includes() on it for each of them was most of a run.
    const onLine = new Map();
    const lineSet = (line) => {
      if (!onLine.has(line)) onLine.set(line, new Set(elementsOnLines(model, line)));
      return onLine.get(line);
    };
    const lost = model.all.filter((el) => el.line && !lineSet(el.line).has(el));
    eq(lost.map((el) => el.path), [], `${file}: every element is found on its own line`);
    const modelLine = new Map([...model.models.values()].map((d) => [d.name.toLowerCase(), d.line]));
    const belongs = (el, line) => el.line === line
      || (model.details.elements.get(el) || {}).line === line
      || (el.attrs.model !== undefined && modelLine.get(String(el.attrs.model).toLowerCase()) === line);
    const n = src.split('\n').length;
    const strays = [];
    for (let line = 1; line <= n; line++) {
      for (const el of lineSet(line)) if (!belongs(el, line)) strays.push(`${line}:${el.path}`);
    }
    eq(strays, [], `${file}: and on no line that does not make it or point at it`);
  }
  const mega = parseLayout(readFileSync(join(root, 'examples/mega.dc'), 'utf8'));
  const t0 = performance.now();
  const servers = elementsOnLines(mega, 33);
  const first = performance.now() - t0;
  const t1 = performance.now();
  elementsOnLines(mega, 32);
  const again = performance.now() - t1;
  eq(servers.length, 204800, 'mega.dc line 33: 204,800 servers');
  ok(first < 1500 && again < 100, `the first lookup builds the index once, the next only looks up  (${first.toFixed(0)} ms, then ${again.toFixed(1)} ms)`);

  // Which lines a textarea's selection is on.
  const t = 'ab\ncd\nef';
  eq([lineAt(t, 0), lineAt(t, 2), lineAt(t, 3), lineAt(t, 8), lineAt(t, 99)], [1, 1, 2, 3, 3], 'lineAt: the line an offset is on');
  eq(selectedLines(t, 4, 4), { from: 2, to: 2 }, 'a cursor: its line');
  eq(selectedLines(t, 1, 7), { from: 1, to: 3 }, 'a selection over three lines: all three');
  eq(selectedLines(t, 7, 1), { from: 1, to: 3 }, 'made backwards: the same');
  eq(selectedLines(t, 3, 6), { from: 2, to: 2 }, 'a whole line with its newline, as a triple-click takes it: that line only');
  eq(selectedLines(t, 0, 3), { from: 1, to: 1 }, 'the first line with its newline: the first line');
  eq(selectedLines(t, 2, 3), { from: 1, to: 1 }, 'only the newline at the end of a line: that line');
  eq(selectedLines(t, 0, 8), { from: 1, to: 3 }, 'all of it: every line');

  // The renderer: what is drawn for them is each one's stand-in, once, and
  // worked out once per highlight and topology version.
  const small = parseLayout(text);
  layout(small.root);
  const lit = (els) => ({ els, set: new Set(els) });
  const state = { ...viewOf(small), lit: lit(elementsOnLines(small, 10)), activeOverlays: [] };
  const r = new Renderer({ getContext: () => null, clientWidth: 800, clientHeight: 600 }, state);
  let shapes = r.litShapes();
  eq([shapes.count, shapes.groups.length], [160, 8], 'open racks: every node drawn, grouped by its rack');
  ok(r.litShapes() === shapes, 'and not worked out again for the next frame');
  small.byKey.get('D/A/R01').collapsed = true;
  ok(r.litShapes() === shapes, 'a collapse without a new version is not seen');
  state.version++;
  shapes = r.litShapes();
  eq(shapes.count, 141, 'a new version: rack R01 closed, its twenty drawn as the rack itself');
  ok(shapes.groups.some((g) => g.items.length === 1 && g.items[0].path === 'D/A/R01'), 'which stands in for them');
  state.drawnEndpoint = (node) => drawnAs(node, (n) => !n.path.startsWith('D/A'));
  state.version++;
  eq(r.litShapes().count, 80, 'the filter hides row A: only row B\'s are drawn');
  state.drawnEndpoint = () => null;
  state.version++;
  eq(r.litShapes(), null, 'all of them hidden: nothing to draw');
  state.drawnEndpoint = (node) => drawnAs(node);
  state.lit = lit([]);
  eq(r.litShapes(), null, 'a line that makes nothing: nothing to draw');
  state.lit = null;
  eq(r.litShapes(), null, 'no highlight: nothing');

  // Drawn: one wash and one dashed outline over a band of the background,
  // culled by group and box, and a group that is a speck on the screen as
  // the one box round it.
  small.byKey.get('D/A/R01').collapsed = false;
  state.version++;
  state.lit = lit(elementsOnLines(small, 10));
  const strokes = [];
  let rects = 0;
  const sink = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : () => {}),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  sink.stroke = () => strokes.push([sink.strokeStyle, sink.lineDash || []]);
  sink.setLineDash = (d) => { sink.lineDash = d; };
  sink.fill = () => {};
  const RealPath = globalThis.Path2D;
  globalThis.Path2D = class { rect() { rects++; } moveTo() {} lineTo() {} };
  try {
    r.ctx = sink;
    r.stats = {};
    r.camera.scale = 4;
    r.view = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
    r.drawLit();
    eq(r.stats.lit, 160, 'close up: an outline round each of the 160 nodes');
    eq(rects, 320, 'each one a box in the wash and one in the outline');
    eq(strokes.map(([c]) => c), [THEME.bg, THEME.lit], 'the outline over a band of the background');
    ok(strokes[1][1].length === 2 && !strokes[0][1].length, 'dashed, over a solid band');
    r.camera.scale = 0.001;
    rects = 0;
    r.drawLit();
    eq(r.stats.lit, 8, 'far out: one box per rack, round its twenty');
    r.camera.scale = 4;
    const b = small.byKey.get('D/B/R04').box;
    r.view = { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
    r.drawLit();
    eq(r.stats.lit, 20, 'only what is in view: one rack\'s twenty');
  } finally {
    globalThis.Path2D = RealPath;
  }

  // The colour: apart from the selection, the picks, the hover, the
  // findings, and the filter's match, in both looks.
  for (const look of ['dark', 'light']) {
    setTheme(look);
    const others = [THEME.selected, THEME.picked, THEME.hover, THEME.hoverCable, THEME.match, ...Object.values(FINDING_COLORS)];
    ok(!others.includes(THEME.lit), `${look}: the highlight's colour is none of the selection's, the picks', the hover's or the findings'`);
    ok(/^rgba\(/.test(THEME.litFill) && THEME.litFill !== THEME.lit, `${look}: and its wash is see-through`);
  }
  setTheme('dark');
  const css = readFileSync(join(root, 'css/app.css'), 'utf8');
  ok(/--lit: #22d3ee/.test(css) && /--lit: #0e7490/.test(css), 'the tree marks its rows in the same colours as the floor plan, in both looks');

  // Export plan draws from the model, not from what is highlighted.
  const hallText = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
  const hall = parseLayout(hallText);
  const before = toSVG(floorPlan(hall, { date: '2026-12-04', file: 'tiles.dc' }));
  for (let line = 1; line <= hallText.split('\n').length; line++) elementsOnLines(hall, line);
  eq(toSVG(floorPlan(hall, { date: '2026-12-04', file: 'tiles.dc' })), before, 'Export plan: the same drawing after every line has been looked up');
}

// ------------------------------------------------------------------ the look (DV-044)
// The drawing-sheet look, in both themes, read from the stylesheet and the
// canvas's own colours: legible, nothing fetched, the overlays clear of the
// sheet, and what the reader points at apart from every reading.
{
  const css = readFileSync(join(root, 'css/app.css'), 'utf8');
  const tokensOf = (text, head) => {
    const at = text.indexOf(`${head} {`);
    ok(at >= 0, `${head} is in the stylesheet`);
    const body = text.slice(at, text.indexOf('\n}', at));
    return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  };
  const dark = tokensOf(css, ':root');
  const lightOwn = tokensOf(css, ':root[data-theme="light"]');
  const light = { ...dark, ...lightOwn };
  const colourTokens = Object.keys(dark).filter((k) => /^(#|rgba?\()/.test(dark[k]));
  eq(colourTokens.filter((k) => !(k in lightOwn)), [], 'every colour the dark look sets, the light look sets for itself');

  const rgbOf = (c) => {
    let m = /^#([0-9a-f]{3,8})$/i.exec(c.trim());
    if (m) {
      let b = m[1];
      if (b.length <= 4) b = [...b].map((x) => x + x).join('');
      return [0, 2, 4].map((k) => parseInt(b.slice(k, k + 2), 16)).concat(b.length === 8 ? parseInt(b.slice(6), 16) / 255 : 1);
    }
    m = /rgba?\(([^)]+)\)/.exec(c);
    const p = m[1].split(',').map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  };
  const onto = (c, under) => {
    const [r, g, b, a] = rgbOf(c);
    const u = rgbOf(under);
    return [r * a + u[0] * (1 - a), g * a + u[1] * (1 - a), b * a + u[2] * (1 - a)];
  };
  const luminance = ([r, g, b]) => {
    const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const lab = ([r, g, b]) => {
    const f = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    const [R, G, B] = [f(r), f(g), f(b)];
    const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const X = h((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
    const Y = h(0.2126 * R + 0.7152 * G + 0.0722 * B);
    const Z = h((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  };
  const apart = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
  eq(Math.round(contrast([255, 255, 255], [0, 0, 0]) * 100) / 100, 21, 'contrast: white on black is 21:1, as WCAG has it');
  eq(Math.round(contrast(rgbOf('#767676'), [255, 255, 255]) * 100) / 100, 4.54, 'and #767676 on white the familiar 4.54:1');

  // Panel text: AA, 4.5:1, on every surface it is set on, in both looks.
  const INKS = ['ink', 'ink-dim', 'ink-faint', 'head', 'accent-ink', 'ok-ink', 'warn-ink', 'bad-ink'];
  const SURFACES = ['bg', 'panel', 'panel-2', 'field', 'paper', 'hover', 'hover-2', 'sel', 'pop-bg'];
  const OWN = [['tag-ink', 'tag-bg'], ['tag-ink', 'tag-dim-bg'], ['warn-ink', 'warn-bg'], ['bad-ink', 'bad-bg'],
    ['mark-ink', 'mark'], ['on-ink', 'on'], ['accent-ink', 'pop-bg']];
  for (const [look, t] of [['dark', dark], ['light', light]]) {
    const pairs = [...INKS.flatMap((i) => SURFACES.map((s) => [i, s])), ...OWN];
    const low = pairs.map(([i, s]) => [i, s, contrast(onto(t[i], t[s]), rgbOf(t[s]))]).filter(([, , r]) => r < 4.5);
    eq(low.map(([i, s, r]) => `${i} on ${s} ${r.toFixed(2)}:1`), [], `${look}: every panel ink is 4.5:1 or more on every surface (${pairs.length} pairs)`);
  }

  // Nothing fetched: no font file, CDN or request the viewer did not make before.
  ok(!/@import|@font-face|url\(\s*['"]?(?:https?:)?\/\//i.test(css), 'app.css fetches nothing: no @import, no web font, no remote url()');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  ok(![...html.matchAll(/<(?:script|link|img|source|iframe)\b[^>]*\s(?:src|href|srcset)="(?:https?:)?\/\//gi)].length,
     'index.html loads no script, stylesheet or picture from another site');
  const scripts = readdirSync(join(root, 'js')).filter((f) => /\.m?js$/.test(f));
  const remote = scripts.filter((f) => /\bimport\s*\(?\s*['"](?:https?:)?\/\/|\bfetch\(\s*['"`](?:https?:)?\/\/|new\s+(?:WebSocket|EventSource)\(/
    .test(readFileSync(join(root, 'js', f), 'utf8')));
  eq(remote, [], `none of the ${scripts.length} scripts imports or fetches from another site`);

  // The fallback box index.html shows when the scripts did not start is
  // drawn in the dark look's own colours, as written in the stylesheet.
  const fallbacks = [...html.matchAll(/var\(--([\w-]+),\s*(#[0-9a-f]+)\)/gi)];
  ok(fallbacks.length >= 3, `index.html's fallback box names its colours as tokens (${fallbacks.length})`);
  eq(fallbacks.filter(([, k, v]) => dark[k] !== v).map(([, k, v]) => `${k} ${v} != ${dark[k]}`), [], 'each with the dark look\'s value as its fallback');

  // The canvas and the page are one sheet: its ground is --paper and its
  // ink the panels' ink, in each look; and the sheet is the project site's.
  const site = readFileSync(join(root, 'site/site.css'), 'utf8');
  const siteLight = tokensOf(site, ':root');
  const siteDarkAt = site.indexOf('@media (prefers-color-scheme: dark)');
  ok(siteDarkAt > 0, 'site.css has a dark sheet');
  const siteDark = { ...siteLight, ...tokensOf(site.slice(siteDarkAt), ':root') };
  const sameRgb = (a, b) => JSON.stringify(rgbOf(a).slice(0, 3)) === JSON.stringify(rgbOf(b).slice(0, 3));
  for (const [look, t, s] of [['dark', dark, siteDark], ['light', light, siteLight]]) {
    setTheme(look);
    eq([THEME.bg, THEME.ink, THEME.inkDim], [t.paper, t.ink, t['ink-dim']], `${look}: the canvas is drawn on --paper, in --ink and --ink-dim`);
    for (const [mine, theirs] of [['paper', 'paper'], ['ink', 'ink'], ['ink-dim', 'ink-2'], ['rule', 'rule'], ['mark', 'mark'], ['mark-ink', 'mark-ink'],
      ['grid-minor', 'grid-minor'], ['grid-major', 'grid-major']]) {
      eq(t[mine], s[theirs], `${look}: --${mine} is the project site's --${theirs}`);
    }
    // Its grid is the site's, a touch stronger for the major lines: the
    // canvas draws them one pixel wide, where the site's are a CSS pixel.
    ok(sameRgb(THEME.gridMinor, t['grid-minor']) && rgbOf(THEME.gridMinor)[3] === rgbOf(t['grid-minor'])[3], `${look}: the canvas's minor grid is --grid-minor`);
    ok(sameRgb(THEME.gridMajor, t['grid-major']) && Math.abs(rgbOf(THEME.gridMajor)[3] - rgbOf(t['grid-major'])[3]) <= 0.011,
       `${look}: and its major grid --grid-major, within a hundredth`);
  }

  // Every reading stays legible on the sheet. A ramp's two ends and every
  // verdict colour stand clear of the ground a box is drawn on -- the sheet,
  // a rack's body, an empty slot -- by their own colour or, where a ramp
  // ends close to the sheet itself, by the rule-coloured edge round every
  // box. The floor is 1.45:1 either way, which the gray ramp's black end on
  // a dark rack sets: a box in any of them is seen, though the darkest ends
  // are told from the sheet by their edge alone in dark.
  const FLOOR = 1.45;
  const VERDICTS = ['pass', 'warn', 'fail', 'crit', 'skip'];
  for (const look of ['dark', 'light']) {
    setTheme(look);
    const fills = [
      ...PALETTE_NAMES.flatMap((p) => [[`${p} low end`, ramp(p, 0)], [`${p} high end`, ramp(p, 1)]]),
      ...VERDICTS.map((v) => [v, categoricalColor(v)]),
    ];
    const lost = [];
    let worst = Infinity;
    for (const ground of ['bg', 'rackBody', 'leafFill']) {
      for (const [what, fill] of fills) {
        const g = rgbOf(THEME[ground]);
        const f = rgbOf(fill);
        const edge = onto(THEME.leafStroke, fill);
        const clear = Math.max(contrast(f, g), Math.min(contrast(edge, g), contrast(edge, f)));
        worst = Math.min(worst, clear);
        if (clear < FLOOR) lost.push(`${what} on ${ground} ${clear.toFixed(2)}:1`);
      }
    }
    eq(lost, [], `${look}: every ramp's two ends and every verdict stand ${FLOOR}:1 or more clear of the sheet, a rack and an empty slot (worst ${worst.toFixed(2)}:1)`);
  }

  // What the reader points at is never taken for a reading or for the
  // mark-up: the selection, the hover and the editor's highlight are each a
  // colour apart (CIE76 ΔE 15 or more, as drawn on the sheet and on a rack)
  // from the accent, every verdict and every finding, and from one another.
  const APART = 15;
  for (const [look, t] of [['dark', dark], ['light', light]]) {
    setTheme(look);
    const theirs = [['the accent', t.accent], ...VERDICTS.map((v) => [v, categoricalColor(v)]),
      ...Object.entries(FINDING_COLORS).map(([k, c]) => [`finding ${k}`, c])];
    const near = [];
    for (const ground of ['bg', 'rackBody']) {
      const drawn = ['selected', 'hover', 'lit'].map((k) => [k, onto(THEME[k], THEME[ground])]);
      for (const [k, c] of drawn) {
        for (const [what, o] of theirs) if (apart(c, rgbOf(o).slice(0, 3)) < APART) near.push(`${k}/${what} on ${ground}`);
      }
      drawn.forEach(([k, c], i) => drawn.slice(i + 1).forEach(([k2, c2]) => { if (apart(c, c2) < APART) near.push(`${k}/${k2} on ${ground}`); }));
    }
    eq(near, [], `${look}: the selection, the hover and the editor's highlight each stand apart from the accent, the verdicts, the findings and each other`);
  }
  setTheme('dark');

  // The examples the empty sheet offers are all there to open.
  eq(EXAMPLES.filter((ex) => [ex.layout, ex.results].filter(Boolean).some((p) => !existsSync(join(root, p)))).map((ex) => ex.name), [],
     `every one of the ${EXAMPLES.length} examples on the welcome sheet is in the repository`);
  eq(new Set(EXAMPLES.map((ex) => ex.layout)).size, EXAMPLES.length, 'and none is listed twice');
  ok(EXAMPLES.every((ex) => /^examples\//.test(ex.layout) && !/\.\.|^\//.test(ex.layout)), 'each from examples/, beside the viewer');
}

// ------------------------------------------------------------------ plan names (DV-044)
// From above, a name too long for its tile is written without the parts it
// shares with the rest of the room, never as "…" where a shorter part of it
// would do, and never the same as another's.
{
  const labels = (names) => planLabels(names).map((l) => l.name);
  const tails = (names) => planLabels(names).map((l) => l.tail);
  const TILE = ['AI_HC_42_P150_56', 'AI_HC_42_P151_57', 'AI_HC_42_Q150_62', 'AI_HC_42_R154_73'];
  eq(labels(TILE), ['P150_56', 'P151_57', 'Q150_62', 'R154_73'], 'a hall\'s racks lose the AI_HC_42_ they all share');
  eq(tails(TILE), ['56', '57', '62', '73'], 'and each, at a squeeze, is the end no other ends with');
  eq(labels(['A_1_x', 'A_1_y', 'B_2_x', 'B_2_y']), ['1_x', '1_y', '2_x', '2_y'], 'two that would both be x keep a part more, and stay apart');
  eq(labels(['rack-01', 'rack-02']), ['01', '02'], 'cut at a hyphen');
  eq(planLabels(['a.b', 'a.b.c']), [{ name: 'b', tail: 'b' }, { name: 'b.c', tail: 'c' }], 'and at a dot: a name that is another\'s start keeps all it has');
  eq(labels(['solo']), ['solo'], 'a name with nothing in common is left whole');
  eq(labels(['ups-a', 'crac 1', 'crac 2']), ['ups-a', '1', '2'], 'and at a space');
  // Whatever the names, unique names give unique labels and unique tails,
  // each the end of the name it stands for.
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  let bad = 0;
  for (let round = 0; round < 300; round++) {
    const set = new Set();
    const count = 2 + rnd(12);
    while (set.size < count) {
      const parts = 1 + rnd(4);
      set.add(Array.from({ length: parts }, () => ['A', 'B', 'x', '1', '01', 'HC'][rnd(6)]).join(['_', '-', '.', '/'][rnd(4)]));
    }
    const names = [...set];
    const got = planLabels(names);
    const okHere = new Set(got.map((l) => l.name)).size === names.length
      && new Set(got.map((l) => l.tail)).size === names.length
      && got.every((l, i) => names[i].endsWith(l.name) && names[i].endsWith(l.tail) && l.tail.length <= l.name.length);
    if (!okHere) bad++;
  }
  eq(bad, 0, 'over 300 rooms of made-up names, every label and every tail is unique, and the end of its own name');
}

// ------------------------------------------------------------------ the project site
// ------------------------------------------------------------------ the gallery
// examples/gallery/ (DV-043): the realistic samples the site and the README
// lead with, from a hyperscale hall down to one rack. Each parses without a
// word and makes what it was written to make; each opens with a comment that
// says what it is, what it is modelled on and what to look at; every tile
// room stands every rack and device on its tiles and draws from above; and
// every reading of a results file lands on one element, and only one.
{
  const G = 'examples/gallery';
  const gallery = [
    // layout, results, elements, cables, tile rooms
    ['hyperscale/hall.dc', 'hyperscale/results.tsv', 6243, 7996, 1],
    ['ai-cluster/hall.dc', 'ai-cluster/results.tsv', 306, 2681, 1],
    ['hpc/cluster.dc', 'hpc/results.tsv', 630, 1604, 1],
    ['colocation/floor.dc', 'colocation/results.tsv', 1086, 1460, 2],
    ['enterprise/server-room.dc', 'enterprise/results.tsv', 123, 311, 1],
    ['edge/comms-room.dc', null, 123, 50, 1],
    ['single-rack/rack.dc', null, 40, 22, 0],
  ];
  const dirs = readdirSync(join(root, G), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  eq(dirs, gallery.map(([f]) => f.split('/')[0]).sort(), 'every sample in examples/gallery/ is checked here');
  for (const [file, results, elements, cables, rooms] of gallery) {
    const text = readFileSync(join(root, G, file), 'utf8');
    const t0 = performance.now();
    const m = parseLayout(text);
    const ms = performance.now() - t0;
    eq(m.warnings, [], `${G}/${file} parses without a word`);
    eq([m.all.length, m.links.length], [elements, cables], `${G}/${file}: ${elements} elements and ${cables} cables, as written`);
    ok(ms < 2000, `${G}/${file} parses in under 2 s, as a sample a phone opens should  (${ms.toFixed(0)} ms)`);
    const head = text.slice(0, text.search(/^[^#\n]/m));
    ok(/^# What it is: /m.test(head) && /^# What it is modelled on: /m.test(head) && /^# What to look at in the viewer:/m.test(head),
       `${file} opens by saying what it is, what it is modelled on and what to look at`);
    ok(/Every name in this file is fictional/.test(head.replace(/\n#\s?/g, ' ')), `${file} says every name in it is fictional`);
    ok(existsSync(join(root, G, file.split('/')[0], 'README.md')), `${file} has a README beside it`);

    const tiled = tileRooms(m);
    eq(tiled.length, rooms, `${file}: ${rooms} room${rooms === 1 ? '' : 's'} laid out at its floor tiles`);
    for (const room of tiled) {
      const onFloor = m.all.filter((el) => el.key.startsWith(`${room.key}/`) && el.attrs.grid !== undefined).length;
      eq(room.tiles.racks.length + room.tiles.devices.length, onFloor, `${file}: every rack and device of ${room.id} stands on its tiles  (${onFloor})`);
    }
    if (tiled.length) {
      const plan = floorPlan(m, { date: '2026-12-09', file });
      ok(plan.sheets.length > 0 && toSVG(plan).includes('</svg>') && toDXF(plan).includes('EOF'), `${file} draws from above, as Export plan and dcplan write it`);
    }

    if (!results) continue;
    const said = [];
    const overlays = parseResults(readFileSync(join(root, G, results), 'utf8'), new Map(), said, results);
    eq(said, [], `${G}/${results} reads without a word`);
    ok(overlays.size >= 2, `${results}: ${overlays.size} overlays`);
    for (const [name, ov] of overlays) {
      const b = bindOverlay(ov, m);
      eq([b.unresolved.length, b.ambiguous.length], [0, 0], `${results}: every ${name} reading lands on one element  (${ov.samples.length})`);
    }
    // And its generator writes it as it is, from the fixed seed.
    const gen = spawnSync('python3', ['make-results.py'], { cwd: join(root, G, results.split('/')[0]), encoding: 'utf8' });
    if (gen.error) ok(true, `${results}: python3 is not here, so make-results.py is not run  (skipped)`);
    else eq(gen.stdout, readFileSync(join(root, G, results), 'utf8'), `${results} is what make-results.py writes`);
  }
}

// site/ is the Pages site (DV-042): a page written by hand, filled in from
// the repository at build time, with the viewer copied in beside it. The
// pictures need a browser and are taken in the Pages workflow; everything
// else about the page is checked here, by building it with a blank picture
// in place of each, the way the workflow builds it with real ones.
{
  const { buildSite, checkLinks, revisions, slug, REVISIONS, VIEWER_FILES } = await import('../site/build.mjs');
  const { SHOTS, THEMES, TYPING, shotFile } = await import('../site/shots.mjs');
  const source = readFileSync(join(root, 'site/index.html'), 'utf8');
  const out = mkdtempSync(join(tmpdir(), 'dcviz-site-'));
  try {
    let built = null;
    try {
      built = buildSite({ out, stub: true });
    } catch (err) {
      ok(false, `the site builds  (${err.message})`);
    }
    if (built) {
      const page = readFileSync(join(out, 'index.html'), 'utf8');
      ok(true, 'the site builds, every field filled and every link in it found');

      // The version is read, never typed.
      ok(!/\b\d+\.\d+\.\d+\b/.test(source), 'site/index.html types no version: it is filled in from js/version.js');
      ok(page.includes(`<b>${VERSION}</b>`) && page.includes(`<dd>${VERSION}</dd>`), `the built page shows ${VERSION}, in the stamp and the title block`);
      eq(built.version, VERSION, 'and the build says it built that version');

      // The demo links: the gallery's seven (DV-043) and the five kept beside
      // them, each naming files that exist.
      const demos = [...page.matchAll(/href="(viewer\/\?[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
      const G = 'examples/gallery';
      for (const want of [
        `layout=${G}/ai-cluster/hall.dc&results=${G}/ai-cluster/results.tsv&tiles=off`,
        `layout=${G}/hyperscale/hall.dc&results=${G}/hyperscale/results.tsv&view=plan`,
        `layout=${G}/ai-cluster/hall.dc&results=${G}/ai-cluster/results.tsv&view=plan`,
        `layout=${G}/hpc/cluster.dc&results=${G}/hpc/results.tsv&view=plan`,
        `layout=${G}/colocation/floor.dc&results=${G}/colocation/results.tsv&view=plan`,
        `layout=${G}/enterprise/server-room.dc&results=${G}/enterprise/results.tsv&view=plan`,
        `layout=${G}/edge/comms-room.dc&view=plan`,
        `layout=${G}/single-rack/rack.dc`,
        'layout=examples/tiles.dc&view=plan&colorby=role',
        'layout=examples/fabric/fabric.dc&results=examples/fabric/counters.tsv',
        'layout=examples/dual-plane.dc',
        'layout=examples/iperf/floor.dc&results=examples/iperf/results.tsv',
        'layout=examples/mega.dc',
      ]) {
        ok(demos.some((d) => d.endsWith(`?${want}`)), `the page opens the viewer with ?${want}`);
      }
      eq([...page.matchAll(/<td class="no">(\d+)<\/td>/g)].map((m) => m[1]), ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'],
         'the register numbers its twelve rows in order');
      ok(/or pick one of twelve/.test(page), 'and the hero counts them');

      // Every link to the viewer opens it in a new tab, and says so to a
      // screen reader: the header's, the hero's and every row's (DV-043).
      const toViewer = [...page.matchAll(/<a\b([^>]*)\shref="viewer\/[^"]*"([^>]*)>([\s\S]*?)<\/a>/g)];
      eq(toViewer.length, 14, 'fourteen links to the viewer: the header, the hero and twelve rows');
      for (const [, before, after, text] of toViewer) {
        const attrs = before + after;
        ok(/\starget="_blank"/.test(attrs) && /\srel="noopener"/.test(attrs) && /<span class="sr">\s*\(opens in a new tab\)<\/span>/.test(text),
           `a link to the viewer opens a new tab and says so: ${text.replace(/<[^>]+>/g, '').trim()}`);
      }
      ok(/\.sr\s*\{[^}]*clip/.test(readFileSync(join(root, 'site/site.css'), 'utf8')), 'site.css hides .sr from the eye, not from a screen reader');
      for (const demo of demos) {
        const params = new URLSearchParams(demo.slice(demo.indexOf('?') + 1));
        for (const f of [params.get('layout'), ...(params.get('results') || '').split(',')].filter(Boolean)) {
          ok(existsSync(join(root, f)), `${demo}: ${f} is in the repository`);
        }
        const view = params.get('view');
        ok(view === null || view === 'plan', `${demo}: a view the viewer knows`);
      }
      eq(new Set(VIEWER_FILES.map((f) => existsSync(join(out, 'viewer', f)))).has(false), false, 'the viewer is copied in whole, under viewer/');
      ok(existsSync(join(out, '.nojekyll')), 'and .nojekyll says the site is not for Jekyll');

      // Every picture: named in the page, with words for those who cannot see it.
      for (const shot of SHOTS) {
        for (const theme of THEMES) ok(page.includes(`shots/${shotFile(shot.name, theme)}`), `the page shows ${shotFile(shot.name, theme)}`);
      }
      const imgs = [...page.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
      ok(imgs.length >= SHOTS.length + TYPING.length + 1, `the pictures are all there  (${imgs.length} <img>)`);
      ok(imgs.every((img) => /\salt="[^"]{12,}"/.test(img)), 'every picture has alt text that says something');
      ok(imgs.every((img) => /\swidth="\d+" height="\d+"/.test(img)), 'and a size, so the page does not jump as they load');

      // The balloons and the parts list agree, and point at controls the viewer still has.
      const front = SHOTS.find((s) => s.name === 'front');
      eq([...page.matchAll(/data-part="(\d+)"/g)].map((m) => Number(m[1])), front.callouts.map((c) => c.n), 'View 1\'s parts list numbers its balloons, in order');
      const viewer = readFileSync(join(root, 'index.html'), 'utf8');
      for (const shot of SHOTS) {
        for (const c of shot.callouts || []) {
          const id = (/^#([\w-]+)$/.exec(c.sel) || [])[1];
          ok(!id || viewer.includes(`id="${id}"`), `${shot.name}: balloon ${c.n} points at ${c.sel}, which index.html has`);
        }
      }
      const typed = parseLayout(TYPING.join('\n'));
      ok(typed.all.length > 0 && !typed.warnings.length, `the typing sequence's layout parses cleanly  (${typed.all.length} elements, ${typed.warnings.length} warnings)`);

      // Links out: README and CHANGELOG anchors are real headings.
      const headingsOf = (file) => new Set([...readFileSync(join(root, file), 'utf8').matchAll(/^#{1,6} (.+)$/gm)].map((m) => slug(m[1])));
      const readme = headingsOf('README.md');
      const changelog = headingsOf('CHANGELOG.md');
      const repo = 'https://github.com/MartinGallagher-code/datacenter_visualization';
      for (const m of page.matchAll(new RegExp(`href="${repo.replace(/[.]/g, '\\.')}(#[^"]+|/blob/main/CHANGELOG\\.md#[^"]+)"`, 'g'))) {
        const [path, anchor] = m[1].split('#');
        const set = path ? changelog : readme;
        ok(set.has(anchor), `${path ? 'CHANGELOG.md' : 'README.md'}#${anchor} is a heading there`);
      }
      eq(slug('2.4.0 — 2026-12-09'), '240--2026-12-09', 'a changelog heading\'s anchor, as GitHub makes it');
      eq(slug('The layout file (`.dc`)'), 'the-layout-file-dc', 'and a README heading\'s');
      const revs = revisions();
      eq(revs.length, REVISIONS, `the revision block lists the newest ${REVISIONS} versions`);
      eq(revs[0].version, VERSION, 'starting with this one');
      ok(revs.every((r) => r.said.length > 10 && !/[`*[\]<>]/.test(r.said)), 'each with a line of plain words');
      eq(revisions(1, '## 9.9.9 — 2026-01-01\n\nXX-001: **a site** at <https://example.org/x/>, with [a link](y.md) and `code`. More.\n')[0],
        { version: '9.9.9', date: '2026-01-01', ticket: 'XX-001', said: 'A site at https://example.org/x/, with a link and code.', anchor: '999--2026-01-01' },
        'its markdown taken out: bold, links, an autolink and code');

      // Nothing from anywhere else: no fonts, CDNs, trackers or scripts.
      const css = readFileSync(join(root, 'site/site.css'), 'utf8');
      ok(!/@import|@font-face|url\(\s*['"]?(?:https?:)?\/\//i.test(css), 'site.css fetches nothing: no @import, no web fonts, no remote url()');
      ok(![...page.matchAll(/<(?:script|link|img|source|iframe)\b[^>]*\s(?:src|href|srcset)="(?:https?:)?\/\//gi)].length,
         'the page loads no script, stylesheet or picture from another site');
      ok(!/google|analytics|gtag|plausible|matomo|cloudflare|jsdelivr|unpkg/i.test(page + css + readFileSync(join(root, 'site/site.js'), 'utf8')),
         'and names no tracker or CDN');

      // The check that finds a broken link finds one.
      writeFileSync(join(out, 'broken.html'), '<a href="nowhere.html">x</a><img src="shots/none.png" alt="x"><a href="viewer/?layout=examples/none.dc">y</a><a href="#nope">z</a>');
      eq(checkLinks(out, 'broken.html').length, 4, 'a link, a picture, a demo file and an anchor that are not there are each reported');
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }

  // The site ships nowhere but Pages: not in the wheel, not in the sdist.
  const pyproject = readFileSync(join(root, 'pyproject.toml'), 'utf8');
  ok(!/^"site"|"\/site"/m.test(pyproject), 'pyproject.toml puts nothing of site/ in the wheel or the sdist');
  for (const f of readdirSync(join(root, 'site'))) {
    const head = readFileSync(join(root, 'site', f), 'utf8').slice(0, 300);
    ok(/SPDX-License-Identifier: GPL-3\.0-or-later/.test(head), `site/${f} carries its licence`);
  }
}

console.log(failures ? `${failures}/${count} tests FAILED` : `all ${count} tests passed`);
process.exit(failures ? 1 : 0);
