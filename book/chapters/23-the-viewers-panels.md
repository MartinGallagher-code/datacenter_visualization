# The viewer's panels {#the-viewer ix="viewer!window of; panels"}

Around the floor plan the viewer has a top bar and two side panels. What
each part does:

- []{.ix t="panels!folding"}**Every titled part of the side panels folds**: a section (Files,
  Structure, Colour by, Overlays, Networks, Load generator, Cable load, Findings,
  Measured against the model, Inspector), a list inside one (Busiest
  cables, Run it for real, Where to look …) and each part of the
  inspector (Readings, Cable load, Findings, Measured flows). A click on a
  title folds it to that title, and what is folded stays folded across
  redraws and reloads. A folded section still says in a few words how
  things stand — the cables' total, how many servers have findings, how
  many flows are off the model — and the buttons in its title (Run/Stop,
  Off, mark on the floor) work without unfolding it. A section with nothing
  to show is not shown, and a section's title stays at the top of the panel
  while its contents scroll under it. **[Alt+click]{.ix}** a title to open that one
  alone, every other beside it folded; Alt+click it again to open them all.
  **[Collapse all]{.ix}**, at the top of each side panel, folds every section of
  that panel to its title; once they all are, it reads **Open all** and
  opens them again. The parts inside a section keep what they were.
  The **Inspector** is the right panel's first section — what was clicked
  is what is being looked at — and its own parts sit a step below the
  panel's sections.
- []{.ix t="look of the viewer"}**The look** is the project site's drawing sheet. Dark is a blueprint
  marked up in yellow, and light is drafting vellum marked up in red pencil.
  The floor plan is drawn on the sheet, over a faint drafting grid, and the
  panels are its margin. Lettering is in the system's own fonts, so nothing
  is fetched. A rack, or a device standing on the floor, that is at least
  24 pixels across on the screen is drawn with depth: rounded corners, a
  shadow and a lit top edge. Anything smaller is a flat box, so a
  whole site at a glance draws fast. A reading is always drawn
  in exactly the colour its ramp or verdict gives.
- []{.ix t="themes, light and dark; Light and Dark buttons"}**Light or dark**: the **Light** button in the top bar turns the panels
  and the floor plan light, for a bright room or a printout, and **Dark**
  turns them back. Dark is the default, whatever the system's own setting.
  The choice is kept for next time.
- []{.ix t="top bar"}**The top bar**, left to right after the filter:
  - **Front | Plan** (P): the tile rooms from above, or from the front. It
    is there only when the layout has a `layout=tiles` room, with the tiles
    on, or has a room and the tiles are set to every room.
  - **Fit** (F).
  - **[View]{.ix t="View menu"}**: a menu of what is drawn. It holds **hide non-matching**,
    **values**, **tiles** (as the file says; every room, as if each said
    `layout=tiles`; or off, every tile room in rows: see
    [the tiles switch](#without-the-tiles-the-tiles-switch), shown with any
    layout), **pack** (the racks with no tile stood on free tiles in their
    room: see
    [pack](#every-room-on-its-tiles-and-the-racks-with-none-packed-in), shown
    while a room is tiled), and **Export plan…**, the tile rooms saved as a floor
    plan drawing in DXF, PDF or SVG
    ([on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg)).
    A dot on the button says something in it is changed from how the
    viewer starts. Esc, or a click anywhere else, closes it.
  - **[Edit layout]{.ix}**, **[Load files…]{.ix t="Load files"}**, **Light**/**Dark** and **Restart**.
  - The notices chip, when there are any.
- []{.ix t="empty viewer"}**The empty viewer** shows a title block: what the viewer is, its
  version, **Write one** (Edit layout) and **Load files…**, and **Open an
  example**[]{.ix t="Open an example"}, a list of the repository's examples with what each one is and
  how big. Each opens by its address, as the project site's links do, with
  its results where it has them. The sheet goes as soon as a layout is
  loaded, however it came, and is back after **Restart**.
- []{.ix t="picks; routes between picks"}**What connects these?** Shift-click (or Ctrl/⌘-click) elements on the
  floor plan or in the tree to pick them; each pick gets a numbered tag.
  With two or more picked, only the cables between them are drawn: for each
  pair, every network that joins the two on its own, by its shortest routes
  — and every equally short alternative, so two servers in different rows
  show all the spines they could cross. The inspector lists the picks and,
  per pair, each network and how many hops it takes (`u05 ↔ u07 · data: 4
  hops`). A route crosses from one network to another only when no single
  network joins the two, as in a layout that gives each tier its own net; it
  never borrows a server's mgmt cable to reach the data fabric. A pick can be
  a container — two racks show the uplinks between them. Untick a network to
  route without it; Shift-click a pick again, or its chip, to drop it; **Clear**
  or Esc forgets them all. With cable load on, the picks box can also count
  only the flows between the picks, and send a test flow from the first to
  the second — see [Between picks](#between-picks-only-their-flows-and-a-test-flow).
- **Hover a cable** to see it: its ends, what it can carry, what it carries
  and the flows over it — see [Hovering a cable](#hovering-a-cable). With
  nothing to load, the [load generator](#the-load-generator-a-load-with-no-file)
  makes a load up.
- **[Files]{.ix t="Files panel"}** — the panel's **[Open folder…]{.ix t="Open folder"}** keeps a directory open beside the
  canvas, instead of a dialog that shows one and forgets it. Layouts and
  results are listed with their sizes (worth seeing before clicking a 300 MB
  file); a click loads one — a `.dc` as the floor plan, anything else as
  overlays added to what is already there — and a ✓ marks what is in. The
  extension only decides what is *listed*, never what can be opened: tick
  **[all files]{.ix t="Files panel!all files"}** and a `today.log`, a `metrics.dat` or a file with no extension
  opens exactly the same way, because the format is read from the file. Subdirectories
  open, the breadcrumb goes back up, `⟳` re-reads a folder that has gained a
  file, and the name filter takes globs (`mx*.tsv`). Dropping a folder on the
  window opens it here. In Chromium the folder and the path inside it come
  back after a reload, behind one click for the permission the browser will
  not keep; elsewhere it falls back to a directory input, which lists the same
  tree but has to be chosen again each session. Nothing is read until it is
  clicked, and clicking a results file that is already loaded re-reads it —
  replacing its overlays rather than counting every sample twice, since the
  format is append-only. A file is known by its path below the open folder, so
  `monday/results.tsv` and `tuesday/results.tsv` are two files and stay two
  sets of overlays; where a load genuinely cannot tell two files apart (two
  named the same, dropped together, with no path between them) they are
  numbered and the report says so.
- **[Restart]{.ix}** — empties the viewer: no floor plan, no overlays, no filter, no
  selection, and a blank canvas. **Remove all** in the Overlays panel clears
  only the overlays and leaves the floor plan drawn; this clears the lot. What
  survives is the workspace rather than its contents — panel widths and folds,
  and the folder held open in Files, so the next thing to load is one click
  away.
- []{.ix t="load report"}**The load report** — every load says what each file did, in a chip at the
  right of the top bar (`✓ 3`, or `⚠ 1` when something did not go as asked).
  Click it for the report; a load with a problem opens it by itself. It sits
  in the top bar rather than a panel because a panel collapses, and the one
  thing saying a file did not arrive must not be collapsible. It names the
  quiet outcomes in particular: a file with no data lines in it, a file whose
  lines are not in `test target value` form, **[two layouts at once]{.ix t="warnings!two layouts at once"}** (a viewer
  holds one floor plan — it says which won and which were ignored), and a file
  re-read over itself (it replaces what it brought before, rather than
  counting its samples twice). Warnings inside a file name that file, so
  `line 5:` is never ambiguous between two.
- []{.ix t="panels!collapsing and resizing"}**Panels** — either side panel collapses to a slim rail (the `‹` / `›` in
  its heading, and the rail brings it back) and resizes by dragging the edge
  beside the canvas; double-click that edge to reset a width. Every section
  inside a panel — Files, Structure, About, Overlays, Networks, Inspector —
  folds to its heading when the heading is clicked. Widths, collapsed panels
  and folded sections are all remembered between visits.
- []{.ix t="zoom; pan; level of detail"}**Zoom / pan** — wheel and drag (level-of-detail keeps hundreds of
  thousands of elements smooth). []{.ix t="Fit"}`f` fits selection, `0` fits all. Fit,
  `f`, `0`, a double-click on a row of the tree, and a click on an element
  named in a panel (a finding, a busy cable's end) glide to their view in
  about a quarter of a second. With the system set to reduce motion, or in
  a tab that is not showing, they jump instead. A turn of the wheel or a
  drag while one glides stops it where it is. Nothing is redrawn while
  nothing moves. Labels grow
  with the zoom — each is sized from its element's on-screen height — so
  zooming in to read something makes it bigger, up to a ceiling.
- **Front | Plan** (`p`) — draws the `layout=tiles` rooms from above, each rack
  the square of its floor tile, and back again: see
  [the plan view](#from-above-the-plan-view). In a layout with no tile room,
  or with the **tiles** switch off, the switch is not shown and `p` does
  nothing. []{.ix t="plan view!names shortened in"}From above, a name too long for its tile drops the parts it
  shares with the other names in its room (`AI_HC_42_P150_56` is written
  `P150_56`), and on a tile too small even for that, it is the shortest end
  of its name that no other there ends with (`56`). No two come out the
  same.
- []{.ix t="reloading the page"}**Reloading cannot empty it by accident.** A reload loses everything
  loaded, built, edited or set, so once you have done anything since the
  page opened, Ctrl+R (⌘R, F5) does nothing and a note says so, and the
  browser's reload button or closing the tab asks first. A page just as its
  URL loaded it, untouched, reloads as ever: the reload brings it all back.
  **Restart** empties the viewer too, so it asks first while there is a
  floor plan or a metric to lose, and says which.
- []{.ix t="expand and collapse; collapsed containers"}**Expand / collapse** — double-click any container, use the tree, or the
  Collapse racks/rows/rooms buttons. Collapsed containers show their
  aggregate results computed from all raw samples inside them.
- **[Filter]{.ix t="filter"}** — the top bar matches anything: bare words search ids, names,
  tags and attributes, and a bare glob (`*serv*`, `r76?`) searches exactly the
  same fields, plus the full path so `DH1/A/*` is a query; `+gpu` tags (globs
  too: `+stor*`, `+gp?`);
  `kind:rack`; `model=r76*` (`?` matches exactly one character);
  `net:storage`; [result queries]{.ix t="filter!result queries"} like `temp_c>70`, `burnin=FAIL`,
  `has:iperf_gbps` (a test name can be loaded from more than one file, and the
  element matches when any of them reads over the threshold); `!` negates, `|` ors, space ands. Matches keep their
  ancestors visible; "hide non-matching" prunes everything else, otherwise
  non-matches are dimmed.
  []{.ix t="filter!sections; filter!boolean logic"}**Sections, and boolean logic.** `in:A01`{.ix t="`in:`"} is everything inside A01 (and A01
  itself) — by id or name, or by path, `in:H1/A01` for the A01 in hall H1.
  Values take ranges the way a layout writes them: `in:A[01..04]`,
  `in:R[01..08,12]`, `name=u[01..10]` — and so does a bare name:
  `ht11r01u[7..11]`, `ht11r[01,05,07]u[7,9]`, each bracket a range (`7..11`),
  a list (`1,5,9`) or both (`1..4,7`), spaced as you like (`[07, 09]`). A number in a range matches however
  it is padded, so `u[7..11]` finds `u07` to `u11`; a range matches whole
  names, so `u[5..6]` is not `u50`. Terms combine with `and`, `or` and
  `not` (any case) and parentheses: `not` binds tightest, then `and` (or a
  plain space), then `or`, so

  ```text
  role=server (in:A[01..04] or in:B07) not +gpu
  role=server in:H1/A01 or role=server in:H2/A[05..08]
  ```

  each pick out servers in several sections at once. A `|` still joins only
  the two terms beside it (`+gpu a | b` is `+gpu` and either), and a quoted
  `"or"` is a word to search for, not an operator. The load generator's
  **hosts** box reads the same language, and says how many hosts it takes as
  you type.
  []{.ix t="filter as; metrics!second name of"}**A metric with a space or a slash in its name has a second name** that the
  box can read: `iperf Mb/s (out)` answers to `iperf_mb_s_out`, and every
  overlay card prints its own under **filter as** — click it to filter by that
  metric, or type it into a comparison (`iperf_mb_s_out>18000`). The original
  name still works where it can be typed at all; `slug=`{.ix} on a `!test` line
  sets a different one.

![`examples/small.dc` filtered with `role=server in:R01`: the servers of rack R01 in every row stand out, and everything else is dimmed.](figures/filter)

- **[Overlays]{.ix t="Overlays panel"}** — check any number of tests. With N enabled, every element is
  split into N side-by-side slices, each colored by its test with the test's
  short name and value printed on it (2, 3, 4, 5… all work). Per overlay you
  pick the aggregation, palette, and value range live.
  **[Hide all]{.ix}** unticks every overlay without unloading it, and **[Remove all]{.ix}**
  drops them and their samples — both at the top of the panel, since a
  results file can carry twenty-odd overlays. **standardize all** there
  standardizes every metric at once, overriding each card's own setting
  without overwriting it (see
  [Standardizing a metric](#standardizing-a-metric)). Overlays are **grouped by the
  file they came from**, and each group's header collapses it, so an mx export
  and an iperf export loaded together stay tellable apart; the header counts
  the group's overlays and how many are shown, and its **×** removes that
  file's overlays alone. **[sort A–Z]{.ix}** orders the metrics alphabetically within
  each file; unticked they keep the order the file wrote them in, which the
  exports choose deliberately (mx and iperf write theirs in reading order).
  []{.ix t="overlays!one file each"}**Files never combine**: every overlay belongs to exactly one file, so two
  files that both carry a test called `temp_c` are two overlays with two sets
  of samples, two domains and two cards — one under each file's group. To
  accumulate a metric over time, concatenate the runs into *one* file, which
  is what the append-only format is for. Loading the same file again re-reads
  it, replacing what it brought before rather than counting its samples twice.
- **Colour by** — every device coloured by its kind, its name, its tags or
  one attribute, with a key of the groups: see
  [Colour by](#colour-by-each-device-by-its-group).
- **[Networks]{.ix t="Networks panel"}** — toggle each named fabric, or **Show all** / **Hide all** them
  at once; opacity slider for dense views.
- **[Measured flows]{.ix t="measured flows"}** — `mx export --peers` and `iperf_orchestrator` write one
  sample per *flow*, tagged `peer=`. []{.ix t="draw measured flows"}Those overlays offer **draw measured
  flows**, which paints each measured pair as a dashed curve coloured by its
  own value, and the inspector lists a host's flows per peer (worst first)
  rather than only the aggregate that hides them — `→ peer` for what it
  sent, `← peer` for a metric of what it received. `peer=wr01r01u02` in the
  filter bar selects the hosts that measured a flow to that host, globs
  included. **A flow is not a cable**: mx and iperf measure end to end, so a
  flow between two servers in one rack really crossed server → ToR → server,
  and neither tool can say how the traffic divided across the hops. **load
  the cables** models it — routes every flow over the fabric and draws each
  cable by what lands on it (see [Cable load](#cable-load-where-a-flow-metric-lands));
  measured per-cable numbers still need switch interface counters.
- []{.ix t="Networks panel!cable load in"}**Cable load and capacity** — with a metric loaded onto the cables, the
  Networks panel holds what the cables show (model, counters, the two
  compared, or the change since taking something out), the colour key, the
  routing (hashed per connection with **Re-roll** and the connections a
  flow, polarized, adaptive, by capacity, or packet spraying), the spread for an
  estimate, the what-if, and the busiest cables or biggest changes; **width
  by capacity** draws each cable by its `gbps=` instead. See
  [Capacity](#capacity-what-a-cable-carries) and
  [Cable load](#cable-load-where-a-flow-metric-lands).
- **[Inspector]{.ix}** — click an element for its tags (click a tag to filter by
  it), attributes, U-slot, link counts, and all its readings. Cables hang off
  the leaf devices, so a rack, row or room reports **[links below]{.ix}** instead:
  every cable in its subtree per fabric, split into the ones that stay inside
  it and the ones that leave. **[Show only this element's cables]{.ix}** then hides
  every cable that neither starts nor ends inside the selection, at any level
  — one server's two cables, or everything entering and leaving a room.
  The elements at either end of the surviving cables are marked with a faint
  wash and outline (a dot where they are too small to outline), so the far
  end of a hairline is visible without tracing it.

## Colour by: each device by its group {ix="Colour by"}

A hall of 2,000 devices drawn in one grey says where they are, not what they
are. **Colour by**, the section under the Inspector, colours every device by
a group, picked in its heading:

- []{.ix t="Colour by!kind"}**kind** — `node`, `pdu`, `crah`: the word each device's line starts with.
- []{.ix t="Colour by!name"}**name** — the name with its numbers taken out, so `leaf1` to `leaf8` are
  one group, `leaf#`, and `u01` to `u42` another, `u#`; the key gives the
  first and the last of each (`u# u01 … u42`). A name with no number is a
  group of its own.
- []{.ix t="Colour by!tag"}**tag** — the device's tags, its own and its containers', together: the
  servers tagged `+gpu` one group, those tagged `+gpu +nvme` another. A tag
  every device carries (a `+prod` on the whole hall) says nothing about any
  of them, so it is left out, and the key says so.
- []{.ix t="Colour by!attribute"}**an attribute** — `role=`, `model=`, then every other attribute some
  device has, A to Z: `role=server`, `role=tor` and `role=spine` are three
  groups. An attribute is read as the inspector shows it, inherited from a
  container, from a [device model](#device-models-a-datasheet-written-once) or from the
  [details part](#the-details-part); its case does not matter (`Server` and
  `server` are one group). Layout keys (`at=`, `u=`, `cell=`, `facing=` …)
  are not offered.

Only devices are coloured — every line with nothing under it, other than an
empty rack, row or room, or a [cable tray](#cable-trays-round-the-walls-perimeter) round a room's walls; a rack, a row,
a room and a tray keep their own look. **A row takes a faint tinge** of the group
most of its devices are in, over its empty floor and the band with its name,
so a row of storage is told from a row of compute from far out. A rack closed
to one block (and every rack in [the plan view](#from-above-the-plan-view))
is drawn in the colour of the group most of its devices are in; when two
groups have as many, the bigger group overall. The [Structure tree]{.ix t="Structure tree!colours in"} shows each
device's colour beside its name, and a container's as a ring.

![`examples/tiles.dc` from above, coloured by `role=`: each rack in the colour of most of its devices, with the key of the groups beside it.](figures/colour-by)

[]{.ix t="Colour by!key"}**The key** lists every group, the biggest first, with how many devices are
in it, and those with none (`no role`) last, drawn plain. The first eight
groups get eight colours, chosen to be told apart on both the dark and the
light floor and by colour-blind eyes; past the eighth, groups share a grey,
and the key says so. **Colours stay with their groups**: the same layout
always gets the same colours, whatever order its lines are in, since the
groups are ranked by their size and then by name.

- []{.ix t="Colour by!choosing a colour"}**Click a colour in the key to choose another.** It is drawn at once and
  kept, for that group of that colour-by choice (`role=server`), for next
  time and in every layout, and the automatic colours move up to fill the
  gap: a group given a colour by hand frees its slot, so one past the eighth
  gets it. The **×** beside a group gives it back its automatic colour, and
  **[Reset colours]{.ix}** all of them.
- []{.ix t="`color=`!and Colour by"}**A device's own `color=` wins.** `color=` on a device's own line, its
  model's or its `#~detail` line (any CSS colour, as on a `net` line) is
  that device's colour, and colour by leaves it alone. A `color=` it only
  inherits from a row or a rack gives way to its group's.
- []{.ix t="Colour by!and overlays"}**Overlays draw over both.** While any overlay is ticked, its readings are
  what the floor shows, and the groups are not drawn: devices with no
  reading are drawn plain, so the readings stand out. The section says so,
  and untick the overlays (**Hide all**) to see the groups again.
- **The inspector says where a device's colour comes from**: `role=server
  (colour by role)`, `#abcdef — its own color=, which colour by does not
  change`, or for a rack, `most devices in it: role=server (colour by
  role)`. A device name's label is written in black or white, whichever
  reads on its colour.
- **Off** draws the devices as they are without it. The choice is not kept
  between visits — a link keeps it instead: `?colorby=role`{.ix t="`?colorby=`"} (or
  `?colourby=`, `?colorby=tag`, `?colorby=name`) opens the layout coloured.
  A `?colorby=` that no device has is reported, and everything is drawn
  plain. **Restart** turns it off.
- **Light or dark**, each colour is the same group in the other theme, a
  step lighter or darker to read on its floor.
