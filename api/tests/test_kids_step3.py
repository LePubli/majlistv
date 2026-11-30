"""Mejliss Kids, étape 3 (migrations 143 et audyn/010) :
- reprise des histoires du soir gardée sur le serveur, par enfant ;
- quiz des enfants en FR / EN / AR (traductions relues dans le Studio, validation Kids par langue ; quiz adulte inchangé) ;
- minutes d'histoires dans le rapport du parent ;
- vidéos externes : Dailymotion jamais montré aux enfants, réglage « vidéos copiées chez nous uniquement », contrôle de la durée sur
  la plateforme (transcripteur, kid_watch.py), lecture arrêtée après « Masquer » (réponse kid_locked).
Prérequis : API (3055), PG de test (5544), admin admin@test.local."""
import os, sys, uuid, json, requests, psycopg2

B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True
cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m, flush=True)
    if not c:
        sys.exit(1)


def login(e, p="Passw0rd-test"):
    return {"authorization": "Bearer " + requests.post(B + "/auth/login", json={"email": e, "password": p}).json()["token"]}


def user(role=None):
    e = f"k3-{uuid.uuid4().hex[:8]}@test.local"
    requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
    if role:
        cur.execute("update users set role=%s where email=%s", (role, e))
    cur.execute("select id from users where email=%s", (e,))
    return login(e), cur.fetchone()[0]


tag = "k3" + uuid.uuid4().hex[:6]
ADM = login("admin@test.local", "AdminPassw0rd-test")
requests.put(B + "/admin/settings", headers=ADM, json={"values": {"kids_enabled": None, "quiz_min_questions": None, "quiz_default_enabled": None, "kids_hosted_only": None}})
ORG, ORGID = user("organizer")
ORG2, _ = user("organizer")
PAR, PARID = user("admin")
ok(requests.put(B + "/me/kids/pin", headers=PAR, json={"code": "1234"}).status_code == 200, "code parental défini")


def kid(name):
    p = requests.post(B + "/me/kids/profiles", headers=PAR, json={"name": name, "avatar": "lion", "band": "6-8"}).json()
    return p["id"], {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{p['id']}/enter", headers=PAR).json()["token"]}


P1, K1 = kid("Yacine")
P2, K2 = kid("Lina")


def detail(kind, i, lang=""):
    return requests.get(f"{B}/admin/kids/review/{kind}/{i}?lang={lang}", headers=ADM)


def approve(kind, i, lang=""):
    return requests.post(f"{B}/admin/kids/review/{kind}/{i}/approve", headers=ADM, json={"lang": lang, "fingerprint": detail(kind, i, lang).json()["fingerprint"]})


def state(kind, i, lang=""):
    r = detail(kind, i, lang).json()["item"]
    return r["state"], r["reason"]


def listed(tid, h=None):
    return any(t["id"] == tid for t in requests.get(B + "/kids/talks", headers=h or K1).json()["talks"])


def talk(source="youtube", ref=None, title=None):
    cur.execute("""insert into talks(title,description,speaker,source,video_ref,organizer_id,publication,video_status,access,duration_seconds,kids_bands,language,media_prefix)
                   values (%s,'Description','Conteur',%s,%s,%s,'published','ready','free',600,%s,'fr',%s) returning id""",
                (title or f"Vidéo {tag}", source, ref or uuid.uuid4().hex, ORGID, ["6-8"], f"talks/{uuid.uuid4().hex}/" if source == "upload" else None))
    return str(cur.fetchone()[0])


# ================================================================== 1. Reprise des histoires du soir sur le serveur
cur.execute("insert into audyn_items(title,narrator,audience,access,status) values (%s,'Conteur','kids','free','published') returning id", (f"Histoire {tag}",))
S = str(cur.fetchone()[0])
CH = []
for n in range(3):
    cur.execute("insert into audyn_chapters(item_id,position,title,audio_key,content_type,size,duration_seconds) values (%s,%s,%s,%s,'audio/mpeg',100000,600) returning id",
                (S, n + 1, f"Partie {n + 1}", f"audyn/test/{S}/{n}.mp3"))
    CH.append(str(cur.fetchone()[0]))
ok(approve("story", S).status_code == 200, "histoire validée pour les enfants")
d = requests.get(f"{B}/kids/stories/{S}", headers=K1).json()
ok(d["resume"] is None, "pas encore de reprise")
R = f"{B}/kids/stories/{S}/resume"
ok(requests.put(R, headers=K1, json={"cid": CH[1], "pos": 125.6}).status_code == 200, "position envoyée par l'enfant")
r1 = requests.get(f"{B}/kids/stories/{S}", headers=K1).json()["resume"]
ok(r1["cid"] == CH[1] and r1["pos"] == 126 and r1["at"] > 0, f"reprise rendue avec la fiche ({r1})")
ok(requests.get(f"{B}/kids/stories/{S}", headers=K2).json()["resume"] is None, "un autre enfant du même parent ne la voit pas")
ok(requests.put(R, headers=K1, json={"cid": CH[2], "pos": 30}).status_code == 200 and requests.get(f"{B}/kids/stories/{S}", headers=K1).json()["resume"]["cid"] == CH[2], "position remplacée (une seule par histoire)")
cur.execute("insert into audyn_items(title,narrator,audience,access,status) values ('Autre','X','kids','free','published') returning id"); OTHER = str(cur.fetchone()[0])
cur.execute("insert into audyn_chapters(item_id,position,title,audio_key,content_type,size,duration_seconds) values (%s,1,'P','k',%s,1,60) returning id", (OTHER, 'audio/mpeg')); OCH = str(cur.fetchone()[0])
ok(requests.put(R, headers=K1, json={"cid": OCH, "pos": 30}).status_code == 404, "chapitre d'une autre histoire refusé")
ok(requests.put(R, headers=K1, json={"cid": CH[0], "pos": -1}).status_code == 400 and requests.put(R, headers=K1, json={"cid": CH[0], "pos": 99999}).status_code == 400, "position hors limites refusée")
ok(requests.put(R, headers=K1, json={"cid": CH[0], "pos": 1, "x": 1}).status_code == 400, "champ inconnu refusé")
ok(requests.put(R, headers=PAR, json={"cid": CH[0], "pos": 1}).status_code == 401 and requests.put(R, json={"cid": CH[0], "pos": 1}).status_code == 401, "parent et visiteur refusés")
ok(requests.put(f"{B}/kids/stories/{OTHER}/resume", headers=K1, json={"cid": OCH, "pos": 1}).status_code == 404, "histoire non validée : refusée")
cur.execute("delete from audyn_chapters where id=%s", (CH[2],))
cur.execute("select count(*) from kid_story_resume where profile_id=%s", (P1,)); ok(cur.fetchone()[0] == 0, "chapitre supprimé : la reprise disparaît")
ok(state("story", S)[0] == "pending", "chapitre supprimé : l'histoire est à revalider (verrou)")
approve("story", S)
ra, rb = requests.put(R, headers=K1, json={"cid": CH[0], "pos": 40}), requests.put(R, headers=K2, json={"cid": CH[1], "pos": 50})
ok(ra.status_code == 200 and rb.status_code == 200, f"deux enfants, deux reprises ({ra.status_code} {rb.status_code} {rb.text[:120]})")
cur.execute("select count(*) from kid_story_resume where item_id=%s", (S,)); ok(cur.fetchone()[0] == 2, "une reprise par enfant")
requests.delete(f"{B}/me/kids/profiles/{P2}", headers=PAR)
cur.execute("select count(*) from kid_story_resume where profile_id=%s", (P2,)); ok(cur.fetchone()[0] == 0, "profil supprimé : sa reprise aussi")

# ================================================================== 2. Rapport du parent : minutes d'histoires
cur.execute("insert into kid_story_usage(profile_id, day, seconds, last_ping) values (%s, (now() at time zone 'Europe/Paris')::date, 600, now()) on conflict (profile_id, day) do update set seconds = 600", (P1,))
rep = requests.get(B + "/me/kids/report?days=7", headers=PAR).json()
me = next(p for p in rep["profiles"] if p["id"] == P1)
ok(me["storyMinutes"] == 10 and me["active"] is True, f"rapport : 10 min d'histoires ({me['storyMinutes']})")

# ================================================================== 3. Quiz des enfants en FR / EN / AR
T = talk(ref="v" + uuid.uuid4().hex[:10])
cur.execute("update talks set quiz_enabled = true where id=%s", (T,))
Q = []
for n in range(4):
    cur.execute("insert into quiz_questions(talk_id,lang,question,options,correct_index,explanation,evidence_ms,origin,status) values (%s,'fr',%s,%s,%s,'Parce que',%s,'manual','approved') returning id",
                (T, f"Question {n} ?", json.dumps(["Un", "Deux", "Trois"]), n % 3, 1000 * n))
    Q.append(str(cur.fetchone()[0]))
approve("talk", T)
ok(detail("quiz", T, "").status_code == 404 and detail("quiz", T, "fr").status_code == 200, "le quiz se valide par langue (fr), plus « sans langue »")
approve("quiz", T, "fr")
r = requests.get(f"{B}/kids/talks/{T}/quiz?lang=en", headers=K1).json()
ok(r["lang"] == "fr" and len(r["questions"]) == 4 and r["questions"][0]["question"].startswith("Question"), "pas d'anglais validé : l'enfant anglophone reçoit le quiz français (langue annoncée)")
ok(requests.get(f"{B}/kids/talks/{T}/quiz?lang=xx", headers=K1).json()["lang"] == "fr", "langue inconnue : français")
ok(next(t for t in requests.get(B + "/kids/talks", headers=K1).json()["talks"] if t["id"] == T)["hasQuiz"] is True, "liste : quiz proposé")

# Studio : traductions
SQ = requests.get(f"{B}/talks/{T}/studio/quiz", headers=ORG).json()
ok(SQ["trLangs"] == ["en", "ar"] and SQ["ownLangs"] == ["fr"] and SQ["translations"] == [] and SQ["trJobs"] == [], f"Studio : langues à traduire {SQ['trLangs']}")
ok(requests.post(f"{B}/talks/{T}/studio/quiz/translate", headers=ORG, json={"lang": "en"}).status_code == 202, "traduction en anglais demandée")
ok(requests.post(f"{B}/talks/{T}/studio/quiz/translate", headers=ORG, json={"lang": "en"}).status_code == 409, "deuxième demande pendant la première : refusée")
ok(requests.post(f"{B}/talks/{T}/studio/quiz/translate", headers=ORG, json={"lang": "fr"}).status_code == 409, "rien à traduire en français")
ok(requests.post(f"{B}/talks/{T}/studio/quiz/translate", headers=ORG, json={"lang": "de"}).status_code == 400, "langue non prise en charge refusée")
ok(requests.post(f"{B}/talks/{T}/studio/quiz/translate", headers=ORG2, json={"lang": "ar"}).status_code == 404, "un autre organisateur ne peut pas")
cur.execute("select status from quiz_translate_jobs where talk_id=%s and lang='en'", (T,)); ok(cur.fetchone()[0] == "pending", "demande en file pour le traducteur")

# Le service translator (simulé ici par son code, avec une IA factice) produit des brouillons
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "translator", "src"))
import quiz as tq  # noqa: E402
todo = [{"id": q, "question": f"Question {i} ?", "options": ["Un", "Deux", "Trois"], "explanation": "Parce que"} for i, q in enumerate(Q)]
fake = {"items": [{"i": i, "question": f"Question {i} in English?", "options": ["One", "Two", "Three"], "explanation": "Because"} for i in range(4)]
         + [{"i": 9, "question": "Inventée ?", "options": ["a", "b", "c"], "explanation": "x"}]}
fake["items"][1]["options"] = ["One", "Two"]  # nombre de réponses différent : écartée
fake["items"][2]["options"] = ["Same", "Same", "Three"]  # deux réponses identiques : écartée
cl = tq.Quiz.clean_tr(fake, todo)
ok(len(cl) == 2 and {c["question_id"] for c in cl} == {Q[0], Q[3]}, "traducteur : traductions incomplètes ou inventées écartées")


class FakeQuiz(tq.Quiz):
    """Même code que le service, base de test, IA factice."""
    def __init__(self):  # noqa: D401
        self.LANG_NAMES = {"en": "English", "ar": "Arabic", "fr": "French"}
        self.FatalError = RuntimeError
        self.log = lambda *a: None
        self.provider = "fake"
        self._c = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); self._c.autocommit = True

    def db(self):
        return self._c

    def query(self, sql, params=None, fetch=False):
        import psycopg2.extras
        with self._c.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as c:
            c.execute(sql, params)
            return c.fetchall() if fetch else c.rowcount

    def ask(self, system, user, tool=None, max_tokens=0):
        items = json.loads(user)["items"]
        return {"items": [{"i": it["i"], "question": it["question"].replace("?", "in English?"), "options": [o + " (en)" for o in it["options"]], "explanation": "Because"} for it in items]}


fq = FakeQuiz()
job = fq.claim_tr()
ok(job and str(job["talk_id"]) == T and job["lang"] == "en", "traducteur : la demande est prise")
fq.process_tr(job)
cur.execute("select status, produced from quiz_translate_jobs where talk_id=%s and lang='en'", (T,)); ok(cur.fetchone() == ("ready", 4), "traducteur : 4 traductions produites")
SQ = requests.get(f"{B}/talks/{T}/studio/quiz", headers=ORG).json()
TR = [x for x in SQ["translations"] if x["lang"] == "en"]
ok(len(TR) == 4 and all(x["status"] == "draft" and x["origin"] == "ai" for x in TR), "Studio : 4 brouillons à relire")
ok(requests.get(f"{B}/kids/talks/{T}/quiz?lang=en", headers=K1).json()["lang"] == "fr", "brouillons : l'enfant reste sur le français")
P = lambda tid, b, h=ORG: requests.patch(f"{B}/studio/quiz/translations/{tid}", headers=h, json=b)
ok(P(TR[0]["id"], {"options": ["a", "b"]}).status_code == 400, "traduction : nombre de réponses différent de l'original refusé")
ok(P(TR[0]["id"], {"options": ["a", "a", "b"]}).status_code == 400, "traduction : réponses identiques refusées")
ok(P(TR[0]["id"], {"status": "approved"}, ORG2).status_code == 404, "traduction : un autre organisateur ne peut pas")
ok(P(TR[0]["id"], {"question": "Question zero, corrected?"}).json()["origin"] == "manual", "traduction corrigée à la main")
for x in TR:
    ok(P(x["id"], {"status": "approved"}).status_code == 200, f"traduction validée ({x['id'][:8]})")
ok(requests.get(f"{B}/kids/talks/{T}/quiz?lang=en", headers=K1).json()["lang"] == "fr", "traductions validées mais langue pas encore validée pour les enfants : français")
ok(state("quiz", T, "en") == ("pending", "new"), "validation Kids : quiz anglais à valider")
dq = detail("quiz", T, "en").json()["content"]
ok(dq["lang"] == "en" and dq["questions"][0]["question"] == "Question zero, corrected?" and dq["questions"][0]["correct_index"] == 0, "l'administrateur relit le quiz anglais tel que l'enfant le verra")
ok(approve("quiz", T, "en").status_code == 200, "quiz anglais validé pour les enfants")
r = requests.get(f"{B}/kids/talks/{T}/quiz?lang=en", headers=K1).json()
ok(r["lang"] == "en" and all("English" in q["question"] or "corrected" in q["question"] for q in r["questions"]) and r["questions"][0]["options"][0].endswith("(en)"), "l'enfant anglophone reçoit le quiz anglais")
ok(requests.get(f"{B}/kids/talks/{T}/quiz?lang=fr", headers=K1).json()["lang"] == "fr", "l'enfant francophone garde le français")
ans = [{"questionId": q["id"], "index": {Q[i]: i % 3 for i in range(4)}[q["id"]]} for q in r["questions"]]
s = requests.post(f"{B}/kids/talks/{T}/quiz/submit", headers=K1, json={"answers": ans, "lang": "en"}).json()
ok(s["score"] == s["total"] == len(ans) and all(x["explanation"] == "Because" for x in s["results"]), "réponses : même bonne réponse qu'en français, explication en anglais")
ok(requests.post(f"{B}/kids/talks/{T}/quiz/submit", headers=K1, json={"answers": ans, "lang": "ar"}).status_code == 404, "langue non validée à l'envoi : refusée")
ok(requests.post(f"{B}/kids/talks/{T}/quiz/submit", headers=K1, json={"answers": ans}).json()["results"][0]["explanation"] == "Parce que", "ancienne application (sans langue) : français")

# Quiz adulte inchangé
cur.execute("update users set premium_until = now() + interval '1 day' where id=%s", (PARID,))
aq = requests.get(f"{B}/talks/{T}/quiz", headers=PAR)
ok(aq.status_code == 200 and all("English" not in q["question"] and "corrected" not in q["question"] for q in aq.json()["questions"]), "quiz adulte : seulement les questions d'origine")

# Modification de l'original
cur.execute("update quiz_questions set question='Question 1 modifiée ?' where id=%s", (Q[1],))
cur.execute("select status, stale from quiz_translations where question_id=%s", (Q[1],)); ok(cur.fetchone() == ("draft", True), "original modifié : sa traduction repasse à relire")
ok(state("quiz", T, "en")[0] == "pending" and state("quiz", T, "fr")[0] == "pending", "original modifié : toutes les langues du quiz sont à revalider")
ok(requests.get(f"{B}/kids/talks/{T}/quiz?lang=en", headers=K1).status_code == 404, "plus aucune langue validée : quiz caché")
approve("quiz", T, "fr")
ok(requests.get(f"{B}/kids/talks/{T}/quiz?lang=en", headers=K1).json()["lang"] == "fr", "français revalidé : proposé à l'enfant anglophone")
fq.query("update quiz_translate_jobs set status='pending' where talk_id=%s and lang='en'", (T,))
fq.process_tr(fq.claim_tr())
cur.execute("select question from quiz_translations where question_id=%s", (Q[1],)); ok("modifiée" in cur.fetchone()[0], "nouvelle traduction de la question modifiée seulement")
cur.execute("select count(*) from quiz_translations where talk_id=%s and lang='en' and status='approved'", (T,)); ok(cur.fetchone()[0] == 3, "les autres traductions validées ne sont pas refaites")
cur.execute("select id from quiz_translations where question_id=%s", (Q[1],)); t1 = str(cur.fetchone()[0])
P(t1, {"status": "approved"})
ok(state("quiz", T, "en")[0] == "pending" and state("quiz", T, "fr")[0] == "approved", "traduction validée : seule sa langue est à revalider")
approve("quiz", T, "en")
cur.execute("delete from quiz_translations where id=%s", (t1,))
ok(state("quiz", T, "en")[0] == "pending" and state("quiz", T, "fr")[0] == "approved", "traduction supprimée : sa langue est à revalider")
L = requests.get(B + "/admin/kids/review?state=pending&kind=quiz", headers=ADM).json()["items"]
ok(any(x["id"] == T and x["lang"] == "en" for x in L), "liste de validation : une ligne par langue de quiz")

# ================================================================== 4. Vidéos externes
DM = talk("dailymotion", "x" + uuid.uuid4().hex[:7])
approve("talk", DM)
ok(state("talk", DM)[0] == "approved" and not listed(DM) and requests.get(f"{B}/talks/{DM}", headers=K1).status_code == 404, "Dailymotion validée : jamais montrée aux enfants")
UP = talk("upload")
approve("talk", UP)
ok(listed(UP) and listed(T), "vidéo copiée chez nous et vidéo YouTube visibles")
ok(requests.put(B + "/admin/settings", headers=ADM, json={"values": {"kids_hosted_only": "true"}}).status_code == 200, "réglage « vidéos copiées chez nous uniquement » activé")
ok(listed(UP) and not listed(T) and requests.get(f"{B}/talks/{T}", headers=K1).status_code == 404, "réglage activé : YouTube cachée aux enfants, vidéo copiée visible")
ok(requests.get(f"{B}/talks/{T}").status_code == 200, "site adulte inchangé")
requests.put(B + "/admin/settings", headers=ADM, json={"values": {"kids_hosted_only": None}})
ok(listed(T), "réglage désactivé : YouTube de nouveau visible")

# Lecture arrêtée après « Masquer »
ok(requests.put(f"{B}/kids/progress/{T}", headers=K1, json={"positionMs": 9000, "durationMs": 600000}).status_code == 200, "progression enregistrée pendant la lecture")
requests.post(f"{B}/admin/kids/review/talk/{T}/hide", headers=ADM, json={})
r = requests.put(f"{B}/kids/progress/{T}", headers=K1, json={"positionMs": 19000, "durationMs": 600000})
ok(r.status_code == 404 and r.json().get("code") == "kid_locked", "vidéo masquée : la sauvegarde suivante répond kid_locked (le lecteur s'arrête)")
approve("talk", T)

# Contrôle de la durée sur la plateforme (transcripteur)
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "transcriber", "src"))
import kid_watch  # noqa: E402


def q_(sql, args=(), fetch=False):
    cur.execute(sql, args)
    if not fetch:
        return cur.rowcount
    cols = [c[0] for c in cur.description]
    return [dict(zip(cols, r_)) for r_ in cur.fetchall()]


cur.execute("update talks set ext_checked_at = now() where cardinality(kids_bands) > 0 and id <> %s", (T,))  # seulement notre vidéo
dur = {"v": 600.4}
fetch = lambda url, opts: {"duration": dur["v"]}
ok(kid_watch.run_once(q_, {}, lambda *a: None, fetch=fetch) == 1, "contrôle : la vidéo validée est relue")
cur.execute("select ext_duration_s, ext_checked_at is not null from talks where id=%s", (T,)); ok(cur.fetchone() == (600, True), "premier contrôle : durée de référence notée")
ok(kid_watch.run_once(q_, {}, lambda *a: None, fetch=fetch) == 0, "déjà contrôlée aujourd'hui : rien à faire")
cur.execute("update talks set ext_checked_at = now() - interval '25 hours' where id=%s", (T,)); dur["v"] = 601.6
kid_watch.run_once(q_, {}, lambda *a: None, fetch=fetch)
ok(state("talk", T)[0] == "approved" and listed(T), "écart de 2 s au plus : rien ne change")
cur.execute("update talks set ext_checked_at = now() - interval '25 hours' where id=%s", (T,)); dur["v"] = 420
kid_watch.run_once(q_, {}, lambda *a: None, fetch=fetch)
ok(state("talk", T) == ("pending", "platform") and not listed(T), "durée changée sur la plateforme : vidéo cachée, motif « plateforme »")
ok(any(i["id"] == T and i["reason"] == "platform" for i in requests.get(f"{B}/studio/kids/waiting?id={T}", headers=ORG).json()["items"]), "l'organisateur voit le motif dans le Studio")
ok(approve("talk", T).status_code == 200, "l'administrateur revoit et revalide")
cur.execute("select ext_duration_s, ext_checked_at from talks where id=%s", (T,)); ok(cur.fetchone() == (None, None), "revalidée : nouvelle référence au prochain contrôle")
cur.execute("update talks set ext_checked_at = now() where id=%s", (T,))
none = lambda url, opts: {"title": "sans durée"}
cur.execute("update talks set ext_checked_at = null where id=%s", (T,))
kid_watch.run_once(q_, {}, lambda *a: None, fetch=none)
ok(state("talk", T)[0] == "approved", "durée non fournie : rien n'est caché")
def boom(url, opts):
    raise RuntimeError("Sign in to confirm you're not a bot")
cur.execute("update talks set ext_checked_at = null where id=%s", (T,))
kid_watch.run_once(q_, {}, lambda *a: None, fetch=boom)
ok(state("talk", T)[0] == "approved" and listed(T), "plateforme injoignable : rien n'est caché")
cur.execute("update talks set ext_checked_at = null where id=%s", (UP,))
ok(all(str(r_["id"]) != UP for r_ in kid_watch.pick(q_)), "vidéo copiée chez nous : jamais contrôlée sur une plateforme")

print("\nTous les contrôles de l'étape 3 Kids sont passés.")
