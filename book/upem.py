#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Fonts with an em of 1000 units, for LuaTeX: python3 book/upem.py OUT NAME.otf ...

LuaTeX writes a CFF font whose em is not 1000 units at a scaled size: Inter,
whose em is 2048, at 7.7 pt goes into the PDF as 7.7 x 1000/2048 = 3.76 in
its Tf, and the font's outlines are scaled up to match. Every viewer draws
it right, but Lulu's file review reads the 3.76 as the size and says "Some
text in your file is smaller than 5 pt". (A TrueType font such as DejaVu
Sans, em 2048 too, is written at its true size; so is a CFF font whose em
is 1000, such as TeX Gyre Pagella.)

So each NAME is found in the system's font folders and written to OUT under
the same name with its em made 1000 units by fontTools: outlines, advances,
kerning and the rest scaled together, rounded to whole units (half a
thousandth of an em at most). The book's templates load Inter from the
folder LuaTeX runs in (fontspec's Path=./), and it is written at its size.
A font whose em is already 1000 is copied as it is.

Exit status 0 when every NAME is written; 1 when one is not found or cannot
be read; 2 for a mistake on the command line.
"""
import os
import sys

FOLDERS = [
    '/usr/share/fonts', '/usr/local/share/fonts',
    os.path.expanduser('~/.local/share/fonts'), os.path.expanduser('~/.fonts'),
    '/Library/Fonts', os.path.expanduser('~/Library/Fonts'),
]


def font_files(folders=None):
    """Every font file in the folders, by its file name: the first found wins."""
    found = {}
    for top in folders or FOLDERS:
        for root, _dirs, files in os.walk(top):
            for name in sorted(files):
                found.setdefault(name, os.path.join(root, name))
    return found


def convert(job):
    """One font: (name, its em as found, or None, and what went wrong, or None)."""
    name, src, out = job
    from fontTools.ttLib import TTFont
    from fontTools.ttLib.scaleUpem import scale_upem
    try:
        font = TTFont(src)
        was = font['head'].unitsPerEm
        if was != 1000:
            scale_upem(font, 1000)
        font.save(os.path.join(out, name))
        return name, was, None
    except Exception as e:  # a font fontTools cannot read or write
        return name, None, str(e)


def main(argv):
    if len(argv) < 2 or argv[0] in ('-h', '--help'):
        print(__doc__.strip().split('\n\n')[0], file=sys.stderr)
        return 2
    try:
        import fontTools.ttLib.scaleUpem  # noqa: F401  (4.37 and later)
    except ImportError:
        print('upem.py: needs fontTools 4.38 or later (apt install python3-fonttools, or pip install fonttools)', file=sys.stderr)
        return 1
    out, names = argv[0], argv[1:]
    files = font_files()
    status = 0
    jobs = []
    for name in names:
        if name in files:
            jobs.append((name, files[name], out))
        else:
            print(f'upem.py: {name}: not in {", ".join(f for f in FOLDERS if os.path.isdir(f))}', file=sys.stderr)
            status = 1
    # A font takes some seconds (every glyph's outline is rewritten), and
    # each is its own: one process each, as many at once as there are CPUs.
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(max_workers=max(1, min(len(jobs), os.cpu_count() or 1))) as pool:
        for name, was, err in pool.map(convert, jobs):
            if err:
                print(f'upem.py: {name}: {err}', file=sys.stderr)
                status = 1
            else:
                print(f'{name}: em {was} -> 1000' if was != 1000 else f'{name}: em 1000, copied')
    return status

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
