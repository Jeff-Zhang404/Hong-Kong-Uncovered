# Hong Kong Uncovered

[Open the live demo](https://jeff-zhang404.github.io/Hong-Kong-Uncovered/)

Hong Kong Uncovered is a React travel guide and day-by-day itinerary planner.
Visitors can explore 20 attractions, including eight universities, and 17 food
items. They can bookmark favorites, build their own itinerary or generate a
plan to edit. The static site runs in the browser. An optional local FastAPI
service adds SQLite storage for trips.

## Try it

### Generate a campus trip

1. In **Tourist Attractions**, select **Universities (8)** for the
   [eight UGC-funded universities](https://www.ugc.edu.hk/eng/ugc/site/fund_inst.html).
   Open **Show Details** for directions and each university's visitor page.
   Confirm access and any registration requirements before traveling.
2. Open **Trip Planner**. Leave **Trip name** blank, choose a start date and
   set **Days** to **5**. Select **Generate itinerary**.
3. Choose **University visits** to see all eight campuses over five days.
   A shorter trip shows how many universities fit the selected dates.
   Use **Try another** to change the order or **Save as new trip** to keep it.
   A blank name becomes `Hong Kong YYYY-MM-DD`. The form adds `(2)`, `(3)`
   and so on when needed.
4. Open any day to see the transit hints. Reorder the attractions and the
   directions will follow the new order.

The default full tour pairs CityU with HKBU in Kowloon Tong, CUHK with
EdUHK via Tai Po Market, and PolyU with Lingnan University on the Tuen Ma
line. The other two days combine the Central tram with HKU and Wong Tai Sin
with HKUST. Bookmarks can change the order.

### Build a trip by hand

1. In **Tourist Attractions**, filter by **Kowloon** and **Entertainment**.
   Save **Avenue of Stars**.
2. In **Food**, enter **100** in both price fields. Select **Add to trip**
   on **Ichiran Ramen**.
3. Create a two-day trip. Choose **Add to day 1** for the ramen.
4. Under **Add a stop**, choose **My bookmarks** and add **Avenue of Stars**.
   Move it above the ramen. Refresh to check the order.
5. Move the ramen to **Day 2** using its day selector. Removing the bookmark
   for Avenue of Stars leaves the itinerary intact.

## Features

- Search names, descriptions, highlights and categories. Combine keywords with
  region, interest, food classification and recommendation filters.
- Filter by estimated minimum spend in HKD. The price range includes both
  endpoints. Sort numerically in either direction and see the result count.
- View photos, descriptions and highlights in a detail dialog.
- Save attractions and food separately, search the saved items, and keep open
  tabs in sync. Existing bookmarks use the same `savedItemsComposite` key.
- Create multiple trips, rename them, change their dates and adjust their
  length from 1 to 31 days. Shortening a trip requires moving or removing stops
  on the days that would be lost.
- Add stops from the guide or bookmarks, reorder them, move them between days,
  remove individual stops or confirm deletion of an entire trip. Each item can
  appear once per day and can be revisited on other days.

The photos and catalog are demonstration content. Prices are illustrative
food estimates. The planner does not estimate transit costs, travel time or
total trip expenses.

## Suggestions and transport

**Generate itinerary** uses local rules in the browser. It requires no AI
service or API key. **City highlights**, **University visits** and **Nature
& views** rank groups of connected attractions. The planner prioritizes a
stop you just selected, campus routes for a university trip, then bookmarks.
It adds food ideas along the way and avoids suggesting a stop twice.
For long trips, it splits routes and leaves extra days free.

Previewing a plan does not save anything. **Fill empty days** preserves every
day with existing stops. If all days have plans, the preview offers to create
a separate trip for the same dates.

Transit hints are static. They do not check timetables, entrance restrictions
or disruptions. The [Google Maps links](https://developers.google.com/maps/documentation/urls/get-started)
request transit directions only when opened. Each link contains the destination
and, where available, the preceding attraction on that day. Food suggestions
have no fixed address. Trip names, dates and browser IDs stay out of the links.

Reference pages include [HKU](https://www.hku.hk/en/campus-life/visit-hku),
[PolyU](https://www.polyu.edu.hk/sao/student-resources-and-support-section/polyu-campus-tour/?sc_lang=en),
[CUHK](https://www.cuhk.edu.hk/en/university/visitors.html),
[HKUST](https://cso.hkust.edu.hk/tran/pt),
[CityU](https://www.cityu.edu.hk/visit/visit-cityu),
[HKBU](https://www.hkbu.edu.hk/en/quick-links/campus-map.html),
[Lingnan University](https://www.ln.edu.hk/about-lu/getting-to-lingnan),
[EdUHK](https://www.eduhk.hk/en/visitors),
[New Lantao Bus](https://www.nlb.com.hk/en/route/19),
[Star Ferry](https://starferry.com.hk/en/pier) and
[The Peak](https://www.thepeak.com.hk/en/getting-to-the-peak/transportation).

## Run the app

Use Node.js 20.19.x or 22.12+ with npm. From the repository root, install the frontend
dependencies once.

```sh
npm ci
```

### Browser mode

```sh
npm run dev
```

Open the URL printed by Vite, including `/Hong-Kong-Uncovered/`. The planner
shows **Stored in this browser**. Browser mode also powers the GitHub Pages
build and works without a Python server.

### Local API mode

Use Python 3.10+ and two terminals in the project root. In PowerShell,
create the environment and install packages once.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

Start the API in the first terminal.

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:create_app --factory --reload
```

Start the frontend in the second terminal.

```sh
npm run dev:api
```

On macOS or Linux, use `python3` to create the environment and
`.venv/bin/python` for the Python commands.

Open **Trip Planner** and check for **Local API · SQLite**. Vite proxies
`/api/trips` to `http://127.0.0.1:8000`. Visit the
[interactive API docs](http://127.0.0.1:8000/docs) to inspect the routes.
If the API is unavailable, restart it and select **Reload trips**. Failed
requests never silently switch storage modes.

| Data | Browser mode and GitHub Pages | Local API mode |
| --- | --- | --- |
| Catalog and filtering | Static JSON and React | Static JSON and React |
| Bookmarks | Browser localStorage | Browser localStorage |
| Trips | Browser localStorage | FastAPI and SQLite |

The two modes have independent trip lists. Switching modes does not transfer
or overwrite trips. Browser storage is specific to an origin, including the
port used for local development.

## How the planner works

The client sends a start date and an ordered array for each day. The API
accepts an optional name and derives one from the date if blank or omitted.
For example, this two-day request puts an attraction and a food item on the
first day and leaves the second day empty.

```json
{
  "name": "Harbour weekend",
  "start_date": "2027-01-02",
  "days": [
    [{"type": "tourist", "id": 1}, {"type": "food", "id": 1}],
    []
  ]
}
```

Both catalog entries have ID 1. The pair `(type, id)` identifies the correct
one without duplicating photos or descriptions. The API checks each pair
against the same JSON files loaded by React.

| Method | Route | Result |
| --- | --- | --- |
| GET | `/api/trips` | 200 with this browser's trips and ordered stops |
| POST | `/api/trips` | 201 with a new ID and version 1 |
| PUT | `/api/trips/{trip_id}` | 200 with the updated plan and incremented version. Include the current `version` in the body. |
| DELETE | `/api/trips/{trip_id}?version=1` | 204 on success. Use the current version. |

The local API stores data in `backend/trips.sqlite3`.

- `trips` holds the owner ID, name, start date, day count and revision. Keeping
  the day count preserves days without stops.
- `stops` references `trips.id` with `ON DELETE CASCADE`. Its primary key
  `(trip_id, day_index, position)` preserves the order within each day. A
  separate unique constraint prevents a repeated stop on the same day.
- A left join loads trips even when no stops exist. For short itineraries, a
  single PUT replaces the ordered stops in one transaction. If insertion fails,
  SQLite rolls back both the metadata update and the stop changes.
- The API checks ownership and version inside a write transaction. A stale
  edit or delete returns 409. An inaccessible trip returns 404. Invalid data,
  duplicate stops and malformed browser IDs return 422.

### Privacy and limitations

API mode generates a browser UUID and sends it as `X-Browser-Id` on each
request. It groups trips without requiring an account. Anyone who knows this
ID can access its trips. Keep this development API on localhost. Clearing site
storage removes browser-only data and the link to the SQLite records. The
SQLite rows remain on disk. There is no cross-device synchronization.

## Checks and deployment

```powershell
npm test
npm run lint
.\.venv\Scripts\python.exe -m unittest discover -s backend -v
npm run build
npm run preview
```

The Node tests cover filtering, photo credits, trip names, date boundaries,
suggestions, transit links, ordering and browser storage.
The Python tests use temporary databases to check validation, ownership,
restarts, conflicts, deletion and rollback.

Vite builds the browser version into `docs/` using the repository base path.
GitHub Pages serves `main` from `/docs`. Include the updated build when
publishing frontend changes. GitHub Pages does not run the Python API.

## Code guide

| Location | Responsibility |
| --- | --- |
| `public/data/` | Catalog and home page JSON |
| `src/components/guide.js` | Item keys, search, filters and price sorting |
| `src/components/SavedCompositeContext.jsx` | Browser bookmarks and cross-tab updates |
| `src/components/nav/pages/` | Guide, bookmarks and trip planning screens |
| `src/components/itinerary.js` | Day labels, trip length and stop movement |
| `src/components/planner.js` | Default names, route grouping, recommendations and transit links |
| `src/components/tripStore.js` | Browser storage and HTTP requests |
| `backend/main.py` | FastAPI routes, input validation and SQLite transactions |
| `tests/guide.test.mjs` and `backend/test_trips.py` | Frontend logic and API tests |

## Credits

Created by Xuantao (Jeff) Zhang as a front-end and HCI project, later expanded
with a Python trip planner.

Photography by Xuantao Zhang, with contributed photos from Muze Xiang and
Haoxuan Li. Some illustrations were generated with ChatGPT.

For the 21 additional photos, follow **Wikimedia Commons photo credits** in
the footer. Each entry links to the source and license and lists the author
and any edits. The metadata travels with each image in the
[attraction](public/data/TouristPageData.json) and [food](public/data/FoodPageData.json)
catalogs. Retain the attribution and applicable license when reusing an image.
