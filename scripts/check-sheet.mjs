// 시트 JSON(scripts/xlsx-to-sheet-json.py가 만든 것)이 멀쩡한지 점검한다. 이상하면 실패(exit 1)로 끝나
// .github/workflows/sheet-sync.yml이 저장본(data/*.csv·verified.json)을 덮어쓰지 않는다.
// 사용: node scripts/check-sheet.mjs <시트 JSON>
// - 탭 = js/config.js의 years('YYYY학년도')와 정확히 같아야 한다.
// - 탭마다 '학교명' 머리글이 있고, 해석한 학교 행이 20개 이상이어야 한다.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../js/parser.js');

const src = process.argv[2];
if (!src) { console.error('사용: node scripts/check-sheet.mjs <시트 JSON>'); process.exit(1); }
globalThis.window = {};
eval(readFileSync('js/config.js', 'utf8'));
const years = window.SITE_CONFIG.years.map(y => y.year);
const fail = m => { console.error('저장하지 않음:', m); process.exit(1); };
let j;
try { j = JSON.parse(readFileSync(src, 'utf8')); } catch (e) { fail('JSON을 읽지 못했다 ' + e.message); }
const sheets = j.sheets || [];
if (sheets.length !== years.length) fail(`탭 수 ${sheets.length} ≠ ${years.length}`);
const csvCell = v => /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
const seen = new Set();
for (const sh of sheets) {
  const year = parseInt(sh.properties.title, 10);
  if (!years.includes(year) || seen.has(year)) fail('예상하지 않은 탭: ' + sh.properties.title);
  seen.add(year);
  const rows = ((sh.data && sh.data[0] && sh.data[0].rowData) || []).map(r => (r.values || []).map(c => c.formattedValue || ''));
  if (!rows.some(r => r.some(v => /^학교명/.test(v.replace(/\s/g, ''))))) fail(`${year}: '학교명' 머리글이 없다`);
  let d;
  try { d = P.parseYearSheet(P.parseCSV(rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n'), year); }
  catch (e) { fail(`${year}: 해석 오류 ${e.message}`); }
  if (!d || !d.schools || d.schools.length < 20) fail(`${year}: 학교 행이 ${d && d.schools ? d.schools.length : 0}개뿐이다`);
  console.log(`${year}: 학교 ${d.schools.length}개 확인`);
}
console.log('시트 점검 통과');
