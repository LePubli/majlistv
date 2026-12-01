"""Mejliss Kids : actions en lot dans la validation (valider, masquer, supprimer une sélection ou tout un filtre).
Prérequis : API (3055), PG de test (5544), admin admin@test.local."""
import sys, uuid, requests, psycopg2
B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True
cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m, flush=True)
    if not c:
        sys.exit(1)


tok = requests.post(B + "/auth/login", json={"email": "admin@test.local", "password": "AdminPassw0rd-test"}).json()["token"]
A = {"authorization": "Bearer " + tok}
s = uuid.uuid4().hex[:6]
SRC = {"type": "creation_pedagogique", "reference": "test", "verification": "a_verifier_epok"}
batch = lambda body, h=A: requests.post(B + "/admin/kids/review/batch", headers=h, json=body)
review = lambda state, kind: requests.get(B + f"/admin/kids/review?state={state}&kind={kind}", headers=A).json()


def challenge(n):
    return {"id": f"mk-defi-lot-{s}-{n}", "version": "1.0.0", "ordre": n, "mois": 1, "tranches_age": ["3-5"], "nature": "activite", "source": SRC,
            "fr": {"mois": 1, "theme": f"Lot {s} n°{n}", "consigne": "Avec un adulte : dire merci."}, "en": {"mois": 1, "theme": f"Batch {n}", "consigne": "Say thanks."}, "ar": {}}


r = requests.post(B + "/admin/kids/challenges/import", headers=A, json={"id": "lot", "elements": [challenge(i) for i in range(1, 6)]})
ok(r.status_code == 200 and r.json()["created"] == 5, f"5 défis importés ({r.text[:100]})")
cur.execute("select id from kid_challenges where key like %s order by key", (f"mk-defi-lot-{s}-%",))
ids = [x[0] for x in cur.fetchall()]
ok(len(ids) == 5, "5 défis en base")
mine = lambda state: [i for i in review(state, "challenge")["items"] if str(i["id"]) in map(str, ids)]
ok(len(mine("pending")) >= 5, "les 5 défis attendent la validation")

# Protection : réservé à l'administrateur, corps invalide refusé
ok(batch({"action": "approve", "items": [{"kind": "challenge", "id": str(ids[0]), "lang": "fr"}]}, {}).status_code in (401, 403), "sans connexion : refusé")
ok(batch({"action": "approve"}).status_code == 400, "ni sélection ni filtre : refusé")
ok(batch({"action": "approve", "items": [{"kind": "challenge", "id": str(ids[0]), "lang": "fr"}], "filter": {"state": "pending"}}).status_code == 400, "sélection ET filtre : refusé")
ok(batch({"action": "approve", "items": []}).status_code == 400, "sélection vide : refusée")

# Valider une sélection (les deux premiers, en français)
sel = [{"kind": "challenge", "id": str(i), "lang": "fr"} for i in ids[:2]]
r = batch({"action": "approve", "items": sel})
ok(r.status_code == 200 and r.json()["approved"] == 2 and r.json()["changed"] == 0 and r.json()["total"] == 2, f"sélection validée ({r.text[:120]})")
ok(len([i for i in mine("approved") if i["lang"] == "fr"]) == 2, "les 2 défis sont « validés » en français")
ok(len([i for i in mine("approved") if i["lang"] == "en"]) == 0, "l'anglais n'est pas validé : langue par langue")

# Masquer une partie de la sélection
r = batch({"action": "hide", "items": sel[:1]})
ok(r.status_code == 200 and r.json()["hidden"] == 1, "un défi masqué de nouveau")
ok(len([i for i in mine("approved") if i["lang"] == "fr"]) == 1, "il ne reste qu'un défi validé en français")

# Une ligne qui n'existe pas est comptée, sans erreur
r = batch({"action": "approve", "items": [{"kind": "challenge", "id": str(uuid.uuid4()), "lang": "fr"}]})
ok(r.status_code == 200 and r.json()["approved"] == 0 and r.json()["missing"] == 1, "contenu inconnu : compté « missing »")

# Tout un filtre : tout ce qui attend, pour le type « défi »
before = review("pending", "challenge")["total"]
r = batch({"action": "approve", "filter": {"state": "pending", "kind": "challenge"}})
ok(r.status_code == 200 and r.json()["approved"] == before and r.json()["total"] == before, f"filtre complet validé : {before} lignes")
ok(review("pending", "challenge")["total"] == 0, "plus rien en attente pour ce type")
ok(r.json()["counts"]["pending"] >= 0, "compteurs renvoyés")

# Suppression : seulement les contenus importés ; les progressions partent avec
cur.execute("select count(*) from kid_reviews where kind='challenge' and item_id = any(%s::uuid[])", (ids,))
ok(cur.fetchone()[0] >= 5, "lignes de validation présentes avant suppression")
r = batch({"action": "delete", "items": [{"kind": "challenge", "id": str(i), "lang": "fr"} for i in ids[:3]] + [{"kind": "talk", "id": str(uuid.uuid4()), "lang": ""}]})
ok(r.status_code == 200 and r.json()["deleted"] == 3 and r.json()["skipped"] == 1, f"3 défis supprimés, 1 contenu non supprimable ignoré ({r.text[:120]})")
cur.execute("select count(*) from kid_challenges where id = any(%s::uuid[])", (ids,))
ok(cur.fetchone()[0] == 2, "il reste 2 défis")
cur.execute("select count(*) from kid_reviews where kind='challenge' and item_id = any(%s::uuid[])", (ids[:3],))
ok(cur.fetchone()[0] == 0, "leurs lignes de validation sont supprimées aussi")
print("test_kids_review_batch : tout est bon")
