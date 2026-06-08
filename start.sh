#!/usr/bin/env bash
# CEREBRO — Quick Start Script
# Run: ./start.sh

set -e
trap 'echo "Shutting down..."; kill %1 %2 2>/dev/null; exit' INT TERM

# Load .env if it exists
if [ -f .env ]; then
  export $(grep -v '^#' .env | grep -v '^$' | xargs)
fi

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL is not set. Run ./install.sh first or edit .env"
  exit 1
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Starting CEREBRO..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo "→ API server  (port 8080)..."
pnpm --filter @workspace/api-server run dev &
API_PID=$!

sleep 2

echo "→ Frontend    (port 3000)..."
pnpm --filter @workspace/cdr-analyzer run dev &
FRONTEND_PID=$!

echo ""
echo "  CEREBRO is running!"
echo "  Open: http://localhost:3000"
echo "  Press Ctrl+C to stop."
echo ""

wait $API_PID $FRONTEND_PID
