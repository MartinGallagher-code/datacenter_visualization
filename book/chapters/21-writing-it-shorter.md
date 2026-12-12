# Writing a layout shorter {#dccompact--the-same-floor-plan-written-shorter ix="`dccompact`"}

A generator writes what it sees, a line at a time: **Build from data** a
`node` line per host, `dcfabric` a `link` line per pair of switches. Where a
person would have written a range, `dccompact` writes one — and checks that
the file it writes draws exactly what the file it read did:

```sh
dccompact fabric.dc > short.dc
dccompact --drop-comments fabric.dc -o short.dc
dccompact --no-details floor.dc > short.dc   # every value left on its line
tools/dccompact floor.dc > short.dc          # ... or straight from a clone
```

In the viewer, **[Compact]{.ix t="Compact (Edit layout); Edit layout!Compact"}** in the layout editor does the same to the text
being edited, and says what it did beside the button (hover it for the
details). One undo puts the old text back.

[]{.ix t="`dccompact`!what it rewrites"}What it rewrites:

| Written | Compacted |
|---|---|
| `node u01` … `node u40`, otherwise alike | `node u[01..40]` — and `[1..39x2]`, `[A..H]`, `R[1..4,7..10]`, `[web\|db\|cache]`: every shape a range can take |
| `rack r01` and `rack r02`, each holding the same | `rack r[01..02]`, what they hold written once |
| `name=wr01r01u01`, `name=wr01r01u02`, … | `name={room}{rack}{id}`: a value that only repeats the line's own id and its ancestors' becomes [placeholders](#placeholders) |
| a `link` line per pair of switches | a few rules: `link data kind=node,id=leaf* kind=node,id=spine* count=2`, with `mode=pair`, `mode=chain`, `scope=rack` and the like where they make exactly those cables |
| ends a glob would take too many of, or more than sixteen | ranges: `link data id=u[01..12] id=lfa scope=rack` and `link data id=u[13..20] id=lfb scope=rack` for servers split between two leaves |
| `serial=`, `mac=` or `+asset…` different on every server | moved to [the details part](#the-details-part), a `#~detail` line per server at the end, so the server lines merge |
| a `link` line's comment, `# Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2` | a `#~cable` line per cable, `ports="Ethernet49 <-> Ethernet1"`, which the viewer shows when the cable is hovered |

Build from data's plan for `examples/live/room-wr01.tsv`{.ix} is 18 rack and
node lines; compacted it is

```dc
dc DATA name="Hosts in the data" +generated

  room wr01
    row A
      rack r[01..02] u=8
        node u[01..08] name={room}{rack}{id} +generated
```

[]{.ix t="`apply`!`dccompact`"}**It writes no `apply` rules.** A setting
that racks named alike share stays on each of their lines wherever the lines
cannot merge, racks of different heights for one. Say it once, by hand, with
an `apply` rule (see [Settings by selector](#settings-by-selector-apply)):
`dccompact` keeps every `apply` line as written, and every attribute a
selector reads on its elements' lines.

[]{.ix t="details part!`dccompact`"}**What moves to the details part.** A value only some of a run of
neighbouring lines have keeps them from being one line. Where it is one
the viewer does not read, it moves to that element's `#~detail` line at the
end of the file, and the lines merge; the details are applied from there as
the file is read, so search, filters, link rules and results files see them
as they would on the line. A floor of four racks, a leaf and twenty servers
each, every server with its own `serial=`, `mac=` and `+asset` tag and every
cable's port in a comment, 172 lines, compacts to the same 16 lines of
floor plan and cables it does without them, then 80 `#~detail` and 80
`#~cable` lines.

- **Only where moving them lets lines merge.** A value on a line that merges
  with nothing stays where it is; so does one every line of the run has
  alike (it stays on the merged line), and one placeholders can write
  (`host=r-u01`, `host=r-u02` is `host=r-{id}` on the merged line).
- []{.ix t="`dccompact`!what never moves"}**What never moves:** `name=` (results files find elements by it), every
  setting the viewer reads (`id=`, `u=`, `at=`, `role=`, `color=`, `gbps=`,
  `ports=`, `model=`, `nic_gbps=`, `uplinks=` and the rest), the `+switch`
  tag, and any attribute or tag the file's own link rules, model lines or
  `apply` rules name: a rule that selects on `serial=` keeps every
  `serial=` on its line.
- []{.ix t="`#~detail`!`dccompact`"}**Only from a line that makes one element**, since a details line names one
  path; and not for an element that has a details line already.
- **A folded link line's comment** — the ports `dcfabric` writes — becomes a
  `#~cable`{.ix t="`#~cable`!`dccompact`"} line for each of its cables: one port pair each where the comment
  lists one a cable, else the whole comment as `note=` on the first. It is
  done only where the line made every cable of its net between its two ends.
- **`--no-details`**[]{.ix t="`dccompact`!`--no-details`"} keeps every value on its line and a folded link line's
  comment above the rules.
- []{.ix t="`dccompact`!longer output"}**The file can come out longer.** The details part is a line per element
  and per cable, so a floor where every server has its own serial is about
  as long compacted as it was, or longer: what changes is that the floor plan
  and the cables are a few lines, and the details are apart from them. The
  report counts them apart: `29 lines → 39 lines, 20 of them details`.

[]{.ix t="`dccompact`!read-back check"}**Nothing it writes is trusted.** The result is read back with the viewer's
own parser and compared with the original: the same elements in the same
order, with the same paths, kinds, ids, names, own attributes and tags
(compared as sets, since a value from a details line comes after those on
the line), and rack slots; the same nets, the same cables (net, both ends,
capacity, weight, splice and details — compared as a set, since rules that
are merged may draw them in a different order — with every port a comment
gave on the cable it was written for), the same device models and title;
the same boxes on the floor plan; and the same warnings, by what they say
rather than the line they name. A rewrite that does not come back the same is undone, line for
line, and the report says which line and why. So is anything it cannot be
sure of before it tries:

- []{.ix t="`dccompact`!what it leaves as written"}**Only neighbouring lines merge**, so the order of elements — which fills
  rack slots and places rows — never changes; and **never across a comment
  line**.
- []{.ix t="placeholders!`dccompact`"}A line using `{i}`, `{i0}` or `{n}` is left as written: those count within
  one line, and merging lines changes the count. So is one whose lines below
  it use `{seq}` without a `seq=` of their own, since each line's block
  counts on its own. (`{seq}`, `seq=` and `if=` on the line itself merge,
  and the check confirms it.)
- A line with **no id** — its id is its kind and its place — is left alone,
  as are ids that **no one width pads** (`u9` beside `u010`) and an id
  written twice.
- []{.ix t="link rules!`dccompact`"}**A link line is folded only when it joins exactly one element to exactly
  one other**, and the rules that replace it are tried against the whole
  floor first. A bare `leaf*` also takes a tier called `leaf` and anything
  named `Leaf…`, so `link data leaf* spine* count=2` over the switches in
  `examples/fabric/fabric.dc` makes 36 cables where there were 20: the
  selectors it writes are `kind=`, `id=` and `path=`, globs, lists and
  [ranges](#networks), and none is kept unless its rule makes exactly the
  cables the lines did. A range is written only where it is much the
  shorter, since an older viewer reads it as matching nothing. A pair
  written twice is two cables, which no one rule makes, and stays twice.
  Lines of one net fold only with lines of the same `count=`, `gbps=` and
  `weight=`.
- []{.ix t="comments!`dccompact`"}**A merged element line's own comment** is kept above it with the id it
  was on, or left out with `--drop-comments`{.ix t="`dccompact`!`--drop-comments`"}. A folded link line's becomes
  its cables' details (above); with `--no-details` it is kept above the
  rules, `# leaf1 spine1: Ethernet49 <-> Ethernet1, Ethernet50 <-> Ethernet2`,
  and `--drop-comments` leaves it out. Comments that differ inside the lines
  being merged keep them apart.

Compacting a compacted file changes nothing. The report, on standard error
(`-q`{.ix t="`dccompact`!`-q`"} for none), gives the lines before and after (and how many of them are
details), says the elements and cables are the same, what moved to the
details part, and lists what was left as written and why — for lines alike
but for a value, which value and why it stays: `line 12: left as written --
the next node line differs from it in name= (web-test-21, web-prod-22),
which results files find elements by`. []{.ix t="`dccompact`!exit status"}The exit
status is 0 when the layout is written, compacted or not; 1 when the file
cannot be read or holds no floor plan; 2 for a mistake on the command line.

`dccompact` is [Node]{.ix t="Node.js!`dccompact`"} rather than Python like the other tools, because the
viewer's parser is what "draws the same" is measured by, and a second parser
would be a second answer. Installed with `pip`, the `dccompact` command runs
the viewer's own copy with the `node` on `PATH` (Node 18 or later), and says
so if there is none; the editor's **Compact** needs nothing at all.

[]{.ix t="`dccompact`!time taken"}**Time:** it parses the layout twice, so it takes about as long as loading
it twice. `examples/mega.dc` — 518,000 elements and 1,148,000 cables, with
nothing to compact — takes about 13 seconds; `examples/small.dc` written out a
line per element and per cable (4,992 lines) compacts back to 28 lines in
about a second. 1,600 servers in 40 racks, each with its own serial, MAC and
asset tag, and a port comment on each of their 1,600 link lines (3,284 lines,
233 KB), compact to 7 lines of floor plan and cables and 3,200 of details in
about a third of a second, and the result parses no slower than the long
file (26 ms against 31 ms); 8,000 such servers take about a second, and
parse in 141 ms against 146.

[]{.ix t="sha256!of a compacted layout"}**One thing that does change:** a run's files carry the sha256 of the layout
they were made on ([the run carries its layout](#the-run-carries-its-layout)),
and a compacted layout is a different file, so a run made on the long one
says it was made on another layout. Every path is the same, so its readings
still land on the elements they were measured on.
