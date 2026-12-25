// Only bundle the clean Vite build. Never read a browser profile or a save file.
import { readFileSync, writeFileSync } from 'node:fs'
import { ok } from 'node:assert/strict'
import { createHash } from 'node:crypto'

const read = path => readFileSync(path, 'utf8')
const page = read('dist/index.html')
const script = /<script\b[^>]*\bsrc="(\/assets\/[\w.-]+\.js)"[^>]*><\/script>/
const style = /<link\b[^>]*\bhref="(\/assets\/[\w.-]+\.css)"[^>]*>/
const js = page.match(script)
const css = page.match(style)
ok(js && css, 'Expected one JavaScript bundle and one stylesheet')
const code = read('dist' + js[1]).replace(/<\/script/gi, '<\\/script')
const shell = page
  .replace('<html lang="en">', () => '<html lang="en">\n<!--\n' + read('LICENSE') + '-->')
  .replace(style, () => '<style>' + read('dist' + css[1]) + '</style>')
  .replace(script, '')
// Vite inlines the one tab icon. Keep rejecting all other asset links.
const favicon = /<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,[^"<>]+">/
ok(favicon.test(shell), 'Expected an inline SVG favicon')
ok(!/<(?:script|link|img)\b[^>]*(?:src|href)\s*=|<script\b[^>]*\bid=["']starter["']/i.test(shell.replace(favicon, '')), 'Unexpected external asset or embedded save')
// Let the page run only this script and never contact a server.
const hash = createHash('sha256').update(code).digest('base64')
const policy = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; media-src data:; base-uri 'none'; form-action 'none'`
const locked = shell.replace('<meta charset="utf-8">', tag => tag + '\n  <meta http-equiv="Content-Security-Policy" content="' + policy + '">')
ok(locked !== shell, 'Expected a place for the content security policy')
const html = locked.replace('</body>', () => '<script type="module">' + code + '</script>\n</body>')
ok(!/data:(?:audio|image)\/[\w.+-]+;base64,[a-z0-9+/]{32}/i.test(html), 'Unexpected embedded media')
writeFileSync('dist/My-Zoo.html', html)
console.log('Offline game ready in dist/My-Zoo.html')
