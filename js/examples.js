// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// "Open an example" on the empty sheet (DV-044). A page served by a static
// server cannot list a directory, so the viewer cannot find the examples for
// itself: they are named here, the gallery (DV-043) first. Each opens the
// way the project site's links do, by address, so it is the same viewer a
// shared link opens. The paths are relative to the viewer, which is where
// a clone, the site's /viewer/ and `dcviz serve` all keep examples/.

export const EXAMPLES = [
  {
    name: 'Hyperscale hall',
    what: 'Six pods on a leaf, spine and super-spine fabric, with fan walls',
    size: '6,243 elements',
    layout: 'examples/gallery/hyperscale/hall.dc',
    results: 'examples/gallery/hyperscale/results.tsv',
    view: 'plan',
  },
  {
    name: 'AI training cluster',
    what: '1,024 GPUs in liquid-cooled racks, on a rail-optimised fabric',
    size: '306 elements',
    layout: 'examples/gallery/ai-cluster/hall.dc',
    results: 'examples/gallery/ai-cluster/results.tsv',
    view: 'plan',
  },
  {
    name: 'Research HPC',
    what: '512 nodes on an InfiniBand fat tree, with rear-door coolers',
    size: '630 elements',
    layout: 'examples/gallery/hpc/cluster.dc',
    results: 'examples/gallery/hpc/results.tsv',
    view: 'plan',
  },
  {
    name: 'Colocation hall',
    what: 'Customer cages, single cabinets and the meet-me room',
    size: '1,086 elements',
    layout: 'examples/gallery/colocation/floor.dc',
    results: 'examples/gallery/colocation/results.tsv',
    view: 'plan',
  },
  {
    name: 'Enterprise server room',
    what: 'Sixteen racks, CRACs, a 2N UPS and a SAN',
    size: '123 elements',
    layout: 'examples/gallery/enterprise/server-room.dc',
    results: 'examples/gallery/enterprise/results.tsv',
    view: 'plan',
  },
  {
    name: 'Edge comms room',
    what: 'Three racks, two internet lines and a floor-standing UPS',
    size: '123 elements',
    layout: 'examples/gallery/edge/comms-room.dc',
    view: 'plan',
  },
  {
    name: 'One rack',
    what: "A small office's whole IT in 42U, every U accounted for",
    size: '40 elements',
    layout: 'examples/gallery/single-rack/rack.dc',
  },
  {
    name: 'The scale test',
    what: 'mega.dc: a campus of a quarter of a million elements',
    size: '~256,000 elements',
    layout: 'examples/mega.dc',
  },
];

/** The address that opens an example, relative to the viewer. */
export function exampleHref(ex) {
  const q = new URLSearchParams({ layout: ex.layout });
  if (ex.results) q.set('results', ex.results);
  if (ex.view) q.set('view', ex.view);
  return `?${q.toString().replace(/%2F/g, '/')}`;
}
