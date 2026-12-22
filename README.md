# Two speeds in one region — Casablanca-Settat, 2014–2024

A static website presenting a study of multidimensional poverty in the Casablanca-Settat
region of Morocco: 153 communes across nine provinces and prefectures, measured at two
reference years, 2014 and 2024.

The study looks at the regional decline in multidimensional poverty, the gap between rural
and urban communes, the relationship between employment density and poverty, distance to
healthcare in rural communes, and a three-class territorial typology built without the
poverty index. It is a university research project and does not imply endorsement by the
Haut-Commissariat au Plan (HCP).

## What is here

| Path | What it is |
| --- | --- |
| `index.html` | The whole document: eight chapters, a methodology section, and the markup for every figure |
| `style.css` | All styling, including the fonts below |
| `app.js` | Chapters, figure rendering, data loading |
| `ui.js` | Interface behaviour: layer selector, commune search, detail panel |
| `globe.js` | The 3D globe at the top of the page |
| `world.js`, `regions.js`, `communes.js` | Geometry for the country, the region and the 153 communes |
| `data/` | The seven data files the page reads |
| `fonts/` | Instrument Serif, Inter and IBM Plex Mono, self-hosted |
| `build.sh` | Assembles `dist/` from the files above |
| `deploy.sh` | Builds and publishes `dist/` to Cloudflare Pages |

## Running it locally

There is no compile step: the page is plain HTML, CSS and JavaScript, and the data is
loaded as JSON. Serve the folder over HTTP so the JSON fetches work:

```bash
python3 -m http.server 8000
# then open http://localhost:8000/
```

## Building and deploying

```bash
./build.sh     # writes dist/
./deploy.sh    # builds, then publishes dist/ to the Cloudflare Pages project casa-v2
```

`deploy.sh` needs wrangler logged in first (`npx wrangler login`). The deploy replaces the
whole asset set on Cloudflare Pages, so anything missing from `dist/` disappears from the
live site; that is why `build.sh` copies `data/` and `fonts/` every time.

## Data and attribution

- Poverty indicators: HCP, *Cartographie de la pauvreté multidimensionnelle*, May 2025, and
  RGPH 2014 / 2024 — regional, provincial and commune-level measures.
- Employment density: CEE census of establishments, 2023–2024, matched to communes by
  approved code (145 of 153 communes).
- Distance to healthcare: commune-level summaries of douar observations, rural communes only.
- Administrative boundaries: © OpenStreetMap contributors, ODbL. Geometry is used for
  display only and does not affect any statistical value.

Values are used as published in the research package. Nothing in the page recomputes a
regional or provincial aggregate from communes.

## Credentials

No credentials belong in this repository. Deploy credentials are held by wrangler in the
developer's own home directory, and `.gitignore` excludes the wrangler state directory,
`dist/` and `node_modules/`.
