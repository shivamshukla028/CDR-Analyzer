#!/usr/bin/env bash
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  CEREBRO — CDR & IPDR Analysis Platform"
echo "  One-Command Installer (Linux / macOS)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ── Check Node.js ─────────────────────────────────────────────────────────────
if ! command -v node &>/dev/null; then
  echo -e "${RED}✗ Node.js not found.${NC}"
  echo "  Install it from https://nodejs.org (v20+ required)"
  exit 1
fi

NODE_VER=$(node -e "process.stdout.write(process.versions.node)")
echo -e "${GREEN}✓ Node.js ${NODE_VER}${NC}"

# ── Check/Install pnpm ────────────────────────────────────────────────────────
if ! command -v pnpm &>/dev/null; then
  echo -e "${YELLOW}⟳ Installing pnpm...${NC}"
  npm install -g pnpm
fi
echo -e "${GREEN}✓ pnpm $(pnpm --version)${NC}"

# ── Check PostgreSQL ──────────────────────────────────────────────────────────
if ! command -v psql &>/dev/null; then
  echo -e "${YELLOW}⚠  PostgreSQL client (psql) not found.${NC}"
  echo "   Make sure PostgreSQL 14+ is running and set DATABASE_URL manually."
  PG_AVAILABLE=false
else
  echo -e "${GREEN}✓ PostgreSQL found${NC}"
  PG_AVAILABLE=true
fi

# ── Create .env ───────────────────────────────────────────────────────────────
if [ ! -f .env ]; then
  cp .env.example .env
  echo -e "${GREEN}✓ Created .env from .env.example${NC}"
  echo ""

  if [ "$PG_AVAILABLE" = true ]; then
    echo -e "${YELLOW}Enter PostgreSQL connection details:${NC}"
    read -rp "  Host     [localhost]: " DB_HOST
    DB_HOST=${DB_HOST:-localhost}
    read -rp "  Port     [5432]: " DB_PORT
    DB_PORT=${DB_PORT:-5432}
    read -rp "  Username [postgres]: " DB_USER
    DB_USER=${DB_USER:-postgres}
    read -rsp "  Password: " DB_PASS
    echo ""
    read -rp "  Database [cerebro]: " DB_NAME
    DB_NAME=${DB_NAME:-cerebro}

    DB_URL="postgresql://${DB_USER}:${DB_PASS}@${DB_HOST}:${DB_PORT}/${DB_NAME}"

    # Try to create the database
    echo -e "${YELLOW}⟳ Creating database '${DB_NAME}'...${NC}"
    PGPASSWORD="$DB_PASS" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -c "CREATE DATABASE $DB_NAME;" 2>/dev/null || true

    # Update .env
    sed -i.bak "s|DATABASE_URL=.*|DATABASE_URL=${DB_URL}|" .env
    sed -i.bak "s|PGHOST=.*|PGHOST=${DB_HOST}|" .env
    sed -i.bak "s|PGPORT=.*|PGPORT=${DB_PORT}|" .env
    sed -i.bak "s|PGUSER=.*|PGUSER=${DB_USER}|" .env
    sed -i.bak "s|PGPASSWORD=.*|PGPASSWORD=${DB_PASS}|" .env
    sed -i.bak "s|PGDATABASE=.*|PGDATABASE=${DB_NAME}|" .env
    rm -f .env.bak
    echo -e "${GREEN}✓ DATABASE_URL configured${NC}"
  else
    echo -e "${YELLOW}  Edit .env and set DATABASE_URL before running the app.${NC}"
  fi
else
  echo -e "${GREEN}✓ .env already exists — skipping${NC}"
  DB_URL=$(grep DATABASE_URL .env | cut -d '=' -f2-)
fi

# ── Install dependencies ──────────────────────────────────────────────────────
echo ""
echo -e "${YELLOW}⟳ Installing dependencies...${NC}"
pnpm install
echo -e "${GREEN}✓ Dependencies installed${NC}"

# ── Run DB migrations ─────────────────────────────────────────────────────────
echo ""
echo -e "${YELLOW}⟳ Applying database schema...${NC}"
if pnpm --filter @workspace/db run push; then
  echo -e "${GREEN}✓ Database schema applied${NC}"
else
  echo -e "${RED}✗ Database schema failed. Check your DATABASE_URL in .env${NC}"
  echo "   After fixing, run: pnpm --filter @workspace/db run push"
fi

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN}  Installation complete!${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  To start the app, run:"
echo ""
echo "    # Terminal 1 — API server"
echo "    pnpm --filter @workspace/api-server run dev"
echo ""
echo "    # Terminal 2 — Frontend"
echo "    pnpm --filter @workspace/cdr-analyzer run dev"
echo ""
echo "  Then open: http://localhost:3000"
echo ""
echo "  Or use the convenience script:"
echo "    ./start.sh"
echo ""

# ── Write start.sh ────────────────────────────────────────────────────────────
cat > start.sh << 'STARTEOF'
#!/usr/bin/env bash
echo "Starting CEREBRO..."
trap 'kill %1 %2 2>/dev/null; exit' INT TERM

export $(grep -v '^#' .env | xargs)

pnpm --filter @workspace/api-server run dev &
sleep 2
pnpm --filter @workspace/cdr-analyzer run dev &

wait
STARTEOF
chmod +x start.sh
echo -e "${GREEN}✓ start.sh created — run ./start.sh to launch${NC}"
echo ""
