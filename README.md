# Where’s My Leader?

A searchable map of published visits by world leaders. Each portrait marks the destination country in a report. The small flag identifies the leader’s home country. The archive includes 12 leaders and links to the original sources.

## Run locally

Use Node.js 22.13 or newer.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To get a portable offline copy, run `npm run build` and open **dist/index.html** directly. The file embeds its map, portraits, flags, JavaScript, fonts and styles. When JavaScript is disabled, the production file still shows one dated report per leader with its source. Following a source link requires an internet connection.

- `npm test` builds the site, exercises the offline app in jsdom at two map widths, and checks the report parsers and archive.
- `npm run refresh -- --dry-run` fetches sources and prints the proposed additions without changing the archive. If you set `X_BEARER_TOKEN`, this also calls X.
- `npm run refresh -- --leader in --dry-run` previews one leader. Use an ID from `src/leaders.json`. Omit `--dry-run` to save new entries for that leader.
- `npm run refresh` requests public pages and updates `src/reports.json`. Run the build again after refreshing to update the offline copy.
- `npm run preview` serves the last production build.

## Explore the archive

- **World map** shows one report per leader through the selected date. Use the arrows to step through dates with reports. The wide map also has a timeline with one step per report date, so the distance between steps does not represent elapsed time.
- **Activity** counts individual reports. Combine words from a leader’s name, a destination, the visit purpose or a source domain. For example, try `Modi Florida summit`. The home and abroad counts reflect the search and date cutoff.
- **View on map** opens an earlier visit from a profile. **Original report** returns to the visit you started from. **View latest** appears when a newer report exists for that leader. If two stops share a date, choose the specific visit in Activity or the profile.
- **Back to Activity** restores the previous search, filters and scroll position. Press Escape to close a menu or leave a profile. On phones, **Hide map** gives the visit history more space.

### Compare and export reports

1. Open **Activity** and choose **Reports through**. Set **From** to the earliest day to include. Moving the end date before the start moves both to that day.
2. Choose a **Source** to limit the results to a publisher. Search terms and the **At home** and **Abroad** filters apply within that selection.
3. Select **Newest first** to switch to chronological order. **CSV** downloads all matching reports in the displayed order. The file includes the dates, leader names and roles, home and destination countries, regions where available, visit types, purposes and source URLs.
4. Use **Clear filters** to restore the full archive. The arrow at the bottom of a long list returns to the search field.

For a paper copy, open a profile or filter Activity and use the browser’s Print or Save as PDF command. The print layout expands the full list and includes the source URLs.

### Keyboard controls

| Key | Action |
| --- | --- |
| / | Focus the search field on the map or Activity page |
| Escape | Clear the focused search, dismiss a menu or leave a profile |
| Tab | Move between controls, including the map and portraits |
| Arrow keys | Pan the focused map or step through the focused timeline |
| Shift + arrow key | Pan the map farther |
| + or − | Zoom the focused map |
| Home | Reset the focused map |

The browser remembers your theme and map layer choices when local storage is available.

### Share a visit

On the hosted site, **Copy link** creates a URL for the report. The link includes the leader ID, date and destination country. It omits search terms and URL query parameters. If the clipboard is unavailable, the app selects the URL for manual copying. Local HTML copies hide the copy button. A link opened on a development server only works for people with access to that server.

The URL fragment looks like `#visit=de&date=2026-11-30&country=Vatican+City`. The app opens a report only when all three fields match an archive entry. A link to a missing report opens the default map with a notice.

## Data coverage

The app shows **past reports**. It cannot establish a leader’s present location. The date control selects the newest available report for each leader on or before the chosen day. Older dates can have fewer leaders. The Activity view lists individual reports. Selecting a report opens the profile as of that date.

The initial records are manually summarized from the sources attached to each entry. The importer reads international travel tables on English Wikipedia, the [Indian prime minister’s domestic visits](https://www.pmindia.gov.in/en/pm-visits/?visittype=domestic_visit), and [White House photo captions](https://www.whitehouse.gov/gallery/). Each imported record retains a source URL. The importer uses fixed categories for visit purposes. External text is never rendered as HTML. Wikipedia records are secondary sources and may contain errors. A multi-day visit uses the last listed date. Regional information appears when available. Map markers use country label positions and are offset when crowded.

The importer also checks [PM India news](https://www.pmindia.gov.in/en/news-updates/) for explicit accounts of completed visits and [The Tribune](https://www.tribuneindia.com/news/india/) for published arrival reports. These may appear before an international trip ends. The newspaper parser checks the article lead, publication timestamp, leader name, destination country and purpose. It uses the publication day in Eastern time for US reports and UTC elsewhere. Government summaries use the stated visit end date. Only dated records from 2026 onward are imported. Archive tables and photo captions retain a 48-hour delay after the reported day, allowing for time zones. The site stores no venue coordinates, schedules or routes. International travel records are more complete than domestic coverage. A return home is never assumed.

The archive is append-only by leader, day and destination country. An import cannot replace a manually reviewed entry with the same key. If the same Wikipedia table moves a matching visit by one day, the importer logs both dates and leaves the proposed change for review. Reports with the same date have no reliable time ordering. Check the source links and edit the JSON for corrections. Review the roster in `src/leaders.json` when officeholders change. IDs identify a single individual in this archive. Retain older records under their original ID, and update the flag mapping and source configuration when adding a leader.

## Automated updates

The included GitHub Actions workflow runs every six hours at 25 minutes past the hour UTC and supports manual runs. Once it is on the default branch with Actions enabled, it fetches sources, tests the build, commits changed reports, and saves the standalone site as an artifact. The repository must permit the workflow to write to the default branch. A total source failure leaves the archive intact and fails the refresh. The Actions job summary separates failed pages from pages that returned no matching visits. The log lists each publisher URL so you can investigate a partial failure. The workflow does not publish a public site by default.

To host the refreshed build on GitHub Pages, choose GitHub Actions as the Pages source and set the repository variable `PUBLISH_PAGES` to `true`. Then run the refresh workflow. The optional deployment job uses the tested build directly.

## Credits

Portrait sources, authors and licenses are listed in [the photo credits](src/portraits/credits.json) and in **How it works**.

[World Atlas](https://github.com/topojson/world-atlas) uses public domain [Natural Earth](https://www.naturalearthdata.com/) boundaries. Flag artwork comes from [flag-icons](https://github.com/lipis/flag-icons). Icons are from [Lucide](https://lucide.dev/). The [Inter typeface](https://rsms.me/inter/) is bundled via Fontsource. International trip data links to the contributing [Wikipedia](https://en.wikipedia.org/) articles, available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Optional X link discovery

[X’s developer policy](https://docs.x.com/developer-terms/policy) restricts extracting geographic information from posts for location histories. The opt-in connector searches for links shared by @PMOIndia and @narendramodi. It only passes approved English government release URLs to the importer. No post text, author details or geotags are used to populate the archive. A release must independently describe a completed visit by Modi with dates and a country.

To enable it, set the repository Actions secret `X_BEARER_TOKEN` or export the same environment variable for `npm run refresh`. Keep it out of frontend variables and source files. Each enabled run makes one [recent search request](https://docs.x.com/x-api/posts/search-recent-posts) for up to ten posts and checks at most five government links. [X API charges](https://docs.x.com/x-api/getting-started/pricing) may apply. Without a token the request is skipped. Errors leave the other sources available.
