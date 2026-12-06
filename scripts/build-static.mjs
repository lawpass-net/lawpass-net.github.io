// 검색 노출용 정적 페이지를 만든다: /추합/{약칭}/ × 25 + /추합/ (입결·경쟁률·학교정보는 차례로 추가).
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

// ---------- 추합 자료: app.js applyVerified·applyGroups와 같은 규칙(scripts/check-predict.js에도 같은 코드가 있다. 고치면 함께 고친다) ----------
function applyVerified(d) {
  const v = V[d.year] || {};
  d.schools.forEach(s => (v[s.school] || []).forEach(k => {
    if (k === 'note') { s.noteVerified = true; return; }
    const [key, g] = k.split('|');
    const c = key === 'total' ? s.total[g] : (s.weeks[key] || {})[g];
    if (c) c.verified = true;
  }));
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
    const cells = s ? (s.groups || []).map(g => ({ g, raw: (s.total[g] || {}).raw || '', vf: !!(s.total[g] || {}).verified })).filter(c => c.raw) : [];
    return { year: y, cells };
  });
}
const phrase = cells => cells.map(c => `${GL(c.g)} ${cnt(c.raw)}`).join(', ');
const vfText = cells => cells.every(c => c.vf) ? '정보공개청구로 확인한 값이다' : cells.some(c => c.vf) ? '일부는 정보공개청구로 확인한 값이다' : '수험생 제보 값이다';

// ---------- 페이지 틀 ----------
const TABS = {
  '추합': { hash: s => s ? `#chuhap/school/${s}` : '#chuhap', section: 'tab-chuhap', label: '추합 현황' },
  '입결': { hash: s => s ? `#analysis//${s}` : '#analysis/compare', section: 'tab-analysis', label: '입결' },
  '경쟁률': { hash: s => s ? `#compet/school/${s}` : '#compet', section: 'tab-compet', label: '경쟁률' },
  '학교정보': { hash: s => s ? `#schoolinfo/bar/school/${s}` : '#schoolinfo', section: 'tab-schoolinfo', label: '변시 합격률·등록금' }
};
function page({ tab, school, title, desc, card }) {
  const path = school ? `/${tab}/${SHORT[school]}/` : `/${tab}/`;
  const crumbs = [['Lawpass.net', '/'], [tab, `/${tab}/`]].concat(school ? [[SHORT[school], path]] : []);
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
  rep(new RegExp(`<section id="${TABS[tab].section}" class="tab">`), m => `${m}\n${card(path)}`);
  return { path, html: h };
}
// 요약 카드 아래 길: 같은 탭 다른 학교 25개, 같은 학교 다른 탭(만든 탭만)
function navLinks(tab, school) {
  const others = SCHOOLS.map(s => s === school ? `<b>${esc(SHORT[s])}</b>` : `<a href="${esc(`/${tab}/${SHORT[s]}/`)}">${esc(SHORT[s])}</a>`).join('');
  const same = school ? SP.tabs.filter(t => t !== tab).map(t => `<a href="${esc(`/${t}/${SHORT[school]}/`)}">${esc(SHORT[school])} ${esc(TABS[t].label)}</a>`).join('') : '';
  return `<div class="ss-nav"><b class="ss-k">다른 학교 ${esc(TABS[tab].label)}</b><div class="ss-links">${others}</div></div>`
    + (same ? `<div class="ss-nav"><b class="ss-k">${esc(SHORT[school])} 다른 정보</b><div class="ss-links">${same}</div></div>` : '');
}
const crumbNav = (tab, school) => `<nav class="ss-crumb" aria-label="현재 위치"><a href="/">Lawpass.net</a> › ${school ? `<a href="${esc(`/${tab}/`)}">${esc(tab)}</a> › ${esc(SHORT[school])}` : esc(tab)}</nav>`;

// ---------- 추합 ----------
function chuhapSchool(name) {
  const sh = SHORT[name], rows = chuhapRows(name), last = rows.find(r => r.cells.length);
  const s1 = `${name} 법학전문대학원(${sh} 로스쿨)의 ${Y0}~${Y1}학년도 추가합격(추합) 인원을 학년도별로 정리했다.`;
  const s2 = last ? `${last.year}학년도 추합은 ${phrase(last.cells)}이고, ${vfText(last.cells)}.` : '아직 제보된 추합 인원이 없다.';
  const body = rows.map(r => r.cells.length
    ? r.cells.map((c, i) => `<tr>${i === 0 ? `<td rowspan="${r.cells.length}">${r.year}학년도</td>` : ''}<td>${esc(GL(c.g))}</td><td${c.vf ? ' class="vf"' : ''}>${esc(c.raw)}</td><td>${c.vf ? '정보공개청구 확인' : '수험생 제보'}</td></tr>`).join('')
    : `<tr><td>${r.year}학년도</td><td colspan="3" class="ss-none">제보 없음</td></tr>`).join('');
  return page({
    tab: '추합', school: name,
    title: `${sh} 로스쿨 추합 현황(${Y0}~${Y1}학년도) · 추가합격 인원 | Lawpass.net`,
    desc: `${s1} ${s2}`,
    card: () => `<article class="card pad static-sum" id="staticSum">${crumbNav('추합', name)}
<h1>${esc(sh)} 로스쿨 추합 현황(${Y0}~${Y1}학년도)</h1>
<p class="ss-lead">${esc(s1)} ${esc(s2)}</p>
<div class="scroll"><table class="grid ss-t"><thead><tr><th>학년도</th><th>군</th><th>총계</th><th>구분</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="ss-note">총계 칸 원문 그대로다(일반전형 인원, 괄호 안은 특별전형·지역인재). <span class="vf">빨간 글자</span>는 박도현 변호사가 정보공개청구로 확인한 값, 검은 글자는 수험생 제보 값이다. 아래 화면에서 주차별 추합과 그래프를 볼 수 있다.</p>
<p class="ss-go"><a href="#chuhap/predict/${esc(name)}/">${esc(sh)} 2027학년도 추합 참고 기록 보기 ›</a></p>
${navLinks('추합', name)}</article>`
  });
}
function chuhapIndex() {
  const y = Y1, d = DATA[y];
  const body = SCHOOLS.map(name => {
    const s = d.schools.find(x => x.school === name);
    const cells = s ? (s.groups || []).map(g => ({ g, raw: (s.total[g] || {}).raw || '', vf: !!(s.total[g] || {}).verified })).filter(c => c.raw) : [];
    const link = `<a href="${esc(`/추합/${SHORT[name]}/`)}">${esc(SHORT[name])}</a>`;
    return cells.length
      ? cells.map((c, i) => `<tr>${i === 0 ? `<td rowspan="${cells.length}">${link}</td>` : ''}<td>${esc(GL(c.g))}</td><td${c.vf ? ' class="vf"' : ''}>${esc(c.raw)}</td></tr>`).join('')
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

// ---------- 쓰기 ----------
const out = [];
const BUILD = { '추합': [chuhapIndex, ...SCHOOLS.map(s => () => chuhapSchool(s))] };
for (const tab of SP.tabs) {
  if (!BUILD[tab]) throw new Error('만드는 함수가 없는 탭: ' + tab);
  rmSync(tab, { recursive: true, force: true });   // 지난 생성물을 지우고 새로 만든다(이 폴더는 생성 전용)
  for (const f of BUILD[tab]) {
    const { path, html } = f();
    mkdirSync('.' + path, { recursive: true });
    writeFileSync('.' + path + 'index.html', html);
    out.push(path);
  }
}
writeFileSync('data/static-pages.json', JSON.stringify(out, null, 0) + '\n');   // build-feed.mjs가 sitemap에 넣는다
console.log('정적 페이지', out.length, '개');
