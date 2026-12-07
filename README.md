# Radio ID

[Open Radio ID](https://coolcode.ca/radioid/)

<!-- coolcode:guide -->
Find the IC number on a Canadian wireless product. Try 20953-RPI5 to split the label into its company and product numbers, read the published certificate and explore its listed frequencies. A manufacturer entry leads back to the original product table. The search runs in your browser.
<!-- /coolcode:guide -->

Radio ID searches a selection of published Canadian certificates and manufacturer labels. Each result identifies its evidence. Check current listing details with Innovation, Science and Economic Development Canada (ISED).

## Maintaining the selection

Read each linked certificate alongside its label before editing `web/certificates.json`. Transcribe the hardware spelling as printed. Retain distinct MHz pairs and individual frequencies from the equipment rows. Omit repeated rows by emission type, broad regulatory headings and power values. The document date describes that copy. Range endpoints need not be band edges.

For manufacturer labels save the public Ubiquiti compliance page, install Beautiful Soup 4 in a local environment, and run `python scripts/import_ubiquiti.py saved.html > candidate.json`. Review the diff against `web/ubiquiti.json`, especially any removed labels, before accepting a revision. The selection covers named access points and selected routers and gateways with a single printed Canadian number. Update the review date and test the source links. Multiple models can legitimately share a number.

Search and diagrams use local files. Only a selected public record key goes in a share link. The ISED links open an independent service and receive no search text.

## Check and publish

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests` and `python3 scripts/build.py`. Serve `dist/` locally with `python3 -m http.server -d dist`. Install the browser test requirements and Playwright Chromium, then run `python3 tests/browser_smoke.py`. Push reviewed files to main. The existing Pages workflow tests and publishes the static build. No secrets or additional scheduled collector are needed.
