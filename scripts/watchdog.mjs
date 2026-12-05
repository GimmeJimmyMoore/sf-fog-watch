// Karl Cams daily check. Runs on GitHub Actions (.github/workflows/watchdog.yml).
// Plain Node 20+, no packages. It reads the cam list and weather points straight from
// index.html, so it never drifts from what the site actually shows.
//
// Writes:
//   report.md                    the Markdown report (becomes the GitHub issue body)
//   .watchdog/state.json         what it saw last time (kept between runs by the workflow)
//   $GITHUB_OUTPUT               status=ok|problem, summary=<one line>, signature=<problem keys>
import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync } from "node:fs";

const SITE = "https://sfkarlcams.com";
const STATE_FILE = ".watchdog/state.json";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";

const html = readFileSync("index.html", "utf8");
const cams = [...html.matchAll(/\{ label: "([^"]+)",[^}]*?id: "([\w-]{11})" \}/g)]
  .map(m => ({ label: m[1], id: m[2] }));
const featured = new Set((html.match(/const FEATURED = new Set\(\[([^\]]*)\]/)?.[1] || "").match(/[\w-]{11}/g) || []);
const stations = [...html.matchAll(/\{ name: "([^"]+)", lat: (-?[\d.]+), lon: (-?[\d.]+) \}/g)]
  .map(m => ({ name: m[1], lat: m[2], lon: m[3] }));

const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};
state.notLiveSince ||= {};
state.weatherFails ||= 0;   // weather checks failed in a row
const now = new Date();

// Node's fetch says only "fetch failed"; the real reason (timeout, refused, DNS) is in e.cause.
const why = (e) => {
  const c = e?.cause;
  const detail = c && (c.code || c.message);
  return detail && detail !== e.message ? `${e.message}: ${detail}` : e.message;
};

const problems = [];   // { key, text }  -> opens or updates the GitHub issue
const headsUp = [];    // worth knowing, not worth a ping
const rows = [];       // the full table
let camUnknown = 0;    // cams whose live status couldn't be told

async function get(url, opts = {}, tries = 2) {
  for (let i = 0; i < tries; i++) {
    try {
      return await fetch(url, { ...opts, signal: AbortSignal.timeout(20000), headers: { "User-Agent": UA, ...(opts.headers || {}) } });
    } catch (e) {
      if (i === tries - 1) throw e;
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

// 1. The site itself
async function checkSite() {
  try {
    const r = await get(SITE + "/");
    const body = await r.text();
    if (r.status !== 200 || !body.includes("Karl Cams")) {
      problems.push({ key: "site-down", text: `The site didn't load (answered ${r.status}).` });
      rows.push(["Site", "❌", `answered ${r.status}`]);
    } else if (body.trim() !== html.trim()) {
      headsUp.push("The live page doesn't match the latest code yet. That's normal for a few minutes after a change; if it's still true tomorrow, GitHub Pages may be stuck.");
      rows.push(["Site", "⚠️", "loads, but isn't the latest version yet"]);
    } else {
      rows.push(["Site", "✅", "loads, latest version"]);
    }
  } catch (e) {
    problems.push({ key: "site-down", text: `The site didn't load (${why(e)}).` });
    rows.push(["Site", "❌", why(e)]);
  }
  for (const page of ["privacy.html", "widget/"]) {
    try {
      const r = await get(`${SITE}/${page}`);
      if (r.status !== 200) problems.push({ key: `page-${page}`, text: `${page} answered ${r.status}.` });
      rows.push([page, r.status === 200 ? "✅" : "❌", `answered ${r.status}`]);
    } catch (e) { rows.push([page, "❌", why(e)]); problems.push({ key: `page-${page}`, text: `${page} didn't load (${why(e)}).` }); }
  }
  try {
    const r = await get("http://sfkarlcams.com/", { redirect: "manual" });
    const to = r.headers.get("location") || "";
    const ok = r.status >= 300 && r.status < 400 && to.startsWith("https://");
    if (!ok) problems.push({ key: "https", text: "Plain http:// visits aren't sent to https://. Turn on \"Enforce HTTPS\" in the repo's Settings → Pages." });
    rows.push(["HTTPS", ok ? "✅" : "❌", ok ? "http:// redirects to https://" : `http:// answered ${r.status}`]);
  } catch (e) { rows.push(["HTTPS", "❔", `couldn't check (${why(e)})`]); }
}

// 2. The weather service, asked exactly the way the page asks it
async function checkWeather() {
  const lat = stations.map(s => s.lat).join(","), lon = stations.map(s => s.lon).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,dew_point_2m,cloud_cover,visibility,wind_speed_10m,wind_direction_10m` +
    `&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FLos_Angeles`;
  const t0 = Date.now();
  try {
    const r = await get(url);
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (r.status === 429) {
      // Open-Meteo's free limit is per internet address. GitHub's computers share addresses with
      // many other projects, so this one can be over the limit before the check even asks.
      // Visitors each use their own address, so it says nothing about the site: skip, don't count.
      headsUp.push("Couldn't check the weather service today: GitHub's shared internet address was already over Open-Meteo's free daily limit. Visitors each have their own address, so the site isn't affected.");
      rows.push(["Weather (Open-Meteo)", "❔", "couldn't check (GitHub's shared address hit Open-Meteo's daily limit)"]);
      return;
    }
    if (r.status !== 200) throw new Error(`answered ${r.status}: ${(await r.text()).slice(0, 120)}`);
    const data = [].concat(await r.json());
    const good = data.filter(d => d?.current && typeof d.current.visibility === "number").length;
    if (good !== stations.length) throw new Error(`only ${good} of ${stations.length} places came back with visibility`);
    if (secs > 8) headsUp.push(`The weather service was slow today (${secs}s). The page gives up after 12s.`);
    rows.push(["Weather (Open-Meteo)", "✅", `${good} of ${stations.length} places, ${secs}s`]);
    state.weatherFails = 0;
  } catch (e) {
    // Open-Meteo's free service has short outages, and the page retries every minute on its own,
    // so one failed check is only a heads-up. Two in a row opens the alert.
    state.weatherFails += 1;
    if (state.weatherFails >= 2) {
      problems.push({ key: "weather", text: `The weather service didn't answer properly, ${state.weatherFails} checks in a row (${why(e)}). The page will show "Can't tell right now."` });
      rows.push(["Weather (Open-Meteo)", "❌", `${why(e)} (${state.weatherFails} checks in a row)`]);
    } else {
      headsUp.push(`The weather service didn't answer this time (${why(e)}). It often has short outages; if it fails again at the next check, this becomes a problem.`);
      rows.push(["Weather (Open-Meteo)", "⚠️", why(e)]);
    }
  }
}

// Live status, best source first:
//  a) YouTube Data API, if a YT_API_KEY secret is set (exact answer, free quota)
//  b) the watch page (YouTube often shows checkers a bot check instead)
//  c) the live thumbnail: YouTube refreshes it every few minutes while a stream is live
let apiLive = null;   // id -> "live" | "upcoming" | "none" | "gone"
async function loadApiLive() {
  if (!process.env.YT_API_KEY) return;
  try {
    const ids = cams.map(c => c.id).join(",");
    const r = await get(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${ids}&key=${process.env.YT_API_KEY}`);
    if (r.status !== 200) { headsUp.push(`The YouTube API key didn't work (answered ${r.status}).`); return; }
    const items = (await r.json()).items || [];
    apiLive = Object.fromEntries(cams.map(c => [c.id, "gone"]));
    for (const it of items) apiLive[it.id] = it.snippet?.liveBroadcastContent || "none";
  } catch (e) { headsUp.push(`Couldn't reach the YouTube API (${why(e)}).`); }
}
async function liveFromThumb(id) {
  try {
    const r = await get(`https://i.ytimg.com/vi/${id}/hqdefault_live.jpg`, { method: "HEAD" });
    const lm = Date.parse(r.headers.get("last-modified") || "");
    const mins = lm ? Math.round((Date.now() - lm) / 60000) : null;
    if (r.status === 200 && mins !== null && mins <= 120) return { live: true, note: `live preview updated ${mins} min ago` };
    return { live: null, note: `live preview ${r.status}${mins !== null ? `, ${mins} min old` : ""}` };
  } catch (e) { return { live: null, note: "" }; }
}

// 3. Every cam: still on YouTube, still allowed on other sites, still live
async function checkCam(cam) {
  const tag = featured.has(cam.id) ? " (featured)" : "";
  const name = `${cam.label}${tag}`;
  // Embeddable? oEmbed answers 401/403 when the owner turned embedding off, 404/400 when it's gone.
  try {
    const r = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + cam.id)}`);
    if (r.status === 401 || r.status === 403) {
      problems.push({ key: `embed-${cam.id}`, text: `**${name}**: the owner turned off embedding, so it can't play on the site. Needs a replacement.` });
      rows.push([name, "❌", "embedding turned off"]); return;
    }
    if (r.status === 404 || r.status === 400) {
      problems.push({ key: `gone-${cam.id}`, text: `**${name}**: the video is gone from YouTube. Needs a replacement (the channel may have restarted its stream with a new link).` });
      rows.push([name, "❌", "video gone"]); return;
    }
  } catch (e) { /* fall through to the live check */ }
  // Live right now? Read the watch page. YouTube sometimes shows a bot check instead; then we can't tell.
  let live = null, how = "";
  if (apiLive) {
    const v = apiLive[cam.id];
    if (v === "gone") {
      problems.push({ key: `gone-${cam.id}`, text: `**${name}**: YouTube says this video no longer exists. Needs a replacement.` });
      rows.push([name, "❌", "video gone"]); return;
    }
    live = v === "live"; how = "YouTube API";
  } else try {
    const r = await get(`https://www.youtube.com/watch?v=${cam.id}&hl=en&gl=US`, { headers: { "Accept-Language": "en-US,en;q=0.9", Cookie: "CONSENT=YES+1; SOCS=CAI" } });
    const page = await r.text();
    if (/"isLiveNow":\s*true/.test(page)) live = true;
    else if (/"isLiveNow":\s*false/.test(page)) live = false;
  } catch (e) { /* unknown */ }
  if (live === null) { const t = await liveFromThumb(cam.id); live = t.live; how = t.note; }
  if (live === true) {
    delete state.notLiveSince[cam.id];
    rows.push([name, "✅", how && how !== "YouTube API" ? `live (${how})` : "live"]);
  } else if (live === false) {
    const since = state.notLiveSince[cam.id] ||= now.toISOString();
    const hours = (now - new Date(since)) / 36e5;
    if (hours >= 20) {
      problems.push({ key: `offline-${cam.id}`, text: `**${name}**: not live since ${since.slice(0, 10)}. The stream may have ended for good; look for a new link from the same channel.` });
      rows.push([name, "❌", `not live since ${since.slice(0, 10)}`]);
    } else {
      headsUp.push(`${name} isn't live right now. If it's still down at the next check, this becomes a problem.`);
      rows.push([name, "⚠️", "not live right now"]);
    }
  } else {
    camUnknown++;
    rows.push([name, "❔", `couldn't tell if it's live${how ? ` (${how})` : ""}`]);
  }
}

await loadApiLive();
await checkSite();
await checkWeather();
for (const cam of cams) await checkCam(cam);
const unknown = camUnknown;   // cams only; the summary line talks about cams
if (unknown >= Math.max(3, cams.length / 2)) headsUp.push(`Couldn't confirm live status for ${unknown} cams today. Adding a free YouTube API key (repo secret YT_API_KEY) makes this check exact.`);
if (!cams.length || !stations.length) problems.push({ key: "parse", text: "The checker couldn't find the cam list or weather points in index.html. If the page code changed shape, the checker needs an update." });

// Report
const date = now.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric", year: "numeric" });
const signature = problems.map(p => p.key).sort().join(",");
const liveCount = rows.filter(r => String(r[2]).startsWith("live")).length;
const summary = problems.length
  ? `${problems.length} thing${problems.length > 1 ? "s" : ""} need${problems.length > 1 ? "" : "s"} a look`
  : `all clear · ${liveCount} of ${cams.length} cams confirmed live` + (unknown ? `, ${unknown} couldn't be checked` : "");
const md = [
  `**Karl Cams check, ${date}:** ${summary}`, "",
  ...(problems.length ? ["### Needs a look", ...problems.map(p => `- ${p.text}`), ""] : []),
  ...(headsUp.length ? ["### Heads-up", ...headsUp.map(h => `- ${h}`), ""] : []),
  "<details><summary>Every check</summary>", "", "| Check | | Result |", "|---|---|---|",
  ...rows.map(r => `| ${r.join(" | ")} |`), "", "</details>", "",
  "_This issue opens and updates itself from the daily check, and closes itself once everything passes again._",
  `<!-- sig: ${signature || "none"} -->`,
].join("\n");
writeFileSync("report.md", md + "\n");
mkdirSync(".watchdog", { recursive: true });
writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT,
    `status=${problems.length ? "problem" : "ok"}\nsignature=${signature || "none"}\nsummary=${summary}\n`);
}
console.log(md);
