# Releasing

One number for the whole project. A release is a git tag; everything else is
automatic.

## The version lives in two files

`js/version.js` (`VERSION`) and `python/dcviz/__init__.py` (`__version__`).
Two, not one, because no single file is readable from both a browser's module
graph and a Python interpreter — and two readers for one value is the shape of
nearly every bug this repo has had. So it is guarded: the **version** section
of `tests/run.mjs` fails if the two disagree, if either disagrees with what
`dcadd --version`, `dcimport --version`, `dcfabric --version`, `dccompact --version`, `dcplan --version` or `dcviz --version` print, if the
newest `CHANGELOG.md` heading is a different number, or if `pyproject.toml`
stops reading the Python one and starts restating it.

Everything else derives:

| Where | Reads from |
|---|---|
| `pyproject.toml` / PyPI | `python/dcviz/__init__.py` (`[tool.hatch.version]`) |
| `dcadd`/`dcimport`/`dcfabric`/`dcviz --version` | the same, via `dcviz.version_notice()` |
| `tools/dccompact --version`, `tools/dcplan --version` | `js/version.js`; the pip-installed `dccompact` and `dcplan` read `dcviz.version_notice()` |
| The About box in the left panel | `js/version.js`, written in by `js/app.js` |
| The GitHub release notes | `CHANGELOG.md`: every section since the last version with a GitHub release (`.github/release_notes.py`) |
| `README.md`'s "Current version" line | nothing — it is prose, and the only copy a tool cannot derive, so the test suite pins it instead |
| The git tag | checked against the tree, never injected into it |

## What a number means

Semantic versioning against two public contracts: **the file formats** (`.dc`
layouts, `.tsv`/JSON results) and **the command-line tools**. The promise is
about loading: a file that loads with no warning today loads with no warning
on every later version with the same first number. How it is drawn is not
part of the promise, and can get better in a minor version. The JavaScript
modules are internal — read and patch them freely, but their shapes are not
a promise, and a rename in `js/` is not a major bump.

- **Patch** — fixes, documentation, tests and CI: no new syntax, no new
  flags.
- **Minor** — new `.dc` syntax, new result metadata keys, new tool flags,
  new viewer features. Old files still load, and with no new warning.
  **A change to how a file that still loads cleanly is drawn is minor**:
  a rack now standing elsewhere on its tiles, floor now marked that was not.
  Its changelog entry says what draws differently in a file from before,
  and how to get the old drawing back where there is a way.
- **Major** — only when a file that loaded with no warning on the version
  before now fails to load, or loads with a warning or error it did not
  have: a key or value no longer read, or now refused. Also when a tool flag
  is removed or changes meaning. Its changelog entry says how to convert a
  file.

One case is minor however it reads: **a new key** whose name a file had
already used as an attribute of its own. Such a file may now get a warning
for a value the new key does not take, but every new key could do that to
some file, and the changelog entry names the key. The rule dates from 4.0.1
(DV-055). Earlier numbers are not changed: under it, 4.0.0 would have been
3.8.0.

## Every change moves the version

A pull request into `main` carries its own version bump — the four edits
below, at the size the table above gives its change — and its own
`CHANGELOG.md` section. Nothing waits under an "Unreleased" heading for
somebody to remember to number it: that is how ten pull requests once
reached `main` while the About box, `--version` and PyPI all still said
1.0.1.

The **version** job in `.github/workflows/tests.yml` holds pull requests to
it: it fails when the version in the pull request is not greater than the
one on its base branch, and on a push to `main` when the version is not
greater than what `main` had before the push — two pull requests that each
took the same number pass their own checks and are caught there, so rebase
and bump again when `main` moves under one. A change that is only
documentation, tests or CI is still a change, and takes a patch.

A number that is in `main` but not yet tagged is fine — several can pass
before anyone runs the release workflow, which publishes whatever `main`
says. One that is never published on its own says so in its successor's
changelog entry.

## Cutting a release

1. Bump both files, the `README.md` "Current version" line, and add the
   `CHANGELOG.md` entry, `## X.Y.Z — YYYY-MM-DD`. Four edits; the suite names
   any you miss.
2. `node tests/run.mjs --strict && node tests/browser.mjs --strict`.
   The version section is in the first one; it is faster to be told here.
3. Merge to `main`.
4. **Actions → release → Run workflow.** One click, nothing to type.

The workflow reads the version out of the tree, checks that its tag is
free, builds, re-checks that the wheel installs and reports the right
number, and only then tags that commit. It then creates the GitHub release,
with every changelog section since the last release as its notes, and
publishes to PyPI. Tagging last means a run that fails on the way leaves no
tag behind: 1.54.1's run tagged first, then failed its wheel check, and its
tag had to be cleared by hand.

It asks for nothing because there is nothing worth asking. The tag is
*derived* from `python/dcviz/__init__.py`, never typed at it — a release that
takes a typed version will eventually publish one the tree does not carry,
and PyPI never lets a number be reused. The same rule is why re-running the
button on an unbumped tree stops immediately: the tag already exists, so that
version is already out, and it says so rather than failing at the upload
twenty steps later.

A tag is not a release. The notes count a version as released only when it
has a GitHub release, so a tag left by a failed run cannot cut the next
release's notes short. Delete such a tag (`git push origin --delete vX.Y.Z`)
once you are sure it has no release, and bump the version as usual.

Pushing a `v*` tag by hand still works and does the same thing, with the tag
checked against the tree instead of created from it:

```sh
git tag -a v1.0.1 -m 'Datacenter Layout Viewer 1.0.1'
git push origin v1.0.1
```

## PyPI, once — already done

Publishing uses [trusted publishing](https://docs.pypi.org/trusted-publishers/),
so no token is stored in this repository. It was registered once, at
<https://pypi.org/manage/account/publishing/>, and needs nothing further:

| Field | Value |
|---|---|
| PyPI project name | `datacenter-layout-viewer` |
| Owner | `MartinGallagher-code` |
| Repository name | `datacenter_visualization` |
| Workflow name | `release.yml` |
| Environment name | `pypi` |

Kept here because it is the thing to re-check if the `pypi` job ever fails
with `invalid-publisher`: that error means the token was fine and no
publisher matched it, so one of those five rows is off. The run's log prints
the claims GitHub actually sent, which is what to compare them against. The
two easy slips are the repository name (`datacenter_visualization`, the repo
— not the package name) and the workflow, which is `release.yml` and not a
path.

A failed publish loses nothing else: the tag, the GitHub release and the
artifacts are all made before it, so fixing the row and re-running the one
job finishes the release.

## What is *not* versioned

The bundles. Handing the tree over as `merge.sh` packets is a different thing
from releasing it, and the bundles are identified by commit — see
`shared_tools/CLAUDE.md`, which records the packet counts per commit and warns
against quoting an old one. A release tag is a fine thing to bundle *from*
(`git archive v1.0.0`), and saying which tag went out beats saying which
commit did.
