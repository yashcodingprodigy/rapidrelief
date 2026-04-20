#!/usr/bin/env bash
# Rapid Relief – one-shot startup script
# Usage: chmod +x start.sh && ./start.sh

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "===  Rapid Relief – Starting all services  ==="

# ── ML Service ────────────────────────────────────────────────────────────────
echo ""
echo "→ ML Service (Python/Flask @ :5001)"
cd "$ROOT/ml-service"
if [ ! -d "venv" ]; then
  echo "  Creating Python venv…"
  python3 -m venv venv
fi
source venv/bin/activate
pip install -q -r requirements.txt
if [ ! -f "models/svm_classifier.pkl" ]; then
  echo "  Training ML models (first run)…"
  python data/seed_training_data.py
  python train_models.py
fi
python app.py &
ML_PID=$!
echo "  ML service PID: $ML_PID"

# ── Backend ───────────────────────────────────────────────────────────────────
echo ""
echo "→ Backend API (Node/Express @ :4000)"
cd "$ROOT/backend"
npm install --silent
if [ ! -f "data/rapid_relief.db" ]; then
  echo "  Seeding database…"
  node utils/seed.js
fi
npm start &
BE_PID=$!
echo "  Backend PID: $BE_PID"

# ── Frontend ──────────────────────────────────────────────────────────────────
echo ""
echo "→ Frontend (React @ :3000)"
cd "$ROOT/frontend"
npm install --silent
npm start &
FE_PID=$!
echo "  Frontend PID: $FE_PID"

echo ""
echo "==="
echo "  ML Service  → http://localhost:5001/health"
echo "  Backend API → http://localhost:4000/api/health"
echo "  Frontend    → http://localhost:3000"
echo "==="
echo ""
echo "Press Ctrl+C to stop all services."

trap "echo 'Stopping…'; kill $ML_PID $BE_PID $FE_PID 2>/dev/null; exit 0" SIGINT SIGTERM
wait
