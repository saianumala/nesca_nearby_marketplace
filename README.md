# NESCA Nearby Marketplace

A Next.js App Router page that searches for nearby businesses using Google Maps in the browser.

## Run locally

Use Node.js 22 and npm. In this folder run

```sh
npm ci
cp .env.example .env.local
```

Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local` to your browser key, then run `npm run dev` and open http://localhost:3000. Restart after changing the key. Use `npm run lint` and `npm run build` for checks.

The key needs access to Maps JavaScript API, Places API (New) and Geocoding API in a billing-enabled Google Cloud project. Requests may incur charges. Restrict the public key to those APIs and allowed website referrers such as `http://localhost:3000/*`. Keep local environment files out of Git.

## Usage and limits

Allow location access or enter an area, then submit a search like “dental clinics”. To change areas, edit the address and press Search again. Select a numbered marker or result card to switch between map and list.

- Geolocation requires localhost or HTTPS and permission. Manual lookup uses Google's first geocoding match.
- [Places Text Search](https://developers.google.com/maps/documentation/javascript/place-search) biases up to 20 results toward the selected area. The app shows only matches within 5 km, sorted by straight-line distance. Coverage is partial. Ratings and Maps links depend on available data.
- The light map theme uses local MapOptions.styles and custom OverlayView markers. No Map ID is required.
