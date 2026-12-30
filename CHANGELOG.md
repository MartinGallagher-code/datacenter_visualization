# Changelog

The version is one number for the whole project: the viewer, the `.dc` and
results formats, `dcadd`, `dcimport`, `dcfabric`, `dccompact`, `dcplan` and
the `datacenter-layout-viewer` package all ship together and all report it.
`dcviz --version`, `dcadd --version` and the About box in the left panel
print the same string.

Versions follow [semantic versioning](https://semver.org/) against two public
contracts — **the file formats** (`.dc` layouts, `.tsv`/JSON results) and **the
command-line tools**. A file that loads with no warning today loads with no
warning on every later version with the same first number; how it is drawn
can change in a minor version, and that version's entry says what draws
differently. Since 4.0.4 a major version is only for a file that stops
loading or gets a new warning or error, or a tool flag removed or changed in
meaning (`docs/releasing.md`). The JavaScript modules are internal: they are
read, forked and patched freely, but their shapes are not a promise.

## 4.1.4 — 2026-12-30

DV-060: **`==` works on text in the filter bar again.** No file loads or
draws differently.

- `role==server` selected nothing: since 4.1.3 the filter took only `=` and
  `!=` for text. It is `role=server` again, for text attributes and for
  `kind`, `name`, `id`, `path` and `tag`. On numbers and readings `==` worked
  throughout. `peer==` never worked, and now does.

## 4.1.3 — 2026-12-23

DV-058 and DV-059: **`!=` works on text in the filter bar, and `dcadd` says
which file it cannot read.** No file loads or draws differently.

- `role!=server` selected the servers: for text attributes, and for `kind`,
  `name`, `id`, `path` and `tag`, the filter read the operator and then
  ignored it. `key!=text` is now everything `key=text` does not select,
  exactly as `!key=text`, so an element without the attribute matches too,
  halls and racks among them; `role=* role!=server` keeps to those that have
  one. `peer!=` works the same way (it selected nothing).
- A number still needs one to compare: `gbps!=100` leaves out an element with
  no `gbps=`, and `burnin!=FAIL` one with no reading. A value that is text
  is now not equal to a number: `model!=760` takes `model=r760`.
- `<`, `<=`, `>` and `>=` on text select nothing. `role>server` selected the
  servers as well.
- The load generator's **hosts** box and the other boxes that take a filter
  read the same language, so they change with it.
- `dcadd --csv` and `--merge` with a file that is missing, a directory, not
  readable or not UTF-8 text ended in a Python traceback. They now name the
  file in one line and exit with status 1, as before, with nothing appended;
  so does an overlay file that cannot be written.
- The help of `dcadd --test` and `--test-col` says what they do: `--test-col`
  names the column holding each row's test name, and `--test` is then
  ignored.

## 4.1.2 — 2026-12-17

ST-049: **the private ticket board is no longer linked from `CLAUDE.md`.**
Nothing in the viewer, the formats or the tools changes.

- `CLAUDE.md` linked the owner's ticket board, which is private. The line
  now says the board is private and that only public things are linked.

## 4.1.1 — 2026-12-15

DV-057: **a contributor licence agreement.** Nothing in the viewer, the
formats or the tools changes.

- `CLA.md`: contributors keep their copyright and license their work to
  the maintainer under any terms, so it can be offered under commercial
  licences as well as GPL-3.0-or-later. It is shared_tools'
  `templates/CLA.md`, unchanged.
- A new `CONTRIBUTING.md` and pull request template ask each contributor
  to agree to it, and the README links them. The sdist ships `CLA.md` and
  `CONTRIBUTING.md`.

## 4.1.0 — 2026-12-14

DV-056: **aisles are marked by hand.** A `#~aisle` line under a tile room
says which of its tiles are a hot aisle or a cold one, and the viewer tints
and names exactly those. Nothing is worked out from `facing=` any more:
there is no hot floor behind racks, and no cold aisle between rows that face
each other, unless a line says so.

```
  room H1 layout=tiles extent=A1..F12
    #~aisle C1..C10 cold
    #~aisle A1..A10 hot
```

**What draws differently.** A file that loaded cleanly on 4.0.5 still does,
with no new warning. It is drawn differently:

- **No aisle appears from `facing=`.** The hot floor 4.0.0 drew behind every
  facing rack (DV-052) is gone, and so is the cold aisle drawn between rows
  that face each other since DV-023. Racks still show their fronts. To get
  an aisle back, give it a `#~aisle` line; the examples now mark the aisles
  their comments describe.
- **`hot=` is an ordinary attribute again.** Nothing reads it, so it draws
  nothing, and it is no warning anywhere. That covers a tray, a device, a
  line in a rack, a rack with no `facing=`, a details line, and any value
  besides back, front or none. The inspector lists it with the element's
  other attributes and no longer shows a hot side. `dccompact` treats it
  like any other key.
- **Export plan** draws each aisle on `AISLES-COLD` or `AISLES-HOT` as a
  dashed edge round its tiles, with its name. The cold aisle is no longer
  drawn as an inset rectangle.

**The new line**: `#~aisle TILES hot|cold`.

- The tiles are one tile or a range written as its two corners. The kind
  may come before or after the tiles, in any case.
- It goes under the room, or under anything in the room. Each room of a
  ranged room has it.
- It takes no tile, and moves nothing.
- Lines of one kind whose tiles touch are one aisle, named once. A `#~label`
  over the middle of an aisle names it instead.
- The grid reaches it, as it reaches a label.
- The room's inspector lists its aisles.
- `dccompact` keeps the lines, and its check, like `dcfabric links`', fails
  if an aisle is lost or changes kind.
- The editor completes `#~aisle`, then `hot` and `cold` after the tiles, and
  the Syntax panel shows it.
- A line that cannot be drawn is one warning on its line and is left out.
  That covers no tiles, no kind, tiles that cannot be read, several places,
  tiles off the floor, tiles the other kind already marks, and no tile room
  to be in. Words after the tiles and the kind are reported and not read.

**Why this is minor, not major.** Before 4.1.0 a `#~aisle` line was a
comment like any other, so a file could hold one with no warning. A
well-formed one now draws an aisle. One that cannot be read now gets a
warning, as a new key can give a file that used that name for an attribute
of its own (4.0.4). Owner's decision, DV-056.

- README: "Hot and cold aisles: `#~aisle`" is a section of its own, apart
  from "Which way racks face: `facing=`", and every link to it is updated.
  The floor, `flush=`, `anchor=`, `shift=`, Export plan and editor sections
  are updated too.
- Examples: tiles, labels, ai-cluster, colocation, enterprise, hpc,
  hyperscale and mega mark their aisles. mega.dc is now 90 lines, and its
  `#~aisle` lines come after the rows, so the line numbers the tests and
  the site use are unchanged.
- Internal modules: `HOTS`, `hotSide`, `hotOf`, `hotFloor` and `tileAisles`
  are gone. `AISLE_KINDS` (parse) and `floorAisles` (layout) are new.

## 4.0.5 — 2026-12-13

DV-054: **the book has moved to
[MartinGallagher-code/books](https://github.com/MartinGallagher-code/books).**
*Datacenter Layout Viewer: A Guide and Reference* now lives there, in
`datacenter-layout-viewer/`, with its history, and is built against this
repository at the commit it describes (96852f2, 4.0.3, the first edition's)
rather than against whatever is checked out beside it. Nothing changed on
Lulu: the projects and ISBNs are the ones 4.0.3 set up.

- `book/`, `.github/workflows/book.yml`, the book's section of
  `tests/run.mjs` and `LICENSES/CC-BY-SA-4.0.txt` (only the book's text
  used it) are gone from here; `REUSE.toml` no longer names them.
- The README's paragraph on the book and its file map point at the books
  repository.
- `js/hints.js` (`completedWords`, `referenceSnippets`) and `site/shots.mjs`
  say that the book imports them at its pinned commit: a new edition that
  moves the pin needs them still there.
- A pull request here no longer reports the book's coverage: the book is
  held to the commit it pins, not to `main`.

## 4.0.4 — 2026-12-13

DV-055: **a major version only when a file stops loading the way it did.**
Nothing in the viewer, the formats or the tools changes; this is the rule
for numbering them.

- **Major** now means a file that loaded with no warning on the version
  before fails to load, or loads with a warning or error it did not have,
  or a tool flag is removed or changes meaning.
- **A file that still loads cleanly but is drawn differently is minor.**
  Its entry says what draws differently, and how to get the old drawing
  back where there is a way.
- **A new key** whose name a file had used as an attribute of its own is
  minor, though that file may now get a warning: every new key could do
  that to some file.
- Written in `docs/releasing.md` ("What a number means"), `CLAUDE.md`, the
  paragraphs above and the README's version paragraph. Published numbers
  are not changed. Under this rule 4.0.0 (DV-052: hot floor behind every
  facing rack) would have been 3.8.0, since a 3.x file loads as it did and
  only draws more hot floor.

## 4.0.3 — 2026-12-12

DV-053: **the first edition describes the latest viewer.** The owner asked
for the book's text to be brought up to the latest version, the `apply`
rules among it, so the edition on Lulu is now built here, at 4.0.3, and no
longer on the 3.7.1 viewer (3.7.2 and 3.7.3, below, were drafts on Lulu and
were never published). It carries DV-052's hot floor, and 3.7.3's contents
fix came with 4.0.2. Nothing about the viewer changes from 4.0.0.

- **The text, brought up to 4.0:**
  - *What the viewer is* says what many elements share is said once, on
    the line above them, in a model or in an `apply` rule, and draws the
    hot floor behind the racks rather than hot aisles between rows.
  - *Device models* says a `model=` may come from an `apply` rule.
  - *Writing a layout shorter* says that `dccompact` writes no `apply`
    rules, and keeps what they name as it keeps what link rules and model
    lines name (the README's `dccompact` section too).
- **Lulu's "smaller than 5 pt" note, answered.** The owner passed on the
  note Lulu's file review gives the cover. Inter's em is 2048 units, and
  LuaTeX writes a CFF font whose em is not 1000 at a scaled size (Inter at
  7.7 pt went into the PDF as 3.76), which Lulu reads as the text's size: on
  the cover the smallest read 2.63 pt, in the interior 3.76.
  - `book/upem.py` gives the build a copy of each Inter file the templates
    load with its em made 1000 units (fontTools; outlines, advances and
    kerning scaled together), and `tex/interior.latex` and `tex/cover.latex`
    load those (`Path=./`). The type looks and sets as it did.
  - Nothing on the cover is under 6 pt, the least Lulu asks for small text:
    the sheet's zone letters and the title block's labels go from 5.5 and
    5.4 pt to 6, and the source line from 5.9 to 6.1.
  - `book/check.mjs` reads the size every run of text is set at, in both
    PDFs, and fails one under 5 pt (`textProblems()`).
  - The book's workflow installs `python3-fonttools`.
- **`book/README.md`** names the first edition's commit, 96852f2 (4.0.3);
  the `claude/dv-053-first-edition` branch (3.7.3) is retired. Both Lulu
  projects hold that commit's files, and Lulu's file review of them gives
  no "smaller than 5 pt" note.

## 4.0.2 — 2026-12-12

DV-053: **the contents' fix, from the first edition's 3.7.3.** 3.7.3, below,
gives a two-digit section number room in the book's table of contents, made
on the 3.7.1 viewer so that the first edition on Lulu could be rebuilt with
it, from commit 9ace340. Here it joins 4.0.1. Nothing about the viewer
changes from 4.0.0.

## 4.0.1 — 2026-12-12

DV-053: **the first edition's ISBNs and Lulu fixes, on `main`.** 3.7.2,
below, was this pull request's own round, made on the 3.7.1 viewer because
the first edition describes 3.7.1: the paperback and the eBook on Lulu are
built from commit f283c4b, and print "version 3.7.2" and that commit.
4.0.0 merged while the pull request was open, and this is where the two
meet. Nothing about the viewer changes from 4.0.0.

- **`book/book.json` keeps both ISBNs,** and the book's build keeps the
  barcode, the ISBN checks and the answers to Lulu's file review.
- **The book here now describes 4.0.x,** DV-052's hot floor in its chapters
  and pictures, so an edition built from `main` is no longer the one on
  Lulu, though it prints the same ISBNs. To build the first edition again,
  build commit f283c4b (`book/README.md`).

## 4.0.0 — 2026-12-11

DV-052: **the floor behind a rack is hot.** A hot aisle was an empty line
of tiles with racks' backs along both sides of it; now every rack that
says which way it faces heats the floor behind it, as far as the next rack
or obstruction, and `hot=back|front|none` says which side its hot air
leaves by. **A major version: a 3.x file loads, and draws hot floor where
it drew none** (see *Converting a 3.x file* below).

- **The hot floor.** From the hot side of each facing rack — its back
  unless `hot=` says otherwise — the floor is hot straight out, as wide as
  the rack, until it meets the next rack, a device standing on the floor, a
  building column or a wall (`extent=` or `outline=`; a room with neither
  has the edge of what stands on its floor). Doors, `nogo=` tiles, cable
  trays and labels stop nothing. Each part of a rack's back goes as far as
  it can, and it is measured from where the rack really stands (`flush=`,
  a footprint smaller than its tiles), so a rack standing on the front of
  its tiles heats the floor its tiles leave behind it. A rack whose back is
  against another heats none. Every rack counts, shown or not; a packed
  rack heats the floor where packing stood it.
- **Hot floor that touches is one hot aisle**, tinted a faint red, edged
  round whatever shape it is, and named once, in the biggest rectangle in
  it: from above, from the front (on the gaps of the tiles it covers at
  least half of) and in Export plan, where it is dashed lines round it on
  `AISLES-HOT` and one HOT AISLE.
- **Cold aisles are found as before**, except that a rack with `hot=front`
  does not front one. **Where hot floor reaches into a cold aisle, hot wins
  on the tiles it reaches** — the cold aisle is drawn round them, tinted
  and named on the rest of it (on paper, dashed lines round what is left) —
  and it is unmarked only where the hot floor reaches all of it. (The
  ticket's first answer was that hot floor reaching a cold aisle unmarks
  it; in the colocation gallery the backs of row M blow through the gaps
  between cages in rows E and H, which would have unmarked both its cold
  aisles, so hot wins only where it reaches.)
- **`hot=back|front|none`**, seen from the rack's face: `back` is the
  default, `front` heats the floor in front of it instead, `none` heats no
  floor. It inherits like `facing=` (a row, the room, the dc, a rack's own
  wins), a `model` line may give it, and case does not matter. A rack with
  no `facing=` has no hot side: a `hot=` it takes is reported once, on the
  line that wrote it. A value that is not one of the three is reported and
  ignored; on a device on the floor, a line inside a rack or a cable tray
  it is reported and ignored; a `#~detail` line may not set it; `dccompact`
  keeps it. The editor completes it and the Syntax panel shows it.
- **The inspector's `hot` line**: `back (north): the floor that side of it
  is hot`, with `· hot=front from row R` when a line above it says so, or
  why it heats none.

### Converting a 3.x file

- Nothing has to change: a 3.x file loads with no new warning, unless it
  used `hot=` as a note of its own (on a rack it is now read, and a value
  that is not back, front or none is reported; on a device in a tile room it is reported
  and ignored — rename it, say to `hot_note=`). What draws
  differently is the hot floor. Rows backing onto a wall, onto the front of
  another row, or onto open floor now have hot floor behind them, as far
  as the next rack, device, column or wall; two rows back to back are a
  hot aisle as before, and it may now reach further, round the ends of the
  rows, where the floor beyond is open. In the examples: `tiles.dc` has
  four hot areas where it had none, and `labels.dc` two; the enterprise
  server room and the HPC machine room two each, and the edge comms room
  one; the AI cluster three where it had two hot aisles, the hyperscale
  hall eight where it had three, and `mega.dc`'s halls seven each where
  they had six; the colocation hall's hot floor runs round its cages as
  one area and reaches into both cold aisles through the gaps between
  cages, and its meet-me room has two. Every cold aisle every example had
  is still marked.
- There is no switch back to the old rule. For no hot floor behind some
  racks, write `hot=none` on them, their row or the room.

### Tests changed on purpose

- The DV-023 aisle tests: an empty line between two rows' backs is no
  longer an aisle of kind `hot` from `tileAisles` (that kind is gone); the
  hot floor is checked through `hotFloor`, and the rendered and exported
  aisles now carry the hot areas (`tiles.dc`'s DXF has four HOT AISLE
  texts where it had none).

## 3.7.3 — 2026-12-12

DV-053: **room in the contents for a two-digit section number.** In the
book's table of contents a section number with two digits after the point
ran into its title, as "25.10buffer=": tocloft's 2.3 em holds 25.1 and no
more. That was 78 lines, 19.10 to 19.13, 24.10 to 24.18, 25.10 to 25.73 and
28.10. The number's box is now as wide as 88.88 in the contents' own font,
with a gap after it (`book/tex/interior.latex`), and `book/check.mjs` fails
a contents line whose number runs into its title. The first edition on
Lulu is rebuilt from this version: the 3.7.1 viewer, and nothing about it
changes.

## 3.7.2 — 2026-12-11

DV-053: **the book's ISBNs, and the barcode Lulu asks for.** The first
edition of Datacenter Layout Viewer: A Guide and Reference is set up on
Lulu as a paperback (ISBN **978-0-557-45829-5**) and an eBook (ISBN
**978-0-557-45814-1**), each with a free Lulu ISBN under the imprint
Lulu.com, both now in `book/book.json`. The edition describes the viewer as
it is at 3.7.1: nothing about the viewer, the formats or the tools changes
here, only the book's build.

- **The back cover carries the paperback's barcode.** Lulu adds a barcode
  only to covers made in its own cover tool, not to one uploaded as a PDF,
  so `book/build.mjs` draws the EAN-13 symbol itself from `isbn.print`:
  black on white, in a 2.5 x 1.7 in box with 0.25 in of padding at the
  bottom right of the back, as Lulu's ISBN help asks. The picture above it
  is a little smaller and higher to make room. Until there is an ISBN the
  box stays white, as before.
- **The ISBNs are checked.** The build refuses an ISBN that is not
  thirteen digits starting 978 or 979 with the right check digit, and a
  paperback ISBN the same as the eBook's. `book/check.mjs` fails a cover
  whose back does not give the paperback's ISBN over its barcode, and
  `report.txt` names both ISBNs.
- **The imprint line reads "Imprint: Lulu.com"**, as Lulu's own copyright
  page does, and the eBook names Lulu.com as its publisher.
- **The Lulu runbook in `book/README.md`** follows Lulu's pages as they are:
  the two projects, the distribution choice (Global Distribution reaches
  Amazon and Lulu's other retailers together), where the ISBN is taken,
  what is locked once a book is in distribution, and the upload order. It
  no longer says Lulu adds the barcode. It now also covers the eBook's
  accessibility declaration, what goes in each project's Details, and
  Lulu's print cost and earnings at a few prices, for the owner to choose
  from.
- **Lulu's file review, answered.** With the interior uploaded, Lulu said
  some lines were thinner than 0.14 pt, some pictures over 600 PPI and some
  text under 5 pt. The thin lines were the floor-plan drawing's, an A3
  sheet placed as a PDF page at a third of its size: its 0.13 mm pen
  printed at 0.125 pt. It is now a picture, 600 PPI across the narrowest
  text width, drawn with every line widened to print at 0.16 pt or more
  (`printSheet()` in `book/figures.mjs`). Every other picture's print copy
  is kept to 400 PPI, still over 300 at any width the text takes. That does
  not make `interior.pdf` smaller: a screenshot made smaller compresses
  worse, and it stays at 11.9 MB. The code's mark where a line wraps is set
  at 7 pt, not 5. `book/check.mjs` now also fails a picture over 600 PPI as
  placed, a line under 0.14 pt and a picture placed as a PDF page. What is
  left of the under-5-pt report is Lulu reading Inter's size without its
  2048-unit em (`book/README.md`, Lulu's rules).

## 3.7.1 — 2026-12-11

DV-051: **a book on using the viewer.** Datacenter Layout Viewer: A Guide and Reference is
the manual as a book, for print and eBook through Lulu, built from the new
`book/` directory by `node book/build.mjs OUT` into the three files Lulu
takes: `interior.pdf` (Crown Quarto, colour), `cover.pdf` (back, spine and
front in one piece) and `book.epub` (EPUB 3). Part I starts from an empty
file, Part II is the guide (the README's sections, made chapters), and
Part III the reference: every key, Syntax panel row, `#~` line, results
column, URL parameter, command and flag, key and click, a glossary and an
index, in page numbers in print and links in the eBook. Nothing about the
viewer, the formats or the tools changes.

- **Checked against the code.** Every `dc`, `tsv` and `json` example in the
  book is read by the viewer's own parsers when it is built, and one that
  warns fails the build; every link must land and every picture be taken.
  `tests/run.mjs` checks these on every run, and reports whether the
  reference covers every key the editor completes, every Syntax panel row
  and every flag of every command's `--help`; `--edition` refuses to build
  an edition until it does.
- **Pictures from the viewer.** `book/figures.mjs` takes every picture from
  the viewer in the checkout, in the light theme at 300 DPI or better, with
  the floor plan drawing as vector art; the cover's two from the gallery in
  the dark theme. The cover is drawn as the viewer's blueprint: the drafting
  grid, a drawing sheet's frame and zones, the AI cluster's plan with a key
  to its colours, and a title block.
- **Lulu's rules, checked.** `book/check.mjs` checks the trim, the page
  count, the inside margin for that count, the safety margin, embedded fonts,
  every picture's resolution, the cover's size and spine, and the eBook
  against EPUBCheck 5 and Lulu's eBook rules. `book/README.md` has the steps
  to publish an edition, which stays a person's job.
- **`.github/workflows/book.yml`** builds and checks the book when `book/`
  changes, or by hand (with *edition* for one to publish), and keeps the
  files as an artifact. It publishes nothing.
- The book's text is CC BY-SA 4.0 (`LICENSES/CC-BY-SA-4.0.txt`,
  `REUSE.toml`); the code that builds it is GPL-3.0-or-later.
- The README said a JSON result's `meta` shows in the inspector; it does
  not. It now says what the viewer reads from it (`peer`, `link`, `net`,
  `dir`) and that the rest is kept unshown.
- The README's title block example ran the `dc` and `room` lines on to a
  second line each, which the viewer reads as two more elements, so five of
  the fields never reached the drawing. Each is one line now, and the README
  says a `.dc` line does not run on.
- `js/hints.js` exports `completedWords()`, the kinds, keys and `#~` lines
  the editor completes, and `site/shots.mjs` exports its browser, server and
  waiting, for the book to use.

## 3.7.0 — 2026-12-11

DV-050: **settings by selector, with `apply`.** `apply kind=rack,id=A_HC_*
footprint=600x1200mm` gives every rack whose id starts `A_HC_` that
footprint, with nothing written on the racks' own lines. The selector is
written as a `link` rule's is (globs, ranges, `kind=`, `+tag`, `key=value`,
`!`, `|`, `,`), and the settings and tags after it are any an element's own
line takes.

- **Precedence:** an element's own line (and its `#~detail`) wins, then its
  rules, then its model, then the lines above it, so a rule's `footprint=`
  beats a row's. A rule may give `model=`, and that model then applies.
  Where two rules say one setting, the later line wins, setting by setting;
  tags add up.
- A rule picks elements by what their lines and models say, not by what
  another rule gives them, so it may not give `id=`, `if=` or `seq=`
  (reported and ignored). A file with `apply` lines is made twice: once to
  find what each rule picks, and once with what they give, so it takes
  about twice as long to read (mega.dc: 6.6 s, 11.6 s with a rule). A file
  without them reads as it did.
- Reported on the rule's line: a setting that cannot be read, no selector,
  no settings, a selector that picks nothing, and lines indented under it.
- **The inspector** has an `applied` row (each rule's line and what the
  element took from it) and, in a tile room, `footprint=... from apply line
  N`. Edit layout highlights what a rule's line picked; colour by names a
  colour's rule; the editor completes `apply` lines and does not offer
  `id=`, `if=` or `seq=` in them; the Syntax panel has **Rules: apply**;
  `dccompact` keeps the lines and the attributes their selectors read; a file
  that starts with an `apply` line is read as a layout.
- `apply` is now a directive, as `model` is. Before, it was a kind like any
  other word; a file that used it as one now reads it as a rule. No example
  in this repository did.
- It was 3.6.0 on its pull request, which was never published: DV-048
  took 3.6.0 on `main` first, so `main` was merged into the pull request and
  it ships as 3.7.0. 3.5.0 was DV-049.

## 3.6.0 — 2026-12-11

DV-048: **the tiles switch can tile a file that does not say
`layout=tiles`, and a new pack switch stands the racks with no tile inside
their room.** Neither changes the file, and each is off until it is chosen:
a layout opens drawn exactly as before.

It was 3.4.0 on its pull request, which was never published: DV-049 took
3.5.0 on `main` first, so the pull request was rebased onto it and ships as
3.6.0.

- **The tiles switch has three settings** in place of a tick: **as the file
  says** (the default, what ticked used to be), **every room**, and **off**
  (what unticked used to be). Every room reads each room as if its line said
  `layout=tiles` — `layout=rows` rooms too — with the same tiles, floor and
  `tile_start=` corner the file would give it written in. The switch is now
  there with any layout, since any layout with a room can be tiled.
  - **The warnings stay the file's**: switching to every room adds and
    removes none. Where forcing changes nothing, the file is not read twice.
  - **Plan view and Export plan** are there for a forced room as for any tile
    room. Export plan draws the forced rooms; `dcplan`, which reads only the
    file, is unchanged.
  - The room's **floor** line in the inspector says it was tiled from the View
    menu, not by its file.
- **pack**, under tiles, shown while a room is drawn on its tiles: the racks
  with no tile (no `grid=`, or one they cannot stand at) stand on free tiles
  inside their room in place of beside the grid.
  - A rack in a row whose other racks are on tiles takes the nearest free
    tile along that row's line, next to the rack listed before it.
  - A row with no rack on a tile gets a free line of its own with an aisle
    either side, its racks in file order.
  - Anything left takes the first free tiles, line by line.
  - Never off the floor, on a column, door, `nogo=` tile or taken tile. A
    room with no walls grows to fit, and a full room leaves the rest beside
    the grid.
  - `footprint=`, `facing=` and `flush=` are kept, and a rack on a tile the
    file gives never moves. Only racks are packed: floor devices with no tile
    stay beside the grid.
  - A cable tray round the walls of a room with no walls goes round the
    racks pack stood there, and the run the inspector gives it is the length
    of that ring (`trayRun` and `trayFloor` take the packed racks,
    `packedIn` in `js/layout.js` finds them).
  - Each packed rack has a dashed edge, and the inspector reads
    `tile A2 · placed by pack, its line gives none`. Cables, aisles, the plan
    view and closed or filtered rows treat it as standing there. Export plan
    never draws it.
- **The address:** `?tiles=all` opens with every room tiled and `?pack=on`
  with pack ticked; a `?pack=` that is neither `on` nor `off` is reported, as
  a `?tiles=` that is not `on`, `off` or `all` is. Neither is kept for next
  time.
- **The View menu's dot** lights while tiles is not as the file says, or
  pack is ticked.
- **Tests:** forcing a room gives exactly the drawing of the same file with
  `layout=tiles` written in, front and plan, across footprints, facing,
  anchor, flush, floors, trays and `tile_start=`. Packing is checked against
  the same racks given those tiles in the file, and every packed room for
  overlaps, columns, doors, `nogo=` and the floor's edge, on a 1,200-rack hall
  in under 1.5 s. A tray's run with pack on is the ring drawn, and as long
  as the same racks given those tiles in the file make it. In the browser: the select and the checkbox, the keyboard
  order, the address, the inspector lines, a tray's run, a cable to a packed
  rack, and the place on the screen kept as either changes.
- `README.md`: "Without the tiles: the tiles switch" describes the three
  settings, and a new section, "Every room on its tiles, and the racks with
  none packed in", describes every room and pack.

## 3.5.0 — 2026-12-11

DV-049: **a model's name may be a pattern.** `model A_HC_* footprint=600x1200mm`
is the model of every `model=` its name matches, A_HC_45 and A_HC_65 alike, so
a family of rack types says its footprint (or anything else) once. `*` stands
for any run of characters and `?` for exactly one, as in a selector, and
matching ignores case.

- **The nearest name wins:** a model of exactly that name, then the pattern
  with more of the name written out (`A_HC_8?` over `A_HC_*`), then the later
  line. An element takes one model line, never two.
- A `model=` a pattern matches is no longer reported as a typo. A pattern
  that gives nothing its settings is reported on its own line.
- **The inspector** names the pattern a rack took its settings from, and in a
  tile room says when its footprint came from a model (`footprint=600x1200mm
  from model A_HC_*`), an exact one included. Edit layout highlights, for a
  pattern's line, every element it gave its settings to, and colour by says
  `color= from its model` for a pattern too. The editor's Syntax panel shows
  both kinds of model line, and does not offer a pattern as a `model=` value.
- Before, `*` and `?` in a model's name were characters like any other: such
  a model served only a `model=` spelled the same, which it still does.
- 3.4.0 is DV-048's number, on a pull request still open when this was
  written; this one took the next so the two do not collide.

## 3.3.1 — 2026-12-10

DV-047: **every example can be load-tested.** The load generator's run files
(mx, iperf-orchestrator, netmesh) and the dcprobe panel's `hosts.txt` were
refused on seven example floors, `examples/mx/floor.dc` among them, with
"two hosts are both called ...": the tools know hosts only by name, and those
floors had servers that shared one. The rule stays; the examples now keep it.

- **The examples:** each server now has a name of its own. Paths are
  unchanged, apart from Hall 2's racks on the mx floor, and so is every
  result: every results file that ships with a layout still lands every
  reading on one element.
  - `mx/floor.dc`: Hall 2 numbers its racks through the hall, r01-r04 in row
    A and r05-r08 in row B, as Hall 1 does. It used to number them again in
    row B, so `wr02r01u01` was in both rows. Row B's racks are now
    `wr02/B/r05` to `r08`.
  - `small.dc` and `mega.dc`: `name={room}-{row}-{rack}-{id}`, so
    `DH1-A-R01-u05` and `H01-C-R05-u01`. Racks there are numbered again in
    every row and every hall. `mega.dc` is still 75 lines, with its servers
    on line 33; the names add about a sixth to its parse time.
  - `splice.dc`: `name={row}-{rack}-{id}` (`A-R01-u05`).
  - `dual-plane.dc`: `name={rack}{id}` (`R01s1`).
  - `gallery/hyperscale`: each server, storage head and shelf named for its
    rack (`C09srv01`, `C05head1`, `C05jbod1`).
  - `gallery/colocation`: the servers and storage arrays named for their
    racks (`E04srv01`, `H03arr`), and the cross-connects marked
    `traffic=no`. Their patch panels are passive and cabled to nothing in a
    cage, so they are no longer taken for hosts.
  - The longer names are drawn on the plan in place of the short ids.
- **The refusal says where, and what would work.** It names the paths of the
  hosts that share a name and how many names are shared, and suggests the
  fewest levels whose ids tell them apart in that layout:
  `40 hosts are all called u01 (IAD1/DH1/A/R01/u01, IAD1/DH1/A/R02/u01, …),
  and 39 more names are shared: ... (name={room}{row}{rack}{id} tells all
  1,040 apart)`. It used to suggest `name={rack}{id}` whatever the layout,
  which still clashes where racks are numbered again in every row.
- **Tests:** every example with hosts is held to the rule, so the next one is
  too. Five gallery floors (`ai-cluster`, `edge`, `enterprise`, `hpc`,
  `single-rack`) are listed as exceptions: they name their machines in words
  ("Database server 1"), which no tool takes, and are refused for that, never
  for a clash. The mx floor is checked end to end: all three tools' files
  and dcprobe's, with Hall 2's two rows told apart. Every results file that
  ships with a layout is checked to bind with nothing unmatched or ambiguous.
- `README.md`: "Names must tell the hosts apart" says what the refusal now
  gives, and why the examples join the levels with `-`.

## 3.3.0 — 2026-12-10

DV-044: **the viewer takes on the project site's drawing-sheet look**, as the
owner approved it from a mock-up: a blueprint marked up in yellow in dark,
and drafting vellum marked up in red pencil in light. Dark stays the
default. What every colour means (the overlay ramps and the pass, warn and
fail verdicts) is unchanged, and so are the drawings Export plan makes.

- **The look:** new colours for both themes, in `css/app.css` and the
  canvas's `THEMES` in `js/render.js`, and the site's DIN-like lettering and
  monospace stacks (local fonts only, nothing fetched). Section headings are
  lettered, the fold arrows are in the mark-up colour, and checkboxes are
  drawn as switches. Every panel ink is 4.5:1 or more on every surface it is
  set on, in both looks, and the box `index.html` shows when the scripts did
  not start takes the same colours.
- **The top bar:** the layout's name as a title block; the filter as one
  wide field with its count beside the text, never over it, and its `/` key;
  Front and Plan as the two halves of a switch; Fit, Light or dark and
  Restart as icon buttons; Edit layout and Load files as the two main
  buttons; hide non-matching, values, tiles and Export plan in a View menu,
  whose button carries a dot while anything in it is changed from how the
  viewer starts. Nothing in the bar overflows or overlaps from 1024 to
  1920 pixels wide.
- **The empty sheet:** what the viewer is, its version, Write one and Load
  files, and "Open an example": the seven gallery layouts and the scale
  test, each a link that opens it as a shared address would
  (`js/examples.js`). It goes as soon as a layout loads, and while the
  editor is open, and is back after Restart.
- **The canvas:** a drafting grid on the sheet round the drawing that pans
  and zooms with it, cleared under the layout itself so a floor reads as it
  did; racks and floor devices at least 24 pixels across drawn with rounded
  corners, a soft shadow and a lit top edge, smaller ones flat as before;
  every box edged in the sheet's rule colour, which is what sets the darkest
  ramp ends off the blueprint; aisles outlined as panels, their names as
  see-through as before; a rack from the front given a body of its own, so
  the floor between racks still shows; the selection ringed with a soft
  glow outside the box, in white on the blueprint and in ink on vellum, so
  a reading inside it keeps exactly its colour; and a stronger hover
  outline, apart from the grey a skipped verdict is drawn in.
- **Fit glides.** Fit, `f`, `0` and the panels' links to an element fly to
  their view in 280 ms, the centre in a line and the zoom by equal ratios.
  Under `prefers-reduced-motion`, or in a tab that is not showing, they jump
  as before. A turn of the wheel or a drag while one flies stops it there,
  and nothing is redrawn once it has landed.
- **Names from above** fit their tiles: a name drops only the leading parts
  it shares with another in its room (`P150_56` among `AI_HC_42_…`), and on
  a tile too small for that it is the shortest end of the name no other
  there ends with. No two come out the same: where dropping parts would
  make two alike, each keeps a part more.
- **The keyboard:** every control in the top bar, the View menu and the
  empty sheet is reached by Tab, in the order it reads, with a focus ring.
  Enter opens the View menu, Escape closes it and gives the focus back to
  its button, and Tab out of it closes it too.
- **Tests:** browser tests for the top bar at four widths, the empty sheet,
  every example, the glide and reduced motion, a reading's colour under the
  glow in both looks, and the keyboard; the browser suite now runs with
  reduced motion, as a test of what is drawn wants it. Module tests for the
  contrast of every panel ink, nothing fetched, the colours the viewer
  shares with the project site, the overlay colours against the sheet, the
  selection and hover against the verdicts and the accent, the examples,
  and the plan names.
- **The project site:** the plan picture's callouts point at the Front and
  Plan switch and the View menu, and its caption says what is in the menu.

## 3.2.0 — 2026-12-09

DV-043: a gallery of realistic sample layouts, from a hyperscale hall down to
a single rack, leads the project site and the README, and `examples/mega.dc`
is twice the size it was and is drawn from above. Every other example is
where it was, and reads and draws as it did; nothing in the viewer, the file
formats or the tools changes.

- **`examples/gallery/`**: seven layouts of the kinds of place people look
  for, each modelled on published designs, with fictional names. Each opens
  with a comment saying what kind of facility it is, what it is modelled on
  and what to look at, has a README, and loads with no warnings.
  - `hyperscale/`: one hall of a cloud provider's building. Six pods of 52
    racks, a leaf, spine and super-spine fabric in four planes, fan walls,
    and A and B power from the row-end panels. 6,243 elements.
  - `ai-cluster/`: 1,024 GPUs in liquid-cooled racks with their coolant
    distribution units, on a rail-optimised fabric kept apart from the front
    end. Every switch's ports are checked against its datasheet.
  - `hpc/`: a university's research cluster, 512 nodes on a tapered
    InfiniBand fat tree, with rear-door coolers and a parallel file system.
  - `colocation/`: customers' cages, single cabinets, space to let, and the
    meet-me room with its carriers and cross-connect frames.
  - `enterprise/`: a head office's server room on a raised floor, with
    CRACs, 2N UPS and batteries, a Fibre Channel SAN and virtualisation
    hosts.
  - `edge/`: a regional office's three-rack comms room.
  - `single-rack/`: a small office's whole IT in one 42U rack, every U
    accounted for.
- **Five of them have results**, written by a `make-results.py` beside each
  from a fixed seed: every reading lands on an element, and what each
  finds (an open containment door, a warm coolant unit, a hot rack, a cage
  over its circuits' safe load, a fading carrier circuit) is planted on
  purpose and explained in its README.
- **`examples/mega.dc`** is 16 halls of 12 rows of 80 racks and a meet-me
  room: 517,967 elements and 1,147,872 cables, against 255,679 and 561,128
  before, so that it is bigger than any site a user is expected to load.
  Its halls are `layout=tiles` rooms, so the plan view draws the campus
  from above, with fan walls, doors, and hot and cold aisles. Its header
  says why it is this size. Line 33 is now the one that makes 204,800
  servers, and its roles are five: `fan-wall` is new.
- **The project site** lists the gallery as rows 01 to 07 of "Open one
  now", in place of `small.dc` with its results, which stays in the
  repository. The examples that were rows 02 to 06 are 08 to 12. The hero's
  button and its picture are the AI training hall from the front, in rows
  (`&tiles=off`), with each server's hottest GPU painted on. **Every link
  from the site to the viewer opens it in a new tab**, and says so to
  screen readers. The note on `mega.dc` gives its new load time, about 12
  seconds.
- **Tests**: every gallery sample parses with no warnings and with the
  counts it was written with, every results file resolves in full, each
  tile room places every rack and draws from above, `mega.dc` is checked to
  be bigger than every other example in elements and in cables, and the
  browser opens each sample the site links to, and `mega.dc` from above.
  The `spread=yes` timing check lays `mega.dc` out in rows (`tiles=off`),
  as `spread=` leaves a tile room as it is, and takes the best of three
  passes each way: at this size one garbage collection in a single pass
  failed it. The check that finds every element on its own editor line
  looks each one up in a set of its line's elements rather than a list:
  with the list, `mega.dc`'s 204,800 servers on one line made it quadratic,
  and it took about eight minutes of a twelve-minute run. The module suite
  now takes about three and a half minutes, against six and a half before
  this change.

## 3.1.0 — 2026-12-09

DV-041: racks may share a tile where they fit, and `flush=magnetic` moves a
rack towards the racks beside it. `flush=` stands a rack against the racks
placed before it as well as the edges of its tiles, and from the front a
rack is drawn at its real width and place along its line. Nothing that read
before reads differently; what changes is drawn, and only
where racks share a tile or are wider than one: **one example changes**,
CRAH1 and CRAH2 in `examples/tiles.dc`, which are two tiles wide and are
now drawn two tiles wide from the front. Every other example lays out
exactly as on 3.0.1, from the front, from above and in Export plan.

- **Racks may share a tile** where their outlines fit, touching allowed;
  what may not happen is two outlines overlapping. Two 300 mm racks stand
  side by side on one 600 mm tile, and a row of 800 mm racks on 600 mm
  tiles closes up end to end. The rack listed first keeps its place; one
  that fits nowhere in its tiles is reported once, naming every rack
  already there, and drawn beside the grid, as a rack on a taken tile
  always was. Before, any rack on a tile another rack covered was reported
  and drawn beside the grid, however small the two were.
- **`flush=` stands a rack as far to the side and end it names as it
  fits**: against the edge of its tiles, or against a rack placed before it,
  whichever it meets first. Its end is settled before its side, so a row
  keeps its backs on one line. Where the rack and the edge of its tiles are
  one line, it is the rack it stands against, and the inspector names it.
- **`flush=magnetic`**, for a rack's sides only: with a rack beside it on
  one side it stands against it, with racks on both sides it is centred
  between them, with none it is centred in its tiles. Which racks are
  beside it is found by their tiles, so the order of the file does not
  change which way it moves, and two magnetic racks on neighbouring tiles
  meet whichever is listed first. A magnetic rack is placed after every
  other rack in its room. It inherits as the rest of `flush=` does, each
  half on its own. Written where a front or back goes (`flush=left-magnetic`,
  or twice) it is reported, and the rest of the value is used.
- **Devices on the floor share tiles as racks do**: a CRAH half a tile
  wide and a 300 mm rack stand side by side on one tile.
- **From the front, a rack or a device on the floor is as wide as it really
  stands along its line, at its real place on it** (the owner's decision):
  the 800 mm row end to end, each a third wider than a tile; two half-tile
  racks side by side, each half as wide; a footprint two tiles across two
  tiles wide. A rack one tile across is drawn exactly as before. Two racks
  that share a tile one behind the other are at the same place along their
  line, so from the front one is drawn over the other.
- **The inspector has a new row, `stands`**, saying what a rack stands
  against: `its back against the edge of its tiles · its left side against
  rack r3`, or, for a magnetic one, which racks beside it it moved towards
  and where that left it.
- **One place, three views.** Where a rack stands in its tiles is worked
  out once, as its room is read (`js/stand.js`), and the plan view, the
  front view, Export plan and `dcplan` all draw it there.
- Not changed: which tiles a rack covers, `anchor=`, `shift=`, the hot and
  cold aisles, and every warning that is not about two racks on one tile.
  The warning for a rack that fits nowhere now reads `racks and devices may
  share a tile, but not overlap, and it fits nowhere in its tiles` where it
  read `one rack per tile` (or `one rack or device per tile`).

## 3.0.1 — 2026-12-09

DV-042: **a project site** that runs the viewer itself on six of the
examples, from `small.dc` to the 255,679 elements of `mega.dc`. It is on
GitHub Pages at
<https://martingallagher-code.github.io/datacenter_visualization/>, shows
each part of the viewer with numbered callouts, plays a nine-line layout
being written from nothing, frame by frame, and gives both ways to install
it. It is drawn as a sheet, with a title block
and a revision table taken from this changelog, and it loads nothing from
anywhere else: no fonts, no scripts but its own, no trackers.

- **Nothing it shows is kept by hand.** `site/shots.mjs` takes every picture
  from the repository's examples, in light and dark, each time the site is
  published; `site/build.mjs` fills in the version, the commit, the line and
  element counts and the revisions, writes the sheet on paper with the
  viewer's own `floorplan.js`, copies the viewer in, and refuses to finish
  with a link or anchor that goes nowhere.
- **`.github/workflows/pages.yml`** builds it on every pull request and
  publishes it on every push to `main`. Pages has to be set to **Source:
  GitHub Actions** once, under Settings → Pages.
- **Tested both ways.** `tests/run.mjs` builds it with blank pictures and
  checks its links, examples, pictures, version and that nothing is loaded
  from elsewhere; `tests/browser.mjs` serves it from a folder as Pages does
  and opens the landing page and every example it links to, failing on any
  error or failed request.
- `release.yml`'s three jobs have time limits now, as the other workflows'
  do, and `tests/run.mjs` checks every job in every workflow for one.
- Nothing in the viewer, the formats, the tools or the package changed.

## 3.0.0 — 2026-12-09

DV-040: a rack's tile can be any corner of its footprint, a footprint can
be part of a tile, and a tile is written one way only. **A major version:
two things in a 2.x file now read differently** — `tile_row=` and
`tile_col=` are no longer read, and an east- or west-facing rack whose
footprint is not square turns (see *Converting a 2.x file* below).

- **`anchor=front-left|front-right|back-left|back-right`** says which
  corner of a rack's footprint its `grid=` names, seen looking at its face,
  so `facing=` turns it. `front-left` is the default and is what every
  rack did before. `-`, `/` or `,` between the words, either word first,
  any case. The rack covers exactly the tiles it would written with its
  front-left tile, under every `tile_start=` corner, and stands on that
  front-left tile from the front, in its aisles, from above and on paper.
  It inherits from a row, a room, the dc or any line above (nearest wins,
  the rack's own wins), and a `model` line may give it. On a rack with no
  `facing=` it means nothing: that is reported once, on the line that wrote
  it, and its tile is the corner nearest A1 as before. A value that is not
  one of the four is reported and ignored; on a device on the floor, on a
  line inside a rack and on a cable tray it is reported and ignored; a
  `#~detail` line may not set it; `dccompact` keeps it. The inspector's
  `covers` line names the corner its `grid=` gave and where `anchor=` came
  from.
- **`front_grid=` is another name for `grid=`**, read exactly as it is and
  wherever it is (and refused wherever it is). Both on one line naming the
  same tile says nothing; naming different tiles is reported once and
  `grid=` is used. Warnings name the key the line wrote.
- **A footprint in tiles may be part of a tile**: `footprint=2.25x1`
  covers 3 tiles and is drawn 2.25 tiles wide, as a real size is. Up to 5%
  over a whole number counts as that number (`2.04x1` covers 2 tiles); the
  least is 100 mm a side in the room's `tile=` (on 600 mm tiles `0.1x1` is
  reported), and the most 50 tiles a side, as before. `is not a whole
  number of tiles` is gone.
- **`footprint=WxD` is width and then depth seen from the rack's face.**
  Facing north or south nothing changes. Facing east or west, the width
  runs along the row letters and the depth along the tile numbers, so
  `footprint=1x2` on a rack facing east is one tile wide and two deep —
  two tiles along the numbers. Racks that do not face, and devices on the
  floor, read as they did (across the numbers, then down the letters). A
  real size turns the same way: 600x1200mm facing west is 1200 mm along
  the numbers on the page, in the plan view and on paper.
- **`tile_row=` and `tile_col=` are no longer read.** In a tile room each
  line that gives either is reported once — naming the `grid=` to write
  when both are there and it has none, or saying they can go when it has
  one — and their values are not used. A row, a cable tray or a `#~detail`
  line that gives them is reported once, not twice. Outside a tile room
  they are notes, as they always were, and nothing is said. The editor no
  longer completes them; `dccompact` no longer treats them as layout keys.
- The examples (`tiles.dc`, `labels.dc`) are converted to `grid=` and draw
  exactly as before: every rack in every example has the same tile,
  covered tiles, footprint and facing as on 2.4.0.

### Converting a 2.x file

- `tile_row=` and `tile_col=` together, in that order (NetBox's export and
  the old examples), become `grid=` with one line:
  `sed -E 's/tile_row=([A-Za-z]+) tile_col=([^ ]+)/grid=\1\2/g' old.dc > new.dc`.
  Any other order is left for the warning to point at.
- A rack facing east or west with a footprint that is not square: swap the
  two numbers (`footprint=1x2` becomes `footprint=2x1`) to keep it on the
  tiles it covered. A square footprint, or one facing north or south, needs
  nothing.

### Tests changed on purpose

- The DV-033 and DV-038 on-paper checks now expect a 1300 x 1500 mm rack
  facing east or west to be 1500 x 1300 on the page (it was 1300 x 1500
  whichever way it faced).
- The footprint error tests: `1.5x2` is now a footprint, so the "not a
  footprint" case uses `1x0.1`, and the messages are the new ones.
- Every test that wrote `tile_row=`/`tile_col=` writes `grid=`, and new
  tests check that the old keys are reported, once per line, and not used.

## 2.4.0 — 2026-12-09

DV-039: a **tiles** switch in the top bar, just left of **Plan view**,
turns tiled drawing off for the whole layout. Unticked, every
`layout=tiles` room — its own line's or one above it — is drawn in rows,
exactly as the same file would be with `layout=tiles` taken out: no gaps
for empty tiles and rows, racks side by side in file order. Ticked again,
the tiles come back as they were. A sparse hall can be read compactly
without editing its file.

- **Only the drawing changes.** The file, Edit layout, the warnings, the
  Structure tree and the inspector are as they were; cables join the racks
  where they are now drawn. Rooms that are not tile rooms do not move.
- **What only tiles draw goes while it is off:** the row letters and tile
  numbers, hot and cold aisles, "no tile", labels on the floor and the cable
  trays round the walls (a tray's line is a box in its room, as without
  `layout=tiles`).
- **The plan view has nothing to draw with it off.** Turning tiling off in
  the plan view goes back to the front view; Plan view's button is hidden
  and **P** does nothing until it is back on. **Export plan** still works:
  it draws from the file.
- **There only with a tile room**, as Plan view is (DV-028), reachable by
  Tab between **values** and **Plan view**, and the same place stays on the
  screen across the switch.
- **Not kept for next time**: every page opens with the tiles on.
  `?tiles=off` opens with them off, and wins over `?view=plan`, which is
  reported; a `?tiles=` that is neither `on` nor `off` is reported.
- `layout(root, isVisible, { tiles: false })` is the module's side of it.
  No key is bound to it; **T** is free if one is wanted.

## 2.3.0 — 2026-12-08

DV-038: `flush=` says where in its tiles a rack smaller than them stands.
Until now a rack that faces always stood with its back on the far edge of
its tiles and its left side on their left edge (2.0.0, DV-033), and
nothing in a file could put it anywhere else.

- **`flush=left|right`, `flush=front|back`, or one of each**, as
  `flush=front-right` (`-` or `,` between them, either way round). Left
  and right are the rack's own, seen from its face: facing south,
  `flush=right` stands it on the east edge of its tiles and leaves the
  floor to its west. `front` puts its front on the near edge, by the
  aisle, and leaves the floor behind it. Without it, a rack stands as it
  did: on its back and its left side.
- **On a rack, or on a row, a room, the dc or any line above it**, each
  half on its own: a rack takes its side from the nearest line, its own
  first, that names `left` or `right`, and its end from the nearest that
  names `front` or `back`. A row's `flush=right` keeps the front or back
  its room says.
- **The plan view and Export plan / `dcplan` both draw it.** The tiles a
  rack covers, its front-left tile, one rack per tile, the hot and cold
  aisles and the front view do not change. A file with no `flush=`, or with
  `flush=left`, `back` or `back-left`, draws exactly as before.
- **It needs `facing=`.** A rack that does not face stands at the corner
  of its tiles nearest A1 whatever `flush=` says, and that is reported
  once, on the line that wrote the `flush=`.
- A value that cannot be read is reported on its line and ignored; on a
  line inside a rack, or on a device on the floor, it is reported and
  ignored. A `#~detail` line may not set it, `dccompact` keeps it on its
  line, and the inspector shows a rack's `flush=` and the line each half
  comes from. The editor completes it and its Syntax panel lists it.

## 2.2.1 — 2026-12-08

DV-037: CI finishes in about a third of the time it took. Tests and CI
only: nothing in the viewer, the formats or the tools changes.

- **The browser tests wait for the page, not the clock.** The suite's 453
  fixed pauses after an action (200 ms to 1.2 s each, two thirds of its
  time) are `settle()` now, DV-031's and DV-036's tests among them. The
  page counts the work it still has to do: the timers its own modules set,
  its fetches, and the files and responses it is still reading. The test
  goes on once there has been none for two frames in a row, so what that
  work changed has been drawn too. Each old
  pause is kept as the longest it will wait, so a page that never goes
  quiet is waited on as long as before and never longer.
- **Each test opens the page the same way**, instead of with
  `networkidle`, which waits half a second after the last request on every
  one of the suite's hundred-odd loads. The page comes up once with
  `networkidle` still, before any test, as before.
- **Four pauses stay real**, where real time passing is the point: live
  reload's interval, twice, the check that a tile room with nothing in it
  saves no file, and DV-036's check that nothing goes on happening after a
  click selects an element's line.
- **The suite says where its time went**: at the end, the time spent
  opening the page, letting it settle and in fixed pauses, and its five
  slowest tests. `BROWSER_TIMING=1` also lists any wait that never saw the
  page go quiet.
- **CI installs only the headless Chromium the suite starts, and no
  `--with-deps`.** The runner image already has Chromium's libraries; that
  step only fetched nine font packages (CJK, Thai, X11) from Ubuntu's
  mirror, which took from seconds to five minutes. The browser job's
  ceiling goes from 30 minutes to 15, and the suite's from 15 to 10.
- **On CI** a pull request's run took 2 minutes 3 seconds, against a median
  of 6.4 minutes (and up to 11) on 2026-12-04's runs. The browser job took
  2 minutes against about 6.5: its install 4 s against 22 s to 5 minutes,
  and the suite 111 s against 332 to 345 s, with the same 829 checks.
- On the owner's Mac the browser suite went from 364 s to 117 s, its fixed
  pauses from 233 s to 8 s and its page loads from 67 s to 9 s, with the
  same 824 checks and no new failures.
- Built on 2.2.0 (DV-031, DV-036). It was written as 2.0.2, but DV-031 and
  DV-036 were merged first, so this is 2.2.1.

## 2.2.0 — 2026-12-04

The editor's line highlighted on the floor plan and in the tree (DV-036).

- **Wherever the cursor is in Edit layout**, clicked into or moved with the
  arrow keys, what its line makes is highlighted: a dashed cyan outline over
  a faint wash on the map, in the front view and the plan view, and a cyan
  bar in the Structure tree, which scrolls to it when none of it is in view.
  A run of lines selected highlights what each of them makes.
- **A ranged line highlights everything it makes**: `node u[01..20]` under
  four racks is eighty servers, and line 14 of `examples/mega.dc` is 204,800
  of them, drawn as their 5,120 closed racks. The status bar says how many
  are highlighted and how many boxes are drawn for them. A closed container,
  or a rack seen from above, is highlighted for what is inside it; in the
  tree a closed container holding any of it carries the mark, and a
  `… N more` line says how many of the rows it leaves out are highlighted.
- **`#~detail PATH`** highlights the element at PATH, and **`model NAME`**
  every element whose own line or details say `model=NAME`. Comments, blank
  lines, `net`, `link`, `title`, `#~cable` and `#~label` lines make nothing
  and clear it.
- **The highlight is not the selection.** The Inspector, the picks, `f`,
  Space, isolated links and the load generator's target are left as they
  are. A click on an element (DV-018) still selects its line, which now
  highlights all the line makes, and the clicked element stays the selected
  one: a click on `u07` highlights all twenty and leaves `u07` selected.
- **The map pans to it**, at the same zoom, only when the cursor moved to a
  line none of whose elements is on the screen; a click in the tree or on the
  map, and typing, never move it.
- **Line numbers are only read against the text they count.** While an edit
  waits to be parsed the highlight stays on what it was; once parsed it shows
  what the cursor's line makes now, a line just typed included. Escape leaves
  it; closing the editor clears it.
- Worked out once per line and per layout change, never per frame: on
  mega.dc the highlight shows in well under a second and panning costs what
  it did without it. Export plan and `dcplan` draw from the layout and are
  unchanged.

## 2.1.0 — 2026-12-04

Colour by (DV-031): every device coloured by its group, with a key.

- **Colour by**, a new section under the Inspector, colours every device on
  the floor by its **kind**, its **name** with the numbers taken out
  (`leaf1` to `leaf8` are one group, `leaf#`), its **tags** (less any tag
  every device has), or the value of **one attribute** — `role=`, `model=`,
  then every other attribute some device has. Attributes are read as the
  inspector shows them: inherited, from a device model or a `#~detail` line,
  case aside.
- **A key** lists the groups, biggest first, with their devices. Eight
  colours, checked to be told apart on the dark and the light floor and by
  colour-blind eyes, go to the eight biggest groups; past the eighth, groups
  share a grey. The same layout always gets the same colours.
- **Click a colour in the key to choose another**: kept for next time, with
  a × to give one back and **Reset colours** for all.
- **Rows take a faint tinge** of the group most of their devices are in. A
  closed rack, and every rack in the plan view, is drawn in that group's
  colour. The Structure tree shows each device's colour beside its name.
- **A device's own `color=` wins**, from its line, its model or its details
  line; one it inherits from a container gives way. **Overlays draw over
  both**: while one is ticked, the groups are not drawn, and the section
  says so.
- **The inspector says where a colour comes from** — `role=server (colour
  by role)`, or that it is the device's own `color=`.
- **`?colorby=role`** (or `?colourby=`) opens a layout coloured; one no
  device has is reported. Off, the floor is drawn exactly as before, and
  Restart turns it off.
- **A cable tray round the walls (1.78.0) is not a device**: it keeps its
  own colour, and the key does not count it.
- **A device's `label=` (1.79.0) on its group's colour** is written in the
  ink its name takes there, not the dim grey, which all but vanishes on it.
- Built on 2.0.1 (DV-033). It was written as 1.78.0, but DV-032, DV-030,
  DV-034, DV-029 and DV-033 were merged first, so this is 2.1.0.

## 2.0.1 — 2026-12-04

DV-033 brought up to date with `main`, which took 1.78.0 (DV-032, cable
trays round the walls), 1.78.1 (DV-030, quieter hot and cold aisles),
1.79.0 (DV-034, labels on the layout) and 1.80.0 (DV-029, `layout=tiles`
above the room) while it waited for review. 2.0.0 and 2.0.1 share one pull
request, so 2.0.0 is not published on its own: this release carries its
changes, and is built on 1.80.0.

- Nothing new of its own. A tile room can have both a rack that stands at
  its front-left tile and a cable tray round its walls, from above, from the
  front and on paper, and the inspector shows a footprint's `covers` line or
  a tray's `tray` and `run` lines, whichever applies. Its aisles, which
  follow from the tiles its racks cover, are drawn in 1.78.1's quieter tint.
- **With 1.80.0 (DV-029)**: a rack that faces, in a room that takes
  `tile_start=` from a line above it, stands at its front-left tile and is
  flush at its back exactly as if the room's own line said it; and
  `footprint=` on that line is every rack's beneath it that gives none.
  1.80.0's test of a site written both ways stood a two-deep rack facing
  south on row A, which 2.0.0 runs back off the floor and reports; it now
  stands on row B, so it is on the floor under every `tile_start=`.
- `examples/tiles.dc` has both: the spines in row SP, and the overhead tray
  PT1.

## 2.0.0 — 2026-12-04

A rack that faces stands its footprint at its front-left tile, flush at its
back, and a row or room can give its racks a footprint (DV-033). **Major**:
a rack with `facing=` and a footprint bigger than one tile now covers
different tiles than it did, so a 1.x file with such racks can draw
differently — see *What changes for a 1.x file* below.

- **The tile a rack that faces names is its front-left tile, seen looking
  at its face** — the tile NetBox gives — and its footprint runs back from
  it and on to the rack's right: facing south, the tile is the footprint's
  bottom left on the plan; north, its top right; east, its bottom right;
  west, its top left, under every `tile_start=` corner. A rack without
  `facing=`, a device on the floor, and a rack one tile big stand as before:
  the tile is the footprint's corner nearest tile A1.
- **A real-size footprint smaller than its tiles is flush at its back**:
  a rack that faces is drawn with its back on the far edge of the tiles it
  covers and its left side on its tile's left edge, so a 1070 mm rack on
  600 mm tiles leaves 130 mm of floor at its front, by the aisle — whichever
  corner `tile_start=` names, which before decided whether the front or the
  back came out flush. In the plan view, and in the DXF, PDF and SVG that
  Export plan and `dcplan` write.
- **`footprint=` on a row, a room or any line above a rack is every rack's
  beneath it that does not give its own**; the nearest line that says wins,
  and a rack's own line wins over them all. A value that cannot be used is
  reported once, on the line that wrote it, and the racks that take it
  cover one tile. A device on the floor takes only its own `footprint=`.
- **The inspector says what a footprint covers**: `covers  Q154 to R154 ·
  its front-left tile R154 · footprint=600x1070mm from row R`.
- A footprint that would run off the floor from its tile, before row A or
  tile 1, is reported and the rack covers one tile, as one running past the
  last tile always was.
- `examples/tiles.dc`'s spine racks name their front-left tiles, R157 and
  R158 (`AI_HC_42_R157_68`, `AI_HC_42_R158_69`, once `…Q157_68` and
  `…Q158_69`), in a row of their own whose `footprint=600x1070mm` spine 1
  takes; spine 2 says `footprint=1x2`.
- The editor's completions and the Syntax panel say all this.

**What changes for a 1.x file.** Only racks that say which way they face
(their own `facing=` or a row's) and have a footprint bigger than one tile:

- they cover the tiles that run back from their tile, not on from it, so
  they can now overlap a rack that was beside them (reported: one rack per
  tile) or run off the floor (reported);
- a file that used 1.77.0's `shift=` to turn NetBox's front-left tiles into
  the corners the viewer counted from is now moved twice: drop that
  `shift=` and give the tiles as NetBox does;
- a real-size footprint is flush at the rack's back instead of at the
  corner nearest A1.

Every other file draws as it did, and `footprint=` on a row, which was
reported and ignored, now sizes its racks.

## 1.80.0 — 2026-12-04

`layout=tiles` above the room (DV-029): written once, on the dc line or any
line with rooms beneath it, for every room beneath it. Its pull request first
numbered it 1.78.0 and then 1.79.0, numbers DV-032 and DV-034 took while it
waited, so it is 1.80.0; it comes after DV-028 (1.77.1), DV-032 (1.78.0),
DV-030 (1.78.1) and DV-034 (1.79.0).

- **`layout=tiles` on the `dc` line, or on any line with room lines beneath
  it** (a `building`, a `floor`), makes every room beneath that line a tile
  room, exactly as if each room line said it: the same tiles, the same plan
  view, the same Export plan and `dcplan` drawing, and the same warnings.
- **`tile_start=` and `tile=` beside it reach those rooms too**, so one line
  says where tile A1 is and how big a tile is for a whole site.
- **The nearest says**: a room's own `layout=` wins over any line above it,
  and the nearest line above a room over one further up; `tile_start=` and
  `tile=` each the same way.
- **`layout=rows`** is new: the room is drawn as its file lists it, as with
  no `layout=`. It turns off a `layout=tiles` from above for one room (an
  office, a meet-me room), or for every room beneath a line that says it.
- Only a `room` line is made a tile room, as before. `layout=` on a line with
  no room line beneath it (a row, a rack, a device, a dc with only halls) is
  reported once and changes nothing, and the floor keys (`extent=`,
  `outline=`, `columns=`, `doors=`, `nogo=`) on a line above the rooms that
  says `layout=tiles` are reported: they go on each room's own line.
- `layout`, `tile_start` and `tile` stay off the attributes of what is
  beneath the line, a `#~detail` line still may not set them, and
  `dccompact` keeps them where they are written. The inspector on a room
  that is a tile room because of a line above it names that line.
- **What reads differently**: only lines that used to be warned about.
  `layout=tiles` (or `layout=rows`) above a room was reported as "for a room
  line" or "not a layout" and the rooms drawn in rows; those rooms are now
  tile rooms (or drawn in rows, without the warning). The one exception: a
  room inside a room that says `layout=tiles` is now a tile room too, where
  before its racks' tiles were notes.
- A file with no `layout=` above a room draws exactly as before.
- **With 1.77.1 (DV-028)**: a layout whose rooms are tile rooms only because
  of `layout=tiles` on a line above them has the Plan view button, which
  1.77.1 hides where no room is a tile room. A `layout=tiles` with no room
  line beneath it makes no tile room, so it brings no button.
- **With 1.78.0 (DV-032)**: a room that is a tile room because of a line
  above it takes cable trays (`perimeter=`) as one whose own line says
  `layout=tiles` does.
- **With 1.79.0 (DV-034)**: `#~label` lines in a room that is a tile room
  because of a line above it are drawn on its floor, as in one whose own
  line says `layout=tiles`.

## 1.79.0 — 2026-12-04

Labels on the layout (DV-034): words of your own on the drawing, on an
element or on the floor.

- **`label=` on any element** — the dc, a room, a row, a rack, a device —
  or on its `#~detail` line is its label: drawn after its name, in the
  dimmer ink, wherever the name is drawn, from the front and from above --
  under the name instead where there is height for a second line and not
  width for both, as on a device or a closed rack seen from the front;
  searched; shown in the inspector under its name; and hidden, filtered and
  closed with it. It is that element's alone and is not inherited.
  `label=""` is reported. `label=` was a reserved key that nothing read, so a
  file that wrote one now shows it.
- **A `#~label` line is a label on the floor** of a `layout=tiles` room,
  indented under the room or anything in it: `#~label C1..C40 "Cold aisle 3"`.
  It stands over one tile or a range of them, drawn over whatever stands
  there along the longer side of its tiles, and takes no tile. Under a
  ranged room each room has it, with `{room}` and the other placeholders.
  A label over the middle of a hot or cold aisle names it, in place of the
  aisle's own "cold aisle".
- **It is a comment to every older reader**, and to the tree: it closes no
  block, so no file that does not use it changes meaning.
- What cannot be drawn is one warning on its line, and left out: no tiles,
  no text, tiles that cannot be read, several places, a range off the
  room's extent or outline, or no tile room to stand in.
- **Export plan** draws both kinds on a `LABELS` layer of their own (DXF,
  PDF and SVG): the floor's over their tiles, on a mask; a rack's or a
  device's under its name; a room's after its name. A drawing has the
  layer only when something is on it, so a layout without labels exports
  exactly as before.
- The editor completes `label=` and `#~label`, and the Syntax panel has a
  Labels section. `dccompact`'s check, and `dcfabric links`' (behind
  `arista-tools layout --onto`), compare the labels on the floor, so one
  lost or changed fails them.
- `examples/labels.dc` shows both kinds.
- Built on 1.78.1 (DV-030), after DV-032 (1.78.0). This work was first
  numbered 1.78.0, which DV-032 took while it waited for review, so it
  is 1.79.0; it was never published as 1.78.0.

## 1.78.1 — 2026-12-04

Quieter hot and cold aisles (DV-030). Which aisles are hot, cold or unmarked,
and where each is drawn, are unchanged; so are the exported floor plan
(Export plan and `dcplan`) and every file format.

- **An aisle's tint is about half as strong**, in the plan view and the
  front view, in both looks: blue for a cold aisle and red for a hot one, as
  before, but now a hint on the floor rather than the boldest thing on it.
  From the front it no longer outshines the racks either side.
- **Its name is no larger than a door's or a no-go area's**: sized as they
  are, at most 13 pixels on screen however far you zoom, where it used to
  grow to 30, and written in a softer, see-through ink. It still appears
  only where the aisle has room for it.
- The browser tests read the new tint in the light look as well as the dark
  one, and fail if it is as strong as it was, or if a name grows past the
  floor's names or is written in a solid ink.
- Built on 1.78.0 (DV-032).

## 1.78.0 — 2026-12-04

Cable trays round the walls of a tile room (DV-032): `perimeter=`, with
`width=` and `level=`.

- **A line of its own directly under a `layout=tiles` room's line, of any
  kind (`tray`, `ladder` ...), with nothing under it, that says
  `perimeter=N`** is a cable tray along the Nth line of tiles in from the
  walls — 1 the line against them — round every corner of the outline, the
  extent, or, in a room that gives neither, the edge of its grid. It is not
  broken at a door. `width=` is how wide it is (300 mm unless it says, 25 mm
  to 3 m) and `level=` where it runs: `overhead` (unless it says) or
  `underfloor`.
- **From above** each tray is a tinted band as wide as it is, dashed when
  overhead and solid under the floor, named with its width along its longest
  run, over the floor and under the racks. Clicking it shows its depth,
  width and level, and its run round the room in metres (feet in an
  imperial room). **From the front it is not drawn.**
- **On paper** (Export plan, `dcplan`) it is drawn at its real size on two
  new layers, `TRAYS` and `TRAY-NAMES`, after `NOGO`, named with its width
  and its run in millimetres (`DATA TRAY (PT1) 300 L=76800`), and the
  sheet's notes say how a tray is drawn. The DXF layer table and the PDF's
  layers list the two in every drawing, so `RACKS` and every layer after it
  are two further down the list than before.
- A `perimeter=` that cannot be read is read as 1; a `width=` or `level=`
  that cannot be read is reported and the default used; `grid=`, `tile_row=`,
  `tile_col=`, `footprint=` and `shift=` on a tray are reported and ignored;
  a tray deeper than the floor, or in a room with nothing to go round, is
  reported and not drawn. `perimeter=` on a rack, a row, a line with lines
  under it, or a line in a row or a rack is reported and ignored; outside a
  tile room it is a note.
- `perimeter=` does not inherit, a `#~detail` line may not set it, and
  `dccompact` keeps it, `width=` and `level=` on their lines. The editor
  completes all three and the Syntax panel shows them. `examples/tiles.dc`
  has an overhead tray, PT1.
- **One kind of line reads differently**: a leaf line directly under a tile
  room with `perimeter=` on it was a device with no tile, drawn beside the
  grid; it is now a tray. A file without `perimeter=` draws exactly as
  before.
- Not done: what stands under a tray is not checked, and no cable is routed
  along one.
- Built on 1.77.1 (DV-028).

## 1.77.1 — 2026-12-04

No Plan view button where there is no plan to view (DV-028).

- **A layout with no `layout=tiles` room has no Plan view button at all**,
  and nor has the empty viewer. 1.68.0 (DV-021) showed it greyed out there,
  with a tooltip saying why; most layouts have no tile room, so most people
  saw a button they could never use. It is hidden now, not turned off, so
  Tab and a screen reader pass it by too, and the top bar closes up where it
  was.
- **It comes and goes with the tile rooms**: a file loaded, dropped or
  fetched by `?layout=`, a floor plan built from data, Restart, and
  `layout=tiles` typed or deleted in Edit layout. It starts hidden, so it
  does not flash up while a `?layout=` without a tile room is loading.
- **P and `?view=plan` still do nothing** in a layout with no tile room, and
  the front view is drawn, as before.
- **Export plan is unchanged**: still in the top bar in a layout with no
  tile room, greyed out and saying why.
- No `.dc` syntax, metadata key or tool flag changes, and every file draws
  as it did.

## 1.77.0 — 2026-12-03

Moving what is on the floor (DV-027): `shift=`, for rack tiles an inventory
gives at another corner of the rack.

- **`shift=` on a tile room's line, on any container in it, or on the line
  of a rack or a device on the floor** moves everything beneath it that
  stands on a tile by whole tiles: `shift=north`, `shift=west:2`,
  `shift=north,west:2`. The directions are `facing=`'s, on the page as the
  plan is drawn, so `tile_start=` turns them as it turns `facing=`.
- It is for NetBox's tiles, which are a rack's front left, seen from its
  face, where the viewer counts a footprint from its corner nearest tile A1:
  a row of 2x2 racks facing south takes `shift=north`, and one facing north
  `shift=west`, and the tiles go in as NetBox gives them.
- **Shifts add up**, from a rack's own line to its room's. `shift=` is not
  inherited as an ordinary attribute is.
- **Everything that uses the tile follows**: one rack per tile, footprints,
  the floor's columns, doors and no-go tiles, the plan and front views, the
  hot and cold aisles, and the DXF, PDF and SVG that Export plan and `dcplan`
  write. The inspector shows the tile a rack is drawn on, and the tile its
  line gives with what moved it there.
- A rack moved off the floor is reported and drawn beside the grid. A value
  that is not a direction, and `shift=` on a line inside a rack, are reported
  and ignored. Outside a tile room `shift=` is a note, as `footprint=` is. A
  `#~detail` line may not set it, and `dccompact` keeps it on its line.
- A file without `shift=` draws exactly as before.
- Built on 1.76.0 (DV-025, pull request #113), whose floor plan drawing it
  moves racks on.

## 1.76.0 — 2026-12-03

The floor plan drawing, third round (DV-025, the same pull request as 1.74.0
and 1.75.0): the drawing as one PDF to print.

- **Floor plan as a PDF (to print)**, a third choice under Export plan, and
  `dcplan -f pdf` (or `-o hall.pdf`), write one PDF holding every sheet, a
  page each, each page its paper's size (A3 landscape unless `dcplan
  --paper` says otherwise). Printed at 100% ("Actual size"), every sheet is
  at the scale its title block states.
  - It is drawn as the SVG sheet is, in lines, curves and Helvetica: a long
    rack name in two lines, every layer the same. Each of the drawing's
    layers is a PDF layer, which a PDF reader can turn on and off.
  - It is written by the viewer's own JavaScript, with no library and
    nothing embedded: Helvetica is one of the fonts every PDF reader has.
    Text with a space to fit (a rack's name, a title-block value) is fitted
    by Helvetica's own widths, narrower and then smaller.
  - Helvetica has the letters of Western European languages. A letter it
    lacks prints without its mark (ő as o), or as `?`; the DXF and the SVG
    keep every letter.
  - The same file gives the same bytes, but for the date, as the DXF and
    the SVG do; one PDF can go to standard output.
- **A sheet is one site.** Rooms of two `dc` sites in one file never share
  a sheet, as rooms whose title blocks differ never have.

## 1.75.0 — 2026-12-03

The floor plan drawing, second round (DV-025, the same pull request as
1.74.0): the title block filled in from the file, every room on a sheet
from one export, and the DXF checked in LibreCAD.

- **The title block's fields come from the `.dc`**: `company=`, `project=`,
  `drawing_title=`, `drawing_no=`, `drawing_rev=`, `drawing_date=`,
  `drawn_by=`, `checked_by=` and `approved_by=`, attributes like any other,
  so they go on the `dc` line, a zone or the room, the nearest winning. The
  title block has a box for each, with the site, the room or rooms, scale,
  paper, SHEET 1 OF 3, the source file and the version; a box the file
  leaves empty is left empty to write in, and the drawing's title is FLOOR
  PLAN unless the file gives one. `drawing_date=` stands instead of today;
  `dcplan --date` over both. The editor completes the nine, and the Syntax
  panel shows them under "Title block".
- **One export draws every tile room, on as many sheets as it takes.** Each
  room is drawn at the largest of 1:50, 1:100, 1:200, 1:500 ... at which it
  fits on its own, instead of every room at the scale the biggest needs.
  Rooms share a sheet when their scale matches, their title blocks agree
  and they fit, left to right and then a row below, in file order; any
  other room takes another sheet. The DXF holds every sheet side by side
  in model space, each frame at its scale; an SVG holds one, so Export plan
  saves `NAME-floor-plan-1.svg`, `-2.svg` ... and its report says which
  rooms are on which sheet, and `dcplan -o hall.svg` writes `hall-1.svg`,
  `hall-2.svg` ... (SVG sheets to standard output are a mistake, exit 2,
  unless `--room` makes it one).
- **The DXF prints at scale in LibreCAD with nothing to set**: it gives its
  paper (the first sheet's) and print scale (that sheet's) in its header,
  so `librecad dxf2pdf hall.dxf` is A3 at 1:50. Dashed lines dash at
  each sheet's scale (`DASHED`, `DASHED-100` ...).
- **Text fits in a CAD program's font**, which is wider than the sheet's: a
  rack's name stays one searchable piece of text in the DXF, made narrower
  (to 70% at the least) and then smaller until it fits inside the rack, and
  a title-block field likewise inside its box. Notes wrap for that width.
- The scale bar is in feet only where every room on its sheet has its tile
  in inches or feet.

## 1.74.0 — 2026-12-03

The floor plan as a drawing (DV-025): the tile rooms saved as a DXF for a
CAD program or an SVG sheet to print, to scale in millimetres, with what
1.70.0 to 1.73.0 added to the floor drawn on it.

- **Export plan…**, in the top bar beside Plan view, saves every
  `layout=tiles` room as **a DXF** (AutoCAD R12, in millimetres, every
  shape on a named layer: `RACKS`, `RACK-FRONTS`, `WALLS`, `DOORS`,
  `COLUMNS`, `NOGO`, `AISLES-HOT`, `AISLES-COLD`, `EQUIPMENT`, `GRID`,
  `DIMENSIONS`, the names, the title block and the rest) or **an SVG
  sheet** (A3 landscape, sized in millimetres, each layer a group). It is
  turned off, as Plan view is, where there is no tile room.
- **Every rack at its real size**, from its tile, its `footprint=` and the
  room's `tile=`, with 600 mm assumed where the room gives no `tile=`, which
  the sheet's notes say. `tile_start=` sets which corner is A1, and north
  is the top of the sheet, as in the plan view.
- **What the floor holds**: each rack's front where it has `facing=`, the
  hot and cold aisles dashed and named, the walls round the outline with
  each door an opening and a swing, columns, the tiles kept clear hatched,
  equipment standing on the floor with its name and role, the tile grid
  with its row letters and tile numbers, and the overall dimensions (in
  feet and inches for a room whose `tile=` is in inches or feet).
- **A drawing sheet**: a frame, a north arrow, a scale bar, notes and a
  title block (site, room, FLOOR PLAN, scale, sheet, date, the file it was
  drawn from and the version). The scale is the largest of 1:50, 1:100,
  1:200 and 1:500 at which the plan fits, and several tile rooms share
  one sheet. Long rack names print in two lines on the sheet; in the DXF
  each stays one piece of text.
- **What has no tile is listed in the notes, not drawn**, since a drawing
  to scale has no true place for it.
- **It is drawn from the file alone**: results, the filter, closed rows and
  hidden racks change nothing, and the same file gives the same drawing but
  for the date. Nothing changes in the `.dc` format or on the canvas.
- **`dcplan`**, a new command, does the same from the command line
  (`dcplan hall.dc -o hall.dxf`), with `--room`, `--paper A3|A2|A1|A0`,
  `--scale` and `--date`, writing the bytes the viewer saves. It is Node,
  as `dccompact` is: `tools/dcplan` from a clone, and `dcplan` from `pip`,
  which runs the viewer's copy with the `node` on `PATH`.
- A 2,000-rack hall is drawn in about 20 ms.

## 1.73.0 — 2026-12-03

Hot and cold aisles from the front as well (DV-026). Its pull request was
opened as 1.71.0; DV-024 merged first and took 1.71.0 and 1.72.0, so this
is 1.73.0.

- **The front view marks the same aisles as the plan view.** Where racks say
  which way they face (`facing=`), an aisle between two lines of racks is
  tinted blue and named "cold aisle", or tinted red and named "hot aisle",
  in the gap where its empty lines are drawn from the front: an empty row of
  tiles is a band as tall as a line of racks between the rows' frames either
  side, and an empty column a band one rack wide.
- **Hot, cold or neither is decided exactly as from above**, footprints and
  all, so the two views never disagree: racks that face both ways, face
  along it, or do not say which way they face leave it unmarked. From the
  front a rack stands only on its own tile, so the band runs as far along as
  the racks either side stand, under every `tile_start=` corner, and stays
  in its gap where an `extent=`, an `outline=` or a device on the floor
  (1.71.0, 1.72.0) makes the grid bigger than its racks.
- From the front no rack has a front bar, and a file without `facing=`
  draws exactly as before from either side. In `examples/tiles.dc` row S is
  now a cold aisle from the front too.

## 1.72.0 — 2026-12-03

Equipment of any kind stands on a tile room's floor (DV-024, on the owner's
review of 1.71.0). 1.71.0 and 1.72.0 share one pull request, so 1.71.0 is
not published on its own.

- **A line of a kind of its own with nothing under it is a device**, and
  stands on the floor as a node does: `crah CRAH1 grid=A5 footprint=2x1`,
  `pdu PDU1 u=40 grid=U152`, `ups UPS1 u=40 grid=C1`. From above it is a
  block covering its footprint; from the front a cabinet as tall as its
  `u=`. 1.71.0 let only `node` lines stand there and reported any other
  kind as not a rack.
- **A line with lines under it holds what stands on the floor** -- a
  `cage` of racks, as a row or a room does -- and a tile on its line is
  reported and ignored, as before: it goes on the line of each rack or
  device in it. A `node` outside a rack still stands whatever is under it.
  The warnings now say "a device outside any rack" where they said "a node
  outside any rack", and name the kind of a device in a rack.
- `examples/tiles.dc` has a PDU on U152, a `pdu` line of its own; the
  Syntax panel's Floor tiles section shows a `ups` on the floor.

## 1.71.0 — 2026-12-03

The floor of a tile room, and the equipment on it that is not a rack
(DV-024).

- **`extent=` on a `layout=tiles` room line** says how big the room is, as
  two corner tiles: `extent=A1..Z40` (or `A1:Z40`, either corner first). The
  grid runs that far, from the front and from above, even where no rack
  stands at its edges; a room without it is as big as what stands in it, as
  before. A hall with nothing in it yet is drawn as that empty floor, not
  as a stub.
- **`outline=`** gives a floor that is not a rectangle, as the rectangles of
  tiles it is made of: `outline=A1..Z20,A21..M40` is an L. Without
  `extent=`, the room is as big as its outline.
- **`columns=`, `doors=` and `nogo=`** mark tiles of the floor: the
  building's columns, its doors, and tiles kept clear. Each takes tiles and
  ranges of them, with commas between: `columns=C5,C12,M5..M6`.
- **From above**, the plan view draws the floor: walls round the outline
  (or the extent), along the middle of the gap between the last tile in and
  the first out, with the floor's own tiles outlined only inside it; each
  column a solid square with a cross through it; each door a tinted tile
  named "door", with its opening in the wall drawn in its colour; and each
  area kept clear hatched and named "no-go". The front view shows the floor
  only as the room's size.
- **Equipment that is not a rack stands on the floor too.** A node outside
  any rack -- a CRAH, a PDU, a UPS -- takes `grid=` (or `tile_row=` and
  `tile_col=`) and `footprint=` as a rack does, and is drawn at its tile in
  both views: from above as a block covering its footprint, its name and
  readings on it; from the front as a cabinet on its tile, as tall as its
  `u=` (42 U when it gives none). It takes its tiles as a rack does, so a
  rack or device on a tile already taken is reported and drawn beside the
  grid. A node that gives no tile is drawn beside the grid, as before, and
  nothing is said about it; a node in a rack still has no tile of its own,
  and `grid=` on it is reported.
- **What stands where it should not is reported**, once, naming the tile:
  a rack or device on a column, on a tile kept clear or on a door, or
  outside the outline (or the extent). It is drawn there all the same. So
  is a column, door or tile kept clear outside the outline, and an outline
  that reaches past the extent.
- Each value that cannot be read is reported on its line and left out: a
  tile or range that is not one, or is outside A1 to ZZZZZZZZZZ10000, an
  `extent=` of more than one rectangle, and any of the five on a line that
  is not the room's (or on a room without `layout=tiles`). None of them
  inherits; a `#~detail` line may not set them; `dccompact` keeps them on
  their lines. Hot and cold aisles are found from the racks alone, as
  before, and stay where they were when the grid grows past the racks.
- A file without any of this draws exactly as before, from either side.
- The editor completes the five keys, and the Syntax panel's Floor tiles
  section shows each of them and a CRAH on the floor. `examples/tiles.dc`
  now has an outline with its corner cut out, columns on P153 and P156, a
  door, a strip kept clear and two CRAH units along its top wall.

## 1.70.0 — 2026-12-02

Which way racks face, and hot and cold aisles (DV-023).

- **`facing=`** says which side of a rack its front is on, seen from above:
  `north`, `south`, `east` or `west`, or `up`, `down`, `right` and `left`,
  the same four on the page. North is the top of the page as the plan is
  drawn, whatever corner `tile_start=` puts tile A1 in. On a rack it is that
  rack's; on a row, the room or anything above, it is every rack's beneath
  it that does not say otherwise: unlike the other tile keys, it inherits.
- **From above, each rack's front is a bar along that edge** of its square
  (or footprint), over its readings as well as its plain fill.
- **Hot and cold aisles.** A run of whole lines of tiles with no rack on
  them, between two lines of racks -- across the page or down it -- is
  marked from above as a **cold aisle** (tinted blue, and named) where every
  rack along both sides has its front towards it, and a **hot aisle** (tinted
  red) where every one has its back to it. Where the racks along it face
  both ways, along it, or do not say, it is left as floor. Every rack on a
  tile counts, shown or not, so filtering or closing a row changes no aisle,
  and a footprint counts every tile it covers.
- **The inspector shows a rack's front** -- `south: its bottom edge from
  above · from row R` -- naming the line it takes it from when not its own.
- A value that is not one of the eight is reported on its line and ignored,
  as if it were not written, so the rack takes its row's. A `#~detail` line
  may not set it; `dccompact` keeps it on its line; a `model` line may give
  it. The front view is unchanged, and a file without `facing=` draws
  exactly as before from either side.
- The editor completes it with the four sides, and the Syntax panel's Floor
  tiles section shows it. In `examples/tiles.dc` rows R and T, and the two
  spines, face each other across row S, a cold aisle.

## 1.69.0 — 2026-12-02

The real size of a floor tile, and racks that cover more than one (DV-022).

- **`tile=` on a `layout=tiles` room line** says how big its floor tiles
  are: `tile=600mm`, `60cm`, `0.6m`, `24in` or `2ft`. Seen from above (the
  plan view), the room is drawn to that scale and has a **scale bar** under
  it: a round length in metres (in feet for a tile in inches or feet), with
  the tile's size beside it. A room without `tile=` has no bar, and its
  tiles are taken as 600 mm wherever a real size has to be counted in tiles.
- **`footprint=` on a rack** says how much of the floor it covers, across
  (along the tile numbers) and then deep (along the row letters): in tiles,
  `footprint=1x2`, or in real units, `footprint=600x1200mm` (mm, cm, m, in
  or ft; a unit on one side only counts for both). A real size is rounded up
  to whole tiles, letting off the last 5% of a tile, so a 24-inch rack stands
  on one 600 mm tile and an 800 mm one covers two. From above, the rack
  covers its tiles from the one it names, along the numbers and the letters
  as `tile_start=` runs them, and is drawn as big as it is: an 800 x 1200 mm
  rack is a third wider than its 600 mm neighbours and two tiles deep. The
  grid reaches as far as the farthest footprint.
- **One rack per tile counts every tile a footprint covers.** A rack whose
  footprint reaches a tile a rack listed before it already covers is
  reported once, naming both racks and the tile, and is drawn beside the
  grid; the first listed keeps its tiles.
- **The front view is unchanged:** a rack still stands on its own tile, as
  wide as any rack, and the other tiles its footprint covers stay empty
  there. The one thing a footprint changes from the front is that a rack
  whose footprint overlaps another's is drawn beside the grid, in both views.
- A rack with no `footprint=` covers one tile, so every file that loaded
  before draws exactly as it did. A value that cannot be read or is out of
  range (a tile outside 100 mm to 3 m, a footprint outside 1 to 50 tiles a
  side, under 100 mm, or running past the last tile) is reported on its line
  and ignored. `footprint=` on anything but a rack, `tile=` on a room without
  `layout=tiles`, and a length in `tile=` on a line inside a tile room are
  reported too; anywhere else `tile=` stays the note it always was
  (`tile=R154` on a rack included). Neither inherits, a `#~detail` line may
  not set either, and `dccompact` keeps both on their lines.
- The editor completes both, with the usual values, and the Syntax panel's
  Floor tiles section shows them. `examples/tiles.dc` has `tile=600mm` and
  two spine racks a tile wide and two deep.

## 1.68.0 — 2026-12-02

A tile room drawn from above: the plan view (DV-021).

- **Plan view**, a button in the top bar, the **P** key, or `?view=plan` in
  the address: every `layout=tiles` room is drawn from above, as a floor
  plan. The tiles are square and touch, each rack is the square of the tile
  it stands on, and empty tiles and empty rows of tiles are gaps a tile big,
  so a hall is as deep on the page as it is wide on the floor. The row
  letters and tile numbers still run from the `tile_start=` corner, and the
  floor's tiles are outlined under the racks.
- **A rack from above is one block**, as a closed rack is: its name and the
  readings of everything in it. Cables, flows, findings and taken-out marks
  land on its square, and so do the selection and the picks.
- **Rows keep their frames** around their racks, with their names in the
  aisle above; a closed row still covers its racks' tiles, and what has no
  tile is still drawn beside the grid, its racks as squares too.
- **Elevations stay where they were.** The same button (it reads **Front
  view** while the plan is shown) or P again goes back to the front view,
  keeping the same place on the screen: the selection where it is in view,
  otherwise what was under the middle of the canvas. A **double-click on a
  rack** in the plan goes to the front view fitted to that rack, its devices
  in their slots.
- A layout with no `layout=tiles` room has the button turned off, saying
  why, and every room without `layout=tiles` is drawn as before. No `.dc`
  syntax changes, so every file loads as it did.
- Fixed while there: an element selected or picked inside a closed
  container was outlined where it last stood before the container closed,
  over whatever is there now. It is outlined on the container, and `f`
  fits the container; one hidden by the filter is not outlined at all.

## 1.67.0 — 2026-12-01

A rack's floor tile as one value, `grid=` (DV-020).

- **`grid=R154` is `tile_row=R tile_col=154`.** The viewer splits it: the
  letters at the front are the row of tiles, the number after them the tile
  along the row. Repeated letters (`grid=AA12`), any case, and a `-` or `_`
  between the two (`grid=R-154`) all read. Everything else about floor tiles
  is the same: it places a rack in a `layout=tiles` room, one rack per tile,
  and a rack that cannot be placed is drawn beside the grid and reported.
- **With `tile_row=` or `tile_col=` on the same line**, those win; where
  they name a different tile than `grid=`, it is reported once.
- A `grid=` that is not letters and then a number, or is out of range, is
  reported on its line; on a line that is not a rack in a tile room it is
  reported as the tile values are, and outside a tile room it is a note in
  the inspector. It does not inherit, a `#~detail` line may not set it,
  `dccompact` keeps it on its line, and the editor completes it and the
  Syntax panel shows it.
- Follows 1.66.0 (DV-019), which reached `main` first; the two were built
  side by side from 1.65.0 and merged together here.
## 1.66.0 — 2026-12-01

`spread=yes`: an element as wide as its parent, its contents evenly spaced
(DV-019).

- **`spread=yes` on any line** makes that element, and everything beneath it,
  spread. `spread=no` turns it off for an element and everything beneath it,
  and a `spread=yes` further down turns it on again. It is the one layout key
  that inherits.
- **As wide as its parent:** an element that spreads, alone on its line of
  its parent's children and narrower than the room inside its parent, is
  drawn as wide as that room. Rows of six and three racks in one room come
  out the same width.
- **Its contents evenly spaced:** each line of children of an element that
  spreads runs across its whole width, the first at its left edge, the last
  at its right, with the same gap between each pair: the three racks run
  from one end of the row to the other, and a network layer stacked over its
  racks (`row … cols=1`) widens to their width with its spines spaced along
  it.
- **Only widths move.** Heights, lines and order stay as they are. A rack
  and what is in it, a device, `w=` included, a closed container and a
  `layout=tiles` room keep their size and placement. In a grid with a named
  cell the columns stay lined up, the spare width shared between them.
- **A file without `spread=yes` lays out exactly as before**, and no slower.
  A value other than yes or no is reported once on its line and read as no.
  A `#~detail` line may not set it, `dccompact` keeps it on its line, and the
  editor completes it and the Syntax panel shows it.

## 1.65.0 — 2026-12-01

A click on an element shows its line in Edit layout (DV-018).

- **With Edit layout open, a click on an element** — a row of the Structure
  tree or the element on the map, Ctrl/⌘/Shift-clicks included — selects the
  line that defines it, gives the editor the cursor and scrolls the editor to
  it. It still selects the element on the map and in the Inspector, and
  picks, double-click (fit) and Alt-click (close) work as before.
- **Its own line only**, not the lines indented under it. An element made by
  a range shares its line: any of `u01` to `u20` selects `node u[01..20]`,
  and changing that line changes all of them. A plan built from the data is
  ordinary text in the editor and works the same way.
- **A closed editor stays closed**: a click does not open it.
- **The next key typed replaces the selected line**, the viewer's own keys
  (`f`, `0`, `+`, `-`, `/`, Space) included, since the editor has the cursor.
  Escape gives the keys back to the floor plan; Ctrl+Z puts the line back.
- **A click within the editor's re-parse delay** parses what was typed first,
  so the line it selects is counted in the text on screen, and the element
  stays selected.
- **A layout dropped or built while the editor has the cursor now shows in
  the editor.** It used to keep the old text there whenever it had the
  cursor, and the next key typed would bring that old layout back; it now
  keeps its text only while an edit is waiting to be parsed.
- **Tests:** the release-notes check in `tests/run.mjs` now counts from a
  release ten versions back rather than from 1.0.1. Every section since
  1.0.1 no longer fits under the 120,000 characters the notes are kept to,
  so the oldest are left out, as the capped check beside it expects; this
  section was the first to cross.

## 1.64.0 — 2026-12-01

An element placed at a numbered cell of its parent's grid (DV-017).

- **`cell=` on an element's line** stands it at that cell of its parent's
  grid, counted from 1 at the top left, left to right along the first line
  and then on down. Its siblings that name no cell fill the free cells in
  file order, skipping the taken ones. In a `dc` with `cols=3` holding rooms
  1 to 5, `room 1 cell=3` gives rooms 2, 3, 1 on the first line and 4, 5 on
  the second; `cell=6` gives rooms 2, 3, 4, then room 5, an empty cell and
  room 1.
- **At any level**, always in the element's own parent's grid, and never
  inherited: a room's cell places the room and nothing in it.
- **A parent with no `cols=`** counts in the columns it has: one in a room,
  one line in a plain row or with `dir=x`, one column with `dir=y`, and
  about the square root of how many children are shown anywhere else.
- **A container where any child names a cell is drawn as a true grid**:
  each column as wide as its widest child, each line as tall as its
  tallest, so the columns line up and an empty cell is a gap as big as its
  column. A column or line with nothing in it is as big as the biggest
  child. `align=` moves such a grid as one block. A container where no child
  names a cell draws exactly as before: every example lays out to the same
  boxes as in 1.63.0.
- **A cell past the last child grows the grid**, the cells between left
  empty; in one line, it lengthens the line.
- **A hidden element's cell stays empty**, so nothing moves when the filter
  hides it; siblings that name no cell close up as before. A collapsed child
  keeps its cell.
- **The most precise placement wins.** A floor tile beats a cell: in a
  `layout=tiles` room the tiles place every rack, and a cell there is
  neither used nor reported. In a rack, U slots place everything, so a cell
  there is reported and ignored, as is one on the top line of the file.
- **Warnings, one a line:** a value that is not a whole number or is
  outside 1 to 100000, and two siblings naming one cell (the first listed
  keeps it, the second fills the next free cell). A range line giving every
  element the same cell is reported once, suggesting `cell={i}`.
- **It says where, so it stays on the line:** a `#~detail` line may not set
  it, and `dccompact` keeps it on the element's own line.
- The editor completes `cell=` and the Syntax panel's Layout section shows
  it. `examples/cells.dc` is the example above, cabled, with a rack placed
  the same way in a row.
- Files stay compatible: an older viewer reads `cell=` as an ordinary
  attribute and draws in file order.

## 1.63.0 — 2026-11-30

Racks drawn at their floor tiles (DV-016), numbered after 1.61.0 (DV-014)
and 1.62.0 (DV-015).

- **`layout=tiles` on a room line** stands each rack in that room at its
  floor tile, read from two values on the rack's own line: `tile_row=` (the
  letters down the side of the hall) and `tile_col=` (the tile number along
  the top) -- `rack AI_HC_42_R154_73 u=48 tile_row=R tile_col=154`. Where
  the rack is listed in the file makes no difference. Nothing is read out of
  a rack's name.
- **Rows are letters, repeated past Z:** A to Z, then AA, BB ... ZZ, then
  AAA ... (rows 1 to 26, 27 to 52, 53 to 78). No letter is skipped in the
  count: a letter no rack names, I and O included, is an empty row.
- **Empty tiles are gaps**, one rack wide, and an empty row of tiles is a
  gap as tall as a line of racks. The room is as big as its outermost racks:
  its lowest and highest `tile_row` and `tile_col`.
- **`tile_start=` names the corner where tile A1 is**: `top-left` (the
  default), `top-right`, `bottom-left` or `bottom-right`. The room shows its
  row letters down its side and its tile numbers along its top, so the
  direction can be read off the drawing.
- **Rows may stay in a tile room**, as a level above the racks. The tiles
  say where every rack stands, and each row is drawn as the smallest box
  around its racks: it is still picked, searched and closed, and keeps its
  path, `{row}`, `scope=row` rules and inherited values. A closed row covers
  its racks' tiles, so nothing else moves; so does a rack the filter hides.
  Rows are drawn first and the racks over them, so where rows interleave no
  rack is painted over.
- **Problems are warnings, one per line:** a tile value that cannot be read
  or is out of range, two racks on one tile (the first listed keeps it), a
  rack in a tile room with no values, tile values on a line that is not a
  rack, a `tile_start=` that is not a corner or has no `layout=tiles`, and
  `layout=` with any value but `tiles`, or on a line that is not a room.
  A rack that cannot stand on a tile is drawn beside the grid.
- **A tile stays on its rack's own line**: a `#~detail` line (1.62.0) may
  not set `tile_row=`, `tile_col=`, `layout=` or `tile_start=`, since they
  say where, as `u=` and `at=` do; `dccompact` keeps them on their lines and
  says when a tile is what kept two rack lines apart.
- **A file without `layout=tiles` draws exactly as before**, tile values or
  not, and an older viewer ignores the keys and draws the racks in file
  order. `layout=`, `tile_start=`, `tile_row=` and `tile_col=` are not
  inherited, and `layout=` was not read before, so a file that used it as a
  note of its own now gets a warning.
- The editor completes the four keys and their values, the Syntax panel has
  a Floor tiles section, the README documents it, and
  `examples/tiles.dc` is a small hall on tiles in the owner's naming.
- Tests: positions by number (gaps between tiles and rows, skipped letters,
  AA after Z), the four corners, the room's size, rows (nested and
  interleaved), closing a row or the room, filtering, each warning once,
  picking and the drawing order, the letters and numbers drawn, cables
  leaving each moved rack, `dccompact`, `#~detail` lines and `dcfabric links`
  on a tile hall,
  2,000 racks on a 26 by 160 hall laid out in about twice the time of plain
  rows (milliseconds), and in the browser: clicking a rack at its tile, an
  empty tile, an empty row, a cable at a moved rack, and closing and opening
  a row and the room.
## 1.62.0 — 2026-11-30

The details part: what is unique to one element or one cable, kept apart
from a `.dc`'s main lines, so they fold into ranges and rules (DV-015).

- **`#~detail PATH key=value +tag`** gives one element, by its path, values
  of its own; **`#~cable NET PATH PATH key=value`** gives one cable, by its
  net and its two ends, a line for each cable (the first line to the first
  cable of a `count=2` pair). Both are applied as the file is read, exactly
  as if written on the element's own line, so search, filters, link rules,
  results files and the inspector all see them. They start `#~`, so every
  reader before this one skips them as comments: no file that does not use
  them changes meaning, and an older viewer draws a file that does the same,
  without its details.
- **Mistakes are said on their own line**, never guessed at: details for a
  path no element has (naming one that differs only in case), a path given
  details twice, a value its own line sets too (the line's is kept), a
  setting that places or makes the element (`u=`, `at=`, `id=`, `model=` and
  the like) or that makes a cable (a rule's options), a cable detail for two
  ends no cable of that net joins, and more cable details than cables.
- **Ranges in link selectors**: `id=u[01..20]`, `path=hall/a/r[01..04]/u[01..20]`,
  `R[1..4,7..10]`, `[web|db]` each pick exactly what the same range makes as
  ids, padding and all; commas and bars inside the brackets belong to the
  range. A selector that held brackets before still matches what it did.
- **`dccompact` moves what keeps lines apart into the details part.** A
  value only some neighbouring lines have, and that the viewer does not read
  (a `serial=`, a `mac=`, a `+asset1234` tag), moves to a `#~detail` line at
  the end of the file where that lets the lines merge; `name=`, `role=`,
  every setting the viewer reads, `+switch`, and anything a link rule or a
  model line names stay where they are. A folded link line's comment
  becomes a `#~cable` line per cable (`ports="Ethernet49 <-> Ethernet1"`),
  rather than a comment above the rule. The check compares every element's
  values and every cable's details, so nothing is lost. `--no-details` keeps
  everything on its line, as 1.60.0 did.
- **`dccompact` folds links with ranges** where a glob would take too many
  ends and a list would be too long: servers 1-12 to one leaf and 13-20 to
  another fold into two rules, `id=u[01..12]` and `id=u[13..20]`.
- **The report says why lines stayed apart**: the value they differ in, and
  why it stays (`name= (web, db), which results files find elements by`).
  It counts the details lines apart from the rest.
- **Hovering a cable shows its ports**, each at its end (`u05 eth0 ↔ leaf1
  Ethernet5`), and anything else its `#~cable` line gives. The inspector
  marks the values an element's details line gave (in italics, with the line
  on hover). The editor completes `#~detail` and `#~cable` lines, and the
  Syntax panel has a Details section and ranges in selectors.
- **Merged after DV-014 (1.61.0)**, which looks up a link's ends in an index
  rather than testing every element. The index steps aside for a range
  (`id=u[01..20]`), which is tested against every element once per selector
  as a wildcard is, and splits a selector on `,` and `|` only outside
  brackets, as the selector itself now does; the tests compare the two on
  ranges too. 1.61.0 went to DV-014, which merged first, so this is 1.62.0.

## 1.61.0 — 2026-11-30

A floor plan wired one `link` line per cable opens in a second or two, not
minutes (DV-014).

- **The bug:** each `link` line tested its two selectors against every
  element on the floor, so the time grew with lines times elements. Only a
  line whose two ends were each an exact `path=` was looked up instead (the
  form `dcfabric links` writes). A 2.5 MB file of 46,000 lines on a floor of
  12,611 devices, its ends written any other way — a bare path or name,
  `name=`, `id=`, `path=` with another term after a comma — took 109 s to
  parse: roughly 3 ms a line.
- **Now every end that names something exactly is looked up**, from an index
  built once per load: `path=`, `id=`, `name=`, `kind=` and any `key=value`
  with no wildcard, a bare token with no wildcard (its id, name or path, or
  the id of an ancestor, as before), the narrowest of several terms joined by
  `,`, and `|` alternatives that each look up. The 2.5 MB file parses in
  1.2 s and is on screen in 1.7 s.
- **An end that cannot be looked up** — a wildcard, a tag, a `!` — is tested
  against every element once for each different way it is written, rather
  than once per line, and a wildcard's expression is built once per selector
  rather than once per element tested, which made it ten times slower than it
  needed to be. A wildcard on every line of a 2.3 MB file now takes about 7 s
  (nine minutes before, by its first thousand lines).
- **A load still slow for that reason says so.** When wiring the cables
  takes two seconds or more, mostly in testing ends against every element,
  the load report says how long it took, how many ends it tested, and that
  `path=`, `name=`, `id=` or a bare name with no wildcard are looked up. The
  page cannot say anything while it is busy, so it says it afterwards.
- **What a rule wires is unchanged.** The index only narrows which elements
  a rule's compiled selector is run on, and may hand it more than it picks,
  never fewer: the same cables in the same order, the same warnings. The
  tests compare every example, a floor built to trip a lookup (names that
  differ only in case, a repeated rack, inherited attributes, Greek and
  German names, a Kelvin sign and a dotted capital I) and every selector
  form against testing every element, which `parseLayout(text, { scan: true })`
  still does for them.
- Tests: `tests/wired.mjs` generates a floor wired one line per cable, of any
  size and in seven forms; `tests/run.mjs` times the owner's size (ceiling
  15 s) and 500 wildcard lines (ceiling 5 s), counts the ends tested against
  every element, and checks the report's note; `tests/browser.mjs` opens the
  2.5 MB file through the file picker (ceiling 20 s), ticks its net and
  zooms, and opens a slow one and reads the note. Two deliberate breaks of
  the index (forgetting ancestors, dropping `|` alternatives) each fail the
  suite.

## 1.60.0 — 2026-11-24

Each cable its own speed in `dcfabric` (DV-012, for arista_tools AT-009).

- **A speed column in the neighbour table.** A column after the fourth
  whose heading names Gb/s (`gbps`, `speed_gbps`, `Speed (Gb/s)`) gives
  each cable its speed: `dcfabric layout` and `dcfabric links` put it on
  the cable's own `link` rule as `gbps=`, and a pair of switches joined at
  two speeds gets a rule for each. So "how full" colours a mix of 10, 100
  and 400 Gb/s cables each against its own capacity, with no `--gbps`.
  arista-tools writes this column from each port's speed in CloudVision.
- **Two ends at two speeds**: the cable gets the lower one, and stderr names
  it with both speeds and their lines. A blank cell is no speed; a cell
  that is not a number from 0.001 to 1000000 is not used, and its lines are
  named.
- **`--gbps` covers only the cables with no speed of their own**: on the net
  in `layout`, on the rule or the net in `links`, as before. Stderr names
  the cables left with none, and the summary line says how many have one.
- **Nothing changes without the heading.** Columns after the fourth are
  still ignored unless one is headed as a speed, so a table with something
  else there, or with no header row, writes what 1.59.0 wrote, byte for
  byte. No change to the `.dc` format or the viewer: a `link` rule's
  `gbps=` already overrode its net's, and `links`' read-back check already
  took a speed per group of cables.
- Tests: speeds as the viewer reads them, mixed speeds between one pair,
  ends that disagree, bad and blank cells, `--gbps` alongside, other
  headings and no header, `links` onto a `.dc` with and without its own net,
  and two mutations (the speed left off the rule; the higher end taken)
  that each make a check fail.

## 1.59.0 — 2026-11-24

Each cable coloured by its own value, in its card's colours, z-score
included (DV-011, for arista_tools AT-006).

- **The bug:** with no `gbps=` on the cables (or a metric that is not a bit
  rate), a cable drawn from a card was coloured by the load of the lane it
  ran along, against the busiest lane. One cable is a small share of that,
  so nearly every cable came out the same purple-magenta, from rgb(142,21,156)
  to rgb(187,54,135) — what the owner saw with `link_gbps` from
  `arista-tools metrics` drawn on a floor plan with no `gbps=`. And none of
  the card's colour settings reached the cables: z-score changed the
  switches, never the cables.
- **Now each cable is its own value, the busier way, on the card's palette**
  from the lowest cable to the highest — the key prints the two ends. A
  quiet cable is as quiet beside nine busy ones as alone. Where several are
  drawn as one (a lane, a ToR's stub) the piece takes its highest cable.
  `higher=bad` stays green to red on the cables, and `higher=good` turns it
  round. Widths are unchanged: what a piece carries against the busiest.
- **Colour by z-score** on the card colours each cable by how far it sits
  from the mean of the cables, in their own standard deviations (not the
  card's, which are its switches'), across the card's ±σ or the panel's
  shared z scale. A piece of several cables takes the one furthest from the
  mean either way; a counter that read zero is a value, coloured, at the
  narrowest width; cables past the ends clamp, and the key counts them.
  **values as z-score** prints each cable's σ on it, and the hover says it.
- **With `gbps=`**, how full stays the default, with the magenta past full;
  the card's z-score, turned on, wins.
- Changing the card's palette, its z-score setting or σ range, or the shared
  z scale redraws the cables at once: the cable view is keyed on them.
- **The Cable load key** shows the scale the cables are drawn with — the
  palette between the lowest and highest cable, or ±σ — and says in plain
  words what the colour means.
- **Unchanged:** the comparison (measured − model), the what-if's change,
  averages and the explanation draw exactly as before; checked piece by
  piece against 1.58.0 on the same inputs. The load generator or a test flow
  on its own, with no card, is drawn on the viridis palette.
- Tests: the colours in order along the palette for a bit rate and for
  `pps`, a cable's colour alone and in a shared lane, the z-score ends,
  clamping, the shared scale and a flat population, σ on the cables, how full
  with `gbps=` and z-score over it, the renderer laying cables out again for
  a new view; and four mutations of the fix (the lane's summed load as the
  colour again, the card's z-score ignored, a fan taking the highest by
  z-score, a zero drawn idle), each failing the checks. In the browser: the
  key following the card's palette, z-score, shared scale and σ range.

## 1.58.0 — 2026-11-16

The cables a neighbour table lists, added to a floor plan you already have
(DV-010).

- **`dcfabric links NEIGHBORS.TSV FLOOR.DC`** reads the same neighbour table
  as `layout` (host, port, neighbor, port) and a `.dc` you already have — its
  rooms, rows and racks — and writes that `.dc` with the table's cables
  between its devices added, and everything else as it was. `layout` drew
  only the switches, in rows of its own; this draws their cables where the
  switches actually stand. `examples/fabric-links/` is a hall wired this way.
- **Names are found the way the viewer finds a results file's target** —
  full path, a unique tail of one, or `name=`, whatever the case — using the
  viewer's own parser, run with Node (`js/dclinks.mjs`): there is no second
  `.dc` parser in Python. A name that is several elements, a container, or
  one device another name is too, is said and not wired.
- **One cable per port pair**, read exactly as `layout` reads the table,
  with each pair's ports in a comment beside its rule, first device's port
  first. Every rule selects its two devices by `path=`, so a rack that
  shares a switch's name is never wired as the rack.
- **Rows with an end the `.dc` does not have** (an upstream router, a server
  it does not show) are not drawn, and are counted with the missing names.
  **A pair the `.dc` already joins on the net** is left as it is and said,
  with both counts; `--add-wired` adds the table's cables beside it.
- **The `.dc`'s own net is used, never declared twice.** `--gbps` goes on
  the net it adds, or on each rule when the net is the `.dc`'s.
- **The cables go in one marked block at the end**, which a second run on the
  same net replaces: running it twice writes the same file. The text above it
  is the `.dc` byte for byte.
- **Checked before anything is written**: read back with the viewer's parser,
  the result has every element, box, net and device model of the input, every
  cable it had, and exactly the cables added, with no new warning but a
  device whose new cables overflow its `ports=`, which is said. Without Node,
  `links` says so and writes nothing; `layout` and `counters` need no Node,
  and `counters` with the same table lands every sample on the wired `.dc`.
- **The viewer loads a rule of two exact `path=` selectors by index** rather
  than testing every element, which is what wires the same cables with no
  file changing: 100,000 rows against the quarter-million-element
  `examples/mega.dc` take about 20 seconds to wire, where testing every
  element for each of its 50,000 rules took minutes, in the tool and in the
  viewer alike.
- Ports still live only in a comment, so the parallel cables between two
  devices still share their pair's load evenly in the viewer (README,
  "What it cannot show yet").

## 1.57.0 — 2026-11-10

A layout written shorter, checked to draw the same (DV-009).

- **`dccompact`** — and **Compact** in the layout editor — rewrites a `.dc`
  file where a range would do: neighbouring lines that differ only in their
  ids become one ranged line, in every shape a range takes (`u[01..40]`,
  `[1..39x2]`, `[A..H]`, `R[1..4,7..10]`, `[web|db|cache]`); racks or rows
  that hold the same become one, with what they hold written once; values
  that only repeat the ids around them become placeholders
  (`name={room}{rack}{id}`); and `link` lines that each join one pair become
  a few rules (`link data kind=node,id=leaf* kind=node,id=spine* count=2`,
  with `mode=` and `scope=` where they make exactly those cables). Build
  from data's 18 rack and node lines for `examples/live/room-wr01.tsv` are
  two; `examples/small.dc` written out a line per element and per cable
  (4,992 lines) comes back as 28.
- **Every result is checked** with the viewer's own parser: the same
  elements in the same order with the same paths, names, attributes, tags
  and rack slots; the same nets, cables, device models, title, warnings and
  floor-plan boxes. A rewrite that does not come back the same is undone,
  line for line, and the report says which and why. Lines whose meaning
  depends on which line they are (`{i}`, `{n}`, `{seq}` below them, no id)
  are left as written, and only neighbouring lines merge, never across a
  comment.
- **Selectors are tried, not guessed**: a bare `leaf*` also takes the tier
  called leaf and the dc named "Leaf-spine example", so it is never
  written; every selector is tried against the whole floor in its rule
  before it is kept.
- A merged line's own comment is kept above it with the id it was on
  (`--drop-comments` leaves it out). Compacting a compacted file changes
  nothing.
- `dccompact` is Node, since the viewer's parser is what "the same" means:
  `tools/dccompact` from a clone, and `dccompact` installed with pip runs the
  viewer's own copy with the `node` on `PATH`. `--help`, `--version`, stdin
  to stdout, `-o`, `-q`; exit 1 for a file that cannot be read or holds no
  floor plan, 2 for a usage error.
- A compacted layout is a different file, so a run made on the long one says
  it was made on another layout; its paths are the same, so its readings
  land where they did.

## 1.56.0 — 2026-11-10

A fabric from an LLDP neighbour table, and its per-port rates on the cables
(binnacle BN-003).

- **`dcfabric layout`** turns a neighbour table — `host  port  neighbor
  port`, tab-separated, one row per cabled port — into a `.dc` of the
  fabric: every host and neighbour a `+switch` node, every connected port
  pair one cable, and a cable both ends list one cable, not two. N port
  pairs between two switches are one `link` rule with `count=N`, its ports
  named in a comment. The switches stand in rows by kind of name (`leaf*`,
  `spine*`), the most numerous at the bottom; `--tier` sets the rows
  instead, `--server` marks names that are servers, `--gbps` gives the
  cables their capacity.
- **Rows that contradict each other are reported by line**, and the cables
  they disagree about are not drawn — one port against two neighbours, or
  two ends naming different ports — unless one of them is listed by both
  of its ends, which is then the cable. A name the `.dc` grammar would read
  as something else (`leaf[1]`, `a,b`, `sw 1`, `tor*`) is refused, and so
  are two spellings of one name, since the viewer matches names whatever
  their case.
- **`dcfabric counters`** turns per-port rates — timestamp, switch, port,
  uplink, downlink — into the viewer's switch counters on those cables:
  what a port sent as `link=<neighbour>`, what it received as `dir=in`, and
  each reading's ports towards one neighbour added up first, so two uplinks
  of 10 and 30 Gb/s put 40 on their pair of cables rather than the 20 their
  average would. A blank, non-numeric or negative rate is not measured,
  never zero; a time at which only some of the ports towards a neighbour
  were measured writes no sum rather than a short one; a port the table does
  not have is counted and named, never drawn.
- `examples/fabric/` is a small leaf-spine fabric made this way, and the
  suite checks the files there are exactly what the tool writes, that the
  viewer loads them with no warning, and that every rate in the input is in
  exactly one sample. Three mutations of the tool (a sample per port, no
  dedupe of a cable listed twice, a bracketed name let through) each fail a
  check.
- Still to come: a cable in a `.dc` has no port, so the viewer shares a
  pair's total between parallel cables by capacity, and one hot member of a
  bundle does not show on its own.

## 1.55.2 — 2026-11-10

Docs only; the viewer, the tools and the package do not change (DV-008).

- **`docs/feature-survey.md`: what comparable tools do, and what this viewer
  should add.** 26 tools (open-source and commercial DCIM, network maps and
  weathermaps, flow analytics, network modelling, a thermal twin) set beside
  this one in a feature matrix, each claim quoted from the tool's own pages,
  with where this viewer is ahead, level or behind. It ends with ten
  recommended features, ranked, each sized and with the version bump it would
  take, the ones found but not ranked, and the ones not recommended and why.
  The README's repository layout lists it.

## 1.55.1 — 2026-11-10

CI and docs only; the viewer, the tools and the package do not change
(shared_tools BN-002).

- **The version job also checks a push to `main`.** It compared a pull
  request's version with its base branch's and did nothing on a push, so two
  pull requests that each took the same number passed their own checks and
  merged one after the other with it. On a push to `main` it now fails unless
  the version is greater than what `main` had before the push, read the same
  way from `js/version.js`. `CLAUDE.md`, `docs/releasing.md` and README say
  so, and the ticket snippet in `CLAUDE.md` is the current one.
- **The package and browser jobs run on `ubuntu-24.04`**: `ubuntu-latest`
  became 26.04 in November 2026, where setup-python has no Python 3.9, so the
  package job failed before it built anything, and the pinned Playwright
  1.56.1 cannot install Chromium, so the browser job failed the same way.

## 1.55.0 — 2026-11-06

A table of host-to-peer readings, any metric of it, on the cables (DV-007).

- **A table may name each row's peer in a column of its own.** A header
  whose third heading is `peer` (or `dst`, `dest`, `destination`, `remote`,
  `to`) makes that column each row's far end, as `host -> peer` in the host
  column does, and the metrics start at the fourth: `timestamp  host  peer
  uplink/s  downlink/s ...` is a flow per row and metric. A blank peer cell
  is a reading of the host alone; a table with no header reads its third
  column as a metric, as before. Where a row names a peer both ways and they
  differ, the peer column is read and the load report says so.
- **A flow metric can say it ran the other way.** `dir=in` on its `!test`
  line, or a name that says received (`downlink`, `download`, `rx`, `recv`,
  `received`, `inbound`, `ingress`, `incoming`), runs a reading from the
  peer to the host: what the host took in, which the peer sent. `dir=out`
  overrules the name. Bare `in` and `out` are not read, so `iperf_mbps_in`
  loads as it did. The inspector marks such a metric's peers `←`.
- **Any flow metric loads the cables, whatever its unit.** One that does not
  add up along a path -- a percentage, a latency -- used to be greyed out;
  it is now **averaged**: each cable shows the mean of the flows across it,
  each way, every flow counted by the share of it that crosses. Colour is
  the average against the lowest and highest anywhere, width how many flows
  cross. Nothing is set against `gbps=` or shared out, no switch gauge
  fills, and the panel, its key, the tooltips and the inspector speak of
  averages; the load generator and a test flow are not drawn on top of one,
  and the panel says why. The card's new **on a cable: add up / average
  the flows** choice, and `cable=sum|mean` on the `!test` line, overrule
  the unit.
- **values on the cables**, in the Cable load panel, prints one figure on
  each cable -- what it carries the busier way, an average the higher way,
  or the signed change when comparing -- where it fits along the cable at
  the zoom, the biggest first and none on top of another. The status line
  counts them. Off by default.
- **A load that is not in bits is coloured against the busiest cable on a
  layout with `gbps=` too.** It drew grey there -- the colour for a cable
  with no capacity -- although the key already said otherwise.
- `examples/dual-plane-peers.tsv`: the new table shape over
  `examples/dual-plane.dc`, with an uplink and a downlink both ends report
  (they land on the cables identically) and a round trip with one slow pair.

## 1.54.9 — 2026-11-06

Tests, CI and docs only; the viewer, the tools and the package do not change
(DV-006).

- **`tests/run.mjs` parses every `js/*.js` as an ES module, `app.js`
  included**, and a syntax error fails it with the file, the line and Node's
  message. `app.js` is the one module the suite's imports never reach, so in
  DV-005 a dropped `/**` there passed this suite and stopped the page from
  loading. The check feeds each file to `node --input-type=module --check` on
  stdin, because plain `node --check js/app.js` exits 0 on that broken file
  (with no `package.json`, Node 22's module-type guess swallows the error).
  Before the files are checked, the checker has to reject a module that does
  not parse and one that only a module forbids, so a Node that turned lenient
  fails the suite instead of passing everything.
- **`tests/browser.mjs` loads the page once before any test and stops at once
  if it does not come up**: if `app.js` did not run to its end, or anything
  was thrown on the way, it prints the page's error with the file and line
  and exits 1. With the same dropped `/**`, that takes 2 seconds and names
  `js/app.js:505:8`. The suite used to run every test into a 30-second
  timeout: 25 minutes and 195 failures, with the SyntaxError, and no file or
  line, only in the list at the end.
  The location comes from Chromium over the DevTools protocol, because
  Playwright's `pageerror` carries only the message.
- **Anything the page throws during a test is printed when it is thrown**,
  with where, as well as in the list of failures at the end.
- **Every job in `.github/workflows/tests.yml` has a `timeout-minutes`**,
  instead of GitHub's default of six hours: 10 for the module, package and
  version jobs, and 30 for the browser job, whose test step has 15 of its
  own. The job's ceiling is the looser one because its Playwright install
  varies: 19 seconds on 1.54.8's run, over 10 minutes on this one's first,
  on a slow package mirror. `tests/run.mjs` fails if a job is added without
  one.
- The README's Tests section no longer quotes assertion counts (it said 1,003
  and 109, against 2,219 and 407 now), and says what each suite checks.

## 1.54.8 — 2026-11-04

- **The sentences a comparison reports move from `js/app.js` into
  `js/loadgen.js`, beside the comparison itself, and `tests/run.mjs` checks
  their exact text** (DV-005). That is `compareSummary` and
  `roundTripSummary`: the share of the model measured, the flow and host
  tallies, the agent-ceiling lines, a round trip's MTU line, and the
  `latency=` figure the viewer suggests writing back into the model, now
  pinned to the digit (the browser suite accepted any number there).
- **`uniqueLabels`, which numbers two files of one batch that share a name,
  moves into `js/keep.js`** and is tested for no clash, one, and three of one
  label.
- `formatPps` and `formatTime` move from `js/ui.js` to `js/traffic.js`, beside
  `formatGbps`, so `loadgen.js` reaches them without the page's code; `ui.js`
  re-exports them, so nothing that imports them from there changes.
- A doc comment in `app.js` that an earlier edit had mangled
  (`The comparison now:/**`) is whole again. No behaviour changes.

## 1.54.7 — 2026-11-04

- **`tests/run.mjs` now tests `js/ui.js`'s formatters and tooltip builders
  directly** (DV-003). `formatLoad`, `formatPps`, `formatBytes` and
  `formatTime` are pinned at each unit boundary (just below and at 1e3, 1e6
  and 1e9; ns, µs and ms), with zero and negative values; `switchColor`,
  `switchTip`, `hostTip` and `cableTip` are checked line for line against
  small hand-built fabrics. Until now these were reached only through what
  `tests/browser.mjs` happened to render, and a Gpps value labelled "Mpps"
  passed both suites. Tests only: no behaviour changes.

## 1.54.6 — 2026-11-04

- **The load generator's logic that needs no page moves out of `js/app.js`
  into `js/loadgen.js`, where `tests/run.mjs` tests it directly** (DV-002).
  That is its areas (each area's hosts and why two cannot share one, each
  area's target, several areas' runs as one), the run files built for a
  load (an area's ports `AREA_PORT_STEP` past the one before on shared hosts,
  the summary and `#~run` setup each file carries, the model's pairs), and a
  run measured against the model, round trips included. `app.js` keeps the
  state and the wiring and calls the module with what each function reads.
  Until now these were reached only by `tests/browser.mjs`; 59 module tests
  now cover them, and breaking any one of the rules fails `run.mjs`.
- **`js/keep.js` holds three rules `run.mjs` used to test a copy of**: what a
  fetched file is called (`urlLabel`), how an overlay is forgotten
  (`forgetOverlay`, the × on a metric card), and when a net's tick is kept
  across a re-parse and dropped for another file. The three blocks that
  copied app.js's code now test these exports, so a change in the viewer's
  rule can no longer pass them.
- No behaviour changes: every run file (mx, iperf, netmesh), the load
  generator's panel and the comparison, generated in the browser for
  `examples/dual-plane.dc` and `examples/mega.dc` with one load, two areas
  apart, two refused and two sharing hosts, are byte-identical before and
  after.

## 1.54.5 — 2026-11-04

- **Step 3 of the ticket section of `CLAUDE.md` puts its command on one line**,
  in a code block of its own, as shared_tools' copy now does (ST-008, ST-010).
  The command used to wrap across two lines inside one code span, so pasting it
  into a shell ran two commands and failed. Nothing else in `CLAUDE.md`, and
  nothing in the viewer, the formats or the tools, changes.

## 1.54.4 — 2026-11-04

- **The ticket section of `CLAUDE.md` is updated to the current text from
  `MartinGallagher-code/shared_tools`.** Step 1 now says to pull an existing
  clone of `shared_tools` rather than only to clone it (a stale clone read an
  old `CLAUDE.md` and ran an old `ticket.py`), and step 3 names the
  `shared_tools` clone's script and passes `--request`. This is the repository's
  copy of that snippet, nothing else in `CLAUDE.md` changes (ST-004). It also
  reads Backlog → In Progress → Review → Done: Adversarial Test is now only on
  the owner's request (ST-005). Nothing in the viewer, the formats or the tools
  changes.

## 1.54.3 — 2026-11-03

- **Work on this repository now goes through the shared ticket board.**
  `CLAUDE.md` gains the "Every task is a ticket" section from
  `MartinGallagher-code/shared_tools`: every change is a ticket kept as a
  file there (this one is DV-001), moving Backlog → In Progress →
  Adversarial Test → Review → Done, with the kanban board linked. Nothing
  in the viewer, the formats or the tools changes.

## 1.54.2 — 2026-11-02

- **1.54.1 was not published: its release run failed, and this fixes why.**
  - **The wheel check expected an old `--version` line.** It still expected
    `dcviz (Datacenter Layout Viewer) X.Y.Z`. The tools have printed the
    GNU-style `dcviz X.Y.Z` since 2026-09-16 (`4b675ab`), and no release had
    run since to notice. The check now expects `dcviz X.Y.Z`, and
    `tests/run.mjs` holds it to what `dcviz --version` really prints.
  - **The run tagged before it checked.** The button's tag is now made last,
    after the wheel has been built, installed and used, so a failed run
    leaves no tag. The first step only checks that the tag is free.
  - **The notes count only real releases.** A version counts as released
    when it has a GitHub release (`gh release list`), not merely a tag. The
    `v1.54.1` tag the failed run left behind has no release, so these notes
    still run from 1.0.1. Delete that tag with
    `git push origin --delete v1.54.1`.
- Release tooling only, so a patch. 1.54.1's entry below says what that
  release would have carried; all of it is in this one.

## 1.54.1 — 2026-11-02

- **The release notes are everything since the last release.** Every pull
  request moves the version, and most numbers are never published on their
  own: PyPI is still on 1.0.1. Until now the GitHub release notes were the
  released version's own section and nothing else, so the next release
  would have described its last pull request and none of the 62 versions
  before it. `.github/release_notes.py` gathers
  every section newer than the last released tag, says how many there are
  and since which release, and leaves out the oldest, saying so, if the
  notes would pass GitHub's 125,000-character limit. `release.yml` calls it
  and fetches the tags it needs. Release tooling only, so a patch.
- `w=` and `cables=bus` examples in the README and the Syntax panel are a
  patch panel and an overhead busway.
- **1.53.1 and 1.54.0 are not in this release.** They were the MOS 6502
  drawn as a floor plan (`examples/mos6502.dc`) and `tools/mos6502-export`,
  which wrote Modeling_2026's 6502 experiments onto it. Both were taken out
  before release, and are kept whole in MartinGallagher-code/parking_lot,
  under `datacenter_visualization/mos6502/`, with the steps to put them
  back. Their numbers are spent.
- 1.52.0 to 1.54.1 share one pull request, so only 1.54.1 is published.

## 1.53.0 — 2026-10-31

- **`cables=bus`: an element met along its length.** Every cable left its
  device from the left or right edge into a lane, which is how cables run up
  a rack -- and how a busway or backplane drawn across what it serves
  (1.52.0's `w=`) had every cable gather at its far end. With `cables=bus`
  on an element, each cable arrives at its top or bottom edge, whichever
  faces the device at the other end, square to it and at the point nearest
  that device, so what stands under a bus drops straight onto it.
  The device end still leaves by its side and lane, fanned out as before;
  two buses join edge to edge where they overlap; hover finds these cables
  by the curves they are drawn with. `cables=sides` is the default and any
  other value is reported; not inherited; in the completions and the Syntax
  panel. `js/route.js` (`busRun`, `busCurve`), `js/parse.js`,
  `js/hints.js`.

## 1.52.0 — 2026-10-30

- **`w=`: an element's width, in U.** `u=` has been a height everywhere since
  1.x, and nothing set a width: a device outside a rack was always 64 wide,
  and a box could not be drawn to fill the room it stands for -- a patch
  panel as wide as the racks it serves, say, or a busway along a row.
  `w=` is the width on the same scale: a device exactly that wide, a
  container (rows included) at least that wide, what its children need
  always fitting. A rack and what is in it keep the rack's width; a
  collapsed container its compact size. Whole, 1 to 1000, not inherited; in
  the completions and the Syntax panel. `js/layout.js` (`widthOf`),
  `js/parse.js`, `js/hints.js`.

## 1.51.0 — 2026-10-29

- **Areas may share hosts.** With **areas may share hosts** ticked, a host
  can be in two areas and runs both loads -- two things running on some
  hosts at once -- and the model shares its CPU and NICs between them; the
  row counts the hosts shared. Off, as before, a host two areas take is
  refused (the refusal now says the box is there). A target need only be
  inside its own area.
  - **Ports of their own.** Areas sharing hosts each listen a hundred
    ports on from the one before -- mx 5300, 5400; netmesh 5310, 5410;
    iperf 5001, 5101 -- in their matrix, mesh and plan files; the notes
    list them to open, and the Host status preflight checks them all. mx's
    workers share a port by `SO_REUSEPORT`, so two mx runs on one port
    would take each other's packets.
  - **Stopping only their own.** mx and netmesh stopped an agent by its
    pid and then killed every agent on the host matching their name, the
    other area's included. Fixed in mx 1.11.2 and in binnacle's netmesh
    (after 0.8.0); the notes say which versions are needed.
    iperf-orchestrator already stops its servers by port.
  `js/app.js` (`areasShare`, `setAreasShare`), `js/runfiles.js`
  (`RUN_PORTS`, `AREA_PORT_STEP`, `portOffset`), `js/probe.js` (`ports`),
  `js/ui.js`.

## 1.50.0 — 2026-10-29

- **Load areas: several loads at once, on hosts of their own.** The Load
  generator's **area** tabs hold loads with settings of their own -- one
  pod all-to-all at 20 Gb/s while another takes an incast of 64-byte
  packets -- and **Run** runs them all, shared out together on the cables,
  the panel saying what each sends. **+ area** adds one, **Remove** takes it
  away, a name box names it, and a split's **An area each** makes an area of
  every group, its hosts the group's (`in:/…`, a rule, `plane=2`, or
  `path=[…]`).
  - **Safely**: no host is in two areas. Filters that share a host -- an
    area with none takes every host -- are refused, naming the areas and a
    host, and nothing runs until each has hosts of its own. A target (incast,
    outcast, hotspot) is the first pick inside its own area and no other.
  - **A run each, all at once**: each area's files, run ids, remote
    directories and reports are its own, by the tools' own options --
    mx `matrix-A.csv --remote-dir /var/tmp/mx-A --reports reports-A`,
    iperf-orchestrator `iperf_plan-A.conf` with `remote_dir=` and
    `--run-id dcviz-A`, netmesh `mesh-A.csv --remote-dir /var/tmp/netmesh-A
    --reports reports-A` -- and its own `expected-A.tsv` and run file,
    stamped `#~run area A`. The script checks every area, starts every run
    in the background, each to its own log, waits, then exports and
    collects each. The Host status pane probes every area's hosts.
  `js/app.js` (areas, `areaScope`, `generateArea`, `buildRun`),
  `js/runfiles.js` (`tagged`, `mergeAreas`, run phases), `js/traffic.js`
  (each split group's `rule`), `js/ui.js`, `css/app.css`.
- **iperf runs at once no longer share a remote directory.** A load at
  several rates is a plan a rate, run at the same time; iperf-orchestrator
  ends each run by removing its `--remote-dir` on every host, so a host in
  two of them could lose the files of the one still running. Each plan now
  says `remote_dir=/tmp/iperf_orchestrator-dcviz-N`.
- **netmesh's "under the load" line keeps mx's reports apart.** netmesh and
  mx both collect `reports/<host>.csv`, so the mx run under netmesh wrote
  into netmesh's reports; it now says `--reports reports-mx`.

## 1.49.0 — 2026-10-29

- **Split the hosts.** The Load generator splits its hosts into groups that
  share none: each rack (row, pod, …), each pick, each filter rule, into N
  blocks, groups of N, N interleaved (every group spans every rack), N at
  random (with **Reshuffle**), or by an attribute's values. Picks or rules
  that overlap are refused, saying which and where, never resolved by one
  of them winning; hosts in no group are counted and send nothing.
  - **Peers only within each group**: every group a load of its own, its
    hosts sending in the pattern (all, random, shift, ring) only to each
    other -- *within its own rack*, for any groups. A pattern with a target
    says it has no peers to keep inside.
  - **Save host lists**: `hosts-lists.tar`, a hosts file a group and one
    `hosts-grouped.txt` with `[group]` headers -- model_network's grouped
    `hosts.txt` -- taken-out hosts left out. No tool in the suite split a
    host list; binnacle's `muster` hands out a pool's hosts a batch at a
    time and takes these lists as they are.
  `js/traffic.js` (`splitHosts`, `splitFiles`, `HOST_SPLITS`, and
  `generateFlows`' `opts.groups`), `js/app.js`, `js/ui.js`, `css/app.css`.
- `tests/browser.mjs` runs only the tests whose names hold `BROWSER_ONLY`,
  when it is set.

## 1.48.0 — 2026-10-29

- **Cores per server, apart from connections a flow.** The Load generator's
  "processes a flow" was never processes: it is how many connections each
  flow between two hosts runs as, counted per pair, and it is now called
  **connections a flow**, as in the routing box. How many cores a server
  gives the run is a setting of its own:
  - **`cores=`** on a server (or its model line): each core carries one
    connection at its `stream=`, so it sends and receives at most cores ×
    `stream=` together, receiving at its `rxcost=` -- whichever of that and
    its `cpugbps=` is less, less `busy=`. A whole number, 1 to 100000; not
    inherited. In the completions and the Syntax panel.
  - **cores per server** in the Load generator: the most the run may use
    on each, capping `cores=` (blank: what `cores=` says, or no limit).
    Under it the generator says how many cores the busiest server needs
    for what it sends and takes in, and when servers have fewer, how many,
    with a **Use N** button. Hovering a server says when its cores are what
    its CPU comes to.
  - **Run files:** mx runs `--workers N`, one process a core -- the cores
    per server outright, or the load's estimate capped at the fewest
    `cores=` among the run's hosts, with the notes saying which. iperf and
    netmesh have no cores setting, so their notes say what the cores mean
    to them: the busiest host's connections against its cores (fewer
    leaves cores idle), and netmesh's single agent. The run stamp records
    `cores`.
  `js/traffic.js` (`hostLimits`, `contend`'s `opts.cores`, `CORE_LIMIT`),
  `js/parse.js`, `js/app.js` (`setCores`, `genProcesses`), `js/ui.js`,
  `js/runfiles.js` (`mxWorkers`, `hostConnections`), `js/hints.js`.
- Two debugging `console.log` lines left in `genProcesses` by 1.46.0 are
  gone.

## 1.47.0 — 2026-10-29

- **mx's run files size its worker processes to the load.** A pair's
  connections went in as `--streams`, but each host's work is done by mx
  `--workers` -- processes of about 200k packets a second of request and
  reply each -- which the files never set, so mx ran `auto`, one a core
  up to 8, and a full-frame load of tens of Gb/s outran it. The files now
  size them as `mx hints` does: twice the busiest host's requests a second
  (out, or in, which it answers) over 200k, plus one, and never fewer than
  the processes a flow. Past 8 the run line says `--workers N` -- the mx
  run under netmesh too -- and the notes say how many each host needs and
  the cores that takes. iperf (`-P` is threads in each iperf) and netmesh
  (a trickle of probes) need nothing more. `js/runfiles.js`.

## 1.46.0 — 2026-10-29

- **Processes a flow, in the load generator.** The same setting as Cable
  load's *connections a flow* -- iperf's `-P`, mx's `--streams`,
  netmesh's `flows=` -- always shown with the load. A server's `stream=`
  caps each one, so when it holds generated flows below what they were
  asked, the generator says how many, what one flow carries at the
  processes set, and how many would carry every flow in full, with a
  **Use N** button. `js/ui.js`, `js/app.js`.
- **Collapse all**, at the top of each side panel: every section of it
  folded to its title, and, once they all are, **Open all**. The label
  follows folds made by hand too. `js/fold.js`, `js/app.js`, `index.html`,
  `css/app.css`.
- **dcprobe probes 256 hosts at once by default**, up from 32 (`--jobs`
  as ever). Each is an ssh child holding a few open files, so dcprobe
  raises its own soft open-file limit to fit, as far as the hard limit
  allows; where it cannot, it probes as many at once as fit, says so, and
  still probes every host. A fleet smaller than that is never warned
  about. `python/dcviz/dcprobe.py`.

## 1.45.0 — 2026-10-28

- **A host scan carries the layout it was made against.** `dcprobe
  --model model.dc` (scan, watch and preflight) writes the layout, whole,
  into its results as the same `#~` lines a run file carries -- with its
  sha256 and how the scan was made, named by `hosts.txt`'s `# layout:`
  line -- so loading `host_status.tsv` brings back the floor plan its
  hosts were probed in, asking first when another is in the viewer. Host
  status writes `model.dc` beside `hosts.txt`, into `probe-hosts.tar`
  too, and `--model model.dc` into every command. `python/dcviz/dcprobe.py`,
  `js/probe.js`, `js/app.js`.
- **Host status probes the load generator's hosts.** It probed every host
  in the layout; it now takes the hosts the load generator's **hosts**
  filter picks -- every host when the filter is empty -- less anything
  taken out, the hosts a load would run on. The pane and the script's
  comments say which filter picked them and how many; a filter that picks
  none, or does not read, says so instead of writing an empty
  `hosts.txt`. `js/app.js`.
- **Light look: the hover tooltip and the editor's completions are light
  too.** Both kept a hard-coded near-black box while their text turned
  dark with the theme, so in the light look they read as dark on black.
  They take `--tip-bg`, `--pop-bg` and `--pop-shadow` now, set for each
  look. `css/app.css`.

## 1.44.0 — 2026-10-28

- **Host status saves its files as one archive.** **Save probe-hosts.tar**
  holds `hosts.txt` and `probe-hosts.sh`, executable, in a folder of their
  own, as a run tool's tar does; **Save probe-hosts.sh** saves the script
  alone. The script stops before anything starts, saying how to get it,
  when `dcprobe` is not on `PATH`; otherwise it runs preflight and then one
  scan, the scan running even when a host is not ready. `runScript` and
  `runTar` take a script and archive name of their own and commands the
  script needs on `PATH`. `js/probe.js`, `js/runfiles.js`, `js/ui.js`.

## 1.43.0 — 2026-10-28

1.42.0 shares a pull request with this, so it is not published on its own.

- **`dcprobe`: how every host is doing, as results the viewer paints.**
  A new tool beside `dcadd` and `dcimport` (`tools/dcprobe`, and `dcprobe`
  on `PATH` from the package). One shell script goes to each host over
  ssh — nothing installed, nothing left behind — and reads `/proc` and
  `/sys` twice a second apart. `scan` makes one pass; `watch` a pass every
  N seconds, rewriting its file so it always says how things are now
  (`--history` keeps every pass); `preflight` checks a host can run the
  load (ssh, python3, iperf, `--bind`, the run's ports, the clock, open
  files); `diff` says what changed between two scans. It measures load,
  CPU (busy, iowait, steal), memory, swap, the fullest disk, the kernel's
  backlog drops, each physical NIC (link, speed, MTU, rates, drops at the
  NIC and in its rings, errors) against the layout's speed and the run's
  MTU, kernel errors since the last pass, the busiest processes, and what
  the host is. `--why-slow` pipes binnacle's why-slow to each host too. A
  host that does not answer is a sample with ssh's reason, never a gap.
  `python/dcviz/dcprobe.py` (new), `tools/dcprobe` (new),
  `pyproject.toml`.
- **Host status, in the right panel.** It writes dcprobe's `hosts.txt` —
  each host by the layout's name, at its `addr=`, with its NIC's speed —
  and the commands, with the run's `--bind` and MTU; and reads a loaded
  scan back: who did not answer, who is not ready, whose NIC is not as the
  layout says, what why-slow found, kernel errors, and who is busy,
  swapping or full, each host a chip a click from the floor plan. Drops,
  errors and verdicts reach Findings by their own `finding=`.
  `js/probe.js` (new), `js/ui.js`, `js/app.js`, `index.html`.

## 1.42.0 — 2026-10-28

- **A run carries the layout it was made on.** Run it for real's tar
  holds the layout as `model.dc`, and `expected.tsv` — so the
  `mx-run.tsv`, `iperf-run.tsv` or `netmesh-run.tsv` its last step makes —
  carries it whole as `#~` lines, with its sha256 (`sha256sum model.dc`'s)
  and how the load was set up: when, by which version, for which tool,
  the pattern, seconds, connections, MTU, `--bind`, and what was taken
  out. Every reader of a results file skips `#` lines, so a stamped file
  loads exactly as before. The script does not wait for `model.dc`: it is
  kept with the run, not needed to run it. `js/stamp.js` (new),
  `js/runfiles.js`, `js/app.js`.
- **The run file says when, where and with what it ran.** The script notes
  when it began, and its collect step adds `#~ran` lines: started,
  finished, the host it ran from, and the tool's own `--version` (mx,
  iperf-orchestrator or netmesh). The collect step is a `{ … } > X-run.tsv`
  block now rather than one `cat`.
- **Loading a run file loads its layout.** Into an empty viewer, or over a
  stand-in built from hostnames, it simply loads; over that very layout
  the report says it matched; over a different one the viewer asks first,
  since the layout there and any edit not saved would go — Cancel keeps it
  and loads the readings onto it, with a warning. A layout dropped with
  the run file stays. A carried layout that fails its sha256 or was cut
  short is not loaded, and the report says why. Each stamped file gets a
  line in the report: made when and by what, ran when, where and with
  what.
- **netmesh's `--bind` needs the binnacle after 0.8.0, and the notes say
  so.** Older netmesh took `--bind` as one literal address, given to
  `bind()` as it was, so `netmesh run … --bind data` was refused with
  `cannot bind data:5310 -- Name or service not known`, where mx and iperf
  read the same `data` as a NIC. binnacle now reads it the same way, and
  points each host's probes at its peers' matching addresses
  (MartinGallagher-code/binnacle#70); the netmesh notes name the version
  and what an older one does. `js/runfiles.js`.
- **netmesh's files say what it takes of the load generator, and what it
  does not.** Its notes and `mesh.csv` opened with the load as the
  generator describes it — "1000 pps from each host", "6 Gb/s offered" —
  as if netmesh sent it. It sends ten 64-byte probes a second a pair,
  whatever the rate. They now say it takes only the pairs, the seconds and
  the connections (as `flows=`); that the rate, its unit and the packet
  sizes go only to the mx run under it; and that the MTU is what the model
  expects netmesh to find, not something netmesh is given. The MTU box's
  tooltip says the same. `js/runfiles.js`, `js/ui.js`.

## 1.41.1 — 2026-10-27

- **dcimport leaves out the seconds netmesh's agents took to start and
  stop.** They come up and go down host by host over ssh, and a probe to
  a peer not yet up, or already gone, went in as 100% loss on a network
  that lost nothing. Only the rows written while every agent was running
  are imported now, read off the reports the way netmesh's own summary
  reads them (binnacle's fix for the same edge), and dcimport says what it
  left out. `--whole-run` keeps every row.
- 1.41.0 and 1.41.1 share one pull request.

## 1.41.0 — 2026-10-27

- **mx's requests alone are set against the model's requests.** With
  replies on, the model's figure for what a host sends is its requests and
  the replies it owes; `mx_request_gbps` counts the requests alone, so it
  read short however well the run went -- a fifth of the model with 64 B
  requests answered by 500 B. It is now set against the requests, which
  `expected.tsv` carries as `model_request_gbps` when there are replies,
  and the panel says so, pointing at `mx_egress_gbps` for the figure with
  the replies.
- **An agent at its ceiling, said so.** With the run's `mx_agent_cpu` (or
  netmesh's `agent_cpu`) loaded, the hosts that fell short with their agent
  at 90% of a core or more are named in amber at the top of the
  comparison, and in the saved vs-model.tsv: the agent, not the network,
  set their ceiling.
- **The Inspector comes first** in the right panel, and its own parts --
  Readings, Cable load, Findings, Measured flows -- sit a step below the
  panel's sections in size and colour.
- **Alt+click a title** to open that section alone, every other beside it
  folded; Alt+click again to open them all. Lists inside a section do the
  same among themselves.
- **Take out at random** is a line a kind -- how many, of which, among
  what -- rather than two.
- **A light look**: the Light button in the top bar turns the panels and
  the floor plan light, Dark turns them back, and the choice is kept.
- 1.41.0 was first given to a change that kept mx's start and stop out of
  its measurement from the run files (#76). That was fixed in mx itself
  instead (matrix_orchestrator 1.11.1), #76 was closed unmerged, and the
  number is this release's.

## 1.40.1 — 2026-10-27

- **A pair only replies travel expected requests it never sends.** With
  replies on and a pattern where a pair is not called both ways -- random
  to one peer, incast, a ring -- the way back from a called host carries
  its caller's replies and nothing else. `expected.tsv` read those reply
  bits as requests at the request size: 1000 replies of 500 B became
  `model_pps` 4354 requests of 64 B, so a host asked for 1000 a second was
  expected to send 5354, and mx's 999 read as far short. Such a pair now
  has no requests a second in the file; its bits stay in `model_gbps`.
  The comparison against the load generator itself was never affected.
- 1.40.0 and 1.40.1 share one pull request.

## 1.40.0 — 2026-10-27

- **Every titled part of the side panels folds.** The load generator, cable
  load, findings and the comparison were tiles inside Networks; each is
  now a section of its own, with its title, and its buttons (Run/Stop,
  Off, mark on the floor) in the title. Every titled list inside a
  section -- Busiest cables, Run it for real, Take out at random, Where
  to look -- and each part of the inspector -- Readings, Cable load,
  Findings, Measured flows -- folds to its title on a click, as the
  what-if and picks boxes do. What is folded stays folded across redraws
  and reloads.
- **A folded section still says how things stand**: the cables' total,
  how many servers have findings, how many flows or pairs are off the
  model, which pattern the generator is running.
- **Easier to read**: a section with nothing to show is not shown; a
  section's title stays at the top of the panel while its contents scroll
  under it; the inspector's "expected" label wraps instead of running off
  the panel.
- **The NIC to load, once.** Run it for real takes a `--bind` pattern --
  an interface name or part of an address, as all three tools match it
  against `ip -o -4 addr show` -- and writes it into the files: iperf's
  plans as `bind=`, mx's and netmesh's runs as `--bind`, the mx run under
  netmesh too. It is kept for next time, so a fleet whose ssh goes over a
  management NIC needs no editing of the files. A pattern with a space,
  a quote or shell syntax is refused, with why.

## 1.39.0 — 2026-10-27

- **netmesh results compare against the model.** The "Measured against the
  model" panel only took rates, so a netmesh run -- round trips, loss and
  path MTU per pair -- had nothing to compare. Its `rtt_p50` and `rtt_p99`
  (or any per-pair round trip in ns, us, ms or s) are now set against the
  fabric's own round trip for each pair, there and back at 64 bytes,
  idle or, ticked, under the generator's load. That needs only the layout,
  so **Against** offers *the layout* when there is nothing else. What every
  pair has beyond the fabric -- the hosts' stacks and the prober -- is
  found as the median excess, added to each pair's expectation, and the
  pairs more than the tolerance past it are *slower*, with where to look
  and the `latency=` on the servers that would put the common part in the
  model. **Show on the floor plan** and **Save vs-model.tsv** give
  `vs_model_rtt_pct`, `vs_model_rtt_flow_pct` and `vs_model_rtt_verdict`,
  red where slow.
- **Path MTU and loss beside it**: pairs whose `path_mtu` is under the
  fabric's MTU are listed with where to look; `loss` as for mx. The loss
  the model does not explain is now listed pair by pair, for rate tools
  too, where before it was only counted.
- **netmesh's expected.tsv carries the model's round trips** --
  `model_rtt_us`, `model_rtt_load_us` under the generator's load, and
  `model_path_mtu`.
- **Path latency is about seven times faster.** The latency between two
  points now steps through each switch once per arriving speed and route
  depth rather than once per route, and shares that work across pairs:
  4,096 pairs both ways take 1.3 s, not 9.8, with the same answers.

## 1.38.0 — 2026-10-27

- **iperf runs put exactly the model's load on the cables.** iperf paces
  and reports TCP payload, and its headers and framing ride on top -- 6.2%
  more on the wire at MTU 1500. The plans now ask `-b` for the payload
  share of the model's rate (941.5m for each 1 Gb/s at MTU 1500, 990m at
  9000), and the comparison sets an iperf metric against the model's
  payload, which `expected.tsv` carries as `model_payload_gbps`, so a run
  that did as asked still reads 100%.
- **An MTU choice** in Run it for real, 1500 or 9000: it sets that
  allowance, and mx's full frames for a bit rate -- 8972-byte requests at
  9000, a sixth of the packets for the same load.
- **Slow iperf streams run.** Under about 1 Mb/s a stream, iperf2 refused
  the plans outright -- its default 128 KiB writes are more than a
  second's worth -- and up to about 100 Mb/s a final write overshot a short
  run (7.5% at 470k over 6 s). The plans now set `length=`, iperf's `-l`,
  to 10 ms of the stream there; measured with iperf 2.1.9, every rate from
  470k to 941m lands within 0.05%.

## 1.37.1 — 2026-10-27

- **iperf ran every flow 4.9% fast.** The plans wrote `-b` as `1000M`, and
  iperf2 reads an uppercase suffix as binary: `1000M` is 1000 × 2^20 bits,
  1.0486 Gb/s, so a run measured against the model came out at 105%. They
  write `1000m` now, decimal megabits (and `k` below one). Measured with
  iperf 2.1.9: `-b 1000M` sent 1044.5 Mb/s, `-b 1000m` 998.6.
- 1.34.0 to 1.37.1 share one pull request.

## 1.37.0 — 2026-10-27

- **Restart asks first** while there is anything to lose -- "Restart empties
  the viewer: the floor plan and 12 metrics will be gone. Restart anyway?"
  An empty viewer restarts without asking.
- 1.34.0 to 1.37.0 share one pull request.

## 1.36.0 — 2026-10-27

- **Ctrl+R can no longer empty the viewer.** Reloading loses everything
  loaded, built, edited or set, so once anything has been done since the
  page opened, Ctrl+R, ⌘R and F5 do nothing and a note says why; the
  browser's reload button, and closing the tab, ask first. Untouched, a
  page reloads as before, its URL bringing it all back. The only chord the
  viewer takes from the browser.
- 1.34.0, 1.35.0 and 1.36.0 share one pull request.

## 1.35.0 — 2026-10-26

- **Save run-mx.tar** (run-iperf.tar, run-netmesh.tar): a tool's files,
  `expected.tsv` and its `run-<tool>.sh` in one tar archive, in a folder of
  their own, the script executable -- `tar -xf run-mx.tar`, then
  `./run-mx/run-mx.sh`. One download, which a browser cannot rename file
  by file beside an earlier run's.
- 1.34.0 and 1.35.0 share one pull request.

## 1.34.0 — 2026-10-26

- **Save run-mx.sh** (run-iperf.sh, run-netmesh.sh) in place of the
  README: a tool's notes and commands as a shell script to edit and run.
  Every line that is not a command is a comment; it runs where it was
  saved, and stops before anything starts if one of its files is missing.
- iperf at more than one rate: the runs go in the background, each into
  its own log, and are waited for before the export, rather than being
  left to start by hand in separate terminals.
- netmesh: the run under the load is a commented line to swap in for the
  idle run, so the script runs one of them.

## 1.33.0 — 2026-10-23

- **Measured against the model**: a run's results beside what the model
  said that load would do -- how much arrived, flow by flow and host by
  host within a tolerance; the flows and hosts short of the model or beating
  it, and those with nothing measured; the model's own bottlenecks that
  held as it said; loss where the model has room; and **where to look**,
  what the short flows have in common that the flows that kept up do not --
  a server, a rack or a row whose every flow fell short, or a switch or a
  cable they all cross.
  Against a loaded `expected.tsv` or the load generator as it stands. Shown
  on the floor plan as `vs_model_pct`, `vs_model_flow_pct` and
  `vs_model_verdict`, and saved as `vs-model.tsv`.
- **`expected.tsv`** with every tool's run files: the model's figures for
  the load (`model_gbps`, `model_offered_gbps`, `model_pps`, `model_held`,
  `model_out_gbps`, `model_in_gbps`), and a last command that collects the
  run's export with it into one file.
- A flow contention holds back says which way along the cable it is held.
- 1.32.0 and 1.33.0 share one pull request.

## 1.32.0 — 2026-10-23

- **Run it for real**, in the Load generator: the load as each load tool's
  own input, to save, with the commands that run it and export what it
  measured for this viewer -- `iperf_plan.conf` for iperf-orchestrator (a
  pair grid, `-b` per stream, a plan per rate), `matrix.csv` for mx (requests
  a second, the load's own sizes) and `mesh.csv` for netmesh (the load's
  pairs, probed). The hosts go in by the layout's names, so the results land
  back on the floor plan. Nothing is run from the page.
- **`addr=`** on a server: the address the tools reach it at when its name
  does not resolve. Not inherited. In the editor's completions and the
  Syntax panel.

## 1.31.0 — 2026-10-22

- **Expected**, in the inspector's Cable load: the selected element's
  figures as the average of every element of its class in its place -- the
  tor b of the first rack of every row, in every rack, row, room, as chosen --
  in place of its own. What one like it carries, rather than what this draw
  of random peers gave this one. Only the report changes.
- The Load generator's *average over every draw* (1.30.0) is gone: it
  changed the load itself, where what was wanted was this report. Random
  peers are one draw again, as before 1.30.0.
- 1.30.1 and 1.31.0 share one pull request.

## 1.30.1 — 2026-10-22

- Spaces inside a filter's brackets are only spacing: `ht11r01u[07, 09]`
  and `u[ 7 .. 11 ]` read as `u[07,09]` and `u[7..11]`, in the filter bar,
  the Load generator's hosts box and the take-out filters. A space there
  used to split the term in two, and match nothing.

## 1.30.0 — 2026-10-22

- **Average over every draw**, beside random peers' **New peers**: what
  random peers come to on average rather than one draw of them -- every
  host's total spread evenly over every host it may reach, which is
  all-to-all at the same totals and exactly the average; where that is too
  many flows, the mean of eight draws, each pair once. A ToR's figures stop
  moving from draw to draw: a rack's three servers at 200 Gb/s to one peer
  among 48 read 400 to 600 on its torb by the draw, and 587 on average.
- 1.29.0 and 1.30.0 share one pull request.

## 1.29.0 — 2026-10-22

- **Take out at random**, in the Load generator: servers, racks and
  switches, each by a number or a per cent of them, among all of a kind or
  those a filter names. A draw goes into the what-if beside anything taken
  out by hand -- the load goes round it, the change view and the panel say
  what it cost -- shown as one chip however many it is. **Draw again** takes
  out a fresh set in their place; **Put them back** returns only them.

## 1.28.0 — 2026-10-22

- **Ranges and lists in a name**, in the filter bar and the Load
  generator's hosts box: `ht11r01u[7..11]`, `ht11r[01,05,07]u[7,9]` -- each
  bracket a range, a list, or both. A bare term took none before; now it
  matches the names (or a path) the brackets describe.
- A number in a range matches however it is padded, wherever a filter takes
  ranges: `u[7..11]` finds `u07` to `u11`, `in:R[1..3]` finds `R01` to `R03`.
  A range matches whole names, so `u[5..6]` is never `u50`.
- 1.27.0, 1.27.1 and 1.28.0 share one pull request.

## 1.27.1 — 2026-10-22

- Fixed: the Load generator's **hosts** filter let switches in. A filter
  naming a rack took its ToRs as hosts too, and at a share of the NICs each
  ToR sent that share of *its* cables down to the servers -- so 50% filled
  the servers' NICs, and a share and the same rate in Gb/s gave different
  loads. A switch is never a host now while the layout tags any.
- The generator box says what a share of the NICs comes to: "50% of its
  NICs: 100Gb/s from each host on average, of the 200G its cables carry one
  way".
- 1.27.0 and 1.27.1 share one pull request.

## 1.27.0 — 2026-10-21

- **Per-host totals paired as the test paired them**: a new choice beside
  *to each host by its own total*, sending each server's total to its
  random peers, in the same layers explaining uses. Taken by itself where
  every pair would be too many to share out -- a thousand servers are a
  million pairs -- so a room of mx results now shares out, and its
  replies come back, where before they were left out.
- **Much faster, and the page keeps answering.** Routes are kept between
  passes while nothing is taken out, and contention sums its loads once
  per cable rather than per crossing: about twice as fast on a room of a
  thousand servers. Explaining works in turns, the page answering between
  them, so the browser no longer offers to stop it.
- Fixed: explaining a packet rate with its packets sized read packets a
  second as Gb/s. It is now read in bits, requests and replies.
- Fixed: the cables in *explained by the network* could read past 100%;
  they now carry the load as the explanation shares it out.
- The line for short servers the layout already holds back says so --
  cables full as drawn, or their own limits -- rather than "their own load".

## 1.26.0 — 2026-10-21

- **Explaining results is set up in its own panel**, to match how the test
  ran, rather than borrowing the Load generator's settings: the pattern,
  **× peers**, and **where** -- anywhere, within its own rack (row, room,
  …) or outside it.
- **Layers**: **+ layer** adds another set of peers on top, each with its
  share of every server's traffic -- iperf to 4 peers in the rack beside mx
  to 8 anywhere. Each layer draws peers of its own; **New peers** draws
  them again, and **From the Load generator** starts from its settings.
- 1.25.0 and 1.26.0 share one pull request.

## 1.25.0 — 2026-10-21

- **Within its own rack** (row, room, … — every kind in the layout) in the
  Load generator's **to hosts**, beside *outside its own*: every rack a
  load of its own, its servers sending to each other in the pattern, and
  nothing above that level. Explaining results takes the same choice, so a
  test run rack by rack can be explained as one.
- A load too large to share out now says, in red, that cables and switches
  show what is offered, and can read past 100% -- and, for an estimate,
  that it sends every server's total to every other server.

## 1.24.0 — 2026-10-21

- **`busy=`** on a server: the share of its CPU other work takes, off its
  `cpugbps=` -- `busy=20%` leaves 248 of 310. Or measured: with servers that
  have a `cpugbps=`, the routing box offers **CPU busy elsewhere**, and a
  per-server CPU metric chosen there sets each server's share in place of
  its `busy=`. The tooltip says what was left and why.
- **Explain these results** names servers **short by their own load**: the
  ones the layout's own limits, busy included, already hold to what they
  measured, with no cable blamed.
- *Connections a flow* shows whenever a server has a `stream=`, packet
  spraying included, since it decides what a flow may carry there too.
- 1.22.0, 1.23.0 and 1.24.0 share one pull request.

## 1.23.0 — 2026-10-21

- **A server's own limits**, beyond its NICs. `stream=` is the most one
  connection carries -- one core's worth on a kernel stack -- at either end,
  so a flow carries at most its connections times it. `cpugbps=` is what
  its CPU can send and receive together, one budget for both directions,
  with `rxcost=` for receiving costing more than sending. Both hold flows
  back in contention as a full cable does; the headline counts hosts out of
  CPU and at their stream=, and hovering a server says where it stands.
  (`cpu=` is left to name the part, as layouts already use it.)
- **Explain these results** gains the other answer: when most servers stop
  at one result the network would carry more than, the limit is in the
  servers, and it gives the `stream=` or `cpugbps=` that would reproduce
  it. 1.22.0 and 1.23.0 share one pull request, so 1.22.0 is not published
  on its own.

## 1.22.0 — 2026-10-21

- **Explain these results by the network**, under a per-host load: assume
  every server tried the same thing -- the Load generator's pattern, at the
  best server's result -- and find the cables that would hold the others
  back to exactly what they measured. Each comes with the capacity the
  results give it: **degraded** when that is under its `gbps=` ("runs at
  30G of its 100G"), **full** when simply more was offered than it carries.
  Servers no shared cable explains are named as held back by themselves.
  When even the best server was held back, it searches above the best
  result and says so; the panel ends with how closely the model, so
  changed, reproduces every server's result. A new cable view, **explained
  by the network**, shows the load as it would be. On thousands of servers
  it stops after twenty seconds with what it is surest of, and says so.

## 1.21.1 — 2026-10-21

- The even split is named for what it is on a fabric that sprays: **packet
  spraying (even split)** -- every flow's packets over every route, as a
  leaf that sprays sends them -- rather than "ideal", which said no switch
  does it. The routing works as before.

## 1.21.0 — 2026-10-20

- **Show all** beside Show more, on the busiest cables and the biggest
  changes: every row at once, up to 10,000 -- past that it lists that many
  and says so, since a page of half a million cables is too long to read and
  slow to draw. Show fewer goes back to eight.

## 1.20.0 — 2026-10-20

- **`balance=` on a bond's nets** says how it shares what it carries:
  `hash`, the default, keeps each connection on one NIC as LACP's layer3+4
  policy does; `even` shares every flow over the bond by capacity, under
  every routing -- a bond whose NICs carry the same whatever the
  connections. A value it does not know, or one on a net with no `bond=`, is
  named. In the completions and the Syntax panel.

## 1.19.1 — 2026-10-19

- A device with more cables of one speed than its `breakout=` allows is
  told so first -- `has 68 cables of 400G, and breaks out to 64 of them at
  most` -- rather than as too few ports in all, a count that took in its
  SFP+ and management ports, which no 400G cable can use.

## 1.19.0 — 2026-10-19

What a load costs: packets of a realistic size, what bursts lose, how long
packets wait, and a server's own NICs. 1.17.0 and 1.18.0 ride the same pull
request and are not published on their own.

- **IMIX is the default packet size.** Choosing pps starts at 316 B
  requests, the average of the standard 64/594/1518-byte mix, rather than
  1500 B, which made a packet-rate limit look harmless. **64 B · IMIX ·
  1500 B** are a click away, on the generator and on a measured packet
  rate's row.
- **Bursts count what they lose**: the excess past a port's share of its
  switch's buffer, out of what the burst sends while it lasts. The panel,
  the headline and the cable's tooltip give it.
- **Latency under the load.** Between two picked devices, a second line
  adds each cable's queue: about rho/(1-rho) packet times on a cable rho
  full, and on a full one as long as its share of the buffer takes to
  drain -- the buffer is the ceiling on every queue.
- **A server's NICs.** `gbps=` on a server is what its NICs move each way,
  held to in contention (`N hosts full`); `latency=` on a host is added at
  either end of a trip. The README specifies a Broadcom BCM57508 card.

## 1.18.0 — 2026-10-19

A switch's datasheet, in the layout. 1.17.0 rides the same pull request and
is not published on its own.

- **Device models.** A `model` line defines a device once -- `model
  7050DX4-32S u=1 +switch gbps=12800 pps=5300000000 buffer=132MB
  latency=900ns ...` -- and every element with `model=` its name takes its
  settings and tags where it does not set its own. A layout may now start
  with a `model` line.
- **`buffer=`**: a switch's shared packet buffer. Bursts now last a set time
  (`for … µs`, 100 by default), and each cable a burst overflows is judged
  against the buffer of the switch sending onto it, shared by every port
  overflowing there: absorbed, or dropped. The panel counts each, and a
  cable's tooltip says how much queues where, of how much.
- **`ports=` and `breakout=`**: what a device has, so many ports of so many
  Gb/s, and the datasheet's most ports of each speed. Its cables are checked
  against them, breakout included, and a device with too many is a warning.
- **`latency=`**: a switch's own time per packet. Between two picked
  devices, the panel gives the floor of a packet's trip at 64 and 1500
  bytes: switch latencies, and cable sending times with cut-through and
  store-and-forward where speed steps up.

## 1.17.0 — 2026-10-19

Routing as a real fabric does it.

- **Hashed per connection is the default**, as nearly every Ethernet fabric
  routes out of the box. The routing choices are renamed for what real
  switches do: ECMP hashed per connection, ECMP polarized, adaptive routing,
  weighted by capacity (WCMP), and the ideal even split, now labelled as
  the ideal rather than as ECMP.
- **Connections a flow.** Each flow between two hosts can be several
  connections (`iperf -P`, parallel streams, queue pairs), each hashed on its
  own and each its own fair share of a full cable under contention. One, the
  default, is hashing's worst case; dozens come out near the even split.
- **Adaptive routing is per packet**, as InfiniBand AR, Spectrum-X and
  dynamic load balancing do it: every switch leans on its emptier cables
  until its choices are about as full as each other, seeing only its own
  cables. It used to place whole flows one at a time, and so could come out
  worse than the even split; now it is at least as good as the even split
  on an even fabric, and better where a switch's own cables differ.
- **Bonds hash as LACP layer3+4 does**: under hashed and adaptive routing
  each connection keeps to one NIC, so two NICs can be a flow apart with one
  connection a flow and even out with many. Under the ideal even split
  every flow is shared over the bond exactly, as before.
- **A greyed "load the cables" says why** under it, not only on hover.

## 1.16.0 — 2026-10-17

Packet rates on servers. 1.12.0–1.15.0 ride the same pull request and are
not published on their own.

- **`pps=` on a server** (or any host) is the packets a second it can send,
  and separately take in. With a load that knows its packets, contention
  holds the server's own flows back at that rate each way; its tooltip says
  how many it sends and receives of what it can, and how many flows it holds
  back, and the panel counts `N hosts out of packets`. In the completions
  and the Syntax panel.
## 1.15.0 — 2026-10-16

More ways to route, more to send, and packet-rate limits. 1.12.0–1.14.0
ride the same pull request and are not published on their own.

- **Two more splits.** **Polarized**: one path per flow, hashed the same way
  at every tier, so flows that collide once collide again. **Adaptive**: one
  path per flow, each placed on the cable with the most room as the load
  stands — congestion-aware routing, the opposite extreme to hashing.
  Routing, contention and the flows over a hovered cable pick the same paths.
- **Bundles: `count=` on a link rule** makes that many member cables per
  pair (`count=6 gbps=400`), so a hashed flow fills one member while the
  bundle looks half empty. In the completions and the Syntax panel.
- **More patterns.** One to many (the target sends to every host), hotspot
  (a share of every host's load to the target, the rest to random peers),
  shift (each host to the one k on — half the hosts on by default, the
  classic ECMP worst case) and ring (each to the next, as an all-reduce).
- **Bursts.** A **bursts of ×** box in the cable load panel counts the
  cables a burst that many times the average would overflow, and their
  tooltips say what it would need.
- **Packet-rate limits: `pps=` on a switch.** With a load that knows its
  packets, contention holds flows back at a switch out of packets as at a
  full cable; the switch's tooltip, the busiest switches and its gauge say
  how full of packets it is. In the completions and the Syntax panel.
- `routeTraffic` honours a flow's own split, as contention always did: an
  estimate's pairs are never put on one path.

## 1.14.0 — 2026-10-16

Made-up matrix runs. 1.12.0 and 1.13.0 ride the same pull request and are
not published on their own.

- **The load generator sends requests and replies.** In pps it takes
  **requests of … B, replies of … B**: each host's packet rate goes out as
  requests of that payload, framing added, and every one comes back as a
  reply of its own size. The load is a bit rate — utilization, contention,
  switch fullness — and the headline gives the packet rates beside it.
  Choosing pps starts at 1500 B requests, so it is never a bare count
  again; on top of a metric in a bit rate, pps is now offered too.

## 1.13.0 — 2026-10-16

Packet rates on the cables, and section headers you can find. 1.12.0 rides
the same pull request and is not published on its own.

- **A packet rate with a size is a bit rate.** A pps metric — mx's
  `mx_peer_pps` matrix, or `mx_pps` per host — gets **packets of … B,
  replies of … B** in the cable load panel, filled in from mx export's
  `# run shape:` header or from `bytes=` and `reply_bytes=`, new `!test`
  keys. Every request is routed at its payload plus 66 bytes of framing and
  its reply routed back the other way, so the cables read against their
  `gbps=`, contention shares out the full ones, and the headline gives the
  packet rates beside the bits: `4.7 Mpps requests · 4.7 Mpps replies`.
  Checked against mx's own figures: 80,000 requests of 256 bytes is its
  0.2061 Gb/s `mx_request_gbps`.
- **Section headers in the side panels are a quiet steel blue** rather than
  grey — Files, Networks, Inspector and the rest stand out a little.

## 1.12.0 — 2026-10-16

Duplex totals.

- **treat as duplex.** A per-host rate that adds both directions — iperf's
  bidirectional total — was read whole as what each server sent, so a
  server measured at 309 Gb/s over two 100G NICs read as sending 309 and
  receiving as much, 155% of them. A box in the cable load panel (and in
  the load generator, when it reads the metric) reads each total as half
  sent, half received. It ticks itself when the metric's name says
  `duplex` or `bidir`, or `duplex=yes` is on its `!test` line, a new key
  (`duplex=no` says it is not); it is offered unticked when hosts read past
  what their cables carry one way, which a measurement cannot, and the
  panel names the worst of them in red.
- The load generator reading a metric no longer routes everything again on
  every redraw: each read of the metric was a new object, so its cache
  never matched.

## 1.11.0 — 2026-10-16

A headline for all of it, and what a server sends and receives, on hover.
1.10.0 rides the same pull request and is not published on its own.

- **A headline at the top of the Cable load panel**: what the hosts deliver
  to each other in all (with contention, of what they offered) and over how
  many flows, and under it each net's load against what its loaded cables
  carry — `plane-1 57.6Tb/s of 115.2T · 50%` is how much crosses the
  superspines.

- **A server's tooltip carries its traffic.** With load on the cables it
  says what the server sends and receives in all, against what its cables
  carry (`sending 25Gb/s · receiving 25Gb/s — 50% of its 50G`), each cable
  out and in, and how many flows start and end there. Shared out, it says
  what the server offered where a full cable held it back, and how many of
  its flows were held. Before, only a switch's tooltip said anything about
  load.
- The README says a cable's load is told each way, full duplex, and that a
  flow listed over a cable shows only the part of it that crosses it.

## 1.10.0 — 2026-10-16

Bonded NICs.

- **`bond=` on nets.** A host's cables on nets with the same `bond=` are one
  bond, and every flow from or to it is split over them by capacity —
  sending and receiving, under every split. Hashed used to put each flow on
  one NIC for its whole way, so a server's two NICs came out a flow or so
  apart; bonded, they carry exactly the same. Between two bonded hosts each
  NIC's half keeps to its own net, NIC a to NIC a, and is routed (and
  hashed) on its own. A ToR or cable taken out leaves the rest of the bond
  to carry everything. Routing, contention, the flows over a hovered cable
  and the host-total estimate all use it. In the editor's completions and
  Syntax panel.
- Contention shares out up to twenty million cable crossings, up from
  twelve: bonded legs keep to their own side and cross more cables, though
  sharing the way on from each ToR makes them no slower. 576 servers at 280
  random peers over `examples/dual-plane.dc` grown to eight pods — 161,280
  flows, given up on in 1.8.1 — now share out in about two seconds.

## 1.9.0 — 2026-10-16

The load generator can send to each peer, not only in all. 1.8.1 rides the
same pull request and is not published on its own.

- **in all / to each peer**, beside the generator's amount. In all, as
  before, the amount is each host's total, so more random peers spread it
  thinner and the cables carry the same. To each peer, every flow carries the
  whole amount, so more peers is more load: 1 Gb/s to each of 150 peers is
  150 Gb/s from every server. All-to-all says **to each other host**, incast
  **to each target device**; a share of the NICs works the same way, and a
  load read off a metric stays the host's total. The cable load panel says
  which: `generated: to random hosts, 1 Gb/s from each host to each peer`.

## 1.8.1 — 2026-10-16

A random load of a hundred thousand flows or more no longer stops the page.

- **Random peers at 150 and up no longer crash the viewer.** A thousand
  servers at ×150 is 153,600 flows, and passing every one of them to a
  single `push(...)` overflowed the stack ("Maximum call stack size
  exceeded"), leaving the page blank. They are added one at a time now. A
  test in `tests/run.mjs` lists every argument spread in `js/` with why it
  is small, so a new one fails until it is a loop: this was the third time.
- **Contention keeps up with it.** Flows leaving the same switches for the
  same server now share the rest of their path, and sharing out may cover
  twelve million cable crossings rather than three, so that same load is
  shared out in a few seconds instead of quietly being drawn as offered.
- **A layout range with a long segment**, such as `s[1..300000,7]`,
  overflowed the stack the same way, and now expands.
- The README says what the peer count does: it spreads each host's load
  over more flows, and does not add to it.

## 1.8.0 — 2026-10-14

Findings: what went wrong on each server, and whether the load explains it.

- **A Findings box** lists, by kind, the servers something went wrong on,
  and marks them on the floor plan — red critical, amber drops, magenta
  contention. Their tooltips and the inspector say what.
- **From the files:** drops, soft lockups and hung tasks, kernel errors, and
  failed checks (`FAIL`/`WARN` text, as `reckon_verdict` writes). The kind
  comes from the metric's name, or from **`finding=`**, a new `!test` key
  (`drops`, `lockups`, `errors`, `verdict`, or `no`).
- **From the load:** servers held back by contention — sending less than they
  offer, or receiving less than they are offered (incast) — and flows with no
  route.
- **Drops are judged against the load**, as reckon's `LOSS_BELOW_CAPACITY`
  judges them against the hardware: explained where the load holds that
  server back, and *loss the load does not explain* where it leaves room.
- `examples/dual-plane-health.tsv` shows each kind beside
  `dual-plane-flows.tsv`.

## 1.7.0 — 2026-10-14

Picking servers by section. 1.6.0 shares this pull request and is not
published on its own.

- **The filter language has boolean logic**: `and`, `or` and `not` (any
  case) and parentheses, with `not` binding tightest, then `and` or a plain
  space, then `or`. `role=server (in:A01 or in:B07) not +gpu` is one query.
  What was there keeps its meaning: a space still ands, a `|` still joins
  only the two terms beside it, `!` still negates, and a quoted `"or"` is a
  word to search for.
- **`in:`** selects everything inside a container (and the container): by
  id or name, `in:A01`, or by path, `in:H1/A01`.
- **Ranges** in values, the way a layout writes them: `in:A[01..04]`,
  `in:R[01..08,12]`, `name=u[01..10]`, `rack=R[01..04]`.
- The load generator's **hosts** box takes all of it, and counts the hosts it
  takes as you type. The editor's Syntax panel has a section for it.

## 1.6.0 — 2026-10-14

Loads on fabrics of thousands of servers.

- **Routing is about ten times faster on a large floor.** It walked the whole
  fabric once per destination server; the routes to every server behind the
  same switches are the same but for the last hop, so the walk is now shared
  by them — once per ToR pair instead of once per server — and only the
  elements with traffic to pass on are visited. Random peers over 4,160
  servers route, and share out under contention, in about a second; before,
  they took seven, and the generator refused them.
- **Random hosts are balanced.** Every host sends to N hosts and is now sent
  to by exactly N: the peers are drawn as N random pairings, so no server is
  picked more often than another. It is the way to load a fabric too big for
  all-to-all, and when all-to-all is too many flows the panel says how many
  peers each would fit.
- The generator's limit counts the walks a load really costs — one per set
  of switches its destinations hang off — so it no longer refuses a few
  thousand servers that route quickly.

## 1.5.0 — 2026-10-14

A cable can carry no more than its capacity, and now none does.

- **Contention, on by default.** Routed loads used to be what the flows
  offer, added up, so a cable could read 160% or 1200%. Now every full cable
  is shared out between the flows crossing it the way TCP shares it —
  max-min fair — and a flow held back at one full cable carries less on
  every other cable along its path too: an incast's senders carry only their
  share of the target's NICs, on their own cables and the uplinks between.
  Full cables are magenta and say how many flows they hold back; the panel
  says how much was carried of what was offered; hovering a cable gives both,
  and each flow over it. **contention: full cables share out**, unticked,
  shows what the flows offer, as before. Estimated per-host totals, the
  generator and test flows all share the cables with the metric they ride on.
  What-if says how many cables are full and what is carried, before and
  after: taking a spine out now shows its neighbour filling, and how much
  less gets through.
- **How full a switch is.** Every `+switch` element gets a gauge along the
  foot of its box with load on the cables, and its tooltip, the inspector and
  a new **Busiest switches** list say how much passes through it against
  what it can pass — its ports, or **`gbps=` on the switch**, its own
  forwarding capacity, which contention then shares out like a cable's and
  which is reported when its ports add up to more (oversubscribed).
  `gbps=` on an element is checked like a net's, and is not inherited.
- **The load generator can read a metric**: pick a per-host rate or
  percentage under **from**, and each server sends what it measured (a
  percentage as that share of its NICs), scaled by **each sends**, in the
  pattern chosen.
- **Busiest cables and biggest changes list more** on asking: **Show more**
  adds 25, **Show fewer** goes back to eight.
- **The editor resizes**: drag the bar along its top edge, double-click to
  reset. Its height is remembered with the side panels'.

## 1.4.0 — 2026-10-14

A load with no file to load, and every cable can say what it carries.

- **Load generator.** A box under the Networks panel puts a made-up load on
  the cables, routed and drawn like a metric — so a fabric can be tried out
  before anything has been measured on it. Three patterns: **all-to-all**
  (every host to every other, an equal share each), **to random hosts** (a
  few peers each, drawn with a seed; **New peers** draws again) and
  **incast** (everything into the first pick or the selection). Each host
  sends an amount in Gb/s, Mb/s or pps — or **a share of its own NICs**, its
  cables' `gbps=` added up, which is the default where the cables have one.
  **to hosts** can keep every flow outside the sender's own rack (row, pod,
  …), which loads the uplinks and nothing inside a rack, and **hosts** takes a
  filter (`role=server`, `path=*/H1/*`) where the default — every device with
  cables not tagged `+switch` — is not the set wanted. With a metric loaded,
  the generated load goes on top of it, in a unit that adds up with the
  metric's. A load too big to route in the page — all-to-all over a
  quarter of a million hosts — is refused with why, rather than hanging it.
- **Hovering a cable shows it.** The tooltip only ever described the element
  under the pointer, so a cable seemed to answer where it crossed a server
  and to say nothing where it crossed the floor between racks. Now the cable
  under the pointer is outlined, and its tooltip gives its net and its two
  ends, what it can carry, what it carries each way and how full it is — and,
  once the pointer rests, the flows that cross it, biggest first, routed
  exactly as the drawing was. Where several cables are drawn as one line —
  a ToR's stub, a rack's lane — it is all of them, told as in and out of the
  device they share. Inside a device's own box the device still wins, unless
  the pointer is right on a cable.
- The panel's "N of M flows routed" counts only the metric's flows, where a
  test flow on top of it used to be counted in too.

## 1.3.0 — 2026-10-13

Traffic between picks. Picking elements already decided which cables are
drawn; now it can decide which traffic is counted on them too.

- **Count only the flows between the picks.** With two or more picks and a
  metric loaded onto the cables, the picks box offers to load the cables
  with just the flows that start in one pick and end in another — a rack
  picked holds everything in it. Before, every flow crossing those cables
  counted, so a server's cable showed all of its traffic while each uplink
  showed only its share, and the two could not be compared. Per-host totals
  keep only the host pairs between the picks, at their share of the whole
  estimate.
- **A test flow between picks.** `test flow [N] [unit] 1 → 2 · Send` routes N
  from the first pick to the second and draws it like a loaded metric: on its
  own in Gb/s, Mb/s or pps when nothing is loaded, or on top of the loaded
  metric in its unit, to see whether one more flow fits. A rack picked shares
  it over its devices; Stop, Esc or Clear ends it.

## 1.2.1 — 2026-10-13

Warnings only: three slips that left a layout's uplinks uncabled, or its
capacity unset, without a word. Nothing that loaded reads differently.

- **A setting a `net` does not take is reported**, with the one it was most
  likely meant to be: `gpbs=400` was silently no capacity at all, and is now
  `gpbs= is not a net setting -- did you mean gbps=?`.
- **A quote left open is reported.** It runs to the end of the line, so
  `net spine-a "label="spine" show=yes gbps=400` was a label reading
  `spine show=yes gbps=400` — no `show=` and no capacity — and said nothing.
- **A `scope=` that names no kind says which kinds there are**, with a guess:
  `scope=rw` -- did you mean `scope=row`? It used to come out only as "wired
  nothing — check scope=rw".
- **A scope that keeps the two sides apart says so.** ToRs in the rack rows
  and spines in a row of their own share no row, so `scope=row` wires no
  uplinks, and cable load then stops every flow at the ToR. The warning now
  says which two elements no row holds together, and names the scope that
  does hold both — or that the rule wants no scope at all.

## 1.2.0 — 2026-10-09

Three more ways to put load on the cables, all additive: a metric measured
per host, switch port counters, and taking things out of service. No file
that loaded under 1.1.0 reads differently, and no tool changed. 1.1.0 was
never published on its own; this release carries its changes too.

- **Per-host totals load the cables, as an estimate.** A metric with no
  `peer=` — how much each host sent, not to whom — offers **load the cables
  (estimated)**. Each host's total is sent to the other hosts measured, in
  proportion to their own totals (the gravity model) or evenly, and routed
  like flows. Every host sends exactly its total; the panel says the load is
  estimated and from how many hosts. `examples/dual-plane-hosts.tsv` is a
  set for `examples/dual-plane.dc`.
- **Switch counters go straight onto their cables.** A sample tagged
  `link=<neighbour>` is an interface counter: what the device sent towards
  that neighbour, or with `dir=in` received from it, with `net=` to pick
  between nets. Its card offers **draw on the cables**: measured load, in the
  same colours as the model. Parallel cables share a port's value by
  capacity, and both ends' readings of one direction are averaged rather
  than added. Beside a routed metric the panel can show the model, the
  counters, or **measured − model** — red where a cable carried more than the
  model said, blue where less — with the biggest disagreements listed.
  `examples/dual-plane-counters.tsv` is the example run as hashing really
  placed it.
- **What-if: take an element or a cable out.** **Take out** in the inspector,
  or ✕ on a cable in the panel's lists, puts it out of service — an element
  with everything inside it. The model routes round what is left and the
  cables show the change since: red where load moved to, blue where it left,
  with how many flows lost their route and how many cables are now past
  full. What is out is drawn crossed through, routes between picks avoid it,
  and it survives editing the layout; **Put all back** undoes it.
- Every change to the project now moves the version: `CLAUDE.md` says so for
  whoever works on it next, `docs/releasing.md` says how, and a pull request
  that leaves the version where `main` has it fails the new **version**
  check.

## 1.1.0 — 2026-10-09

New layout syntax and new viewer features, all of them additive — `gbps=`,
`weight=` and `traffic=` included: every
`.dc` and results file that loaded under 1.0.x loads under 1.1.0, and the
tools take the same arguments. What a layout *looks like* can change —
cables now leave from a device's side and crossings between containers
curve, empty racks stand full height, and a row with `cols=` or a device
outside a rack with `u=` is now laid out as those say instead of ignoring
them. The only lines that read differently are ones 1.0.x warned about: a
kind's placeholder on its own line (`dcm [1,2] name=dcm-{dcm}`) is filled
in rather than left as literal text. Results tables are recognised by what
is in them rather than by their extension, so files that were refused, or
misread as the wrong format, now load as what they are.

- **Cables say what they carry: `gbps=`.** On a `net` line it is the
  capacity of every cable in the net, in Gb/s; on a `link` rule, of that
  rule's cables, over the net's. The Networks panel prints each net's speed,
  the inspector gives every element's cables with their capacity — a rack's
  servers' cables inside against its uplinks leaving, which is its
  oversubscription — and each route between picks says the most the two
  could move over it, the capacity of its narrowest hop. **width by
  capacity** in the Networks panel draws every cable as wide as what it
  carries, one step wider per step of port speed, with a key. A cable with
  no `gbps=` has no capacity, which is not zero, and is shown as such.
- **A flow metric can load the cables.** Tick **load the cables** on a card
  whose samples are flows (`peer=`) and every flow is routed over the
  fabric — shortest routes, through elements tagged `+switch` only, over
  every net but those with `traffic=no` — and summed onto each cable it
  crosses, per direction. Each piece of cable is then drawn as wide as the
  traffic through it and coloured by how full its fullest cable is, green to
  red at 100% and magenta beyond. Where routes fork a flow is shared evenly
  (ECMP), in proportion to capacity, or **hashed** — one path per flow,
  picked pseudo-randomly, as ECMP really does it, with **Re-roll** for
  another seed — and `weight=` on a link rule scales its cables' share. The
  panel lists the busiest cables and anything it could not route; the
  inspector gives an element's traffic out and in against its capacity.
  `examples/dual-plane.dc` now carries capacities, and
  `examples/dual-plane-flows.tsv` loads it with an incast past 100%. The
  routing is in the new `js/traffic.js`.
- **Cables between containers curve, and fan out where they meet.** A cable
  crossing from one rack or container to another used to run straight
  between the two lanes, so every uplink left its ToR from the same point
  and every ToR's cable arrived at a spine on the same spot. Crossings are
  now curves that leave each device sideways, the way its lane runs, and
  arrive the same way, and the cables sharing a port are spread a little
  along its lane, ordered by where they go. **curved cables** in the
  Networks panel switches back to straight lines; views with more than
  10,000 cables draw them straight regardless, where they fade to a haze.
- **Pick several elements and see what connects them.** Shift-click (or
  Ctrl/⌘-click) on the floor plan or in the tree picks an element; with two
  or more picked, only the cables between them are drawn — per pair, each
  network that joins the two on its own, by every shortest route — and the
  inspector says which networks and how many hops. A route crosses networks
  only when no single one joins the pair. Picks are numbered on the floor,
  follow their elements through a re-parse, and Esc or **Clear** forgets
  them.
- **The editor's Syntax panel covers everything the editor completes.** It
  had fallen behind the parser: `{seq}`, `seq=`, `if=`, `align=`, `u=` as a
  height anywhere, a row stacked over its racks, `cap=`, `color=` and
  `show=` were all completed as you typed and none of them was in the
  panel. They are now, under new Layout, Numbering and Conditions headings,
  and the suite fails if an option the editor completes is missing from it.
  The starter template names them too, and the README's layout section is
  split into Ranges, Placeholders, `{seq}` and `if=`.
- **`if=` on a line: make it only where a condition holds.** Every copy of a
  block was the same, so giving the first row's rack 12 something the other
  rows' rack 12 did not have meant writing the row out twice. `if={row}=1`
  makes a line's elements only where the condition holds; `!=`, `|`
  alternatives, globs and comma-joined conditions work as they do elsewhere.
  An element not made gives its `{seq}` number back, so numbering stays in
  order, and a condition that cannot be read is reported and ignored.
- **An empty rack is drawn as a rack.** A rack with nothing in it drew as a
  collapsed one, a stub a fifth the height of the racks beside it, which
  reads as missing rather than empty. It now stands as tall as its slots,
  drawn as a rack frame with its name in the band; a rack collapsed by hand
  keeps its compact size.
- **`align=center` (or `right`) on a container.** Children were always laid
  out from the left, so a network layer narrower than the racks below it sat
  against the left edge. `align=` places each line of a container's
  children across the room it has; `left` stays the default, and an
  `align=` that is none of these is reported and laid out from the left.
- **`cols=` works on a row.** A row lays its racks out in one line, and
  ignored `cols=` while doing it, so a row holding a network layer above its
  racks (`row R cols=1` › `network`, `servers`) drew the two side by side.
  `cols=` or `dir=y` now makes a row a grid like any other container. Rows
  without either are unchanged.
- **`seq=room`: numbering that starts again in every room.** `seq=` naming
  an enclosing kind keeps one `{seq}` count per element of that kind, the
  way `scope=room` groups a link rule: `rack [1..20] id=R{seq:2} seq=room`
  under rows under rooms numbers R01–R80 in every room, however many dcms
  repeat the rooms. What is counted is kept per kind, so racks and servers
  numbered per room keep two counts. Any other word still names a shared
  count.
- **`u=` sets an element's height anywhere.** It was already the height in
  U for a rack (its slots) and for a device in one (the slots it fills);
  outside a rack it was silently ignored, so `node pdu u=4` in a cage drew
  the same box as one without it. Now a device outside a rack is exactly
  that many U tall, and a container is at least that tall — what its
  children need always fits, and a row made taller keeps its racks on the
  floor. A collapsed container keeps its compact size. Racks and their
  children are unchanged.
- **A kind's placeholder works on its own line.** `{dcm}` named only an
  enclosing dcm, so on a dcm's own line it matched nothing and reached the
  floor plan as literal text, with a warning: `dcm [1,2] name=dcm-{dcm}`
  named both of them `dcm-{dcm}`. A kind now names the nearest element of
  that kind, the line itself included, so that line names `dcm-1` and
  `dcm-2`. Nothing is inserted between text and id — `name=dcm{dcm}` is
  `dcm1` — and the built-in placeholders (`{id}`, `{parent}`, …) keep their
  meaning under a kind of the same name. Only lines that used to warn
  change.
- **`{seq}`: numbers that run on through every copy of a line.** `{i}`
  restarts under each parent, so racks numbered uniquely across four rows
  took four blocks with the numbers typed into each. `{seq}` counts every
  element the line has made so far: `rack [1..5] id=R{seq}` under `row
  [1..4]` is R1–R5, R6–R10, R11–R15, R16–R20. Lines of one kind side by
  side in one block share the count, so a row split into three rack lines —
  to put different racks in the middle — is still numbered straight
  through; only lines that use `{seq}` take a number, and `seq=NAME` gives a
  line the count of that name instead (`seq=r{row}` counts per row).
  Any whole-number placeholder now takes a width, `{seq:2}` → `07`, as a
  range written `[01..20]` pads; anything else is left as it is.
  `examples/dual-plane.dc` now makes its two pods from one block this way.
- **The copyright line is off the main screen.** The status bar under the
  floor plan repeated `© 2026 Martin J. Gallagher · GPL-3.0-or-later · no
  warranty`; it now carries only the view's own figures. The notice stays
  where it always was in full, in the About box in the left panel.
- **Cables leave from the side of a device, into a lane beside it.** They
  used to run centre to centre, so a server's data and mgmt cables left from
  the same point and lay almost on top of each other to the ToR, told apart
  only by a two-pixel offset. Now every cable leaves its device from the left
  or right edge and follows a lane running beside the devices — the way
  cables run up a rack's cable manager. A rack's servers and its ToR share
  one lane per net, so twenty server cables draw as one line with a stub from
  each server into it. A device with several nets has them leave **opposite
  sides**, and a third net takes its own lane further out, so no two fabrics
  ever draw on the same line. Nothing in the format changed.
- **`splice=N` on a link rule: N cables gathered into one.** Every run of N
  consecutive matches of the first selector — consecutive in the rack, from
  the bottom, never across two racks — is spliced into one cable to each
  element of the second: `link data role=server role=tor scope=rack
  splice=4` is a rack of sixteen servers cabled as four harnesses to the ToR.
  Each run is drawn with a slim marker beside it, in the net's colour, where
  its stubs come together, and one heavier cable on to the ToR; the marker is
  part of the cable layer, never a device. The links themselves are
  unchanged — every server is still wired to its ToR — so counts, the
  inspector and isolation work as before, and the inspector names the splice
  a server is in. `splice=` anywhere but a two-selector star, or outside
  2..1000, is reported and ignored. `examples/splice.dc` shows it.
- **`examples/dual-plane.dc`: a dual-homed, two-plane fabric.** Four racks
  of eight servers with two NICs each, every four servers spliced into one
  cable per NIC — NIC a to TOR a, NIC b to TOR b — the two TORs joined, a
  pair of spines for every two racks taking both TORs of both racks, and two
  planes of six superspines with four cables from each spine to each
  superspine in its plane. The suite pins its wiring to that description.

- **A layout can carry the hardware a run is graded against.** Nothing new
  in the format: `nic_gbps=` on servers and `uplinks=` / `uplink_gbps=` on
  racks are ordinary attributes, inherited like any other, and the viewer
  shows them in the inspector. binnacle's `reckon` reads them to work out
  what each flow of an mx or iperf run should have reached, and writes its
  `reckon_*` overlays in this project's results format.
  `examples/mx/floor.dc` now declares 25 Gb/s NICs and four 100 Gb/s uplinks
  per rack on its measured row, the speeds the run behind
  `examples/mx/mx-results.tsv` was exported against, and the suite holds a
  real `reckon` overlay of a loopback mx run to the same contract as `mx
  export`'s: it parses clean, every target resolves, efficiency diverges
  around 100%, and a host that never reported stays visible with its rack
  collapsed.

- **`reckon --baseline`'s change layers are held to the same contract.**
  `reckon_change` and `reckon_peer_change` are how far each host and flow
  moved since an earlier run, in points of efficiency, on a diverging ramp
  from −50 to +50. A second real loopback mx run, reckoned against the
  first fixture as its baseline, is now a fixture too
  (`tests/fixtures/reckon-change-overlay.tsv`), and the suite checks it
  parses clean, resolves on the floor, names the run it is measured from,
  carries `then=` on every sample, and paints a fall as a negative value
  rather than dropping it. Nothing in the viewer changed: a negative
  `min=` was already accepted.

- **A wide TSV table loads as it stands.** `Timestamp  host  var1  var2 …`,
  tab-separated — the shape monitoring already writes — is read as a second
  format, chosen per file and detected rather than declared. One column
  becomes one metric; the header is optional (unnamed columns are `A`, `B`,
  `C`…) and may be commented out; a bracketed or trailing-`%` unit in a
  heading becomes the metric's unit; a blank cell is "not measured", never
  zero. **The results format is untouched**: a file is only read as a table
  when it could not be a results file — first field an instant, second a host,
  and a real tab between them.
  A table may carry the results format's own `!test` lines, checked exactly as
  they are there, so a column can be given a unit, a palette or a range
  without a second syntax for it.
- **The extension no longer decides what a file is.** Which reader a file gets
  is worked out from what is inside it, so a table written to `today.log`,
  `metrics.dat` or a file with no extension at all loads exactly as it would
  from `run.tsv` — by drop, from the pickers (the `accept=` filter that hid
  them is gone), from the Files panel, and from **Load all**, where the
  pattern you type is what decides. Only a name that says the bytes are not
  text (`.png`, `.gz`, `.so`) is refused. Going the other way, a floor plan
  called `floor` that opens with `dc DC1` is read as a layout rather than as a
  results file that turns out to hold nothing. A merged group is now named
  after the folder it came from (`runs/*`) rather than `*.tsv`, which was a
  label that lied about files not called that.
- **A stamp is not always a date, and a table is not always tab-separated.**
  The first column may be a plain number counting the passes — `1  host_1  5`
  — and a row with no tab in it is split on runs of spaces. Read strictly,
  such a file fell through to the results format, where the first field is the
  *test name*: every stamp in it became a metric of its own holding one
  sample. The loose reading is safe because the pair is what decides — a
  number in the first field and a name in the second is a shape
  `<test> <target> <value>` does not have — and every results file in the
  repository is now checked against the format it actually is, so loosening
  detection again cannot quietly re-read one that works.
- **A floor plan can be built from the data, on request.** **Build from data**
  in the Structure panel reads one out of the names in *any* loaded results —
  a results target is already a path through a floor plan somebody wrote, rows
  and all: `DH1/A/R01/u05` is a room, a row, a rack and a machine, and
  `wr12r06u15` and `rack01-server05` are read the same way. A domain the hosts
  share is dropped rather than read as racks. Nothing builds one on its own:
  the `.dc` file is what says where the machines are. What is built is an
  ordinary layout (`dc DATA … +generated`) that the editor opens and
  **Download .dc** saves; while it stands it follows new hosts as they arrive,
  **Clear** takes it away, and loading a `.dc` file replaces it with every
  overlay still bound. Replacing a floor plan that came from a file takes two
  clicks. `&build=1` in the URL does the same on load, and the panel also says
  how many targets in the data are not on the floor plan that is loaded.
- **A host may be a flow.** `wr01r01u05 -> wr01r02u09` in the host column
  measures the path between two machines: the sample belongs to where it
  started, with the far end as its `peer=`, which is what **draw measured
  flows** paints and `peer=` filters. `->`, `=>` and `→` all work.
- **Tables in one folder are one dashboard.** One file per host, per metric or
  per hour: a column of the same name in two of them is one metric carrying
  the samples of both. Every other format still keeps a file's metrics to
  itself, and two folders stay two dashboards.
- **Live reload.** A new **Live** panel re-reads every loaded results file on a
  timer, optionally only the **last N records** of each (`tail -n`, with
  headers, comments and `!test` lines kept whatever their age). **Load all** in
  the Files panel loads every file in the open folder matching the name filter
  and then follows the folder, so a file written while the dashboard is up
  joins it and one that disappears takes its samples with it. Nothing reads on
  a timer until it is switched on.
- **A pass can add instead of replacing.** *Add the rows since last time*
  takes only the records a file has gained — found by looking for the end of
  the last read inside this one, the last few records matched as a block — and
  adds them to what is loaded, so the view accumulates past the tail: read the
  last 500 rows every ten seconds, keep the whole hour. A file that cannot be
  lined up (rewritten from the top, or grown by more than the tail being read)
  is replaced instead and the report says so, rather than counting rows twice.
  Past 400,000 accumulated samples on a metric the oldest are dropped, making
  it a rolling window.
- **Every metric prints the name the filter box can take.** A metric is called
  whatever wrote the file, and the filter reads a bare word — so `iperf Mb/s
  (out)` was two terms and a glob, untypeable at the metric it names. Each card
  now shows a **filter as** name (`iperf_mb_s_out`) above **combine**: click it
  to filter by that metric, or type it into a comparison. The original name
  still works where it can be typed; `slug=` on a `!test` line overrides the
  derived one.

- **Licensing and attribution are identical across every repository in the
  suite.** The notice said the same thing eleven slightly different ways —
  different badge text, different `--version` wording, five styles of file
  header, and in places a different holder. It is one form now: the holder is
  `Martin J. Gallagher`, the licence `GPL-3.0-or-later`, `LICENSE` and
  `LICENSES/GPL-3.0-or-later.txt` the same verbatim FSF text everywhere, every
  source file carrying the two-line SPDX header in place of the ten-line
  inline GPL notice, and `dcviz`/`dcadd`/`dcimport` printing the same
  five-line block as every sibling tool. `reuse lint` passes.
- Releasing is one click. `release.yml`'s **Run workflow** button asked for a
  tag to build, which is a thing to get wrong at the one moment nobody wants
  a puzzle. It now takes no input at all: it reads the version out of the
  tree, tags that commit itself, and releases. Pushing a `v*` tag by hand
  still works and does the same thing. Re-running it on a tree whose version
  is already tagged stops on the spot and says to bump, instead of failing at
  the PyPI upload twenty steps later.

## 1.0.1 — 2026-09-16

Documentation and packaging metadata only. The viewer, the file formats and
the tools are byte-for-byte what 1.0.0 shipped; nothing here changes how a
`.dc` or results file loads, and no upgrade is needed to keep one working.

- The README leads with `datacenter-layout-viewer` rather than the old
  `layout_visualizer`, and carries badges: CI, the PyPI version, the Python
  floor, no dependencies, and the licence. Each typed badge is pinned by the
  version section of `tests/run.mjs` to the thing it claims about, so one that
  goes stale fails the suite rather than misleading the front page.
- Per-version `Programming Language :: Python :: 3.x` classifiers (3.9
  through 3.14), which are what PyPI's own filtering reads. 1.0.0 carried
  only a bare `:: 3`, and classifiers reach PyPI only with a release, so
  this is the release that carries them.

## 1.0.0 — 2026-09-15

First versioned release. The project has been in use, and handed over as
bundles, for some time; this is the point at which it gets a number to be
handed over *by*.

### The viewer

- A canvas floor plan of the whole datacenter — rooms, rows, racks, nodes and
  the logical networks between them — that stays interactive at ~256,000
  elements and ~560,000 links (`examples/mega.dc`, 45 lines).
- Any number of simultaneous result overlays, coloured by value, with per-metric
  palettes, units, direction (`higher=bad`), fixed or fitted ranges, and eight
  aggregations over repeated samples.
- **Standardizing**: z-scores per metric or across all of them at once, on a
  shared scale, so two metrics in different units can be compared on one floor.
  The legend reads in σ *and* in real units, values that fall outside the ramp
  are marked rather than clamped silently, and each card says whether σ is a
  fair yardstick for that metric's distribution and whether the sample is big
  enough to say so.
- A filter language (`+gpu`, `kind:rack`, `model=r76*`, `temp_c>70`, `has:iperf`,
  `net:storage`), an inspector, a structure tree, and a files panel.
- A live editor with completions, a syntax reference and a template, which
  re-parses on every keystroke.

### The formats

- `.dc` layouts: indentation for nesting, range expansion (`R[01..06]`,
  `A..D`, `[1..40x2]`, `[1..4,7..10]`), `{placeholder}` substitution, attribute
  inheritance, tags, and network declarations with `scope`, `mode` and `cap`.
- Results: append-only `test target value [key=value ...]`, tab-, comma- or
  space-separated, with `!test` metadata lines; JSON accepted as well.
  `mx export` and `iperf-orchestrator export-overlay` write it natively.

### The tools

- `dcadd` — append samples, merge files, import a CSV column, write metadata.
- `dcimport` — netmesh reports to overlay samples, with `--reduce`.
- **`dcviz serve` (new)** — serves the viewer out of the standard library,
  with `--dir` mounting a directory of layouts at `/files/`. The viewer needs
  a server because browsers block ES modules on `file://` URLs; this removes
  the step of finding one.

### Packaging (new)

- `pip install datacenter-layout-viewer` installs the viewer, `dcviz`, `dcadd`
  and `dcimport` together, with **no runtime dependencies**. Serving a clone
  with `python3 -m http.server` remains equally supported and unchanged.
- `dcadd` and `dcimport` moved to `python/dcviz/`; `tools/dcadd` and
  `tools/dcimport` are shims that run them straight from a checkout, so the
  copy that ships and the copy that runs are one file. Their own `1.0`/`1.2`
  version numbers are retired in favour of the project's.

### Tests

- 836 module assertions (`node tests/run.mjs`) and 55 browser assertions
  driving Chromium (`node tests/browser.mjs`), both with `--strict` so a skip
  is a failure. GitHub Actions runs both on every push and pull request, plus
  a third job that builds the wheel, installs it clean and fetches a page from
  the server it provides.
