# Live dashboards {#live-reload-on-a-timer ix="Live panel; dashboards"}

The **Live** panel (left, under Files) turns loaded files into a dashboard:

- **[reload every N s]{.ix t="Live panel!reload every N s"}** — re-reads every loaded results file on a timer. The
  same reader and the same rules as opening one by hand, so a file being
  appended to replaces what it brought last time instead of counting its rows
  twice. A pass still running when the next is due is simply the pass that is
  running: they never overlap.
- **[last N records per file]{.ix t="Live panel!last N records per file"}** — reads only the end of each file, the way
  `tail -n`{.ix t="tail -n"} does, so a log that grows all day stays the size of what is on
  screen. Headers, comments and `!test` lines are kept whatever their age —
  losing them would take the column names and units with them. Empty means the
  whole file.
- []{.ix t="Live panel!replace or append"}**replace what it brought** / **add the rows since last time** — what a pass
  *does* with what it reads.

  *Replace* reads each file again from scratch: the file is the truth, which
  is what a file rewritten in place needs, and what stops a growing log from
  counting its rows twice.

  *Append* takes only the records that were not in the last read and adds them
  to what is loaded — so the view accumulates past the tail, which is the
  point: read the last 500 rows every ten seconds, keep the whole hour. Where
  the new read starts is found by looking for the **end of the last read
  inside it** (the last few records, matched as a block, since one row is not
  an identity — a table on a timer writes the same line twice the moment two
  passes measure the same values). A file that cannot be lined up — rewritten
  from the top, or grown by more than the tail being read — is *replaced*
  instead and the report says so, because taking rows that cannot be lined up
  would count some of them twice. Past 400,000 accumulated samples on a metric
  the oldest are dropped as new ones arrive, making it a [rolling window]{.ix}.
- **[Reload now]{.ix}** — one pass, on demand.
- **[Load all]{.ix t="Load all; Files panel!Load all"}**, in the Files panel, loads every results file in the open
  folder matching the name filter (`*.tsv` by default) and then **follows that
  folder**[]{.ix t="folders, followed"}: on each pass it is listed again, so a file written while the
  dashboard is up joins it, and one that disappears takes its samples with it.
  The × beside the watched folder in Live stops that; nothing already loaded
  is unloaded.

[]{.ix t="Files panel!reloading files"}Files opened through the folder browser reload best — the browser hands over a
handle that reads the file as it is now. Files chosen through the plain file
input are re-read by path, which works until the file is replaced rather than
appended to; a file that cannot be re-read is named in the panel rather than
quietly left stale.
