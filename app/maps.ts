export type Point = { lat: number; lng: number };
type Position = { toJSON(): Point };
type Place = {
  displayName?: string;
  formattedAddress?: string;
  location?: Position;
  rating?: number;
  googleMapsURI?: string;
};

type MapView = {
  setCenter(point: Point): void;
  setZoom(zoom: number): void;
  fitBounds(bounds: Bounds, padding: number): void;
};
type Bounds = { extend(point: Point): void };
type Overlay = {
  onAdd(): void;
  draw(): void;
  onRemove(): void;
  setMap(map: MapView | null): void;
  getPanes(): { overlayMouseTarget: Element };
  getProjection(): {
    fromLatLngToDivPixel(point: Position): { x: number; y: number } | null;
  };
};

// Only the SDK surface used by this page.
type Maps = {
  Map: new (container: HTMLElement, options: object) => MapView;
  LatLngBounds: new () => Bounds;
  Geocoder: new () => {
    geocode(request: { address: string }): Promise<{
      results: { formatted_address: string; geometry: { location: Position } }[];
    }>;
  };
  LatLng: new (point: Point) => Position;
  OverlayView: {
    new (): Overlay;
    preventMapHitsAndGesturesFrom(element: Element): void;
  };
  places: { Place: { searchByText(request: object): Promise<{ places: Place[] }> } };
};

declare global {
  interface Window {
    google: { maps: Maps };
    gm_authFailure?: () => void;
    nearbyReady?: () => void;
  }
}

export function loadMaps(key: string) {
  return new Promise<Maps>((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = setTimeout(reject, 20000);
    window.nearbyReady = () => {
      clearTimeout(timeout);
      resolve(window.google.maps);
    };
    const params = new URLSearchParams({
      key,
      libraries: "places",
      loading: "async",
      callback: "nearbyReady",
    });
    script.src = "https://maps.googleapis.com/maps/api/js?" + params;
    script.onerror = () => reject();
    document.head.append(script);
  });
}

export const radiusKm = 5;

export function formatDistance(km: number) {
  return km < 1 ? (km * 1000).toFixed(2) + " m" : km.toFixed(2) + " km";
}

export function distanceKm(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lng - b.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export async function search(maps: Maps, center: Point, query: string) {
  const textQuery = query.replace(/\s+near me[.!?]*$/i, "");
  const { places } = await maps.places.Place.searchByText({
    textQuery,
    fields: ["displayName", "formattedAddress", "location", "rating", "googleMapsURI"],
    locationBias: { center, radius: radiusKm * 1000 },
    maxResultCount: 20,
  });
  return places
    .flatMap((place) => {
      const point = place.location?.toJSON();
      if (!point || !place.displayName) return [];
      const distance = distanceKm(center, point);
      return distance <= radiusKm
        ? [
            {
              name: place.displayName,
              point,
              distance,
              address: place.formattedAddress,
              url: place.googleMapsURI,
              rating: place.rating,
            },
          ]
        : [];
    })
    .sort((a, b) => a.distance - b.distance);
}

export type Results = Awaited<ReturnType<typeof search>>;

export function createMap(maps: Maps, container: HTMLElement) {
  const map = new maps.Map(container, {
    center: { lat: 20, lng: 0 },
    zoom: 2,
    styles: [
      { elementType: "geometry", stylers: [{ color: "#edf1ed" }] },
      { elementType: "labels.text.fill", stylers: [{ color: "#435951" }] },
      { elementType: "labels.text.stroke", stylers: [{ color: "#fafcf9" }] },
      { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
      { featureType: "transit", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
      { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#d7e8d9" }] },
      { featureType: "water", elementType: "geometry", stylers: [{ color: "#c4dfe5" }] },
      { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#ffffff" }] },
      { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#dde4df" }] },
      {
        featureType: "road.highway",
        elementType: "geometry.fill",
        stylers: [{ color: "#f7edcf" }],
      },
      { featureType: "road", elementType: "labels.text", stylers: [{ visibility: "on" }] },
    ],
    clickableIcons: false,
    streetViewControl: false,
    mapTypeControl: false,
  });
  let overlay: Overlay | undefined;
  let buttons: HTMLButtonElement[] = [];

  function highlight(index: number) {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  }

  function show(center: Point, results: Results, select: (index: number) => void) {
    overlay?.setMap(null);
    const bounds = new maps.LatLngBounds();
    const positions = [center, ...results.map((r) => r.point)].map((point) => {
      bounds.extend(point);
      return new maps.LatLng(point);
    });

    const origin = document.createElement("span");
    origin.className = "search-origin";
    origin.title = "Search location";
    buttons = results.map((place, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "business-pin";
      button.textContent = String(i + 1);
      button.title = place.name;
      button.setAttribute("aria-label", i + 1 + ". " + place.name);
      button.setAttribute("aria-pressed", "false");
      button.onclick = () => {
        highlight(i);
        select(i);
      };
      maps.OverlayView.preventMapHitsAndGesturesFrom(button);
      return button;
    });

    // Keep the markers in Google's interactive pane, below the map controls.
    const elements = [origin, ...buttons];
    const layer = new maps.OverlayView();
    layer.onAdd = () => layer.getPanes().overlayMouseTarget.append(...elements);
    layer.draw = () => {
      const projection = layer.getProjection();
      elements.forEach((element, i) => {
        const pixel = projection.fromLatLngToDivPixel(positions[i]);
        element.hidden = !pixel;
        if (pixel) {
          element.style.left = pixel.x + "px";
          element.style.top = pixel.y + "px";
        }
      });
    };
    layer.onRemove = () => elements.forEach((element) => element.remove());
    overlay = layer;
    layer.setMap(map);
    if (results.length) map.fitBounds(bounds, 52);
    else focus(center);
  }

  function focus(point: Point, index = -1) {
    highlight(index);
    map.setCenter(point);
    map.setZoom(15);
  }

  return { show, focus };
}
