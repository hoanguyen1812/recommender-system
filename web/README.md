# Web app

The Next.js UI and backend-for-frontend (BFF) of the recipe recommender demo. Setup, training and the full picture are in the [root README](../README.md); run everything from the repository root with `npm run dev`.

## Layout

| Path              | What it holds                                                                           |
| ----------------- | --------------------------------------------------------------------------------------- |
| `src/app/`        | Pages, plus `api/*` route handlers that forward to the FastAPI service                  |
| `src/lib/server/` | Server-only proxy to FastAPI: timeouts, cancellation, error mapping                     |
| `src/lib/api/`    | Browser API client, zod response schemas, TanStack Query hooks, generated OpenAPI types |
| `src/features/`   | Page-level features                                                                     |
| `src/components/` | Layout, shared feedback states and shadcn/ui primitives (`ui/`)                         |

## Scripts

Run these inside `web/`, or use the root scripts that wrap them.

| Script              | Purpose                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run dev`       | Next.js dev server on port 3000 (needs FastAPI on port 8000)                                                 |
| `npm run build`     | Production build                                                                                             |
| `npm test`          | Vitest unit and component tests                                                                              |
| `npm run lint`      | ESLint with zero warnings allowed                                                                            |
| `npm run typecheck` | Route type generation and `tsc --noEmit`, including the zod and OpenAPI contract check                       |
| `npm run api:types` | Regenerates `schema.d.ts` from `openapi.json` (`npm run api:types` at the root also re-exports the document) |

## Configuration

Copy `.env.example` to `.env.local` to point the BFF at another FastAPI address. `BACKEND_URL` defaults to `http://127.0.0.1:8000`.
