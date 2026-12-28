// Tests for the release scripts. They use small made-up games and a stand-in for the GitHub CLI, and touch nothing real.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
const sha = text => createHash('sha256').update(text).digest('hex')
const release = (tag, game, more) => ({ tag_name: tag, draft: false, prerelease: false, assets: game ? [{ name: 'My-Zoo.html', digest: 'sha256:' + sha(game) }] : [], ...more })
const [oldest, unpublished, live, next] = ['oldest', 'unpublished', 'live', 'next'].map(name => name + ' game, draw-zoo:v8\n')
// What Playwright writes after a good run: each test once in each browser. The stand-in below fills in GAMES.
const browsers = ['desktop', 'tablet', 'safari']
const titles = ['an older game opens a full zoo and gives it all back', 'an older game keeps a drawing on a guide it has never seen']
const pass = projectName => ({ projectName, expectedStatus: 'passed', status: 'expected', annotations: [{ type: 'slow' }, { type: 'compared', description: 'GAMES' }], results: [{ status: 'passed', retry: 0 }] })
const report = (change = () => {}) => {
  const all = { config: { projects: browsers.map(name => ({ name })) }, errors: [], suites: [{ title: 'tests/rollback.spec.ts', specs: titles.map(title => ({ title, tests: browsers.map(pass) })) }] }
  change(all, all.suites[0].specs)
  return JSON.stringify(all)
}
const every = (specs, change) => { for (const spec of specs) for (const one of spec.tests) Object.assign(one, change) }
// Every way the save test can end without showing that zoos are safe. Most of these exit as if all was well.
const unproven = {
  'a zoo loses something': { EXIT: '1', REPORT: report((_, specs) => Object.assign(specs[0].tests[0], { status: 'unexpected', results: [{ status: 'failed', retry: 0 }] })) },
  'Playwright is missing': { EXIT: '127', REPORT: '' },
  'it was stopped': { EXIT: '143', REPORT: '' },
  'it failed after a good report': { EXIT: '1' },
  'it left no report': { REPORT: '' },
  'its report is broken': { REPORT: 'not a report' },
  'its report is empty': { REPORT: '{}' },
  'it reported an error': { REPORT: report(all => all.errors.push({ message: 'made up' })) },
  'no test ran': { REPORT: report(all => { all.suites = [] }) },
  // Playwright calls both of these a success.
  'every test was expected to fail': { REPORT: report((_, specs) => every(specs, { expectedStatus: 'failed', results: [{ status: 'failed', retry: 0 }] })) },
  'Safari was removed': { REPORT: report((all, specs) => { all.config.projects.pop(); for (const spec of specs) spec.tests.pop() }) },
  'Safari ran nothing': { REPORT: report((_, specs) => { for (const spec of specs) spec.tests.pop() }) },
  'another browser took the place of Safari': { REPORT: report((all, specs) => { all.config.projects[2].name = 'phone'; for (const spec of specs) spec.tests[2].projectName = 'phone' }) },
  'there was an extra browser': { REPORT: report((all, specs) => { all.config.projects.push({ name: 'phone' }); for (const spec of specs) spec.tests.push(pass('phone')) }) },
  'an extra browser ran nothing': { REPORT: report(all => all.config.projects.push({ name: 'phone' })) },
  // Playwright shouldn't write these four. Each one breaks a single rule.
  'one test was expected to fail': { REPORT: report((_, specs) => { specs[0].tests[0].expectedStatus = 'failed' }) },
  'one test ended unexpectedly': { REPORT: report((_, specs) => { specs[0].tests[0].status = 'unexpected' }) },
  'one test has a failed result': { REPORT: report((_, specs) => { specs[0].tests[0].results[0].status = 'failed' }) },
  'one test has two results': { REPORT: report((_, specs) => { specs[0].tests[0].results.push({ status: 'passed', retry: 0 }) }) },
  'one test is missing': { REPORT: report((_, specs) => specs.pop()) },
  'one test has another name': { REPORT: report((_, specs) => { specs[0].title = 'made up' }) },
  'one test is missing in one browser and ran twice in another': { REPORT: report((_, specs) => { specs[0].tests[2].projectName = 'desktop' }) },
  'one test was skipped': { REPORT: report((_, specs) => Object.assign(specs[0].tests[0], { expectedStatus: 'skipped', status: 'skipped', results: [{ status: 'skipped', retry: 0 }] })) },
  'one test never started': { REPORT: report((_, specs) => { specs[0].tests[0].results = [] }) },
  'one test passed on a second try': { REPORT: report((_, specs) => Object.assign(specs[0].tests[0], { status: 'flaky', results: [{ status: 'failed', retry: 0 }, { status: 'passed', retry: 1 }] })) },
  'only the second try was reported': { REPORT: report((_, specs) => { specs[0].tests[0].results[0].retry = 1 }) },
  'it compared other games': { REPORT: report((_, specs) => { specs[0].tests[0].annotations[1].description = 'undefined docs/index.html' }) },
  'it did not say which games it compared': { REPORT: report((_, specs) => { specs[0].tests[0].annotations = [] }) }
}
const published = [release('v0.2.0', live), release('v0.1.0', oldest)]

// A repository whose main has had three games. Players never got the middle one.
function repository(t) {
  const folder = mkdtempSync(join(tmpdir(), 'my-zoo-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args], { cwd: folder, encoding: 'utf8', stdio: 'pipe' }).trim()
  const write = files => { for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(folder, name)), { recursive: true }); writeFileSync(join(folder, name), text) } }
  const commit = files => { write(files); git('add', '-A'); git('commit', '-qm', 'made up') }
  git('init', '-q', '-b', 'main')
  write({ '.gitignore': 'dist/\nbin/\nnode_modules/\ncalls\nbuilt\n*.json.pages\n', '.github/x': '', 'tests/rollback.spec.ts': 'the real test\n' })
  const use = (...scripts) => { for (const script of scripts) copyFileSync(new URL(script, import.meta.url), join(folder, '.github', script)) }
  use('check-release.sh', 'list-releases.sh', 'releases.jq', 'rollback-report.jq')
  const lock = number => ({ name: 'made-up', version: number, lockfileVersion: 3, packages: { '': { name: 'made-up', version: number }, 'node_modules/a': { version: '1.0.0', integrity: 'sha512-a' } } })
  const manifest = number => ({ name: 'made-up', version: number, scripts: { e2e: 'playwright test' } })
  const version = number => ({ 'package.json': JSON.stringify(manifest(number), null, 2), 'package-lock.json': JSON.stringify(lock(number), null, 2) })
  commit({ 'docs/index.html': oldest, ...version('0.1.0') })
  commit({ 'docs/index.html': unpublished })
  commit({ 'docs/index.html': live, ...version('0.2.0') })
  // Stand-ins. gh answers from a file, one page unless it is asked for them all, and writes down anything that would change
  // GitHub. npm builds the game a test chose. playwright reports what it was asked.
  write({
    'bin/gh': '#!/bin/sh\ncase "$*" in\n"api repos/"*latest*) echo v0.2.0 ;;\n"api --paginate repos/"*) cat all.json.pages ;;\n"api repos/"*) cat first.json.pages ;;\n*) echo "$1 $2 $3" >> calls ;;\nesac\n',
    'bin/npm': '#!/bin/sh\n[ "${NPM:-0}" = 0 ] || exit "$NPM"\n[ "$*" != "run package" ] || { mkdir -p dist; cp built dist/My-Zoo.html; }\n',
    'bin/npx': '#!/bin/sh\n',
    'node_modules/.bin/playwright': '#!/bin/sh\necho "$NEWER_GAME $OLDER_GAME" >> calls\ncat "$NEWER_GAME" "$OLDER_GAME" >> calls\n[ -z "$REPORT" ] || echo "$REPORT" | sed "s|GAMES|$NEWER_GAME $OLDER_GAME|g" > "$PLAYWRIGHT_JSON_OUTPUT_NAME"\nexit "${EXIT:-0}"\n'
  })
  for (const tool of ['bin/gh', 'bin/npm', 'bin/npx', 'node_modules/.bin/playwright']) chmodSync(join(folder, tool), 0o755)
  function run(script, { releases = published, REPORT = report(), ...env } = {}, ...args) {
    // GitHub lists 100 releases at a time. Without these files the stand-in for gh fails, as gh does when GitHub can't be reached.
    for (const name of ['all', 'first']) rmSync(join(folder, name + '.json.pages'), { force: true })
    if (releases) {
      const pages = typeof releases === 'string' ? [releases] : Array.from({ length: Math.max(1, Math.ceil(releases.length / 100)) }, (_, i) => JSON.stringify(releases.slice(i * 100, i * 100 + 100)))
      write({ 'all.json.pages': pages.join('\n'), 'first.json.pages': pages[0] })
    }
    rmSync(join(folder, 'calls'), { force: true })
    const RELEASES = join(folder, 'listed.json.pages'), { GH_TOKEN, GITHUB_TOKEN, ...rest } = process.env
    const sh = (name, env, ...args) => spawnSync('sh', ['.github/' + name, ...args], { cwd: folder, encoding: 'utf8', env: { ...rest, PATH: join(folder, 'bin') + ':' + rest.PATH, GITHUB_REPOSITORY: 'made/up', ...env } })
    // The workflow does this in a step of its own, the only one with a token.
    assert.equal(sh('list-releases.sh', { GH_TOKEN: 'made-up' }, RELEASES).status, 0)
    const { status, stdout, stderr } = sh(script, { REPORT, RELEASES, ...env }, ...args)
    return { status, says: stdout + stderr, calls: existsSync(join(folder, 'calls')) ? readFileSync(join(folder, 'calls'), 'utf8') : '' }
  }
  // Commit a pull request, go back to main, and judge it from there the way the workflow does.
  function guard(branch, files, { built = '', from = 'main', ...env } = {}) {
    git('checkout', '-q', '-B', 'pull-request', from)
    commit(files)
    git('checkout', '-q', 'main')
    return judge(branch, { built, ...env })
  }
  function judge(branch, { built, ...env } = {}) {
    if (built !== undefined) write({ built })
    const result = run('check-release.sh', { GITHUB_HEAD_REF: branch, ...env }, 'pull-request')
    assert.equal(git('status', '--porcelain'), '', 'The files on main must stay as they are.')
    return result
  }
  const merge = () => git('merge', '-q', '--no-ff', '-m', 'made up', 'pull-request')
  return { folder, git, commit, guard, judge, merge, manifest, lock, run, use, version }
}
const allowed = result => assert.equal(result.status, 0, result.says)
const refused = (result, why) => { assert.notEqual(result.status, 0, 'It was allowed.'); assert.match(result.says, why) }

test('only the step that lists the releases gets a token', t => {
  const steps = readFileSync(new URL('workflows/live-game.yml', import.meta.url), 'utf8').split(/^ {6}(?=- )/m)
  const holders = steps.filter(step => /token|secrets/i.test(step.replace(/^ *#.*$/gm, '')))
  assert.equal(holders.length, 1)
  assert.match(holders[0], /\n {8}run: sh \.github\/list-releases\.sh "\$RUNNER_TEMP\/releases\.json"\n/)
  for (const name of ['GH_TOKEN', 'GITHUB_TOKEN']) {
    const result = repository(t).guard('release/x', { 'docs/index.html': next }, { built: next, [name]: 'made-up' })
    refused(result, /without a GitHub token/)
    assert.equal(result.calls, '')
  }
})
test('a feature may not change the live game', t => {
  allowed(repository(t).guard('feature/x', { 'src/x.ts': 'x' }))
  refused(repository(t).guard('feature/x', { 'docs/index.html': next }), /Only a release/)
})
test('a release must be the exact build, under a higher version', t => {
  const go = (number, built, before = () => {}) => { const zoo = repository(t); before(zoo); return zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version(number) }, { built }) }
  allowed(go('0.3.0', next))
  allowed(go('0.10.0', next))
  refused(go('0.3.0', live), /not the build/)
  // The last release may still be a draft, which has no tag yet.
  refused(go('0.2.0', next), /higher than 0\.2\.0/)
  refused(go('0.1.9', next), /higher than 0\.2\.0/)
  refused(go('0.3.0', next, zoo => zoo.git('tag', 'v0.3.0')), /already published/)
})
test('a release changes the game, its number and nothing else', t => {
  const zoo = repository(t)
  const go = (files, before = () => {}) => { before(); return zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version('0.3.0'), ...files }, { built: next }) }
  allowed(go({}))
  // The first four are the rules themselves. Copies in a pull request must neither run nor pass.
  for (const file of ['.github/check-release.sh', '.github/rollback-report.jq', 'tests/rollback.spec.ts', '.github/workflows/live-game.yml', 'playwright.config.ts', 'src/x.ts', 'docs/index.html.txt', 'a "strange" näme']) {
    const result = go({ [file]: 'exit 0\n' })
    refused(result, /A release may change only these files: docs\/index\.html package\.json package-lock\.json/)
    assert.equal(result.calls, '')
  }
  const change = (what, edit) => { const made = what('0.3.0'); edit(made); return JSON.stringify(made) }
  for (const edit of [m => { m.scripts.e2e = 'true' }, m => { m.scripts.prepare = 'x' }, m => { m.dependencies = { a: '2' } }, m => { delete m.scripts }, m => { m.name = 'x' }])
    refused(go({ 'package.json': change(zoo.manifest, edit) }), /only the version in package\.json/)
  for (const edit of [m => { m.packages['node_modules/a'].integrity = 'sha512-b' }, m => { m.packages['node_modules/b'] = {} }, m => { m.packages[''].version = '0.2.0' }, m => { m.version = '0.2.0' }, m => { delete m.packages }])
    refused(go({ 'package-lock.json': change(zoo.lock, edit) }), /only the version in package-lock\.json/)
  refused(go({ 'package-lock.json': 'not json' }), /./)
  refused(go({ 'package.json': 'not json' }), /./)
  // Laid out differently, but the same.
  allowed(go({ 'package.json': JSON.stringify(zoo.manifest('0.3.0')) }))
  // A link or a program is not the game, even with the right name.
  zoo.git('checkout', '-q', '-B', 'pull-request', 'main')
  zoo.commit({ 'docs/index.html': next, ...zoo.version('0.3.0') })
  zoo.git('update-index', '--chmod=+x', 'docs/index.html'); zoo.git('commit', '-qm', 'made up'); zoo.git('checkout', '-qf', 'main')
  refused(zoo.judge('release/x'), /what kind of file/)
})
test('the guard judges what main would hold after the merge', t => {
  const zoo = repository(t)
  zoo.git('tag', 'before', 'main~1')
  // An older branch still holds an older game. Merging it changes nothing for players.
  allowed(zoo.guard('feature/x', { 'src/x.ts': 'x' }, { from: 'before' }))
  refused(zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version('0.3.0') }, { from: 'before', built: next }), /conflict with main/)
  // The code on main moved on after this release was built.
  refused(zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version('0.3.0') }, { built: 'another build\n' }), /not the build of the code on main/)
  refused(zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version('0.3.0') }, { built: next, NPM: '1' }), /Could not build/)
  refused(zoo.guard('rollback/x', { 'docs/index.html': oldest }, { NPM: '1' }), /Could not build/)
})
test('a release and its rollback see every published release, not only the first 100', t => {
  const zoo = repository(t), others = n => Array.from({ length: n }, (_, i) => release('v9.0.' + i, 'other ' + i))
  for (const n of [99, 100, 101, 250]) {
    const releases = [...others(n), ...published]
    allowed(zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version('0.3.0') }, { built: next, releases }))
    allowed(zoo.guard('rollback/x', { 'docs/index.html': oldest }, { releases }))
  }
  refused(zoo.guard('rollback/x', { 'docs/index.html': unpublished }, { releases: [...others(250), ...published] }), /No published release/)
})
test('the guard runs from main, with nothing from the pull request and nothing to steal', () => {
  const workflow = readFileSync(new URL('workflows/live-game.yml', import.meta.url), 'utf8').replace(/^ *#.*$/gm, '')
  assert.match(workflow, /^on:\n {2}pull_request_target:\n {4}branches: \[main\]\npermissions:\n {2}contents: read\njobs:$/m)
  assert.equal(workflow.match(/permissions:/g).length, 1)
  assert.doesNotMatch(workflow, /secrets\.|\bwrite\b|\bref:|repository:|cache:/)
  assert.equal(workflow.match(/actions\/checkout@/g).length, 1)
  assert.match(workflow, /persist-credentials: false/)
  // Names and titles from a pull request may hold anything, so only its commit goes into the script, and never as code.
  assert.deepEqual(workflow.match(/\$\{\{.*?\}\}/g), ['${{ github.token }}', '${{ github.event.pull_request.head.sha }}', '${{ runner.temp }}'])
  assert.doesNotMatch(workflow, /run:.*\$\{\{/)
  assert.doesNotMatch(readFileSync(new URL('check-release.sh', import.meta.url), 'utf8').replace(/^ *#.*$/gm, ''), /git (checkout|switch|restore|reset|worktree|merge |pull)/)
})
test('a release version is three plain numbers', t => {
  const zoo = repository(t)
  for (const number of ['0.3.0-beta.1', '0.3', '0.3.0.1', 'v0.3.0', '0.03.0', '0.3.0+x', 'next', '']) {
    refused(zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version(number) }, { built: next }), /not a version for players/)
  }
})
test('a release is blocked unless the save test shows it can be undone', t => {
  const zoo = repository(t)
  const fine = zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version('0.3.0') }, { built: next })
  allowed(fine)
  assert.equal(fine.calls, 'dist/pull-request.html docs/index.html\n' + next + live, 'It must compare the new game with the one it replaces.')
  for (const [why, env] of Object.entries(unproven)) { const result = zoo.judge('release/x', env); assert.notEqual(result.status, 0, 'Allowed although ' + why); assert.match(result.says, /could not be undone/, why) }
})
test('a release waits until the game it replaces is published', t => {
  const zoo = repository(t)
  const go = releases => zoo.guard('release/x', { 'docs/index.html': next, ...zoo.version('0.3.0') }, { built: next, releases })
  allowed(go(published))
  const first = release('v0.1.0', oldest)
  // A rollback would refuse each of these, so the release must too.
  for (const [why, more] of Object.entries({
    'nothing': [], 'a draft': [release('v0.2.0', live, { draft: true })], 'a prerelease': [release('v0.2.0', live, { prerelease: true })],
    'a beta': [release('v0.2.0-beta.1', live)], 'another game': [release('v0.2.0', unpublished)], 'no file': [release('v0.2.0')]
  })) { const result = go([...more, first]); assert.notEqual(result.status, 0, 'Allowed with ' + why); assert.match(result.says, /not in a published release/, why); assert.equal(result.calls, '', 'It should stop before the long test.') }
  refused(go('not an answer'), /./)
  refused(go(null), /Could not read the published releases/)
})
test('from the 0.2.0 catch-up to the next release and back', t => {
  const zoo = repository(t)
  const draft = [release('v0.2.0', live, { draft: true }), release('v0.1.0', oldest)]
  // The catch-up gives the live game its number and leaves the game alone, so there is nothing to undo.
  zoo.commit({ ...zoo.version('0.1.1') })
  allowed(zoo.guard('any-name', { ...zoo.version('0.2.0') }, { releases: draft.slice(1) }))
  zoo.merge()
  const release3 = releases => zoo.guard('release/0.3.0', { 'docs/index.html': next, ...zoo.version('0.3.0') }, { built: next, releases })
  refused(release3(draft), /not in a published release/)
  allowed(release3(published))
  // Merge it. While its own release is still a draft, going back must work and going on must not.
  zoo.merge()
  const waiting = [release('v0.3.0', next, { draft: true }), ...published]
  allowed(zoo.guard('rollback/0.2.0', { 'docs/index.html': live }, { releases: waiting }))
  refused(zoo.guard('release/0.4.0', { 'docs/index.html': unpublished, ...zoo.version('0.4.0') }, { built: unpublished, releases: waiting }), /not in a published release/)
})
test('a rollback goes to a published release that opens current zoos', t => {
  const result = repository(t).guard('rollback/0.1.0', { 'docs/index.html': oldest })
  allowed(result)
  assert.equal(result.calls, 'docs/index.html dist/pull-request.html\n' + live + oldest, 'It must compare the game players have now with the older one.')
})
test('a rollback is refused when nobody published that game', t => {
  const zoo = repository(t)
  const go = releases => zoo.guard('rollback/x', { 'docs/index.html': unpublished }, { releases })
  // On main and naming the right save slot, which is all the first version of this check looked at.
  refused(go(published), /No published release/)
  refused(go([...published, release('v0.1.5', unpublished, { draft: true })]), /No published release/)
  refused(go([...published, release('v0.1.5', unpublished, { prerelease: true })]), /No published release/)
  for (const tag of ['v0.1.5-beta.1', '0.1.5', 'v0.1', 'nightly']) refused(go([release(tag, unpublished), ...published]), /No published release/)
  refused(go([...published, { ...release('v0.1.5'), assets: [{ name: 'Other.html', digest: 'sha256:' + sha(unpublished) }] }]), /No published release/)
  refused(go('not an answer'), /./)
})
test('a rollback is refused when the file was never on main, changes anything else, or would lose part of a zoo', t => {
  const zoo = repository(t)
  refused(zoo.guard('rollback/x', { 'docs/index.html': next }, { releases: [release('v0.1.5', next)] }), /never on main/)
  refused(zoo.guard('rollback/x', { 'docs/index.html': oldest, 'src/x.ts': 'x' }), /may change only these files: docs\/index\.html\./)
  allowed(zoo.guard('rollback/x', { 'docs/index.html': oldest }))
  // The release test above goes through the whole list. Both use the same check.
  for (const why of ['a zoo loses something', 'Playwright is missing', 'it left no report', 'every test was expected to fail', 'Safari was removed']) { const result = zoo.judge('rollback/x', unproven[why]); assert.notEqual(result.status, 0, 'Allowed although ' + why); assert.match(result.says, /lose or give away part of a zoo/, why) }
})
