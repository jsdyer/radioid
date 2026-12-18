"""Create a dated Canadian equipment selection from three local ISED SMS extracts."""
import argparse
import csv
import hashlib
import io
import json
import re
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from zipfile import ZipFile

NUMBER = re.compile(r"\d{1,5}[A-Z]{0,2}-[A-Z0-9]{1,11}")
BASE = "https://www.ic.gc.ca/engineering/"
SOURCES = {
    "rlan": "Certified_Standard_Power_Access_Points_6GHz.csv",
    "white": "whitespace/WHITE_SPACE_EQUIPMENT.csv",
    "sites": "SMS_TAFL_Files/Site_Data_Extract_FX.zip",
}
SITE_COLUMNS = [role + "_" + field for field in
                ("radio_model_number", "radio_manufacturer_code", "certification_no")
                for role in ("tx", "rx")]


def sites(reader, counts):
    # Keep only matching, fully specified company, certification and hardware pairs.
    # Never emit station locations, contact details or raw rows, even on failure.
    header = next(reader)
    if len(header) != len(set(header)) or not set(SITE_COLUMNS) <= set(header):
        raise ValueError("Unexpected site data headers")
    cols = [header.index(c) for c in SITE_COLUMNS]
    pairs = set()
    for row in reader:
        counts["rows"] += 1
        if len(row) != len(header):
            counts["wrongWidth"] += 1
            continue
        for role in [0, 1]:
            model, company, number = (row[i].strip() for i in cols[role::2])
            company, number = company.upper(), number.upper()
            if not NUMBER.fullmatch(number) or not model or not company:
                counts["incompleteOrInvalid"] += 1
            elif number.split("-")[0] != company:
                counts["conflictingCompany"] += 1
            elif (model.upper() in {"N/A", "NA", "UNKNOWN", "NONE", "0", "-"}
                  or len(model) > 80 or not re.fullmatch(r"[A-Za-z0-9 ._+()/-]+", model)):
                counts["ambiguousModel"] += 1
            else:
                counts["acceptedSides"] += 1
                pairs.add((number, model))
    return [dict(id=i, model=m) for i, m in sorted(pairs)]


def devices(reader, counts, rlan):
    models = defaultdict(lambda: (set(), set(), set(), set()))
    for row in reader:
        counts["rows"] += 1
        if len(row) != (15 if rlan else 12):
            raise ValueError("Unexpected device file width")
        company, holder = row[:2]
        model, firmware, pmn = row[3:6] if rlan else row[2:5]
        number = row[7 if rlan else 5]
        if (not NUMBER.fullmatch(number) or number.split("-")[0] != company or
                not holder.strip() or not model.strip()):
            raise ValueError("Missing or conflicting device identity")
        holders, names, versions, ranges = models[number, model]
        holders.add(holder)
        if pmn.strip():
            names.add(pmn)
        if firmware.strip():
            versions.add(firmware)
        # White-space units in the glossary disagree with the observed magnitudes.
        if rlan:
            lo, hi = map(float, row[8:10])
            if not 5925 <= lo <= hi <= 7125 or row[12] != "RSS248":
                raise ValueError("Unexpected 6 GHz range or standard")
            ranges.add((lo, hi))
    records = []
    for (number, model), (holders, names, versions, ranges) in sorted(models.items()):
        if len(holders) != 1:
            raise ValueError("Conflicting companies for one model")
        record = dict(id=number, model=model, holder=next(iter(holders)),
                      names=sorted(names), firmware=sorted(versions))
        if ranges:
            record["ranges"] = sorted(ranges)
        records.append(record)
    return records


def capture(kind, path, edition):
    counts = Counter()
    with path.open("rb") as stream:
        digest = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1 << 20), b""):
            digest.update(chunk)
    if kind == "sites":
        with ZipFile(path) as archive, archive.open("Site_Data_Extract_FX.csv") as raw:
            records = sites(csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")), counts)
    else:
        with path.open(encoding="utf-8-sig", newline="") as src:
            records = devices(csv.reader(src, strict=True), counts, kind == "rlan")
    if not records:
        raise ValueError("Empty equipment selection")
    return dict(source=kind, date=edition.isoformat(), url=BASE + SOURCES[kind],
                sha256=digest.hexdigest(), counts=dict(counts, pairs=len(records)), records=records)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--devices-date", type=date.fromisoformat, required=True)
    parser.add_argument("--site-date", type=date.fromisoformat, required=True)
    args = parser.parse_args()
    captures = [capture(kind, args.directory / Path(name).name,
                        args.site_date if kind == "sites" else args.devices_date)
                for kind, name in SOURCES.items()]
    print(json.dumps(captures, ensure_ascii=False, indent=2))
