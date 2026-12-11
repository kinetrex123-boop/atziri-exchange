// Usage : node tools/atziri-regex-armes-1.0.mjs <atziri-regex.html> [autre.html ...]
// Mods des 18 classes d'armes PoE2 1.0 (poe2db.tw, 11 déc 2026), remplacés par clé ; retire "pas encore sorti".
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const b64 = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'atziri-regex-armes-1.0.b64'), 'utf8').replace(/\s+/g, '')
const NEW = JSON.parse(zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8'))
for (const f of process.argv.slice(2)) {
  const lines = fs.readFileSync(f, 'utf8').split('\n')
  const i = lines.findIndex(l => l.startsWith('const ITEMS = '))
  if (i < 0) { console.error('ITEMS introuvable :', f); process.exitCode = 1; continue }
  const s = lines[i]; const D = JSON.parse(s.slice(s.indexOf('{')).replace(/;\s*$/, ''))
  let n = 0
  for (const c of D.cats) for (const sb of c.subs) if (NEW[sb.key]) { sb.mods = NEW[sb.key].mods; sb.soon = false; n++ }
  lines[i] = 'const ITEMS = ' + JSON.stringify(D) + ';'
  fs.writeFileSync(f, lines.join('\n'))
  console.log(f, ':', n, 'classes mises à jour')
}
