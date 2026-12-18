import time

from fastapi.testclient import TestClient

from app.main import app

SAMPLE_PGN = """[Event "Club Championship"]
[Site "Online"]
[Date "2025.05.10"]
[White "PlayerA"]
[Black "PlayerB"]
[WhiteElo "1850"]
[BlackElo "1820"]
[Result "1-0"]

1. e4 {[%clk 0:10:00]} e5 {[%clk 0:10:00]}
2. Nf3 {[%clk 0:09:52]} Nc6 {[%clk 0:09:49]}
3. Bb5 {[%clk 0:09:45]} a6 {[%clk 0:09:40]}
4. Ba4 {[%clk 0:09:38]} Nf6 {[%clk 0:09:31]}
5. O-O {[%clk 0:09:30]} Be7 {[%clk 0:09:20]}
6. Re1 {[%clk 0:09:22]} b5 {[%clk 0:09:10]}
7. Bb3 {[%clk 0:09:15]} d6 {[%clk 0:09:01]}
8. c3 {[%clk 0:09:05]} O-O {[%clk 0:08:52]} 1-0
"""

HEADERS = {"X-Client-Token": "test-client-12345"}


def test_health_check():
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"
        assert data["stockfish_available"] is True


def test_paste_invalid_and_valid_pgn():
    with TestClient(app) as client:
        bad = client.post(
            "/api/games/paste",
            json={"pgn": "1. e4 e5 2. Nf3 Nc6 3. Qxe5"},
            headers=HEADERS,
        )
        assert bad.status_code == 400

        good = client.post(
            "/api/games/paste",
            json={"pgn": SAMPLE_PGN},
            headers=HEADERS,
        )
        assert good.status_code == 200
        body = good.json()
        assert body["game"]["white_player"] == "PlayerA"
        assert body["game"]["has_clock_data"] is True
        assert body["game"]["total_plies"] == 16
        assert len(body["moves"]) == 16

        # Cleanup
        client.delete(f"/api/games/{body['game']['id']}", headers=HEADERS)


def test_upload_pgn_and_run_stockfish_fairplay_pipeline():
    with TestClient(app) as client:
        # Reject wrong extension
        bad_file = client.post(
            "/api/games/upload",
            files={"file": ("game.txt", b"1. e4 e5", "text/plain")},
            headers=HEADERS,
        )
        assert bad_file.status_code == 400

        # Upload valid PGN
        up = client.post(
            "/api/games/upload",
            files={"file": ("sample.pgn", SAMPLE_PGN.encode("utf-8"), "application/x-chess-pgn")},
            headers=HEADERS,
        )
        assert up.status_code == 200
        game_id = up.json()["game"]["id"]

        # Start analysis
        start = client.post(
            "/api/analysis/start",
            json={"game_id": game_id},
            headers=HEADERS,
        )
        assert start.status_code == 202

        # Poll until completed
        status_val = "queued"
        for _ in range(60):
            st = client.get(f"/api/analysis/{game_id}/status", headers=HEADERS)
            assert st.status_code == 200
            status_val = st.json()["status"]
            if status_val in {"completed", "failed"}:
                break
            time.sleep(0.25)

        assert status_val == "completed"

        analysis_res = client.get(f"/api/analysis/{game_id}", headers=HEADERS)
        assert analysis_res.status_code == 200
        analysis = analysis_res.json()
        assert len(analysis["moves"]) == 16
        assert analysis["white_stats"]["accuracy_percent"] >= 0
        assert analysis["black_stats"]["accuracy_percent"] >= 0

        fp_res = client.get(f"/api/fairplay/{game_id}", headers=HEADERS)
        assert fp_res.status_code == 200
        fp = fp_res.json()
        assert 0 <= fp["overall_review_priority_score"] <= 100
        assert fp["overall_concern_level"] in {
            "Low concern",
            "Moderate concern",
            "Elevated concern",
            "High concern",
        }
        assert len(fp["limitations"]) >= 3

        # History check & delete
        hist = client.get("/api/games/history", headers=HEADERS)
        assert hist.status_code == 200
        assert any(g["id"] == game_id for g in hist.json())

        deleted = client.delete(f"/api/games/{game_id}", headers=HEADERS)
        assert deleted.status_code == 204
