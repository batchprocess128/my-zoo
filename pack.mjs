// Only bundle the clean Vite build. Never read a browser profile or a save file.
import { readFileSync, writeFileSync } from 'node:fs'
import { ok } from 'node:assert/strict'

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
ok(!/<(?:script|link|img)\b[^>]*(?:src|href)\s*=|<script\b[^>]*\bid=["']starter["']/i.test(shell), 'Unexpected external asset or embedded save')
const html = shell.replace('</body>', () => '<script type="module">' + code + '</script>\n</body>')
ok(!/data:(?:audio|image)\/[\w.+-]+;base64,[a-z0-9+/]{32}/i.test(html), 'Unexpected embedded media')
writeFileSync('dist/My-Zoo.html', html)
console.log('Offline game ready in dist/My-Zoo.html')
