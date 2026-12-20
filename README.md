# Radio ID

[Open Radio ID](https://coolcode.ca/radioid/)

<!-- coolcode:guide -->
Try 6545A-E7 to explore a 6 GHz access point and follow a frequency to Spectrum Explorer. Compare NX-5700K across the February 2023 model index and December 2026 terrestrial submissions. You can also open ISED Radio Equipment List CSV exports in your tab and filter by company or approval year. Check current status in the official list.
<!-- /coolcode:guide -->

Search selected certificates, manufacturer labels and dated ISED equipment records, or open REL export files locally. Check the official Radio Equipment List for current status.

Use the **NX-5700K** preset, then choose **View record** or press Enter in the search field. **Next** and **Previous** switch between matching records, including separate snapshots of the same hardware. **Clear** empties the text search while keeping filters. **All labels** resets them. The record link always refers to the displayed public record. Imported rows have no share link.

## Maintaining the selection

Read each linked certificate alongside its label before editing `web/certificates.json`. Transcribe the hardware spelling as printed. Retain distinct MHz pairs and individual frequencies from the equipment rows. Omit repeated rows by emission type, broad regulatory headings and power values. The document date describes that copy. Range endpoints need not be band edges.

For manufacturer labels save the public Ubiquiti compliance page, install Beautiful Soup 4 in a local environment, and run `python scripts/import_ubiquiti.py saved.html > candidate.json`. Review the diff against `web/ubiquiti.json`, especially any removed labels, before accepting a revision. The selection covers named access points and selected routers and gateways with a single printed Canadian number. Update the review date and test the source links. Multiple models can legitimately share a number.

## Historical equipment evidence

Innovation, Science and Economic Development Canada (ISED) publishes [Integrating Equipment Certification Information for Spectrum Licences Technical Data Submissions](https://ised-isde.canada.ca/site/certification-engineering-bureau/en/node/141). The historical model file is a partial copy of the February 2023 Site Data Tool available there. It includes client-submitted information. ISED’s [non-commercial reproduction terms](https://ised-isde.canada.ca/site/ised/en/terms-and-conditions#noncommercial) apply. The historical records do not establish current certification or use of the equipment.

Download both linked XLSX files and run `python scripts/import_ised.py first.xlsx second.xlsx > candidate.json`. The importer reads only the shared `TX_model` lookup table and its strings. It skips the site data worksheets and checks that both model dictionaries agree. Never commit the original workbooks. Compare the candidate with `web/ised-2023.json` before replacing anything.

On December 17, 2026 each workbook had the same 702 dictionary rows. Of these, 487 lacked required fields, 75 had unsplit legacy numbers or ambiguous values, and one had a conflicting company code. The remaining 139 rows produced 119 distinct certification number and hardware version pairs. Repeated pairs retain alternate model names. Different hardware versions sharing a number stay separate. Number searches require an exact identifier. A missing match only describes this subset.

Searches, diagrams and CSV imports run in this tab. The application does not upload or save imports. Only public record keys appear in share links. ISED links receive no search text. Selecting a frequency passes that published value in MHz to Spectrum Explorer.

## Expand or customize

The [ISED Spectrum Management System downloads](https://ised-isde.canada.ca/site/spectrum-management-system/en/spectrum-management-system-data/download-sms-data) provide national equipment subsets. These have different coverage from the [Radio Equipment List (REL)](https://ised-isde.canada.ca/site/certification-engineering-bureau/en/wireless-program/radio-equipment-list-rel). No complete REL capture is included. Approval, equipment reporting and publication dates have different meanings. Certification alone does not grant operating rights.

### Reproduce the ISED extracts

Download the two daily equipment CSVs and monthly terrestrial ZIP to a directory outside the repository. The URLs, SHA-256 digests, source counts and dates for the reviewed files are in `web/sms-2026-12.json`. ISED replaces the files at those URLs. Match both daily files to the same Last-Modified date and check the monthly edition against ISED’s page. Keep the original filenames and run the following command with the actual dates.

```sh
python3 scripts/import_sms.py /path/to/downloads --devices-date 2026-12-17 --site-date 2026-12-01 > candidate.json
```

| ISED source | Edition | Source rows | Distinct IC and hardware pairs |
| --- | --- | ---: | ---: |
| 6 GHz RLAN Devices | 2026-12-17 | 688 | 130 |
| Certified White Space Devices | 2026-12-17 | 18 | 4 |
| Terrestrial Spectrum Licence Site Data Extract | 2026-12-01 | 2,202,467 | 378 |

For each equipment CSV the importer checks the company code and groups exact certification number and HVIN pairs. It keeps distinct product names and firmware values. [6 GHz fields](https://www.ic.gc.ca/engineering/AFC_Data_Glossary.pdf) 9 and 10 provide the MHz endpoints. Repeated frequency pairs are counted once per model, irrespective of emission and firmware. For example, 6545A-E7 includes 5955–6415 MHz. The [white-space glossary](https://www.ic.gc.ca/engineering/whitespace/WS_Data_Extract_Field_Descriptions.pdf) lists Hz but the published values range from 470 to 602. The importer omits those frequencies pending confirmation of units.

For [terrestrial site data](https://ised-isde.canada.ca/site/spectrum-management-system/sites/default/files/documents/Field%20Descriptions%20-%20Descriptions%20des%20champs_0.pdf), fields AB–AG hold the submitted transmitter and receiver models, manufacturer codes and certification numbers. The importer skipped 944 rows with inconsistent column counts. Of the remaining 4,403,046 equipment sides, 105,868 had missing or invalid data and 109,368 had company conflicts. The remaining 4,187,810 observations produced 378 pairs. No licence holder, contact, site, location or frequency data is retained. These are submitted hardware associations. Several entries may refer to one device family.

### Search or prepare REL exports

Use the [public REL search](https://sms-sgs.ic.gc.ca/equipmentSearch/searchRadioEquipments?lang=en_CA) manually. In Advanced Search, fill both Effective Date fields. For a broad collection clear other filters, record each reported count and download its English CSV. Split a period reaching 5,000 results into shorter non-overlapping periods until **every count is below 5,000**. Finish any interactive verification in the official service. There is no automated search or scheduled collector.

Open one or more files directly in Radio ID. The browser shows the observed approval-date span and removes exact duplicates of the retained fields. It cannot detect a missing search window using these files alone. For a publishable candidate, prepare a private manifest beside the downloads. This example uses illustrative counts for two consecutive inclusive windows.

```json
{
  "from": "2026-11-01",
  "to": "2026-12-15",
  "captured": "2026-12-17",
  "windows": [
    {"from": "2026-11-01", "to": "2026-11-30", "file": "nov.csv", "count": 30},
    {"from": "2026-12-01", "to": "2026-12-15", "file": "dec.csv", "count": 12}
  ]
}
```

Run `node scripts/import_rel.mjs /path/to/windows.json > candidate.json`. Use a zero count and `"confirmedEmpty": true` without a file only for a verified empty search. Gaps, overlapping windows, inconsistent row counts, invalid IDs, truncated rows and out-of-window approval dates stop the import. Confirm whether the search’s Effective Date corresponds to Approval Date before publishing. Even a successful run only reconciles the declared windows and counts. A missing result says nothing about current status.

The parser expects UTF-8 comma, tab or semicolon delimited text with a header row. English HVIN, Certification Number and Approval Date (YYYY-MM-DD) are required. Company Number, Company Name, PMN, HMN and FVIN are optional. Confirm the actual export against the header aliases in `web/rel.mjs` before the first publication. The parser was tested with generated samples using [ISED’s documented results columns](https://ised-isde.canada.ca/site/certification-engineering-bureau/sites/default/files/attachments/2023/Instructions%20on%20how%20to%20use%20the%20Site%20Data%20Tool.pdf), without a live REL CSV. Check any renamed or missing optional columns before accepting a new format.

### Review a candidate

Compare the raw counts, file dates, losses and sample IDs with the original sources and the previous capture. Verify reproduction terms before publication. Keep the raw files and manifest outside the repository. After review, copy the candidate to a new dated JSON file in `web/`, append its relative path in `web/editions.mjs` and retain old captures. Use one capture per source and date. That file also controls page size. Update the documentation and run the checks below. For changes affecting the catalogue, sync the project manifest and guide in the hub before publishing.

## Check and publish

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests` and `python3 scripts/build.py`. Serve `dist/` locally with `python3 -m http.server -d dist`. Install the browser test requirements and Playwright Chromium, then run `python3 tests/browser_smoke.py`. Push reviewed files to main. The existing Pages workflow tests and publishes the static build. No secrets or additional scheduled collector are needed.
