# Web app

The Next.js UI of the recipe recommender. It has no server code: `npm run build` exports static files, which `npm run build:frontend` (at the root) copies to `frontend/`, and the Flask app in `recipe_app/` serves them together with the `/api` routes. Setup and the full picture are in the [root README](../README.md); run everything from the repository root with `npm run dev`.

## Layout

| Path                   | What it holds                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------- |
| `src/app/`             | Pages (all static; a recipe opens at `/recipes/view?id=<id>`)                           |
| `src/lib/api/`         | Browser API client, zod response schemas, TanStack Query hooks, generated OpenAPI types |
| `src/lib/base-path.ts` | The URL prefix the app is served under; every `/api` call goes through `apiUrl()`       |
| `src/features/`        | Page-level features                                                                     |
| `src/components/`      | Layout, shared feedback states and shadcn/ui primitives (`ui/`)                         |

## Scripts

Run these inside `web/`, or use the root scripts that wrap them.

| Script              | Purpose                                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `npm run dev`       | Next.js dev server on port 3000; it forwards `/api` to Flask on port 5000 (the root `npm run dev` starts both) |
| `npm run build`     | Static export to `out/`, built with the base path placeholder `/__recsys_base__`                               |
| `npm test`          | Vitest unit and component tests                                                                                |
| `npm run lint`      | ESLint with zero warnings allowed                                                                              |
| `npm run typecheck` | Route type generation and `tsc --noEmit`, including the zod and OpenAPI contract check                         |
| `npm run api:types` | Regenerates `schema.d.ts` from `openapi.json`                                                                  |

## URL prefix

On the university server the app lives under a prefix such as `/group98/`. The export is built with the placeholder base path `/__recsys_base__`; Flask replaces it with the real prefix (`request.script_root`, empty when run at the root) as it serves each HTML, JS, CSS and RSC file. Never hard-code an absolute path: use `next/link`, the router, `apiUrl()` or `recipeHref()`.

## Configuration

Copy `.env.example` to `.env.local` to point the dev server at another Flask address. `FLASK_DEV_URL` defaults to `http://127.0.0.1:5000`.
