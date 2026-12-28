#!/bin/sh
# docs/index.html is the live game. A pull request may change it in two ways:
#   release/*   to the exact build of the code on main, under a higher version number, if the release can be undone:
#               the game players have now is in a published release, and it opens every zoo the new one saves
#   rollback/*  to the file of a published release, if it opens the zoos players have now
# Usage: check-release.sh COMMIT, in a checkout of main. COMMIT is the head of the pull request, and RELEASES names the
# file that list-releases.sh wrote.
# Everything that runs here comes from main. The pull request is only read, so it can't change the rules that judge it.
set -eu
game=docs/index.html
fail() { echo "$1" >&2; exit 1; }
[ -z "${GH_TOKEN:-}${GITHUB_TOKEN:-}" ] || fail 'Run this without a GitHub token. Packages, the build and the browsers could read it.'
# Every changed file must be one of these, and must stay an ordinary file.
only() {
  [ -z "$(git diff --name-only --no-renames HEAD "$new" | grep -vxF "$1")" ] || fail "A ${GITHUB_HEAD_REF%%/*} may change only these files: $(echo $1)."
  [ -z "$(git diff --summary --no-renames HEAD "$new")" ] || fail 'A release or rollback may not add or delete a file, or change what kind of file it is.'
}
# Name the published release that holds a file, if there is one.
release_of() {
  [ -s "$RELEASES" ] || fail 'Could not read the published releases. Run this check again.'
  jq -rs -L .github --arg sum "$(git show "$1:$game" | shasum -a 256 | cut -d ' ' -f 1)" 'include "releases"; add | holding($sum)' "$RELEASES"
}
prepare() { npm ci --no-audit --no-fund && npx playwright install --with-deps chromium webkit && npm run package; }
# Does the older game open every zoo the newer one saves, and give it all back? See rollback-report.jq for what counts.
keeps_zoos() {
  rm -f dist/rollback.json
  NEWER_GAME=$1 OLDER_GAME=$2 PLAYWRIGHT_JSON_OUTPUT_NAME=dist/rollback.json ./node_modules/.bin/playwright test tests/rollback.spec.ts --reporter=list,json &&
    jq -e --arg games "$1 $2" -f .github/rollback-report.jq dist/rollback.json >/dev/null
}
# What main would hold after the merge.
new=$(git merge-tree --write-tree --no-messages HEAD "$1") || fail 'This pull request has a conflict with main.'
git diff --quiet HEAD "$new" -- "$game" && exit 0
case "$GITHUB_HEAD_REF" in
  release/*)
    only "$game
package.json
package-lock.json"
    old=$(jq -r .version package.json)
    version=$(git show "$new:package.json" | jq -r .version)
    jq -en -L .github --arg new "$version" 'include "releases"; $new | stable' >/dev/null || fail 'That is not a version for players. Use three numbers, such as 0.3.0.'
    for file in package.json package-lock.json; do
      [ "$(git show "$new:$file" | jq -S .)" = "$(jq -S --arg new "$version" '.version = $new | if has("packages") then .packages[""].version = $new else . end' "$file")" ] ||
        fail "A release may change only the version in $file. Make other changes in a pull request of their own."
    done
    # Every release needs its own number, even when the last one is still a draft. That keeps one download per game.
    jq -en -L .github --arg old "$old" --arg new "$version" 'include "releases"; ($new | number) > ($old | number)' >/dev/null || fail "This release needs a version higher than $old. Run npm version with a new number and --no-git-tag-version."
    ! git rev-parse --quiet --verify "refs/tags/v$version" >/dev/null || fail "v$version is already published. Run npm version with a new number and --no-git-tag-version."
    current=$(release_of HEAD)
    [ -n "$current" ] || fail 'The game players have now is not in a published release, so there would be nothing to go back to. Publish that release first, or roll back if the game is broken. Then run this check again.'
    prepare || fail 'Could not build the code on main and set up the browsers. Run this check again.'
    git show "$new:$game" > dist/pull-request.html
    # The code is the same as on main, so the build is too.
    cmp dist/My-Zoo.html dist/pull-request.html || fail "$game is not the build of the code on main. Bring the branch up to date and run npm run pages again."
    echo "This release would replace $current. Checking that it could be undone."
    keeps_zoos dist/pull-request.html "$game" || fail 'This release could not be undone. The game players have now would lose or give away part of a zoo saved by it, or the test did not finish. The lines above say which.'
    ;;
  rollback/*)
    only "$game"
    # Being in the history of main doesn't show that players ever got a file. Someone publishing its release does.
    wanted=$(git rev-parse "$new:$game")
    git log --first-parent --format=%H HEAD -- "$game" | while read -r commit; do git rev-parse "$commit:$game"; done | grep -qx "$wanted" || fail 'This game was never on main.'
    release=$(release_of "$new")
    [ -n "$release" ] || fail 'No published release holds this game. Use the My-Zoo.html from a published release.'
    echo "This is the game from $release. Checking that it opens the zoos players have now."
    prepare || fail 'Could not build the code on main and set up the browsers. Run this check again.'
    git show "$new:$game" > dist/pull-request.html
    keeps_zoos "$game" dist/pull-request.html || fail "$release would lose or give away part of a zoo, or the test did not finish. The lines above say which. If a zoo isn't safe there, fix the problem in the source and publish a new release."
    ;;
  *) fail "Only a release/* or rollback/* branch may change $game." ;;
esac
