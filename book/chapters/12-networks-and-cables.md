# Networks and cables {#networks ix="networks; cables; `link`; link rules"}

Networks are logical fabrics, each drawn as a cable layer of its own colour
and style. Rules match elements by [selector]{.ix t="selectors"}, so you never enumerate cables:

```{.dc .fragment}
net data    label="Data / east-west"  color=#4fa3ff
net mgmt    label="Out-of-band mgmt"  color=#8b93a7 style=dashed

link data  role=server role=tor   scope=rack           # star, per rack
link data  role=tor    role=spine scope=hall           # every ToR to every spine
link storage +storage,role=server scope=row mode=mesh  # full mesh within a row
```

- Selectors: `+tag`, `^tag`{.ix} (non-inherited), `kind=rack`, `attr=value`,
  bare glob against id/path/ancestors, `!` negation, `|` alternatives,
  `,` for AND.
- []{.ix t="selectors!ranges in; ranges!in selectors"}**Ranges work in selectors** as they do in ids: `id=u[01..12]`,
  `path=hall/a/r[01..04]/u[01..20]`, `R[1..4,7..10]`, `[web|db]`. Each picks
  exactly what the same range makes as ids, padding and all — `id=u[1..10]`
  takes `u10` but not `u01` — and the text around it still takes globs.
  Commas and bars inside the brackets belong to the range, not to the
  selector. A selector whose brackets are meant as written (a `name=` is free
  text) still matches what is written, and what its range makes besides; one
  whose brackets do not expand (`[x..1]`) matches only as written.
- `color=`{.ix} takes any CSS colour — hex (`#4fa3ff`, `#fff`), a name (`teal`),
  or a function (`rgb(1,2,3)`, quoted if it contains a space). One the browser
  cannot read is [reported and dropped]{.ix t="warnings!colour the browser cannot read"}: the canvas ignores a colour it cannot
  parse and silently keeps the last one, which would paint the net in the
  previous net's colour.
- []{.ix t="globs; selectors!globs in"}**Globs work in every part of a selector**, tags included: `*` stands for
  any run of characters and `?` for exactly one. `model=r76*` takes r760 and
  r7625 alike, `model=r762?` only the five-character one, `u1?` the slots
  u10–u19, and `+stor*` any tag starting `stor`.
- []{.ix t="link rules!one per cable"}**One line per cable is fine.** A file that writes every cable as a `link`
  line of its own, the way a script writes one from a cabling list, opens in
  about a second: 46,000 such lines (2.5 MB) on a floor of 12,611 devices
  parse in 1.2 s and are on screen in 1.7 s. That holds whichever way each end is written — an exact
  `path=`, a bare path or name, `name=`, `id=`, any `key=value`, or one of
  these with more terms after a comma — because those are looked up rather
  than tested against every element. An end with a wildcard (`*` or `?`), a
  range (`id=u[01..20]`), a tag (`+tag`, `^tag`) or a `!` cannot be looked
  up, and is tested against every element once for each different way it is
  written, not once per line:
  a wildcard on every line of that file takes about 7 seconds, and the load report then
  says why it was slow and what to write instead.
- `scope=`{.ix} groups matches per rack/row/room/… before wiring.
- `mode=`{.ix} is `star` (A×B, default with two selectors), `mesh` (default with
  one), `chain`, `ring`, or `pair` (A[i] to B[i]; with one selector,
  consecutive matches pair off — 1st–2nd, 3rd–4th, …). `pair` between two
  selectors of different lengths stops at the shorter one and reports how
  many were left unwired[]{.ix t="warnings!`mode=pair`"} — two spines paired with eight ToRs is two cables
  and six racks with no uplink, which `mode=star` is almost always what was
  meant. With one selector an odd count leaves one over, which is inherent
  and says nothing.
- `cap=`{.ix} stops a rule after that many cables, which is how a selector that
  turns out to match half the floor is kept from wiring all of it. A cap that
  is not a whole number between 1 and 100,000,000 is reported and ignored, and
  a rule that hits its cap says so.
- `splice=N`{.ix t="`splice=`"} gathers every N consecutive matches of the first selector into
  one cable to each element of the second — a breakout harness, four servers
  spliced into one cable to a ToR port. See [Splices](#splices) below.
- A rule wires **two** selectors. A third token is [reported]{.ix t="warnings!third token on a link rule"} rather than
  dropped, which is what catches a mistyped option — `scoope=rack` cannot be
  told apart from selecting on an attribute called `scoope`, but it can be
  counted.
- []{.ix t="warnings!rule that wires nothing"}A rule that wires nothing says so: a selector that matched no elements (the
  shape a typo makes) and a rule whose matches produced no cables are both
  reported as warnings rather than left as a silently empty fabric. A
  `scope=` that names no kind in the layout says which kinds there are
  (`scope=rw` — did you mean `scope=row`?), and one that keeps the two sides
  apart — ToRs in the rack rows, spines in a row of their own, `scope=row` —
  says so and names the scope that holds both, or none.
- A `net`{.ix} line takes `label=`, `color=`, `style=`{.ix}, `width=`{.ix t="`width=`!on a net"}, `show=`, `gbps=`
  and `traffic=`; anything else is reported with the setting it was most
  likely meant to be (`gpbs=` — did you mean `gbps=`?)[]{.ix t="warnings!unknown setting on a net"}. A quote left open
  anywhere is [reported too]{.ix t="warnings!quote left open"}: it runs to the end of the line, so
  `"label="x" gbps=400` is a label reading `x gbps=400` and no capacity.
- []{.ix t="nets!visible at the start"}Declared nets **start visible** on a modest floor (up to 20,000 cables in
  total), so wiring something draws something. Past that they start unticked —
  a hyperscale floor's first render should be the floor. `show=`{.ix} on a `net`
  line (or `on=`) settles it either way, and takes any spelling of yes or no —
  `yes` `y` `on` `1` `true`, `no` `n` `off` `0` `false`. Anything else warns
  and leaves the decision to the size rule.

Networks toggle on and off in the [Networks panel]{.ix t="Networks panel!toggling nets"}, and modest fabrics start on (see
above). Collapsed or zoomed-out regions merge their cables into one thicker
line; very dense views fade automatically.

## The details part {ix="details part; `#~detail`; `#~cable`"}

What is unique to one element — a serial number, a MAC, an asset tag — or
to one cable — the ports at its two ends — can be written apart from the
lines above, at the end of the file, a line each, by path:

```dc
dc hall
  row a
    rack r[01..04] u=42
      node leaf at=42 role=leaf +switch
      node u[01..20] role=server

net data
link data id=u* id=leaf scope=rack

#~detail hall/a/r01/u01 serial=SN112648 mac=b8:ce:f6:10:82:01 +asset9100
#~detail hall/a/r01/u02 serial=SN217377 mac=b8:ce:f6:10:82:02 +asset9101
#~cable data hall/a/r01/u01 hall/a/r01/leaf ports="eth0 <-> Ethernet1"
#~cable data hall/a/r01/u02 hall/a/r01/leaf ports="eth0 <-> Ethernet2"
```

So the lines that make the floor plan stay ranges and rules, which they
could not be with a different serial on every server and a comment on every
link line, and the details are still in the file. `dccompact` writes this
part itself, [from a file that has them on its lines](#dccompact--the-same-floor-plan-written-shorter).

- **`#~detail PATH key=value … +tag …`{.ix t="`#~detail`!form of"}** gives the element at that path
  values of its own. They are applied as the file is read, **exactly as if
  written at the end of its own line**: what it holds inherits them, the
  filter and link rules select on them, results files find it by a `name=`
  given there, and the inspector lists them (in italics; hover one for the
  line it came from). The path is the element's full path, as the inspector
  shows it, matched as written.
- **`#~cable NET PATH PATH key=value …`{.ix t="`#~cable`!form of"}** gives one cable values of its own:
  its net, then its two ends, in either order. The cables of a `count=2`
  pair take a line each, the first line to the first cable.
  `ports="eth0 <-> Ethernet5"`{.ix t="`#~cable`!`ports=`"} names its two ports, the first end's first;
  **hovering the cable shows each at its end** — `r01/u05 eth0 ↔ r01/leaf
  Ethernet5` — and anything else the line gives (`note="patched 2026-11"`{.ix t="`note=`"}).
- []{.ix t="comments!`#~`"}**They start `#~`**, so any reader that does not know them — an older
  viewer, anything else that reads a `.dc` — skips them as comments. No
  file that does not use them changes meaning, and an older viewer draws a
  file that does exactly as this one does, without its details. Every word
  is still free to be an element kind, `detail` and `cable` included.
- **They may stand anywhere** and take no place in the tree, as a comment
  takes none; `dccompact` writes them at the end. Values are taken as
  written: a `{placeholder}` in one is not filled in.
- []{.ix t="`#~detail`!keys it may not set"}**A details line says what an element is, never where.** `id=`, `u=`,
  `w=`, `at=`, `size=`, `cols=`, `dir=`, `gap=`, `align=`, `seq=`, `if=`,
  `cables=`, `model=`, [`cell=`](#an-element-at-a-numbered-cell-cell) and the [floor tile](#racks-at-their-floor-tiles-layouttiles)
  keys `layout=`, `tile_start=`, `grid=`, `front_grid=`, `footprint=`,
  `facing=`, `flush=`, `anchor=` and `shift=` belong on the element's own
  line; one given in a details line is reported and left out (`tile_row=`
  and `tile_col=`, which are not read, are reported too). A cable's details cannot give its
  rule's options either (`gbps=`, `count=`, `scope=`, …).
- []{.ix t="warnings!details lines"}**Mistakes are reported on their own line**, never guessed at: a path no
  element has (naming the one meant when it differs only in case), a path
  given details twice (the later line is left out), a value the element's
  own line sets too (the line's is kept), a number or size the viewer cannot
  read (checked as on any line), a cable detail for two ends no cable of
  that net joins, and more cable details than there are cables.

## How cables are drawn {ix="cables!how they are drawn"}

A cable leaves its device from the **left or right edge**, never the middle,
steps out into a **[lane]{.ix t="lanes"}** running beside the devices, and follows it — the
way cables run up a rack's cable manager. Everything in one rack (or any one
container) puts a given net on the same side at the same distance, so a
rack's twenty server-to-ToR cables share one line beside the servers, with a
short stub from each server into it, rather than twenty lines fanning across
the rack.

[]{.ix t="cables!several nets on a device"}When a device carries **several nets, they leave from opposite sides**: data
on the right and mgmt on the left, say, so the two never draw on top of each
other. A third net takes a lane of its own further out, on whichever side has
fewer. The choice is made per container — each net goes to the side its
devices have fewer nets on — and racks that carry the same nets make the same
choice, so an uplink leaves its ToR on the side the spine's own lane is on.

Two devices in the same column of the same container (a server and its ToR)
are joined along their shared lane. Anything further apart steps out into its
lane at each end and crosses between the two **[as a curve]{.ix t="cables!curved"}**: it leaves each
device sideways, the way that device's lane runs, and bends round to arrive
at the other end the same way. The cables sharing a port are **[fanned out]{.ix t="cables!fanned out"}**
along its lane — ordered by where their other end is, a little apart, within
the device's height — so forty ToR uplinks arriving at a spine do not meet
in one spot. **[curved cables]{.ix t="Networks panel!curved cables"}** in the Networks panel switches the crossings
back to straight lines (they stay fanned out), and a view dense enough to
fade to a haze — more than 10,000 cables — draws them straight anyway, since
there a curve costs half as much again to draw and cannot be told from a
line.

[]{.ix t="cables!tens of thousands"}**Tens of thousands of cables.** Past 20,000 cables a net starts unticked
(see [Networks](#networks)), so a big file opens on the floor alone. For the
46,000-cable floor above, ticking the net draws every cable in under half a
second, a pan takes a few hundredths of a second, and a zoom step about a
third of a second: each step into a new level of detail lays the cables out
again. Those figures are from a headless browser drawing without a graphics
card; a desktop browser draws faster.

**A bus is met along its length.** `cables=bus`{.ix t="`cables=`; buses"} on an element — a long,
thin one, drawn across the devices it serves with `w=` — makes every cable
arrive at its top or bottom edge, whichever faces the device at the other
end, square to it and at the point nearest that device: the racks under an
overhead busway drop straight onto it where they stand, instead of all
meeting it at one end. The device end still leaves by
its side and lane. Two buses join edge to edge where they overlap.
`cables=sides` is the default, and anything else is reported.

```dc
node BUSWAY w=200 cables=bus +switch      # an overhead busway along the row
node PDU[1..8] role=pdu                   # each rack's power, under it
link power name=BUSWAY role=pdu
```

## Splices {ix="splices; `splice=`; breakout harness"}

In a rack of sixteen servers, every run of four is often cabled into a
harness that splices the four into a single cable, and that one cable runs to
the ToR. `splice=N` on a link rule says so:

```{.dc .fragment}
link data role=server role=tor scope=rack splice=4
```

Each run of N servers gets a **[slim marker]{.ix t="splices!marker"}** beside it, in the net's own
colour, with the N stubs drawn coming together inside it; **one heavier
cable** runs on from the marker to the ToR. The marker is part of the cable
layer — it has no label, takes no rack space, and toggles with its net — so it
never reads as a device.

- []{.ix t="splices!runs of"}Runs are **consecutive in the rack, from the bottom** — U1–4, U5–8, … — in U
  order whatever order the lines were written in, and **never cross from one
  rack into the next**, even with a wider `scope=`. Eighteen servers make four
  runs of four and one of two; a run of one is simply a cable.
- Every server is **still wired to its ToR**: the links are the same ones the
  rule makes without `splice=`, and each carries the splice it runs through.
  Link counts, the inspector, and *show only this element's cables* work as
  they do without a splice — isolating one server shows its own cable into the marker and on to
  the ToR, and none of the other three on the harness.
- The inspector names a server's splice (`data: 4 into one cable to tor`) and
  counts the splices arriving at a ToR or below a container
  (`data ×4 (16 cables into 4)`).
- A splice gathers the first selector's matches onto cables to the second, so
  it needs **two selectors and `mode=star`**; anywhere else it is reported and
  ignored[]{.ix t="warnings!`splice=`"}. N is a whole number from 2 to 1000.
- Collapse the rack and its splices are inside it. A harness to a ToR in
  another rack folds into the collapsed rack's one thicker cable, as unspliced
  cables do.

`examples/splice.dc`{.ix} is a small floor wired this way.
