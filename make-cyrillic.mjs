// kaa-latn.js -> kaa-cyrl.js (qaraqalpaq-tili plaginindegi check.mjs --to-kirill arqalı).
// Isletiw: node tools/make-cyrillic.mjs <qaraqalpaq-tili repozitoriyi papkası>
// Repozitoriydi alıw: git clone https://github.com/alibekembergenovv-byte/qaraqalpaq-tili
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = process.argv[2];
if (!repo) { console.error('Paydalanıw: node tools/make-cyrillic.mjs <qaraqalpaq-tili papkası>'); process.exit(1); }
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '../js/i18n/kaa-latn.js');
const out = path.join(here, '../js/i18n/kaa-cyrl.js');
const checker = path.join(repo, 'skills/qaraqalpaq-tili/scripts/check.mjs');
const KEEP = new Set(['appName', 'splash_signature', 'currency_code']); // brend hám kod ózgermeydi
const conv = (s) => execFileSync('node', [checker, '--to-kirill', s], { encoding: 'utf8' }).trim();

const lines = [];
for (const line of fs.readFileSync(src, 'utf8').split('\n')) {
  const m = line.match(/^(\s*)(\w+): '(.*)',\s*$/);
  if (!m) continue;
  const [, ind, key, val] = m;
  const v = KEEP.has(key) || /[Ѐ-ӿ]/.test(val) ? val : conv(val);
  lines.push(`${ind}${key}: '${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}',`);
}
fs.writeFileSync(out, `// Avtomat jasalǵan (tools/make-cyrillic.mjs). Qolda ózgertpeń: kaa-latn.js di ózgertip, qaytadan isletiń.\nexport const cyrl = {\n${lines.join('\n')}\n};\n`);
console.log(`Tayar: ${lines.length} jol -> ${out}`);
