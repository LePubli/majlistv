"""Mejliss Kids, étape 9 : jeux en famille (migration 147). Import du vrai format ChatGPT (cartes de formes différentes), verrou par langue,
cartes envoyées à l'enfant de la bonne tranche, « On a joué ! » = 2 points une seule fois, droits. Prérequis : API (3055), PG (5544), admin."""
import sys, uuid, copy, json, requests, psycopg2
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
e = f"gm-{uuid.uuid4().hex[:8]}@test.local"
requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
cur.execute("update users set role='admin' where email=%s", (e,))
H = login(e)
requests.put(B + "/me/kids/pin", headers=H, json={"code": "1234"})
p1 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Yacine", "avatar": "lion", "band": "6-8"}).json()
p2 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Lina", "avatar": "lion", "band": "13-15"}).json()
tk = lambda p: {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{p['id']}/enter", headers=H).json()["token"]}
K1, K2 = tk(p1), tk(p2)
sfx = uuid.uuid4().hex[:6]


def cards(n, extra=None):
    out = []
    for i in range(1, n + 1):
        c = {"id": f"mk-carte-test-{sfx}-{extra or 'v'}-{i}", "ordre": i, "fr": {"affirmation": f"Affirmation {i}", "reponse": "vrai", "explication": f"Parce que {i}."},
             "en": {}, "ar": {}, "nature": "fiction_jeu", "source": {"categorie": "prototype_interne", "reference": "test", "statut_verification": "a_valider"}}
        out.append(c)
    return out


def game(n, band, extra=None):
    return {"id": f"mk-jeu-test-{sfx}-{n}", "version": "1.0.0", "rubrique": "jeux_en_famille", "ordre": n, "tranches_age": [band],
            "fr": {"titre": f"Vrai ou faux {n}", "nombre_joueurs": "2 à 8", "duree_indicative": "10 min", "materiel": ["Cartes"], "regles_completes": ["Lis la carte.", "Dis vrai ou faux."], "cartes": cards(3, str(n))},
            "en": {}, "ar": {}, "nature": "jeu_en_famille", "source": {"categorie": "test"}}


LOT = {"id": "mk-lot-jeux-test", "version": "1.0.0", "statut": "a_valider", "elements": [game(1, "6-8"), game(2, "13-15")]}
ok(requests.post(B + "/admin/kids/games/import", json=LOT).status_code == 401, "import refusé sans compte")
bad = copy.deepcopy(LOT); bad["elements"][0]["fr"]["cartes"] = []
ok(requests.post(B + "/admin/kids/games/import", headers=A, json=bad).status_code == 400, "jeu sans carte : fichier refusé")
r = requests.post(B + "/admin/kids/games/import", headers=A, json=LOT).json()
ok(r["created"] == 2 and r["items"][0]["cards"] == 3, f"import : deux jeux, trois cartes chacun ({r['created']})")
ok(requests.post(B + "/admin/kids/games/import", headers=A, json=LOT).json()["unchanged"] == 2, "même fichier de nouveau : rien ne change")
cur.execute("select key, id from kid_games where key like %s", (f"mk-jeu-test-{sfx}-%",)); ID = {k.rsplit("-", 1)[1]: str(i) for k, i in cur.fetchall()}

ok(requests.get(B + "/kids/games", headers=K1).json()["items"] == [], "jeu non validé : invisible")
ok(requests.get(B + "/kids/games", headers=K1).json().get("art") in ("enfantin", "realiste"), "le serveur indique le style d'illustration de l'âge")
d = requests.get(f"{B}/admin/kids/review/game/{ID['1']}?lang=fr", headers=A).json()
ok(len(d["content"]["cards"]) == 3 and d["content"]["cards"][0]["fields"]["reponse"] == "vrai" and d["content"]["cards"][0]["source"]["reference"] == "test", "l'administrateur voit règles, cartes, réponses et sources")
for n, i in ID.items():
    d = requests.get(f"{B}/admin/kids/review/game/{i}?lang=fr", headers=A).json()
    ok(requests.post(f"{B}/admin/kids/review/game/{i}/approve", headers=A, json={"lang": "fr", "fingerprint": d["fingerprint"]}).status_code == 200, f"jeu {n} validé")
it = requests.get(B + "/kids/games", headers=K1).json()["items"]
ok(len(it) == 1 and it[0]["id"] == ID["1"] and it[0]["cards"] == 3 and it[0]["rules"][0] == "Lis la carte." and it[0]["played"] is False, "6-8 ans : son jeu seulement")
ok([x["id"] for x in requests.get(B + "/kids/games", headers=K2).json()["items"]] == [ID["2"]], "13-15 ans : son jeu seulement")
g = requests.get(f"{B}/kids/games/{ID['1']}", headers=K1).json()
ok(len(g["cards"]) == 3 and g["cards"][0]["fields"]["affirmation"] == "Affirmation 1" and g["players"] == "2 à 8", "jeu et cartes envoyés dans l'ordre")
ok(requests.get(f"{B}/kids/games/{ID['1']}", headers=K2).status_code == 404 and requests.post(f"{B}/kids/games/{ID['1']}/played", headers=K2, json={}).status_code == 404, "autre tranche : refusé")
ok(requests.get(B + "/kids/games").status_code == 401 and requests.get(B + "/kids/games", headers=H).status_code == 401, "visiteur et parent refusés sur la vue enfant")

cur.execute("select coalesce((select points from kid_garden where profile_id=%s),0)", (p1["id"],)); before = cur.fetchone()[0]
ok(requests.post(f"{B}/kids/games/{ID['1']}/played", headers=K1, json={}).status_code == 200, "« On a joué ! »")
requests.post(f"{B}/kids/games/{ID['1']}/played", headers=K1, json={})
cur.execute("select points from kid_garden where profile_id=%s", (p1["id"],)); ok(cur.fetchone()[0] - before == 2, "jardin : 2 points, une seule fois par jeu")
ok(requests.get(B + "/kids/games", headers=K1).json()["items"][0]["played"] is True, "liste : jeu déjà joué")

# Une carte modifiée remet le jeu à valider ; une langue n'est proposée que si TOUTES les cartes y sont remplies.
mod = copy.deepcopy(LOT); mod["elements"][0]["fr"]["cartes"][0]["fr"]["explication"] = "Autre."
ok(requests.post(B + "/admin/kids/games/import", headers=A, json=mod).json()["updated"] == 1, "carte modifiée")
ok(requests.get(B + "/kids/games", headers=K1).json()["items"] == [], "modifié : de nouveau caché")
en = copy.deepcopy(mod); en["elements"][0]["en"] = {"titre": "True or false 1", "regles_completes": ["Read.", "Say."]}
for c in en["elements"][0]["fr"]["cartes"][:2]: c["en"] = {"affirmation": "Statement", "reponse": "true", "explication": "Because."}
requests.post(B + "/admin/kids/games/import", headers=A, json=en)
cur.execute("select kid_game_langs(%s)", (ID["1"],)); ok(cur.fetchone()[0] == ["fr"], "anglais incomplet (2 cartes sur 3) : langue non proposée")
en["elements"][0]["fr"]["cartes"][2]["en"] = {"affirmation": "Statement", "reponse": "true", "explication": "Because."}
requests.post(B + "/admin/kids/games/import", headers=A, json=en)
cur.execute("select kid_game_langs(%s)", (ID["1"],)); ok(cur.fetchone()[0] == ["en", "fr"], "anglais complet : langue proposée")
for l in ("fr", "en"):
    d = requests.get(f"{B}/admin/kids/review/game/{ID['1']}?lang={l}", headers=A).json()
    requests.post(f"{B}/admin/kids/review/game/{ID['1']}/approve", headers=A, json={"lang": l, "fingerprint": d["fingerprint"]})
y = requests.get(B + "/kids/games?lang=en", headers=K1).json()["items"][0]
ok(y["lang"] == "en" and y["title"] == "True or false 1" and y["fallback"] is False, "anglais validé : servi en anglais")
requests.post(f"{B}/admin/kids/review/game/{ID['1']}/hide", headers=A, json={"lang": "en"})
requests.delete(f"{B}/me/kids/profiles/{p1['id']}", headers=H)
cur.execute("select count(*) from kid_game_plays where profile_id=%s", (p1["id"],)); ok(cur.fetchone()[0] == 0, "profil supprimé : parties effacées")
# Le vrai fichier du lot 0 (quatre formes de cartes différentes) s'importe tel quel.
import os
f = "/tmp/lot0_dbh4/MEJLISS-KIDS-LOT0-VALIDATION-2026-11-30/contenus/jeux-famille-lot0.json"
if os.path.exists(f):
    r = requests.post(B + "/admin/kids/games/import", headers=A, json=json.load(open(f)))
    ok(r.status_code == 200 and r.json()["created"] + r.json()["unchanged"] == 4, "fichier réel du lot 0 : quatre jeux importés")
print("OK : jeux en famille")
