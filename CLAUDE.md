# datacenter_visualization

A static, dependency-free floor-plan viewer (`index.html`, `js/`, `css/`) for
the `.dc` layout format, with result overlays, and the `dcviz` Python package
(`python/dcviz/`) that ships it.

## Every task is a ticket

Everything done here goes through a ticket in `MartinGallagher-code/shared_tools`,
which keeps every project's tickets as files and moves each one Backlog → In Progress
→ Review → Done (Adversarial Test only when the owner asks). Before any change:

1. Attach `MartinGallagher-code/shared_tools` with `add_repo` and push access, and
   clone it. If a clone is already here, pull it instead
   (`git -C <shared_tools clone> pull --ff-only`): a stale clone has a stale
   `CLAUDE.md` and a stale `ticket.py`.
2. Read the "Every task is a ticket" section of its `CLAUDE.md`. It sets out what each
   column requires, and none of it is optional.
3. Open the ticket with the shared_tools clone's script, not a path in this
   repository:

   ~~~bash
   <shared_tools clone>/scripts/ticket.py new datacenter_visualization "Imperative title" --request "the request, in the user's own words"
   ~~~

**Every change moves the version**, however small: a pull request into `main` raises
it in every place it is written and opens `CHANGELOG.md` with that version's own
dated section, never an "Unreleased" heading left for later. CI fails a pull request
whose version is not greater than its base branch's. This file's own section on the
version says where it is written.

The board is private: never link it, or any `claude.ai` page, from this
repository or anything public made from it. Link only to public things.

## Every change moves the version

The owner's rule: **whenever this project changes, the version changes with
it.** A pull request into `main` carries its own bump and its own
`CHANGELOG.md` section — never an "Unreleased" heading left for later.

- Patch for fixes, docs and tests only; minor for new syntax, metadata keys,
  tool flags or viewer features, **and for a file that still loads cleanly
  but is drawn differently** (its changelog entry says what draws
  differently); major only when a file that loaded with no warning now fails
  to load or gets a new warning or error, or a tool flag is removed or
  changes meaning. A new key whose name a file used as an attribute of its
  own is still minor. `docs/releasing.md` has the table (DV-055).
- Four edits, all in the same pull request: `js/version.js`,
  `python/dcviz/__init__.py`, the README's "Current version" line, and a
  `## X.Y.Z — YYYY-MM-DD` section at the top of `CHANGELOG.md`.
  `tests/run.mjs` fails if they disagree.
- Each round of work gets its own number, even on a pull request that already
  bumped once. 1.1.0 and 1.2.0 share one pull request, so 1.1.0 is not
  published on its own. That is fine, and 1.2.0's changelog entry says so.
- The **version** job in `.github/workflows/tests.yml` fails a pull request
  whose version is not greater than its base branch's.
- It also fails a push to `main` whose version is not greater than what `main`
  had before it (two pull requests that took the same number): if `main` moves
  while a pull request is open, rebase and bump again (shared_tools BN-002).
- Publishing is still a person's call: **Actions → release → Run workflow**
  tags whatever `main` says and pushes it to PyPI.

## With every feature

- `README.md` documents it; new `.dc` syntax also goes into the editor's
  completions and Syntax panel (`js/hints.js` — the suite fails if an
  option the editor completes is missing from the panel).
- Tests in `tests/run.mjs` (modules) and, for anything on the page,
  `tests/browser.mjs`. Run both with `--strict` and check the real exit code:
  `node tests/run.mjs --strict; echo $?`.

## The project site

`site/` is the GitHub Pages site (DV-042), published by
`.github/workflows/pages.yml` on every push to `main`. Its pictures are taken
from the examples each time, so a change to the viewer shows there with no
edit to the site. A change to an example the site links to, to an element id
its callouts point at (`SHOTS` in `site/shots.mjs`), or to a README heading
it links to fails `tests/run.mjs`: fix the site in the same pull request.
To look at it: `node site/shots.mjs DIR && node site/build.mjs OUT --shots
DIR`, or `--stub-shots` in place of both for blank pictures in seconds.
Pages must be set to **Source: GitHub Actions** (Settings → Pages), once.

## Bundles

Bundles of this repository are made with the scripts in
`MartinGallagher-code/shared_tools`; read its `CLAUDE.md` before making one.
