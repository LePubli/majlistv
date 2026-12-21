"""Tests hors ligne du module external (aucun accès réseau) : python transcriber/tests/test_external.py"""
import json
import os
import sys
import types

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
import external  # noqa: E402

fails = 0


def ok(cond, msg):
    global fails
    print(("OK   " if cond else "FAIL ") + msg)
    if not cond:
        fails += 1


# --- WebVTT (Vimeo, YouTube) -------------------------------------------------------------------
vtt = """WEBVTT
Kind: captions
Language: fr

00:00:01.000 --> 00:00:03.500
Bonjour à tous,

00:00:03.500 --> 00:00:06.000 align:start position:0%
Bonjour à tous,
<c>bienvenue</c> dans cette conférence.

00:01:02.250 --> 00:01:05.000
Nous parlons de l'&amp;éthique.

1:00:00.000 --> 1:00:02.000
Fin.
"""
cues = external.parse_vtt(vtt)
ok(cues[0] == (1000, 3500, "Bonjour à tous,"), "VTT : premier passage")
ok(cues[1] == (3500, 6000, "bienvenue dans cette conférence."), "VTT : ligne répétée retirée, balises supprimées")
ok(cues[2][0] == 62250 and "l'&éthique" in cues[2][2], "VTT : horodatage minutes et entités HTML")
ok(cues[3][0] == 3600000, "VTT : heures")

# --- json3 (YouTube) ---------------------------------------------------------------------------
j3 = json.dumps({"events": [
    {"tStartMs": 0, "dDurationMs": 4000, "segs": [{"utf8": "Au nom de Dieu,"}]},
    {"tStartMs": 3000, "dDurationMs": 3000, "aAppend": 1, "segs": [{"utf8": "\n"}]},
    {"tStartMs": 3500, "dDurationMs": 5000, "segs": [{"utf8": "le Clément"}, {"utf8": " le Miséricordieux."}]},
    {"tStartMs": 9000},
]})
c = external.parse_json3(j3)
ok(c == [(0, 3500, "Au nom de Dieu,"), (3500, 8500, "le Clément le Miséricordieux.")], f"json3 : événements vides ignorés, chevauchements corrigés {c}")
merged = external.merge_cues([(0, 1000, "bonjour"), (1000, 2000, "à tous"), (2000, 3000, "aujourd'hui."), (3000, 4000, "Nous")])
ok(merged == [(0, 3000, "bonjour à tous aujourd'hui."), (3000, 4000, "Nous")], "sous-titres automatiques regroupés en phrases")

# --- Choix des sous-titres ---------------------------------------------------------------------
info = {
    "subtitles": {"en": [{"ext": "vtt", "url": "u-en"}], "fr-FR": [{"ext": "srv1", "url": "x"}, {"ext": "json3", "url": "u-fr"}], "live_chat": [{"ext": "json", "url": "c"}]},
    "automatic_captions": {"ar": [{"ext": "json3", "url": "a-ar"}], "ar-orig": [{"ext": "json3", "url": "a-ar-orig"}], "fr": [{"ext": "vtt", "url": "a-fr"}]},
}
ok(external.pick_subtitles(info, "fr", True)[0:2] == ("subtitles", "fr-FR") and external.pick_subtitles(info, "fr", True)[2]["url"] == "u-fr", "sous-titres de l'auteur dans la langue déclarée (json3 préféré)")
ok(external.pick_subtitles(info, "ar", False) is None, "arabe sans sous-titres d'auteur, automatiques interdits -> rien")
p = external.pick_subtitles(info, "ar", True)
ok(p[0] == "auto_captions" and p[2]["url"] == "a-ar-orig", "automatiques : piste d'origine (-orig) préférée à la traduction")
ok(external.pick_subtitles({"subtitles": {}}, "de", True) is None, "aucune piste -> rien")

# --- Adresses ----------------------------------------------------------------------------------
ok(external.normalize_list_url("https://www.youtube.com/@MaChaine") == "https://www.youtube.com/@MaChaine/videos", "chaîne -> onglet Vidéos")
ok(external.normalize_list_url("https://www.youtube.com/playlist?list=PL123") == "https://www.youtube.com/playlist?list=PL123", "playlist inchangée")
ok(external.normalize_list_url("https://www.youtube.com/show/VLPLDoK5CcjJZA6JIO4oRpfJwz1-4DAOKisZ?sbp=Kgt4bXhPR0VFZEk3VUAB") == "https://www.youtube.com/playlist?list=PLDoK5CcjJZA6JIO4oRpfJwz1-4DAOKisZ", "page série YouTube (/show/VL…) -> liste de lecture")
ok(external.normalize_list_url("https://www.youtube.com/browse/VLPLabcdefghij") == "https://www.youtube.com/playlist?list=PLabcdefghij", "/browse/VL… -> liste de lecture")
ok(external.normalize_list_url("https://youtube.com/channel/UCabc/") == "https://youtube.com/channel/UCabc/videos", "chaîne par identifiant")
ok(external.video_url("vimeo", "123") == "https://vimeo.com/123", "adresse Vimeo")
ok(external.video_url("dailymotion", "x8abc12") == "https://www.dailymotion.com/video/x8abc12", "adresse Dailymotion (23a)")

# --- Erreurs lisibles --------------------------------------------------------------------------
e = external.readable_error(Exception("ERROR: [youtube] x: Sign in to confirm you're not a bot"))
ok(isinstance(e, external.Blocked) and "cookies" in str(e), "blocage anti-robot -> message cookies")
try:
    external.list_archive("https://archive.org/details/@fer3865", 10)
    ok(False, "profil archive.org refusé")
except external.Blocked as e:
    ok("profil" in str(e) and "Liste d'adresses" in str(e), "page de profil archive.org (@compte) -> message clair avec les alternatives")
ok(isinstance(external.readable_error(Exception("Private video")), external.Blocked), "vidéo privée -> message clair")
ok(not isinstance(external.readable_error(Exception("timeout")), external.Blocked), "autre erreur -> réessai possible")

# --- Liste (faux yt-dlp) -----------------------------------------------------------------------
class FakeYDL:
    calls = []
    last_opts = {}
    def __init__(self, opts): self.opts = opts; FakeYDL.last_opts = opts
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def extract_info(self, url, download=False):
        FakeYDL.calls.append((url, self.opts.get("extract_flat"), self.opts.get("playlistend")))
        if "dailymotion.com/MonCompte" in url:
            return {"_type": "playlist", "title": "Mon Compte", "entries": [
                {"ie_key": "Dailymotion", "id": "x8abc12", "title": "Conférence DM 1", "duration": 1800, "thumbnails": [{"url": "dm1", "width": 480}]},
                {"ie_key": "Dailymotion", "id": "x8abc12", "title": "Doublon"},
                {"ie_key": "Generic", "url": "https://www.dailymotion.com/video/x9zzz99_titre-long", "title": "Via l'adresse"},
                {"ie_key": "Dailymotion", "id": "bad id!", "title": "Identifiant invalide"},
            ]}
        if "playlist" in url or "/videos" in url:
            return {"_type": "playlist", "title": "Ma Chaîne - Videos", "entries": [
                {"ie_key": "Youtube", "id": "aaaaaaaaaaa", "title": "Conférence 1", "duration": 3600.0, "thumbnails": [{"url": "t1", "width": 320}, {"url": "t2", "width": 1280}]},
                {"ie_key": "Youtube", "id": "aaaaaaaaaaa", "title": "Doublon"},
                {"_type": "playlist", "id": "UCshorts", "title": "Shorts"},
                {"ie_key": "Youtube", "id": "bbbbbbbbbbb", "title": "Conférence 2", "duration": None},
                {"url": "https://vimeo.com/76979871", "title": "Vimeo dans la liste"},
            ]}
        return {"id": "ccccccccccc", "extractor_key": "Youtube", "title": "Vidéo seule", "duration": 60}

sys.modules["yt_dlp"] = types.SimpleNamespace(YoutubeDL=FakeYDL)
title, entries = external.list_videos("https://www.youtube.com/@MaChaine", external.ydl_options("/tmp"), 50)
ok(title == "Ma Chaîne" and [x["id"] for x in entries] == ["aaaaaaaaaaa", "bbbbbbbbbbb", "76979871"], f"chaîne : vidéos sans doublon ni onglet, titre nettoyé ({title}, {[x['id'] for x in entries]})")
ok(entries[0]["thumb"] == "t2" and entries[0]["duration"] == 3600 and entries[2]["source"] == "vimeo", "miniature, durée, source détectées")
ok(FakeYDL.calls[-1] == ("https://www.youtube.com/@MaChaine/videos", "in_playlist", 50), "liste à plat, limite transmise")
ok(FakeYDL.last_opts.get("extractor_args", {}).get("youtube", {}).get("lang") == ["fr"] and FakeYDL.last_opts["http_headers"]["Accept-Language"].startswith("fr,"),
   "liste : titres demandés en français (sinon YouTube répond au serveur en anglais)")
_, two = external.list_videos("https://www.youtube.com/playlist?list=PL1", external.ydl_options("/tmp"), 2)
ok(len(two) == 2, "limite du nombre de vidéos respectée")
_, single = external.list_videos("https://www.youtube.com/watch?v=ccccccccccc", external.ydl_options("/tmp"), 50)
ok([x["id"] for x in single] == ["ccccccccccc"], "adresse d'une seule vidéo acceptée")

dtitle, dentries = external.list_videos("https://www.dailymotion.com/MonCompte", external.ydl_options("/tmp"), 50)
ok(dtitle == "Mon Compte" and [(x["id"], x["source"]) for x in dentries] == [("x8abc12", "dailymotion"), ("x9zzz99", "dailymotion")], f"compte Dailymotion : sans doublon ni identifiant invalide ({dentries})")
ok(dentries[0]["duration"] == 1800 and dentries[0]["thumb"] == "dm1", "Dailymotion : durée et miniature")
ok(external.normalize_list_url("https://www.dailymotion.com/MonCompte") == "https://www.dailymotion.com/MonCompte", "compte Dailymotion inchangé")

o = external.ydl_options("/tmp/claude-0", cookies="# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tSID\tabc", proxy="http://p:1")
ok(o["cookiefile"] == "/tmp/claude-0/cookies.txt" and oct(os.stat(o["cookiefile"]).st_mode)[-3:] == "600" and o["proxy"] == "http://p:1", "cookies écrits (droits 600) et proxy transmis")
os.remove(o["cookiefile"])

m = external.metadata_language_options("fr-FR")
ok(m["extractor_args"] == {"youtube": {"lang": ["fr"]}} and m["http_headers"]["Accept-Language"].startswith("fr,"), "métadonnées demandées dans la langue déclarée")
ok(external.metadata_language_options("") == {} and external.metadata_language_options("x; rm") == {}, "langue vide ou invalide : aucune option")

ok(external.normalize_list_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLDoK5CcjJZA6JIO4oRpfJwz1-4DAOKisZ&index=3") == "https://www.youtube.com/playlist?list=PLDoK5CcjJZA6JIO4oRpfJwz1-4DAOKisZ", "vidéo ouverte dans une liste -> la liste")
ok(external.normalize_list_url("https://youtu.be/dQw4w9WgXcQ?list=PLDoK5CcjJZA6JIO4oRpfJwz1-4DAOKisZ") == "https://www.youtube.com/playlist?list=PLDoK5CcjJZA6JIO4oRpfJwz1-4DAOKisZ", "youtu.be avec liste -> la liste")
ok(external.normalize_list_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ") == "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "vidéo seule inchangée")
e = external._entry({"id": "dQw4w9WgXcQ", "ie_key": "Youtube", "title": "T", "description": "  Bonjour\n\nLe sujet  "})
ok(e and e["description"].startswith("Bonjour"), "description reprise de la liste quand elle y est")
ok("description" not in external._entry({"id": "dQw4w9WgXcQ", "ie_key": "Youtube", "title": "T"}), "pas de description : pas de clé")
# Blocage anti-robot de YouTube, en anglais comme en français (langue demandée en français depuis le 13/11)
ok(external.is_bot_block("ERROR: [youtube] x: Connectez-vous pour confirmer que vous n'êtes pas un robot."), "blocage en français reconnu")
ok(external.is_bot_block("Sign in to confirm you're not a bot") and external.is_bot_block("HTTP Error 429: Too Many Requests"), "blocage en anglais reconnu")
ok(not external.is_bot_block("Video unavailable"), "vidéo indisponible : pas un blocage")
ok(str(external.readable_error("Connectez-vous pour confirmer que vous n'êtes pas un robot")).startswith("YouTube bloque"), "message lisible")


# --- liste vide : second essai sans langue, puis message clair (27/11) ---
_calls = []
def _fake(url, o):
    _calls.append(bool(o.get("extractor_args")))
    if o.get("extractor_args"):
        return {"_type": "playlist", "title": "L", "entries": []}
    return {"_type": "playlist", "title": "L", "entries": [{"id": "abcdefghijk", "ie_key": "Youtube", "title": "T", "duration": 5}]}
_orig = external.fetch_info; external.fetch_info = _fake
t, ents = external.list_videos("https://www.youtube.com/playlist?list=PLabcdefghijkl", {}, 10)
ok(len(ents) == 1 and _calls == [True, False], "liste vide avec la langue : second essai sans option, 1 vidéo trouvée")
external.fetch_info = lambda u, o: {"_type": "playlist", "title": "L", "entries": [None, {"id": "x", "ie_key": "YoutubeTab", "_type": "playlist"}]}
try:
    external.list_videos("https://www.youtube.com/playlist?list=PLabcdefghijkl", {}, 10); ok(False, "liste vide : erreur attendue")
except external.EmptyList as err:
    ok("aucune vidéo utilisable" in str(err) and "sous-liste" in str(err), "liste vide : message clair avec le détail")
external.fetch_info = _orig

def _fake2(url, o):
    if "playlists" in url:
        return {"_type": "playlist", "title": "Chaîne - Playlists", "entries": [
            {"id": "PLaaaaaaaaaaaa", "_type": "url", "ie_key": "YoutubeTab", "title": "Série A", "url": "https://www.youtube.com/playlist?list=PLaaaaaaaaaaaa"},
            {"id": "PLbbbbbbbbbbbb", "_type": "url", "ie_key": "YoutubeTab", "title": "Série B", "url": "https://www.youtube.com/playlist?list=PLbbbbbbbbbbbb"}]}
    if "PLaaaa" in url:
        return {"_type": "playlist", "entries": [{"id": "aaaaaaaaaa1", "ie_key": "Youtube", "title": "A1"}, {"id": "aaaaaaaaaa2", "ie_key": "Youtube", "title": "A2"}]}
    if "PLbbbb" in url:
        raise RuntimeError("playlist privée")
    return {"_type": "playlist", "entries": []}
external.fetch_info = _fake2
t, ents = external.list_videos("https://www.youtube.com/@x/playlists", {}, 10)
ok([e["id"] for e in ents] == ["aaaaaaaaaa1", "aaaaaaaaaa2"] and ents[0]["playlist"] == "Série A", "onglet Playlists d'une chaîne : vidéos regroupées, playlist privée ignorée")
external.fetch_info = _orig

# --- Miniatures personnalisées YouTube (adresses qui expirent) ----------------------------------
_base = "https://i.ytimg.com/vi/Yay_J9AhGWE/"
ok(external.stable_thumbnail(_base + "hq720_custom_2.jpg?sqp=abc&rs=def") == _base + "hq720.jpg", "miniature personnalisée : adresse stable")
ok(external.stable_thumbnail(_base + "hq720.jpg?sqp=abc&rs=def") == _base + "hq720.jpg?sqp=abc&rs=def", "miniature ordinaire : inchangée")
ok(external.stable_thumbnail(None) is None, "pas de miniature : rien")
ok(external.best_thumbnail({"thumbnails": [{"url": _base + "hq720_custom_1.jpg?x=1", "width": 720, "height": 404}]}) == _base + "hq720.jpg", "best_thumbnail applique l'adresse stable")
print("TOUT OK" if not fails else f"{fails} ÉCHEC(S)")
sys.exit(1 if fails else 0)
