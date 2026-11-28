"""Accès offert depuis le back-office : formule classique ou Apprentissage (users.premium_tier) + cartes cadeaux de l'agence.
Prérequis : API (3055), PG de test (5544)."""
import sys, time, uuid, requests, psycopg2

B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True; cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c:
        sys.exit(1)


def login(email, pw):
    return {"authorization": "Bearer " + requests.post(B + "/auth/login", json={"email": email, "password": pw}).json()["token"]}


def member():
    email = f"tier-{uuid.uuid4().hex[:6]}@test.local"
    requests.post(B + "/auth/register", json={"email": email, "password": "Passw0rd-test", "name": "Membre Test"})
    cur.execute("select id from users where email=%s", (email,))
    return login(email, "Passw0rd-test"), str(cur.fetchone()[0])


def learning_open(h):
    """Une route réservée à l'Apprentissage : 402/403 sans, autre chose avec (/me/kids renvoie learning)."""
    return requests.get(B + "/me/kids", headers=h).json().get("learning") is True


ADM = login("admin@test.local", "AdminPassw0rd-test")
H, uid = member()
until = "2099-01-01T00:00:00.000Z"

ok(not learning_open(H), "membre sans accès : pas d'Apprentissage")
r = requests.patch(B + f"/admin/users/{uid}", headers=ADM, json={"premiumUntil": until})
ok(r.status_code == 200 and r.json()["premiumTier"] == "standard", "accès offert classique par défaut")
ok(not learning_open(H), "formule classique offerte : pas d'Apprentissage")
r = requests.patch(B + f"/admin/users/{uid}", headers=ADM, json={"premiumUntil": until, "premiumTier": "learning"})
ok(r.status_code == 200 and r.json()["premiumTier"] == "learning", "formule Apprentissage offerte")
ok(learning_open(H), "Apprentissage offert : accès ouvert")
ok(requests.patch(B + f"/admin/users/{uid}", headers=ADM, json={"premiumTier": "gold"}).status_code == 400, "formule inconnue refusée")
requests.patch(B + f"/admin/users/{uid}", headers=ADM, json={"premiumUntil": "2000-01-01T00:00:00.000Z"})
ok(not learning_open(H), "accès offert expiré : plus d'Apprentissage")

# carte cadeau de l'agence, formule Apprentissage
g = requests.post(B + "/admin/gifts/generate", headers=ADM, json={"months": 1, "count": 1, "tier": "learning", "note": "test"})
ok(g.status_code == 200, "carte Apprentissage générée")
code = g.json()["codes"][0]
H2, uid2 = member()
ok(requests.post(B + "/gifts/redeem", headers=H2, json={"code": code}).status_code == 200, "carte activée")
cur.execute("select premium_tier from users where id=%s", (uid2,))
ok(cur.fetchone()[0] == "learning", "la carte donne la formule Apprentissage")
ok(learning_open(H2), "accès Apprentissage via la carte")
g2 = requests.post(B + "/admin/gifts/generate", headers=ADM, json={"months": 1, "count": 1})
H3, uid3 = member()
requests.post(B + "/gifts/redeem", headers=H3, json={"code": g2.json()["codes"][0]})
cur.execute("select premium_tier from users where id=%s", (uid3,))
ok(cur.fetchone()[0] == "standard", "carte classique : formule classique")
print("tout est bon")
