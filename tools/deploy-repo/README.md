# Recipe Recommender (deployment build)

The files the course server needs to run the Recipe Recommender at <https://recsys.uni-regensburg.de/group98> (university network or VPN). The server (Apache2 + mod_wsgi, Python 3.14) installs `requirements.txt`, imports `app` from `app.py` and serves it under `/group98`.

**Do not edit this branch.** The CI workflow of [recommender-system](https://github.com/hoanguyen1812/recommender-system) rebuilds it after every push to `main` that passes the tests and the smoke check. `BUILD_INFO.json` names the source commit. Make changes on `main` instead.

## What is here

| Path | What it is |
|---|---|
| `app.py` | the WSGI entry point: `app = create_app()` |
| `requirements.txt` | Flask, pydantic and pyuca, pinned |
| `recipe_app/` | the Flask app: API routes, the recommendation methods, saved data and the Admin pages |
| `frontend/` | the pages, a static export of the Next.js site |
| `dataset/` | all 58,424 recipes as a gzipped SQLite file, with its row counts and SHA-256 |
| `scripts/smoke_check.py` | loads the pages, the API and a fridge search under `/group98`; CI runs it before every push |
| `BUILD_INFO.json` | the source commit this build comes from |

## Data on the server

The app keeps everything it writes in `RECSYS_DATA_DIR` (`data/` when it is not set):

- `dataset/recipes-<hash>.sqlite`: the data set, unpacked from `dataset/recipes.sqlite.gz` on the first start after its SHA-256 is checked (about 5 s), then opened read-only. A new data set replaces the old file.
- `user-data.db`: saved searches, meal plans, ratings and the interaction log. The app creates its tables on start.

It makes no network calls and starts no other process.

## Run it locally

```powershell
py -3.14 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:RECSYS_URL_PREFIX = "/group98"; .venv\Scripts\python.exe app.py
```

Then open <http://127.0.0.1:5000/group98/>. Without `RECSYS_URL_PREFIX` the app is at <http://127.0.0.1:5000/>.
