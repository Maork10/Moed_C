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


def test_import_replaces_every_course(client, sign_in):
    sign_in("B")
    client.post("/api/courses/", json=COURSE | {"course_name": "Of another student"})
    sign_in("A")
    client.post("/api/courses/", json=COURSE | {"course_name": "Added by hand"})
    client.post("/api/courses/", json=COURSE | {"is_included": False})
    new = [COURSE | {"grade": ""}, COURSE | {"course_name": "הסתברות", "semester": "Spring"}]
    result = client.put("/api/courses/", json={"courses": new})
    assert (result.status_code, result.json()) == (200, {"saved": 2})
    saved = [(c["course_name"], c["grade"], c["is_included"]) for c in client.get("/api/courses/").json()]
    assert saved == [("Calculus", "", True), ("הסתברות", "90", True)]
    sign_in("B")
    assert names(client) == ["Of another student"]


def test_import_keeps_emoji(client, sign_in):
    sign_in("A")
    for name in ("Digital Design\U0001F621", "Automata &Formal Languages\u2764\ufe0f", "Linear Algebra I", "C++"):
        client.post("/api/courses/", json=COURSE | {"course_name": name})
    new = ["Digital Design", "Automata & Formal Languages", "Linear Algebra II", "C#"]
    client.put("/api/courses/", json={"courses": [COURSE | {"course_name": n} for n in new]})
    assert names(client) == [
        "Digital Design\U0001F621", "Automata &Formal Languages\u2764\ufe0f", "Linear Algebra II", "C#",
    ]


@pytest.mark.parametrize("courses", [[], [COURSE, COURSE | {"credits": -1}]])
def test_a_refused_import_erases_nothing(client, sign_in, courses):
    sign_in("A")
    client.post("/api/courses/", json=COURSE)
    assert client.put("/api/courses/", json={"courses": courses}).status_code == 422
    assert names(client) == ["Calculus"]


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
