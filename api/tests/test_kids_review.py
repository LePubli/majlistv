"""Mejliss Kids, verrou de validation (migration 141) : un contenu nouveau ou modifié est invisible des enfants tant qu'un administrateur
ne l'a pas validé — par tous les chemins (catalogue, recherche, fiche, quiz, sous-titres, histoires, shorts, séries, accueil).
Prérequis : API (3055), PG de test (5544), admin admin@test.local."""
import sys, uuid, json, threading, time, requests, psycopg2

B = "http://127.0.0.1:3055"
def connect():
    c = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); c.autocommit = True; return c
db = connect(); cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m, flush=True)
    if not c:
        sys.exit(1)


def login(e, p="Passw0rd-test"):
    return {"authorization": "Bearer " + requests.post(B + "/auth/login", json={"email": e, "password": p}).json()["token"]}


def user(role=None):
    e = f"kr-{uuid.uuid4().hex[:8]}@test.local"
    requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
    if role:
        cur.execute("update users set role=%s where email=%s", (role, e))
    cur.execute("select id from users where email=%s", (e,))
    return login(e), cur.fetchone()[0]


tag = "zv" + uuid.uuid4().hex[:6]
ADM = login("admin@test.local", "AdminPassw0rd-test")
requests.put(B + "/admin/settings", headers=ADM, json={"values": {"kids_enabled": None, "quiz_min_questions": None, "quiz_default_enabled": None}})
ORG, ORGID = user("organizer")
PAR, PARID = user("admin")  # parent autorisé sans abonnement à simuler
ok(requests.put(B + "/me/kids/pin", headers=PAR, json={"code": "1234"}).status_code == 200, "code parental défini")
prof = requests.post(B + "/me/kids/profiles", headers=PAR, json={"name": "Yacine", "avatar": "lion", "band": "6-8"}).json()
KID = {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{prof['id']}/enter", headers=PAR).json()["token"]}


def get(path, h=KID):
    return requests.get(B + path, headers=h)


def listed(tid):
    r = get("/kids/talks")
    if r.status_code != 200:
        print("   /kids/talks ->", r.status_code, r.text[:300])
    return any(t["id"] == tid for t in r.json()["talks"])


def detail(kind, i, lang=""):
    return requests.get(f"{B}/admin/kids/review/{kind}/{i}?lang={lang}", headers=ADM)


def approve(kind, i, lang="", fp=None):
    fp = fp or detail(kind, i, lang).json()["fingerprint"]
    return requests.post(f"{B}/admin/kids/review/{kind}/{i}/approve", headers=ADM, json={"lang": lang, "fingerprint": fp})


def state(kind, i, lang=""):
    r = detail(kind, i, lang).json()["item"]
    return r["state"], r["reason"]


# ------------------------------------------------------------------ Vidéo nouvelle : invisible partout
cur.execute("""insert into talks(title,description,speaker,source,video_ref,organizer_id,publication,video_status,access,duration_seconds,kids_bands,language)
               values (%s,'Description','Conteur','youtube',%s,%s,'published','ready','free',600,%s,'fr') returning id""",
            (f"Histoire {tag}", "v" + uuid.uuid4().hex[:10], ORGID, ["6-8", "9-12"]))
T = str(cur.fetchone()[0])
cur.execute("update talks set quiz_enabled = true where id=%s", (T,))
QIDS = []
for n in range(5):
    cur.execute("insert into quiz_questions(talk_id,lang,question,options,correct_index,explanation,evidence_ms,origin,status) values (%s,'fr',%s,%s,1,'Parce que',%s,'manual','approved') returning id",
                (T, f"Question {n} ?", json.dumps(["A", "B", "C"]), 1000 * n))
    QIDS.append(str(cur.fetchone()[0]))
for lang in ("fr", "ar"):
    for n in range(3):
        cur.execute("insert into transcript_segments(talk_id,lang,idx,start_ms,end_ms,text) values (%s,%s,%s,%s,%s,%s)", (T, lang, n, n * 1000, n * 1000 + 900, f"{lang} ligne {n}"))
cur.execute("select id from categories where catalogue_type='kids' and parent_id is null and is_active order by display_order, id limit 1"); UNI = cur.fetchone()[0]
cur.execute("insert into talk_categories(talk_id, category_id) values (%s,%s)", (T, UNI))
cur.execute("select slug from categories where id=%s", (UNI,)); SLUG = cur.fetchone()[0]

ok(not listed(T), "vidéo nouvelle : absente de la liste de l'enfant")
ok(get(f"/talks/{T}").status_code == 404, "fiche refusée à l'enfant, même avec l'adresse directe")
ok(T not in json.dumps(get("/kids/catalog").json()), "absente du catalogue (rangées comprises)")
ok(T not in json.dumps(get(f"/kids/search?q={tag}").json()), "absente de la recherche")
ok(T not in json.dumps(get(f"/kids/universes/{SLUG}").json()), "absente de la page univers")
ok(T not in json.dumps(requests.get(B + "/home/kids").json()), "absente de la bande Kids de l'accueil public")
ok(get(f"/kids/talks/{T}/quiz").status_code == 404, "quiz refusé")
ok(requests.put(f"{B}/kids/progress/{T}", headers=KID, json={"positionMs": 9000}).status_code == 404, "reprise refusée")
cat = requests.get(f"{B}/me/kids/profiles/{prof['id']}/catalog", headers=PAR).json()
ok(all(t["id"] != T for t in cat["talks"]), "le parent ne se voit pas proposer une vidéo non validée")

# ------------------------------------------------------------------ Droits : administrateur seulement
for who, h in (("visiteur", {}), ("organisateur", ORG), ("modérateur", user("moderator")[0]), ("enfant", KID)):
    codes = (requests.get(B + "/admin/kids/review", headers=h).status_code, requests.get(f"{B}/admin/kids/review/talk/{T}", headers=h).status_code,
             requests.post(f"{B}/admin/kids/review/talk/{T}/approve", headers=h, json={"fingerprint": "0" * 64}).status_code,
             requests.post(f"{B}/admin/kids/review/talk/{T}/hide", headers=h, json={}).status_code)
    ok(all(c in (401, 403) for c in codes), f"{who} : validation refusée {codes}")

L = requests.get(B + "/admin/kids/review?state=pending&kind=talk", headers=ADM).json()
ok(L["counts"]["pending"] >= 4, "compteur des contenus à valider")
d = detail("talk", T).json()
ok(d["item"]["state"] == "pending" and d["item"]["reason"] == "new" and d["item"]["online"] is True, "fiche de validation : nouveau, en ligne")
ok(d["content"]["title"] == f"Histoire {tag}" and d["content"]["bands"] == ["6-8", "9-12"], "le contenu à relire est affiché")
ok(len(detail("quiz", T).json()["content"]["questions"]) == 5 and detail("subs", T, "ar").json()["content"]["lines"][0] == "ar ligne 0", "quiz et sous-titres lisibles par l'administrateur")
ok(requests.post(f"{B}/admin/kids/review/talk/{T}/approve", headers=ADM, json={}).status_code == 400, "validation sans empreinte refusée")
ok(approve("talk", T, fp="0" * 64).status_code == 409, "empreinte fausse : refus")

# ------------------------------------------------------------------ Validation séparée vidéo / quiz / sous-titres
ok(approve("talk", T).status_code == 200 and listed(T), "vidéo validée : visible")
ok(T in json.dumps(get(f"/kids/search?q={tag}").json()) and T in json.dumps(requests.get(B + "/home/kids").json()), "recherche et accueil la montrent")
f = get(f"/talks/{T}").json()
ok(f["quiz"]["available"] is False and f["tracks"] == [], "quiz et sous-titres restent cachés tant qu'ils ne sont pas validés")
ok(next(t for t in get("/kids/talks").json()["talks"] if t["id"] == T)["hasQuiz"] is False and get(f"/kids/talks/{T}/quiz").status_code == 404, "pas de quiz dans la liste ni par adresse directe")
r = requests.post(f"{B}/kids/talks/{T}/quiz/submit", headers=KID, json={"answers": [{"questionId": QIDS[0], "index": 1}]})
ok(r.status_code == 404, "réponses refusées (aucune correction divulguée)")
approve("quiz", T); approve("subs", T, "fr")
f = get(f"/talks/{T}").json()
ok(f["quiz"]["available"] is True and f["tracks"] == ["fr"], "quiz validé ; seuls les sous-titres français apparaissent")
ok(get(f"/kids/talks/{T}/quiz").status_code == 200, "quiz jouable")

# ------------------------------------------------------------------ Modifications
cur.execute("update talks set featured = true, access = 'free', publication='published' where id=%s", (T,))
cur.execute("update transcript_segments set start_ms = start_ms + 10 where talk_id=%s", (T,))
cur.execute("update quiz_questions set updated_at = now() where talk_id=%s", (T,))
ok(listed(T) and get(f"/talks/{T}").json()["tracks"] == ["fr"] and state("quiz", T)[0] == "approved", "un réglage sans effet sur le contenu ne relance rien")
cur.execute("update talks set kids_bands=%s where id=%s", (["6-8"], T))
ok(listed(T), "retirer une tranche d'âge ne relance rien")
cur.execute("update talks set kids_bands=%s where id=%s", (["3-5", "6-8"], T))
ok(not listed(T) and state("talk", T) == ("pending", "changed"), "ajouter une tranche d'âge masque la vidéo")
approve("talk", T)
seen = detail("talk", T).json()["fingerprint"]
ok(requests.patch(f"{B}/talks/{T}", headers=ORG, json={"title": f"Titre changé {tag}"}).status_code == 200, "l'organisateur change le titre")
ok(not listed(T) and get(f"/talks/{T}").status_code == 404 and state("talk", T) == ("pending", "changed"), "vidéo modifiée : de nouveau cachée")
ok(approve("talk", T, fp=seen).status_code == 409 and not listed(T), "valider l'ancienne version est refusé")
approve("talk", T); ok(listed(T), "revalidée : visible")
for champ, valeur in (("description", "Autre texte"), ("speaker", "Autre"), ("video_ref", "v" + uuid.uuid4().hex[:10]), ("poster_key", "posters/x.jpg"), ("media_prefix", "m/x")):
    cur.execute(f"update talks set {champ}=%s where id=%s", (valeur, T))
    ok(state("talk", T)[0] == "pending", f"changement de {champ} : à revalider")
    if champ in ("poster_key", "media_prefix"):  # pas de stockage S3 sur le poste de test : on retire la clé factice
        cur.execute(f"update talks set {champ}=null where id=%s", (T,))
    approve("talk", T)

cur.execute("update quiz_questions set explanation='Nouvelle' where id=%s", (QIDS[0],))
ok(state("quiz", T) == ("pending", "changed") and listed(T) and get(f"/kids/talks/{T}/quiz").status_code == 404, "question modifiée : le quiz seul est caché, la vidéo reste")
approve("quiz", T)
cur.execute("insert into quiz_questions(talk_id,lang,question,options,correct_index,explanation,origin,status) values (%s,'fr','Brouillon ?',%s,0,'','ai','draft')", (T, json.dumps(["A", "B", "C"])))
ok(state("quiz", T)[0] == "approved", "un brouillon de question ne relance rien")
cur.execute("update quiz_questions set status='approved' where talk_id=%s and question='Brouillon ?'", (T,))
ok(state("quiz", T)[0] == "pending", "question approuvée dans le studio : le quiz est à revalider")
approve("quiz", T)
cur.execute("delete from quiz_questions where talk_id=%s and question='Brouillon ?'", (T,))
ok(state("quiz", T)[0] == "pending", "question supprimée : à revalider")

cur.execute("update transcript_segments set text='corrigé' where talk_id=%s and lang='fr' and idx=0", (T,))
ok(state("subs", T, "fr")[0] == "pending" and get(f"/talks/{T}").json()["tracks"] == [], "sous-titre corrigé : la langue est cachée")
approve("subs", T, "fr")
cur.execute("insert into transcript_segments(talk_id,lang,idx,start_ms,end_ms,text) values (%s,'en',0,0,900,'new translation')", (T,))
ok(get(f"/talks/{T}").json()["tracks"] == ["fr"] and state("subs", T, "en") == ("pending", "new"), "nouvelle traduction : cachée, le français reste")

# ------------------------------------------------------------------ Masquer, déjà en ligne, concurrence
r = requests.post(f"{B}/admin/kids/review/talk/{T}/hide", headers=ADM, json={})
ok(r.status_code == 200 and r.json()["item"]["reason"] == "withdrawn" and not listed(T), "masquer : invisible aussitôt")
cur.execute("update kid_reviews set status='legacy', reason='new' where kind='talk' and item_id=%s", (T,))
ok(listed(T), "un contenu « déjà en ligne » (à relire) reste visible")
cur.execute("update talks set title=%s where id=%s", (f"Modifié {tag}", T))
ok(not listed(T), "modifié après l'installation du verrou : caché")
# Une modification pas encore enregistrée au moment du clic : la validation attend, puis refuse.
seen = detail("talk", T).json()["fingerprint"]
other = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw")
oc = other.cursor(); oc.execute("update talks set description='en cours' where id=%s", (T,))
res = {}
th = threading.Thread(target=lambda: res.update(code=approve("talk", T, fp=seen).status_code)); th.start(); time.sleep(1.5)
ok(th.is_alive(), "la validation attend la modification en cours")
other.commit(); th.join(10); other.close()
ok(res.get("code") == 409 and state("talk", T)[0] == "pending", "modification simultanée : validation refusée")
approve("talk", T)

# ------------------------------------------------------------------ Histoires du soir
cur.execute("insert into audyn_items(title,narrator,audience,access,status) values (%s,'Conteur','kids','free','published') returning id", (f"Soir {tag}",)); S = str(cur.fetchone()[0])
cur.execute("insert into audyn_chapters(item_id,position,title,audio_key,content_type,size,duration_seconds) values (%s,0,'Partie 1','audyn/t/0.mp3','audio/mpeg',10,60) returning id", (S,)); CH = str(cur.fetchone()[0])
stories = lambda: [i["id"] for i in get("/kids/stories").json()["items"]]
ok(S not in stories() and get(f"/kids/stories/{S}").status_code == 404 and get(f"/kids/stories/{S}/chapters/{CH}/play").status_code in (404, 503), "histoire nouvelle : invisible et non écoutable")
ok(detail("story", S).json()["content"]["chapters"][0]["title"] == "Partie 1", "chapitres visibles par l'administrateur")
ok(approve("story", S).status_code == 200 and S in stories(), "histoire validée : visible")
cur.execute("insert into audyn_chapters(item_id,position,title,audio_key,content_type,size,duration_seconds) values (%s,1,'Partie 2','audyn/t/1.mp3','audio/mpeg',10,60)", (S,))
ok(S not in stories() and state("story", S) == ("pending", "changed"), "chapitre ajouté : à revalider")
approve("story", S); cur.execute("update audyn_items set access='learning' where id=%s", (S,))
ok(S in stories(), "changer la formule ne relance rien")
cur.execute("update audyn_items set audience='adults' where id=%s", (S,)); cur.execute("update audyn_items set audience='kids' where id=%s", (S,))
ok(S not in stories(), "histoire repassée d'adultes à enfants : à revalider")

# ------------------------------------------------------------------ Shorts
cur.execute("insert into public_shorts(title,play,video_ref,catalogue,kids_bands,status,published_at) values (%s,'youtube',substr(md5(random()::text),1,11),'kids',%s,'published',now()) returning id", (f"Court {tag}", ["6-8"])); SH = str(cur.fetchone()[0])
def shorts():
    r = get("/shorts?limit=30")
    if r.status_code != 200:
        print("   /shorts ->", r.status_code, r.text[:300])
    return [x["id"] for x in r.json()]
ok(SH not in shorts() and get(f"/shorts/{SH}").status_code == 404, "short nouveau : invisible")
ok(approve("short", SH).status_code == 200 and SH in shorts(), "short validé : visible")
cur.execute("update public_shorts set views = views + 1 where id=%s", (SH,)); ok(SH in shorts(), "une vue ne relance rien")
cur.execute("update public_shorts set kids_bands='{}' where id=%s", (SH,)); ok(SH not in shorts(), "short ouvert à toutes les tranches : à revalider")
cur.execute("insert into public_shorts(talk_id,title,video_key,status,published_at) values (%s,'Extrait','shorts/x.mp4','published',now()) returning id", (T,)); SH2 = str(cur.fetchone()[0])
approve("short", SH2); ok(SH2 in shorts(), "extrait d'une vidéo validée, lui-même validé : visible")
cur.execute("update talks set title=%s where id=%s", (f"Encore {tag}", T)); ok(SH2 not in shorts(), "la vidéo source à revalider cache aussi son extrait")
approve("talk", T)

# ------------------------------------------------------------------ Séries
cur.execute("insert into series(owner_id,title,description,published,audience,kids_bands) values (%s,%s,'d',true,'kids',%s) returning id", (ORGID, f"Série {tag}", ["6-8"])); SE = str(cur.fetchone()[0])
cur.execute("insert into series_episodes(series_id,talk_id,position) values (%s,%s,1)", (SE, T))
ok(get(f"/kids/series/{SE}").status_code == 404, "série nouvelle : invisible")
approve("series", SE); ok(get(f"/kids/series/{SE}").status_code == 200, "série validée : visible")
cur.execute("update series set description='autre' where id=%s", (SE,)); ok(get(f"/kids/series/{SE}").status_code == 404 and listed(T), "description de série changée : la série est cachée, la vidéo reste")
approve("series", SE)
cur.execute("insert into seasons(series_id,position,title) values (%s,1,'Saison spéciale')", (SE,)); ok(get(f"/kids/series/{SE}").status_code == 404, "titre de saison ajouté : à revalider")

# ------------------------------------------------------------------ Journal et suppression
cur.execute("select summary from audit_log where summary like %s", (f"Kids : %{T}%",)); logs = [r[0] for r in cur.fetchall()]
ok(any("validé" in x for x in logs) and any("masqué" in x for x in logs), "validations et masquages inscrits au journal d'audit")
cur.execute("select reviewed_by, reviewed_at from kid_reviews where kind='talk' and item_id=%s", (T,)); by, at = cur.fetchone()
cur.execute("select email from users where id=%s", (by,)); ok(cur.fetchone()[0] == "admin@test.local" and at is not None, "qui a validé et quand : enregistré")
ok(detail("talk", str(uuid.uuid4())).status_code == 404 and requests.post(f"{B}/admin/kids/review/talk/{uuid.uuid4()}/hide", headers=ADM, json={}).status_code == 404, "contenu inconnu : 404")
cur.execute("delete from talks where id=%s", (T,))
cur.execute("select count(*) from kid_reviews where item_id=%s", (T,)); ok(cur.fetchone()[0] == 0, "vidéo supprimée : ses validations aussi")
cur.execute("delete from audyn_items where id=%s", (S,)); cur.execute("delete from public_shorts where id in (%s,%s)", (SH, SH2)); cur.execute("delete from series where id=%s", (SE,))
print("\nTout est bon.")
