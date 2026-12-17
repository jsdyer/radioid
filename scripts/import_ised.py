"""Review the model dictionary shared by both ISED Site Data Tool files (February 2023).

Reads no site-data sheets. Prints a candidate JSON file to stdout and counts to stderr.
See README for the source URL, use conditions and review procedure.
"""
from collections import Counter, defaultdict
from pathlib import Path
import json
import re
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

HEADERS = {"A": "TX_model", "B": "Company Number", "C": "Certification Number", "D": "HVIN"}


def dictionary(path):
    with ZipFile(path) as book:
        sheets = ET.fromstring(book.read("xl/workbook.xml")).find("{*}sheets")
        if sheets[1].get("name") != "TX_model":
            raise ValueError("The model worksheet changed. Review both files.")
        sheet = ET.fromstring(book.read("xl/worksheets/sheet2.xml")).find("{*}sheetData")
        strings = ET.fromstring(book.read("xl/sharedStrings.xml"))
        rows = []
        for row in sheet:
            fields = {}
            for cell in row:
                value = cell.findtext("{*}v")
                if value is None:
                    continue
                if cell.get("t") == "s":
                    value = "".join(strings[int(value)].itertext())
                fields[cell.get("r").rstrip("0123456789")] = value.strip()
            if fields:
                rows.append(fields)
    if not rows or rows[0] != HEADERS:
        raise ValueError("Unexpected dictionary columns")
    return rows[1:]


def extract(first, second):
    # Both workbooks embed the same dictionary. Do not concatenate them.
    if first != second:
        raise ValueError("The two model dictionaries differ. Review before importing.")
    counts = Counter()
    groups = defaultdict(set)
    for row in first:
        if not all(row.get(col) for col in HEADERS):
            counts["incomplete"] += 1
            continue
        code, hardware = row["C"], row["D"]
        match = re.fullmatch(r"([0-9]{1,5}[A-Z]{0,2})-[A-Z0-9]{1,11}", code)
        if not match or re.search(r"[,;\n]", hardware):
            counts["legacy, ambiguous or unsupported"] += 1
            continue
        if row["B"] != match[1]:
            counts["company mismatch"] += 1
            continue
        counts["accepted rows"] += 1
        groups[code, hardware].add(row["A"])
    if not groups:
        raise ValueError("No complete model associations")
    records = [
        dict(id=code, model=hardware, aliases=sorted(models - {hardware, code}))
        for (code, hardware), models in sorted(groups.items())
    ]
    return records, counts


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python scripts/import_ised.py A-H.xlsx I-Z.xlsx")
    data, stats = extract(*(dictionary(Path(arg)) for arg in sys.argv[1:]))
    print(dict(stats), len(data), "distinct pairs", file=sys.stderr)
    print(json.dumps(data, ensure_ascii=False, indent=2))
