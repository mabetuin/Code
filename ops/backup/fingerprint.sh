#!/usr/bin/env bash
# Empreinte d'une base : pour chaque table, nombre de lignes et somme de
# contrôle du contenu trié. Deux bases identiques donnent la même sortie.
#   fingerprint.sh <base>
# shellcheck source=ops/backup/lib.sh
source /usr/local/bin/lib.sh

db=${1:?usage : fingerprint.sh <base>}
psql --dbname="$db" --no-psqlrc --quiet --tuples-only --no-align \
  --set=ON_ERROR_STOP=1 <<'SQL'
select format(
  'select %L || '' '' || count(*) || '' '' || md5(coalesce(string_agg(t::text, ''|'' order by t::text), '''')) from %I.%I t',
  table_schema || '.' || table_name, table_schema, table_name)
from information_schema.tables
where table_type = 'BASE TABLE'
  and table_schema not in ('pg_catalog', 'information_schema')
order by table_schema, table_name
\gexec
SQL
