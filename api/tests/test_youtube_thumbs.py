"""Images manquantes : les migrations remplacent les miniatures YouTube qui expirent, sans toucher aux contenus Kids relus.
Prérequis : API (3055, migrations appliquées) et PG de test (5544)."""
import os, sys, uuid, psycopg2

db = psycopg2.connect(host="127.0.0.1", port=5544, dbname="majlis", user="majlis", password="pw"); db.autocommit = True; cur = db.cursor()
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sql = [open(os.path.join(root, p), encoding="utf-8").read() for p in ("migrations/151_youtube_thumbs.sql", "src/modules/shorts/migrations/006_youtube_thumbs.sql")]


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c:
        sys.exit(1)


BASE = "https://i.ytimg.com/vi/Yay_J9AhGWE/"
BAD, GOOD = BASE + "hq720_custom_2.jpg?sqp=abc&rs=def", BASE + "hq720.jpg"
OTHER = BASE + "hq720.jpg?sqp=abc&rs=def"

src = str(uuid.uuid4())
cur.execute("insert into watch_sources(id, platform, url) values (%s, 'youtube', %s)", (src, "https://www.youtube.com/@t" + src[:8]))
for vid, thumb in (("a", BAD), ("b", OTHER)):
    cur.execute("insert into watch_items(source_id, platform, video_id, thumb) values (%s, 'youtube', %s, %s)", (src, vid, thumb))
# Deux vidéos avec la même adresse périmée : une ordinaire, une soumise à la validation Kids.
import requests
B = "http://127.0.0.1:3055"
email = f"thumbs-{uuid.uuid4().hex[:6]}@test.local"
requests.post(B + "/auth/register", json={"email": email, "password": "Passw0rd-test", "name": "Orga"})
cur.execute("update users set role='organizer' where email=%s", (email,))
h = {"authorization": "Bearer " + requests.post(B + "/auth/login", json={"email": email, "password": "Passw0rd-test"}).json()["token"]}
talks = []
for _ in range(2):
    tag = uuid.uuid4().hex[:8]
    talks.append(requests.post(B + "/talks", headers=h, json={"title": f"Image {tag}", "language": "fr", "translateTo": [], "videoUrl": "https://youtu.be/" + (tag + "abcdefg")[:11], "rightsConfirmed": True}).json()["id"])
cur.execute("update talks set external_thumb=%s where id = any(%s::uuid[])", (BAD, talks))
cur.execute("insert into kid_reviews(kind, item_id, status) values ('talk', %s, 'approved') on conflict (kind, item_id, lang) do update set status='approved'", (talks[1],))
for s in sql:
    cur.execute(s)
    cur.execute(s)  # rejouable sans effet supplémentaire
cur.execute("select video_id, thumb from watch_items where source_id = %s order by video_id", (src,))
ok(cur.fetchall() == [("a", GOOD), ("b", OTHER)], "veille : miniature personnalisée réparée, les autres inchangées")
cur.execute("select external_thumb from talks where id=%s", (talks[0],))
ok(cur.fetchone()[0] == GOOD, "vidéo ordinaire : miniature réparée")
cur.execute("select t.external_thumb, r.status from talks t join kid_reviews r on r.item_id=t.id and r.kind='talk' where t.id=%s", (talks[1],))
ok(cur.fetchone() == (BAD, "approved"), "vidéo Kids relue : ni modifiée ni repassée en attente")
cur.execute("delete from watch_sources where id = %s", (src,))
