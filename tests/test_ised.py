import unittest

from scripts.import_ised import extract


class DictionaryTest(unittest.TestCase):
    def test_inconsistent_workbooks_fail_closed(self):
        with self.assertRaisesRegex(ValueError, "differ"):
            extract([{"A": "one"}], [{"A": "two"}])

    def test_group_by_id_and_hardware_without_filling_in_missing_fields(self):
        row = {"A": "first", "B": "109AB", "C": "109AB-5817", "D": "T3000-8/900"}
        source = [
            row, row, dict(row, A="alias"), dict(row, A="second", D="other"),
            dict(row, B="109XX"), dict(row, C="109AB-5817\n109AB-5818"),
            dict(row, D="X,Y"), dict(row, C="1234567"), {"A": "unmatched"},
        ]
        records, counts = extract(source, source)
        self.assertEqual(len(records), 2)
        self.assertEqual(records[0]["aliases"], ["alias", "first"])
        self.assertEqual(records[1]["aliases"], ["second"])
        self.assertEqual(counts["company mismatch"], 1)
        self.assertEqual(counts["incomplete"], 1)
        self.assertEqual(counts["accepted rows"], 4)
        self.assertEqual(sum(counts.values()), len(source))
