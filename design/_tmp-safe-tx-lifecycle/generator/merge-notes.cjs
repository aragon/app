// notes/out/row*.json -> gen/notes.json (frame notes) and logic.js `differs` (the panel's ◆ line)
const fs = require('fs'); const D = '/tmp/claude-0/s/977602602720/scratchpad/';
const out = {}; for (const f of fs.readdirSync(D + 'notes/out').filter((f) => /^row\d\.json$/.test(f))) Object.assign(out, JSON.parse(fs.readFileSync(D + 'notes/out/' + f, 'utf8')));
const rows = JSON.parse(fs.readFileSync(__dirname + '/rows.json')); const ids = rows.flat();
const missing = ids.filter((id) => !out[id] || !out[id].note || !out[id].differs); if (missing.length) throw new Error('missing ' + missing);
const bad = ids.filter((id) => /\b(he|his|him|she|her|hers)\b/i.test(out[id].note + ' ' + out[id].differs)); if (bad.length) throw new Error('pronouns in ' + bad);
let L = fs.readFileSync(__dirname + '/logic.js', 'utf8');
for (const id of ids) {
  const re = new RegExp("(\\{ id: '" + id + "', base: (?:null|\"\\w+\"), vary: \\[[^\\]]*\\], differs: )\"(?:[^\"\\\\]|\\\\.)*\"");
  if (!re.test(L)) throw new Error('no differs for ' + id);
  L = L.replace(re, (m, a) => a + JSON.stringify(out[id].differs));
}
fs.writeFileSync(__dirname + '/logic.js', L);
fs.writeFileSync(__dirname + '/notes.json', JSON.stringify(out, null, 1));
console.log('merged', ids.length);
