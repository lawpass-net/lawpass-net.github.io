// 구글 시트 → 저장본(data/YYYY.csv)과 빨간 글자 목록(data/verified.json)을 다시 만든다.
//
// 입력: Google Sheets API spreadsheets.get 결과 JSON (includeGridData=true)
//   ranges: 각 연도 탭 'YYYY학년도'!A1:AP80
//   fields: sheets.properties.title,
//           sheets.data.rowData.values.formattedValue,
//           sheets.data.rowData.values.effectiveFormat.textFormat.foregroundColorStyle,
//           sheets.data.rowData.values.textFormatRuns
//   (Claude 세션에서는 Google Sheets 커넥터 get_spreadsheet로 받으면 결과가 파일로 저장된다)
//
// 사용: node scripts/sync-from-sheet.mjs <spreadsheets.get 결과 JSON 경로>
//   - 결과가 {"content": {...}} 형태로 감싸져 있어도 된다.
//   - 빨간 글자 = 정보공개청구로 확인한 값. 칸 전체가 빨갛거나 첫 숫자가 빨간색이면 그 칸을 확인값으로 본다.
//   - 칸 일부만 빨간색이면 빨간 글자 구간을 verified.json의 연도 아래 _spans에 따로 적는다(화면은 그 구간만 빨갛게 칠한다).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../js/parser.js');

const src = process.argv[2];
if (!src) { console.error('사용: node scripts/sync-from-sheet.mjs <JSON 경로>'); process.exit(1); }
let j = JSON.parse(readFileSync(src, 'utf8'));
if (j.content) j = j.content;

const isRed = c => { const r = (c && c.rgbColor) || {}; return (r.red || 0) > 0.6 && (r.green || 0) < 0.4 && (r.blue || 0) < 0.4; };
const csvCell = v => /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;

const verified = {};
for (const sh of j.sheets) {
  const year = parseInt(sh.properties.title, 10);
  if (!year) continue;
  const rows = (sh.data[0].rowData || []).map(r => (r.values || []).map(c => c.formattedValue || ''));
  const width = Math.max(...rows.map(r => r.length));
  writeFileSync(`data/${year}.csv`, rows.map(r => r.concat(Array(width - r.length).fill('')).map(csvCell).join(',')).join('\n') + '\n');

  // 빨간 셀 위치와 글자별 빨강 여부(runs의 startIndex 기준, 칸 전체 색이 기본)
  const red = new Map();   // '행,열' → 글자마다 true/false
  (sh.data[0].rowData || []).forEach((r, i) => (r.values || []).forEach((c, k) => {
    if (!c.formattedValue || k < 2) return;
    const t = c.formattedValue;
    const base = c.effectiveFormat && c.effectiveFormat.textFormat && c.effectiveFormat.textFormat.foregroundColorStyle;
    const mask = Array(t.length).fill(isRed(base));
    const runs = c.textFormatRuns || [];
    runs.forEach((x, n) => {
      const f = x.format && x.format.foregroundColorStyle;
      const a = x.startIndex || 0, b = n + 1 < runs.length ? (runs[n + 1].startIndex || 0) : t.length;
      for (let p = a; p < b && p < t.length; p++) mask[p] = f ? isRed(f) : isRed(base);
    });
    if (mask.some(Boolean)) red.set(i + ',' + k, { t, mask });
  }));
  // 화면 글자(parser가 다듬은 값)에 맞춰 빨간 구간을 다시 잰다. collapse = 비고처럼 연속 공백을 하나로 줄인 값
  const shape = (m, collapse) => {
    let out = '', mk = [];
    for (let p = 0; p < m.t.length; p++) {
      const ch = m.t[p];
      if (collapse && /\s/.test(ch)) { if (/\s$/.test(out)) continue; out += ' '; mk.push(m.mask[p]); continue; }
      out += ch; mk.push(m.mask[p]);
    }
    const lead = out.length - out.trimStart().length, len = out.trim().length;
    mk = mk.slice(lead, lead + len); out = out.trim();
    const spans = [];
    mk.forEach((v, p) => { if (!v) return; const l = spans[spans.length - 1]; if (l && l[1] === p) l[1] = p + 1; else spans.push([p, p + 1]); });
    const solid = [...out].every((ch, p) => mk[p] || /\s/.test(ch));
    const fd = out.search(/\d/);
    // 확인값(그래프 빨간 막대·확인값 표시) = 칸 전체가 빨강이거나 첫 숫자가 빨강
    return { verified: solid || (fd >= 0 ? mk[fd] : true), spans: solid ? null : spans };
  };

  // 위치를 학교·칸 이름으로 바꾼다(시트 행이 밀려도 유지되도록)
  const d = P.parseYearSheet(P.parseCSV(readFileSync(`data/${year}.csv`, 'utf8')), year);
  const res = {}, part = {};
  let nPart = 0;
  d.schools.forEach(s => {
    const keys = [], sp = {};
    const add = (key, pos, collapse) => {
      const m = red.get(pos); if (!m) return;
      const r = shape(m, collapse);
      if (r.verified) keys.push(key);
      if (r.spans && r.spans.length) { sp[key] = r.spans; nPart++; }
    };
    for (const g of ['가군', '나군']) {
      if (s.total[g].raw) add('total|' + g, s.total[g].pos, false);
      for (const [k, w] of Object.entries(s.weeks)) if (w[g] && w[g].raw) add(k + '|' + g, w[g].pos, false);
    }
    if (s.note) add('note', s.notePos, true);
    if (keys.length) res[s.school] = keys;
    if (Object.keys(sp).length) part[s.school] = sp;
  });
  // _spans: 칸 일부만 빨간 경우의 빨간 글자 구간 [시작, 끝) — 학교 → 칸 이름 → 구간 목록
  if (Object.keys(part).length) res._spans = part;
  if (Object.keys(res).length) verified[year] = res;
  console.log(`${year}: 저장본 ${rows.length}행, 확인값 ${Object.entries(res).filter(([k]) => k !== '_spans').reduce((a, [, k]) => a + k.length, 0)}칸, 일부 빨강 ${nPart}칸`);
}
writeFileSync('data/verified.json', JSON.stringify(verified, null, 1) + '\n');
console.log('data/verified.json 저장');
