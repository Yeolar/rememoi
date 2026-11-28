#!/bin/sh
# Seeds the SQLite volume from the database snapshot baked into the image.
#
# `next build` opens the database to prerender posts, so the image already
# contains a populated copy at /app/seed. On a fresh host the bind mount is
# empty; copying it in gives the same result the old `pnpm db:setup` entrypoint
# produced, without needing pnpm or tsx at runtime. Existing databases are never
# touched, and future schema changes are applied in place by `ensureSchema()`.
set -eu

work_dir="$(pwd)"
seed_db="$work_dir/seed/rememoi.db"
db_url="${DATABASE_URL:-file:./data/rememoi.db}"

case "$db_url" in
  file:*)
    db_path="${db_url#file:}"
    case "$db_path" in
      /*) ;;
      *) db_path="$work_dir/${db_path#./}" ;;
    esac
    if [ ! -f "$db_path" ] && [ -f "$seed_db" ]; then
      echo "[entrypoint] seeding $db_path from the image snapshot"
      mkdir -p "$(dirname "$db_path")"
      # Copy the database plus any -wal/-shm siblings SQLite left behind.
      for extra in "$seed_db"*; do
        [ -f "$extra" ] || continue
        cp "$extra" "${db_path}${extra#"$seed_db"}"
      done
    fi
    ;;
  *)
    # Remote libSQL/Turso: the app creates its own schema on first query.
    ;;
esac

# The image's public HTML was prerendered from /app/seed during `next build`,
# not from the live volume. Without an invalidation the first visitors see the
# seed posts until the 300s revalidate window expires. Ask the running app to
# invalidate the cache as soon as it answers; retry in the background so a slow
# start neither blocks the server nor changes PID 1 / signal handling.
if [ -n "${REMEMOI_API_TOKEN:-}" ]; then
  revalidate_url="http://127.0.0.1:${PORT:-3000}/api/admin/revalidate"
  (
    attempt=0
    while [ "$attempt" -lt 60 ]; do
      if REVALIDATE_URL="$revalidate_url" REMEMOI_API_TOKEN="$REMEMOI_API_TOKEN" node -e '
        fetch(process.env.REVALIDATE_URL, {
          method: "POST",
          headers: { Authorization: "Bearer " + process.env.REMEMOI_API_TOKEN }
        })
          .then((response) => process.exit(response.ok ? 0 : 1))
          .catch(() => process.exit(1))
      ' >/dev/null 2>&1; then
        echo "[entrypoint] public cache revalidated from the live database"
        exit 0
      fi
      attempt=$((attempt + 1))
      sleep 1
    done
    echo "[entrypoint] warning: could not revalidate the public cache; run POST /api/admin/revalidate manually" >&2
  ) &
fi

exec "$@"
