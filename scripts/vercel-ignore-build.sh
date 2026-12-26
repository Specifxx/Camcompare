#!/usr/bin/env bash
# Vercel "Ignored Build Step" (vercel.json `ignoreCommand`), the same gate as
# RiftCompare and the other sister sites (owner, 2026-11-02: Vercel spend
# capped at $5–6 a day; this project built on every push until then).
#
#   exit 0 → skip (no deployment)      exit 1 → build
#
# Production builds only when the commit SUBJECT (first line, never the body)
# carries [deploy] (any case), and at most once every 12 hours (below). The
# price import's data commit carries the marker, so data and the code merged
# before it ship together. "Ship it" means land it and ride that release; put
# [deploy] [urgent] in a subject only when the owner says it cannot wait.
# Preview/development builds need [preview] in the subject (and vercel.json
# disables every branch except production anyway).
# An unreadable message builds production (fail open) and never a preview.
set -u

msg="${VERCEL_GIT_COMMIT_MESSAGE:-}"
[ -z "$msg" ] && msg="$(git log -1 --format=%B 2>/dev/null || true)"
subject="$(printf '%s\n' "$msg" | head -n 1)"
env="${VERCEL_ENV:-}"

if [ "$env" = "preview" ] || [ "$env" = "development" ]; then
  if [ -n "$subject" ] && printf '%s' "$subject" | grep -qiF -- '[preview]'; then
    echo "[ignore-build] $env build requested by [preview] in the subject."
    exit 1
  fi
  echo "[ignore-build] $env builds are off unless the commit subject carries [preview]."
  exit 0
fi

if [ -z "$msg" ]; then
  echo "[ignore-build] commit message unreadable — building production to fail open."
  exit 1
fi

# ── AT MOST ONE PRODUCTION BUILD EVERY 12 HOURS (owner, 2026-11-02) ─────────
# Vercel cost Nov 1 was $11.82 against a $5–6 a day ceiling, and Build CPU was
# the largest line: the [deploy] gate held, but sessions landed 7–14 [deploy]
# commits a day per site ("deploy it now" manual releases). So a [deploy]
# commit within MIN_GAP_HOURS of the last production deployment is skipped and
# rides the next release. [urgent] in the SUBJECT overrides it, only when the
# owner says a release cannot wait. The last deployment is
# VERCEL_GIT_PREVIOUS_SHA (Vercel sets it in this step); when it is unset or
# cannot be read, build (fail open).
MIN_GAP_HOURS="${MIN_GAP_HOURS:-12}"
# ── [urgent] TOO HAS A FLOOR: EIGHT HOURS (owner, 2026-11-19) ────────────────
# [urgent] used to skip the gap altogether, and on 17–18 Nov the network built
# production 94 and 137 times a day (about eight builds per site per day, nearly
# all [urgent]); Vercel reached $10.27 a day against the $6 cap. Now an [urgent]
# commit builds only when production last built at least URGENT_MIN_GAP_HOURS
# ago, so a site builds at most three times a day and the whole network (19
# projects) at most 57, normally about 25. Batch urgent changes into one release.
URGENT_MIN_GAP_HOURS="${URGENT_MIN_GAP_HOURS:-8}"
# PRICE RELEASES IGNORE EVERY LIMIT (owner, 2026-12-04). A data commit (the import's own subject) always builds.
DATA_RELEASE_RE='^(data: (daily |weekly )?prices|data: prices|Card prices:)'
recent_production_build() {
  printf '%s' "$subject" | grep -qE -- "$DATA_RELEASE_RE" && return 1
  local gap_hours="$MIN_GAP_HOURS"
  # [owner-now] (owner, 2026-11-28 and 2026-11-30: "have all of them sooner"): the owner's own
  # override for one release that cannot wait for the 8-hour floor. Only when the owner says so.
  printf '%s' "$subject" | grep -qiF -- '[owner-now]' && return 1
  printf '%s' "$subject" | grep -qiF -- '[urgent]' && gap_hours="$URGENT_MIN_GAP_HOURS"
  local prev="${VERCEL_GIT_PREVIOUS_SHA:-}" prev_ts now
  [ -z "$prev" ] && return 1
  if ! git cat-file -e "${prev}^{commit}" 2>/dev/null; then
    GIT_TERMINAL_PROMPT=0 timeout 30 git fetch --quiet --deepen=200 origin >/dev/null 2>&1 || true
  fi
  prev_ts="$(git show -s --format=%ct "$prev" 2>/dev/null || true)"
  [ -z "$prev_ts" ] && return 1
  now="${NOW_EPOCH:-$(date +%s)}"
  [ $(( now - prev_ts )) -lt $(( gap_hours * 3600 )) ]
}
if [ "$env" != "preview" ] && [ "$env" != "development" ] \
  && printf '%s' "$subject" | grep -qiF -- '[deploy]' && recent_production_build; then
  echo "[vercel-ignore-build] [deploy] in the subject, but production last built too recently (${VERCEL_GIT_PREVIOUS_SHA:0:7}) — skipping; it rides the next release. (Gap: ${MIN_GAP_HOURS}h, or ${URGENT_MIN_GAP_HOURS}h with [urgent] in the subject.)"
  exit 0
fi

if printf '%s' "$subject" | grep -qiF -- '[deploy]'; then
  echo "[ignore-build] [deploy] in the subject — building production."
  exit 1
fi
echo "[ignore-build] no [deploy] in the subject — skipping; the next price import's release will ship it."
exit 0
