# syntax=docker/dockerfile:1
# Sauvegarde et restauration de la base (docs/EXPLOITATION.md).
#   pg_dump et pg_restore de la même version que le serveur PostgreSQL,
#   age pour le chiffrement (clé publique sur le serveur, clé privée hors ligne),
#   rclone pour tout stockage compatible S3.
FROM rclone/rclone:1.76.1 AS rclone

FROM postgres:18.7-trixie
RUN apt-get update \
 && apt-get install --yes --no-install-recommends age ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY --from=rclone /usr/local/bin/rclone /usr/local/bin/rclone
COPY lib.sh backup.sh restore.sh latest.sh fingerprint.sh /usr/local/bin/
RUN chmod 0755 /usr/local/bin/lib.sh /usr/local/bin/backup.sh /usr/local/bin/restore.sh \
      /usr/local/bin/latest.sh /usr/local/bin/fingerprint.sh
USER postgres
WORKDIR /tmp
ENTRYPOINT []
CMD ["backup.sh"]
