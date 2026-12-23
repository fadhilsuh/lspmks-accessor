#!/usr/bin/env bash
# Copy the `items` example into a new domain on both sides: just new-module project [projects]
# Replaces item/items/Item/Items with the singular and plural (default: singular + "s").
# ponytail: single lowercase words only (no work_order); rename by hand for compound names.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

singular="${1:?usage: just new-module <singular> [plural]}"
plural="${2:-${singular}s}"
for word in "$singular" "$plural"; do
  [[ "$word" =~ ^[a-z]+$ ]] || { echo "Names must be one lowercase word: $word" >&2; exit 1; }
done
Singular="${singular^}"
Plural="${plural^}"

api="apps/api/src/app/modules/$plural"
test_file="apps/api/tests/test_$plural.py"
feature="apps/web/src/features/$plural"
route="apps/web/src/app/(dashboard)/$plural"
for target in "$api" "$test_file" "$feature" "$route"; do
  [[ ! -e "$target" ]] || { echo "Already exists: $target" >&2; exit 1; }
done

cp -r apps/api/src/app/modules/items "$api"
cp apps/api/tests/test_items.py "$test_file"
cp -r apps/web/src/features/items "$feature"
cp -r "apps/web/src/app/(dashboard)/items" "$route"

# item/items/Item/Items are renamed only as a whole name part: a word, or one part of a
# camelCase, snake_case or kebab-case name (ItemOut, item_id, item-dialog), never inside
# another word ("ditemukan"). sed has no lookahead, so the boundary characters are captured
# and written back; the pass runs twice because two matches cannot share one boundary.
# "items" that is not the domain is parked first: Python's dict .items(), the `items` list
# envelope every list response shares (`items: list[...]`, `items=[...]`, `data?.items`,
# `body["items"]`) and Tailwind's items-center/start/end/baseline/stretch.
keep='s/\.items\(\)/.@KEEP@()/g
s/\?\.items([^A-Za-z0-9_]|$)/?.@KEEP@\1/g
s/([A-Za-z0-9_)])\["items"\]/\1["@KEEP@"]/g
s/(^|[^A-Za-z0-9_])items(: list\[|=\[)/\1@KEEP@\2/g
s/(^|[^a-z])items-(center|start|end|baseline|stretch)/\1@KEEP@-\2/g'
pass="s/(^|[^A-Za-z0-9])items([^a-z]|\$)/\\1$plural\\2/g
s/(^|[^A-Za-z0-9])item([^a-z]|\$)/\\1$singular\\2/g
s/Items([^a-z]|\$)/$Plural\\1/g
s/Item([^a-z]|\$)/$Singular\\1/g"
rename="$keep
$pass
$pass
s/@KEEP@/items/g"

# File names first (item-dialog.tsx -> project-dialog.tsx), then contents.
find "$api" "$feature" "$route" -depth -name '*item*' | while read -r path; do
  mv "$path" "$(dirname "$path")/$(basename "$path" | sed -E "$rename")"
done
# -i.bak, not -i: GNU and macOS sed only agree on an attached backup suffix.
find "$api" "$test_file" "$feature" "$route" -type f \( -name '*.py' -o -name '*.ts' -o -name '*.tsx' \) \
  -exec sed -E -i.bak "$rename" {} +
find "$api" "$feature" "$route" -name '*.bak' -delete
rm "$test_file.bak"
find "$api" -name __pycache__ -type d -prune -exec rm -rf {} +

# Renamed lines change length: let the formatters re-wrap them.
(cd apps/api && uv run ruff check -q --fix "${api#apps/api/}" "${test_file#apps/api/}" \
  && uv run ruff format -q "${api#apps/api/}" "${test_file#apps/api/}")
(cd apps/web && npx biome check --write "${feature#apps/web/}" "${route#apps/web/}" >/dev/null)

cat <<EOF
Created:
  $api
  $test_file
  $feature
  $route

Next:
  1. Edit the model in $api/models.py, then register the router in apps/api/src/app/main.py.
  2. just migrate && just revision "$plural" && just migrate   (review the revision)
  3. just gen   (the web hooks for $plural only exist after this)
  4. Add the page to the navigation in apps/web/src/features/shell/nav.ts.
  5. Rewrite the user-facing text: it now says "$Singular" where the Indonesian label belongs.
  6. just check
Walkthrough: docs/getting-started.md
EOF
