// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// Application wiring: state, file loading, input handling and the redraw loop.

import { compileQuery, applyFilter } from './filter.js';
import { centerOf, drawnAs, layout } from './layout.js';
import { looksLikeLayout, parseLayout } from './parse.js';
import { Renderer, countDescendants, setTheme } from './render.js';
import {
  bindOverlay, clearOverlayCache, isStandardized, offScale, overlayValue, parseResults,
  readingText, recomputeDomain, recomputeStats,
} from './results.js';
import {
  cableTip, fillWarnings, renderBuild, renderCableLoad, renderColourBy, renderCompare, renderFindings, renderHostStatus, renderInspector, renderLive, renderLoadGen,
  hostTip, renderNets, renderNotices, renderOverlays, renderTree, renderWarnings, switchTip,
} from './ui.js';
import {
  droppedLayoutsNotice, layoutNotice, plural, prefixed, resultsFileNotice, slowLinksNotice,
} from './report.js';
import { attachHints, renderReference } from './hints.js';
import { elementsOnLines, selectedLines } from './lines.js';
import { colourChoices, GROUP_KINDS, groupColours, isDevice, setGroupTheme } from './groups.js';
import { compactLayout, reportLines } from './compact.js';
import { floorPlan, planFileName, today, toDXF, toPDF, toSVG } from './floorplan.js';
import { layoutFromHosts, matchesPattern, recordsSince, tailRecords } from './tsv.js';
import { routesBetween } from './paths.js';
import {
  adaptiveWeights, averageTraffic, betweenPicks, busyable, busyOf, randomTakeouts, TAKEOUT_KINDS, explainResults, pathLatency, bitRate, cableKeys, CONNECTION_LIMITS, CORE_LIMIT, contend, countersOf, estimateFlows, flowsOf, flowsOver, GEN_LIMITS,
  findingsOf, GEN_IDS, generateFlows, hostCapacity, hostLimits, hostsFor, hostsOf, pairedFlows, TARGETED, loadable, loadUnit, mergeResults, packetGb, readsAsLoad, REPLY_IDS, routeEstimate,
  routeTraffic, splitFiles, splitHosts, switchLoads, testFlows, trafficKind, viewOf,
} from './traffic.js';
import { layoutSha, modelBlock, readStamp, runStamp } from './stamp.js';
import { VERSION } from './version.js';
import { EXAMPLES, exampleHref } from './examples.js';
import { ICONS } from './icons.js';
import { foldPanel, makeFold, onFoldChange, panelFolded, setFolded } from './fold.js';
import { AREA_PORT_STEP, bindProblem, hostToken, mxSizes, RUN_BUILDERS, RUN_PORTS, RUN_LABELS, runProblem, tcpPayloadShare } from './runfiles.js';
import { PROBE_TESTS, probeFiles, probeSummary } from './probe.js';
import { comparisonResults, DEFAULT_TOLERANCE, modelResults } from './compare.js';
import {
  areaTags, areaTarget, compareNow, compareSummary, isRoundTrip, livePairs, loadOf, mergeRuns, overlayNamed, roundTrips,
  runFilesOf, runSetup, runSummary, scopeOf,
} from './loadgen.js';
import { applyNetOverrides, forgetOverlay as forget, keepNetOverrides, uniqueLabels, urlLabel } from './keep.js';
import {
  classify, directoryFromDataTransfer, ensureRead, getFile, pathLabel, pickDirectory,
  namedAsData, probeSizes, readable, readDir, renderBrowser, supportsDirectoryPicker,
  treeFromFiles, walkPath,
} from './browse.js';

const $ = (id) => document.getElementById(id);

const AUTO_COLLAPSE_ABOVE = 20000;   // elements, before racks start out collapsed

// The run files' --bind, kept from one visit to the next.
const BIND_STORE = 'dcviewer.bind';
function storedBind() {
  try {
    const v = localStorage.getItem(BIND_STORE) || '';
    return bindProblem(v) ? '' : v;
  } catch {
    return '';
  }
}

// Colour by (DV-031): the colours chosen for groups by hand, per key and
// value -- { role: { spine: '#ff0000' } } -- kept from one visit to the next.
const COLOUR_STORE = 'dcviewer.colours';
function storedColours() {
  try {
    const saved = JSON.parse(localStorage.getItem(COLOUR_STORE) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

const state = {
  model: parseLayout(''),
  // Colour by (DV-031): the key devices are grouped by -- kind, name, tag or
  // an attribute -- or null; the groups and their colours, worked out once
  // per layout, key and edit (syncColour), never per frame; and the
  // colours chosen by hand.
  colourBy: null,
  colour: null,
  colourEdits: storedColours(),
  layoutText: '',           // the source of the current model, as the editor sees it
  netOverrides: new Map(),  // net name -> enabled, the user's own panel toggles
  rawOverlays: new Map(),   // test name -> { name, samples, meta } straight from the files
  overlays: new Map(),      // test name -> bound overlay with display settings
  groupsOff: new Set(),     // source files whose overlay group is collapsed
  sortOverlays: false,      // list metrics A-Z within each file, not file order
  // The panel-wide standardize switch. It overrides every metric's own
  // setting without overwriting it, so turning it back off restores whatever
  // each metric was set to individually.
  standardizeAll: 'off',
  // The shared z scale. Standardising puts every metric on the same numbers;
  // this puts them on the same colours too, which needs one palette, one
  // spread, and no per-metric `higher=good` inversion.
  zShared: true,
  zPalette: 'rdbu',       // diverging: a signed distance from the mean
  zSpread: 3,
  activeOverlays: [],
  showValues: true,
  plan: false,              // tile rooms drawn from above (DV-021)
  // The tiles switch (DV-039, DV-048): 'file' tiles the rooms the file says
  // layout=tiles of, 'all' every room, whatever the file says, and 'off' none.
  tiles: 'file',
  pack: false,              // racks with no tile stood on free tiles in their room (DV-048)
  hideUnmatched: false,
  dimUnmatched: false,
  filterActive: false,
  selected: null,
  // What the line under Edit layout's cursor makes (DV-036), highlighted on
  // the floor plan and in the Structure tree: { model, from, to, els, set,
  // holders, reveal }, or null with the editor closed. Its own, never the
  // selection or the picks, so the Inspector, f, Space and the routes are
  // left as they are.
  lit: null,
  version: 0,
  isolateLinks: false,      // draw only the selected element's cables
  // Elements picked with Ctrl/⌘/Shift-click. With two or more, only the
  // cables on the routes between them are drawn.
  picked: [],
  betweenCache: null,
  linkOpacity: 0.45,
  curvedCables: true,       // crossings between containers drawn as curves
  // Traffic on the cables (traffic.js). `key` names the metric routed over
  // the fabric -- flows, or per-host totals to estimate from -- and
  // `counters` the interface counters drawn straight onto their cables;
  // `view` is which of model, change, measured and measured-less-model the
  // cables show, of those the sources allow.
  traffic: {
    // `split` is how the switches share a flow out: hashed per connection,
    // as real ECMP does, unless the fabric is known to do otherwise; and
    // `connections` how many each flow between two hosts is made of; and
    // `cores` the most cores the generated load may use on each server (0:
    // what their cores= say, or no limit), each carrying one at its stream=.
    key: null, counters: null, split: 'hashed', connections: 1, cores: 0, seed: 1, spread: 'gravity', view: 'model',
    // Whether the generator's areas may share hosts: two loads on one host
    // at once. Off, a host two areas take is refused.
    areasShare: false,
    // With two or more picks: count only the metric's flows between them,
    // and a test flow from the first pick to the second.
    betweenOnly: false,
    test: { on: false, value: 100, unit: 'Gb/s' },
    // Per metric, by key: treat its per-host totals as duplex (both
    // directions added) or not, where the viewer's own guess is overruled.
    duplex: new Map(),
    // Per packet-rate metric, by key: the payload of each request and of the
    // reply to it, in bytes, where the file's own are overruled.
    packets: new Map(),
    // The load generator: a made-up load, on its own or on top of a metric.
    // unit null is '%' of each host's NICs where cables have a gbps=, else
    // Gb/s; hosts is a filter, empty for every device not tagged +switch.
    // `from` names a per-host metric the servers send what they read, at
    // `value` % of it, in place of an amount of its own.
    gen: { on: false, pattern: 'all', value: 50, unit: null, per: 'host', bytes: 0, reply: 0, hot: 20, shift: 0, peers: 1, reach: 'any', hosts: '', seed: 1, from: null,
      // The hosts split into groups that share none (splitHosts): how, and
      // with what -- and `within`, whether peers are chosen only inside each.
      split: 'none', splitN: 2, splitKind: 'rack', splitRules: '', splitKey: '', splitSeed: 1, within: false,
      // Its name, as an area: one of several loads run at once (areas, below).
      name: 'A' },
    // A full cable shares out what it carries, as TCP does, and holds back
    // the flows crossing it; off, the cables show what the flows offer.
    contention: true,
    // How bursty the load is: a burst of this many times the average, to
    // flag the cables it would overflow. 1: steady, nothing flagged. And
    // how long one lasts, in microseconds: what a switch's buffer must hold.
    burst: 1,
    burstUs: 100,
    // Print each cable's figure on it, where it fits: off until asked for.
    labels: false,
    // Read a per-server metric backwards: what the network would have to be
    // for every server's result to follow from the same load (explainResults).
    explain: false,
    // What every server is assumed to have sent, for explaining: layers,
    // each a pattern with its peers, where it may go and its share of the
    // traffic -- iperf to 4 peers in the rack beside mx to 8 anywhere is
    // two -- and the seed their peers are drawn with. Its own, not the
    // Load generator's, so it can be set to how the test was run.
    explainLayers: [{ pattern: 'random', peers: 1, reach: 'any', share: 100 }],
    explainSeed: 1,
    // A per-host metric saying how busy each server's CPU was, by key: its
    // share comes off the server's cpugbps= in place of any busy= (busyOf).
    busyFrom: '',
    listed: 8,                // rows in the busiest-cables list
  },
  trafficCache: { model: null, base: null, counters: null, view: null, switches: null, findings: null, explain: null },
  showFindings: true,       // mark servers with findings on the floor plan
  // What-if: elements and cables taken out, by key so they survive a re-parse.
  // `random`: the keys the last random take-out added, so a new draw, or
  // putting them back, leaves what was taken out by hand alone.
  down: { els: new Set(), links: new Set(), random: new Set() },
  // Random take-outs: of each kind, how many (or what per cent) and among
  // which (a filter), and the seed they are drawn with.
  takeouts: {
    servers: { amount: 0, unit: '#', among: '' },
    racks: { amount: 0, unit: '#', among: '' },
    switches: { amount: 0, unit: '#', among: '' },
    seed: 1,
  },
  // The load generator's run files: which tool's are open, and for how long
  // the commands run it.
  runFiles: { tool: '', seconds: 60, mtu: 1500, bind: storedBind() },
  probe: { whySlow: false, every: 30 },   // Host status: how dcprobe is to be run
  // Whether anything has been done since the page loaded -- a file dropped
  // or opened, a box typed in, a setting changed, a button pressed -- so a
  // reload would lose it.
  touched: false,
  // Measured against the model: which metric of a run, against which model
  // -- 'gen' for the load generator as it stands, or the key of a loaded
  // expected.tsv's model_gbps -- and how far either side still counts as
  // as modeled, in per cent. '' picks for itself.
  compare: { measured: '', against: '', tolerance: DEFAULT_TOLERANCE, underLoad: false },
  capacityView: false,      // with no traffic shown, cable widths by gbps=
  maxLinksDrawn: 60000,
  warnings: [],
  // What the last load actually did, one entry per file. The warnings list
  // says what was wrong with a file's contents; this says whether the file
  // arrived at all, which is the question a viewer that quietly drops one
  // leaves you unable to answer.
  notices: [],
  noticesOpen: false,
  layoutName: '',           // the file the current floor plan came from, if any
  // The floor plan was generated from the hosts in a TSV table rather than
  // read from a .dc file. It is a stand-in, so it may be regenerated when more
  // hosts arrive -- and the moment a real layout is loaded it is not one.
  autoLayout: false,
  autoHosts: '',            // the host list the generated plan was built from
  // The build button asks twice before it replaces a floor plan that came
  // from a file: this is the armed state between the two clicks.
  buildArmed: false,

  // Where the loaded files came from, so they can be read again. A live
  // dashboard is these same files re-read on a timer, which needs the handle
  // the file was opened through rather than the text it held at the time.
  sources: new Map(),       // label -> { kind: 'entry'|'file'|'url', entry|file|url }

  // Reload on a timer, reading only the end of each file. `tail` is records,
  // not bytes: the last N rows of the table, with the header and every !test
  // line kept whatever their age.
  // `mode` is what a pass does with what it reads:
  //   'replace'  the file is the truth; its samples are read again from
  //              scratch, which is what a file rewritten in place needs
  //   'append'   only the records that were not in the last read are taken,
  //              and they are added to what is already loaded -- which is how
  //              a window longer than the tail accumulates from a log that is
  //              only ever read at its end
  live: { on: false, seconds: 10, tail: 0, mode: 'replace', at: 0, error: '', busy: false },

  // A folder re-listed on every refresh, so a file that appears between two
  // reloads joins the dashboard on its own. Null when nothing is watched.
  watch: null,              // { path: [dir names], pattern, count }
  watchPattern: '*.tsv',    // what "Load all" offers, remembered across reloads

  // The file browser: a folder held open in the panel. `loaded` is what the
  // rows tick off, so it names files rather than the overlays inside them.
  browser: {
    root: null,
    path: [],
    entries: [],
    filter: '',
    showAll: false,
    loading: false,
    error: '',
    needsPermission: false,
    loaded: new Set(),
  },

  offScale(overlay) {
    return offScale(overlay, state.model);
  },

  // What a device can be coloured by in this layout, worked out once per
  // layout: it reads every device's attributes.
  colourChoices() {
    const c = state.colourChoicesCache;
    if (c && c.model === state.model) return c.value;
    const value = colourChoices(state.model);
    state.colourChoicesCache = { model: state.model, value };
    return value;
  },

  // The routes between the picks, worked out once per topology version and
  // set of picks -- a net ticked or unticked changes what can be travelled,
  // and bumps the version with it.
  between() {
    if (state.picked.length < 2) return null;
    const key = `${state.version}\u0000${state.picked.map((p) => p.key).join('\u0000')}`;
    if (!state.betweenCache || state.betweenCache.key !== key) {
      const value = routesBetween(state.picked, (name) => {
        const net = state.model.nets.get(name);
        return !!(net && net.enabled);
      }, (link) => !state.isDown(link));
      state.betweenCache = { key, value };
    }
    return state.betweenCache.value;
  },

  // How long a packet takes from one pick to the other: small and
  // full-size, over the fabric as it stands (what is taken out left out),
  // with nothing queued and -- where the cables show a load in bits --
  // under that load. Null where either is not a device with cables.
  latencyBetween(a, b) {
    if (!a.links.length || !b.links.length) return null;
    const view = state.cableView();
    const shown = view && !view.compare && view.toGbps !== null && view.toGbps !== undefined ? view : null;
    const key = `${state.version}\u0000${a.key}\u0000${b.key}`;
    // Kept per load shown: a new load is a new map.
    const caches = state.latencyCache || (state.latencyCache = new WeakMap());
    const owner = shown || state.model;
    let cache = caches.get(owner);
    if (!cache) caches.set(owner, (cache = new Map()));
    if (!cache.has(key)) {
      const packets = shown && shown.model && shown.model.packets;
      const opts = {
        down: state.takenOut(),
        load: shown ? { loads: shown.loads, toGbps: shown.toGbps, packetBytes: packets ? packets.bytes : 0 } : null,
      };
      const small = pathLatency(state.model, a, b, 64, opts);
      cache.set(key, small ? { small, full: pathLatency(state.model, a, b, 1500, opts) } : null);
    }
    return cache.get(key);
  },

  // What the cables are showing, worked out once per layout, metric,
  // aggregation, split and what-if, or null while nothing loads them.
  cableView() {
    const model = modelSource(true);
    const counters = countersSource();
    if (!model && !counters) return null;
    const down = state.takenOut();
    const base = model && down.size ? modelSource(false) : null;
    // Measured against modelled only when they are in the same terms.
    const comparable = !!(model && counters
      && ((model.toGbps !== null && counters.toGbps !== null) || model.unit === counters.unit));
    const views = [];
    if (model) views.push('model');
    if (base) views.push('change');
    if (counters) views.push('measured');
    if (comparable) views.push('diff');
    const explain = state.explainSource();
    if (explain && explain.suspects) views.push('explain');
    const view = views.includes(state.traffic.view) ? state.traffic.view : views[0];
    // The cables are coloured as the card they come from colours: a new
    // palette, z-score setting or σ range there is a new view, and the
    // renderer, keyed on the view, lays the cables out again on the next
    // frame.
    const cards = `${cardKey(model && model.overlay)}\u0001${cardKey(counters && counters.overlay)}`;
    const c = state.trafficCache.view;
    if (c && c.model === model && c.base === base && c.counters === counters && c.view === view
        && c.layout === state.model && c.explain === explain && c.cards === cards) {
      return c.value;
    }
    let anyCapacity = false;
    for (const link of state.model.links) if (link.gbps) { anyCapacity = true; break; }
    const value = viewOf({ view, views, model, base, counters, anyCapacity, explain });
    state.trafficCache.view = { model, base, counters, view, layout: state.model, explain, cards, value };
    return value;
  },

  // A per-server metric read backwards: the cables that would explain it, if
  // every server had tried the same load (the generator's pattern, at the
  // best server's result). Null while not asked for, { why } where it cannot
  // be read so; worked out again when the metric, routing, pattern or
  // what-if changes.
  explainSource() {
    const t = state.traffic;
    if (!t.explain) return null;
    const overlay = t.key ? state.overlays.get(t.key) : null;
    if (!overlay || !overlay.enabled || trafficKind(overlay) !== 'hosts' || !loadable(overlay)) {
      return { why: 'explaining reads a per-server result: load one onto the cables' };
    }
    const unit = metricUnit(overlay, 'hosts');
    if (unit.toGbps === null) return { why: `${unit.unit || 'this unit'} is not a bit rate, so no cable can be set against it` };
    const duplex = duplexOf(overlay);
    const busy = busySource();
    const key = JSON.stringify([overlay.key, duplex, t.split, t.seed, t.connections, t.explainLayers, t.explainSeed,
      [...state.down.els].sort(), [...state.down.links].sort(), t.busyFrom]);
    const c = state.trafficCache.explain;
    if (c && c.key === key && c.layout === state.model && c.overlay === overlay && c.busy === busy) return c.value;
    // Worked out after the panel has said so: on four thousand servers it
    // takes seconds, and the page should not freeze without a word.
    if (state.explainWorking !== key) {
      state.explainWorking = key;
      const layout = state.model;
      setTimeout(async () => {
        if (state.explainWorking !== key) return;
        const h = hostsOf(overlay, layout, duplex);
        // A packet rate with its packets sized is read in bits: each server's
        // requests, and the replies it sends back -- as many as it asks for,
        // when every server does the same.
        const per = unit.packets ? packetGb(unit.packets.bytes) + (unit.packets.reply > 0 ? packetGb(unit.packets.reply) : 0) : unit.toGbps;
        const hosts = h.hosts.map((x) => ({ el: x.el, value: x.value * per }));
        const value = await explainResults(layout, hosts, {
          layers: t.explainLayers, layerSeed: t.explainSeed, split: t.split, seed: t.seed, connections: t.connections,
          down: state.takenOut(), busy,
        });
        // Changed while it worked: the newer question is the one to answer.
        if (state.explainWorking !== key) return;
        if (state.model !== layout) {
          state.explainWorking = null;
          refreshPanels();
          return;
        }
        state.trafficCache.explain = { key, layout, overlay, busy, value };
        state.explainWorking = null;
        refreshPanels();
        invalidate();
      }, 40);
    }
    return EXPLAIN_WORKING;
  },

  // What went wrong, server by server: the model's findings beside the
  // files'. Worked out again when either changes.
  findings() {
    const view = state.cableView();
    const model = view && view.view !== 'measured' ? view.model : null;
    const overlays = [...state.overlays.values()];
    const c = state.trafficCache.findings;
    if (c && c.model === model && c.layout === state.model && c.version === state.version
        && c.overlays.length === overlays.length && c.overlays.every((o, i) => o === overlays[i])) {
      return c.value;
    }
    const value = findingsOf(state.model, overlays, model);
    state.trafficCache.findings = { model, layout: state.model, version: state.version, overlays, value };
    return value;
  },

  // How full each switch is, under what the cables show now; null while
  // nothing is loaded onto them.
  switchLoads() {
    const view = state.cableView();
    if (!view) return null;
    // An average passes through no switch: nothing to fill a gauge with.
    if (view.averaged) return null;
    const c = state.trafficCache.switches;
    if (c && c.view === view) return c.value;
    const value = switchLoads(state.model, view.loads, view.toGbps, view.contention);
    state.trafficCache.switches = { view, value };
    return value;
  },

  // Whether a per-host metric is read as duplex, and why the box for it is
  // shown: guessed from its name or !test line, suspected because hosts read
  // past their cables, or set by hand.
  metricUnit,
  packetsOf,
  duplexState(overlay) {
    if (!overlay) return null;
    return {
      on: duplexOf(overlay),
      auto: !!overlay.duplex,
      suspect: duplexSuspect(overlay),
      set: state.traffic.duplex.has(overlay.key),
    };
  },

  // What is taken out, as elements and cables of the current layout.
  takenOut() {
    const els = [];
    for (const key of state.down.els) {
      const el = state.model.byKey.get(key);
      if (el) els.push(el);
    }
    const links = [];
    const keys = cableKeys(state.model);
    for (const key of state.down.links) {
      const link = keys.byKey.get(key);
      if (link) links.push(link);
    }
    return { els, links, size: els.length + links.length };
  },

  // Whether a cable is out: taken out itself, or an end of it is (or is inside
  // something that is).
  isDown(link) {
    if (!state.down.els.size && !state.down.links.size) return false;
    if (state.down.links.has(cableKeys(state.model).byLink.get(link))) return true;
    for (const end of [link.a, link.b]) {
      for (let p = end; p; p = p.parent) if (state.down.els.has(p.key)) return true;
    }
    return false;
  },

  isVisible(node) {
    return !state.hideUnmatched || node.keep;
  },

  // Where a link endpoint is actually painted: the outermost collapsed ancestor
  // -- or rack seen from above (DV-021), which is drawn as one block too --
  // or nothing at all when the element is filtered away.
  drawnEndpoint(node) {
    return drawnAs(node, state.isVisible);
  },

  // Both of these take a *test* name, which two files can share now that a
  // file's overlays are its own. "temp_c>70" means any loaded temp_c.
  //
  // A metric answers to its own name or to its slug -- the name with spaces,
  // slashes and punctuation folded away, which is the only one of the two the
  // filter's grammar can read when the metric is called "iperf Mb/s (out)".
  // The card prints the slug beside the metric so it never has to be guessed.
  hasOverlay(name) {
    const wanted = String(name).toLowerCase();
    for (const overlay of state.overlays.values()) {
      if (overlay.name.toLowerCase() === wanted || overlay.slug === wanted) return true;
    }
    return false;
  },

  // Every measured flow on an element, across loaded overlays. A flow is a
  // host-to-host measurement, not a cable: mx and iperf measure end to end.
  flowsOf(node) {
    const out = [];
    for (const overlay of state.overlays.values()) {
      const flows = overlay.flowsByEl.get(node.key);
      if (flows) for (const flow of flows) out.push({ overlay, ...flow });
    }
    return out;
  },

  readingsOf(name, node, directOnly = false) {
    const out = [];
    const wanted = String(name).toLowerCase();
    for (const overlay of state.overlays.values()) {
      if (overlay.name.toLowerCase() !== wanted && overlay.slug !== wanted) continue;
      if (directOnly && !overlay.direct.has(node.key)) continue;
      const reading = overlayValue(overlay, node);
      if (reading) out.push(reading);
    }
    return out;
  },
};

// The generator's areas: `gen` is the one the panel shows, and the first of
// them until there are more.
state.traffic.areas = [state.traffic.gen];

const canvas = $('view');
const renderer = new Renderer(canvas, state);

let needsDraw = true;
const invalidate = () => { needsDraw = true; };

// Set while a click parses what was typed first (DV-018's showLine): the
// highlight that parse works out is about to give way to the clicked
// element's line, so it must not scroll the tree away from that row.
let litQuiet = false;

// ---------------------------------------------------------------- plan view

// The plan view (DV-021) draws layout=tiles rooms from above. It has nothing
// to draw in a layout without one, so its button is not there at all
// (DV-028): not greyed out, as DV-021 first had it, but hidden, so Tab and a
// screen reader pass it by too. It comes back the moment a tile room does.
//
// The tiles switch in the View menu (DV-039, DV-048) chooses which rooms are
// drawn on their tiles: as the file says, every room -- a room whose line
// says nothing of layout=tiles, or says layout=rows, drawn as if it said
// layout=tiles -- or none, every room in rows, as the same file with
// layout=tiles taken out would be. The file never changes. It is there for
// any layout, since any room can be tiled. With tiling off the plan view has
// nothing to draw, so its button goes too, and P does nothing, until tiling
// is back on. The pack switch under it (DV-048) is there while any room is
// drawn on its tiles: it stands the racks with no tile on free tiles inside
// their room, in place of beside the grid.

const TILES_MODES = ['file', 'all', 'off'];

/**
 * The layout as the tiles switch reads it: with every room tiled, every room
 * a tile room (DV-048). Its warnings are always the file's own, as the file
 * is read, so the warnings panel never changes with the switch. Where tiling
 * every room reads the file otherwise (model.tilesForced), they come from
 * `fileWarnings` -- the warnings of a reading of the same text as the file
 * is -- or from a second reading. A file that tiles every room already is
 * read once.
 */
function parseShown(text, fileWarnings = null) {
  if (state.tiles !== 'all') return parseLayout(text);
  const model = parseLayout(text, { tiles: 'all' });
  if (model.tilesForced) model.warnings = fileWarnings || parseLayout(text).warnings;
  return model;
}

/**
 * Reads the layout again for the tiles switch, when it turns every room's
 * tiling on or back off (DV-048): the same text, so every element has the
 * same path, and what was open or closed, selected, picked, lit or bound to
 * an overlay carries over by its path. The warnings, the editor and the
 * report are left as they are: nothing in the file changed.
 */
function reparseShown() {
  const old = state.model;
  // Read as the file is, the model being left has the file's warnings.
  const model = parseShown(state.layoutText, old.tilesAll ? null : old.warnings);
  for (const el of model.all) {
    const was = old.byKey.get(el.key);
    if (was) el.collapsed = was.collapsed;
  }
  state.model = model;
  syncColour();
  applyNetOverrides(state.model, state.netOverrides);
  state.selected = state.selected ? model.byKey.get(state.selected.key) || null : null;
  state.picked = state.picked.map((p) => model.byKey.get(p.key)).filter(Boolean);
  state.lit = litFor(state.model, { reveal: false });
  renderer.hover = null;
  renderer.hoverCable = null;
  rebindOverlays();
}

let tileRoomCache = { model: null, any: false };

/** Whether the layout has a layout=tiles room, the only kind the plan view changes. */
function hasTileRoom() {
  if (tileRoomCache.model !== state.model) {
    tileRoomCache = { model: state.model, any: state.model.all.some((el) => !!el.tiles) };
  }
  return tileRoomCache.any;
}

function syncPlanButton() {
  const button = $('btn-plan');
  if (!button) return;
  const tiles = hasTileRoom();
  const tiling = tiles && state.tiles !== 'off';
  const wrap = $('opt-tiles-wrap');
  if (wrap) {
    wrap.hidden = !state.model.all.length;
    $('opt-tiles').value = state.tiles;
  }
  const pack = $('opt-pack-wrap');
  if (pack) {
    pack.hidden = !tiling;
    $('opt-pack').checked = state.pack;
  }
  button.hidden = !tiling;
  // Drawn as the two halves of a switch (DV-044), the view in force lit; to
  // a screen reader, the one button it always was, named for what it does.
  button.innerHTML = `<span class="seg-front" data-view="front">${ICONS.front}Front</span>`
    + `<span class="seg-plan" data-view="plan">${ICONS.plan}Plan</span>`;
  button.setAttribute('aria-label', state.plan ? 'Front view' : 'Plan view');
  button.setAttribute('aria-pressed', String(state.plan));
  button.title = state.plan
    ? 'Draw the tile rooms from the front again, each rack with its devices in their slots (P)'
    : 'Draw the tile rooms from above, as a floor plan: each rack the square of its tile (P)';
  // Export plan (DV-025) draws the same rooms, so it is off by the same rule:
  // still shown, greyed out and saying why, where there is no tile room. It
  // draws from the file, not the screen, so tiling turned off leaves it be;
  // with every room tiled (DV-048) it draws every room, as the screen does,
  // and never a rack the pack switch placed, since the file places none.
  const exporter = $('btn-export');
  if (exporter) {
    exporter.disabled = !tiles;
    exporter.title = tiles
      ? 'Save the tile rooms as a floor plan drawing, to scale in millimetres: DXF for a CAD program, or an SVG sheet to print'
      : 'Export plan draws tile rooms, and this layout has none -- set tiles to every room in the View menu to draw its rooms';
  }
}

/**
 * What should stay put on the screen when the view turns, or tiling is turned
 * on or off (DV-039): the selection, where it is in view, else what is under
 * the middle of the canvas -- a device's rack, since a device is not drawn
 * from above. Remembered as a point on the screen and where that point falls
 * in the element's block.
 */
function planAnchor() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const sel = state.selected && renderer.standIn(state.selected);
  if (sel && sel.box) {
    const c = centerOf(sel);
    const sx = (c.x - renderer.camera.x) * renderer.camera.scale;
    const sy = (c.y - renderer.camera.y) * renderer.camera.scale;
    if (sx >= 0 && sy >= 0 && sx <= w && sy <= h) return { el: state.selected, sx, sy, fx: 0.5, fy: 0.5 };
  }
  let hit = renderer.pick(w / 2, h / 2);
  for (let p = hit; p; p = p.parent) if (p.kind === 'rack') { hit = p; break; }
  if (!hit || !hit.box) return null;
  const p = renderer.screenToWorld(w / 2, h / 2);
  const b = hit.box;
  return { el: hit, sx: w / 2, sy: h / 2, fx: (p.x - b.x) / b.w, fy: (p.y - b.y) / b.h };
}

/** Puts the anchor's point back where it was on the screen, at the same zoom. */
function keepAnchor({ el, sx, sy, fx, fy }) {
  const shown = renderer.standIn(el);
  if (!shown || !shown.box) return;
  const b = shown.box;
  const clamp = (f) => Math.min(1, Math.max(0, f));
  const scale = renderer.camera.scale;
  renderer.camera.x = b.x + clamp(fx) * b.w - sx / scale;
  renderer.camera.y = b.y + clamp(fy) * b.h - sy / scale;
}

// ------------------------------------------------------------------ pipeline

// What explainSource gives while it works the answer out.
const EXPLAIN_WORKING = { working: true };

const sharedZScale = () => (state.zShared ? { palette: state.zPalette, zRange: state.zSpread } : null);

/**
 * What the cables take from a card: its palette and direction, its z-score
 * setting and σ range, and the panel's shared z scale -- everything
 * cardScale reads, as one string to key the cable view on.
 */
function cardKey(overlay) {
  if (!overlay) return '';
  const shared = overlay.zShared;
  return JSON.stringify([overlay.palette, !!overlay.invert, overlay.stdMode, overlay.zRange,
    shared ? shared.palette : null, shared ? shared.zRange : null]);
}

/** Mirror the panel's shared z scale onto every overlay, or take it away. */
function applyZScale() {
  const shared = sharedZScale();
  for (const overlay of state.overlays.values()) overlay.zShared = shared;
}

// ------------------------------------------------------------ cable load

/**
 * The metric routed onto the cables: flows routed as measured, or per-host
 * totals with their destinations estimated. `withDown` routes around what is
 * taken out; without it, the same routing with everything in, to compare
 * against. Cached per layout, metric, aggregation, split, spread and what-if.
 */
function modelSource(withDown) {
  const t = state.traffic;
  const overlay = t.key ? state.overlays.get(t.key) : null;
  const kind = overlay ? trafficKind(overlay) : null;
  const metric = overlay && overlay.enabled && kind !== 'cables' && loadable(overlay) ? overlay : null;
  // A metric that does not add up -- a latency, a loss rate -- is averaged
  // on each cable, not loaded onto it: nothing generated or sent as a test
  // can add to an average, so neither rides on it, and the panel says so.
  const averaged = !!(metric && kind === 'flows' && metricUnit(metric, kind).combine === 'mean');
  // With two or more picks, a test flow from the first to the second, and the
  // metric's own flows narrowed to the ones between the picks.
  const picks = state.picked.length >= 2 ? state.picked : null;
  const test = picks && t.test.on && t.test.value > 0 && !averaged ? t.test : null;
  const between = !!(picks && metric && t.betweenOnly);
  // The generator's load: every area of it at once, each on hosts of its
  // own -- `gen` is the area the panel shows.
  const gen = t.gen.on && !averaged ? t.gen : null;
  const held = averaged ? [t.gen.on && 'the load generator', picks && t.test.on && 'the test flow'].filter(Boolean) : [];
  const areas = gen ? t.areas : [];
  if (!metric && !test && !gen) return null;
  const out = withDown ? state.takenOut() : { els: [], links: [], size: 0 };
  const downKey = withDown ? `${[...state.down.els].sort().join('\u0001')}\u0002${[...state.down.links].sort().join('\u0001')}` : '';
  const pickKey = picks && (test || between) ? picks.map((p) => p.key).join('\u0001') : '';
  const testKey = test ? `${test.value}\u0001${test.unit}` : '';
  // Several areas: the hosts each takes, and why they cannot run -- a host
  // two of them take.
  const scope = areas.length > 1 ? areaScope(areas) : null;
  // Incast sends to the first pick, or failing that the selection -- with
  // areas, the first inside the area and in no other.
  const targets = areas.map((a, i) => (TARGETED.has(a.pattern) ? areaTarget(scope, i, [...state.picked, state.selected].filter(Boolean)) : null));
  const target = targets[t.areas.indexOf(gen)] || null;
  const genKey = gen ? JSON.stringify([scope && scope.why, t.areasShare, ...areas.map((a, i) => [a.name, a.pattern, a.value, genUnit(a), a.per, a.peers,
    a.reach, a.hosts, a.seed, targets[i] && targets[i].key, a.from, a.bytes, a.reply, a.hot, a.shift, a.within && splitKey(a)])]) : '';
  // A metric the generator reads: re-read when its file is, so by object.
  const froms = areas.map((a) => (a.from ? genSource(a) : null));
  const from = froms.find(Boolean) || null;
  const duplexKey = metric && kind === 'hosts' ? duplexOf(metric) : null;
  const packets = metric && !averaged ? packetsOf(metric) : null;
  const packetKey = packets ? `${packets.bytes}\u0001${packets.reply}` : '';
  const busy = busySource();
  // The load generator's cores per server holds for the run it makes.
  const cores = gen ? t.cores : 0;
  const pairingKey = JSON.stringify([t.explainLayers, t.explainSeed]);
  const slot = withDown ? 'model' : 'base';
  const c = state.trafficCache[slot];
  if (c && c.overlay === metric && c.layout === state.model && c.agg === (metric && metric.agg) && c.averaged === averaged
      && c.combine === (metric && metric.combine) && c.held === held.join()
      && c.split === t.split && c.connections === t.connections && c.seed === t.seed && c.spread === t.spread && c.down === downKey
      && c.picks === pickKey && c.test === testKey && c.between === between && c.gen === genKey
      && c.froms && c.froms.length === froms.length && froms.every((f, i) => sameSource(c.froms[i], f))
      && c.contention === t.contention && c.duplex === duplexKey
      && c.packets === packetKey && c.busy === busy && c.cores === cores && c.pairing === pairingKey) {
    return c.value;
  }
  // Nothing taken out: the model and its baseline are one routing.
  if (withDown && !out.size) {
    const same = modelSource(false);
    state.trafficCache.model = { ...state.trafficCache.base, down: downKey };
    return same;
  }
  // A test flow or a generated load is in the metric's unit when it rides on
  // top of one; with no metric, the generator's unit is the one, and a test
  // flow's own when it is all there is.
  const unit = metric ? metricUnit(metric, kind) : gen ? testUnit(genBase(genUnit())) : testUnit(test.unit);
  const opts = { split: t.split, connections: t.connections, seed: t.seed, spread: t.spread, down: out, busy, cores };
  const only = between ? betweenPicks(picks) : null;
  let count = 0;
  let total = 0;
  let unresolved = 0;
  let skipped = 0;
  let duplex = false;
  let over = [];

  // What there is to route: the metric's flows, or its per-host totals to
  // estimate from; a generated load; a test flow.
  let metricFlows = [];
  let hosts = null;
  if (metric && kind === 'flows') {
    // An average may be of anything, a value below zero included.
    const f = flowsOf(metric, state.model, { signed: averaged });
    metricFlows = only ? f.flows.filter((flow) => only(flow.src, flow.dst)) : f.flows;
    count = metricFlows.length;
    total = f.flows.length;
    unresolved = f.unresolved;
  } else if (metric) {
    const h = hostsOf(metric, state.model, duplexOf(metric));
    hosts = h.hosts;
    count = hosts.length;
    total = count;
    skipped = h.skipped;
    duplex = h.duplex;
    over = h.over;
  }
  // Per-host totals are sent somewhere: to every other host (gravity, or
  // evenly), or -- by choice, or where every pair would be too many flows to
  // share out -- to each server's peers as the test paired them, the same
  // layers explaining uses. A thousand servers are a million pairs, and a
  // few peers each.
  const allPairs = hosts ? hosts.length * (hosts.length - 1) : 0;
  const byPeers = !!hosts && (t.spread === 'peers' || allPairs * 2 > GEN_LIMITS.flows);
  const pairUp = (list) => (byPeers
    ? pairedFlows(state.model, list, { layers: t.explainLayers, layerSeed: t.explainSeed, split: t.split, only }).flows
    : estimateFlows(list, { spread: t.spread, split: t.split, only }));
  // A packet rate with its packets' size is a bit rate: every request
  // carries its payload and framing, and comes back as a reply of its own
  // size, the other way. Per-host totals are paired first, as the estimate
  // pairs them, so their replies can go back to whoever asked.
  let packetRun = null;
  if (packets && packets.bytes > 0) {
    const req = packetGb(packets.bytes);
    const rep = packets.reply > 0 ? packetGb(packets.reply) : 0;
    packetRun = { ...packets, why: '' };
    if (hosts && rep) {
      metricFlows = pairUp(hosts);
      hosts = null;
    }
    if (hosts) hosts = hosts.map((h) => ({ el: h.el, value: h.value * req, pps: h.value }));
    const both = [];
    for (const flow of metricFlows) {
      both.push({ ...flow, value: flow.value * req, pps: flow.value });
      if (rep) {
        both.push({ ...flow, id: REPLY_IDS + flow.id, src: flow.dst, dst: flow.src, value: flow.value * rep, pps: flow.value, reply: true });
      }
    }
    metricFlows = both;
  }
  let genFlows = [];
  let genRun = null;
  if (gen) {
    const many = areas.length > 1;
    const tags = many ? areaTags(areas) : [''];
    const runs = [];
    let next = 0;
    for (const [i, area] of areas.entries()) {
      const one = generateArea(area, { unit, target: targets[i], from: froms[i], tag: tags[i], why: scope ? scope.why : '' });
      // Each flow an id of its own across every area, its reply's after it.
      if (many) {
        const ids = new Map();
        for (const flow of one.made) ids.set(flow.id, GEN_IDS + next++);
        one.made = one.made.map((flow) => ({ ...flow, id: ids.get(flow.id), area: tags[i] }));
        one.flowsNow = one.flowsNow.map((flow) => ({ ...flow, id: flow.reply ? REPLY_IDS + ids.get(flow.id - REPLY_IDS) : ids.get(flow.id), area: tags[i] }));
        one.run.made = one.made;
      }
      for (const flow of one.flowsNow) genFlows.push(flow);
      runs.push(one.run);
    }
    genRun = many ? mergeRuns(runs, areas.indexOf(gen)) : { ...runs[0], areas: runs };
  }

  /**
   * One area's load: its flows as made (`made`), as they go on the cables
   * (`flowsNow`: sized into bits, each answered by its reply), and its run.
   */
  function generateArea(area, { unit: base, target: aim, from: source, tag, why: refused }) {
    let match = null;
    try { match = compileQuery(area.hosts, state); } catch { match = null; }
    // Read off a metric, each host sends what it measured: a rate as it
    // reads, a percentage as that share of its own NICs.
    const amounts = source ? (el) => {
      if (!source.overlay.direct.has(el.key)) return null;
      const reading = overlayValue(source.overlay, el);
      if (!reading || !reading.numeric || !Number.isFinite(reading.value)) return null;
      return source.percent ? (reading.value / 100) * hostCapacity(state.model, el) : reading.value * source.toGbps;
    } : null;
    // Requests and replies of a size: made in pps, then each request sized
    // into bits and answered by its reply, the other way.
    const sized = genSized(area);
    // Peers only within each group of a split: the groups, or why not.
    const split = area.within && area.split !== 'none' ? genSplit(area) : null;
    const none = (why) => ({ flows: [], hosts: 0, senders: 0, offered: 0, noCapacity: 0, noReading: 0, why });
    const g = refused ? none(refused)
      : area.from && !source ? none('the metric it reads is not loaded and ticked')
        : split && split.why ? none(`the split: ${split.why}`)
          : sized && !(base.toGbps > 0) ? none(`packets of a size are a bit rate, and the cables carry ${base.unit}`)
            : generateFlows(state.model, { ...area, unit: genUnit(area) }, {
              match, target: aim, base: sized ? { toGbps: null, unit: 'pps' } : base, amounts,
              groups: split ? split.groups.map((x) => x.hosts) : null,
            });
    let flowsNow = g.flows;
    let packets = null;
    if (sized && g.flows.length) {
      const req = packetGb(area.bytes) / base.toGbps;
      const rep = area.reply > 0 ? packetGb(area.reply) / base.toGbps : 0;
      flowsNow = [];
      for (const flow of g.flows) {
        flowsNow.push({ ...flow, value: flow.value * req, pps: flow.value });
        if (rep) {
          flowsNow.push({ ...flow, id: REPLY_IDS + flow.id, src: flow.dst, dst: flow.src, value: flow.value * rep, pps: flow.value, reply: true });
        }
      }
      packets = { bytes: area.bytes, reply: area.reply, why: '' };
    }
    const run = {
      ...g, flows: g.flows.length, target: aim, unit: genUnit(area), pattern: area.pattern, value: area.value, per: area.from ? 'host' : area.per,
      from: source ? source.overlay : null, packets, name: area.name, tag, hostsFilter: area.hosts,
      // The flows as made, before sizing, and what their values are: what
      // the run files are written from.
      made: g.flows,
      rate: { toGbps: sized ? null : base.toGbps, unit: sized ? 'pps' : base.unit, sized: sized ? { bytes: area.bytes, reply: area.reply } : null },
      offered: packets ? flowsNow.reduce((sum, flow) => sum + flow.value, 0) : g.offered,
    };
    return { made: g.flows, flowsNow, run };
  }
  let testFlowsNow = [];
  let testRun = null;
  if (test) {
    testFlowsNow = testFlows(picks, test.value);
    testRun = { value: test.value, unit: unit.unit, flows: testFlowsNow.length, from: picks[0], to: picks[1] };
  }

  // Adaptive routing settles on everything at once, since its switches see
  // all of it in their queues: worked out once, and used by every pass --
  // the hover's flows over a cable included.
  if (t.split === 'adaptive' && !averaged) opts.weights = adaptiveWeights(state.model, [...metricFlows, ...genFlows, ...testFlowsNow], opts);

  // Contention: everything routed together, since it all shares the cables,
  // and every full cable shared out. Only a bit rate fills a gbps=.
  let contended = null;
  let contentionWhy = '';
  if (t.contention) {
    if (averaged) contentionWhy = 'an average fills no cable, so nothing is shared out';
    else if (unit.toGbps === null) contentionWhy = `${unit.unit || 'this unit'} cannot fill a cable’s gbps=, so nothing is shared out`;
    else if (!state.model.links.some((link) => link.gbps)) contentionWhy = 'no cable has a gbps= to fill, so nothing is shared out';
    else {
      const pairs = hosts ? pairUp(hosts) : [];
      if (pairs.length > GEN_LIMITS.flows) {
        contentionWhy = `${pairs.length.toLocaleString()} estimated host pairs are too many to share out here`;
      } else {
        contended = contend(state.model, [...metricFlows, ...pairs, ...genFlows, ...testFlowsNow], { ...opts, toGbps: unit.toGbps });
        if (!contended) contentionWhy = 'too many flows to share out here';
      }
    }
  }

  // Every flow routed, kept so a cable can say which of them it carries --
  // with contention, at what each carries. An estimate routed without it has
  // none to name: its pairs are a model, not flows.
  let routed;
  let result;
  let own = null;
  if (contended) {
    result = contended;
    routed = contended.contention.flows;
    if (metric) {
      const mine = routed.filter((flow) => !flow.gen && !flow.test);
      // A reply is its request's flow coming back, not a flow of its own.
      own = { routed: mine.filter((flow) => !flow.reply).length, delivered: mine.reduce((sum, flow) => sum + flow.value, 0) };
    }
  } else {
    // Averaged, a cable's flows are each one flow, counted by the share of
    // it that crosses: what the hover lists, each beside its own value.
    routed = averaged ? metricFlows.map((flow) => ({ ...flow, value: 1, metric: flow.value })) : [...metricFlows];
    result = null;
    if (metric) {
      result = averaged ? averageTraffic(state.model, metricFlows, opts)
        : !hosts ? routeTraffic(state.model, metricFlows, opts)
        : byPeers ? { ...routeTraffic(state.model, pairUp(hosts), opts), estimated: true, hosts: hosts.length }
          : routeEstimate(state.model, hosts, { ...opts, only });
      // The metric's own count, before anything is added on top of it.
      // Every request routed has its reply routed back the same way round.
      own = { routed: packetRun && packetRun.reply && !hosts ? Math.round(result.routed / 2) : result.routed, delivered: result.delivered };
    }
    // Routed even when empty, so the panel has a result to say why.
    if (gen) result = mergeResults(result, routeTraffic(state.model, genFlows, opts));
    if (test) result = mergeResults(result, routeTraffic(state.model, testFlowsNow, opts));
    // Not push(...genFlows): a random generator at a hundred peers makes a
    // hundred thousand flows, and spreading that many arguments overflows
    // the stack.
    for (const flow of genFlows) routed.push(flow);
    for (const flow of testFlowsNow) routed.push(flow);
  }
  const value = {
    overlay: metric, kind: metric ? kind : gen ? 'gen' : 'test', result, loads: result.loads, toGbps: unit.toGbps,
    unit: unit.unit, count, total, unresolved, skipped, between, test: testRun, gen: genRun, own,
    flows: routed, opts, estimated: !!metric && kind === 'hosts', contentionWhy, duplex, over,
    // How per-host totals were paired: to peers as the test paired them, and
    // whether by choice or because every pair was too many.
    pairedBy: byPeers ? (t.spread === 'peers' ? 'choice' : 'size') : null, allPairs,
    packets: packetRun || (genRun && genRun.packets) || null,
    // A metric averaged on each cable, and what is not drawn on top of it.
    averaged, held,
  };
  state.trafficCache[slot] = {
    averaged, combine: metric && metric.combine, held: held.join(),
    overlay: metric, layout: state.model, agg: metric && metric.agg, split: t.split, connections: t.connections, seed: t.seed, spread: t.spread,
    down: downKey, picks: pickKey, test: testKey, between, gen: genKey, froms, contention: t.contention, duplex: duplexKey,
    packets: packetKey, busy, cores, pairing: pairingKey, value,
  };
  return value;
}

/**
 * The generator's unit: as set, or by default a share of each host's NICs
 * where the cables say what they carry, else Gb/s. With a metric loaded that
 * is not a bit rate, its own unit is the only one a load can be added in.
 */
function genUnit(g = state.traffic.gen) {
  const t = state.traffic;
  const overlay = t.key ? state.overlays.get(t.key) : null;
  const metric = addingMetric(overlay);
  const base = metric ? metricUnit(metric, trafficKind(metric)) : null;
  if (base && base.toGbps === null) return base.unit;
  // Read off a metric, a load is in Gb/s.
  if (g.from) return 'Gb/s';
  if (g.unit) return g.unit;
  return state.model.links.some((link) => link.gbps) ? '%' : 'Gb/s';
}

/** The unit a generated load on its own puts on the cables. */
const genBase = (unit) => (unit === '%' || (unit === 'pps' && genSized()) ? 'Gb/s' : unit);

/**
 * Whether the generator sends requests and replies of a size: a packet rate
 * in pps with its packets sized, which loads the cables as a bit rate. Not
 * when it reads a metric, nor on top of one that is not a bit rate.
 */
function genSized(g = state.traffic.gen) {
  if (g.from || !(g.bytes > 0) || genUnit(g) !== 'pps') return false;
  const overlay = state.traffic.key ? state.overlays.get(state.traffic.key) : null;
  const metric = addingMetric(overlay);
  return !metric || metricUnit(metric, trafficKind(metric)).toGbps !== null;
}

/**
 * The metric on the cables that a generated load or a test flow adds to:
 * one loaded and ticked, and not averaged -- an average has nothing to add
 * a load to, so the generator keeps its own unit beside one.
 */
function addingMetric(overlay) {
  if (!overlay || !overlay.enabled || trafficKind(overlay) === 'cables' || !loadable(overlay)) return null;
  const kind = trafficKind(overlay);
  return kind === 'flows' && metricUnit(overlay, kind).combine === 'mean' ? null : overlay;
}

/**
 * What a filter can read besides the layout: the results loaded, ticked or
 * not, and how many elements each covers -- so a filter such as temp_c>70
 * is read again when they change.
 */
function overlayStamp() {
  let stamp = '';
  for (const o of state.overlays.values()) stamp += `${o.key}:${o.enabled ? 1 : 0}:${o.direct ? o.direct.size : 0}|`;
  return stamp;
}

/** What decides a split of the generator's hosts, as a cache key. */
function splitKey(g) {
  return JSON.stringify([g.hosts, g.split, g.splitN, g.splitKind, g.splitRules, g.splitKey, g.splitSeed,
    g.split === 'picks' ? state.picked.map((p) => p.key) : null, overlayStamp()]);
}

/**
 * The load generator's hosts -- those its filter picks -- split as it says
 * (splitHosts): { hosts, groups, left, why }. Taken-out hosts stay in, as
 * they do in the load: the run files drop them, and so do the lists saved.
 */
const splitCache = new Map();
function genSplit(g = state.traffic.gen) {
  const key = splitKey(g);
  const cached = splitCache.get(key);
  if (cached && cached.layout === state.model) return cached.value;
  let value;
  let match = null;
  const filter = (g.hosts || '').trim();
  try {
    if (filter) match = compileQuery(filter, state);
  } catch (err) {
    value = { hosts: [], groups: [], left: 0, why: `the host filter does not read: ${err.message}` };
  }
  if (!value) {
    const hosts = hostsFor(state.model, match).hosts;
    value = {
      hosts,
      ...splitHosts(state.model, hosts, { by: g.split, n: g.splitN, kind: g.splitKind, rules: g.splitRules, key: g.splitKey, seed: g.splitSeed },
        { picks: state.picked, compile: (rule) => compileQuery(rule, state) }),
    };
  }
  if (splitCache.size > 32) splitCache.clear();
  splitCache.set(key, { layout: state.model, value });
  return value;
}

// ------------------------------------------------------------- load areas
// Several loads at once, each an area of the generator's: settings of its
// own on hosts of its own. Never a host in two: that is refused, not
// settled by one area winning, so no host runs two loads at once and no
// area's run touches another's.

/** The hosts an area's filter takes, by filter, once per layout. */
const areaHostCache = new WeakMap();
function areaHosts(filter) {
  let byFilter = areaHostCache.get(state.model);
  if (!byFilter) areaHostCache.set(state.model, (byFilter = new Map()));
  const text = (filter || '').trim();
  const key = `${text}\u0000${overlayStamp()}`;
  let got = byFilter.get(key);
  if (!got) {
    let match = null;
    let why = '';
    try { if (text) match = compileQuery(text, state); } catch (err) { why = err.message; }
    const hosts = why ? [] : hostsFor(state.model, match).hosts;
    got = { hosts, set: new Set(hosts), why };
    if (byFilter.size > 64) byFilter.clear();
    byFilter.set(key, got);
  }
  return got;
}

/**
 * Each area's hosts, and why the areas cannot run: a filter, or a host two
 * of them take. Once per layout and set of filters and names, since the
 * cables ask for it at every redraw.
 */
let scopeCache = null;
function areaScope(areas) {
  const key = JSON.stringify([...areas.map((a) => [a.name, a.hosts]), state.traffic.areasShare, overlayStamp()]);
  if (scopeCache && scopeCache.key === key && scopeCache.layout === state.model) return scopeCache.value;
  const value = scopeOf(areas, areaHosts, state.traffic.areasShare);
  scopeCache = { key, layout: state.model, value };
  return value;
}

/**
 * Each server's CPU busy share, from the metric chosen for it: null with
 * none chosen, or it is not loaded and ticked. Read once per metric object,
 * so the caches above can tell it has not changed by identity.
 */
function busySource() {
  const overlay = state.traffic.busyFrom ? state.overlays.get(state.traffic.busyFrom) : null;
  if (!overlay || !overlay.enabled || !busyable(overlay)) return null;
  const c = state.busyCache;
  if (c && c.overlay === overlay && c.layout === state.model) return c.value;
  const value = busyOf(overlay, state.model);
  state.busyCache = { overlay, layout: state.model, value };
  return value;
}

/**
 * The per-host metric the generator reads, if it is loaded and ticked: a
 * rate, read in Gb/s, or a percentage, read as that share of each host's
 * NICs. Null for anything else.
 */
function genSource(g = state.traffic.gen) {
  const overlay = state.overlays.get(g.from);
  return overlay && overlay.enabled ? readsAsLoad(overlay, duplexOf(overlay)) : null;
}

// Two reads of the generator's metric are one source when they read the
// same overlay the same way: readsAsLoad makes a new object every call.
const sameSource = (a, b) => a === b
  || !!(a && b && a.overlay === b.overlay && a.toGbps === b.toGbps && a.percent === b.percent);

/**
 * A packet-rate metric's packets: each request's payload and its reply's,
 * in bytes, as set here or as the file says (0: not known). Null for a
 * metric that is not in pps.
 */
function packetsOf(overlay) {
  if (!/^\s*pps\s*$/i.test(String(overlay.unit || ''))) return null;
  const set = state.traffic.packets.get(overlay.key);
  return {
    bytes: set ? set.bytes : overlay.bytes || 0,
    reply: set ? set.reply : overlay.replyBytes || 0,
    file: !!overlay.bytes,
  };
}

/** What a metric loads the cables in: its own unit, or Gb/s once its packets are sized. */
function metricUnit(overlay, kind) {
  const p = packetsOf(overlay);
  if (p && p.bytes > 0 && overlay.combine !== 'mean') return { ok: true, toGbps: 1, unit: 'Gb/s', why: '', packets: p };
  return loadUnit(overlay, kind);
}

/** Whether a metric's per-host totals are read as duplex: as set, or as guessed. */
function duplexOf(overlay) {
  const set = state.traffic.duplex.get(overlay.key);
  return set === undefined ? !!overlay.duplex : set;
}

// Hosts that read past their cables one way, read as sent: worked out once
// per metric object, since the file re-binds it when it changes.
const suspectCache = new WeakMap();
function duplexSuspect(overlay) {
  let n = suspectCache.get(overlay);
  if (n === undefined) {
    n = hostsOf(overlay, state.model, false).over.length;
    suspectCache.set(overlay, n);
  }
  return n;
}

function testUnit(unit) {
  const toGbps = bitRate(unit);
  return { ok: true, toGbps, unit, why: '' };
}

/** Interface counters drawn on the cables they measured, cached likewise. */
function countersSource() {
  const key = state.traffic.counters;
  if (!key) return null;
  const overlay = state.overlays.get(key);
  if (!overlay || !overlay.enabled || trafficKind(overlay) !== 'cables' || !loadable(overlay)) return null;
  const c = state.trafficCache.counters;
  if (c && c.overlay === overlay && c.layout === state.model && c.agg === overlay.agg) return c.value;
  const unit = loadUnit(overlay, 'cables');
  const result = countersOf(overlay, state.model);
  const value = {
    overlay, kind: 'cables', result, loads: result.loads, toGbps: unit.toGbps, unit: unit.unit,
  };
  state.trafficCache.counters = { overlay, layout: state.model, agg: overlay.agg, value };
  return value;
}

function recomputeActiveOverlays() {
  state.activeOverlays = [...state.overlays.values()].filter((o) => o.enabled);
}

/** Filter, lay out, bump the topology version, redraw and refresh the panels. */
function refresh({ panels = true, keepCamera = true } = {}) {
  const query = $('filter').value.trim();
  const predicate = compileQuery(query, state);
  const hits = applyFilter(state.model, predicate);

  state.filterActive = predicate !== null;
  state.dimUnmatched = state.filterActive && !state.hideUnmatched;
  $('filter-count').textContent = state.filterActive
    ? `${hits.toLocaleString()} / ${state.model.all.length.toLocaleString()}`
    : `${state.model.all.length.toLocaleString()} elements`;

  if (state.model.root) layout(state.model.root, state.isVisible, { plan: state.plan, tiles: state.tiles !== 'off', pack: state.pack });
  state.version++;
  if (!keepCamera) renderer.fit();
  syncPlanButton();

  if (panels) refreshPanels();
  invalidate();
}

function refreshPanels() {
  recomputeActiveOverlays();
  renderBrowserPanel();
  renderLive(state, $('live'), actions);
  renderBuild(state, $('build'), actions);
  renderTree(state, $('tree'), actions);
  renderOverlays(state, $('overlays'), actions);
  renderNets(state, $('nets'), actions);
  renderLoadGen(state, $('load-gen'), actions, { unit: genUnit() });
  renderCableLoad(state, $('cable-load'), actions);
  renderFindings(state, $('findings'), actions);
  renderHostStatus(state, $('host-status'), actions);
  renderCompare(state, $('compare'), actions);
  renderInspector(state, $('inspector'), actions);
  renderColourBy(state, $('colour-by'), actions);
  syncFoldAll();       // a section shown or hidden changes what "all" is
  $('overlay-hint').textContent = state.activeOverlays.length > 1
    ? `— ${state.activeOverlays.length} shown side by side`
    : '';
}

// ------------------------------------------------------------------- actions

const actions = {
  select(node) {
    state.selected = node;
    if (state.isolateLinks) state.version++;   // the isolated set changed
    // Incast with no pick sends to the selection: what it loads, and every
    // panel that says so, moves with it.
    const g = state.traffic.gen;
    if (g.on && TARGETED.has(g.pattern) && !state.picked.length) refreshPanels();
    else {
      renderInspector(state, $('inspector'), actions);
      renderTree(state, $('tree'), actions);
    }
    invalidate();
  },

  // Ctrl/⌘/Shift-click: add an element to the picks, or take it back out.
  togglePick(node) {
    const at = state.picked.indexOf(node);
    if (at >= 0) state.picked.splice(at, 1);
    else state.picked.push(node);
    state.selected = node;
    refreshPanels();
    invalidate();
  },

  clearPicks() {
    state.picked = [];
    // A test flow belongs to the picks it ran between.
    state.traffic.test.on = false;
    refreshPanels();
    invalidate();
  },

  focus(node) {
    state.selected = node;
    renderer.fit(node, { glide: true });
    refreshPanels();
    invalidate();
  },

  // The plan view (DV-021): every layout=tiles room drawn from above, or from
  // the front again. With `focus`, that element is selected and fitted (a
  // double-click on a rack seen from above shows it from the front). Without,
  // the same place stays on the screen: the selection where it is in view,
  // otherwise whatever is under the middle of the canvas, at the same zoom.
  setPlan(on, { focus = null } = {}) {
    on = !!on;
    if (on && (!hasTileRoom() || state.tiles === 'off')) return;
    if (on === state.plan && !focus) return;
    const anchor = focus ? null : planAnchor();
    state.plan = on;
    if (focus) state.selected = focus;
    refresh();
    if (focus) renderer.fit(focus);
    else if (anchor) keepAnchor(anchor);
    invalidate();
  },

  // The tiles switch (DV-039, DV-048): 'file', the rooms the file says
  // layout=tiles of drawn on their tiles; 'all', every room; 'off', every
  // room in rows, as the file would be with layout=tiles taken out. Only the
  // drawing changes: the file, its warnings and the panels stay as they are.
  // Every room, or back from it, reads the file again (parseShown). Turned
  // off from the plan view -- or to a reading with no tile room in it -- it
  // returns to the front view, which is the only one rows have. The same
  // place stays on the screen, as with setPlan.
  setTiles(mode) {
    if (!TILES_MODES.includes(mode) || mode === state.tiles) return;
    const anchor = planAnchor();
    const reread = (mode === 'all') !== (state.tiles === 'all');
    state.tiles = mode;
    if (reread) {
      reparseShown();
      if (anchor) anchor.el = state.model.byKey.get(anchor.el.key) || null;
    }
    if (mode === 'off' || !hasTileRoom()) state.plan = false;
    refresh();
    if (anchor && anchor.el) keepAnchor(anchor);
    invalidate();
  },

  // The pack switch (DV-048): in every room drawn on its tiles, the racks
  // with no tile stood on free tiles inside the room, or drawn beside the
  // grid as the file leaves them. The same place stays on the screen.
  setPack(on) {
    on = !!on;
    if (on === state.pack) return;
    const anchor = planAnchor();
    state.pack = on;
    refresh();
    if (anchor) keepAnchor(anchor);
    invalidate();
  },

  // A click on an element, in the Structure tree or on the map, selects the
  // line that defines it in Edit layout (DV-018), so what was clicked can be
  // found and changed. Only an editor that is already open: a click never
  // opens one. Its own line only, not the lines indented under it, and the
  // editor takes the cursor so the selection shows -- which is why the next
  // key typed replaces that line until Escape gives the keys back. A ranged
  // line (`node u[01..20]`) stands for every element it makes, so each of
  // them selects that one shared line.
  showLine(node) {
    if (!node || $('editor').hidden) return;
    // Typed within the re-parse delay: the model, and so node.line, is still
    // the text as it was before the edit. Parse it now and find the element
    // again by its path -- the re-parse builds every element afresh and drops
    // the selection the click just made, so that is made again too.
    litQuiet = true;
    let flushed;
    try { flushed = applyEditor.flush(); } finally { litQuiet = false; }
    if (flushed) {
      const again = state.model.byKey.get(node.key);
      if (!again) return;
      node = again;
      state.selected = node;
      refreshPanels();
      invalidate();
    }
    // Lines counted in text the editor is not showing would select the wrong
    // one. Better none.
    if (!node.line || $('editor-text').value !== state.layoutText) return;
    selectEditorLine(node.line);
    // The line's elements are lit at once, the clicked one among them, and
    // it stays the selected one (DV-036). A click never moves the view: what
    // was clicked is where it was clicked.
    syncLit({ reveal: false });
  },

  toggleCollapse(node) {
    if (!node.children.length) return;
    node.collapsed = !node.collapsed;
    refresh();
  },

  setFilter(query) {
    $('filter').value = query;
    refresh({ keepCamera: true });
  },

  appendFilter(term) {
    const input = $('filter');
    const parts = input.value.split(/\s+/).filter(Boolean);
    if (parts.includes(term)) parts.splice(parts.indexOf(term), 1);
    else parts.push(term);
    input.value = parts.join(' ');
    refresh();
  },

  setOverlayEnabled(overlay, enabled) {
    overlay.enabled = enabled;
    if (enabled && overlay.autoDomain) recomputeDomain(overlay, state.model);
    // stdMode, not standardize: a metric standardized only by the panel-wide
    // switch is still standardized, and was arriving with no stats at all.
    if (enabled && overlay.stdMode !== 'off') recomputeStats(overlay, state.model);
    // Its flow layer goes with it: the "draw measured flows" box lives in the
    // overlay's body, which an unticked overlay hides, so leaving it set would
    // keep drawing curves with no visible control to stop them. (This used to
    // hang off the `else` above, so whether a flow layer survived being
    // re-ticked depended on whether the metric happened to be standardized.)
    if (!enabled) overlay.drawFlows = false;
    // Its cable load goes too, for the same reason.
    if (!enabled && state.traffic.key === overlay.key) state.traffic.key = null;
    if (!enabled && state.traffic.counters === overlay.key) state.traffic.counters = null;
    refreshPanels();
    invalidate();
  },

  // How a flow metric's flows combine on a cable: added up, as traffic, or
  // averaged, as a latency. Kept across a reload of the file, as agg= is.
  setOverlayCombine(overlay, combine) {
    overlay.combine = combine === 'mean' ? 'mean' : 'sum';
    overlay.combineSet = true;
    refreshPanels();
    invalidate();
  },

  setOverlayAgg(overlay, agg) {
    overlay.agg = agg;
    clearOverlayCache(overlay);
    if (overlay.autoDomain) recomputeDomain(overlay, state.model);
    // The population is the per-element values, so a different aggregation is
    // a different distribution: the mean and spread have to be measured again.
    // When standardizing is off they are dropped rather than left alone --
    // the two switches deliberately keep stats across an off/on cycle, and a
    // stale set survived that cycle to be reused against different values.
    // Same metric, same settings, z of 1.4 or 4.5 depending on the order the
    // two were clicked.
    if (overlay.stdMode !== 'off') recomputeStats(overlay, state.model);
    else overlay.stats = null;
    refreshPanels();
    invalidate();
  },

  setOverlayStandardize(overlay, mode) {
    overlay.standardize = mode;
    if (overlay.stdMode !== 'off' && !overlay.stats) recomputeStats(overlay, state.model);
    refreshPanels();
    invalidate();
  },

  setZShared(on) {
    state.zShared = on;
    applyZScale();
    refreshPanels();
    invalidate();
  },

  setZScale(field, value) {
    state[field] = value;
    applyZScale();
    refreshPanels();
    invalidate();
  },

  /**
   * Widen the σ range until nothing is left clamped.
   *
   * Past the end of the ramp every element paints the same colour, so an
   * outlier at -4.8σ is indistinguishable from one at -3.1σ -- the
   * difference vanishes exactly where it matters most. With no overlay named
   * this fits the shared scale, which has to reach the furthest point on any
   * standardised metric or the one it cannot reach keeps a flat tail.
   */
  fitZScale(overlay) {
    const reach = (o) => {
      if (!o.stats || !o.stats.sd) return 0;
      return Math.max(Math.abs(o.stats.zMin), Math.abs(o.stats.zMax));
    };
    // A tenth of a sigma of headroom, so the furthest element sits inside
    // the ramp rather than exactly on its last colour.
    const round = (z) => Math.max(0.5, Math.ceil(z * 10) / 10 + 0.1);

    if (overlay) {
      if (!reach(overlay)) return;
      actions.setOverlayField(overlay, 'zRange', round(reach(overlay)));
      return;
    }
    let widest = 0;
    for (const o of state.overlays.values()) {
      if (!isStandardized(o)) continue;
      if (!o.stats) recomputeStats(o, state.model);
      widest = Math.max(widest, reach(o));
    }
    if (widest) actions.setZScale('zSpread', round(widest));
  },

  toggleNotices(open = !state.noticesOpen) {
    state.noticesOpen = open;
    renderNotices(state, $('notices'), $('notices-btn'), actions, jumpToLine);
  },

  setStandardizeAll(mode) {
    state.standardizeAll = mode;
    for (const overlay of state.overlays.values()) {
      overlay.standardizeAll = mode;
      // Stats survive being switched off, so flipping this back and forth
      // costs one pass over the model rather than one per flip.
      if (overlay.stdMode !== 'off' && !overlay.stats) recomputeStats(overlay, state.model);
    }
    refreshPanels();
    invalidate();
  },

  setOverlayField(overlay, field, value) {
    overlay[field] = value;
    refreshPanels();
    invalidate();
  },

  autoDomain(overlay) {
    overlay.autoDomain = true;
    recomputeDomain(overlay, state.model);
    refreshPanels();
    invalidate();
  },

  setIsolateLinks(on) {
    state.isolateLinks = on;
    refreshPanels();
    invalidate();
  },

  setAllNets(enabled) {
    for (const net of state.model.nets.values()) {
      net.enabled = enabled;
      state.netOverrides.set(net.name, enabled);   // survive the next re-parse
    }
    state.version++;          // force the link cache to rebuild
    refreshPanels();
    invalidate();
  },

  setOverlayFlows(overlay, on) {
    overlay.drawFlows = on;
    refreshPanels();
    invalidate();
  },

  // One metric is routed onto the cables at a time, and one set of counters
  // drawn on them: ticking another moves it. Counters go beside a model, so
  // the two can be compared.
  setOverlayTraffic(overlay, on) {
    const slot = trafficKind(overlay) === 'cables' ? 'counters' : 'key';
    if (on) {
      state.traffic[slot] = overlay.key;
      // Show what was just ticked.
      state.traffic.view = slot === 'counters' ? 'measured' : 'model';
    } else if (state.traffic[slot] === overlay.key) {
      state.traffic[slot] = null;
    }
    refreshPanels();
    invalidate();
  },

  clearTraffic() {
    state.traffic.key = null;
    state.traffic.counters = null;
    state.traffic.test.on = false;
    for (const a of state.traffic.areas) a.on = false;
    refreshPanels();
    invalidate();
  },

  setTrafficView(view) {
    state.traffic.view = view;
    refreshPanels();
    invalidate();
  },

  setBetweenOnly(on) {
    state.traffic.betweenOnly = on;
    refreshPanels();
    invalidate();
  },

  // The test flow between the first two picks: its size, its unit (when no
  // metric sets one), and whether it is being sent.
  setTestFlow(changes) {
    Object.assign(state.traffic.test, changes);
    if (changes.on) state.traffic.view = 'model';
    refreshPanels();
    invalidate();
  },

  setTrafficSpread(spread) {
    state.traffic.spread = spread;
    refreshPanels();
    invalidate();
  },

  // The load generator: its pattern, size, unit, peers, reach and hosts, and
  // whether it runs. Running it shows it.
  // Running or not is every area's at once; the rest is the area shown.
  setGen(changes) {
    const { on, ...rest } = changes;
    Object.assign(state.traffic.gen, rest);
    if (on !== undefined) for (const a of state.traffic.areas) a.on = on;
    if (on) state.traffic.view = 'model';
    refreshPanels();
    invalidate();
  },

  // Load areas: another, like the one shown but with no hosts yet (so it
  // asks for some); one gone; which is shown; its name; and one an area for
  // each group of the shown area's split, its hosts the group's own.
  addArea() {
    const t = state.traffic;
    const used = new Set(t.areas.map((a) => a.name));
    let name = 'A';
    for (let k = 0; used.has(name); k++) name = k < 26 ? String.fromCharCode(65 + k) : `area${k - 25}`;
    const area = { ...t.gen, name, hosts: '', split: 'none', within: false };
    t.areas.push(area);
    t.gen = area;
    refreshPanels();
    invalidate();
  },
  removeArea(i) {
    const t = state.traffic;
    if (t.areas.length < 2) return;
    const [gone] = t.areas.splice(i, 1);
    if (t.gen === gone) t.gen = t.areas[Math.min(i, t.areas.length - 1)];
    refreshPanels();
    invalidate();
  },
  showArea(i) {
    const t = state.traffic;
    if (t.areas[i]) t.gen = t.areas[i];
    refreshPanels();
  },
  renameArea(name) {
    const clean = String(name || '').trim().replace(/\s+/g, '_').slice(0, 40);
    if (clean && !state.traffic.areas.some((a) => a !== state.traffic.gen && a.name === clean)) state.traffic.gen.name = clean;
    refreshPanels();
    invalidate();
  },
  areasFromSplit() {
    const t = state.traffic;
    const g = t.gen;
    const sp = genSplit(g);
    if (sp.why || sp.groups.length < 2) return;
    const filter = (g.hosts || '').trim();
    t.areas = sp.groups.map((group) => ({
      ...g, name: group.name, hosts: filter ? `(${filter}) ${group.rule}` : group.rule, split: 'none', within: false,
    }));
    t.gen = t.areas[0];
    refreshPanels();
    invalidate();
  },
  // The areas and why they cannot run together, for the panel; and whether
  // they may share hosts.
  areaState() {
    const t = state.traffic;
    const tags = areaTags(t.areas);
    const scope = t.areas.length > 1 ? areaScope(t.areas) : null;
    return {
      areas: t.areas.map((a, i) => ({ name: a.name, tag: tags[i], hosts: areaHosts(a.hosts).hosts.length, shown: a === t.gen })),
      why: scope ? scope.why : '', share: t.areasShare, shared: scope ? scope.shared : 0,
    };
  },
  setAreasShare(on) {
    state.traffic.areasShare = !!on;
    refreshPanels();
    invalidate();
  },

  // Random take-outs: their settings, a draw (again, with `fresh`, under a
  // new seed), and putting the drawn back. A draw replaces the last one and
  // goes into the what-if beside anything taken out by hand.
  setTakeouts(kind, patch) {
    Object.assign(state.takeouts[kind], patch);
    refreshPanels();
  },
  drawTakeouts(fresh = false) {
    const t = state.takeouts;
    if (fresh) t.seed = (t.seed + 1) >>> 0 || 1;
    const match = {};
    for (const kind of TAKEOUT_KINDS) {
      if (!t[kind].among) continue;
      try { match[kind] = compileQuery(t[kind].among, state) || undefined; } catch { match[kind] = () => false; }
    }
    const drawn = randomTakeouts(state.model, t, t.seed, match);
    for (const key of state.down.random) state.down.els.delete(key);
    state.down.random = new Set();
    for (const kind of TAKEOUT_KINDS) {
      for (const el of drawn[kind]) {
        if (state.down.els.has(el.key)) continue;
        state.down.els.add(el.key);
        state.down.random.add(el.key);
      }
    }
    if (state.down.random.size && state.traffic.view === 'model' && modelSource(false)) state.traffic.view = 'change';
    state.version++;
    refreshPanels();
    invalidate();
  },
  putBackTakeouts() {
    for (const key of state.down.random) state.down.els.delete(key);
    state.down.random = new Set();
    state.version++;
    refreshPanels();
    invalidate();
  },

  // Random peers drawn again.
  rerollGen() {
    state.traffic.gen.seed = (state.traffic.gen.seed + 1) >>> 0 || 1;
    refreshPanels();
    invalidate();
  },

  // What-if: take an element (and everything in it) or one cable out of
  // service, or put it back. The routes and the drawn cables both change, so
  // the topology version moves with it.
  takeOut(thing, out = true) {
    const isLink = thing && thing.a && thing.b && !thing.children;
    const set = isLink ? state.down.links : state.down.els;
    const key = isLink ? cableKeys(state.model).byLink.get(thing) : thing.key;
    if (!key) return;
    if (out) set.add(key);
    else {
      set.delete(key);
      state.down.random.delete(key);
    }
    // Taking something out is asking where its traffic goes.
    if (out && state.traffic.view === 'model' && modelSource(false)) state.traffic.view = 'change';
    state.version++;
    refreshPanels();
    invalidate();
  },

  putAllBack() {
    state.down.els.clear();
    state.down.links.clear();
    state.down.random = new Set();
    state.version++;
    refreshPanels();
    invalidate();
  },

  setTrafficSplit(split) {
    state.traffic.split = split;
    refreshPanels();
    invalidate();
  },

  // What every server is assumed to have sent, for explaining: one layer
  // changed, one added (a copy of the last, at the same share), one taken
  // out, new peers for all, or the Load generator's settings as one layer.
  setExplainLayer(i, patch) {
    const t = state.traffic;
    t.explainLayers = t.explainLayers.map((l, k) => (k === i ? { ...l, ...patch } : l));
    refreshPanels();
    invalidate();
  },
  addExplainLayer() {
    const t = state.traffic;
    t.explainLayers = [...t.explainLayers, { ...t.explainLayers[t.explainLayers.length - 1] }];
    refreshPanels();
    invalidate();
  },
  removeExplainLayer(i) {
    const t = state.traffic;
    if (t.explainLayers.length > 1) t.explainLayers = t.explainLayers.filter((_, k) => k !== i);
    refreshPanels();
    invalidate();
  },
  newExplainPeers() {
    state.traffic.explainSeed = (state.traffic.explainSeed + 1) >>> 0;
    refreshPanels();
    invalidate();
  },
  explainFromGenerator() {
    const t = state.traffic;
    const g = t.gen;
    t.explainLayers = [{ pattern: g.pattern, peers: g.peers, reach: g.reach, shift: g.shift, share: 100 }];
    t.explainSeed = g.seed;
    refreshPanels();
    invalidate();
  },

  // Whether the selected element's cable load shows its own figures or the
  // average of every one in its place, and across which kind of container.
  setExpectedLoad(patch) {
    state.expectedLoad = { ...(state.expectedLoad || { on: false, level: '' }), ...patch };
    refreshPanels();
  },

  // The run files: which tool's are open ('' for none), the run's length,
  // the MTU and the NIC it rides. The NIC is a fleet's, not a run's, so it
  // is kept for next time.
  setProbe(patch) {
    state.probe = { ...state.probe, ...patch };
    refreshPanels();
  },

  // dcprobe's hosts.txt and commands for the layout's hosts, or why they
  // cannot have them; null with no hosts at all. Each host goes with the
  // speed of its fastest NIC, as the layout gives it, and the run's --bind
  // and MTU, so a scan judges the NIC the run will load.
  // The hosts are the load generator's: those its host filter picks, as it
  // picks them, less anything taken out -- the hosts a load would run on.
  probeFiles() {
    if (!hostsFor(state.model).hosts.length) return null;
    // Every area's hosts, with several: each runs a load of its own.
    const areas = state.traffic.areas;
    const filter = areas.map((x) => (x.hosts || '').trim()).filter(Boolean).join(' ; ');
    let picked;
    if (areas.length > 1) {
      const got = areas.map((x) => areaHosts(x.hosts));
      const bad = got.find((x) => x.why);
      if (bad) return { why: `an area’s host filter does not read: ${bad.why}` };
      const all = new Set(got.flatMap((x) => x.hosts));
      picked = hostsFor(state.model).hosts.filter((el) => all.has(el));
    } else {
      let match = null;
      if (filter) {
        try { match = compileQuery(filter, state); } catch (err) {
          return { why: `the load generator’s host filter does not read: ${err.message}` };
        }
      }
      picked = hostsFor(state.model, match).hosts;
    }
    const hosts = state.down.els.size ? picked.filter((el) => !isOut(el)) : picked;
    const out = picked.length - hosts.length;
    if (!hosts.length) {
      return { why: picked.length ? 'every host the load generator picks is taken out' : `the load generator’s host filter (${filter}) picks no hosts` };
    }
    const why = runProblem(hosts);
    if (why) return { why };
    const speed = (el) => {
      let best = 0;
      for (const link of el.links) {
        const net = state.model.nets.get(link.net);
        if (net && net.traffic === false) continue;
        best = Math.max(best, link.gbps || 0);
      }
      return best;
    };
    // Areas sharing hosts each listen on ports of their own: preflight checks them all.
    const scope = areas.length > 1 ? areaScope(areas) : null;
    const ports = scope && scope.share && scope.shared
      ? areas.flatMap((x, k) => Object.values(RUN_PORTS).map((port) => port + AREA_PORT_STEP * k)) : null;
    const files = probeFiles(hosts, {
      speed, bind: state.runFiles.bind, mtu: state.runFiles.mtu, every: state.probe.every, whySlow: state.probe.whySlow,
      model: { text: state.layoutText, name: state.layoutName || 'the layout' }, ports,
    });
    files.notes.unshift(`The load generator’s hosts: ${filter ? `those its filter picks (${filter})` : 'every host, as its filter is empty'}`
      + `${out ? `, less the ${out} taken out` : ''} -- ${hosts.length.toLocaleString()} of them.`);
    return files;
  },

  // A loaded scan, read back into the lists worth a look; null with none.
  probeSummary() {
    if (![...state.overlays.values()].some((o) => PROBE_TESTS.has(o.name))) return null;
    return probeSummary(new Map([...state.overlays.values()].map((o) => [o.name, o])), state.model);
  },

  setRunFiles(patch) {
    state.runFiles = { ...state.runFiles, ...patch };
    if ('bind' in patch) {
      try { localStorage.setItem(BIND_STORE, state.runFiles.bind); } catch { /* not fatal */ }
    }
    refreshPanels();
  },

  // The generated load's run files for one tool, or why there are none:
  // flows to and from anything taken out dropped, since nothing runs there.
  runFilesFor(tool) {
    const view = state.cableView ? state.cableView() : null;
    const run = view && view.model && view.model.gen;
    if (!run || !run.made) return { why: 'run the load generator first' };
    if (run.why) return { why: run.why };
    // Built once a load and setting: a floor's matrix is megabytes, and the
    // panel redraws far more often than any of these change.
    const key = [tool, state.runFiles.seconds, state.runFiles.mtu, state.runFiles.bind, state.traffic.connections, state.traffic.cores,
      [...state.down.els].sort().join('\u0001')].join('\u0002');
    let cached = RUN_FILES_CACHE.get(run);
    if (!cached) RUN_FILES_CACHE.set(run, (cached = new Map()));
    if (!cached.has(key)) cached.set(key, buildRunFiles(tool, view.model));
    return cached.get(key);
  },

  // Hand a file to the browser to save.
  saveText(name, text, type) {
    saveText(name, text, type);
  },

  // Measured against the model: what to compare, and how close is as modeled.
  setCompare(patch) {
    state.compare = { ...state.compare, ...patch };
    refreshPanels();
  },
  compareChoices() {
    return compareChoices();
  },
  comparison() {
    const cmp = comparison();
    return cmp.result ? { ...cmp, summary: compareSummary(cmp) } : cmp;
  },
  // The comparison as overlays: each host, and flow, as a share of the model.
  showComparison() {
    const cmp = actions.comparison();
    if (!cmp.result) return;
    const text = comparisonResults(cmp.result, { summary: cmp.summary, measuredName: cmp.measured.name, modelName: cmp.modelName });
    loadResultsText([{ text, name: 'vs-model.tsv' }]);
  },
  saveComparison() {
    const cmp = actions.comparison();
    if (!cmp.result) return;
    const n = (v) => Math.round(v * 10) / 10;
    const lines = [...cmp.summary, ...cmp.suspects.map((x) => (x.kind === 'place'
      ? `suspect: ${x.el.path}, ${x.side === 'src' ? 'sending' : 'taking in'}: ${n(x.short)} of its ${n(x.short + x.fine)} flows short`
      : `suspect: ${x.kind === 'cable' ? `${x.from.path} to ${x.to.path}` : x.el.path}, ${n(x.short)} of ${x.of} short flows `
        + `${x.kind === 'switch' ? 'pass it' : 'cross it'} and ${n(x.fine)} that kept up`))];
    saveText('vs-model.tsv', comparisonResults(cmp.result, { summary: lines, measuredName: cmp.measured.name, modelName: cmp.modelName }));
  },

  // Which metric says how busy each server's CPU was ('' for their busy=).
  // Which metric says how busy each server's CPU was ('' for their busy=).
  setBusyFrom(key) {
    state.traffic.busyFrom = key || '';
    refreshPanels();
    invalidate();
  },

  // What the servers' stream= does to the generated load: how many flows it
  // holds below what they were asked for at the connections a flow set now,
  // and how many connections a flow would carry every one of them in full.
  // And their cores, each carrying one connection at its stream=: what the
  // busiest server needs for what it sends and takes in, receiving at its
  // rxcost=, and how many servers have fewer -- their cores=, or the cores
  // per server set here. Null with no generated bit rate, or no stream= on
  // its hosts.
  genProcesses() {
    const view = state.cableView ? state.cableView() : null;
    const m = view && view.model;
    if (!m || m.kind !== 'gen' || !m.toGbps) return null;
    const conns = state.traffic.connections;
    const busy = m.opts ? m.opts.busy : null;
    let flows = 0;
    let held = 0;
    let need = 1;
    let least = Infinity;
    const load = new Map();   // host -> [out, in], in Gb/s, as asked
    for (const f of m.flows) {
      // What it asked for: once shared out, `value` is what it carries.
      const asked = f.wanted !== undefined ? f.wanted : f.value;
      if (!(asked > 0)) continue;
      const gbps = asked * m.toGbps;
      let cap = null;
      for (const [el, side] of [[f.src, 0], [f.dst, 1]]) {
        const per = hostLimits(el).stream;
        if (!per) continue;
        if (cap === null || per < cap) cap = per;
        const at = load.get(el) || [0, 0];
        at[side] += gbps;
        load.set(el, at);
      }
      if (!cap) continue;
      flows++;
      if (gbps > cap * conns * (1 + 1e-9)) held++;
      need = Math.max(need, Math.ceil(gbps / cap - 1e-9));
      least = Math.min(least, cap);
    }
    if (!flows) return null;
    // Cores: how many each server's load wants, one a stream= of it.
    let coresNeed = 0;
    let coresHeld = 0;
    let coresHave = Infinity;
    for (const [el, [out, into]] of load) {
      const lim = hostLimits(el, busy, state.traffic.cores);
      const per = lim.stream * (1 - lim.busy);
      if (!(per > 0)) continue;
      const want = Math.ceil((out + into * lim.rxcost) / per - 1e-9);
      coresNeed = Math.max(coresNeed, want);
      if (lim.cores && want > lim.cores) {
        coresHeld++;
        coresHave = Math.min(coresHave, lim.cores);
      }
    }
    return {
      flows, held, need, stream: least, conns,
      cores: { need: coresNeed, held: coresHeld, have: coresHeld ? coresHave : 0, servers: load.size, set: state.traffic.cores },
    };
  },

  setConnections(n) {
    state.traffic.connections = Math.max(1, Math.min(CONNECTION_LIMITS.max, Math.round(Number(n) || 1)));
    refreshPanels();
    invalidate();
  },

  // The most cores the generated load may use on each server, 0 for what
  // their cores= say: each carries one connection at its stream=.
  setCores(n) {
    state.traffic.cores = Math.max(0, Math.min(CORE_LIMIT, Math.round(Number(n) || 0)));
    refreshPanels();
    invalidate();
  },

  // The generator's hosts split into groups, and those groups as host lists
  // to save: a file a group and one grouped file, taken-out hosts left out.
  genSplit() {
    return genSplit();
  },
  splitLists() {
    const sp = genSplit();
    if (sp.why || sp.groups.length < 2) return null;
    const groups = sp.groups.map((g) => ({ name: g.name, hosts: state.down.els.size ? g.hosts.filter((el) => !isOut(el)) : g.hosts }))
      .filter((g) => g.hosts.length);
    const line = (el) => { const { name, addr } = hostToken(el); return addr === name ? name : `${name}=${addr}`; };
    return { files: splitFiles(groups, line), groups };
  },

  // Whether servers with findings are marked on the floor plan.
  setShowFindings(on) {
    state.showFindings = on;
    refreshPanels();
    invalidate();
  },

  // How many rows the busiest-cables and biggest-changes lists show.
  setListed(n) {
    state.traffic.listed = n;
    refreshPanels();
  },

  // Read the loaded per-server metric backwards, and show what explains it.
  setExplain(on) {
    state.traffic.explain = on;
    if (on) state.traffic.view = 'explain';
    else if (state.traffic.view === 'explain') state.traffic.view = 'model';
    refreshPanels();
    invalidate();
  },

  // How bursty the load is, and how long a burst lasts.
  setBurst(burst) {
    state.traffic.burst = Math.max(1, Number(burst) || 1);
    refreshPanels();
    invalidate();
  },

  setBurstLength(us) {
    const n = Number(us);
    state.traffic.burstUs = Number.isFinite(n) && n > 0 ? Math.min(n, 1e6) : 100;
    refreshPanels();
    invalidate();
  },

  // Each cable's figure printed on it, or not.
  setCableLabels(on) {
    state.traffic.labels = !!on;
    refreshPanels();
    invalidate();
  },

  // Whether full cables share out what they carry, or the cables show what
  // the flows offer.
  setContention(on) {
    state.traffic.contention = on;
    refreshPanels();
    invalidate();
  },

  // A packet-rate metric's packets, in bytes: { bytes, reply }, overruling
  // the file's own.
  setPackets(overlay, packets) {
    state.traffic.packets.set(overlay.key, packets);
    refreshPanels();
    invalidate();
  },

  // A per-host metric read as duplex totals -- half sent, half received --
  // or not, overruling the viewer's guess.
  setDuplex(overlay, on) {
    state.traffic.duplex.set(overlay.key, on);
    refreshPanels();
    invalidate();
  },

  // Hashed routing again with a different roll of the dice.
  rerollTraffic() {
    state.traffic.seed = (state.traffic.seed + 1) >>> 0 || 1;
    refreshPanels();
    invalidate();
  },

  setCapacityView(on) {
    state.capacityView = on;
    refreshPanels();
    invalidate();
  },

  setNetEnabled(net, enabled) {
    net.enabled = enabled;
    // Remember the choice by name: every re-parse (each editor keystroke)
    // builds fresh net objects, and without this the checkbox snaps back to
    // the file's default mid-edit.
    state.netOverrides.set(net.name, enabled);
    state.version++;          // force the link cache to rebuild
    invalidate();
  },

  // Removal drops the overlay and its loaded samples entirely; re-loading the
  // results file is the way back, which is cheap since files are append-only.
  removeOverlay(overlay) {
    forgetOverlay(overlay);
    refreshPanels();
    invalidate();
  },

  /**
   * Build a floor plan from the names in the loaded data, on request.
   *
   * Replacing a floor plan that was loaded from a file is a second click:
   * that file is what the data is supposed to be read against, and one
   * mis-click would swap it for a guess.
   */
  buildLayout({ confirmed = false } = {}) {
    const replacingFile = !!state.model.all.length && !state.autoLayout;
    if (replacingFile && !confirmed) {
      state.buildArmed = true;
      refreshPanels();
      return;
    }
    state.buildArmed = false;
    state.notices = [];
    const hosts = loadedHosts();
    if (!hosts.length) {
      note('warn', 'nothing to build a floor plan from: no results are loaded');
      showWarnings();
      refreshPanels();
      return;
    }
    // A signature match is what stops the timed rebuild from redrawing an
    // unchanged floor plan; asked for by hand, it has to build anyway.
    state.autoHosts = '';
    buildLayoutFromData();
    note('note', `floor plan built from the ${plural(hosts.length, 'host')} in the loaded data`
      + (hosts.length >= MAX_BUILT_HOSTS ? ` (the first ${MAX_BUILT_HOSTS.toLocaleString()})` : '')
      + ' — it follows the data from here, and Download .dc in the editor keeps it');
    showWarnings();
  },

  /** Back to no floor plan, leaving the data loaded. */
  dropBuiltLayout() {
    if (!state.autoLayout) return;
    state.buildArmed = false;
    loadLayoutText('', { keepCamera: false });
    refreshPanels();
  },

  setSortOverlays(on) {
    state.sortOverlays = on;
    refreshPanels();
  },

  toggleOverlayGroup(source) {
    if (state.groupsOff.has(source)) state.groupsOff.delete(source);
    else state.groupsOff.add(source);
    refreshPanels();
  },

  /** Everything one results file contributed, dropped together. */
  removeOverlayGroup(source) {
    for (const overlay of [...state.overlays.values()]) {
      if ((overlay.source || '') !== source) continue;
      forgetOverlay(overlay);
    }
    state.groupsOff.delete(source);
    refreshPanels();
    invalidate();
  },

  setAllOverlays(enabled) {
    for (const overlay of state.overlays.values()) {
      overlay.enabled = enabled;
      if (enabled && overlay.autoDomain) recomputeDomain(overlay, state.model);
      else overlay.drawFlows = false;        // as above, for every overlay at once
    }
    refreshPanels();
    invalidate();
  },

  removeAllOverlays() {
    state.rawOverlays.clear();
    state.overlays.clear();
    state.groupsOff.clear();   // no file left to be collapsed
    refreshPanels();
    invalidate();
  },

  // Colour by (DV-031): every device coloured by its group under `key`
  // (kind, name, tag or an attribute), or null for none.
  setColourBy(key) {
    state.colourBy = key || null;
    syncColour();
    refreshPanels();
    invalidate();
  },

  // A group's colour, chosen by hand in the legend: kept for this key and
  // value, in every layout and the next visit. Null gives it back to the
  // automatic colours.
  setGroupColour(value, colour) {
    const key = state.colourBy;
    if (!key) return;
    const mine = { ...(state.colourEdits[key] || {}) };
    if (colour) mine[value] = colour;
    else delete mine[value];
    if (Object.keys(mine).length) state.colourEdits = { ...state.colourEdits, [key]: mine };
    else {
      state.colourEdits = { ...state.colourEdits };
      delete state.colourEdits[key];
    }
    saveColours();
    syncColour();
    refreshPanels();
    invalidate();
  },

  // Every colour chosen by hand for this key, back to the automatic ones.
  resetGroupColours() {
    const key = state.colourBy;
    if (!key || !state.colourEdits[key]) return;
    state.colourEdits = { ...state.colourEdits };
    delete state.colourEdits[key];
    saveColours();
    syncColour();
    refreshPanels();
    invalidate();
  },

  /**
   * Back to an empty viewer: no floor plan, no overlays, nothing drawn. The
   * canvas is blank because the model is empty, not because the drawing was
   * skipped -- "Remove all" only ever cleared the overlays, and left the floor
   * plan sitting there.
   *
   * What survives is the workspace rather than its contents: panel widths and
   * folds, and the folder held open in Files, so the next thing to load is
   * still one click away.
   */
  restart() {
    state.rawOverlays.clear();
    state.overlays.clear();
    state.activeOverlays = [];
    state.groupsOff.clear();
    state.netOverrides.clear();
    state.warnings = [];
    state.notices = [];
    state.noticesOpen = false;
    state.selected = null;
    state.picked = [];
    state.isolateLinks = false;
    state.standardizeAll = 'off';
    state.traffic.key = null;
    state.traffic.counters = null;
    state.traffic.test.on = false;
    for (const a of state.traffic.areas) a.on = false;
    state.down.els.clear();
    state.down.links.clear();
    state.down.random = new Set();
    // Nothing left to reload, so nothing is being followed or re-read. The
    // timer in particular has to stop: it would refill the viewer that was
    // just emptied, seconds later, with no visible reason.
    state.sources.clear();
    state.watch = null;
    state.buildArmed = false;
    state.live.on = false;
    state.live.at = 0;
    state.live.error = '';
    applyLiveTimer();
    $('filter').value = '';
    $('opt-hide').checked = false;
    state.hideUnmatched = false;
    state.colourBy = null;
    loadLayoutText('', { keepCamera: false });
    showWarnings();
  },
};

// -------------------------------------------------------------------- loading

function setCollapseAtKind(kind) {
  if (kind === 'expand') {
    for (const node of state.model.all) node.collapsed = false;
    return;
  }
  let depth = Infinity;
  for (const node of state.model.all) if (node.kind === kind) depth = Math.min(depth, node.depth);
  if (!Number.isFinite(depth)) return;
  for (const node of state.model.all) node.collapsed = node.depth >= depth && node.children.length > 0;
}

// ------------------------------------------------------------- colour by
// DV-031. The groups are worked out here, on every change that can move
// them -- a layout, a key, a colour chosen by hand -- and the theme only
// repaints them, so the renderer never does more than look one up.

const themeNow = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

function syncColour() {
  const key = state.colourBy;
  state.colour = key && state.model.all.length
    ? groupColours(state.model, key, { edits: state.colourEdits[key] || null, theme: themeNow() })
    : null;
}

function saveColours() {
  try { localStorage.setItem(COLOUR_STORE, JSON.stringify(state.colourEdits)); } catch { /* not fatal */ }
}

function loadLayoutText(text, { keepCamera = false, name = '', generated = false } = {}) {
  // A net tick belongs to the floor plan it was made on. It has to outlive a
  // re-parse -- the editor re-parses on every keystroke and builds fresh net
  // objects -- but not a different file: untick `mgmt` on one layout and the
  // next one's `net mgmt show=yes` arrived hidden, its own instruction
  // overruled by a decision about a document it has nothing to do with.
  keepNetOverrides(state.netOverrides, name, state.layoutName);
  state.layoutText = text;
  state.layoutName = name;
  // A written floor plan is the floor plan. Anything generated from hostnames
  // is a stand-in that the next batch of hosts may replace, and this is the
  // one place that can tell the two apart.
  state.autoLayout = generated;
  if (!generated) state.autoHosts = '';
  state.model = parseShown(text);
  // Colour by is a way of looking, not part of the file: it carries over
  // to the next layout, and its groups are worked out again for this one.
  syncColour();
  // The user's own panel toggles outlive the re-parse; a net the file no
  // longer declares just drops its stale entry.
  applyNetOverrides(state.model, state.netOverrides);
  state.selected = null;
  // The highlight is the new model's, worked out before the panels are drawn
  // so the tree is drawn once; or none, while the editor shows other text.
  state.lit = litFor(state.model, { reveal: litQuiet ? false : 'tree' });
  // Picks follow their paths through a re-parse -- every keystroke in the
  // editor is one -- and the ones whose element is gone drop out.
  state.picked = state.picked.map((p) => state.model.byKey.get(p.key)).filter(Boolean);
  state.warnings = [...state.model.warnings];
  // An empty model has the parser's placeholder title, which is not a name
  // for anything -- an emptied viewer reads as the viewer, as it does before
  // the first file arrives.
  const named = state.model.all.length ? state.model.title : 'Datacenter Layout Viewer';
  $('title').textContent = named;
  document.title = state.model.all.length ? `${named} — Layout Viewer` : named;
  // The empty sheet's welcome (DV-044) is there until a layout is.
  $('welcome').hidden = state.model.all.length > 0;

  if (state.model.all.length > AUTO_COLLAPSE_ABOVE) setCollapseAtKind('rack');
  rebindOverlays();
  refresh({ keepCamera });
  showWarnings();
  syncEditor();
  // A layout dropped with the editor open has only now put its text there.
  syncLit({ reveal: litQuiet ? false : 'tree' });
  revealLitRow();
}

const countSamples = (overlays) => {
  let n = 0;
  for (const o of overlays.values()) n += o.samples.length;
  return n;
};

/**
 * Which overlay group a file's metrics are filed under, for files that merge.
 *
 * Every other format keys an overlay by file *and* test, deliberately: two
 * files handed over together are two things to compare. A wide TSV is the
 * other case -- one dashboard split across files, one per host or one per
 * metric, written by whatever is sampling -- and there a column of the same
 * name in two of them is one metric with the samples of both. The folder is
 * the unit that combines, so two folders of tables stay two dashboards.
 *
 * Only the wide reader consults this; a results or JSON file ignores it and
 * stays keyed by its own name, exactly as before.
 */
function mergeGroupFor(name) {
  const at = String(name || '').lastIndexOf('/');
  // The folder, not a guess at what the files in it are called: the tables of
  // a dashboard are as often `today.log` or `run47` as `run.tsv`, and a group
  // header naming an extension none of them has is a label that lies.
  return `${at < 0 ? '' : name.slice(0, at + 1)}*`;
}

/**
 * @param files [{ text, name, append }] -- the name groups the overlays in the
 *   panel; `append` adds the file's records to the ones it already brought,
 *   for a caller that has worked out which of them are new.
 */
function loadResultsText(files, { replace = false, quiet = false } = {}) {
  if (replace && state.rawOverlays.size) {
    note('note', `replaced the ${plural(state.rawOverlays.size, 'metric')} loaded before: `
      + 'a layout arrived with these results, and a new floor plan starts clean');
  }
  if (replace) state.rawOverlays = new Map();

  // One file at a time, so the report can say what each of them did.
  for (const file of files) {
    const name = file.name || '';
    // Tailing is a property of the reading, not of the file: with "last 500
    // records" set, every way in reads the end of the table and nothing else.
    // Here rather than at each caller, so a drop, a click, a URL and a timed
    // reload cannot end up disagreeing about what is loaded.
    if (state.live.tail > 0) file.text = tailRecords(file.text, state.live.tail);
    // A file's overlays are that file's. Loading it again replaces what it
    // brought last time rather than appending to it -- the format is
    // append-only, so a second read of the same file would otherwise count
    // every sample twice. (A wide TSV shares its overlays with the rest of
    // its folder, so what is dropped there is its samples, not the metric.)
    //
    // Unless the caller has already done that arithmetic: a live refresh in
    // append mode hands over only the records this file has gained since it
    // was last read, and those are added to what it brought before.
    const replaced = file.append ? 0 : dropSource(name);

    const beforeSamples = countSamples(state.rawOverlays);
    const warnings = [];
    parseResults(file.text, state.rawOverlays, warnings, name, { group: mergeGroupFor(name) });

    const fresh = [];
    let wide = false;
    for (const overlay of state.rawOverlays.values()) {
      if ((overlay.source || '') === name) { fresh.push(overlay.name); continue; }
      if (overlay.wide && overlay.lastFile === name) { fresh.push(overlay.name); wide = true; }
    }
    push(resultsFileNotice(name, {
      fresh,
      reloaded: replaced,
      samples: countSamples(state.rawOverlays) - beforeSamples,
      warnings,
      wide,
    }));
    // Not push(...warnings): a broken generator can produce one warning per
    // line, and spreading that many arguments overflows the stack.
    for (const w of warnings) state.warnings.push(prefixed(name, w));
  }

  sweepEmpty();
  if (files.some((file) => file.append)) pruneAccumulated();

  // A plan built from the data follows the data: a host that starts reporting
  // gets a place on the floor without being asked for twice.
  if (!refreshBuiltLayout({ quiet })) {
    rebindOverlays();
    refresh();
  }
  showWarnings({ open: !quiet });
}

/**
 * Every host the loaded data mentions, in every format, including the far end
 * of a measured flow.
 *
 * Read back off the samples rather than remembered from the parse: a reload
 * replaces a file's samples, a metric can be removed by hand, and a plan built
 * from these has to follow what is actually loaded now. A results file's
 * targets are paths through a floor plan somebody wrote, and they carry their
 * structure with them -- `DH1/A/R01/u05` is a room, a row, a rack and a
 * machine -- so this is not only for tables.
 */
const MAX_BUILT_HOSTS = 50000;

function loadedHosts() {
  const hosts = new Map();
  const add = (name) => {
    if (!name || hosts.size >= MAX_BUILT_HOSTS) return;
    const key = String(name).toLowerCase();
    if (!hosts.has(key)) hosts.set(key, String(name));
  };
  for (const overlay of state.rawOverlays.values()) {
    for (const sample of overlay.samples) {
      add(sample.target);
      if (sample.meta && sample.meta.peer) add(sample.meta.peer);
    }
  }
  return [...hosts.values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/**
 * Build a floor plan out of the names in the loaded data.
 *
 * Only ever on request -- from the button in the Structure panel, or from the
 * refresh below keeping a plan that was asked for in step with new hosts. A
 * viewer that invents a floor plan because a file arrived would be guessing
 * at the one thing the .dc file exists to state.
 *
 * Returns true when it loaded a layout, which has already refreshed
 * everything.
 */
function buildLayoutFromData({ quiet = false } = {}) {
  const hosts = loadedHosts();
  if (!hosts.length) return false;
  const signature = hosts.join('\n');
  // Rebuilding on every reload would throw away collapse state and the camera
  // twenty times a minute for a dashboard whose hosts never change.
  if (state.autoLayout && signature === state.autoHosts) return false;
  const first = !state.model.all.length;
  // loadLayoutText starts the warning list again from the layout's own, which
  // is right when a file is opened and wrong here: the warnings this load has
  // already collected are about the data that asked for this plan.
  const carried = state.warnings.slice();
  // loadLayoutText shows the report as it goes, and on a timed reload the
  // report is exactly what must not open itself over the floor plan. The
  // caller renders it again either way, a moment later.
  const wasOpen = state.noticesOpen;
  loadLayoutText(layoutFromHosts(hosts), { keepCamera: !first, generated: true });
  if (quiet) state.noticesOpen = wasOpen;
  state.warnings = carried.concat(state.model.warnings);
  state.autoHosts = signature;
  return true;
}

/**
 * Keep a built plan in step with the data. Does nothing to a floor plan that
 * came from a file, and nothing at all until one has been built.
 */
function refreshBuiltLayout({ quiet = false } = {}) {
  if (!state.autoLayout) return false;
  return buildLayoutFromData({ quiet });
}

function showWarnings({ open = true } = {}) {
  // A load with a problem opens the report itself. Anything less and a
  // dropped file is still something you have to go looking for -- except on a
  // timed reload, where a file that is briefly half-written would reopen the
  // report over the floor plan every few seconds. There the chip still counts
  // them; it just waits to be clicked.
  if (open && state.notices.some((n) => n.level === 'warn')) state.noticesOpen = true;
  renderWarnings($('structure'), state.warnings, jumpToLine);
  renderNotices(state, $('notices'), $('notices-btn'), actions, jumpToLine);
}

const note = (level, text, lines) => state.notices.push({ level, text, lines: lines || [] });
const push = (notice) => state.notices.push(notice);
// After a floor plan's notice: why its cables were slow to wire, if they were.
const pushSlowLinks = (name) => {
  const slow = slowLinksNotice(name, state.model.linkStats, state.model.all.length);
  if (slow) push(slow);
};

/**
 * Drop one overlay from both maps. `key` is what they are keyed by -- file
 * and test, since two files may carry the same test -- and `name` is only a
 * label. Removing by name deleted nothing at all, so the × on a metric card
 * did nothing while the × on its file's header worked. One function, so the
 * two removal paths cannot disagree again.
 */
function forgetOverlay(overlay) {
  forget(overlay, { raw: state.rawOverlays, overlays: state.overlays, groupsOff: state.groupsOff });
}

/**
 * Forget everything one file contributed. Returns how many metrics went.
 *
 * Two shapes to undo, because two shapes were loaded. A results or JSON file
 * owns its overlays outright, so they are deleted. A wide TSV shares its
 * overlays with the rest of its folder, so what belongs to this file is the
 * samples tagged with it -- dropping the metric would take the other files'
 * readings with it, and leaving the samples would count every row twice on
 * the next reload, which is the whole reason a reload drops anything at all.
 */
function dropSource(name) {
  if (!name) return 0;
  let gone = 0;
  for (const [key, overlay] of [...state.rawOverlays]) {
    if ((overlay.source || '') === name) {
      state.rawOverlays.delete(key);
      gone++;
      continue;
    }
    if (!overlay.wide) continue;
    const kept = overlay.samples.filter((sample) => !(sample.meta && sample.meta.file === name));
    if (kept.length === overlay.samples.length) continue;
    // Emptied or not, this file had rows in here, and the report counts the
    // metrics a re-read replaced rather than the ones it deleted.
    overlay.samples = kept;
    gone++;
    // An overlay left empty is left in place, holding its position in the
    // panel, until the whole load has been read: the file being re-read is
    // about to put its rows back, and deleting it here would re-add it at the
    // end of the list. A dashboard reloading every ten seconds would
    // otherwise shuffle its own cards every ten seconds. sweepEmpty removes
    // the ones that really did go.
  }
  return gone;
}

// A dashboard that appends runs for days, and nothing about "reload every ten
// seconds" says "and use all the memory in the machine". This is a ceiling,
// not a setting: past it the oldest samples of that metric go, which is the
// rolling window a live view wants anyway. It is high enough that a metric
// sampled once a second per host across a hundred hosts reaches it in about
// an hour of accumulation.
const MAX_KEPT_SAMPLES = 400000;
let prunedOnce = false;

function pruneAccumulated() {
  for (const overlay of state.rawOverlays.values()) {
    if (overlay.samples.length <= MAX_KEPT_SAMPLES) continue;
    overlay.samples = overlay.samples.slice(overlay.samples.length - MAX_KEPT_SAMPLES);
    if (prunedOnce) continue;
    prunedOnce = true;
    note('note', `a metric reached ${MAX_KEPT_SAMPLES.toLocaleString()} accumulated samples — `
      + 'the oldest are being dropped as new ones arrive, so the view is a rolling window');
  }
}

/**
 * Metrics that a load left with nothing in them. A column that is no longer
 * written anywhere -- the last file carrying it re-read without it, or
 * removed from the folder -- is a metric that is no longer measured, and a
 * card that reads as measured-but-empty is worse than no card.
 */
function sweepEmpty() {
  for (const [key, overlay] of [...state.rawOverlays]) {
    if (overlay.wide && !overlay.samples.length) state.rawOverlays.delete(key);
  }
}

/** Rebuild bound overlays against the current model, keeping display settings. */
function rebindOverlays() {
  const previous = state.overlays;
  const next = new Map();
  for (const [key, raw] of state.rawOverlays) {
    const bound = bindOverlay(raw, state.model);
    const old = previous.get(key);
    if (old) {
      Object.assign(bound, {
        enabled: old.enabled,
        agg: old.agg,
        // How its flows combine on a cable, where the card chose it.
        ...(old.combineSet ? { combine: old.combine, combineSet: true } : {}),
        palette: old.palette,
        invert: old.invert,
        autoDomain: old.autoDomain,
        standardize: old.standardize,
        zRange: old.zRange,
        min: old.autoDomain ? bound.min : old.min,
        max: old.autoDomain ? bound.max : old.max,
      });
    }
    // A metric loaded while "standardize all" is on is standardized too, and
    // joins the shared colour scale on the same terms.
    bound.standardizeAll = state.standardizeAll;
    bound.zShared = sharedZScale();
    if (bound.stdMode !== 'off') recomputeStats(bound, state.model);
    next.set(key, bound);
  }
  state.overlays = next;
  recomputeActiveOverlays();
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status} ${res.statusText}`);
  return res.text();
}

// Nothing loads on its own: the viewer starts empty, and layouts arrive from
// the ?layout=/?results= URL parameters, the Load files… button, drag and
// drop, or the built-in editor.
/** What a fetched file is called: its path, read against the page's address (keep.js). */
const urlLabelOf = (url) => urlLabel(url, location.href);

async function boot() {
  const params = new URLSearchParams(location.search);
  // ?view=plan opens the layout=tiles rooms seen from above (DV-021). A value
  // that is neither view is reported once the load has said what it has to.
  const view = params.get('view');
  const which = view === null ? 'front' : view.trim().toLowerCase();
  // ?tiles=off opens with tiling off (DV-039): every layout=tiles room drawn
  // in rows. It wins over ?view=plan, which then has nothing to draw.
  // ?tiles=all opens with every room tiled (DV-048), and ?tiles=on is the
  // default, as the file says.
  const tilesParam = params.get('tiles');
  const tilesSaid = tilesParam === null ? 'on' : tilesParam.trim().toLowerCase();
  if (tilesSaid === 'off') state.tiles = 'off';
  if (tilesSaid === 'all') state.tiles = 'all';
  if (which === 'plan' && state.tiles !== 'off') state.plan = true;
  // ?pack=on opens with the racks that have no tile packed into their rooms (DV-048).
  const packParam = params.get('pack');
  const packSaid = packParam === null ? 'off' : packParam.trim().toLowerCase();
  if (packSaid === 'on') state.pack = true;
  // ?colorby=role opens with the devices coloured by role (DV-031): kind,
  // name, tag, or any attribute. One no device has is reported, the same way.
  const colourBy = (params.get('colorby') ?? params.get('colourby') ?? '').trim();
  if (colourBy) state.colourBy = colourBy;
  const reportView = () => {
    reportColourBy();
    reportTiles();
    if (which === 'plan' && tilesSaid === 'off') {
      note('warn', `?view=${view}: the plan view draws the layout=tiles rooms from above, and ?tiles=${tilesParam} draws `
        + 'them in rows -- the front view is drawn');
      showWarnings();
      return;
    }
    if (which === 'plan' || which === 'front') return;
    note('warn', `?view=${view}: not a view -- write ?view=plan, or ?view=front (the default); the front view is drawn`);
    showWarnings();
  };
  const reportTiles = () => {
    if (!['on', 'off', 'all'].includes(tilesSaid)) {
      note('warn', `?tiles=${tilesParam}: not a setting -- write ?tiles=off, ?tiles=all, or ?tiles=on (the default); `
        + 'the layout=tiles rooms are drawn on their tiles');
      showWarnings();
    }
    if (packSaid === 'on' || packSaid === 'off') return;
    note('warn', `?pack=${packParam}: not a setting -- write ?pack=on, or ?pack=off (the default); `
      + 'racks with no tile are drawn beside the grid');
    showWarnings();
  };
  const reportColourBy = () => {
    if (!colourBy || !state.model.all.some(isDevice)) return;
    if (state.colourChoices().some((c) => c.key === colourBy)) return;
    const attrs = state.colourChoices().map((c) => c.key).filter((k) => !GROUP_KINDS.includes(k));
    const what = colourBy === 'tag' ? 'a tag' : `${colourBy}=`;
    note('warn', `?colorby=${colourBy}: no device here has ${what} -- every device is drawn plain; `
      + `group them by kind, name or tag${attrs.length ? `, or by ${attrs.slice(0, 4).join(', ')}` : ''}`);
    showWarnings();
  };
  const layoutUrl = params.get('layout');
  const resultUrls = (params.get('results') || '').split(',').filter(Boolean);
  // ?results= on its own is a load now: a wide TSV brings the hosts *and* the
  // floor plan, so a dashboard is one parameter. Requiring a layout beside it
  // used to leave that URL showing an empty viewer with no word about why.
  if (!layoutUrl && !resultUrls.length) {
    refresh({ keepCamera: false });
    syncEditor();
    reportView();
    return;
  }

  // A URL load is a load: it reports like one. Without this the report knew
  // about ?results= but never about the ?layout= beside it, so a layout with
  // warnings arrived with nothing in the chip to say so.
  if (layoutUrl) {
    const layoutName = urlLabelOf(layoutUrl);
    try {
      loadLayoutText(await fetchText(layoutUrl), { name: layoutName });
      state.sources.set(layoutName, { kind: 'url', url: layoutUrl, layout: true });
      push(layoutNotice(layoutName, state.model.all.length, state.model.warnings));
      pushSlowLinks(layoutName);
    } catch (err) {
      note('warn', `${layoutName}: could not be fetched -- ${err.message}`);
      state.warnings.push(`could not load layout: ${err.message}`);
      showWarnings();
      refresh();
      reportView();
      return;
    }
  }

  const texts = [];
  for (const url of resultUrls) {
    const name = urlLabelOf(url);
    try {
      texts.push({ text: await fetchText(url), name });
      // Fetched files reload like opened ones: a dashboard served from a
      // directory of TSV files is the same dashboard as one read off a disk.
      state.sources.set(name, { kind: 'url', url, layout: false });
    } catch (err) {
      note('warn', `${name}: could not be fetched -- ${err.message}`);
      state.warnings.push(`could not load results: ${err.message}`);
    }
  }
  if (texts.length) loadResultsText(texts, { replace: adoptRunModel(texts, { layoutArrived: !!layoutUrl }) });
  else { refresh(); showWarnings(); }

  // `&build=1` asks for the floor plan to be read out of the names, which is
  // what makes a link to a folder of tables a dashboard somebody else can
  // open. It is the button, written into the URL -- never the default.
  if (params.get('build') && !layoutUrl && state.rawOverlays.size) actions.buildLayout();
  reportView();
}

// ---------------------------------------------------------------- picking
// A plain <input type="file"> cannot say where to open: the starting
// directory is the browser's to choose. The File System Access API can, so
// where it exists (Chromium) the picker reopens where it last left off, and
// everywhere else the plain input still runs.

const HANDLE_DB = 'dcviewer';
const HANDLE_KEY = 'lastPick';
const DIR_KEY = 'lastDir';

function handleStore(mode) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(HANDLE_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('handles');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('handles', mode);
      resolve(tx.objectStore('handles'));
    };
  });
}

async function rememberedHandle(key = HANDLE_KEY) {
  try {
    const store = await handleStore('readonly');
    return await new Promise((resolve) => {
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;      // private window, or a browser refusing IndexedDB
  }
}

async function rememberHandle(handle, key = HANDLE_KEY) {
  try {
    const store = await handleStore('readwrite');
    store.put(handle, key);
  } catch { /* not remembering is not a failure worth reporting */ }
}

async function pickFiles() {
  if (!window.showOpenFilePicker) { $('filepicker').click(); return; }
  const opts = {
    // Chromium keeps a directory per id, so this picker never lands in
    // whatever folder some other page on the origin used last.
    id: 'dc-layout-files',
    multiple: true,
    // The dialog's own "All Files" option stays available beside this, which
    // is what opens a table called `today.log` or `run47`: the extensions here
    // are the common ones, not the readable ones.
    types: [{
      description: 'Layouts and results',
      accept: {
        'text/plain': ['.dc', '.layout', '.tsv', '.csv', '.txt', '.tab', '.ndjson',
                       '.json', '.jsonl', '.results', '.log', '.dat', '.data', '.out'],
      },
    }],
  };
  // A file handle starts the picker in the directory that holds it, which
  // survives a restart where the per-id memory may not.
  const last = await rememberedHandle();
  if (last) opts.startIn = last;

  let handles;
  try {
    handles = await window.showOpenFilePicker(opts);
  } catch (err) {
    if (err && err.name === 'AbortError') return;         // dismissed, not broken
    $('filepicker').click();                              // anything else: fall back
    return;
  }
  if (!handles.length) return;
  rememberHandle(handles[0]);
  ingestFiles(asItems(await Promise.all(handles.map((h) => h.getFile()))));
}

const isLayoutFile = (name) => /\.(dc|layout)$/i.test(name);

/**
 * What a file is called once it is loaded. Overlays are grouped under it, and
 * re-reading a file replaces what it brought last time -- so two different
 * files must never share one, or the second silently throws the first away.
 * A folder drop carries a path; the file picker and a plain drop do not, and
 * there the name is genuinely all there is to go on.
 */
const labelOf = (file) => file.webkitRelativePath || file.name;

const asItems = (files) => [...files].map((file) => ({ file, label: labelOf(file) }));

/**
 * A run file the load generator made carries the layout it was made on, and
 * says so: load that layout with the readings, so they land on the floor
 * plan they were measured against. Nothing to ask when the viewer is empty,
 * holds only a stand-in built from hostnames, or already holds that very
 * layout; when it holds another, ask first -- the layout in the viewer, and
 * any edit not yet saved, would go. A layout that arrived in the same load
 * is the user's choice and stays. True when a layout was loaded.
 */
function adoptRunModel(results, { layoutArrived = false } = {}) {
  const made = [];
  for (const r of results) {
    const stamp = readStamp(r.text);
    if (!stamp) continue;
    made.push({ name: r.name, stamp });
    const said = runSaid(stamp);
    if (said) note('note', `${r.name}: ${said}`);
  }
  const usable = [];
  for (const m of made) {
    const model = m.stamp.model;
    if (!model) continue;
    if (model.intact) usable.push(m);
    else {
      note('warn', `${m.name}: the layout it carries ${model.complete ? 'no longer matches its sha256 -- edited since it was written' : 'is cut short'}, `
        + 'so it was not loaded');
    }
  }
  if (!usable.length) return false;
  const shas = [...new Set(usable.map((m) => m.stamp.model.sha256))];
  if (shas.length > 1) {
    note('warn', `these results were made on ${shas.length} different layouts (${usable.map((m) => m.name).join(', ')}), `
      + 'so none of them was loaded in place of the one here');
    return false;
  }
  const { name, stamp: { model, run } } = usable[0];
  const label = model.name || 'model.dc';
  const which = `${label}, sha256 ${model.sha256.slice(0, 12)}…`;
  const here = state.layoutText.trim() ? layoutSha(state.layoutText) : '';
  if (here === model.sha256) {
    note('note', `${name}: made on this very layout (${which})`);
    return false;
  }
  if (layoutArrived) {
    note('warn', `${name}: made on another layout (${which}) than ${state.layoutName || 'the one loaded with it'}, which stays: `
      + 'you loaded it with them');
    return false;
  }
  const ask = state.model.all.length > 0 && !state.autoLayout;
  // Both named by their sha256, since an edited layout keeps its file's name.
  const current = `${state.layoutName || 'from the editor'}, sha256 ${here.slice(0, 12)}…`;
  if (ask && !window.confirm(`${name} was made on another layout than the one in the viewer: ${which}`
    + `${run.made ? `, made ${run.made}` : ''}.\n\nLoad that layout in place of this one (${current})? `
    + 'This one goes, with any edit not saved -- Cancel keeps it, and the results load onto it.')) {
    note('warn', `${name}: made on another layout (${which}); you kept ${state.layoutName || 'the one in the viewer'}, `
      + 'so its readings may land on elements that are not the ones they were measured on');
    return false;
  }
  loadLayoutText(model.text, { name: label });
  push(layoutNotice(label, state.model.all.length, state.model.warnings));
  pushSlowLinks(label);
  note('note', `${label}: the layout ${name} was made on (sha256 ${model.sha256.slice(0, 12)}…), loaded from it`);
  return true;
}

/** A run file's stamp in a line: what made it and when, and when and where it ran. */
function runSaid(stamp) {
  const { run, ran } = stamp;
  const parts = [];
  if (run.made || run.viewer) parts.push(`made ${run.made || ''}${run.viewer ? ` by ${run.viewer}` : ''}${run.tool ? ` for ${run.tool}` : ''}`.replace(/\s+/g, ' ').trim());
  if (ran.started || ran.finished) parts.push(`ran ${ran.started || '?'} to ${ran.finished || '?'}${ran.host ? ` on ${ran.host}` : ''}`);
  const tools = Object.entries(ran).filter(([k]) => !['started', 'finished', 'host'].includes(k)).map(([, v]) => v).filter(Boolean);
  if (tools.length) parts.push(tools.join(', '));
  return parts.join('; ');
}

async function ingestFiles(items) {
  state.notices = [];               // the report covers this load, not the last
  const layouts = [];
  const results = [];
  const clashed = uniqueLabels(items);
  for (const { file, label, entry } of items) {
    let text;
    try {
      text = await file.text();
    } catch (err) {
      note('warn', `${label}: could not be read — ${err.message}`);
      continue;
    }
    // The name settles it when the name says something -- `.dc`, or any of the
    // extensions a data file is normally given. When it says nothing, the
    // first line does: a file called `floor` that opens with `dc DC1` is a
    // floor plan, and reading it as results would find nothing in it and say
    // so about the wrong thing.
    const layout = isLayoutFile(file.name)
      || (!namedAsData(file.name) && looksLikeLayout(text));
    // What this file was opened through, so it can be opened again. A live
    // dashboard is these same files re-read on a timer, and a File object
    // handed over by the picker is a snapshot -- the handle behind it is what
    // reads the version on disk now.
    state.sources.set(label, { kind: entry ? 'entry' : 'file', entry, file, layout });
    if (layout) layouts.push({ text, name: label });
    else results.push({ text, name: label });
  }
  if (clashed.length) {
    note('note', `${plural(clashed.length, 'name')} arrived twice in this load `
      + `(${clashed.join(', ')}) — numbered, so neither replaces the other`);
  }

  if (layouts.length) {
    const last = layouts[layouts.length - 1];
    // A viewer holds one floor plan, so handing it two silently used the last
    // and dropped the rest. It still uses the last; it no longer says nothing.
    if (layouts.length > 1) push(droppedLayoutsNotice(layouts.map((l) => l.name)));
    loadLayoutText(last.text, { name: last.name });
    push(layoutNotice(last.name, state.model.all.length, state.model.warnings));
    pushSlowLinks(last.name);
  }

  const adopted = results.length ? adoptRunModel(results, { layoutArrived: layouts.length > 0 }) : false;
  if (results.length) loadResultsText(results, { replace: layouts.length > 0 || adopted });
  else if (layouts.length) showWarnings();
  else if (!state.notices.length) note('warn', 'nothing was loaded: no files arrived');

  if (!results.length) showWarnings();
}

// ------------------------------------------------------------- file browser
// The picker dialog shows a folder and then forgets it. This keeps one open in
// the panel, so a run's worth of results goes in a file at a time, and a folder
// that gained a file since it was opened is one ⟳ away rather than another trip
// through the dialog.

const BROWSE_KEY = 'dcviewer.browse';

function saveBrowseState() {
  try {
    localStorage.setItem(BROWSE_KEY, JSON.stringify({
      path: state.browser.path.slice(1).map((d) => d.name),
      showAll: state.browser.showAll,
    }));
  } catch { /* private window: the folder just does not come back */ }
}

function loadBrowseState() {
  try {
    const saved = JSON.parse(localStorage.getItem(BROWSE_KEY) || '{}');
    return { path: Array.isArray(saved.path) ? saved.path : [], showAll: !!saved.showAll };
  } catch {
    return { path: [], showAll: false };
  }
}

/** Which of the browsed files are already in: what the rows tick off. */
function browserLoaded() {
  const names = new Set();
  if (state.layoutName) names.add(state.layoutName);
  for (const overlay of state.rawOverlays.values()) {
    if (overlay.source) names.add(overlay.source);
  }
  return names;
}

const browsePathKey = () => state.browser.path.map((d) => d.name).join('\u0000');
let lastBrowsePath = null;
let lastBrowseScroll = 0;

function renderBrowserPanel() {
  const host = $('browser');
  // The panel is rebuilt wholesale, and two things it rebuilds are being used
  // at the moment it is rebuilt: the name filter being typed into, and the
  // listing whose row was just clicked. Both survive the redraw -- clicking a
  // file to load it must not throw the list back to the top and lose the file
  // you clicked. Scroll is only carried across within one folder; walking
  // into another starts at its top, which is where its listing begins.
  const find = host.querySelector('.browse-filter');
  const caret = find && document.activeElement === find ? find.selectionStart : null;

  // Held in a variable rather than read back off the DOM each time: a re-read
  // renders "Reading…" with no list at all in between, and a position taken
  // from that render would be no position.
  const here = browsePathKey();
  if (here !== lastBrowsePath) lastBrowseScroll = 0;
  const list = host.querySelector('.browse-list');
  if (list) lastBrowseScroll = list.scrollTop;
  lastBrowsePath = here;

  state.browser.loaded = browserLoaded();
  renderBrowser(state.browser, host, actions);

  if (lastBrowseScroll) {
    const nextList = host.querySelector('.browse-list');
    // A shorter listing clamps this itself, so a filter that hides rows needs
    // no special handling.
    if (nextList) nextList.scrollTop = lastBrowseScroll;
  }

  if (caret === null) return;
  const next = host.querySelector('.browse-filter');
  if (!next) return;
  next.focus();
  next.setSelectionRange(caret, caret);
}

let listToken = 0;

/** List the folder at the end of the path, then fill sizes in behind it. */
async function listCurrentDir({ probe = true } = {}) {
  const b = state.browser;
  const dir = b.path[b.path.length - 1];
  if (!dir) return;
  b.loading = true;
  b.error = '';
  renderBrowserPanel();
  const token = ++listToken;
  try {
    const entries = await readDir(dir);
    if (token !== listToken) return;            // a later click won the race
    b.entries = entries;
  } catch (err) {
    if (token !== listToken) return;
    b.entries = [];
    b.error = `could not read this folder: ${err.message}`;
  }
  b.loading = false;
  renderBrowserPanel();

  // Sizes are one metadata read per file, so they arrive after the names: a
  // 300 MB results file is worth seeing before it is clicked, not instead of
  // the listing.
  if (!probe) return;
  const entries = b.entries;
  if (await probeSizes(entries) && token === listToken && b.entries === entries) renderBrowserPanel();
}

async function openDirectory(root, { path = [], showAll = null } = {}) {
  const b = state.browser;
  b.root = root;
  b.needsPermission = false;
  b.filter = '';
  if (showAll !== null) b.showAll = showAll;
  b.path = path.length ? await walkPath(root, path) : [root];
  rememberHandle(root.handle || null, DIR_KEY);
  saveBrowseState();
  await listCurrentDir();
}

const browseActions = {
  async browseOpen() {
    const b = state.browser;
    b.error = '';
    if (!supportsDirectoryPicker()) { $('dirpicker').click(); return; }
    try {
      await openDirectory(await pickDirectory(await rememberedHandle(DIR_KEY)));
    } catch (err) {
      if (err && err.name === 'AbortError') return;         // dismissed, not broken
      b.error = `could not open that folder: ${err.message}`;
      renderBrowserPanel();
    }
  },

  // A handle restored from IndexedDB comes back at 'prompt', and the browser
  // only grants it under a click, which is what this button is for.
  async browseGrant() {
    const b = state.browser;
    if (await ensureRead(b.root, { prompt: true })) {
      b.needsPermission = false;
      const saved = loadBrowseState();
      await openDirectory(b.root, { path: saved.path });
    } else {
      b.error = 'access to that folder was refused.';
      renderBrowserPanel();
    }
  },

  async browseEnter(dir) {
    state.browser.path.push(dir);
    state.browser.filter = '';
    saveBrowseState();
    await listCurrentDir();
  },

  async browseUp(index) {
    state.browser.path = state.browser.path.slice(0, index + 1);
    state.browser.filter = '';
    saveBrowseState();
    await listCurrentDir();
  },

  browseRefresh() { listCurrentDir(); },

  browseFilter(text) {
    state.browser.filter = text;
    renderBrowserPanel();
  },

  browseShowAll(on) {
    state.browser.showAll = on;
    saveBrowseState();
    renderBrowserPanel();
  },

  browseClose() {
    const b = state.browser;
    b.root = null;
    b.path = [];
    b.entries = [];
    b.filter = '';
    b.error = '';
    b.needsPermission = false;
    rememberHandle(null, DIR_KEY);
    saveBrowseState();
    renderBrowserPanel();
  },

  async browseLoad(entry) {
    const b = state.browser;
    b.error = '';
    let file;
    try {
      file = await getFile(entry);
    } catch (err) {
      b.error = `could not read ${entry.name}: ${err.message}`;
      renderBrowserPanel();
      return;
    }
    // Re-reading is safe on its own: a results file replaces the overlays it
    // brought last time (loadResultsText), and a layout replaces itself.
    // The path below the open folder, not the bare name: two runs both
    // called results.tsv are two files, and must stay two overlays.
    await ingestFiles([{ file, entry, label: pathLabel(b.path, entry.name) }]);
  },

  /**
   * Every file in this folder that matches the name filter, loaded together
   * and then kept watched: the folder is re-listed on each refresh, so a file
   * that appears while the dashboard is up joins it without a click.
   */
  async browseLoadAll() {
    const b = state.browser;
    b.error = '';
    state.watch = {
      path: b.path.slice(1).map((d) => d.name),
      // Whatever is in the folder's own filter box, which is where a person
      // has just narrowed the listing to the files they mean.
      pattern: (b.filter || '').trim() || state.watchPattern || '*.tsv',
      count: 0,
    };
    state.watchPattern = state.watch.pattern;
    saveLiveState();
    await refreshSources({ manual: true });
  },
};

Object.assign(actions, browseActions);

// ------------------------------------------------------------ live refresh
// A dashboard is the same files, read again. Nothing here re-reads a file
// differently from the way it was first read: the same reader, the same
// warnings, the same replace-what-this-file-brought rule -- just on a timer,
// and optionally only the last N records of each table, so a log being
// appended to all day stays the size of what is on screen.
//
// Two things make it a live view of a *folder* rather than of a list of files:
// the folder is listed again on every pass, so a file that appears joins the
// dashboard, and one that disappears takes its own samples with it.

const LIVE_KEY = 'dcviewer.live';
const MIN_SECONDS = 1;
const MAX_SECONDS = 3600;
const MAX_TAIL = 5000000;

function saveLiveState() {
  try {
    localStorage.setItem(LIVE_KEY, JSON.stringify({
      seconds: state.live.seconds,
      tail: state.live.tail,
      mode: state.live.mode,
      watch: state.watch ? { path: state.watch.path, pattern: state.watch.pattern } : null,
    }));
  } catch { /* private window: the settings just do not come back */ }
}

function loadLiveState() {
  try {
    const saved = JSON.parse(localStorage.getItem(LIVE_KEY) || '{}');
    if (Number.isFinite(saved.seconds)) state.live.seconds = clampSeconds(saved.seconds);
    if (Number.isFinite(saved.tail)) state.live.tail = clampTail(saved.tail);
    if (saved.mode === 'append' || saved.mode === 'replace') state.live.mode = saved.mode;
    // The pattern comes back so "Load all" in the folder that was watched
    // offers it again; the watch itself never starts on its own. Reading
    // files on a timer is something a person switches on.
    if (saved.watch && typeof saved.watch.pattern === 'string') state.watchPattern = saved.watch.pattern;
  } catch { /* the defaults are fine */ }
}

const clampSeconds = (n) => Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(Number(n) || 0) || 10));
const clampTail = (n) => {
  const value = Math.round(Number(n) || 0);
  if (!(value > 0)) return 0;          // 0 is "all of it", which is the default
  return Math.min(MAX_TAIL, value);
};

/** Read one source again, through whatever it was opened with. */
async function readSource(source) {
  if (source.kind === 'url') return fetchText(source.url);
  if (source.entry) return (await getFile(source.entry)).text();
  // A File from the picker is a snapshot of a path. Reading it again reads the
  // file on disk, which is what makes a plain <input> dashboard work at all --
  // and throws once the file has been replaced rather than appended to, which
  // is reported like any other unreadable file.
  return source.file.text();
}

/**
 * List the watched folder again and bring the set of loaded files into line
 * with it. Returns the warnings worth showing, if any.
 */
async function rescanWatch() {
  const watch = state.watch;
  const b = state.browser;
  if (!watch || !b.root) return;
  const path = await walkPath(b.root, watch.path);
  const dir = path[path.length - 1];
  const entries = await readDir(dir);
  const found = new Map();
  for (const entry of entries) {
    if (entry.kind !== 'file') continue;
    if (!matchesPattern(entry.name, watch.pattern)) continue;
    // The pattern the user typed is what decides here -- `*.log` means those
    // files. Only something that cannot be text at all is refused.
    if (classify(entry.name) === 'layout' || !readable(entry.name)) continue;
    found.set(pathLabel(path, entry.name), entry);
  }
  watch.count = found.size;

  for (const [label, entry] of found) {
    const known = state.sources.get(label);
    if (!known) state.sources.set(label, { kind: 'entry', entry, layout: false, watched: true });
    else known.entry = entry;            // a replaced file hands over a new handle
  }
  // A file that is no longer there is no longer part of the picture. Leaving
  // its last readings on the floor plan is how a dashboard shows a host that
  // stopped reporting an hour ago as though it were still fine.
  for (const [label, source] of [...state.sources]) {
    if (!source.watched || found.has(label)) continue;
    state.sources.delete(label);
    if (dropSource(label)) note('note', `${label}: gone from the folder — its samples were dropped`);
  }
}

let liveTimer = null;

function applyLiveTimer() {
  if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
  if (!state.live.on) return;
  liveTimer = setInterval(() => { refreshSources(); }, clampSeconds(state.live.seconds) * 1000);
}

const renderLivePanel = () => renderLive(state, $('live'), actions);

/**
 * One pass: re-list the folder if one is watched, re-read every results file
 * that is loaded, and hand them all to the same loader a drop goes through.
 *
 * A pass that overlaps the one before it would read half-written files twice
 * and count neither properly, so a pass still running when the timer fires
 * again is simply the pass that is running.
 */
async function refreshSources({ manual = false } = {}) {
  if (state.live.busy) return;
  state.live.busy = true;
  state.live.error = '';
  renderLivePanel();

  const failures = [];
  const files = [];
  // The report covers this pass. Without this a dashboard running for an hour
  // would carry every notice of every pass in it -- but a pass that finds
  // nothing to do has nothing to say either, and clearing the last pass's
  // report on its behalf would take a warning off the screen a few seconds
  // after it appeared.
  const carried = state.notices;
  state.notices = [];
  try {
    if (state.watch) {
      try {
        await rescanWatch();
      } catch (err) {
        failures.push(`could not list the watched folder — ${err.message}`);
      }
    }
    for (const [label, source] of state.sources) {
      if (source.layout) continue;         // the floor plan is not a feed
      try {
        const read = await readSource(source);
        const file = nextRecords(source, tailRecords(read, state.live.tail), label);
        if (file) files.push(file);
      } catch (err) {
        failures.push(`${label} — ${err.message}`);
      }
    }
    if (files.length) {
      loadResultsText(files, { quiet: !manual });
    } else {
      if (manual) {
        note('warn', state.sources.size
          ? 'nothing new to read — every loaded file is unchanged, or could not be read'
          : 'nothing to reload: no results files are loaded');
      } else if (!state.notices.length) {
        state.notices = carried;
      }
      showWarnings({ open: manual });
    }
    state.live.at = Date.now();
    state.live.error = failures.join(' · ');
  } finally {
    state.live.busy = false;
    renderLivePanel();
  }
}

/**
 * What this pass should load from one file, given what the last pass did.
 *
 * In replace mode, and on the first pass over a file, that is the whole read:
 * the file is the truth and its samples are read again from it.
 *
 * In append mode it is the records the file has gained since it was last
 * read, worked out by finding the end of the last read inside this one. When
 * that cannot be found -- the file was rewritten rather than appended to, or
 * it grew by more than the tail being read -- the file is replaced instead,
 * and the pass says so: taking rows that cannot be lined up would count some
 * of them twice, and a dashboard that quietly doubles its own numbers is
 * worse than one that says it lost the thread.
 *
 * Returns null when there is nothing to do, which is the common case for a
 * file nobody has written to since the last pass -- and the reason a folder
 * of quiet logs costs nothing to watch.
 */
function nextRecords(source, text, label) {
  if (state.live.mode !== 'append') {
    // The mark goes with the mode: switching to append later starts from a
    // full read rather than from a place recorded under different rules.
    source.mark = null;
    return { text, name: label };
  }

  const marked = !!(source.mark && source.mark.length);
  const since = recordsSince(text, source.mark);
  source.mark = since.mark;
  if (!since.records) return null;                    // nothing new in it

  // Lined up with the last read: take the records after it, and add them.
  if (marked && !since.missed) return { text: since.text, name: label, append: true };

  if (marked) {
    note('warn', `${label}: could not be lined up with the last read — it was rewritten, or it `
      + 'grew by more than the tail being read, so it was loaded again from what is there now. '
      + 'A longer tail or a shorter interval keeps the thread.');
  }
  // No mark yet (the first pass over this file), or nothing to line up with.
  // Either way the file itself is the truth, and replaces what it brought.
  return { text, name: label };
}

const liveActions = {
  setLive(on) {
    state.live.on = on;
    applyLiveTimer();
    renderLivePanel();
    if (on) refreshSources();
  },

  setLiveSeconds(value) {
    state.live.seconds = clampSeconds(value);
    applyLiveTimer();
    saveLiveState();
    renderLivePanel();
  },

  setLiveTail(value) {
    const tail = clampTail(value);
    const changed = tail !== state.live.tail;
    state.live.tail = tail;
    saveLiveState();
    renderLivePanel();
    // Tailing changes what is loaded, not just what is read next time, so the
    // files are read again at once -- otherwise the box says "last 500" over a
    // floor plan still painted from every record in the file.
    if (changed && state.sources.size) refreshSources({ manual: true });
  },

  /**
   * Replace what each file brought, or add what it has gained since the last
   * read. Switching either way starts the next pass from a full read: the
   * place recorded under one rule is not a place under the other.
   */
  setLiveMode(mode) {
    state.live.mode = mode === 'append' ? 'append' : 'replace';
    for (const source of state.sources.values()) source.mark = null;
    saveLiveState();
    renderLivePanel();
  },

  refreshNow() { refreshSources({ manual: true }); },

  /**
   * Stop following the folder. What is loaded stays loaded and stays in the
   * reload list -- the same promise the Files panel's Close button makes.
   * Only the re-listing stops, so a new file in there is no longer picked up.
   */
  stopWatch() {
    state.watch = null;
    for (const source of state.sources.values()) source.watched = false;
    saveLiveState();
    renderLivePanel();
  },

  setWatchPattern(pattern) {
    if (!state.watch) return;
    state.watch.pattern = String(pattern || '').trim() || '*.tsv';
    saveLiveState();
    refreshSources({ manual: true });
  },
};

Object.assign(actions, liveActions);


/**
 * A folder held open across reloads, when the browser can: the handle is in
 * IndexedDB, but the permission that came with it is not, so unless it was
 * granted for good the folder waits behind one click.
 */
async function restoreBrowser() {
  const handle = await rememberedHandle(DIR_KEY);
  if (!handle || handle.kind !== 'directory') return;
  const saved = loadBrowseState();
  const root = { kind: 'dir', name: handle.name, handle };
  state.browser.root = root;
  state.browser.showAll = saved.showAll;
  if (await ensureRead(root)) await openDirectory(root, { path: saved.path });
  else { state.browser.needsPermission = true; renderBrowserPanel(); }
}

// -------------------------------------------------------------------- editor
// A drawer under the canvas holding the layout source. Every keystroke
// re-parses (debounced), so the floor plan, the per-kind tally and the
// warnings answer "did that line do what I meant" while the line is written.

const STARTER = `# <kind> <id> [key=value ...] [+tag ...]      indentation nests, ranges expand
#
# Ranges: R[01..12]   A..D   [1..40x2] (step)   [1..4,7..10] (segments)   [web|db]
# Children of an expanded line are created once per expansion.
# Names:  name={room}{rack}{id}   id=R{seq:2} numbers on through every copy
#         (seq=room starts again per room)   if={row}=1 makes a line only there
# Layout: u= height in U   cols=1 / dir=x / align=center shape a container

dc DC1 name="My Datacenter"

  room R1 name="Room 1"

    # 3 rows x 8 racks x (1 switch + 20 servers). Racks 05 and 06 do not
    # exist on this floor, so the segments skip them.
    row A..C
      rack R[01..04,07..10] u=42
        node tor at=42 role=tor +switch
        node u[01..20] role=server +x86

# Logical fabrics: rules match elements, so cables are never enumerated.
# gbps= is what each cable carries; flows loaded onto the cables are routed
# through +switch elements and drawn by how full each cable is.
net data label="Data / east-west" color=#4fa3ff gbps=25
link data role=server role=tor scope=rack
`;

function syncEditor() {
  const editor = $('editor');
  if (editor.hidden) return;
  const text = $('editor-text');
  // Never over what is being typed and not yet parsed. Having the cursor is
  // not the same thing: a click on an element gives the editor the cursor
  // (DV-018), and a layout dropped or built after that must still show here,
  // or the next key typed would put the old one back.
  if (text.value !== state.layoutText
      && (document.activeElement !== text || !applyEditor.pending())) {
    text.value = state.layoutText;
  }
  $('editor-template').hidden = text.value.trim() !== '';
  renderEditorStatus();
}

function renderEditorStatus() {
  const m = state.model;
  const parts = [...(m.counts || [])].map(([kind, n]) =>
    `${n.toLocaleString()} ${kind}${n === 1 || kind.endsWith('s') ? '' : 's'}`);
  if (m.nets.size) parts.push(`${m.nets.size} net${m.nets.size === 1 ? '' : 's'}`);
  if (m.links.length) parts.push(`${m.links.length.toLocaleString()} cables`);

  const summary = $('editor-summary');
  summary.textContent = parts.length ? parts.join(' · ') : 'empty layout';
  if (m.warnings.length) {
    const bad = document.createElement('span');
    bad.className = 'bad';
    bad.textContent = ` · ${m.warnings.length} warning${m.warnings.length === 1 ? '' : 's'}`;
    summary.append(bad);
  }

  const box = $('editor-warnings');
  box.hidden = !m.warnings.length;
  fillWarnings(box, m.warnings, selectEditorLine);
}

// Clicking a warning anywhere goes to its line, opening the editor first if
// it is closed -- a warning that cannot be acted on is only half a warning.
function jumpToLine(lineNo) {
  if ($('editor').hidden) toggleEditor(true);
  selectEditorLine(lineNo);
}

function selectEditorLine(lineNo) {
  const text = $('editor-text');
  const lines = text.value.split('\n');
  let start = 0;
  for (let i = 0; i < Math.min(lineNo - 1, lines.length); i++) start += lines[i].length + 1;
  text.focus();
  text.setSelectionRange(start, start + (lines[lineNo - 1] || '').length);
  // Selecting does not reliably scroll a textarea, so put the line a few
  // rows down from the top rather than leaving it off screen.
  const lineHeight = parseFloat(getComputedStyle(text).lineHeight) || 18;
  text.scrollTop = Math.max(0, (lineNo - 4) * lineHeight);
}

const applyEditor = debounce(() => {
  const text = $('editor-text').value;
  if (text === state.layoutText) {
    renderEditorStatus();
    // Typed and taken back before the re-parse: the text the model was
    // parsed from again, so the cursor's line counts in it again.
    syncLit({ reveal: 'tree' });
    return;
  }
  // The first content in an empty viewer gets a fit; after that the camera
  // stays put so typing does not yank the view around.
  loadLayoutText(text, { keepCamera: state.model.all.length > 0, name: state.layoutName });
}, 250);

function toggleEditor(show = $('editor').hidden) {
  $('editor').hidden = !show;
  $('editor-resize').hidden = !show;
  applyEditorHeight();
  invalidate();               // the canvas re-measures on the next draw
  if (show) {
    syncEditor();
    $('editor-text').focus();
  }
  // Open, the line the cursor was left on lights again; closed, nothing is lit.
  syncLit({ reveal: false });
}

$('btn-edit').addEventListener('click', () => toggleEditor());
$('editor-close').addEventListener('click', () => toggleEditor(false));

$('editor-text').addEventListener('input', () => {
  $('editor-template').hidden = $('editor-text').value.trim() !== '';
  // What Compact said is about the text it wrote; an edit after it makes
  // that a statement about some other text.
  if ($('editor-text').value !== compacted.text) $('editor-note').hidden = true;
  applyEditor();
});

// Completions (as you type, or Ctrl+Space) and Tab-indent live in hints.js;
// accepting a completion fires `input`, so the re-parse path above runs.
attachHints($('editor-text'));

// ------------------------------------------------- the editor's line (DV-036)
// Wherever the cursor is in Edit layout -- clicked, moved with the arrow
// keys, a range of lines selected -- what those lines make is highlighted on
// the floor plan and in the Structure tree. A line counts in the text the
// model was parsed from: while a re-parse is pending the highlight stays
// where it was, and the re-parse works it out again.

/** The lines the editor's cursor or selection is on, or null with the editor closed. */
function editorLines() {
  if ($('editor').hidden) return null;
  const text = $('editor-text');
  return selectedLines(text.value, text.selectionStart, text.selectionEnd);
}

/**
 * The highlight for the editor's lines in `model`, or null: with the editor
 * closed, or showing text the model was not parsed from. The containers
 * holding a lit element are found once here, for the tree.
 */
function litFor(model, { reveal = true } = {}) {
  const lines = editorLines();
  if (!lines || $('editor-text').value !== state.layoutText || model !== state.model) return null;
  const els = elementsOnLines(model, lines.from, lines.to);
  const set = new Set(els);
  const holders = new Set();
  for (const el of els) for (let p = el.parent; p && !holders.has(p); p = p.parent) holders.add(p);
  return { model, from: lines.from, to: lines.to, els, set, holders, reveal: els.length ? reveal : false };
}

/**
 * Brings the highlight up to the editor's cursor. Moving within the same
 * line does nothing at all. `reveal` says what may move to show it: true,
 * the tree and (when none of it is on screen) the floor plan; 'tree', the
 * tree only; false, neither.
 */
function syncLit({ reveal = true } = {}) {
  const lines = editorLines();
  const lit = state.lit;
  if (!lines) {
    if (!lit) return;
    state.lit = null;
    litChanged();
    return;
  }
  if ($('editor-text').value !== state.layoutText) {
    // Typed and not parsed yet: a highlight of this model stays where it
    // is; one of another model would land on the wrong elements, so goes.
    if (lit && lit.model !== state.model) {
      state.lit = null;
      litChanged();
    }
    return;
  }
  if (lit && lit.model === state.model && lit.from === lines.from && lit.to === lines.to) return;
  state.lit = litFor(state.model, { reveal });
  litChanged();
}

function litChanged() {
  renderTree(state, $('tree'), actions);
  revealLitRow();
  revealLitOnMap();
  invalidate();
}

/**
 * Scrolls the Structure tree to the highlight, when none of its rows is in
 * view: to the selected element's row if that is lit, else the first. Only
 * the tree's own panel scrolls; the editor keeps the cursor and its place.
 */
function revealLitRow() {
  const lit = state.lit;
  if (!lit || !lit.reveal) return;
  const host = $('tree');
  const rows = [...host.querySelectorAll('.tree-row.lit, .tree-row.lit-in')];
  if (!rows.length) return;
  let box = host.parentElement;
  while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
  if (!box) return;
  const view = box.getBoundingClientRect();
  if (!view.height) return;            // the panel is folded away
  const seen = (row) => {
    const r = row.getBoundingClientRect();
    return r.height > 0 && r.bottom > view.top && r.top < view.bottom;
  };
  if (rows.some(seen)) return;
  const target = rows.find((row) => row.classList.contains('sel')) || rows[0];
  const r = target.getBoundingClientRect();
  if (!r.height) return;
  const margin = Math.min(3 * r.height, view.height / 3);
  box.scrollTop += r.top < view.top ? r.top - view.top - margin : r.bottom - view.bottom + margin;
}

/**
 * Pans the floor plan, at the same zoom, to the highlight when none of it is
 * on the screen: to the selected element if that is lit, else the first.
 * Only when the cursor moved to a line: typing never moves the view.
 */
function revealLitOnMap() {
  const lit = state.lit;
  if (!lit || lit.reveal !== true) return;
  lit.reveal = 'tree';                 // once
  const shapes = renderer.litShapes();
  if (!shapes || renderer.litInView()) return;
  const sel = state.selected && lit.set.has(state.selected) ? renderer.standIn(state.selected) : null;
  const target = sel && sel.box ? sel : shapes.first;
  const c = centerOf(target);
  const { scale } = renderer.camera;
  renderer.camera.x = c.x - canvas.clientWidth / 2 / scale;
  renderer.camera.y = c.y - canvas.clientHeight / 2 / scale;
}

{
  const text = $('editor-text');
  // Where the browser says so on the textarea itself, and where it says so
  // only on the document; and, for one that says neither, after every key
  // and click in the editor. Each is a no-op on the same line. Not on focus:
  // a click in the editor focuses it before it moves the cursor, which would
  // light the line the cursor is leaving.
  text.addEventListener('selectionchange', () => syncLit());
  document.addEventListener('selectionchange', () => { if (document.activeElement === text) syncLit(); });
  for (const type of ['keyup', 'pointerup', 'select']) text.addEventListener(type, () => syncLit());
}

// The syntax reference: click a snippet to insert it at the cursor.
renderReference($('editor-help'), (snippet, ownLine) => {
  const text = $('editor-text');
  const pos = text.selectionStart;
  const atLineStart = pos === 0 || text.value[pos - 1] === '\n';
  text.setRangeText(ownLine && !atLineStart ? `\n${snippet}` : snippet, pos, text.selectionEnd, 'end');
  text.focus();
  text.dispatchEvent(new Event('input', { bubbles: true }));
});

$('editor-syntax').addEventListener('click', () => {
  $('editor-help').hidden = !$('editor-help').hidden;
});

$('editor-template').addEventListener('click', () => {
  const text = $('editor-text');
  if (text.value.trim()) return;
  text.value = STARTER;
  $('editor-template').hidden = true;
  text.focus();
  applyEditor();
});

// Each generated load's run files, by tool and setting.
const RUN_FILES_CACHE = new WeakMap();

// ----------------------------------------------------------- vs the model

/**
 * What a run can be compared on, and against: the loaded rate metrics, per
 * flow or per host, that are not the model's own; the expected.tsv files
 * loaded; and the load generator, if it is running.
 */
function compareChoices() {
  const measured = [];
  const models = [];
  for (const o of state.overlays.values()) {
    if (o.name === 'model_gbps' || (o.name === 'model_pps' && !overlayNamed(state.overlays.values(), 'model_gbps', o.source))) {
      models.push(o);
      continue;
    }
    if (/^(model_|vs_model)/.test(o.name)) continue;
    const kind = trafficKind(o);
    if (kind !== 'flows' && kind !== 'hosts') continue;
    // A round trip per pair, a prober's: set against the fabric's own.
    if (isRoundTrip(o)) { measured.push(o); continue; }
    const unit = loadUnit(o, kind);
    if (!unit.ok || (unit.toGbps === null && !/^\s*pps\s*$/i.test(o.unit))) continue;
    measured.push(o);
  }
  // A run's own outbound figure first: what a host sent, flow by flow; then
  // a round trip, its middle before its tail.
  const rank = (o) => (isRoundTrip(o) ? 4 + (/p50|avg|mean|median/i.test(o.name) ? 0 : 1)
    : (trafficKind(o) === 'flows' ? 0 : 2) + (/out|peer_pps|sent|tx/i.test(o.name) ? 0 : 1));
  measured.sort((a, b) => rank(a) - rank(b));
  const view = state.cableView ? state.cableView() : null;
  const gen = view && view.model && view.model.gen && !view.model.gen.why ? view.model : null;
  return { measured, models, gen };
}

/**
 * What the comparison and the round trips read off the viewer, as
 * loadgen.js takes it.
 */
function compareCtx() {
  return {
    model: state.model,
    overlays: [...state.overlays.values()],
    mtu: state.runFiles.mtu,
    traffic: state.traffic,
    underLoad: state.compare.underLoad,
    isOut: state.down.els.size ? isOut : null,
    downKey: [...state.down.els].sort().join('\u0001'),
    takenOut: () => state.takenOut(),
  };
}

/**
 * The comparison now: the chosen metric against the chosen model, or why
 * there is none. Worked out again only when one of them, the tolerance or
 * the layout changes.
 */
const compareCache = { inputs: null, value: null };
function comparison() {
  const c = state.compare;
  const { measured: metrics, models, gen } = compareChoices();
  if (!metrics.length) return { why: 'load a run’s results: a rate, per flow (peer=) or per host, or a round trip per pair' };
  const measured = metrics.find((o) => o.key === c.measured) || metrics[0];
  const file = models.find((o) => o.key === c.against);
  const against = file || (c.against === 'gen' && gen ? 'gen' : models[0] || (gen ? 'gen' : null));
  // A round trip needs no load: the layout alone says what the fabric takes.
  if (!against && !isRoundTrip(measured)) return { why: 'load the run’s expected.tsv, or run the load generator as the run was made', measured };
  // A loss metric loaded beside it changes the comparison too.
  const loaded = [...state.overlays.values()].map((o) => o.key).join('\u0001');
  const inputs = [measured, against, against === 'gen' || c.underLoad ? gen : null, c.tolerance, state.model, state.down.els.size,
    state.traffic.split, state.traffic.connections, loaded, c.underLoad, state.runFiles.mtu];
  if (compareCache.inputs && inputs.every((x, i) => x === compareCache.inputs[i])) return compareCache.value;
  const value = { ...compareNow(measured, against, gen, c.tolerance, compareCtx()), measured, against };
  compareCache.inputs = inputs;
  compareCache.value = value;
  return value;
}

/** Whether an element is taken out, or inside something that is. */
function isOut(el) {
  for (let p = el; p; p = p.parent) if (state.down.els.has(p.key)) return true;
  return false;
}

/**
 * One tool's run files for a generated load, or why it cannot have them,
 * with the model's own figures for it beside them.
 */
function buildRunFiles(tool, view) {
  const run = view.gen;
  // Areas on the same hosts each listen on ports of their own.
  const many = run.areas && run.areas.length > 1;
  const scope = many ? areaScope(state.traffic.areas) : null;
  return runFilesOf(tool, run, {
    out: state.down.els.size ? isOut : undefined,
    shared: scope && scope.share ? scope.shared : 0,
    build: (one, made, portOffset) => buildRun(tool, view, one, made, portOffset),
  });
}

/** One run's files: the whole load's, or one area's (its `tag` set). */
function buildRun(tool, view, run, made, portOffset = 0) {
  const g = state.traffic.areas.find((a) => a.name === run.name) || state.traffic.gen;
  const tag = run.tag || '';
  const summary = runSummary(run, g);
  const pairs = livePairs(view, tag, state.down.els.size ? isOut : null);
  const { mtu } = state.runFiles;
  const expected = pairs.size ? modelResults(pairs, {
    summary, txBytes: tool === 'mx' ? mxSizes(made, mtu).tx : 0, tool: RUN_LABELS[tool],
    payloadShare: tool === 'iperf' ? tcpPayloadShare(mtu) : 0,
    rtt: tool === 'netmesh' ? roundTrips(pairs, loadOf(view), compareCtx()) : null,
    mtu: tool === 'netmesh' ? mtu : 0,
  }) : '';
  // What the run was made from, for the run file: the layout itself and how
  // the load was set up, so a run loaded months later says what it was.
  const model = { text: state.layoutText, name: state.layoutName };
  const setup = runSetup({
    tool: RUN_LABELS[tool], summary, mtu, area: tag,
    viewer: `datacenter_visualization ${VERSION}`,
    layoutName: state.layoutName,
    seconds: state.runFiles.seconds,
    connections: state.traffic.connections,
    cores: state.traffic.cores,
    bind: state.runFiles.bind,
    out: [...state.down.els].map((key) => (state.model.byKey.get(key) || { path: key }).path),
    outCables: state.takenOut().links.map((l) => `${l.net}:${l.a.path}-${l.b.path}`),
  });
  const stamped = expected ? `${expected}${runStamp(setup)}\n${modelBlock(model.text, model)}\n` : '';
  const options = {
    seconds: state.runFiles.seconds, connections: state.traffic.connections, summary, expected: stamped, mtu, bind: state.runFiles.bind, model,
    // The cores each host has for the run: the cores per server set, or its cores=.
    cores: state.traffic.cores, coresOf: (el) => hostLimits(el, null, state.traffic.cores).cores,
    area: tag, portOffset,
  };
  return RUN_BUILDERS[tool](made, options);
}

/** Hand text, or bytes, to the browser as a file to save. */
function saveText(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// Compact: the same floor plan, written shorter. compact.js checks its own
// work with the parser this page draws with, and undoes any rewrite that
// does not come back the same, so what lands in the editor draws the same
// elements, cables and boxes as what was there. One undo puts the old text
// back, where the browser keeps an undo history for a replaced selection.
const compacted = { text: null };

function showCompactNote(head, lines) {
  const box = $('editor-note');
  box.textContent = head;
  box.title = lines.join('\n');
  box.hidden = false;
}

$('editor-compact').addEventListener('click', () => {
  const text = $('editor-text');
  if (!text.value.trim()) {
    showCompactNote('Compact: nothing to compact -- the editor is empty', []);
    return;
  }
  const button = $('editor-compact');
  button.disabled = true;
  button.textContent = 'Compacting…';
  // A floor of a few hundred thousand elements is parsed twice, which takes
  // seconds: let the button say so before the page is busy.
  setTimeout(() => {
    try {
      const result = compactLayout(text.value);
      const lines = reportLines(result.report);
      if (result.changed) {
        compacted.text = result.text;
        text.focus();
        text.select();
        let replaced = false;
        try { replaced = document.execCommand('insertText', false, result.text); } catch { replaced = false; }
        if (!replaced || text.value !== result.text) text.value = result.text;
        text.setSelectionRange(0, 0);
        text.scrollTop = 0;
        text.dispatchEvent(new Event('input', { bubbles: true }));
      }
      showCompactNote(`${result.changed ? 'Compacted' : 'Compact'}: ${lines[0]}`, lines);
    } catch (err) {
      showCompactNote(`Compact failed: ${err.message}`, [String(err.stack || err)]);
    } finally {
      button.disabled = false;
      button.textContent = 'Compact';
    }
  }, 30);
});

$('editor-download').addEventListener('click', () => {
  const text = $('editor').hidden ? state.layoutText : $('editor-text').value;
  saveText(`${(state.model.title || 'layout').replace(/[^\w.-]+/g, '_')}.dc`, text);
});

// Export plan (DV-025): the tile rooms as a drawing, DXF, PDF or SVG sheets,
// made by floorplan.js from the layout alone -- what is loaded on top of it,
// filtered, closed or picked changes nothing -- exactly as tools/dcplan
// makes it. The menu goes back to its title once the files are handed over.
// A drawing of several sheets is one DXF, one PDF of a page a sheet, or one
// SVG a sheet (an SVG holds one page), handed over a moment apart, as a
// browser takes several downloads; the report says how many there are.
$('btn-export').addEventListener('change', (e) => {
  const menu = e.target;
  const format = menu.value;
  menu.value = '';
  if (format !== 'dxf' && format !== 'pdf' && format !== 'svg') return;
  // A choice made, the View menu it is in closes (DV-044), the focus back
  // on the button that opened it.
  if (!$('view-pop').hidden) {
    setViewMenu(false);
    $('btn-view').focus();
  }
  try {
    const plan = floorPlan(state.model, { date: today(), file: state.layoutName || '' });
    const files = format === 'dxf' ? [[planFileName(plan, state.model, 'dxf'), toDXF(plan), 'application/dxf']]
      : format === 'pdf' ? [[planFileName(plan, state.model, 'pdf'), toPDF(plan), 'application/pdf']]
      : plan.sheets.map((_, k) => [planFileName(plan, state.model, 'svg', k), toSVG(plan, k), 'image/svg+xml']);
    files.forEach(([name, text, type], k) => {
      if (k) setTimeout(() => saveText(name, text, type), k * 400);
      else saveText(name, text, type);
    });
    if (plan.sheets.length > 1) {
      note('note', `Export plan: ${plan.sheets.length} sheets of ${plan.paper}, `
        + ({ dxf: 'side by side in one DXF', pdf: 'a page each in one PDF' }[format] || `one SVG each: ${files.map(([name]) => name).join(', ')}`),
      plan.sheets.map((s) => `sheet ${s.number}: ${s.rooms.map((r) => r.id).join(', ')} at 1:${s.scale}`));
      showWarnings({ open: false });
    }
  } catch (err) {
    note('warn', `Export plan: ${err.message}`);
    showWarnings();
  }
});

// --------------------------------------------------------------------- theme
// Dark, as it always was, or light: the stylesheet's colours by the root's
// data-theme, the canvas's by setTheme. Kept from one visit to the next.

const THEME_STORE = 'dcviewer.theme';

function applyTheme(name) {
  const which = setTheme(name);
  if (which === 'light') document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  // The icon of the look it offers (DV-044), and its name for a screen reader.
  $('btn-theme').innerHTML = `${which === 'light' ? ICONS.moon : ICONS.sun}<span class="sr">${which === 'light' ? 'Dark' : 'Light'}</span>`;
  $('btn-theme').title = `${which === 'light' ? 'Dark' : 'Light'}: the panels and the floor plan both, kept for next time`;
  return which;
}

let theme = 'dark';
try { theme = localStorage.getItem(THEME_STORE) === 'light' ? 'light' : 'dark'; } catch { /* stays dark */ }
theme = applyTheme(theme);
$('btn-theme').addEventListener('click', () => {
  theme = applyTheme(theme === 'light' ? 'dark' : 'light');
  try { localStorage.setItem(THEME_STORE, theme); } catch { /* not fatal */ }
  // The group colours are stepped for each floor: the same slots, repainted.
  if (state.colour) {
    setGroupTheme(state.colour, theme);
    refreshPanels();
  }
  invalidate();
});

// -------------------------------------------------------------------- panels
// Both side panels collapse and resize. The canvas re-measures itself on the
// next draw, so every change here only has to invalidate.

const PANEL_MIN = 150;
const PANEL_MAX = 640;
const PANEL_DEFAULT = { left: 268, right: 300 };
const PANEL_STORE = 'dcviewer.panels';

const clampPanel = (w) => Math.min(PANEL_MAX, Math.max(PANEL_MIN, w));

function loadPanels() {
  const fallback = {
    left: { w: PANEL_DEFAULT.left, off: false },
    right: { w: PANEL_DEFAULT.right, off: false },
    sections: {},          // heading key -> true when that section is collapsed
  };
  let saved;
  // Only the storage read is guarded: a private window or corrupt JSON falls
  // back, but a mistake in the code below should surface, not degrade quietly.
  try {
    saved = JSON.parse(localStorage.getItem(PANEL_STORE) || 'null');
  } catch {
    return fallback;
  }
  if (!saved || typeof saved !== 'object') return fallback;
  if (!saved.sections || typeof saved.sections !== 'object') saved.sections = {};
  for (const side of ['left', 'right']) {
    if (!saved[side] || typeof saved[side] !== 'object') saved[side] = { ...fallback[side] };
    saved[side].w = clampPanel(Number(saved[side].w) || PANEL_DEFAULT[side]);
    saved[side].off = !!saved[side].off;
  }
  if (!(Number(saved.editorHeight) > 0)) delete saved.editorHeight;
  return saved;
}

const panelState = loadPanels();

function savePanels() {
  try { localStorage.setItem(PANEL_STORE, JSON.stringify(panelState)); } catch { /* not fatal */ }
}

function applyPanels() {
  for (const side of ['left', 'right']) {
    const { w, off } = panelState[side];
    $(side).style.width = `${w}px`;
    $(side).hidden = off;
    $(`${side}-resize`).hidden = off;
    $(`${side}-rail`).hidden = !off;
  }
  invalidate();
}

function setPanelCollapsed(side, off) {
  panelState[side].off = off;
  applyPanels();
  savePanels();
}

const sectionKey = (block) => block.dataset.section
  || (block.querySelector('h2')?.textContent || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');

// The sections written into the page fold as every drawn tile does. Which
// were folded used to be kept with the panel widths; it is moved over once.
function setupSections() {
  for (const key of Object.keys(panelState.sections || {})) setFolded(`section:${key}`, true);
  if (Object.keys(panelState.sections || {}).length) { panelState.sections = {}; savePanels(); }
  for (const block of document.querySelectorAll('.panel .block:not(.pane)')) {
    const head = block.querySelector(':scope > h2');
    if (!head) continue;
    const key = sectionKey(block);
    if (key) makeFold(block, head, `section:${key}`, { onChange: invalidate });
  }
}

// Collapse all: every section of a side panel folded to its title, and
// again, when they all are, every one open. The label says which it will do,
// after a fold by hand as much as after its own.
function syncFoldAll() {
  for (const button of document.querySelectorAll('.fold-all')) {
    const all = panelFolded($(button.dataset.panel));
    button.textContent = all ? 'Open all' : 'Collapse all';
    button.title = all ? 'Open every section of this panel' : 'Fold every section of this panel to its title';
  }
}
for (const button of document.querySelectorAll('.fold-all')) {
  button.addEventListener('click', (e) => {
    e.stopPropagation();                                  // not a section toggle
    foldPanel($(button.dataset.panel));
    syncFoldAll();
  });
}
onFoldChange(() => requestAnimationFrame(syncFoldAll));

for (const button of document.querySelectorAll('.collapse-panel')) {
  button.addEventListener('click', (e) => {
    e.stopPropagation();                                  // not a section toggle
    setPanelCollapsed(button.dataset.panel, true);
  });
}
$('left-rail').addEventListener('click', () => setPanelCollapsed('left', false));
$('right-rail').addEventListener('click', () => setPanelCollapsed('right', false));

for (const side of ['left', 'right']) {
  const handle = $(`${side}-resize`);
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    handle.classList.add('dragging');
    document.body.classList.add('resizing');
    const startX = e.clientX;
    const startW = panelState[side].w;

    const move = (ev) => {
      const delta = ev.clientX - startX;
      panelState[side].w = clampPanel(startW + (side === 'left' ? delta : -delta));
      applyPanels();
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.classList.remove('dragging');
      document.body.classList.remove('resizing');
      savePanels();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  });

  handle.addEventListener('dblclick', () => {
    panelState[side].w = PANEL_DEFAULT[side];
    applyPanels();
    savePanels();
  });
}

// The editor's height: dragged by the bar along its top edge, remembered
// with the panels. Unset, it is the stylesheet's share of the window.
const EDITOR_MIN = 120;

function applyEditorHeight() {
  const h = panelState.editorHeight;
  const room = $('editor').parentElement.clientHeight;
  // Always leave the floor plan something to show above it.
  $('editor').style.height = h ? `${Math.max(EDITOR_MIN, Math.min(h, room - 120))}px` : '';
  invalidate();
}

{
  const handle = $('editor-resize');
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    handle.classList.add('dragging');
    document.body.classList.add('resizing-rows');
    const startY = e.clientY;
    const startH = $('editor').getBoundingClientRect().height;
    const move = (ev) => {
      panelState.editorHeight = Math.max(EDITOR_MIN, startH - (ev.clientY - startY));
      applyEditorHeight();
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.classList.remove('dragging');
      document.body.classList.remove('resizing-rows');
      savePanels();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  });
  handle.addEventListener('dblclick', () => {
    delete panelState.editorHeight;
    applyEditorHeight();
    savePanels();
  });
}

applyPanels();
setupSections();
syncFoldAll();

// -------------------------------------------------------------------- events

$('filter').addEventListener('input', debounce(() => refresh(), 140));
$('opt-hide').addEventListener('change', (e) => { state.hideUnmatched = e.target.checked; refresh(); });
$('opt-values').addEventListener('change', (e) => { state.showValues = e.target.checked; invalidate(); });
$('btn-fit').addEventListener('click', () => { renderer.fit(null, { glide: true }); invalidate(); });
// A click on the half that is already in force leaves it be; anywhere else
// on the switch, and Enter or Space on it, turns the view (DV-044).
$('btn-plan').addEventListener('click', (e) => {
  const half = e.target.closest && e.target.closest('[data-view]');
  if (half && (half.dataset.view === 'plan') === state.plan) return;
  actions.setPlan(!state.plan);
});
$('opt-tiles').addEventListener('change', (e) => actions.setTiles(e.target.value));
$('opt-pack').addEventListener('change', (e) => actions.setPack(e.target.checked));
$('btn-load').addEventListener('click', () => pickFiles());
$('notices-btn').addEventListener('click', () => actions.toggleNotices());
// Restart empties the viewer as surely as a reload, so it asks first while
// there is anything in it to lose, and says what.
$('btn-restart').addEventListener('click', () => {
  const what = restartLoses();
  if (what && !window.confirm(`Restart empties the viewer: ${what} will be gone. Restart anyway?`)) return;
  actions.restart();
});

/** What a restart would throw away, in words, or '' for nothing. */
function restartLoses() {
  const parts = [];
  if (String(state.layoutText || '').trim() || $('editor-text').value.trim()) parts.push('the floor plan');
  if (state.rawOverlays.size) parts.push(plural(state.rawOverlays.size, 'metric'));
  return parts.join(' and ');
}
$('filepicker').addEventListener('change', (e) => ingestFiles(asItems(e.target.files)));
$('dirpicker').addEventListener('change', (e) => {
  const files = [...e.target.files];
  e.target.value = '';                    // so the same folder can be re-chosen
  if (files.length) openDirectory(treeFromFiles(files), { path: [] });
});
$('curved-cables').addEventListener('change', (e) => {
  state.curvedCables = e.target.checked;
  invalidate();
});
$('cable-capacity').addEventListener('change', (e) => actions.setCapacityView(e.target.checked));

$('link-opacity').addEventListener('input', (e) => {
  state.linkOpacity = Number(e.target.value) / 100;
  invalidate();
});

for (const button of document.querySelectorAll('[data-collapse]')) {
  button.addEventListener('click', () => {
    setCollapseAtKind(button.dataset.collapse);
    refresh();
  });
}

// pan / zoom / select
let dragging = false;
let dragMoved = false;
let last = { x: 0, y: 0 };

// Left button only. A right-press used to start a pan like any other, so
// right-dragging moved the floor plan -- and worse, the native context menu
// swallows the pointerup that would have ended it, leaving the view following
// a mouse with no button held. Right-click belongs to the browser's menu, and
// does nothing here.
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  dragging = true;
  dragMoved = false;
  last = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');
});

// Capture can be lost without a pointerup -- a context menu, a window switch,
// a touch cancelled by a scroll gesture. Ending the drag here is what stops
// the view from following the pointer afterwards.
for (const kind of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(kind, () => {
    dragging = false;
    canvas.classList.remove('dragging');
  });
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  if (dragging) {
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
    renderer.panBy(dx, dy);
    last = { x: e.clientX, y: e.clientY };
    invalidate();
    return;
  }
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const hit = renderer.pick(sx, sy);
  // A cable drawn over the floor is what the pointer is on, before whatever
  // box lies under it -- except inside a device, where it has to be right on
  // the cable.
  const device = !!hit && (!hit.children.length || hit.collapsed || hit.footprint);
  const cable = renderer.pickCable(sx, sy, device);
  const over = cable ? null : hit;
  if (over !== renderer.hover || cableKey(cable) !== cableKey(renderer.hoverCable)) {
    renderer.hover = over;
    renderer.hoverCable = cable;
    invalidate();
  }
  if (cable) showCableTooltip(cable, sx, sy);
  else showTooltip(hit, sx, sy);
});

canvas.addEventListener('pointerup', (e) => {
  if (e.button !== 0) return;
  dragging = false;
  canvas.classList.remove('dragging');
  if (dragMoved) return;
  const rect = canvas.getBoundingClientRect();
  const hit = renderer.pick(e.clientX - rect.left, e.clientY - rect.top);
  if (!hit) return;
  if (e.altKey) actions.toggleCollapse(hit);
  if (e.ctrlKey || e.metaKey || e.shiftKey) actions.togglePick(hit);
  else actions.select(hit);
  actions.showLine(hit);      // a click on the map does what one in the tree does
});

canvas.addEventListener('dblclick', (e) => {
  const rect = canvas.getBoundingClientRect();
  const hit = renderer.pick(e.clientX - rect.left, e.clientY - rect.top);
  if (!hit) return;
  // Seen from above, a rack has nothing to open: a double-click shows it
  // from the front, its devices in their slots (DV-021).
  if (hit.footprint) actions.setPlan(false, { focus: hit });
  else actions.toggleCollapse(hit);
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.02 : 0.0018));
  renderer.zoomAt(e.clientX - rect.left, e.clientY - rect.top, factor);
  invalidate();
}, { passive: false });

canvas.addEventListener('pointerleave', () => {
  renderer.hover = null;
  renderer.hoverCable = null;
  $('tooltip').hidden = true;
  invalidate();
});

// ---------------------------------------------------------------- view menu
// What is drawn on the sheet, and Export plan (DV-044): out of the top bar
// until wanted. It closes on a click anywhere else, and on Escape.

function setViewMenu(open) {
  $('view-pop').hidden = !open;
  $('btn-view').setAttribute('aria-expanded', String(open));
}
$('btn-view').addEventListener('click', () => setViewMenu($('view-pop').hidden));
document.addEventListener('pointerdown', (e) => {
  if (!$('view-pop').hidden && !$('view-menu').contains(e.target)) setViewMenu(false);
});
$('view-menu').addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('view-pop').hidden) return;
  e.stopPropagation();
  setViewMenu(false);
  $('btn-view').focus();
});
// Tabbed out of, it closes, as a click elsewhere closes it.
$('view-menu').addEventListener('focusout', (e) => {
  if (!$('view-pop').hidden && e.relatedTarget && !$('view-menu').contains(e.relatedTarget)) setViewMenu(false);
});
// While it is closed, the View button says whether anything in it is not as
// it starts -- non-matching hidden, values off, tiles other than as the file
// says, pack on -- with a dot.
function syncViewDot() {
  const changed = $('opt-hide').checked || !$('opt-values').checked
    || (!$('opt-tiles-wrap').hidden && $('opt-tiles').value !== 'file')
    || (!$('opt-pack-wrap').hidden && $('opt-pack').checked);
  const button = $('btn-view');
  if (button.classList.contains('changed') === changed) return;
  button.classList.toggle('changed', changed);
  button.setAttribute('aria-label', changed ? 'View (changed)' : 'View');
}

// ------------------------------------------------------------------ welcome
// The empty sheet (DV-044): the examples, each a link that opens it as a
// shared address would, and the two ways to start that the top bar offers.

{
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  $('welcome-examples').innerHTML = EXAMPLES.map((ex, i) => `<li><a class="example" href="${esc(exampleHref(ex))}">`
    + `<span class="example-n" aria-hidden="true">${i + 1}</span>`
    + `<span class="example-name">${esc(ex.name)}</span>`
    + `<span class="example-what">${esc(ex.what)}</span>`
    + `<span class="example-size">${esc(ex.size)}${ex.results ? '<span class="example-res">+ results</span>' : ''}</span></a></li>`).join('');
  $('welcome-version').textContent = VERSION;
  for (const b of document.querySelectorAll('[data-welcome]')) {
    b.addEventListener('click', () => $(b.dataset.welcome === 'load' ? 'btn-load' : 'btn-edit').click());
  }
}

window.addEventListener('keydown', (e) => {
  // Every shortcut here is a bare key, so a chord belongs to the browser.
  // Taking them too meant one keypress did two things: Ctrl+F opened Find
  // *and* refit the camera, Ctrl+0 reset the page zoom *and* refit, Ctrl+-
  // zoomed the page out *and* zoomed the floor plan out under it. Shift is
  // not a chord here -- `+` is Shift+= on most keyboards.
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // A keydown dispatched at the window has no element to ask, and calling
  // .matches on it threw before any shortcut was reached.
  const target = e.target;
  if (target && typeof target.matches === 'function'
      && target.matches('input, select, textarea')) {
    if (e.key === 'Escape') target.blur();
    return;
  }
  const cx = canvas.clientWidth / 2;
  const cy = canvas.clientHeight / 2;
  if (e.key === 'f') { renderer.fit(state.selected, { glide: true }); invalidate(); }
  else if (e.key === '0') { renderer.fit(null, { glide: true }); invalidate(); }
  else if (e.key === '+' || e.key === '=') { renderer.zoomAt(cx, cy, 1.25); invalidate(); }
  else if (e.key === '-') { renderer.zoomAt(cx, cy, 0.8); invalidate(); }
  else if (e.key === 'Escape') {
    state.selected = null;
    state.picked = [];
    state.traffic.test.on = false;
    refreshPanels();
    invalidate();
  }
  else if (e.key === '/') { e.preventDefault(); $('filter').focus(); }
  else if (e.key === 'p' || e.key === 'P') actions.setPlan(!state.plan);
  else if (e.key === ' ' && state.selected) { e.preventDefault(); actions.toggleCollapse(state.selected); }
});

// Reloading empties the viewer: whatever was dropped, built, edited or set
// is gone, and nothing on the page brings it back. So while there is
// anything to lose, the reload keys are not the browser's -- the one chord
// taken from it, in the capture phase so a text box cannot let it through --
// and leaving the page any other way (its reload button, closing the tab)
// asks first. A page as its URL loaded it, untouched, reloads as ever: the
// reload brings all of it back.
for (const type of ['input', 'change', 'drop']) document.addEventListener(type, () => { state.touched = true; }, true);
document.addEventListener('click', (e) => {
  if (e.target && e.target.closest && e.target.closest('button')) state.touched = true;
}, true);

/** Whether a reload would lose anything: something loaded or written, and touched since. */
function workToLose() {
  if (!state.touched) return false;
  return state.rawOverlays.size > 0 || !!String(state.layoutText || '').trim() || !!$('editor-text').value.trim();
}

const RELOAD_NOTE = 'Ctrl+R (⌘R, F5) would reload the page and empty the viewer, so here it does nothing. '
  + 'To reload anyway, use the browser’s own reload button: it asks first.';
window.addEventListener('keydown', (e) => {
  const reload = e.key === 'F5' || ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'r' || e.key === 'R'));
  if (!reload || !workToLose()) return;
  e.preventDefault();
  e.stopPropagation();
  if (!state.notices.some((n) => n.text === RELOAD_NOTE)) note('note', RELOAD_NOTE);
  actions.toggleNotices(true);
}, true);
window.addEventListener('beforeunload', (e) => {
  if (!workToLose()) return;
  e.preventDefault();
  e.returnValue = '';
});

window.addEventListener('resize', invalidate);

// drag and drop
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  if (++dragDepth === 1) $('drop').hidden = false;
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('drop').hidden = true; } });
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  $('drop').hidden = true;
  // A dropped folder carries no files of its own: where the browser hands over
  // a handle for it, it opens in the file browser rather than doing nothing.
  const dropped = [...e.dataTransfer.files];
  const dir = await directoryFromDataTransfer(e.dataTransfer);
  if (dir) { openDirectory(dir, { path: [] }); return; }
  if (dropped.length) ingestFiles(asItems(dropped));
});

// ------------------------------------------------------------------ tooltip

function showTooltip(node, x, y) {
  const tip = $('tooltip');
  if (!node) { tip.hidden = true; return; }
  const lines = [`${node.name}   (${node.kind})`, node.path];
  if (node.children.length) lines.push(`${countDescendants(node)} inside${node.collapsed ? ' — collapsed' : ''}`);
  for (const overlay of state.activeOverlays) {
    const reading = overlayValue(overlay, node);
    if (reading) lines.push(`${overlay.label}: ${readingText(overlay, reading.value)}`);
  }
  // A switch, with load on the cables: how full it is.
  const switches = state.switchLoads();
  const rec = switches && switches.get(node);
  if (rec) lines.push(...switchTip(rec, state.cableView()));
  // A host, with load on the cables: what it sends and receives.
  else if (node.links.length && !node.children.length) {
    for (const line of hostTip(state, node, state.cableView())) lines.push(line);
  }
  // What went wrong there.
  const found = state.findings().hosts.get(node);
  if (found) for (const f of found) lines.push(`${f.severity === 'critical' ? '✖' : '⚠'} ${f.text}`);
  placeTooltip(lines, x, y);
}

// One name for what a cable hit covers, so moving along the same cable does
// not count as a new one.
const cableKey = (hit) => (hit ? hit.cables.map(({ cable, member }) => {
  const id = cable.members ? `${cable.members[0].key}>${cable.to.key}` : `${cable.a.key}>${cable.b.key}`;
  return `${cable.net}:${id}:${member ? member.key : ''}`;
}).join('|') : '');

// The flows each hovered cable carries, worked out once the pointer rests on
// it: finding them is a routing of its own.
const cableFlows = { key: '', source: null, value: null, timer: null };
const FLOWS_AFTER_MS = 150;

/** A cable's tooltip: what it is, what it carries, and the flows that cross it. */
function showCableTooltip(hit, x, y) {
  const view = state.cableView();
  // The flows behind what is drawn: the model's, wherever it is shown.
  const source = view && view.view !== 'measured' ? view.model : null;
  const key = cableKey(hit);
  if (cableFlows.key !== key || cableFlows.source !== source) {
    clearTimeout(cableFlows.timer);
    Object.assign(cableFlows, { key, source, value: null, timer: null });
    if (source && source.flows.length) {
      cableFlows.timer = setTimeout(() => {
        cableFlows.timer = null;
        cableFlows.value = flowsOver(state.model, source.flows, cableLinks(hit), source.opts);
        // Still on the same cable: fill the list in where the tooltip is.
        if (cableKey(renderer.hoverCable) === key) showCableTooltip(renderer.hoverCable, lastTip.x, lastTip.y);
      }, FLOWS_AFTER_MS);
    }
  }
  const flows = source ? (source.flows.length ? cableFlows.value || 'pending' : null) : null;
  placeTooltip(cableTip(state, hit, view, flows), x, y);
}

/** The model's cables a hit stands for: a splice member's own, or all of them. */
function cableLinks(hit) {
  const out = [];
  for (const { cable, member } of hit.cables) {
    if (cable.members) {
      for (const rec of cable.links) if (!member || rec.member === member) out.push(rec.link);
    } else {
      out.push(cable.link, ...(cable.more || []));
    }
  }
  return out;
}

const lastTip = { x: 0, y: 0 };

function placeTooltip(lines, x, y) {
  const tip = $('tooltip');
  lastTip.x = x;
  lastTip.y = y;
  tip.textContent = lines.join('\n');
  tip.hidden = false;
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  // Clamped at both ends, as the vertical one beside it already was. Keeping
  // the tooltip inside the right edge can push its left past zero once the
  // canvas is narrower than the tooltip, and the name -- the part worth
  // reading -- is what goes off the side.
  tip.style.left = `${Math.max(4, Math.min(x + 14, canvas.clientWidth - w - 6))}px`;
  tip.style.top = `${Math.max(4, Math.min(y + 16, canvas.clientHeight - h - 24))}px`;
}

// ----------------------------------------------------------------- main loop

function frame(now) {
  // A camera glide (DV-044) draws a frame a step; landed, nothing more.
  if (renderer.stepFlight(now ?? performance.now())) needsDraw = true;
  if (needsDraw) {
    needsDraw = false;
    syncViewDot();
    renderer.draw();
    $('statusinfo').textContent =
      `${state.model.all.length.toLocaleString()} elements · ${renderer.stats.drawn.toLocaleString()} drawn · ` +
      `${renderer.stats.links.toLocaleString()} links · ` +
      (renderer.stats.flows ? `${renderer.stats.flows.toLocaleString()} flows · ` : '') +
      litStatus() +
      // How many cables have their figure printed, while that is asked for.
      (state.traffic.labels ? `${renderer.stats.labels.toLocaleString()} figures · ` : '') +
      `zoom ${renderer.camera.scale.toFixed(2)}× · ` +
      'drag pan · wheel zoom · dbl-click collapse · / filter · f fit';
  }
  requestAnimationFrame(frame);
}

/**
 * What the editor's line makes, for the status bar (DV-036): how many, and
 * how many boxes stand for them where that is not the same -- 204,800
 * servers drawn as their 5,120 racks.
 */
function litStatus() {
  const n = state.lit ? state.lit.els.length : 0;
  if (!n) return '';
  const shapes = renderer.litShapes();
  const m = shapes ? shapes.count : 0;
  const shown = m === n ? '' : m ? `, drawn as ${m.toLocaleString()}` : ', none drawn';
  return `${n.toLocaleString()} highlighted${shown} · `;
}

function debounce(fn, ms) {
  let timer = null;
  let waiting = null;          // the arguments of the call still to run
  const run = () => {
    const args = waiting;
    waiting = null;
    timer = null;
    fn(...args);
  };
  const call = (...args) => {
    clearTimeout(timer);
    waiting = args;
    timer = setTimeout(run, ms);
  };
  // Run the call still waiting, now rather than when the delay is up. Says
  // whether there was one.
  call.flush = () => {
    if (!waiting) return false;
    clearTimeout(timer);
    run();
    return true;
  };
  call.pending = () => waiting !== null;
  return call;
}

// The About box is the one place a version belongs in a viewer with no
// chrome to put it in, and it is written from js/version.js rather than
// typed into index.html so there is no third copy of the number to forget.
// A bug report that quotes it names a tree.
const versionSlot = document.getElementById('version');
if (versionSlot) versionSlot.textContent = VERSION;

loadLiveState();
boot();
restoreBrowser();
requestAnimationFrame(frame);

// The fallback banner in index.html watches for this flag. If the module
// graph did not run to completion -- file:// blocks modules entirely, and a
// browser cache holding a previous js/ behind a newer index.html runs old
// code that never sets it -- the banner appears and says what to do.
window.__dcLayoutViewer = 'ready';
