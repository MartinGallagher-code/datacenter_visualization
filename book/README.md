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
| `interior.pdf` | the paperback's pages: Crown Quarto (7.44 x 9.68 in), fonts embedded, every picture at 300 DPI or more, the inside margin Lulu asks for at its page count |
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
| Pictures at 300 DPI or more | `figures.mjs` takes them at three pixels to a CSS pixel; `book.lua` never sets one wider than that allows; `check.mjs` measures each, with `pdfimages` |
| Cover: one piece, spine = pages / 444 + 0.06 in, 0.125 in bleed | `check.mjs` `coverSize()`, which the cover is drawn to and checked against |
| A space on the back for the barcode | `tex/cover.latex`: 2 x 1.2 in, white, bottom right |
| Spine lettered from 80 pages | `book.json` `print.spine.textFrom` |
| EPUB 3, checked by EPUBCheck 5, an NCX, no scripts or forms, no links to shops, no picture over 5.6 million pixels | `check.mjs` `checkEpub()` |
| The eBook's copyright page gives its ISBN, without hyphens | `build.mjs` writes it; `check.mjs` looks for it |

## Publishing on Lulu

Publishing is the owner's call, and nothing in this repository does it:
the workflow builds and checks the files and keeps them as an artifact.

1. **Build the edition.** Run **Actions → book → Run workflow** on `main`
   with *edition* ticked, or locally `node book/build.mjs OUT --edition`.
   Read `report.txt`: every check passed, the page count, the spine width.
   Open `interior.pdf` and `cover.pdf` and look at them.
2. **The paperback.** On [lulu.com](https://www.lulu.com), **Create → Print
   Book**: Book, *Crown Quarto*, *Paperback (perfect bound)*, interior
   *Standard Colour*, paper *60# White*, cover finish *Matte* (the cover is
   dark: gloss shows fingerprints). Title, subtitle and author as on the
   cover. **ISBN**: take Lulu's free one (Lulu is then the imprint), or give
   your own. Lulu adds the barcode in the white space on the back.
3. **Put the ISBN in the book.** Write it into `book.json` (`isbn.print`;
   with hyphens is fine), merge that, and build again: the copyright page
   and the back cover now give it. The page count does not change.
4. **Upload.** `interior.pdf` as the interior, `cover.pdf` as *Upload your
   cover* (one-piece). Lulu checks both again; if it complains, the build's
   own check should have caught it, so add the rule to `check.mjs` too.
5. **Order a proof copy** before making it public, and read it: the colours
   of the pictures and the cover, the gutter, the index's page numbers.
6. **The eBook.** **Create → eBook**: upload `book.epub` and
   `cover-front.png`. It takes its own ISBN (`isbn.ebook` in `book.json`,
   written on its copyright page without hyphens), so build once more after
   assigning it.
7. **Price and publish**, and record the edition, its version and its ISBNs
   in `CHANGELOG.md`.

A new edition is a new Lulu project with new ISBNs, not a revision of the
old one, unless only mistakes were corrected.
