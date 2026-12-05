"""Quiz en lot : aperçu des vidéos, génération pour plusieurs vidéos, relecture (valider / refuser / supprimer) en lot.
Prérequis : API (3055) et PG de test (5544). La génération elle-même (service translator) n'est pas lancée : on vérifie la mise en file."""
import sys, uuid, requests, psycopg2

B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True; cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c:
        sys.exit(1)


def login(email, pw):
    return {"authorization": "Bearer " + requests.post(B + "/auth/login", json={"email": email, "password": pw}).json()["token"]}


def organizer():
    email = f"orga-{uuid.uuid4().hex[:6]}@test.local"
    requests.post(B + "/auth/register", json={"email": email, "password": "Passw0rd-test", "name": "Orga"})
    cur.execute("update users set role='organizer' where email=%s", (email,))
    return login(email, "Passw0rd-test")


def talk(h, ready=True):
    tag = uuid.uuid4().hex[:8]
    i = requests.post(B + "/talks", headers=h, json={"title": f"Lot {tag}", "language": "fr", "translateTo": [], "videoUrl": "https://youtu.be/" + (tag + "abcdefg")[:11], "rightsConfirmed": True}).json()["id"]
    if ready:
        cur.execute("update talks set transcript_status='ready' where id=%s", (i,))
    return i


O1, O2 = organizer(), organizer()
good = {"question": "Quelle vertu est au centre de la conférence ?", "options": ["La patience", "La richesse", "La vitesse"], "correctIndex": 0,
        "explanation": "Définie dès l'introduction.", "evidenceMs": 12000, "evidenceQuote": "La patience est une manière de regarder"}
A, Bt, C = talk(O1), talk(O1), talk(O1, ready=False)
other = talk(O2)

# --- aperçu : seulement mes vidéos avec transcription prête
d = requests.get(B + "/studio/quiz/overview", headers=O1).json()
ids = {t["id"] for t in d["talks"]}
ok(A in ids and Bt in ids and C not in ids and other not in ids, "aperçu : mes vidéos prêtes seulement")
ok(requests.get(B + "/studio/quiz/overview").status_code in (401, 403), "aperçu : connexion obligatoire")

# --- génération en lot
r = requests.post(B + "/studio/quiz/generate-batch", headers=O1, json={"talkIds": [A, Bt, C, other, str(uuid.uuid4())]}).json()
st = {x["id"]: x for x in r["results"]}
ok(st[A]["status"] == "queued" and st[Bt]["status"] == "queued" and r["queued"] == 2, "deux vidéos prêtes mises en file")
ok(st[C]["reason"] == "not_ready", "transcription pas prête : ignorée")
ok(st[other]["reason"] == "not_found", "vidéo d'un autre organisateur : ignorée")
cur.execute("select count(*) from quiz_jobs where talk_id in (%s,%s) and status='pending'", (A, Bt))
ok(cur.fetchone()[0] == 2, "demandes enregistrées pour le service de génération")
r = requests.post(B + "/studio/quiz/generate-batch", headers=O1, json={"talkIds": [A]}).json()
ok(r["results"][0]["reason"] == "busy", "génération déjà en cours : ignorée")
ok(requests.post(B + "/studio/quiz/generate-batch", headers=O1, json={"talkIds": []}).status_code == 400, "liste vide refusée")
ok(requests.post(B + "/studio/quiz/generate-batch", headers=O1, json={"talkIds": [str(uuid.uuid4())] * 51}).status_code in (400, 200) and
   requests.post(B + "/studio/quiz/generate-batch", headers=O1, json={"talkIds": [str(uuid.uuid4()) for _ in range(51)]}).status_code == 400, "plus de 50 vidéos refusé")

# --- relecture en lot
def add(t, **kw):
    return requests.post(f"{B}/talks/{t}/studio/quiz/questions", headers=O1, json={**good, "question": "Question " + uuid.uuid4().hex[:6] + " ?", **kw}).json()["id"]

q1, q2, q3 = add(A), add(A), add(A)
q_incomplete = add(A, explanation="", evidenceMs=None)
q_other = requests.post(f"{B}/talks/{other}/studio/quiz/questions", headers=O2, json=good).json()["id"]
r = requests.post(B + "/studio/quiz/questions/batch", headers=O1, json={"ids": [q1, q2, q_incomplete, q_other], "action": "approve"}).json()
st = {x["id"]: x for x in r["results"]}
ok(st[q1]["status"] == "done" and st[q2]["status"] == "done" and r["done"] == 2, "deux questions complètes validées d'un coup")
ok(st[q_incomplete]["status"] == "skipped" and "explication" in st[q_incomplete]["reason"].lower(), "question incomplète non validée, avec sa raison")
ok(st[q_other]["reason"] == "not_found", "question d'un autre organisateur intouchable")
cur.execute("select status, reviewed_by is not null from quiz_questions where id=%s", (q1,))
ok(cur.fetchone() == ("approved", True), "statut et relecteur enregistrés")
cur.execute("select status from quiz_questions where id=%s", (q_incomplete,)); ok(cur.fetchone()[0] == "draft", "la question incomplète reste brouillon")

r = requests.post(B + "/studio/quiz/questions/batch", headers=O1, json={"ids": [q3, q_incomplete], "action": "reject"}).json()
ok(r["done"] == 2, "refus en lot")
cur.execute("select count(*) from quiz_questions where id in (%s,%s) and status='rejected'", (q3, q_incomplete)); ok(cur.fetchone()[0] == 2, "questions refusées")
r = requests.post(B + "/studio/quiz/questions/batch", headers=O1, json={"ids": [q3, q_incomplete], "action": "delete"}).json()
ok(r["done"] == 2, "suppression en lot")
cur.execute("select count(*) from quiz_questions where id in (%s,%s)", (q3, q_incomplete)); ok(cur.fetchone()[0] == 0, "questions supprimées")
ok(requests.post(B + "/studio/quiz/questions/batch", headers=O1, json={"ids": [q1], "action": "explose"}).status_code == 400, "action inconnue refusée")
ok(requests.post(B + "/studio/quiz/questions/batch", json={"ids": [q1], "action": "approve"}).status_code in (401, 403), "connexion obligatoire")

# --- plafond : le lot ne dépasse jamais le maximum de questions validées
cur.execute("select value from app_settings where key='quiz_max_questions'"); row = cur.fetchone()
requests.put(B + "/admin/settings", headers=login("admin@test.local", "AdminPassw0rd-test"), json={"values": {"quiz_max_questions": "3"}})
d2 = talk(O1); extra = [add(d2) for _ in range(5)]
r = requests.post(B + "/studio/quiz/questions/batch", headers=O1, json={"ids": extra, "action": "approve"}).json()
ok(r["done"] == 3 and len([x for x in r["results"] if x["status"] == "skipped"]) == 2, "plafond de 3 validées respecté dans le lot")
requests.put(B + "/admin/settings", headers=login("admin@test.local", "AdminPassw0rd-test"), json={"values": {"quiz_max_questions": row[0] if row else "10"}})
print("TOUT OK")
