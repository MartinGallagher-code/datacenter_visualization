# Preface {.unnumbered}

This book is for the people who plan, build and run data centres: the
engineer laying out a new hall, the network engineer wiring a fabric, the
operator asked which rack is running hot and where it stands. It assumes
you are at home in a text editor and know what a rack, a row and a top of
rack switch are. It does not assume you write programs. Some chapters show
a command to type at a shell; each is given whole, to be copied as it is.

The Datacenter Layout Viewer draws a data centre from a plain-text file.
One file, a layout, says what is where: the site, its rooms, the rows in
them, the racks in the rows, every device in its slots, and the networks
that join them. The viewer draws that file from the front, rack by rack,
and, for a room laid out by its floor tiles, from above as a floor plan to
scale. A second file, of results, says how things are doing: a temperature,
a rate, a verdict, one reading a line. The viewer paints those readings over
the drawing as overlays, as many at once as you like, so the hot rack, the
slow link and the failed burn-in stand out from across the hall. It runs in
a web browser from a folder of static files, and nothing you open in it is
sent anywhere.

### How the book is organised

**Part I, Getting started** (chapters 1 to 5), takes you from nothing to a
floor plan with results on it. [What the viewer is](#what-the-viewer-is)
describes what it draws and tours its window; [Installing and running
it](#installing-and-running-it) gets it onto your screen; [A first
layout](#a-first-layout) writes a small hall from an empty editor, nine
lines long; [Loading results](#loading-results) paints readings over a
layout and reads them back; and [The gallery](#the-gallery) walks through
seven realistic layouts that come with the viewer, from a hyperscale hall
to one rack in an office cupboard.

**Part II, The guide** (chapters 6 to 23), has a chapter for each thing the
viewer does: describing a site, arranging the front view, floor tiles and
the racks on them, the floor itself, drawings on paper, networks and their
cables, capacity and cable load, device models, the load generator,
measured results against the model, results files, the tools that write
them and how to convert your own, bringing data in, writing a layout
shorter, live dashboards, and the viewer's panels. Read the chapter for the
job in hand; each points to the others where they meet.

**Part III, The reference**, is for looking things up:

- [Syntax at a glance](#syntax-at-a-glance) (chapter 24), every line the
  editor's Syntax panel offers;
- [Keys, A to Z](#keys-a-to-z) (chapter 25), every key a layout line takes;
- [The detail lines](#the-detail-lines) (chapter 26), the lines at the end
  of a layout that begin `#~`;
- [Results formats](#results-formats) (chapter 27), every form of results
  file the viewer reads;
- [URL parameters](#url-parameters) (chapter 28), what the viewer's address
  can ask for;
- [Commands](#commands) (chapter 29), every command-line tool and its flags;
- [Keyboard and mouse](#keyboard-and-mouse) (chapter 30), every key and
  click;
- [Files in the repository](#repository-layout) (chapter 31), what each
  file in the project is for;
- [Glossary](#glossary) (chapter 32), the words this book uses;

and then the index, which sends you to the place each thing is explained.

### Conventions

- **Text you type, and text in a file**, is set in a monospaced type:
  `examples/small.dc`, `rack R[01..12] u=42`, `python3 -m http.server`.
  Longer examples stand on their own, as they would be written in the file.
- **A key** is written with its `=`, as it appears on a line: `footprint=`,
  `u=`, `role=`. **A tag** is written with its `+`: `+switch`.
- **Buttons, panels and menu items** are named in bold as the viewer
  labels them: **Load files…**, **Edit layout**, the **Overlays** panel.
- **Ctrl** stands for **⌘** (Command) on a Mac, as in Ctrl+Z, and **Alt**
  for Option. Ctrl+Space, which opens the editor's completions, is Ctrl on
  every system.
- **The viewer** is the page in the browser: `index.html` and the scripts
  and styles beside it. **A layout** is a `.dc` file, or the text in the
  viewer's editor, that describes a site. **A results file** is a file of
  readings, normally `.tsv`. **An element** is anything a layout line makes:
  the site, a room, a row, a rack, a device.
- **Paths** in examples are relative to the top of the repository, where
  the viewer's `index.html` is: `examples/gallery/hpc/cluster.dc`.

### How the book is kept true

Every layout, results file and JSON example in this book is read by the
viewer's own parser when the book is built, and the build fails if one that
should be clean gives a warning, or one that is there to show a warning
gives none. Every picture is taken from the viewer, in the same checkout,
on the repository's own examples, when the book is built: none is drawn by
hand and none is kept from an earlier version. So the book describes the
version of the viewer named on its copyright page, as it was on the day the
book was made. A later version may differ; the repository's `README.md` and
`CHANGELOG.md` say how.

The text was drafted with the help of an AI model from the project's own
documentation, and the build checks it against the code each time the book
is made.

The viewer, its tools and the source of this book are at
<https://github.com/MartinGallagher-code/datacenter_visualization>.
