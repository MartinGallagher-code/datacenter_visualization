# Files in the repository {#repository-layout ix="repository!files in; files in the repository"}

What each file and folder in a checkout of the repository is for: the
viewer itself, the [examples]{.ix t="examples!list of"} and their results, the [viewer's modules]{.ix t="modules of the viewer; `js/`"},
the [Python package]{.ix t="`python/dcviz/`"} and the [shims]{.ix t="`tools/`"} that run its commands from a clone,
and the [tests]{.ix t="tests"}.

```text
index.html, css/, js/     the viewer (ES modules, no dependencies)
examples/gallery/         seven realistic samples, from a hyperscale hall down to a
                          single rack, each with a README (see its own README):
  hyperscale/             a cloud provider's hall: six pods, a three-tier fabric,
                          fan walls, A and B power, with results
  ai-cluster/             1,024 GPUs, liquid-cooled, on a rail-optimised fabric,
                          with results
  hpc/                    a research cluster on an InfiniBand fat tree, with results
  colocation/             customers' cages and the meet-me room, with results
  enterprise/             a head office's server room, 2N power, with results
  edge/                   a regional office's three-rack comms room
  single-rack/            a small office's whole IT in one 42U rack
                          (each make-results.py writes its results.tsv)
examples/small.dc         starter layout   (~1,200 elements)
examples/small-results.tsv  two nightly runs of four tests
examples/mega.dc          scale test (~518k elements on one page, 16 tile halls)
examples/hostnames.dc     flat hostname naming (wr12r06u15 style)
examples/splice.dc        four servers spliced into each cable to the ToR
examples/tiles.dc         a hall drawn by its floor tiles (layout=tiles), gaps and all, its
                          tiles 600 mm (tile=) and its spine racks two deep (footprint=)
examples/cells.dc         rooms and a rack placed at numbered cells of their parent's grid (cell=)
examples/dual-plane.dc    dual-homed servers, spliced to TOR a and TOR b,
                          spines per pod and two planes of superspines, with
                          every net's capacity
examples/dual-plane-flows.tsv  flows for it: one rack across the planes at 80%,
                          and an incast at 160% -- tick "load the cables"
examples/dual-plane-counters.tsv  switch port counters for the same run, as
                          hashing placed it: compare them with the model
examples/dual-plane-hosts.tsv  per-server totals, for the estimated load
examples/dual-plane-health.tsv  drops, soft lockups, an EDAC error and verdicts,
                          for the findings beside the flows
examples/dual-plane-peers.tsv  a table of timestamp, host, peer and metrics:
                          an uplink and a downlink that add up, and a round
                          trip averaged on the cables
examples/fabric/         a leaf-spine fabric read out of an LLDP neighbour
                          table by dcfabric, with its per-port rates as
                          switch counters (neighbors.tsv and rates.tsv in,
                          fabric.dc and counters.tsv out)
examples/fabric-links/   a hall of racks, wired from its switches' LLDP table
                          by dcfabric links (floor.dc and neighbors.tsv in,
                          wired.dc out)
examples/iperf/          a floor plan using every layout feature, with a real
                         export-overlay run painted over it (see its README)
examples/hostnames-results.tsv  results addressed by flat name
examples/mx/              every layout construct, painted by a real mx run
examples/live/            three wide TSV tables in one folder: the format that
                          needs no layout file, and what "Load all" loads
js/traffic.js             cable load: flows routed over the fabric (shortest
                          routes, through +switch elements, hashed per
                          connection, adaptively, by capacity or evenly),
                          per-host totals estimated by
                          the gravity model, switch counters onto their
                          cables, comparisons, and what-if
js/loadgen.js             the load generator's areas, run files and the
                          comparison with the model: what app.js calls with
                          its state, so run.mjs tests it without a page
js/keep.js                what the viewer keeps, forgets and calls things:
                          a fetched file's name, a removed overlay, a net's
                          tick across a re-parse
js/tsv.js                 the wide-table reader: detection, the arrow that
                          makes a host a flow, tail -n, and the floor plan
                          read out of hostnames
js/compact.js             the same layout written shorter, and the check that
                          it draws the same: Compact in the editor, and
                          dccompact (js/dccompact.mjs is its command line);
                          what keeps lines apart moved to the details part
js/floorplan.js           the tile rooms as a drawing to scale: Export plan
                          in the top bar, and dcplan (js/dcplan.mjs is its
                          command line); DXF and an SVG sheet, no DOM
js/dclinks.mjs            the .dc half of dcfabric links: each table name
                          found with the viewer's parser, and the check that
                          the file written is the old one plus its cables
js/groups.js              Colour by: devices put in groups by kind, name,
                          tag or an attribute, the groups' colours, and where
                          each device's colour comes from; no DOM
js/version.js             the project's version; python/dcviz/__init__.py
                          carries the other half and tests/run.mjs pins them
python/dcviz/             the Python side: dcadd, dcimport, dcfabric, dcprobe
                          and `dcviz serve`, which is what `pip install`
                          ships. Stdlib only. Its dccompact and dcplan run
                          js/dccompact.mjs and js/dcplan.mjs with Node, and
                          dcfabric links js/dclinks.mjs.
tools/dcadd, tools/dcimport, tools/dcfabric, tools/dcprobe, tools/dccompact,
tools/dcplan              two-line shims that run those from a clone with
                          nothing installed, so the copy that ships and the
                          copy that runs are one file (dccompact's and
                          dcplan's are Node)
pyproject.toml            packaging (hatchling; no runtime dependencies)
CHANGELOG.md              what changed, per version
docs/releasing.md         how a release is cut, and the one manual PyPI step
docs/feature-survey.md    26 comparable tools set beside this one, feature by
                          feature, and ten features worth adding, ranked
docs/                     the results-format guide for converting data in
tests/fixtures/           real tool output, as the contract the suite checks
tests/run.mjs             headless test suite (node tests/run.mjs)
tests/wired.mjs           a floor wired one link line per cable, of any size
                          and in every way an end can be written, for the
                          suites' timing tests (node tests/wired.mjs --help)
tests/browser.mjs         the same for the page itself (node tests/browser.mjs) —
                          drives Chromium through the interactions that module
                          tests cannot reach. Skips with a message where
                          Playwright is not installed; the viewer still has no
                          dependencies.
.github/workflows/        both suites plus a package build on every push and
                          pull request; release.yml on a v* tag; pages.yml
                          builds the project site and publishes it from main;
                          book.yml builds the book and keeps it as an artifact
book/                     the book (book/README.md): book.json, the chapters
                          and parts, the Pandoc filter and LaTeX templates,
                          figures.mjs (its pictures), coverage.mjs (the book
                          against the code), check.mjs (Lulu's rules) and
                          build.mjs (all of it); nothing it makes is committed
site/                     the project site: index.html and 404.html (each
                          field in double braces is filled in at build),
                          site.css, site.js (the copy buttons and the
                          sequence), shots.mjs (takes the pictures from the
                          examples, with Playwright) and build.mjs (puts it
                          together with a copy of the viewer, and checks every
                          link); nothing it makes is committed
.github/release_notes.py  the release notes: every changelog section since
                          the last release
LICENSE                   GNU General Public License v3
LICENSES/                 the licence texts REUSE.toml names: GPL-3.0-or-later
                          for the code, CC-BY-SA-4.0 for the book's text
```
