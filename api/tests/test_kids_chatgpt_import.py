"""Mejliss Kids : import des fichiers de la livraison complémentaire de ChatGPT (01/12/2026) — formats différents des lots précédents
(quiz à plat regroupés par thème, défis sans titre ni étapes, jeux à plusieurs tranches d'âge, questions du Grand Voyage traduites une à une).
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
post = lambda path, body: requests.post(B + "/admin/kids/" + path + "/import", headers=A, json=body)
SRC = {"type": "creation_pedagogique", "reference": "test", "verification": "a_verifier_epok"}

# 1. Quiz à plat : 3 questions, 2 thèmes, 2 tranches d'âge → 2 quiz ; les deux tranches sont gardées
flat = lambda n, theme: {"id": f"mk-proto-q-{s}-{n}", "version": "1.1.0", "ordre": n, "tranches_age": ["9-12", "13-15"], "nature": "paraphrase", "source": SRC,
    "fr": {"theme": theme, "question": f"Question {n} ?", "choix": ["A", "B", "C"], "bonne_reponse_index": 1, "explication": "Parce que."}, "en": {}, "ar": {}}
r = post("tquizzes", {"id": "lot", "elements": [flat(1, f"Valeurs {s}"), flat(2, f"Valeurs {s}"), flat(3, f"Récits {s}")]})
ok(r.status_code == 200 and r.json()["created"] == 2, f"quiz à plat regroupés par thème ({r.text[:120]})")
cur.execute("select bands, band, (select count(*) from kid_tquestions q where q.quiz_id = z.id) from kid_tquizzes z where key like %s order by key", (f"mk-quiz-%{s}%",))
rows = cur.fetchall()
ok(len(rows) == 2 and all(x[0] == ["9-12", "13-15"] and x[1] == "9-12" for x in rows) and sorted(x[2] for x in rows) == [1, 2], "deux tranches d'âge conservées, 2 + 1 questions")
r = post("tquizzes", {"id": "lot", "elements": [flat(1, f"Valeurs {s}"), flat(2, f"Valeurs {s}"), flat(3, f"Récits {s}")]})
ok(r.json()["unchanged"] == 2 and r.json()["created"] == 0, "réimport identique : rien ne change (la validation d'Epok est conservée)")

# 1b. Images liées : couverture du quiz et images de réponses (chemins sûrs seulement)
qi = {"id": f"mk-quiz-img-{s}", "version": "1.1.0", "ordre": 1, "tranches_age": ["3-5"], "nature": "n", "source": SRC,
      "images_liees": ["illustrations/webp/enfantin/quiz-theme-bienveillance.webp"],
      "fr": {"titre": "Bienveillance", "questions": [{"id": f"mk-qi-{s}-1", "ordre": 1, "fr": {"question": "Q ?", "choix": ["a", "b", "c"], "bonne_reponse_index": 2},
            "images_liees": ["illustrations/webp/enfantin/quiz-theme-bienveillance.webp", "illustrations/webp/quiz-reponses-3-5/01-ami_dos.webp", "illustrations/webp/quiz-reponses-3-5/02-ami_prend_jeu.webp", "../../etc/passwd.webp"]}]}, "en": {}, "ar": {}}
r = post("tquizzes", {"id": "lot", "elements": [qi]})
ok(r.status_code == 200, "quiz avec images accepté")
cur.execute("select texts->'_img'->>'cover' from kid_tquizzes where key = %s", (qi["id"],))
ok(cur.fetchone()[0] == "enfantin/quiz-theme-bienveillance.webp", "couverture enregistrée (style + nom)")
cur.execute("select texts->'_img' from kid_tquestions where key = %s", (f"mk-qi-{s}-1",))
ok(cur.fetchone()[0] == ["quiz-3-5/01-ami_dos.webp", "quiz-3-5/02-ami_prend_jeu.webp"], "images de réponses gardées, chemin piégé ignoré")

# 2. Défis « mois / theme / consigne »
d = lambda n: {"id": f"mk-defi-gpt-{s}-{n}", "version": "1.2.0", "ordre": n, "mois": 1, "tranches_age": ["3-5"], "nature": "activite", "source": SRC,
    "fr": {"mois": 1, "theme": "Le mois des mercis", "consigne": "Avec un adulte : dire merci."}, "en": {"mois": 1, "theme": "Thanks month", "consigne": "With an adult: say thanks."}, "ar": {}}
r = post("challenges", {"id": "lot", "elements": [d(1), d(2)]})
ok(r.status_code == 200 and r.json()["created"] == 2, "défis sans titre ni étapes acceptés")
cur.execute("select texts->'fr'->>'titre', texts->'fr'->'etapes'->>0, texts->'en'->>'titre' from kid_challenges where key = %s", (f"mk-defi-gpt-{s}-1",))
t = cur.fetchone()
ok(t == ("Le mois des mercis", "Avec un adulte : dire merci.", "Thanks month"), "titre = thème, étape = consigne, en conservé")

# 3. Jeu pour quatre tranches d'âge
g = {"id": f"mk-jeu-gpt-{s}", "version": "1.1.0", "ordre": 1, "tranches_age": ["3-5", "6-8", "9-12", "13-15"], "nature": "fiction", "source": SRC,
     "fr": {"titre": "Quiz familial", "regles_completes": ["Jouez."], "cartes": [{"id": f"mk-carte-gpt-{s}-1", "ordre": 1, "fr": {"question": "Q ?", "choix": ["a", "b"], "bonne_reponse_index": 0}}]}, "en": {}, "ar": {}}
r = post("games", {"id": "lot", "elements": [g]})
ok(r.status_code == 200 and r.json()["created"] == 1, "jeu à quatre tranches accepté")
cur.execute("select bands from kid_games where key = %s", (g["id"],))
cur.fetchone()
cur.execute("select cardinality(bands) from kid_games where key = %s", (g["id"],))
ok(cur.fetchone()[0] == 4, "le jeu est proposé aux quatre tranches")

# 4. Grand Voyage : questions traduites question par question
v = {"id": f"mk-voyage-gpt{s}-etape-01", "version": "1.1.0", "ordre": 1, "tranches_age": ["3-5", "6-8"], "nature": "paraphrase", "source": SRC,
     "fr": {"titre": "Étape test", "questions": [{"id": f"mk-vq-{s}-1", "fr": {"question": "Q ?", "choix": ["a", "b"], "bonne_reponse_index": 1, "explication": "x"},
                                                   "en": {"question": "Q?", "choix": ["a", "b"], "bonne_reponse_index": 1}, "ar": {}}]}, "en": {}, "ar": {}}
r = post("voyage", v)
ok(r.status_code == 200 and r.json()["created"] == 1, f"voyage avec questions imbriquées accepté ({r.text[:100]})")
cur.execute("select texts->'fr'->'questions'->0->>'question', texts->'en'->'questions'->0->>'question', texts->'ar'->'questions' from kid_voyage_steps where key = %s", (v["id"],))
ok(cur.fetchone() == ("Q ?", "Q?", None), "questions réparties par langue (arabe absent = non disponible)")

# 5. Rien n'est visible d'un enfant sans validation
cur.execute("select count(*) from kid_reviews r join kid_games g on g.id = r.item_id where r.kind='game' and g.key = %s and r.status = 'validated'", (g["id"],))
ok(cur.fetchone()[0] == 0, "le jeu importé n'est pas validé : invisible des enfants")
print("test_kids_chatgpt_import : tout est bon")
