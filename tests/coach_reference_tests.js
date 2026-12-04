// Check the uploaded coach catalogue stays linked to its unmodified references.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'tools/web_preview3d.html'), 'utf8');
const report = fs.readFileSync(path.join(root, 'docs/research/user_coach_references_2026-12-04.md'), 'utf8');
const entries = [...html.matchAll(/\['((?:3[6-9]|4[0-7])_coach_[^']+\.jpg)', '[^']+', 'coach'/g)];
assert.strictEqual(entries.length, 12, '12 distinct coach references in the gallery');
assert.strictEqual(new Set(entries.map(match => match[1])).size, 12, 'no duplicate gallery files');
for (const [, name] of entries) {
  const bytes = fs.readFileSync(path.join(root, 'assets/reference_blueprints', name));
  assert.strictEqual(bytes[0], 0xff, `${name} is JPEG`);
  assert.strictEqual(bytes[1], 0xd8, `${name} is JPEG`);
  const hash = crypto.createHash('sha256').update(bytes).digest('hex');
  assert(report.includes(`| [${name}](../../assets/reference_blueprints/${name}) |`), `${name} indexed`);
  assert(report.includes(`\`${hash}\``), `${name} matches its recorded hash`);
}
console.log('PASS: 12 coach reference images indexed, byte hashes match, and gallery entries exist');
