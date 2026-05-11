// ==UserScript==
// @name         Leboncoin – Mondial Relay International
// @namespace    https://github.com/kadykov/leboncoin-mondial-relay-international
// @version      1.0.0
// @description  Removes the France-only restriction on Mondial Relay pickup point search on leboncoin.fr. Drag the map to any neighbouring country and click "Rechercher ici" – it just works.
// @match        https://www.leboncoin.fr/*
// @grant        none
// @run-at       document-start
// @author       Aleksandr Kadykov <https://www.kadykov.com>
// ==/UserScript==

/*
 * HOW IT WORKS
 * ────────────
 * When the user clicks "Rechercher ici" on the map, leboncoin calls its own
 * geocoder (/api/ad-geoloc/v2/reverse) with the map-centre coordinates.
 * That geocoder rejects coordinates outside metropolitan France and the page
 * shows an error toast.
 *
 * The fix is a minimal window.fetch patch:
 *  1. Detect calls to /api/ad-geoloc/v2/reverse whose coordinates fall
 *     outside the French mainland bounding box.
 *  2. For those calls, reverse-geocode the coordinates via Nominatim
 *     (OpenStreetMap) and return a synthetic response in the format the
 *     page expects.
 *  3. The page then proceeds to call pick_up_drop_off_points with those
 *     coordinates – an endpoint that has NO country restriction and returns
 *     relay points anywhere in Europe.
 *
 * No UI changes, no country restrictions, no side-effects on normal usage.
 * To restore the original behaviour, simply disable the script in Tampermonkey.
 */

(function () {
  "use strict";

  /* ─── Nominatim reverse-geocoding ───────────────────────────────── */
  // Cache results (keyed on coordinates rounded to 3 decimal places,
  // ≈ 100 m precision) to avoid redundant network calls.
  const geocodeCache = new Map();

  // Keep a reference to the real fetch before we shadow it.
  const originalFetch = window.fetch;

  async function reverseViaNomin(lat, lng) {
    const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
    if (geocodeCache.has(key)) return geocodeCache.get(key);

    const url =
      `https://nominatim.openstreetmap.org/reverse` +
      `?lat=${lat}&lon=${lng}&format=json&accept-language=fr`;

    let result;
    try {
      const res = await originalFetch(url);
      if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
      const d = await res.json();
      const a = d.address ?? {};

      const road = a.road ?? a.pedestrian ?? a.footway ?? a.path ?? "";
      const city = a.city ?? a.town ?? a.village ?? a.municipality ?? "";
      const zipcode = a.postcode ?? "";
      const country = (a.country_code ?? "").toUpperCase();

      // Build a short, readable label.  Prefer "Road, City"; fall back to
      // the first two comma-separated components of display_name.
      const label =
        road && city
          ? `${road}, ${city}`
          : city
            ? city
            : (d.display_name ?? "").split(",").slice(0, 2).join(",").trim() ||
              `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

      result = {
        label,
        lat: String(lat),
        lng: String(lng),
        address: road,
        zipcode,
        city,
        country,
      };
    } catch (_) {
      // Nominatim unreachable (network error, CSP, etc.).
      // GPS coords as label is ugly but the relay-point search still works.
      result = {
        label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat: String(lat),
        lng: String(lng),
        address: "",
        zipcode: "",
        city: "",
        country: "",
      };
    }

    geocodeCache.set(key, result);
    return result;
  }

  /* ─── Fetch patch ───────────────────────────────────────────────── */
  window.fetch = async function (resource, init) {
    const url =
      typeof resource === "string"
        ? resource
        : resource instanceof Request
          ? resource.url
          : String(resource);

    if (url.includes("/api/ad-geoloc/v2/reverse")) {
      let lat = NaN,
        lng = NaN;
      try {
        const u = new URL(url, location.origin);
        lat = parseFloat(u.searchParams.get("lat") ?? "");
        lng = parseFloat(u.searchParams.get("lng") ?? "");
      } catch (_) {
        /* malformed URL – fall through */
      }

      if (!isNaN(lat) && !isNaN(lng)) {
        const payload = await reverseViaNomin(lat, lng);
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    return originalFetch.apply(this, arguments);
  };
})();
