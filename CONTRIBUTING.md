# Contributing

Thank you for helping. Bug reports and ideas are welcome as
[issues](https://github.com/MartinGallagher-code/datacenter_visualization/issues).

## The contributor licence agreement

The Datacenter Layout Viewer is GPL-3.0-or-later, and may also be offered
under commercial licences. So that a contribution can be offered both ways,
every pull request needs its author's agreement to the
[contributor licence agreement](https://github.com/MartinGallagher-code/datacenter_visualization/blob/main/CLA.md).
You keep the copyright in your work. Agree by leaving this line in the
pull request's description (the template has it):

> I have read CLA.md and agree to it for this contribution and my later ones.

Once is enough: it covers your later pull requests too. A pull request
without it is not merged. If you contribute for an employer, check first
that they allow it.

## Making a change

`CLAUDE.md` and `docs/releasing.md` set out the rules, and CI checks them:

- Every pull request raises the version in `js/version.js`,
  `python/dcviz/__init__.py` and the README's "Current version" line, and
  opens `CHANGELOG.md` with that version's own dated section.
  `docs/releasing.md` says which part of the number moves.
- A feature is documented in the README, and new `.dc` syntax also goes
  into the editor's completions and Syntax panel (`js/hints.js`).
- Tests go in `tests/run.mjs` and, for anything on the page,
  `tests/browser.mjs`; both pass with `--strict`.
- The viewer stays static and dependency-free, and the Python package has
  no runtime dependencies.
