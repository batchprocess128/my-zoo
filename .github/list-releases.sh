#!/bin/sh
# Save GitHub's list of releases for check-release.sh, which must not have a token: it installs packages, builds the
# game and runs browsers. GitHub lists 100 releases at a time, so ask for every page.
# Usage: list-releases.sh FILE. If GitHub can't be reached there is no file, and a release or rollback is refused.
set -eu
gh api --paginate "repos/$GITHUB_REPOSITORY/releases?per_page=100" > "$1" || rm -f "$1"
