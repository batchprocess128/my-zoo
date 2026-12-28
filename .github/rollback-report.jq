# Read Playwright's report on tests/rollback.spec.ts. Did it really show that both zoos come back whole?
# Yes only if each of these browsers ran each of these tests once, on the two games in $games, and it passed.
# An expected failure, a skip, a second try, and a missing or extra browser or test all mean no.
["desktop", "safari", "tablet"] as $browsers |
["an older game keeps a drawing on a guide it has never seen", "an older game opens a full zoo and gives it all back"] as $titles |
[.. | objects | select(has("specs")) | .specs[] | .title as $title | .tests[] | . + {title: $title}] as $tests |
def passed: .expectedStatus == "passed" and .status == "expected"
  and (.results | length == 1 and .[0].status == "passed" and .[0].retry == 0)
  and ([.annotations[] | select(.type == "compared") | .description] | unique) == [$games];
.errors == []
and ([.config.projects[].name] | sort) == $browsers
and all($tests[]; passed)
and ([$tests[] | [.projectName, .title]] | sort) == ([$browsers[] as $browser | $titles[] | [$browser, .]] | sort)
