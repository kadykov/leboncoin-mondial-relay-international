# leboncoin-mondial-relay-international

A Tampermonkey userscript that removes the France-only restriction on
Mondial Relay pickup point search on [leboncoin.fr](https://www.leboncoin.fr).

With the script active you can drag the map to Belgium (or any other
neighbouring country) and click **"Rechercher ici"** — the normal relay-point
list updates with points in that country, which you can then select and
proceed to checkout as usual.

---

## Background

Leboncoin supports Mondial Relay shipments, and Mondial Relay itself operates
across several European countries (Belgium, the Netherlands, Luxembourg,
Germany, Spain, etc.).  The Mondial Relay API used internally by leboncoin
returns relay points in any of those countries without restriction.

However, the address-search autocomplete field and the map's **"Rechercher
ici"** button both call leboncoin's own geocoder
(`/api/ad-geoloc/v2/reverse`), which rejects coordinates outside metropolitan
France and returns an error, blocking the relay-point lookup.

### What the script does

The script patches `window.fetch` at page load time.  When it detects a call
to `/api/ad-geoloc/v2/reverse`, it:

1. Calls [Nominatim](https://nominatim.openstreetmap.org/) (OpenStreetMap's
   geocoder, free and CORS-enabled) to reverse-geocode the coordinates into
   a human-readable address.
2. Returns a synthetic success response to the page in the format it expects.
3. The page then proceeds to call `pick_up_drop_off_points` with those
   coordinates — an endpoint that has **no country restriction** and happily
   returns relay points across Europe.

---

## Installation

### Quick install (recommended)

1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser extension (Chrome, Firefox, Edge, Safari).
2. Open [direct link to leboncoin-mondial-relay-international.user.js](https://raw.githubusercontent.com/kadykov/leboncoin-mondial-relay-international/main/leboncoin-mondial-relay-international.user.js)  in your browser. Tampermonkey will prompt you to install the script automatically.

Or use the raw URL directly:

```
https://raw.githubusercontent.com/kadykov/leboncoin-mondial-relay-international/main/leboncoin-mondial-relay-international.user.js
```

### Manual install (alternative)

1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser extension (Chrome, Firefox, Edge, Safari).
2. Open the Tampermonkey dashboard and click **Create a new script**.
3. Delete the placeholder content and paste the contents of [`leboncoin-mondial-relay-international.user.js`](leboncoin-mondial-relay-international.user.js).
4. Save (`Ctrl+S` / `Cmd+S`). The script is now active on all `leboncoin.fr` pages.

---

## Usage

The script is completely transparent — there is no UI to interact with.

1. Open a listing on leboncoin.fr that offers Mondial Relay shipping.
2. Proceed to the delivery step.  Enter any valid **French** address in the
   *"1. Trouver les points de retrait près de :"* field to get an initial list
   of relay points (this is required once to open the map link).
3. Click **"Voir plus de détails"** on any relay point.  The map view opens.
4. **Drag the map** to the country / city where you want to pick up your
   parcel.
5. Click **"Rechercher ici"**.  The relay-point list updates with points near
   the new map centre.
6. Select your preferred relay point.  The map closes and the selected point
   is shown in the delivery step as usual.
7. Proceed to payment normally.

To disable the script (for example, to restore the original behaviour), toggle
it off in the Tampermonkey dashboard.

---

## Known limitations

* **Address field shows a geocoded address, not a French city name.**  After
  selecting a relay point outside France, the *"1. Trouver les points de
  retrait près de :"* field will show the Nominatim-derived address (e.g.
  *"Rue Rogier, Mons"*) instead of a French city.  This is cosmetic and does
  not affect checkout.

* **"Nous n'avons pas réussi à récupérer les infos du point relais" toast.**
  After clicking "Rechercher ici" over a non-French area, a brief error toast
  may appear.  This comes from a secondary API call for relay-point metadata
  that is unrelated to the search itself.  The relay-point list renders
  correctly and checkout proceeds normally; the toast can be safely ignored.

* **Nominatim rate limit.**  Nominatim enforces a maximum of 1 request per
  second.  The script caches results, so in practice only one reverse-geocode
  call is made per "Rechercher ici" click.  Heavy automated use is not
  supported — but that is not the intended use case.

* **If Nominatim is unreachable** (e.g. blocked by a corporate proxy), the
  address field will fall back to showing raw GPS coordinates.  The relay-point
  search itself will still work correctly.

---

## License

[MIT](LICENSE)
