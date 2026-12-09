import json
import sqlite3

from database import connect_database


ROSTERS_PATH = "/api/rosters"
ROSTER_POST_PATHS = (ROSTERS_PATH, ROSTERS_PATH + "/rename", ROSTERS_PATH + "/delete")


def list_rosters(db):
    return [
        {"name": name, "roster": json.loads(players)}
        for name, players in db.execute("SELECT name, players FROM rosters ORDER BY id")
    ]


def valid_name(name):
    return (
        isinstance(name, str)
        and 0 < len(name.strip()) <= 40
        and not any(0xD800 <= ord(char) <= 0xDFFF for char in name)
    )


def get_rosters(handler):
    try:
        with connect_database() as db:
            rosters = list_rosters(db)
    except sqlite3.Error:
        handler.send_json(500, {"error": "Could not read rosters"})
    else:
        handler.send_json(200, rosters)


def post_roster(handler, path, draft):
    name = draft.get("name")
    players = draft.get("roster")
    if path != ROSTERS_PATH:
        manage_roster(handler, path, name, draft.get("newName"))
        return
    if (
        not valid_name(name)
        or not isinstance(players, list)
        or not 0 < len(players) <= 100
        or any(type(number) is not int or not 0 <= number <= 99 for number in players)
        or len(set(players)) != len(players)
    ):
        handler.send_json(400, {"error": "Invalid team name or player numbers"})
        return

    try:
        with connect_database() as db, db:
            db.execute("""
                INSERT INTO rosters (name, players) VALUES (?, ?)
                ON CONFLICT(name) DO UPDATE SET players = excluded.players
            """, (name.strip(), json.dumps(sorted(players))))
            rosters = list_rosters(db)
    except sqlite3.Error:
        handler.send_json(500, {"error": "Could not save roster"})
    else:
        handler.send_json(200, rosters)


def manage_roster(handler, path, name, new_name):
    rename = path == ROSTERS_PATH + "/rename"
    if not valid_name(name) or (rename and not valid_name(new_name)):
        handler.send_json(400, {"error": "Invalid team name"})
        return
    try:
        with connect_database() as db, db:
            if rename:
                cursor = db.execute("UPDATE rosters SET name = ? WHERE name = ?",
                                    (new_name.strip(), name.strip()))
            else:
                cursor = db.execute("DELETE FROM rosters WHERE name = ?", (name.strip(),))
            changed = cursor.rowcount
            rosters = list_rosters(db)
    except sqlite3.IntegrityError:
        handler.send_json(409, {"error": "Team name already exists"})
    except sqlite3.Error:
        handler.send_json(500, {"error": "Could not change roster"})
    else:
        if changed:
            handler.send_json(200, rosters)
        else:
            handler.send_json(404, {"error": "Roster not found"})
