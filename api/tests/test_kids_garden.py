"""Mejliss Kids, étape 5 : moteur de croissance du Jardin de la foi (migration 144).
Points (activité nouvelle seulement), plafond de 10 par jour, stades, baisse par inactivité (3 jours, -2 par jour,
un stade au plus par semaine, jamais sous la pousse), histoires finies, vue enfant / parent, droits.
Prérequis : API (3055), PG de test (5544), admin admin@test.local."""
import sys, uuid, json, requests, psycopg2
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from kids_approve import approve_all

B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True
cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m, flush=True)
    if not c:
        sys.exit(1)


def login(e, p="Passw0rd-test"):
    return {"authorization": "Bearer " + requests.post(B + "/auth/login", json={"email": e, "password": p}).json()["token"]}


def parent():
    e = f"kg-{uuid.uuid4().hex[:8]}@test.local"
    requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
    cur.execute("update users set role='admin' where email=%s returning id", (e,))
    uid = cur.fetchone()[0]
    h = login(e)
    requests.put(B + "/me/kids/pin", headers=h, json={"code": "1234"})
    return h, uid


def kid(h, name, band="6-8"):
    p = requests.post(B + "/me/kids/profiles", headers=h, json={"name": name, "avatar": "lion", "band": band}).json()
    return p["id"], {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{p['id']}/enter", headers=h).json()["token"]}


def pts(pid):
    cur.execute("select points, day_points from kid_garden where profile_id=%s", (pid,))
    return cur.fetchone()


def award(pid, key, n):
    cur.execute("select kid_garden_award(%s, %s, %s)", (pid, key, n)); return cur.fetchone()[0]


requests.put(B + "/admin/settings", headers=login("admin@test.local", "AdminPassw0rd-test"), json={"values": {"kids_enabled": None}})
H, UID = parent()
P1, K1 = kid(H, "Yacine")
P2, K2 = kid(H, "Lina", "9-12")
cur.execute("select id from users where email='admin@test.local'"); AID = cur.fetchone()[0]

# ------------------------------------------------------------------ Vue enfant
g = requests.get(B + "/kids/garden", headers=K1).json()
ok(g["stage"] == 1 and g["thirsty"] is False and g["full"] is False and g["style"] == "enfantin", f"nouvelle plante : petite pousse, style enfantin ({g})")
ok("points" not in json.dumps(g), "aucun chiffre de points envoyé à l'enfant")
ok([x["name"] for x in g["family"]] == ["Yacine", "Lina"] and g["family"][0]["me"] is True, "jardin de la famille : les deux enfants")
ok(requests.get(B + "/kids/garden", headers=K2).json()["style"] == "realiste", "9-12 ans : style réaliste")
ok(requests.get(B + "/kids/garden", headers=H).status_code == 401 and requests.get(B + "/kids/garden").status_code == 401, "parent et visiteur refusés sur la vue enfant")

# ------------------------------------------------------------------ Activités comptées par la base
cur.execute("""insert into talks(title,description,speaker,source,video_ref,organizer_id,publication,video_status,access,duration_seconds,kids_bands,language,quiz_enabled)
               values ('Jardin test','d','x','youtube',%s,%s,'published','ready','free',600,'{6-8}','fr',true) returning id""", ("v" + uuid.uuid4().hex[:10], AID))
T = str(cur.fetchone()[0])
for i in range(3):
    cur.execute("insert into quiz_questions(talk_id,lang,question,options,correct_index,explanation,evidence_ms,origin,status) values (%s,'fr',%s,'[\"A\",\"B\",\"C\"]',1,'e',%s,'manual','approved')", (T, f"Q{i} ?", i))
approve_all(cur)
ok(requests.put(f"{B}/kids/progress/{T}", headers=K1, json={"positionMs": 300000, "durationMs": 600000}).status_code == 200 and pts(P1)[0] == 0, "vidéo commencée : rien")
requests.put(f"{B}/kids/progress/{T}", headers=K1, json={"positionMs": 599000, "durationMs": 600000})
ok(pts(P1)[0] == 2, "vidéo regardée jusqu'au bout : +2")
requests.put(f"{B}/kids/progress/{T}", headers=K1, json={"positionMs": 599500, "durationMs": 600000})
cur.execute("update kid_progress set completed=false where profile_id=%s", (P1,)); cur.execute("update kid_progress set completed=true where profile_id=%s", (P1,))
ok(pts(P1)[0] == 2, "revoir la même vidéo : rien")
qs = requests.get(f"{B}/kids/talks/{T}/quiz", headers=K1).json()["questions"]
for _ in range(2):
    requests.post(f"{B}/kids/talks/{T}/quiz/submit", headers=K1, json={"answers": [{"questionId": q["id"], "index": 0} for q in qs]})
ok(pts(P1)[0] == 4, "quiz terminé (même raté) : +2, une seule fois")
a = requests.post(f"{B}/me/kids/profiles/{P1}/actions", headers=H, json={"title": "Aider à mettre la table"}).json()
requests.post(f"{B}/kids/actions/{a['id']}/claim", headers=K1)
ok(pts(P1)[0] == 4, "action annoncée par l'enfant : rien tant que le parent ne valide pas")
ok(requests.post(f"{B}/me/kids/profiles/{P1}/actions/{a['id']}/validate", headers=H).status_code == 200 and pts(P1)[0] == 7, "action validée par le parent : +3")

# ------------------------------------------------------------------ Plafond du jour
ok(award(P1, "test:a", 3) == 3 and pts(P1) == (10, 10), "10 points dans la journée")
ok(award(P1, "test:b", 2) == 0 and pts(P1)[0] == 10, "plafond atteint : rien de plus, l'excédent est perdu")
ok(award(P1, "test:b", 2) == 0, "la même activité n'est pas recomptée le lendemain")
g = requests.get(B + "/kids/garden", headers=K1).json()
ok(g["stage"] == 2 and g["full"] is True, "10 points : jeune plant, « a assez bu aujourd'hui »")

# ------------------------------------------------------------------ Jour suivant, stades
cur.execute("update kid_garden set day = day - 1 where profile_id=%s", (P1,))
ok(award(P1, "test:c", 3) == 3 and pts(P1) == (13, 3), "nouveau jour : le compteur repart")
cur.execute("update kid_garden set points = 149 where profile_id=%s", (P1,))
award(P1, "test:d", 2)
ok(requests.get(B + "/kids/garden", headers=K1).json()["stage"] == 6, "150 points : arbre en fleurs")
award(P1, "test:e", 2)
cur.execute("select points from kid_garden where profile_id=%s", (P1,)); ok(cur.fetchone()[0] == 153, "après le stade 6 les points continuent d'être comptés")

# ------------------------------------------------------------------ Baisse par inactivité
def set_state(pid, points, inactive_days, week_floor=0):
    cur.execute("""update kid_garden set points=%s, last_active = kid_today() - %s, settled_on = kid_today() - %s,
                   week_start = date_trunc('week', kid_today())::date, week_floor=%s where profile_id=%s""", (points, inactive_days, inactive_days, week_floor, pid))

set_state(P2, 40, 3)
g = requests.get(B + "/kids/garden", headers=K2).json()
cur.execute("select points from kid_garden where profile_id=%s", (P2,)); p = cur.fetchone()[0]
ok(p == 40 and g["thirsty"] is False, f"3 jours sans activité : rien ne baisse ({p})")
requests.get(B + "/kids/garden", headers=K2)
cur.execute("select points from kid_garden where profile_id=%s", (P2,)); ok(cur.fetchone()[0] == 40, "relire le même jour ne recompte pas la baisse")
set_state(P2, 40, 5)
g = requests.get(B + "/kids/garden", headers=K2).json()
cur.execute("select points from kid_garden where profile_id=%s", (P2,)); p = cur.fetchone()[0]
ok(p == 36 and g["thirsty"] is True and g["stage"] == 3, f"5 jours : -2 par jour après le 3e (40 → {p}), la plante a soif")
set_state(P2, 12, 30)
requests.get(B + "/kids/garden", headers=K2)
cur.execute("select points from kid_garden where profile_id=%s", (P2,)); ok(cur.fetchone()[0] == 0, "jamais sous la petite pousse (0)")
# Un stade au plus par semaine : dans la semaine, le plancher est le début du stade précédent.
cur.execute("""update kid_garden set points=100, last_active = kid_today() - 20, settled_on = kid_today() - 20,
               week_start = date_trunc('week', kid_today() - 20)::date, week_floor = 60 where profile_id=%s""", (P2,))
requests.get(B + "/kids/garden", headers=K2)
cur.execute("select points from kid_garden where profile_id=%s", (P2,)); p = cur.fetchone()[0]
ok(30 <= p < 100, f"20 jours sans activité depuis 100 points : baisse limitée semaine après semaine ({p})")
cur.execute("""update kid_garden set points=100, last_active = kid_today() - 10, settled_on = kid_today() - 1,
               week_start = date_trunc('week', kid_today())::date, week_floor = 60 where profile_id=%s""", (P2,))
for _ in range(1):
    requests.get(B + "/kids/garden", headers=K2)
cur.execute("update kid_garden set points=62, settled_on = kid_today() - 1 where profile_id=%s", (P2,))
requests.get(B + "/kids/garden", headers=K2)
cur.execute("select points from kid_garden where profile_id=%s", (P2,)); ok(cur.fetchone()[0] == 60, "dans la semaine, pas plus bas que le début du stade précédent")
set_state(P2, 36, 9)
ok(requests.get(B + "/kids/garden", headers=K2).json()["thirsty"] is True, "9 jours sans activité : elle a soif")
cur.execute("select points from kid_garden where profile_id=%s", (P2,)); low = cur.fetchone()[0]
award(P2, "test:retour", 2)
g = requests.get(B + "/kids/garden", headers=K2).json()
ok(g["thirsty"] is False and pts(P2)[0] == low + 2, f"l'enfant revient : elle n'a plus soif et remonte ({low} → {low + 2})")

# ------------------------------------------------------------------ Histoire du soir finie
cur.execute("insert into audyn_items(title,narrator,audience,access,status) values ('Histoire jardin','x','kids','free','published') returning id"); S = str(cur.fetchone()[0])
CH = []
for n in range(2):
    cur.execute("insert into audyn_chapters(item_id,position,title,audio_key,content_type,size,duration_seconds) values (%s,%s,'P','k','audio/mpeg',1,600) returning id", (S, n + 1))
    CH.append(str(cur.fetchone()[0]))
approve_all(cur)
cur.execute("update kid_garden set day_points = 0 where profile_id=%s", (P1,))
F = f"{B}/kids/stories/{S}/finished"
ok(requests.post(F, headers=K1).status_code == 409, "histoire jamais écoutée : refusé")
requests.put(f"{B}/kids/stories/{S}/resume", headers=K1, json={"cid": CH[0], "pos": 599})
ok(requests.post(F, headers=K1).status_code == 409, "premier chapitre seulement : refusé")
requests.put(f"{B}/kids/stories/{S}/resume", headers=K1, json={"cid": CH[1], "pos": 300})
ok(requests.post(F, headers=K1).status_code == 409, "dernier chapitre à moitié : refusé")
before = pts(P1)[0]
requests.put(f"{B}/kids/stories/{S}/resume", headers=K1, json={"cid": CH[1], "pos": 590})
r = requests.post(F, headers=K1)
ok(r.status_code == 200 and r.json()["points"] is True and pts(P1)[0] == before + 2, "histoire finie : +2")
ok(requests.post(F, headers=K1).json()["points"] is False and pts(P1)[0] == before + 2, "réécouter la même histoire : rien")

# ------------------------------------------------------------------ Vue du parent et rapport
pg = requests.get(B + "/me/kids/garden", headers=H).json()["profiles"]
ok([x["name"] for x in pg] == ["Yacine", "Lina"] and pg[0]["stage"] == 6 and "points" not in json.dumps(pg), "parent : stade de chaque enfant, sans chiffre")
ok(any(w["kind"] == "story" for w in pg[0]["week"]), "parent : ce qui a fait grandir la plante cette semaine")
rep = requests.get(B + "/me/kids/report", headers=H).json()["profiles"]
ok(rep[0]["gardenStage"] == 6 and rep[1]["gardenStage"] == pg[1]["stage"], f"rapport : stade de la plante ({rep[0].get('gardenStage')}, {rep[1].get('gardenStage')})")
H2, _ = parent()
ok(requests.get(B + "/me/kids/garden", headers=H2).json()["profiles"] == [], "un autre parent ne voit rien")
ok(requests.get(B + "/me/kids/garden", headers=K1).status_code in (401, 403), "enfant refusé sur la vue parent")

# ------------------------------------------------------------------ Suppression du profil
requests.delete(f"{B}/me/kids/profiles/{P2}", headers=H)
cur.execute("select count(*) from kid_garden where profile_id=%s", (P2,)); ok(cur.fetchone()[0] == 0, "profil supprimé : sa plante aussi")
print("\nTous les contrôles du Jardin sont passés.")
