// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The pictures on the project site: node site/shots.mjs OUT
//
// Every screenshot on the site is taken here, from the repository's own
// examples, by the viewer as it is in this checkout. Nothing is retaken by
// hand and no picture is committed: the Pages workflow runs this before
// every publish, so a change to the viewer is in the next set of pictures,
// and a change that breaks a step here fails the workflow instead of
// publishing a stale or broken picture.
//
// It writes, into OUT:
//   NAME-dark.png, NAME-light.png    one per entry in SHOTS, at 2x
//   type-NN-dark.png, -light.png     the frames of TYPING, the editor
//                                    being written while the plan follows
//   shots.json                       each picture's size and, for SHOTS
//                                    with callouts, where on it each
//                                    numbered part is (build.mjs draws the
//                                    balloons from it, so they point at the
//                                    real control however the page moves)
//
// The book's figures (datacenter-layout-viewer/figures.mjs in
// MartinGallagher-code/books, at the viewer commit it pins) are taken with
// the same browser, server and waiting, imported from here rather than
// copied: keep loadChromium, quiet, serve, SHOTS and TYPING, or move the
// book's pin knowingly.
//
// Playwright is found the way tests/browser.mjs finds it, and is never a
// dependency of the repository. Like that suite, it serves the checkout
// over http, because the viewer is ES modules and a file:// URL loads none.

import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The size every screenshot is taken at, in CSS pixels; the files are twice that. */
export const VIEWPORT = { width: 1440, height: 900 };
export const SCALE = 2;
export const THEMES = ['dark', 'light'];

// Each shot: the URL it opens (relative to the viewer), what it does before
// the picture, and its callouts. A callout names a control by selector; at
// is which point of it the leader starts from, and dx/dy where the balloon
// sits from there, in CSS pixels of the viewport.
export const SHOTS = [
  {
    name: 'front',
    url: '?layout=examples/gallery/ai-cluster/hall.dc&results=examples/gallery/ai-cluster/results.tsv&tiles=off',
    what: 'the gallery AI training hall with its results: the front view, tiles off, one overlay on',
    async before(page) {
      // An overlay on, so the picture shows results painted on the racks.
      await page.locator('#overlays input[type=checkbox]').nth(1).check();
    },
    callouts: [
      { n: 1, sel: '#filter', at: 'left', dx: 30, dy: 70, label: 'Filter' },
      { n: 2, sel: '#tree', at: 'center', dx: 90, dy: 40, label: 'Structure' },
      { n: 3, sel: '#viewwrap', at: 'center', dx: -40, dy: -260, label: 'Floor plan' },
      { n: 4, sel: '#overlays', at: 'left', dx: -70, dy: 10, label: 'Overlays' },
      { n: 5, sel: '#nets', at: 'left', dx: -70, dy: 20, label: 'Networks' },
      { n: 6, sel: '#statusinfo', at: 'center', dx: 60, dy: -60, label: 'Status bar' },
    ],
  },
  {
    name: 'plan',
    url: '?layout=examples/tiles.dc&view=plan',
    what: 'tiles.dc from above: hot and cold aisles, the cable tray, the door and the no-go strip',
    callouts: [
      { n: 1, sel: '#btn-plan', at: 'bottom', dx: 10, dy: 120, label: 'Front and Plan' },
      // The tiles switch and Export plan are in the View menu (DV-044).
      { n: 2, sel: '#btn-view', at: 'bottom', dx: 40, dy: 110, label: 'View menu' },
    ],
  },
  {
    name: 'editor',
    url: '?layout=examples/tiles.dc&view=plan',
    what: 'Edit layout open on tiles.dc, the cursor on the line of row R, its racks outlined on the plan',
    async before(page) {
      await page.click('#btn-edit');
      await quiet(page);
      await page.click('#btn-fit');
      await quiet(page);
      // The cursor on row R's line: what it makes is outlined on the map.
      // A line that is not in the file would leave nothing outlined and the
      // picture would say nothing, so that stops the run.
      const found = await page.evaluate((line) => {
        const ta = document.querySelector('#editor-text');
        const at = ta.value.indexOf(line);
        if (at < 0) return false;
        ta.focus();
        ta.setSelectionRange(at + line.length, at + line.length);
        const before = ta.value.slice(0, at).split('\n').length - 1;
        ta.scrollTop = Math.max(0, (before - 3) * (parseFloat(getComputedStyle(ta).lineHeight) || 18));
        ta.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'End' }));
        return true;
      }, 'row R facing=south');
      if (!found) throw new Error('editor: the line "row R facing=south" is not in examples/tiles.dc');
    },
    callouts: [
      { n: 1, sel: '#editor-text', at: 'center', dx: 120, dy: 40, label: 'The file, as text' },
      { n: 2, sel: '#editor-summary', at: 'top', dx: 30, dy: -60, label: 'Tally and warnings' },
      { n: 3, sel: '#editor-syntax', at: 'top', dx: 20, dy: -60, label: 'Syntax reference' },
    ],
  },
  {
    name: 'colour',
    url: '?layout=examples/tiles.dc&view=plan&colorby=role',
    what: 'tiles.dc from above, every rack coloured by the role of what is in it, with the key',
    callouts: [
      { n: 1, sel: '#colour-by', at: 'left', dx: -80, dy: 0, label: 'Colour by, and its key' },
    ],
  },
  {
    name: 'scale',
    url: '?layout=examples/mega.dc',
    what: 'mega.dc: the scale test, 75 lines of layout',
    wait: 120_000,
    callouts: [
      { n: 1, sel: '#statusinfo', at: 'left', dx: 40, dy: -60, label: 'Elements, drawn, cables' },
    ],
  },
];

// The editor being written from nothing, a line at a time: each frame is the
// picture after one more line, so the floor plan is seen following the text.
export const TYPING = [
  '# One room, written from nothing',
  'dc DC1 name="My Datacenter"',
  '  room R1 name="Hall 1"',
  '    row A..B',
  '      rack R[01..12] u=42',
  '        node tor at=42 role=tor +switch',
  '        node u[01..20] role=server',
  'net data gbps=25',
  'link data scope=rack role=server role=tor',
];
export const TYPING_VIEWPORT = VIEWPORT;

/** The file each picture is written to. */
export const shotFile = (name, theme) => `${name}-${theme}.png`;
export const frameName = (i) => `type-${String(i + 1).padStart(2, '0')}`;

// ------------------------------------------------------------------ playwright

export async function loadChromium() {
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

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.tsv': 'text/tab-separated-values', '.dc': 'text/plain', '.json': 'application/json',
};

export function serve() {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = join(root, normalize(path));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(404); res.end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'text/plain' });
    res.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

// ------------------------------------------------------------------ waiting

/** Until the page has drawn what it was asked to: no requests, and two frames. */
export async function quiet(page, ms = 400) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(ms);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

/** The point of a box a leader starts from: of the part of it in the picture. */
function anchor(box, at) {
  const x = Math.max(0, box.x);
  const y = Math.max(0, box.y);
  const w = Math.min(VIEWPORT.width, box.x + box.width) - x;
  const h = Math.min(VIEWPORT.height, box.y + box.height) - y;
  switch (at) {
    case 'left': return { x: x + 6, y: y + h / 2 };
    case 'right': return { x: x + w - 6, y: y + h / 2 };
    case 'top': return { x: x + w / 2, y: y + 4 };
    case 'bottom': return { x: x + w / 2, y: y + h - 4 };
    default: return { x: x + w / 2, y: y + h / 2 };
  }
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ------------------------------------------------------------------ taking them

/**
 * Every picture into OUT. SHOTS_ONLY=editor takes only the shots whose names
 * hold it ("typing" for the frames), and writes no shots.json: for working
 * on one picture, never for a publish.
 */
export async function takeShots(out, { log = console.log, only = process.env.SHOTS_ONLY || '' } = {}) {
  const chromium = await loadChromium();
  if (!chromium) throw new Error('no playwright installed: npm install -g playwright, then playwright install chromium');
  mkdirSync(out, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const manifest = { viewport: VIEWPORT, scale: SCALE, shots: {}, frames: [] };
  const problems = [];

  const open = async (theme, viewport) => {
    const context = await browser.newContext({ viewport, deviceScaleFactor: SCALE, colorScheme: theme });
    // The viewer opens dark unless it was last set light; a light picture
    // starts from a viewer that was.
    await context.addInitScript((t) => { try { localStorage.setItem('dcviewer.theme', t); } catch { /* */ } }, theme);
    const page = await context.newPage();
    const said = [];
    page.on('pageerror', (err) => said.push(`thrown: ${err.message}`));
    page.on('console', (msg) => { if (msg.type() === 'error') said.push(`console: ${msg.text()}`); });
    page.on('response', (res) => { if (res.status() >= 400) said.push(`${res.status()}: ${res.url()}`); });
    return { context, page, said };
  };

  try {
    for (const shot of SHOTS) {
      if (only && !shot.name.includes(only)) continue;
      manifest.shots[shot.name] = { what: shot.what, url: shot.url, width: VIEWPORT.width, height: VIEWPORT.height, callouts: [] };
      for (const theme of THEMES) {
        const t = performance.now();
        const { context, page, said } = await open(theme, VIEWPORT);
        await page.goto(base + shot.url, { waitUntil: 'networkidle', timeout: shot.wait || 30_000 });
        await page.waitForFunction(() => window.__dcLayoutViewer === 'ready', null, { timeout: shot.wait || 30_000 });
        await quiet(page, shot.wait ? 1500 : 500);
        if (shot.before) {
          await shot.before(page);
          await quiet(page);
        }
        // The balloons point at where each control is in this picture: read
        // once, from the dark one, since the two themes lay out alike.
        if (theme === THEMES[0]) {
          for (const c of shot.callouts || []) {
            const box = await page.locator(c.sel).first().boundingBox();
            if (!box) { problems.push(`${shot.name}: callout ${c.n} (${c.sel}) is not on the page`); continue; }
            const a = anchor(box, c.at);
            manifest.shots[shot.name].callouts.push({
              n: c.n, label: c.label,
              x: Math.round(a.x), y: Math.round(a.y),
              bx: Math.round(clamp(a.x + c.dx, 18, VIEWPORT.width - 18)),
              by: Math.round(clamp(a.y + c.dy, 18, VIEWPORT.height - 18)),
            });
          }
        }
        await page.screenshot({ path: join(out, shotFile(shot.name, theme)) });
        if (said.length) problems.push(`${shot.name} (${theme}): ${said.join('; ')}`);
        log(`  shot  ${shotFile(shot.name, theme)}  ${Math.round(performance.now() - t)} ms`);
        await context.close();
      }
    }

    // The typing: the editor open on an empty viewer, one line at a time.
    if (only && !'typing'.includes(only)) return manifest;
    manifest.typing = { width: TYPING_VIEWPORT.width, height: TYPING_VIEWPORT.height, lines: TYPING };
    for (const theme of THEMES) {
      const { context, page, said } = await open(theme, TYPING_VIEWPORT);
      await page.goto(base, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__dcLayoutViewer === 'ready');
      await page.click('#btn-edit');
      await quiet(page);
      for (let i = 0; i < TYPING.length; i++) {
        await page.evaluate((text) => {
          const ta = document.querySelector('#editor-text');
          ta.value = text;
          ta.focus();
          ta.setSelectionRange(text.length, text.length);
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        }, TYPING.slice(0, i + 1).join('\n') + '\n');
        await quiet(page, 700);          // the editor re-parses 250 ms after a key
        // Fit, as someone writing would press it, so the plan is all there.
        await page.click('#btn-fit');
        await quiet(page, 300);
        // Only the middle of the window: the plan and the editor under it,
        // which are what change from one frame to the next.
        const clip = await page.locator('#canvaswrap').boundingBox();
        const file = `${frameName(i)}-${theme}.png`;
        await page.screenshot({ path: join(out, file), clip });
        if (theme === THEMES[0] && i === 0) {
          manifest.typing.width = Math.round(clip.width);
          manifest.typing.height = Math.round(clip.height);
        }
        if (theme === THEMES[0]) manifest.frames.push(frameName(i));
      }
      if (said.length) problems.push(`typing (${theme}): ${said.join('; ')}`);
      log(`  shot  ${TYPING.length} frames of typing (${theme})`);
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (only) return manifest;
  writeFileSync(join(out, 'shots.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  if (problems.length) throw new Error(`the pictures were taken, but the viewer was not happy:\n  ${problems.join('\n  ')}`);
  return manifest;
}

// ------------------------------------------------------------------ from the command line

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const out = process.argv[2];
  if (!out || out.startsWith('-')) {
    console.error('usage: node site/shots.mjs OUT\n\nTake the site\'s screenshots from examples/ into OUT (see the top of this file).');
    process.exit(2);
  }
  try {
    const t = performance.now();
    await takeShots(resolve(out));
    console.log(`  shots: done in ${((performance.now() - t) / 1000).toFixed(1)} s`);
  } catch (err) {
    console.error(`shots.mjs: ${err.message}`);
    process.exit(1);
  }
}
