# Questions the release scripts ask about GitHub's list of releases.
# A stable version is three plain numbers, such as 0.2.0. Anything else, such as 0.3.0-beta.1, is not for players.
def stable: test("^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$");
def number: split(".") | map(tonumber);
def game: .assets[] | select(.name == "My-Zoo.html");
# The newest published, stable release that holds exactly this file.
def holding($sum): [.[] | select((.draft or .prerelease | not) and (.tag_name | ltrimstr("v") | stable) and .tag_name[:1] == "v" and any(game; .digest == "sha256:" + $sum))]
  | max_by(.tag_name[1:] | number) | .tag_name // empty;
