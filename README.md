# Where’s My Leader?

A searchable map of published visits by world leaders. Each portrait marks the destination country in a report. The small flag identifies the leader’s home country. The archive includes 12 leaders and links to the original sources.

## Run locally

Use Node.js 22.13 or newer.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To get a portable offline copy, run `npm run build` and open **dist/index.html** directly. The file embeds its map, portraits, flags, JavaScript, fonts and styles. When JavaScript is disabled, the production file still shows one dated report per leader with its source. Following a source link requires an internet connection.

- `npm run validate` checks reports, leader IDs and portrait credits. This check also runs before each build.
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

### Save reports for later

Choose **Save** on a profile, an earlier timeline entry or an Activity card. Two destinations on the same day can be saved separately. Select **Saved** on that report to remove it. If you remove a report while browsing the saved list, **Undo** restores it.

- Open **Activity** and select **Saved** to apply your existing search and filters to your saved reports. The number beside Saved counts all saved reports. The Activity total counts the ones matching the filters.
- Choose **View saved reports** on a profile to see the full list across all dates. In Activity, **Summary** and **CSV** work on the filtered selection. Saved exports use a `saved-` filename prefix.
- Selections stay in browser storage on this device. Other tabs on the same site see changes. Clearing site data removes the list. If the browser blocks storage, export before closing or reloading the page.
- The app leaves saved selections out of URLs. **Copy filters** is hidden in the saved view. Reloading an Activity link restores the public filters. Select **Saved** again to apply your local list.

### Read the Activity summary

Open **Activity** and select **Summary**. The counts cover the filtered set of reports. A report date counts once even if several leaders appeared that day. Two reports for one leader can refer to the same trip.

- Select a month to see its reports. The green portion shows reports at home and the blue portion shows reports abroad. Months with no matches between the first and last results show zero.
- Use **Reports by** to group by destination, leader or source. Select a row to filter to that group. **Show all** expands the five largest groups.
- Select the report count in a leader’s profile to open a summary for that person through the map date.
- On the map, choose **Oldest** to see which leaders have the largest gaps between the selected date and their most recent report. Hover over a portrait or focus it with the keyboard on a large screen to preview the report.

The archive measures published coverage. A gap can mean a publisher has no relevant report or that the importer could not verify a visit.

### Compare two periods

Choose **7 days**, **30 days** or **90 days** in Activity, then open **Summary**. The selected date counts as the last day of the period. For example, 7 days through December 13 covers December 7–13 and compares it with November 30–December 6. Changing **Reports through** moves both periods. Choose **All dates** to remove the start date while keeping the cutoff.

- The same search, leader, destination, source and visit type filters apply to both periods. The comparison appears only when the archive goes back far enough. A zero means no matching reports.
- Select either bar to open its reports. For the previous period, the date controls switch to the first and last available report dates within that range. The seven-day chart also lets you select a single day.
- Choose a grouping under **Reports by**. Select a group name for the selected period or its earlier count for the previous period. **Change** subtracts the previous count from the selected count.
- **Comparison CSV** includes every matching group, both date ranges, counts and changes. It includes groups with reports in just one period. The **CSV** button at the top still downloads individual reports for the selected period.
- **Copy filters** includes the chosen duration and cutoff. Free-text search stays private.

### Filter and export individual reports

1. Open **Activity** and choose **Reports through**. Set **From** to the earliest day to include. Moving the end date before the start moves both to that day.
2. On phones, open **Filters**. Choose a **Leader** or **Destination** to match those fields exactly. Choose a **Source** to limit the results to a publisher. Use quotation marks around phrases such as `"official visit"` to match words in one field. Country codes for the leaders in the archive match home countries and destinations. Search terms and the **At home** and **Abroad** filters apply within that selection.
3. Select **Newest first** to switch to chronological order. **CSV** downloads all matching reports in the displayed order. The file includes the dates, leader names and roles, home and destination countries, regions where available, visit types, purposes and source URLs.
4. Use **Clear filters** to restore the full archive. The arrow at the bottom of a long list returns to the search field.

For a paper copy, open a profile or filter Activity and use the browser’s Print or Save as PDF command. The print layout expands the full list, includes the source URLs and shows all summary groups.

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

### Share a filtered view

On the hosted site, **Copy filters** shares your Activity date range, leader, destination, publisher, visit type, sort order and summary grouping. Free-text search stays out of the link. For an exact snapshot that includes your search, download the filtered CSV. Local HTML copies hide the copy controls.

### Share a visit

On the hosted site, **Copy link** creates a URL for the report. The link includes the leader ID, date and destination country. It omits search terms and URL query parameters. If the clipboard is unavailable, the app selects the URL for manual copying. Local HTML copies hide the copy button. A link opened on a development server only works for people with access to that server.

The URL fragment looks like `#visit=de&date=2026-11-30&country=Vatican+City`. The app opens a report only when all three fields match an archive entry. A link to a missing report opens the default map with a notice.

## Data coverage

The app shows **past reports**. It cannot establish a leader’s present location. The date control selects the newest available report for each leader on or before the chosen day. Older dates can have fewer leaders. The Activity view lists individual reports. Selecting a report opens the profile as of that date.

The initial records are manually summarized from the sources attached to each entry. The importer reads international travel tables on English Wikipedia, the [Indian prime minister’s domestic visits](https://www.pmindia.gov.in/en/pm-visits/?visittype=domestic_visit), and [White House photo captions](https://www.whitehouse.gov/gallery/). Each imported record retains a source URL. The importer uses fixed categories for visit purposes. External text is never rendered as HTML. Wikipedia records are secondary sources and may contain errors. A multi-day visit uses the last listed date. Regional information appears when available. Map markers use country label positions and are offset when crowded.

The importer also checks [PM India news](https://www.pmindia.gov.in/en/news-updates/) for explicit accounts of completed visits and [The Tribune](https://www.tribuneindia.com/news/india/) for published arrival reports. These may appear before an international trip ends. The newspaper parser checks the article lead, publication timestamp, leader name, destination country and purpose. It uses the publication day in Eastern time for US reports and UTC elsewhere. Government summaries use the stated visit end date. Only dated records from 2026 onward are imported. Archive tables and photo captions retain a 48-hour delay after the reported day, allowing for time zones. The site stores no venue coordinates, schedules or routes. International travel records are more complete than domestic coverage. A return home is never assumed.

The archive is append-only by leader, day and destination country. An import cannot replace a manually reviewed entry with the same key. If the same Wikipedia table moves a matching visit by one day, the importer logs both dates and leaves the proposed change for review. Reports with the same date have no reliable time ordering. Check the source links and edit the JSON for corrections. Review the roster in `src/leaders.json` when officeholders change. IDs identify a single individual in this archive. Retain older records under their original ID, and update the flag mapping and source configuration when adding a leader.

### Check a refresh before saving

Run `npm run --silent refresh -- --json --no-x > preview.json` to inspect a refresh without updating the archive or calling X. Add `--leader in` before the redirect to narrow the review. Repeat the option to select several leaders, for example `--leader in --leader fr`. The importer checks each selected leader once and rejects unknown IDs before making requests. The `--json` option implies `--dry-run`. The `--no-x` option also works when saving reports.

Progress stays on standard error. The JSON file contains four lists.

- `pages` records each page URL and its outcome. Discovery pages count newly discovered article links under `candidates`. Report pages count parser matches under `reports`, including records already in the archive. Compare `added`, `held` and `conflicts` to see what each page contributed to the preview.
- `additions` contains new reports that passed validation.
- `review` pairs possible date corrections with the existing records.
- `conflicts` pairs incompatible regions for the same leader, day and country.

If no page yields reports, the command writes diagnostics and exits with an error. Check the links before saving. A later run fetches the sources again, so the results can change.

### Correct a published date

Check the original source and update the report in `src/reports.json`. Keep the newest dates first. For a date change, add the leader ID, destination country, former date (`oldDate`) and revised date (`date`) to `src/corrections.js`. The previous and current dates must refer to the same visit. If a date changes again, point every earlier key directly to the final date.

Run `npm run validate` to check that the revised report exists and that each retired key is unique and absent from the archive. Open the earlier visit link to verify the correction notice. The app redirects that link and restores saved selections under the revised date. Refreshes hold the retired key for review if a publisher repeats it.

## Automated updates

The included GitHub Actions workflow runs every six hours at 25 minutes past the hour UTC and supports manual runs. Once it is on the default branch with Actions enabled, it fetches sources, tests the build, commits changed reports, and saves the standalone site as an artifact. The repository must permit the workflow to write to the default branch. A total source failure leaves the archive intact and fails the refresh. The importer logs a conflict if two sources name different regions for the same leader, date and country. It preserves the first entry. If the archive changes on disk during a refresh, the importer stops before replacing it. Review the changes and run the refresh again.

The Actions job summary separates failed pages from pages that returned no matching visits. Its publisher table shows the requests, pages with matches, failures and new reports for each host. The log lists each publisher URL so you can investigate a partial failure. The workflow does not publish a public site by default.

To host the refreshed build on GitHub Pages, choose GitHub Actions as the Pages source and set the repository variable `PUBLISH_PAGES` to `true`. Then run the refresh workflow. The optional deployment job uses the tested build directly.

## Credits

Portrait sources, authors and licenses are listed in [the photo credits](src/portraits/credits.json) and in **How it works**.

[World Atlas](https://github.com/topojson/world-atlas) uses public domain [Natural Earth](https://www.naturalearthdata.com/) boundaries. Flag artwork comes from [flag-icons](https://github.com/lipis/flag-icons). Icons are from [Lucide](https://lucide.dev/). The [Inter typeface](https://rsms.me/inter/) is bundled via Fontsource. International trip data links to the contributing [Wikipedia](https://en.wikipedia.org/) articles, available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Optional X link discovery

[X’s developer policy](https://docs.x.com/developer-terms/policy) restricts extracting geographic information from posts for location histories. The opt-in connector searches for links shared by @PMOIndia and @narendramodi. It only passes approved English government release URLs to the importer. No post text, author details or geotags are used to populate the archive. A release must independently describe a completed visit by Modi with dates and a country.

To enable it, set the repository Actions secret `X_BEARER_TOKEN` or export the same environment variable for `npm run refresh`. Keep it out of frontend variables and source files. Each enabled run makes one [recent search request](https://docs.x.com/x-api/posts/search-recent-posts) for up to ten posts and checks at most five government links. [X API charges](https://docs.x.com/x-api/getting-started/pricing) may apply. Without a token the request is skipped. Errors leave the other sources available.
