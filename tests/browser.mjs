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

// Browser regression tests: node tests/browser.mjs
//
// run.mjs covers the modules. This covers the wiring between them and the
// page -- which is where the bugs have actually been. A dead × on a metric
// card, an aggregation picker with nothing to control, a net's tick following
// you to a different floor plan, Ctrl+F moving the camera: none of those are
// reachable from a module test, and every one of them shipped.
//
// Each test below is a fixed bug. The point is not coverage for its own sake;
// it is that these particular things were wrong once and nothing else would
// notice if they went wrong again.
//
// The repo has no dependencies and this does not add one: Playwright is found
// if it happens to be installed, and the whole suite skips with a message if
// it is not, the way run.mjs skips its dcimport tests without python3.

import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { VERSION } = await import(join(root, 'js/version.js'));
const { wiredLayout } = await import(join(root, 'tests/wired.mjs'));
const { parseLayout } = await import(join(root, 'js/parse.js'));
let failures = 0;
let count = 0;
let current = '';

// `--strict` makes a missing browser a failure instead of a skip. CI passes
// it: the whole point of this suite is lost if a broken Playwright install
// turns it into a green run that tested nothing, and that failure would look
// exactly like success.
const STRICT = process.argv.includes('--strict');

function unavailable(why) {
  if (STRICT) {
    console.error(`  FAIL  browser tests: ${why} -- and --strict says they must run`);
    console.log('1/1 browser tests FAILED');
    process.exit(1);
  }
  console.log(`  browser tests: skipped (${why})`);
  process.exit(0);
}

function ok(cond, name) {
  count++;
  if (!cond) {
    failures++;
    console.error(`  FAIL  ${current ? `${current}: ` : ''}${name}`);
  }
}
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b),
  `${name}  (${JSON.stringify(a)} != ${JSON.stringify(b)})`);

// ------------------------------------------------------------------ finding playwright

/**
 * Playwright, from wherever it is. A bare import works when it is installed
 * beside the repo or on NODE_PATH; otherwise the global root is asked, which
 * is where a machine that has run `npm i -g playwright` keeps it.
 */
async function loadChromium() {
  const tries = ['playwright-core', 'playwright'];
  const globalRoot = spawnSync('npm', ['root', '-g'], { encoding: 'utf8' });
  if (!globalRoot.error && globalRoot.stdout) {
    const dir = globalRoot.stdout.trim();
    for (const pkg of ['playwright-core', 'playwright']) {
      const entry = join(dir, pkg, 'index.mjs');
      if (existsSync(entry)) tries.push(entry);
    }
  }
  for (const spec of tries) {
    try {
      const mod = await import(spec);
      if (mod.chromium) return mod.chromium;
    } catch { /* try the next one */ }
  }
  return null;
}

// ------------------------------------------------------------------ the server
//
// The page is loaded over http rather than file:// because it is a set of ES
// modules, and because ?layout=&results= is one of the things under test.
// Fixtures are served from memory: two of them have to be at different paths
// under the same name, which is the whole point of that test, and inventing
// directories in the working tree to prove it is not worth the mess.

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.tsv': 'text/tab-separated-values', '.dc': 'text/plain', '.json': 'application/json',
};

const FEED_HEAD = 'Timestamp\thost\trtt\n';
const FEED_ROW = (at, host, value) => `2026-09-16T12:00:${at}\t${host}\t${value}\n`;

// Two racks of three named servers under one spine: small enough to read a
// comparison off by eye.
const TINY = [
  'dc D',
  '  row A',
  '    rack r[1..2] u=10',
  '      node h[1..3] role=server name={rack}{id}',
  '      node t role=tor +switch name={rack}tor',
  '  row S',
  '    rack SP u=4',
  '      node spine role=spine +switch',
  'net nic gbps=25',
  'net up gbps=100',
  'link nic scope=rack role=server role=tor',
  'link up role=tor role=spine',
].join('\n');

const fixtures = new Map([
  ['/fx/tiny.dc', TINY],
  ['/fx/runs/monday/results.tsv', '!test alpha unit=A\nalpha\tDH1/A/R01/u01\t21\n'],
  ['/fx/runs/tuesday/results.tsv', '!test beta unit=B\nbeta\tDH1/A/R01/u02\t42\n'],
  // A file that grows between reads, which is what a live dashboard watches.
  ['/fx/live/feed.tsv', FEED_HEAD + FEED_ROW('00', 'DH1/A/R01/u01', 100)],
  // The dual-plane fabric with one spine that can forward only 150G.
  ['/fx/slow-spine.dc', readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node spine1 at=6 u=2 role=spine plane=1 +switch', 'node spine1 at=6 u=2 role=spine plane=1 +switch gbps=150')],
  // Every dual-plane server measured at 77,000 Mb/s, both directions added,
  // under a name that does not say so.
  ['/fx/iperf-total.tsv', `!test iperf_total_mbps unit=Mb/s label="iperf total"\n${
    [1, 2, 3, 4].flatMap((r) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `iperf_total_mbps\tR0${r}/s${n}\t77000\n`)).join('')}`],
  // The dual-plane fabric with spines that pass two million packets a second.
  ['/fx/pps-spines.dc', readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node spine1 at=6 u=2 role=spine plane=1 +switch', 'node spine1 at=6 u=2 role=spine plane=1 +switch pps=2000000')
    .replace('node spine2 at=2 u=2 role=spine plane=2 +switch', 'node spine2 at=2 u=2 role=spine plane=2 +switch pps=2000000')],
  // The dual-plane fabric with servers that send and take in half a million
  // packets a second each way.
  ['/fx/pps-servers.dc', readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node s[1..8] u=2 role=server +x86', 'node s[1..8] u=2 role=server +x86 pps=500000')],
  // The dual-plane fabric with its switches defined once by a model line:
  // 900 ns and a 2 MB buffer each.
  ['/fx/modelled.dc', `model fabric-switch +switch latency=900ns buffer=2MB\n${readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace(/\+switch/g, 'model=fabric-switch')}`],
  // The same, with the bond sharing every flow evenly.
  ['/fx/bonded-even.dc', readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace(/^(net nica .*)$/m, '$1 bond=nic balance=even').replace(/^(net nicb .*)$/m, '$1 bond=nic balance=even')],
  // What each dual-plane server achieved, all-to-all at 40 Gb/s, with the
  // cable between R02/tora and SP1/spine1 at 30G of its 100G -- results for
  // explaining by the network.
  ['/fx/explain.tsv', `!test achieved_gbps unit=Gb/s label="Achieved"\n${[1, 2, 3, 4].flatMap((r) => [1, 2, 3, 4, 5, 6, 7, 8]
    .map((n) => `achieved_gbps\tR0${r}/s${n}\t${r === 2 ? '24.032' : '34.677'}\n`)).join('')}`],
  // Every dual-plane server at the same 30 Gb/s: a limit of their own.
  ['/fx/own.tsv', `!test achieved_gbps unit=Gb/s label="Achieved"\n${[1, 2, 3, 4].flatMap((r) => [1, 2, 3, 4, 5, 6, 7, 8]
    .map((n) => `achieved_gbps\tR0${r}/s${n}\t30\n`)).join('')}`],
  // Its servers with limits of their own: 10G a connection, 60G of CPU.
  ['/fx/cpu-servers.dc', readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('node s[1..8] u=2 role=server +x86', 'node s[1..8] u=2 role=server +x86 stream=10 cpugbps=60')],
  // Every dual-plane server's CPU half busy with other work, as measured.
  ['/fx/cpu-busy.tsv', `!test cpu_util unit=% label="CPU busy"\n${[1, 2, 3, 4].flatMap((r) => [1, 2, 3, 4, 5, 6, 7, 8]
    .map((n) => `cpu_util\tR0${r}/s${n}\t50\n`)).join('')}`],
  // The dual-plane fabric with each server's two NICs bonded.
  ['/fx/bonded.dc', readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace(/^(net nica .*)$/m, '$1 bond=nic').replace(/^(net nicb .*)$/m, '$1 bond=nic')],
  // The leaf-spine example with no gbps= on its cables, and its port rates
  // as a "Cable traffic" card: what arista-tools metrics writes (DV-011).
  ['/fx/fabric-no-gbps.dc', readFileSync(join(root, 'examples/fabric/fabric.dc'), 'utf8').replace(' gbps=100', '')],
  ['/fx/cable-traffic.tsv', readFileSync(join(root, 'examples/fabric/counters.tsv'), 'utf8')
    .replace(/^port_rate\t/gm, 'link_gbps\t')
    .replace('!test port_rate unit=Gb/s label="Switch port counters" short=PORT', '!test link_gbps unit=Gb/s label="Cable traffic"')],
]);

function serve() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    if (fixtures.has(path)) {
      // no-store, because two of the tests below change a fixture and read it
      // again: a cached copy would make a live reload look broken when it is
      // the test that is lying.
      res.writeHead(200, {
        'content-type': 'text/tab-separated-values',
        'cache-control': 'no-store',
      });
      res.end(fixtures.get(path));
      return;
    }
    const rel = normalize(path === '/' ? '/index.html' : path).replace(/^(\.\.[/\\])+/, '');
    const file = join(root, rel);
    if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end('no'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'text/plain' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

// ------------------------------------------------------------------ the harness

const chromium = await loadChromium();
if (!chromium) unavailable('no playwright installed');

let browser;
try {
  browser = await chromium.launch();
} catch (err) {
  unavailable(`chromium would not launch -- ${err.message.split('\n')[0]}`);
}

const { server, port } = await serve();
const base = `http://127.0.0.1:${port}/`;
const page = await browser.newPage();
// Fit and a click in the tree glide the camera (DV-044), unless reduced
// motion is asked for. Asked for here, so every test reads the camera where
// it lands; the glide has a test of its own, which turns motion back on.
await page.emulateMedia({ reducedMotion: 'reduce' });

// ------------------------------------------------------------------ waiting for the page
//
// A test acts, then has to let the page finish what that started before it
// reads anything. That used to be a fixed pause after every action, 200 ms
// to 2.6 s each, and the pauses were most of this suite's time: waiting for
// work that was over within a frame or two (DV-037). So the page counts its
// own unfinished work -- the timers it has set (the editor's debounced
// re-parse, the explain panel's deferred routing, a hovered cable's flows),
// its fetches, and the files and responses it is still reading -- and
// settle() returns once there has been none for two frames in a row, so
// whatever that work changed has been drawn as well.
//
// The figure each settle() carries is the pause it replaced, kept as the
// longest it will wait: a page that never goes quiet is waited on exactly as
// long as it used to be, and never longer. Live reload's timer is an
// interval, which is not counted, so the test that needs real time to pass
// for it says so with page.waitForTimeout.
await page.addInitScript(() => {
  const timers = new Set();
  let reading = 0;
  const { setTimeout: set, clearTimeout: clear } = window;
  window.setTimeout = function setTimeout(fn, ms, ...args) {
    // The app's own timers: those set from its modules under js/. Not
    // index.html's, which checks 1.2 s after every load that the modules
    // started, and would otherwise hold up every load by that long.
    if (typeof fn !== 'function' || !/\/js\/[^/]+\.m?js/.test(new Error().stack)) {
      return set.call(this, fn, ms, ...args);
    }
    const id = set.call(this, (...a) => { timers.delete(id); fn(...a); }, ms, ...args);
    timers.add(id);
    return id;
  };
  window.clearTimeout = function clearTimeout(id) {
    timers.delete(id);
    return clear.call(this, id);
  };
  const counted = (owner, name) => {
    const real = owner[name];
    if (typeof real !== 'function') return;
    owner[name] = function (...a) {
      reading++;
      const done = () => { reading--; };
      let p;
      try { p = real.apply(this, a); } catch (err) { done(); throw err; }
      Promise.resolve(p).then(done, done);
      return p;
    };
  };
  counted(window, 'fetch');
  for (const name of ['text', 'json', 'arrayBuffer', 'blob']) counted(Response.prototype, name);
  for (const name of ['text', 'arrayBuffer']) counted(Blob.prototype, name);
  window.__dcPending = () => timers.size + reading;
});

// Where the run's time goes, said at the end of it, so a suite that has
// grown slow says which tests made it so.
const clock = { start: performance.now(), settle: 0, paused: 0, loads: 0, tests: [], full: [] };
const pause = page.waitForTimeout.bind(page);
page.waitForTimeout = async (ms) => {
  const t = performance.now();
  try { return await pause(ms); } finally { clock.paused += performance.now() - t; }
};

/** Wait until the page has nothing left to do, for at most `most` ms. */
async function settle(most = 1000) {
  const t = performance.now();
  try {
    if (!await quiet(most)) clock.full.push([most, current]);
  } finally {
    clock.settle += performance.now() - t;
  }
}

async function quiet(most) {
  const t = performance.now();
  try {
    return await page.evaluate((limit) => new Promise((resolve) => {
      const until = performance.now() + limit;
      let quiet = 0;
      const look = () => {
        quiet = window.__dcPending && window.__dcPending() ? 0 : quiet + 1;
        if (quiet >= 2) resolve(true);
        else if (performance.now() >= until) resolve(false);
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }), most);
  } catch {
    // The page navigated away under the question: wait as the pause did.
    await pause(Math.max(0, most - (performance.now() - t)));
    return false;
  }
}

/**
 * Open the page (`url` after the base, as test() takes it), or `reload` it,
 * and wait until the app has run and finished what it started: the files
 * ?layout= and ?results= name are fetches, so settle() waits for them. This
 * replaces waitUntil: 'networkidle', which by definition waits half a second
 * after the last request, on every one of the suite's hundred-odd loads.
 */
async function open(url = '', { reload = false, most = 10000 } = {}) {
  const t = performance.now();
  try {
    if (reload) await page.reload({ waitUntil: 'load' });
    else await page.goto(base + url, { waitUntil: 'load' });
    // A page that never says ready is the test's to fail, on what it reads.
    await page.waitForFunction(() => window.__dcLayoutViewer === 'ready', null, { timeout: most }).catch(() => {});
    await quiet(most);
  } finally {
    clock.loads += performance.now() - t;
  }
}

// Anything the page complains about is a failure of the test that caused it.
// Several of the bugs below were silent in the UI and loud in the console.
// It is all listed as failures at the end; an uncaught error is also said
// the moment it is thrown, so a run that is going wrong says why while it
// goes, not only on its last lines.
const noise = [];
const thrown = [];
const said = (what) => {
  thrown.push({ test: current, what });
  console.error(`  page error  ${current || '(between tests)'}: ${what}`);
};
// Where it was thrown, too. Playwright's pageerror carries only the message
// -- a module that does not parse arrives as "SyntaxError: Unexpected
// identifier 'the'" with an empty stack, naming no file -- so the location
// is asked of Chromium itself, over the DevTools protocol. If that session
// will not open, pageerror says the bare message instead.
let located = false;
page.on('pageerror', (e) => {
  noise.push(`${current}: pageerror ${String(e).split('\n')[0]}`);
  if (!located) said(String(e).split('\n')[0]);
});
page.on('console', (m) => { if (m.type() === 'error') noise.push(`${current}: console ${m.text()}`); });
try {
  const cdp = await page.context().newCDPSession(page);
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails: d }) => {
    const top = (d.stackTrace && d.stackTrace.callFrames[0]) || d;
    const what = (d.exception && (d.exception.description || d.exception.value)) || d.text;
    // js/app.js, say, rather than the server's URL; the page's own inline
    // script is index.html, whatever ?query it was opened with.
    const file = top.url && top.url.startsWith(base) ? new URL(top.url).pathname.slice(1) || 'index.html' : top.url;
    const where = file && Number.isInteger(top.lineNumber)
      ? `  (at ${file}:${top.lineNumber + 1}:${top.columnNumber + 1})` : '';
    said(`${String(what).split('\n')[0]}${where}`);
  });
  await cdp.send('Runtime.enable');
  located = true;
} catch { /* the bare message, from pageerror */ }

async function finish() {
  for (const line of noise) {
    failures++;
    count++;
    console.error(`  FAIL  ${line}`);
  }
  await browser.close();
  server.close();
  const s = (ms) => `${(ms / 1000).toFixed(1)}s`;
  console.log(`  time  ${s(performance.now() - clock.start)}: ${s(clock.loads)} opening the page, `
    + `${s(clock.settle)} letting it settle, ${s(clock.paused)} in fixed pauses`
    + (clock.full.length ? `; ${clock.full.length} settle() calls never saw the page go quiet` : ''));
  if (process.env.BROWSER_TIMING) for (const [ms, name] of clock.full) console.log(`  full  ${ms} ms  ${name}`);
  for (const [ms, name] of clock.tests.sort((a, b) => b[0] - a[0]).slice(0, 5)) {
    console.log(`  slow  ${s(ms).padStart(6)}  ${name.length > 90 ? `${name.slice(0, 89)}…` : name}`);
  }
  console.log(failures
    ? `${failures}/${count} browser tests FAILED`
    : `all ${count} browser tests passed`);
  process.exit(failures ? 1 : 0);
}

const LAYOUT = readFileSync(join(root, 'examples/small.dc'), 'utf8');
const RESULTS = readFileSync(join(root, 'examples/small-results.tsv'), 'utf8');

/**
 * A fresh page per test: state leaking between them would hide exactly the
 * bugs here. BROWSER_ONLY=text runs only the tests whose names hold it.
 */
async function test(name, fn, { url = '' } = {}) {
  if (process.env.BROWSER_ONLY && !name.includes(process.env.BROWSER_ONLY)) return;
  current = name;
  const t = performance.now();
  await open(url);
  try {
    await fn();
  } catch (err) {
    failures++;
    count++;
    console.error(`  FAIL  ${name}: threw -- ${String(err).split('\n')[0]}`);
  }
  clock.tests.push([performance.now() - t, name]);
  current = '';
}

// ------------------------------------------------------------------ the page comes up
// Every test opens the page, so a page that does not come up fails all of
// them, each after a 30-second timeout, each naming a symptom ("page.click:
// Timeout 30000ms exceeded") rather than the cause. That is what a module
// that does not parse looks like from here: with the `/**` an edit in DV-005
// dropped from a doc comment in app.js, this suite ran for 25 minutes and
// printed 195 failures, and the SyntaxError, with no file or line, appeared
// only in the list at the end. So the page is loaded once before any test.
// If app.js did not run to its last line -- which sets
// window.__dcLayoutViewer -- or anything was thrown on the way, the run
// stops here, with what the page said.
current = 'the page comes up';
await page.goto(base, { waitUntil: 'networkidle' });
{
  const ready = await page.evaluate(() => window.__dcLayoutViewer === 'ready');
  const errors = thrown.filter((t) => t.test === current).map((t) => t.what);
  ok(ready && !errors.length, `app.js runs to its end and nothing is thrown${errors.length
    ? `: ${errors.join('; ')}`
    : ready ? '' : ': it stopped short without throwing'}`);
  if (!ready || errors.length) {
    console.error('  stopping: every test after this opens the same page, and could only time out');
    await finish();
  }
}
current = '';

// ------------------------------------------------------------------ page helpers

// Hide non-matching, values, tiles and Export plan are in the View menu
// (DV-044): opened, or closed again, as a reader would, with its button.
const viewMenu = async (open) => {
  const isOpen = await page.evaluate(() => !document.querySelector('#view-pop').hidden);
  if (isOpen !== open) await page.click('#btn-view');
};

const drop = (name, text) => page.evaluate(([n, t]) => {
  const dt = new DataTransfer();
  dt.items.add(new File([t], n, { type: 'text/plain' }));
  document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
}, [name, text]);

// The ideal even split, where a check's numbers are its rather than a
// hash's: the page routes hashed per connection unless told otherwise.
const ideal = async () => {
  await page.locator('#cable-load .btnrow select').first().selectOption('even');
  await settle(300);
};

const openLayout = async (text = LAYOUT) => {
  await page.click('#btn-edit');
  await page.evaluate((t) => {
    const ta = document.querySelector('#editor-text');
    ta.value = t;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
  await settle(500);      // the editor re-parse is debounced at 250ms
  await page.click('#btn-edit');
};

const expandCards = () => page.evaluate(() => {
  document.querySelectorAll('#overlays .overlay-head').forEach((h) => h.click());
});
const cardNames = () => page.evaluate(() =>
  [...document.querySelectorAll('#overlays .overlay .overlay-name')].map((e) => e.textContent.trim()));
const groupNames = () => page.evaluate(() =>
  [...document.querySelectorAll('#overlays .overlay-group-name')].map((g) => g.textContent.trim()));
/**
 * How many samples a metric holds, read off the card's own remove button --
 * which is where the viewer already says it, so the test reads what a person
 * reads instead of reaching into the app's state.
 */
const sampleCount = (name) => page.evaluate((wanted) => {
  for (const card of document.querySelectorAll('#overlays .overlay')) {
    const label = card.querySelector('.overlay-name');
    if (!label || label.textContent.trim() !== wanted) continue;
    const m = /its ([\d,]+) samples?/.exec(card.querySelector('.overlay-x').title);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  }
  return null;
}, name);

/** The Structure panel's build button: a floor plan out of the loaded names. */
const buildPlan = async ({ confirm = false } = {}) => {
  await page.click('#build .btnrow button');
  if (confirm) await page.click('#build .btnrow button');
  await settle(700);
};

/**
 * The "last N records" box. Set deliberately in every test that depends on
 * it, in both directions: it is remembered across reloads, so a test that set
 * it would otherwise be tailing every test that ran after it.
 */
const setTail = async (value) => {
  await page.evaluate((v) => {
    const box = document.querySelector('#live input[type=number]:not([min="1"])');
    box.value = v;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  }, String(value));
  await settle(600);
};

const statsLine = () => page.evaluate(() =>
  document.querySelector('#overlays .overlay-stats')?.innerText.replace(/\s+/g, ' ').trim() || '');
const netTicks = () => page.evaluate(() =>
  [...document.querySelectorAll('#nets input[type=checkbox]')].map((c) => c.checked));
const zoom = () => page.evaluate(() => {
  const m = /zoom ([\d.]+)×/.exec(document.querySelector('#statusinfo').textContent);
  return m ? m[1] : '';
});
const key = (k, mods = {}) => page.evaluate(([k, mods]) =>
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...mods })), [k, mods]);
const wheelIn = (times = 8) => page.evaluate((n) => {
  const c = document.querySelector('#view');
  const r = c.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    c.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: r.width / 2, clientY: r.height / 2, bubbles: true }));
  }
}, times);

// ------------------------------------------------------------------ the tests

// Two different files with one name. Overlays are grouped by the file they
// came from and a re-read replaces what that file brought last time, so
// keying on the bare name made the second file delete the first -- silently,
// against the one rule these overlays have.
await test('two files, one name', async () => {
  await openLayout();
  await page.evaluate(([a, b]) => {
    const dt = new DataTransfer();
    dt.items.add(new File([a], 'results.tsv', { type: 'text/plain' }));
    dt.items.add(new File([b], 'results.tsv', { type: 'text/plain' }));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, ['!test alpha unit=A\nalpha\tDH1/A/R01/u01\t1\n', '!test beta unit=B\nbeta\tDH1/A/R01/u02\t2\n']);
  await settle(700);
  eq((await cardNames()).sort(), ['alpha', 'beta'], 'both files keep their metric');
  eq(await groupNames(), ['results.tsv', 'results.tsv (2)'], 'as two groups, numbered apart');
  // Numbering them is a note, not a warning, so the report stays folded away
  // until it is asked for -- unlike the bad-metadata load further down.
  ok(await page.evaluate(() => document.querySelector('#notices').hidden),
     'the report does not barge in over a note');
  await page.click('#notices-btn');
  const report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(report.includes('arrived twice'), 'and says why they were numbered when opened');
});

// ?results= called every file by its last path segment, so two runs of the
// same file name collided the same way. This is the documented way to share
// a prepared view, so it is the worst place for it.
await test('two results URLs, one file name', async () => {
  eq(await groupNames(), ['fx/runs/monday/results.tsv', 'fx/runs/tuesday/results.tsv'],
     'each URL is its own group, named by path');
  eq((await cardNames()).sort(), ['alpha', 'beta'], 'and both metrics survive');
}, { url: '?layout=examples/small.dc&results=fx/runs/monday/results.tsv,fx/runs/tuesday/results.tsv' });

// removeOverlay deleted by overlay.name; overlays are keyed by file *and*
// test, so it matched nothing and the card sat there. The group × deletes by
// key and always worked, which is what hid it.
await test('the × on a metric card removes that metric', async () => {
  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  const before = await cardNames();
  ok(before.length === 4, `four metrics load  (${before.length})`);
  await page.click('#overlays .overlay .overlay-x');
  await settle(300);
  eq(await cardNames(), before.slice(1), 'the first card goes, and only it');
  await page.click('#overlays .overlay-group .overlay-x');
  await settle(300);
  eq(await cardNames(), [], 'and the group × takes the rest');
});

// The two standardize switches keep their measurement across an off/on cycle
// on purpose. Changing the aggregation makes it a measurement of something
// else, and while standardizing was off the change did not drop it -- so the
// same metric coloured two ways depending on the order the switches went.
await test('standardizing does not depend on click order', async () => {
  const setAll = (v) => page.evaluate((v) => {
    const s = document.querySelector('.allstd select');
    s.value = v;
    s.dispatchEvent(new Event('change', { bubbles: true }));
  }, v);
  const setAgg = (v) => page.evaluate((v) => {
    const s = document.querySelector('#overlays .overlay .grid2 select');
    s.value = v;
    s.dispatchEvent(new Event('change', { bubbles: true }));
  }, v);

  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  await expandCards();
  await setAgg('max');
  await setAll('colour');
  await settle(300);
  const direct = await statsLine();
  ok(/mean .* ± /.test(direct), `the card reports the distribution it is using  (${direct})`);

  await open('', { reload: true });
  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  await expandCards();
  await setAll('colour');
  await settle(200);
  await setAll('off');
  await setAgg('max');
  await setAll('colour');
  await settle(300);
  eq(await statsLine(), direct, 'reached the other way round, it is the same distribution');
});

// Verdicts are not averaged: the text path takes the worst, then the most
// common, and never reads overlay.agg. The card offered all thirteen
// aggregations anyway and showed "mean" for a metric of PASS and FAIL.
await test('a verdict metric offers no aggregation to pick', async () => {
  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  await expandCards();
  const combines = await page.evaluate(() =>
    [...document.querySelectorAll('#overlays .overlay')].map((o) => {
      const name = o.querySelector('.overlay-name').textContent.trim();
      const cell = o.querySelector('.grid2 select, .grid2 .muted');
      return `${name}=${cell.tagName === 'SELECT' ? 'select' : cell.textContent}`;
    }));
  ok(combines.filter((c) => c.endsWith('=select')).length === 3, `the three numeric metrics pick  (${combines})`);
  ok(combines.some((c) => c === 'Burn-in verdict=worst, then most common'),
     'and the verdict states its rule instead');
});

// A net's tick has to outlive the editor's re-parse, which builds fresh net
// objects on every keystroke. It was remembered by name alone, so it also
// outlived loading a different file: `net mgmt show=yes` arrived hidden.
await test('a net tick belongs to its own floor plan', async () => {
  const A = 'dc A\n  rack r1 u=4\n    node n1 at=1\n    node n2 at=2\n'
    + 'net mgmt color=#888\nnet data color=#4fa3ff\nlink data n1 n2\nlink mgmt n1 n2\n';
  const B = 'dc B\n  rack r1 u=4\n    node n1 at=1\n    node n2 at=2\n'
    + 'net data color=#4fa3ff show=yes\nnet mgmt color=#888 show=yes\nlink data n1 n2\nlink mgmt n1 n2\n';

  await drop('a.dc', A);
  await settle(600);
  eq(await netTicks(), [true, true], 'both nets start drawn');
  await page.evaluate(() => {
    const c = document.querySelector('#nets input[type=checkbox]');
    c.checked = false;
    c.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(300);
  eq(await netTicks(), [false, true], 'unticking one hides it');

  await openLayout(`${A}    node n3 at=3\n`);
  eq(await netTicks(), [false, true], 'editing the same layout keeps the choice');

  await drop('b.dc', B);
  await settle(600);
  eq(await netTicks(), [true, true], "another file's show=yes is not overruled");
});

// Every canvas shortcut is a bare key, and the handler never looked at the
// modifiers: Ctrl+F opened Find *and* refit the camera, Ctrl+- zoomed the
// page out *and* the floor plan under it.
await test('browser chords are the browser\'s', async () => {
  await openLayout();
  await wheelIn();
  await settle(200);
  const zoomed = await zoom();
  ok(zoomed !== '', 'the wheel zooms in');
  for (const [label, k, mods] of [
    ['Ctrl+F', 'f', { ctrlKey: true }],
    ['Ctrl+0', '0', { ctrlKey: true }],
    ['Ctrl+-', '-', { ctrlKey: true }],
    ['Cmd+0', '0', { metaKey: true }],
    ['Alt+f', 'f', { altKey: true }],
  ]) {
    await key(k, mods);
    await settle(120);
    eq(await zoom(), zoomed, `${label} leaves the camera alone`);
  }
  await key('0');
  await settle(200);
  ok(await zoom() !== zoomed, 'and a bare 0 still fits the view');
});

// The panel read its inputs with Number(input.value), and Number('') is 0:
// clearing the min box pinned the bottom of the colour scale to zero. Junk
// was worse than ignored -- it stayed in the box while the scale kept
// something else, so the box stopped describing the picture.
await test('a range box never shows what is not in force', async () => {
  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  await expandCards();
  const boxes = () => page.evaluate(() =>
    [...document.querySelectorAll('#overlays .overlay .rangerow input')].slice(0, 2).map((i) => i.value));
  const type = (value) => page.evaluate((v) => {
    const i = document.querySelector('#overlays .overlay .rangerow input');
    i.value = v;
    i.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);

  const start = await boxes();
  ok(start[0] !== '' && start[1] !== '', `the domain is filled in  (${start})`);
  await type('');
  await settle(200);
  eq(await boxes(), start, 'clearing the box puts back what is in force');
  await type('abc');
  await settle(200);
  eq(await boxes(), start, 'and so does a word');
  await type('5');
  await settle(200);
  eq(await boxes(), ['5', start[1]], 'a number applies');
});

// decimals=-1 reached toFixed, which throws outside 0..100, so one character
// in a data file took down every value label on the floor plan. The check
// belongs in the load report, and the draw must survive either way.
await test('a bad decimals= is reported, not thrown', async () => {
  await openLayout();
  await drop('bad.tsv', '!test crash unit=C decimals=-1 max=abc\n'
    + 'crash\tDH1/A/R01/u01\t21.5\ncrash\tDH1/A/R01/u02\t23.5\n');
  await settle(700);
  // A load with something wrong in it opens its own report; nothing less and
  // a broken file is still something you have to go looking for.
  ok(!await page.evaluate(() => document.querySelector('#notices').hidden),
     'the report opens itself on a warning');
  const report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(report.includes('decimals=-1 is outside 0..10'), 'the report names the bad setting');
  ok(report.includes('max=abc is not a number'), 'and the other one beside it');
  eq((await cardNames()), ['crash'], 'the metric still loads');
  await wheelIn(20);
  await settle(300);
  ok(true, 'and zooming in to draw its labels does not throw');
});

// The plain and glob branches of a bare filter term kept their own field
// lists, and the glob's had no attributes in it: `serv` found two servers
// and `*serv*` found none. A wildcard is meant to widen a search.
await test('a wildcard finds what the substring finds', async () => {
  await openLayout();
  const countFor = async (term) => {
    await page.fill('#filter', term);
    await settle(300);
    return page.evaluate(() => document.querySelector('#filter-count').textContent);
  };
  const plain = await countFor('serv');
  ok(/\d/.test(plain), `a substring search matches something  (${plain})`);
  eq(await countFor('*serv*'), plain, 'and the glob matches the same');
  // examples/small.dc gives its servers model=r7625.
  const model = await countFor('r7625');
  ok(/[1-9]/.test(model), `an attribute value is searchable  (${model})`);
  eq(await countFor('r76*'), model, 'and a glob over it finds the same');
  // != on text was read as = (DV-058).
  const [servers, all] = (await countFor('role=server')).split(' / ').map((n) => Number(n.replace(/,/g, '')));
  const [others] = (await countFor('role!=server')).split(' / ').map((n) => Number(n.replace(/,/g, '')));
  ok(servers > 0 && others > 0, `role=server and role!=server both match something  (${servers}, ${others})`);
  eq(servers + others, all, 'and between them everything, once');
});

// A z-score says how unusual and never how much, and the ramp clamps at its
// ends, so an outlier at -4.8σ painted exactly like one at -3.1σ. The card
// now says what ran off, the legend carries the real units under the sigma,
// and `fit` widens the range until nothing is clamped.
await test('the scale says what it could not reach', async () => {
  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  await page.evaluate(() => document.querySelectorAll('#overlays .overlay input[type=checkbox]')
    .forEach((c) => c.click()));
  await page.evaluate(() => {
    const s = document.querySelector('.allstd select');
    s.value = 'colour';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(500);
  await expandCards();

  const card = (name) => page.evaluate((n) => {
    const o = [...document.querySelectorAll('#overlays .overlay')]
      .find((x) => x.querySelector('.overlay-name').textContent.trim() === n);
    const rows = [...o.querySelectorAll('.legend-scale')].map((r) =>
      [...r.children].map((c) => c.textContent).join('|'));
    return { rows, tail: o.querySelector('.overlay-stats .bad')?.textContent || '',
             stats: o.querySelector('.overlay-stats').innerText.replace(/\s+/g, ' ') };
  }, name);

  const iperf = await card('iperf to ToR');
  eq(iperf.rows.length, 2, 'a standardised legend carries two rows');
  eq(iperf.rows[0], '≤ -3σ|mean|≥ +3σ', 'the ends say they are ends, not the edge of the data');
  ok(/Gb\/s/.test(iperf.rows[1]), `and the row under it is in the metric's units  (${iperf.rows[1]})`);
  ok(iperf.tail.includes('20 past the ends'), `the card counts what clamped  (${iperf.tail})`);
  ok(iperf.tail.includes('-4.82σ'), 'and names how far the furthest one got');
  ok(/± [\d.]+Gb\/s/.test(iperf.stats), `the spread carries its unit  (${iperf.stats})`);

  // Whether σ is a fair yardstick here -- the assumption a shared scale rests
  // on. Shown plainly on every standardised card, and marked only when the
  // tail is further from normal than chance explains at that sample size.
  ok(/[\d.]+% beyond ±2σ, normal ≈4\.5%/.test(iperf.stats),
     `the card reports the shape of the distribution  (${iperf.stats})`);
  const marked = await page.evaluate(() =>
    [...document.querySelectorAll('#overlays .overlay-stats .bad')].map((b) => b.textContent));
  ok(!marked.some((m) => m.includes('beyond ±2σ')),
     `and leaves it unmarked on data that behaves  (${marked.join(' / ')})`);

  // Fit widens the shared range until every metric fits inside it.
  await page.click('.allstd .zfit');
  await settle(500);
  eq(await page.evaluate(() => document.querySelector('.zspread').value), '5',
     'fit reaches past the furthest point on any standardised metric');
  for (const name of ['Inlet temp', 'iperf to ToR', 'fio random read']) {
    eq((await card(name)).tail, '', `${name} has nothing clamped after fit`);
  }
});

// The raw figure was recoverable from no surface at all in `values` mode,
// and a verdict was being given a sigma it cannot have.
await test('a reading shows the number and how unusual it is', async () => {
  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  await page.evaluate(() => document.querySelectorAll('#overlays .overlay input[type=checkbox]')
    .forEach((c) => c.click()));
  await page.fill('#filter', 'u01');
  await settle(400);
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('#tree .tree-row')].map((r) => r.innerText.trim()));
  await page.evaluate((i) => document.querySelectorAll('#tree .tree-row')[i].click(),
    rows.findIndex((r) => /^DH1-A-R01-u01/.test(r)));   // small.dc names its servers DH1-A-R01-u01 (DV-047)
  await settle(400);

  const readings = () => page.evaluate(() => {
    const h = [...document.querySelectorAll('#inspector h2')].find((x) => x.textContent === 'Readings');
    return h ? [...h.nextElementSibling.querySelectorAll('.reading')]
      .map((r) => r.innerText.replace(/\s+/g, ' ')) : [];
  });
  const setAll = (v) => page.evaluate((v) => {
    const s = document.querySelector('.allstd select');
    s.value = v;
    s.dispatchEvent(new Event('change', { bubbles: true }));
  }, v);

  const plain = await readings();
  ok(plain.some((r) => /Inlet temp [\d.]+C \(/.test(r)), `unstandardised reads in units  (${plain[0]})`);
  ok(!plain.some((r) => r.includes('σ')), 'and mentions no sigma at all');

  await setAll('values');
  await settle(400);
  const std = await readings();
  ok(std.some((r) => /Inlet temp [\d.]+C [-+][\d.]+σ/.test(r)),
     `standardised shows both the value and the z  (${std[0]})`);
  ok(std.some((r) => /Burn-in verdict PASS$|Burn-in verdict PASS /.test(r)),
     `a verdict is not given a sigma  (${std.find((r) => r.includes('Burn-in'))})`);
});

// The version is written into the About box by js/app.js from js/version.js.
// index.html carries an empty slot, so a broken import leaves the box reading
// "Datacenter Layout Viewer" with nothing after it -- which looks like a page
// that simply has no version rather than a page whose scripts half-ran. The

// ------------------------------------------------------------------ wide TSV
//
// A table of timestamps and hostnames, dropped on a viewer with no floor plan
// in it. Every part of that sentence used to be impossible: the reader, the
// hosts, and above all the plan -- there was nothing to paint on, and the
// answer was "write a .dc file first".

const WIDE = [
  'Timestamp\thost\trtt (us)\tloss %\tverdict',
  '2026-09-16T12:00:00\twr01r01u01\t184.2\t0.01\tpass',
  '2026-09-16T12:00:00\twr01r01u02\t191.0\t0.00\tpass',
  '2026-09-16T12:00:10\twr01r02u01\t204.5\t0.30\tfail',
  '2026-09-16T12:00:10\twr01r01u01 -> wr01r02u01\t410.0\t1.20\tpass',
  '',
].join('\n');

await test('a table loads without inventing a floor plan', async () => {
  await drop('live/room.tsv', WIDE);
  await settle(700);
  eq((await cardNames()).sort(), ['loss %', 'rtt', 'verdict'], 'one metric per column');
  // The .dc file is what says where the machines are. A viewer that answers
  // that question because a results file arrived is guessing at the one thing
  // it was not told, so it waits to be asked.
  const counts = await page.evaluate(() => document.querySelector('#filter-count').textContent);
  eq(counts, '0 elements', 'and no floor plan appears on its own');
  ok(await page.evaluate(() => /Build from data/.test(document.querySelector('#build').innerText)),
     'the Structure panel offers to build one');
});

await test('building a floor plan from the names in the data', async () => {
  await drop('live/room.tsv', WIDE);
  await settle(700);
  await buildPlan();
  const counts = await page.evaluate(() => document.querySelector('#filter-count').textContent);
  ok(/\d+ elements/.test(counts) && counts !== '0 elements', `a floor plan is built  (${counts})`);
  ok(await page.evaluate(() => !!document.querySelector('#tree .tree-row')),
     'and it is in the structure tree');
  // The hosts are placed by their names: wr01 r01 u01 is a room, a rack and a
  // machine, which is the whole reason this can be read off them at all.
  const rooms = await page.evaluate(() =>
    [...document.querySelectorAll('#tree .tree-row .tree-name')].map((e) => e.textContent.trim()));
  ok(rooms.includes('wr01'), `the room comes out of the hostname  (${rooms.slice(0, 4).join(', ')})`);
  // It is an ordinary layout: the editor opens it, and Download .dc keeps it.
  await page.click('#btn-edit');
  await settle(300);
  const text = await page.evaluate(() => document.querySelector('#editor-text').value);
  ok(/^dc DATA /m.test(text), 'the editor holds it as .dc text');
  ok(text.includes('name=wr01r01u01'), 'with every host named, so the readings still resolve');
  await page.click('#btn-edit');
  // And it can be thrown away again without unloading the data.
  await page.click('#build .btnrow button:nth-child(2)');
  await settle(400);
  eq(await page.evaluate(() => document.querySelector('#filter-count').textContent), '0 elements',
     'Clear takes the built plan away');
  eq((await cardNames()).length, 3, 'and leaves the data loaded');
});

// A results file in the original format builds a plan too -- its targets are
// paths through a floor plan somebody wrote, rows and all. Nothing about
// building one is particular to a table.
await test('a results file builds a floor plan from its targets', async () => {
  await drop('r.tsv', 'alpha\tDH1/A/R01/u01\t1\nalpha\tDH1/A/R01/u02\t2\nalpha\tDH1/B/R02/tor\t3\n');
  await settle(700);
  eq(await page.evaluate(() => document.querySelector('#filter-count').textContent), '0 elements',
     'nothing is built on its own here either');
  await buildPlan();
  const rooms = await page.evaluate(() =>
    [...document.querySelectorAll('#tree .tree-row .tree-name')].map((e) => e.textContent.trim()));
  ok(rooms.includes('DH1'), `the room in the target is a room  (${rooms.join(', ')})`);
  ok(rooms.includes('A') && rooms.includes('B'), 'and the rows in it are rows');
  ok(await page.evaluate(() =>
    !!document.querySelector('#overlays .overlay')
    && !/not on this floor plan/.test(document.querySelector('#build').innerText)),
     'with every target landing on it');
});

// Replacing a floor plan that came from a file takes two clicks: that file is
// what the data is meant to be read against, and one mis-click would swap it
// for a guess.
await test('a loaded floor plan is not replaced by one click', async () => {
  await openLayout();
  await drop('r.tsv', RESULTS);
  await settle(700);
  const before = await page.evaluate(() => document.querySelector('#filter-count').textContent);
  await page.click('#build .btnrow button');
  await settle(400);
  eq(await page.evaluate(() => document.querySelector('#filter-count').textContent), before,
     'the first click changes nothing');
  ok(await page.evaluate(() => /Replace the loaded floor plan\?/.test(document.querySelector('#build').innerText)),
     'and asks');
  await page.click('#build .btnrow button');
  await settle(700);
  ok(await page.evaluate(() => document.querySelector('#filter-count').textContent) !== before,
     'the second click does it');
});

// The smallest table there is: a counter, a host, a value. Read strictly this
// fell through to the results format -- where the first field is the test name
// -- so the three stamps became three metrics holding one sample each.
await test('a counter for a stamp is a stamp, not a metric name', async () => {
  await drop('t.tsv', '1\thost_1\t5\n2\thost_1\t6\n3\thost_1\t3\n');
  await settle(700);
  eq(await cardNames(), ['A'], 'one column, one metric, named for the column it is');
  eq(await sampleCount('A'), 3, 'holding all three rows');
  await buildPlan();
  await page.click('#overlays .overlay-head');
  await settle(300);
  const reading = await page.evaluate(() => {
    const row = [...document.querySelectorAll('#tree .tree-row')].pop();
    row.click();
    return document.querySelector('#inspector').innerText.replace(/\s+/g, ' ');
  });
  ok(/4\.67 \(mean of 3\)/.test(reading), `and one host reading the mean of them  (${reading.slice(-40)})`);
});

// The name is a hint for the listing, never the decision. A table written to
// `today.log`, `metrics.dat` or a file with no extension is the same table.
await test('a table loads whatever it is called', async () => {
  for (const name of ['run47', 'today.log', 'metrics.dat']) {
    await open();
    await drop(name, '1\thost_1\t5\n2\thost_1\t6\n');
    await settle(600);
    eq(await cardNames(), ['A'], `${name} is read as the table it is`);
  }
  // ...and a floor plan whose name says nothing is still a floor plan, rather
  // than a results file that turns out to hold none.
  await open();
  await drop('floor', 'dc DC1 name="No extension"\n  room R1\n    row A\n      rack R01 u=10\n'
    + '        node u[01..04] role=server\n');
  await settle(600);
  eq(await page.evaluate(() => document.querySelector('#title').textContent), 'No extension',
     'an extension-less layout opens as the floor plan');
  eq(await cardNames(), [], 'and not as a results file with nothing in it');
});

await test('a flow row measures a pair, not a host', async () => {
  await drop('live/room.tsv', WIDE);
  await settle(700);
  await buildPlan();
  await page.evaluate(() => {
    document.querySelector('#filter').value = 'peer=wr01r02u01';
    document.querySelector('#filter').dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle(400);
  const counts = await page.evaluate(() => document.querySelector('#filter-count').textContent);
  ok(/^1 \//.test(counts), `the arrow's left-hand host is the one that measured it  (${counts})`);
});

await test('two tables in one folder are one dashboard', async () => {
  await page.evaluate(([a, b]) => {
    const dt = new DataTransfer();
    dt.items.add(new File([a], 'a.tsv', { type: 'text/plain' }));
    dt.items.add(new File([b], 'b.tsv', { type: 'text/plain' }));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, [
    'Timestamp\thost\trtt\n2026-09-16T12:00:00\twr01r01u01\t10\n',
    'Timestamp\thost\trtt\n2026-09-16T12:00:00\twr01r01u02\t20\n',
  ]);
  await settle(700);
  eq(await cardNames(), ['rtt'], 'the same column in both files is one metric');
  eq(await groupNames(), ['*'], 'grouped by the folder they share, not by file');
  // Both files' rows are in it. One sample each, and the metric holds two --
  // which is the difference between combining them and whichever file
  // happened to be read last quietly replacing the other.
  eq(await sampleCount('rtt'), 2, 'carrying the samples of both');
  await buildPlan();
  await expandCards();
  eq(await page.evaluate(() =>
    [...document.querySelectorAll('#overlays .rangerow input')].map((i) => i.value)),
     ['10', '20'], 'and the scale spans both files\' values');
});

await test('every metric prints the name the filter takes', async () => {
  await drop('live/room.tsv', WIDE);
  await settle(700);
  await buildPlan();
  await expandCards();
  const slugs = await page.evaluate(() =>
    [...document.querySelectorAll('#overlays .overlay-slug')].map((e) => e.textContent.trim()));
  eq(slugs.sort(), ['loss', 'rtt', 'verdict'], 'a name with a space and a % folds to one word');
  // And the card is not just showing it: clicking puts it in the filter, and
  // the filter understands it. `loss %>0.2` cannot be typed at all.
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#overlays .overlay')];
    const card = cards.find((c) => c.querySelector('.overlay-slug').textContent.trim() === 'loss');
    card.querySelector('.overlay-slug').click();
  });
  await settle(400);
  eq(await page.evaluate(() => document.querySelector('#filter').value), 'has:loss',
     'clicking it filters by the metric');
  await page.evaluate(() => {
    const box = document.querySelector('#filter');
    box.value = 'loss>0.2';
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle(400);
  const counts = await page.evaluate(() => document.querySelector('#filter-count').textContent);
  // The two over the line are the rack-2 host at 0.30 and, at 1.20, the host
  // the flow row was measured from -- a flow belongs to where it started.
  ok(/^2 \//.test(counts), `and comparisons take it too  (${counts})`);
});

await test('reading only the tail of a file', async () => {
  await drop('live/room.tsv', WIDE);
  await settle(700);
  eq(await sampleCount('rtt'), 4, 'four rows carry an rtt');
  await setTail(2);
  eq(await sampleCount('rtt'), 2, 'and "last 2 records" keeps the last two of them');
  // The header is not a record. Losing it to the tail would take the column
  // names with it, and every metric would come back called A, B, C.
  eq((await cardNames()).sort(), ['loss %', 'rtt', 'verdict'], 'the header survives tailing');
});


// A dashboard is the same file, read again. The reload path is the one piece
// of this that cannot be checked without a server, because it is about what
// the file says *now* rather than what it said when it was opened.

await test('reload now reads the file again', async () => {
  await setTail('');
  eq(await sampleCount('rtt'), 1, 'one row to start with');
  fixtures.set('/fx/live/feed.tsv', FEED_HEAD
    + FEED_ROW('00', 'DH1/A/R01/u01', 100)
    + FEED_ROW('10', 'DH1/A/R01/u02', 200));
  await page.evaluate(() => [...document.querySelectorAll('#live button')]
    .find((b) => b.textContent.trim() === 'Reload now').click());
  await settle(700);
  // Two, not three: the file is re-read, not appended to what it said before.
  // Counting the first row twice is the failure this format invites.
  eq(await sampleCount('rtt'), 2, 'the new row arrives and the old one is not counted twice');
}, { url: '?layout=examples/small.dc&results=fx/live/feed.tsv' });

await test('auto-reload picks up a row on its own', async () => {
  await setTail('');
  fixtures.set('/fx/live/feed.tsv', FEED_HEAD + FEED_ROW('00', 'DH1/A/R01/u01', 100));
  await page.evaluate(() => {
    const secs = document.querySelector('#live input[min="1"]');
    secs.value = '1';
    secs.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('#live input[type=checkbox]').click();
  });
  await settle(400);
  fixtures.set('/fx/live/feed.tsv', FEED_HEAD
    + FEED_ROW('00', 'DH1/A/R01/u01', 100)
    + FEED_ROW('10', 'DH1/A/R01/u02', 200)
    + FEED_ROW('20', 'DH1/A/R01/u03', 300));
  // Real time, here and below: the timer under test is live reload's
  // interval, which settle() does not wait for.
  await page.waitForTimeout(2600);
  eq(await sampleCount('rtt'), 3, 'the timer brought the rows nobody asked for again');
  // And it stops when it is told to, or a test that leaves it running would
  // be reading the disk underneath every test after it.
  await page.evaluate(() => document.querySelector('#live input[type=checkbox]').click());
  fixtures.set('/fx/live/feed.tsv', FEED_HEAD + FEED_ROW('00', 'DH1/A/R01/u01', 100));
  await page.waitForTimeout(2200);
  eq(await sampleCount('rtt'), 3, 'and unticking it stops the timer');
}, { url: '?layout=examples/small.dc&results=fx/live/feed.tsv' });


// Load all: a folder becomes one dashboard, and stays one across reloads.
// This is the fallback path -- <input webkitdirectory>, an in-memory tree --
// because the File System Access API opens a native dialog no test can click.
// Both back ends are the same node shape by design, and this is the half that
// can be driven.
await test('a folder loads as one dashboard and reloads without doubling', async () => {
  await setTail('');
  await page.setInputFiles('#dirpicker', join(root, 'examples/live'));
  await settle(600);
  await page.evaluate(() => [...document.querySelectorAll('#browser button')]
    .find((b) => b.textContent.trim() === 'Load all').click());
  await settle(1200);

  eq(await groupNames(), ['*'], 'the folder is the group, not each file in it');
  const cards = await cardNames();
  eq(cards.sort(), ['Gb/s', 'cpu %', 'loss %', 'retransmits', 'rtt'],
     'every column of every file in the folder');
  const before = await cardNames();
  const rtt = await sampleCount('rtt');
  ok(rtt > 0, `the metric two of the files share has rows  (${rtt})`);
  ok(await page.evaluate(() => document.querySelector('#live').innerText.includes('3 matching')),
     'and Live says how many files it is following');

  await page.evaluate(() => [...document.querySelectorAll('#live button')]
    .find((b) => b.textContent.trim() === 'Reload now').click());
  await settle(1200);
  eq(await sampleCount('rtt'), rtt, 'reading the folder again does not count its rows twice');
  // A dashboard that reorders its own cards every ten seconds is unusable:
  // re-reading a file empties the metrics only it carries, and re-adding them
  // used to put them at the end of the list.
  eq(await cardNames(), before, 'and the cards stay where they were');
});


// Appending rather than replacing. The tail is what a live dashboard reads --
// the end of a log that grows all day -- and this is how a view longer than
// that tail accumulates from it.
await test('append mode keeps what the tail scrolled past', async () => {
  await setTail('');
  const rows = (n) => FEED_HEAD + Array.from({ length: n }, (_, i) =>
    FEED_ROW(String(i).padStart(2, '0'), `DH1/A/R01/u0${(i % 3) + 1}`, 100 + i)).join('');
  fixtures.set('/fx/live/feed.tsv', rows(3));
  await page.evaluate(() => [...document.querySelectorAll('#live button')]
    .find((b) => b.textContent.trim() === 'Reload now').click());
  await settle(800);
  eq(await sampleCount('rtt'), 3, 'three rows to start with');

  // Read only the last two records of the file from here on.
  await setTail(2);
  eq(await sampleCount('rtt'), 2, 'replace mode shows exactly what the tail reads');

  await page.evaluate(() => {
    const mode = document.querySelector('#live select');
    mode.value = 'append';
    mode.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(300);
  const reload = async () => {
    await page.evaluate(() => [...document.querySelectorAll('#live button')]
      .find((b) => b.textContent.trim() === 'Reload now').click());
    await settle(800);
  };

  await reload();
  eq(await sampleCount('rtt'), 2, 'the first append pass is the one that marks the place');
  fixtures.set('/fx/live/feed.tsv', rows(4));
  await reload();
  eq(await sampleCount('rtt'), 3, 'the next row is added to what was already loaded');
  fixtures.set('/fx/live/feed.tsv', rows(5));
  await reload();
  eq(await sampleCount('rtt'), 4, 'and the one after it, past what the tail can see at once');
  await reload();
  eq(await sampleCount('rtt'), 4, 'a file nobody wrote to adds nothing');

  // Grown by more than the window between two passes: there is nothing to
  // line up with, so the file is read again as the truth rather than having
  // rows counted twice -- and the report says which it did and why.
  fixtures.set('/fx/live/feed.tsv', rows(40));
  await reload();
  eq(await sampleCount('rtt'), 2, 'a jump past the window replaces instead of appending');
  const report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(report.includes('could not be lined up with the last read'), 'saying so');
  await setTail('');
}, { url: '?layout=examples/small.dc&results=fx/live/feed.tsv' });

// Cables are laid out along lanes beside the devices, and the status line
// counts the ones on screen off the boxes at their ends. While that count
// read a bounding box the router no longer produced, it skipped every cable:
// the floor drew its fabrics and the status line said 0 links. A splice is
// one cable on screen however many it gathers, and isolating a server keeps
// its own cable through the splice and nothing else on the harness.
await test('routed and spliced cables are counted on screen', async () => {
  const links = () => page.evaluate(() => {
    const m = /([\d,]+) links/.exec(document.querySelector('#statusinfo').textContent);
    return m ? Number(m[1].replace(/,/g, '')) : -1;
  });
  // 26 splices (four racks of four runs, two racks of five), 100 mgmt cables
  // one per server, and 12 uplinks from six ToRs to two spines.
  eq(await links(), 138, 'every cable on a fitted floor is counted, a splice as one');

  await page.fill('#filter', 'DH1/A/R01/u05');
  await settle(400);
  await page.evaluate(() => [...document.querySelectorAll('#tree .tree-row')]
    .find((r) => /^A-R01-u05/.test(r.innerText.trim())).click());
  await settle(200);
  const inspector = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/data: 4 into one cable to tor/.test(inspector), 'the inspector names the splice a server is in');
  await page.fill('#filter', '');
  await settle(400);
  await page.click('#inspector .isolate input');
  await settle(200);
  eq(await links(), 2, "isolated, a server shows its spliced data cable and its mgmt cable");
}, { url: '?layout=examples/splice.dc' });

// Picks: Shift-click (or Ctrl/⌘) a second element and only the cables on
// the routes between them are drawn; Esc gives the floor back.
await test('shift-click picks show only the cables between them', async () => {
  const links = () => page.evaluate(() => {
    const m = /([\d,]+) links/.exec(document.querySelector('#statusinfo').textContent);
    return m ? Number(m[1].replace(/,/g, '')) : -1;
  });
  const all = await links();
  const pick = async (name, nth) => {
    await page.fill('#filter', name);
    await settle(400);
    await page.locator('#tree .tree-row:not(.nomatch)', {
      has: page.locator('.tree-name', { hasText: new RegExp(`^${name}$`) }),
    }).nth(nth).click({ modifiers: ['Shift'] });
    await settle(200);
  };
  await pick('DH1-A-R01-u05', 0);   // DH1/A/R01/u05
  await pick('DH1-B-R03-u07', 0);   // DH1/B/R03/u07
  await page.fill('#filter', '');
  await settle(400);
  const inspector = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/2 picked/.test(inspector) && /DH1-A-R01-u05 ↔ DH1-B-R03-u07/.test(inspector) && /data: 4 hops/.test(inspector),
     `the inspector names the pair and the route  (${inspector.slice(0, 80).replace(/\n/g, ' | ')})`);
  eq(await links(), 10, 'and only the ten cables on it are drawn');
  // The first Esc leaves the filter box, as it always has; the next one
  // reaches the floor plan.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await settle(300);
  eq(await links(), all, 'Esc forgets the picks and every cable comes back');
}, { url: '?layout=examples/small.dc' });

// Cable load: a flow metric routed over the fabric and drawn on the cables it
// crosses. The example's incast lands 160% on two NICs.
await test('a flow metric loads the cables', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  eq(await panel(), '', 'nothing is loaded until asked');
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  const box = page.locator('#overlays label', { hasText: 'load the cables' }).locator('input');
  ok(await box.isEnabled(), 'a flow metric in Gb/s offers to load the cables');
  await box.check();
  await settle(400);
  await ideal();
  const text = await panel();
  ok(/17 of 17 flows routed/.test(text), `every flow is routed  (${text.slice(0, 120).replace(/\n/g, ' | ')})`);
  // A cable carries no more than it can: the incast's two NICs are full,
  // and the eight flows into them are held back.
  ok(/R02\/tor[ab] → R02\/s5\s+25G\/25G · 100% · 8 held/.test(text), 'the busiest cable is the incast, full, holding its flows back');
  ok(/contention: 2 cables full, holding back 8 of 17 flows · 385Gb\/s carried of 415Gb\/s offered \(93%\)/.test(text),
     'and the panel says what contention cost');
  ok(/forwarded only by the 24 elements tagged \+switch/.test(text), 'and it says what forwards');
  const rows = () => page.locator('#cable-load .load-list').first().locator('.load-row').count();
  eq(await rows(), 8, 'the busiest cables list shows eight');
  await page.locator('#cable-load button', { hasText: /Show more \(\d+ in all\)/ }).click();
  await settle(200);
  ok(await rows() > 8, 'Show more lists more');
  await page.locator('#cable-load button', { hasText: 'Show fewer' }).click();
  await settle(200);
  eq(await rows(), 8, 'and Show fewer goes back to eight');
  const total = Number((/Show more \((\d+) in all\)/.exec(await panel()) || [0, 0])[1]);
  await page.locator('#cable-load button', { hasText: 'Show all' }).click();
  await settle(200);
  ok(total > 8 && await rows() === total, `Show all lists every one  (${total})`);
  ok(await page.locator('#cable-load button', { hasText: /Show more|Show all/ }).count() === 0, 'and offers no more');
  await page.locator('#cable-load button', { hasText: 'Show fewer' }).click();
  await settle(200);
  eq(await rows(), 8, 'Show fewer goes back to eight from there too');
  // Unticked, the cables show what the flows offer, past full.
  await page.locator('#cable-load label.contention input').uncheck();
  await settle(300);
  ok(/R02\/tor[ab] → R02\/s5\s+40G\/25G · 160%/.test(await panel()) && !/contention: \d/.test(await panel()),
     'without contention, the incast is what it offers: past full');
  await page.locator('#cable-load label.contention input').check();
  await settle(300);

  await page.locator('#cable-load select').selectOption('hashed');
  await settle(300);
  ok(await page.locator('#cable-load button', { hasText: 'Re-roll' }).count() === 1, 'hashed routing can be rolled again');

  // Its inspector: a rack's uplinks, against what they carry.
  await page.fill('#filter', 'R01');
  await settle(400);
  await page.locator('#tree .tree-row:not(.nomatch) .tree-name', { hasText: /^R01$/ }).first().click();
  await page.fill('#filter', '');
  await settle(300);
  const inspector = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/fabric ×4 \(all leaving\) · 400G leaving/.test(inspector), 'the inspector gives a rack’s uplink capacity');
  // Hashed, each server's 40G flow takes one 25G NIC and is held to it.
  ok(/CABLE LOAD|Cable load/.test(inspector) && /out 200Gb\/s/.test(inspector.replace(/\s+/g, ' ')),
     'and what they carry out of it');

  await page.locator('#overlays .overlay-head input[type=checkbox]').first().uncheck();
  await settle(300);
  eq(await panel(), '', 'unticking the metric takes its load off the cables');
  await page.check('#cable-capacity');
  await settle(300);
  ok(/25G\s+100G/.test(await panel()), 'width by capacity has a key of the speeds in the layout');
}, { url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-flows.tsv' });

// Counters beside the model, measured against it, and what-if: take a spine
// out and see where its traffic goes.
await test('counters, the model, and taking a spine out', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  const ticks = page.locator('#overlays .overlay-head input[type=checkbox]');
  await ticks.nth(0).check();
  await settle(200);
  await page.locator('#overlays label', { hasText: /^load the cables$/ }).locator('input').check();
  await ticks.nth(1).check();
  await settle(200);
  await page.locator('#overlays label', { hasText: 'draw on the cables' }).locator('input').check();
  await settle(400);
  const options = await page.locator('#cable-load select.cable-view option').allTextContents();
  eq(options, ['Offered load', 'Switch port counters (measured)', 'measured − model'],
     'with flows and counters loaded, the cables can show either, or one against the other');
  ok(/127 cables measured/.test(await panel()), 'the counters land on their cables');
  await page.locator('#cable-load select.cable-view').selectOption('diff');
  await settle(400);
  await ideal();
  ok(/Biggest differences from the model\s+R01\/torb → SP1\/spine1\s+\+120G · \+120%/.test(await panel()),
     'measured against the model, the hashed uplink stands out');

  await page.locator('#cable-load select.cable-view').selectOption('model');
  await page.fill('#filter', 'spine1');
  await settle(400);
  await page.locator('#tree .tree-row:not(.nomatch) .tree-name', { hasText: /^spine1$/ }).first().click();
  await page.fill('#filter', '');
  await settle(300);
  await page.locator('#inspector button', { hasText: 'Take out' }).click();
  await settle(400);
  const after = await panel();
  ok(/What-if: 1 taken out/.test(after) && /every flow still has a route/.test(after),
     `the what-if names what is out and what it cost  (${after.slice(0, 160).replace(/\n/g, ' | ')})`);
  // spine2's uplinks fill: only 20G more fits, and the flows are held back.
  ok(/6 cables full \(was 2 cables\) · 265Gb\/s carried \(was 385Gb\/s\)/.test(after), 'what it cost, with contention');
  ok(/Biggest changes\s+R01\/tor[ab] → SP1\/spine1\s+−80G/.test(after) && /R01\/tor[ab] → SP1\/spine2\s+\+20G/.test(after),
     'and shows where the traffic went, as far as it fits');
  ok(await page.locator('#inspector button', { hasText: 'Put back' }).count() === 1, 'the inspector offers to put it back');
  await page.locator('#cable-load button', { hasText: 'Put all back' }).click();
  await settle(300);
  ok(!/What-if/.test(await panel()), 'and Put all back does');
}, { url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-flows.tsv,examples/dual-plane-counters.tsv' });

// A fabric dcfabric read out of a neighbour table, and the per-port rates it
// turned into counters (BN-003): it loads with nothing to report, every
// counter lands on its cable, and each pair of parallel cables carries what
// its ports sent added up -- leaf4's two uplinks to spine1 sent 60 each.
await test('a fabric from a neighbour table, with its port rates on the cables', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'the layout and the counters load with no warning');
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: 'draw on the cables' }).locator('input').check();
  await settle(400);
  const text = await panel();
  ok(/20 cables measured by Switch port counters/.test(text), `every cable is measured  (${text.slice(0, 120).replace(/\n/g, ' | ')})`);
  ok(/Busiest cables\s+leaf\/leaf4 → spine\/spine[12]\s+60G\/100G · 60%/.test(text), 'and the busiest are leaf4\u2019s uplinks, at 60 of 100G');
  await page.locator('#cable-load label', { hasText: 'values on the cables' }).locator('input').check();
  await settle(400);
  const printed = Number((/([\d,]+) figures/.exec(await page.evaluate(() => document.querySelector('#statusinfo').textContent)) || [0, '0'])[1]);
  ok(printed > 0, `values on the cables prints their figures  (${printed})`);
}, { url: '?layout=examples/fabric/fabric.dc&results=examples/fabric/counters.tsv' });

// The same switches, standing in the racks of a floor plan someone already
// had, wired from their neighbour table by dcfabric links (DV-010): it loads
// with nothing to report, the cables added draw on the floor plan's own net,
// a cable between two racks is the right two switches, and the counters
// made for the fabric on its own land on these cables just the same.
await test('a floor plan wired from a neighbour table', async () => {
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'the wired floor plan and the counters load with no warning');
  const status = await page.evaluate(() => document.querySelector('#statusinfo').textContent);
  ok(/· 42 links ·/.test(status), `the servers' 32 cables are drawn, and the 10 pairs of switches the 20 added join  (${status.slice(0, 80)})`);
  const sweep = (want) => page.evaluate((want) => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const re = new RegExp(want);
    for (let y = 10; y < r.height; y += 5) {
      for (let x = 4; x < r.width; x += 2) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const tip = document.querySelector('#tooltip');
        if (!tip.hidden && re.test(tip.textContent)) return tip.textContent;
      }
    }
    return null;
  }, want);
  const uplink = await sweep('^Data: (a1/leaf1 ↔ n1/spine1|n1/spine1 ↔ a1/leaf1)\\n');
  ok(!!uplink, 'a cable added runs from leaf1 in rack a1 to spine1 in rack n1, on the floor plan\u2019s own net');
  ok(uplink && /2 cables · 100G/.test(uplink), `two of them, at the net\u2019s 100G  (${(uplink || '').replace(/\n/g, ' | ')})`);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: 'draw on the cables' }).locator('input').check();
  await settle(400);
  const text = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(/20 cables measured by Switch port counters/.test(text), `every cable added is measured  (${text.slice(0, 120).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/fabric-links/wired.dc&results=examples/fabric/counters.tsv' });

// A hall drawn by its floor tiles (DV-016): each rack stands at the tile its
// grid= names. Where the page puts each rack is worked out
// here with the viewer's own modules and the page's own fit, then clicked:
// the page must pick that rack there, an empty tile must hold none, and a
// closed row or room must give every rack back to its tile when opened.
await test('racks stand at their floor tiles', async () => {
  const { parseLayout } = await import(join(root, 'js/parse.js'));
  const { layout } = await import(join(root, 'js/layout.js'));
  const model = parseLayout(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  layout(model.root);
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'the tile example loads with no warning');
  const status = await page.evaluate(() => document.querySelector('#statusinfo').textContent);
  ok(/141 elements/.test(status) && /126 links/.test(status), `every element and cable is there, its cable tray PT1 one of them  (${status.slice(0, 60)})`);
  await key('0');
  await settle(300);
  const view = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
  });
  // Renderer.fit: the whole plan, a 24px margin, centred.
  const { w, h } = model.root.box;
  const scale = Math.min((view.w - 48) / w, (view.h - 48) / h);
  const camX = w / 2 - view.w / 2 / scale;
  const camY = h / 2 - view.h / 2 / scale;
  const toScreen = (x, y) => ({ x: view.left + (x - camX) * scale, y: view.top + (y - camY) * scale });
  const boxOf = (id) => model.all.find((el) => el.id === id).box;
  // A rack's own frame, halfway up: clear of the devices at its top and
  // bottom and of the cables in the lanes beside it.
  const rackSpot = (id) => { const b = boxOf(id); return toScreen(b.x + b.w / 2, b.y + b.h / 2); };
  const selectedAt = async (p) => {
    await page.mouse.click(p.x, p.y);
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector').innerText);
  };
  const named = (text) => (/^(\S+)/.exec(text.trim()) || [])[1];

  const r154 = await selectedAt(rackSpot('AI_HC_42_R154_73'));
  eq(named(r154), 'AI_HC_42_R154_73', 'clicked where its tile is, the page picks the rack on R154');
  ok(/grid\s+R154\b/.test(r154) && !/tile_(row|col)/.test(r154), `and the inspector shows its grid= value  (${r154.slice(0, 160).replace(/\n/g, ' | ')})`);
  eq(named(await selectedAt(rackSpot('AI_HC_42_P150_56'))), 'AI_HC_42_P150_56', 'and the rack on P150 at its tile');
  // R155 holds no rack: one tile across from R154 is the row, not a rack.
  const pitch = boxOf('AI_HC_42_P151_57').x - boxOf('AI_HC_42_P150_56').x;
  const r154box = boxOf('AI_HC_42_R154_73');
  const gap = await selectedAt(toScreen(r154box.x + pitch + r154box.w / 2, r154box.y + r154box.h / 2));
  eq(named(gap), 'R', 'an empty tile holds no rack: the row is what is there');
  // Row S is empty: between Q and T there is no rack and no row, only the hall.
  const q = boxOf('AI_HC_42_Q150_62');
  const t = boxOf('AI_HC_42_T150_75');
  const hall = await selectedAt(toScreen(q.x + q.w / 2, (q.y + q.h + t.y) / 2));
  ok(/^Hall HC\b/.test(hall.trim()), `an empty row of tiles is a gap in the hall  (${hall.trim().split('\n')[0]})`);

  // Cables reach the racks where they stand: hovering just beside the ToR
  // on R154 finds its uplink to a spine.
  const tor = model.byKey.get('B42/HC42/R/AI_HC_42_R154_73/tor').box;
  const near = toScreen(tor.x + tor.w / 2, tor.y + tor.h / 2);
  const tip = await page.evaluate(({ x0, y0, reach }) => {
    const c = document.querySelector('#view');
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: x0 + dx, clientY: y0 + dy, bubbles: true }));
        const el = document.querySelector('#tooltip');
        if (!el.hidden && /^ToR to spine: /.test(el.textContent) && /AI_HC_42_R154_73\/tor/.test(el.textContent)) return el.textContent;
      }
    }
    return null;
  }, { x0: near.x, y0: near.y, reach: Math.ceil(scale * 40) });
  ok(!!tip, `the uplink from the ToR on R154 is drawn from where that rack stands  (${(tip || 'none found').split('\n')[0]})`);

  // Closing a row: its racks' tiles are covered by the row, and every other
  // rack stays where it was. Opening it puts them back.
  await page.mouse.dblclick(toScreen(r154box.x + pitch + r154box.w / 2, r154box.y + 4).x, toScreen(0, r154box.y + 4).y);
  await settle(300);
  eq(named(await selectedAt(rackSpot('AI_HC_42_R154_73'))), 'R', 'closed, row R covers the tile its rack was on');
  eq(named(await selectedAt(rackSpot('AI_HC_42_P150_56'))), 'AI_HC_42_P150_56', 'and the racks in other rows have not moved');
  await page.mouse.dblclick(rackSpot('AI_HC_42_R154_73').x, rackSpot('AI_HC_42_R154_73').y);
  await settle(300);
  eq(named(await selectedAt(rackSpot('AI_HC_42_R154_73'))), 'AI_HC_42_R154_73', 'opened again, the rack is back on R154');

  // Closing the whole room, then opening everything.
  await page.locator('button', { hasText: 'Collapse rooms' }).click();
  await settle(300);
  const drawnClosed = await page.evaluate(() => /(\d+) drawn/.exec(document.querySelector('#statusinfo').textContent)[1]);
  await page.locator('button', { hasText: 'Expand all' }).click();
  await settle(300);
  const drawnOpen = await page.evaluate(() => /(\d+) drawn/.exec(document.querySelector('#statusinfo').textContent)[1]);
  ok(Number(drawnClosed) < 5 && Number(drawnOpen) === 140, `closed, the hall is one block; open, every element is drawn but the cable tray, drawn only from above  (${drawnClosed}, then ${drawnOpen})`);
  eq(named(await selectedAt(rackSpot('AI_HC_42_R154_73'))), 'AI_HC_42_R154_73', 'and every rack is back on its tile');
}, { url: '?layout=examples/tiles.dc' });

// Rooms and a rack placed at numbered cells (DV-017): each element stands
// at the cell its cell= names in its parent's grid, the others in the free
// cells in file order. Where the page puts each is worked out here with the
// viewer's own modules and the page's own fit, then clicked: the page must
// pick the element there, an empty cell must hold none, and closing an
// element must leave it in its cell.
await test('elements stand at their numbered cells', async () => {
  const { parseLayout } = await import(join(root, 'js/parse.js'));
  const { layout } = await import(join(root, 'js/layout.js'));
  const model = parseLayout(readFileSync(join(root, 'examples/cells.dc'), 'utf8'));
  layout(model.root);
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'the cells example loads with no warning');
  const status = await page.evaluate(() => document.querySelector('#statusinfo').textContent);
  ok(new RegExp(`${model.all.length} elements`).test(status) && new RegExp(`${model.links.length} links`).test(status),
     `every element and cable is there  (${status.slice(0, 60)})`);
  await key('0');
  await settle(300);
  const view = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
  });
  // Renderer.fit: the whole plan, a 24px margin, centred.
  const { w, h } = model.root.box;
  const scale = Math.min((view.w - 48) / w, (view.h - 48) / h);
  const camX = w / 2 - view.w / 2 / scale;
  const camY = h / 2 - view.h / 2 / scale;
  const toScreen = (x, y) => ({ x: view.left + (x - camX) * scale, y: view.top + (y - camY) * scale });
  const boxOf = (key) => model.byKey.get(key).box;
  // A rack's own frame, halfway up; a room's label band, at its left.
  const rackSpot = (key) => { const b = boxOf(key); return toScreen(b.x + b.w / 2, b.y + b.h / 2); };
  const bandSpot = (key) => { const b = boxOf(key); return toScreen(b.x + 6, b.y + 6); };
  const selectedAt = async (p) => {
    await page.mouse.click(p.x, p.y);
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector').innerText);
  };
  const named = (text) => (/^(\S+(?: \d)?)/.exec(text.trim()) || [])[1];

  // Room 1 is at cell 6: the right of the second line, under room 4.
  const room1 = boxOf('DC/1');
  ok(room1.x === boxOf('DC/4').x && room1.y > boxOf('DC/4').y, 'room 1 stands under room 4, at cell 6');
  const r1 = await selectedAt(bandSpot('DC/1'));
  eq(named(r1), 'Room 1', 'clicked where cell 6 is, the page picks room 1');
  ok(/cell\s+6\b/.test(r1), `and the inspector shows its cell  (${r1.slice(0, 160).replace(/\n/g, ' | ')})`);
  eq(named(await selectedAt(rackSpot('DC/1/S/SP1'))), 'SP1', 'and the spine rack inside it where it now stands');
  eq(named(await selectedAt(rackSpot('DC/2/A/R4'))), 'R4', 'rack R4 at cell 5 of its row');
  // Cell 5 of the dc holds nothing: between room 5 and room 1 is the dc.
  const r5 = boxOf('DC/5');
  const gap = await selectedAt(toScreen((r5.x + r5.w + room1.x) / 2, room1.y + room1.h / 2));
  ok(/^Cells\b/.test(gap.trim()), `an empty cell is a gap in the dc  (${gap.trim().split('\n')[0]})`);
  // So is the fourth place along room 2's row, where no rack is.
  const r3 = boxOf('DC/2/A/R3');
  const rowGap = await selectedAt(toScreen(r3.x + r3.w + (boxOf('DC/2/A/R4').x - r3.x - r3.w) / 2, r3.y + r3.h / 2));
  eq(named(rowGap), 'A', 'and the empty fourth place in room 2’s row is the row');

  // Cables reach the spines where room 1 stands: hovering beside a spine
  // finds an uplink to it.
  const spine = boxOf('DC/1/S/SP1/spine');
  const near = toScreen(spine.x + spine.w / 2, spine.y + spine.h / 2);
  const tip = await page.evaluate(({ x0, y0, reach }) => {
    const c = document.querySelector('#view');
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: x0 + dx, clientY: y0 + dy, bubbles: true }));
        const el = document.querySelector('#tooltip');
        if (!el.hidden && /^Data: /.test(el.textContent) && /SP1\/spine/.test(el.textContent)) return el.textContent;
      }
    }
    return null;
  }, { x0: near.x, y0: near.y, reach: Math.ceil(scale * 40) });
  ok(!!tip, `an uplink to the spine in room 1 is drawn to where it stands  (${(tip || 'none found').split('\n')[0]})`);

  // Closing room 1 leaves it in its cell, and opening it puts its racks back.
  const spRack = rackSpot('DC/1/S/SP1');
  await page.mouse.dblclick(bandSpot('DC/1').x, bandSpot('DC/1').y);
  await settle(300);
  eq(named(await selectedAt(bandSpot('DC/1'))), 'Room 1', 'closed, room 1 is still at cell 6');
  eq(named(await selectedAt(bandSpot('DC/3'))), 'Room 3', 'and room 3 has not moved');
  await page.mouse.dblclick(bandSpot('DC/1').x, bandSpot('DC/1').y);
  await settle(300);
  eq(named(await selectedAt(spRack)), 'SP1', 'opened again, its spine rack is back where it was');
}, { url: '?layout=examples/cells.dc' });

// Cables drawn from a card, with no gbps= (DV-011): each its own value on the
// card's palette, and by z-score when the card says so -- against the other
// cables, on the shared z scale or the card's own -- rebuilt the moment any
// of the card's colour settings changes, with no reload. The key is drawn
// from the same view the renderer lays the cables out by.
await test('cables take their card’s colours, z-score included', async () => {
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: 'draw on the cables' }).locator('input').check();
  await settle(400);
  const key = () => page.evaluate(() => {
    const k = document.querySelector('#cable-load .load-key');
    const ramp = k ? k.querySelector('.load-ramp') : null;
    return {
      ends: k ? [...k.children].filter((c) => !c.classList.contains('load-ramp')).map((c) => c.textContent) : [],
      colours: ramp ? ramp.style.background.match(/rgb\([^)]*\)/g) : [],
      notes: [...document.querySelectorAll('#cable-load .cable-note')].map((p) => p.textContent).join(' | '),
    };
  });
  // A select or box on the card, by the label in front of it.
  const field = async (label, value) => {
    await page.evaluate(([l, v]) => {
      const lab = [...document.querySelectorAll('#overlays .overlay label')].find((x) => x.textContent.trim() === l);
      let input = lab.nextElementSibling;
      if (input.tagName === 'DIV') input = input.querySelector('input');
      input.value = v;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, [label, value]);
    await settle(300);
  };
  const first = (k) => k.colours[0];
  const last = (k) => k.colours[k.colours.length - 1];

  let k = await key();
  eq(k.ends, ['2Gb/s', '60Gb/s'], 'with no gbps=, the key runs from the quietest cable to the busiest');
  eq([first(k), last(k)], ['rgb(68, 1, 84)', 'rgb(253, 231, 37)'], 'on the card’s palette, viridis');
  ok(/each cable’s own value, the busier way, on the card’s palette/.test(k.notes) && /No cable has a gbps=/.test(k.notes),
     `and says what the colour means  (${k.notes})`);
  ok(!/against the busiest cable\. No cable/.test(k.notes), 'not the load against the busiest cable any more');

  await field('palette', 'magma');
  k = await key();
  eq([first(k), last(k)], ['rgb(0, 0, 4)', 'rgb(252, 253, 191)'], 'a new palette on the card redraws the cables in it');

  await field('standardize', 'colour');
  k = await key();
  eq(k.ends, ['≤ −3σ', '≥ +3σ'], 'colour by z-score: the key is ±3σ');
  eq([first(k), last(k)], ['rgb(178, 24, 43)', 'rgb(33, 102, 172)'], 'on the shared z scale, rdbu');
  ok(/as a z-score against the other cables \(20 cables, mean/.test(k.notes) && /the shared z scale’s ±3σ/.test(k.notes),
     `against the cables, and it says so  (${k.notes})`);
  const tip = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    for (let y = 10; y < r.height; y += 4) {
      for (let x = 4; x < r.width; x += 2) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const t = document.querySelector('#tooltip');
        if (!t.hidden && /^Cables from neighbors\.tsv: /.test(t.textContent)) return t.textContent;
      }
    }
    return '';
  });
  ok(/[+−]\d\.\d\dσ against the other cables, the busier way/.test(tip), `a cable’s tooltip says how unusual it is  (${tip.replace(/\n/g, ' | ')})`);

  await page.evaluate(() => {
    const s = document.querySelector('.zspread');
    s.value = '2';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(300);
  eq((await key()).ends, ['≤ −2σ', '≥ +2σ'], 'a new shared σ range redraws the cables on it');

  await page.evaluate(() => {
    const box = document.querySelector('.zscale input[type=checkbox]');
    box.checked = false;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(300);
  k = await key();
  eq([k.ends, first(k)], [['≤ −3σ', '≥ +3σ'], 'rgb(0, 0, 4)'], 'with no shared scale, the card’s own: ±3σ, magma');
  ok(/the card’s ±3σ/.test(k.notes), 'and the key says whose');
  await field('spread', '1.5');
  eq((await key()).ends, ['≤ −1.5σ', '≥ +1.5σ'], 'the card’s own σ range redraws them');

  await field('standardize', 'off');
  k = await key();
  eq([k.ends, first(k)], [['2Gb/s', '60Gb/s'], 'rgb(0, 0, 4)'], 'z-score off puts the cables back on the palette');
}, { url: '?layout=fx/fabric-no-gbps.dc&results=fx/cable-traffic.tsv' });

await test('per-host totals load the cables as an estimate', async () => {
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: 'load the cables (estimated)' }).locator('input').check();
  await settle(400);
  const text = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(/estimated from 32 hosts’ totals/.test(text), 'the panel says it is an estimate, and from how many hosts');
  ok(/R02\/s5 → R02\/tor[ab]\s+22\.5G\/25G · 90%/.test(text), 'the hot server’s NICs are the busiest cables');

  // Paired as the test paired them: each server's total to its peers.
  const spread = page.locator('#cable-load select').filter({ has: page.locator('option', { hasText: 'to its peers, as the test paired them' }) });
  await spread.selectOption('peers');
  await settle(400);
  await page.fill('#cable-load input.explain-peers', '3');
  await page.locator('#cable-load input.explain-peers').dispatchEvent('change');
  await settle(400);
  const paired = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(/estimated from 32 hosts’ totals, sent to 3 random peers/.test(paired), `paired to three peers each  (${(/estimated from.*/.exec(paired) || [''])[0]})`);
  ok(/96 flows/.test(paired) || /contention/.test(paired), 'routed as that many flows');
  await page.locator('#cable-load label.explain input').check();
  await settle(300);
  ok(/paired as set above, with the estimate/.test(await page.evaluate(() => document.querySelector('#cable-load').innerText)),
     'and explaining uses the same pairing, set once');
}, { url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-hosts.tsv' });

// Picks narrow the traffic too: only the flows between them, and a test flow
// from the first to the second.
await test('traffic between the picks', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: /^load the cables$/ }).locator('input').check();
  await settle(300);
  const pick = async (name, nth) => {
    await page.fill('#filter', name);
    await settle(400);
    await page.locator('#tree .tree-row:not(.nomatch)', {
      has: page.locator('.tree-name', { hasText: new RegExp(`^${name}$`) }),
    }).nth(nth).click({ modifiers: ['Shift'] });
    await settle(200);
  };
  await pick('R01s1', 0);   // R01/s1
  await pick('R03s1', 0);   // R03/s1
  await page.fill('#filter', '');
  await settle(300);
  ok(/17 of 17 flows routed/.test(await panel()), 'every flow counts until asked otherwise');
  await page.locator('#inspector .picks-traffic label', { hasText: 'count only' }).locator('input').check();
  await settle(300);
  ok(/only the 1 of 17 flows between the picks/.test(await panel()), 'then only the one between the picks');

  await page.fill('#inspector .test-flow input', '50');
  await page.locator('#inspector .test-flow input').dispatchEvent('change');
  await settle(200);
  await page.locator('#inspector .test-flow button', { hasText: 'Send' }).click();
  await settle(300);
  const sent = await panel();
  ok(/Offered load, between the picks \+ test flow 50 Gb\/s/.test(sent), 'a test flow rides on top, in the metric’s unit');
  ok(/test flow: 50 Gb\/s from R01\/s1 to R03\/s1/.test(sent), 'from the first pick to the second');
  const busy = /R01\/s1 → R01\/tor[ab]\s+(.*)/.exec(sent);
  ok(/R01\/s1 → R01\/tor[ab]\s+25G\/25G · 100% · 2 held/.test(sent),
     `and shares the server’s cable with what the metric put on it  (${busy && busy[1]})`);

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await settle(300);
  ok(/17 of 17 flows routed/.test(await panel()) && !/test flow/.test(await panel()),
     'Esc forgets the picks, and the test flow with them');
}, { url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-flows.tsv' });

await test('a test flow on its own', async () => {
  const pick = async (name, nth) => {
    await page.fill('#filter', name);
    await settle(400);
    await page.locator('#tree .tree-row:not(.nomatch)', {
      has: page.locator('.tree-name', { hasText: new RegExp(`^${name}$`) }),
    }).nth(nth).click({ modifiers: ['Shift'] });
    await settle(200);
  };
  await pick('R01s1', 0);
  await pick('R03s1', 0);
  await page.fill('#filter', '');
  await settle(300);
  await page.locator('#inspector .test-flow select').selectOption('pps');
  await settle(200);
  await page.fill('#inspector .test-flow input', '1000');
  await page.locator('#inspector .test-flow input').dispatchEvent('change');
  await settle(200);
  await page.locator('#inspector .test-flow button', { hasText: 'Send' }).click();
  await settle(300);
  const text = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(/Test flow 1000 pps/.test(text), 'with no metric loaded, a test flow is the whole load, in its own unit');
  ok(/pps cannot be set against a capacity/.test(text), 'and pps is drawn by load, not against capacity');
}, { url: '?layout=examples/dual-plane.dc' });

// A made-up load with nothing loaded: the generator's panel drives it, and the
// cable load panel shows it like any metric.
await test('the load generator', async () => {
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(/% of its NICs/.test(await gen()) && !/Cable load/.test(await panel()),
     'with gbps= on the cables it offers a share of each host’s NICs, and nothing is loaded yet');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  ok(/32 of 32 hosts send · 992 flows · 800Gb\/s/.test(await gen()), 'all-to-all at 50%: every server to every other');
  await ideal();
  const loaded = await panel();
  ok(/Generated all-to-all/.test(loaded) && /generated: all-to-all, 50% of its NICs from each host/.test(loaded),
     'the cable load panel says what it is showing');
  ok(/R0\d\/tor[ab] → R0\d\/s\d\s+12\.5G\/25G · 50%/.test(loaded), 'and half of every server’s NIC is in use');
  // The headline: all of it delivered, and each net's share of what it carries.
  const headline = await page.evaluate(() => document.querySelector('#cable-load .headline').innerText);
  ok(/^800Gb\/s\ndelivered between hosts · 992 flows/.test(headline) && /NIC a\s+800Gb\/s of 1\.6T · 50%/.test(headline),
     `a headline says what is delivered in all, and each net's load  (${headline.replace(/\n/g, ' | ')})`);

  // Per peer: every flow carries the whole amount, so the NICs are past full
  // and contention holds them back.
  await page.fill('#load-gen input.gen-value', '1');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await page.locator('#load-gen select.gen-per').selectOption('peer');
  await settle(400);
  ok(/32 of 32 hosts send · 992 flows · 496Gb\/s/.test(await gen()), `per peer: 1% of a host's 50G to each of 31 others  (${(await gen()).split('\n').pop()})`);
  ok(/generated: all-to-all, 1% of its NICs from each host to each other host/.test(await panel()), 'and the panel says so');
  await page.locator('#load-gen select.gen-per').selectOption('host');
  await page.fill('#load-gen input.gen-value', '50');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await settle(400);
  ok(/992 flows · 800Gb\/s/.test(await gen()), 'and in all again, 50% is the host’s total');
  ok(/50% of its NICs: 25Gb\/s from each host on average, of the 50G its cables carry one way/.test(await gen()),
     `and says what that comes to: half of what a host can send  (${(await gen()).split('\n').pop()})`);

  await page.locator('#load-gen select.gen-reach').selectOption('rack');
  await settle(400);
  ok(/768 flows/.test(await gen()), 'outside its own rack: no flow stays inside one');
  // Hosts by name, with ranges and lists, however the numbers are padded.
  await page.fill('#load-gen input.gen-hosts', 's[1 .. 3] in:R0[1, 3]');
  await page.locator('#load-gen input.gen-hosts').dispatchEvent('input');
  await settle(300);
  ok(/6 hosts/.test(await page.evaluate(() => document.querySelector('#load-gen .gen-count').textContent)),
     `the hosts box takes ranges and lists in a name  (${await page.evaluate(() => document.querySelector('#load-gen .gen-count').textContent)})`);
  await page.fill('#load-gen input.gen-hosts', '');
  await page.locator('#load-gen input.gen-hosts').dispatchEvent('input');
  await page.locator('#load-gen input.gen-hosts').dispatchEvent('change');
  await settle(300);
  // Taken out at random: a number or a share of each kind, into the what-if.
  await page.fill('#load-gen input.takeout-servers', '25');
  await page.locator('#load-gen input.takeout-servers').dispatchEvent('change');
  await page.locator('#load-gen select.takeout-unit-servers').selectOption('%');
  await settle(200);
  ok(/→ 8/.test(await page.evaluate(() => document.querySelector('#load-gen .takeout-row').textContent)), '25% of 32 servers comes to 8');
  await page.locator('#load-gen button.takeout-draw').click();
  await settle(500);
  ok(/What-if: 8 taken out/.test(await panel()) && /8 at random/.test(await panel()), 'drawn into the what-if, as one chip');
  ok(/\d+ flows lost their route/.test(await panel()), 'and what it cost');
  await page.locator('#load-gen button.takeout-draw', { hasText: 'Draw again' }).click();
  await settle(400);
  ok(/What-if: 8 taken out/.test(await panel()), 'a new draw replaces the last');
  await page.locator('#load-gen button.takeout-back').click();
  await settle(400);
  ok(!/What-if/.test(await panel()), 'and Put them back does');
  await page.fill('#load-gen input.takeout-servers', '0');
  await page.locator('#load-gen input.takeout-servers').dispatchEvent('change');
  await settle(200);
  const reaches = await page.locator('#load-gen select.gen-reach option').allTextContents();
  ok(reaches.includes('within its own rack') && reaches.includes('within its own row') && reaches.includes('outside its own row'),
     `within and outside, for each kind of container  (${reaches.join(' | ')})`);
  await page.locator('#load-gen select.gen-reach').selectOption('in:rack');
  await settle(400);
  ok(/224 flows/.test(await gen()), 'within its own rack: each server to the other seven of its rack');
  ok(!/→ \S*spine/.test(await panel()), 'and nothing goes up to a spine');
  await page.locator('#load-gen select.gen-reach').selectOption('rack');
  await settle(400);
  await page.locator('#load-gen select.gen-pattern').selectOption('incast');
  await settle(400);
  ok(/pick or select where it all goes/.test(await gen()), 'incast asks for its target');
  await page.fill('#filter', 's3');
  await settle(400);
  await page.locator('#tree .tree-row:not(.nomatch) .tree-name', { hasText: /^R01s3$/ }).first().click();
  await page.fill('#filter', '');
  await settle(400);
  ok(/all to R01\/s3 \(the selection\)/.test(await gen()) && /24 of 32 hosts send/.test(await gen()),
     'then sends to the selection, from every server outside its rack');
  const into = /R01\/tor[ab] → R01\/s3\s+(.*)/.exec(await panel());
  ok(/R01\/tor[ab] → R01\/s3\s+25G\/25G · 100% · 24 held/.test(await panel()),
     `and the target’s NICs are full, holding back every sender  (${into && into[1]})`);

  await page.locator('#load-gen button', { hasText: 'Stop' }).click();
  await settle(300);
  ok(!/Cable load/.test(await panel()), 'Stop takes it off the cables');

  // The hosts box reads the filter language, and counts as it is typed.
  const count = () => page.evaluate(() => document.querySelector('#load-gen .gen-count').textContent);
  eq(await count(), '32 hosts', 'every server, before a filter');
  await page.fill('#load-gen input.gen-hosts', 'role=server (in:R01 or in:R0[3..4])');
  await settle(400);
  eq(await count(), '24 hosts', 'three racks of eight, picked with or and a range');
  await page.fill('#load-gen input.gen-hosts', 'role=server not in:P1');
  await settle(400);
  eq(await count(), '16 hosts', 'and not: every server outside pod 1');
}, { url: '?layout=examples/dual-plane.dc' });

// The load, to run for real: each tool's files to save, and the commands to
// run them. Nothing is run from the page.
await test('the load as run files', async () => {
  const files = () => page.evaluate(() => (document.querySelector('#load-gen .run-files') || {}).innerText || '');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  await page.locator('#load-gen button.run-tool-mx').click();
  await settle(300);
  ok(/mx check --matrix matrix\.csv/.test(await files()) && !/ called /.test(await files()),
     'examples/dual-plane.dc: its servers have names of their own (R01s1), so mx takes them (DV-047)');
  await openLayout([
    'dc D',
    '  row A',
    '    rack r[1..2] u=10',
    '      node h[1..3] role=server',
    '      node t role=tor +switch name={rack}tor',
    '  row S',
    '    rack SP u=4',
    '      node spine role=spine +switch',
    'net nic gbps=25',
    'net up gbps=100',
    'link nic scope=rack role=server role=tor',
    'link up role=tor role=spine',
  ].join('\n'));
  await settle(400);
  ok(/two hosts are both called h1 \(D\/A\/r1\/h1 and D\/A\/r2\/h1\), and 2 more names are shared: .*\(name=\{rack\}\{id\} tells all 6 apart\)/.test(await files()),
     `hosts of one name cannot go into a tool’s files, and it says which, where, and the name= that tells them apart  (${(await files()).split('\n')[0]})`);
  await openLayout([
    'dc D',
    '  row A',
    '    rack r[1..2] u=10',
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
  await settle(400);
  ok(/mx check --matrix matrix\.csv/.test(await files()) && /mx run --matrix matrix\.csv --for 60 --streams 1/.test(await files()),
     `named hosts: mx’s file and the commands that run it  (${(await files()).split('\n').slice(-6).join(' | ')})`);
  const [saved] = await Promise.all([page.waitForEvent('download'), page.locator('#load-gen button.run-save').first().click()]);
  eq(saved.suggestedFilename(), 'matrix.csv', 'its file to save');
  const text = readFileSync(await saved.path(), 'utf8');
  ok(/^src\\dst,r1h1,r1h2,r1h3,r2h1,r2h2,r2h3$/m.test(text) && /^# tx_size=1472 rx_size=32 port=5300$/m.test(text),
     'a matrix mx reads, by the layout’s names');
  await page.fill('#load-gen input.run-seconds', '300');
  await page.locator('#load-gen input.run-seconds').dispatchEvent('change');
  await page.locator('#load-gen button.run-tool-iperf').click();
  await settle(300);
  ok(/iperf_plan\.conf/.test(await files()) && /--run-id dcviz --for 300/.test(await files()), 'iperf’s plan, for as long as asked');
  const [script] = await Promise.all([page.waitForEvent('download'), page.locator('#load-gen button.run-script').click()]);
  const scriptText = readFileSync(await script.path(), 'utf8');
  ok(script.suggestedFilename() === 'run-iperf.sh' && scriptText.startsWith('#!/usr/bin/env bash')
     && /^iperf-orchestrator run --plan iperf_plan\.conf .* --for 300$/m.test(scriptText) && /^# 6 hosts, /m.test(scriptText),
     'and its notes and commands as a script to edit and run: the notes comments, the commands as they are');
  const [archive] = await Promise.all([page.waitForEvent('download'), page.locator('#load-gen button.run-tar').click()]);
  const listed = spawnSync('tar', ['-tf', await archive.path()], { encoding: 'utf8' });
  ok(archive.suggestedFilename() === 'run-iperf.tar'
     && listed.stdout.trim().split('\n').join(' ') === 'run-iperf/ run-iperf/iperf_plan.conf run-iperf/model.dc run-iperf/expected.tsv run-iperf/run-iperf.sh',
     `and all of it as one archive tar reads  (${listed.stdout.trim().split('\n').join(' ')})`);
  await page.locator('#load-gen button.run-tool-netmesh').click();
  await settle(300);
  ok(/mesh\.csv/.test(await files()) && /netmesh makes no load/.test(await files()), 'netmesh’s mesh, and what it measures');
  await page.locator('#load-gen button.run-tool-netmesh').click();
  await settle(300);
  ok(!/mesh\.csv/.test(await files()), 'and its button again closes it');
}, { url: '?layout=examples/dual-plane.dc' });

// The NIC to load, typed once: it goes into every tool's files and is kept
// for next time, so a fleet's run files need no editing.
await test('--bind goes into the run files and is kept', async () => {
  try {
    const files = () => page.evaluate(() => (document.querySelector('#load-gen .run-files') || {}).innerText || '');
    await page.locator('#load-gen button', { hasText: 'Run' }).click();
    await settle(400);
    await page.locator('#load-gen button.run-tool-mx').click();
    await settle(300);
    ok(/mx run --matrix matrix\.csv --for 60 --streams 1( --workers \d+)?\n/.test(await files()) && /add --user, --bind/.test(await files()),
       'none at first: the run as ever, and where a --bind would go');
    await page.fill('#load-gen input.run-bind', 'eth 1');
    await page.locator('#load-gen input.run-bind').dispatchEvent('change');
    await settle(300);
    ok(/--bind: no spaces/.test(await files()) && !/--bind eth/.test(await files()), 'a pattern no tool could take is refused, and why');
    await page.fill('#load-gen input.run-bind', 'mlx5');
    await page.locator('#load-gen input.run-bind').dispatchEvent('change');
    await settle(300);
    ok(/mx run --matrix matrix\.csv --for 60 --streams 1( --workers \d+)? --bind mlx5/.test(await files()) && !/no spaces/.test(await files()),
       'mx runs on it');
    await page.locator('#load-gen button.run-tool-iperf').click();
    await settle(300);
    const [saved] = await Promise.all([page.waitForEvent('download'), page.locator('#load-gen button.run-save', { hasText: 'iperf_plan.conf' }).click()]);
    ok(/^# bind=mlx5$/m.test(readFileSync(await saved.path(), 'utf8')), 'iperf’s plan carries it as bind=');
    await open('', { reload: true });
    await page.locator('#load-gen button', { hasText: 'Run' }).click();
    await settle(400);
    eq(await page.inputValue('#load-gen input.run-bind'), 'mlx5', 'and it is there next time');
    await page.locator('#load-gen button.run-tool-netmesh').click();
    await settle(300);
    ok(/netmesh run --mesh mesh\.csv --for 60 --bind mlx5/.test(await files()), 'netmesh runs on it too');
    await page.fill('#load-gen input.run-bind', '');
    await page.locator('#load-gen input.run-bind').dispatchEvent('change');
    await settle(300);
    ok(!/--bind mlx5/.test(await files()), 'and emptied, it is gone');
  } finally {
    await page.evaluate(() => localStorage.removeItem('dcviewer.bind'));
  }
}, { url: '?layout=fx/tiny.dc' });

// Every titled part of the side panels folds to its title and stays folded:
// a section, a tile, a list inside one. Folded, a section says in a few
// words how things stand, and its own buttons still work.
await test('every titled part folds, and stays folded', async () => {
  const off = (sel) => page.evaluate((s) => document.querySelector(s).classList.contains('off'), sel);
  const shown = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }, sel);
  try {
    await page.locator('#load-gen button', { hasText: 'Run' }).click();
    await settle(400);
    const heads = await page.evaluate(() => [...document.querySelectorAll('#right > .block')].filter((b) => b.offsetParent !== null)
      .map((b) => [...b.querySelector(':scope > h2').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()));
    eq(heads, ['Inspector', 'Colour by', 'Overlays', 'Networks', 'Load generator', 'Cable load', 'Host status'],
       'the inspector first, then Colour by (DV-031); the load generator and cable load sections of their own; nothing empty shown');
    await page.locator('#cable-load > h2').click();
    await settle(200);
    ok(await off('#cable-load') && !(await shown('#cable-load .headline')), 'a click on its title folds a section to it');
    ok(/Gb\/s/.test(await page.evaluate(() => document.querySelector('#cable-load .fold-note').innerText)),
       'and folded, it still says how much the cables carry');
    await page.locator('#load-gen .fold-head', { hasText: 'Run it for real' }).click();
    await settle(200);
    ok(!(await shown('#load-gen .run-tool-mx')) && await shown('#load-gen .run-files .fold-head'), 'a list inside a section folds too');
    await page.locator('#load-gen > h2 .head-tools button', { hasText: 'Stop' }).click();
    await settle(300);
    ok(!(await off('#load-gen')) && !(await shown('#cable-load')), 'a button in a title acts, without folding it: Stop took the load off');
    await open('', { reload: true });
    await page.locator('#load-gen button', { hasText: 'Run' }).click();
    await settle(400);
    ok(await off('#cable-load') && !(await shown('#load-gen .run-tool-mx')), 'and all of it stays as it was, reloaded');
    // The inspector's parts: what the selection carries, folded on its own.
    await page.evaluate(() => [...document.querySelectorAll('#tree .tree-row')].find((r) => /\br1h1\b/.test(r.textContent)).click());
    await settle(300);
    const part = page.locator('#inspector .fold-head', { hasText: 'Cable load' });
    ok(await part.count() === 1, 'the inspector’s parts have titles that fold');
    await part.click();
    await settle(200);
    ok(await page.evaluate(() => [...document.querySelectorAll('#inspector .fold-run')].some((f) => f.classList.contains('off'))),
       'and fold');
    // Alt+click: that one alone, and again, all of them.
    const folded = () => page.evaluate(() => [...document.querySelectorAll('#right > .block.fold')]
      .filter((b) => b.offsetParent !== null).map((b) => b.classList.contains('off')));
    await page.locator('#right > .block[data-section="overlays"] > h2').click({ modifiers: ['Alt'] });
    await settle(200);
    eq(await folded(), [true, true, false, true, true, true, true], 'Alt+click on a title: that section alone open, every other folded');
    await page.locator('#right > .block[data-section="overlays"] > h2').click({ modifiers: ['Alt'] });
    await settle(200);
    eq(await folded(), [false, false, false, false, false, false, false], 'and again: all of them open');
  } finally {
    // Put everything back for the tests after this one.
    await page.evaluate(() => localStorage.removeItem('dcviewer.folds'));
  }
}, { url: '?layout=fx/tiny.dc' });

// Light or dark: the panels by the stylesheet, the floor plan by the canvas,
// kept from one visit to the next.
await test('a light look, kept', async () => {
  const look = () => page.evaluate(() => ({
    theme: document.documentElement.dataset.theme || 'dark',
    bg: getComputedStyle(document.body).backgroundColor,
    button: document.getElementById('btn-theme').textContent,
  }));
  try {
    eq((await look()).theme, 'dark', 'dark, as ever, to begin with');
    await page.locator('#btn-theme').click();
    await settle(200);
    const light = await look();
    // The vellum of the drawing sheet (DV-044), round the paper the floor is
    // drawn on.
    ok(light.theme === 'light' && light.bg === 'rgb(228, 223, 207)' && light.button === 'Dark', `light, and the button offers dark back  (${JSON.stringify(light)})`);
    // The boxes over the floor plan and the editor turn light with it: their
    // text is --ink, dark here, and was once written on a hard-coded black.
    const boxes = await page.evaluate(() => {
      const suggest = document.createElement('div');
      suggest.className = 'suggest';
      document.body.append(suggest);
      const look = (node) => [getComputedStyle(node).backgroundColor, getComputedStyle(node).color];
      const out = { tooltip: look(document.getElementById('tooltip')), suggest: look(suggest) };
      suggest.remove();
      return out;
    });
    const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    ok(['tooltip', 'suggest'].every((k) => lum(boxes[k][0]) > 200 && lum(boxes[k][1]) < 80),
       `the tooltip and the completions: dark text on a light box  (${JSON.stringify(boxes)})`);
    await open('', { reload: true });
    eq((await look()).theme, 'light', 'kept, reloaded');
    const corner = await page.evaluate(() => {
      const c = document.getElementById('view');
      return [...c.getContext('2d').getImageData(2, 2, 1, 1).data].slice(0, 3);
    });
    ok(corner[0] > 200 && corner[1] > 200 && corner[2] > 200, `and the floor plan drawn light too  (${corner})`);
    await page.locator('#btn-theme').click();
    await settle(200);
    eq((await look()).theme, 'dark', 'and back');
  } finally {
    await page.evaluate(() => localStorage.removeItem('dcviewer.theme'));
  }
}, { url: '?layout=fx/tiny.dc' });

// mx with replies on: its requests alone (mx_request_gbps) are set against
// the model's requests, not the egress with the replies; and a host whose
// agent was pegged is said to have hit the agent's ceiling, not the
// network's.
await test('an mx run: requests alone, and an agent at its ceiling', async () => {
  const panel = () => page.evaluate(() => (document.querySelector('#compare') || {}).innerText || '');
  await page.locator('#load-gen select.gen-unit').selectOption('pps');
  await settle(150);
  await page.fill('#load-gen input.gen-value', '1000');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await page.fill('#load-gen input.gen-bytes', '64');
  await page.locator('#load-gen input.gen-bytes').dispatchEvent('change');
  await page.fill('#load-gen input.gen-reply', '500');
  await page.locator('#load-gen input.gen-reply').dispatchEvent('change');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  const hosts = ['r1h1', 'r1h2', 'r1h3', 'r2h1', 'r2h2', 'r2h3'];
  const requests = 1000 * (64 + 66) * 8 / 1e9;
  const lines = ['!test\tmx_request_gbps\tunit=Gb/s\thigher=good', '!test\tmx_agent_cpu\tunit=%\thigher=bad'];
  for (const h of hosts) {
    lines.push(`mx_request_gbps\t${h}\t${h === 'r1h1' ? requests * 0.3 : requests}`);
    lines.push(`mx_agent_cpu\t${h}\t${h === 'r1h1' ? 100 : 20}`);
  }
  await drop('mx_results.tsv', `${lines.join('\n')}\n`);
  await settle(600);
  const text = await panel();
  ok(/mx_request_gbps counts requests only: it is set against the model’s requests, without the replies/.test(text),
     'requests alone are set against the model’s requests, and it says so');
  ok(/6 hosts: 5 as modeled, 1 short/.test(text), `the five that sent as asked read as modeled, not a fifth of it  (${text.split('\n').slice(4, 9).join(' | ')})`);
  ok(/every one of the 1 host that fell short had its agent at 90% of a core or more \(mx_agent_cpu: r1h1\) -- the agent, not the network/.test(text),
     'and the one short host’s agent was pegged: its ceiling, not the network’s');
}, { url: '?layout=fx/tiny.dc' });

// The real money: a run's results against the model that planned it. The
// model's figures go out with the run files as expected.tsv; a run comes back
// with r1h1's NIC giving 30% and r2h2 saying nothing.
await test('a run against the model', async () => {
  const panel = () => page.evaluate(() => (document.querySelector('#compare') || {}).innerText || '');
  await page.locator('#load-gen select.gen-unit').selectOption('Gb/s');
  await page.fill('#load-gen input.gen-value', '10');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  await page.locator('#load-gen button.run-tool-iperf').click();
  await settle(300);
  ok(/cat expected\.tsv\n[\s\S]*\n  cat iperf_results\.tsv\n\} > iperf-run\.tsv/.test(await page.evaluate(() => document.querySelector('#load-gen .run-files').innerText)),
     'the run files carry the model, and the step that collects the run with it');
  const [saved] = await Promise.all([page.waitForEvent('download'),
    page.locator('#load-gen button.run-save', { hasText: 'expected.tsv' }).click()]);
  const expected = readFileSync(await saved.path(), 'utf8');
  ok(/^model_gbps\tD\/A\/r1\/h1\t2\tpeer=D\/A\/r1\/h2/m.test(expected), 'expected.tsv: what the model expects each flow to carry');
  const run = ['!test\tiperf_mbps_out\tunit=Mb/s'];
  ok(/^model_payload_gbps\t/m.test(expected), 'iperf’s expected.tsv carries the payload TCP will report, beside the wire rate');
  for (const line of expected.split('\n')) {
    const [name, src, value, peer] = line.split('\t');
    // iperf reports TCP payload: a run that did as asked measures the payload.
    if (name !== 'model_payload_gbps' || src.endsWith('r2/h2')) continue;
    run.push(`iperf_mbps_out\t${src.split('/').slice(-2).join('')}\t${Math.round(Number(value) * 1000 * (src.endsWith('r1/h1') ? 0.3 : 1))}\tpeer=${peer.slice(5)}`);
  }
  fixtures.set('/fx/run/expected.tsv', expected);
  fixtures.set('/fx/run/iperf_results.tsv', `${run.join('\n')}\n`);
  ok(/Measured against the model/.test(await panel()) || !(await panel()), 'nothing to compare until a run is loaded');

  await open(`?layout=fx/tiny.dc&results=fx/run/expected.tsv,fx/run/iperf_results.tsv`);
  await settle(500);
  const text = await panel();
  // iperf counts payload: 94.1% of the model's wire rate at MTU 1500.
  ok(/40\.5Gb\/s measured, of the 47\.1Gb\/s the model expects on the same flows: 86%/.test(text), `how much of it arrived  (${text.split('\n')[3]})`);
  ok(/iperf counts TCP payload: it is set against the model’s payload, 94\.1% of what the model puts on the cables/.test(text),
     'set against the payload of the model’s rate, and it says so');
  ok(/30 flows, within 15%: 20 as modeled, 5 short of it, 5 not measured/.test(text), 'flow by flow');
  ok(/r1h1 sent 2\.8Gb\/s of 9\.4Gb\/s \(30%\) · 5 of its 5 flows, every one/.test(text), 'the host that fell short, once, by its name');
  ok(/Where to look[\s\S]*r1h1 sending: 5 of its 5 flows short/.test(text), 'and where to look: everything it sends');
  ok(/1 host with nothing measured\s*r2h2/.test(text), 'and the host that said nothing');
  await page.fill('#compare input.compare-tolerance', '80');
  await page.locator('#compare input.compare-tolerance').dispatchEvent('change');
  await settle(300);
  ok(/25 as modeled/.test(await panel()), 'a wider tolerance: 30% of the model is within 80% of it');
  await page.locator('#compare button.compare-show').click();
  await settle(500);
  const names = await page.evaluate(() => document.querySelector('#overlays').innerText);
  ok(/as a share of what the model expects/.test(names), 'shown on the floor plan as overlays of its own');

  // Against the load generator itself, with no expected.tsv.
  await open(`?layout=fx/tiny.dc&results=fx/run/iperf_results.tsv`);
  await settle(400);
  ok(/load the run’s expected\.tsv, or run the load generator/.test(await panel()), 'with no model, it says where to get one');
  await page.locator('#load-gen select.gen-unit').selectOption('Gb/s');
  await page.fill('#load-gen input.gen-value', '10');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  ok(/5 short of it/.test(await panel()) && /the load generator now/.test(await page.evaluate(() => document.querySelector('#compare select.compare-against').innerText)),
     'the load generator as it is set now is a model too');
}, { url: '?layout=fx/tiny.dc' });

// Connections a flow, in the load generator: stream= caps each, so 50 Gb/s
// from each host over five peers is 10 a flow, held to 8.5 by one. And cores
// per server: each carries one connection at stream=, so sending 50 and
// taking in 50 needs twelve of them.
await test('connections a flow and cores per server in the load generator', async () => {
  await openLayout([
    'dc D', '  row A', '    rack r[1..2] u=10', '      node h[1..3] role=server name={rack}{id} stream=8.5',
    '      node t role=tor +switch name={rack}tor', '  row S', '    rack SP u=4', '      node spine role=spine +switch',
    'net nic gbps=100', 'net up gbps=400', 'link nic scope=rack role=server role=tor', 'link up role=tor role=spine',
  ].join('\n'));
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  await page.locator('#load-gen select.gen-unit').selectOption('Gb/s');
  await page.fill('#load-gen input.gen-value', '50');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  eq(await page.inputValue('#load-gen input.gen-procs'), '1', 'one connection a flow, to begin with');
  ok(/connections\s*a flow/.test(await gen()) && !/processes/.test(await gen()), 'called connections, which is what they are');
  ok(/stream=8\.5G holds 30 of 30 flows below what they were asked: 1 connection a flow carries 8\.5Gb\/s at most\. 2 would carry every one in full\./.test(await gen()),
     `stream= holding the load back, and how many processes would not  (${(await gen()).split('\n').find((l) => /stream=/.test(l))})`);
  await page.locator('#load-gen button.gen-procs-use').click();
  await settle(500);
  ok(await page.inputValue('#load-gen input.gen-procs') === '2' && !/holds \d+ of/.test(await gen()), 'Use 2: every flow in full, and nothing said');
  eq(await page.inputValue('#load-gen input.gen-cores'), '', 'cores per server: blank, all a server has, to begin with');
  ok(/The busiest server needs 12 cores at its stream= for what it sends and takes in\./.test(await gen()),
     `and how many cores the load needs  (${(await gen()).split('\n').find((l) => /cores/.test(l))})`);
  await page.fill('#load-gen input.gen-cores', '4');
  await page.locator('#load-gen input.gen-cores').dispatchEvent('change');
  await settle(500);
  ok(/6 of 6 servers have too few cores for their load: 4 carry 4 connections at stream=\. The busiest needs 12\./.test(await gen()),
     `four cores hold every server back  (${(await gen()).split('\n').find((l) => /cores/.test(l))})`);
  await page.locator('#load-gen button.gen-cores-use').click();
  await settle(500);
  ok(await page.inputValue('#load-gen input.gen-cores') === '12' && !/too few cores/.test(await gen()), 'Use 12: enough, and nothing said');
  await page.fill('#load-gen input.gen-cores', '');
  await page.locator('#load-gen input.gen-cores').dispatchEvent('change');
  await page.fill('#load-gen input.gen-procs', '1');
  await page.locator('#load-gen input.gen-procs').dispatchEvent('change');
  await settle(300);
  await page.locator('#load-gen button', { hasText: 'Stop' }).click();
}, { url: '?layout=fx/tiny.dc' });

// Split: the generator's hosts as groups that share none -- each rack, dealt
// in turn, each rule -- with peers only within each, and saved as host lists.
await test('split the hosts in the load generator', async () => {
  await openLayout([
    'dc D', '  row A', '    rack r[1..2] u=10', '      node h[1..3] role=server name={rack}{id}',
    '      node t role=tor +switch name={rack}tor', '  row S', '    rack SP u=4', '      node spine role=spine +switch',
    'net nic gbps=100', 'net up gbps=400', 'link nic scope=rack role=server role=tor', 'link up role=tor role=spine',
  ].join('\n'));
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  const said = () => page.evaluate(() => (document.querySelector('#load-gen .gen-split-why') || {}).textContent || '');
  await page.locator('#load-gen select.gen-split').selectOption('container');
  await settle(300);
  eq(await said(), '2 groups: r1 3 · r2 3', 'each rack, a group each');
  await page.locator('#load-gen label.gen-within input').check();
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  ok(/6 of 6 hosts send · 12 flows/.test(await gen()), `all to all within each rack: 12 flows, not 30  (${(await gen()).split('\n').find((l) => /flows/.test(l))})`);
  await page.locator('#load-gen select.gen-split').selectOption('interleave');
  await settle(300);
  await page.fill('#load-gen input.gen-split-n', '3');
  await page.locator('#load-gen input.gen-split-n').dispatchEvent('change');
  await settle(500);
  eq(await said(), '3 groups: g1 2 · g2 2 · g3 2', 'dealt in turn into three');
  ok(/6 of 6 hosts send · 6 flows/.test(await gen()), 'three pairs, each one way and back');
  const [lists] = await Promise.all([page.waitForEvent('download'), page.locator('#load-gen button.gen-split-save').click()]);
  const listed = spawnSync('tar', ['-tf', await lists.path()], { encoding: 'utf8' });
  ok(lists.suggestedFilename() === 'hosts-lists.tar'
     && listed.stdout.trim().split('\n').join(' ') === 'hosts-lists/ hosts-lists/hosts-grouped.txt hosts-lists/hosts-g1.txt hosts-lists/hosts-g2.txt hosts-lists/hosts-g3.txt',
     `the lists, a file a group and one grouped  (${listed.stdout.trim().split('\n').join(' ')})`);
  const grouped = spawnSync('tar', ['-xOf', await lists.path(), 'hosts-lists/hosts-grouped.txt'], { encoding: 'utf8' }).stdout;
  eq(grouped, '[g1]\nr1h1\nr2h1\n[g2]\nr1h2\nr2h2\n[g3]\nr1h3\nr2h3\n', 'grouped as model_network reads a hosts.txt');
  await page.locator('#load-gen select.gen-split').selectOption('rules');
  await settle(300);
  await page.fill('#load-gen textarea.gen-split-rules', 'in:r1\nr1h2');
  await page.locator('#load-gen textarea.gen-split-rules').dispatchEvent('change');
  await settle(500);
  ok(/in:r1 and r1h2 share hosts \(r1h2 is in both\)/.test(await said()) && /the split: in:r1 and r1h2 share hosts/.test(await gen()),
     'rules that overlap are refused, and nothing runs on them');
  await page.fill('#load-gen textarea.gen-split-rules', 'in:r1 ; r2h[1..2]');
  await page.locator('#load-gen textarea.gen-split-rules').dispatchEvent('change');
  await settle(500);
  eq(await said(), '2 groups: in:r1 3 · r2h[1..2] 2 -- 1 host in none', 'a rule a group, and the host neither holds');
  ok(/5 of 6 hosts send · 8 flows/.test(await gen()), `and the host in none sends nothing  (${(await gen()).split('\n').find((l) => /flows/.test(l))})`);
  await page.locator('#load-gen select.gen-split').selectOption('none');
  await page.locator('#load-gen button', { hasText: 'Stop' }).click();
}, { url: '?layout=fx/tiny.dc' });

// Load areas: several loads at once, each with settings of its own on hosts
// of its own -- refused while two take a host -- and each a run of its own,
// all started together.
await test('load areas in the load generator', async () => {
  await openLayout([
    'dc D', '  row A', '    rack r[1..2] u=10', '      node h[1..3] role=server name={rack}{id}',
    '      node t role=tor +switch name={rack}tor', '  row S', '    rack SP u=4', '      node spine role=spine +switch',
    'net nic gbps=100', 'net up gbps=400', 'link nic scope=rack role=server role=tor', 'link up role=tor role=spine',
  ].join('\n'));
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  const files = () => page.evaluate(() => (document.querySelector('#load-gen .run-files') || {}).innerText || '');
  const hostsTo = async (text) => {
    await page.fill('#load-gen input.gen-hosts', text);
    await page.locator('#load-gen input.gen-hosts').dispatchEvent('change');
    await settle(300);
  };
  await page.locator('#load-gen select.gen-unit').selectOption('Gb/s');
  await page.fill('#load-gen input.gen-value', '20');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await hostsTo('in:r1');
  await page.locator('#load-gen button.gen-area-add').click();
  await settle(300);
  eq(await page.evaluate(() => [...document.querySelectorAll('#load-gen button.gen-area')].map((b) => `${b.textContent}${b.classList.contains('active') ? '*' : ''}`)),
     ['A', 'B*'], 'a second area, shown');
  ok(/areas A and B share hosts \(r1h1 is in both\): give each area hosts of its own, or let areas share hosts -- B has no hosts filter, so takes every host/.test(await gen()),
     'with no hosts of its own it takes every host, and that is refused, saying why');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  ok(/A: areas A and B share hosts/.test(await gen()) && !/hosts send/.test(await gen()), 'and nothing runs while they overlap');
  // Allowed to share: B runs on every host, A's too, each with ports of its own.
  await page.locator('#load-gen label.gen-areas-share input').check();
  await settle(500);
  ok(!/share hosts \(/.test(await gen()) && /3 hosts in more than one area/.test(await gen())
     && /A: 3 of 3 hosts send · 6 flows/.test(await gen()) && /B: 6 of 6 hosts send · 30 flows/.test(await gen()),
     `areas may share hosts: both run, and it says how many they share  (${(await gen()).split('\n').filter((l) => /^[AB]:|more than one/.test(l)).join(' | ')})`);
  await page.locator('#load-gen button.run-tool-mx').click();
  await settle(400);
  const sharedFiles = await page.evaluate(() => (document.querySelector('#load-gen .run-files') || {}).innerText || '');
  ok(/The areas share 3 hosts, so each area's run has ports of its own \(A 5300, B 5400\): open them all\./.test(sharedFiles)
     && /mx 1\.11\.2 or later/.test(sharedFiles), 'each area its own port, said, with the versions that stop only their own');
  await page.locator('#load-gen button.run-tool-mx').click();
  await page.locator('#load-gen label.gen-areas-share input').uncheck();
  await settle(300);
  ok(/areas A and B share hosts/.test(await gen()), 'and refused again with it off');
  await hostsTo('in:r2');
  await page.fill('#load-gen input.gen-value', '40');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await settle(500);
  ok(!/share hosts \(/.test(await gen()), 'hosts of its own: no longer refused');
  ok(/A: 3 of 3 hosts send · 6 flows · 60G/.test(await gen()) && /B: 3 of 3 hosts send · 6 flows · 120G/.test(await gen()),
     `each area its own load: 20 and 40 from each host  (${(await gen()).split('\n').filter((l) => /^[AB]:/.test(l)).join(' | ')})`);
  await page.locator('#load-gen button.gen-area').first().click();
  await settle(300);
  eq(await page.inputValue('#load-gen input.gen-value'), '20', 'A shown again, with its own amount');
  await page.locator('#load-gen button.run-tool-mx').click();
  await settle(400);
  const text = await files();
  ok(/matrix-A\.csv/.test(text) && /matrix-B\.csv/.test(text) && /expected-A\.tsv/.test(text) && /expected-B\.tsv/.test(text),
     'a matrix and an expected.tsv an area');
  ok(/mx run --matrix matrix-A\.csv .*--remote-dir \/var\/tmp\/mx-A --reports reports-A > mx-run-A\.log 2>&1 &/.test(text)
     && /mx run --matrix matrix-B\.csv .*--remote-dir \/var\/tmp\/mx-B --reports reports-B > mx-run-B\.log 2>&1 &/.test(text) && /\nwait\n/.test(text),
     'both runs at once, each with its own remote directory and reports');
  ok(/mx export --matrix matrix-A\.csv --reports reports-A --peers -o mx_results-A\.tsv/.test(text) && /> mx-run-B\.tsv/.test(text),
     'each exported, and collected into a run file of its own');
  const [archive] = await Promise.all([page.waitForEvent('download'), page.locator('#load-gen button.run-tar').click()]);
  const listed = spawnSync('tar', ['-tf', await archive.path()], { encoding: 'utf8' }).stdout.trim().split('\n');
  ok(['run-mx/matrix-A.csv', 'run-mx/matrix-B.csv', 'run-mx/expected-A.tsv', 'run-mx/expected-B.tsv', 'run-mx/model.dc', 'run-mx/run-mx.sh']
    .every((f) => listed.includes(f)), `all of it in one archive  (${listed.join(' ')})`);
  await page.locator('#load-gen button.gen-area-remove').click();
  await settle(400);
  ok((await page.evaluate(() => document.querySelectorAll('#load-gen button.gen-area').length)) === 1 && !/^[AB]:/m.test(await gen()),
     'removed, and one load again');
  await page.locator('#load-gen button', { hasText: 'Stop' }).click();
}, { url: '?layout=fx/tiny.dc' });

// An area each: a split's groups become areas, each with the split area's
// settings and its group's hosts.
await test('an area for each group of a split', async () => {
  await openLayout([
    'dc D', '  row A', '    rack r[1..3] u=10', '      node h[1..2] role=server name={rack}{id}',
    '      node t role=tor +switch name={rack}tor', '  row S', '    rack SP u=4', '      node spine role=spine +switch',
    'net nic gbps=100', 'net up gbps=400', 'link nic scope=rack role=server role=tor', 'link up role=tor role=spine',
  ].join('\n'));
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  await page.locator('#load-gen select.gen-split').selectOption('interleave');
  await settle(300);
  await page.locator('#load-gen button.gen-split-areas').click();
  await settle(300);
  eq(await page.evaluate(() => [...document.querySelectorAll('#load-gen button.gen-area')].map((b) => b.textContent)), ['g1', 'g2'],
     'two areas, named for their groups');
  ok(/^path=\[D\/A\/r1\/h1,D\/A\/r2\/h1,D\/A\/r3\/h1\]$/.test(await page.inputValue('#load-gen input.gen-hosts')),
     `the first's hosts its group's, by path  (${await page.inputValue('#load-gen input.gen-hosts')})`);
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  ok(/g1: 3 of 3 hosts send · 6 flows/.test(await gen()) && /g2: 3 of 3 hosts send · 6 flows/.test(await gen()) && !/share hosts \(/.test(await gen()),
     'each its own load, sharing no host');
  await page.locator('#load-gen button', { hasText: 'Stop' }).click();
}, { url: '?layout=fx/tiny.dc' });

// Collapse all, at the top of each side panel: every section folded, and
// again, every one open.
await test('collapse all', async () => {
  try {
    const folded = (side) => page.evaluate((s) => [...document.querySelectorAll(`#${s} > .block.fold`)]
      .filter((b) => b.offsetParent !== null).map((b) => b.classList.contains('off')), side);
    for (const side of ['left', 'right']) {
      const button = page.locator(`#${side} button.fold-all`);
      eq(await button.textContent(), 'Collapse all', `${side}: Collapse all, to begin with`);
      await button.click();
      await settle(200);
      ok((await folded(side)).every(Boolean) && (await folded(side)).length > 1, `${side}: every section folded to its title`);
      eq(await button.textContent(), 'Open all', `${side}: and the button offers to open them`);
      await button.click();
      await settle(200);
      ok((await folded(side)).every((f) => !f), `${side}: again, every one open`);
    }
    // Folding the sections by hand turns it into Open all as well.
    const heads = page.locator('#right > .block.fold:visible > h2');
    for (let i = 0; i < await heads.count(); i++) await heads.nth(i).click({ position: { x: 30, y: 6 } });
    await settle(300);
    eq(await page.locator('#right button.fold-all').textContent(), 'Open all', 'and folding every one by hand says the same');
  } finally {
    await page.evaluate(() => localStorage.removeItem('dcviewer.folds'));
  }
}, { url: '?layout=fx/tiny.dc' });

// Host status: dcprobe's hosts.txt and commands for the layout's hosts, and a
// loaded scan read back into the hosts worth a look.
await test('host status from dcprobe', async () => {
  const pane = () => page.evaluate(() => (document.querySelector('#host-status') || {}).innerText || '');
  ok(/host status/i.test(await pane()) && /not probed yet/.test(await page.evaluate(() => document.querySelector('#host-status h2').textContent)),
     'a layout with hosts offers to probe them');
  const [saved] = await Promise.all([page.waitForEvent('download'), page.locator('#host-status button.probe-save', { hasText: 'hosts.txt' }).click()]);
  const hostsTxt = readFileSync(await saved.path(), 'utf8');
  eq([saved.suggestedFilename(), hostsTxt.split('\n').filter((l) => l && !l.startsWith('#'))],
     ['hosts.txt', ['r1h1 gbps=25', 'r1h2 gbps=25', 'r1h3 gbps=25', 'r2h1 gbps=25', 'r2h2 gbps=25', 'r2h3 gbps=25']],
     'hosts.txt: every host, with the speed the layout gives its NIC');
  ok(/dcprobe scan --servers hosts\.txt --model model\.dc -o host_status\.tsv --mtu 1500\n/.test(await pane()), 'and the scan to run, the layout written into its results');
  // The load generator's hosts: only those its filter picks are probed.
  await page.fill('#load-gen input.gen-hosts', 'in:r1');
  await page.locator('#load-gen input.gen-hosts').dispatchEvent('change');
  await settle(400);
  const [narrowed] = await Promise.all([page.waitForEvent('download'), page.locator('#host-status button.probe-save', { hasText: 'hosts.txt' }).click()]);
  eq(readFileSync(await narrowed.path(), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')), ['r1h1 gbps=25', 'r1h2 gbps=25', 'r1h3 gbps=25'],
     'the load generator’s host filter picks the hosts probed');
  ok(/The load generator’s hosts: those its filter picks \(in:r1\) -- 3 of them\./.test(await pane()), 'and the pane says so');
  await page.fill('#load-gen input.gen-hosts', 'in:nowhere');
  await page.locator('#load-gen input.gen-hosts').dispatchEvent('change');
  await settle(400);
  ok(/the load generator’s host filter \(in:nowhere\) picks no hosts/.test(await pane()), 'a filter that picks none says so');
  await page.fill('#load-gen input.gen-hosts', '');
  await page.locator('#load-gen input.gen-hosts').dispatchEvent('change');
  await settle(400);
  await page.locator('#host-status input.probe-why-slow').check();
  await settle(200);
  ok(/dcprobe scan --servers hosts\.txt --model model\.dc -o host_status\.tsv --mtu 1500 --why-slow/.test(await pane()), 'why-slow too, when ticked');
  const [archive] = await Promise.all([page.waitForEvent('download'), page.locator('#host-status button.probe-tar').click()]);
  const listed = spawnSync('tar', ['-tf', await archive.path()], { encoding: 'utf8' });
  eq([archive.suggestedFilename(), listed.stdout.trim().split('\n')],
    ['probe-hosts.tar', ['probe-hosts/', 'probe-hosts/hosts.txt', 'probe-hosts/model.dc', 'probe-hosts/probe-hosts.sh']],
     'all of it as one archive: hosts.txt, the layout and the script, in a folder of their own');

  const scan = [
    '!test\tprobe_reach\tshort=REACH', '!test\tnic_check\tfinding=verdict', '!test\thost_cpu_pct\tunit=% higher=bad agg=last',
    ...['r1h1', 'r1h2', 'r1h3', 'r2h1', 'r2h2'].map((h) => `probe_reach\t${h}\tPASS\tat=2026-10-28T10:00:00Z`),
    'probe_reach\tr2h3\tFAIL\tat=2026-10-28T10:00:00Z', 'probe_why\tr2h3\t"ssh: connect to host r2h3 port 22: No route to host"',
    'nic_check\tr1h1\tPASS', 'nic_check\tr1h2\tFAIL', 'nic_why\tr1h2\t"eth1 at 10G, the layout says 25G"',
    ...['r1h1', 'r1h2', 'r1h3', 'r2h1', 'r2h2'].map((h, i) => `host_cpu_pct\t${h}\t${i === 0 ? 96 : 12}`),
  ].join('\n');
  await drop('host_status.tsv', `${scan}\n`);
  await settle(600);
  const text = await pane();
  ok(/5 of 6 hosts answered the probe; 3 worth a look\./.test(text), `how many answered, and how many need a look  (${text.split('\n').slice(1, 3).join(' | ')})`);
  ok(/did not answer: 1 host/.test(text) && /NIC not as the layout says: 1 host/.test(text) && /CPU busy \(90% or more\): 1 host/.test(text),
     'who did not answer, whose NIC is off the layout, who is busy');
  const chip = page.locator('#host-status .finding-hosts .pick', { hasText: 'r1/h2' });
  ok(/eth1 at 10G, the layout says 25G/.test(await chip.getAttribute('title')), 'each host with what it said');
  await chip.click();
  await settle(300);
  ok(/r1h2|r1\/h2/.test(await page.evaluate(() => document.querySelector('#inspector').innerText)), 'and a click goes to it');
  ok(/5 of 6 answered · 3 to look at/.test(await page.evaluate(() => document.querySelector('#host-status h2').textContent)),
     'folded, it still says how things stand');
}, { url: '?layout=fx/tiny.dc' });

// A run carries the layout it was made on: model.dc in the tar, the layout
// whole in expected.tsv, and a run file loaded brings it back -- asking first
// when another layout is in the viewer.
await test('a run file brings its layout', async () => {
  // The report, opened if it is shut: it opens itself only for a warning.
  const notices = async () => {
    if (await page.evaluate(() => document.querySelector('#notices').hidden)) await page.locator('#notices-btn').click();
    return page.evaluate(() => document.querySelector('#notices').innerText);
  };
  const title = () => page.evaluate(() => document.querySelector('#title').textContent);
  const asked = [];
  const answer = (yes) => page.once('dialog', (d) => { asked.push(d.message()); if (yes) d.accept(); else d.dismiss(); });
  try {
    await page.locator('#load-gen select.gen-unit').selectOption('Gb/s');
    await page.fill('#load-gen input.gen-value', '1');
    await page.locator('#load-gen input.gen-value').dispatchEvent('change');
    await page.locator('#load-gen button', { hasText: 'Run' }).click();
    await settle(400);
    await page.locator('#load-gen button.run-tool-mx').click();
    await settle(300);
    const [archive] = await Promise.all([page.waitForEvent('download'), page.locator('#load-gen button.run-tar').click()]);
    const dir = mkdtempSync(join(tmpdir(), 'dcviz-stamp-'));
    spawnSync('tar', ['-xf', await archive.path(), '-C', dir]);
    const dc = readFileSync(join(dir, 'run-mx', 'model.dc'), 'utf8');
    const expected = readFileSync(join(dir, 'run-mx', 'expected.tsv'), 'utf8');
    rmSync(dir, { recursive: true, force: true });
    eq(dc, `${TINY}\n`, 'the tar holds the layout as model.dc');
    const sha = createHash('sha256').update(dc).digest('hex');
    ok(new RegExp(`^#~model sha256=${sha} lines=12 name=\\S*tiny\\.dc$`, 'm').test(expected) && expected.includes('\n#~   row A\n')
       && /^#~run tool mx$/m.test(expected) && /^#~run made \d{4}-\d\d-\d\dT[\d:]+Z$/m.test(expected) && /^#~run viewer datacenter_visualization /m.test(expected),
       'expected.tsv carries it whole, with sha256sum’s digest and how the load was made');
    const run = `${expected}#~ran started 2026-10-28T10:00:00Z\n#~ran finished 2026-10-28T10:01:00Z\n#~ran host jumpbox\n#~ran mx mx 1.11.1\n`;
    const original = await title();

    await drop('mx-run.tsv', run);
    await settle(500);
    ok(!asked.length && /made on this very layout/.test(await notices()), 'over its own layout: nothing asked, and it says they match');
    ok(/mx-run\.tsv: made \S+ by datacenter_visualization \S+ for mx; ran 2026-10-28T10:00:00Z to 2026-10-28T10:01:00Z on jumpbox; mx 1\.11\.1/.test(await notices()),
       `and when it was made and ran, where, and with what  (${(await notices()).split('\n').find((l) => /made 2/.test(l))})`);

    await openLayout(TINY.replace('dc D', 'dc E'));
    const other = await title();
    answer(false);
    await drop('mx-run.tsv', run);
    await settle(500);
    ok(/^mx-run\.tsv was made on another layout than the one in the viewer: \S*tiny\.dc, sha256 [0-9a-f]{12}…, made /.test(asked[0] || '')
       && /Load that layout in place of this one \(\S*tiny\.dc, sha256 [0-9a-f]{12}…\)\?/.test(asked[0]), `over another: it asks first  (${asked[0]})`);
    ok(other !== original && await title() === other && /you kept/.test(await notices()), 'Cancel keeps the layout there, and says what that means');
    answer(true);
    await drop('mx-run.tsv', run);
    await settle(500);
    ok(asked.length === 2 && await title() === original && /the layout mx-run\.tsv was made on .*loaded from it/.test(await notices()), 'OK loads the run’s own');
    ok((await cardNames()).some((n) => /model/i.test(n)), `with its readings  (${await cardNames()})`);

    await openLayout(TINY.replace('dc D', 'dc E'));
    await drop('mx-run.tsv', run.replace('#~ dc D', '#~ dc X'));
    await settle(500);
    ok(asked.length === 2 && await title() === other && /no longer matches its sha256/.test(await notices()), 'a layout edited since it was written is not loaded, nor asked about');

    answer(true);
    await page.locator('#btn-restart').click();
    await settle(400);
    await drop('mx-run.tsv', run);
    await settle(500);
    ok(asked.length === 3 && await title() === original, 'into an empty viewer it just loads');
  } finally {
    page.removeAllListeners('dialog');
  }
}, { url: '?layout=fx/tiny.dc' });

// netmesh measures round trips, not rates: its rtt_p50 against what the
// fabric takes, with what every pair has beyond it found rather than
// assumed. Every pair 40 µs, r1h1's 120; one path that will not carry
// 1500 bytes, and a loss.
await test('netmesh round trips against the model', async () => {
  const panel = () => page.evaluate(() => (document.querySelector('#compare') || {}).innerText || '');
  const hosts = ['r1h1', 'r1h2', 'r1h3', 'r2h1', 'r2h2', 'r2h3'];
  const lines = ['!test\trtt_p50\tunit=us\thigher=bad', '!test\tpath_mtu\tunit=B\thigher=good', '!test\tloss\tunit=%\thigher=bad'];
  for (const a of hosts) {
    for (const b of hosts) {
      if (a === b) continue;
      lines.push(`rtt_p50\t${a}\t${a === 'r1h1' ? 120 : 40}\tpeer=${b}`);
      lines.push(`path_mtu\t${a}\t${a === 'r1h3' && b === 'r2h3' ? 1400 : 1500}\tpeer=${b}`);
      lines.push(`loss\t${a}\t${a === 'r2h1' && b === 'r1h1' ? 3 : 0}\tpeer=${b}`);
    }
  }
  fixtures.set('/fx/mesh/netmesh_results.tsv', `${lines.join('\n')}\n`);
  await open(`?layout=fx/tiny.dc&results=fx/mesh/netmesh_results.tsv`);
  await settle(500);
  const text = await panel();
  ok(/rtt_p50/.test(await page.evaluate(() => document.querySelector('#compare select.compare-measured').innerText)), 'a round trip is something to compare');
  ok(/the layout/.test(await page.evaluate(() => document.querySelector('#compare select.compare-against').innerText)),
     'and with no load and no expected.tsv, against the layout itself');
  ok(/µs is common to every pair/.test(text), 'what every pair has beyond the fabric, found');
  ok(/latency=\d[\d.]*us on the servers/.test(text), 'and what to put in the model for it');
  ok(/30 pairs, within 15%: 25 as expected, 5 slower/.test(text), 'pair by pair: r1h1’s five slower');
  ok(/Where to look[\s\S]*r1h1/.test(text), 'and where to look: r1h1');
  ok(/1 pair with a path MTU under the fabric’s 1500/.test(text) && /r1h3 → r2h3 carries 1,?400 bytes/.test(text), 'the path that will not carry the fabric’s MTU');
  ok(/1 pair losing more than 1%[\s\S]*r2h1 → r1h1 losing 3%/.test(text), 'and the loss, by pair');
  await page.locator('#compare button.compare-show').click();
  await settle(500);
  ok(/Round trip, as a share of what the model expects/.test(await page.evaluate(() => document.querySelector('#overlays').innerText)),
     'shown on the floor plan, red where slow');
}, { url: '?layout=fx/tiny.dc' });

// Reloading empties the viewer, so Ctrl+R does nothing while there is
// something to lose, and leaving asks first. Untouched, a page reloads.
await test('Ctrl+R and Restart cannot empty the viewer unasked', async () => {
  const reloadKey = (key, mods) => page.evaluate(([k, m]) => {
    const e = new KeyboardEvent('keydown', { key: k, ...m, bubbles: true, cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  }, [key, mods]);
  const leaving = () => page.evaluate(() => {
    const e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  });
  ok(!(await reloadKey('r', { ctrlKey: true })) && !(await leaving()), 'a page as its URL loaded it, untouched, reloads as ever');
  await page.fill('#filter', 's3');
  await settle(300);
  ok(await reloadKey('r', { ctrlKey: true }), 'touched: Ctrl+R does nothing');
  ok(await reloadKey('R', { metaKey: true, shiftKey: true }) && await reloadKey('F5', {}), 'nor ⌘⇧R, nor F5');
  ok(!(await reloadKey('f', { ctrlKey: true })), 'and every other chord is still the browser’s');
  ok(/would reload the page and empty the viewer/.test(await page.evaluate(() => document.querySelector('#notices').innerText)),
     'and it says why, and what to do instead');
  ok(await leaving(), 'leaving any other way asks first');

  // Restart empties it too, so it asks, and says what would go.
  const asked = [];
  page.once('dialog', (d) => { asked.push(d.message()); d.dismiss(); });
  await page.locator('#btn-restart').click();
  await settle(300);
  ok(/^Restart empties the viewer: the floor plan will be gone\. Restart anyway\?$/.test(asked[0] || ''), `Restart asks first, and says what goes  (${asked[0]})`);
  ok(await page.evaluate(() => document.querySelector('#tree').innerText.trim().length > 0), 'and No keeps the floor plan');
  page.once('dialog', (d) => { asked.push(d.message()); d.accept(); });
  await page.locator('#btn-restart').click();
  await settle(300);
  ok(asked.length === 2 && !(await page.evaluate(() => document.querySelector('#tree').innerText.trim())), 'and Yes empties it');
  let again = false;
  page.once('dialog', (d) => { again = true; d.dismiss(); });
  await page.locator('#btn-restart').click();
  await settle(300);
  ok(!again, 'an empty viewer restarts without asking');
  page.removeAllListeners('dialog');
}, { url: '?layout=examples/dual-plane.dc' });

// A hundred thousand flows and more: a random load at a few hundred peers
// over a few hundred servers. Spreading that many flows into one push()
// overflowed the stack, and the page went blank.
await test('a random load of 160k flows', async () => {
  const big = readFileSync(join(root, 'examples/dual-plane.dc'), 'utf8')
    .replace('pod [1..2]', 'pod [1..8]').replace('u=24', 'u=40')
    .replace('at=24', 'at=40').replace('at=23', 'at=39').replace('s[1..8] u=2', 's[1..36] u=1');
  await openLayout(big);
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  await page.locator('#load-gen select.gen-pattern').selectOption('random');
  await settle(300);
  await page.fill('#load-gen input.gen-peers', '280');
  await page.locator('#load-gen input.gen-peers').dispatchEvent('change');
  await settle(300);
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await page.waitForFunction(() => /flows/.test(document.querySelector('#cable-load').innerText), null, { timeout: 60000 });
  ok(/576 of 576 hosts send · 161280 flows/.test(await gen()), 'every server sends to 280 others, and the page is still there');
  const text = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  // Its spines each run 24 parallel plane cables, so an even split crosses
  // about fifteen million: inside what the page shares out.
  const summary = (/contention: \d+ cables full, holding back .*/.exec(text) || [''])[0];
  ok(/Busiest cables[\s\S]*SP\d\/spine\d → R\d\d\/tor[ab]/.test(text) && summary && !/too many flows/.test(text),
     `the cables are drawn, and shared out  (${summary})`);
}, { url: '?layout=examples/dual-plane.dc' });

// Routing as real switches do it: hashed per connection by default, the
// number of connections a setting of its own, adaptive routing as switches
// run it, and the ideal named as the ideal.
await test('routing as a real fabric does it', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#load-gen select.gen-pattern').selectOption('shift');
  await settle(200);
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  const split = page.locator('#cable-load .btnrow select').first();
  eq(await split.inputValue(), 'hashed', 'the switches hash per connection unless told otherwise');
  const labels = await split.locator('option').allTextContents();
  ok(labels[0] === 'ECMP: hashed per connection' && labels.includes('packet spraying (even split)') && labels.includes('adaptive routing (per packet)'),
     `what each is, by what real fabrics do  (${labels.join(' | ')})`);
  ok(/connection a flow/.test(await panel()) && await page.inputValue('#cable-load input.connections') === '1',
     'one connection a flow, said so');
  const busiest = async () => Number((/Busiest cables\s+\S+ → \S+\s+[\d.]+G\/\d+G · (\d+)%/.exec(await panel()) || [0, 0])[1]);
  const one = await busiest();
  await page.fill('#cable-load input.connections', '32');
  await page.locator('#cable-load input.connections').dispatchEvent('change');
  await settle(500);
  const many = await busiest();
  ok(many < one, `more connections a flow, hashing evens out  (${one}% → ${many}%)`);
  await split.selectOption('adaptive');
  await settle(500);
  ok(/Busiest cables/.test(await panel()) && await page.locator('#cable-load input.connections').count() === 1,
     'adaptive routes it too, and its hosts still hash, so the connections stay');
  await split.selectOption('even');
  await settle(300);
  eq(await page.locator('#cable-load input.connections').count(), 0, 'the ideal split has no connections to count');
}, { url: '?layout=examples/dual-plane.dc' });

// A per-host metric that is not a rate is not offered to the cables. A flow
// metric of any unit is (DV-007): one that does not add up is averaged on
// each cable, where it used to be greyed out with a reason.
await test('why a metric cannot load the cables', async () => {
  const card = (name) => page.locator('#overlays .overlay', { has: page.locator('.overlay-name', { hasText: new RegExp(`^${name}$`) }) });
  await drop('cpu.tsv', '!test cpu_pct unit=% label="CPU"\ncpu_pct\tR01/s1\t40\n');
  await settle(500);
  await card('CPU').locator('.overlay-head input[type=checkbox]').check();
  await settle(300);
  eq(await card('CPU').locator('label', { hasText: 'load the cables' }).count(), 0, 'a per-host CPU in % is not offered');
  await drop('loss.tsv', '!test loss_pct unit=% label="Loss"\nloss_pct\tR01/s1\t2\tpeer=R03/s1\n');
  await settle(500);
  await page.locator('#overlays .overlay-head input[type=checkbox]').last().check();
  await settle(300);
  const flow = page.locator('#overlays label', { hasText: 'load the cables' }).last().locator('input');
  ok(await flow.isEnabled(), 'a loss in % between two hosts is offered');
  eq(await page.locator('#overlays select.on-cable').last().inputValue(), 'mean', 'averaged, since a percentage does not add up');
}, { url: '?layout=examples/dual-plane.dc' });

// DV-007: a table written `timestamp host peer metric ...`, any metric of it
// on the cables -- added up or averaged, each the way it ran -- and each
// cable's figure printed on it.
await test('a host-and-peer table on the cables', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  const card = (name) => page.locator('#overlays .overlay', { has: page.locator('.overlay-name', { hasText: new RegExp(`^${name}$`) }) });
  const show = async (name) => {
    await card(name).locator('.overlay-head input[type=checkbox]').check();
    await settle(200);
    await card(name).locator('label', { hasText: 'load the cables' }).locator('input').check();
    await settle(400);
  };
  const busiest = () => page.evaluate(() => {
    const list = document.querySelector('#cable-load .load-list');
    return list ? [...list.querySelectorAll('.load-row')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()) : [];
  });

  await show('Uplink');
  await ideal();
  const up = await panel();
  ok(/16 of 16 flows routed/.test(up), `the peer column makes every row a flow  (${up.slice(0, 160).replace(/\n/g, ' | ')})`);
  ok(/Busiest cables/.test(up), 'and an uplink adds up on the cables');
  const upRows = await busiest();
  ok(upRows.length > 0 && /^R01\/\S+ → /.test(upRows[0]), `the busiest is out of R01, where the 19 Gb/s flows start  (${upRows[0]})`);

  // The downlink is the same traffic, measured at the other end: drawn the
  // way it ran, it lands exactly where the uplink did.
  await show('Downlink');
  const downRows = await busiest();
  eq(downRows, upRows, 'a downlink runs from the peer to the host, so both ends’ readings agree on the cables');

  // Values on the cables: off until asked for, then counted on the status line.
  const status = () => page.evaluate(() => document.querySelector('#statusinfo').textContent);
  ok(!/figures/.test(await status()), 'no figures are printed until asked for');
  await page.locator('#cable-load label', { hasText: 'values on the cables' }).locator('input').check();
  await settle(400);
  const printed = Number((/([\d,]+) figures/.exec(await status()) || [0, '0'])[1].replace(/,/g, ''));
  ok(printed > 0, `asked for, each cable’s figure is printed  (${printed})`);

  // A latency does not add up along a path: averaged on each cable.
  await show('rtt');
  eq(await card('rtt').locator('select.on-cable').inputValue(), 'mean', 'a column in us is averaged by default');
  const avg = await panel();
  ok(/the average of 16 flows/.test(avg) && /16 of 16 flows routed · averaged on each cable/.test(avg),
     `the panel says it is an average  (${avg.slice(0, 160).replace(/\n/g, ' | ')})`);
  ok(/Highest averages/.test(avg) && !/Busiest switches/.test(avg), 'with the highest averages, and no switch filling up');
  const avgRows = await busiest();
  ok(/\b48(\.0+)? us\b/.test(avgRows[0] || '') && /R01\/s5|R03\/s5/.test(avgRows[0] || ''),
     `the highest is the slow pair’s own cable  (${avgRows[0]})`);
  ok(avgRows.every((row) => !/\/\d+G/.test(row) && !/%/.test(row)), `and no average is set against a capacity  (${avgRows[0]})`);
  ok(/Colour: the average of the flows across each cable/.test(avg), 'and the key says what the colour is');
  ok(Number((/([\d,]+) figures/.exec(await status()) || [0, '0'])[1]) > 0, 'its figures are printed too');

  // Chosen the other way, the same column adds up.
  await card('rtt').locator('select.on-cable').selectOption('sum');
  await settle(400);
  ok(/Busiest cables/.test(await panel()), 'added up instead, it is a load again');
  await card('rtt').locator('select.on-cable').selectOption('mean');
  await settle(400);
  ok(/Highest averages/.test(await panel()), 'and back');
}, { url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-peers.tsv' });

// A switch's buffer decides whether a burst it cannot send on at once is
// held or dropped, and its latency what a packet's trip costs at least.
await test('buffers, latency and device models', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  await ideal();
  await page.fill('#cable-load input.burst', '2.5');
  await page.locator('#cable-load input.burst').dispatchEvent('change');
  await settle(400);
  const absorbed = await panel();
  ok(/with bursts of 2\.5× the average for 100 µs, 64 cables would overflow: 64 absorbed by their switch’s buffer/.test(absorbed),
     `a 100 µs burst fits the ToRs' buffers  (${(/with bursts.*/.exec(absorbed) || [''])[0]})`);
  ok(/78\.1 KB queued at R0\d\/tor[ab], of the 222\.2 KB its buffer gives this port: absorbed/.test(absorbed),
     'and says how much it queues, of how much');
  await page.fill('#cable-load input.burst-length', '1000');
  await page.locator('#cable-load input.burst-length').dispatchEvent('change');
  await settle(400);
  const dropping = await panel();
  ok(/64 drop — more than their switch’s buffer holds: 35\.8 MB lost a burst, 7% of what they carry while it lasts/.test(dropping),
     `a millisecond one drops, and says how much  (${(/64 drop.*/.exec(dropping) || [''])[0]})`);
  ok(/a 2\.5× burst for 1000 µs drops 35\.8 MB on 64 cables — 7% of what they carry while it lasts/.test(
    await page.evaluate(() => document.querySelector('#cable-load .headline').innerText)), 'and the headline says what bursts lose');

  const pick = async (name, nth) => {
    await page.fill('#filter', name);
    await settle(400);
    await page.locator('#tree .tree-row:not(.nomatch)', {
      has: page.locator('.tree-name', { hasText: new RegExp(`^${name}$`) }),
    }).nth(nth).click({ modifiers: ['Shift'] });
    await settle(200);
  };
  await pick('R01s1', 0);   // R01/s1
  await pick('R02s1', 0);   // R02/s1
  await page.fill('#filter', '');
  await settle(300);
  const picks = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/latency: 2\.78 µs at 64 B, 3\.7 µs at 1500 B · 3 switches/.test(picks),
     `between the picks, the floor of a packet's trip  (${(/latency.*/.exec(picks) || [''])[0]})`);
  ok(/under this load: [\d.]+ µs at 64 B, [\d.]+ µs at 1500 B/.test(picks) && !/full cable/.test(picks),
     `and under the load the cables show, the queues on the way added  (${(/under this load.*/.exec(picks) || [''])[0]})`);
}, { url: '?layout=fx/modelled.dc' });

// Results read backwards: every server tried the same load, and the cable
// that held them back to exactly what they measured is named.
await test('explaining results by the network', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: 'load the cables (estimated)' }).locator('input').check();
  await settle(400);
  await ideal();
  await page.locator('#cable-load label.explain input').check();
  await settle(200);
  // The results were all-to-all: explained so, set in the panel itself.
  await page.locator('#cable-load select.explain-pattern').selectOption('all');
  let text = '';
  for (let i = 0; i < 40; i++) {
    await settle(250);
    text = await panel();
    if (/What would explain these results/.test(text) && !/working it out/.test(text) && /every other host/.test(text)) break;
  }
  ok(/if every server tried [\d.]+Gb\/s \(above the best result of 34\.7G: even the best was held back\) to every other host: 32 of 32 fell short/.test(text),
     `every server assumed to try the same, above the best result  (${(/if every server.*/.exec(text) || [''])[0]})`);
  ok(/R02\/tora → SP1\/spine1\s+runs at (2[6-9]|3[0-3])(\.\d)?G of its 100G/.test(text),
     `and the bad cable named, at about the 30G it was set to  (${(/R02\/tora → SP1\/spine1.*/.exec(text) || [''])[0]})`);
  ok(/with these, the model reproduces the results to within \d+% of the target on average · 32 of 32 servers within 5%/.test(text),
     'the explanation reproduces every server');
  const views = await page.locator('#cable-load select.cable-view option').allTextContents();
  ok(views.some((v) => /explained by the network/.test(v)), `and the cables can show it  (${views.join(' | ')})`);

  // Set up as the test ran: two layers, each its own peers and scope.
  await page.locator('#cable-load select.explain-pattern').selectOption('random');
  await settle(200);
  await page.fill('#cable-load input.explain-peers', '4');
  await page.locator('#cable-load input.explain-peers').dispatchEvent('change');
  await settle(200);
  await page.locator('#cable-load select.explain-reach').selectOption('in:rack');
  await settle(200);
  await page.locator('#cable-load button.explain-add').click();
  await settle(200);
  await page.locator('#cable-load input.explain-peers').nth(1).fill('8');
  await page.locator('#cable-load input.explain-peers').nth(1).dispatchEvent('change');
  await settle(200);
  await page.locator('#cable-load select.explain-reach').nth(1).selectOption('any');
  await settle(200);
  await page.locator('#cable-load input.explain-share').nth(1).fill('300');
  await page.locator('#cable-load input.explain-share').nth(1).dispatchEvent('change');
  for (let i = 0; i < 40; i++) {
    await settle(250);
    text = await panel();
    if (!/working it out/.test(text) && /\+ to 8/.test(text)) break;
  }
  ok(/to 4 random peers within its own rack \(25%\) \+ to 8 random peers \(75%\): \d+ of 32 fell short/.test(text),
     `two layers, as set in the panel  (${(/if every server tried.*/.exec(text) || [''])[0]})`);
  ok((await page.locator('#cable-load .explain-layer').count()) === 2, 'one row each');
}, { url: '?layout=examples/dual-plane.dc&results=fx/explain.tsv' });

// Results that stop at one figure the network would carry more than: the
// servers' own limit, and what would reproduce it.
await test('explaining results by the servers themselves', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: 'load the cables (estimated)' }).locator('input').check();
  await settle(400);
  await ideal();
  await page.locator('#cable-load label.explain input').check();
  let text = '';
  for (let i = 0; i < 40; i++) {
    await settle(250);
    text = await panel();
    if (/What would explain these results/.test(text) && !/working it out/.test(text)) break;
  }
  ok(/32 of 32 servers stop at about 30Gb\/s, where the network would carry [\d.]+Gb\/s of the same load — the limit is in the servers/.test(text),
     `every server stopped by itself  (${(/\d+ of 32 servers stop.*/.exec(text) || [''])[0]})`);
  ok(/stream=[\d.]+ on the servers would reproduce it .* or cpugbps=60 \(sending and receiving 30G at once\)/.test(text),
     `with the stream= or cpugbps= that would  (${(/stream=.*/.exec(text) || [''])[0]})`);
  ok(!/nothing to explain/.test(text), 'and it is not "nothing to explain"');
}, { url: '?layout=examples/dual-plane.dc&results=fx/own.tsv' });

// Expected: the inspector's cable load as the average of every element in
// the selected one's place, in place of its own figures. Nothing reroutes.
await test('expected load in the inspector', async () => {
  await page.locator('#load-gen select.gen-pattern').selectOption('random');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  await page.fill('#filter', 'tora');
  await settle(400);
  await page.locator('#tree .tree-row:not(.nomatch) .tree-name', { hasText: /^tora$/ }).first().click();
  await page.fill('#filter', '');
  await settle(400);
  const insp = () => page.evaluate(() => document.querySelector('#inspector').innerText);
  const own = await insp();
  const before = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(/switching \d/.test(own) && !/the average of \d/.test(own), `its own figures to begin with  (${own.slice(own.indexOf('CABLE') >= 0 ? own.indexOf('CABLE') : 0, 400).replace(/\n/g, ' | ')})`);
  const levels = await page.locator('#inspector select.expected-level option').allTextContents();
  ok(levels.includes('rack (4)') && levels.includes('row (2)'), `every one in its place, in every rack or row  (${levels.join(' | ')})`);
  await page.locator('#inspector label.expected input').check();
  await settle(400);
  ok(/the average of 2/.test(await insp()) && /switching, expected/.test(await insp()), 'ticked: the average of its place in every row');
  await page.locator('#inspector select.expected-level').selectOption('rack');
  await settle(400);
  ok(/the average of 4/.test(await insp()), 'or in every rack');
  eq(await page.evaluate(() => document.querySelector('#cable-load').innerText), before, 'and the load itself is as it was: only the report changes');
}, { url: '?layout=examples/dual-plane.dc' });

await test('a server’s CPU and connections', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#load-gen select.gen-unit').selectOption('Gb/s');
  await settle(200);
  await page.fill('#load-gen input.gen-value', '40');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await settle(200);
  await page.locator('#load-gen select.gen-reach').selectOption('rack');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  const text = await panel();
  ok(/contention: .*32 hosts out of CPU/.test(text), `sending and receiving 40 each, the servers run out of CPU  (${(/contention: .*/.exec(text) || [''])[0]})`);
  const tip = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    for (let y = 10; y < r.height; y += 7) {
      for (let x = 4; x < r.width; x += 2) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const t = document.querySelector('#tooltip');
        if (!t.hidden && /^R0\ds\d   \(node\)/.test(t.textContent)) return t.textContent;
      }
    }
    return '';
  });
  ok(/one connection carries at most 10Gb\/s \(stream=\)/.test(tip), `its tooltip gives its per-connection ceiling  (${tip.replace(/\n/g, ' | ')})`);
  ok(/its CPU: 100% of the 60G it can send and receive together — full, holding back \d+ flows itself/.test(tip),
     'and its CPU, full');
}, { url: '?layout=fx/cpu-servers.dc' });

await test('a server’s CPU busy elsewhere, as measured', async () => {
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#load-gen select.gen-unit').selectOption('Gb/s');
  await settle(200);
  await page.fill('#load-gen input.gen-value', '20');
  await page.locator('#load-gen input.gen-value').dispatchEvent('change');
  await settle(200);
  await page.locator('#load-gen select.gen-reach').selectOption('rack');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  await ideal();
  ok(await page.locator('#cable-load input.connections').count() === 1,
     'with stream= on the servers, the connections box shows even where the split keeps flows whole');
  const opts = await page.locator('#cable-load select.busy-from option').allTextContents();
  ok(opts.includes('each server’s busy=') && opts.includes('CPU busy'), `the CPU metric is offered for how busy each was  (${opts.join(' | ')})`);
  const before = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(!/out of CPU/.test(before), 'sending and receiving 20 each fits in 60 of CPU');
  await page.locator('#cable-load select.busy-from').selectOption({ label: 'CPU busy' });
  await settle(500);
  const after = await page.evaluate(() => document.querySelector('#cable-load').innerText);
  ok(/32 hosts out of CPU/.test(after), `half busy, 30 of CPU is too little for 20 each way  (${(/contention: .*/.exec(after) || [''])[0]})`);
  const tip = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    for (let y = 10; y < r.height; y += 7) {
      for (let x = 4; x < r.width; x += 2) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const t = document.querySelector('#tooltip');
        if (!t.hidden && /^R0\ds\d   \(node\)/.test(t.textContent)) return t.textContent;
      }
    }
    return '';
  });
  ok(/its CPU: 100% of the 30G it can send and receive together \(of its 60G: 50% busy elsewhere, as measured\)/.test(tip),
     `the tooltip says how much of its CPU was left, and why  (${(/its CPU.*/.exec(tip) || [''])[0]})`);
}, { url: '?layout=fx/cpu-servers.dc&results=fx/cpu-busy.tsv' });

// Bonded NICs, as LACP (layer3+4) runs them: hashed, each connection keeps
// to one NIC, so with one connection a flow the two drift apart and with
// many they even out; the ideal split shares every flow over both exactly.
await test('bonded NICs', async () => {
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  const nics = () => page.evaluate(() => {
    const text = document.querySelector('#cable-load').innerText;
    return [...text.matchAll(/R0\d\/tor[ab] → R0\d\/s\d\s+[\d.]+G\/25G · (\d+)%/g)].map((m) => Number(m[1]));
  });
  const one = await nics();
  ok(one.length > 0 && Math.max(...one) > 55, `hashed, one connection a flow, the busiest NICs carry more than half  (${one.join(', ')}%)`);
  await page.fill('#cable-load input.connections', '64');
  await page.locator('#cable-load input.connections').dispatchEvent('change');
  await settle(500);
  const many = await nics();
  ok(many.length > 0 && Math.max(...many) < Math.max(...one) && Math.max(...many) <= 56,
     `64 connections a flow even them out  (${many.join(', ')}%)`);
  await ideal();
  const even = await nics();
  ok(even.length > 0 && even.every((x) => x === 50), `the ideal split carries exactly half on each  (${even.join(', ')}%)`);
}, { url: '?layout=fx/bonded.dc' });

// Hovering a cable used to show whatever box lay under it -- a server's
// tooltip where a cable crossed one, nothing where it crossed the floor.
// A bond that shares every flow evenly: hashed routing, one connection a
// flow, and still each NIC carries exactly half.
await test('a bond with balance=even', async () => {
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  eq(await page.locator('#cable-load .btnrow select').first().inputValue(), 'hashed', 'routed hashed, as by default');
  const nics = await page.evaluate(() => {
    const text = document.querySelector('#cable-load').innerText;
    return [...text.matchAll(/R0\d\/tor[ab] → R0\d\/s\d\s+[\d.]+G\/25G · (\d+)%/g)].map((m) => Number(m[1]));
  });
  ok(nics.length > 0 && nics.every((x) => x === 50), `every NIC carries exactly half  (${nics.join(', ')}%)`);
}, { url: '?layout=fx/bonded-even.dc' });

// The details part (DV-015): an element's values from its #~detail line
// are its own -- the filter finds it by them, the inspector shows them, in
// italics, with the line they came from -- and a cable's ports from its
// #~cable line show when it is hovered, each at its own end.
await test('the details part', async () => {
  await openLayout([
    'dc D',
    '  row A dir=x',
    '    rack r1 u=8',
    '      node leaf at=8 role=leaf +switch',
    '      node u[1..2] role=server',
    'net data gbps=25',
    'link data role=server role=leaf scope=rack',
    '#~detail D/A/r1/u2 serial=SN77 +asset9',
    '#~cable data D/A/r1/u1 D/A/r1/leaf ports="eth0 <-> Ethernet1"',
    '#~cable data D/A/r1/leaf D/A/r1/u2 ports="Ethernet2 <-> eth0"',
  ].join('\n'));
  await page.locator('#btn-fit').click().catch(() => {});
  await settle(400);
  await page.fill('#filter', 'serial=SN77');
  await settle(400);
  eq(await page.evaluate(() => document.querySelector('#filter-count').textContent), '1 / 6',
     'the filter finds an element by a value from its details line, and only that one');
  await page.evaluate(() => [...document.querySelectorAll('#tree .tree-row')].find((r) => /^u2/.test(r.innerText.trim())).click());
  await settle(200);
  const shown = await page.evaluate(() => {
    const dt = [...document.querySelectorAll('#inspector dt.from-detail')].map((d) => [d.textContent, d.title, d.nextElementSibling.textContent]);
    const tags = [...document.querySelectorAll('#inspector .tag')].map((t) => t.textContent);
    return { dt, tags };
  });
  eq(shown.dt, [['serial', 'from its details line, line 8', 'SN77']], 'the inspector shows the value, marked as from its details line');
  ok(shown.tags.includes('asset9'), `and the tag it gives  (${shown.tags.join(' ')})`);
  await page.fill('#filter', '');
  await settle(400);
  // Sweep the floor for each server's cable to its leaf.
  const tips = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const seen = new Set();
    for (let y = 4; y < r.height; y += 3) {
      for (let x = 4; x < r.width; x += 3) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const tip = document.querySelector('#tooltip');
        if (tip.hidden) continue;
        if (/Ethernet/.test(tip.textContent)) seen.add(tip.textContent.replace(/\n/g, ' | '));
      }
    }
    return [...seen].sort();
  });
  ok(tips.includes('data: r1/leaf ↔ r1/u1 | 1 cable · 25G | r1/u1 eth0 ↔ r1/leaf Ethernet1')
     && tips.includes('data: r1/leaf ↔ r1/u2 | 1 cable · 25G | r1/leaf Ethernet2 ↔ r1/u2 eth0'),
     `hovering a cable shows its ports, each at its own end, as its #~cable line names them  (${tips.join(' || ')})`);
  ok(tips.some((t) => /2 cables .*\| r1\/u1 eth0 ↔ r1\/leaf Ethernet1 \| r1\/leaf Ethernet2 ↔ r1\/u2 eth0$/.test(t)),
     'and where two are drawn as one, the ports of each');
});

// cables=bus: a bus drawn across the registers it serves, each register's
// cable dropping straight onto it rather than all meeting it at one end.
// On the page: counted, drawn, and found under the pointer.
await test('cables meeting a bus along its length', async () => {
  await openLayout([
    'dc D', '  chip CPU dir=y', '    regs REGS dir=x',
    '      node r1 +switch', '      node r2 +switch', '      node r3 +switch',
    '    node bus w=80 u=2 +switch cables=bus',
    'net n gbps=10', 'link n name=bus name=r1|r2|r3',
  ].join('\n'));
  await page.locator('#btn-fit').click().catch(() => {});
  await settle(400);
  const links = await page.evaluate(() => {
    const m = /([\d,]+) links/.exec(document.querySelector('#statusinfo').textContent);
    return m ? Number(m[1].replace(/,/g, '')) : -1;
  });
  eq(links, 3, 'three cables to the bus, counted on screen');
  // Sweep just above the bus, where the cables arrive, for each one.
  const found = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const seen = new Set();
    for (let y = 10; y < r.height; y += 3) {
      for (let x = 4; x < r.width; x += 3) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const tip = document.querySelector('#tooltip');
        const m = !tip.hidden && /^n: .*\b(r[123])\b.* ↔ .*bus|^n: .*bus.* ↔ .*\b(r[123])\b/.exec(tip.textContent);
        if (m) seen.add(m[1] || m[2]);
      }
    }
    return [...seen].sort();
  });
  eq(found, ['r1', 'r2', 'r3'], 'each register’s cable to the bus is found under the pointer');
}, { url: '?layout=fx/tiny.dc' });

await test('hovering a cable', async () => {
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  await ideal();
  // Sweep the floor the way a pointer would until a tooltip matches.
  const sweep = (want) => page.evaluate((want) => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const re = new RegExp(want);
    for (let y = 10; y < r.height; y += 7) {
      for (let x = 4; x < r.width; x += 2) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const tip = document.querySelector('#tooltip');
        if (!tip.hidden && re.test(tip.textContent)) return { x: r.left + x, y: r.top + y, text: tip.textContent };
      }
    }
    return null;
  }, want);
  // The one cable: on the ToR's own stub, both its uplinks are under the pointer.
  const uplink = await sweep('^TOR to spine: R01/tora ↔ SP1/spine1\n');
  ok(!!uplink, 'a ToR’s uplink, between the racks, has a tooltip of its own');
  if (uplink) {
    ok(/1 cable · 100G/.test(uplink.text), `saying what it can carry  (${uplink.text.replace(/\n/g, ' | ')})`);
    ok(/R01\/tora → SP1\/spine1: [\d.]+Gb\/s/.test(uplink.text) && /\d+% full, the busier way/.test(uplink.text),
       'what it carries each way, and how full it is');
    await page.mouse.move(uplink.x, uplink.y);
    await settle(500);
    const later = await page.evaluate(() => document.querySelector('#tooltip').textContent);
    ok(/flows over it: 384/.test(later) && /R01\/s\d → R0[2-4]\/s\d/.test(later),
       `once the pointer rests, the flows that cross it  (${later.split('\n').slice(-3).join(' | ')})`);
  }
  const server = await sweep('^R0\\ds\\d   \\(node\\)');
  ok(!!server, 'a server’s own box still shows the server');
  // And what the server itself sends and receives, in all and on each NIC.
  const own = server ? server.text : '';
  ok(/sending 25Gb\/s · receiving 25Gb\/s — 50% of its 50G/.test(own)
     && /NIC a to R0\d\/tora: out 12\.5Gb\/s · in 12\.5Gb\/s · 50%/.test(own) && /31 flows out, 31 in/.test(own),
     `with its own traffic  (${own.replace(/\n/g, ' | ')})`);
  const port = await sweep('^NIC a: R0\\d/tora ↔ ');
  ok(port && /8 cables · 25G each, 200G in all/.test(port.text) && /out of R0\d\/tora/.test(port.text),
     'on a ToR’s stub, every cable through it, told as in and out of the ToR');
}, { url: '?layout=examples/dual-plane.dc' });

// A switch with a gbps= of its own fills like a cable: the panel, its gauge's
// numbers in its tooltip, and the switches it lists.
await test('how full a switch is', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(300);
  await page.locator('#load-gen select.gen-reach').selectOption('rack');
  await settle(300);
  await page.locator('#cable-load .btnrow select').first().selectOption('hashed');
  await settle(400);
  const text = await panel();
  ok(/contention: 2 switches full, holding back \d+ of 768 flows/.test(text), 'the slow spines are what is full');
  ok(/Busiest switches[\s\S]*SP1\/spine1\s+150G\/150G · 100% · \d+ held/.test(text), 'and lead the busiest switches');
  const tip = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    for (let y = 10; y < r.height; y += 5) {
      for (let x = 4; x < r.width; x += 3) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const t = document.querySelector('#tooltip');
        if (!t.hidden && /^spine1 {3}\(node\)\nLAB\/DH1\/P1/.test(t.textContent)) return t.textContent;
      }
    }
    return '';
  });
  ok(/switching 150Gb\/s of the 150G it can forward \(100%\)/.test(tip) && /full — holding back \d+ flows itself/.test(tip),
     `hovering the switch says how full it is  (${tip.replace(/\n/g, ' | ')})`);
  ok(/oversubscribed 18\.7:1/.test(tip), 'and what its ports add up to');
}, { url: '?layout=fx/slow-spine.dc' });

// Pretend the servers make the load a metric says they do.
await test('servers make the load their metric says', async () => {
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(300);
  await page.locator('#load-gen select.gen-from').selectOption({ label: 'what Egress per server says' });
  await settle(200);
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  ok(/100 % of its reading|% of its reading/.test(await gen()) && /32 of 32 hosts send · 992 flows · 619Gb\/s/.test(await gen()),
     `every server sends what it measured, all-to-all  (${(await gen()).split('\n').slice(-2).join(' | ')})`);
  ok(/generated: all-to-all, 100% of what Egress per server says from each host/.test(
    await page.evaluate(() => document.querySelector('#cable-load').innerText)), 'and the cable load panel says so');
}, { url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-hosts.tsv' });

// A duplex total read as what a server sent is more than its NICs carry:
// the panel suspects it, offers the box, and ticking it halves the load.
await test('treat as duplex', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: /^load the cables \(estimated\)$/ }).locator('input').check();
  await settle(400);
  let text = await panel();
  const box = page.locator('#cable-load label.duplex input');
  ok(await box.count() === 1 && !(await box.isChecked()) && /treat as duplex\s*—\s*32 hosts read past their cables one way/.test(text),
     'read whole, every server reads past its NICs, and the box is offered unticked');
  ok(/32 hosts read more than their cables carry one way — R0\d\/s\d: 77Gb\/s of 50G/.test(text), 'with the reason, in red');
  await box.check();
  await settle(400);
  text = await panel();
  ok(await page.locator('#cable-load label.duplex input').isChecked() && !/read more than/.test(text)
     && /^1\.2Tb\/s$/m.test(text), `ticked, each reading is half sent, and nothing reads past its NICs  (${text.split('\n').slice(1, 3).join(' | ')})`);
}, { url: '?layout=examples/dual-plane.dc&results=fx/iperf-total.tsv' });

// mx's per-peer packet rates, sized by the run shape in its header: each
// request and its reply routed, in Gb/s, with the packet rates beside.
await test('packet rates with a size', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.evaluate(() => document.querySelectorAll('#overlays .overlay-head').forEach((h) => h.click()));
  await settle(300);
  const card = page.locator('#overlays .overlay', { has: page.locator('.overlay-name', { hasText: /^Requests sent to one peer$/ }) });
  await card.locator('.overlay-head input[type=checkbox]').check();
  await settle(200);
  await card.locator('label', { hasText: /^load the cables$/ }).locator('input').check();
  await settle(500);
  let text = await panel();
  const sizes = await page.evaluate(() => [...document.querySelectorAll('#cable-load .packets input')].map((i) => i.value));
  eq(sizes, ['256', '4096'], 'the header’s run shape fills in the packet sizes');
  ok(/^168\.7Gb\/s$/m.test(text) && /delivered between hosts · 132 flows/.test(text)
     && /4\.7 Mpps requests · 4\.7 Mpps replies — 256 B out, 4096 B back, framing included/.test(text),
     `requests and replies, in Gb/s and in packets  (${text.split('\n').slice(1, 4).join(' | ')})`);
  ok(/132 of 132 flows routed/.test(text), 'a reply is not counted as a flow of its own');
  await page.fill('#cable-load .packets input >> nth=1', '0');
  await page.locator('#cable-load .packets input >> nth=1').dispatchEvent('change');
  await settle(400);
  text = await panel();
  ok(/4\.7 Mpps requests — 256 B out, framing included/.test(text) && !/replies/.test(text.split('\n').slice(0, 4).join(' ')),
     'with no reply size, only the requests are routed');
}, { url: '?layout=examples/mx/floor.dc&results=examples/mx/mx-results.tsv' });

// A made-up matrix run: each server sends requests of one size and gets
// replies of another, as matrix_orchestrator does.
await test('generated requests and replies', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#load-gen select.gen-unit').selectOption('pps');
  await settle(200);
  eq(await page.inputValue('#load-gen input.gen-bytes'), '316', 'choosing pps starts from the IMIX mix, never a bare count');
  eq(await page.locator('#load-gen .size-picks button').allTextContents(), ['64 B', 'IMIX', '1500 B'], 'with the usual sizes a click away');
  ok(await page.locator('#load-gen .size-picks button.active', { hasText: 'IMIX' }).count() === 1, 'IMIX the one chosen');
  for (const [cls, value] of [['gen-value', '1000000'], ['gen-bytes', '500'], ['gen-reply', '4096']]) {
    await page.fill(`#load-gen input.${cls}`, value);
    await page.locator(`#load-gen input.${cls}`).dispatchEvent('change');
    await settle(200);
  }
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  await ideal();
  const text = await panel();
  ok(/32 Mpps requests · 32 Mpps replies — 500 B out, 4096 B back, framing included/.test(text),
     'every server’s million requests a second, and as many replies');
  // 1M x (500 + 66) x 8 out and 1M x (4096 + 66) x 8 back: 37.8 of 50G.
  ok(/NIC a\s+1\.2Tb\/s of 1\.6T · 76%/.test(text), `the replies fill the NICs the other way  (${(/NIC a.*/.exec(text) || [''])[0]})`);
  ok(/generated: all-to-all, 1,000,000 pps of 500 B requests, 4096 B replies from each host · 992 flows/.test(text),
     'and the panel says what was generated');
}, { url: '?layout=examples/dual-plane.dc' });

// The routing and generation added together: two more splits, more
// patterns, bursts, and switches that run out of packets.
await test('splits, patterns, bursts and packet rates', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  const gen = () => page.evaluate(() => document.querySelector('#load-gen').innerText);
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(400);
  const splits = await page.evaluate(() => [...document.querySelectorAll('#cable-load .btnrow select option')].map((o) => o.value));
  ok(splits.includes('polarized') && splits.includes('adaptive'), 'polarized and adaptive are splits to pick');
  await page.locator('#cable-load .btnrow select').first().selectOption('polarized');
  await settle(300);
  ok(await page.locator('#cable-load .btnrow button', { hasText: 'Re-roll' }).count() === 1, 'polarized hashes, so it can be re-rolled');
  await page.locator('#cable-load .btnrow select').first().selectOption('adaptive');
  await settle(300);
  ok(/992 flows/.test(await panel()), 'adaptive routes the same flows');

  await page.fill('#cable-load input.burst', '2.5');
  await page.locator('#cable-load input.burst').dispatchEvent('change');
  await settle(300);
  ok(/with bursts of 2\.5× the average for 100 µs, \d+ cables would overflow: \d+ at switches with no buffer= to say/.test(await panel()),
     `a 2.5× burst overflows the half-full NICs, at switches that do not say what they hold  (${(/with bursts.*/.exec(await panel()) || [''])[0]})`);

  await page.locator('#load-gen select.gen-pattern').selectOption('shift');
  await settle(300);
  ok(/32 of 32 hosts send · 32 flows/.test(await gen()), 'shift: each server to one other, half the hosts on');
  await page.locator('#load-gen select.gen-pattern').selectOption('outcast');
  await settle(300);
  ok(/pick or select who sends/.test(await gen()), 'one to many asks for its sender');
}, { url: '?layout=examples/dual-plane.dc' });

await test('switches out of packets', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#load-gen select.gen-unit').selectOption('pps');
  await settle(200);
  for (const [cls, value] of [['gen-value', '1000000'], ['gen-bytes', '64']]) {
    await page.fill(`#load-gen input.${cls}`, value);
    await page.locator(`#load-gen input.${cls}`).dispatchEvent('change');
    await settle(200);
  }
  await page.locator('#load-gen select.gen-reach').selectOption('rack');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  const text = await panel();
  ok(/contention: 4 switches out of packets, holding back/.test(text), `the spines run out of packets  (${(/contention: .*/.exec(text) || [''])[0]})`);
  ok(/Busiest switches\s+SP\d\/spine\d\s+[^\n]*100% of its pps/.test(text), 'and lead the busiest switches, full of packets');
}, { url: '?layout=fx/pps-spines.dc' });

await test('servers out of packets', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#cable-load').innerText);
  await page.locator('#load-gen select.gen-unit').selectOption('pps');
  await settle(200);
  for (const [cls, value] of [['gen-value', '1000000'], ['gen-bytes', '64']]) {
    await page.fill(`#load-gen input.${cls}`, value);
    await page.locator(`#load-gen input.${cls}`).dispatchEvent('change');
    await settle(200);
  }
  await page.locator('#load-gen select.gen-reach').selectOption('rack');
  await page.locator('#load-gen button', { hasText: 'Run' }).click();
  await settle(500);
  const text = await panel();
  ok(/contention: 32 hosts out of packets, holding back/.test(text), `the servers run out of packets  (${(/contention: .*/.exec(text) || [''])[0]})`);
  const tip = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    for (let y = 10; y < r.height; y += 7) {
      for (let x = 4; x < r.width; x += 2) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const t = document.querySelector('#tooltip');
        if (!t.hidden && /^R0\ds\d   \(node\)/.test(t.textContent)) return t.textContent;
      }
    }
    return '';
  });
  ok(/packets: sending 500,000 pps, receiving 500,000 pps of the 500,000 pps it can each way \(100%\)/.test(tip)
     && /out of packets — holding back \d+ flows itself/.test(tip),
     `a server's tooltip says how many packets it moves of its pps=  (${tip.replace(/\n/g, ' | ')})`);
}, { url: '?layout=fx/pps-servers.dc' });

// Findings: the health file beside the flows, the panel and the tooltip.
await test('findings', async () => {
  const panel = () => page.evaluate(() => document.querySelector('#findings').innerText);
  ok(/soft lockups or hung tasks: 2 servers/.test(await panel()), 'the files’ findings are listed as soon as they load');
  ok(!/held back/.test(await panel()), 'and nothing about contention before there is a load');
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(200);
  await page.locator('#overlays label', { hasText: /^load the cables$/ }).locator('input').check();
  await settle(400);
  await ideal();
  const text = await panel();
  ok(/dropping packets: 2 servers/.test(text) && /1 with room — loss the load does not explain · 1 where contention explains it/.test(text),
     'with the load on, drops say which the load explains');
  ok(/held back by contention: 9 servers/.test(text), 'and contention is a finding');
  const tip = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    for (let y = 10; y < r.height; y += 4) {
      for (let x = 4; x < r.width; x += 4) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, bubbles: true }));
        const t = document.querySelector('#tooltip');
        if (!t.hidden && /LAB\/DH1\/P2\/A\/R03\/s7/.test(t.textContent)) return t.textContent;
      }
    }
    return '';
  });
  ok(/⚠ RX drops: 220 pps — with room/.test(tip), `the server’s tooltip carries its findings  (${tip.split('\n').slice(-1)[0]})`);
}, { url: '?layout=examples/dual-plane.dc&results=examples/dual-plane-flows.tsv,examples/dual-plane-health.tsv' });

// The editor had a fixed height: there was nothing to drag.
await test('the editor resizes', async () => {
  await page.click('#btn-edit');
  await settle(300);
  const height = () => page.evaluate(() => Math.round(document.querySelector('#editor').getBoundingClientRect().height));
  const before = await height();
  const bar = await page.locator('#editor-resize').boundingBox();
  ok(!!bar, 'the editor has a bar along its top edge');
  await page.mouse.move(bar.x + 100, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(bar.x + 100, bar.y - 150, { steps: 6 });
  await page.mouse.up();
  const after = await height();
  ok(Math.abs(after - before - 150) <= 3, `dragging it up makes the editor taller  (${before} → ${after})`);
  await page.locator('#editor-resize').dblclick();
  await settle(200);
  eq(await height(), before, 'and a double-click puts it back');
  await page.click('#editor-close');
  await settle(200);
  ok(await page.locator('#editor-resize').isHidden(), 'the bar goes with the editor');
}, { url: '?layout=examples/small.dc' });

// DV-009: Compact in the layout editor. A generated layout lists a line per
// switch and a line per pair of them; Compact writes it shorter, and the
// floor plan it draws -- elements, nets and cables -- is the same one.
await test('Compact writes the layout shorter and draws the same', async () => {
  await openLayout(readFileSync(join(root, 'examples/fabric/fabric.dc'), 'utf8'));
  await page.click('#btn-edit');
  await settle(300);
  const read = () => page.evaluate(() => ({
    text: document.querySelector('#editor-text').value,
    summary: document.querySelector('#editor-summary').textContent,
    count: document.querySelector('#filter-count').textContent,
    note: document.querySelector('#editor-note').hidden ? null : document.querySelector('#editor-note').textContent,
  }));
  const before = await read();
  ok(/20 cables/.test(before.summary), `the fabric is loaded  (${before.summary})`);
  await page.click('#editor-compact');
  await settle(900);
  const after = await read();
  // The ports move from comments to a #~cable line per cable, so the text
  // as a whole grows; the lines that make the floor plan and cables shrink.
  const main = (t) => t.split('\n').filter((l) => l.trim() && !l.trimStart().startsWith('#')).length;
  ok(main(after.text) < main(before.text),
     `the floor plan and cables are fewer lines  (${main(before.text)} → ${main(after.text)})`);
  ok((after.text.match(/^#~cable data /gm) || []).length === 20, 'and each cable’s ports are a #~cable line of its own');
  ok(after.text.includes('node leaf[1..4] role=switch +switch'), 'neighbouring lines became a range');
  ok(after.text.includes('link data kind=node,id=leaf* kind=node,id=spine* count=2'), 'and link lines a rule');
  eq(after.summary, before.summary, 'the floor plan has the same elements, nets and cables');
  eq(after.count, before.count, 'and the same element count');
  ok(after.note && /^Compacted: 29 lines → 39 lines, 20 of them details; the same 9 elements and 20 cables, checked/.test(after.note),
     `and it says what it did  (${after.note})`);
  await page.click('#editor-compact');
  await settle(600);
  const again = await read();
  eq(again.text, after.text, 'a second Compact changes nothing');
  ok(/nothing to compact/.test(again.note || ''), `and says so  (${again.note})`);
  // One undo puts back what was there before Compact, which the README
  // promises: a replace that cannot be undone is a rewrite you must trust.
  await page.focus('#editor-text');
  await page.keyboard.press('Control+z');
  await settle(600);
  const undone = await read();
  eq(undone.text, before.text, 'one undo puts the text back as it was');
  eq(undone.summary, before.summary, 'and the floor plan with it');
  ok(undone.note === null, 'and the note goes, since it was about the compacted text');
});

// The plan Build from data writes is the case Compact is for: a node line
// per host, each named in full. Compacted, every host still answers to its
// own name, so the readings land where they did.
await test('Compact on a plan built from the data', async () => {
  await drop('live/room.tsv', WIDE);
  await settle(700);
  await buildPlan();
  await page.click('#btn-edit');
  await settle(300);
  const count = () => page.evaluate(() => document.querySelector('#filter-count').textContent);
  const before = await count();
  await page.click('#editor-compact');
  await settle(900);
  const text = await page.evaluate(() => document.querySelector('#editor-text').value);
  ok(text.includes('node u[01..08] name={room}{rack}{id} +generated') || /node u\[0?1\.\.\d+\] name=\{room\}\{rack\}\{id\}/.test(text),
     `the hosts are one line, named by placeholders  (${text.split('\n').filter((l) => l.includes('node')).join(' | ')})`);
  eq(await count(), before, 'with the same elements on the floor');
  eq((await cardNames()).length, 3, 'and the data still loaded on them');
});

// DV-018: with Edit layout open, a click on an element -- a row of the
// Structure tree or the element on the map, picks included -- selects the
// line that defines it, its own line only, gives the editor the cursor and
// scrolls the editor to it. A closed editor stays closed. The rack line sits
// sixty lines down, where an editor that did not scroll would hide it, and
// its range makes four racks of twenty ranged nodes, which all share it.
const LINED = [
  'dc D',
  '  room H',
  ...Array.from({ length: 60 }, (_, i) => `    # filler ${i + 1}: enough lines that the editor has to scroll`),
  '    row A',
  '      rack R[01..04] u=42',
  '        node tor at=42 role=tor +switch',
  '        node u[01..20] role=server',
  '    row B',
  '      rack S1 u=42',
  '        node n1 role=server',
].join('\n');

await test('a click selects its element’s own line in the editor', async () => {
  const { layout } = await import(join(root, 'js/layout.js'));
  let lines = LINED.split('\n');
  const RACK = '      rack R[01..04] u=42';
  const NODES = '        node u[01..20] role=server';
  const lineOf = (text) => lines.indexOf(text) + 1;
  const editorOpen = () => page.evaluate(() => !document.querySelector('#editor').hidden);
  const inspected = () => page.evaluate(() => document.querySelector('#inspector h3')?.textContent || '');
  const picks = () => page.evaluate(() => [...document.querySelectorAll('#inspector .pick')].map((p) => p.textContent));
  const treeRow = (name, nth = 0) => page.locator('#tree .tree-row', {
    has: page.locator('.tree-name', { hasText: new RegExp(`^${name}$`) }),
  }).nth(nth);
  // What the editor has selected: the text, the line it starts on, whether
  // it is whole lines, whether the editor has the cursor, and where it is
  // scrolled to.
  const selection = () => page.evaluate(() => {
    const t = document.querySelector('#editor-text');
    const { value: v, selectionStart: s, selectionEnd: e } = t;
    return {
      text: v.slice(s, e),
      line: v.slice(0, s).split('\n').length,
      whole: (s === 0 || v[s - 1] === '\n') && (e === v.length || v[e] === '\n'),
      focused: document.activeElement === t,
      scrollTop: t.scrollTop,
      clientHeight: t.clientHeight,
      lineHeight: parseFloat(getComputedStyle(t).lineHeight),
    };
  });
  const inView = (s) => (s.line - 1) * s.lineHeight >= s.scrollTop && s.line * s.lineHeight <= s.scrollTop + s.clientHeight;
  // The line a click selected, checked the same way every time.
  const selects = async (want, what) => {
    const s = await selection();
    eq(s.text, want, `${what} selects its line`);
    ok(s.whole && s.line === lineOf(want), `the whole of line ${lineOf(want)} and no more  (line ${s.line})`);
    ok(s.focused, `${what}: the editor has the cursor`);
    ok(inView(s), `${what}: the line is in view  (line ${s.line}, scrollTop ${s.scrollTop}, ${s.clientHeight}px tall)`);
    return s;
  };
  // Where the page draws an element, after the page's own fit: worked out
  // with the viewer's own modules, as the tile and cell tests do.
  const model = parseLayout(LINED);
  layout(model.root);
  const mapSpots = async () => {
    await key('0');
    await settle(300);
    const view = await page.evaluate(() => {
      const c = document.querySelector('#view');
      const r = c.getBoundingClientRect();
      return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
    });
    const { w, h } = model.root.box;
    const scale = Math.min((view.w - 48) / w, (view.h - 48) / h);
    const camX = w / 2 - view.w / 2 / scale;
    const camY = h / 2 - view.h / 2 / scale;
    // The middle of an element's box: for a rack, its frame halfway up,
    // clear of the nodes at its bottom and the switch at its top.
    return (path) => {
      const b = model.byKey.get(path).box;
      return { x: view.left + (b.x + b.w / 2 - camX) * scale, y: view.top + (b.y + b.h / 2 - camY) * scale };
    };
  };
  const clickAt = async (p, mods = []) => {
    for (const m of mods) await page.keyboard.down(m);
    await page.mouse.click(p.x, p.y);
    for (const m of mods) await page.keyboard.up(m);
    await settle(250);
  };
  const clickRow = async (name, nth = 0, modifiers = []) => {
    await treeRow(name, nth).click({ modifiers });
    await settle(200);
  };

  await openLayout(LINED);

  // Closed: a click selects as it always has, leaves the editor shut and
  // leaves its text, its selection and its scroll alone.
  ok(!(await editorOpen()), 'the editor starts closed');
  const untouched = await selection();
  await clickRow('R02');
  eq(await inspected(), 'R02', 'editor closed: a tree click selects the rack');
  ok(!(await editorOpen()), 'and does not open the editor');
  eq(await selection(), untouched, 'and leaves the editor as it was');
  let spot = await mapSpots();
  await clickAt(spot('D/H/A/R03'));
  eq(await inspected(), 'R03', 'editor closed: a map click selects the rack');
  ok(!(await editorOpen()), 'and does not open the editor either');
  eq(await selection(), untouched, 'or touch it');

  // Open: a tree click at every level selects that element's own line.
  await page.click('#btn-edit');
  await settle(300);
  // Wherever the editor was scrolled to, start at the top.
  await page.evaluate(() => { document.querySelector('#editor-text').scrollTop = 0; });
  const opened = await selection();
  ok(!inView({ ...opened, line: lineOf(RACK) }), `the rack's line starts out of view  (scrollTop ${opened.scrollTop})`);
  await clickRow('R02');
  const rack = await selects(RACK, 'a rack in the tree');
  ok(rack.scrollTop > opened.scrollTop, `the editor scrolled to it  (${opened.scrollTop} → ${rack.scrollTop})`);
  eq(await inspected(), 'R02', 'and the rack is selected, as before');
  await clickRow('D');
  await selects('dc D', 'the dc');
  eq(await inspected(), 'D', 'and the dc is selected');
  await clickRow('H');
  await selects('  room H', 'the room');
  await clickRow('A');
  await selects('    row A', 'the row');
  await clickRow('tor', 1);
  await selects('        node tor at=42 role=tor +switch', 'a node');
  // A ranged node: u07 in the third rack is made by the one line that makes
  // all eighty of them.
  await clickRow('u07', 2);
  await selects(NODES, 'u07, made by a range,');
  eq(await inspected(), 'u07', 'and u07 is selected');
  await clickRow('n1');
  await selects('        node n1 role=server', 'a node in the other row');

  // The map does the same. The editor now takes room from the canvas, so
  // the spots are worked out again.
  spot = await mapSpots();
  await clickAt(spot('D/H/A/R03'));
  await selects(RACK, 'a rack on the map');
  eq(await inspected(), 'R03', 'and the rack is selected');
  await clickAt(spot('D/H/A/R04/u07'));
  await selects(NODES, 'a ranged node on the map');
  eq(await inspected(), 'u07', 'and the node is selected');

  // Picks: Ctrl- and Shift-clicks pick as before, in the tree and on the
  // map, and select the clicked element's line too.
  await clickRow('R01', 0, ['Control']);
  eq(await picks(), ['1 R01'], 'Ctrl-click in the tree picks the rack');
  await selects(RACK, 'Ctrl-click in the tree');
  await clickAt(spot('D/H/A/R04/u07'), ['Shift']);
  eq(await picks(), ['1 R01', '2 u07'], 'Shift-click on the map adds the node');
  await selects(NODES, 'Shift-click on the map');
  await clickRow('n1', 0, ['Shift']);
  eq(await picks(), ['1 R01', '2 u07', '3 n1'], 'Shift-click in the tree adds another');
  await selects('        node n1 role=server', 'Shift-click in the tree');
  await clickAt(spot('D/H/A/R01'), ['Control']);
  eq(await picks(), ['1 u07', '2 n1'], 'Ctrl-click on the map takes a pick back out');
  await selects(RACK, 'Ctrl-click on the map');
  await page.click('#inspector .picks-head button');
  await settle(200);
  eq(await picks(), [], 'Clear forgets the picks');

  // A line added above the rack: once the re-parse has run, the rack's line
  // is the one after it.
  await page.evaluate(() => {
    const t = document.querySelector('#editor-text');
    t.value = t.value.replace('    row A\n', '    # one more line\n    row A\n');
    t.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle(500);
  lines.splice(lineOf('    row A') - 1, 0, '    # one more line');
  await clickRow('R02');
  const moved = await selects(RACK, 'after a line is added above it, the rack');
  eq(moved.line, lineOf('    # one more line') + 2, 'on its new line');

  // Typed, and clicked before the re-parse has run: the click parses what
  // was typed first, so it never selects a line counted in the old text.
  const quick = await page.evaluate(() => {
    const t = document.querySelector('#editor-text');
    t.value = t.value.replace('    row A\n', '    # and one more\n    row A\n');
    t.dispatchEvent(new Event('input', { bubbles: true }));
    const row = [...document.querySelectorAll('#tree .tree-row')]
      .find((r) => r.querySelector('.tree-name').textContent === 'R02');
    row.click();
    const { value: v, selectionStart: s, selectionEnd: e } = t;
    return { text: v.slice(s, e), line: v.slice(0, s).split('\n').length };
  });
  lines.splice(lineOf('    row A') - 1, 0, '    # and one more');
  eq(quick, { text: RACK, line: lineOf(RACK) }, 'a click within the re-parse delay selects the rack on its line in the new text');
  eq(await inspected(), 'R02', 'and the rack stays selected after that re-parse');
  await settle(400);
  await selects(RACK, 'once the delay is up, the rack');

  // Double-click in the tree still focuses: the view fits the element.
  await key('0');
  await settle(300);
  const zoomed = await zoom();
  await treeRow('u07').dblclick();
  await settle(300);
  ok(Number(await zoom()) > Number(zoomed) * 2, `a double-click in the tree still fits the view to it  (zoom ${zoomed} → ${await zoom()})`);
  await selects(NODES, 'a double-click in the tree');

  // Alt-click on the map still closes an element, and selects its line.
  spot = await mapSpots();
  const caretOpen = (name) => page.evaluate((n) => {
    const row = [...document.querySelectorAll('#tree .tree-row')].find((r) => r.querySelector('.tree-name').textContent === n);
    return row.querySelector('.caret').classList.contains('open');
  }, name);
  ok(await caretOpen('R03'), 'R03 starts open');
  await clickAt(spot('D/H/A/R03'), ['Alt']);
  ok(!(await caretOpen('R03')), 'Alt-click on the map still closes the rack');
  await selects(RACK, 'Alt-click on the map');
  // Closed, the rack draws smaller, so its caret opens it again.
  await treeRow('R03').locator('.caret').click();
  await settle(250);
  ok(await caretOpen('R03'), 'and its caret opens it again');

  // The next key replaces the selected line, as the owner chose; Ctrl+Z puts
  // it back, and after Escape the viewer's keys are the floor plan's again.
  const elements = () => page.evaluate(() => document.querySelector('#filter-count').textContent);
  const all = await elements();
  const before = await page.evaluate(() => document.querySelector('#editor-text').value);
  await clickAt(spot('D/H/A/R02'));
  await selects(RACK, 'a rack on the map, again');
  await page.keyboard.press('f');
  await settle(500);
  const typed = await page.evaluate(() => document.querySelector('#editor-text').value);
  eq(typed.split('\n')[lineOf(RACK) - 1], 'f', 'the next key typed replaces the rack line');
  ok(await elements() !== all, `and the racks are gone from the floor plan  (${all} → ${await elements()})`);
  await page.keyboard.press('Control+z');
  await settle(500);
  eq(await page.evaluate(() => document.querySelector('#editor-text').value), before, 'Ctrl+Z puts the line back');
  eq(await elements(), all, 'and the racks with it');
  for (let i = 0; i < 3 && (await selection()).focused; i++) await page.keyboard.press('Escape');
  ok(!(await selection()).focused, 'Escape takes the cursor out of the editor');
  await page.keyboard.press('f');
  await settle(300);
  eq(await page.evaluate(() => document.querySelector('#editor-text').value), before, 'and then f is the floor plan’s again');

  // A layout loaded while the editor has the cursor still shows in it: the
  // cursor a click gave the editor must not keep the old text there.
  await clickRow('R02');
  ok((await selection()).focused, 'a click gave the editor the cursor');
  await drop('other.dc', TINY);
  await settle(700);
  eq(await page.evaluate(() => document.querySelector('#editor-text').value), TINY, 'a layout dropped then shows in the editor');
  lines = TINY.split('\n');
  await clickRow('r2');
  await selects('    rack r[1..2] u=10', 'and a click on it selects its own line');
});

// DV-018, on a plan built from the data: it is ordinary generated text in
// the editor, so a click on a host selects the host's own line there too.
await test('a click selects its host’s line in a plan built from the data', async () => {
  await drop('live/room.tsv', WIDE);
  await settle(700);
  await buildPlan();
  await page.click('#btn-edit');
  await settle(300);
  const lines = (await page.evaluate(() => document.querySelector('#editor-text').value)).split('\n');
  const picked = async (name) => {
    await page.locator('#tree .tree-row', {
      has: page.locator('.tree-name', { hasText: new RegExp(`^${name}$`) }),
    }).click();
    await settle(200);
    return page.evaluate(() => {
      const t = document.querySelector('#editor-text');
      const { value: v, selectionStart: s, selectionEnd: e } = t;
      return { text: v.slice(s, e), line: v.slice(0, s).split('\n').length, focused: document.activeElement === t };
    });
  };
  const host = '        node u01 name=wr01r02u01 +generated';
  eq(await picked('wr01r02u01'), { text: host, line: lines.indexOf(host) + 1, focused: true },
     'a host in the tree selects its own line of the built plan');
  const rack = '      rack r01 u=8';
  eq(await picked('r01'), { text: rack, line: lines.indexOf(rack) + 1, focused: true }, 'and a rack its own');
});

// DV-036: wherever the cursor is in Edit layout, what its line makes is
// highlighted on the floor plan and in the Structure tree -- the other way
// round from DV-018, and apart from the selection and the picks. DV-018's
// layout, with a blank line, a net and a link rule at the end, which make
// nothing.
await test('the editor’s line is highlighted on the floor plan and in the tree', async () => {
  const { layout } = await import(join(root, 'js/layout.js'));
  let LIT = `${LINED}\n\nnet data gbps=25\nlink data role=server role=tor scope=rack`;
  let lines = LIT.split('\n');
  const lineOf = (t) => lines.indexOf(t) + 1;
  const ROW = '    row A';
  const RACK = '      rack R[01..04] u=42';
  const TOR = '        node tor at=42 role=tor +switch';
  const NODES = '        node u[01..20] role=server';
  const S1 = '      rack S1 u=42';
  const R = ['R01', 'R02', 'R03', 'R04'];
  // What is highlighted: the count on the status bar, how many boxes are
  // drawn for it, and the tree's rows -- its own, and closed ones holding it.
  const lit = () => page.evaluate(() => {
    const m = /([\d,]+) highlighted(?:, drawn as ([\d,]+)|(, none drawn))?/.exec(document.querySelector('#statusinfo').textContent);
    const num = (v) => Number(String(v).replace(/,/g, ''));
    const names = (sel) => [...document.querySelectorAll(`#tree ${sel}`)].map((r) => r.querySelector('.tree-name').textContent);
    return {
      n: m ? num(m[1]) : 0,
      drawn: !m ? 0 : m[2] ? num(m[2]) : m[3] ? 0 : num(m[1]),
      rows: names('.tree-row.lit'),
      closed: names('.tree-row.lit-in'),
    };
  });
  const cursor = () => page.evaluate(() => {
    const t = document.querySelector('#editor-text');
    return {
      line: t.value.slice(0, t.selectionStart).split('\n').length,
      start: t.selectionStart,
      end: t.selectionEnd,
      scrollTop: t.scrollTop,
      focused: document.activeElement === t,
    };
  });
  const inspected = () => page.evaluate(() => document.querySelector('#inspector h3')?.textContent || '');
  const picks = () => page.evaluate(() => [...document.querySelectorAll('#inspector .pick')].map((p) => p.textContent));
  const press = async (k) => { await page.keyboard.press(k); await settle(200); };
  // A real click on a line of the editor, scrolled into view first.
  const clickLine = async (n) => {
    const p = await page.evaluate((n) => {
      const t = document.querySelector('#editor-text');
      const style = getComputedStyle(t);
      const lh = parseFloat(style.lineHeight);
      t.scrollTop = Math.max(0, (n - 3) * lh);
      const r = t.getBoundingClientRect();
      return { x: r.left + 140, y: r.top + parseFloat(style.paddingTop) + (n - 1) * lh - t.scrollTop + lh / 2 };
    }, n);
    await page.mouse.click(p.x, p.y);
    await settle(200);
    eq((await cursor()).line, n, `the click is on line ${n}`);
  };
  // The cursor put at a column of a line: where Home and End would put it,
  // which on a Mac they do not.
  const caretTo = async (n, col = 0) => {
    await page.evaluate(([n, col]) => {
      const t = document.querySelector('#editor-text');
      const all = t.value.split('\n');
      const at = all.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0) + Math.min(col, all[n - 1].length);
      t.focus();
      t.setSelectionRange(at, at);
    }, [n, col]);
    await settle(200);
  };
  const treeRow = (name, nth = 0) => page.locator('#tree .tree-row', {
    has: page.locator('.tree-name', { hasText: new RegExp(`^${name}$`) }),
  }).nth(nth);
  // Whether any highlighted row is in view in the tree's panel.
  const rowInView = () => page.evaluate(() => {
    const rows = [...document.querySelectorAll('#tree .tree-row.lit, #tree .tree-row.lit-in')];
    let box = document.querySelector('#tree').parentElement;
    while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    const v = box.getBoundingClientRect();
    return rows.some((row) => { const r = row.getBoundingClientRect(); return r.bottom > v.top && r.top < v.bottom; });
  });
  // The map: where the page draws an element after its own fit, from the
  // viewer's own modules, and the colour there.
  const spots = async () => {
    const model = parseLayout(LIT);
    layout(model.root);
    await key('0');
    await settle(300);
    const view = await page.evaluate(() => {
      const c = document.querySelector('#view');
      const r = c.getBoundingClientRect();
      return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
    });
    const { w, h } = model.root.box;
    const scale = Math.min((view.w - 48) / w, (view.h - 48) / h);
    const camX = w / 2 - view.w / 2 / scale;
    const camY = h / 2 - view.h / 2 / scale;
    return {
      view,
      box: (path) => model.byKey.get(path).box,
      at: (path) => {
        const b = model.byKey.get(path).box;
        return { x: view.left + (b.x + b.w / 2 - camX) * scale, y: view.top + (b.y + b.h / 2 - camY) * scale };
      },
    };
  };
  const pixel = (p) => page.evaluate(([x, y]) => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const k = c.width / r.width;
    return [...c.getContext('2d').getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data].slice(0, 3);
  }, [p.x, p.y]);

  await openLayout(LIT);
  eq((await lit()).n, 0, 'the editor closed: nothing is highlighted');

  // A click in the rack line: its four racks, in the tree and on the map.
  await page.click('#btn-edit');
  await settle(200);
  let map = await spots();
  await clickLine(lineOf('    # filler 60: enough lines that the editor has to scroll'));
  eq(await lit(), { n: 0, drawn: 0, rows: [], closed: [] }, 'a comment line: nothing');
  const plain = await pixel(map.at('D/H/A/R02'));
  await clickLine(lineOf(ROW));
  eq(await lit(), { n: 1, drawn: 1, rows: ['A'], closed: [] }, 'the row line: the row');
  await clickLine(lineOf(RACK));
  eq(await lit(), { n: 4, drawn: 4, rows: R, closed: [] }, 'a click in the rack line: the four racks, in the tree and on the floor plan');
  ok(await rowInView(), 'and the tree shows them');
  const shown = await pixel(map.at('D/H/A/R02'));
  ok(shown[1] - plain[1] > 15 && shown[2] - plain[2] > 15, `the rack takes the highlight's wash on the map  (${plain} → ${shown})`);
  eq(await inspected(), '', 'nothing is selected by it');

  // The arrow keys move it, line by line; along the same line, nothing.
  await press('ArrowUp');
  eq((await lit()).rows, ['A'], 'ArrowUp: the row again');
  await press('ArrowDown');
  eq((await lit()).rows, R, 'ArrowDown: the racks');
  await press('ArrowDown');
  eq(await lit(), { n: 4, drawn: 4, rows: ['tor', 'tor', 'tor', 'tor'], closed: [] }, 'ArrowDown: the four tors');
  await press('ArrowDown');
  let now = await lit();
  eq([now.n, now.drawn, now.rows.length], [80, 80, 80], 'ArrowDown: the eighty nodes u[01..20] makes in the four racks');
  await page.evaluate(() => { document.querySelectorAll('#tree .tree-row')[0].dataset.mark = 'kept'; });
  const before = await cursor();
  await press('ArrowRight');
  await press('ArrowRight');
  ok(await page.evaluate(() => document.querySelectorAll('#tree .tree-row')[0].dataset.mark === 'kept'),
     'along the same line the tree is not drawn again');
  const after = await cursor();
  eq([after.start, after.end, after.focused], [before.start + 2, before.end + 2, true], 'and the cursor is where the keys put it, in the editor');
  await settle(300);
  eq(await cursor(), after, 'the tree and the map redrawing leave the cursor and the editor\'s scroll alone');

  // A closed rack: its row carries the mark, and the map draws the rack.
  await treeRow('R01').locator('.caret').click();
  await settle(200);
  now = await lit();
  eq([now.n, now.drawn, now.rows.length, now.closed], [80, 61, 60, ['R01']],
     'R01 closed: its twenty drawn as the rack, its row marked as holding them');
  eq((await cursor()).line, lineOf(NODES), 'the editor\'s line is kept when it loses the cursor');
  await treeRow('R01').locator('.caret').click();
  await settle(200);
  eq((await lit()).drawn, 80, 'opened again: each node drawn');

  // Lines that make nothing clear it: a comment, a blank line, a net, a link.
  for (const [line, what] of [['    # filler 7: enough lines that the editor has to scroll', 'a comment'],
    ['', 'a blank line'], ['net data gbps=25', 'a net line'], ['link data role=server role=tor scope=rack', 'a link rule']]) {
    await clickLine(lineOf(line));
    eq(await lit(), { n: 0, drawn: 0, rows: [], closed: [] }, `${what} clears it`);
  }
  // A selection over several lines: what each of them makes.
  await page.evaluate(([a, b]) => {
    const t = document.querySelector('#editor-text');
    const at = (n) => t.value.split('\n').slice(0, n - 1).join('\n').length + 1;
    t.focus();
    t.setSelectionRange(at(a) + 2, at(b) + 3);
  }, [lineOf(RACK), lineOf(TOR)]);
  await settle(200);
  now = await lit();
  eq([now.n, now.rows.filter((r) => r !== 'tor')], [8, R], 'from the rack line into the tor line: the racks and the tors');

  // DV-018 still: a click selects its element's line, and the clicked one
  // stays selected -- u07 is not swapped for u01 -- and nothing loops.
  await treeRow('u07', 2).click();
  await settle(200);
  eq(await inspected(), 'u07', 'a click on u07 in the tree selects u07');
  eq([(await cursor()).line, (await lit()).n], [lineOf(NODES), 80], 'its line in the editor, and the line\'s eighty lit');
  const steady = [await cursor(), await inspected(), await lit()];
  // Real time, not settle(200): the point is that nothing goes on happening
  // after the click, which only time passing can show.
  await page.waitForTimeout(500);
  eq([await cursor(), await inspected(), await lit()], steady, 'half a second later, all as it was: nothing set anything else off');
  map = await spots();
  await page.mouse.click(map.at('D/H/A/R03').x, map.at('D/H/A/R03').y);
  await settle(200);
  eq([await inspected(), (await cursor()).line, (await lit()).rows], ['R03', lineOf(RACK), R], 'a click on R03 on the map: R03 selected, its line lit');

  // The selection and the picks are the viewer's own: moving the cursor
  // leaves them, and after Escape, f fits the selection, not the highlight.
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('#tree .tree-row')].find((r) => r.querySelector('.tree-name').textContent === 'R01');
    row.dispatchEvent(new MouseEvent('click', { shiftKey: true, bubbles: true }));
  });
  await settle(200);
  eq([await inspected(), await picks()], ['R01', ['1 R01']], 'a Shift-click picks R01');
  await clickLine(lineOf(NODES));
  eq([await inspected(), await picks(), (await lit()).n], ['R01', ['1 R01'], 80], 'the cursor moved to the nodes: R01 still selected and picked');
  await press('Escape');
  ok(!(await cursor()).focused, 'Escape gives the keys back to the floor plan');
  eq((await lit()).n, 80, 'and leaves the highlight');
  await page.keyboard.press('f');
  await settle(300);
  const b = map.box('D/H/A/R01');
  const want = Math.min(60, Math.max(0.002, Math.min((map.view.w - 48) / b.w, (map.view.h - 48) / b.h)));
  eq(await zoom(), want.toFixed(2), 'f fits the selected rack');
  await page.evaluate(() => document.querySelector('#inspector .picks-head button')?.click());
  await settle(200);

  // Typing: until the re-parse the highlight stays on what it was, never on
  // what the line number would be in the old text; after it, it is the
  // cursor's line in the new text.
  await caretTo(lineOf(RACK));
  await page.keyboard.insertText('    # one more line\n');
  await press('ArrowDown');
  eq(await lit(), { n: 4, drawn: 4, rows: R, closed: [] }, 'typed, before the re-parse: still the racks, not the line below in the old text');
  await settle(500);
  LIT = await page.evaluate(() => document.querySelector('#editor-text').value);
  lines = LIT.split('\n');
  eq((await cursor()).line, lineOf(TOR), 'the cursor is on the tor line of the new text');
  eq((await lit()).rows, ['tor', 'tor', 'tor', 'tor'], 'after the re-parse: the tors, the cursor\'s line now');
  await caretTo(lineOf(S1), 99);
  await page.keyboard.insertText('\n      rack Z u=42');
  await settle(600);
  eq(await lit(), { n: 1, drawn: 1, rows: ['Z'], closed: [] }, 'a rack line typed: once parsed, the new rack');

  // Completions take the arrow keys while they are open, and the cursor
  // stays where it is; Tab still indents. A click in the editor closes any
  // completion the typing above opened.
  lines = (await page.evaluate(() => document.querySelector('#editor-text').value)).split('\n');
  await clickLine(lineOf('      rack Z u=42'));
  await caretTo(lineOf('      rack Z u=42'), 99);
  await page.keyboard.insertText('\n');
  await page.keyboard.type('        no');
  await settle(200);
  ok(await page.evaluate(() => !document.querySelector('.suggest').hidden), 'typing opens the completions');
  const typing = await cursor();
  await press('ArrowDown');
  await press('ArrowUp');
  eq((await cursor()).start, typing.start, 'their arrow keys do not move the cursor');
  await press('Enter');
  ok((await page.evaluate(() => document.querySelector('#editor-text').value)).includes('\n        node'), 'Enter takes the completion');
  await clickLine(lineOf(S1));        // a click closes the completions
  await caretTo(lineOf(S1));
  const indented = await page.evaluate(() => document.querySelector('#editor-text').value);
  await press('Tab');
  ok((await page.evaluate(() => document.querySelector('#editor-text').value)) !== indented && (await cursor()).focused,
     'Tab indents, and the editor keeps the cursor');

  // The filter hides what a line makes: nothing is drawn for it, and
  // nothing is thrown.
  await page.fill('#filter', 'n1');
  await viewMenu(true);
  await page.check('#opt-hide');
  await viewMenu(false);
  await settle(400);
  await clickLine(lineOf(NODES));
  now = await lit();
  eq([now.n, now.drawn, now.rows], [80, 0, []], 'hidden by the filter: lit, none drawn, no rows');
  await viewMenu(true);
  await page.uncheck('#opt-hide');
  await viewMenu(false);
  await page.fill('#filter', '');
  await settle(400);
  eq((await lit()).drawn, 80, 'the filter cleared: drawn again');

  // Closing the editor clears it; opening it again lights the line the
  // cursor was left on.
  await page.click('#editor-close');
  await settle(200);
  eq(await lit(), { n: 0, drawn: 0, rows: [], closed: [] }, 'the editor closed: nothing highlighted');
  await page.click('#btn-edit');
  await settle(200);
  eq((await lit()).n, 80, 'opened again: the nodes, where the cursor was');
});

// DV-036 in the plan view: a device in a rack seen from above is drawn as
// the rack; a cable tray, drawn only from above, is drawn as its band.
await test('the editor’s line is highlighted in the plan view', async () => {
  const TILES = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
  const lines = TILES.split('\n');
  const lineOf = (t) => lines.indexOf(t) + 1;
  const status = async () => {
    const text = await page.evaluate(() => document.querySelector('#statusinfo').textContent);
    const m = /([\d,]+) highlighted(?:, drawn as ([\d,]+)|(, none drawn))?/.exec(text);
    if (!m) return [0, 0];
    return [Number(m[1]), m[2] ? Number(m[2]) : m[3] ? 0 : Number(m[1])];
  };
  const toLine = async (n) => {
    await page.evaluate((n) => {
      const t = document.querySelector('#editor-text');
      const at = t.value.split('\n').slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0);
      t.focus();
      t.setSelectionRange(at, at);
    }, n);
    await settle(200);
  };
  await openLayout(TILES);
  await page.click('#btn-edit');
  await settle(200);
  const servers = lineOf('        node s[01..04] role=server name={rack}-{id}');
  const tray = lineOf('    tray PT1 name="Data tray" perimeter=1 width=300mm');
  await toLine(servers);
  eq(await status(), [4, 4], 'from the front, the four servers the line makes, each drawn');
  await toLine(tray);
  eq(await status(), [1, 0], 'from the front a tray is not drawn, so neither is its highlight');
  await key('p');
  await settle(400);
  eq(await status(), [1, 1], 'from above, the tray\'s band');
  await toLine(servers);
  eq(await status(), [4, 1], 'from above, the rack seen from above stands for its four servers');
});

// DV-036 at the size of mega.dc: line 33 makes 204,800 of its 517,967
// elements, in 5,120 racks that start out closed. The highlight is worked
// out once, and a frame costs what it did without it.
await test('the editor’s line on mega.dc: 204,800 servers, no pause', async () => {
  await page.waitForFunction(() => /517,967 elements/.test(document.querySelector('#statusinfo').textContent), null, { timeout: 120000 });
  await page.click('#btn-edit');
  await settle(300);
  const frames = () => page.evaluate(async () => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
      c.dispatchEvent(new WheelEvent('wheel', { deltaY: i % 2 ? 60 : -60, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true }));
      await new Promise(requestAnimationFrame);
    }
    return (performance.now() - t0) / 20;
  });
  const plain = await frames();
  const took = await page.evaluate(() => new Promise((resolve) => {
    const t = document.querySelector('#editor-text');
    const at = t.value.split('\n').slice(0, 32).join('\n').length + 1;
    const t0 = performance.now();
    t.focus();
    t.setSelectionRange(at, at);
    const poll = () => {
      if (/204,800 highlighted/.test(document.querySelector('#statusinfo').textContent)) resolve(performance.now() - t0);
      else if (performance.now() - t0 > 10000) resolve(Infinity);
      else requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  }));
  ok(took < 1500, `line 33's highlight shows in ${took.toFixed(0)} ms (ceiling 1.5 s)`);
  ok((await page.evaluate(() => document.querySelector('#statusinfo').textContent)).includes('204,800 highlighted, drawn as 5,120'),
     'its 204,800 servers drawn as their 5,120 racks');
  const lit = await frames();
  ok(lit < plain * 2 + 8, `a frame with it on takes ${lit.toFixed(1)} ms, against ${plain.toFixed(1)} ms without`);
}, { url: '?layout=examples/mega.dc' });

// module tests can prove the two source files agree; only this can prove the
// number reaches the screen.
await test('the About box shows the version', async () => {
  await openLayout();
  const shown = await page.evaluate(() => {
    const el = document.querySelector('#version');
    return el ? el.textContent.trim() : null;
  });
  eq(shown, VERSION, 'About prints the version from js/version.js');
  ok(await page.evaluate(() => {
    const el = document.querySelector('#version');
    return el && el.getBoundingClientRect().width > 0;
  }), 'and it is actually laid out, not an empty span');
  // The copyright and licence notice lives in the About box; the status bar
  // under the floor plan is for the view, and no longer repeats it.
  const notice = await page.evaluate(() => ({
    about: document.querySelector('.about').innerText,
    status: document.querySelector('#statusbar').innerText,
  }));
  ok(/Copyright © 2026 Martin J\. Gallagher/.test(notice.about) && /GPL-3\.0-or-later/.test(notice.about)
     && /NO WARRANTY/.test(notice.about), 'About carries the copyright, the licence and the warranty disclaimer');
  ok(!/©|GPL|warranty/i.test(notice.status), 'and the status bar does not');
});

// DV-014: a 2.5 MB floor plan wired one link line per cable, its ends named
// any way but an exact path=, took minutes to open through the file picker:
// each line tested its two selectors against every element on the floor.
// Looked up, it opens in a second or two. The ceiling is far above that, for
// CI, and far below what it took.
await test('a floor wired one line per cable opens in seconds', async () => {
  const text = wiredLayout({ lines: 46000, form: 'mixed' });
  ok(text.length > 2400000, `the file is the size of the owner's (${text.length} bytes)`);
  const t0 = Date.now();
  await page.setInputFiles('#filepicker', { name: 'wired.dc', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await page.waitForFunction(() => document.title.startsWith('hall'), null, { timeout: 60000 });
  const ms = Date.now() - t0;
  ok(ms < 20000, `opened and drawn through the file picker in ${ms}ms (ceiling 20 s; minutes before DV-014)`);
  const status = () => page.evaluate(() => document.querySelector('#statusinfo').textContent);
  ok(/^12,611 elements/.test(await status()), `every element is on the floor plan  (${(await status()).slice(0, 60)})`);
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'with no warning, and the report stays shut');
  // Past 20,000 cables a net starts unticked; ticked, every cable is drawn,
  // the lines that join one pair twice as one thicker cable.
  const pairs = new Set(parseLayout(text).links.map((l) => `${l.a.key} ${l.b.key}`)).size;
  await page.locator('#nets input[type=checkbox]').first().check();
  await settle(300);
  ok((await status()).includes(` · ${pairs.toLocaleString()} links · `),
     `ticking the net draws every one of the ${pairs.toLocaleString()} pairs the 46,000 lines join  (${(await status()).slice(0, 80)})`);
  await wheelIn(3);
  await settle(300);
  ok(Number(await zoom()) > 0.3, `and the floor still zooms (${await zoom()}×)`);
});

// A wildcard on every line cannot be looked up, so such a file is still slow
// to wire: 15,000 of them test each of some 9,000 different ends against all
// 12,611 elements, several seconds. The report then says why, and what to
// write instead -- the page cannot say anything while it is busy, so it says
// it after.
await test('a slow wiring says why', async () => {
  const text = wiredLayout({ lines: 15000, form: 'name' }).replace(/^(link data name=\S+) (name=\S+)$/gm, '$1* $2*');
  await page.setInputFiles('#filepicker', { name: 'globbed.dc', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await page.waitForFunction(() => document.title.startsWith('hall'), null, { timeout: 120000 });
  if (await page.evaluate(() => document.querySelector('#notices').hidden)) await page.click('#notices-btn');
  const report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(/globbed\.dc: wiring the cables took [\d.]+ s, testing [\d,]+ link ends against every one of the 12,611 elements/.test(report),
     `the report says the wiring was slow, and why  (${report.slice(0, 200).replace(/\n/g, ' | ')})`);
  ok(/path=, name=, id=/.test(report), 'and what to write to make it quick');
});

// spread=yes (DV-019): a room whose rows have six and three racks draws the
// short row as wide as the long one, its three racks from edge to edge.
// Where each rack is drawn is worked out with the viewer's own modules and
// the page's own fit, then clicked: the page must pick the last rack of the
// short row where it now stands, and find only the row where it stood.
await test('spread=yes draws a short row as wide as the room', async () => {
  const { layout } = await import(join(root, 'js/layout.js'));
  const text = ['dc D', '  room R spread=yes', '    row A', '      rack a[1..6] u=8',
    '    row B', '      rack b[1..3] u=8'].join('\n');
  await openLayout(text);
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'it loads with no warning');
  const model = parseLayout(text);
  layout(model.root);
  const plain = parseLayout(text.replace(' spread=yes', ''));
  layout(plain.root);
  await key('0');
  await settle(300);
  const view = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
  });
  const { w, h } = model.root.box;
  const scale = Math.min((view.w - 48) / w, (view.h - 48) / h);
  const camX = w / 2 - view.w / 2 / scale;
  const camY = h / 2 - view.h / 2 / scale;
  const toScreen = (x, y) => ({ x: view.left + (x - camX) * scale, y: view.top + (y - camY) * scale });
  const middle = (b) => toScreen(b.x + b.w / 2, b.y + b.h / 2);
  const selectedAt = async (p) => {
    await page.mouse.click(p.x, p.y);
    await settle(250);
    return (/^(\S+)/.exec((await page.evaluate(() => document.querySelector('#inspector').innerText)).trim()) || [])[1];
  };
  const [a6, b3] = ['D/R/A/a6', 'D/R/B/b3'].map((k) => model.byKey.get(k).box);
  ok(Math.abs((b3.x + b3.w) - (a6.x + a6.w)) < 1e-9, 'worked out with the modules: b3 ends where a6 does');
  eq(await selectedAt(middle(b3)), 'b3', 'clicked where the spread row puts it, the page picks rack b3');
  eq(await selectedAt(middle(plain.byKey.get('D/R/B/b3').box)), 'B', 'and where b3 stood without spread, there is only row B');
  eq(await selectedAt(middle(a6)), 'a6', 'the long row is where it was');
});

// front_grid= (DV-040): the tile example with each rack's grid= written as
// front_grid=, its other name, draws every rack at its tile, as grid= does.
// Where the page puts each rack is worked out with the viewer's own modules
// and the page's own fit, then clicked: the page must pick the rack there.
await test('a hall written with front_grid= stands its racks at their tiles', async () => {
  const { layout } = await import(join(root, 'js/layout.js'));
  const original = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
  const text = original.replace(/\bgrid=/g, 'front_grid=');
  ok(/front_grid=R154\b/.test(text) && !/^\s*rack\b.*(^|[^_])grid=/m.test(text), 'every rack in the example is written with front_grid=');
  await openLayout(text);
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'it loads with no warning');
  const model = parseLayout(text);
  layout(model.root);
  const split = parseLayout(original);
  layout(split.root);
  eq(model.all.map((el) => el.box), split.all.map((el) => el.box), 'worked out with the modules, it draws exactly as grid= does');
  await key('0');
  await settle(300);
  const view = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
  });
  const { w, h } = model.root.box;
  const scale = Math.min((view.w - 48) / w, (view.h - 48) / h);
  const camX = w / 2 - view.w / 2 / scale;
  const camY = h / 2 - view.h / 2 / scale;
  const toScreen = (x, y) => ({ x: view.left + (x - camX) * scale, y: view.top + (y - camY) * scale });
  const rackSpot = (id) => { const b = model.all.find((el) => el.id === id).box; return toScreen(b.x + b.w / 2, b.y + b.h / 2); };
  const selectedAt = async (p) => {
    await page.mouse.click(p.x, p.y);
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector').innerText);
  };
  const r154 = await selectedAt(rackSpot('AI_HC_42_R154_73'));
  eq((/^(\S+)/.exec(r154.trim()) || [])[1], 'AI_HC_42_R154_73', 'clicked where tile R154 is, the page picks the rack with front_grid=R154');
  ok(/front_grid\s+R154\b/.test(r154), `and the inspector shows its front_grid value  (${r154.slice(0, 160).replace(/\n/g, ' | ')})`);
  eq((/^(\S+)/.exec((await selectedAt(rackSpot('AI_HC_42_P150_56'))).trim()) || [])[1], 'AI_HC_42_P150_56', 'and the rack on P150 at its tile');
});

// The plan view (DV-021): the Plan view button, P and ?view=plan draw a
// layout=tiles room from above, each rack the square of its tile. Where the
// page puts each rack is worked out with the viewer's own modules, then
// clicked; a double-click on a rack goes back to the front, fitted to it.
const planGeometry = async (asPlan, { tiles = true } = {}) => {
  const { parseLayout: parse } = await import(join(root, 'js/parse.js'));
  const { layout } = await import(join(root, 'js/layout.js'));
  const model = parse(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  layout(model.root, undefined, { plan: asPlan, tiles });
  const view = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
  });
  const fitOn = (b) => {
    const scale = Math.min((view.w - 48) / b.w, (view.h - 48) / b.h);
    const camX = b.x + b.w / 2 - view.w / 2 / scale;
    const camY = b.y + b.h / 2 - view.h / 2 / scale;
    return (x, y) => ({ x: view.left + (x - camX) * scale, y: view.top + (y - camY) * scale });
  };
  const boxOf = (id) => model.all.find((el) => el.id === id).box;
  return { model, view, fitOn, boxOf, toScreen: fitOn(model.root.box) };
};
// Whether it is there at all, too (DV-028): `hidden` is what the page set,
// `shown` what Playwright sees -- so a style that brought a hidden button
// back, or a button off the screen, still fails.
// Drawn as the two halves of a switch, Front and Plan (DV-044), it is still
// one button to a screen reader, named for what it does: its name is what
// its text was.
const planButton = async () => ({
  ...await page.evaluate(() => {
    const b = document.querySelector('#btn-plan');
    return { text: b.getAttribute('aria-label'), disabled: b.disabled, pressed: b.getAttribute('aria-pressed'), hidden: b.hidden };
  }),
  shown: await page.locator('#btn-plan').isVisible(),
});
// Pressed, as a reader with a mouse would: on the half for the other view.
const pressPlan = async () => {
  const plan = await page.evaluate(() => document.querySelector('#btn-plan').getAttribute('aria-pressed') === 'true');
  await page.locator(`#btn-plan [data-view="${plan ? 'front' : 'plan'}"]`).click();
};
/** Where a real Tab goes from the control with this id. */
const tabFrom = async (id) => {
  await page.focus(`#${id}`);
  await page.keyboard.press('Tab');
  return page.evaluate(() => document.activeElement && document.activeElement.id);
};
const inspected = async (p) => {
  await page.mouse.click(p.x, p.y);
  await settle(250);
  const text = await page.evaluate(() => document.querySelector('#inspector').innerText);
  return (/^(\S+)/.exec(text.trim()) || [])[1];
};
const drawnCount = () => page.evaluate(() => Number((/(\d+) drawn/.exec(document.querySelector('#statusinfo').textContent) || [])[1]));

await test('a tile room from above: the plan view', async () => {
  eq(await planButton(), { text: 'Plan view', disabled: false, pressed: 'false', hidden: false, shown: true }, 'a layout with a tile room offers the plan view');
  await key('0');
  await settle(300);
  const frontDrawn = await drawnCount();
  await pressPlan();
  await settle(300);
  eq(await planButton(), { text: 'Front view', disabled: false, pressed: 'true', hidden: false, shown: true }, 'pressed, it offers the front view back');
  await key('0');
  await settle(300);
  const g = await planGeometry(true);
  const spot = (id) => { const b = g.boxOf(id); return g.toScreen(b.x + b.w / 2, b.y + b.h / 2); };
  eq(await inspected(spot('AI_HC_42_R154_73')), 'AI_HC_42_R154_73', 'the rack on R154 is picked on its square');
  eq(await inspected(spot('AI_HC_42_T150_75')), 'AI_HC_42_T150_75', 'and the rack on T150 on its');
  const r154 = g.boxOf('AI_HC_42_R154_73');
  const pitch = g.boxOf('AI_HC_42_P151_57').x - g.boxOf('AI_HC_42_P150_56').x;
  eq(pitch, g.boxOf('AI_HC_42_Q150_62').y - g.boxOf('AI_HC_42_P150_56').y, 'the tiles are square: as far across as down');
  eq(await inspected(g.toScreen(r154.x + pitch + r154.w / 2, r154.y + r154.h / 2)), 'R', 'the empty tile R155 holds no rack: the row is what is there');
  const planDrawn = await drawnCount();
  ok(planDrawn < frontDrawn / 2, `the devices in the racks are not drawn from above  (${planDrawn} drawn, from the front ${frontDrawn})`);

  // P switches back, keeping the selected rack where it is on the screen.
  const before = spot('AI_HC_42_R154_73');
  await inspected(before);
  await key('p');
  await settle(300);
  eq((await planButton()).text, 'Plan view', 'P goes back to the front view');
  ok((await inspected(before) || '').startsWith('AI_HC_42_R154_73'), 'and rack R154, selected, is still under the pointer');
  await key('p');
  await settle(300);
  eq((await planButton()).text, 'Front view', 'and P turns it from above again');
  ok((await inspected(before) || '') === 'AI_HC_42_R154_73', 'with R154 still where it was on the screen');

  // A double-click on a rack from above shows it from the front, fitted.
  await key('0');
  await settle(300);
  const t = spot('AI_HC_42_T150_75');
  await page.mouse.dblclick(t.x, t.y);
  await settle(400);
  eq((await planButton()).text, 'Plan view', 'a double-click on a rack goes to the front view');
  const front = await planGeometry(false);
  const tb = front.boxOf('AI_HC_42_T150_75');
  const onRack = front.fitOn(tb);
  const inRack = await inspected(onRack(tb.x + tb.w / 2, tb.y + 3));
  eq(inRack, 'AI_HC_42_T150_75', 'fitted to that rack: its band fills the top of the canvas');
  const tor = front.model.all.find((el) => el.id === 'tor' && el.parent.id === 'AI_HC_42_T150_75').box;
  eq(await inspected(onRack(tor.x + tor.w / 2, tor.y + tor.h / 2)), 'tor', 'with its ToR drawn in its slot');
}, { url: '?layout=examples/tiles.dc' });

await test('?view=plan opens from above; no tile room, no Plan view button', async () => {
  eq(await planButton(), { text: 'Front view', disabled: false, pressed: 'true', hidden: false, shown: true }, '?view=plan opens the plan view');
  await key('0');
  await settle(300);
  const g = await planGeometry(true);
  const b = g.boxOf('AI_HC_42_R157_68');
  eq(await inspected(g.toScreen(b.x + b.w / 2, b.y + b.h / 2)), 'AI_HC_42_R157_68', 'with the racks on their squares');
  await open(`?layout=examples/small.dc`);
  eq(await planButton(), { text: 'Plan view', disabled: false, pressed: 'false', hidden: true, shown: false },
     'a layout with no tile room has no Plan view button: not greyed out, not there');
  eq(await tabFrom('filter'), 'btn-fit', 'Tab passes it by, from the filter to Fit');
  ok(!(await page.getByRole('button', { name: /^(Plan|Front) view$/ }).count()), 'and a screen reader is not told of it');
  await key('p');
  await settle(200);
  eq(await planButton(), { text: 'Plan view', disabled: false, pressed: 'false', hidden: true, shown: false }, 'and P does nothing there');
  await drop('tiles.dc', readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  await settle(500);
  eq(await planButton(), { text: 'Plan view', disabled: false, pressed: 'false', hidden: false, shown: true }, 'a tile room dropped on it brings the button back');
  eq(await tabFrom('filter'), 'btn-plan', 'and Tab reaches it again, after the filter');
  eq(await tabFrom('btn-plan'), 'btn-fit', 'and then Fit');
  await open(`?layout=examples/tiles.dc&view=sideways`);
  const report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(/\?view=sideways: not a view/.test(report), `a ?view= that is not a view is reported  (${report.slice(0, 120).replace(/\n/g, ' | ')})`);
  eq((await planButton()).text, 'Plan view', 'and the front view is drawn');
}, { url: '?layout=examples/tiles.dc&view=plan' });

// No tile room, no Plan view button (DV-028): the button is only there while
// the layout has a layout=tiles room, and it follows every way the layout
// changes -- a file loaded, a plan built from data, Restart, and the editor
// re-parsing as layout=tiles is typed and deleted.
const PLAN_OFF = { text: 'Plan view', disabled: false, pressed: 'false', hidden: true, shown: false };
const PLAN_ON = { text: 'Plan view', disabled: false, pressed: 'false', hidden: false, shown: true };

await test('the Plan view button follows the layout: loads, a built plan, Restart', async () => {
  eq(await planButton(), PLAN_OFF, 'the empty viewer has no Plan view button');
  await drop('tiles.dc', readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  await settle(500);
  eq(await planButton(), PLAN_ON, 'a layout with a tile room, dropped, brings it');
  await page.focus('#btn-plan');
  await drop('small.dc', LAYOUT);
  await settle(500);
  eq(await planButton(), PLAN_OFF, 'and one without, dropped after it, takes it away again');
  ok(await page.evaluate(() => document.activeElement === document.body),
     'with the focus it held given back to the page, not left on a hidden button');
  await drop('tiles.dc', readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  await settle(500);
  eq(await planButton(), PLAN_ON, 'back with the tile room');

  // A plan built from the names in the data has no tile room.
  await drop('live/room.tsv', WIDE);
  await settle(700);
  await buildPlan({ confirm: true });
  const counts = await page.evaluate(() => document.querySelector('#filter-count').textContent);
  ok(counts !== '0 elements' && await page.evaluate(() => [...document.querySelectorAll('#tree .tree-name')].some((e) => e.textContent.trim() === 'wr01')),
     `a floor plan built from the data replaces the tile room  (${counts})`);
  eq(await planButton(), PLAN_OFF, 'and has no Plan view button');

  // Restart empties the viewer, the tile room with it.
  await drop('tiles.dc', readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  await settle(500);
  eq(await planButton(), PLAN_ON, 'a tile room loaded over the built plan brings it back');
  page.once('dialog', (d) => d.accept());
  await page.locator('#btn-restart').click();
  await settle(400);
  eq(await page.evaluate(() => document.querySelector('#filter-count').textContent), '0 elements', 'Restart empties the viewer');
  eq(await planButton(), PLAN_OFF, 'and the Plan view button goes with the tile room');
});

await test('the Plan view button follows Edit layout as layout=tiles is typed and deleted', async () => {
  const room = ['dc D', '  room H1', '    rack a grid=A1', '    rack b grid=A2', ''].join('\n');
  await page.click('#btn-edit');
  const type = async (text) => {
    await page.focus('#editor-text');    // as a person typing would have it
    await page.evaluate((t) => {
      const ta = document.querySelector('#editor-text');
      ta.value = t;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }, text);
    await settle(500);      // the editor re-parse is debounced at 250ms
  };
  await type(room);
  eq(await planButton(), PLAN_OFF, 'a room without layout=tiles: no Plan view button');
  await type(room.replace('room H1', 'room H1 layout=tiles'));
  eq(await planButton(), PLAN_ON, 'layout=tiles typed on its line: the button is there');
  await pressPlan();
  await settle(300);
  eq((await planButton()).text, 'Front view', 'and it works: the room from above');
  await type(room);
  eq((await planButton()).hidden, true, 'layout=tiles deleted again: the button goes');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'editor-text'),
     'with the editor still holding the cursor, so typing goes on');
  await type(room.replace('room H1', 'room H1 layout=tiles'));
  eq((await planButton()).shown, true, 'and comes back with it');
  await page.click('#btn-edit');
});

// The tiles switch (DV-039, DV-048): a choice in the View menu (DV-044) of
// which rooms are drawn on their tiles -- as the file says, every room, or
// off -- there for any layout, and not in the empty viewer. Off, every tile
// room is drawn in rows, as the same file with layout=tiles taken out would
// be -- R156 right beside R154, no row letters, tile numbers or aisles -- and
// Plan view goes, with nothing to draw. As the file says again, the tiles
// come back. Where the page puts each rack, either way, is worked out with
// the viewer's own modules (planGeometry), then clicked. `shown` is whether
// it is there to be seen once the menu is opened, and the menu is closed
// again after; `pack` is the pack switch under it, there while a room is
// drawn on its tiles.
const tilesSwitch = async () => {
  await viewMenu(true);
  const got = {
    ...await page.evaluate(() => ({
      value: document.querySelector('#opt-tiles').value,
      hidden: document.querySelector('#opt-tiles-wrap').hidden,
    })),
    shown: await page.locator('#opt-tiles').isVisible(),
  };
  await viewMenu(false);
  return got;
};
const packSwitch = async () => {
  await viewMenu(true);
  const got = {
    checked: await page.evaluate(() => document.querySelector('#opt-pack').checked),
    shown: await page.locator('#opt-pack').isVisible(),
  };
  await viewMenu(false);
  return got;
};
const setTiles = async (mode) => {
  await viewMenu(true);
  await page.locator('#opt-tiles').selectOption(mode);
  await viewMenu(false);
};
const setPack = async (on) => {
  await viewMenu(true);
  if (on) await page.locator('#opt-pack').check();
  else await page.locator('#opt-pack').uncheck();
  await viewMenu(false);
};
const TILES_ON = { value: 'file', hidden: false, shown: true };
const TILES_GONE = { value: 'file', hidden: true, shown: false };
const PACK_OFF = { checked: false, shown: true };
const PACK_GONE = { checked: false, shown: false };
// Every text the page writes as it draws the floor again, fitted to it --
// and then, given a screen point `at`, zoomed in on it, close enough for the
// tile numbers and row letters to be written (`steps` of the wheel; more
// for what is smaller still).
const drawnTexts = (at = null, steps = 8) => page.evaluate(async ([at, steps]) => {
  const proto = CanvasRenderingContext2D.prototype;
  const plain = proto.fillText;
  const seen = [];
  proto.fillText = function (text, ...rest) {
    seen.push(String(text));
    return plain.call(this, text, ...rest);
  };
  try {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true }));
    const c = document.querySelector('#view');
    for (let i = 0; at && i < steps; i++) {
      c.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: at.x, clientY: at.y, bubbles: true, cancelable: true }));
    }
    await new Promise((r) => setTimeout(r, 300));
  } finally {
    proto.fillText = plain;
  }
  return seen;
}, [at, steps]);
// What only tiles draw: tile numbers along the top (149..159) and the letter
// of row O down the side -- the first line of the hall's outline, with no
// rack and so no row of its own to be named O -- seen close up at the hall's
// top-left corner; and, fitted, the names of the aisles between its lines.
const tileMarks = async (g) => {
  const h = g.boxOf('HC42');
  const close = await drawnTexts(g.toScreen(h.x + 40, h.y + 40));
  const fitted = await drawnTexts();
  return {
    numbers: close.some((t) => /^15[0-9]$/.test(t)),
    rowO: close.includes('O'),
    aisles: fitted.some((t) => /^(cold|hot) a/.test(t)),
  };
};

await test('the tiles switch is there with any layout; pack only while a room is tiled', async () => {
  eq([await tilesSwitch(), await packSwitch()], [TILES_GONE, PACK_GONE], 'the empty viewer has no tiles switch, and no pack switch');
  await drop('small.dc', LAYOUT);
  await settle(500);
  eq(await tilesSwitch(), TILES_ON, 'a layout with no tile room has the tiles switch, as the file says (DV-048)');
  eq(await packSwitch(), PACK_GONE, 'but no pack switch: no room is drawn on its tiles');
  await viewMenu(true);
  // Export plan is off, with no tile room to draw, so Tab goes on out of
  // the menu, which closes behind it.
  eq(await tabFrom('opt-values'), 'opt-tiles', 'Tab reaches it after values');
  eq(await tabFrom('opt-tiles'), 'btn-edit', 'and passes pack and Export plan by, on to Edit layout');
  ok(await page.evaluate(() => document.querySelector('#view-pop').hidden), 'and the menu closes behind it');
  await drop('tiles.dc', readFileSync(join(root, 'examples/tiles.dc'), 'utf8'));
  await settle(500);
  eq([await tilesSwitch(), await packSwitch()], [TILES_ON, PACK_OFF], 'a tile room: drawn on the tiles as the file says, and the pack switch, off');
  await viewMenu(true);
  eq(await tabFrom('opt-values'), 'opt-tiles', 'Tab reaches it after values');
  eq(await tabFrom('opt-tiles'), 'opt-pack', 'then pack');
  eq(await tabFrom('opt-pack'), 'btn-export', 'and goes on to Export plan, below them');
  eq(await page.getByRole('combobox', { name: 'tiles', exact: true }).count(), 1, 'a screen reader is told of a choice called tiles');
  eq(await page.evaluate(() => [...document.querySelectorAll('#opt-tiles option')].map((o) => [o.value, o.textContent])),
     [['file', 'as the file says'], ['all', 'every room'], ['off', 'off']], 'of three: as the file says, every room, and off');
  eq(await page.getByRole('checkbox', { name: 'pack', exact: true }).count(), 1, 'and of a checkbox called pack');
  await viewMenu(false);
  const tip = await page.evaluate(() => document.querySelector('#opt-tiles-wrap').title);
  ok(/layout=tiles/.test(tip) && /every room/.test(tip) && /rows/.test(tip) && /not changed/.test(tip), `its tooltip says what it does  (${tip})`);
  const packTip = await page.evaluate(() => document.querySelector('#opt-pack-wrap').title);
  ok(/no tile/.test(packTip) && /free tiles inside their room/.test(packTip) && /beside the grid/.test(packTip) && /dashed/.test(packTip)
     && /not changed/.test(packTip), `and so does pack's  (${packTip})`);

  await page.click('#btn-edit');
  const room = ['dc D', '  room H1', '    rack a grid=A1', '    rack b grid=A2', ''].join('\n');
  const type = async (text) => {
    await page.focus('#editor-text');
    await page.evaluate((t) => {
      const ta = document.querySelector('#editor-text');
      ta.value = t;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }, text);
    await settle(500);
  };
  await type(room);
  eq([await tilesSwitch(), await packSwitch()], [TILES_ON, PACK_GONE], 'Edit layout: a room without layout=tiles, the tiles switch and no pack');
  await type(room.replace('room H1', 'room H1 layout=tiles'));
  eq([await tilesSwitch(), await packSwitch()], [TILES_ON, PACK_OFF], 'layout=tiles typed on its line: pack is there too');
  await type(room);
  eq(await packSwitch(), PACK_GONE, 'deleted again: pack goes');
  await type('');
  eq(await tilesSwitch(), TILES_GONE, 'and with nothing left, so does the tiles switch');
  await page.click('#btn-edit');
});

await test('tiles off draws the hall in rows; on again, on its tiles', async () => {
  await key('0');
  await settle(300);
  const tiled = await planGeometry(false);
  const spotIn = (g, id, dx = 0) => { const b = g.boxOf(id); return g.toScreen(b.x + b.w / 2 + dx, b.y + b.h / 2); };
  const step = tiled.boxOf('AI_HC_42_P151_57').x - tiled.boxOf('AI_HC_42_P150_56').x;
  eq(await inspected(spotIn(tiled, 'AI_HC_42_R154_73', step)), 'R', 'on the tiles, R155 is an empty tile beside R154: the row is what is there');
  eq(await tileMarks(tiled), { numbers: true, rowO: true, aisles: true }, 'with tile numbers, row letters and aisles drawn');

  await setTiles('off');
  await settle(400);
  eq(await tilesSwitch(), { value: 'off', hidden: false, shown: true }, 'off, the switch stays, saying tiling is off');
  eq(await planButton(), PLAN_OFF, 'and Plan view goes: it has nothing to draw');
  eq(await packSwitch(), PACK_GONE, 'and so does pack');
  ok(!(await page.evaluate(() => document.querySelector('#btn-export').disabled)), 'Export plan, which draws from the file, still works');
  await key('0');
  await settle(300);
  const rows = await planGeometry(false, { tiles: false });
  const rowStep = rows.boxOf('AI_HC_42_P151_57').x - rows.boxOf('AI_HC_42_P150_56').x;
  eq(rows.boxOf('AI_HC_42_R156_74').x - rows.boxOf('AI_HC_42_R154_73').x, rowStep, 'in rows, R156 is a rack’s step along from R154');
  eq(await inspected(spotIn(rows, 'AI_HC_42_R154_73')), 'AI_HC_42_R154_73', 'R154 is where rows put it');
  eq(await inspected(spotIn(rows, 'AI_HC_42_R154_73', rowStep)), 'AI_HC_42_R156_74', 'and right beside it stands R156: no empty tile between');
  eq(await tileMarks(rows), { numbers: false, rowO: false, aisles: false }, 'with no tile numbers, row letters or aisles');
  await key('0');
  await settle(300);
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'and nothing to report: the file has not changed');
  await key('p');
  await settle(300);
  eq(await planButton(), PLAN_OFF, 'P does nothing while tiling is off');
  eq(await inspected(spotIn(rows, 'AI_HC_42_R154_73', rowStep)), 'AI_HC_42_R156_74', 'and the hall is still in rows');

  await setTiles('file');
  await settle(400);
  eq(await tilesSwitch(), TILES_ON, 'as the file says again');
  eq(await planButton(), PLAN_ON, 'Plan view is back');
  await key('0');
  await settle(300);
  eq(await inspected(spotIn(tiled, 'AI_HC_42_R154_73', step)), 'R', 'and so are the tiles: R155 empty again');
  eq(await inspected(spotIn(tiled, 'AI_HC_42_R156_74')), 'AI_HC_42_R156_74', 'with R156 on its own tile');
  eq(await tileMarks(tiled), { numbers: true, rowO: true, aisles: true }, 'and the tile numbers, row letters and aisles');
}, { url: '?layout=examples/tiles.dc' });

await test('tiles off from the plan view goes to the front view; ?tiles=off', async () => {
  eq((await planButton()).text, 'Front view', 'the hall from above');
  await key('0');
  await settle(300);
  const g = await planGeometry(true);
  const b = g.boxOf('AI_HC_42_R154_73');
  const before = g.toScreen(b.x + b.w / 2, b.y + b.h / 2);
  eq(await inspected(before), 'AI_HC_42_R154_73', 'R154 selected on its square');
  await setTiles('off');
  await settle(400);
  eq(await planButton(), PLAN_OFF, 'tiling off leaves the plan view: no Plan view button, the front view drawn');
  ok((await inspected(before) || '').startsWith('AI_HC_42_R154_73'), 'and R154, selected, is still under the pointer, in its row');
  await setTiles('file');
  await settle(400);
  eq(await planButton(), PLAN_ON, 'on again, it stays in the front view, with Plan view offered');
  ok((await inspected(before) || '').startsWith('AI_HC_42_R154_73'), 'with R154 still where it was on the screen');

  const rowsAt = async () => {
    await key('0');
    await settle(300);
    const rows = await planGeometry(false, { tiles: false });
    const r = rows.boxOf('AI_HC_42_R154_73');
    const rowStep = rows.boxOf('AI_HC_42_P151_57').x - rows.boxOf('AI_HC_42_P150_56').x;
    return inspected(rows.toScreen(r.x + r.w / 2 + rowStep, r.y + r.h / 2));
  };
  await open('?layout=examples/tiles.dc&tiles=off');
  eq([await tilesSwitch(), await planButton()], [{ value: 'off', hidden: false, shown: true }, PLAN_OFF], '?tiles=off opens with tiling off');
  eq(await rowsAt(), 'AI_HC_42_R156_74', 'and the hall in rows');
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'with nothing to report');
  await open('?layout=examples/tiles.dc&view=plan&tiles=OFF');
  eq([await tilesSwitch(), await planButton()], [{ value: 'off', hidden: false, shown: true }, PLAN_OFF], '?tiles=off wins over ?view=plan');
  eq(await rowsAt(), 'AI_HC_42_R156_74', 'and draws the hall in rows');
  let report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(/\?view=plan: the plan view draws the layout=tiles rooms from above, and \?tiles=OFF draws them in rows -- the front view is drawn/.test(report),
     `which says why the plan view was not drawn  (${report.slice(0, 160).replace(/\n/g, ' | ')})`);
  await open('?layout=examples/tiles.dc&tiles=sideways');
  report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(/\?tiles=sideways: not a setting -- write \?tiles=off, \?tiles=all, or \?tiles=on \(the default\)/.test(report),
     `a ?tiles= that is not on, all or off is reported  (${report.slice(0, 160).replace(/\n/g, ' | ')})`);
  eq(await tilesSwitch(), TILES_ON, 'and the tiles are drawn');
}, { url: '?layout=examples/tiles.dc&view=plan' });

// Every room tiled, and pack (DV-048). A file with grid= values and no
// layout=tiles: as the file says, it is drawn in rows; with tiles set to
// every room, its room is drawn on its tiles -- row letters, tile numbers,
// what has no tile beside the grid under "no tile" -- and Plan view is
// there. Its warnings are the file's either way. Pack stands r2, listed
// between r1 on A1 and r3 on A3, on A2, and row B, with no tile at all, on a
// line of its own; unticked, they go back beside the grid. Where the page
// puts each, either way, is worked out with the viewer's own modules, as
// planGeometry does for tiles.dc, then clicked.
const UNTILED = [
  'dc D',
  '  room H extent=A1..C6',
  '    row A facing=south',
  '      rack r1 u=42 grid=A1',
  '        node s1 at=1 u=2 role=server',
  '      rack r2 u=42',
  '        node t2 at=40 role=tor',
  '      rack r3 u=42 grid=A3',
  '    row B facing=north',
  '      rack r4 u=42',
  '      rack r5 u=42',
  'net data label="Data" color=#4fa3ff',
  'link data role=server role=tor',
  ''].join('\n');
const geometryFor = async (text, { parse = {}, ...opts } = {}) => {
  const { parseLayout: read } = await import(join(root, 'js/parse.js'));
  const { layout } = await import(join(root, 'js/layout.js'));
  const model = read(text, parse);
  layout(model.root, undefined, opts);
  const view = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight };
  });
  const b = model.root.box;
  const scale = Math.min((view.w - 48) / b.w, (view.h - 48) / b.h);
  const camX = b.x + b.w / 2 - view.w / 2 / scale;
  const camY = b.y + b.h / 2 - view.h / 2 / scale;
  const toScreen = (x, y) => ({ x: view.left + (x - camX) * scale, y: view.top + (y - camY) * scale });
  const boxOf = (id) => model.all.find((el) => el.id === id).box;
  const mid = (id, dx = 0) => { const r = boxOf(id); return toScreen(r.x + r.w / 2 + dx, r.y + r.h / 2); };
  return { model, boxOf, toScreen, mid };
};
const viewDot = () => page.evaluate(() => {
  const b = document.querySelector('#btn-view');
  return [b.classList.contains('changed'), b.getAttribute('aria-label')];
});
const warningsChip = () => page.evaluate(() => document.querySelector('#notices-btn').textContent.trim());

await test('tiles set to every room draws a file without layout=tiles on its tiles', async () => {
  await drop('untiled.dc', UNTILED);
  await settle(500);
  eq([await tilesSwitch(), await packSwitch(), await planButton()], [TILES_ON, PACK_GONE, PLAN_OFF],
     'as the file says: no room is a tile room, so no pack switch and no Plan view');
  const chip = await warningsChip();
  await key('0');
  await settle(300);
  const rows = await geometryFor(UNTILED);
  eq(await inspected(rows.mid('r3')), 'r3', 'r3 is where rows put it');
  eq(await viewDot(), [false, 'View'], 'and the View menu has no dot');

  await setTiles('all');
  await settle(400);
  eq([await tilesSwitch(), await packSwitch(), await planButton()], [{ value: 'all', hidden: false, shown: true }, PACK_OFF, PLAN_ON],
     'every room: drawn on its tiles, with the pack switch, off, and Plan view');
  eq(await viewDot(), [true, 'View (changed)'], 'the View menu’s dot lights');
  eq(await warningsChip(), chip, 'the warnings are the file’s, as before');
  await key('0');
  await settle(300);
  const tiled = await geometryFor(UNTILED, { parse: { tiles: 'all' } });
  const step = tiled.boxOf('r3').x - tiled.boxOf('r1').x;
  ok(step > 1.5 * tiled.boxOf('r1').w, `r3 is two tiles along from r1  (${step})`);
  eq(await inspected(tiled.mid('r3')), 'r3', 'r3 stands on A3');
  eq(await inspected(tiled.mid('r1', step / 2)), 'A', 'and A2 between them is an empty tile of row A');
  const texts = await drawnTexts();
  ok(texts.includes('no tile') && texts.includes('A') && texts.includes('C') && texts.includes('6'),
     'with row letters, tile numbers, and "no tile" over r2 and row B, beside the grid');
  await page.locator('#tree .tree-row:not(.nomatch) .tree-name', { hasText: /^H$/ }).first().click();
  await settle(250);
  const room = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/floor\s+tiles · every room, from the View menu: its file does not tile it/.test(room),
     `the room says in the inspector what tiled it  (${(/floor[^\n]*\n?[^\n]*/.exec(room) || [''])[0].replace(/\n/g, ' ')})`);

  await key('p');
  await settle(300);
  eq((await planButton()).text, 'Front view', 'P draws it from above');
  await key('p');
  await settle(300);
  await setTiles('off');
  await settle(400);
  eq([await tilesSwitch(), await packSwitch(), await planButton()], [{ value: 'off', hidden: false, shown: true }, PACK_GONE, PLAN_OFF],
     'off: every room in rows again, no pack switch, no Plan view');
  await key('0');
  await settle(300);
  eq(await inspected(rows.mid('r3')), 'r3', 'r3 back where rows put it');
  await setTiles('file');
  await settle(400);
  eq([await tilesSwitch(), await viewDot()], [TILES_ON, [false, 'View']], 'as the file says again, the dot out');
  await key('0');
  await settle(300);
  eq(await inspected(rows.mid('r3')), 'r3', 'and in rows, as the file says');
  eq(await warningsChip(), chip, 'and the warnings never changed');
});

await test('pack stands the racks with no tile inside the room, and back beside the grid', async () => {
  await drop('untiled.dc', UNTILED);
  await settle(500);
  await setTiles('all');
  await settle(400);
  await key('0');
  await settle(300);
  const beside = await geometryFor(UNTILED, { parse: { tiles: 'all' } });
  const step = beside.boxOf('r3').x - beside.boxOf('r1').x;
  eq(await inspected(beside.mid('r2')), 'r2', 'pack off: r2 is beside the grid');
  const at = beside.mid('r2');

  await setPack(true);
  await settle(400);
  eq(await packSwitch(), { checked: true, shown: true }, 'pack ticked');
  eq(await viewDot(), [true, 'View (changed)'], 'the dot lit');
  ok((await page.evaluate(() => document.querySelector('#inspector').innerText)).startsWith('r2'),
     'and r2, selected, still the selection');
  await key('0');
  await settle(300);
  const packed = await geometryFor(UNTILED, { parse: { tiles: 'all' }, pack: true });
  eq(Math.round(packed.boxOf('r2').x - packed.boxOf('r1').x), Math.round(step / 2), 'r2 stands one tile along from r1: on A2');
  eq(await inspected(packed.mid('r2')), 'r2', 'and is drawn there');
  const text = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/tile\s+A2 · placed by pack, its line gives none/.test(text), `the inspector says pack placed it  (${(/tile[^\n]*\n?[^\n]*/.exec(text) || [''])[0].replace(/\n/g, ' ')})`);
  eq(await inspected(packed.mid('r4')), 'r4', 'row B, with no tile at all, has a line of its own: r4 on it');
  eq(await inspected(packed.mid('r5')), 'r5', 'and r5 beside it');
  ok(!(await drawnTexts()).includes('no tile'), 'nothing is left beside the grid');
  // The cable from s1 in r1 to t2 in r2 runs between them, on the tiles.
  const sweep = (want, box) => page.evaluate(([want, box]) => {
    const c = document.querySelector('#view');
    const re = new RegExp(want);
    for (let y = box.y0; y < box.y1; y += 3) {
      for (let x = box.x0; x < box.x1; x += 2) {
        c.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
        const tip = document.querySelector('#tooltip');
        if (!tip.hidden && re.test(tip.textContent)) return { x, y };
      }
    }
    return null;
  }, [want, box]);
  const a = packed.toScreen(packed.boxOf('r1').x, packed.boxOf('r1').y);
  const b = packed.toScreen(packed.boxOf('r2').x + packed.boxOf('r2').w, packed.boxOf('r2').y + packed.boxOf('r2').h);
  const hit = await sweep('r1/s1 ↔ r2/t2|r2/t2 ↔ r1/s1', { x0: Math.floor(a.x), y0: Math.floor(a.y), x1: Math.ceil(b.x), y1: Math.ceil(b.y) });
  ok(!!hit, 'the cable from s1 in r1 to t2 in packed r2 is drawn between them, over A1 and A2');
  await page.mouse.move(5, 5);

  // Selected, r2 stays where it is on the screen when pack is turned off.
  await inspected(packed.mid('r2'));
  await setPack(false);
  await settle(400);
  eq([await packSwitch(), await viewDot()], [PACK_OFF, [true, 'View (changed)']], 'pack off again; the dot still lit, by tiles');
  const kept = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(kept.startsWith('r2') && !/placed by pack/.test(kept), 'r2 still selected, and no longer packed');
  ok((await inspected(packed.mid('r2')) || '').startsWith('r2'), 'kept under the pointer: the screen moved with it');
  await key('0');
  await settle(300);
  eq(await inspected(at), 'r2', 'and fitted again, r2 is back beside the grid');
});

// A cable tray round the walls of a room with no walls (DV-032) is drawn
// round the room as pack grows it (DV-048), and the run the inspector gives
// for ordering it is that ring: 1.2 m round A1 to A3 with pack off, 4.8 m
// round A1 to C3 with r2 and row B packed in.
const TRAYED = [
  'dc D',
  '  room H layout=tiles',
  '    tray T perimeter=1',
  '    row A',
  '      rack r1 u=42 grid=A1',
  '      rack r2 u=42',
  '      rack r3 u=42 grid=A3',
  '    row B',
  '      rack r4 u=42',
  '      rack r5 u=42',
  ''].join('\n');
await test('pack: the run of a tray round a room with no walls is the ring drawn', async () => {
  await drop('trayed.dc', TRAYED);
  await settle(500);
  const run = async () => {
    await page.locator('#tree .tree-row:not(.nomatch) .tree-name', { hasText: /^T$/ }).first().click();
    await settle(250);
    const text = await page.evaluate(() => document.querySelector('#inspector').innerText);
    return ((/\brun\s+([^\n]+)/.exec(text) || [])[1] || '').trim();
  };
  ok(/^1\.2 m round room H\b/.test(await run()), `pack off: round A1 to A3, the racks the file stands on tiles  (${await run()})`);
  await setPack(true);
  await settle(400);
  ok(/^4\.8 m round room H\b/.test(await run()), `pack on: round A1 to C3, the racks pack stood in it too  (${await run()})`);
  await key('p');
  await settle(300);
  ok(/^4\.8 m round room H\b/.test(await run()), `the same from above, where the ring is drawn  (${await run()})`);
  await key('p');
  await settle(300);
  await setPack(false);
  await settle(400);
  ok(/^1\.2 m round room H\b/.test(await run()), `pack off again: back to 1.2 m  (${await run()})`);
});

await test('?tiles=all and ?pack=on', async () => {
  eq([await tilesSwitch(), await packSwitch(), await planButton()], [{ value: 'all', hidden: false, shown: true }, { checked: true, shown: true }, PLAN_ON],
     '?tiles=all&pack=on opens with every room tiled and pack on');
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'with nothing to report');
  await key('0');
  await settle(300);
  const g = await geometryFor(LAYOUT, { parse: { tiles: 'all' }, pack: true });
  const r = g.model.all.find((el) => el.kind === 'rack' && el.packed);
  ok(!!r, 'small.dc gives no rack a tile, so pack stands them all on tiles');
  eq(await inspected(g.mid(r.id)), r.id, `${r.id} is drawn where pack put it`);
  await open('?layout=examples/small.dc&tiles=All&pack=ON&view=plan');
  eq([(await tilesSwitch()).value, (await packSwitch()).checked, (await planButton()).text], ['all', true, 'Front view'],
     'written in capitals too, and with ?view=plan, from above');
  await open('?layout=examples/small.dc&pack=maybe');
  const report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(/\?pack=maybe: not a setting -- write \?pack=on, or \?pack=off \(the default\)/.test(report),
     `a ?pack= that is not on or off is reported  (${report.slice(0, 160).replace(/\n/g, ' | ')})`);
  eq([await tilesSwitch(), await packSwitch()], [TILES_ON, PACK_GONE], 'and the layout drawn as the file says, pack off');
}, { url: '?layout=examples/small.dc&tiles=all&pack=on' });

// Every example the project site links to opens (DV-043): the gallery's
// seven and the five kept beside them, at the address the site gives, with
// nothing reported and nothing thrown. Each opens as its query says -- from
// above for view=plan, in rows for tiles=off -- with every element counted
// and every test of its results a card. mega.dc has a test of its own below.
{
  const { parseLayout: parse } = await import(join(root, 'js/parse.js'));
  const site = readFileSync(join(root, 'site/index.html'), 'utf8');
  const linked = [...new Set([...site.matchAll(/href="viewer\/(\?[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')))]
    .filter((q) => !q.includes('examples/mega.dc'));
  await test('every example the site links to opens as the site says', async () => {
    ok(linked.length === 12, `the site links to twelve examples besides mega.dc's  (${linked.length})`);
    for (const q of linked) {
      const params = new URLSearchParams(q);
      const layoutPath = params.get('layout');
      const n = parse(readFileSync(join(root, layoutPath), 'utf8')).all.length;
      await open(q, { most: 30000 });
      const got = await page.evaluate(() => ({
        status: document.querySelector('#statusinfo').textContent,
        notices: document.querySelector('#notices').hidden ? '' : document.querySelector('#notices').innerText,
        cards: document.querySelectorAll('#overlays .overlay').length,
      }));
      ok(got.status.includes(`${n.toLocaleString('en')} elements`), `${q}: ${n.toLocaleString('en')} elements  (${got.status.slice(0, 60)})`);
      eq(got.notices, '', `${q}: with nothing to report`);
      const tests = new Set();
      for (const file of (params.get('results') || '').split(',').filter(Boolean)) {
        for (const line of readFileSync(join(root, file), 'utf8').split('\n')) {
          if (/^[^#!\s]/.test(line)) tests.add(line.split('\t')[0]);
        }
      }
      eq(got.cards, tests.size, `${q}: a card for each of its ${tests.size} tests`);
      if (params.get('view') === 'plan') eq((await planButton()).pressed, 'true', `${q}: drawn from above`);
      if (params.get('tiles') === 'off') eq((await tilesSwitch()).value, 'off', `${q}: with its tile rooms in rows`);
    }
  });
}

// The scale test from above (DV-043): its sixteen halls and its meet-me room
// are layout=tiles rooms, so ?view=plan draws the whole campus to scale.
await test('mega.dc opens from above with ?view=plan', async () => {
  await page.waitForFunction(() => /517,967 elements/.test(document.querySelector('#statusinfo').textContent), null, { timeout: 120000 });
  await settle(500);
  eq(await planButton(), { text: 'Front view', disabled: false, pressed: 'true', hidden: false, shown: true }, 'mega.dc with ?view=plan opens the plan view');
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'with nothing to report');
  const drawn = await page.evaluate(() => Number(((/([\d,]+) drawn/.exec(document.querySelector('#statusinfo').textContent) || [])[1] || '0').replace(/,/g, '')));
  ok(drawn > 0 && drawn < 517967, `drawing what can be seen from above  (${drawn} drawn)`);
}, { url: '?layout=examples/mega.dc&view=plan' });

await test('the Plan view button does not flash up while a ?layout= is loading', async () => {
  // Hold the layout back, so the page is still loading it when it is looked at.
  // The file's path, not the page's: the page's own address ends in it too.
  const held = [];
  const isLayout = (url) => /^\/examples\/(small|tiles)\.dc$/.test(url.pathname);
  const hold = (route) => new Promise((resolve) => { held.push(() => resolve(route.continue().catch(() => {}))); });
  await page.route(isLayout, hold);
  try {
    for (const [file, after] of [['small.dc', PLAN_OFF], ['tiles.dc', PLAN_ON]]) {
      await page.goto(`${base}?layout=examples/${file}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__dcLayoutViewer === 'ready');
      for (let i = 0; i < 50 && !held.length; i++) await page.waitForTimeout(20);
      ok(held.length === 1, `${file} is still on its way when the page is looked at`);
      eq(await planButton(), PLAN_OFF, `${file}: no Plan view button while it loads`);
      held.shift()();
      await settle(10000);
      await settle(300);
      eq(await planButton(), after, `${file}: and once it has loaded, ${after.shown ? 'there, with its tile room' : 'still none'}`);
    }
  } finally {
    await page.unroute(isLayout, hold);
    for (const go of held.splice(0)) go();
  }
});

// tile= and footprint= (DV-022): from above, a rack covers every tile of its
// footprint, drawn as big as it is, and a room with tile= has a scale bar
// under it. Where the page puts each rack and the bar is worked out with the
// viewer's own modules and the page's own fit, then clicked, and the bar read
// off the canvas.
const FOOTPRINT_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles tile=24in',
  '    row A',
  '      rack wide u=42 grid=A1 footprint=800x1200mm',
  '      rack one u=42 grid=A3',
  '      rack deep u=42 grid=A4 footprint=1x2',
  '    row C',
  '      rack c1 u=42 grid=C1',
  '      rack c4 u=42 grid=C4',
].join('\n');
const geometryOf = async (text, asPlan) => {
  const { parseLayout: parse } = await import(join(root, 'js/parse.js'));
  const { layout } = await import(join(root, 'js/layout.js'));
  const model = parse(text);
  layout(model.root, undefined, { plan: asPlan });
  const view = await page.evaluate(() => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    return { left: r.left, top: r.top, w: c.clientWidth, h: c.clientHeight, ratio: c.width / c.clientWidth };
  });
  const b = model.root.box;
  const scale = Math.min((view.w - 48) / b.w, (view.h - 48) / b.h);
  const camX = b.x + b.w / 2 - view.w / 2 / scale;
  const camY = b.y + b.h / 2 - view.h / 2 / scale;
  const toScreen = (x, y) => ({ x: view.left + (x - camX) * scale, y: view.top + (y - camY) * scale });
  const boxOf = (key) => model.byKey.get(key).box;
  const centre = (key) => { const bx = boxOf(key); return toScreen(bx.x + bx.w / 2, bx.y + bx.h / 2); };
  return { model, view, scale, toScreen, boxOf, centre };
};
// The colour of the canvas at a point on the screen.
const pixelAt = (p) => page.evaluate(([x, y]) => {
  const c = document.querySelector('#view');
  const r = c.getBoundingClientRect();
  const k = c.width / c.clientWidth;
  return [...c.getContext('2d').getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data].slice(0, 3);
}, [p.x, p.y]);
const unlike = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

await test('tile= and footprint=: racks bigger than a tile, and a scale bar', async () => {
  // The example hall: its spine racks are a tile across and two deep.
  eq(await planButton(), { text: 'Front view', disabled: false, pressed: 'true', hidden: false, shown: true }, 'the example hall opens from above');
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'with tile= and footprints, it loads with no warning');
  await key('0');
  await settle(300);
  const ex = await geometryOf(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'), true);
  // Spine R157 faces south from its front-left tile, R157, and is 1070 mm
  // deep, its row's footprint (DV-033): it runs back into row Q, its back
  // level with row Q's racks, and leaves 130 mm of R157 at its front.
  const spine = ex.model.all.find((el) => el.id === 'AI_HC_42_R157_68');
  const r156 = ex.model.all.find((el) => el.id === 'AI_HC_42_R156_74').box;
  const q155 = ex.model.all.find((el) => el.id === 'AI_HC_42_Q155_67').box;
  const sb = spine.box;
  ok(sb.h > 1.5 * r156.h && sb.y === q155.y && sb.y + sb.h > r156.y + r156.h / 2 && sb.y + sb.h < r156.y + r156.h - 5,
     `worked out with the modules, spine R157 reaches back into row Q, its back level with Q's racks and its front short of R's  (${JSON.stringify(sb)})`);
  eq(await inspected(ex.toScreen(sb.x + sb.w / 2, r156.y + r156.h / 2)), 'AI_HC_42_R157_68', 'clicked on its own tile R157, the page picks spine R157');
  eq(await inspected(ex.toScreen(sb.x + sb.w / 2, sb.y + 10)), 'AI_HC_42_R157_68', 'and on tile Q157 behind it, which it covers');

  // A hall in inches, with a rack 800 x 1200 mm across two tiles of two.
  await openLayout(FOOTPRINT_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'a hall in inches with footprints loads with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(FOOTPRINT_HALL, true);
  const tiles = g.model.byKey.get('D/H').tileView;
  const room = g.boxOf('D/H');
  const wide = g.boxOf('D/H/A/wide');
  const one = g.boxOf('D/H/A/one');
  const deep = g.boxOf('D/H/A/deep');
  ok(wide.w > one.w * 1.25 && wide.w < one.w * 1.5 && deep.h > 2 * one.h && wide.h < deep.h && wide.h > deep.h - 3,
     `800 x 1200 mm on 24-inch tiles is a third wider than a tile and all but two deep  (${wide.w.toFixed(1)} x ${wide.h.toFixed(1)}, one ${one.w} x ${one.h}, 1x2 ${deep.w} x ${deep.h})`);
  eq(await inspected(g.centre('D/H/A/wide')), 'wide', 'the wide rack is picked on its middle');
  eq(await inspected(g.toScreen(wide.x + wide.w - 3, wide.y + wide.h - 3)), 'wide', 'and on the second tile across and down, where it reaches');
  const pitch = tiles.grid.colPitch;
  ok(await inspected(g.toScreen(wide.x + 2 * pitch - 6, wide.y + pitch / 2)) !== 'wide', 'and not on the floor of that tile it does not reach');
  eq(await inspected(g.toScreen(deep.x + deep.w / 2, deep.y + deep.h - 8)), 'deep', 'the 1x2 rack is picked on its second tile, B4');
  eq(await inspected(g.centre('D/H/C/c4')), 'c4', 'and the rack on C4 below it on its own');

  // The scale bar: 24-inch tiles, so in feet, under the grid's first tile.
  const bar = tiles.scale;
  eq([bar.label, bar.tile], ['2 ft', 'tile 24 in'], 'worked out with the modules, the hall has a 2 ft bar: a tile');
  const at = (dx, dy) => g.toScreen(room.x + bar.x + dx, room.y + bar.y + dy);
  const onBar = await pixelAt(at(bar.w / bar.segments / 2, bar.h / 2));
  const above = await pixelAt(at(bar.w / bar.segments / 2, -bar.h * 1.5));
  ok(unlike(onBar, above) > 60, `the page draws the bar's first segment there, against the room's floor  (${onBar} on it, ${above} above it)`);
  const past = await pixelAt(at(bar.w + 40, -bar.h * 1.5));
  ok(unlike(past, above) < 20, `and nothing over the room beside it  (${past})`);

  // From the front: no bar, and every rack as wide as it really stands along
  // its line (DV-041): one tile across exactly as wide as any, the 800 mm
  // rack on 24-inch tiles wider by as much.
  await key('p');
  await settle(300);
  await key('0');
  await settle(300);
  const f = await geometryOf(FOOTPRINT_HALL, false);
  const { RACK_W } = await import(join(root, 'js/layout.js'));
  eq(f.model.byKey.get('D/H').tileView.scale, null, 'from the front there is no scale bar');
  const fp = f.model.byKey.get('D/H').tileView.grid.colPitch;
  eq(['wide', 'one', 'deep'].map((k) => Math.round(f.boxOf(`D/H/A/${k}`).w * 1000) / 1000),
     [Math.round(((800 / 609.6) * fp - (fp - RACK_W)) * 1000) / 1000, RACK_W, RACK_W],
     'and a rack one tile across is as wide as any, the 800 mm one a third wider');
  eq(await inspected(f.centre('D/H/A/wide')), 'wide', 'the wide rack is picked on its own tile from the front');

  // An overlap is reported on its line, naming both racks and the tile.
  await openLayout(`${FOOTPRINT_HALL}\n      rack late u=42 grid=B2`);
  const report = await page.evaluate(() => document.querySelector('#editor-warnings').textContent);
  ok(/rack "late" is on tile B2 in room "H" \(layout=tiles\), and rack "wide" \(line 4\) already stands there/.test(report),
     `a rack on a tile a footprint covers is reported  (${report.slice(0, 200).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// Racks that share a tile (DV-041). From above, two racks half a tile wide
// stand side by side on one tile, each picked on its own half; from the
// front, the 800 mm row stands end to end at its real widths, read off the
// canvas, a half-tile rack's devices are still named and a cable still joins
// two of the row's racks; and the inspector says what each stands against.
const SHARED_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles tile=600mm',
  '    row R facing=south footprint=800x1070mm flush=left',
  '      rack r1 u=42 grid=B1',
  '        node s1 at=20 role=left',
  '      rack r2 u=42 grid=B2',
  '        node s2 at=20 role=right',
  '      rack r3 u=42 grid=B3',
  '      rack r4 u=42 grid=B5',
  '    row E facing=south footprint=300x600mm',
  '      rack h1 u=42 grid=E1',
  '        node web01 at=20 u=2',
  '      rack h2 u=42 grid=E1',
  '      rack m u=42 grid=E2 flush=magnetic',
  'net data',
  'link data role=left role=right',
].join('\n');

await test('racks that share a tile: from above, from the front, and in the inspector', async () => {
  await openLayout(SHARED_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'racks that share tiles load with no warning');
  eq((await planButton()).text, 'Front view', 'from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(SHARED_HALL, true);
  const h1 = g.boxOf('D/H/E/h1');
  const h2 = g.boxOf('D/H/E/h2');
  const pitch = g.model.byKey.get('D/H').tileView.grid.colPitch;
  ok(Math.abs(h2.x - h1.x - pitch / 2) < 1e-6 && h1.w < pitch / 2,
     `worked out with the modules, h1 and h2 share tile E1, side by side, each half of it  (${h1.x}, ${h2.x}, ${h1.w}, pitch ${pitch})`);
  eq(await inspected(g.centre('D/H/E/h1')), 'h1', 'h1 is picked on its half of the tile');
  const inspector = () => page.evaluate(() => document.querySelector('#inspector').innerText.replace(/\s+/g, ' '));
  ok(/stands its back against the edge of its tiles · its left side against the edge of its tiles/.test(await inspector()),
     `and the inspector says it stands on the edges of its tile  (${(await inspector()).slice(0, 300)})`);
  eq(await inspected(g.centre('D/H/E/h2')), 'h2', 'h2 is picked on the other half');
  ok(/stands its back against the edge of its tiles · its left side against rack h1/.test(await inspector()),
     `and stands against h1  (${(await inspector()).slice(0, 300)})`);
  eq(await inspected(g.centre('D/H/E/m')), 'm', 'the magnetic rack on the next tile is picked');
  ok(/flush its back and its sides magnetic/.test(await inspector())
     && /stands its back against the edge of its tiles · its sides magnetic: towards rack h2 on its left, its left side against rack h2/.test(await inspector()),
     `and has moved against h2, the nearest rack beside it  (${(await inspector()).slice(0, 400)})`);
  eq(await inspected(g.centre('D/H/R/r4')), 'r4', 'r4 is picked');
  ok(/its left side against rack r3/.test(await inspector()), 'and stands against r3, where r3 and the edge of its tiles are one line');

  // From the front: the 800 mm row end to end, each rack a third wider than
  // one tile, with the floor showing only in the gap a tile's racks always
  // leave between them.
  await key('p');
  await settle(300);
  await key('0');
  await settle(300);
  eq((await planButton()).text, 'Plan view', 'from the front');
  const f = await geometryOf(SHARED_HALL, false);
  const fp = f.model.byKey.get('D/H').tileView.grid.colPitch;
  const row = ['r1', 'r2', 'r3', 'r4'].map((k) => f.boxOf(`D/H/R/${k}`));
  const { RACK_W } = await import(join(root, 'js/layout.js'));
  const wide = (800 / 600) * fp - (fp - RACK_W);
  ok(row.every((b) => Math.abs(b.w - wide) < 1e-6), `worked out with the modules, each rack of the row is 800 mm wide  (${row.map((b) => b.w.toFixed(2)).join(', ')})`);
  const gaps = row.slice(1).map((b, i) => b.x - (row[i].x + row[i].w));
  ok(gaps.every((d) => Math.abs(d - gaps[0]) < 1e-6) && gaps[0] > 0 && gaps[0] < fp / 4, `end to end, the same small gap between each  (${gaps.map((d) => d.toFixed(2)).join(', ')})`);
  const midY = row[1].y + row[1].h / 2;
  const inRack = await pixelAt(f.toScreen(row[1].x + row[1].w - 6, midY));
  const inFirst = await pixelAt(f.toScreen(row[0].x + row[0].w / 2, midY));
  const inGap = await pixelAt(f.toScreen(row[0].x + row[0].w + gaps[0] / 2, midY));
  ok(unlike(inRack, inFirst) < 20, `read off the canvas, r2 reaches past where a rack one tile wide on its tile would end  (${inRack} against ${inFirst})`);
  ok(unlike(inGap, inFirst) > 20, `and the floor shows between r1 and r2  (${inGap} against ${inFirst})`);
  eq(await inspected(f.toScreen(row[1].x + row[1].w - 6, midY)), 'r2', 'and r2 is picked there');
  const hf = ['h1', 'h2'].map((k) => f.boxOf(`D/H/E/${k}`));
  ok(Math.abs(hf[1].x - hf[0].x - fp / 2) < 1e-6 && hf.every((b) => Math.abs(b.w - (fp / 2 - (fp - RACK_W))) < 1e-6),
     `h1 and h2, from the front, half a tile apart and each half a tile wide  (${hf.map((b) => `${b.x.toFixed(1)}+${b.w.toFixed(1)}`).join(', ')})`);
  const links = await page.evaluate(() => Number((/([\d,]+) links?/.exec(document.querySelector('#statusinfo').textContent) || [])[1]));
  eq(links, 1, 'the cable between r1 and r2 is drawn');
  // A device in a rack half a tile wide is named as any small box is: not
  // at all, or cut short with an ellipsis, until there is room for it, and
  // whole close up.
  const web = f.boxOf('D/H/E/h1/web01');
  const close = await drawnTexts(f.toScreen(web.x + web.w / 2, web.y + web.h / 2), 14);
  ok(close.includes('web01'), `a device in a rack half a tile wide is named, whole, close up  (${close.filter((t) => /^web/.test(t))})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// facing= (DV-023): from above, each rack's front is a bar on the edge its
// facing= names. An aisle is tinted only where a #~aisle line marks it
// (DV-056): nothing is worked out from which way the racks face. Where each
// rack and aisle is drawn is worked out with the viewer's own modules and
// the page's own fit, then read off the canvas.
const FACING_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles',
  '    row A facing=south',
  '      rack a1 u=42 grid=A1',
  '      rack a2 u=42 grid=A2',
  '      rack a3 u=42 grid=A3',
  '    row C facing=north',
  '      rack c1 u=42 grid=C1',
  '      rack c2 u=42 grid=C2',
  '      rack c3 u=42 grid=C3',
  '    row E facing=south',
  '      rack e1 u=42 grid=E1',
  '      rack e2 u=42 grid=E2',
  '      rack e3 u=42 grid=E3',
  '    row G',
  '      rack g1 u=42 grid=G1 facing=up',
  '      rack g2 u=42 grid=G2 facing=down',
  '      rack g3 u=42 grid=G3 facing=north',
].join('\n');
// The same hall with its aisles marked by hand (DV-056): B cold, between rows
// A and C; D hot, between rows C and E. F is left unmarked, so nothing tints
// it, whichever way the racks round it face.
const MARKED_HALL = FACING_HALL.replace('layout=tiles\n', 'layout=tiles\n    #~aisle B1..B3 cold\n    #~aisle D1..D3 hot\n');
// Where tile F1 of that hall is drawn, worked out by marking it too: an aisle
// moves nothing, so it is where it would be.
const tileF1 = async (asPlan) => {
  const probe = await geometryOf(`${FACING_HALL}\n    #~aisle F1 cold`, asPlan);
  return probe.model.byKey.get('D/H').tileView.aisles[0];
};

// An aisle's tint is faint (DV-030): it moves the floor's blue-minus-red by
// about 13 or 14 in either look, where 1.77.0 moved it by 24 to 28 and made
// the aisle the boldest thing on the floor. So a tinted aisle is one shifted
// by more than 8 -- clear of an untinted one, which does not move at all --
// and less than 20, which the old, louder tint fails.
const FAINT = { least: 8, most: 20 };
const faint = (shift) => shift > FAINT.least && shift < FAINT.most;
// The light look, for as long as fn runs; then dark again, and nothing kept
// for the tests after this one.
const inLight = async (fn) => {
  try {
    await page.locator('#btn-theme').click();
    await settle(300);
    eq(await page.evaluate(() => document.documentElement.dataset.theme), 'light', 'in the light look');
    return await fn();
  } finally {
    await page.evaluate(() => localStorage.removeItem('dcviewer.theme'));
    if (await page.evaluate(() => document.documentElement.dataset.theme === 'light')) {
      await page.locator('#btn-theme').click();
      await settle(300);
    }
  }
};
// Every aisle name the page writes as it draws the floor again (DV-030):
// its text (cut short with an ellipsis where the aisle is too short for it),
// its height on the screen in CSS pixels, and how opaque its ink is -- the
// fill's own alpha times the canvas's.
const aisleNames = () => page.evaluate(async () => {
  const proto = CanvasRenderingContext2D.prototype;
  const plain = proto.fillText;
  const seen = [];
  proto.fillText = function (text, ...rest) {
    if (/^(cold|hot) a/.test(text)) {
      const t = this.getTransform();
      const k = this.canvas.width / this.canvas.clientWidth;
      const m = /^rgba\(.*,\s*([\d.]+)\)$/.exec(this.fillStyle);
      seen.push({ text, px: (parseFloat(this.font) * Math.hypot(t.a, t.b)) / k, ink: (m ? Number(m[1]) : 1) * this.globalAlpha });
    }
    return plain.call(this, text, ...rest);
  };
  try {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
  } finally {
    proto.fillText = plain;
  }
  return seen;
});
// How tall, in CSS pixels, what is written in a box on the screen stands: the
// rows of the canvas between its top-left and bottom-right holding a pixel
// unlike the box's commonest colour, which is what the writing is on.
const inkTall = (tl, br) => page.evaluate(([x0, y0, x1, y1]) => {
  const c = document.querySelector('#view');
  const r = c.getBoundingClientRect();
  const k = c.width / c.clientWidth;
  const [X, Y] = [Math.round((x0 - r.left) * k), Math.round((y0 - r.top) * k)];
  const [W, H] = [Math.round((x1 - x0) * k), Math.round((y1 - y0) * k)];
  const d = c.getContext('2d').getImageData(X, Y, W, H).data;
  const counts = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const rgb = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    counts.set(rgb, (counts.get(rgb) || 0) + 1);
  }
  const bg = [...counts].sort((p, q) => q[1] - p[1])[0][0];
  const [br, bgr, bb] = [bg >> 16, (bg >> 8) & 255, bg & 255];
  let first = -1;
  let last = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (Math.abs(d[i] - br) + Math.abs(d[i + 1] - bgr) + Math.abs(d[i + 2] - bb) > 60) {
        if (first < 0) first = y;
        last = y;
        break;
      }
    }
  }
  return first < 0 ? 0 : (last - first + 1) / k;
}, [tl.x, tl.y, br.x, br.y]);

await test('facing=: racks’ fronts, and hot and cold aisles, from above', async () => {
  // The example hall: rows R and T face each other across row S.
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'the example hall, with facing=, loads with no warning');
  await key('0');
  await settle(300);
  const ex = await geometryOf(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'), true);
  const exHall = ex.model.all.find((el) => el.tileView);
  const [s] = exHall.tileView.aisles;
  eq([exHall.tiles.aisles.map((a) => `${a.at} ${a.kind}`), s.kind], [['S150..S158 cold'], 'cold'], 'worked out with the modules, its #~aisle line makes row S a cold aisle');
  const exAt = (dx, dy) => ex.toScreen(exHall.box.x + s.box.x + dx, exHall.box.y + s.box.y + dy);
  const exCold = await pixelAt(exAt(6, s.box.h / 2 - 8));
  const exFloor = await pixelAt(ex.toScreen(exHall.box.x + 4, exHall.box.y + exHall.box.h - 4));
  ok(faint((exCold[2] - exCold[0]) - (exFloor[2] - exFloor[0])), `and the page tints it a faint blue  (${exCold} in it, ${exFloor} on the room's floor)`);

  // A hall of its own, its racks facing every way and no #~aisle line: no aisle.
  await openLayout(FACING_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'a hall of facing rows loads with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  eq((await geometryOf(FACING_HALL, true)).model.byKey.get('D/H').tileView.aisles, [], 'worked out with the modules: with no #~aisle line, no aisle');
  eq(await aisleNames(), [], 'and the page names none');

  // Marked by hand: B cold, D hot, F left as floor.
  await openLayout(MARKED_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'with #~aisle lines it loads with no warning');
  await key('0');
  await settle(300);
  const g = await geometryOf(MARKED_HALL, true);
  const room = g.boxOf('D/H');
  const aisles = g.model.byKey.get('D/H').tileView.aisles;
  eq(aisles.map((a) => `${a.kind}:${a.rects.length}`), ['cold:1', 'hot:1'], 'worked out with the modules: B cold and D hot, as their lines say');
  const [coldAisle, hotAisle] = aisles;
  const f1 = await tileF1(true);
  // A spot in each aisle clear of its name and of the rows' frames.
  const inAisle = (a) => pixelAt(g.toScreen(room.x + a.box.x + 6, room.y + a.box.y + a.name.y - a.box.y + 4));
  const floorAt = () => pixelAt(g.toScreen(room.x + 4, room.y + room.h - 4));
  const blue = (p) => p[2] - p[0];
  const tints = async () => {
    const [cold, hot, plain] = await Promise.all([coldAisle, hotAisle, f1].map(inAisle));
    const floor = await floorAt();
    ok(faint(blue(cold) - blue(floor)), `the cold aisle is tinted a faint blue  (${cold}, the floor ${floor})`);
    ok(faint(blue(floor) - blue(hot)), `the hot aisle a faint red  (${hot})`);
    ok(unlike(plain, floor) < 4, `and F1, which no line marks, is left as floor  (${plain})`);
  };
  await tints();
  // The light look tints them as faintly (DV-030).
  await inLight(tints);
  // Their names no larger than a door's or a no-go area's (DV-030).
  const { FLOOR_NAME_MAX } = await import(join(root, 'js/render.js'));
  const names = await aisleNames();
  eq([...new Set(names.map((n) => n.text))].sort(), ['cold aisle', 'hot aisle'], 'the cold aisle and the hot one are named');
  ok(names.every((n) => n.px <= FLOOR_NAME_MAX + 0.01 && n.ink <= 0.7),
     `each in a see-through ink, ${FLOOR_NAME_MAX} pixels at most  (${names.map((n) => `${n.text} ${n.px.toFixed(1)}px ink ${n.ink}`).join(', ')})`);

  // Each rack's front: the bar on the edge its facing= names.
  const edge = async (key, which) => {
    const b = g.boxOf(key);
    return pixelAt(g.toScreen(b.x + 8, which === 'top' ? b.y + 2 : b.y + b.h - 2));
  };
  const [a1Top, a1Bottom, c1Top, c1Bottom, g2Top, g2Bottom] = [
    await edge('D/H/A/a1', 'top'), await edge('D/H/A/a1', 'bottom'), await edge('D/H/C/c1', 'top'), await edge('D/H/C/c1', 'bottom'),
    await edge('D/H/G/g2', 'top'), await edge('D/H/G/g2', 'bottom'),
  ];
  ok(unlike(a1Bottom, a1Top) > 60, `row A faces south: a bar along the bottom of each rack  (${a1Bottom} at the bottom, ${a1Top} at the top)`);
  ok(unlike(c1Top, c1Bottom) > 60 && unlike(c1Top, a1Bottom) < 20, `row C faces north: the same bar along the top  (${c1Top})`);
  ok(unlike(g2Bottom, a1Bottom) < 20 && unlike(g2Top, a1Top) < 20, 'and g2, facing=down, as row A');

  // The inspector says which way a rack faces, and what says so.
  const inspect = async (key) => {
    await page.mouse.click(g.centre(key).x, g.centre(key).y);
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector').innerText);
  };
  const a1 = await inspect('D/H/A/a1');
  ok(/^a1/.test(a1.trim()) && /front\s+south: its bottom edge from above · from row A/.test(a1),
     `the inspector shows a1's front, from its row  (${a1.slice(0, 200).replace(/\n/g, ' | ')})`);
  ok(!/^hot\b/m.test(a1) && !/floor that side of it is hot/.test(a1),
     `and no hot side worked out for it  (${a1.slice(0, 300).replace(/\n/g, ' | ')})`);
  const g1 = await inspect('D/H/G/g1');
  ok(/front\s+north: its top edge from above/.test(g1) && !/from row G/.test(g1),
     `and g1's own facing=up as north  (${g1.slice(0, 200).replace(/\n/g, ' | ')})`);

  // A facing= that is not a direction is reported on its line.
  await openLayout(`${FACING_HALL}\n      rack g4 u=42 grid=G4 facing=sideways`);
  const report = await page.evaluate(() => document.querySelector('#editor-warnings').textContent);
  ok(/line 19: "g4": facing=sideways is not north, south, east or west/.test(report),
     `a facing= that is not a direction is reported on its line  (${report.slice(0, 200).replace(/\n/g, ' | ')})`);

  // hot= (DV-056): an attribute like any other -- whatever it says, no
  // warning and no aisle; the inspector lists it with the rest.
  const FRONT_HOT = FACING_HALL.replace('    row E facing=south', '    row E facing=south hot=front');
  await openLayout(`${FRONT_HOT}\n      rack g4 u=42 grid=G4 facing=north hot=up`);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'hot=, whatever it says, is no warning');
  await key('0');
  await settle(300);
  const gf = await geometryOf(FRONT_HOT, true);
  eq(gf.model.byKey.get('D/H').tileView.aisles, [], 'worked out with the modules: and no aisle');
  await page.mouse.click(gf.centre('D/H/E/e1').x, gf.centre('D/H/E/e1').y);
  await settle(250);
  const e1 = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/^hot\s+front$/m.test(e1) && !/floor that side of it is hot/.test(e1),
     `the inspector lists e1's hot=front, from its row, as an attribute  (${e1.slice(0, 300).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// shift= (DV-027) and NetBox's tiles (DV-033): 2x2 racks given at their
// front-left tiles, seen from their faces, which a rack that says which way
// it faces stands at itself. Row N's face south, at NetBox's tiles as given;
// row S's face north, and their inventory puts them a tile east, which the
// row's shift=west puts right. So N01 and S01 stand level across a cold
// aisle, and tiles 3 and 4 are empty floor between each pair: where S01
// would reach, from D3, if nothing moved it. Worked out with the viewer's
// own modules and the page's own fit, then read off the canvas.
const SHIFT_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles',
  '    row N facing=south',
  '      rack N01 u=42 grid=B1 footprint=2x2',
  '      rack N02 u=42 grid=B5 footprint=2x2',
  '    row S facing=north shift=west',
  '      rack S01 u=42 grid=D3 footprint=2x2',
  '      rack S02 u=42 grid=D7 footprint=2x2',
].join('\n');

await test('shift=: racks moved by whole tiles, from above', async () => {
  await openLayout(SHIFT_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'front-left tiles, some shifted, load with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(SHIFT_HALL, true);
  const [n01, n02, s01] = ['D/H/N/N01', 'D/H/N/N02', 'D/H/S/S01'].map((k) => g.boxOf(k));
  eq([n01.x, n01.w], [s01.x, s01.w], 'worked out with the modules, N01 and S01 stand level');
  eq(g.model.byKey.get('D/H').tileView.aisles, [], 'and no aisle between them: none is marked (DV-056)');

  // On the canvas: S01 where it was moved to, and the floor where NetBox's
  // tile alone would have put its second column.
  // The middle of tile 3, in row A (empty floor) and in row D, each a
  // quarter of the way into the 2x2 racks beside them, clear of grid lines.
  const tile3 = n01.x + n01.w + (n02.x - (n01.x + n01.w)) / 4;
  const floor = await pixelAt(g.toScreen(tile3, n01.y + n01.h / 4));
  const inS01 = await pixelAt(g.toScreen(s01.x + s01.w / 4, s01.y + s01.h / 4));
  const d3 = await pixelAt(g.toScreen(tile3, s01.y + s01.h / 4));
  ok(unlike(inS01, floor) > 20, `S01 is drawn on tiles D1 to E2  (${inS01}, the floor on A3 ${floor})`);
  ok(unlike(d3, floor) < 12 && unlike(d3, inS01) > 20, `and tile D3, which it would cover from D3 had nothing moved it, is floor  (${d3})`);

  // The inspector shows both tiles, and what moved it.
  await page.mouse.click(g.centre('D/H/S/S01').x, g.centre('D/H/S/S01').y);
  await settle(250);
  const s01Text = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/^S01/.test(s01Text.trim()) && /tile\s+D2 · D3 on its line, moved 1 tile west by row S/.test(s01Text)
     && /covers\s+D1 to E2 · its front-left tile D2/.test(s01Text),
     `the inspector shows the tile S01 is drawn at, the one its line gives, and the tiles it covers  (${s01Text.slice(0, 400).replace(/\n/g, ' | ')})`);

  // A shift= that is not a direction is reported on its line.
  await openLayout(`${SHIFT_HALL}\n      rack S03 u=42 grid=D10 shift=sideways`);
  const report = await page.evaluate(() => document.querySelector('#editor-warnings').textContent);
  ok(/line 9: "S03": shift=sideways is not a direction/.test(report),
     `a shift= that is not a direction is reported on its line  (${report.slice(0, 200).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// A footprint from its row, each rack flush at its back (DV-033): two rows of
// racks 1070 mm deep on 600 mm tiles, the footprint said once on each row,
// facing each other across row C. Each rack's tile is its front left, and it
// runs back from there: its back on the far edge of its two tiles, and the
// 130 mm it leaves of a tile in front of it, by the aisle -- facing south and
// facing north alike. Column 3 is empty floor, to compare with.
const FLUSH_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles tile=600mm extent=A1..E3',
  '    row N facing=south footprint=600x1070mm',
  '      rack n1 u=42 grid=B1',
  '      rack n2 u=42 grid=B2',
  '    row S facing=north footprint=600x1070mm',
  '      rack s1 u=42 grid=D1',
  '      rack s2 u=42 grid=D2',
].join('\n');

await test('footprint= from a row, each rack flush at its back', async () => {
  await openLayout(FLUSH_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'a row\'s footprint= loads with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const { RACK_W } = await import(join(root, 'js/layout.js'));
  const g = await geometryOf(FLUSH_HALL, true);
  const room = g.boxOf('D/H');
  const { grid } = g.model.byKey.get('D/H').tileView;
  const tile = (i, j) => ({ x: room.x + grid.x + j * grid.colPitch, y: room.y + grid.y + i * grid.rowPitch, w: RACK_W, h: RACK_W });
  const [n1, s1] = ['D/H/N/n1', 'D/H/S/s1'].map((k) => g.boxOf(k));
  const [a1, b1, d1, e1] = [tile(0, 0), tile(1, 0), tile(3, 0), tile(4, 0)];
  ok(Math.abs(n1.y - a1.y) < 1e-6 && n1.y + n1.h < b1.y + b1.h - 5,
     `worked out with the modules, n1's back is on the top edge of A1, and its front short of B1's bottom  (${JSON.stringify(n1)}, A1 at ${a1.y})`);
  ok(Math.abs(s1.y + s1.h - (e1.y + e1.h)) < 1e-6 && s1.y > d1.y + 5,
     `and s1's back is on the bottom edge of E1, its front short of D1's top  (${JSON.stringify(s1)}, E1 ending ${e1.y + e1.h})`);

  // On the canvas: each rack, and the strip of its front tile it leaves.
  const floor = await pixelAt(g.toScreen(tile(1, 2).x + RACK_W / 2, tile(1, 2).y + RACK_W / 2));
  const inN1 = await pixelAt(g.toScreen(n1.x + n1.w / 2, n1.y + n1.h * 0.3));
  const inS1 = await pixelAt(g.toScreen(s1.x + s1.w / 2, s1.y + s1.h * 0.7));
  const n1Front = await pixelAt(g.toScreen(n1.x + n1.w / 2, (n1.y + n1.h + b1.y + b1.h) / 2));
  const s1Front = await pixelAt(g.toScreen(s1.x + s1.w / 2, (d1.y + s1.y) / 2));
  ok(unlike(inN1, floor) > 20 && unlike(inS1, floor) > 20, `both racks are drawn  (${inN1}, ${inS1}; the floor on B3 ${floor})`);
  ok(unlike(n1Front, inN1) > 20 && unlike(s1Front, inS1) > 20,
     `and the strip of tile each leaves at its front, by the aisle, is not rack  (${n1Front} before n1, ${s1Front} before s1)`);

  // The inspector: the tiles it covers, its front-left tile, and the row its
  // footprint comes from.
  await page.mouse.click(g.centre('D/H/S/s1').x, g.centre('D/H/S/s1').y);
  await settle(250);
  const text = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/^s1/.test(text.trim()) && /covers\s+D1 to E1 · its front-left tile D1 · footprint=600x1070mm from row S/.test(text),
     `the inspector shows the tiles s1 covers, its front-left tile, and the row its footprint comes from  (${text.slice(0, 400).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// A model whose name is a pattern (DV-049): A_HC_* gives rack A_HC_45 its
// footprint, and A_HC_8?, nearer, gives A_HC_80 its own, each over the row's.
// The inspector names the pattern each took its settings from, and says the
// footprint came from it.
const PATTERN_HALL = [
  'model A_HC_* footprint=600x1200mm',
  'model A_HC_8? footprint=800x1200mm',
  'dc D',
  '  room H layout=tiles tile=600mm',
  '    row R facing=south footprint=1x1',
  '      rack r45 u=42 grid=B1 model=A_HC_45',
  '      rack r80 u=42 grid=B3 model=A_HC_80',
].join('\n');

await test('a pattern model: its footprint, and the inspector names it', async () => {
  await openLayout(PATTERN_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'pattern models load with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(PATTERN_HALL, true);
  const [r45, r80] = ['D/H/R/r45', 'D/H/R/r80'].map((k) => g.boxOf(k));
  ok(r45.h > 1.5 * r45.w && r80.w > 1.25 * r45.w && r80.h > 1.5 * r45.w,
     `worked out with the modules, A_HC_45 is a tile across and two deep, A_HC_80 wider  (${JSON.stringify(r45)}, ${JSON.stringify(r80)})`);
  const read = async (k) => {
    await page.mouse.click(g.centre(k).x, g.centre(k).y);
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector').innerText);
  };
  const t45 = await read('D/H/R/r45');
  ok(/^r45/.test(t45.trim()) && /model\s+A_HC_\*, line 1: a pattern model=A_HC_45 matches/.test(t45)
    && /covers\s+A1 to B1 · its front-left tile B1 · footprint=600x1200mm from model A_HC_\*/.test(t45),
     `the inspector names the pattern r45 took its settings from, and its footprint  (${t45.slice(0, 400).replace(/\n/g, ' | ')})`);
  const t80 = await read('D/H/R/r80');
  ok(/^r80/.test(t80.trim()) && /model\s+A_HC_8\?, line 2: a pattern model=A_HC_80 matches/.test(t80)
    && /covers\s+A3 to B4 · its front-left tile B3 · footprint=800x1200mm from model A_HC_8\?/.test(t80),
     `and the nearer pattern r80 took  (${t80.slice(0, 400).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// apply rules (DV-050): one rule gives the A_HC_ racks a footprint, a later
// one gives A_HC_80 another, each over the row's. The inspector says which
// rule lines picked each rack and what it took from each.
const APPLY_HALL = [
  'apply kind=rack,id=A_HC_* footprint=600x1200mm +hc',
  'apply kind=rack,id=A_HC_8? footprint=800x1200mm',
  'dc D',
  '  room H layout=tiles tile=600mm',
  '    row R facing=south footprint=1x1',
  '      rack A_HC_45 u=42 grid=B1',
  '      rack A_HC_80 u=42 grid=B3',
].join('\n');

await test('apply rules: their footprints, and the inspector says what each rack took', async () => {
  await openLayout(APPLY_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'apply rules load with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(APPLY_HALL, true);
  const [a45, a80] = ['D/H/R/A_HC_45', 'D/H/R/A_HC_80'].map((k) => g.boxOf(k));
  ok(a45.h > 1.5 * a45.w && a80.w > 1.25 * a45.w && a80.h > 1.5 * a45.w,
     `worked out with the modules, A_HC_45 is a tile across and two deep, A_HC_80 wider  (${JSON.stringify(a45)}, ${JSON.stringify(a80)})`);
  const read = async (k) => {
    await page.mouse.click(g.centre(k).x, g.centre(k).y);
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector').innerText);
  };
  const t45 = await read('D/H/R/A_HC_45');
  ok(/^A_HC_45/.test(t45.trim()) && /applied\s+line 1: footprint=600x1200mm \+hc/.test(t45)
    && /covers\s+A1 to B1 · its front-left tile B1 · footprint=600x1200mm from apply line 1/.test(t45),
     `the inspector shows the rule A_HC_45 took its footprint and tag from  (${t45.slice(0, 400).replace(/\n/g, ' | ')})`);
  const t80 = await read('D/H/R/A_HC_80');
  ok(/^A_HC_80/.test(t80.trim()) && /applied\s+line 1: \+hc · line 2: footprint=800x1200mm/.test(t80)
    && /covers\s+A3 to B4 · its front-left tile B3 · footprint=800x1200mm from apply line 2/.test(t80),
     `and A_HC_80 the later rule's footprint, the earlier one's tag  (${t80.slice(0, 400).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// Where in its tiles a rack stands, flush= (DV-038): racks 800 mm wide and
// 1000 mm deep on 600 mm tiles, each covering two tiles by two. Row N says
// flush=right, so each rack in it stands on the right edge of its tiles, seen
// from its face -- facing south, the east edge -- and leaves its 400 mm of
// floor on its left; the room says flush=front, so each front is on the near
// edge of its tiles and the 200 mm left over is behind it. n2's own
// flush=left wins over its row's side, and keeps the room's front.
const SIDE_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles tile=600mm extent=A1..E6 flush=front',
  '    row N facing=south footprint=800x1000mm flush=right',
  '      rack n1 u=42 grid=B1',
  '      rack n2 u=42 grid=B4 flush=left',
].join('\n');

await test('flush=: a rack against the right edge and the front of its tiles', async () => {
  await openLayout(SIDE_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'flush= on a room, a row and a rack loads with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const { RACK_W } = await import(join(root, 'js/layout.js'));
  const g = await geometryOf(SIDE_HALL, true);
  const room = g.boxOf('D/H');
  const { grid } = g.model.byKey.get('D/H').tileView;
  const tile = (i, j) => ({ x: room.x + grid.x + j * grid.colPitch, y: room.y + grid.y + i * grid.rowPitch, w: RACK_W, h: RACK_W });
  const [n1, n2] = ['D/H/N/n1', 'D/H/N/n2'].map((k) => g.boxOf(k));
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const [a1, b2, a4, b4] = [tile(0, 0), tile(1, 1), tile(0, 3), tile(1, 3)];
  ok(near(n1.x + n1.w, b2.x + b2.w) && n1.x > a1.x + 5 && near(n1.y + n1.h, b2.y + b2.h) && n1.y > a1.y + 2,
     `worked out with the modules, n1's right side is on the east edge of A2 and B2, its front on B's bottom edge, and the floor it leaves is to its west and behind it  (${JSON.stringify(n1)}; A1 at ${a1.x}, ${a1.y}; B2 ending ${b2.x + b2.w}, ${b2.y + b2.h})`);
  ok(near(n2.x, a4.x) && near(n2.y + n2.h, b4.y + b4.h),
     `and n2, its own flush=left, stands on the west edge of A4, its front still on B's bottom edge  (${JSON.stringify(n2)}; A4 at ${a4.x})`);

  // On the canvas: inside n1 is rack; the strip it leaves to its west is not.
  const inN1 = await pixelAt(g.toScreen(n1.x + n1.w / 2, n1.y + n1.h / 2));
  const west = await pixelAt(g.toScreen((a1.x + n1.x) / 2, n1.y + n1.h / 2));
  const floor = await pixelAt(g.toScreen(tile(4, 5).x + RACK_W / 2, tile(4, 5).y + RACK_W / 2));
  ok(unlike(inN1, floor) > 20, `n1 is drawn  (${inN1}; the floor on E6 ${floor})`);
  ok(unlike(west, inN1) > 20, `and the 400 mm it leaves on its left, to the west, is not rack  (${west} beside n1, ${inN1} in it)`);

  // The inspector: the end and the side it stands on, and the lines they come from.
  await page.mouse.click(g.centre('D/H/N/n1').x, g.centre('D/H/N/n1').y);
  await settle(250);
  const text = await page.evaluate(() => document.querySelector('#inspector').innerText);
  // (Since DV-041 the flush row names the end and the side, and the stands
  // row what each is against: the edge of its tiles here, or a rack.)
  ok(/^n1/.test(text.trim()) && /flush\s+its front and its right side · flush=front from room Hall · flush=right from row N/.test(text)
     && /stands\s+its front against the edge of its tiles · its right side against the edge of its tiles/.test(text),
     `the inspector shows where n1 stands in its tiles, and the room and the row each half comes from  (${text.slice(0, 500).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// Which corner its tile is, anchor= (DV-040): row N names its racks by their
// back-right tiles, seen from their faces. Facing south, n1's grid=A2 is its
// back-right tile, so it covers A1 to B2 and stands on B1, as grid=B1 with no
// anchor= would; n2's own anchor=front-left wins. Row W faces east, so its
// footprint=1x2 is one tile wide, along the letters, and two deep, along the
// numbers: w1 covers E1 and E2, from its front-left tile E2.
const ANCHOR_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles tile=600mm extent=A1..F6',
  '    row N facing=south footprint=2x2 anchor=back-right',
  '      rack n1 u=42 grid=A2',
  '      rack n2 u=42 grid=B5 anchor=front-left',
  '    row W facing=east footprint=1x2',
  '      rack w1 u=42 front_grid=E2',
].join('\n');

await test('anchor=: racks named by their back-right tile, and an east-facing footprint, from above', async () => {
  await openLayout(ANCHOR_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'anchor= on a row and a rack, and front_grid=, load with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const { RACK_W } = await import(join(root, 'js/layout.js'));
  const g = await geometryOf(ANCHOR_HALL, true);
  const twin = await geometryOf(ANCHOR_HALL.replace('anchor=back-right', '').replace('grid=A2', 'grid=B1'), true);
  eq(g.boxOf('D/H/N/n1'), twin.boxOf('D/H/N/n1'), 'worked out with the modules, n1 is drawn exactly where grid=B1 with no anchor= draws it');
  const room = g.boxOf('D/H');
  const { grid } = g.model.byKey.get('D/H').tileView;
  const tileAt = (i, j) => g.toScreen(room.x + grid.x + j * grid.colPitch + RACK_W / 2, room.y + grid.y + i * grid.rowPitch + RACK_W / 2);
  const inspected = async (p) => {
    await page.mouse.click(p.x, p.y);
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector').innerText);
  };
  const named = (text) => (/^(\S+)/.exec(text.trim()) || [])[1];
  eq(await Promise.all([[0, 0], [0, 1], [1, 0], [1, 1]].map(async ([i, j]) => named(await inspected(tileAt(i, j))))).then((x) => x), ['n1', 'n1', 'n1', 'n1'],
     'clicked on A1, A2, B1 and B2, the page picks n1 on each');
  ok(named(await inspected(tileAt(0, 2))) !== 'n1', 'and not on A3, past its right side');

  // The inspector: the tiles it covers, the tile it stands on, the corner its
  // grid= names, and the row anchor= comes from.
  const n1 = await inspected(g.centre('D/H/N/n1'));
  ok(/^n1/.test(n1.trim()) && /covers\s+A1 to B2 · its front-left tile B1 · its back-right tile A2 from its grid= · anchor=back-right from row N · footprint=2x2 from row N/.test(n1),
     `the inspector shows the tiles n1 covers, its front-left tile, the corner its grid= names, and the row anchor= comes from  (${n1.slice(0, 500).replace(/\n/g, ' | ')})`);
  const n2 = await inspected(g.centre('D/H/N/n2'));
  ok(/^n2/.test(n2.trim()) && /covers\s+A5 to B6 · its front-left tile B5 · footprint=2x2 from row N/.test(n2) && !/back-right tile/.test(n2),
     `n2's own anchor=front-left wins: its grid= is its front-left tile  (${n2.slice(0, 500).replace(/\n/g, ' | ')})`);

  // Row W: one tile wide along the letters, two deep along the numbers.
  eq([named(await inspected(tileAt(4, 0))), named(await inspected(tileAt(4, 1)))], ['w1', 'w1'], 'facing east, w1 is picked on E1 and on E2');
  ok(named(await inspected(tileAt(5, 0))) !== 'w1', 'and not on F1: footprint=1x2 is one tile wide, along the letters');
  const w1 = await inspected(g.centre('D/H/W/w1'));
  ok(/covers\s+E1 to E2 · its front-left tile E2 · footprint=1x2 from row W/.test(w1) && /front_grid\s+E2\b/.test(w1),
     `the inspector shows the tiles w1 covers from its front_grid=  (${w1.slice(0, 500).replace(/\n/g, ' | ')})`);
}, { url: '?layout=examples/tiles.dc&view=plan' });

// The floor itself (DV-024): a hall whose line gives its outline -- an L, its
// corner C7 to D8 cut out -- a column, a door and a strip kept clear, and two
// CRAH units standing on its floor beside the racks: one a node, one a line
// of its own kind, crah. Worked out with the
// viewer's own modules and the page's own fit, then read off the canvas: the
// walls round the outline, the column on its tile, no floor past the
// outline, and each CRAH picked where it stands, from above and from the front.
const FLOOR_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles outline=A1..D6,A7..B8 columns=C3 doors=D2 nogo=A7..A8',
  '    row A',
  '      rack a1 u=42 grid=A1',
  '      rack a2 u=42 grid=A2',
  '      rack a3 u=42 grid=A3',
  '    row C',
  '      rack c1 u=42 grid=C1',
  '      rack c4 u=42 grid=C4',
  '    node CRAH1 role=crah u=40 grid=D4 footprint=2x1',
  '    crah CRAH2 u=40 grid=B7 footprint=2x1',
].join('\n');

await test('the floor itself: an outline, a column and CRAH units, from above', async () => {
  const { RACK_W, U_PX } = await import(join(root, 'js/layout.js'));
  // The example hall: its CRAH units stand along the top wall.
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'the example hall, with its floor, loads with no warning');
  await key('0');
  await settle(300);
  const ex = await geometryOf(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'), true);
  eq(await inspected(ex.centre('B42/HC42/CRAH1')), 'CRAH1', 'clicked where it stands, the page picks CRAH1');

  // A hall of its own.
  await openLayout(FLOOR_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'a hall with an outline, a column and two CRAHs loads with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(FLOOR_HALL, true);
  const hall = g.model.byKey.get('D/H');
  const room = g.boxOf('D/H');
  const { floor, grid } = hall.tileView;
  eq([grid.rows, grid.cols, floor.walls.length, floor.columns.length], [4, 8, 6, 1], 'worked out with the modules: four lines of eight tiles, six walls, a column');
  eq(await inspected(g.centre('D/H/CRAH1')), 'CRAH1', 'the page picks CRAH1 on D4, two tiles wide');
  const c1 = g.boxOf('D/H/CRAH1');
  eq(await inspected(g.toScreen(c1.x + c1.w - 8, c1.y + c1.h / 2)), 'CRAH1', 'and on D5, the second tile it covers');
  eq(await inspected(g.centre('D/H/CRAH2')), 'CRAH2', 'and CRAH2, a crah line of its own, on B7, in the narrow end of the hall');

  // Pixels: a tile's own box, in the room, and on the screen.
  const tile = (i, j) => ({ x: room.x + grid.x + j * grid.colPitch, y: room.y + grid.y + i * grid.rowPitch, w: RACK_W, h: RACK_W });
  const at = (b, fx, fy) => g.toScreen(b.x + b.w * fx, b.y + b.h * fy);
  // How many pixels in a tile's square (and a pixel round it) are not the
  // room's own colour: the floor's tiles are outlined, and nothing is drawn
  // past the outline.
  const marked = (b, bg) => page.evaluate(([x0, y0, x1, y1, ref]) => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const k = c.width / c.clientWidth;
    const px = (v, o) => Math.round((v - o) * k);
    const [ax, ay, bx, by] = [px(x0, r.left), px(y0, r.top), px(x1, r.left), px(y1, r.top)];
    const d = c.getContext('2d').getImageData(ax, ay, bx - ax, by - ay).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - ref[0]) + Math.abs(d[i + 1] - ref[1]) + Math.abs(d[i + 2] - ref[2]) > 8) n++;
    return n;
  }, [at(b, 0, 0).x - 2, at(b, 0, 0).y - 2, at(b, 1, 1).x + 2, at(b, 1, 1).y + 2, bg]);
  const bg = await pixelAt(at(tile(1, 4), 0.5, 0.5));
  ok(await marked(tile(1, 4), bg) > 20, 'an empty tile inside the outline is drawn as floor');
  eq(await marked(tile(3, 7), bg), 0, 'the corner cut out of the outline is not: D8 is drawn as nothing');
  const column = await pixelAt(at(tile(2, 2), 0.25, 0.5));
  ok(unlike(column, bg) > 40, `the column on C3 is drawn solid  (${column}, the floor ${bg})`);
  // The wall down the side of the cut-out corner, between C6 and C7.
  const side = floor.walls.find((w) => w.x0 === w.x1 && w.x0 > grid.x + 5 * grid.colPitch && w.x0 < grid.x + 7 * grid.colPitch);
  ok(!!side, 'worked out with the modules, a wall runs down beside the cut-out corner');
  const wall = await pixelAt(g.toScreen(room.x + side.x0, room.y + (side.y0 + side.y1) / 2));
  ok(unlike(wall, bg) > 60, `and the page draws it  (${wall}, the floor ${bg})`);
  const nogo = await pixelAt(at(tile(0, 6), 0.1, 0.9));
  ok(unlike(nogo, bg) > 12, `the strip kept clear is tinted  (${nogo})`);

  // From the front: the CRAH units are cabinets on their tiles, beside the racks.
  await key('p');
  await settle(300);
  eq((await planButton()).text, 'Plan view', 'from the front');
  await key('0');
  await settle(300);
  const f = await geometryOf(FLOOR_HALL, false);
  const cab = f.boxOf('D/H/CRAH1');
  // Two tiles across, it is two tiles wide from the front (DV-041).
  const fpitch = f.model.byKey.get('D/H').tileView.grid.colPitch;
  eq([cab.w, cab.h], [2 * fpitch - (fpitch - RACK_W), 40 * U_PX], 'worked out with the modules, CRAH1 is a cabinet 40U tall and two tiles wide');
  eq(await inspected(f.centre('D/H/CRAH1')), 'CRAH1', 'and the page picks it there');
  await key('p');
  await settle(300);

  // A rack on the column, or past the outline, is reported, and drawn.
  await openLayout(`${FLOOR_HALL}\n    rack x3 u=42 grid=C3\n    rack x8 u=42 grid=D8`);
  const report = await page.evaluate(() => document.querySelector('#editor-warnings').textContent);
  ok(/line 12: rack "x3" is on tile C3 in room "H" \(layout=tiles\), where columns= puts a column -- drawn there all the same/.test(report)
     && /line 13: rack "x8" is on tile D8 in room "H" \(layout=tiles\), which is outside its outline -- drawn there all the same/.test(report),
     `a rack on a column, and one past the outline, are reported  (${report.slice(0, 300).replace(/\n/g, ' | ')})`);
  await key('0');
  await settle(300);
  const x = await geometryOf(`${FLOOR_HALL}\n    rack x3 u=42 grid=C3\n    rack x8 u=42 grid=D8`, true);
  eq(await inspected(x.centre('D/H/x8')), 'x8', 'and the page draws x8 where its line says');
}, { url: '?layout=examples/tiles.dc&view=plan' });

// Cable trays round the walls (DV-032): a hall of its own with two trays,
// one overhead on the line of tiles against the walls and one under the
// floor a line in from it. Worked out with the viewer's own modules and the
// page's own fit, then clicked and read off the canvas: each tray picked on
// its band, with what it is and its run in the inspector, tinted from above,
// and not drawn from the front.
const TRAY_HALL = [
  'dc D',
  '  room H name="Hall" layout=tiles tile=600mm extent=A1..E10',
  '    tray T1 name="Data tray" perimeter=1 width=600mm',
  '    tray T2 name="Power tray" perimeter=2 width=300mm level=underfloor',
  '    row C',
  '      rack c4 u=42 grid=C4',
  '      rack c7 u=42 grid=C7',
].join('\n');

await test('cable trays round the walls: from above, picked, and not from the front', async () => {
  const inspector = () => page.evaluate(() => document.querySelector('#inspector').innerText);
  const pickText = async (p) => {
    await page.mouse.click(p.x, p.y);
    await settle(250);
    return (await inspector()).replace(/\s+/g, ' ');
  };
  // The example hall: its overhead tray, PT1, round the walls.
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'the example hall, with its tray, loads with no warning');
  await key('0');
  await settle(300);
  const ex = await geometryOf(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'), true);
  const pt1 = ex.model.byKey.get('B42/HC42/PT1');
  const left = pt1.band.rects.find((r) => r.h > r.w && r.x === 0);
  const onPt1 = await pickText(ex.toScreen(pt1.box.x + left.x + left.w / 2, pt1.box.y + left.y + left.h * 0.6));
  ok(/\bPT1\b/.test(onPt1) && /on the line of tiles against the walls · 300 mm wide · overhead/.test(onPt1) && /19\.2 m round room Hall HC/.test(onPt1),
     `clicked on its band down the west wall, the page picks PT1: 300 mm wide, overhead, 19.2 m round the hall  (${onPt1.slice(0, 240)})`);

  // A hall of its own.
  await openLayout(TRAY_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'a hall with two trays loads with no warning');
  eq((await planButton()).text, 'Front view', 'still from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(TRAY_HALL, true);
  const [t1, t2] = ['D/H/T1', 'D/H/T2'].map((k) => g.model.byKey.get(k));
  eq(g.model.byKey.get('D/H').tileView.trays.map((t) => t.el.id), ['T1', 'T2'], 'worked out with the modules, both are drawn from above');
  // The middle of a run down the west side of each band: clear of its name, which is along the top.
  const westOf = (t) => {
    const r = t.band.rects.find((q) => q.h > q.w && q.x === 0);
    return g.toScreen(t.box.x + r.x + r.w / 2, t.box.y + r.y + r.h / 2);
  };
  const onT1 = await pickText(westOf(t1));
  ok(/\bT1\b/.test(onT1) && /on the line of tiles against the walls · 600 mm wide · overhead/.test(onT1) && /15\.6 m round room Hall\b/.test(onT1),
     `the page picks T1 on its band: 600 mm wide, overhead, 15.6 m round  (${onT1.slice(0, 240)})`);
  const onT2 = await pickText(westOf(t2));
  ok(/\bT2\b/.test(onT2) && /on the 2nd line of tiles from the walls · 300 mm wide · under the floor/.test(onT2) && /10\.8 m round room Hall\b/.test(onT2),
     `and T2 on its, one line in: under the floor, 10.8 m round  (${onT2.slice(0, 240)})`);
  eq(await inspected(g.centre('D/H/C/c4')), 'c4', 'a rack inside the trays is still picked on its tile');
  // Pixels: the tray's band is tinted; the floor in the middle, inside both, is not.
  const middle = g.boxOf('D/H/C/c4');
  const floorPx = await pixelAt(g.toScreen(middle.x + middle.w * 1.5 + 2, middle.y + middle.h / 2));
  const bandPx = await pixelAt(westOf(t1));
  ok(unlike(bandPx, floorPx) > 12, `T1's band is tinted  (${bandPx}, the floor ${floorPx})`);

  // From the front: no tray, and the racks where they would be without one.
  const drawnWith = await (async () => {
    await key('p');
    await settle(300);
    await key('0');
    await settle(300);
    return drawnCount();
  })();
  eq((await planButton()).text, 'Plan view', 'from the front');
  const f = await geometryOf(TRAY_HALL, false);
  eq([f.boxOf('D/H/T1'), f.boxOf('D/H/T2')], [null, null], 'worked out with the modules, neither tray is drawn from the front');
  eq(await inspected(f.centre('D/H/C/c4')), 'c4', 'and the page picks c4 where it stands');
  const bare = TRAY_HALL.split('\n').filter((l) => !/perimeter=/.test(l)).join('\n');
  const nf = await geometryOf(bare, false);
  eq(f.boxOf('D/H/C/c7'), nf.boxOf('D/H/C/c7'), 'the trays take no room: c7 is where it is in the hall without them');
  await openLayout(bare);
  await key('0');
  await settle(300);
  eq(await drawnCount(), drawnWith, 'and the page draws as many from the front without them as with them');
}, { url: '?layout=examples/tiles.dc&view=plan' });

// Hot and cold aisles from the front (DV-026): the same aisles as from above,
// tinted in the gaps where their empty rows of tiles are drawn, a line of
// racks tall. Where each is drawn is worked out with the viewer's own modules
// and the page's own fit, then read off the canvas: the middle of five spots
// along each, so a cable crossing one of them does not decide it.
await test('facing=: hot and cold aisles from the front', async () => {
  eq(await planButton(), { text: 'Plan view', disabled: false, pressed: 'false', hidden: false, shown: true }, 'the example hall opens from the front');
  await key('0');
  await settle(300);
  const blue = (p) => p[2] - p[0];
  const tintOf = async (g, room, a) => {
    const spots = [];
    for (const k of [1, 2, 3, 4, 5]) {
      spots.push(blue(await pixelAt(g.toScreen(room.x + a.name.x + (a.name.w * k) / 6, room.y + a.name.y + a.name.h * 0.15))));
    }
    return spots.sort((p, q) => p - q)[2];
  };
  const floorOf = async (g, room) => blue(await pixelAt(g.toScreen(room.x + 4, room.y + room.h - 4)));

  const ex = await geometryOf(readFileSync(join(root, 'examples/tiles.dc'), 'utf8'), false);
  const exHall = ex.model.all.find((el) => el.tileView);
  const [s] = exHall.tileView.aisles;
  eq([exHall.tiles.aisles.map((a) => `${a.at} ${a.kind}`), s.kind], [['S150..S158 cold'], 'cold'], 'worked out with the modules, its row S is a cold aisle from the front too');
  const exCold = await tintOf(ex, exHall.box, s);
  const exFloor = await floorOf(ex, exHall.box);
  ok(faint(exCold - exFloor), `and the page tints it a faint blue  (${exCold} in it, ${exFloor} on the room's floor)`);

  // A hall of its own, its aisles marked by hand: B cold, D hot, F left as floor.
  await openLayout(MARKED_HALL);
  eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'a hall of facing rows, its aisles marked, loads with no warning');
  eq((await planButton()).text, 'Plan view', 'still from the front');
  await key('0');
  await settle(300);
  const g = await geometryOf(MARKED_HALL, false);
  const room = g.boxOf('D/H');
  const aisles = g.model.byKey.get('D/H').tileView.aisles;
  eq(aisles.map((a) => a.kind), ['cold', 'hot'], 'worked out with the modules: B cold and D hot, as their lines say');
  const f1 = await tileF1(false);
  const tints = async () => {
    const [cold, hot, plain] = [await tintOf(g, room, aisles[0]), await tintOf(g, room, aisles[1]), await tintOf(g, room, f1)];
    const floor = await floorOf(g, room);
    ok(faint(cold - floor), `the cold aisle is tinted a faint blue  (${cold}, the floor ${floor})`);
    ok(faint(floor - hot), `the hot aisle a faint red  (${hot})`);
    ok(Math.abs(plain - floor) < 5, `and F1, which no line marks, is left as floor  (${plain})`);
  };
  await tints();
  // The light look tints them as faintly (DV-030).
  await inLight(tints);
  const rowA = g.boxOf('D/H/A');
  const rowC = g.boxOf('D/H/C');
  eq([room.y + aisles[0].box.y, room.y + aisles[0].box.y + aisles[0].box.h], [rowA.y + rowA.h, rowC.y],
     'the cold aisle fills the gap between rows A and C');

  // Their names (DV-030): no larger on the screen than a door's or a no-go
  // area's, FLOOR_NAME_MAX, and in a softened, see-through ink. 1.77.0 wrote
  // them in a solid ink at 0.6 of the room the aisle gives them, up to
  // TEXT_MAX (30 pixels). From the front, fitted, an aisle is a line of
  // racks tall: room enough that the new name reaches its cap, so the old
  // one would have stood half as tall again or more. What the page writes is
  // caught as it writes it, and how tall the cold aisle's name stands is
  // read off the canvas.
  const { FLOOR_NAME_MAX } = await import(join(root, 'js/render.js'));
  const names = await aisleNames();
  const sizes = names.map((n) => `${n.text} ${n.px.toFixed(1)}px ink ${n.ink}`).join(', ');
  eq([...new Set(names.map((n) => n.text.split(' ')[0]))].sort(), ['cold', 'hot'], `the cold aisle and the hot one are named  (${sizes})`);
  ok(names.every((n) => n.px <= FLOOR_NAME_MAX + 0.01) && names.some((n) => n.px >= FLOOR_NAME_MAX - 0.01),
     `each name as large as a door's at most, ${FLOOR_NAME_MAX} pixels, which they reach here  (${sizes})`);
  ok(names.every((n) => n.ink <= 0.7), `in a see-through ink  (${sizes})`);
  const n = aisles[0].name;
  const tall = await inkTall(g.toScreen(room.x + n.x + 2, room.y + n.y + 2), g.toScreen(room.x + n.x + n.w - 2, room.y + n.y + n.h - 2));
  ok(tall > 4 && tall <= FLOOR_NAME_MAX, `and the cold aisle's name stands no taller than that on the canvas  (${tall} px)`);
}, { url: '?layout=examples/tiles.dc&view=front' });

// Aisles marked by hand (DV-056): examples/tiles.dc marks its cold aisle,
// row S, with a #~aisle line, and nothing else on its floor is tinted,
// whichever way its racks face. A #~aisle line added in the editor tints its
// tiles and names them, and the room's inspector lists every aisle; a hot=
// on a rack changes nothing. Worked out with the modules, then read off the
// canvas, from above and from the front.
for (const [view, asPlan] of [['from above', true], ['from the front', false]]) {
  await test(`#~aisle (DV-056): aisles marked by hand in examples/tiles.dc, ${view}`, async () => {
    await key('0');
    await settle(300);
    const text = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
    const g = await geometryOf(text, asPlan);
    eq(g.model.all.find((el) => el.tileView).tileView.aisles.map((a) => a.kind), ['cold'],
       'worked out with the modules: one aisle, the cold one its #~aisle line marks');
    eq([...new Set((await aisleNames()).map((n) => n.text))], ['cold aisle'], 'and the page names it, and no hot aisle');

    // Q156, the floor behind R156, and the strip kept clear along U153 to
    // U156, marked hot in the editor: Q156 is where the tint can be read
    // (row U is under the cable tray from above), and the strip has room
    // for its name from the front, where one tile is too narrow for any.
    const blue = (p) => p[2] - p[0];
    // A quarter of the way down the hot aisle's tile, clear of its name.
    const q156 = (geo) => {
      const hall = geo.model.all.find((el) => el.tileView);
      const at = hall.tileView.aisles.find((a) => a.kind === 'hot').rects[0];
      return { hall, point: geo.toScreen(hall.box.x + at.x + at.w / 2, hall.box.y + at.y + at.h / 4) };
    };
    const marked = text.replace('    #~aisle S150..S158 cold', '    #~aisle S150..S158 cold\n    #~aisle Q156 hot\n    #~aisle U153..U156 hot');
    await openLayout(marked);
    eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'a #~aisle line added in the editor is no warning');
    await key('0');
    await settle(300);
    const after = await geometryOf(marked, asPlan);
    const spot = q156(after);
    eq(spot.hall.tileView.aisles.map((a) => a.kind), ['hot', 'cold', 'hot'], 'worked out with the modules: Q156 hot, the cold aisle in row S, and U153 to U156 hot');
    const floor = await pixelAt(after.toScreen(spot.hall.box.x + 4, spot.hall.box.y + spot.hall.box.h - 4));
    const tinted = await pixelAt(spot.point);
    ok(faint(blue(floor) - blue(tinted)), `the page tints Q156 a faint red  (${tinted}, the floor ${floor})`);
    const names = (await aisleNames()).map((n) => n.text);
    ok(names.includes('cold aisle') && names.some((n) => /^hot a/.test(n)), `and names it  (${names.join(', ')})`);
    // The floor under an aisle is the room's: a click there picks the room,
    // and its inspector lists the aisles marked on it.
    eq(await inspected(spot.point), 'Hall', 'a click on the aisle picks the room');
    const inspector = await page.evaluate(() => document.querySelector('#inspector').innerText);
    ok(/aisles\s+S150\.\.S158 cold · Q156 hot · U153\.\.U156 hot/.test(inspector),
       `and the room's inspector lists its aisles, as their lines give them  (${inspector.replace(/\n/g, ' | ').slice(0, 400)})`);

    // hot= on R156: an attribute like any other, no warning, and no aisle.
    const hotted = text.replace('grid=R156', 'grid=R156 hot=front');
    await openLayout(hotted);
    eq(await page.evaluate(() => document.querySelector('#editor-warnings').textContent), '', 'hot= on R156 loads with no warning');
    await key('0');
    await settle(300);
    const plain = await geometryOf(hotted, asPlan);
    eq(plain.model.all.find((el) => el.tileView).tileView.aisles.map((a) => a.kind), ['cold'], 'worked out with the modules: and tints nothing');
    const untinted = await pixelAt(spot.point);
    ok(!faint(blue(floor) - blue(untinted)) && blue(untinted) - blue(tinted) > 8, `Q156 is floor  (${untinted}, where marked hot it was ${tinted})`);
  }, { url: `?layout=examples/tiles.dc&view=${asPlan ? 'plan' : 'front'}` });
}

// Export plan (DV-025): the tile rooms saved as a drawing. What the page
// saves is exactly what js/floorplan.js -- which tests/run.mjs checks line by
// line -- makes of the same file, so here it is the wiring that is tested:
// the menu, the file's name, the download, and that nothing on top of the
// layout reaches the drawing.
const exportControl = () => page.evaluate(() => {
  const s = document.querySelector('#btn-export');
  return { value: s.value, disabled: s.disabled, title: s.title };
});
const exportPlan = async (format) => {
  await viewMenu(true);
  const [saved] = await Promise.all([page.waitForEvent('download'), page.selectOption('#btn-export', format)]);
  return { name: saved.suggestedFilename(), text: readFileSync(await saved.path(), 'utf8') };
};

await test('Export plan: the tile rooms as a DXF, a PDF and an SVG sheet', async () => {
  const { parseLayout: parse } = await import(join(root, 'js/parse.js'));
  const { floorPlan, toDXF, toPDF, toSVG, today } = await import(join(root, 'js/floorplan.js'));
  const before = await exportControl();
  eq([before.value, before.disabled], ['', false], 'a layout with a tile room offers Export plan');
  const dxf = await exportPlan('dxf');
  eq(dxf.name, 'HC42-floor-plan.dxf', 'the DXF is saved as the room’s floor plan');
  // The date is the page's today; the suite's clock may have just passed midnight.
  const date = (/\b\d{4}-\d{2}-\d{2}\b/.exec(dxf.text) || [])[0];
  ok(date === today() || date === today(new Date(Date.now() - 864e5)), `dated today  (${date})`);
  const plan = floorPlan(parse(readFileSync(join(root, 'examples/tiles.dc'), 'utf8')), { date, file: 'examples/tiles.dc' });
  ok(dxf.text === toDXF(plan), 'byte for byte the DXF the module makes of the same file');
  eq((await exportControl()).value, '', 'and the menu reads Export plan… again');
  const svg = await exportPlan('svg');
  eq(svg.name, 'HC42-floor-plan.svg', 'the SVG sheet, likewise');
  ok(svg.text === toSVG(plan), 'byte for byte the module’s SVG');
  const pdf = await exportPlan('pdf');
  eq(pdf.name, 'HC42-floor-plan.pdf', 'and the PDF');
  ok(pdf.text === toPDF(plan), 'byte for byte the module’s PDF');
  ok(/\n8\nTRAYS\n/.test(dxf.text) && dxf.text.includes('\nDATA TRAY (PT1) 300 L=19200\n') && svg.text.includes('<g id="trays"'),
     'with the example\'s cable tray on its layer, named with its width and its run');

  // Results, the filter and the view change nothing.
  await drop('r.tsv', '!test temp_c unit=C\ntemp_c\tAI_HC_42_R154_73\t61.2\n');
  await settle(400);
  ok((await cardNames()).length > 0, 'results loaded on top');
  await page.fill('#filter', 'R154');
  await settle(300);
  await key('p');
  await settle(300);
  eq((await planButton()).text, 'Front view', 'filtered, and seen from above');
  ok((await exportPlan('dxf')).text === dxf.text && (await exportPlan('svg')).text === svg.text && (await exportPlan('pdf')).text === pdf.text,
     'and the files are the same as before');

  // Rooms that need two sheets: one DXF holding both, two SVGs, and the
  // report says which room is on which.
  await openLayout(['dc D', '  room H1 layout=tiles', '    rack a grid=A1', '    rack b grid=B4',
    '  room BIG layout=tiles extent=A1..Z60', '    rack z grid=Z60'].join('\n'));
  const grab = async (format, wait) => {
    const got = [];
    const onSave = (d) => got.push(d);
    page.on('download', onSave);
    await viewMenu(true);
    await page.selectOption('#btn-export', format);
    await page.waitForTimeout(wait);
    page.off('download', onSave);
    return Promise.all(got.map(async (d) => ({ name: d.suggestedFilename(), text: readFileSync(await d.path(), 'utf8') })));
  };
  const two = await grab('dxf', 600);
  eq([two.map((f) => f.name), ['1 OF 2', '2 OF 2'].every((t) => two[0].text.includes(`\n${t}\n`))],
     [['D-floor-plan.dxf'], true], 'two sheets: one DXF, holding both');
  const chip = await page.evaluate(() => document.querySelector('#notices-btn').hidden);
  await page.click('#notices-btn');                  // a note, not a warning: the report waits to be opened
  const notices = await page.evaluate(() => document.querySelector('#notices').innerText);
  await page.click('#notices-btn');
  eq(chip, false, 'the chip shows there is a report');
  ok(/Export plan: 2 sheets of A3, side by side in one DXF/.test(notices) && /sheet 2: BIG at 1:100/.test(notices),
     `and the report says so, sheet by sheet  (${notices.slice(0, 200).replace(/\n/g, ' | ')})`);
  const pages = await grab('svg', 1500);
  eq(pages.map((f) => [f.name, /<title>Floor plan: [^<]*, sheet (\d) of 2<\/title>/.exec(f.text)?.[1]]),
     [['D-floor-plan-1.svg', '1'], ['D-floor-plan-2.svg', '2']], 'and an SVG a sheet, numbered');
  const book = await grab('pdf', 600);
  eq([book.map((f) => f.name), book.map((f) => /\/Count (\d+)/.exec(f.text)?.[1])], [['D-floor-plan.pdf'], ['2']], 'and one PDF, a page a sheet');

  // A tile room with nothing on its floor: reported, nothing saved.
  await openLayout('dc E\n  room H layout=tiles\n    row A\n');
  let saved = false;
  const onDownload = () => { saved = true; };
  page.on('download', onDownload);
  await viewMenu(true);
  await page.selectOption('#btn-export', 'dxf');
  // Real time, not settle(): a download is told to this process after the
  // page has finished with it, so a quiet page proves nothing was saved
  // only once the news would have had time to arrive.
  await page.waitForTimeout(400);
  page.off('download', onDownload);
  const report = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(!saved && /Export plan: nothing stands on a tile in room H/.test(report),
     `a tile room with nothing in it is reported, and nothing saved  (${report.slice(0, 160).replace(/\n/g, ' | ')})`);
  eq((await exportControl()).value, '', 'the menu reads Export plan… again');

  // No tile room, no Export plan.
  await open(`?layout=examples/small.dc`);
  const off = await exportControl();
  ok(off.disabled && /has none/.test(off.title), `a layout with no tile room has it off, saying why  (${off.title})`);
}, { url: '?layout=examples/tiles.dc' });

// Labels (DV-034): label= on an element, drawn after its name, and #~label
// lines, drawn over the tiles they name. What the canvas is given to write is
// read off the page's own fillText calls during the redraw an action causes;
// where each thing is comes from the viewer's own modules, as above.
const textsDrawn = async (action) => {
  await page.evaluate(() => {
    if (!window.__texts) {
      window.__texts = [];
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        window.__texts.push(String(text));
        return fill.call(this, text, ...rest);
      };
    }
    window.__texts.length = 0;
  });
  await action();
  await settle(300);
  return page.evaluate(() => [...new Set(window.__texts)]);
};
const wheelAt = (p, times) => page.evaluate(([x, y, n]) => {
  const c = document.querySelector('#view');
  for (let i = 0; i < n; i++) c.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: x, clientY: y, bubbles: true }));
}, [p.x, p.y, times]);
const zoomHere = () => page.locator('#inspector button', { hasText: 'Zoom here' }).click();
// The label, whole or cut short to fit (a piece of it and an ellipsis).
const showsLabel = (texts, label) => texts.some((t) => t === label || (t.endsWith('…') && t.length > 4 && label.startsWith(t.slice(0, -1))));
const LABELS_DC = readFileSync(join(root, 'examples/labels.dc'), 'utf8');

await test('labels: words of your own, on elements and on the floor', async () => {
  ok(await page.evaluate(() => document.querySelector('#notices').hidden), 'examples/labels.dc loads with no warning');

  // From the front: a rack's label= after its name, in the inspector under it.
  const f = await geometryOf(LABELS_DC, false);
  eq(await inspected(f.centre('B7/H1/B/B3')), 'B3', 'rack B3 is picked from the front');
  eq(await page.evaluate(() => document.querySelector('#inspector .label')?.textContent), 'Do not power off',
     'the inspector shows its label, from its #~detail line, under its name');
  let texts = await textsDrawn(zoomHere);
  ok(texts.includes('B3') && showsLabel(texts, 'Do not power off'), `fitted to B3, its label is drawn after its name  (${texts.join(' | ')})`);
  ok(texts.filter((t) => showsLabel([t], 'Production')).length <= 1 && texts.filter((t) => showsLabel([t], 'Do not power off')).length === 1,
     'each label is drawn for its own element only: B3\'s once, the row\'s not on its racks');

  // Closed, the rack keeps its label.
  texts = await textsDrawn(() => page.locator('#inspector button', { hasText: 'Collapse' }).click());
  ok(texts.some((t) => /^B3\s+\[\+5\]$/.test(t)) && showsLabel(texts, 'Do not power off'),
     `closed, B3 shows its count and, tall and narrow, its label on a line of its own  (${texts.join(' | ')})`);
  await page.locator('#inspector button', { hasText: 'Expand' }).click();
  await settle(300);

  // A floor label from the front: in its line of tiles, row C, between the racks.
  const cold = f.model.byKey.get('B7/H1').tileView.labels.find((l) => l.at === 'C1..C10').box;
  const hall = f.boxOf('B7/H1');
  await key('0');
  await settle(300);
  texts = await textsDrawn(() => wheelAt(f.toScreen(hall.x + cold.x + cold.w / 2, hall.y + cold.y + cold.h / 2), 7));
  ok(texts.includes('Cold aisle H1-C'), `from the front, the cold aisle's label is drawn in row C, {room} made H1  (${texts.join(' | ')})`);

  // From above: every floor label, and the room's and the row's own.
  await key('p');
  await settle(300);
  texts = await textsDrawn(() => key('0'));
  for (const label of ['Customer X cage', 'Production', 'Cold aisle H1-C', 'Hot aisle', 'Cable route', 'Spare']) {
    ok(texts.includes(label), `from above, "${label}" is drawn`);
  }
  ok(!texts.some((t) => /^(cold|hot) aisle$/.test(t)), `and no aisle names itself where a label already does  (${texts.join(' | ')})`);
  const g = await geometryOf(LABELS_DC, true);
  eq(await inspected(g.centre('B7/H1/B/B3')), 'B3', 'B3 is picked on its square from above');
  texts = await textsDrawn(zoomHere);
  ok(texts.includes('Do not power off'), `fitted to it from above, its label is drawn whole  (${texts.join(' | ')})`);

  // A floor label is not something to pick: the floor under one is the room's,
  // and the room lists its floor labels. Their boxes are the room's own.
  await key('0');
  await settle(300);
  const room = g.boxOf('B7/H1');
  const onFloor = (at) => {
    const b = g.model.byKey.get('B7/H1').tileView.labels.find((l) => l.at === at).box;
    return g.toScreen(room.x + b.x + b.w / 2, room.y + b.y + b.h / 2);
  };
  eq(await inspected(onFloor('D10')), 'Hall', 'a click on the spare tile, past the end of row D, picks the room, not the label');
  eq(await inspected(onFloor('A12..F12')), 'Hall', 'and one on the cable route likewise');
  const inspector = await page.evaluate(() => document.querySelector('#inspector').innerText);
  ok(/Customer X cage/.test(inspector) && /floor labels\s+C1\.\.C10 Cold aisle H1-C · A1\.\.A10 Hot aisle · E1\.\.E10 Hot aisle · A12\.\.F12 Cable route · D10 Spare/.test(inspector),
     `the room's inspector shows its label and lists its floor labels  (${inspector.replace(/\n/g, ' | ').slice(0, 300)})`);
  ok(/aisles\s+C1\.\.C10 cold · A1\.\.A10 hot · E1\.\.E10 hot/.test(inspector),
     `and the aisles its #~aisle lines mark (DV-056)  (${inspector.replace(/\n/g, ' | ').slice(0, 400)})`);

  // Labels are searched; each is its element's own.
  const found = async (term) => {
    await page.fill('#filter', term);
    await settle(300);
    return page.evaluate(() => document.querySelector('#filter-count').textContent);
  };
  ok(/^1 \//.test(await found('power off')), 'searching for words of a label finds its element');
  ok(/^1 \//.test(await found('Production')), 'and a row\'s label finds the row, not the racks in it');
  await page.fill('#filter', '');

  // Without the #~label lines, the aisles name themselves again.
  await openLayout(LABELS_DC.split('\n').filter((line) => !/#~label/.test(line)).join('\n'));
  texts = await textsDrawn(() => key('0'));
  ok(texts.includes('cold aisle') && !texts.includes('Cold aisle H1-C'), `with no floor labels, the cold aisle is named as before  (${texts.join(' | ')})`);
}, { url: '?layout=examples/labels.dc' });

// layout=tiles above the room (DV-029): written once on the dc's line, every
// room beneath it is a tile room -- the Plan view button is on, P draws the
// rooms from above, and the inspector on a room names the line its tiles
// come from, as it names the row a rack's front comes from.
await test('layout=tiles on the dc line: every room beneath it a tile room', async () => {
  const SITE = ['dc D name=Site layout=tiles tile_start=bottom-right', '  room H name=Hall', '    rack a u=42 grid=A1', '    rack b u=42 grid=B3',
    '  room K name=Kage tile=24in', '    rack c u=42 grid=A2'].join('\n');
  await openLayout(SITE);
  eq(await planButton(), { text: 'Plan view', disabled: false, pressed: 'false', hidden: false, shown: true }, 'the Plan view button is on, with no room line saying layout=tiles');
  await key('p');
  await settle(300);
  eq((await planButton()).text, 'Front view', 'P draws the rooms from above');
  await key('0');
  await settle(300);
  const g = await geometryOf(SITE, true);
  ok(g.model.byKey.get('D/H').tileView && g.model.byKey.get('D/K').tileView, 'both rooms laid out by their tiles, worked out with the modules');
  eq([await inspected(g.centre('D/H/b')), await inspected(g.centre('D/K/c'))], ['b', 'c'], 'and each rack is picked on its square');
  // A room picked on its floor, clear of its racks: the inspector says the
  // dc line made it a tile room, and gave where tile A1 is.
  const floorOf = async (key) => {
    const r = g.boxOf(key);
    const kids = g.model.byKey.get(key).children.map((c) => c.box);
    for (let fy = 0.1; fy < 1; fy += 0.1) {
      for (let fx = 0.05; fx < 1; fx += 0.1) {
        const x = r.x + r.w * fx;
        const y = r.y + r.h * fy;
        if (kids.some((b) => x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4)) continue;
        const p = g.toScreen(x, y);
        await page.mouse.click(p.x, p.y);
        await settle(200);
        const text = await page.evaluate(() => document.querySelector('#inspector').innerText);
        if (/^Hall|^Kage/.test(text.trim())) return text;
      }
    }
    return '';
  };
  const hall = await floorOf('D/H');
  ok(/floor\s+tiles · from dc Site · tile_start=bottom-right from dc Site/.test(hall),
     `the inspector on room H names the dc line its tiles and tile_start= come from  (${hall.slice(0, 300).replace(/\n/g, ' | ')})`);
  ok(!/layout\s+tiles/.test(hall), 'and layout= is not among its own attributes');
  const kage = await floorOf('D/K');
  ok(/floor\s+tiles · from dc Site · tile_start=bottom-right from dc Site/.test(kage) && !/tile=24in from/.test(kage),
     `and on room K, whose own tile=24in is its own  (${kage.slice(0, 300).replace(/\n/g, ' | ')})`);
  const report = await page.evaluate(() => document.querySelector('#editor-warnings').textContent);
  ok(!/layout=tiles/.test(report), `and nothing is reported about layout=tiles  (${report.slice(0, 160)})`);
  // With DV-028 (1.77.1): a layout=tiles with no room line beneath it makes
  // no tile room, so it brings no Plan view button.
  await openLayout(['dc D name=Site layout=tiles', '  hall X', '    rack a u=42'].join('\n'));
  const none = await planButton();
  eq([none.hidden, none.shown], [true, false], 'layout=tiles on a dc with no room line beneath it: no Plan view button');
});

// ------------------------------------------------------------------ colour by (DV-031)
// Every device coloured by its group, chosen in the Colour by section, with
// a key of the groups: read back off the canvas, the key, the inspector and
// the tree, in both themes, under an overlay, edited by hand, and off again
// drawing exactly what it drew before.
const COLOUR_HALL = [
  'dc D',
  '  row A',
  '    rack r[1..2] u=10',
  '      node tor at=10 role=tor',
  '      node u[1..6] role=server',
  '  row B',
  '    rack s u=10',
  '      node leaf[1..4] role=leaf u=2',
  '      node own role=leaf color=#abcdef u=2',
].join('\n');
fixtures.set('/fx/colour.dc', COLOUR_HALL);
const { GROUP_COLORS } = await import(join(root, 'js/groups.js'));
const { THEME: CANVAS } = await import(join(root, 'js/render.js'));
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const close = (a, hex, tol = 6) => unlike(a, rgbOf(hex)) <= tol;
const canvasImage = () => page.evaluate(() => document.querySelector('#view').toDataURL());
const colourKey = () => page.evaluate(() => [...document.querySelectorAll('#colour-by .colour-row')]
  .map((r) => [r.querySelector('.colour-name').firstChild.textContent, r.querySelector('.colour-count').textContent]));
const colourBy = async (value) => {
  await page.selectOption('#colour-by select', value);
  await settle(300);
};
// A point in a device clear of its outline and of the name in its middle.
const inDevice = (g, key) => {
  const b = g.boxOf(key);
  return g.toScreen(b.x + b.w * 0.12, b.y + b.h / 2);
};

await test('colour by: the floor, the key, the inspector and the tree, and off again as before', async () => {
  eq(await page.evaluate(() => document.querySelector('#colour-by').children.length), 0, 'with no layout, there is no Colour by section');
  await openLayout(COLOUR_HALL);
  await key('0');
  await settle(300);
  const g = await geometryOf(COLOUR_HALL, false);
  const before = await canvasImage();
  const plain = await pixelAt(inDevice(g, 'D/A/r1/u3'));
  const rowA = g.boxOf('D/A');
  const band = g.toScreen(rowA.x + rowA.w - 4, rowA.y + 2);
  const bandBefore = await pixelAt(band);
  // The plain device fill of the blueprint (DV-044), THEMES.dark.leafFill.
  ok(close(plain, CANVAS.leafFill), `colour by off: a server is the plain device fill  (${plain})`);
  eq(await page.evaluate(() => [...document.querySelectorAll('#colour-by select option')].map((o) => o.textContent)),
     ['off', 'kind', 'name', 'role='], 'the choices: off, kind, name and role= (no tag: no device has one)');

  await colourBy('role');
  eq(await colourKey(), [['server', '12'], ['leaf', '5'], ['tor', '2']], 'by role: the key lists each group and its devices, most first');
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u3')), GROUP_COLORS.dark[0]), 'a server is drawn in the first colour');
  ok(close(await pixelAt(inDevice(g, 'D/B/s/leaf2')), GROUP_COLORS.dark[1]), 'a leaf in the second');
  ok(close(await pixelAt(inDevice(g, 'D/A/r2/tor')), GROUP_COLORS.dark[2]), 'a tor in the third');
  ok(close(await pixelAt(inDevice(g, 'D/B/s/own')), '#abcdef'), 'and the leaf with its own color= in that: its own colour wins');
  const bandOn = await pixelAt(band);
  ok(unlike(bandOn, bandBefore) > 8 && bandOn[2] > bandOn[0], `row A’s band takes a tinge of its servers’ blue  (${bandBefore} -> ${bandOn})`);
  const swatch = await page.evaluate(() => {
    const row = [...document.querySelectorAll('#tree .tree-row')].find((r) => r.querySelector('.tree-name').textContent === 'u3');
    return row && row.querySelector('.tree-swatch') ? getComputedStyle(row.querySelector('.tree-swatch')).backgroundColor : null;
  });
  eq(swatch, `rgb(${rgbOf(GROUP_COLORS.dark[0]).join(', ')})`, 'the Structure tree shows u3’s colour beside its name');
  eq(await page.evaluate(() => document.querySelector('#colour-by .fold-note').textContent), 'role · 3 groups', 'folded, the section still says what it colours by');

  await colourBy('');
  eq(await canvasImage(), before, 'off again, the floor is drawn exactly as before it was on');
  eq(await page.evaluate(() => document.querySelectorAll('#tree .tree-swatch').length), 0, 'and the tree has no swatches');

  await colourBy('name');
  eq(await colourKey(), [['u#', '12'], ['leaf#', '4'], ['tor', '2'], ['own', '1']], 'by name: the numbers taken out, u1..u6 one group');
  await colourBy('role');

  // The inspector says where a colour comes from.
  const said = async (key) => {
    await page.mouse.click(...Object.values(inDevice(g, key)));
    await settle(250);
    return page.evaluate(() => document.querySelector('#inspector .colour-from')?.textContent || '');
  };
  eq(await said('D/A/r1/u3'), 'role=server (colour by role)', 'the inspector: a server’s colour is its group’s');
  eq(await said('D/B/s/own'), '#abcdef — its own color=, which colour by does not change', 'and the leaf’s own');

  // The other theme: the same slots, stepped for the light floor.
  await page.click('#btn-theme');
  await settle(300);
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u3')), GROUP_COLORS.light[0]), 'light theme: a server is in the light step of the same colour');
  eq(await page.evaluate(() => document.querySelector('#colour-by input[type=color]').value), GROUP_COLORS.light[0], 'and the key says so');
  await page.click('#btn-theme');
  await settle(300);
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u3')), GROUP_COLORS.dark[0]), 'dark again, the dark one');

  // Readings paint over every other colour: the groups step aside.
  await drop('reading.tsv', '!test alpha unit=A\nalpha\tD/A/r1/u3\t21\nalpha\tD/A/r1/u4\t25\n');
  await settle(500);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await settle(300);
  const read = await pixelAt(inDevice(g, 'D/A/r1/u3'));
  ok(!close(read, GROUP_COLORS.dark[0]), `with an overlay shown, a server is drawn in its reading’s colour  (${read})`);
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u5')), CANVAS.leafFill), 'and one with no reading plain, not in its group’s colour');
  ok(/Not drawn while an overlay is shown/.test(await page.evaluate(() => document.querySelector('#colour-by').innerText)),
     'the Colour by section says the groups are not drawn while an overlay is');
  await page.click('#overlays .btnrow button');                 // Hide all
  await settle(300);
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u5')), GROUP_COLORS.dark[0]), 'the overlays hidden, the groups are back');

  // A colour chosen by hand: drawn, kept, and given back with Reset.
  await page.evaluate(() => {
    const input = document.querySelector('#colour-by .colour-row input[type=color]');
    input.value = '#ff0000';
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle(300);
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u5')), '#ff0000'), 'servers given red in the key are drawn red');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('dcviewer.colours'))), { role: { server: '#ff0000' } }, 'and it is kept');
  ok(close(await pixelAt(inDevice(g, 'D/B/s/leaf2')), GROUP_COLORS.dark[0]), 'leaf takes the first automatic colour, which server no longer holds');
  await open('?layout=fx/colour.dc&colorby=role');
  await settle(400);
  await key('0');
  await settle(300);
  eq(await page.evaluate(() => document.querySelector('#colour-by select').value), 'role', '?colorby=role opens coloured by role');
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u5')), '#ff0000'), 'and next visit, the servers are still red');
  await page.click('#colour-by .btnrow button');                // Reset colours
  await settle(300);
  ok(close(await pixelAt(inDevice(g, 'D/A/r1/u5')), GROUP_COLORS.dark[0]), 'Reset colours: the first colour again');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('dcviewer.colours'))), {}, 'and nothing kept');
});

await test('colour by: ?colorby= that no device has, and the plan view', async () => {
  const notices = await page.evaluate(() => document.querySelector('#notices').innerText);
  ok(/\?colorby=nosuch: no device here has nosuch= -- every device is drawn plain/.test(notices),
     `a ?colorby= no device has is reported  (${notices.slice(0, 200).replace(/\n/g, ' | ')})`);
  ok(/No device has nosuch=/.test(await page.evaluate(() => document.querySelector('#colour-by').innerText)), 'and the section says so');

  // From above, a rack is one block: the colour of the group most of its devices are in.
  await open('?layout=examples/tiles.dc&view=plan&colorby=role');
  await settle(400);
  await key('0');
  await settle(300);
  const text = readFileSync(join(root, 'examples/tiles.dc'), 'utf8');
  const g = await geometryOf(text, true);
  const rack = g.model.all.find((el) => el.kind === 'rack' && el.children.filter((c) => c.attrsEff.role === 'server').length > 1);
  const b = rack.box;
  const share = await page.evaluate(([p, q, hex]) => {
    const c = document.querySelector('#view');
    const r = c.getBoundingClientRect();
    const k = c.width / c.clientWidth;
    const x = Math.round((p.x - r.left) * k);
    const y = Math.round((p.y - r.top) * k);
    const d = c.getContext('2d').getImageData(x, y, Math.max(1, Math.round((q.x - p.x) * k)), Math.max(1, Math.round((q.y - p.y) * k))).data;
    const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    let hit = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - want[0]) + Math.abs(d[i + 1] - want[1]) + Math.abs(d[i + 2] - want[2]) < 12) hit++;
    return hit / (d.length / 4);
  }, [g.toScreen(b.x, b.y), g.toScreen(b.x + b.w, b.y + b.h), GROUP_COLORS.dark[0]]);
  ok(share > 0.4, `from above, rack ${rack.id} is drawn in its servers’ colour  (${Math.round(share * 100)}% of its square)`);
  eq((await colourKey())[0][0], 'server', 'the biggest group, server, first in the key');
}, { url: '?layout=examples/small.dc&colorby=nosuch' });

// ------------------------------------------------------------------ the look (DV-044)

// The top bar holds at every width a window is likely to have: nothing in it
// runs past it, nothing sits on anything else, and the filter's count stands
// beside its text, never over it -- the flaw that started this ticket
// ("te1,157 elements" at 1440 px).
await test('the top bar at 1024, 1280, 1440 and 1920 px: nothing past it, nothing overlapping', async () => {
  try {
    for (const width of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await settle(200);
      const got = await page.evaluate(() => {
        const box = (el) => { const r = el.getBoundingClientRect(); return { id: el.id || el.className, l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const seen = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
        const bar = box(document.querySelector('#topbar'));
        const items = [document.querySelector('.brand'), document.querySelector('.filterwrap'),
          ...document.querySelector('.topactions').children].filter((el) => seen(el) && !el.classList.contains('sep')).map(box);
        const inField = ['#filter', '#filter-count', '.keycap'].map((s) => box(document.querySelector(s)));
        return { bar, items, inField, count: document.querySelector('#filter-count').textContent };
      });
      const over = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5;
      const out = got.items.filter((i) => i.l < got.bar.l - 0.5 || i.r > got.bar.r + 0.5 || i.t < got.bar.t - 0.5 || i.b > got.bar.b + 0.5);
      eq(out.map((i) => i.id), [], `${width} px: every control inside the bar`);
      const pairs = [];
      got.items.forEach((a, i) => got.items.slice(i + 1).forEach((b) => { if (over(a, b)) pairs.push(`${a.id}/${b.id}`); }));
      eq(pairs, [], `${width} px: no two of its ${got.items.length} controls overlap`);
      const [field, count, keycap] = got.inField;
      ok(/elements/.test(got.count) && !over(field, count) && !over(count, keycap) && count.l >= field.r - 0.5,
         `${width} px: the count, "${got.count}", stands beside the filter's text`);
    }
  } finally {
    await page.setViewportSize({ width: 1280, height: 720 });
  }
}, { url: '?layout=examples/tiles.dc&results=examples/small-results.tsv' });

// The empty sheet says what the viewer is and offers the examples; it goes
// as soon as there is a layout, whichever way it came, and is back once the
// viewer is empty again.
const welcome = () => page.evaluate(() => {
  const w = document.querySelector('#welcome');
  return { hidden: w.hidden, shown: w.getClientRects().length > 0 && getComputedStyle(w).display !== 'none' };
});
await test('the welcome sheet: there when empty, gone with a layout from a file, a URL or Edit layout', async () => {
  eq(await welcome(), { hidden: false, shown: true }, 'the empty viewer shows it');
  const cards = await page.evaluate(() => [...document.querySelectorAll('#welcome-examples a.example')]
    .map((a) => a.querySelector('.example-name').textContent));
  const { EXAMPLES } = await import(join(root, 'js/examples.js'));
  eq(cards, EXAMPLES.map((e) => e.name), 'with a card for every example, in order');
  eq(await page.evaluate(() => document.querySelector('#welcome-version').textContent), VERSION, `and the version, ${VERSION}, in its title block`);

  await drop('small.dc', LAYOUT);
  await settle(500);
  eq((await welcome()).shown, false, 'a layout dropped on it: gone');
  page.once('dialog', (d) => d.accept());
  await page.click('#btn-restart');
  await settle(400);
  eq((await welcome()).shown, true, 'Restart: back');

  await page.click('#welcome [data-welcome="edit"]');
  await settle(200);
  ok(await page.evaluate(() => !document.querySelector('#editor').hidden), '"Write one" opens Edit layout');
  eq((await welcome()).shown, false, 'and the sheet steps aside for the editor');
  await page.evaluate((t) => {
    const ta = document.querySelector('#editor-text');
    ta.value = t;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }, 'dc D\n  rack r1\n');
  await settle(500);
  await page.click('#btn-edit');
  await settle(200);
  eq((await welcome()).shown, false, 'a layout typed, the editor closed: still gone');

  await open('?layout=examples/small.dc');
  eq((await welcome()).shown, false, '?layout=: never there once it has loaded');
});

// Each example opens as a shared address would, with nothing to warn of,
// and draws; the sheet then goes.
await test('every example on the welcome sheet opens, with no warning, and draws', async () => {
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('#welcome-examples a.example')].map((a) => a.getAttribute('href')));
  ok(hrefs.length >= 8, `${hrefs.length} examples`);
  for (const href of hrefs) {
    await open(href, { most: 60_000 });
    await page.waitForFunction(() => /^[1-9][\d,]* elements/.test(document.querySelector('#statusinfo').textContent), null, { timeout: 60_000 })
      .catch(() => {});
    const got = await page.evaluate(() => ({
      status: document.querySelector('#statusinfo').textContent.slice(0, 40),
      warned: document.querySelector('#notices-btn').classList.contains('warn'),
      welcome: getComputedStyle(document.querySelector('#welcome')).display !== 'none' && !document.querySelector('#welcome').hidden,
    }));
    ok(/^[1-9][\d,]* elements · [1-9]/.test(got.status) && !got.warned && !got.welcome,
       `${href}: drawn, with no warning, and the sheet gone  (${JSON.stringify(got)})`);
  }
});

// Nothing redraws while nothing changes. How often the frame is drawn is
// counted by the status line, which each drawn frame writes again; the zoom
// is read off it too, as the reader sees it.
const framesOver = (ms) => page.evaluate((ms) => new Promise((done) => {
  let n = 0;
  const watch = new MutationObserver(() => { n++; });
  watch.observe(document.querySelector('#statusinfo'), { childList: true, characterData: true, subtree: true });
  setTimeout(() => { watch.disconnect(); done(n); }, ms);
}), ms);
const zoomNow = () => page.evaluate(() => Number((/zoom ([\d.]+)×/.exec(document.querySelector('#statusinfo').textContent) || [])[1]));

await test('Fit glides, unless reduced motion is asked for; and nothing is drawn once it has landed', async () => {
  // Reduced motion, as for the whole suite: Fit jumps, in the frame after.
  await key('0');
  await settle(300);
  const fitted = await zoomNow();
  ok(fitted > 0, `fitted at ${fitted}×`);
  await page.mouse.move(640, 360);
  await page.mouse.wheel(0, -600);
  await settle(300);
  ok(await zoomNow() > fitted * 1.5, 'zoomed in');
  await page.click('#btn-fit');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  eq(await zoomNow(), fitted, 'with reduced motion, Fit is there at once');
  await settle(300);
  eq(await framesOver(1000), 0, 'and with nothing moving, no frame is drawn over a second');

  // Motion allowed: Fit flies, a frame a step, lands exactly, and stops.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    // Clicking Fit left the mouse on the top bar: back over the sheet.
    await page.mouse.move(640, 360);
    await page.mouse.wheel(0, -600);
    await settle(300);
    const { GLIDE_MS } = await import(join(root, 'js/render.js'));
    const path = await page.evaluate((ms) => new Promise((done) => {
      const zoom = () => Number((/zoom ([\d.]+)×/.exec(document.querySelector('#statusinfo').textContent) || [])[1]);
      const seen = [zoom()];
      const t0 = performance.now();
      const step = () => {
        seen.push(zoom());
        if (performance.now() - t0 < ms + 300) requestAnimationFrame(step);
        else done(seen);
      };
      document.querySelector('#btn-fit').click();
      requestAnimationFrame(step);
    }), GLIDE_MS);
    const distinct = new Set(path).size;
    ok(distinct >= 4, `with motion, Fit glides: ${distinct} zooms on the way  (${path.join(' ')})`);
    ok(path.every((v, i) => i === 0 || v <= path[i - 1]), 'zooming out the whole way, never back in');
    eq(path[path.length - 1], fitted, 'and lands where a jump would have');
    eq(await framesOver(1000), 0, 'and once it has landed, nothing more is drawn');
    // A wheel turned while it flies takes over: the glide stops there.
    await page.mouse.move(640, 360);
    await page.mouse.wheel(0, -600);
    await settle(300);
    await page.evaluate(() => document.querySelector('#btn-fit').click());
    await page.mouse.wheel(0, -300);
    await settle(600);
    ok(await zoomNow() !== fitted, `a wheel turned while it flies ends the glide where the reader left it  (${await zoomNow()}×)`);
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }
}, { url: '?layout=examples/small.dc' });

// What a reading's colour is, the canvas draws (DV-044): not tinted by the
// depth a rack is drawn with, nor by the glow round what is picked, in
// either look. The rack is tall so each server is a few pixels high: the
// size at which a glow inside the box would reach the middle of it.
const TALL_RACK = [
  'dc T',
  '  room R',
  '    row A',
  '      rack r1 u=100',
  '        node s[01..10] role=server',
].join('\n');
await test('a reading is drawn in exactly its colour, with depth and the selection glow, in both looks', async () => {
  await openLayout(TALL_RACK);
  await drop('reading.tsv', '!test heat unit=C min=0 max=100\nheat\tT/R/A/r1/s05\t40\nheat\tT/R/A/r1/s06\t90\n');
  await settle(500);
  await page.locator('#overlays .overlay-head input[type=checkbox]').first().check();
  await key('0');
  await settle(400);
  const g = await geometryOf(TALL_RACK, false);
  const { DEPTH_PX } = await import(join(root, 'js/render.js'));
  const rack = g.boxOf('T/R/A/r1');
  ok(rack.w * g.scale >= DEPTH_PX, `the rack is drawn with depth: ${Math.round(rack.w * g.scale)} px across`);
  const s05 = g.boxOf('T/R/A/r1/s05');
  ok(s05.h * g.scale < 10, `a server is ${s05.h * g.scale} px high, inside the reach of the glow`);
  await page.mouse.click(g.centre('T/R/A/r1/s05').x, g.centre('T/R/A/r1/s05').y);
  await settle(300);
  eq(await page.evaluate(() => (/^(\S+)/.exec(document.querySelector('#inspector').innerText.trim()) || [])[1]), 's05', 'the server is picked');
  const dot = await page.evaluate(() => {
    const d = document.querySelector('#inspector .reading .dot');
    return d ? getComputedStyle(d).backgroundColor : '';
  });
  ok(/^rgb/.test(dot), `the inspector shows its reading's colour  (${dot})`);
  const want = (dot.match(/\d+/g) || []).slice(0, 3).map(Number);
  const at = { x: g.toScreen(s05.x + s05.w * 0.5, 0).x, y: g.centre('T/R/A/r1/s05').y };
  const dark = await pixelAt(at);
  ok(unlike(dark, want) <= 3, `dark: picked, it is drawn ${dark}, its colour ${want}`);
  await page.click('#btn-theme');
  await settle(400);
  try {
    const light = await pixelAt(at);
    ok(unlike(light, want) <= 3, `light: drawn ${light}, the same colour ${want}`);
  } finally {
    await page.click('#btn-theme');
    await settle(200);
    await page.evaluate(() => localStorage.removeItem('dcviewer.theme'));
  }
});

// Every control can be reached from the keyboard, and shows where the focus
// is: the top bar in order, the View menu's switches once it is open, and
// the welcome sheet's buttons and examples.
await test('every control is reached by Tab, with a focus ring to see', async () => {
  const ring = () => page.evaluate(() => {
    const a = document.activeElement;
    const st = getComputedStyle(a);
    // The filter's ring is drawn round its whole field, icon and count too.
    const field = a.id === 'filter' ? getComputedStyle(a.closest('.filterwrap')).boxShadow : 'none';
    return { id: a.id || a.getAttribute('data-welcome') || (a.classList.contains('example') ? 'example' : a.tagName),
      ring: (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 1) || field !== 'none' };
  });
  const walk = async (from, n) => {
    await page.focus(from);
    const out = [await ring()];
    for (let i = 0; i < n; i++) {
      await page.keyboard.press('Tab');
      out.push(await ring());
    }
    return out;
  };
  const bar = await walk('#filter', 7);
  eq(bar.map((s) => s.id), ['filter', 'btn-plan', 'btn-fit', 'btn-view', 'btn-edit', 'btn-load', 'btn-theme', 'btn-restart'],
     'the top bar, in the order it reads');
  eq(bar.filter((s) => !s.ring).map((s) => s.id), [], 'each with its focus ring');
  await page.focus('#btn-view');
  await page.keyboard.press('Enter');
  await settle(100);
  const menu = [];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    menu.push(await ring());
  }
  eq(menu.map((s) => s.id), ['opt-hide', 'opt-values', 'opt-tiles', 'opt-pack', 'btn-export'], 'Enter opens the View menu, and Tab goes through it');
  eq(menu.filter((s) => !s.ring).map((s) => s.id), [], 'each with its focus ring');
  await page.keyboard.press('Escape');
  await settle(100);
  ok(await page.evaluate(() => document.querySelector('#view-pop').hidden && document.activeElement.id === 'btn-view'),
     'Escape closes it, the focus back on its button');
  const was = (await planButton()).pressed;
  const other = was === 'true' ? 'false' : 'true';
  await page.focus('#btn-plan');
  await page.keyboard.press('Enter');
  await settle(300);
  eq((await planButton()).pressed, other, 'the Front and Plan switch turns with Enter, as one button');
  await page.keyboard.press('Space');
  await settle(300);
  eq((await planButton()).pressed, was, 'and back with Space');

  await open('');
  const sheet = await walk('#welcome [data-welcome="edit"]', 2);
  eq(sheet.map((s) => s.id), ['edit', 'load', 'example'], 'on the empty sheet: Write one, Load files, then the examples');
  eq(sheet.filter((s) => !s.ring).map((s) => s.id), [], 'each with its focus ring');
}, { url: '?layout=examples/tiles.dc' });

// ------------------------------------------------------------------ the project site
// The Pages site (DV-042), built as the Pages workflow builds it, with a
// blank picture standing in for each one site/shots.mjs takes there, and
// served as Pages serves it: from a folder named for the repository, with
// 404.html for anything else. The landing page and every demo link it has
// must load with no request failing and nothing logged as an error, and the
// viewer each demo opens must come up with its layout drawn.
if (!process.env.BROWSER_ONLY || 'the project site'.includes(process.env.BROWSER_ONLY)) {
  current = 'the project site';
  const t = performance.now();
  const { buildSite } = await import(join(root, 'site/build.mjs'));
  const dir = mkdtempSync(join(tmpdir(), 'dcviz-site-'));
  const FOLDER = '/datacenter_visualization/';
  const types = { ...MIME, '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.dxf': 'image/vnd.dxf' };
  const site = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = path.startsWith(FOLDER) ? join(dir, normalize(path.slice(FOLDER.length - 1))) : null;
    if (file && existsSync(file) && !extname(file)) file = join(file, 'index.html');
    if (!file || !file.startsWith(dir) || !existsSync(file)) {
      res.writeHead(404, { 'content-type': 'text/html' });
      res.end(readFileSync(join(dir, '404.html')));
      return;
    }
    res.writeHead(200, { 'content-type': types[extname(file)] || 'text/plain' });
    res.end(readFileSync(file));
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    buildSite({ out: dir, stub: true });
    await new Promise((done) => site.listen(0, '127.0.0.1', done));
    const origin = `http://127.0.0.1:${site.address().port}`;
    const home = `${origin}${FOLDER}`;
    const p = await context.newPage();
    const said = [];
    const elsewhere = [];
    p.on('console', (msg) => { if (msg.type() === 'error') said.push(`console: ${msg.text()}`); });
    p.on('pageerror', (err) => said.push(`thrown: ${err.message}`));
    p.on('requestfailed', (req) => said.push(`failed: ${req.url()}`));
    p.on('response', (r) => { if (r.status() >= 400) said.push(`${r.status()}: ${r.url()}`); });
    p.on('request', (req) => { if (!req.url().startsWith(origin) && !req.url().startsWith('data:')) elsewhere.push(req.url()); });

    await p.goto(home, { waitUntil: 'networkidle' });
    // Every lazy picture: scrolled past, so each is asked for.
    await p.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 20)); }
      window.scrollTo(0, 0);
    });
    await p.waitForLoadState('networkidle');
    eq(said, [], 'the landing page loads, every picture and file on it, with nothing failed or logged');
    eq(elsewhere, [], 'and asks nothing of any other site');
    ok((await p.title()).startsWith('Datacenter Layout Viewer'), 'its title says what it is');
    eq(await p.evaluate(() => document.querySelector('.stamp b').textContent), VERSION, `it shows version ${VERSION}`);

    // The first screen says what it is and both ways to run it.
    const firstScreen = await p.evaluate(() => [...document.querySelectorAll('h1, pre.cmd')].map((el) => {
      const r = el.getBoundingClientRect();
      return [el.textContent.trim().split('\n')[0], r.bottom <= innerHeight];
    }));
    eq(firstScreen.map(([, seen]) => seen), [true, true, true], `the name and both ways to run it are on the first screen  (${JSON.stringify(firstScreen)})`);

    // From the keyboard: the first Tab is the way past the header.
    await p.keyboard.press('Tab');
    eq(await p.evaluate(() => document.activeElement.className), 'skip', 'the first Tab lands on the skip link');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(100);
    ok(await p.evaluate(() => location.hash === '#demos'), 'and Enter goes to the examples');

    // The sequence: playable, and its buttons step it.
    const before = await p.evaluate(() => [...document.querySelectorAll('.flipbook .frame')].findIndex((f) => f.classList.contains('on')));
    await p.click('.flipbook .prev');
    const after = await p.evaluate(() => [...document.querySelectorAll('.flipbook .frame')].findIndex((f) => f.classList.contains('on')));
    ok(before >= 0 && after === (before + 8) % 9, `‹ shows the frame before  (${before} -> ${after})`);
    await p.click('.flipbook .script li:nth-child(3) button');
    ok(await p.evaluate(() => document.querySelectorAll('.flipbook .frame')[2].classList.contains('on')
      && document.querySelector('.flipbook .script li:nth-child(3)').classList.contains('on')), 'a line of the script shows the frame it makes');

    // Light and dark, and a phone's width.
    const paper = () => p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    await p.emulateMedia({ colorScheme: 'light' });
    const light = await paper();
    await p.emulateMedia({ colorScheme: 'dark' });
    const dark = await paper();
    ok(light !== dark, `the page follows prefers-color-scheme  (light ${light}, dark ${dark})`);
    await p.setViewportSize({ width: 375, height: 800 });
    await p.waitForTimeout(100);
    const wide = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(wide[0] <= wide[1], `at a phone's width nothing runs off the side  (${wide.join(' > ')})`);
    await p.setViewportSize({ width: 1440, height: 900 });

    // A path the site does not have gets its 404 page.
    const missing = await p.goto(`${home}no/such/page`);
    eq(missing.status(), 404, 'a missing page answers 404');
    ok(/Not on this sheet/.test(await p.textContent('h1')), 'with the site\'s own 404 page');

    // Every demo: the viewer on the site, with that example drawn.
    await p.goto(home, { waitUntil: 'networkidle' });
    const demos = await p.evaluate(() => [...document.querySelectorAll('a[href^="viewer/?"]')].map((a) => a.href));
    ok(demos.length >= 6, `the page links to its examples  (${demos.length})`);
    for (const url of [...new Set(demos)]) {
      said.length = 0;
      const name = url.slice(url.indexOf('?'));
      await p.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });
      await p.waitForFunction(() => window.__dcLayoutViewer === 'ready', null, { timeout: 60_000 });
      await p.waitForFunction(() => /^[1-9][\d,]* elements/.test(document.querySelector('#statusinfo').textContent), null, { timeout: 60_000 })
        .catch(() => {});
      const status = await p.evaluate(() => document.querySelector('#statusinfo').textContent);
      ok(/^[1-9][\d,]* elements/.test(status), `${name}: the viewer draws the example  (${status.slice(0, 40)})`);
      eq(said, [], `${name}: with nothing failed or logged`);
      eq(await p.evaluate(() => document.querySelector('#version').textContent.replace(/^v/, '')), VERSION, `${name}: the viewer's About says ${VERSION}`);
      if (url.includes('view=plan')) ok(await p.evaluate(() => document.querySelector('#btn-plan').getAttribute('aria-pressed') === 'true'), `${name}: in the plan view`);
    }
  } catch (err) {
    failures++;
    count++;
    console.error(`  FAIL  the project site: threw -- ${String(err).split('\n')[0]}`);
  } finally {
    await context.close();
    site.close();
    rmSync(dir, { recursive: true, force: true });
    clock.tests.push([performance.now() - t, 'the project site']);
    current = '';
  }
}

// ------------------------------------------------------------------ done

await finish();
