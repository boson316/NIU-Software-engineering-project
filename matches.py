import json
import re
import sqlite3

from database import connect_database
from rosters import valid_name


MATCHES = "/api/matches"


def list_matches(db):
    matches = []
    for snapshot, updated_at in db.execute(
        "SELECT snapshot, updated_at FROM matches ORDER BY updated_at DESC, rowid DESC"
    ):
        record = json.loads(snapshot)
        game = record["game"]
        matches.append({
            "id": record["id"], "updatedAt": updated_at.replace(" ", "T") + "Z",
            "teams": [team["name"] for team in game["teams"]],
            "wins": [team["wins"] for team in game["teams"]],
            "scores": [team["score"] for team in game["teams"]],
            "sets": game["history"], "finished": game["finished"],
        })
    return matches


def get_matches(handler, path):
    try:
        with connect_database() as db:
            if path == MATCHES:
                handler.send_json(200, list_matches(db))
            else:
                row = db.execute("SELECT snapshot FROM matches WHERE id = ?",
                                 (path.removeprefix(MATCHES + "/"),)).fetchone()
                if row:
                    handler.send_json(200, json.loads(row[0]))
                else:
                    handler.send_json(404, {"error": "Match not found"})
    except sqlite3.Error:
        handler.send_json(500, {"error": "Could not read matches"})


def save_match(handler, record):
    match_id = record.get("id")
    revision = record.get("revision")
    if (
        not isinstance(match_id, str)
        or not re.fullmatch(r"[0-9a-f-]{36}", match_id)
        or type(revision) is not int
        or not 0 < revision <= 2**53 - 1
        or not valid_game(record.get("game"))
        or (record.get("previous") is not None and not valid_game(record["previous"]))
    ):
        handler.send_json(400, {"error": "Invalid match snapshot"})
        return
    try:
        with connect_database() as db, db:
            db.execute("""
                INSERT INTO matches (id, revision, snapshot) VALUES (?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    revision = excluded.revision, snapshot = excluded.snapshot,
                    updated_at = CURRENT_TIMESTAMP
                WHERE excluded.revision > matches.revision
            """, (match_id, revision, json.dumps(record)))
            stored_revision, = db.execute("SELECT revision FROM matches WHERE id = ?",
                                          (match_id,)).fetchone()
    except sqlite3.Error:
        handler.send_json(500, {"error": "Could not save match"})
    else:
        handler.send_json(200, {"revision": stored_revision})


def valid_game(game):
    def nonnegative(value):
        return type(value) is int and value >= 0

    def pair(values):
        return isinstance(values, list) and len(values) == 2

    def player(value):
        return nonnegative(value) and value <= 99

    def team_index(value):
        return type(value) is int and value in (0, 1)

    if not isinstance(game, dict) or type(game.get("mode")) is not int or game["mode"] not in (3, 5):
        return False
    teams = game.get("teams")
    history = game.get("history")
    return (
        pair(teams)
        and all(
            isinstance(team, dict) and valid_name(team.get("name"))
            and all(nonnegative(team.get(key)) for key in ("score", "wins", "timeouts"))
            and all(isinstance(team.get(key), list) and all(player(n) for n in team[key])
                    for key in ("roster", "middles"))
            and isinstance(team.get("lineup"), list) and len(team["lineup"]) == 6
            and all(n is None or player(n) for n in team["lineup"])
            and (team.get("libero") is None or player(team["libero"]))
            for team in teams
        )
        and game.get("sides") in ([0, 1], [1, 0])
        and all(team_index(index) for index in game["sides"])
        and team_index(game.get("serving"))
        and type(game.get("finished")) is bool
        and type(game.get("switched")) is bool
        and isinstance(history, list) and len(history) <= game["mode"]
        and all(pair(scores) and all(nonnegative(score) for score in scores) for scores in history)
        and (game.get("pending") is None or (
            isinstance(game["pending"], dict)
            and game["pending"].get("kind") in ("next", "switch")
            and team_index(game["pending"].get("team"))
        ))
        and isinstance(game.get("events"), list)
        and all(
            isinstance(event, dict) and team_index(event.get("team"))
            and nonnegative(event.get("set"))
            and pair(event.get("scores")) and all(nonnegative(score) for score in event["scores"])
            and (event.get("kind") == "timeout" or (
                event.get("kind") == "substitution"
                and player(event.get("out")) and player(event.get("in"))
            ))
            for event in game["events"]
        )
    )
