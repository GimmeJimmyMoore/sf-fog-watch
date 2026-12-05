// Karl Cams widget for Scriptable (iPhone / iPad)
// Shows the "Is Karl in?" headline from https://sfkarlcams.com at a glance.
// Small: headline + fog track. Medium/Large: adds station names, temps and rain chances.
// Weather data by Open-Meteo.com (CC BY 4.0).
// Tap the widget to open Karl Cams.
// Keeps itself up to date: about once a day it downloads the latest copy of this
// script from sfkarlcams.com and replaces its own code (see selfUpdate below).

// Raise this by 1 whenever this file changes, or phones won't pick up the change.
const VERSION = 2;

const SITE = "https://sfkarlcams.com";
const SCRIPT_URL = `${SITE}/widget/karl-cams-widget.js`;

// Weather points along the fog's usual path, coast to bay (same as the site).
const STATIONS = [
  { name: "Pacifica", short: "Coast", lat: 37.6138, lon: -122.4869 },
  { name: "Golden Gate", short: "Gate", lat: 37.8199, lon: -122.4783 },
  { name: "Twin Peaks", short: "Peaks", lat: 37.7544, lon: -122.4477 },
  { name: "Downtown", short: "City", lat: 37.7946, lon: -122.3999 },
  { name: "Oakland", short: "Oak", lat: 37.8044, lon: -122.2712 },
];

// ---------- Headline logic (kept in step with the website) ----------

function fogState(visMi, spreadF, cloud, rainIn = 0) {
  if (visMi < 1) return "foggy";
  if (rainIn >= 0.004) return "rain";
  if (spreadF <= 2 && visMi < 5) return "foggy"; // saturated air only counts if you can't see far
  if (visMi < 5 || (spreadF <= 4 && cloud >= 70)) return "hazy";
  if (cloud >= 85) return "overcast";
  return "clear";
}

function listNames(a) {
  return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
}

// Returns { lead, rest, sub }: lead is the orange word, rest the black words.
function verdict(states) {
  const [pac, gg, tp, dt, oak] = states;
  const fog = (s) => s === "foggy";
  const where = (st) => STATIONS.filter((_, i) => states[i] === st).map((s) => s.name);
  const hazy = where("hazy"), foggy = where("foggy"), gray = where("overcast"), wet = where("rain");
  const v = (lead, rest, sub) => ({ lead, rest, sub: wet.length && !rainOnly ? `${sub} Rain at ${listNames(wet)}.` : sub });
  let rainOnly = false;

  if (wet.length >= 3 && !foggy.length) { rainOnly = true; return v("Real rain.", "Not Karl.", `Raining at ${listNames(wet)}.`); }

  if (fog(oak) && fog(dt)) return v("Yes.", "He's everywhere.", "Fog from the coast clear across the bay to Oakland.");
  if (fog(dt) || fog(tp)) return v("Yes.", "He's over the hills.", `Fog at ${listNames(foggy)}, spilling into the city.`);
  if (fog(gg)) return v("Yes.", "Rolling through the Gate.", `Fog at ${listNames(foggy)}. Downtown is still clear.`);
  if (fog(pac)) return v("Lurking", "on the coast.", "Thick in Pacifica, not in the city yet.");
  if (hazy.length >= 3) return v("Sort of.", "A marine layer.", `A damp gray lid over ${listNames(hazy)}.`);
  if (gray.length + hazy.length >= 3) return v("Not really.", "Just gray.", "Cloudy, but no fog at ground level.");
  if (hazy.length) return v("Mostly no.", "Just a wisp.", `A bit of marine haze at ${listNames(hazy)}.`);
  if (wet.length) return v("Nope.", "Karl's away.", "No fog anywhere along the line.");
  return v("Nope.", "Karl's away.", "Clear from the coast to the East Bay.");
}

async function loadConditions() {
  const lat = STATIONS.map((s) => s.lat).join(","), lon = STATIONS.map((s) => s.lon).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,dew_point_2m,cloud_cover,visibility,precipitation` +
    `&hourly=precipitation_probability&forecast_hours=6` +
    `&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=America%2FLos_Angeles`;
  let data = await new Request(url).loadJSON();
  if (!Array.isArray(data)) data = [data];
  return data.map((d) => {
    const c = d.current;
    const probs = ((d.hourly && d.hourly.precipitation_probability) || []).filter((n) => Number.isFinite(n));
    return {
      temp: Math.round(c.temperature_2m),
      chance: probs.length ? Math.max(...probs) : 0,
      state: fogState(c.visibility / 1609.34, c.temperature_2m - c.dew_point_2m, c.cloud_cover, c.precipitation || 0),
    };
  });
}

// ---------- Look ----------

const C = {
  bgTop: Color.dynamic(new Color("#d3dde2"), new Color("#1b252e")),
  bgBottom: Color.dynamic(new Color("#eef2f3"), new Color("#141b22")),
  ink: Color.dynamic(new Color("#1f2a30"), new Color("#e5ebee")),
  soft: Color.dynamic(new Color("#5b6b73"), new Color("#93a4ad")),
  orange: Color.dynamic(new Color("#c0362c"), new Color("#f0643f")),
  foggy: Color.dynamic(new Color("#6e8796"), new Color("#a9bfcc")),
  hazy: Color.dynamic(new Color("#b8871b"), new Color("#e0b54a")),
  overcast: Color.dynamic(new Color("#7d878c"), new Color("#8f9aa0")),
  clear: Color.dynamic(new Color("#2f8a5f"), new Color("#5fc08e")),
  rain: Color.dynamic(new Color("#2f6fa8"), new Color("#7fb4e6")),
};
// Background follows the weather, same as the site: fog, rain, clouds or blue sky.
function skyFor(states) {
  const n = (st) => states.filter((s) => s === st).length;
  if (n("rain") >= 3) return "rain";
  if (n("foggy")) return "fog";
  if (n("rain")) return "rain";
  if (n("hazy") + n("overcast") >= 1) return "clouds";
  return "clear";
}
const dyn = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
const SKY = {
  fog:    { top: ["#d3dde2", "#1b252e"], bottom: ["#eef2f3", "#141b22"], icon: "cloud.fog.fill" },
  rain:   { top: ["#b8c5cd", "#121c26"], bottom: ["#dbe2e6", "#11171d"], icon: "cloud.rain.fill" },
  clouds: { top: ["#c3d2dc", "#1d2a35"], bottom: ["#e6ecef", "#141b22"], icon: "cloud.fill" },
  clear:  { top: ["#a9d4f1", "#0d2340"], bottom: ["#e3f1fa", "#141b22"], icon: "sun.max.fill" },
};
function useSky(mood) {
  const k = SKY[mood] || SKY.fog;
  C.bgTop = dyn(...k.top);
  C.bgBottom = dyn(...k.bottom);
  // Deeper gray and orange on the tinted skies so text stays easy to read (as on the site)
  if (mood !== "fog") {
    C.soft = dyn("#3f4c53", "#93a4ad");
    C.orange = dyn("#a8291f", "#f0643f");
  }
  return k.icon;
}

const ICON = { rain: "cloud.rain.fill", foggy: "cloud.fog.fill", hazy: "cloud.fill", overcast: "smoke.fill", clear: "sun.max.fill" };

function symbol(name, size, color, stack) {
  const sf = SFSymbol.named(name);
  sf.applyFont(Font.systemFont(size));
  const img = stack.addImage(sf.image);
  img.imageSize = new Size(size, size);
  img.tintColor = color;
  return img;
}

function addTrack(w, rows, family) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  const labelled = family !== "small";
  rows.forEach((r, i) => {
    if (i) row.addSpacer();
    const col = row.addStack();
    col.layoutVertically();
    col.centerAlignContent();
    const top = col.addStack();
    top.addSpacer();
    symbol(ICON[r.state], labelled ? 16 : 13, C[r.state], top);
    top.addSpacer();
    if (labelled) {
      col.addSpacer(2);
      const t = col.addText(`${STATIONS[i].short} ${r.temp}°`);
      t.font = Font.mediumSystemFont(9);
      t.textColor = C.soft;
      t.centerAlignText();
      t.lineLimit = 1;
      const wet = col.addText(r.state === "rain" ? "raining" : `${r.chance}% rain`);
      wet.font = Font.mediumSystemFont(8);
      wet.textColor = r.state === "rain" || r.chance >= 50 ? C.rain : C.soft;
      wet.centerAlignText();
      wet.lineLimit = 1;
    }
  });
}

function build(family, rows, error) {
  const skyIcon = error ? "cloud.fog.fill" : useSky(skyFor(rows.map((r) => r.state)));
  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [C.bgTop, C.bgBottom];
  g.locations = [0, 1];
  w.backgroundGradient = g;
  w.url = SITE;
  w.setPadding(14, 14, 12, 14);
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  const big = family !== "small";
  const head = w.addStack();
  head.centerAlignContent();
  symbol(skyIcon, 12, C.orange, head);
  head.addSpacer(4);
  const ask = head.addText("Is Karl in?");
  ask.font = Font.italicSystemFont(big ? 13 : 12);
  ask.textColor = C.soft;

  w.addSpacer(big ? 6 : 4);

  if (error) {
    const t = w.addText("Can't tell right now.");
    t.font = Font.heavyRoundedSystemFont(17);
    t.textColor = C.ink;
    w.addSpacer(2);
    const s = w.addText("Couldn't reach the weather service. Tap to check the cams.");
    s.font = Font.systemFont(11);
    s.textColor = C.soft;
    w.addSpacer();
    return w;
  }

  const v = verdict(rows.map((r) => r.state));
  const lead = w.addText(v.lead);
  lead.font = Font.heavyRoundedSystemFont(big ? 30 : 26);
  lead.textColor = C.orange;
  lead.lineLimit = 1;
  lead.minimumScaleFactor = 0.6;
  const rest = w.addText(v.rest);
  rest.font = Font.heavyRoundedSystemFont(big ? 20 : 17);
  rest.textColor = C.ink;
  rest.lineLimit = 2;
  rest.minimumScaleFactor = 0.6;

  if (family === "large") {
    w.addSpacer(6);
    const sub = w.addText(v.sub);
    sub.font = Font.systemFont(13);
    sub.textColor = C.soft;
  }

  w.addSpacer();
  addTrack(w, rows, family);
  w.addSpacer(big ? 6 : 4);

  const foot = w.addStack();
  const when = foot.addText(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" }));
  when.font = Font.systemFont(9);
  when.textColor = C.soft;
  foot.addSpacer();
  const brand = foot.addText(big ? "Karl Cams · weather by Open-Meteo.com" : "Open-Meteo.com");
  brand.font = Font.semiboldRoundedSystemFont(9);
  brand.textColor = C.soft;
  return w;
}

// ---------- Self-update ----------

const CHECK_KEY = "karl-cams-next-update-check";
const DAY = 24 * 60 * 60 * 1000;

// Reads the version number out of a downloaded copy of this script.
function versionOf(code) {
  const m = /^const VERSION = (\d+);$/m.exec(code || "");
  return m ? Number(m[1]) : 0;
}

// Only accept something that is clearly a newer, complete Karl Cams widget.
function looksValid(code) {
  return typeof code === "string" &&
    code.startsWith("// Karl Cams widget for Scriptable") &&
    code.includes("async function main()") &&
    code.includes("Script.complete()") &&
    versionOf(code) > VERSION;
}

// About once a day: fetch the latest script and, if it's newer, overwrite this one.
// The new code takes over on the widget's next refresh. Offline or a bad download:
// keep the current copy and try again in 2 hours. Never throws.
async function selfUpdate(now = Date.now()) {
  try {
    const due = Number(Keychain.contains(CHECK_KEY) ? Keychain.get(CHECK_KEY) : 0);
    if (now < due) return "not-due";
    Keychain.set(CHECK_KEY, String(now + 2 * 60 * 60 * 1000));
    const req = new Request(SCRIPT_URL);
    req.timeoutInterval = 10;
    const code = await req.loadString();
    if (!req.response || req.response.statusCode !== 200) return "failed";
    Keychain.set(CHECK_KEY, String(now + DAY));
    if (!looksValid(code)) return "up-to-date";
    let fm = FileManager.local();
    try {
      const cloud = FileManager.iCloud();
      if (module.filename.startsWith(cloud.documentsDirectory())) fm = cloud;
    } catch (e) { /* iCloud is off: the script lives on the phone */ }
    fm.writeString(module.filename, code);
    return "updated";
  } catch (e) {
    return "failed";
  }
}

async function main() {
  const family = config.widgetFamily || "medium";
  let rows = null, error = false;
  try { rows = await loadConditions(); } catch (e) { error = true; }
  const w = build(family, rows, error);
  if (config.runsInWidget) {
    Script.setWidget(w);
  } else if (family === "small") {
    await w.presentSmall();
  } else if (family === "large") {
    await w.presentLarge();
  } else {
    await w.presentMedium();
  }
  await selfUpdate();
}

// Runs inside Scriptable; elsewhere (tests) only the functions above are loaded.
if (typeof ListWidget !== "undefined") {
  main().then(() => Script.complete());
}
