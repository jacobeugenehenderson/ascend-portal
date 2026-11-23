#!/usr/bin/env node
// host-contract.mjs — CodeDesk encodes the address its host gives it, and nothing else.
//
// WHAT IT PROTECTS: the host contract in codedesk-host.js's header ("MUST NEVER"). A host (the
// Ward's QR Studio, any app that prints cards) frames CodeDesk and posts the ONE address a card
// must encode; window.CODEDESK_HOST_ADDRESS holds it, and the one buildText() that runs —
// qr_sync_pipeline.js's — must return it verbatim. If that breaks, a printed card carries the
// URL field, a UTM, or staging's own address instead of the town's, and a printed card can't be
// updated. Claim (2) is the one that guards it; it was blind until 2026-11-23, when it checked
// two toolkit copies that the pipeline's copy replaced at load.
//
// The claims, read from the source — nothing is restated here:
//   (1) location.origin builds no payload. Its only legal use is locating CodeDesk's OWN files
//       (the __CODEDESK_BASE_URL__ helper). Any other read fails: a card printed from staging
//       would encode staging, and a printed card cannot be updated.
//   (2) Across every codedesk/qr_*.js file there is EXACTLY ONE buildText definition (zero or
//       more than one fails: a later script's copy silently replaces an earlier one), and its
//       first statement returns the host's address verbatim when one is set — before any field
//       or UTM is read.
//   (3) codedesk-host.js loads after the bootstrapper (it reads embed mode) and before the sync
//       pipeline (which reads window.CODEDESK_HOST), in index.html's script order.
//   (4) CodeDesk holds no town's data: no landmarks/businesses file, no town backend URL.
//
//   From portal/:   node codedesk/checks/host-contract.mjs     exit 0 = holds · 1 = a claim is false
//   It runs from any working directory: ROOT is this file's folder's parent (codedesk/), taken
//   from import.meta.url, never from the cwd.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
if (!statSync(join(ROOT, 'index.html'), { throwIfNoEntry: false }) || !statSync(join(ROOT, 'qr_sync_pipeline.js'), { throwIfNoEntry: false })) {
  console.log(`  ✗ ${ROOT} is not CodeDesk's folder (no index.html / qr_sync_pipeline.js); this check must sit at codedesk/checks/`)
  process.exit(1)
}
const SKIP = new Set(['.git', 'node_modules', 'vendor', 'dist', 'checks'])
const files = []
;(function walk(d) {
  for (const n of readdirSync(d)) {
    if (SKIP.has(n)) continue
    const p = join(d, n)
    if (statSync(p).isDirectory()) walk(p)
    else files.push(p)
  }
})(ROOT)
const src = files.filter((f) => /\.(js|html)$/.test(f))
const read = (f) => readFileSync(f, 'utf8')
let fails = 0
const fail = (m) => { fails++; console.log(`  ✗ ${m}`) }
const pass = (m) => console.log(`  ✓ ${m}`)

// (1)
const bad = []
for (const f of src) {
  const lines = read(f).split('\n')
  lines.forEach((l, i) => {
    if (!/location\.origin/.test(l) || /^\s*(\/\/|\*)/.test(l)) return
    const before = lines.slice(Math.max(0, i - 20), i).join('\n')
    if (!/__CODEDESK_BASE_URL__\s*=/.test(before)) bad.push(`${relative(ROOT, f)}:${i + 1}  ${l.trim()}`)
  })
}
if (bad.length) fail(`location.origin read outside the asset-base helper:\n      ${bad.join('\n      ')}`)
else pass('location.origin is read only to locate CodeDesk\'s own files')

// (2)
// A definition is any non-comment line that declares `function buildText(` or assigns to
// `buildText` / `window.buildText` (an alias counts: it replaces whatever came before).
// `buildText__LEGACY…`, `typeof buildText === …` and calls are not definitions.
const GUARD = /^\s*if \(typeof window\.CODEDESK_HOST_ADDRESS === 'string'\) return window\.CODEDESK_HOST_ADDRESS;\s*$/
const isComment = (l) => /^\s*(\/\/|\/\*|\*)/.test(l)
const isDef = (l) => /\bfunction\s+buildText\s*\(/.test(l) ||
  /(?:^|[^\w$.])(?:(?:window|globalThis|self)\.)?buildText\s*=(?!=)/.test(l)
const qrFiles = files.filter((f) => /^qr_.*\.js$/.test(basename(f))).sort()
if (!qrFiles.some((f) => basename(f) === 'qr_sync_pipeline.js')) fail('no qr_sync_pipeline.js among the scanned qr_*.js files — the scan is blind')
const defs = []
for (const f of qrFiles) {
  const lines = read(f).split('\n')
  lines.forEach((l, i) => {
    if (isComment(l) || !isDef(l)) return
    // first statement: the first non-blank, non-comment line after the definition's opening `{`
    const open = l.indexOf('{')
    const rest = open < 0 ? [] : [l.slice(open + 1), ...lines.slice(i + 1, i + 40)]
    const first = rest.find((x) => x.trim() && !isComment(x))
    defs.push({ at: `${relative(ROOT, f)}:${i + 1}`, guarded: open >= 0 && GUARD.test(first || '') })
  })
}
const where = defs.map((d) => d.at).join(', ')
if (defs.length === 0) fail(`found no buildText definition in ${qrFiles.length} qr_*.js file(s) — the parse is blind; fix it before trusting a pass`)
else if (defs.length > 1) fail(`found ${defs.length} buildText definitions (${where}), expected exactly 1 — a later script's copy replaces an earlier one, so a guard in one can be dead`)
else if (!defs[0].guarded) fail(`the one buildText (${where}) does not return the host's address first: its first statement must be the CODEDESK_HOST_ADDRESS guard`)
else pass(`exactly one buildText (${where}) in ${qrFiles.length} qr_*.js files, and it returns the host's address verbatim, first`)

// (3)
const html = read(join(ROOT, 'index.html'))
const at = (name) => html.search(new RegExp(`<script[^>]+src="\\./${name.replace('.', '\\.')}`))
const [boot, host, sync] = ['qr_app-bootstrapper.js', 'codedesk-host.js', 'qr_sync_pipeline.js'].map(at)
if (host < 0) fail('index.html does not load codedesk-host.js')
else if (!(boot < host && host < sync)) fail('codedesk-host.js must load after qr_app-bootstrapper.js and before qr_sync_pipeline.js')
else pass('codedesk-host.js loads between the bootstrapper and the sync pipeline')

// (4)
const townFiles = files.filter((f) => /(^|\/)(landmarks|businesses)\.json$/.test(f)).map((f) => relative(ROOT, f))
const townApi = src.filter((f) => /LSQ_API_URL|getLsqBaseUrl|action=listings/.test(read(f))).map((f) => relative(ROOT, f))
if (townFiles.length || townApi.length) fail(`town data in CodeDesk: ${[...townFiles, ...townApi].join(', ')}`)
else pass('no town\'s data and no town backend')

console.log(fails ? `\n❌ ${fails} claim(s) false` : '\n✅ the host contract holds')
process.exit(fails ? 1 : 0)
