# NESCA Nearby Marketplace

Find businesses within 5 km using a Next.js App Router page, TypeScript, Tailwind CSS and the Google Maps JavaScript SDK.

## Local setup

Use Node.js 22 and npm. From the project directory, run

```sh
npm ci
cp -n .env.example .env.local
```

Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local` to your Google Maps browser key. Run `npm run dev` and open [localhost:3000](http://localhost:3000). Restart the dev server or rebuild after changing the key.

## Google API requirements

The key needs access to Maps JavaScript API, Places API (New) and Geocoding API in a billing-enabled Google Cloud project. Requests may incur charges. The key is visible in the browser. Restrict it to those APIs and allowed website referrers such as `http://localhost:3000/*`. Keep `.env.local` out of Git. Local map styles and custom markers require no Map ID.

## Search and limitations

- Allow browser location access on localhost or HTTPS, or enter an address in **Search area**. The initial map view is only a starting view. A search needs a browser location or a geocoded address.
- If the browser reports uncertainty greater than 500 metres, the page warns you. To correct the location, replace the area with a specific address and press **Search**. Google’s first geocoding match is used.
- Try “pharmacies near me” or “dental clinics”. Select a result card to focus its marker, or a marker to highlight its card. The map and list stack on mobile.
- [Places Text Search](https://developers.google.com/maps/documentation/javascript/place-search) returns up to 20 candidates biased toward the selected location. Results may be incomplete. Ratings and Google Maps links depend on available data.
- The app filters and sorts by unrounded straight-line distance from the selected point, nearest first, including 5 km. Distances below 1 km use metres. Others use kilometres. Both show two decimals. Actual travel distances may differ.

## Checks

Run `npm run lint`, `npx tsc --noEmit` and `npm run build`. For a Webpack production build, run `npm run build -- --webpack`. There is no dedicated test script.
