"""Mejliss Kids, étape 8 : défis du mois (migration 146). Import au format ChatGPT, verrou par langue, mois, « j'ai relevé le défi »
→ petite action en attente chez le parent → validation → 3 points au Jardin ; une fois par défi et par mois ; droits.
Prérequis : API (3055), PG de test (5544), admin admin@test.local."""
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
e = f"ch-{uuid.uuid4().hex[:8]}@test.local"
requests.post(B + "/auth/register", json={"email": e, "password": "Passw0rd-test", "name": "Parent"})
cur.execute("update users set role='admin' where email=%s", (e,))
H = login(e)
requests.put(B + "/me/kids/pin", headers=H, json={"code": "1234"})
p1 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Yacine", "avatar": "lion", "band": "6-8"}).json()
p2 = requests.post(B + "/me/kids/profiles", headers=H, json={"name": "Lina", "avatar": "lion", "band": "9-12"}).json()
tk = lambda p: {"authorization": "Bearer " + requests.post(f"{B}/me/kids/profiles/{p['id']}/enter", headers=H).json()["token"]}
K1, K2 = tk(p1), tk(p2)
sfx = uuid.uuid4().hex[:6]
cur.execute("select extract(month from kid_today())::int"); MOIS = cur.fetchone()[0]
AUTRE = MOIS % 12 + 1


def defi(n, band="6-8", mois=None):
    d = {"id": f"mk-defi-test-{sfx}-{n}", "version": "1.0.0", "ordre": n, "rubrique": "defis_du_mois", "tranches_age": [band],
         "fr": {"titre": f"Le merci sincère {n}", "consigne": "Choisis une personne à remercier.", "etapes": ["Pense à une aide reçue.", "Dis merci."], "accompagnement": "Sans pression.", "calendrier": "Échantillon"},
         "en": {}, "ar": {}, "nature": "activite_pedagogique_originale", "source": {"categorie": "prototype_interne", "reference": "test", "statut_verification": "a_valider"}}
    if mois: d["mois"] = mois
    return d


LOT = {"id": "mk-lot-test", "version": "1.0.0", "statut": "a_valider",
       "elements": [defi(1), defi(2, mois=MOIS), defi(3, mois=AUTRE), defi(4, band="9-12")]}

ok(requests.post(B + "/admin/kids/challenges/import", json=LOT).status_code == 401, "import refusé sans compte")
bad = copy.deepcopy(LOT); bad["elements"][0]["fr"]["etapes"] = []
ok(requests.post(B + "/admin/kids/challenges/import", headers=A, json=bad).status_code == 400, "défi sans étape : fichier refusé")
r = requests.post(B + "/admin/kids/challenges/import", headers=A, json=LOT).json()
ok(r["created"] == 4, f"import : quatre défis ({r['created']})")
ok(requests.post(B + "/admin/kids/challenges/import", headers=A, json=LOT).json()["unchanged"] == 4, "même fichier de nouveau : rien ne change")
cur.execute("select key, id from kid_challenges where key like %s", (f"mk-defi-test-{sfx}-%",)); ID = {k.rsplit("-", 1)[1]: str(i) for k, i in cur.fetchall()}

ok(requests.get(B + "/kids/challenges", headers=K1).json()["items"] == [], "défis non validés : invisibles de l'enfant")
lst = requests.get(B + "/admin/kids/review?state=pending&kind=challenge", headers=A).json()
ok(sum(1 for i in lst["items"] if i["lang"] == "fr") >= 4 and all(i["lang"] == "fr" for i in lst["items"] if i["id"] in ID.values()), "validation : une ligne français par défi (en/ar vides : aucune ligne)")
for n, i in ID.items():
    d = requests.get(f"{B}/admin/kids/review/challenge/{i}?lang=fr", headers=A).json()
    ok(d["content"]["steps"] == ["Pense à une aide reçue.", "Dis merci."] and d["content"]["source"]["reference"] == "test", f"défi {n} : l'administrateur voit étapes et source") if n == "1" else None
    ok(requests.post(f"{B}/admin/kids/review/challenge/{i}/approve", headers=A, json={"lang": "fr", "fingerprint": d["fingerprint"]}).status_code == 200, f"défi {n} validé")

it = requests.get(B + "/kids/challenges", headers=K1).json()["items"]
ids = {x["id"] for x in it}
ok(ID["1"] in ids and ID["2"] in ids and ID["3"] not in ids and ID["4"] not in ids, "6-8 ans : défi de tous les mois + défi de ce mois ; pas celui d'un autre mois ni d'une autre tranche")
x = next(y for y in it if y["id"] == ID["1"])
ok(x["state"] == "todo" and x["steps"] == ["Pense à une aide reçue.", "Dis merci."] and x["monthly"] is False and x["adultHelp"] == "Sans pression.", "contenu envoyé à l'enfant")
ok({y["id"] for y in requests.get(B + "/kids/challenges", headers=K2).json()["items"]} == {ID["4"]}, "9-12 ans : seulement son défi")
ok(requests.post(f"{B}/kids/challenges/{ID['4']}/claim", headers=K1, json={}).status_code == 404, "relever le défi d'une autre tranche : refusé")
ok(requests.post(f"{B}/kids/challenges/{ID['3']}/claim", headers=K1, json={}).status_code == 404, "relever le défi d'un autre mois : refusé")
ok(requests.get(B + "/kids/challenges").status_code == 401 and requests.get(B + "/kids/challenges", headers=H).status_code == 401, "visiteur et parent refusés sur la vue enfant")

# ------------------------------------------------------------------ Relever le défi → action chez le parent → validation → Jardin
cur.execute("select coalesce((select points from kid_garden where profile_id=%s),0)", (p1["id"],)); before = cur.fetchone()[0]
ok(requests.post(f"{B}/kids/challenges/{ID['1']}/claim", headers=K1, json={}).status_code == 200, "« j'ai relevé le défi »")
ok(requests.post(f"{B}/kids/challenges/{ID['1']}/claim", headers=K1, json={}).status_code == 409, "une seule fois par défi et par mois")
ok(next(y for y in requests.get(B + "/kids/challenges", headers=K1).json()["items"] if y["id"] == ID["1"])["state"] == "claimed", "état : en attente du parent")
acts = requests.get(f"{B}/me/kids/profiles/{p1['id']}/actions", headers=H).json()
a = [y for y in acts["actions"] if y["status"] == "claimed" and y["title"] == "Le merci sincère 1"]
ok(len(a) == 1, "chez le parent : une petite action en attente au nom du défi")
cur.execute("select coalesce((select points from kid_garden where profile_id=%s),0)", (p1["id"],)); ok(cur.fetchone()[0] == before, "pas de point tant que le parent n'a pas validé")
pend = requests.get(B + "/me/kids", headers=H).json()
ok(requests.post(f"{B}/me/kids/profiles/{p1['id']}/actions/{a[0]['id']}/validate", headers=H).status_code == 200, "le parent valide")
cur.execute("select points from kid_garden where profile_id=%s", (p1["id"],)); ok(cur.fetchone()[0] - before == 3, "jardin : +3 points")
ok(next(y for y in requests.get(B + "/kids/challenges", headers=K1).json()["items"] if y["id"] == ID["1"])["state"] == "validated", "état : défi relevé")
ok(requests.post(f"{B}/kids/challenges/{ID['1']}/claim", headers=K1, json={}).status_code == 409, "validé : on ne le refait pas ce mois-ci")
# Le parent supprime l'action : le défi redevient à faire.
requests.delete(f"{B}/me/kids/profiles/{p1['id']}/actions/{a[0]['id']}", headers=H)
ok(next(y for y in requests.get(B + "/kids/challenges", headers=K1).json()["items"] if y["id"] == ID["1"])["state"] == "todo", "action supprimée par le parent : le défi redevient à faire")

# ------------------------------------------------------------------ Modification = à revalider ; langues
mod = copy.deepcopy(LOT); mod["elements"][0]["fr"]["consigne"] = "Autre consigne."
ok(requests.post(B + "/admin/kids/challenges/import", headers=A, json=mod).json()["updated"] == 1, "défi modifié")
ok(ID["1"] not in {y["id"] for y in requests.get(B + "/kids/challenges", headers=K1).json()["items"]}, "modifié : de nouveau caché")
en = copy.deepcopy(mod); en["elements"][1]["en"] = {"titre": "Sincere thanks", "consigne": "Pick someone.", "etapes": ["Think.", "Say thanks."]}
requests.post(B + "/admin/kids/challenges/import", headers=A, json=en)
lst = requests.get(B + "/admin/kids/review?state=pending&kind=challenge", headers=A).json()
ok({i["lang"] for i in lst["items"] if i["id"] == ID["2"]} == {"en"} or {i["lang"] for i in lst["items"] if i["id"] == ID["2"]} == {"fr", "en"}, "anglais complet : une ligne à valider")
d = requests.get(f"{B}/admin/kids/review/challenge/{ID['2']}?lang=en", headers=A).json()
requests.post(f"{B}/admin/kids/review/challenge/{ID['2']}/approve", headers=A, json={"lang": "en", "fingerprint": d["fingerprint"]})
y = next(y for y in requests.get(B + "/kids/challenges?lang=en", headers=K1).json()["items"] if y["id"] == ID["2"])
ok(y["lang"] == "en" and y["title"] == "Sincere thanks" and y["fallback"] is False, "anglais validé : servi en anglais")
requests.post(f"{B}/admin/kids/review/challenge/{ID['2']}/hide", headers=A, json={"lang": "en"})
requests.delete(f"{B}/me/kids/profiles/{p1['id']}", headers=H)
print("OK : défis du mois")
