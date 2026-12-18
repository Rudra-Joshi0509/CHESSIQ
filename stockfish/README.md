# Local Stockfish Binary Directory

Place your local Windows Stockfish executable here (for example `stockfish-windows-x86-64-avx2.exe`) and point `STOCKFISH_PATH` in `backend/.env` to it.

Binaries in this folder are gitignored. In production (`backend/Dockerfile`), Stockfish is installed directly into the Linux container image.
