# Describing a site {#the-layout-file-dc ix="layout file; lines!form of"}

A layout file is [indentation-based]{.ix t="indentation"}. Every line is `<kind> <id> [key=value ...] [+tag ...]`:

```dc
dc IAD1 name="Acme IAD1" +prod region=us-east

  room DH1 name="Data Hall 1"
    row A..D +compute
      rack R[01..06] u=42
        node tor at=42 role=tor +switch
        node u[01..20] role=server +x86 +gpu model=hgx-h100
```

Those eight lines are 504 elements: ranges expand (`A..D`, `R[01..06]`,
`u[01..20]`), and the children of an expanded line are created once per
expansion. That multiplication is what makes the biggest datacenter fit on a
page — the `examples/mega.dc`{.ix} campus is 16 halls × 12 rows × 80 racks, most
of them 41 devices, from one nesting.

What is unique to one element or one cable — a serial number, a MAC, the
ports at a cable's ends — need not keep its line from being a range: it can
be written apart, at the end of the file, in [the details part](#the-details-part)
(`#~detail`, `#~cable`), and is applied from there as the file is read.

## Kinds {ix="kinds; line kinds"}

`dc`{.ix}, `room`{.ix}, `row`{.ix}, `rack`{.ix}, `node`{.ix} get purpose-built layout (rows line racks
up on a shared floor; racks stack their children into real U-slots). **Any
other word works too** — `pod`, `hall`, `cage`, `suite` — and is drawn as a
[generic container]{.ix t="containers!generic"}. There is no schema to declare.

[]{.ix t="indentation!a level too shallow; warnings!node containing elements"}Indentation is the structure, so a line indented one level too shallow
re-parents everything below it. The tell is a `node` that ends up containing
other elements — its rack sits empty with the "contents" drawn beside it —
and the parser reports it as a warning. Children sit deeper than their
parent; siblings align. (A deliberate container should be a non-node kind
like `chassis`, which nests silently.)

## Ranges {ix="ranges"}

| Spec | Expands to |
|---|---|
| `R[01..20]` | `R01 R02 … R20` ([zero-padding]{.ix t="ranges!zero-padding"} kept) |
| `u[1..40x2]` | `u1 u3 … u39` ([step]{.ix t="ranges!step"}) |
| `A..H` | `A B … H` ([letters]{.ix t="ranges!letters"}; bare or bracketed — both ends must be the same alphabet, so `A..z` is refused rather than expanded through the punctuation between `Z` and `a`) |
| `[web\|db\|cache]` | `web db cache` ([alternatives]{.ix t="ranges!alternatives"}) |
| `r[1..2]-[a\|b]` | `r1-a r1-b r2-a r2-b` ([cartesian]{.ix t="ranges!cartesian product"}) |
| `R[1..4,7..10]` | `R1 … R4 R7 … R10` (comma-separated segments) |

[]{.ix t="warnings!range that expands to nothing"}A spec that expands to nothing (`r[,]`) is reported: it would otherwise take
the line and everything indented under it away without a trace.

A mistake in a line's attributes is reported once for the line, naming what
was written (`"R[01..40]"`) rather than once for each of the forty racks it
became.

[Segments]{.ix t="ranges!segments"} are how numbering with holes stays on one line: racks 1–4 and 7–10
around a gap are `rack R[1..4,7..10]`, with the children written once instead
of once per block — see `examples/three-rows.dc`{.ix}, which also pins sparse
U-slots the same way (`node [7..15x2,25..31x2] id=u{id} at={id}`).

## Placeholders {ix="placeholders"}

`{placeholders}` in attributes refer to enclosing elements:
`name="Hall {id}"`, `power=grid-{i}`, `{room}`, `{row}`, `{parent}`.
A kind names the nearest element of that kind, and on that kind's own line
the nearest is the element itself — so `{dcm}` on a `dcm` line is its own
id, the same as `{id}`: `dcm [1,2] name=dcm-{dcm}` names `dcm-1` and
`dcm-2`. Nothing is inserted between the text and the id, so the hyphen is
yours to write (`name=dcm{dcm}` is `dcm1`). The built-in names — `{id}`{.ix},
`{i}`{.ix}, `{i0}`{.ix}, `{n}`{.ix}, `{seq}`, `{kind}`, `{parent}`, `{path}`{.ix} — always mean
what they say here, even under a kind of the same name.

This is how [flat hostname-style names]{.ix t="host names!flat; `name=`!from placeholders"} work: `node u[01..40]
name={room}{rack}{id}` names every server like `wr12r06u15`, results files
can then target that name directly, and the row stays expressed by nesting
without appearing in the name — see `examples/hostnames.dc`{.ix}.

[]{.ix t="placeholders!width of"}Any whole-number placeholder takes a width: `{i:3}` is `001` and `{seq:2}`
is `07`, padded as a range written `R[01..20]` is. A value that is not a
number is left as it is.

[]{.ix t="warnings!placeholder not in scope"}A placeholder naming something not in scope is reported rather than left in
the text — `{rak}` for `{rack}`, or `{id}` in an id spec, where the id does
not exist yet — and the warning lists the names that line could have used.

## Numbering through the floor: `{seq}` {ix="numbering through the floor"}

`{i}` starts again under every parent; `{seq}`{.ix} carries on, counting every
element the line has made so far across all the copies of it. So racks
numbered uniquely across a floor are one block, not one per row:

```dc
row [1..4]
  rack [1..5] id=R{seq:2} u=42          # row 1: R01-R05, row 2: R06-R10, ...
    node u[01..40] role=server name={rack}{id}     # R07u15
```

`[1..5]` says how many racks each row has, `id=`{.ix} gives each its number, and
`{seq:2}` pads it to two digits. The count keeps going however deep the
repetition goes: under `room [A|B]` the same rack line runs on to R40.
`examples/dual-plane.dc` numbers its pods' racks this way. `{seq}` belongs
on an attribute (`id=`, `name=`): an id spec is expanded before anything is
counted, so `rack R{seq}` is reported.

[]{.ix t="numbering through the floor!lines side by side"}**Lines side by side share the count.** Lines of one kind in the same block
number as one, so a row can hold different racks in different places and
still be numbered straight through — here the middle four racks of each row
are network racks:

```dc
row [1..4]
  rack [1..8] id=R{seq:2} u=42              # R01-R08
    node u[01..40] role=server
  rack [1..4] id=R{seq:2} u=42 +network     # R09-R12, the middle four
    node agg[1..4] u=2 role=agg
  rack [1..8] id=R{seq:2} u=42              # R13-R20; row 2 is R21-R40
    node u[01..40] role=server
```

Only lines that use `{seq}` take a number — a `node tor` line beside a
numbered server line does not use one up.

**Starting again in every room.** `seq=room`{.ix t="`seq=`"} on a line gives it one count
per room: racks numbered R01–R80 in each room, however many dcms or systems
repeat the rooms, the way `scope=room` groups a link rule. Any enclosing kind
works — `seq=row`, `seq=dcm` — and what is counted is kept per kind, so racks
and servers numbered per room keep two counts. Lines sharing a `seq=room`
share the count within the room, so a row split into three rack lines still
runs in order:

```dc
dcm [1..2] name=dcm-{dcm}
  room [1..2] name="Room {room}"
    row [1..4]
      rack [1..8] id=R{seq:2} seq=room u=42           # R01-R08 ... in every room
      rack [1..4] id=R{seq:2} seq=room u=42 +special  # R09-R12
      rack [1..8] id=R{seq:2} seq=room u=42           # R13-R20, then R21- in row 2
```

Any other word names a count instead: `seq=net`{.ix t="`seq=`!named count"} keeps network racks
numbered N1, N2, … apart from the racks beside them, and lines anywhere with
the same name share one count.

## Lines that apply only in some places: `if=` {ix="`if=`; conditions"}

`if=` on a line makes its elements only where the condition holds, so one
block for four rows can still give the first row something the others do
not have — here rack 12 is filled in row 1 and stands empty in rows 2–4:

```dc
row [1..4]
  rack [1..11] id=R{seq:2} seq=room u=42
    node u[01..40] role=server
  rack 12 id=R{seq:2} seq=room u=42 if={row}=1      # row 1: R12, filled
    node g[01..10] u=4 role=server +gpu
  rack 12 id=R{seq:2} seq=room u=42 if={row}!=1     # rows 2-4: R32, R52, R72, empty
  rack [1..8] id=R{seq:2} seq=room u=42
    node u[01..40] role=server
```

[]{.ix t="`if=`!form of a condition"}A condition is `{placeholder}=value` or `!=`, and several joined by commas
must all hold (`if={room}=1,{row}=1` is only the first row of room 1). A
value may list alternatives (`{row}=1|3`) and use `*` and `?` as a selector
does; matching ignores case. An element not made gives its `{seq}` number
back, so the numbers stay in order, and anything indented under it is not
made either. A condition that cannot be read is reported and ignored, and
`if=` is not kept among the attributes of what it made.

## Attributes and tags {ix="attributes; tags"}

- `key=value` attributes are free-form and **[inherit]{.ix t="inheritance; attributes!inherited"}** downward (children see
  the parent's `region=us-east` unless they override it). [Layout-only keys]{.ix t="layout keys!not inherited"}
  — `id`, `name`, `u`, `at`, `cols`, `dir`, `gap`, `align`, `seq`, `if`,
  [`cell`](#an-element-at-a-numbered-cell-cell), and the
  [floor tile](#racks-at-their-floor-tiles-layouttiles) keys `layout`,
  `tile_start`, `grid` and `front_grid` — do not inherit.
  (`layout=tiles` on a line above the rooms still
  [reaches every room beneath it](#once-for-the-whole-site-layouttiles-above-the-rooms),
  with `tile_start=` and `tile=` beside it: they make those rooms tile rooms,
  not attributes of what is in them.)
  [`spread`](#as-wide-as-the-parent-spread) is the one layout key that does,
  and [`facing`](#which-way-racks-face-facing-and-hot-and-cold-aisles),
  which way a rack's front is, inherits too: on a row, it is every rack's in it.
  So does [`flush`](#where-in-its-tiles-a-rack-stands-flush), where in its
  tiles a rack stands, each of its two halves on its own.
  So, in its own way, does [`footprint`](#how-big-tile-and-footprint): on a
  row or a room, it is the floor every rack in it covers that does not give
  its own.
- An element's attributes and tags may also come from an
  [`apply` rule](#settings-by-selector-apply), which gives them to every
  element its selector picks, or from its
  [model](#device-models-a-datasheet-written-once). Its own line wins over
  both, and a rule over a model.
- [Attributes the viewer does not draw]{.ix t="attributes!not drawn"} are still worth writing: they show in
  the inspector, and other tools read the same file. `nic_gbps=`{.ix} on servers
  and `uplinks=`{.ix} / `uplink_gbps=`{.ix} on racks are the hardware binnacle's
  [`reckon`](#reckon--binnacle-grades-a-run-against-the-hardware) grades a
  test run against — one `nic_gbps=25` on a row covers every server in it.
  What the viewer itself draws as capacity is `gbps=` on a net or a link
  rule — see [Capacity](#capacity-what-a-cable-carries).
- **An element's attributes and tags can also come from a `#~detail`{.ix t="`#~detail`!attributes from"} line**
  at the end of the file, by its path — the same as writing them at the end
  of its own line, inheritance and all. That is how a serial or an asset tag
  on every server leaves the server lines free to be one range: see
  [the details part](#the-details-part).
- `+tag`{.ix t="tags!`+tag`"} tags are free-form keywords; every element can carry many, and every
  element also carries its [ancestors' tags]{.ix t="tags!inherited"}. `+a,b,c` adds three at once. One
  tag means something to the viewer: [cable load](#cable-load-where-a-flow-metric-lands)
  forwards traffic only through elements tagged `+switch`{.ix}.
- Rack children: `u=4` gives a node 4 U of height, `at=42`{.ix t="`at=`"} pins it to a slot;
  unplaced children [auto-fill]{.ix t="U slots!filled automatically"} the lowest free run of slots. A node that lands
  above the rack's declared `u=` height is [reported as a warning]{.ix t="warnings!node above its rack's height"} — `at=42`
  only fits a rack at least 42 U tall. A rack with nothing in it is drawn as
  an [empty rack]{.ix t="racks!empty"}, as tall as its slots, rather than as a collapsed stub.
- **`u=`{.ix} is an element's height, in U, everywhere** — the scale racks are
  drawn to, where one U is the height of a 1U server. On a rack it is how
  many slots the rack has, and on a rack's child how many it fills, as
  above. Outside a rack, a device is exactly that tall (`node pdu u=4` in a
  cage) and a container is *at least* that tall (`cage C u=60`): what its
  children need always fits. A row made taller than its racks keeps them
  standing on the floor, with the room above. A collapsed container keeps
  its compact size whatever its `u=`.
- **`w=`{.ix} is its width, in U, on the same scale** — what `u=` is to height:
  a device outside a rack is exactly that wide (`node PANEL w=96 u=8`, a
  patch panel as wide as the racks it serves), and a container is *at
  least* that wide. A rack and what is
  in it keep the rack's width, and a collapsed container its compact size.
  It is not inherited.
- `cols=2`{.ix t="`cols=`"} / `dir=x|y`{.ix t="`dir=`"} / `gap=`{.ix} shape generic containers — `gap=0` packs
  children with no gutter, and omitting it keeps the per-kind default.
  Children are drawn in the order the file lists them, unless one names its
  cell with [`cell=`](#an-element-at-a-numbered-cell-cell).
- `align=center`{.ix t="`align=`"} (or `right`; `left` is the default) places each line of a
  container's children across the room it has — a narrow network layer
  centred over the racks below it. In a container where a child names its
  cell, it moves the whole grid as one block, so the columns stay lined up.
  An `align=` that is not one of those is reported and laid out from the left.
- []{.ix t="`row`!laid out in one line; network layer above racks"}A **row** lays its racks out in one line, until it says otherwise:
  `cols=` or `dir=y` makes it a grid like any other container. That is how a
  row carries a network layer above its racks — `cols=1` stacks the two, and
  `dir=x` on each keeps its own contents in one line:

  ```dc
  row [1..4] name="Row {row}" cols=1 align=center
    network dir=x
      spine [1..4] name=spine-{spine} role=spine
    servers dir=x
      rack [1..20] id=R{seq:2} u=42
        node u[01..40] role=server
  ```
- [The numbers are checked]{.ix t="warnings!number out of range"}: `u`, `w`, `at`, `size` and `cols` must be whole and
  between 1 and 1000 (`gap` from 0), `cell` whole and between 1 and 100000,
  and a net's `width` between 0.1 and 100. Anything else
  is reported and ignored rather than quietly coerced.

## Settings by selector: `apply` {ix="`apply`; rules!`apply`"}

An `apply` line gives settings to every element a selector picks, so racks
named alike say what they share once, with nothing written on their own
lines. The selector comes first, written as a
[link rule's](#networks) is; the settings and tags after it are the ones an
element's own line takes:

```dc
model NET800 footprint=800x1200mm

apply kind=rack,id=A_HC_*            footprint=600x1200mm facing=south
apply kind=rack,id=A_HC_8?           footprint=600x1070mm
apply kind=rack,id=*_NET_*,!+legacy  model=NET800

room HC42 layout=tiles tile=600mm
  row R
    rack A_HC_45 u=48 grid=R154                  # 600 x 1200 mm, facing south
    rack A_HC_80 u=48 grid=R156                  # 600 x 1070 mm: the later rule
    rack A_HC_65 u=48 grid=R158 footprint=1x1    # its own line wins
    rack R_NET_1 u=48 grid=R160                  # NET800's 800 x 1200 mm
    rack R_NET_2 u=48 grid=R163 +legacy          # one tile: no rule picks it
```

- []{.ix t="`apply`!selector of; selectors!in an apply rule"}**What it picks** is what a `link` selector picks: `*`, `?` and ranges in
  any part, `kind=`, `id=`, `name=`, `path=`, `+tag`, `^tag`, any
  `key=value` (inherited values count), `!` for "not", `|` for "or" and `,`
  for "and". Write `kind=rack,id=...` rather than a bare `A_HC_*`: a bare
  name also picks everything in a rack it names, and a `footprint=` given to
  a device in a rack is reported, as it would be on the device's own line.
- []{.ix t="settings, which wins"}**An element's own line wins**, its `#~detail` line included. Then come its
  rules, then its [model](#device-models-a-datasheet-written-once), then what
  the lines above it say: a rule's `footprint=` is the rack's own, over its
  row's, and a rule may give a `model=`, whose settings then apply as if the
  rack's line named it. What a rule gives inherits downward as the rack's
  own attributes do, so a `color=` on the racks colours what is in them.
- []{.ix t="`apply`!two rules for one setting"}**Where two rules say one setting, the later line wins**, setting by
  setting: a rule for a few racks goes below the one for all of them. Tags
  add up.
- **A rule picks elements by what their lines say**, and by their models:
  not by what another rule gives them. So a rule [may not give]{.ix t="`apply`!settings it may not give"} `id=`, `if=` or
  `seq=`, which decide which elements there are and what they are called;
  one that does is reported and the setting ignored.
- []{.ix t="`apply`!time to open"}**A file with `apply` lines is made twice**: once without them, to find
  what each picks, and once with what they give. It takes about twice as
  long to open, however many rules it has: `examples/mega.dc`, half a
  million elements, takes 6.6 s to read here as it is and 11.6 s with one
  rule, 12.2 s with twenty. A floor of a few thousand racks is still well
  under a second.
- []{.ix t="warnings!`apply`"}**It is checked once, on its own line**, as a model line is: a setting
  that cannot be read, a rule with no selector or no settings, and one whose
  selector picks nothing are each reported there. An `apply` line holds
  nothing: lines indented under one are read as if they were not.
- `apply` goes where `net`, `link` and `model` go: at the top of the file or
  among them, not indented under an element. Indented under one, the line
  is not a rule at all: it is read as an element whose kind is `apply`, and
  nothing warns of it.
- []{.ix t="Inspector!rules applied"}**The inspector says what each element took**: `applied  line 1:
  footprint=600x1200mm`, the rule's line and only what its own line or a
  later rule does not say instead. In a tile room the footprint's line says
  so too: `covers  Q154 to R154 · … · footprint=600x1200mm from apply line 1`.
  Edit layout highlights, for a rule's line, every element its selector
  picked, and colour by says `color= from apply line N`.
- The editor completes a selector after `apply` and the settings after it,
  never `id=`, `if=` or `seq=`, and its [Syntax panel]{.ix t="Syntax panel!Rules: apply"} has a **Rules: apply**
  section. `dccompact` keeps `apply` lines as written, and every attribute a
  selector reads on its elements' lines.
