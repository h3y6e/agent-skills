#!/bin/sh
set -eu
branch=$1
shift
name=$(basename "$(git rev-parse --path-format=absolute --git-common-dir)" .git)/$branch
git fetch --quiet origin
if git show-ref --quiet --verify "refs/heads/$branch"; then
  wt=$(git wt "$branch" --nocd)
elif git show-ref --quiet --verify "refs/remotes/origin/$branch"; then
  wt=$(git -c branch.autoSetupMerge=true wt "$branch" "origin/$branch" --nocd)
else
  wt=$(git -c branch.autoSetupMerge=false wt "$branch" origin/HEAD --nocd)
fi
dir=$(printf '%s\n' "$wt" | tail -n 1)
brief=$(printf '%s\n\n' "$(cat)" && cat "$(dirname "$0")/../assets/rules.md")
window=$(rex run --focus=false --keep-open --cwd "$dir" --label "$name" --json -- "$@" "$brief" | jq -r .window_id)
rex window rename "$window" "$name"
echo "$name"
