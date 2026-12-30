"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  createMap,
  formatDistance,
  loadMaps,
  radiusKm,
  search,
  type Point,
  type Results,
} from "./maps";

const accuracyWarningMetres = 500;
const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();

export default function Home() {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<ReturnType<typeof createMap> | null>(null);
  const request = useRef(0);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(
    key
      ? ""
      : "Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to .env.local and restart Next.js to load the map.",
  );
  const [location, setLocation] = useState<{ point: Point; label: string; accuracy?: number }>();
  const [address, setAddress] = useState("");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results>([]);
  const [selected, setSelected] = useState(-1);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState("");

  function highlight(index: number) {
    setSelected(index);
    document.getElementById("place-" + index)?.scrollIntoView({ block: "nearest" });
  }

  async function run(term: string, area: typeof location, mode: "gps" | "manual" | "current") {
    const id = ++request.current;
    setStatus("");
    setQuery(term);
    setResults([]);
    setSelected(-1);
    if (area && mode !== "current") map.current?.show(area.point, [], highlight);
    try {
      if (mode === "gps") {
        setBusy("Finding your location…");
        const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
          }),
        );
        area = {
          label: "Current location",
          accuracy: coords.accuracy,
          point: { lat: coords.latitude, lng: coords.longitude },
        };
      } else if (mode === "manual") {
        setBusy("Finding this area…");
        const { results } = await new window.google.maps.Geocoder().geocode({
          address: address.trim(),
        });
        if (!results.length) throw new Error("ZERO_RESULTS");
        area = {
          label: results[0].formatted_address,
          point: results[0].geometry.location.toJSON(),
        };
      }
    } catch (error) {
      if (id !== request.current) return;
      setBusy("");
      if (mode === "gps") {
        setStatus(
          (error as GeolocationPositionError)?.code === 1
            ? "Location access denied. Enter a city, neighbourhood or address."
            : "Couldn’t get your location. Enter an area manually.",
        );
      } else {
        setStatus(
          String(error).includes("ZERO_RESULTS")
            ? "Area not found. Try a more specific address."
            : "Couldn’t look up that address. Check the Geocoding API and try again.",
        );
      }
      return;
    }
    if (id !== request.current) return;
    setBusy("");
    if (!area) {
      setStatus("Enter an area or use your location to search.");
      return;
    }
    setLocation(area);
    setAddress(area.label);
    map.current?.show(area.point, [], highlight);
    if (!term) return;
    setBusy("Searching nearby…");
    try {
      const matches = await search(window.google.maps, area.point, term);
      if (id !== request.current) return;
      map.current?.show(area.point, matches, highlight);
      setResults(matches);
      if (!matches.length)
        setStatus(`No matches within ${radiusKm} km. Try another search or area.`);
    } catch {
      if (id === request.current)
        setStatus("Search failed. Check your connection and Places API settings, then retry.");
    } finally {
      if (id === request.current) setBusy("");
    }
  }

  const startLocation = useEffectEvent(() => run("", undefined, "gps"));
  const invalidate = useEffectEvent(() => {
    request.current++;
  });

  useEffect(() => {
    if (!key) return;
    let active = true;
    const timer = setTimeout(async () => {
      window.gm_authFailure = () => {
        if (active)
          setFailure("Google Maps rejected the key. Check API access and website restrictions.");
      };
      try {
        const sdk = await loadMaps(key);
        if (!active || !container.current) return;
        map.current = createMap(sdk, container.current);
        setReady(true);
        void startLocation();
      } catch {
        if (active) setFailure("Google Maps couldn’t load. Check your connection and reload.");
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
      invalidate();
      delete window.gm_authFailure;
    };
  }, []);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
      <header className="mb-6 flex items-center gap-3">
        <svg width="42" height="42" viewBox="0 0 40 40" aria-hidden="true">
          <rect width="40" height="40" rx="13" fill="#10644e" />
          <path d="M20 32Q10 22 10 16a10 10 0 1 1 20 0q0 6-10 16" fill="white" />
          <circle cx="20" cy="16" r="4" fill="#10644e" />
        </svg>
        <h1 className="text-3xl font-bold tracking-tight">Nearby</h1>
        <span className="ml-auto text-xs font-bold tracking-[.2em] text-emerald-800">NESCA</span>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const manual = address.trim() && address.trim() !== location?.label;
          void run(
            input.trim(),
            location,
            manual ? "manual" : busy === "Finding your location…" ? "gps" : "current",
          );
        }}
      >
        <fieldset
          disabled={!ready || !!failure}
          className="grid min-w-0 gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
        >
          <label>
            Find a business
            <input
              type="search"
              placeholder="Try “pharmacies near me”"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
          <div>
            <div className="flex justify-between">
              <label htmlFor="area">Search area</label>
              <button
                type="button"
                className="text-sm font-semibold text-emerald-800 hover:underline"
                onClick={() => run(input.trim(), location, "gps")}
              >
                Use my location
              </button>
            </div>
            <input
              id="area"
              placeholder="City, neighbourhood or address"
              value={address}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                setAddress(e.target.value);
                if (busy.startsWith("Finding")) {
                  request.current++;
                  setBusy("");
                }
              }}
            />
          </div>
          <button className="h-12 rounded-xl bg-emerald-800 px-8 font-semibold text-white hover:bg-emerald-900 disabled:opacity-60">
            Search
          </button>
        </fieldset>
        {location?.accuracy != null && location.accuracy > accuracyWarningMetres && (
          <p role="alert" className="mt-2 text-sm text-amber-900">
            Your location may be off by about {formatDistance(location.accuracy / 1000)}. Enter a
            more precise address in Search area and press Search to correct it.
          </p>
        )}
      </form>
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-[minmax(310px,36%)_1fr] md:h-[max(440px,calc(100dvh-250px))]">
        <div className="relative h-[36dvh] min-h-60 overflow-hidden rounded-2xl bg-[#e6eeea] md:order-last md:h-full">
          <div ref={container} id="map" aria-label="Business map" className="h-full w-full" />
          {!ready && (
            <p className="absolute inset-0 grid place-items-center text-slate-600">
              {failure ? "Map unavailable" : "Loading map…"}
            </p>
          )}
        </div>
        <section className="min-h-0 overflow-auto rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-lg font-bold">
              {results.length ? results.length + " nearby" : "Nearby businesses"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {location ? `Within ${radiusKm} km of ${location.label}` : "Choose a search area"}
            </p>
            {location && (
              <p className="text-sm text-slate-600">Straight-line distances, nearest first</p>
            )}
          </div>
          <p
            role="status"
            className="break-words p-5 text-sm leading-6 text-slate-700 empty:hidden"
          >
            {failure ||
              busy ||
              status ||
              (ready && !query ? "Search for a business or service to get started." : "")}
          </p>
          <ol>
            {results.map((place, i) => (
              <li
                id={"place-" + i}
                key={i}
                className={`relative flex gap-3 border-b border-slate-100 p-5 ${selected === i ? "bg-emerald-50" : ""}`}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-800 text-sm text-white">
                  {i + 1}
                </span>
                <div className="min-w-0 wrap-anywhere text-sm">
                  <button
                    aria-pressed={selected === i}
                    className="text-left text-base font-bold hover:underline after:absolute after:inset-0"
                    onClick={() => {
                      setSelected(i);
                      map.current?.focus(place.point, i);
                      container.current?.scrollIntoView({ block: "nearest" });
                    }}
                  >
                    {place.name}
                  </button>
                  <p className="my-1 text-slate-600">{place.address || "Address unavailable"}</p>
                  <p className="mb-2 font-medium">
                    {formatDistance(place.distance)}
                    {place.rating != null && (
                      <span className="ml-4">★ {place.rating.toFixed(1)}</span>
                    )}
                  </p>
                  {place.url && (
                    <a
                      className="relative font-semibold text-emerald-800 hover:underline"
                      href={place.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Google Maps ↗
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
