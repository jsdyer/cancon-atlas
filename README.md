# CanCon Atlas

[CanCon Atlas](https://coolcode.ca/cancon-atlas/) · [CoolCode](https://coolcode.ca/)

Explore Canadian music by decade, language or artist. Compare published CanCon flags for recordings with the same title, or open a random match.

The decade buttons count recordings that match the other filters. Choose a decade again to clear it. Open a title and use Previous match or Next match to move between recordings, even across index pages. Link to this recording preserves the source edition, row and filters.

<!-- coolcode:guide -->
Open the playing time chart to compare release decades and select one to inspect its recordings. Choose Different flags to find identical artist and title labels with both Yes and No CanCon rows. Choose the matching date and duration filter to narrow the list. Read the CRTC clarification for Classified’s 3 Foot Tall. The Duration filter separates supplied times from rows where the CRTC file says 00:00. The Atlas labels these unknown and keeps the raw values in downloads. Try French-language selections, narrow by decade and open a random match.
Try Corey Hart’s Never Surrender. Select a Canadian number-one date to open the exact RPM listing in Chart Time Machine or take the artist to Setlist Atlas.
<!-- /coolcode:guide -->

The [mixed decisions index](https://coolcode.ca/cancon-atlas/mixed-decisions/) regenerates with every build. It groups exact nonempty artist and title labels across the full edition before applying interactive filters. Matching labels can cover different recordings. The file records flags without the reasons behind them. Random selection gives every matching row equal probability, so recordings with many rows appear more often.

## Reading a split flag

The [December 23 clarification](https://coolcode.ca/cancon-atlas/mixed-decisions/#classified) follows seven ISRCs from the October 22, 2026 CSV, rows 131–137. The CRTC radio monitoring team confirmed in writing that all seven qualify as Canadian and that a system error had removed some flags. The Atlas keeps source labels and counts intact. A matching artist, title and one of those seven codes trigger a separate note, including a `clarifications` entry in filtered JSON downloads. The page recounts each code at build time. Missing or duplicate records stay unresolved. A new code for that title receives no automatic decision.

The [matching date and duration filter](https://coolcode.ca/cancon-atlas/?group=same#index) uses exact artist and title, a full valid release date and a positive minute:second duration. A group must include both Yes and No before filters are applied. The October 22 file has 12 such groups across 109 rows. Shared fields do not establish a recording’s identity. Different recording locations can affect eligibility. See the [CRTC’s MAPL criteria](https://crtc.gc.ca/eng/info_sht/r1.htm).

The build adds the dated note and matching keys to the deployed status file under `atlas`. Edit the reviewed ISRCs in `scripts/discovery.py` only after confirming the scope with the CRTC. The source archive stays unchanged.

## Follow a credit

The browser loads Chart Time Machine’s fixed Canadian number-one index from CoolCode and links each date whose full title and artist match after case and Unicode normalization. The date alone opens the listing. Several CRTC versions can match a credit, so no particular ISRC is inferred. The CRTC results remain available if the RPM file is offline. Dates come from Wikipedia contributors via [Chart Time Machine](https://github.com/jsdyer/charttimemachine#sources-and-interpretation) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Album links carry only the published artist label and Canadian store code in the fragment. Choose Find artists in Setlist Atlas to submit the search to Apple.

## Playing time by release decade

The chart follows every index filter except decade. Each source row has equal weight. For positive minute and second values we sort seconds and interpolate at ranks `(n-1) × p` for p of 0.25, 0.5 and 0.75. Labels round to the nearest second. The chart shows the usable count alongside all matching rows in each decade. It cannot measure listening patterns or establish a change across all released music. Open [the chart](https://coolcode.ca/cancon-atlas/#playing-time) or filter by language first.

## Exploring the music index

The first edition contains 19,687 CRTC selection rows dated October 22, 2026. The CRTC marks 16,818 as Canadian and 2,869 as non-Canadian. Search for Sloan and open “COAX ME” to switch between published ISRCs for recordings that share the same artist label and title. An ISRC identifies a recording. Different versions and alternate identifiers are retained as published. The detail panel gives the CSV row number, release date, duration, content category and emerging status. Most searches match words across the title, artist and ISRC together. Download all matching records as JSON, including source row numbers and filters. The view URL records the selected filters. Filters work on the complete edition and the table displays 30 rows at a time.

The source lists the majority language of each selection. The initial edition contains 43 rows with no language. All emerging-artist values in this edition read N/A. These values are displayed as supplied. The database does not publish a province of origin or counts of actual radio plays.

## Reading durations

The CRTC dictionary defines duration for the specific version. It gives no special definition for 00:00. We therefore treat the playing time as unknown and distinguish it from an empty field. A different recording can have a different runtime. Never substitute a duration from a neighbouring row. JSON keeps the source Duration string with a separate interpretation note.

In the October 22, 2026 edition the English CSV and XLSX duration columns match throughout. Of 19,687 rows, 12,891 contain 00:00 (10,958 Yes and 1,933 No). The 5th Dimension example has 23 such rows out of 29. CSV row 926 gives 00:00 for DEB790323100. Row 935 gives 04:49 for USAR10001747. The workbook adds a title line, so its row numbers are one higher. Recheck the dictionary if the format changes. The [duration explanation](https://coolcode.ca/cancon-atlas/mixed-decisions/#duration) recalculates the counts with each build.

## Source and release

[CRTC music dataset and downloadable dictionary](https://open.canada.ca/data/en/dataset/086cf10b-d8d3-4c11-8bc2-60b4769d50db). Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

The monthly importer discovers the latest dated English CSV in Open Canada, validates the header and full-row count, and writes a compressed edition. The static build expands it once. Filtering runs locally. Shared URLs include the search terms. A dated recording link includes the source row and edition because row positions can change across releases.

## Development

Run `python scripts/refresh.py` to retrieve public data, `node --test tests/*.test.mjs` and `python -m unittest discover -s tests` to test, and `python scripts/build.py` to build offline. Serve `dist/` over HTTP. GitHub Actions exercises the main user interaction on Chromium before publishing to Pages. A scheduled import that fails validation does not replace the published edition.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/cancon-atlas/actions) with the [published freshness data](https://coolcode.ca/cancon-atlas/data/status.json).
<!-- /schedule-reliability -->
