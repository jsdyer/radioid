import sys
import unittest
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from import_sms import SITE_COLUMNS, devices, sites


class SmsTest(unittest.TestCase):
    def test_only_agreeing_pairs_and_no_personal_data(self):
        header = ["extra", *SITE_COLUMNS[::-1]]
        row = ["private", "123-S", "123-S", "123", "123", "receive", "transmit"]
        conflict = row.copy()
        conflict[4] = "789"
        counts = Counter()
        records = sites(iter([header, row, row, conflict, row[1:]]), counts)
        self.assertEqual(records, [dict(id='123-S', model=m) for m in ['receive', 'transmit']])
        self.assertEqual(counts, dict(wrongWidth=1, rows=4, conflictingCompany=1, acceptedSides=5))
        with self.assertRaises(ValueError):
            sites(iter([header[:-1]]), Counter())

    def test_preserve_versions_and_single_frequency(self):
        row = ['123', 'Radio', 'ref', 'model', 'version', 'product', '103', '123-S',
               '5955', '5955', '100', 'emission', 'RSS248', '2', '']
        second = row.copy()
        second[4] = 'other'
        records = devices([row, row, second], Counter(), True)
        self.assertEqual(records[0]['firmware'], ['other', 'version'])
        self.assertEqual(records[0]['ranges'], [(5955, 5955)])
        for malformed in [row[:-1], ['456', *row[1:]], [*row[:8], '6100', *row[9:]]]:
            with self.assertRaises(ValueError):
                devices([malformed], Counter(), True)
