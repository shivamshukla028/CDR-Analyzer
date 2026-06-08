# CEREBRO — CDR & IPDR Intelligence Analysis Platform

A production-grade open-source tool for telecom investigators and security analysts to upload, browse, and analyze Call Detail Records (CDR) and IP Detail Records (IPDR).

---

## Features

| Module | Description |
|--------|-------------|
| **Dashboard** | Live summary stats — record counts, unique callers/IPs, anomaly count, timeline chart, call type & protocol breakdown |
| **CDR Records** | Searchable/filterable table of call records with export to CSV |
| **IPDR Records** | Searchable/filterable IP session table with export to CSV |
| **Network Graph** | Interactive force-directed communication graph — CDR & IPDR modes, target highlighting |
| **Geo Map** | Leaflet map plotting cell tower locations from CDR data (requires lat,lon location field) |
| **Analysis** | Frequency charts, top communication pairs table, anomaly detection with severity badges |
| **Targets** | Manage tracked phone numbers, IPs, IMEIs, IMSIs — highlighted in network graph |
| **Data Import** | Drag-and-drop upload for CDR/IPDR files (CSV, JSON, Excel) with flexible column mapping |
| **Report Generation** | One-click PDF report with optional password protection — covers all analysis data |

---

## Screenshots

> Upload CDR/IPDR files via **Data Import**, then explore all modules. The app starts empty and populates live as data is imported.

---

## Tech Stack

- **Backend**: Node.js 24, Express 5, Drizzle ORM, PostgreSQL
- **Frontend**: React 18, Vite 7, Tailwind CSS v4, Recharts, Leaflet
- **PDF Reports**: PDFKit (server-side, password-encrypted)
- **Package Manager**: pnpm workspaces
- **Language**: TypeScript 5.9 (strict)

---

## Requirements

| Tool | Minimum Version |
|------|----------------|
| Node.js | 20+ (24 recommended) |
| pnpm | 9+ |
| PostgreSQL | 14+ |

---

## Quick Install

### Linux / macOS

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/cerebro-cdr-analyzer.git
cd cerebro-cdr-analyzer

# 2. Run the install script
chmod +x install.sh
./install.sh
```

### Windows (PowerShell)

```powershell
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/cerebro-cdr-analyzer.git
cd cerebro-cdr-analyzer

# 2. Run the install script
.\install.ps1
```

---

## Manual Setup

### 1. Install dependencies

```bash
npm install -g pnpm
pnpm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and fill in your DATABASE_URL
```

### 3. Create the database

```bash
# PostgreSQL — create a database named 'cerebro'
createdb cerebro

# Or using psql:
psql -U postgres -c "CREATE DATABASE cerebro;"
```

### 4. Run database migrations

```bash
pnpm --filter @workspace/db run push
```

### 5. Start the application

```bash
# Start API server (port 8080)
pnpm --filter @workspace/api-server run dev &

# Start frontend (port 3000)
pnpm --filter @workspace/cdr-analyzer run dev &
```

Open your browser at **http://localhost:3000**

---

## Environment Variables

Create a `.env` file in the project root:

```env
# Required — PostgreSQL connection string
DATABASE_URL=postgresql://postgres:password@localhost:5432/cerebro

# Optional — individual connection params (alternative to DATABASE_URL)
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=password
PGDATABASE=cerebro

# Optional — session secret
SESSION_SECRET=your-random-secret-here

# Optional — log level (default: info)
LOG_LEVEL=info
```

---

## Supported CDR File Columns

The importer auto-detects these column name variants:

| Field | Accepted Column Names |
|-------|-----------------------|
| Caller | `caller`, `a_number`, `from`, `msisdn_a` |
| Callee | `callee`, `b_number`, `to`, `msisdn_b` |
| Call Type | `call_type`, `type`, `service_type` |
| Duration | `duration`, `duration_seconds`, `call_duration` |
| Timestamp | `timestamp`, `date`, `call_date`, `datetime`, `start_time` |
| IMEI | `imei` |
| IMSI | `imsi` |
| Cell Tower | `cell_tower`, `cell_id`, `bts` |
| Location | `location`, `lac`, `area` |
| Roaming | `roaming`, `is_roaming` |

### Sample CDR CSV

```csv
caller,callee,call_type,duration,timestamp,imei,cell_tower,location
+14155551234,+14155555678,voice,120,2024-01-15 09:23:00,355123456789012,BTS_001,33.7294,73.0931
+14155551234,+14155559999,sms,0,2024-01-15 10:01:00,,BTS_002,
```

---

## Supported IPDR File Columns

| Field | Accepted Column Names |
|-------|-----------------------|
| Source IP | `src_ip`, `source_ip`, `client_ip` |
| Dest IP | `dst_ip`, `dest_ip`, `destination_ip`, `server_ip` |
| Protocol | `protocol`, `proto` |
| Bytes In | `bytes_in`, `download_bytes`, `rx_bytes` |
| Bytes Out | `bytes_out`, `upload_bytes`, `tx_bytes` |
| Session Start | `session_start`, `start_time`, `timestamp`, `date` |
| Domain | `domain`, `hostname`, `fqdn` |
| Application | `application`, `app`, `service` |
| User ID | `user_id`, `username`, `subscriber_id` |

### Sample IPDR CSV

```csv
src_ip,dst_ip,protocol,bytes_in,bytes_out,session_start,domain,application
192.168.1.10,8.8.8.8,UDP,512,256,2024-01-15 08:00:00,dns.google,DNS
10.0.0.5,142.250.80.46,TCP,2048000,512000,2024-01-15 09:00:00,google.com,HTTPS
```

---

## Geo Map — Location Format

For cell tower mapping, include a `location` field in **`lat,lon`** format:

```
33.7294,73.0931     ← Islamabad, Pakistan
24.8607,67.0011     ← Karachi, Pakistan
31.5204,74.3587     ← Lahore, Pakistan
```

---

## Report Generation

Click **Generate Report** in the sidebar to export a PDF covering:

- Executive summary (key metrics, date ranges)
- Tracked investigation targets
- Top callers by frequency
- Top source IPs by session count
- Top communication pairs
- High-frequency anomalies

**Password protection**: Enter a password in the dialog. The generated PDF will require that password to open. The password is applied using RC4 encryption via PDFKit.

---

## Project Structure

```
cerebro-cdr-analyzer/
├── artifacts/
│   ├── api-server/          # Express 5 API server
│   │   └── src/
│   │       ├── routes/      # upload, cdr, ipdr, analysis, targets, report
│   │       └── lib/         # logger, db connection
│   └── cdr-analyzer/        # React + Vite frontend
│       └── src/
│           ├── pages/       # dashboard, cdr-records, ipdr-records, network-graph, map, analysis, targets, upload
│           └── components/  # report-dialog, ui/
├── lib/
│   ├── db/                  # Drizzle ORM schema + migrations
│   │   └── src/schema/      # cdr_records, ipdr_records, targets tables
│   ├── api-spec/            # OpenAPI 3.1 spec (source of truth)
│   ├── api-client-react/    # Generated React Query hooks (do not edit)
│   └── api-zod/             # Generated Zod schemas (do not edit)
├── install.sh               # Linux/macOS one-command installer
├── install.ps1              # Windows PowerShell installer
├── .env.example             # Environment variable template
└── pnpm-workspace.yaml      # Workspace config
```

---

## Development Commands

```bash
# Full typecheck
pnpm run typecheck

# Regenerate API hooks from OpenAPI spec
pnpm --filter @workspace/api-spec run codegen

# Push DB schema changes (dev only)
pnpm --filter @workspace/db run push

# Build API server
pnpm --filter @workspace/api-server run build
```

---

## License

MIT License — free for personal and commercial use.

---

## Contributing

Pull requests welcome. Please run `pnpm run typecheck` before submitting.
"# CDR-Analyzer" 
