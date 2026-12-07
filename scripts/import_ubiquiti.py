"""Extract candidate model / IC pairs from a saved copy of Ubiquiti's compliance table."""
import json
import re
import sys
from pathlib import Path

def extract(html):
    from bs4 import BeautifulSoup
    found = set()
    for row in BeautifulSoup(html, 'html.parser').select('tr'):
        cells = row.find_all('td')
        if len(cells) != 5 or not cells[0].div:
            continue
        name = str(cells[0].find(string=True, recursive=False) or '').strip()
        model = cells[0].div.get_text(strip=True)
        number = cells[2].get_text(strip=True)
        if (model and re.search(r'access point|router|dream |amplifi|unifi express|cloud gateway', name, re.I)
                and re.fullmatch(r'6545A-[A-Z0-9]+', number)):
            found.add((model, name, number))
    if not found:
        raise ValueError('No product labels matched. Check the table layout.')
    return [dict(model=m, name=n, id=i) for m, n, i in sorted(found)]

if __name__ == '__main__':
    print(json.dumps(extract(Path(sys.argv[1]).read_bytes()), ensure_ascii=False, indent=2))
