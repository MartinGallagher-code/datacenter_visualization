# Glossary

The words this book uses, and what each means here. Where the viewer gives a
word a meaning of its own, the definition is the viewer's, and the link goes
to the section that explains it. A word in *italics* has an entry of its own.

[Adaptive routing]{.ix t="adaptive routing"}
:   Sending each packet out of whichever of a switch's equally short routes
    is emptier, as InfiniBand and some Ethernet switches do. One of the ways
    [cable load](#cable-load-where-a-flow-metric-lands) can share a flow;
    the default is *ECMP*.

[Aggregation]{.ix t="aggregation"}
:   How the samples of one test on one element are made into one value: the
    mean, unless the overlay card's **combine** list says otherwise (median,
    minimum, maximum, sum, count, p95 and others). A container's reading is
    made the same way from every sample beneath it. See
    [The Overlays panel](#the-overlays-panel).

[Aisle]{.ix t="aisles"}
:   A run of whole lines of floor tiles with no rack on them, between two
    lines of racks. In a *tile room* the viewer marks it cold where the
    racks either side face it; hot floor is wherever racks blow their hot
    air, aisle or not: see
    [Which way racks face](#which-way-racks-face-facing-and-hot-and-cold-aisles).

`apply`{.ix} rule
:   A line that gives settings and tags to every element a *selector*
    picks. An element's own line wins over a rule, and a later rule over an
    earlier one. See [Settings by selector](#settings-by-selector-apply).

[Attribute]{.ix t="attributes"}
:   A `key=value` on an element's line, free-form, shown in the inspector
    and picked by selectors and the filter. Attributes inherit downward,
    except the layout keys such as `id`, `name`, `u`, `at` and `grid`. See
    [Attributes and tags](#attributes-and-tags).

[Bond]{.ix t="bonds"}
:   Two or more of a host's cables run as one link. `bond=` on nets bonds
    each host's cables on them, as LACP does: each connection keeps to one
    cable, picked by its hash. See
    [Cable load](#cable-load-where-a-flow-metric-lands).

[Breakout]{.ix t="breakout"}
:   One fast switch port split into several slower cables: a 400G port as
    four 100G. A *device model*'s `ports=` and `breakout=` say what a switch
    can do, and its cables are checked against them. Compare *Splice*.

[Build from data]{.ix t="Build from data"}
:   The button in the Structure panel that reads a floor plan out of the
    names in loaded results (`DH1/A/R01/u05`, `wr12r06u15`) when no layout
    is written. See
    [Building a floor plan from the data](#building-a-floor-plan-from-the-data).

[Cable]{.ix t="cables"}
:   A line between two elements on a *net*, usually two devices such as a
    server and its ToR. Cables are made by *link rules*, not written out one
    by one. See [Networks and cables](#networks).

[Cable load]{.ix t="cable load"}
:   What the flows of a flow metric, or of the *load generator*, put on each
    cable, found by routing every flow over the shortest routes through the
    switches. Each cable is drawn as wide as its traffic and coloured by how
    full it is. See [Cable load](#cable-load-where-a-flow-metric-lands).

[Cable tray]{.ix t="cable trays"}
:   A tray or ladder rack that cables run along. A line directly under a
    room, with nothing under it and `perimeter=N`, draws one round the
    room's walls, N lines of tiles in. See
    [Cable trays round the walls](#cable-trays-round-the-walls-perimeter).

[Capacity]{.ix t="capacity"}
:   What a cable can carry, in Gb/s: `gbps=` on its link rule, or else on
    its net. A cable with neither has no capacity, which is not a capacity
    of zero. See [Capacity](#capacity-what-a-cable-carries).

[CDU]{.ix t="CDUs; coolant distribution units"}
:   Coolant distribution unit: in a liquid-cooled hall, the unit that pumps
    coolant to the racks and passes its heat to the building's water. The
    gallery's AI cluster has two in each row.

[Cold aisle]{.ix t="cold aisle; aisles!cold"}
:   An aisle that every rack along both sides faces, so it is where they
    draw their air from. The viewer tints it a faint blue and names it.

[Colour by]{.ix t="Colour by"}
:   The section under the Inspector that colours every device by a group:
    its kind, its name without the numbers, its tags, or an attribute such
    as `role=`. See [Colour by](#colour-by-each-device-by-its-group).

[Container]{.ix t="containers"}
:   An element with others under it. `dc`, `room`, `row` and `rack` are laid
    out in their own ways, and any other kind that holds something (`pod`,
    `cage`) is a generic container. Closed to one block, a container is
    painted with the combined reading of everything inside it.

[Containment]{.ix t="containment"}
:   Walls, doors or a roof that close off a hot or cold aisle, so the two
    airs do not mix. The `.dc` format has no key for it; a
    [label](#labels-words-of-your-own-on-the-drawing) can say where it is.

[Contention]{.ix t="contention"}
:   A cable whose flows want more than it carries, shared out among them.
    Cable load models it, on by default, as max-min fairness, and draws a
    full cable magenta.
    See [Contention](#contention-a-full-cable-shares-itself-out).

[CRAC, CRAH]{.ix t="CRAH and CRAC units"}
:   Computer room air conditioner and air handler: the units that cool a
    hall's air, the first with a compressor of its own, the second with
    chilled water. Each is written as a device at its tile: see
    [Equipment on the floor](#equipment-on-the-floor-a-device-at-its-tile).

[Detail line]{.ix t="`#~detail`; `#~cable`; `#~label`; details part"}
:   A line beginning `#~`, which other readers skip as a comment.
    `#~detail` gives one element values of its own, and `#~cable` one cable,
    by path, at the end of the file; `#~label` writes words on the floor.
    See [The details part](#the-details-part).

[Device]{.ix t="devices"}
:   An element with nothing under it (other than an empty rack, row or room,
    or a cable tray): a server, a switch, a PDU. It sits in a rack's U slots
    or stands on the floor at its tile.

[Device model]{.ix t="device models"}
:   A `model` line: a device's settings written once, from its datasheet.
    Every element with `model=` its name takes them where it does not set
    its own. See [Device models](#device-models-a-datasheet-written-once).

[ECMP]{.ix t="ECMP"}
:   Equal-cost multipath: a switch sends each connection down one of its
    equally short routes, picked by a hash of its addresses and ports. Cable
    load does this by default; **Re-roll** hashes again.

[Element]{.ix t="elements"}
:   Anything a layout line makes: the site, a room, a row, a rack, a device.
    A line with a *range* makes one per id. `net`, `link`, `model` and
    `apply` lines make none.

[Fabric]{.ix t="fabric"}
:   The switches and cables that carry traffic between servers, written as
    one or more nets.

[Filter bar]{.ix t="filter bar"}
:   The box in the top bar. It takes words, tags (`+gpu`), kinds
    (`kind:rack`), values (`model=r76*`), sections (`in:A01`) and readings
    (`temp_c>70`), joined with `and`, `or` and `not`; what does not match is
    dimmed. See [The viewer's panels](#the-viewer).

[Findings]{.ix t="Findings"}
:   The box that lists every server something went wrong on, by kind
    (drops, lockups, kernel errors, failed checks, held back by contention),
    and marks each on the floor plan. See
    [Findings](#findings-what-went-wrong-and-whether-the-load-explains-it).

[Floor plan]{.ix t="floor plan"}
:   The viewer's drawing of a layout; on paper, the drawing `dcplan` and
    **Export plan** make, described in
    [On paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).

[Floor tile]{.ix t="floor tiles"}
:   One square of a raised floor, 600 mm unless `tile=` says otherwise. In a
    *tile room* a rack stands at the tile `grid=` names, row letters then
    number: `grid=R154`. See
    [Floor tiles and the plan view](#racks-at-their-floor-tiles-layouttiles).

[Flow]{.ix t="flows; flow metrics"}
:   Traffic from one host to another. A flow metric is a test whose samples
    carry `peer=`, the other end, so that it can go on the cables.

`footprint=`{.ix}
:   How much floor a rack or floor device covers: in tiles (`2x1`) or as
    width and depth (`600x1200mm`). See [How big](#how-big-tile-and-footprint).

[Front view]{.ix t="front view"}
:   The usual drawing, as if from the front: rows stacked, racks side by
    side, devices in their U slots. See
    [Arranging the front view](#arranging-the-front-view).

[Glob]{.ix t="globs"}
:   A pattern with `*` for any run of characters and `?` for one: `R0*`,
    `+stor*`. Selectors and the filter take them.

[Hot aisle]{.ix t="hot aisle; aisles!hot"}
:   The floor racks blow their hot air onto: from the back of each rack
    that faces (or its front, with `hot=front`), as far as the next rack,
    device on the floor, column or wall. Floor that touches is one hot
    aisle; the viewer tints it a faint red and names it once.

[Id]{.ix t="ids"}
:   The word after the kind on a layout line: `R01`, `u05`. It need not be
    unique in the file; `u05` in every rack is many elements, told apart by
    their *paths*.

[Incast]{.ix t="incast"}
:   Many hosts sending to one at once, filling its cable. The load
    generator's **incast: all to one** makes one.

[Inspector]{.ix t="Inspector"}
:   The first section of the right panel: whatever was last clicked, with
    its path, tags, attributes, cables and readings. See
    [One element: the Inspector](#one-element-the-inspector).

[Kind]{.ix t="kinds"}
:   The first word of a layout line. `dc`, `room`, `row`, `rack` and `node`
    are laid out in their own ways; any other word draws a generic
    container, or a device if nothing is under it. See [Kinds](#kinds).

[Lane]{.ix t="lanes"}
:   The line a net's cables run along beside a rack's devices, as cables
    run up a cable manager. See [How cables are drawn](#how-cables-are-drawn).

[Layout]{.ix t="layout file"}
:   The `.dc` file that describes a site: an indented line for each element
    or range of elements, with its nets, link rules, models and `apply`
    rules. See [Describing a site](#the-layout-file-dc).

[Leaf and spine]{.ix t="leaf and spine; spines; superspines"}
:   A fabric in which every leaf switch is cabled to every spine, so any two
    leaves are one spine apart. Superspines, a third tier, join several such
    fabrics, as in `examples/dual-plane.dc`.

[Link rule]{.ix t="link rules"}
:   A `link` line: a net, one or two *selectors*, and how to join what they
    pick (`mode=star` by default with two, `mesh` with one). One rule makes
    every cable of a pattern. See [Networks and cables](#networks).

[Live panel]{.ix t="Live panel"}
:   The section that reads every loaded results file again on a timer. See
    [Live dashboards](#live-reload-on-a-timer).

[LLDP]{.ix t="LLDP"}
:   Link Layer Discovery Protocol: how a switch tells the device at the
    other end of each cable its name and port. A switch's LLDP table is a
    *neighbour table*.

[Load generator]{.ix t="Load generator"}
:   The box that puts a made-up load on the cables, such as all-to-all or
    incast, with nothing measured. See
    [The load generator](#the-load-generator-a-load-with-no-file).

[Load report]{.ix t="load report"}
:   The chip in the top bar that says what each file of the last load did.
    It opens by itself when something went wrong.

[Measured against the model]{.ix t="Measured against the model"}
:   The section that sets a run's measured rates beside what the model of
    that load expects, flow by flow and host by host. See
    [Measured against the model](#measured-against-the-model).

[Meet-me room]{.ix t="meet-me room"}
:   The room where carriers' and customers' cables are cross-connected.
    Several examples have one.

[Model]{.ix t="model"}
:   Either a *device model*, or the viewer's working-out of what a load does
    on the cables, which *measured against the model* sets a run beside.

[MTU]{.ix t="MTU"}
:   Maximum transmission unit: the largest packet a link carries, 1500 or
    9000 bytes on most Ethernet. `dcprobe` reports each NIC's as `nic_mtu`.

[Name]{.ix t="names"}
:   `name=` on a line: what the viewer writes on the element, and what a
    results file may target it by. Without one, an element goes by its id.

[Neighbour table]{.ix t="neighbour table"}
:   Which port of which switch faces which port of which neighbour, a row
    per cabled port. `dcfabric` turns one into a layout or into cables. See
    [`dcfabric`](#dcfabric--switches-and-cables-from-a-neighbour-table).

[Net]{.ix t="networks"}
:   A network, declared by a `net` line with its label, colour, style and
    capacity. The Networks panel shows or hides each net's cables. See
    [Networks and cables](#networks).

[NIC]{.ix t="NICs"}
:   Network interface card: a host's port onto a network. Layouts usually
    write one as the host's cable on a net, not as an element.

[Non-blocking]{.ix t="non-blocking"}
:   Said of a switch or a fabric that can carry everything its ports can,
    all at once. The opposite of *oversubscribed*.

[Overlay]{.ix t="overlays; overlay card"}
:   One test from a results file, painted on the elements it measured. Its
    card in the Overlays panel turns it on and sets how it is combined and
    coloured. See [The Overlays panel](#the-overlays-panel).

[Oversubscription]{.ix t="oversubscription"}
:   More offered than can be carried: a rack whose servers' cables add up to
    more than its uplinks, or a switch whose ports add up to more than its
    `gbps=`.

[Packet spraying]{.ix t="packet spraying"}
:   Each flow's packets shared evenly over every shortest route. One of
    cable load's choices; on a real fabric it needs NICs that put packets
    back in order.

[Palette]{.ix t="palettes"}
:   The colours a test is painted in: `viridis`, `magma`, `plasma`, `turbo`,
    `health`, `cool`, `ember`, `gray` or `rdbu`. See
    [Colours and their key](#colours-and-their-key).

[Path]{.ix t="paths"}
:   An element's ids from the top down, joined by `/`:
    `IAD1/DH1/A/R01/u05`. A results target may be any end of it that only
    one element has.

[PDU]{.ix t="PDUs"}
:   Power distribution unit: a power strip in a rack, or a cabinet on the
    floor that feeds racks. To the viewer, a device like any other.

[Pick]{.ix t="picks"}
:   An element chosen with Shift-click. With two or more picked, only the
    cables between them are drawn. See
    [Between picks](#between-picks-only-their-flows-and-a-test-flow).

[Placeholder]{.ix t="placeholders"}
:   A name in braces, filled in for each element: `{id}`, `{i}`, `{seq}`, or
    a kind such as `{rack}`. See [Placeholders](#placeholders).

[Plan view]{.ix t="plan view"}
:   The tile rooms drawn from above, each rack the square of its tiles.
    **Front | Plan**, the `p` key or `?view=plan` brings it up. See
    [From above: the plan view](#from-above-the-plan-view).

[Plenum]{.ix t="plenum"}
:   A space that carries air, such as the void under a raised floor. Nothing
    in a layout describes it.

[Rack unit]{.ix t="rack units; U slots"}
:   U, the height racks are measured in: 1.75 inches, 44.45 mm. `u=` is an
    element's height in U, and `at=` a device's slot, counted from the
    bottom. See [Attributes and tags](#attributes-and-tags).

[Rail-optimised]{.ix t="rail-optimised fabric"}
:   A GPU fabric in which NIC *n* of every server in a group goes to rail
    leaf *n*, as in the gallery's AI cluster.

[Raised floor]{.ix t="raised floor"}
:   A floor of removable tiles on pedestals, over a void for cables, pipes
    and often cold air. Its tiles are the viewer's *floor tiles*.

[Ramp]{.ix t="colour ramps"}
:   A palette spread over a range of values, from `min=` to `max=` or else
    from the smallest value loaded to the largest.

[Range]{.ix t="ranges"}
:   Several ids written once: `R[01..20]`, `A..D`, `[web|db]`. A line with a
    range makes an element for each. See [Ranges](#ranges).

[Reading]{.ix t="readings"}
:   What an element shows for one test: its samples combined into one
    value, or for a container, every sample beneath it.

[Results file]{.ix t="results file"}
:   A text file of samples, `test target value` and any notes, one a line,
    only ever added to. See [Results files](#the-results-file-tsv).

[Role]{.ix t="`role=`"}
:   `role=`, an ordinary attribute that by custom says what a device is
    for: `server`, `tor`, `crah`. *Colour by* offers it first.

[RPP]{.ix t="RPPs"}
:   Remote power panel: a cabinet of breakers on the floor, near the racks
    it feeds.

[Run file]{.ix t="run files"}
:   A file **Run it for real** hands over for a load tool to make a load on
    the real servers. See
    [Run it for real](#run-it-for-real-the-files-and-the-commands).

[Sample]{.ix t="sample"}
:   One line of a results file: one measurement of one test on one target.
    See [What a results file holds](#what-a-results-file-holds).

`scope=`{.ix}
:   On a link rule, the kind of container within which it joins its
    matches: `scope=rack` joins each server to the ToR of its own rack.

[Selector]{.ix t="selectors"}
:   What picks elements in a link rule or an `apply` line: `+tag`,
    `kind=rack`, `role=server`, a glob, joined by `,` (and), `|` (or) and
    `!` (not). See [Networks and cables](#networks).

[Sheet]{.ix t="sheets"}
:   One page of a floor plan drawing, with frame, north arrow, scale bar and
    title block; A3 landscape unless `dcplan --paper` says otherwise.

[Slice]{.ix t="slices"}
:   The part of an element one of several ticked overlays is painted on.
    See [Two overlays at once](#two-overlays-at-once).

[Splice]{.ix t="splices"}
:   `splice=N` on a link rule: each run of N consecutive matches in a rack
    gathered into one cable, as a breakout harness does. See
    [Splices](#splices).

[Standardize]{.ix t="standardize; z-score"}
:   Colouring a test by z-score, standard deviations from its own mean,
    rather than by its range. See [Standardizing a metric](#standardizing-a-metric).

[Structure tree]{.ix t="Structure tree"}
:   The tree of every element in the layout, in the Structure panel. See
    [A tour of the window](#a-tour-of-the-window).

[Superspine]{.ix t="superspines"}
:   See *Leaf and spine*.

[Switch]{.ix t="switches"}
:   To the viewer, an element tagged `+switch`: cable load forwards traffic
    only through these. See [How full a switch is](#how-full-a-switch-is).

[Switch counters]{.ix t="switch counters"}
:   What each switch port sent or received, naming with `link=` the
    neighbour it faces, drawn on the cable between. See
    [Switch counters](#switch-counters-measured-on-the-cable).

[Tag]{.ix t="tags"}
:   A `+word` on a line. An element carries its own tags and those of the
    elements above it; `^tag` in a selector picks only its own.

[Target]{.ix t="targets"}
:   The element a sample was measured on: its path, any end of the path only
    one element has, or its name, in any case.

[Test]{.ix t="tests"}
:   The name of what was measured, a sample's first field: `temp_c`. Each
    test becomes one overlay.

[Test line]{.ix t="`!test` line"}
:   A `!test` line in a results file: how to show a test, with `label=`,
    `unit=`, `higher=`, `min=`, `max=` and other keys.

[Tile room]{.ix t="tile rooms"}
:   A room whose line says `layout=tiles`, drawn as its floor is, each rack
    at its tile.

[Tiles switch]{.ix t="tiles switch"}
:   **tiles** in the View menu: tile rooms as the file says, every room on
    tiles, or none. See [Without the tiles](#without-the-tiles-the-tiles-switch).

[Title block]{.ix t="title block"}
:   The box on a sheet that names the project, the drawing, its number,
    revision and scale, and who drew, checked and approved it, from
    attributes such as `company=` and `drawing_no=`.

[ToR]{.ix t="ToR switches; top-of-rack switches"}
:   Top-of-rack switch: the switch a rack's servers are cabled to. The
    examples usually give it `role=tor` and `+switch`.

[U]{.ix t="U"}
:   See *Rack unit*.

[Uplink]{.ix t="uplinks"}
:   A cable from a switch to the tier above it.

[UPS]{.ix t="UPS"}
:   Uninterruptible power supply: batteries that carry the load through a
    break in the mains.

[Verdict]{.ix t="verdicts"}
:   A word value such as `PASS`, `WARN` or `FAIL`. Words are not averaged:
    an element shows the worst among its samples, so one failure is never
    hidden by passes.

[What-if]{.ix t="what-if"}
:   The inspector's **Take out**: the network's traffic without an element.
    See [What-if: take something out](#what-if-take-something-out).

[Wide table]{.ix t="wide tables"}
:   A table of a timestamp, a host and a column per thing measured, which
    the viewer reads as it is. See
    [A table you already have](#a-table-you-already-have).
