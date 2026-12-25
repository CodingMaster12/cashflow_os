import threading

import pytest

CHANGES = [("PATCH", "", {"name": "New"}), ("POST", "/opening-balances", {"amount": "1.00", "as_of": "2026-01-05", "reason": "x"}), ("POST", "/invites", {"email": "z@example.com", "role": "viewer"}), ("GET", "/invites", None)]


@pytest.mark.parametrize("role,allowed", [("viewer", False), ("member", False), ("admin", True)])
def test_roles(person, role, allowed):
    boss, staff = person(), person("Ana")
    biz = boss.start()
    staff.join(boss, biz, role)
    assert staff("GET", f"/businesses/{biz}").json()["role"] == role
    for method, path, body in CHANGES:
        assert (staff(method, f"/businesses/{biz}{path}", body).status_code < 300) == allowed
    assert staff("DELETE", f"/businesses/{biz}/members/{boss.id}").status_code == 403
    assert staff("PATCH", f"/businesses/{biz}/members/{staff.id}", {"role": "owner"}).status_code == 403
    assert boss("GET", f"/businesses/{biz}").json()["name"] == ("New" if allowed else "North Air")


def test_admin_cannot_mint_admins(person):
    boss, admin, staff = person(), person("Ana"), person("Lee")
    biz = boss.start()
    admin.join(boss, biz, "admin")
    staff.join(admin, biz, "member")
    assert admin("POST", f"/businesses/{biz}/invites", {"email": "q@example.com", "role": "admin"}).status_code == 403
    assert admin("PATCH", f"/businesses/{biz}/members/{staff.id}", {"role": "admin"}).status_code == 403
    assert admin("PATCH", f"/businesses/{biz}/members/{staff.id}", {"role": "viewer"}).status_code == 200


def test_last_owner_stays(person):
    boss = person()
    biz = boss.start()
    for r in (boss("DELETE", f"/businesses/{biz}/members/{boss.id}"), boss("PATCH", f"/businesses/{biz}/members/{boss.id}", {"role": "viewer"})):
        assert r.status_code == 409 and r.json()["error"]["code"] == "last_owner"


def test_two_owners_leaving_together_leave_one_behind(person):
    a, b = person(), person("Ana")
    biz = a.start()
    b.join(a, biz, "admin")
    a("PATCH", f"/businesses/{biz}/members/{b.id}", {"role": "owner"})
    got: list[int] = []
    jobs = [threading.Thread(target=lambda p=p: got.append(p("DELETE", f"/businesses/{biz}/members/{p.id}").status_code)) for p in (a, b)]
    [j.start() for j in jobs]
    [j.join() for j in jobs]
    assert sorted(got) == [204, 409]


def test_removed_member_loses_access_at_once(person):
    boss, staff = person(), person("Ana")
    biz = boss.start()
    staff.join(boss, biz, "member")
    assert boss("DELETE", f"/businesses/{biz}/members/{staff.id}").status_code == 204
    assert staff("GET", f"/businesses/{biz}").status_code == 404 and staff("GET", "/me").json()["businesses"] == []


def test_invite_only_works_for_the_right_person_once(person):
    boss, staff, thief = person(), person("Ana"), person("Mallory")
    biz = boss.start()
    made = boss("POST", f"/businesses/{biz}/invites", {"email": staff.email.upper(), "role": "viewer"}).json()
    t = {"token": made["link"].rsplit("/", 1)[1]}
    assert made["emailed"] is False
    assert thief("POST", "/invites/accept", t).json()["error"]["code"] == "invite_wrong_email"
    assert thief("POST", "/invites/lookup", t).json()["email_matches"] is False
    assert staff("POST", "/invites/lookup", t).json()["usable"] is True
    assert staff("POST", "/invites/accept", t).json()["role"] == "viewer"
    assert staff("POST", "/invites/accept", t).json()["error"]["code"] == "invite_unusable"
    log = boss("GET", f"/businesses/{biz}/audit-log").text
    assert t["token"] not in log and "token_hash" not in log


def test_cancelled_and_replaced_invites_stop_working(person):
    boss, staff = person(), person("Ana")
    biz = boss.start()
    send = lambda: boss("POST", f"/businesses/{biz}/invites", {"email": staff.email, "role": "viewer"}).json()  # noqa: E731
    first, second = send(), send()
    assert [i["id"] for i in boss("GET", f"/businesses/{biz}/invites").json()] == [second["id"]]
    assert boss("DELETE", f"/businesses/{biz}/invites/{second['id']}").status_code == 204
    for made in (first, second):
        assert staff("POST", "/invites/accept", {"token": made["link"].rsplit("/", 1)[1]}).status_code == 410
