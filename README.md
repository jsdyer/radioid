# Radio ID

[Open Radio ID](https://coolcode.ca/radioid/)

<!-- coolcode:guide -->
Find the IC number on a Canadian wireless product. Try 20953-RPI5 to split the label into its company and product numbers, read the published certificate and explore its listed frequencies. Try NX-5700K to find the hardware version in ISED’s February 2023 model index. Check today’s status separately in the Radio Equipment List. The search runs in your browser.
<!-- /coolcode:guide -->

Radio ID searches selected Canadian certificates, manufacturer labels and historical ISED hardware records from February 2023. Check current status in the official Radio Equipment List.

## Maintaining the selection

Read each linked certificate alongside its label before editing `web/certificates.json`. Transcribe the hardware spelling as printed. Retain distinct MHz pairs and individual frequencies from the equipment rows. Omit repeated rows by emission type, broad regulatory headings and power values. The document date describes that copy. Range endpoints need not be band edges.

For manufacturer labels save the public Ubiquiti compliance page, install Beautiful Soup 4 in a local environment, and run `python scripts/import_ubiquiti.py saved.html > candidate.json`. Review the diff against `web/ubiquiti.json`, especially any removed labels, before accepting a revision. The selection covers named access points and selected routers and gateways with a single printed Canadian number. Update the review date and test the source links. Multiple models can legitimately share a number.

## Historical equipment evidence

Innovation, Science and Economic Development Canada (ISED) publishes [Integrating Equipment Certification Information for Spectrum Licences Technical Data Submissions](https://ised-isde.canada.ca/site/certification-engineering-bureau/en/node/141). The historical model file is a partial copy of the February 2023 Site Data Tool available there. It includes client-submitted information. ISED’s [non-commercial reproduction terms](https://ised-isde.canada.ca/site/ised/en/terms-and-conditions#noncommercial) apply. The historical records do not establish current certification or use of the equipment.

Download both linked XLSX files and run `python scripts/import_ised.py first.xlsx second.xlsx > candidate.json`. The importer reads only the shared `TX_model` lookup table and its strings. It skips the site data worksheets and checks that both model dictionaries agree. Never commit the original workbooks. Compare the candidate with `web/ised-2023.json` before replacing anything.

On December 17, 2026 each workbook had the same 702 dictionary rows. Of these, 487 lacked required fields, 75 had unsplit legacy numbers or ambiguous values, and one had a conflicting company code. The remaining 139 rows produced 119 distinct certification number and hardware version pairs. Repeated pairs retain alternate model names. Different hardware versions sharing a number stay separate. Number searches require an exact identifier. A missing match only describes this subset.

Search and diagrams use local files. Only a selected public record key goes in a share link. The ISED links open an independent service and receive no search text.

## Check and publish

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests` and `python3 scripts/build.py`. Serve `dist/` locally with `python3 -m http.server -d dist`. Install the browser test requirements and Playwright Chromium, then run `python3 tests/browser_smoke.py`. Push reviewed files to main. The existing Pages workflow tests and publishes the static build. No secrets or additional scheduled collector are needed.
