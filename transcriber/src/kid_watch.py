"""Mejliss Kids, étape 3 : contrôle des vidéos externes montrées aux enfants (migration 143 de l'API).

Une vidéo lue depuis sa plateforme (YouTube, Vimeo, archive.org) peut y être remplacée ou coupée sans que son adresse change.
Ce fil du transcripteur relit, une fois par jour, la DURÉE de chaque vidéo externe visible des enfants (yt-dlp, sans téléchargement) :
  - premier contrôle après la validation : la durée est notée comme référence ;
  - durée différente de plus de 2 secondes ensuite : la vidéo redevient « à valider » (motif « Changée sur sa plateforme »)
    et disparaît de l'espace enfant jusqu'à ce qu'un administrateur la revoie.
Limites : une vidéo remplacée par une autre de MÊME durée n'est pas repérée ; une plateforme qui ne donne pas la durée
(certaines pages archive.org) n'est pas contrôlée ; une erreur de lecture (blocage, réseau) ne cache rien et sera retentée le
lendemain. Quelques vidéos par minute pour ne pas solliciter les plateformes."""
import external

BATCH = 5
SOURCES = ("youtube", "vimeo", "archive")
TOLERANCE_S = 2


def pick(q, limit=BATCH):
    """Réserve les vidéos à contrôler (date notée tout de suite : une vidéo qui plante le lecteur n'est pas reprise en boucle)."""
    return q(
        """UPDATE talks SET ext_checked_at = now()
           WHERE id IN (SELECT t.id FROM talks t
                        WHERE t.source IN ('youtube', 'vimeo', 'archive') AND t.video_ref IS NOT NULL
                          AND cardinality(t.kids_bands) > 0 AND kid_ok('talk', t.id)
                          AND (t.ext_checked_at IS NULL OR t.ext_checked_at < now() - interval '24 hours')
                        ORDER BY t.ext_checked_at NULLS FIRST LIMIT %s FOR UPDATE SKIP LOCKED)
           RETURNING id, source, video_ref, ext_duration_s""",
        (limit,), fetch=True)


def duration_of(info):
    """Durée en secondes donnée par la plateforme, ou None."""
    d = (info or {}).get("duration")
    if not d and (info or {}).get("entries"):
        first = next((e for e in info["entries"] if e), None)
        d = (first or {}).get("duration")
    try:
        return int(round(float(d))) if d else None
    except (TypeError, ValueError):
        return None


def check_one(q, row, opts, fetch=None):
    """Contrôle une vidéo. Renvoie 'baseline', 'same', 'changed' ou 'unknown'."""
    info = (fetch or external.fetch_info)(external.video_url(row["source"], row["video_ref"]), opts)
    d = duration_of(info)
    if d is None:
        return "unknown"
    if row.get("ext_duration_s") is None:
        q("UPDATE talks SET ext_duration_s = %s WHERE id = %s AND ext_duration_s IS NULL", (d, row["id"]))
        return "baseline"
    if abs(d - int(row["ext_duration_s"])) <= TOLERANCE_S:
        return "same"
    # Changée sur sa plateforme : cachée aux enfants jusqu'à une nouvelle validation.
    q("""UPDATE kid_reviews SET status = 'pending', reason = 'platform', changed_at = now()
          WHERE kind = 'talk' AND item_id = %s AND status <> 'pending'""", (row["id"],))
    q("UPDATE talks SET ext_duration_s = %s WHERE id = %s", (d, row["id"]))
    return "changed"


def run_once(q, opts, log, fetch=None, limit=BATCH):
    """Un passage : renvoie le nombre de vidéos contrôlées (0 = plus rien à faire pour l'instant)."""
    rows = pick(q, limit)
    for row in rows:
        try:
            res = check_one(q, row, opts, fetch)
            if res == "changed":
                log(f"[kids {row['id']}] durée changée sur {row['source']} : vidéo cachée aux enfants, à revalider")
            elif res == "unknown":
                log(f"[kids {row['id']}] durée non fournie par {row['source']} : contrôle impossible")
        except Exception as err:  # noqa: BLE001
            log(f"[kids {row['id']}] contrôle impossible : {err}")
    return len(rows)
