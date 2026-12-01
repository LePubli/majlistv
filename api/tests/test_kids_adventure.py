"""Mejliss Kids, étape 11 : La grande aventure, côté serveur (migration 149). Réglage par l'administrateur, verrou de validation (adresse + version),
une sauvegarde par enfant, étapes accomplies comptées UNE fois (2 points), « Recommencer » sans recul, limite de temps, droits.
Prérequis : API (3055), PG (5544), admin."""
import sys, uuid, json, requests, psycopg2
B = "http://127.0.0.1:3055"
ADV = "5a1d0a11-0000-4000-8000-00000000a001"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True
cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m, flush=True)
    if not c:
        sys.exit(1)


def login(e, p="Passw0rd-test"):
    return {"authorization": "Bearer " + requests.post(B + "/auth/login", json={"email": e, "password": p}).json()["token"]}


A = login("admin@test.local", "AdminPassw0rd-test")
requests.put(B + "/admin/settings", headers=A, json={"values": {"kids_enabled": None}})
e = f"av-{uuid.uuid4().hex[:8]}@test.local"
requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
cur.execute("update users set role='admin' where email=%s", (e,))
H = login(e)
requests.put(B + "/me/kids/pin", headers=H, json={"code": "1234"})
p1 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Yacine", "avatar": "lion", "band": "6-8"}).json()
p2 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Lina", "avatar": "lion", "band": "9-12"}).json()
tk = lambda p: {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{p['id']}/enter", headers=H).json()["token"]}
K1, K2 = tk(p1), tk(p2)

ok(requests.get(B + "/kids/adventure", headers=K1).json() == {"available": False}, "aucune aventure réglée : « pas encore »")
ok(requests.put(B + "/admin/kids/adventure", json={"url": "/aventure/index.html", "version": "0.1.0"}).status_code == 401, "réglage refusé sans compte")
for bad in ("https://autre-site.example/jeu.html", "/aventure/../secret.html", "/aventure/jeu.js", "//evil.example/aventure/x.html", "/aventure/JEU.html"):
    ok(requests.put(B + "/admin/kids/adventure", headers=A, json={"url": bad, "version": "1"}).status_code == 400, f"adresse refusée : {bad}")
r = requests.put(B + "/admin/kids/adventure", headers=A, json={"url": "/aventure/index.html", "version": "0.1.0"}).json()
ok(r["url"] == "/aventure/index.html" and r["validated"] is False, "adresse et version réglées, pas encore validées")
ok(requests.get(B + "/kids/adventure", headers=K1).json() == {"available": False}, "non validée : invisible des enfants")
ok(requests.put(B + "/kids/adventure/save", headers=K1, json={"version": 1, "data": {"x": 1}}).status_code == 404, "non validée : sauvegarde refusée")
d = requests.get(f"{B}/admin/kids/review/adventure/{ADV}?lang=", headers=A).json()
ok(d["content"]["url"] == "/aventure/index.html" and d["content"]["version"] == "0.1.0", "l'administrateur voit l'adresse et la version à valider")
ok(requests.post(f"{B}/admin/kids/review/adventure/{ADV}/approve", headers=A, json={"lang": "", "fingerprint": d["fingerprint"]}).status_code == 200, "aventure validée")
a = requests.get(B + "/kids/adventure", headers=K1).json()
ok(a["available"] and a["url"] == "/aventure/index.html" and a["save"] is None and a["milestones"] == [] and a["gameVersion"] == "0.1.0", "validée : disponible, sans sauvegarde")
ok(requests.get(B + "/kids/adventure").status_code == 401 and requests.get(B + "/kids/adventure", headers=H).status_code == 401, "visiteur et parent refusés sur la vue enfant")

S1 = {"level": 2, "pos": [1.5, 0, 3], "items": ["a", "b"]}
ok(requests.put(B + "/kids/adventure/save", headers=K1, json={"version": 1, "data": S1}).status_code == 200, "sauvegarde enregistrée")
ok(requests.put(B + "/kids/adventure/save", headers=K1, json={"version": 0, "data": S1}).status_code == 400 and requests.put(B + "/kids/adventure/save", headers=K1, json={"version": 1, "data": [1]}).status_code == 400, "version ou forme invalide : refusé")
big = {"blob": "x" * (260 * 1024)}
ok(requests.put(B + "/kids/adventure/save", headers=K1, json={"version": 1, "data": big}).status_code == 413, "sauvegarde de plus de 256 Ko : refusée")
a1 = requests.get(B + "/kids/adventure", headers=K1).json(); a2 = requests.get(B + "/kids/adventure", headers=K2).json()
ok(a1["save"]["data"] == S1 and a1["save"]["version"] == 1 and a2["save"] is None, "chaque enfant a SA sauvegarde (l'autre n'a rien)")
S2 = {"level": 3}
requests.put(B + "/kids/adventure/save", headers=K1, json={"version": 2, "data": S2})
ok(requests.get(B + "/kids/adventure", headers=K1).json()["save"]["data"] == S2, "la sauvegarde suivante remplace la précédente")

cur.execute("select coalesce((select points from kid_garden where profile_id=%s),0)", (p1["id"],)); before = cur.fetchone()[0]
ok(requests.post(B + "/kids/adventure/milestone", headers=K1, json={"id": "Étape 1"}).status_code == 400, "identifiant d'étape invalide : refusé")
ok(requests.post(B + "/kids/adventure/milestone", headers=K1, json={"id": "niveau-1-fin"}).json() == {"counted": True}, "étape accomplie comptée")
ok(requests.post(B + "/kids/adventure/milestone", headers=K1, json={"id": "niveau-1-fin"}).json() == {"counted": False}, "même étape : pas recomptée")
cur.execute("select points from kid_garden where profile_id=%s", (p1["id"],)); ok(cur.fetchone()[0] - before == 2, "jardin : 2 points, une seule fois par étape")
ok(requests.post(f"{B}/kids/adventure/restart", headers=K1).json() == {"ok": True}, "« Recommencer »")
a1 = requests.get(B + "/kids/adventure", headers=K1).json()
ok(a1["save"] is None and a1["milestones"] == ["niveau-1-fin"], "recommencer : sauvegarde effacée, étapes gardées")
requests.post(B + "/kids/adventure/milestone", headers=K1, json={"id": "niveau-1-fin"})
cur.execute("select points from kid_garden where profile_id=%s", (p1["id"],)); ok(cur.fetchone()[0] - before == 2, "rejouer après « Recommencer » : la plante ne regagne rien et ne recule pas")

# Limite de temps : démarrer est refusé, sauvegarder ne l'est jamais.
cur.execute("update kid_profiles set daily_limit_min=5 where id=%s", (p2["id"],))
cur.execute("insert into kid_usage(profile_id, day, seconds, last_ping) values (%s,(now() AT TIME ZONE 'Europe/Paris')::date, 400, now()) on conflict (profile_id, day) do update set seconds = 400", (p2["id"],))
r = requests.get(B + "/kids/adventure", headers=K2)
ok(r.status_code == 403 and r.json().get("code") == "kid_time_up", "temps écoulé : démarrer refusé par le serveur")
ok(requests.put(B + "/kids/adventure/save", headers=K2, json={"version": 1, "data": S1}).status_code == 200, "temps écoulé : la sauvegarde de fin de partie passe quand même")

# Changer la version remet l'aventure « à valider » ; vider l'adresse la retire.
requests.put(B + "/admin/kids/adventure", headers=A, json={"url": "/aventure/index.html", "version": "0.2.0"})
ok(requests.get(B + "/kids/adventure", headers=K1).json() == {"available": False}, "version modifiée : de nouveau invisible jusqu'à validation")
d = requests.get(f"{B}/admin/kids/review/adventure/{ADV}?lang=", headers=A).json()
ok(d["content"]["version"] == "0.2.0", "relecture : nouvelle version")
requests.post(f"{B}/admin/kids/review/adventure/{ADV}/approve", headers=A, json={"lang": "", "fingerprint": d["fingerprint"]})
ok(requests.get(B + "/kids/adventure", headers=K1).json()["available"] is True, "nouvelle version validée : disponible")
requests.put(B + "/admin/kids/adventure", headers=A, json={"url": "", "version": ""})
ok(requests.get(B + "/kids/adventure", headers=K1).json() == {"available": False}, "adresse vidée : plus d'aventure")
requests.delete(f"{B}/me/kids/profiles/{p1['id']}", headers=H)
cur.execute("select (select count(*) from kid_adventure_saves where profile_id=%s) + (select count(*) from kid_adventure_milestones where profile_id=%s)", (p1["id"], p1["id"]))
ok(cur.fetchone()[0] == 0, "profil supprimé : sauvegarde et étapes effacées")
print("OK : grande aventure (serveur)")
