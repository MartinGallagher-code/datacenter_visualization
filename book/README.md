# The book

*Datacenter Layout Viewer: A Guide and Reference* — the viewer's manual as
a book, a paperback and an eBook, printed and sold through
[Lulu](https://www.lulu.com). Part I gets a reader from nothing to a floor
plan with results on it; Part II is the guide, a chapter for each thing the
viewer does; Part III is the reference: every key of the layout format,
every column of the results files, every URL parameter, every command and
flag, every key and click, a glossary, and an index to all of it.

It is built from this directory, by the code in this checkout:

```sh
node book/build.mjs OUT
```

writes the three files Lulu takes into `OUT/`:

| File | What it is |
|---|---|
| `interior.pdf` | the paperback's pages: Crown Quarto (7.44 x 9.68 in), fonts embedded, every picture at 300 DPI to 600 PPI, the inside margin Lulu asks for at its page count |
| `cover.pdf` | back, spine and front in one piece, 0.125 in of bleed round it, the spine as wide as the page count makes it |
| `book.epub` | the eBook: EPUB 3, checked by EPUBCheck 5, with an index whose entries are links |

and beside them `cover-front.png` (the eBook's cover, for Lulu's eBook
project), `report.txt` (what was built and what was checked) and `work/`
(everything in between). `--proofs` also writes pages to look at into
`OUT/proofs/`.

The text is licensed CC BY-SA 4.0 (`LICENSES/CC-BY-SA-4.0.txt`, and
`REUSE.toml` says which files): anyone may print it, share it and adapt it.
The code that builds it is GPL-3.0-or-later, like the rest of the project.

## What the build needs

| Tool | On Ubuntu 24.04 | For |
|---|---|---|
| Node 18 or later | `nodejs` | the build |
| Pandoc 3 | `pandoc` | the chapters into LaTeX and EPUB |
| LuaLaTeX, makeindex | `texlive-luatex texlive-latex-recommended texlive-latex-extra texlive-fonts-recommended texlive-plain-generic lmodern` | the paperback and its index |
| The fonts | `fonts-texgyre fonts-inter fonts-jetbrains-mono fonts-dejavu-core` | TeX Gyre Pagella for the text, Inter for headings and the cover, JetBrains Mono for code, DejaVu for the odd character the others lack |
| poppler | `poppler-utils` | the checks on the PDFs, the eBook's cover and the proofs |
| fontTools 4.38 or later | `python3-fonttools` | Inter with an em of 1000 units (`upem.py`), so that Lulu reads its size right |
| Playwright and Chromium | `npm install -g playwright` then `npx playwright install --with-deps chromium` | the pictures |
| Java and EPUBCheck 5 | `default-jre-headless`, and the `epubcheck-5.x.x.zip` from [its releases](https://github.com/w3c/epubcheck/releases) | checking the eBook |

Set `EPUBCHECK` to the unzipped `epubcheck.jar` (or to a command that runs
it). Ubuntu's own `epubcheck` package is version 4, and Lulu asks for 5:
the build refuses it. `.github/workflows/book.yml` installs all of this on
a runner, and is the recipe to follow anywhere else.

Python 3 is used too: the reference is checked against each command's
`--help`, and five of the commands are Python.

## Options

| Option | What it does |
|---|---|
| `--edition` | an edition to publish: the reference must cover everything (below), the pictures must be real, and EPUBCheck must run |
| `--figures DIR` | use the pictures `node book/figures.mjs DIR` took earlier, rather than taking them again (about a minute and a half) |
| `--stub-figures` | grey stand-ins for the pictures, and no browser: for working on the text, never for an edition |
| `--no-epubcheck` | build without EPUBCheck (never with `--edition`) |
| `--proofs` | render pages to `OUT/proofs/` to look at |

A build of the text alone, in about a minute:

```sh
node book/build.mjs /tmp/book --stub-figures --no-epubcheck --proofs
```

## How it is put together

| File | What it does |
|---|---|
| `book.json` | the facts: title, author, edition, ISBNs, the trim and Lulu's rules for it, the chapters in order, and the cover's words |
| `chapters/*.md` | the text, one chapter a file, in Pandoc's Markdown |
| `parts/*.md` | each part's title page |
| `filters/book.lua` | the book's own markup (below), decided once for print and once for the eBook |
| `tex/interior.latex` | the page: Pandoc's LaTeX template for `interior.pdf`, its title and copyright pages |
| `tex/cover.latex` | the cover, drawn in TikZ, its sizes and words filled in by the build |
| `tex/book.ist` | how makeindex sets the index |
| `epub/book.css` | the eBook's look |
| `figures.mjs` | takes the pictures: the viewer in this checkout, in Chromium, on the repository's own examples |
| `coverage.mjs` | the book against the code: examples, links, pictures and the reference's coverage |
| `check.mjs` | the three files against Lulu's rules |
| `build.mjs` | all of it, in order |

Nothing built is committed: every edition is made fresh from the commit it
describes, and its copyright page names that commit.

## Writing

The chapters are Pandoc's Markdown, read as `book/build.mjs`'s `FROM` says:
GitHub's heading ids, no TeX, no smart quotes (write `’` and `—` where they
are meant), no `$` maths.

- **Headings.** A chapter file's `#` is the chapter, `##` its numbered
  sections, `###` and below unnumbered. A part file has one heading,
  `# Title {.part}`. `{.unnumbered}` takes the number off a heading.
- **Links.** A link to another part of the book is to a heading's id:
  `[the plan view](#from-above-the-plan-view)`. In print it becomes its text
  and the page it points to; in the eBook, a link. Ids are GitHub's: the
  heading in lower case, its punctuation dropped, its spaces made hyphens.
  Give a heading `{#its-own-id}` where another chapter links to it by a
  name that must not change. A link to a web page is fine, and in print its
  address becomes a footnote. A link to a file in the repository is not: name
  the file in backticks (`js/floorplan.js`), since a reader of the
  paperback has no repository to click.
- **Examples.** A fenced block's first class says what it is: `dc` (a
  layout, or a part of one), `tsv` (results), `json`, `sh` (commands), or
  `text`. Every `dc`, `tsv` and `json` block is read by the viewer's own
  parser when the book is built, and one that warns fails the build: an
  example in this book is one the viewer takes. Add `.fragment` to a block
  that is a piece of something larger (it is parsed, and its warnings are
  not held against it), and `.warns` to one that is there to show a warning
  (it must give one):

  ````text
  ```{.dc .fragment}
  link data role=server role=tor scope=rack
  ```
  ````

- **Pictures.** `![What it shows.](figures/NAME)`, NAME one of the figures
  `figures.mjs` takes, and every figure it takes is shown somewhere. A new
  picture is a new entry in its `FIGURES`: what to open, what to do, and
  what of the window to keep.
- **Tables** are pipe tables. A cell's text wraps; keep a table to four
  columns or so, as the page is 5.9 inches wide.

## Marking the index

The index is made from marks in the text, so it says where a thing is
explained, not everywhere a word appears. Mark the place a reader should be
sent to: the definition, the section that explains it, the example that
shows it.

| Mark | Indexed as |
|---|---|
| `[floor tiles]{.ix}` | "floor tiles", here |
| `[tiles]{.ix t="floor tiles!pitch of"}` | "floor tiles", sub-entry "pitch of" |
| `[]{.ix t="hot aisle; aisle!hot"}` | two entries, and nothing set in the text |
| `` `footprint=`{.ix} `` | `footprint=`, set as code |
| ``[]{.ix t="`facing=`!on a row"}`` | `facing=`, sub-entry "on a row", the key set as code |
| `## Floor tiles {ix="floor tiles; tiles"}` | the section, under each name |
| `[]{.ix t="aisles" see="hot aisle"}` | "aisles, *see* hot aisle" |

`!` separates the levels (at most three); `;` separates entries. Inside
backticks both are the code's own, so ``[]{.ix t="`!test`!in JSON"}`` is
`!test`, sub-entry "in JSON". A level may mix words and code
(``t="warnings!`facing=` without a row"``), its code set as code. A `t=`
or `ix=` value holds no braces: write `` `{seq}`{.ix} `` in the text
instead. Every
key, kind and `#~` line the editor completes must have an entry of its
own, whose first level is the key as the editor writes it (`` `rack` ``,
`` `footprint=` ``, `` `#~cable` ``), and every flag of every command
an entry under its command (`` `dcplan`!`--paper` ``): the coverage
check (below) looks for them. In print the index gives page numbers; in the
eBook each entry links to the section the mark is in. The two must have the
same entries, and the build fails if they do not.

## The reference and the code: one edition at a time

`node book/coverage.mjs` compares the book with the code in this checkout:

- every line of the editor's **Syntax** panel is in Part III, written as it
  is there;
- every kind, key and `#~` line the editor completes is in the index, and
  every key Chapter 25 documents is one the editor completes;
- every flag every command's `--help` lists is in that command's section of
  Chapter 29, and in the index under it.

The suite (`node tests/run.mjs`) reports what is missing and does not fail
on it: a pull request that adds a key is not held up by the book. An
edition is: `node book/build.mjs OUT --edition` fails until the reference
covers the code it describes, so an edition is complete for its version.
The book's own consistency — examples the viewer reads without a warning,
links that land, pictures that exist and are all used — fails the suite at
once, because nothing outside the book can break it but the book.

An edition describes one version of the viewer, and says so on its cover,
its spine and its copyright page. A new edition is worth making when the
viewer has changed enough that a reader of the last one would be misled;
`book.json`'s `edition` names it.

## Lulu's rules, and where each is kept

| Rule | Where the build keeps it |
|---|---|
| Crown Quarto trim, 7.44 x 9.68 in | `book.json` `print.trim`; `check.mjs` reads the PDF's page size |
| 32 to 800 pages | `check.mjs` |
| Inside margin by page count: nothing extra to 60 pages, +0.125 in to 150, +0.5 to 400, +0.625 to 600, +0.75 past that | `book.json` `print.gutter`; the build sets the margin for the page count it comes to, a sixteenth of an inch wider than Lulu's least so that punctuation hung past a line's end stays clear of it, and builds again if that changes the count |
| 0.5 in safety margin | `check.mjs` finds every word on every page and fails one closer to the edge |
| Fonts embedded | `check.mjs`, with `pdffonts` |
| Pictures at 300 DPI or more | `figures.mjs` takes them at three pixels to a CSS pixel; `book.lua` never sets one wider than that allows; `check.mjs` measures each as placed, with `pdfimages` |
| Pictures at most 600 PPI (Lulu's file review flags more; optional) | `figures.mjs` keeps each print copy to 400 PPI across the narrowest text width (2151 px), and the floor-plan drawing to 600 (3226 px); `check.mjs` fails one over 600 as placed |
| Lines at least 0.14 pt (Lulu's file review flags thinner) | the page's own rules are 0.4 to 0.8 pt. Every figure is a PNG, as a PDF page placed as a picture prints its lines at the scale it is placed and `check.mjs` cannot measure them there, so `book.lua` places none. A floor plan drawing is set at about a third of its size, so `figures.mjs` `printSheet()` widens each of its lines to print at 0.16 pt or more before it is made a picture. `check.mjs` reads every line width the pages set and fails one under 0.14 pt, and fails a picture placed as a PDF page |
| Text at least 5 pt (Lulu's file review flags smaller; optional), and small text at least 6 pt (Lulu's advice) | the smallest text in the interior is the code's marks where a line wraps, about 6 pt and 7 pt (`tex/interior.latex`), and nothing on the cover is under 6 pt (`tex/cover.latex`). Inter's em is 2048 units, and LuaTeX writes a CFF font whose em is not 1000 at a scaled size (Inter at 7.7 pt went in as 3.76), which Lulu's review reads as the size; so `upem.py` gives the build a copy of each Inter file with an em of 1000 units, outlines and spacing scaled with it, and the templates load those (`Path=./`). `check.mjs` reads the size every run of text is set at, in both PDFs, and fails one under 5 pt |
| Cover: one piece, spine = pages / 444 + 0.06 in, 0.125 in bleed | `check.mjs` `coverSize()`, which the cover is drawn to and checked against |
| The ISBN's barcode on the back of an uploaded cover: EAN-13, black on white, 2.5 x 1.7 in with 0.25 in of white padding, bottom right, at least 0.25 in from any edge (Lulu adds one only to covers made in its own cover tool) | `build.mjs` `barcodeTikz()` draws it from `isbn.print` into the box `tex/cover.latex` leaves; `check.mjs` finds the ISBN over it |
| An ISBN-13 that is real: 978 or 979, and its check digit right; the paperback's and the eBook's different | `build.mjs` refuses `book.json` otherwise (`isbnFaults()`) |
| Spine lettered from 80 pages | `book.json` `print.spine.textFrom` |
| EPUB 3, checked by EPUBCheck 5, an NCX, no scripts or forms, no links to shops, no picture over 5.6 million pixels | `check.mjs` `checkEpub()` |
| The eBook's copyright page gives its ISBN, without hyphens | `build.mjs` writes it; `check.mjs` looks for it |
| The eBook's cover: JPG or PNG, 625 x 1000 to 10,000 x 10,000 px, at most 5 MB | `build.mjs` cuts `cover-front.png` from the front of `cover.pdf`, 1800 px wide |

## Publishing on Lulu

Publishing is the owner's call, and nothing in this repository does it:
the workflow builds and checks the files and keeps them as an artifact.

**The first edition** is on Lulu as a paperback (ISBN 978-0-557-45829-5)
and an eBook (ISBN 978-0-557-45814-1), built at version 4.0.3 from DV-053's
branch: it describes the 4.0 viewer, with the hot floor and `apply` rules.
(The commit is named here once the edition is built from it.) A file Lulu
asks for again is built from that commit (a branch made at it, then **Run
workflow** on that branch with *edition* ticked), not from `main`, which
moves on. An edition built from a later `main` is a new edition, and takes
ISBNs of its own.

1. **Build the edition.** Run **Actions → book → Run workflow** on `main`
   with *edition* ticked, or locally `node book/build.mjs OUT --edition`.
   Read `report.txt`: every check passed, the page count, the spine width.
   Open `interior.pdf` and `cover.pdf` and look at them.
2. **The two projects, and their ISBNs.** On [lulu.com](https://www.lulu.com),
   **Create a Project**, once for the paperback (*Print Book*) and once for
   the eBook (*Ebook*):
   - **Start:** goal *Publish Your Book*. *Global Distribution* is what
     reaches Amazon (and Lulu's other retailers: there is no choosing them
     one by one here), and adds a one-time 4.99 USD fee at checkout. Untick
     *Lulu Bookstore* to keep the book off Lulu's own shop. Title as on the
     cover, language English, category *Computers & Technology*.
   - **Copyright:** the subtitle, the edition statement (`book.json`'s
     `edition`), the author *By (author)*, *Creative Commons* with
     *ShareAlike* ticked, the year; then **Use a free ISBN → Get a Free
     ISBN** (Lulu is then the imprint, for good), or give your own. Each
     project takes its own ISBN. Lulu locks the title, subtitle, author,
     edition, imprint, ISBN and the book's specification once the book is
     in distribution.
3. **Put the ISBNs in the book.** Write them into `book.json`
   (`isbn.print`, `isbn.ebook`; with hyphens is fine), and build again: the
   copyright pages give them, and the back cover now carries the
   paperback's barcode, which the build draws (Lulu adds one only to covers
   made in its own cover tool). The page count does not change. The build
   refuses an ISBN whose check digit is wrong.
4. **Upload.** In the paperback's **Design** step, `interior.pdf` first (the
   page count and so the cover's size come from it), then the specification:
   *Standard Color*, *60# White — Uncoated*, *Paperback Perfect Bound*,
   *Matte* (the cover is dark: gloss shows fingerprints). Then `cover.pdf`
   as *Upload Your Cover* (one piece); the dimensions Lulu gives there must
   be `report.txt`'s. Lulu checks both again; if it complains, the build's
   own check should have caught it, so add the rule to `check.mjs` too.
5. **Order a proof copy** before making it public, and read it: the colours
   of the pictures and the cover, the gutter, the index's page numbers.
6. **The eBook.** In the eBook project's **Design** step, upload `book.epub`
   and, as its cover, `cover-front.png`. Its ISBN is `isbn.ebook`, written
   on its copyright page without hyphens. Once the EPUB is in, Lulu asks for
   an **Accessibility Declaration** (the European Accessibility Act, for
   sales in the EU): *Yes* is the publisher's own legal statement that
   someone has checked the eBook against WCAG 2.0 AA, so answer *No* until
   someone has.
7. **Details**, on each project: the description is `book.json`'s `blurb`,
   its paragraphs separated by a blank line (945 characters, no links);
   BISAC *COMPUTERS / Data Visualization*, *COMPUTERS / Networking /
   Hardware* and *COMPUTERS / System Administration / General*; audience
   *Professional and Scholarly*. Give the keywords one at a time (a word or
   phrase, then Return): typing a list into the box makes a keyword at every
   keystroke.
8. **Price and publish**, and record the edition, its version and its ISBNs
   in `CHANGELOG.md`. The paperback's price can be set only once its Design
   step is done. Lulu's calculator (lulu.com/pricing, December 2026) gives:
   - **Paperback:** 19.58 USD to print 310 pages in the specification above.
     Through Global Distribution the retailer keeps half the list price, so
     the lowest price Lulu allows is 39.16 USD, and each copy earns
     0.8 x (half the price - 19.58): 0.33 USD at 39.99, 4.33 USD at 49.99.
     A copy sold on Lulu's own shop earns more (24.33 USD at 49.99), but
     that is off here.
   - **eBook:** a 0.99 USD fee, then a share that varies by retailer: at
     14.99 USD a sale earns 4.73 USD on Kindle and 9.44 USD on Apple Books;
     at 9.99 USD, 3.15 and 6.29. Kindle allows 1.99 to 75 USD.

A new edition is a new Lulu project with new ISBNs, not a revision of the
old one, unless only mistakes were corrected.
