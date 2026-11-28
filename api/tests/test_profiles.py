"""Profils adultes (« Qui regarde ? ») : création, séparation des données, abonnement hérité, exclusion des listes admin.
Prérequis : API (3055), PG de test (5544)."""
import sys, uuid, requests, psycopg2

B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True; cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c:
        sys.exit(1)


def hdr(tok): return {"authorization": "Bearer " + tok}


email = f"prof-{uuid.uuid4().hex[:6]}@test.local"
requests.post(B + "/auth/register", json={"email": email, "password": "Passw0rd-test", "name": "Compte Test"})
tok = requests.post(B + "/auth/login", json={"email": email, "password": "Passw0rd-test"}).json()["token"]
H = hdr(tok)
cur.execute("select id from users where email=%s", (email,)); owner = str(cur.fetchone()[0])
adm = hdr(requests.post(B + "/auth/login", json={"email": "admin@test.local", "password": "AdminPassw0rd-test"}).json()["token"])

r = requests.get(B + "/me/profiles", headers=H).json()
ok(len(r["adults"]) == 1 and r["adults"][0]["isOwner"] and not r["needsPicker"], "un seul profil au départ : pas de « Qui regarde ? »")

p = requests.post(B + "/me/profiles", headers=H, json={"name": "Aïcha", "avatar": "owl"})
ok(p.status_code == 201, "profil adulte créé"); pid = p.json()["id"]
ok(requests.post(B + "/me/profiles", headers=H, json={"name": "aïcha"}).status_code == 409, "prénom en double refusé")
for i in range(6):
    ok(requests.post(B + "/me/profiles", headers=H, json={"name": f"P{i}"}).status_code == 201, f"profil P{i} (aucun plafond)")
r = requests.get(B + "/me/profiles", headers=H).json()
ok(r["needsPicker"] and len(r["adults"]) == 8, "« Qui regarde ? » dès qu'il y a plusieurs profils")

# l'e-mail du profil n'est pas utilisable pour se connecter
cur.execute("select email from users where id=%s", (pid,)); pe = cur.fetchone()[0]
ok(requests.post(B + "/auth/login", json={"email": pe, "password": "!"}).status_code == 401, "un profil n'a pas de connexion propre")

# changement de profil
sw = requests.post(B + f"/me/profiles/{pid}/switch", headers=H)
ok(sw.status_code == 200, "bascule vers le profil"); HP = hdr(sw.json()["token"])
me = requests.get(B + "/auth/me", headers=HP).json()
ok(me["id"] == pid and me["email"] == email and me["isOwner"] is False, "le profil voit l'e-mail du compte, son propre prénom")
ok(requests.get(B + "/me/profiles", headers=HP).json()["current"] == pid, "profil courant")

# données séparées : un favori ajouté dans le profil n'apparaît pas dans le profil principal
cur.execute("select id from talks where publication='published' limit 1"); row = cur.fetchone()
if row:
    tid = str(row[0])
    requests.put(B + f"/me/favorites/{tid}", headers=HP)
    ok(tid in [x["id"] for x in requests.get(B + "/me/favorites", headers=HP).json()], "favori dans le profil")
    ok(tid not in [x["id"] for x in requests.get(B + "/me/favorites", headers=H).json()], "favori absent du profil principal")

# abonnement hérité : l'abonnement du compte principal ouvre l'accès à tous les profils
cur.execute("insert into subscriptions(id,user_id,status,price_id,billing_interval,current_period_end,event_created,tier) values (%s,%s,'active','p','month',now()+interval '20 days',1,'learning')", ("sub_" + uuid.uuid4().hex[:10], owner))
bill = requests.get(B + "/billing/status", headers=HP).json()
ok(bill.get("learning") is True and bill.get("active") is True, "le profil hérite de l'abonnement Apprentissage du compte")

# exclusion des listes admin
lst = requests.get(B + "/admin/users", headers=adm, params={"q": "Aïcha"}).json()
ok(all(u["id"] != pid for u in lst["users"]), "un profil n'apparaît pas parmi les membres (admin)")

# un autre compte ne peut pas basculer vers ce profil
e2 = f"prof2-{uuid.uuid4().hex[:6]}@test.local"
requests.post(B + "/auth/register", json={"email": e2, "password": "Passw0rd-test", "name": "Autre"})
H2 = hdr(requests.post(B + "/auth/login", json={"email": e2, "password": "Passw0rd-test"}).json()["token"])
ok(requests.post(B + f"/me/profiles/{pid}/switch", headers=H2).status_code == 404, "pas de bascule vers le profil d'un autre compte")
ok(requests.delete(B + f"/me/profiles/{pid}", headers=H2).status_code == 404, "pas de suppression du profil d'un autre compte")

# notifications : un profil règle les siennes, mais pas les e-mails (réservés au titulaire)
n = requests.get(B + "/me/notifications", headers=HP).json()
ok(n.get("isProfile") is True and n["available"]["weekly"] is False and n["available"]["lifecycle"] is False, "profil : lettre et e-mails de suivi indisponibles")
ok(requests.put(B + "/me/notifications", headers=HP, json={"push": True}).json()["push"] is True, "profil : notifications activables")
ok(requests.put(B + "/me/notifications", headers=HP, json={"weekly": True}).status_code == 403, "profil : lettre par e-mail refusée")
ok(requests.get(B + "/me/notifications", headers=H).json().get("isProfile") is False, "titulaire : pas un profil")
pp = requests.put(B + "/me/learning/plan/prefs", headers=HP, json={"push": True, "email": True})
ok(pp.status_code == 200 and pp.json()["email"] is False and pp.json()["emailAllowed"] is False, "profil : rappels du planning par notification seulement")
ok(requests.put(B + "/me/learning/plan/prefs", headers=H, json={"email": True}).json()["email"] is True, "titulaire : rappels du planning par e-mail possibles")
ok(requests.put(B + "/me/selfcheck/prefs", headers=HP, json={"email": True}).status_code in (403, 409, 400), "profil : rappel e-mail du bilan refusé")
# un même jeton de téléphone passe d'un profil à l'autre
tok = "t" * 40 + uuid.uuid4().hex
requests.put(B + "/me/push-token", headers=H, json={"token": tok})
requests.put(B + "/me/push-token", headers=HP, json={"token": tok})
cur.execute("select user_id from device_tokens where token=%s", (tok,)); ok(str(cur.fetchone()[0]) == pid, "le téléphone passe au profil actif")

# espace Kids : on y entre depuis un profil adulte et on revient à CE profil en sortant
r = requests.post(B + "/me/kids/profiles", headers=HP, json={"name": "Yacine", "band": "3-5"})
ok(r.status_code == 201, "profil Kids créé depuis un profil adulte"); kid = r.json()["id"]
ok(requests.put(B + "/me/kids/pin", headers=HP, json={"code": "2468"}).status_code == 200, "code parental défini depuis un profil")
ent = requests.post(B + f"/me/kids/profiles/{kid}/enter", headers=HP); ok(ent.status_code == 200, "entrée dans l'espace Kids")
KT = hdr(ent.json()["token"])
ex = requests.post(B + "/kids/exit", headers=KT, json={"code": "2468"}); ok(ex.status_code == 200, "sortie de l'espace Kids")
ok(ex.json()["user"]["id"] == pid, "retour au profil adulte précédent (pas au titulaire)")
ent = requests.post(B + f"/me/kids/profiles/{kid}/enter", headers=H); KT = hdr(ent.json()["token"])
ex = requests.post(B + "/kids/exit", headers=KT, json={"code": "2468"})
ok(ex.json()["user"]["id"] == owner, "depuis le profil principal, retour au profil principal")

# suppression
ok(requests.delete(B + f"/me/profiles/{pid}", headers=H).status_code == 204, "profil supprimé")
ok(requests.delete(B + f"/me/profiles/{owner}", headers=H).status_code == 404, "le profil principal ne se supprime pas")
ok(requests.get(B + "/me/profiles", headers=HP).status_code == 401, "le jeton d'un profil supprimé est refusé")
print("tout est bon")
