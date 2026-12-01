"""Mejliss Kids, étape 10 : Le Grand Voyage, lecture (migration 148). Import du vrai fichier ChatGPT (orthographe « adaptions_par_age »),
verrou par langue, lecture adaptée à la tranche d'âge, bonnes réponses gardées par le serveur, « arrivée » = 3 points une seule fois,
ordre Youssouf puis Adam, droits. Prérequis : API (3055), PG (5544), admin."""
import sys, uuid, copy, json, os, requests, psycopg2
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
e = f"vy-{uuid.uuid4().hex[:8]}@test.local"
requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
cur.execute("update users set role='admin' where email=%s", (e,))
H = login(e)
requests.put(B + "/me/kids/pin", headers=H, json={"code": "1234"})
p1 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Yacine", "avatar": "lion", "band": "6-8"}).json()
p2 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Aya", "avatar": "lion", "band": "3-5"}).json()
tk = lambda p: {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{p['id']}/enter", headers=H).json()["token"]}
K1, K2 = tk(p1), tk(p2)
sfx = uuid.uuid4().hex[:5]


def step(story, n, bands, titre=None):
    ad = {b: {"lecture": f"Lecture {b} étape {n}", "questions": ["Q oral ?"], "activite": f"Activité {b}"} for b in bands}
    return {"id": f"mk-voyage-{story}-etape-{n:02d}", "version": "1.0.0", "rubrique": "grand_voyage", "ordre": n, "tranches_age": bands, "statut": "a_valider",
            "fr": {"titre": titre or f"{story.capitalize()} — Étape {n}", "sous_titre": "Sous-titre", "ouverture_jeddi": "[FICTION PÉDAGOGIQUE] Bonjour.",
                   "recit_source_paraphrase": "[PARAPHRASE PÉDAGOGIQUE, NON TRADUCTION] Récit.", "adaptions_par_age": ad,
                   "interactions": [{"id": f"i{n}", "consigne": "Observe les astres."}],
                   "questions": [{"id": f"mk-q-{story}{sfx}-{n}-1", "question": "Combien ?", "choix": ["Onze", "Sept", "Trois"], "bonne_reponse_index": 0, "explication": "Onze."},
                                 {"id": f"mk-q-{story}{sfx}-{n}-2", "question": "Où ?", "choix": ["Ici", "Là"], "bonne_reponse_index": 1, "explication": "Là."}],
                   "cloture_jeddi": "[FICTION PÉDAGOGIQUE] Au revoir.", "contexte_geographique": "Aucun lieu précisé."},
            "en": {}, "ar": {}, "nature": "melange", "source": {"type": "coran", "sourate": 12, "versets": "4-6"},
            "citations_canoniques": [{"sourate": 12, "verset": 4, "texte_arabe": "", "traduction_fr_exacte": "", "statut": "non_livre"}]}


LOT = {"elements": [step("adam", 1, ["6-8"]), step("yusuf", 2, ["3-5", "6-8"]), step("yusuf", 1, ["3-5", "6-8"])]}
ok(requests.post(B + "/admin/kids/voyage/import", json=LOT).status_code == 401, "import refusé sans compte")
bad = copy.deepcopy(LOT); bad["elements"][0]["fr"]["questions"][0]["bonne_reponse_index"] = 5
ok(requests.post(B + "/admin/kids/voyage/import", headers=A, json=bad).status_code == 400, "bonne réponse hors des choix : fichier refusé")
r = requests.post(B + "/admin/kids/voyage/import", headers=A, json=LOT).json()
ok(r["created"] == 3, "import : trois étapes")
ok(requests.post(B + "/admin/kids/voyage/import", headers=A, json=LOT).json()["unchanged"] == 3, "même fichier de nouveau : rien ne change")
cur.execute("select key, id from kid_voyage_steps where key in ('mk-voyage-adam-etape-01', 'mk-voyage-yusuf-etape-01', 'mk-voyage-yusuf-etape-02')"); ID = {k.replace("mk-voyage-", ""): str(i) for k, i in cur.fetchall()}
cur.execute("select kid_voyage_langs(%s)", (ID["yusuf-etape-01"],)); ok(cur.fetchone()[0] == ["fr"], "orthographe « adaptions_par_age » acceptée : étape complète en français")

ok(requests.get(B + "/kids/voyage", headers=K1).json()["stories"] == [], "non validé : invisible")
d = requests.get(f"{B}/admin/kids/review/voyage/{ID['yusuf-etape-01']}?lang=fr", headers=A).json()
c = d["content"]
ok(len(c["byAge"]) == 2 and c["questions"][0]["correct"] == 0 and c["citations"][0]["sourate"] == 12, "l'administrateur voit tout : lecture de chaque âge, réponses, citations")
for k, i in ID.items():
    d = requests.get(f"{B}/admin/kids/review/voyage/{i}?lang=fr", headers=A).json()
    ok(requests.post(f"{B}/admin/kids/review/voyage/{i}/approve", headers=A, json={"lang": "fr", "fingerprint": d["fingerprint"]}).status_code == 200, f"{k} validée")

st = requests.get(B + "/kids/voyage", headers=K1).json()["stories"]
ok([s["story"] for s in st] == ["yusuf", "adam"], "Youssouf avant Adam")
ys = st[0]
ok([x["n"] for x in ys["steps"]] == [1, 2] and ys["title"] == "Yusuf", "étapes de Youssouf dans l'ordre")
ok(len(requests.get(B + "/kids/voyage", headers=K2).json()["stories"]) == 1, "3-5 ans : seulement les étapes qui les concernent (pas Adam)")
sid = ys["steps"][0]["id"]
s = requests.get(f"{B}/kids/voyage/{sid}", headers=K1).json()
ok(s["reading"] == "Lecture 6-8 étape 1" and s["activity"] == "Activité 6-8" and s["talk"] == ["Q oral ?"], "lecture adaptée à SA tranche d'âge")
ok(requests.get(f"{B}/kids/voyage/{sid}", headers=K2).json()["reading"] == "Lecture 3-5 étape 1", "autre âge : autre lecture")
ok("correct" not in json.dumps(s) and "bonne_reponse" not in json.dumps(s) and s["questions"][0]["choices"][0] == {"i": 0, "text": "Onze"}, "les bonnes réponses ne partent pas avec l'étape")
ok(s["opening"].startswith("[FICTION PÉDAGOGIQUE]") and s["account"].startswith("[PARAPHRASE") and s["citations"][0]["arabic"] == "", "natures balisées gardées ; aucun texte coranique inventé")
q1, q2 = s["questions"][0]["id"], s["questions"][1]["id"]
a = requests.post(f"{B}/kids/voyage/{sid}/answer", headers=K1, json={"questionId": q1, "i": 1}).json()
ok(a["correct"] is False and a["correctIndex"] == 0 and a["explanation"] == "Onze.", "réponse corrigée par le serveur, avec explication")
ok(requests.get(B + "/kids/voyage").status_code == 401 and requests.get(B + "/kids/voyage", headers=H).status_code == 401, "visiteur et parent refusés sur la vue enfant")
ok(requests.post(f"{B}/kids/voyage/{ID['adam-etape-01']}/answer", headers=K2, json={"questionId": q1, "i": 0}).status_code == 404, "étape d'une autre tranche : refusé")

cur.execute("select coalesce((select points from kid_garden where profile_id=%s),0)", (p1["id"],)); before = cur.fetchone()[0]
ok(requests.post(f"{B}/kids/voyage/{sid}/arrive", headers=K1, json={"answers": [{"questionId": q1, "i": 0}]}).status_code == 400, "réponses manquantes : refusé")
r = requests.post(f"{B}/kids/voyage/{sid}/arrive", headers=K1, json={"answers": [{"questionId": q1, "i": 0}, {"questionId": q2, "i": 0}]}).json()
ok(r["score"] == 1 and r["total"] == 2, "arrivée : note recalculée par le serveur")
requests.post(f"{B}/kids/voyage/{sid}/arrive", headers=K1, json={"answers": [{"questionId": q1, "i": 0}, {"questionId": q2, "i": 1}]})
cur.execute("select points from kid_garden where profile_id=%s", (p1["id"],)); ok(cur.fetchone()[0] - before == 3, "jardin : 3 points, une seule fois par étape")
ys = requests.get(B + "/kids/voyage", headers=K1).json()["stories"][0]
ok(ys["steps"][0]["done"] is True and ys["steps"][1]["done"] is False, "liste : étape déjà arrivée")

mod = copy.deepcopy(LOT); mod["elements"][2]["fr"]["recit_source_paraphrase"] = "[PARAPHRASE PÉDAGOGIQUE, NON TRADUCTION] Autre."
ok(requests.post(B + "/admin/kids/voyage/import", headers=A, json=mod).json()["updated"] == 1, "récit modifié")
ok(requests.get(f"{B}/kids/voyage/{sid}", headers=K1).status_code == 404, "modifié : de nouveau caché jusqu'à nouvelle validation")
requests.delete(f"{B}/me/kids/profiles/{p1['id']}", headers=H)
cur.execute("select count(*) from kid_voyage_arrivals where profile_id=%s", (p1["id"],)); ok(cur.fetchone()[0] == 0, "profil supprimé : arrivées effacées")
f = "/tmp/lot0_dbh4/MEJLISS-KIDS-LOT0-VALIDATION-2026-11-30/contenus/grand-voyage-youssouf-etape-01.json"
if os.path.exists(f):
    r = requests.post(B + "/admin/kids/voyage/import", headers=A, json=json.load(open(f)))
    ok(r.status_code == 200, f"fichier réel du lot 0 importé ({r.text[:120]})")
    cur.execute("select kid_voyage_langs(id), bands from kid_voyage_steps where key='mk-voyage-yusuf-etape-01'"); l = cur.fetchone()
    ok(l[0] == ["fr"] and len(l[1]) == 4, "lot 0 : complet en français seulement (anglais et arabe à livrer), quatre tranches d'âge")
print("OK : Grand Voyage")
