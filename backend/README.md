---
title: CHESSIQ API
emoji: ♞
colorFrom: emerald
colorTo: slate
sdk: docker
app_port: 7860
pinned: false
---

# CHESSIQ Backend (FastAPI + Stockfish)

Dockerized FastAPI backend with Stockfish UCI engine analysis and statistical fair-play investigation.

## Required Space Secrets / Variables
- `ENVIRONMENT=production`
- `DEBUG=false`
- `DATABASE_URL=postgresql+psycopg://...` (from Neon or Supabase)
- `CORS_ORIGINS=https://your-vercel-app.vercel.app`
- `STOCKFISH_PATH=/usr/games/stockfish`
- `MAX_CONCURRENT_ENGINES=2`
