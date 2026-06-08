# CEREBRO — CDR & IPDR Analysis Platform

A production-grade web application for telecom and security investigators to upload, browse, visualize, and analyze Call Detail Records (CDR) and IP Detail Records (IPDR).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/cdr-analyzer run dev` — run the frontend (port assigned by workflow)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (port 8080, all routes under `/api`)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec in `lib/api-spec`)
- Build: esbuild (ESM bundle)
- Frontend: React 18 + Vite 7 + Tailwind CSS v4 + Recharts + Leaflet

## Where things live

- DB schema: `lib/db/src/schema/index.ts`
- OpenAPI spec (source of truth): `lib/api-spec/src/openapi.yaml`
- Generated hooks (do not edit): `lib/api-client-react/`
- Generated Zod schemas (do not edit): `lib/api-zod/`
- API routes: `artifacts/api-server/src/routes/`
- Frontend pages: `artifacts/cdr-analyzer/src/pages/`
- Frontend components: `artifacts/cdr-analyzer/src/components/`

## Architecture decisions

- Contract-first API: OpenAPI spec drives all codegen (hooks + schemas). Run `codegen` after any spec change.
- pdfkit is marked **external** in `artifacts/api-server/build.mjs` because it reads `.afm` font files relative to its own `__dirname` at runtime — bundling breaks this path resolution.
- Drizzle `sql` tag rejects parameterized format strings for `date_trunc`/`to_char`; use `sql.raw()` for those literals.
- CDR location field accepts `lat,lon` format (e.g. `33.7294,73.0931`) for Geo Map plotting.
- Report PDF uses RC4 encryption (PDFKit `userPassword`/`ownerPassword`) for optional password protection.

## Product

- **Dashboard**: Live stats overview — CDR/IPDR counts, unique callers/IPs, anomalies, timeline and breakdown charts
- **CDR Records**: Searchable, filterable, paginated table with CSV export
- **IPDR Records**: Searchable, filterable, paginated table with CSV export
- **Network Graph**: Force-directed graph of communication pairs, CDR & IPDR modes, target highlights
- **Geo Map**: Leaflet/OpenStreetMap cell tower visualization from CDR location fields
- **Analysis**: Frequency charts, top-pairs table, anomaly detection with severity badges
- **Targets**: Manage tracked identifiers (phone, IP, IMEI, IMSI) highlighted in the graph
- **Data Import**: Drag-and-drop CSV/JSON/Excel upload with auto column mapping
- **Generate Report**: One-click PDF report with optional password protection

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `pdfkit` and `fontkit` must be in the `external` array in `artifacts/api-server/build.mjs`
- After adding new DB schema files, run `pnpm run typecheck:libs` to rebuild lib declarations
- `sql.raw()` required for date_trunc/to_char format string literals in Drizzle queries
- Clear mutations (`useClearCdrRecords`, `useClearIpdrRecords`) take no arguments — call `mutateAsync()` not `mutateAsync({})`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- Install scripts: `install.sh` (Linux/macOS), `install.ps1` (Windows)
- Start scripts: `start.sh` (Linux/macOS), `start.ps1` (Windows, created by install.ps1)
