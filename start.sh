#!/usr/bin/env bash
# StockMind — One-command startup
set -e

cd "$(dirname "$0")"

echo ""
echo "╔══════════════════════════════════════╗"
echo "║        StockMind — Starting Up        ║"
echo "╚══════════════════════════════════════╝"
echo ""

# Activate venv
if [ ! -d ".venv" ]; then
  echo "⚙️  Creating virtual environment..."
  python3 -m venv .venv
fi

source .venv/bin/activate

# Install deps if needed
echo "📦 Checking dependencies..."
pip install -r backend/requirements.txt --quiet

echo ""
echo "🚀 Starting backend on http://localhost:8000"
echo "🌐 Open your browser at: http://localhost:8000"
echo ""
echo "Press Ctrl+C to stop."
echo ""

uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
