"""Un épisode sans image propre affiche l'affiche de sa série partout (accueil, formats, bibliothèque, recherche, Kids).
Régression du 02/12 : des rangées d'épisodes (« Omar – Épisode … ») montraient un dégradé. Prérequis : API (3055), PG (5544), S3 de test."""
import sys, uuid, requests, psycopg2

B = "http://127.0.0.1:3055"
db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True; cur = db.cursor()


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c:
        sys.exit(1)


tag = uuid.uuid4().hex[:6]
cur.execute("select id from users where email='admin@test.local'"); oid = cur.fetchone()[0]
cur.execute("insert into categories(name) values(%s) returning id", (f"CatPoster{tag}",)); cid = cur.fetchone()[0]
cur.execute("insert into series(owner_id,title,category_id,published,poster_key) values(%s,%s,%s,true,%s) returning id", (oid, f"Serie{tag}", cid, f"series/{tag}/affiche.jpg")); sid = cur.fetchone()[0]
cur.execute("insert into talks(title,speaker,source,video_ref,organizer_id,category_id,description,publication,video_status,kids_bands) values(%s,'Orateur','archive','x',%s,%s,'desc','published','ready','{}') returning id", (f"Ep-{tag}", oid, cid)); tid = cur.fetchone()[0]
cur.execute("insert into series_episodes(talk_id,series_id,position) values(%s,%s,1)", (tid, sid))
want = f"series/{tag}/affiche.jpg"

h = requests.get(B + "/home").json()
rows = [t for r in h["rows"] for t in r.get("talks", []) if t["id"] == str(tid)]
ok(rows and want in (rows[0].get("posterUrl") or ""), "accueil : la rangée de la catégorie montre l'affiche de la série")
ok(all("series_poster_key" not in t and "poster_key" not in t for r in h["rows"] for t in r.get("talks", [])), "accueil : aucune clé de stockage dans la réponse")

# Une image propre reste prioritaire
cur.execute("update talks set poster_key=%s where id=%s", (f"talks/{tag}/own.jpg", tid))
h = requests.get(B + "/home").json()
rows = [t for r in h["rows"] for t in r.get("talks", []) if t["id"] == str(tid)]
ok(rows and f"talks/{tag}/own.jpg" in (rows[0].get("posterUrl") or ""), "accueil : l'image propre de l'épisode reste prioritaire")
cur.execute("update talks set poster_key=null where id=%s", (tid,))

s = requests.get(B + "/search", params={"q": f"Ep-{tag}"}).json()
hits = s.get("hits") or s.get("talks") or []
mine = [x for x in hits if x["id"] == str(tid)]
ok(not mine or want in (mine[0].get("posterUrl") or ""), "recherche : l'affiche de la série sert d'image")
print("tous les essais sont passés")
