"""Mejliss Kids, étape 7 : quiz thématiques (migration 145). Import au format ChatGPT, verrou par langue, jeu de l'enfant,
correction serveur, points du jardin (2, une fois par quiz), droits. Prérequis : API (3055), PG de test (5544), admin admin@test.local."""
import sys, uuid, json, copy, requests, psycopg2
B = "http://127.0.0.1:3055"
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
e = f"tq-{uuid.uuid4().hex[:8]}@test.local"
requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
cur.execute("update users set role='admin' where email=%s", (e,))
H = login(e)
requests.put(B + "/me/kids/pin", headers=H, json={"code": "1234"})


def kid(name, band):
    p = requests.post(B + "/me/kids/profiles", headers=H, json={"name": name, "avatar": "lion", "band": band}).json()
    return p["id"], {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{p['id']}/enter", headers=H).json()["token"]}


P1, K1 = kid("Yacine", "6-8")
P2, K2 = kid("Lina", "9-12")
sfx = uuid.uuid4().hex[:6]


def q(n, correct):
    return {"id": f"mk-q-test-{sfx}-{n}", "version": "1.0.0", "ordre": n,
            "fr": {"question": f"Question {n} ?", "choix": ["Un", "Deux", "Trois"], "bonne_reponse_index": correct, "explication": f"Parce que {n}."},
            "en": {}, "ar": {}, "nature": "fiction_situation_pedagogique",
            "source": {"type": "fiction", "reference": "test", "statut_verification": "a_valider"}}


QUIZ = {"id": f"mk-quiz-test-{sfx}", "version": "1.0.0", "ordre": 1, "tranches_age": ["6-8"],
        "fr": {"titre": "Les gestes gentils", "consigne": "Choisis.", "accompagnement_adulte": "Conseillé.", "questions": [q(1, 0), q(2, 1), q(3, 2)]},
        "en": {}, "ar": {}, "nature": "test", "source": {"categorie": "test"}}

# ------------------------------------------------------------------ Import (administrateur seul)
ok(requests.post(B + "/admin/kids/tquizzes/import", json=QUIZ).status_code == 401, "import refusé sans compte")
bad = copy.deepcopy(QUIZ); bad["tranches_age"] = ["6-8", "2-4"]
ok(requests.post(B + "/admin/kids/tquizzes/import", headers=A, json=bad).status_code == 400, "tranche d'âge inconnue : fichier refusé")
r = requests.post(B + "/admin/kids/tquizzes/import", headers=A, json=QUIZ).json()
ok(r["created"] == 1 and r["quizzes"][0]["questions"] == 3, f"import : un quiz, trois questions ({r})")
r = requests.post(B + "/admin/kids/tquizzes/import", headers=A, json={"elements": [QUIZ]}).json()
ok(r["unchanged"] == 1 and r["created"] == 0, "même fichier de nouveau : rien ne change")
cur.execute("select id from kid_tquizzes where key=%s", (QUIZ["id"],)); QID = str(cur.fetchone()[0])

# ------------------------------------------------------------------ Verrou : invisible tant que non validé
ok(requests.get(B + "/kids/quizzes", headers=K1).json()["items"] == [], "quiz non validé : invisible de l'enfant")
ok(requests.get(f"{B}/kids/quizzes/{QID}", headers=K1).status_code == 404, "quiz non validé : lecture refusée")
lst = requests.get(B + "/admin/kids/review?state=pending&kind=tquiz", headers=A).json()
ok(any(i["id"] == QID and i["lang"] == "fr" for i in lst["items"]) and not any(i["id"] == QID and i["lang"] == "en" for i in lst["items"]), "validation : une ligne français (en/ar incomplets : aucune ligne)")
d = requests.get(f"{B}/admin/kids/review/tquiz/{QID}?lang=fr", headers=A).json()
ok(d["content"]["questions"][1]["correct"] == 1 and d["content"]["questions"][0]["source"]["reference"] == "test", "l'administrateur voit la bonne réponse et la source")
ok(requests.post(f"{B}/admin/kids/review/tquiz/{QID}/approve", headers=A, json={"lang": "fr", "fingerprint": d["fingerprint"]}).status_code == 200, "validation du français")
it = requests.get(B + "/kids/quizzes", headers=K1).json()["items"]
ok(len(it) == 1 and it[0]["title"] == "Les gestes gentils" and it[0]["count"] == 3 and it[0]["done"] is False, f"quiz validé : visible ({it})")
ok(requests.get(B + "/kids/quizzes", headers=K2).json()["items"] == [], "autre tranche d'âge : rien")
ok(requests.get(f"{B}/kids/quizzes/{QID}", headers=K2).status_code == 404, "autre tranche d'âge : lecture refusée")
ok(requests.get(B + "/kids/quizzes").status_code == 401 and requests.get(B + "/kids/quizzes", headers=H).status_code == 401, "visiteur et parent refusés sur la vue enfant")

# ------------------------------------------------------------------ Jeu
g = requests.get(f"{B}/kids/quizzes/{QID}", headers=K1).json()
ok(len(g["questions"]) == 3 and "correct" not in json.dumps(g) and "bonne" not in json.dumps(g), "questions envoyées sans la bonne réponse")
ok(all(sorted(o["i"] for o in x["options"]) == [0, 1, 2] for x in g["questions"]), "chaque choix garde son numéro d'origine (mélangé à l'affichage)")
by = {x["question"]: x["id"] for x in g["questions"]}
a1 = requests.post(f"{B}/kids/quizzes/{QID}/answer", headers=K1, json={"questionId": by["Question 1 ?"], "i": 0}).json()
a2 = requests.post(f"{B}/kids/quizzes/{QID}/answer", headers=K1, json={"questionId": by["Question 2 ?"], "i": 0}).json()
ok(a1["correct"] is True and a2["correct"] is False and a2["correctIndex"] == 1 and a2["explanation"] == "Parce que 2.", "réponse : correction et explication après coup")
ok(requests.post(f"{B}/kids/quizzes/{QID}/answer", headers=K2, json={"questionId": by["Question 1 ?"], "i": 0}).status_code == 404, "réponse refusée à une autre tranche")
ok(requests.post(f"{B}/kids/quizzes/{QID}/finish", headers=K1, json={"answers": [{"questionId": by["Question 1 ?"], "i": 0}]}).status_code == 400, "fin refusée s'il manque des réponses")
cur.execute("select points from kid_garden where profile_id=%s", (P1,)); before = (cur.fetchone() or [0])[0]
f = requests.post(f"{B}/kids/quizzes/{QID}/finish", headers=K1, json={"answers": [{"questionId": by["Question 1 ?"], "i": 0}, {"questionId": by["Question 2 ?"], "i": 0}, {"questionId": by["Question 3 ?"], "i": 2}]}).json()
ok(f["score"] == 2 and f["total"] == 3, f"note recalculée par le serveur ({f})")
cur.execute("select points from kid_garden where profile_id=%s", (P1,)); after = cur.fetchone()[0]
ok(after - before == 2, "jardin : 2 points, quelle que soit la note")
requests.post(f"{B}/kids/quizzes/{QID}/finish", headers=K1, json={"answers": [{"questionId": by["Question 1 ?"], "i": 0}, {"questionId": by["Question 2 ?"], "i": 1}, {"questionId": by["Question 3 ?"], "i": 2}]})
cur.execute("select points from kid_garden where profile_id=%s", (P1,)); ok(cur.fetchone()[0] == after, "refaire le quiz : aucun point de plus")
it = requests.get(B + "/kids/quizzes", headers=K1).json()["items"]
ok(it[0]["done"] is True and it[0]["perfect"] is True, "liste : quiz fait, parfait")
ok("tquiz" in [w["kind"] for w in requests.get(B + "/me/kids/garden", headers=H).json()["profiles"][0]["week"]], "parent : le quiz compte dans la semaine de la plante")

# ------------------------------------------------------------------ Modification = à revalider ; langues
mod = copy.deepcopy(QUIZ); mod["fr"]["questions"][0]["fr"]["explication"] = "Autre explication."
r = requests.post(B + "/admin/kids/tquizzes/import", headers=A, json=mod).json()
ok(r["updated"] == 1, "question modifiée : quiz mis à jour")
ok(requests.get(B + "/kids/quizzes", headers=K1).json()["items"] == [], "modifié : de nouveau caché des enfants")
d = requests.get(f"{B}/admin/kids/review/tquiz/{QID}?lang=fr", headers=A).json()
ok(requests.post(f"{B}/admin/kids/review/tquiz/{QID}/approve", headers=A, json={"lang": "fr", "fingerprint": "0" * 64}).status_code == 409, "empreinte périmée : validation refusée")
requests.post(f"{B}/admin/kids/review/tquiz/{QID}/approve", headers=A, json={"lang": "fr", "fingerprint": d["fingerprint"]})
ok(len(requests.get(B + "/kids/quizzes", headers=K1).json()["items"]) == 1, "revalidé : de nouveau visible")

en = copy.deepcopy(mod); en["en"] = {"titre": "Kind actions", "consigne": "Choose."}
for x, c in zip(en["fr"]["questions"], (0, 1, 2)):
    x["en"] = {"question": "Q?", "choix": ["One", "Two", "Three"], "bonne_reponse_index": c, "explication": "Because."}
requests.post(B + "/admin/kids/tquizzes/import", headers=A, json=en)
lst = requests.get(B + "/admin/kids/review?state=pending&kind=tquiz", headers=A).json()
ok({i["lang"] for i in lst["items"] if i["id"] == QID} == {"fr", "en"}, "anglais complet : une ligne « à valider » apparaît (le français aussi, le contenu ayant changé)")
ok(requests.get(B + "/kids/quizzes?lang=en", headers=K1).json()["items"] == [], "rien tant que rien n'est revalidé")
for l in ("fr", "en"):
    d = requests.get(f"{B}/admin/kids/review/tquiz/{QID}?lang={l}", headers=A).json()
    requests.post(f"{B}/admin/kids/review/tquiz/{QID}/approve", headers=A, json={"lang": l, "fingerprint": d["fingerprint"]})
x = requests.get(B + "/kids/quizzes?lang=en", headers=K1).json()["items"][0]
ok(x["lang"] == "en" and x["title"] == "Kind actions" and x["fallback"] is False, "anglais validé : servi en anglais")
x = requests.get(B + "/kids/quizzes?lang=ar", headers=K1).json()["items"][0]
ok(x["lang"] == "fr" and x["fallback"] is True, "arabe demandé, non validé : repli sur le français signalé")

# ------------------------------------------------------------------ Retrait, effacement du profil
requests.post(f"{B}/admin/kids/review/tquiz/{QID}/hide", headers=A, json={"lang": "fr"})
ok(requests.get(B + "/kids/quizzes?lang=fr", headers=K1).json()["items"][0]["lang"] == "en", "français masqué : l'anglais validé reste servi")
requests.post(f"{B}/admin/kids/review/tquiz/{QID}/hide", headers=A, json={"lang": "en"})
ok(requests.get(B + "/kids/quizzes", headers=K1).json()["items"] == [], "tout masqué : plus rien")
requests.delete(f"{B}/me/kids/profiles/{P1}", headers=H)
cur.execute("select count(*) from kid_tq_attempts where profile_id=%s", (P1,)); ok(cur.fetchone()[0] == 0, "profil supprimé : essais effacés")
print("OK : quiz thématiques")
