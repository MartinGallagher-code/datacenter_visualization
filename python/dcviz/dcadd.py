# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Martin J. Gallagher
"""Append test results to an overlay file.

The overlay file is append-only, so the whole tool is a careful `>>`. Everything
here is optional convenience: writing the lines by hand, or `cat run*.tsv >>
results.tsv`, works exactly as well.

    dcadd results.tsv temp_c DH1/A/R01/u05 61.2
    dcadd results.tsv temp_c DH1/A/R01/u05 61.2 run=nightly host=probe-3

    dcadd results.tsv --stdin temp_c            # "target value" pairs on stdin
    dcadd results.tsv --merge run1.tsv run2.tsv # concatenate whole result files
    dcadd results.tsv --csv fio.csv --test iops --target host --value write_iops
    dcadd results.tsv --meta temp_c unit=C higher=bad min=15 max=95

Every sample is kept. Repeated samples for the same test and target are reduced
in the viewer by whichever aggregation you pick there (mean, max, p95, ...), so
there is never a reason to overwrite or de-duplicate on the way in.
"""

import argparse
import contextlib
import csv
import os
import sys

from . import version_notice

# A field is separated by a tab, a comma, OR a run of spaces, so a comma
# inside one splits it in half when the viewer reads the file back: a target
# "a,b" becomes target "a" with value "b", and a value "1,234" becomes 1.
BAD_CHARS = set(" \t\n\r,")


def clean(field, what):
    text = str(field).strip()
    if not text:
        sys.exit(f"dcadd: empty {what}")
    if any(c in BAD_CHARS for c in text):
        sys.exit(f"dcadd: {what} may not contain whitespace or a comma "
                 f"-- both separate fields: {text!r}")
    return text


def quoted(value):
    """A field value, quoted when it needs to be.

    The reader takes either quote character and has no escape, so the one
    used is the one the value does not contain. A value carrying both cannot
    be written at all, and saying so beats writing something that reads back
    as something else. A bare quote needs the same treatment as a space: an
    unquoted `say"hi"` reads back as `sayhi`.
    """
    if not any(c in BAD_CHARS for c in value) and '"' not in value and "'" not in value:
        return value
    if '"' not in value:
        return f'"{value}"'
    if "'" not in value:
        return f"'{value}'"
    sys.exit(f"dcadd: a value holding a separator and both quote characters "
             f"cannot be written -- the format has no escape: {value!r}")


def keyvalue(pair, what):
    """`key=value`, with the value quoted if it carries a separator.

    Refusing a space here was the old behaviour, and it left `--meta` unable
    to set the one field that almost always needs one: the reader is written
    for `label="Inlet temp"`, the shipped examples use it, the guide tells
    people to write it, and the tool for writing these files could not.
    """
    text = str(pair).strip()
    key, sep, value = text.partition("=")
    if not sep:
        sys.exit(f"dcadd: {what} must be key=value, got {text!r}")
    value = value.strip()
    if not value:
        sys.exit(f"dcadd: {what} {clean(key, what + ' name')!r} has no value")
    return f"{clean(key, what + ' name')}={quoted(value)}"


def append(path, lines):
    if not lines:
        return 0
    new_file = not os.path.exists(path) or os.path.getsize(path) == 0
    needs_newline = False
    if not new_file:
        with open(path, "rb") as fh:
            fh.seek(-1, os.SEEK_END)
            needs_newline = fh.read(1) != b"\n"
    with open(path, "a", encoding="utf-8") as fh:
        if new_file:
            fh.write("# test\ttarget\tvalue\t[key=value ...]\n")
        elif needs_newline:
            fh.write("\n")
        for line in lines:
            fh.write(line + "\n")
    return len(lines)


@contextlib.contextmanager
def reading(path, newline=None):
    """`path` open as text; if it cannot be read, one line naming it."""
    try:
        with open(path, newline=newline, encoding="utf-8") as fh:
            yield fh
    except UnicodeDecodeError:
        sys.exit(f"dcadd: {path} is not UTF-8 text")
    except csv.Error as err:
        sys.exit(f"dcadd: cannot read {path}: {err}")
    except OSError as err:
        sys.exit(f"dcadd: cannot read {path}: {err.strerror or err}")


def sample_line(test, target, value, extras):
    fields = [clean(test, "test name"), clean(target, "target"), clean(value, "value")]
    fields.extend(keyvalue(e, "extra field") for e in extras)
    return "\t".join(fields)


def main():
    ap = argparse.ArgumentParser(
        prog="dcadd",
        description="Append test results to a layout-viewer overlay file.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__.split("\n", 2)[2],
    )
    ap.add_argument("file", help="overlay file to append to (created if missing)")
    ap.add_argument("rest", nargs="*", metavar="ARG",
                    help="TEST TARGET VALUE [key=value ...] for a single sample")
    ap.add_argument("--stdin", metavar="TEST",
                    help="read 'target value [key=value ...]' lines from stdin for TEST")
    ap.add_argument("--merge", nargs="+", metavar="FILE",
                    help="append the sample lines of other overlay files")
    ap.add_argument("--csv", metavar="FILE", help="import samples from a csv/tsv file")
    ap.add_argument("--test", help="--csv: test name for every row (ignored with --test-col)")
    ap.add_argument("--test-col", help="--csv: column holding each row's test name, used instead of --test")
    ap.add_argument("--target", help="--csv: column holding the target element")
    ap.add_argument("--value", help="--csv: column holding the value")
    ap.add_argument("--prefix", default="", help="--csv: string prepended to every target")
    ap.add_argument("--meta", nargs="+", metavar="TEST KEY=VALUE",
                    help="write a !test metadata line (unit, min, max, palette, higher, agg, short, decimals)")
    ap.add_argument("-n", "--dry-run", action="store_true", help="print lines instead of writing")
    ap.add_argument("--version", action="version", version=version_notice("dcadd"),
                    help="show version, copyright and licence, then exit")
    args = ap.parse_args()

    lines = []

    if args.meta:
        test = clean(args.meta[0], "test name")
        pairs = [keyvalue(p, "metadata field") for p in args.meta[1:]]
        lines.append("\t".join(["!test", test, *pairs]))

    if args.rest:
        if len(args.rest) < 3:
            sys.exit("dcadd: a sample needs TEST TARGET VALUE")
        test, target, value, *extras = args.rest
        lines.append(sample_line(test, target, value, extras))

    if args.stdin:
        skipped = []
        for lineno, raw in enumerate(sys.stdin, 1):
            body = raw.split("#", 1)[0]
            parts = body.split()
            if not body.strip():
                continue
            # A line that is not "target value" is a line whose reading is
            # gone. Dropping it in silence made comma-separated input look
            # like an empty file: split() breaks on whitespace, so "u01,61.2"
            # is one token, and every row of it vanished without a word.
            if len(parts) < 2:
                skipped.append((lineno, body.strip()))
                continue
            target, value, *extras = parts
            lines.append(sample_line(args.stdin, target, value, extras))
        if skipped:
            shown = ", ".join(f"line {n}: {t!r}" for n, t in skipped[:5])
            more = f" and {len(skipped) - 5} more" if len(skipped) > 5 else ""
            print(f"dcadd: skipped {len(skipped)} stdin line(s) that are not "
                  f"'target value [key=value ...]' -- {shown}{more}", file=sys.stderr)

    if args.merge:
        for path in args.merge:
            with reading(path) as fh:
                for raw in fh:
                    text = raw.strip()
                    if text and not text.startswith("#"):
                        lines.append(text)

    if args.csv:
        if not (args.target and args.value):
            sys.exit("dcadd: --csv needs --target and --value column names")
        if not (args.test or args.test_col):
            sys.exit("dcadd: --csv needs --test or --test-col")
        delimiter = "\t" if args.csv.endswith((".tsv", ".tab")) else ","
        with reading(args.csv, newline="") as fh:
            for row in csv.DictReader(fh, delimiter=delimiter):
                missing = [c for c in (args.test_col, args.target, args.value) if c and c not in row]
                if missing:
                    sys.exit(f"dcadd: column(s) not in {args.csv}: {', '.join(missing)}")
                value = row[args.value]
                if value is None or not str(value).strip():
                    continue
                test = row[args.test_col] if args.test_col else args.test
                lines.append(sample_line(test, args.prefix + row[args.target], value, []))

    if not lines:
        ap.error("nothing to do -- give a sample, --stdin, --merge, --csv or --meta")

    if args.dry_run:
        print("\n".join(lines))
        return

    try:
        count = append(args.file, lines)
    except OSError as err:
        sys.exit(f"dcadd: cannot append to {args.file}: {err.strerror or err}")
    print(f"dcadd: appended {count} line{'' if count == 1 else 's'} to {args.file}", file=sys.stderr)


if __name__ == "__main__":
    main()
