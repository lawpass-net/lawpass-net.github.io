// '2027학년도 예측' 계산 점검: 저장본 CSV(data/YYYY.csv)를 app.js와 같은 규칙으로 읽어 js/predict.js로 센다.
// 실행(저장소 루트): node scripts/check-predict.js          → 요약표
//                    node scripts/check-predict.js --json   → 학교·군별 값(JSON, 화면 ?predictcheck=1 출력과 비교용)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const P = require(path.join(ROOT, 'js/parser.js'));
const PR = require(path.join(ROOT, 'js/predict.js'));
global.window = {}; eval(fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8'));
const C = window.SITE_CONFIG, CFG = C.predict;
const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/verified.json'), 'utf8'));

// ---- app.js applyVerified·applyGroups와 같은 규칙(고치면 함께 고친다) ----
function applyVerified(d) {
  const v = V[d.year] || {};
  d.schools.forEach(s => {
    const sp = (v._spans || {})[s.school] || {};   // 칸 일부만 빨간 경우: 빨간 글자 구간 [시작, 끝)
    Object.entries(sp).forEach(([k, r]) => {
      if (k === 'note') { s.noteSpans = r; return; }
      const [key, g] = k.split('|');
      const c = key === 'total' ? s.total[g] : (s.weeks[key] || {})[g];
      if (c) c.spans = r;
    });
    (v[s.school] || []).forEach(k => {
    if (k === 'note') { s.noteVerified = true; return; }
    const [key, g] = k.split('|');
    const c = key === 'total' ? s.total[g] : (s.weeks[key] || {})[g];
    if (c) c.verified = true;
  });
  });
  return d;
}
function applyGroups(d) {
  const over = (C.groupsByYear || {})[d.year] || {};
  d.schools.forEach(s => {
    const g = over[s.school] || (C.groups || {})[s.school];
    s.kind = g || '';
    const has = k => (s.total[k] && s.total[k].raw) || Object.values(s.weeks).some(w => w[k] && w[k].raw);
    if (g === 'AB') {
      const tA = !!(s.total['가군'] && s.total['가군'].raw), tB = !!(s.total['나군'] && s.total['나군'].raw);
      if (tA !== tB) {
        const src = tA ? '가군' : '나군', oth = tA ? '나군' : '가군';
        s.total['통합'] = s.total[src];
        Object.values(s.weeks).forEach(w => { w['통합'] = (w[src] && w[src].raw) ? w[src] : w[oth]; });
        s.combined = true; s.groups = ['통합'];
      }
      return;
    }
    if (g !== 'A' && g !== 'B') return;
    const to = g === 'A' ? '가군' : '나군', from = g === 'A' ? '나군' : '가군';
    if (!has(to) && has(from)) {
      [s.total[to], s.total[from]] = [s.total[from], s.total[to]];
      Object.values(s.weeks).forEach(w => { [w[to], w[from]] = [w[from], w[to]]; });
    }
    s.groups = has(to) ? [to] : [];
  });
  return d;
}

const DATA = {};
CFG.years.forEach(y => {
  DATA[y] = applyGroups(applyVerified(P.parseYearSheet(P.parseCSV(fs.readFileSync(path.join(ROOT, `data/${y}.csv`), 'utf8')), y)));
});

const schools = Object.keys(C.groups).sort((a, b) => a.localeCompare(b, 'ko'));
const out = {};
schools.forEach(name => {
  out[name] = { cap: PR.supplementCap(CFG.quota[name], CFG.supplement), def: PR.defaultGroup(DATA, name, C.groups[name], CFG), groups: {} };
  PR.groupOptions(C.groups[name]).forEach(g => {
    const r = PR.summarize(DATA, name, g, CFG), st = r.stat;
    out[name].groups[g] = {
      rows: r.rows.map(x => x.empty ? `${x.year}:없음` : `${x.year}:${x.combined ? '통합' : ''}${x.count}${x.plus ? '+' : ''}${x.verified ? 'V' : ''}${x.cum ? (x.included ? '/w' : '/x') : ''}`),
      min: st && st.min.v, avg: st && Math.round(st.avg * 10) / 10, max: st && st.max.v, n: st ? st.n : 0, vf: st ? st.vf : 0, inc: r.inc, w1: r.avgPct && r.avgPct[0]
    };
  });
});

if (process.argv.includes('--json')) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }

// 1) 결보 한도 합계(기획서 4.8절: 200 → 137)
const caps = schools.map(n => out[n].cap);
console.log(`결보 한도 합계: 정원 ${caps.reduce((a, c) => a + c.q, 0)} / 10% ${caps.reduce((a, c) => a + c.a, 0)} / 7% ${caps.reduce((a, c) => a + c.b, 0)}`);

// 2) 기획서 3절 집계를 첫 숫자 기준으로 다시 센다
console.log('\n학년도 | 총계 칸 | 확인값 | 주차 합 80~120% / 주차 없음 / 80% 미만 / 120% 초과');
CFG.years.slice().reverse().forEach(y => {
  let tot = 0, vf = 0, ok = 0, none = 0, lo = 0, hi = 0;
  DATA[y].schools.forEach(s => {
    const gs = s.combined ? ['통합'] : ['가군', '나군'];
    gs.forEach(g => {
      const v = s.total[g]; if (!v || !v.raw) return;
      tot++; if (v.verified) vf++;
      const wk = PR.weekVals(DATA[y], s, g);
      if (!wk) { none++; return; }
      const sum = PR.BUCKETS.reduce((a, k) => a + wk[k], 0), c = PR.count(v);
      const ratio = c ? sum / c : 0;
      if (ratio >= 0.8 && ratio <= 1.2) ok++; else if (ratio < 0.8) lo++; else hi++;
    });
  });
  console.log(`${y} | ${tot} | ${vf} | ${ok} / ${none} / ${lo} / ${hi}`);
});

// 3) 학교·군별 요약
console.log('\n학교 군 | 연도별(V=확인값, /w=진행 속도 포함, /x=제외) | 최소 평균 최대 | 기록·확인 | 1주차 평균% | 결보 a→b');
schools.forEach(n => Object.entries(out[n].groups).forEach(([g, r]) => {
  console.log(`${n} ${g}${out[n].def === g ? '*' : ''} | ${r.rows.join(' ')} | ${r.min ?? '-'} ${r.avg ?? '-'} ${r.max ?? '-'} | ${r.n}·${r.vf} | ${r.w1 ?? '-'} | ${out[n].cap.a}→${out[n].cap.b}`);
}));
