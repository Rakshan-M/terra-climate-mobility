# Terra — Carbon-aware commute planner

A TypeScript React student prototype for the **Compare Your Commute** problem statement in the attached SDG 13 assignment. It puts estimated passenger emissions first and shows cost and time as supporting details.

## Run locally

```bash
npm install
npm run dev
```

Create a production bundle with `npm run build`.

## Public demo

The app is published at [https://rakshan-m.github.io/terra-climate-mobility/](https://rakshan-m.github.io/terra-climate-mobility/). The `Deploy to GitHub Pages` workflow rebuilds and publishes the site when changes are pushed to `main`.

## What is included

- Five transport options: petrol car, city bus, Namma Metro, electric car, and domestic flight.
- A 10 km sample input with car, bus, and metro output shown on the overview.
- A distance slider that updates the per-passenger emissions comparison, estimated travel time, and sample fare.
- A mode selector with animated vehicle illustrations, moving traffic, emission-scaled smoke, and an electric vehicle color theme.
- A multi-leg emissions target planner that suggests one lower-emission mode change when the plan exceeds its target.
- A Bengaluru EV scenario slider and an impact calculator for mode, distance, repeated trips, tree-growth equivalence, and lower-emission alternatives.
- A route map with standard OpenStreetMap tiles, an Esri imagery layer, click-to-pin places, place search, and a road-route request.
- Sample private-car fare ranges for Uber, Rapido, and Ola with links to the providers' official sites.

## Data and estimates

`src/data/transport.json` is the prototype's JSON data source. It contains sample mode factors, speeds, fare assumptions, offset assumptions, and provider links. The TypeScript functions in `src/lib/commute.ts` calculate trip estimates from that data.

The displayed factors and prices are **illustrative student-demo assumptions**, not official Bangalore measurements or live operator quotes. Actual emissions depend on vehicle, passenger occupancy, electricity mix, and route. Times use simple average-speed assumptions. The EV slider is a scenario index, not a live grid feed.

## Map services and limits

The map does not need an API key. It uses Leaflet, with standard map tiles from OpenStreetMap and a satellite imagery layer from Esri. Attribution is visible on the map. The OSM public tile service is best-effort and has usage requirements; production deployments should choose a tile provider whose plan and policy fit the expected traffic. See the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).

Place search runs only after the user submits a route; it does not send autocomplete requests. It calls the public Nominatim service, which is rate-limited and intended for low-volume use. See the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/).

Car routing uses the public OSRM demo service, which is best-effort, limited to low request rates, and has no traffic feed. Requests from this prototype are throttled. The returned road geometry and drive duration apply to the car route only. Bus and metro distances use that same journey distance for emissions comparison; this prototype does **not** provide real Bengaluru transit directions, schedules, live bus positions, or fare quotes. See the [OSRM API documentation](https://project-osrm.org/docs/v26.5.0/http) and [demo server notes](https://github-wiki-see.page/m/Project-OSRM/osrm-backend/wiki/Demo-server).

## Structure

- `src/components` — map, mode glyphs, and detailed vehicle illustrations.
- `src/data/transport.json` — editable JSON sample data.
- `src/lib` — TypeScript estimate and public-service request helpers.
- `src/styles.css` — Tailwind v4 entry point plus the responsive product styling.

The project uses TypeScript, Tailwind CSS v4, Vite, and a shadcn-compatible `components.json` alias for `@/components/ui`.
