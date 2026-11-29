// '2027학년도 예측'(추합 참고표) 계산 모듈 — 화면 없이 순수 함수만 둔다(브라우저·Node 공용, parser.js와 같은 방식).
// 계산으로 만든 예상 인원은 내지 않는다. 과거 기록(predict.years)을 학교·군 단위로 정리할 뿐이다.
// 입력 DATA는 app.js loadAll 결과(parseYearSheet → applyVerified → applyGroups)를 그대로 쓴다.
(function (root) {
  'use strict';

  // 주차 공통 칸: 1~8주차 + 이후(9주차 이상도 '이후'로 모은다)
  const BUCKETS = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'after'];
  const BLABEL = ['1주', '2주', '3주', '4주', '5주', '6주', '7주', '8주', '이후'];
  const bucketOf = w => w.after || w.week > 8 ? 'after' : 'w' + w.week;

  // 통계용 인원 = 첫 숫자 n + 괄호 안 특별 s. 지역인재는 첫 숫자에 들어 있어 더하지 않는다.
  const count = v => (v && v.n != null) ? v.n + (v.special || 0) : null;
  const isGuess = v => !!(v && (v.guess || /내외/.test(v.raw || '')));

  // 표에 띄울 풀이(툴팁)
  function explain(v) {
    if (!v || v.n == null) return '';
    const parts = [];
    if (v.lawSplit) parts.push(`법학 ${v.lawSplit.law}·비법학 ${v.lawSplit.non}`);
    if (v.special) parts.push(`일반 ${v.n}${v.local ? `(지역인재 ${v.local} 포함)` : ''} + 특별 ${v.special} = ${count(v)}`);
    return parts.join(' / ');
  }

  // 한 학년도의 공통 칸별 인원(값이 하나도 없으면 null)
  function weekVals(d, s, g) {
    const o = {}; BUCKETS.forEach(b => { o[b] = 0; });
    let any = false;
    d.weeks.forEach(w => {
      const c = count(s.weeks[w.key] && s.weeks[w.key][g]);
      if (c != null) { o[bucketOf(w)] += c; any = true; }
    });
    return any ? o : null;
  }

  // 누적 비율과 포함 여부(주차 합이 총계의 80~120%일 때만)
  function finish(r, wk) {
    if (!wk) return r;
    const sum = BUCKETS.reduce((a, k) => a + wk[k], 0);
    let acc = 0;
    r.weekSum = sum;
    r.cum = BUCKETS.map(k => (acc += wk[k]));
    r.pct = r.cum.map(c => sum ? Math.round(c / sum * 100) : null);
    const ratio = r.count ? sum / r.count : null;
    r.included = sum > 0 && ratio != null && ratio >= 0.8 && ratio <= 1.2;
    return r;
  }

  // 학교·군·학년도 1칸. g = '가군' | '나군' | '합계'
  function rowFor(d, s, g, note) {
    const base = { year: d ? d.year : null, note: note || '' };
    if (!d || !s) return Object.assign(base, { empty: true });
    // 가·나 통합으로 뽑은 해: 가군·나군 표에서는 회색 줄로만 두고 통계에서 뺀다
    if (g !== '합계' && s.combined) {
      const v = s.total['통합'];
      return Object.assign(base, { combined: true, raw: v.raw, count: count(v), verified: !!v.verified });
    }
    if (g === '합계' && !s.combined) {
      const a = s.total['가군'], b = s.total['나군'];
      if (!(a && a.raw && b && b.raw)) return Object.assign(base, { empty: true });
      const ca = count(a), cb = count(b);
      const wa = weekVals(d, s, '가군'), wb = weekVals(d, s, '나군');
      const wk = (wa || wb) ? BUCKETS.reduce((o, k) => (o[k] = ((wa || {})[k] || 0) + ((wb || {})[k] || 0), o), {}) : null;
      return finish(Object.assign(base, {
        raw: `가 ${a.raw} + 나 ${b.raw}`, parts: [a, b],
        count: ca != null && cb != null ? ca + cb : null,
        n: ca != null && cb != null ? a.n + b.n : null, special: (a.special || 0) + (b.special || 0),
        verified: !!(a.verified && b.verified), plus: a.plus || b.plus, guess: isGuess(a) || isGuess(b),
        tip: [explain(a) && '가군 ' + explain(a), explain(b) && '나군 ' + explain(b)].filter(Boolean).join(' / ')
      }), wk);
    }
    const key = g === '합계' ? '통합' : g;
    const v = s.total[key];
    if (!v || !v.raw) return Object.assign(base, { empty: true });
    return finish(Object.assign(base, {
      raw: v.raw, count: count(v), n: v.n, special: v.special || 0,
      verified: !!v.verified, plus: v.plus, guess: isGuess(v), tip: explain(v), combinedYear: !!s.combined
    }), weekVals(d, s, key));
  }

  // 학교의 군 선택지: 가만 / 나만 / 가·나 분할은 가군·나군·합계
  const groupOptions = kind => kind === 'A' ? ['가군'] : kind === 'B' ? ['나군'] : kind === 'AB' ? ['가군', '나군', '합계'] : [];

  // 기본 군: 범위 안에서 통합한 해가 2개 이상이면 '합계'(동아대), 아니면 첫 선택지
  function defaultGroup(DATA, school, kind, cfg) {
    const opts = groupOptions(kind);
    const comb = cfg.years.filter(y => { const s = DATA[y] && DATA[y].schools.find(x => x.school === school); return s && s.combined; }).length;
    return comb >= 2 && opts.includes('합계') ? '합계' : opts[0];
  }

  // 학교·군 하나의 연도별 줄 + 통계 + 진행 속도 평균
  function summarize(DATA, school, g, cfg) {
    const rows = cfg.years.map(y => {
      const d = DATA[y];
      const s = d && d.schools.find(x => x.school === school);
      const r = rowFor(d, s, g, ((cfg.notes || {})[y] || {})[school]);
      r.year = y;
      return r;
    });
    const use = rows.filter(r => !r.empty && !r.combined && r.count != null);
    let stat = null;
    if (use.length) {
      const min = use.reduce((m, r) => r.count < m.count ? r : m), max = use.reduce((m, r) => r.count > m.count ? r : m);
      const avg = use.reduce((a, r) => a + r.count, 0) / use.length;
      stat = {
        min: { v: min.count, year: min.year, plus: !!min.plus }, max: { v: max.count, year: max.year, plus: !!max.plus },
        avg, n: use.length, vf: use.filter(r => r.verified).length, flag: use.some(r => r.plus || r.guess)
      };
    }
    const inc = rows.filter(r => r.included);
    const avgPct = inc.length >= 2 ? BUCKETS.map((_, i) => Math.round(inc.reduce((a, r) => a + r.pct[i], 0) / inc.length)) : null;
    return { school, group: g, rows, stat, inc: inc.length, avgPct };
  }

  // 결원 보충 한도(학교 전체): a = 2026학년도까지(10%), b = 2027학년도부터(7%, 정원 50명 이하 +1), 소수점 내림
  function supplementCap(q, sup) {
    if (!q || !sup) return null;
    const bonus = sup.smallBonus && q <= sup.smallBonus.maxQuota ? sup.smallBonus.add : 0;
    return { q, a: Math.floor(q * sup.before + 1e-9), b: Math.floor(q * sup.after + 1e-9) + bonus, bonus };
  }

  // 올해(2027 탭 등) 누적: 값이 있는 가장 늦은 공통 칸까지의 누적 인원
  function currentProgress(d, s, g) {
    if (!d || !s) return null;
    const key = g === '합계' ? (s.combined ? ['통합'] : ['가군', '나군']) : (s.combined ? null : [g]);
    if (!key) return null;
    const o = {}; BUCKETS.forEach(b => { o[b] = 0; });
    let last = -1;
    d.weeks.forEach(w => key.forEach(k => {
      const c = count(s.weeks[w.key] && s.weeks[w.key][k]);
      if (c != null) { const b = bucketOf(w); o[b] += c; last = Math.max(last, BUCKETS.indexOf(b)); }
    }));
    if (last < 0) return null;
    let acc = 0;
    const cum = BUCKETS.map(k => (acc += o[k]));
    return { k: last, label: BLABEL[last], cum: cum[last] };
  }

  const api = { BUCKETS, BLABEL, bucketOf, count, isGuess, explain, weekVals, rowFor, groupOptions, defaultGroup, summarize, supplementCap, currentProgress };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Predict = api;
})(this);
