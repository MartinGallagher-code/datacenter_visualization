# Arranging the front view {ix="front view!arranging"}

## As wide as the parent: `spread=` {ix="`spread=`"}

`spread=yes` on a line makes that element, and everything beneath it, take
the width its parent has, with what is in it spaced evenly across that
width. `spread=no`{.ix t="`spread=`!turned off"} turns it off for an element and everything beneath it,
and a `spread=yes` further down turns it on again, so any part of the
hierarchy can be switched either way.

```dc
dc IAD1
  room DH1 spread=yes
    row A
      rack R[01..06] u=42
    row B
      rack R[01..03] u=42
    row C spread=no
      rack R[01..02] u=42
```

Row A is the widest, so it sets the room's width. Row B is drawn as wide as
row A, its three racks running from one end of the row to the other with
equal gaps between them. Row C, with `spread=no`, is drawn as it would be
without any of this.

- []{.ix t="`spread=`!as wide as the parent"}**As wide as its parent:** an element that spreads, and is alone on its
  line of its parent's children (rows stacked in a room, a network layer
  stacked over its racks with `cols=1`), is drawn as wide as the room inside
  its parent when it is narrower.
- []{.ix t="`spread=`!contents evenly spaced"}**Its contents evenly spaced:** each line of children of an element that
  spreads runs across its whole width: the first at its left edge, the last
  at its right, and the same gap between each pair. A line of one child that
  cannot widen stays where `align=` puts it.
- []{.ix t="`spread=`!only widths move"}**Only widths move.** No height, line or order changes, so nothing moves up
  or down the page.
- []{.ix t="`spread=`!what keeps its size"}**What keeps its size:** a rack and what is in it (its width and its U
  slots), a device — anything with nothing in it, `w=` included — a closed
  container, and a [`layout=tiles`](#racks-at-their-floor-tiles-layouttiles)
  room and everything in it.
- []{.ix t="`spread=`!in a grid"}**In a grid with a [named cell](#an-element-at-a-numbered-cell-cell)** the
  columns stay lined up: the spare width is shared equally between the
  columns, so the last one ends at the right edge. Children widen only in a
  grid of one column, where each is alone on its line.
- **Nothing spreads unless a line says `spread=yes`.** A value other than
  `yes` or `no` (in any case) is [reported on its line]{.ix t="warnings!`spread=`"} and read as `no`, for
  that element and beneath it.
- **It stays on the element's own line.** A [`#~detail`](#the-details-part)
  line may not set it, and `dccompact` keeps it on the line.
- **Older viewers** read it as an ordinary attribute, show it in the
  inspector, and draw as before.

## An element at a numbered cell: `cell=` {ix="`cell=`; numbered cells; grids!numbered cells"}

A container draws its children in a [grid]{.ix t="grids"}, `cols=` to a line, in the order
the file lists them. An element whose line says `cell=` stands at that cell
of its parent's grid instead. []{.ix t="`cell=`!how cells are numbered"}Cells are numbered from 1 at the top left,
left to right along the first line, then on along the next line down; every
sibling that names no cell fills the free cells in file order, top left to
bottom right, skipping the taken ones.

```dc
dc DC cols=3
  room 1 cell=3
  room 2
  room 3
  room 4
  room 5
```

Room 1 takes cell 3, so the first line is rooms 2, 3 and 1, and the second
rooms 4 and 5. With `cell=6` instead, the first line is rooms 2, 3 and 4,
and the second room 5, an empty cell, and room 1 on the right: the four
other rooms fill cells 1 to 4, and cell 5 is left empty.
`examples/cells.dc`{.ix} is that floor, cabled, with a rack placed the same way
in a row.

- []{.ix t="`cell=`!at any level"}**At any level.** A room in a `dc`, a row in a room, a rack in a row, a
  node in a cage: the number always counts in the element's own parent's
  grid. It is not inherited, so a room's cell places the room and nothing in
  it.
- []{.ix t="`cols=`!and numbered cells"}**The parent's columns, whatever they are.** Where the parent says
  `cols=`, that many to a line. Where it does not: one column in a room, one
  line in a plain row or with `dir=x`, one column with `dir=y`, and about the
  square root of how many children are shown anywhere else (five: three to
  a line). That last one changes as children are added or filtered away, so
  a numbered cell in such a container can move when its siblings do; give
  the container `cols=` to pin it.
- []{.ix t="grids!columns lined up"}**A true grid.** As soon as any child of a container names a cell, the
  container is drawn as a grid whose columns line up: each column as wide as
  its widest child, each line as tall as its tallest. An empty cell is a gap
  as big as its column and line, and a column or line with nothing in it at
  all is as big as the biggest child. A container where no child names a
  cell is drawn in file order.
- []{.ix t="`cell=`!past the last child"}**A cell past the last child grows the grid**: `cell=12` with `cols=3`
  makes four lines, the cells between left empty. In one line (`dir=x`, a
  plain row) it lengthens the line.
- **One element per cell.** A second sibling naming a cell already taken is
  [reported]{.ix t="warnings!cell already taken"}, naming both and the cell; the first listed keeps it, and the
  second fills the next free cell. []{.ix t="`cell=`!on a range line"}A range line such as
  `room R[1..5] cell=3` gives all five the same cell and is reported once;
  `cell={i}` gives each its own.
- []{.ix t="filter!and numbered cells"}**Hiding.** When the filter hides an element that names a cell, its cell
  stays empty, so nothing else moves. Siblings that name no cell close up
  when one of them is hidden, as they always have. A collapsed child keeps
  its cell (its column may narrow).
- []{.ix t="placement, precedence of"}**The most precise placement wins.** A named cell beats file order, and a
  [floor tile](#racks-at-their-floor-tiles-layouttiles) beats a named cell:
  in a `layout=tiles` room the tiles place every rack and rows are drawn
  around them, so a cell there is not used, and not reported. Inside a rack,
  [U slots]{.ix t="U slots!and numbered cells"} place everything (`at=`), so a cell there is reported and ignored,
  as is one on the top line of the file, which has no parent.
- **It stays on the element's own line.** A [`#~detail`](#the-details-part)
  line may not set it, and `dccompact` keeps it on the line.
- **Older viewers** read `cell=3` as an ordinary attribute, show it in the
  inspector, and draw in file order.
