# URL parameters

The viewer reads the query string of its own
address[]{.ix t="URL parameters; address!parameters in"} once, as the page
opens. The parameters load files and say how the floor plan is first drawn,
so a link can open a layout, its results and the view that shows them:

```text
http://localhost:8000/?layout=examples/gallery/enterprise/server-room.dc&results=examples/gallery/enterprise/results.tsv
```

Nothing the viewer does afterwards is written back into the address. A link
says how the page opens, not how it was left.

| Parameter | Takes | Left out |
|---|---|---|
| [`layout=`](#url-layout) | the address of a layout | no floor plan |
| [`results=`](#url-results) | addresses of results files, separated by commas | no results |
| [`build=`](#url-build) | any value | no floor plan built |
| [`view=`](#url-view) | `front`, `plan` | `front` |
| [`tiles=`](#url-tiles) | `on`, `off`, `all` | `on` |
| [`pack=`](#url-pack) | `on`, `off` | `off` |
| [`colorby=`, `colourby=`](#url-colorby) | `kind`, `name`, `tag`, or an attribute | none |

- **Names are case-sensitive**: `?View=plan` is not read. A parameter the
  viewer does not know is passed over without a word.
- **`view=`, `tiles=` and `pack=`** are read in any case, with spaces at
  either end ignored. A value outside the list is reported in the load
  report, once the files have loaded, and the default is used.
- **Every setting may be changed on the page** afterwards, with the
  buttons, the View menu or the keys. None of them is kept for next time:
  every page opens as its address says.

## `layout=` {#url-layout}

```text
?layout=examples/tiles.dc
```

[]{.ix t="URL parameters!`layout=`"}The address of one layout, fetched by
the browser. A relative address is read against the viewer's own page, so in
a clone served at its top `examples/tiles.dc` is the file in `examples/`. A
full address on another server works only if that server allows the browser
to fetch from it. The `/` in a path needs no escaping.

- It loads as opening the file does: the load report gives its name, how
  many elements it made, and its warnings. The name is the file's path, read
  from the address: `examples/tiles.dc`.
- **A layout that cannot be fetched** is reported, with the server's answer
  (`404 Not Found`), and nothing else the address names is loaded.
- The [Live](#live-reload-on-a-timer) panel never reads it again: the floor
  plan is not a feed.

## `results=` {#url-results}

```text
?layout=examples/small.dc&results=examples/small-results.tsv
?results=runs/monday/results.tsv,runs/tuesday/results.tsv
```

[]{.ix t="URL parameters!`results=`"}One results file or several, their
addresses separated by commas, each fetched and read as opening it would be:
the text form, JSON or a wide table, decided from what is in it
([Results formats](#results-formats)).

- **Each file is named by its path**, so the two `results.tsv` above are two
  files, and two groups of overlays.
- **Write one `results=`.** A second `results=` in the same address is not
  read; put every file in the first, with commas. A path with a comma in it
  cannot be named here.
- **A file that cannot be fetched** is reported, and the others still load.
- **Without `layout=`**, the overlays load with nothing to paint them on,
  and the Structure panel says so — unless a results file carries the layout
  it was made on, which then loads with it
  ([The run carries its layout](#the-run-carries-its-layout)), or
  [`build=`](#url-build) asks for a floor plan read out of the names.
- **With `layout=`**, the layout in the address stays. A results file that
  carries a different layout is reported as made on another one; a file
  made on this very layout is noted as matching it.
- The Live panel reads these files again on every pass, by fetching their
  addresses again ([below](#url-live-reload)).

## `build=` {#url-build}

```text
?build=1&results=examples/live/room-wr01.tsv
```

[]{.ix t="URL parameters!`build=`"}Reads a floor plan out of the names in
the loaded results, as the **Build from data** button in the Structure panel
does ([Building a floor plan from the data](#building-a-floor-plan-from-the-data)).
That is what makes a link to a folder of tables a dashboard somebody else can
open.

- **Any value but an empty one asks for it**: `build=1`, `build=yes`, and
  `build=0` too.
- **It needs `results=`** that loaded something, and **no `layout=`**;
  otherwise it does nothing.
- The plan built **follows the data**: a host that starts reporting, on a
  timed reload, gets a place without being asked for again.
- If a results file brought its own layout, that layout is drawn, and the
  Structure panel's button asks to **replace the loaded floor plan** before
  building over it.

## `view=` {#url-view}

```text
?layout=examples/tiles.dc&view=plan
```

[]{.ix t="URL parameters!`view=`"}`view=plan` opens with the `layout=tiles`
rooms drawn from above, as the **Front | Plan** switch and the **P** key do
([the plan view](#from-above-the-plan-view)). `view=front`, the default,
draws them from the front.

- Only tile rooms change. In a layout with none, the front view is drawn.
- **With `tiles=off`** there is nothing to draw from above: the front view
  is drawn, and the report says why.
- **With `tiles=all`** every room is a tile room, so `view=plan` draws
  every room from above.
- Any other value is reported, and the front view is drawn.

## `tiles=` {#url-tiles}

```text
?layout=examples/tiles.dc&tiles=off
```

[]{.ix t="URL parameters!`tiles=`"}Sets the **tiles** switch in the View
menu as the page opens ([the tiles switch](#without-the-tiles-the-tiles-switch)):

| Value | Draws |
|---|---|
| `on` (the default) | the rooms the file says `layout=tiles` of on their tiles, as the file says |
| `off` | every room in rows, as if `layout=tiles` were taken out |
| `all` | every room on its tiles, as if every room said `layout=tiles` |

Any other value is reported, and the rooms are drawn as the file says.
`tiles=off` wins over `view=plan`.

## `pack=` {#url-pack}

```text
?layout=examples/small.dc&tiles=all&pack=on
```

[]{.ix t="URL parameters!`pack=`"}`pack=on` opens with the **pack** switch
ticked: in every room drawn on its tiles, the racks with no tile of their
own stand on free tiles of the room
([pack](#every-room-on-its-tiles-and-the-racks-with-none-packed-in)).
`pack=off` is the default. It changes nothing where no room is drawn on its
tiles, which is why the example sets `tiles=all` beside it. Any other value
is reported.

## `colorby=` and `colourby=` {#url-colorby}

```text
?layout=examples/small.dc&colorby=role
```

[]{.ix t="URL parameters!`colorby=`; URL parameters!`colourby=`"}Opens with
every device coloured by a group, as the **Colour by** section's heading
does ([Colour by](#colour-by-each-device-by-its-group)). The value is one of
`kind`, `name` and `tag`, or the name of an attribute without its `=`:
`role`, `model`, `cpu`.

- **Either spelling** works. With both in one address, `colorby=` is read.
- **Write an attribute in lower case**, as the viewer holds it: `Role` is
  not `role`.
- **A value no device has** — an attribute no device carries, or `tag` in a
  layout with no tags — is reported, with the groups the layout does have,
  and every device is drawn plain.
- **Restart** turns it off.

## How they combine

The viewer takes the address in this order:

1. The settings: `view=`, `tiles=`, `pack=` and `colorby=`.
2. The layout, if `layout=` names one. If it cannot be fetched, nothing more
   is loaded.
3. Every file `results=` names, together, each with its own line in the load
   report.
4. `build=`, if the address has no `layout=` and the results brought
   something.
5. The settings are checked against what loaded, and a value that is not
   one, or that cannot be drawn, is reported.

| Together | Gives |
|---|---|
| `view=plan` and `tiles=off` | the front view, and a note saying why |
| `view=plan` and `tiles=all` | every room from above |
| `pack=on` without a room on its tiles | no change |
| `build=` with `layout=` | the layout; `build=` does nothing |
| `results=` without `layout=` or `build=` | the overlays, and no floor plan unless a results file carries one |
| none of `layout=` and `results=` | the empty viewer, with its title block |

**Reloading.** A page just as its address loaded it reloads as ever, and the
reload brings everything back. Once anything has been loaded, built, edited
or set since, Ctrl+R (⌘R, F5) does nothing and says so, and the browser's
own reload button asks first: the address no longer describes what is on the
screen ([Reloading the page](#reloading-the-page)).

**The examples link this way.** Each entry in the empty viewer's **Open an
example** list is an address with `layout=`, and `results=` and `view=`
where the example has them, so it opens exactly as a shared link would.

## `dcviz serve` writes the address {ix="`dcviz`!`serve`"}

`dcviz serve` serves the viewer and opens it in a browser. Given a layout
and results, it opens the viewer at an address carrying them:

```sh
dcviz serve --dir ~/layouts --layout files/dc1.dc --results files/nightly.tsv
# opens http://127.0.0.1:8000/?layout=files/dc1.dc&results=files/nightly.tsv
```

- **`--layout PATH`**[]{.ix t="`dcviz`!`--layout`"} becomes `layout=`.
- **`--results PATH`**[]{.ix t="`dcviz`!`--results`"} becomes `results=`.
  It may be given more than once, and the paths are joined with commas into
  one `results=`, since a second `results=` would not be read.
- **The paths are addresses on that server**, not paths on the disk: the
  viewer's own files are at the top, and the directory given with
  **`--dir`**[]{.ix t="`dcviz`!`--dir`"} is at `/files/`. The server does
  not check them; the viewer reports one it cannot fetch.
- The address is printed on starting, so with **`-n`**[]{.ix t="`dcviz`!`-n`; `dcviz`!`--no-browser`"}
  (`--no-browser`) it can be opened by hand, or sent to someone who can
  reach the server. `--port` and `--host` change the start of it; a busy
  port moves to the next one free above it.

A plain static server works the same way: start it in a clone and write the
parameters into the address yourself.

## Live reload {#url-live-reload}

No parameter turns on reloading. The [Live](#live-reload-on-a-timer) panel
does, and its timer never starts by itself. Once it is on, each pass fetches
every file that `results=` loaded from its address again, as it reads a file
opened from a folder again. A link to tables that a server keeps up to date,
with **reload every N s** ticked, is a dashboard.

Live's settings — the interval, the number of records and the mode — are
kept between visits, and one of them touches a page opened from an address.
**Last N records per file** applies to every way a results file comes in,
`results=` included: while it is set, a file the address names is read from
its end, the way `tail -n` reads it.
