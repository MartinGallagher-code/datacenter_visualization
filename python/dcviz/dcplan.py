# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Draw a .dc layout's floor plan as a CAD drawing (DXF) or drawing sheets (PDF, SVG).

    dcplan hall.dc -o hall.dxf
    dcplan hall.dc -o hall.pdf
    dcplan hall.dc -o hall.svg

The drawing is made by JavaScript -- js/floorplan.js, the module the viewer's
Export plan control uses, reading the layout with the viewer's own parser --
so this runs it with Node, from the viewer's files this package carries, and
the command line and the viewer write the same file. `dcplan --help` (with
Node installed) has the rest, and so does the README's "dcplan" section.
"""

import shutil
import subprocess
import sys

from . import version_notice
from .serve import static_root

PROG = "dcplan"


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    # The version is the package's, and needs no Node to say.
    if args[:1] in (["-V"], ["--version"]):
        print(version_notice(PROG))
        return 0
    node = shutil.which("node") or shutil.which("nodejs")
    if not node:
        sys.stderr.write(
            "%s: needs Node.js 18 or later, and there is no `node` on PATH.\n"
            "The drawing is made with the viewer's own parser, which is\n"
            "JavaScript. Install Node from https://nodejs.org/ or your package\n"
            "manager -- or open the layout in the viewer (dcviz serve) and use\n"
            "Export plan in the top bar, which needs nothing else.\n" % PROG)
        return 1
    script = static_root() / "js" / "dcplan.mjs"
    try:
        return subprocess.call([node, str(script)] + args)
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    sys.exit(main())
