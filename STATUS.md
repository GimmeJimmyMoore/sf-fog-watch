# Karl Cams: status and decisions

The one place that records how sfkarlcams.com is kept up, the rules it follows and what's been decided. Anyone (or any agent) changing the site reads this first and adds to it after.

- **Live site:** https://sfkarlcams.com (GitHub Pages, from the `main` branch)
- **iPhone widget:** `widget/` (a Scriptable script that reads the same weather points)

## Where things stand

Latest handoff, 2026-12-05. Each handoff replaces this section.

- **Done:** December monthly review (all 11 cams live; YouTube's and Open-Meteo's rules unchanged). Watchdog alerts #1 and #2 were false alarms from GitHub's side, and the Dec 1 and Dec 4 fixes below stop them. Both are closed.
- **In progress:** nothing.
- **Next step:** Jimmy pastes the widget script on his phone one last time and checks it still works. From then on it updates itself.
- **Keep an eye on:** GitHub's free scheduler runs the daily check hours late. Open-Meteo sometimes times out or rate-limits GitHub's shared addresses; the check now allows for both.

## How it's kept up

1. **Daily check** (`.github/workflows/watchdog.yml`, free on GitHub). Every morning it checks that the site loads over HTTPS, the weather service answers, and every cam is still on YouTube, still allowed on other sites and still live. If something breaks, it opens a GitHub issue labeled `watchdog` and assigns it to the repo owner, so GitHub Mobile sends a push alert. It updates that issue only when the problem changes, and closes it once everything passes again. A cam has to be off, or the weather service has to fail, two checks in a row before it counts, so a short outage doesn't trigger an alert (a single miss shows as a heads-up in the report). Every Monday it adds a line to the log at the bottom of this file, which also keeps GitHub from pausing the schedule (GitHub pauses scheduled checks in public repos after 60 days with no activity).
2. **Monthly review by Claude** (a scheduled task on the 1st of each month). It reads this file, the open `watchdog` issues and the code, checks whether YouTube's or Open-Meteo's rules changed, looks for replacements for dead cams, and sends recommendations. It changes nothing without approval.

## Rules the site follows (don't break these)

**YouTube embedded players** ([Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), [Developer Policies](https://developers.google.com/youtube/terms/developer-policies))
- Only one player may start on its own at a time, and only once more than half of it is visible. Any other cam plays only after a tap.
- Nothing may sit on top of any part of a player (no overlays, labels or tap layers). The LIVE tag lives in the caption.
- Players must be at least 200×200 pixels (`.frame { min-height: 200px }`).
- The site needs a privacy page that says it uses YouTube API Services and links the Google Privacy Policy and YouTube's Terms of Service (`privacy.html`).
- Embeds use `youtube-nocookie.com` (YouTube's privacy-enhanced mode).

**Open-Meteo weather** ([terms](https://open-meteo.com/en/terms), [licence](https://open-meteo.com/en/licence))
- The free tier is for non-commercial use only: no ads or subscriptions (a tip jar is fine). Adding ads means moving to a paid plan.
- Every place the data appears credits "Weather data by Open-Meteo.com" with a link, plus the CC BY 4.0 licence.
- Limits (under 10,000 calls a day) apply per IP address, so each visitor counts separately.
- The page gives up on the weather after 12 seconds, says why, and retries a minute later.

**Privacy and accessibility**
- No analytics, accounts or cookies of our own. Layout choices stay in the visitor's browser (local storage).
- Text keeps a 4.5:1 contrast ratio in light and dark mode. Nothing decorative (like the tower) may sit behind the headline text.
- Fonts are served from the site itself (`fonts/`, SIL OFL), not Google Fonts. Don't add third-party font or script hosts.

**iPhone widget updates**
- Every change to `widget/karl-cams-widget.js` must raise `const VERSION = N;` by 1, or phones won't pick it up. Keep the first line, that `VERSION` line's exact form, `async function main()` and `Script.complete()`: the widget checks for them before it replaces itself.

## Decisions (final)

- 2026-11-28: Security audit passed (no keys or secrets in the code or its history, nothing collected about visitors).
- 2026-11-28: Launch fixes shipped: one cam autoplays at a time, nothing over the players, 200px minimum, privacy & terms page, Open-Meteo credit, contrast fixes.
- 2026-11-28: The weather request times out after 12 seconds and retries instead of sitting on "Checking the sky…".
- 2026-11-29: Upkeep is a free daily check on GitHub plus a monthly review by Claude (scheduled task, 1st of each month, 10:38 AM Pacific).
- 2026-11-29: The daily check finds a cam that's gone or has embedding turned off. It can only confirm that a cam is *live* with a YouTube API key (repo secret `YT_API_KEY`), because YouTube shows GitHub's computers a bot check, and the live preview image doesn't say when it was last updated.
- 2026-11-29: YouTube API key added as the repo secret `YT_API_KEY` (Google Cloud project "Karl Cams", key limited to YouTube Data API v3). The daily check now confirms which cams are live.

- 2026-11-29: Each weather spot shows the current temp, today's low/high (a range bar on wide screens; low · temp · high on phones), and rain (raining now, or the highest chance in the next 6 hours). Visibility, humidity and wind sit behind "More details".
- 2026-11-29: New "Rain" state: when it's raining at a spot, rain beats the damp-air fog rule (visibility under 1 mile still counts as fog). If it's raining at 3+ spots with no fog, the headline is "Not Karl. Real rain." The widget uses the same logic.
- 2026-11-29: Polish shipped: self-hosted fonts, "Edit cams" renamed "Pick your own cams" (explains it only changes your own browser), Open-Meteo credit in the widget, README and MIT license.

- 2026-11-29: Damp air (within 2°F of the dew point) only counts as fog when visibility is also under 5 miles. With a long view it's low cloud or drizzle, so it falls through to marine layer (if cloudy) or clear. Visibility under 1 mile is always fog. Site and widget match.

- 2026-11-29: The background follows the weather (Auto): fog, rain (drops on the glass, drawn on a canvas at ~30 fps, paused when the tab is hidden, still for reduced motion), clouds, or blue sky. Visitors can choose their own with "Sky:" in the footer (saved in their browser).
- 2026-11-29: An International Orange Golden Gate tower stands on the right, as visible as the weather allows (crisp in blue sky, top above the fog bank in fog, faded in rain). It hides whenever it would sit behind the headline text (measured in the page, so it adapts to the headline's wording).
- 2026-11-29: "Nope. Karl's out." became "Nope. Karl's away." (site and widget).

- 2026-11-29: On the blue, cloud and rain skies (light mode), gray text is #3f4c53 and orange #a8291f so text keeps 4.5:1 (the first version fell to 2.7:1 on rain). The sky tops were lightened too.
- 2026-11-29: Privacy page lists every choice kept in the browser, covers the iPhone widget, and disclaims any tie to the Golden Gate Bridge district.

- 2026-11-29: The widget's background and header icon follow the same sky choice as the site (fog, rain, clouds, blue sky), with the same darker text on tinted skies.

- 2026-12-01: The weather service now has to fail two daily checks in a row before the check opens an alert, like the cams. Open-Meteo's free service has frequent 10–15 minute outages, and a single one triggered a false alarm on 2026-11-30; the page already retries every minute on its own. Error messages now include the real reason (for example a connection timeout), not just "fetch failed".
- 2026-12-01: The daily check uses current versions of GitHub's building blocks (actions/checkout@v7, actions/setup-node@v7, actions/cache@v6), off the retired Node 20.
- 2026-12-04: When Open-Meteo answers the daily check with "daily limit exceeded" (429), the check skips the weather that day instead of counting it as a failure. The limit is per internet address, and GitHub's computers share addresses with many other projects; visitors each use their own, so it says nothing about the site. This caused a false alarm on 2026-12-04 (issue #2).
- 2026-12-05: The iPhone widget updates itself. About once a day it downloads `widget/karl-cams-widget.js` from sfkarlcams.com and, if that copy has a higher `VERSION`, replaces its own script (the new code runs from the next refresh). Offline, an error page or a cut-off file: it keeps its copy and tries again in 2 hours. Widget starts at version 2. The privacy page and install page say so, and the install page asks current users to paste the script one last time.

## Open questions


- 2026-11-28: On one iPhone (Chrome), the headline sat on "Checking the sky…". On 2026-11-29 the daily check got an answer from the weather service in 0.1s, so the service works; the page now gives up after 12s either way.

## Polish later

- (Nothing waiting.)

## Weekly log

Lines below are added by the daily check every Monday.

- 2026-11-29 · first daily check: all clear (site, HTTPS, weather, all 11 cams on YouTube and embeddable; live status not checkable yet)
- 2026-11-29 · daily check: all clear · 11 of 11 cams confirmed live
- 2026-11-30 · daily check: 1 thing needs a look
