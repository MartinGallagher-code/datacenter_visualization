# Installing and running it

The viewer is a folder of files that a browser runs. Getting it onto your
screen takes two things: a copy of the folder, and something to serve it
over http. There are two ways to have both, a clone of the repository with
any static file server, or the Python package and its own server, and
neither is better supported than the other. This chapter gives each, says
why a server is needed at all, and then shows the ways of loading files
into the viewer once it is open.

## Why it needs a server {ix="file:// URL; servers!why one is needed"}

The viewer's scripts are ES modules, and browsers refuse to load modules
from a page opened as a `file://` URL. Opening `index.html` straight from
the disk therefore gives a page whose buttons do nothing. After a moment
the page says so itself, in a banner: *The viewer's scripts did not start*,
with the command to serve the folder instead.

The same banner appears for the other common cause, a copy upgraded in
place and viewed through a browser that still holds the old scripts in its
cache. A forced reload, Ctrl+Shift+R (⌘⇧R on a Mac), fetches them again.

The server has nothing to do but hand over files. Nothing runs on it, and
nothing the viewer reads is sent back to it.

## From a clone {ix="clone, running from; http.server"}

A clone of the repository is already the whole viewer. Any static file
server will serve it; Python's own is enough:

```sh
git clone https://github.com/MartinGallagher-code/datacenter_visualization
cd datacenter_visualization
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in a browser. The examples are in the
clone too, under `examples/`, so every address in this book works as it is
written. Stop the server with Ctrl+C in the window it runs in.

In a clone, the command-line tools run from the `tools/` folder with
nothing installed, for example `tools/dcadd`. `dccompact` and `dcplan`
need Node.js 18 or later; the others need only Python 3.

## From the Python package: `dcviz serve` {ix="installing; PyPI package"}

The package `datacenter-layout-viewer` on PyPI holds the same files, every
example, and the tools. It needs Python 3.9 or later and nothing else: it
has no runtime dependencies, and its server is about a hundred lines on
top of Python's own `http.server`.

```sh
pip install datacenter-layout-viewer
dcviz serve
```

`dcviz serve`[]{.ix t="`dcviz`!`serve`"} starts the server on
`http://127.0.0.1:8000/` and opens the viewer in your browser. It also tells the browser what kind of file each
`.dc`, `.tsv` and `.js` file is, which a bare static server on some systems
leaves unsaid. Its options:

| Option | What it does |
|---|---|
| `-p`, `--port PORT` | the port to listen on, or the next free one above it (8000 unless given) |
| `--host HOST` | the address to listen on: `127.0.0.1`, this machine only, unless given; `0.0.0.0` shares it with the network |
| `-d`, `--dir DIR` | a folder of your layouts and results, served at `/files/` |
| `--layout PATH` | open with this layout loaded, a path the server can reach |
| `--results PATH` | open with this results file loaded; may be given more than once |
| `-n`, `--no-browser` | start the server without opening a browser |
| `-q`, `--quiet` | do not log every request |

The viewer's own files live inside the installed package, where nobody
keeps their layouts; `--dir` serves a folder of yours beside them, at
`/files/`, so a layout in it can be opened by its address:

```sh
dcviz serve --dir ~/layouts --layout files/dc1.dc --results files/nightly.tsv
```

Think before sharing with `--host 0.0.0.0`: anyone who can reach that
port can then open the viewer and everything in the folder `--dir` names.
`dcviz path` prints the folder the viewer's files are in, and
`dcviz --version` its version. The same `pip install` puts the other six
tools on the path, each under its own name: `dcadd`, `dcplan` and the rest.

## Loading files {ix="loading files; Load files…"}

The viewer opens empty, on a sheet that says what it is and offers three
ways in: **Write one**, which opens the layout editor ([A first
layout](#a-first-layout)); **Load files…**; and **Open an example**, a list
of the gallery's layouts and the scale test, each with what it is and how
big. From there, a layout and its results arrive in any of four ways.

- **Load files…**, in the top bar, opens the browser's file dialog. Choose
  a layout and its results files together, or one at a time. In Chromium
  browsers the dialog opens in the folder it was last used in.
- **The Files panel**, at the top of the left panel: **Open folder…** keeps
  a folder open beside the drawing. Its layouts and results files are
  listed with their sizes, a click loads one, and a ✓ marks what is loaded.
  Folders inside it open, the path along the top goes back up, `⟳` reads a
  folder again after a file has been added, and the name box takes
  patterns such as `mx*.tsv`. Tick **all files** to list files of any name.
  In Chromium the folder is still open after a reload, behind one click
  that gives the browser permission again; in other browsers it has to be
  chosen again each session.
- **Drag and drop.** Drop files anywhere on the window to load them, or
  drop a folder to open it in the Files panel.
- **The address.** `?layout=` names a layout and `?results=` a results
  file, or several separated by commas, each a path the server can reach:

  ```text
  http://localhost:8000/?layout=examples/gallery/enterprise/server-room.dc&results=examples/gallery/enterprise/results.tsv
  ```

  Such an address can be bookmarked or sent to someone with the same
  files. More parameters open the layout a particular way, from above or
  coloured by a group; [URL parameters](#url-parameters) lists them all.

Whichever way it comes, a file ending `.dc` (or `.layout`) is read as a
layout, and a file with a name that data files are given (`.tsv`, `.csv`,
`.json`, `.log` and the like) as results. A file whose name says neither is read as a layout if its first
line that is not a comment begins with `dc`, `title`, `model` or `apply`,
and as results otherwise. The viewer holds one layout at a time; results
files are added to what is loaded, and one loaded again replaces what it
brought before rather than counting its samples twice.

Every load is reported in the chip at the right of the top bar: a `✓` and a
count when everything arrived as asked, a `⚠` and the number of problems
when something did not. Click it for the
report, which names each file and what it did; a load with a problem opens
the report by itself. A warning from inside a file names the file and the
line.

Two buttons undo a load. **Restart** empties the viewer: no layout, no
overlays, no filter. It asks first if there is something to lose. A reload
of the page would lose the same things, so once you have loaded, written or
changed anything, Ctrl+R (and F5) does nothing but say so, and the browser
asks before the tab is reloaded or closed. A page just as its address
loaded it, untouched, reloads as usual.

## Where to start {ix="examples!to start with"}

The examples in the repository show the viewer at its best, and the
addresses below open them on a server started in the clone, or by
`dcviz serve`, which carries them too. Put each after
`http://localhost:8000/`.

**The gallery** is seven realistic layouts, from a hyperscale hall to one
rack, five of them with results that find something.
[The gallery](#the-gallery) describes each, and **Open an example** on the
empty viewer lists them. To begin with the enterprise server room:

```text
?layout=examples/gallery/enterprise/server-room.dc&results=examples/gallery/enterprise/results.tsv&view=plan
```

**The scale test** is a campus of sixteen halls, about 518,000 elements and
1,150,000 cables, written in 75 lines. It takes some twelve seconds to open
in a desktop browser, and is best left alone on a phone. Add `&view=plan` to
see its halls from above.

```text
?layout=examples/mega.dc
```

**A hall by its floor tiles**, `examples/tiles.dc`, opens seen from above
with `&view=plan` ([the plan view](#from-above-the-plan-view)), and in rows,
as if it had no tiles, with `&tiles=off` ([the tiles
switch](#without-the-tiles-the-tiles-switch)). With `&colorby=role` every
device is coloured by its `role=` ([colour
by](#colour-by-each-device-by-its-group)).

```text
?layout=examples/tiles.dc&view=plan
?layout=examples/tiles.dc&tiles=off
?layout=examples/tiles.dc&view=plan&colorby=role
```

**A file with no tiles, on tiles.** `examples/small.dc` says nothing about
floor tiles; `&tiles=all` draws each of its rooms on tiles all the same, and
`&pack=on` stands its racks, which name no tile, on the free tiles of their
rooms ([every room on its
tiles](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).

```text
?layout=examples/small.dc&tiles=all&pack=on
```

From any tile room, **Export plan** in the **View** menu saves the floor
plan as a drawing to scale, a DXF for CAD or PDF or SVG sheets to print:
see [on paper](#on-paper-the-floor-plan-as-a-drawing-dxf-pdf-and-svg).
