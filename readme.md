# Ayurvedic Herb Traceability Prototype

## Overview
- **Purpose**: Demonstrate end-to-end traceability for Ayurvedic herbs across farming, transport, and manufacturing stages.
- **Tech Stack**: Next.js 13 App Router, React 18, Tailwind CSS (shadcn/ui), TypeScript, Leaflet, and file-based storage.
- **Core Idea**: Collect geolocated events from multiple actors, hash-link them to simulate blockchain integrity, and expose consumer-facing timelines & maps.

## Platform Roles & Journeys
- **Farmer**: Authenticates, captures current GPS coordinates, registers herb batches, and starts the hash chain with a `COLLECTED` event. Each batch issues a QR code in `/api/batches` backed by `lib/qr`.
- **Transporter**: Finds batches by ID, adds geolocated events (`PICKUP`, `TRANSPORT`, `QUALITY_CHECK`) via `/api/events`, extending the chain.
- **Manufacturer**: Locates a batch, captures on-site GPS, and creates a product via `/api/products`. This adds a `PROCESSING` batch event, generates a product QR code, and stores root hashes for consumer verification.
- **Consumer**: Scans QR to landing pages in `app/batch/[id]` or `app/product/[id]`, viewing timelines, event hashes, and a Leaflet journey map.

## Application Architecture
- **Next.js App Router**: All pages under `app/`. Layout at `app/layout.tsx` loads global styles.
- **Authentication**: Cookie-based session (JSON payload). `/api/auth/register` uses `lib/auth.registerUser` to hash passwords and save JSON. `/api/auth/login` validates credentials via bcrypt and writes a `user-session` cookie client-side.
- **Dashboards**:
  - `app/farmer/dashboard/page.tsx`: Farmer portal with batch creation form, geolocation helper, and batch list.
  - `app/transporter/dashboard/page.tsx`: Search for batches, add transport events, modal dialog for geolocated inputs.
  - `app/manufacturer/dashboard/page.tsx`: Search batches, create products including location capture, and view product catalog.
- **Public Landing (`app/page.tsx`)**: Marketing hero, tagline "Authenticity from Farm to Formulation. Trace Every Step.", role cards, blockchain feature highlights.
- **Traceability Views**:
  - `app/batch/[id]/page.tsx`: Fetches batch, verifies hash chain via `/api/verify-chain`, renders `Timeline` and `TraceabilityMap`.
  - `app/product/[id]/page.tsx`: Fetches product and linked batch, verifies chain, shows stats & map.

## API Layer
- `app/api/auth/login/route.ts`: POST `{ email, password }` → returns user sans password.
- `app/api/auth/register/route.ts`: POST new user; ensures role ∈ {farmer, transporter, manufacturer}.
- `app/api/batches/route.ts`: GET by `batchId` or `userId`; POST creates batch + initial event + QR.
- `app/api/events/route.ts`: POST adds transport events, computing hashes via `lib/crypto.computeEventHash` and persisting to batches JSON.
- `app/api/products/route.ts`: GET by product or user; POST creates product, injects manufacturer `PROCESSING` event with provided geolocation, generates QR and root hash.
- `app/api/verify-chain/route.ts`: POST events array, verifies hash continuity using `lib/crypto.verifyEventChain`.

## Data Layer (`lib/storage.ts`)
- Stores JSON files in `data/` for `users.json`, `batches.json`, `products.json`.
- Provides typed utilities: `getUsers`, `saveUsers`, `getBatches`, `saveBatches`, `getProducts`, etc.
- Event model ensures `type` is a union of valid steps: `COLLECTED | PICKUP | TRANSPORT | PROCESSING | QUALITY_CHECK`.

## Integrity & Blockchain Simulation
- `lib/crypto.ts`: SHA-256 hashing for event & batch root hashes, pseudo transaction hash generator, chain verification by matching `prevHash`.
- `Timeline` component highlights hash snippets, transaction IDs, and previous hash linking for transparency.
- Every new event uses `generateTxnHash` to encode a pseudo blockchain transaction ID.

## Geolocation & Mapping
- Dashboards query `navigator.geolocation` with permission status management. Buttons like "Use Current Location" populate lat/lng, with fallbacks if permissions denied.
- `components/ui/map.tsx`: Dynamically loads `react-leaflet` to avoid SSR issues. Provides fallback `SimpleMap` listing events if Leaflet fails. Centers map on averaged coordinates, draws `Polyline` to connect event markers.

## QR Code Generation
- `lib/qr.ts` wraps the `qrcode` library to produce data URLs for batch/product QR codes, embedded into dashboard dialogs and consumer pages.

## UI Layer
- Built using shadcn/ui primitives in `components/ui/`. Timeline and dialog components highlight major events with icons from `lucide-react`.
- Toast/sonner utilities available under `components/ui` (not yet wired into dashboards).

## End-to-End Flow
1. **Farmer** creates batch → `/api/batches` writes batch + `COLLECTED` event, QR generated.
2. **Transporter** searches batch → `/api/events` appends event with new hash referencing previous hash.
3. **Manufacturer** processes batch → `/api/products` pushes `PROCESSING` event and stores product record + QR.
4. **Consumer** scans QR → Product page fetches linked batch, verifies hash chain, renders timeline & map.

## Running Locally
- **Install**: `npm install --legacy-peer-deps`
- **Develop**: `npm run dev`
- **Build**: Remove `.next` if permissions issue (`Remove-Item -Recurse -Force .next` on PowerShell), then `npm run build`.
- Requires Node.js 18+. Geolocation calls work over HTTPS or `localhost`.

## Project Limitations & Next Steps
- File-based storage suited for prototypes; replace with database + auth tokens for production.
- Session cookie lacks signing/expiry enforcement; real deployment should use secure storage.
- Hash verification currently ensures linkage only; future work could recompute hashes for stronger validation.
- Maps rely on dynamic import; consider memoizing data or caching tiles for performance.
- Expand dashboards with toasts, analytics, or inventory management.
