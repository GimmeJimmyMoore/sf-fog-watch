# Karl Cams

**Is Karl in?** Live San Francisco fog cams and conditions, coast to bay.

👉 **https://sfkarlcams.com**

Karl is what San Franciscans call their fog ([how he got the name](https://www.kqed.org/news/11682057/how-the-bay-areas-fog-came-to-be-named-karl)). Weather reports don't show him well, so this page puts a wall of public YouTube live cams next to readings from five spots along his usual path: Pacifica, the Golden Gate, Twin Peaks, Downtown and Oakland. It turns those readings into a plain answer: is Karl in, and how far has he reached?

## What's here

| File | What it is |
|---|---|
| `index.html` | The whole site: one page, no build step, no framework |
| `widget/` | An iPhone home-screen widget (runs in the free [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) app) plus its install page |
| `privacy.html` | Privacy & terms |
| `fonts/` | Self-hosted fonts, so visitors' browsers don't contact Google |
| `scripts/watchdog.mjs`, `.github/workflows/watchdog.yml` | A free daily check that the site, the weather service and every cam still work |
| `STATUS.md` | How the site is kept up, the rules it follows, and decisions so far. Read this before changing anything. |

## How the fog call works

For each spot, the page asks [Open-Meteo](https://open-meteo.com/) for current conditions:

- **Fog:** visibility under 1 mile, or the air within 2°F of its dew point with visibility under 5 miles (unless it's raining)
- **Rain:** it's raining there right now
- **Marine layer:** visibility under 5 miles, or damp air under a mostly cloudy sky
- **Overcast:** 85% cloud cover or more
- **Clear:** none of the above

The background follows along (fog, raindrops, clouds or blue sky, with the Golden Gate tower showing as much as the weather allows), and visitors can pick their own sky in the footer.

The headline then follows where the fog is. For example, fog at Downtown and Oakland means "He's everywhere", and fog only in Pacifica means "Lurking on the coast". It's a model estimate for fun. The cams have the final word.

## Running it locally

It's a static site. From this folder:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.

## Credits

- Cams: YouTube live streams owned by their channels. Karl Cams isn't affiliated with any of them, or with YouTube.
- Weather data by [Open-Meteo.com](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Fonts: Bricolage Grotesque, Caveat and DM Mono, all [SIL Open Font License](fonts/OFL.txt).

## License

Code and graphics: [MIT](LICENSE).
