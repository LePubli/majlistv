"""Quiz et « Passer à l'action » automatiques : réglage par chaîne, file d'attente, validation ou publication automatique,
rattrapage des vidéos publiées, annulation. Le translator n'est pas lancé : ses écritures sont jouées en SQL.
Prérequis : API de test (3055)."""
import os, subprocess, sys, requests, psycopg2

B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True; cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c:
        sys.exit(1)


def q(sql, args=()):
    cur.execute(sql, args or None)
    return cur.fetchall() if cur.description else []


def tick():
    js = "const m = await import('./src/aiAuto.js'); await m.runAiAuto(); const db = await import('./src/db.js'); await db.pool.end();"
    env = {**os.environ, "DATABASE_URL": "postgres://majlis:pw@127.0.0.1:5544/majlis"}
    env.setdefault("JWT_SECRET", "test-secret-test-secret-test-secret-123456")
    r = subprocess.run(["node", "--input-type=module", "-e", js], cwd=os.path.join(os.path.dirname(__file__), ".."), env=env, capture_output=True, text=True, timeout=60)
    ok(r.returncode == 0, "passage de la tâche de fond " + r.stderr[-400:])


adm = requests.post(B + "/auth/login", json={"email": "admin@test.local", "password": "AdminPassw0rd-test"}).json()
A = {"authorization": "Bearer " + adm["token"]}
admin_id = q("select id from users where email = 'admin@test.local'")[0][0]
q("delete from watch_sources"); q("delete from talks where video_ref like 'wtch%' or video_ref like 'auto%'"); q("delete from ai_auto")


def talk(ref, transcript="ready", publication="published", adults=True):
    return q("""insert into talks(organizer_id, title, speaker, language, access, source, video_ref, video_status, transcript_status,
                transcript_language, rights_confirmed, publication, show_adults)
                values (%s, %s, '', 'fr', 'free', 'youtube', %s, 'ready', %s, 'fr', true, %s, %s) returning id""",
             (admin_id, ref, ref, transcript, publication, adults))[0][0]


def translator(kind, talk_id, n=4):
    """Ce que fait le service translator : des brouillons, puis la demande passe à « ready »."""
    for i in range(n):
        if kind == "quiz":
            q("""insert into quiz_questions(talk_id, lang, question, options, correct_index, explanation, evidence_ms, origin)
                 values (%s, 'fr', %s, '["a","b","c","d"]', 0, 'parce que', %s, 'ai')""", (talk_id, f"Question {i} ?", i * 1000))
        else:
            q("insert into practice_suggestions(talk_id, lang, text, size, evidence_ms, origin) values (%s, 'fr', %s, 1, %s, 'ai')",
              (talk_id, f"Faire l'action numéro {i}", i * 1000))
    q(f"update {kind}_jobs set status = 'ready', produced = %s where talk_id = %s", (n, talk_id))


def state(talk_id, kind):
    r = q("select status, approved from ai_auto where talk_id = %s and kind = %s", (talk_id, kind))
    return r[0] if r else None


def count(table, talk_id, status):
    return q(f"select count(*) from {table} where talk_id = %s and status = %s", (talk_id, status))[0][0]


ok(requests.get(B + "/admin/ai-auto").status_code == 401, "sans jeton : 401")

# 1) Réglage par chaîne : repris à l'ajout
src = requests.post(B + "/admin/watch", headers=A, json={"url": "https://www.youtube.com/@auto-quiz"}).json()["id"]
base = {"autoAdd": False, "publication": "published", "speakerFromChannel": True, "speaker": "", "categoryId": None, "autoCategory": False,
        "audience": "adult", "kidsBands": [], "language": "fr", "translateTo": [], "access": "free", "minMinutes": 0, "rightsConfirmed": True}
r = requests.put(B + f"/admin/watch/{src}/settings", headers=A, json={**base, "genQuiz": True, "genPractice": True, "genPublication": "published"})
ok(r.status_code == 200, f"réglages enregistrés : {r.status_code} {r.text}")
s = next(x for x in requests.get(B + "/admin/watch", headers=A).json()["sources"] if x["id"] == src)
ok((s["genQuiz"], s["genPractice"], s["genPublication"]) == (True, True, "published"), "réglages relus")
item = q("insert into watch_items(source_id, platform, video_id, title, status) values (%s, 'youtube', 'wtchgen0001', 'Vidéo auto', 'new') returning id", (src,))[0][0]
ok(requests.post(B + f"/admin/watch/{src}/add-all", headers=A).json()["added"] == 1, "tout ajouter")
t1 = q("select talk_id from watch_items where id = %s", (item,))[0][0]
ok(state(t1, "quiz") == ("waiting", 0) and state(t1, "practice") == ("waiting", 0), "demandes en attente de la transcription")
tick()
ok(state(t1, "quiz")[0] == "waiting" and not q("select 1 from quiz_jobs where talk_id = %s", (t1,)), "rien sans transcription")
q("update talks set transcript_status = 'ready', transcript_language = 'fr' where id = %s", (t1,))
q("delete from talk_insights where talk_id = %s", (t1,))
tick()
ok(state(t1, "quiz")[0] == "queued" and state(t1, "practice")[0] == "queued", "envoyées au translator")
translator("quiz", t1); translator("practice", t1, 3)
tick()
ok(state(t1, "quiz") == ("done", 4) and count("quiz_questions", t1, "approved") == 4, "quiz publié automatiquement")
ok(state(t1, "practice") == ("done", 3) and count("practice_suggestions", t1, "approved") == 3, "actions publiées automatiquement")

# 2) Sans accord de l'auteur : aucune demande
requests.put(B + f"/admin/watch/{src}/settings", headers=A, json={**base, "rightsConfirmed": False, "genQuiz": True})
item = q("insert into watch_items(source_id, platform, video_id, title, status) values (%s, 'youtube', 'wtchgen0002', 'Sans droits', 'new') returning id", (src,))[0][0]
requests.post(B + f"/admin/watch/{src}/add-all", headers=A)
t2 = q("select talk_id from watch_items where id = %s", (item,))[0][0]
ok(state(t2, "quiz") is None, "pas de quiz sans accord de l'auteur")

# 3) Rattrapage : ne prend que les vidéos publiées, transcrites, sans rien
q("delete from talks where id = %s", (t2,))
q("delete from ai_auto")
miss = talk("auto-miss")
draft = talk("auto-draft"); q("insert into practice_suggestions(talk_id, lang, text, size, origin) values (%s, 'fr', 'Un brouillon à relire', 1, 'ai')", (draft,))
q("""insert into quiz_questions(talk_id, lang, question, options, correct_index, origin) values (%s, 'fr', 'Brouillon ?', '["a","b","c"]', 0, 'ai')""", (draft,))
notr = talk("auto-notr", transcript="unavailable")
hidden = talk("auto-hidden", publication="draft")
kid = talk("auto-kid", adults=False)
d = requests.get(B + "/admin/ai-auto", headers=A).json()
ok(any(v["id"] == str(notr) for v in d["noTranscript"]), "liste des vidéos sans transcription")
r = requests.post(B + "/admin/ai-auto", headers=A, json={"kinds": ["quiz", "practice"], "publication": "draft"})
ok(r.status_code == 200, f"rattrapage lancé : {r.status_code} {r.text}")
ok(state(miss, "quiz") and state(miss, "practice"), "vidéo manquante prise")
ok(not state(draft, "quiz") and not state(draft, "practice"), "brouillon existant : pas regénéré")
ok(not state(notr, "quiz") and not state(hidden, "quiz"), "sans transcription ou non publiée : écartées")
ok(state(kid, "quiz") and not state(kid, "practice"), "vidéo Kids : quiz mais pas d'actions")
again = requests.post(B + "/admin/ai-auto", headers=A, json={"kinds": ["quiz", "practice"], "publication": "draft"}).json()["queued"]
ok(again == {"quiz": 0, "practice": 0}, f"relance sans doublon : {again}")

# 4) Pas plus de 3 demandes à la fois ; mode « à valider » laisse des brouillons
tick()
running = q("select count(*) from ai_auto where kind = 'quiz' and status = 'queued'")[0][0]
ok(1 <= running <= 3, f"envoi par petits paquets : {running}")
c = requests.delete(B + "/admin/ai-auto/waiting", headers=A).json()["cancelled"]
ok(c >= 0 and q("select count(*) from ai_auto where status = 'waiting'")[0][0] == 0, f"annulation des attentes : {c}")
q("delete from ai_auto"); q("delete from quiz_jobs"); q("delete from practice_jobs")
requests.post(B + "/admin/ai-auto", headers=A, json={"kinds": ["quiz"], "publication": "draft"})
q("delete from ai_auto where talk_id <> %s", (miss,))
tick(); translator("quiz", miss); tick()
ok(state(miss, "quiz") == ("done", 0) and count("quiz_questions", miss, "draft") == 4, "à valider : les questions restent en brouillon")

# 5) Échec du translator : visible, puis relançable
m2 = talk("auto-fail")
requests.post(B + "/admin/ai-auto", headers=A, json={"kinds": ["quiz"], "publication": "published"})
q("delete from ai_auto where talk_id <> %s", (m2,))
tick(); q("update quiz_jobs set status = 'failed', error = 'moteur indisponible' where talk_id = %s", (m2,)); tick()
d = requests.get(B + "/admin/ai-auto", headers=A).json()
ok(any(f["id"] == str(m2) and "moteur" in f["error"] for f in d["failed"]), "échec affiché")
requests.post(B + "/admin/ai-auto", headers=A, json={"kinds": ["quiz"], "publication": "published"})
ok(state(m2, "quiz")[0] == "waiting", "relance après échec")

q("delete from watch_sources"); q("delete from talks where video_ref like 'wtch%' or video_ref like 'auto%'")
print("Terminé")
