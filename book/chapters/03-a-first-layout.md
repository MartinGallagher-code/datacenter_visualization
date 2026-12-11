# A first layout

The quickest way to learn the layout format is to write a layout in the
viewer and watch it drawn. This chapter writes one from nothing, nine lines
long: a hall of two rows of twelve racks, each with a switch at the top and
twenty servers under it, every server cabled to its switch. Then it looks
at the editor the lines were written in, which works the same on any
layout you load.

## Opening the editor {ix="editor; Edit layout"}

Start the viewer with nothing loaded ([Installing and running
it](#installing-and-running-it)) and click **Edit layout** in the top bar,
or **Write one** on the empty sheet. The editor opens under the drawing: a
text box, and a bar along its top with a tally of what the text makes, a
reminder that Ctrl+Space completes, and the buttons **Insert template**,
**Syntax**, **Compact** and **Download .dc**. The **×** at the end closes
it. Drag the bar's top edge to make the editor taller or shorter, and
double-click it to put it back.

The viewer reads the text again each time you stop typing for a quarter of
a second, so the drawing, the tally and any warnings follow the line being
written. The first thing written into an empty viewer is fitted to the
window; after that the view stays where it is while you type, and the
**Fit** button in the top bar brings everything into view again. (The `f`
key does the same from the drawing, but while the editor has the cursor an
`f` is a letter typed into the text.)

## A room and two rows

Type these four lines:

```dc
# One room, written from nothing
dc DC1 name="My Datacenter"
  room R1 name="Hall 1"
    row A..B
```

![The editor after the first four lines: the site, My Datacenter, holding Hall 1, which holds two empty rows, A and B; the tally reads 1 dc, 1 room, 2 rows.](figures/first-room)

Every line of a layout has the same shape: a kind, an id, and then any
number of `key=value` settings and `+tags`:

```text
<kind> <id> [key=value ...] [+tag ...]
```

- **The first line** is a comment. A `#` at the start of a word begins a
  note for people, which runs to the end of the line and is not read, so a
  comment may have a line of its own or follow a line's settings. A `#`
  inside a value, as in `color=#4fa3ff`, is part of the value, and a line
  that begins `#~` carries details the viewer does read ([The detail
  lines](#the-detail-lines) describes them).
- **`dc DC1 name="My Datacenter"`** is the site, the top of the tree. Its
  kind is `dc`{.ix}, its id is `DC1`, and `name=`{.ix} gives it the name it
  is drawn with. A value with a space in it is put in quotes. Without a
  `name=`, an element is drawn with its id.
- **`room R1 name="Hall 1"`** is a `room`{.ix}, indented under the site, so
  it is in the site. [Indentation]{.ix t="indentation"} is the structure of
  a layout: a line belongs to the nearest line above it that is indented
  less. How far each line is indented does not matter, as long as children
  are deeper than their parent and lines side by side line up.
- **`row A..B`** is two rows, `A` and `B`, in the room. `A..B` is a
  [range]{.ix t="ranges"}: an id written as a range makes one element for
  each id in it. A `row`{.ix} lines up the racks in it side by side on a
  shared floor; these two are empty, so far.

The tally in the editor's bar reads `1 dc · 1 room · 2 rows`, and the
status bar under the drawing `4 elements`. Kinds other than these few are
allowed (any word makes a container, drawn as a box round what is in it),
and [Kinds](#kinds) in chapter 6 says which words the viewer gives a
layout of their own.

## Racks and servers

Add three more lines, indented under the row:

```dc
# One room, written from nothing
dc DC1 name="My Datacenter"
  room R1 name="Hall 1"
    row A..B
      rack R[01..12] u=42
        node tor at=42 role=tor +switch
        node u[01..20] role=server
```

![The editor after seven lines: two rows of twelve 42U racks, R01 to R12, each with a switch at the top and twenty servers filling its lowest twenty slots.](figures/first-servers)

- **`rack R[01..12] u=42`** is twelve racks, `R01` to `R12`. A range in
  brackets keeps the padding it is written with, so `[01..12]` gives
  `R01`, not `R1`. `u=`{.ix} on a `rack`{.ix} is how many slots it has,
  here 42. And because the line is under `row A..B`, it is made once in
  each row: what is indented under a range is made again for every element
  the range makes. The two rows hold 24 racks between them.
- **`node tor at=42 role=tor +switch`** is a device, a
  `node`{.ix}, called `tor`, in each rack. `at=`{.ix} pins it to a slot,
  U42, the top of the rack (slots count from U1 at the bottom). `role=` is
  an attribute: a setting of your own, kept with the element, shown in the
  Inspector, and matched by the rule that cables it below.
  Attributes are free; write whatever you know about a device as
  `key=value`. `+switch` is a tag, a bare word that marks the element:
  this one tells the viewer that traffic may pass through the device,
  which matters when loads are drawn on the cables.
- **`node u[01..20] role=server`** is twenty servers in each rack. They
  give no `at=`, so they fill the rack's lowest free slots, U1 to U20, one
  slot each; `u=2` on the line would make each two slots tall.

The two ids `tor` and `u01` repeat in every rack, and that is allowed: an
element is known by its path, the ids from the top down, such as
`DC1/R1/A/R03/u07`, and only a path need be unique. The tally now reads
`1 dc · 1 room · 2 rows · 24 racks · 504 nodes`: seven lines have made 532
elements. That multiplication is how a large site fits on a page;
[Ranges](#ranges) in chapter 6 has every form a range takes.

## The cables

Two more lines, at the left margin, wire the servers to their switches.
This is the whole layout:

```dc
# One room, written from nothing
dc DC1 name="My Datacenter"
  room R1 name="Hall 1"
    row A..B
      rack R[01..12] u=42
        node tor at=42 role=tor +switch
        node u[01..20] role=server
net data gbps=25
link data scope=rack role=server role=tor
```

![The editor after all nine lines: the same racks, each server now cabled to the switch at the top of its rack; the tally ends 1 net, 480 cables.](figures/first-cables)

- **`net data gbps=25`** declares a network called `data`. A
  `net`{.ix} line stands at the left margin, as a network belongs to the
  whole layout rather than to one room. `gbps=`{.ix} says what each of its
  cables can carry, in gigabits a second: 25. A `net` line can also give the network a
  label, a colour and a line style; this one takes the viewer's own.
- **`link data scope=rack role=server role=tor`** is a rule that makes
  the network's cables. A `link`{.ix} line names its network and then two
  selectors, here `role=server` and `role=tor`, and cables everything the
  first picks to everything the second picks. `scope=`{.ix} groups them
  first, here by rack, so that each server is cabled to the switch in its
  own rack and not to the other 23. Twenty servers in each of 24 racks
  make 480 cables, from one line.

The tally ends `1 net · 480 cables`, the **Networks** panel lists `data`
with a tick to hide or show it, and every server has a cable up to the top
of its rack. A click on a server shows its slot, its attributes and its
one cable in the Inspector.

What the nine lines make, line by line:

| Line | Makes |
|---|---|
| `dc DC1 name="My Datacenter"` | the site |
| `room R1 name="Hall 1"` | one room |
| `row A..B` | two rows |
| `rack R[01..12] u=42` | twelve racks in each row: 24 |
| `node tor at=42 role=tor +switch` | a switch in each rack: 24 |
| `node u[01..20] role=server` | twenty servers in each rack: 480 |
| `net data gbps=25` | a network, `data` |
| `link data scope=rack role=server role=tor` | 480 cables |

To keep it, click **Download .dc**. The browser saves the text as a file
named after the site, here `My_Datacenter.dc`, and that file loads back
into the viewer as it was written. Nothing is saved otherwise: the text
lives in the page until it is downloaded.

The rest of the format grows from these lines. [Describing a
site](#the-layout-file-dc) covers the line, its ranges, placeholders that
build names such as `name={room}-{rack}-{id}`, and attributes and tags;
[Floor tiles and the plan view](#racks-at-their-floor-tiles-layouttiles)
stands racks on their floor tiles; [Networks and cables](#networks) has
every kind of link rule.

## The editor at work

### Completions {ix="editor!completions; completions"}

The editor completes what you type. At the start of
a line it offers the kinds; after a kind and its id, the keys that kind of
line takes, each with a note of what it does; after a key's `=`, its
values. Some values come from the format, such as the `mode=` of a link
rule or the `style=` of a network. Others come from the layout itself:
`role=` offers the roles the file already uses, and `+` its tags, so a
layout's own words are always on the list. The list opens by itself while
a word is being typed, and **Ctrl+Space**[]{.ix t="Ctrl+Space"} opens it
anywhere; Ctrl+Space is Ctrl on a Mac too. The arrow keys move through it, Enter or Tab takes the
one marked, and Escape closes it. Outside the list, Tab types two spaces
rather than leaving the text box, since indentation is the structure.

### The Syntax panel {ix="Syntax panel"}

**Syntax** in the editor's bar opens a reference beside the text, headed
*Syntax — click to insert*. It has a section for each part of the format:
elements, layout, floor tiles, labels, the title block, ranges,
placeholders, numbering, conditions, attributes and tags, networks,
capacity and traffic, device models, `apply` rules, the details part,
selectors, and the filter bar. Each row is a snippet with a note of what
it does. A click puts the snippet into the text at the cursor: a whole line
on a line of its own, a single key where the cursor is. Indent it to where
it belongs. **Syntax** again closes the panel. [Syntax at a
glance](#syntax-at-a-glance) prints every row.

![The editor open on examples/small.dc with the Syntax panel beside the text, showing the first rows of its Elements section, each a snippet and a note.](figures/syntax)

### Between the text and the drawing {ix="editor!highlight; editor!selecting a line"}

While the editor is open, it and the drawing follow each other.

**Wherever the cursor is, what its line makes is highlighted.** Click into
a line, move to it with the arrow keys, or select several lines, and
everything they make is outlined in dashed cyan on the drawing, from the
front and from above, and marked with a cyan bar in the **Structure**
tree, which scrolls to it. A line made with ranges highlights all it
makes: `rack R[01..12] u=42` in the first layout is all 24 racks. The
status bar says how many elements are highlighted. Comments, blank lines,
`net` and `link` lines make no element, so they highlight nothing.
Moving the cursor to a line whose elements are all off the screen moves
the drawing to them, at the same zoom. Escape leaves the highlight where it
is, and closing the editor clears it. The highlight is not the selection: the Inspector stays
on whatever was last clicked.

![Edit layout open on examples/tiles.dc, seen from above, with the cursor on the line row R facing=south and row R, with its racks, outlined in dashed cyan on the plan.](figures/editor)

**A click on the drawing selects the line behind it.** Click an element on
the drawing, or a row of the Structure tree, and the editor selects the
line that made it and scrolls to it: the line itself, not those indented
under it. An element made by a range shares its line with the rest of the
range, so a click on server `u07` selects `node u[01..20] role=server`,
because that one line makes all of them and changing it changes all of
them. A closed editor stays closed; the click opens nothing. Because the
editor then has the cursor, the next key you type replaces the selected
line, the viewer's own keys (`f`, `0`, `+`, `-`, `p`, `/`, Space)
included. Escape
gives the keys back to the drawing, and Ctrl+Z puts back a line replaced by
mistake.

### Insert template {ix="editor!Insert template"}

**Insert template** is there while the editor is empty. It fills it with a
commented skeleton to start from: a reminder of the line's shape and of the
forms a range takes at the top, then a room of three rows of eight racks,
numbered R01 to R04 and R07 to R10 round a gap, each with a switch and
twenty servers, and a data network cabled in each rack. Change what is
there rather than starting from a blank page.

### Compact {ix="editor!Compact"}

**Compact** writes the layout in the editor shorter: lines that differ
only in their ids become one line with a range, racks or rows that hold the
same things become one, names that only repeat the ids round them become
placeholders, and link lines that each join one pair become a few rules.
Everything it writes is read back with the viewer's own parser and compared
with what was there; whatever would not draw the same is left as it was,
and a note in the bar says what it did. It is most useful on a layout
written one line per device, by hand or by a script. [Writing a layout
shorter](#dccompact--the-same-floor-plan-written-shorter) describes it, and
the same work done at a shell by `dccompact`.

### Download .dc {ix="editor!Download .dc"}

**Download .dc** saves the editor's text as a `.dc` file, named after the
site. The editor works the same on a layout that was loaded, which makes it
the way to change one, or to see what a line in it expands to: put the
cursor on the line and look at what lights up.

### Warnings as you type {ix="warnings!in the editor"}

A line the viewer cannot read as written is reported, never silently
dropped or guessed at. The tally in the editor's bar ends with the number
of warnings, in red, and the warnings are listed under the text; a click on
one selects its line. Here the last line of the first layout has lost an
`r`:

```{.dc .warns}
dc DC1 name="My Datacenter"
  room R1 name="Hall 1"
    row A..B
      rack R[01..12] u=42
        node tor at=42 role=tor +switch
        node u[01..20] role=server
net data gbps=25
link data scope=rack role=server role=to
```

The tally ends `1 warning`, the drawing has no cables, and the warning
reads:

```text
line 8: net "data": selector "role=to" matched no elements
```

A mistake on a line made with ranges is reported once, for the line,
rather than once for each element it makes: a `rack R[01..12] u=40` under
the same switch at `at=42` gives one warning that the switch reaches U42,
above the rack's 40 slots, not 24. Each warning says what it found and,
where it can, what was probably meant.
