import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

import auth
from models import Course

COURSE = {"course_name": "Calculus", "grade": "90", "credits": 5, "semester": "Fall", "year": "2024-2025"}


def names(client):
    return [c["course_name"] for c in client.get("/api/courses/").json()]


def test_add_edit_delete(client, sign_in):
    sign_in("A")
    created = client.post("/api/courses/", json=COURSE)
    assert created.status_code == 201
    url = f"/api/courses/{created.json()['id']}"
    edited = client.put(url, json={"grade": 95.5, "semester": "Spring"}).json()
    assert (edited["grade"], edited["semester"], edited["credits"]) == ("95.5", "Spring", 5)
    assert client.delete(url).status_code == 204
    assert names(client) == []


def test_users_cannot_touch_each_other(client, sign_in):
    sign_in("A")
    url = f"/api/courses/{client.post('/api/courses/', json=COURSE).json()['id']}"
    sign_in("B")
    assert names(client) == []
    assert client.put(url, json={"grade": "0"}).status_code == 404
    assert client.delete(url).status_code == 404


def test_owner_and_id_cannot_be_changed(client, sign_in):
    sign_in("A")
    url = f"/api/courses/{client.post('/api/courses/', json=COURSE).json()['id']}"
    assert client.put(url, json={"user_id": "B"}).status_code == 422
    assert client.put(url, json={"id": 99}).status_code == 422
    assert client.post("/api/courses/", json=COURSE | {"user_id": "B"}).status_code == 422
    assert names(client) == ["Calculus"]


@pytest.mark.parametrize(
    "change",
    [
        {"grade": "999"}, {"grade": "-1"}, {"grade": "nan"}, {"grade": "abc"},
        {"credits": -5}, {"credits": "abc"}, {"course_name": "  "},
        {"semester": "Winter"}, {"year": "2024"}, {"year": "2024-2030"}, {"is_included": None},
    ],
)
def test_refuses_bad_values(client, sign_in, change):
    sign_in("A")
    assert client.post("/api/courses/", json=COURSE | change).status_code == 422
    url = f"/api/courses/{client.post('/api/courses/', json=COURSE).json()['id']}"
    assert client.put(url, json=change).status_code == 422


def test_rows_from_the_first_version_still_load(client, sign_in, session_factory):
    with session_factory() as db:
        db.add(Course(user_id="A", course_name="Old", grade="None", credits=None, semester="Autumn", year=None))
        db.commit()
    sign_in("A")
    assert client.get("/api/courses/").json()[0]["semester"] == "Autumn"


def test_import_keeps_other_courses(client, sign_in):
    sign_in("A")
    client.post("/api/courses/", json=COURSE | {"course_name": "Added by hand"})
    client.post("/api/courses/", json=COURSE | {"is_included": False})
    client.post("/api/courses/", json=COURSE | {"course_name": "Graded"})
    result = client.post(
        "/api/transcript/import",
        json={"courses": [
            COURSE | {"course_name": "CALCULUS", "grade": "97"},
            COURSE | {"course_name": "Graded", "grade": ""},
            COURSE | {"course_name": "New"},
            COURSE | {"course_name": "New", "semester": "Spring"},
        ]},
    )
    assert result.json() == {"added": 2, "updated": 2, "unsure": []}
    saved = {(c["course_name"], c["semester"]): c for c in client.get("/api/courses/").json()}
    assert len(saved) == 5
    assert saved["Calculus", "Fall"]["grade"] == "97"
    assert saved["Calculus", "Fall"]["is_included"] is False
    assert saved["Graded", "Fall"]["grade"] == "90"


def test_import_recognizes_decorated_names(client, sign_in):
    sign_in("A")
    for name in ("Digital Design\U0001F621", "Automata &Formal Languages\u2764\ufe0f", "Linear Algebra I", "C++"):
        client.post("/api/courses/", json=COURSE | {"course_name": name})
    names = ["Digital Design", "Automata & Formal Languages", "Linear Algebra II", "C#"]
    result = client.post("/api/transcript/import", json={"courses": [COURSE | {"course_name": n} for n in names]})
    assert result.json() == {"added": 2, "updated": 2, "unsure": []}
    saved = [c["course_name"] for c in client.get("/api/courses/").json()]
    assert "Digital Design\U0001F621" in saved and "Digital Design" not in saved


def test_import_in_the_other_language_does_not_duplicate(client, sign_in):
    sign_in("A")
    saved = [("Probability", "88", 2.5), ("Architecture", "88", 3), ("Programming", "88", 3), ("Project", "", 1.5),
             ("Networks", "", 4), ("Algorithms", "", 4), ("Judaic Studies", "75", 0)]
    for name, grade, credits in saved:
        client.post("/api/courses/", json=COURSE | {"course_name": name, "grade": grade, "credits": credits})
    hebrew = [("הסתברות", "88", 2.5), ("מבנה המחשב", "88", 3), ("תכנות מתקדם", "88", 3), ("פרויקט", "95", 1.5),
              ("רשתות", "90", 4), ("אלגוריתמים", "", 4), ("לימודי קודש", "80", 0), ("קורס חדש", "70", 5)]
    items = [COURSE | {"course_name": n, "grade": g, "credits": c} for n, g, c in hebrew]
    result = client.post("/api/transcript/import", json={"courses": items}).json()
    # Networks or Algorithms may have the new grade: nothing is guessed.
    assert result == {"added": 1, "updated": 6, "unsure": ["רשתות"]}
    grades = {c["course_name"]: c["grade"] for c in client.get("/api/courses/").json()}
    assert grades == {
        "Probability": "88", "Architecture": "88", "Programming": "88", "Project": "95",
        "Networks": "", "Algorithms": "", "Judaic Studies": "80", "קורס חדש": "70",
    }


def test_preview_saves_nothing(client, sign_in, transcript_pdf):
    sign_in("A")
    result = client.post("/api/transcript/preview", files={"file": ("t.pdf", transcript_pdf)})
    assert result.status_code == 200 and len(result.json()["courses"]) == 6
    assert names(client) == []


def test_preview_refuses_bad_files(client, sign_in):
    sign_in("A")
    bad = client.post("/api/transcript/preview", files={"file": ("t.pdf", b"hello")})
    assert (bad.status_code, bad.json()["detail"]) == (422, "not_a_pdf")
    big = client.post("/api/transcript/preview", files={"file": ("t.pdf", b"%PDF" + b"0" * 4 * 1024 * 1024)})
    assert big.status_code == 413


KEY, OTHER_KEY = ec.generate_private_key(ec.SECP256R1()), ec.generate_private_key(ec.SECP256R1())
CLAIMS = {"sub": "A", "aud": "authenticated", "iss": "https://example.supabase.co/auth/v1"}


@pytest.mark.parametrize(
    "key, change, status",
    [
        (KEY, {}, 200),
        (OTHER_KEY, {}, 401),
        (KEY, {"exp": 1}, 401),
        (KEY, {"aud": "anon"}, 401),
        (KEY, {"iss": "https://evil.example"}, 401),
        (KEY, {"sub": None}, 401),
    ],
)
def test_token_checks(client, monkeypatch, key, change, status):
    class Signing:
        key = KEY.public_key()

    monkeypatch.setattr(auth.jwks_client, "get_signing_key_from_jwt", lambda token: Signing)
    claims = {k: v for k, v in ({"exp": time.time() + 60} | CLAIMS | change).items() if v is not None}
    token = jwt.encode(claims, key, algorithm="ES256")
    assert client.get("/api/courses/", headers={"Authorization": f"Bearer {token}"}).status_code == status


def test_token_is_required(client):
    assert client.get("/api/courses/").status_code == 401
    assert client.get("/api/courses/", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_other_sites_cannot_read_the_answers(client):
    answer = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert answer.status_code == 200
    assert "access-control-allow-origin" not in answer.headers


def test_every_route_is_where_vercel_sends_requests(client):
    assert all(path.startswith("/api/") for path in client.get("/openapi.json").json()["paths"])
