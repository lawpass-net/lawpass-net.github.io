// 검색 노출용 정적 페이지를 만든다: 4개 탭 × (모음 1 + 학교 25) = 104개.
// 주소: config.staticPages.english가 true면 /chuhap/·/khu/chuhap/(영문, 학교 안내 /khu/ 25개 추가), false면 /추합/·/추합/경희대/(한글).
// 실행(저장소 루트): node scripts/build-static.mjs
// - 틀은 index.html을 그대로 쓰고, 페이지마다 head(제목·설명·canonical·og·BreadcrumbList)와 맨 위 요약 카드만 바꾼다.
// - 숫자는 data 파일에서만 읽는다(손으로 적지 않는다). 약칭 표와 만든 탭 목록은 js/config.js의 staticPages 한 곳에 둔다.
// - 화면(그래프·선택)은 app.js가 <html data-static-hash>를 읽어 지금과 같이 그린다.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const SITE = 'https://lawpass.net';
globalThis.window = {};
eval(readFileSync('js/config.js', 'utf8'));
const C = window.SITE_CONFIG, SP = C.staticPages, SHORT = SP.short;
const P = require('../js/parser.js');
const V = JSON.parse(readFileSync('data/verified.json', 'utf8'));
const TPL = readFileSync('index.html', 'utf8');

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SCHOOLS = Object.keys(SHORT).sort((a, b) => a.localeCompare(b, 'ko'));
const url = p => SITE + encodeURI(p);
const EN = SP.english === true || process.env.LP_EN === '1';   // LP_EN=1 = 로컬 미리 보기
const SHARE = SP.shareButton === true || process.env.LP_SHARE === '1';
// 페이지 주소 한 곳: pth(탭, 학교) — 모든 링크·canonical·sitemap이 이것을 쓴다
const pth = (tab, school) => EN ? (school ? `/${SP.codes[school]}/${SP.dir[tab]}/` : `/${SP.dir[tab]}/`) : (school ? `/${tab}/${SHORT[school]}/` : `/${tab}/`);

// ---------- 추합 자료: app.js applyVerified·applyGroups와 같은 규칙(scripts/check-predict.js에도 같은 코드가 있다. 고치면 함께 고친다) ----------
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
const YEARS = C.years.map(y => y.year).sort((a, b) => b - a);   // 최신부터
const DATA = {};
YEARS.forEach(y => {
  if (existsSync(`data/${y}.csv`)) DATA[y] = applyGroups(applyVerified(P.parseYearSheet(P.parseCSV(readFileSync(`data/${y}.csv`, 'utf8')), y)));
});
const Y0 = Math.min(...Object.keys(DATA).map(Number)), Y1 = Math.max(...Object.keys(DATA).map(Number));
const GL = g => g === '통합' ? '가·나 통합' : g;
const cnt = raw => String(raw).replace(/^(\d+)(\+?)/, (m, n, p) => `${n}명${p ? ' 이상' : ''}`);
// 한 학교의 학년도별 총계 행: [{ year, cells: [{ g, raw, vf }] }]
function chuhapRows(name) {
  return YEARS.filter(y => DATA[y]).map(y => {
    const s = DATA[y].schools.find(x => x.school === name);
    const cells = s ? (s.groups || []).map(g => ({ g, raw: (s.total[g] || {}).raw || '', vf: !!(s.total[g] || {}).verified, spans: (s.total[g] || {}).spans,
      weeks: DATA[y].weeks.map(w => { const v = s.weeks[w.key] && s.weeks[w.key][g]; return v && v.raw ? { k: w.after ? '이후' : w.week + '주', raw: v.raw, vf: !!v.verified, spans: v.spans } : null; }).filter(Boolean) })).filter(c => c.raw) : [];
    return { year: y, cells, note: s ? s.note || '' : '', noteVf: !!(s && s.noteVerified), noteSpans: s && s.noteSpans };
  });
}
// 빨간 글자: 칸 일부만 빨간색이면 그 구간만(app.js redRaw와 같은 규칙)
const red = (t, spans, vf) => {
  if (spans && spans.length) { let h = '', p = 0; spans.forEach(([a, b]) => { h += esc(t.slice(p, a)) + `<span class="vf">${esc(t.slice(a, b))}</span>`; p = b; }); return h + esc(t.slice(p)); }
  return vf ? `<span class="vf">${esc(t)}</span>` : esc(t);
};
const phrase = cells => cells.map(c => `${GL(c.g)} ${cnt(c.raw)}`).join(', ');
const vfText = cells => cells.every(c => c.vf) ? '정보공개청구로 확인한 값이다' : cells.some(c => c.vf) ? '일부는 정보공개청구로 확인한 값이다' : '수험생 제보 값이다';

// ---------- 페이지 틀 ----------
const TABS = {
  '추합': { hash: s => s ? `#chuhap/school/${s}` : '#chuhap', section: 'tab-chuhap', label: '추합 현황' },
  '입결': { hash: s => s ? `#analysis/${anLastYear(s)}/${s}` : `#analysis/compare/${anLastYear()}`, section: 'tab-analysis', label: '입결' },
  '경쟁률': { hash: s => s ? `#compet/school/${s}` : '#compet', section: 'tab-compet', label: '경쟁률' },
  '학교정보': { hash: s => s ? `#schoolinfo/bar/school/${s}` : '#schoolinfo', section: 'tab-schoolinfo', label: '변시 합격률·등록금' }
};
function page({ tab, school, title, desc, card }) {
  const path = pth(tab, school);
  const crumbs = [['Lawpass.net', '/'], [tab, pth(tab)]].concat(school ? [[SHORT[school], path]] : []);
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: url(p) })) };
  let h = TPL;
  const rep = (re, to) => { if (!re.test(h)) throw new Error('틀에서 못 찾음: ' + re); h = h.replace(re, to); };
  rep(/<html lang="ko">/, `<html lang="ko" data-static-path="${esc(path)}" data-static-hash="${esc(TABS[tab].hash(school))}">`);
  rep(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  rep(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  rep(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`);
  rep(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
  rep(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`);
  rep(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`);
  rep(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url(path)}">`);
  rep(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url(path)}">`);
  rep(/<\/head>/, `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`);
  // 정적 페이지의 h1은 요약 카드 제목이다(로고는 h1이 아니다). 로고는 첫 화면(/)으로 간다.
  rep(/<h1 class="brand-h"><a class="brand" href="#chuhap">/, '<div class="brand-h"><a class="brand" href="/">');
  rep(/<\/a><\/h1>/, '</a></div>');
  // 요약 카드 자리: 위쪽 조작 칸·그래프는 첫 화면과 같게 두고, 카드는 아래쪽 같은 성격 표 자리에 둔다.
  //  - 추합 학교 페이지: '연도별 원문' 상자 바로 뒤
  //  - 그 밖: 그 탭 섹션 맨 끝(하단 출처 문구 바로 위). 경쟁률·학교정보는 #competRoot·#schoolinfoRoot 바로 뒤가 된다.
  //  겹치는 화면 표(#schoolHist·#cpHist·.si-hist)는 카드가 보일 때만 숨긴다(app.js syncStatic이 <html class="lp-sum">을 붙이고 css가 숨긴다).
  if (tab === '추합' && school) rep(/<div class="card pad"><h3>연도별 원문<\/h3>.*?<\/table><\/div><\/div>/, m => `${m}\n${card(path)}`);
  else rep(new RegExp(`(<section id="${TABS[tab].section}" class="tab">[\\s\\S]*?)(\\n  </section>)`), (m, a, b) => `${a}\n${card(path)}${b}`);
  return { path, html: h };
}
// 요약 카드 아래 길: 같은 탭 다른 학교 25개, 같은 학교 다른 탭(만든 탭만)
function navLinks(tab, school) {
  const su = url(pth(tab, school));
  const share = school && EN && SHARE ? `<p class="ss-share-row"><button type="button" class="ss-share" data-url="${esc(su)}">🔗 공유 링크 복사</button> <span class="ss-share-u">${esc(su.replace('https://', ''))}</span></p>` : '';
  const others = SCHOOLS.map(s => s === school ? `<b>${esc(SHORT[s])}</b>` : `<a href="${esc(pth(tab, s))}">${esc(SHORT[s])}</a>`).join('');
  // 같은 학교 다른 정보: 큰 카드형 버튼(탭 이름 + 한 줄 설명). 같은 학교 묶음을 먼저, 다른 학교 25개를 다음에 둔다.
  const same = school ? SP.tabs.filter(t => t !== tab).map(t => `<a class="ss-tc" href="${esc(pth(t, school))}"><b>${esc(SHORT[school])} ${esc(TABS[t].label)}</b><small>${esc(TAB_DESC[t] || '')}</small></a>`).join('') : '';
  return share
    + (same ? `<nav class="ss-nav ss-same" aria-label="${esc(SHORT[school])} 다른 정보"><h2 class="ss-k">${esc(SHORT[school])} 다른 정보 보기</h2><div class="ss-cards">${same}</div></nav>` : '')
    + `<nav class="ss-nav" aria-label="다른 학교 ${esc(TABS[tab].label)}"><h2 class="ss-k">다른 학교 ${esc(TABS[tab].label)} 보기</h2><div class="ss-links">${others}</div></nav>`;
}
const TAB_DESC = { '추합': '학년도별 추가합격 인원', '입결': '신입생 LEET·학점·영어', '경쟁률': '원서접수 지원·경쟁률', '학교정보': '회차별 합격률·실질 부담액' };
const crumbNav = (tab, school) => `<nav class="ss-crumb" aria-label="현재 위치"><a href="/">Lawpass.net</a> › ${school ? `<a href="${esc(pth(tab))}">${esc(tab)}</a> › ${esc(SHORT[school])}` : esc(tab)}</nav>`;

// ---------- 추합 ----------
function chuhapSchool(name) {
  const sh = SHORT[name], rows = chuhapRows(name), last = rows.find(r => r.cells.length);
  const s1 = `${name} 법학전문대학원(${sh} 로스쿨)의 ${Y0}~${Y1}학년도 추가합격(추합) 인원을 학년도별로 정리했다.`;
  const s2 = last ? `${last.year}학년도 추합은 ${phrase(last.cells)}이고, ${vfText(last.cells)}.` : '아직 제보된 추합 인원이 없다.';
  const body = rows.map(r => r.cells.length
    ? r.cells.map((c, i) => `<tr>${i === 0 ? `<td rowspan="${r.cells.length}">${r.year}학년도</td>` : ''}<td>${esc(GL(c.g))}</td><td>${red(c.raw, c.spans, c.vf)}</td><td>${c.vf ? '정보공개청구 확인' : '수험생 제보'}</td>`
      + `<td class="ss-wk">${c.weeks.length ? c.weeks.map(w => `${esc(w.k)} ${red(w.raw, w.spans, w.vf)}`).join(' · ') : '·'}</td>`
      + `${i === 0 ? `<td rowspan="${r.cells.length}" class="ss-nt">${red(r.note, r.noteSpans, r.noteVf)}</td>` : ''}</tr>`).join('')
    : `<tr><td>${r.year}학년도</td><td colspan="4" class="ss-none">제보 없음</td><td class="ss-nt">${red(r.note, r.noteSpans, r.noteVf)}</td></tr>`).join('');
  return page({
    tab: '추합', school: name,
    title: `${sh} 로스쿨 추합 현황(${Y0}~${Y1}학년도) · 추가합격 인원 | Lawpass.net`,
    desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('추합', name)}
<h1>${esc(sh)} 로스쿨 추합 현황(${Y0}~${Y1}학년도)</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<div class="scroll"><table class="grid ss-t"><thead><tr><th>학년도</th><th>군</th><th>총계</th><th>구분</th><th>주차별(제보)</th><th>비고</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="ss-note">총계 칸 원문 그대로다(일반전형 인원, 괄호 안은 특별전형·지역인재). <span class="vf">빨간 글자</span>는 박도현 변호사가 정보공개청구로 확인한 값, 검은 글자는 수험생 제보 값이다. 주차별 칸은 그 주에 제보된 추합 인원이다.</p>
<p class="ss-go"><a class="ss-cta" href="#chuhap/predict/${esc(name)}/">${esc(sh)} 2027학년도 추합 참고 기록 보기 ›</a></p>
${navLinks('추합', name)}</article>`
  });
}
function chuhapIndex() {
  const y = Y1, d = DATA[y];
  const body = SCHOOLS.map(name => {
    const s = d.schools.find(x => x.school === name);
    const cells = s ? (s.groups || []).map(g => ({ g, raw: (s.total[g] || {}).raw || '', vf: !!(s.total[g] || {}).verified, spans: (s.total[g] || {}).spans })).filter(c => c.raw) : [];
    const link = `<a href="${esc(pth('추합', name))}">${esc(SHORT[name])}</a>`;
    return cells.length
      ? cells.map((c, i) => `<tr>${i === 0 ? `<td rowspan="${cells.length}">${link}</td>` : ''}<td>${esc(GL(c.g))}</td><td>${red(c.raw, c.spans, c.vf)}</td></tr>`).join('')
      : `<tr><td>${link}</td><td colspan="2" class="ss-none">제보 없음</td></tr>`;
  }).join('');
  const s1 = `25개 로스쿨(법학전문대학원)의 ${Y0}~${Y1}학년도 추가합격(추합) 인원을 학교·학년도별로 정리했다.`;
  const s2 = `학교 이름을 누르면 그 학교의 학년도별 추합 현황으로 간다.`;
  return page({
    tab: '추합', school: null,
    title: `로스쿨 추합 현황 25개교(${Y0}~${Y1}학년도) · 추가합격 인원 | Lawpass.net`,
    desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('추합', null)}
<h1>로스쿨 추합 현황 25개교(${Y0}~${Y1}학년도)</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<details class="ss-more"><summary>${y}학년도 25개교 추합 총계 표 펼치기</summary><div class="scroll"><table class="grid ss-t"><thead><tr><th>학교</th><th>군</th><th>${y}학년도 총계</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="ss-note"><span class="vf">빨간 글자</span>는 정보공개청구로 확인한 값이다.</p></details>
${navLinks('추합', null)}</article>`
  });
}


// ---------- 입결(data/analysis.json): js/analysis.js의 series·rep·학점 단위 규칙과 같다(고치면 함께 고친다) ----------
const AN = JSON.parse(readFileSync('data/analysis.json', 'utf8'));
const anNum = v => { const m = String(v == null ? '' : v).replace(/,/g, '').match(/^-?\d+(\.\d+)?$/); return m ? +m[0] : null; };
const anItem = (y, s) => AN.items.find(x => x.year === y && x.school === s);
function anLastYear(s) { const ys = AN.items.filter(x => !s || x.school === s).map(x => x.year); return Math.max(...ys); }
function anSeries(it) {
  const out = [];
  (it.sections || []).filter(x => x.key === 'quant').forEach(x => (x.series || []).forEach(r => out.push(Object.assign({}, r, { _head: JSON.stringify(x.head || []) }))));
  return out;
}
function anRep(it) {
  const ss = anSeries(it).filter(x => x.stats && x.stats['평균'] && anNum(x.stats['평균'].leet) != null);
  return ss.find(x => /통합|전체|합계|일반\s*\+\s*특별/.test(x.track)) || ss.find(x => /일반/.test(x.track) && !/특별|특전/.test(x.track))
    || ss.find(x => /일반/.test(x.track)) || ss[0] || null;
}
// 학점 표기: 100점 환산이면 '(100점 환산)', 평점이면 '/4.5' 같은 만점 표시
function gpaText(raw, head) {
  const s = String(raw == null ? '' : raw).trim(); if (!s) return '';
  const hint = (s.match(/\/\s*(4\.[35])\s*$/) || [])[1], body = s.replace(/\/\s*4\.[35]\s*$/, '').trim();
  const v = parseFloat(body.replace(/,/g, '')); if (isNaN(v)) return s;
  return v > 5 ? `${body}(100점 환산)` : `${body} / ${hint || (/4\.3/.test(head) ? '4.3' : '4.5')}`;
}
// 표 머리글(병합 {cN}{rN})을 칸 격자로 펼쳐 맨 아래 줄 이름을 얻는다
function leafLabels(head) {
  const grid = [];
  head.forEach((row, ri) => {
    grid[ri] = grid[ri] || []; let c = 0;
    row.forEach(cell => {
      while (grid[ri][c] !== undefined) c++;
      const cs = +((String(cell).match(/\{c(\d+)\}/) || [])[1] || 1), rsn = +((String(cell).match(/\{r(\d+)\}/) || [])[1] || 1);
      const t = String(cell).replace(/\{[cr]\d+\}/g, '').trim();
      for (let r = 0; r < rsn; r++) for (let k = 0; k < cs; k++) { (grid[ri + r] = grid[ri + r] || [])[c + k] = t; }
      c += cs;
    });
  });
  return grid[grid.length - 1] || [];
}
// 출신대학·연령·계열 중 구성비율이 가장 큰 칸
function topShare(sec) {
  try {
    const row = (sec.rows || []).find(r => /구성\s*비율/.test(String(r[0]))); if (!row) return null;
    const labels = leafLabels(sec.head || []); let best = null;
    row.forEach((v, i) => {
      const pct = parseFloat(String(v).replace('%', '')); const lab = labels[i];
      if (i < 2 || isNaN(pct) || !lab || /정원|합계|계$/.test(lab) || !/%/.test(String(v))) return;
      if (!best || pct > best.pct) best = { labs: [lab], pct, raw: String(v).trim() };
      else if (pct === best.pct) best.labs.push(lab);   // 같은 비율이면 함께 적는다
    });
    return best && best.pct > 0 ? best : null;
  } catch (e) { return null; }
}
const AN_YEARS = [...new Set(AN.items.map(x => x.year))].sort((a, b) => b - a);
const AY0 = Math.min(...AN_YEARS), AY1 = Math.max(...AN_YEARS);
function anRow(y, name) {
  const it = anItem(y, name), r = it && anRep(it); if (!r) return null;
  const a = r.stats['평균'] || {};
  return { year: y, track: r.track || '', leet: a.leet || '', gpa: gpaText(a.gpa, r._head), eng: a.eng || '', url: it.url, gongsi: it.gongsi };
}
const cafe = u => u ? (u.includes('?') ? u : u + '?svc=cafeapi') : '';
function analysisSchool(name) {
  const sh = SHORT[name], rows = AN_YEARS.map(y => anRow(y, name)).filter(Boolean), last = rows[0];
  const s1 = `${name} 법학전문대학원(${sh} 로스쿨) 신입생의 ${AY0}~${AY1}학년도 입시 결과(입결)를 LEET·학점·영어 평균으로 정리했다.`;
  const s2 = last ? `${last.year}학년도 신입생(${last.track}) 평균은 LEET ${last.leet}, 학점 ${last.gpa}${last.eng ? `, 영어 ${last.eng}` : ''}이다.` : '';
  // 출신대학·연령·계열: 세 표가 모두 있는 가장 최근 학년도
  let mix = '';
  for (const y of AN_YEARS) {
    const it = anItem(y, name); if (!it) continue;
    const t = ['origin', 'age', 'major'].map(k => { const sec = it.sections.find(x => x.key === k); return sec && topShare(sec); });
    if (t.every(Boolean)) { const pr = x => (x.labs.length > 1 ? '각 ' : '') + x.raw; mix = `${y}학년도 신입생은 출신대학 ${t[0].labs.join('·')} ${pr(t[0])}, 연령 ${t[1].labs.map(l => l + '세').join('·')} ${pr(t[1])}, 계열 ${t[2].labs.join('·')} ${pr(t[2])}의 비중이 가장 컸다.`; break; }
  }
  const body = rows.map(r => `<tr><td>${r.year}학년도</td><td>${esc(r.track)}</td><td>${esc(r.leet)}</td><td>${esc(r.gpa)}</td><td>${esc(r.eng)}</td></tr>`).join('');
  const lec = (AN.lec || {})[name] || {}, ly = Object.keys(lec).sort().pop();
  const links = [last && last.url && `<a href="${esc(cafe(last.url))}" target="_blank" rel="noopener">${last.year}학년도 카페 분석 글 ›</a>`,
    last && last.gongsi && `<a href="${esc(last.gongsi)}" target="_blank" rel="noopener">학교 공시자료 ›</a>`,
    ly && `<a href="${esc(lec[ly].url)}" target="_blank" rel="noopener">법률저널 ${ly}학년도 기사 ›</a>`].filter(Boolean).join(' · ');
  return page({
    tab: '입결', school: name,
    title: `${sh} 로스쿨 입결 · 신입생 LEET·학점·영어(${AY0}~${AY1}) | Lawpass.net`,
    desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('입결', name)}
<h1>${esc(sh)} 로스쿨 입결(${AY0}~${AY1}학년도)</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}${mix ? ' ' + esc(mix) : ''}</p>
<div class="scroll"><table class="grid ss-t"><thead><tr><th>학년도</th><th>전형</th><th>LEET 평균</th><th>학점 평균</th><th>영어 평균</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="ss-note">대표 전형(통합·일반+특별 → 일반 → 첫 전형) 신입생 평균이다. LEET는 언어이해+추리논증 표준점수다. 2022학년도는 카페 분석 글이 없다. 아래 화면에서 상위 25%·75%, 출신대학·연령·계열 표와 그래프를 볼 수 있다.</p>
${links ? `<p class="ss-go">${links}</p>` : ''}
${navLinks('입결', name)}</article>`
  });
}
function analysisIndex() {
  const y = AY1;
  const body = SCHOOLS.map(name => { const r = anRow(y, name); const link = `<a href="${esc(pth('입결', name))}">${esc(SHORT[name])}</a>`;
    return r ? `<tr><td>${link}</td><td>${esc(r.track)}</td><td>${esc(r.leet)}</td><td>${esc(r.gpa)}</td><td>${esc(r.eng)}</td></tr>` : `<tr><td>${link}</td><td colspan="4" class="ss-none">자료 없음</td></tr>`; }).join('');
  const s1 = `25개 로스쿨(법학전문대학원) 신입생의 ${AY0}~${AY1}학년도 입시 결과(입결)를 LEET·학점·영어 평균으로 정리했다.`;
  const s2 = '학교 이름을 누르면 그 학교의 학년도별 입결로 간다.';
  return page({
    tab: '입결', school: null,
    title: `로스쿨 입결 25개교 · 신입생 LEET·학점·영어(${AY0}~${AY1}) | Lawpass.net`, desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('입결', null)}
<h1>로스쿨 입결 25개교(${AY0}~${AY1}학년도)</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<details class="ss-more"><summary>${y}학년도 25개교 신입생 평균 표 펼치기</summary><div class="scroll"><table class="grid ss-t"><thead><tr><th>학교</th><th>전형</th><th>LEET 평균</th><th>학점 평균</th><th>영어 평균</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="ss-note">학점은 학교마다 척도가 달라(100점 환산·4.5·4.3 만점) 서로 바로 비교하지 않는다.</p></details>
${navLinks('입결', null)}</article>`
  });
}

// ---------- 경쟁률(data/compet.json): 경쟁률 = 지원 ÷ 모집(계산값) ----------
const CP = JSON.parse(readFileSync('data/compet.json', 'utf8'));
const CP_YEARS = CP.years.map(y => y.year).sort((a, b) => b - a), CY0 = Math.min(...CP_YEARS), CY1 = Math.max(...CP_YEARS);
const rate = (a, q) => q ? (a / q).toFixed(2) : '–';
const fmtN = n => Number(n).toLocaleString('ko-KR');
function cpRows(name) {
  return CP.years.slice().sort((a, b) => b.year - a.year).map(Y => {
    const s = Y.schools.find(x => x.name === name); if (!s) return null;
    const gs = [['가군', s.ga], ['나군', s.na]].filter(([, v]) => v);
    return { year: Y.year, gs: gs.map(([g, v]) => ({ g, q: v.q, a: v.a, qs: (v.q[0] || 0) + (v.q[1] || 0), as: (v.a[0] || 0) + (v.a[1] || 0) })) };
  }).filter(Boolean);
}
const cell = (q, a) => q == null ? '–' : `${fmtN(a)} / ${fmtN(q)} = ${rate(a, q)}`;
function competSchool(name) {
  const sh = SHORT[name], rows = cpRows(name), last = rows[0];
  const s1 = `${name} 법학전문대학원(${sh} 로스쿨)의 ${CY0}~${CY1}학년도 원서접수 결과를 군·전형별 모집 인원, 지원자, 경쟁률로 정리했다.`;
  const s2 = last ? `${last.year}학년도 경쟁률은 ${last.gs.map(g => `${g.g} ${rate(g.as, g.qs)} 대 1(${fmtN(g.as)}명 지원 / ${fmtN(g.qs)}명 모집)`).join(', ')}이다.` : '';
  const body = rows.map(r => r.gs.map((g, i) => `<tr>${i === 0 ? `<td rowspan="${r.gs.length}">${r.year}학년도</td>` : ''}<td>${g.g}</td><td>${cell(g.q[0], g.a[0])}</td><td>${g.q[1] == null ? '–' : cell(g.q[1], g.a[1])}</td><td><b>${rate(g.as, g.qs)}</b></td></tr>`).join('')).join('');
  return page({
    tab: '경쟁률', school: name,
    title: `${sh} 로스쿨 경쟁률 · 원서접수 결과(${CY0}~${CY1}학년도) | Lawpass.net`, desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('경쟁률', name)}
<h1>${esc(sh)} 로스쿨 경쟁률(${CY0}~${CY1}학년도)</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<div class="scroll"><table class="grid ss-t"><thead><tr><th>학년도</th><th>군</th><th>일반(지원 / 모집 = 경쟁률)</th><th>특별(지원 / 모집 = 경쟁률)</th><th>계 경쟁률</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="ss-note">법학전문대학원협의회 「원서접수 마감현황」 기준(정원 내)이다. 경쟁률은 지원자 ÷ 모집 인원으로 계산한 값이다.</p>
${navLinks('경쟁률', name)}</article>`
  });
}
function competIndex() {
  const Y = CP.years.find(y => y.year === CY1);
  const body = SCHOOLS.map(name => { const r = cpRows(name).find(x => x.year === CY1); const link = `<a href="${esc(pth('경쟁률', name))}">${esc(SHORT[name])}</a>`;
    return r ? r.gs.map((g, i) => `<tr>${i === 0 ? `<td rowspan="${r.gs.length}">${link}</td>` : ''}<td>${g.g}</td><td>${fmtN(g.qs)}</td><td>${fmtN(g.as)}</td><td><b>${rate(g.as, g.qs)}</b></td></tr>`).join('') : `<tr><td>${link}</td><td colspan="4" class="ss-none">자료 없음</td></tr>`; }).join('');
  const s1 = `25개 로스쿨(법학전문대학원)의 ${CY0}~${CY1}학년도 원서접수 경쟁률을 정리했다.`;
  const s2 = `${CY1}학년도 전체 경쟁률은 ${Y.total.rate.toFixed(2)} 대 1(${fmtN(Y.total.a)}명 지원 / ${fmtN(Y.total.q)}명 모집)이다.`;
  return page({
    tab: '경쟁률', school: null,
    title: `로스쿨 경쟁률 25개교 · 원서접수 결과(${CY0}~${CY1}학년도) | Lawpass.net`, desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('경쟁률', null)}
<h1>로스쿨 경쟁률 25개교(${CY0}~${CY1}학년도)</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<details class="ss-more"><summary>${CY1}학년도 25개교 경쟁률 표 펼치기</summary><div class="scroll"><table class="grid ss-t"><thead><tr><th>학교</th><th>군</th><th>모집</th><th>지원</th><th>경쟁률</th></tr></thead><tbody>${body}</tbody></table></div></details>
${navLinks('경쟁률', null)}</article>`
  });
}

// ---------- 학교정보(data/schoolinfo.json): 합격률·연간 수업료·실질 부담은 계산값(js/schoolinfo.js와 같은 식) ----------
const SI = JSON.parse(readFileSync('data/schoolinfo.json', 'utf8'));
const manW = v => (Math.round(v / 1000) / 10).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const EXAMS = SI.bar.exams.slice().sort((a, b) => b.round - a.round);
function siData(name) {
  const pct = (a, b) => b ? Math.round(a / b * 10000) / 100 : null;   // js/schoolinfo.js와 같다(소수 둘째 자리)
  const bar = EXAMS.map(e => { const r = e.rows.find(x => x.school === name); return r && { round: e.round, year: e.year, ap: r.applicants, ps: r.passed, rate: r.applicants ? r.passed / r.applicants * 100 : null, all: e.total.passed / e.total.applicants * 100,
    rank: e.rows.map(y => pct(y.passed, y.applicants)).filter(v => v > pct(r.passed, r.applicants)).length + 1, cum: r.passedCum, cumRate: pct(r.passedCum, r.graduatesCum) }; }).filter(Boolean);
  const T = SI.tuition, fee = T.fees.slice().sort((a, b) => b.year - a.year)[0], f = fee.rows.find(x => x.school === name);
  const by = T.scholarships.map(x => x.year).filter(y => T.fees.some(z => z.year === y)).sort((a, b) => b - a)[0];
  let burden = null;
  if (by) {
    const sr = T.scholarships.find(x => x.year === by).rows.find(x => x.school === name), ff = T.fees.find(x => x.year === by).rows.find(x => x.school === name);
    if (sr && ff) { const annual = Math.round(sr.s1.perStudent + sr.s2.perStudent), fee2 = ff.tuition * 2, net = fee2 - annual; burden = { year: by, annual, fee2, net, rate: Math.round(net / fee2 * 1000) / 10 }; }
  }
  return { bar, fee: f && { year: fee.year, type: f.type, sem: f.tuition, annual: f.tuition * 2, adm: f.admission }, burden };
}
function schoolinfoSchool(name) {
  const sh = SHORT[name], d = siData(name), b0 = d.bar[0];
  const s1 = `${name} 법학전문대학원(${sh} 로스쿨)의 변호사시험 합격률과 등록금·장학금을 정리했다.`;
  const s2 = [b0 && `제${b0.round}회(${b0.year}년) 변호사시험 합격률은 ${b0.rate.toFixed(2)}%(응시 ${fmtN(b0.ap)}명 중 ${fmtN(b0.ps)}명 합격, 계산값)`,
    d.fee && `${d.fee.year}학년도 연간 수업료는 ${manW(d.fee.annual)}만 원(학기당 × 2, 계산값)`].filter(Boolean).join('이고, ') + '이다.';
  const barBody = d.bar.map(r => `<tr><td>제${r.round}회(${r.year})</td><td>${fmtN(r.ap)}</td><td>${fmtN(r.ps)}</td><td><b>${r.rate.toFixed(2)}%</b></td><td>${r.rank} / 25</td><td>${r.all.toFixed(2)}%</td><td>${r.cum == null ? '—' : fmtN(r.cum)}</td><td>${r.cumRate == null ? '—' : r.cumRate.toFixed(2) + '%'}</td></tr>`).join('');
  const feeRows = [d.fee && `<tr><th>${d.fee.year}학년도 수업료</th><td>학기당 ${manW(d.fee.sem)}만 원 · 연간 ${manW(d.fee.annual)}만 원(계산값) · 입학금 ${manW(d.fee.adm)}만 원 · ${esc(d.fee.type)}</td></tr>`,
    d.burden && `<tr><th>${d.burden.year}년 1인당 장학금</th><td>연간 ${manW(d.burden.annual)}만 원(1·2학기 1인당 값의 합)</td></tr>`,
    d.burden && `<tr><th>${d.burden.year}년 실질 부담</th><td>연간 ${manW(d.burden.net)}만 원, 실질 부담률 ${d.burden.rate.toFixed(1)}%(수업료 − 장학금, 계산값)</td></tr>`].filter(Boolean).join('');
  return page({
    tab: '학교정보', school: name,
    title: `${sh} 로스쿨 변호사시험 합격률·등록금·장학금 | Lawpass.net`, desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('학교정보', name)}
<h1>${esc(sh)} 로스쿨 변호사시험 합격률·등록금·장학금</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<div class="scroll"><table class="grid ss-t"><thead><tr><th>회차</th><th>응시자</th><th>합격자</th><th>합격률(계산값)</th><th>합격률 순위</th><th>전체 합격률</th><th>누적 합격자</th><th>누적 합격률</th></tr></thead><tbody>${barBody}</tbody></table></div>
${feeRows ? `<div class="scroll"><table class="grid ss-t ss-kv"><tbody>${feeRows}</tbody></table></div>` : ''}
<p class="ss-note">합격률은 법무부 「변호사시험 합격자 통계」의 응시자·합격자로 계산했다. 누적 합격률은 1기부터 그 회차까지의 누적 합격자를 누적 석사학위 취득자로 나눈 값이다. 등록금·장학금은 대학알리미 공시(법학전문석사 과정) 기준이다.</p>
${navLinks('학교정보', name)}</article>`
  });
}
function schoolinfoIndex() {
  const e = EXAMS[0];
  const body = SCHOOLS.map(name => { const d = siData(name), r = d.bar[0]; const link = `<a href="${esc(pth('학교정보', name))}">${esc(SHORT[name])}</a>`;
    return `<tr><td>${link}</td><td>${r ? r.rate.toFixed(2) + '%' : '–'}</td><td>${d.fee ? manW(d.fee.annual) : '–'}</td><td>${d.burden ? d.burden.rate.toFixed(1) + '%' : '–'}</td></tr>`; }).join('');
  const s1 = '25개 로스쿨(법학전문대학원)의 변호사시험 합격률, 정원·등록금, 1인당 장학금, 실질 부담률을 정리했다.';
  const s2 = `제${e.round}회(${e.year}년) 변호사시험 전체 합격률은 ${(e.total.passed / e.total.applicants * 100).toFixed(2)}%(계산값)다.`;
  return page({
    tab: '학교정보', school: null,
    title: '로스쿨 변호사시험 합격률·등록금·장학금 25개교 | Lawpass.net', desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('학교정보', null)}
<h1>로스쿨 변호사시험 합격률·등록금·장학금 25개교</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<details class="ss-more"><summary>25개교 요약 표 펼치기</summary><div class="scroll"><table class="grid ss-t"><thead><tr><th>학교</th><th>제${e.round}회 합격률</th><th>연간 수업료(만 원)</th><th>실질 부담률</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="ss-note">합격률·연간 수업료·실질 부담률은 원자료로 계산한 값이다.</p></details>
${navLinks('학교정보', null)}</article>`
  });
}

// ---------- 쓰기 ----------
const out = [];
const BUILD = {
  '추합': [chuhapIndex, ...SCHOOLS.map(s => () => chuhapSchool(s))],
  '입결': [analysisIndex, ...SCHOOLS.map(s => () => analysisSchool(s))],
  '경쟁률': [competIndex, ...SCHOOLS.map(s => () => competSchool(s))],
  '학교정보': [schoolinfoIndex, ...SCHOOLS.map(s => () => schoolinfoSchool(s))]
};
// 생성 전용 폴더(한글 탭 폴더, 영문 탭 폴더, 학교 코드 폴더)를 모두 지우고 지금 방식으로 다시 만든다.
const RESERVED = new Set(['css', 'js', 'data', 'img', 'scripts', '_PM', '_mockup', '.github', 'node_modules']);
const CODES = SCHOOLS.map(s => (SP.codes || {})[s]);
const DIRS = Object.values(SP.dir || {});
[...CODES, ...DIRS].forEach(c => { if (!c || !/^[a-z0-9-]+$/.test(c) || RESERVED.has(c)) throw new Error('영문 주소 코드 확인: ' + c); });
if (new Set([...CODES, ...DIRS]).size !== CODES.length + DIRS.length) throw new Error('영문 주소 코드가 겹친다');
for (const d of [...Object.keys(BUILD), ...DIRS, ...CODES]) rmSync(d, { recursive: true, force: true });
rmSync('data/short-links.json', { force: true });   // 예전 이동 페이지 목록(쓰지 않음)
for (const tab of SP.tabs) {
  if (!BUILD[tab]) throw new Error('만드는 함수가 없는 탭: ' + tab);
  for (const f of BUILD[tab]) {
    const { path, html } = f();
    mkdirSync('.' + path, { recursive: true });
    writeFileSync('.' + path + 'index.html', html);
    out.push(path);
  }
}
const page0 = (title, desc, canon, body, robots) => `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
${robots ? `<meta name="robots" content="${robots}">\n` : ''}<meta name="description" content="${esc(desc)}">
${canon ? `<meta property="og:title" content="${esc(title)} · Lawpass.net">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url(canon)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Lawpass.net">
<meta property="og:image" content="https://lawpass.net/img/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">\n` : ''}<style>
body{margin:0;font-family:"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif;background:#f6f4ef;color:#24303a}
.w{max-width:560px;margin:0 auto;padding:28px 18px 40px}
.b{display:inline-block;color:#24303a;text-decoration:none;font-weight:800;font-size:18px}.b i{font-style:normal;color:#8a5a2b}
h1{font-size:26px;margin:22px 0 4px}p{margin:0 0 18px;color:#5d6670;font-size:14px;line-height:1.6}
ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}
li a{display:flex;justify-content:space-between;align-items:center;padding:16px 18px;background:#fff;border:1px solid #ddd6ca;border-radius:10px;color:#24303a;text-decoration:none;font-size:16px}
li a:hover{border-color:#24303a}li span{color:#8a5a2b;font-size:13px}
.f{margin-top:26px;font-size:12px;color:#8a929a}.f a{color:inherit}
@media (prefers-color-scheme:dark){body{background:#1c2127;color:#e6e8ea}.b{color:#e6e8ea}li a{background:#252c33;border-color:#3a434c;color:#e6e8ea}p{color:#a9b1b9}}
</style>
</head>
<body><div class="w">
<a class="b" href="/">Lawpass<i>.net</i></a>
${body}
<div class="f">박도현 변호사의 로스쿨 입시 종합 정보 · <a href="/">lawpass.net</a></div>
</div></body>
</html>
`;
const LAND = { '추합': '연도별 추가합격 인원', '입결': '합격자 정량·출신 분석', '경쟁률': '모집·지원 인원', '학교정보': '변시 합격률·등록금·장학금·실질 부담률' };
const li = (href, k, v) => `<li><a href="${esc(encodeURI(href))}"><b>${esc(k)}</b><span>${esc(v)} ›</span></a></li>`;
// 학교 안내 페이지 /{코드}/ (영문 주소일 때만, noindex, sitemap 제외)
let land = 0;
if (EN) for (const school of SCHOOLS) {
  const code = SP.codes[school], nm = `${SHORT[school]} 로스쿨`;
  const ld = `${school} 법학전문대학원의 추가합격·입시 결과·경쟁률·변호사시험 합격률과 등록금을 한곳에서 본다. 박도현 변호사의 로스쿨 입시 종합 정보 Lawpass.net.`;
  const items = SP.tabs.map(t => li(pth(t, school), TABS[t].label, LAND[t] || '')).join('\n');
  writeFileSync(code + '/index.html', page0(nm, ld, `/${code}/`, `<h1>${esc(nm)}</h1>\n<p>${esc(school)} 법학전문대학원 입시 정보다. 볼 항목을 골라 주세요.</p>\n<ul>\n${items}\n</ul>`, 'noindex'));
  land++;
}
// 404.html: 없는 주소(옛 한글 주소 등)로 들어온 사람에게 첫 화면과 모음 페이지를 보여 준다(GitHub Pages가 쓴다)
writeFileSync('404.html', page0('페이지를 찾을 수 없다 | Lawpass.net', '주소가 바뀌었거나 없는 페이지다.', '', `<h1>페이지를 찾을 수 없다</h1>
<p>주소가 바뀌었거나 없는 페이지다. 아래에서 다시 찾아 주세요.</p>
<ul>
${li('/', '첫 화면', 'Lawpass.net')}
${SP.tabs.map(t => li(pth(t), TABS[t].label, '25개교 모음')).join('\n')}
</ul>`, 'noindex'));

writeFileSync('data/static-pages.json', JSON.stringify(out, null, 0) + '\n');   // build-feed.mjs가 sitemap·rss에 넣는다(학교 안내 페이지는 넣지 않는다)
console.log('정적 페이지', out.length, '개 ·', EN ? `영문 주소, 학교 안내 ${land}개` : '한글 주소(config.staticPages.english=false)');
