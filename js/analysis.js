// 입결분석 탭 — 다음 카페 「입시 결과 분석」 글(학교·학년도별)을 data/analysis.json으로 옮겨 보여준다.
// 데이터는 탭을 처음 열 때 한 번만 불러온다. app.js의 탭 이동이 Analysis.show()를 부른다.
(function () {
  'use strict';
  const C = window.SITE_CONFIG || {};
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const track = (name, params) => { if (window.track) window.track(name, params); };
  const SUMMARY = '25개 로스쿨';
  const SHORT = { '서울시립대학교': '시립대', '한국외국어대학교': '한국외대', '이화여자대학교': '이화여대' };
  const short = n => SHORT[n] || n.replace(/대학교$/, '대');

  let D = null, loading = null;
  const st = { year: 0, school: '', view: 'school' };
  const charts = {};

  // ---------- 데이터 ----------
  function load() {
    if (!loading) loading = fetch('/data/analysis.json').then(r => r.json()).then(d => { D = d; init(); });
    return loading;
  }
  const years = () => [...new Set(D.items.map(x => x.year))].concat([2022]).sort((a, b) => b - a);
  const schools = () => [...new Set(D.items.filter(x => x.school !== SUMMARY).map(x => x.school))].sort((a, b) => a.localeCompare(b, 'ko'));
  const item = (y, s) => D.items.find(x => x.year === y && x.school === s);
  const num = v => { const m = String(v == null ? '' : v).replace(/,/g, '').match(/^-?\d+(\.\d+)?$/); return m ? +m[0] : null; };

  // 학교 간 비교·추이에 쓰는 대표 전형: 신입생 전체(통합·일반+특별) → '일반'(특별 제외) → 첫 전형
  function series(it) {
    const out = [];
    (it.sections || []).filter(s => s.key === 'quant').forEach(s => (s.series || []).forEach(x => out.push(Object.assign({}, x, { _head: JSON.stringify(s.head || []), _rank: !!s.rankBased }))));
    return out;
  }
  function rep(it) {
    const ss = series(it).filter(x => x.stats && x.stats['평균'] && num(x.stats['평균'].leet) != null);
    return ss.find(x => /통합|전체|합계|일반\s*\+\s*특별/.test(x.track))
      || ss.find(x => /일반/.test(x.track) && !/특별|특전/.test(x.track))
      || ss.find(x => /일반/.test(x.track)) || ss[0] || null;
  }

  // ---------- 화면 뼈대 ----------
  // 주소 #analysis/2024/서울대학교 · #analysis/compare/2024 를 읽는다(없는 값은 지금 상태 유지)
  function fromHash() {
    const ys = years(), list = schools();
    const h = ((window.LPH ? LPH.hash() : location.hash) || '').split('/');
    if (h[1] === 'compare') { st.view = 'compare'; if (ys.includes(+h[2])) st.year = +h[2]; return; }
    if (ys.includes(+h[1])) { st.year = +h[1]; st.view = 'school'; }
    const hs = h[2] ? decodeURIComponent(h[2]) : '';
    if (list.includes(hs)) st.school = hs;
  }
  function init() {
    const ys = years(), list = schools();
    st.year = ys[0];
    st.school = list.includes('서울대학교') ? '서울대학교' : list[0];
    fromHash();

    $('#anYear').innerHTML = ys.map(y => `<button data-y="${y}">${y}<small>학년도</small></button>`).join('');
    $('#anSchool').innerHTML = list.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    $('#anYear').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.year = +b.dataset.y; render(); track('analysis_select', { year: st.year, school: st.school, view: st.view }); });
    $('#anView').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.view = b.dataset.v; render(); track('analysis_select', { year: st.year, school: st.school, view: st.view }); });
    $('#anSchool').addEventListener('change', e => { st.school = e.target.value; render(); track('analysis_select', { year: st.year, school: st.school, view: st.view }); });
    $('#anCmpBody').addEventListener('click', e => { const a = e.target.closest('a[data-s]'); if (a) goSchool(a.dataset.s); });
    render();
  }
  function goSchool(s) { st.school = s; st.view = 'school'; render(); window.scrollTo({ top: $('#tab-analysis').offsetTop - 80, behavior: 'smooth' }); }

  function render() {
    $('#anYear').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.y === st.year));
    $('#anView').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === st.view));
    $('#anSchool').value = st.school;
    $('#anSchool').hidden = st.view !== 'school';
    $('#an-school').classList.toggle('on', st.view === 'school');
    $('#an-compare').classList.toggle('on', st.view === 'compare');
    const hash = st.view === 'compare' ? `#analysis/compare/${st.year}` : `#analysis/${st.year}/${encodeURIComponent(st.school)}`;
    if ((window.LPH ? LPH.hash() : location.hash) !== hash) history.replaceState(null, '', hash);
    if (st.view === 'school') renderSchool(); else renderCompare();
  }

  // ---------- 표 그리기 ----------
  // 칸 앞의 {c2}/{r3}는 가로·세로 병합 칸 수다(병합으로 가려진 칸은 배열에 없다)
  function cellHtml(v, tag, first) {
    const m = String(v == null ? '' : v).match(/^((?:\{[cr]\d+\})*)([\s\S]*)$/);
    const c = (m[1].match(/\{c(\d+)\}/) || [])[1], r = (m[1].match(/\{r(\d+)\}/) || [])[1];
    const t = m[2];
    const cls = tag === 'td' && !first && (num(t.replace('%', '')) != null || /^[\d.,~+%\s\/PF-]+$/.test(t)) ? ' class="n"' : (first && tag === 'td' ? ' class="lb"' : '');
    return `<${tag}${c ? ` colspan="${c}"` : ''}${r ? ` rowspan="${r}"` : ''}${cls}>${esc(t).replace(/\n/g, '<br>')}</${tag}>`;
  }
  function tableHtml(sec, extra) {
    const head = (sec.head || []).map(r => `<tr>${r.map(v => cellHtml(v, 'th')).join('')}</tr>`).join('');
    // 세로 병합으로 첫 칸이 빠진 줄은 첫 칸 강조를 하지 않는다
    let cover = 0;
    const body = (sec.rows || []).map(r => {
      const firstCovered = cover > 0;
      const rr = String(r[0] || '').match(/\{r(\d+)\}/);
      if (!firstCovered && rr) cover = +rr[1];
      const lab = [r[0], r[1]].map(v => cellOf(v).t).join('|');   // 첫 칸이 세로 병합(전형명)이면 둘째 칸이 줄 이름이다
      const rc = /(^|\|)평균($|\|)|구성비율|(^|\|)비율($|\|)/.test(lab) ? ' class="key"' : (/로스쿨\s*전체/.test(lab) ? ' class="all"' : '');
      const html = `<tr${rc}>${r.map((v, i) => cellHtml(v, 'td', i === 0 && !firstCovered)).join('')}</tr>`;
      if (cover > 0) cover--;
      return html;
    }).join('');
    return `<div class="an-tw"><div class="lp-mark">박도현 변호사</div><div class="scroll"><table class="an-t">${head ? `<thead>${head}</thead>` : ''}<tbody>${body}</tbody></table></div>${extra || ''}</div>`;
  }
  // 카페 글 주소는 뒤에 ?svc=cafeapi를 붙여야 로그인 없이 열린다
  const cafe = u => /^https?:\/\/cafe\.daum\.net\/lsinfo\/\w+\/\d+$/.test(String(u || '')) ? u + '?svc=cafeapi' : u;
  const linkify = s => esc(s).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, t, u) => `<a href="${cafe(u)}" target="_blank" rel="noopener">${t}</a>`);
  function textHtml(lines) {
    if (!lines || !lines.length) return '';
    return lines.map(l => {
      const h = l.match(/^<\s*(.+?)\s*>$/) || l.match(/^\[(분석)\]$/);
      if (h) return `<h4>${esc(h[1])}</h4>`;
      return `<p>${linkify(l)}</p>`;
    }).join('');
  }
  // 화면에 띄우지 않는 섹션: 모의지원 추정 컷(2026.11.29 사용자 지시로 전부 제외)
  const HIDE_KEYS = ['mock'];
  const COMP_KEYS = ['origin', 'age', 'major'];
  let compQueue = [];
  function sectionHtml(s) {
    if (s.image && !(s.rows && s.rows.length)) return `<div class="card pad an-sec"><h3>${esc(s.title || '참고 그림')}</h3><img class="an-img" src="${esc(/^(https?:)?\//.test(s.image) ? s.image : '/' + s.image)}" alt="${esc(s.title || '')}" loading="lazy"></div>`;
    const notes = (s.notes || []).filter(n => !/^그래프 비교선/.test(n));
    let chart = '';
    if (COMP_KEYS.includes(s.key) && s.rows && s.rows.length) { const c = compData(s); if (c) { compQueue.push(c); chart = `<div class="an-comp"><div class="cv"><canvas data-comp="${compQueue.length - 1}"></canvas></div></div>`; } }
    // 정량 표: 학점을 평점으로 공개했으면 제목 옆에 만점 배지(머리글 '학점(4.3)'·'학점(4.5)' 또는 값의 '/4.5')
    let badge = '';
    if (s.key === 'quant') {
      const hs = JSON.stringify(s.head || []), gp = (s.series || []).flatMap(x => Object.values(x.stats || {}).map(v => v && v.gpa)).filter(Boolean);
      const low = gp.some(v => { const p = parseVal(v); return p && p.v <= 5; }) || gp.some(v => /\/\s*4\.[35]/.test(v));
      if (low) { const m = hs.match(/학점\s*\(?\s*(4\.[35])/) || gp.join(' ').match(/\/\s*(4\.[35])/); badge = `<span class="an-badge">학점 ${m ? m[1] : '4.5'} 만점</span>`; }
    }
    return `<div class="card pad an-sec k-${esc(s.key || 'other')}"><h3>${esc(s.title || '')}${badge}</h3>${tableHtml(s, chart)}${notes.length ? `<ul class="an-notes">${notes.map(n => `<li>${linkify(n.replace(/^[-*※]\s*/, ''))}</li>`).join('')}</ul>` : ''}</div>`;
  }

  // ---------- 구성비율 꺾은선(출신대학·연령·계열) ----------
  // 표 머리글의 병합을 펼쳐 열마다 이름을 붙이고, '구성비율'(2023·2024) 또는 '비율'(2019~2021) 줄을 학교 선으로,
  // '로스쿨 전체' 줄(2019~2021) 또는 overall[학년도][key](2023·2024)를 비교선으로 쓴다.
  const cellOf = v => { const m = String(v == null ? '' : v).match(/^((?:\{[cr]\d+\})*)([\s\S]*)$/); return { c: +((m[1].match(/\{c(\d+)\}/) || [])[1] || 1), r: +((m[1].match(/\{r(\d+)\}/) || [])[1] || 1), t: m[2].replace(/\s+/g, ' ').trim() }; };
  const normL = t => String(t).replace(/\s+/g, '');
  function spans(row, occupied) {   // 한 줄의 칸을 [시작열, 끝열) 범위로 펼친다(위 줄의 세로 병합 칸은 건너뜀)
    const out = []; let col = 0;
    row.forEach(v => { const x = cellOf(v); while (occupied.has(col)) col++; out.push({ a: col, b: col + x.c, t: x.t, r: x.r }); col += x.c; });
    return out;
  }
  function compData(sec) {
    const headCells = []; const occ = [];
    (sec.head || []).forEach((row, ri) => {
      const o = new Set(); occ.forEach(z => { if (z.until > ri) for (let k = z.a; k < z.b; k++) o.add(k); });
      spans(row, o).forEach(x => { headCells.push({ ...x, depth: ri }); if (x.r > 1) occ.push({ a: x.a, b: x.b, until: ri + x.r }); });
    });
    const label = (a, b) => { const hs = headCells.filter(h => h.a === a && h.b === b).sort((p, q) => q.depth - p.depth); return hs.length ? hs[0].t : ''; };
    const rowBy = re => (sec.rows || []).find(r => re.test(cellOf(r[0]).t));
    const school = rowBy(/구성비율|^비율$/), all = rowBy(/로스쿨\s*전체/);
    if (!school) return null;
    const pct = t => { const m = String(t).match(/^(-?\d+(?:\.\d+)?)\s*%$/); return m ? +m[1] : null; };
    const cols = [], sv = [], av = [];
    const aMap = {};
    if (all) spans(all, new Set()).forEach(x => { aMap[x.a + ':' + x.b] = pct(x.t); });
    spans(school, new Set()).forEach((x, i) => {
      if (i === 0) return;   // 줄 이름 칸
      const l = label(x.a, x.b) || (headCells.filter(h => h.a <= x.a && h.b >= x.b).sort((p, q) => q.depth - p.depth)[0] || {}).t || '';
      if (!l || /정원|총계|합계|^남$|^여$/.test(l)) return;
      const v = pct(x.t); if (v == null) return;
      cols.push(l); sv.push(v); av.push(aMap[x.a + ':' + x.b] ?? null);
    });
    if (cols.length < 2) return null;
    return { sec, cols, sv, av };
  }
  const charts2 = [];
  function drawComp() {
    charts2.splice(0).forEach(c => c.destroy());
    if (typeof Chart === 'undefined') { compQueue = []; return; }
    const dim = css('--ink-dim');
    document.querySelectorAll('#anBody canvas[data-comp]').forEach(cv => {
      const c = compQueue[+cv.dataset.comp]; if (!c) return;
      const acc = getComputedStyle(cv.closest('.an-sec')).getPropertyValue('--k').trim() || css('--accent');
      // 비교선: 학교 묶음(인서울대형·수도권미니·지방로스쿨)과 전체 로스쿨을 함께 그린다
      { const aggAge = (D.overall && D.overall[st.year] && D.overall[st.year][c.sec.key]) || null;
        const i1 = c.cols.findIndex(k => normL(k) === '35~40'), i2 = c.cols.findIndex(k => /^41/.test(normL(k)));
        if (c.sec.key === 'age' && aggAge && aggAge.cols.some(k => normL(k) === '35이상') && i1 >= 0 && i2 >= 0) {
          const sum = (a, b) => a == null && b == null ? null : Math.round(((a || 0) + (b || 0)) * 10) / 10;
          c.sv[i1] = sum(c.sv[i1], c.sv[i2]); c.av[i1] = sum(c.av[i1], c.av[i2]); c.cols[i1] = '35 이상';
          [c.cols, c.sv, c.av].forEach(arr => arr.splice(i2, 1));
        } }
      const cmp = c.sec.compare, GL = D.groupLabels || {};
      const fromAgg = o => { if (!o) return null; const m = {}; o.cols.forEach((k, i) => { m[normL(k)] = Math.round(o.ratio[i] * 1000) / 10; }); return c.cols.map(k => m[normL(k)] ?? null); };
      const has = v => v && v.some(x => x != null);
      const gk = ['big', 'mini', 'regional'].includes(cmp) ? cmp : (D.lawGroups && D.lawGroups[st.school]);
      const grp = gk ? fromAgg(D.overallGroups && D.overallGroups[st.year] && D.overallGroups[st.year][gk] && D.overallGroups[st.year][gk][c.sec.key]) : null;
      let all = fromAgg(D.overall && D.overall[st.year] && D.overall[st.year][c.sec.key]);
      if (!has(all)) all = c.av;   // 2019~2021: 표의 '로스쿨 전체' 줄
      const sets = [{ label: short(st.school), data: c.sv, borderColor: acc, backgroundColor: acc, borderWidth: 4.5, tension: .15, pointRadius: 6, pointHoverRadius: 8, order: 0 }];
      if (has(grp)) sets.push({ label: `${GL[gk] || gk} 구성비율`, data: grp, borderColor: css('--ink'), backgroundColor: css('--ink'), borderWidth: 1.8, borderDash: [8, 4], pointStyle: 'rectRot', pointRadius: 4, order: 1, tension: .15, spanGaps: true });
      if (has(all)) sets.push({ label: '전체 로스쿨 구성비율', data: all, borderColor: '#d4a017', backgroundColor: '#d4a017', borderWidth: 1.8, borderDash: [2, 4], pointStyle: 'triangle', pointRadius: 4, order: 2, tension: .15, spanGaps: true });
      charts2.push(new Chart(cv, {
        type: 'line',
        data: { labels: c.cols.map(l => l.length > 6 ? l.split(' ') : l), datasets: sets },
        options: {
          responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
          plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } }, tooltip: { callbacks: { label: x => `${x.dataset.label} ${x.raw}%` } } },
          scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: css('--border') }, ticks: { callback: v => v + '%' } } }
        }
      }));
    });
    compQueue = [];
  }

  // ---------- 학교별 ----------
  function renderSchool() {
    const it = item(st.year, st.school);
    const lecAll = (D.lec && D.lec[st.school]) || {}, lecY = lecAll[String(st.year)];
    const lecBtn = l => l ? `<a class="an-btn ghost" href="${esc(l.url)}" target="_blank" rel="noopener">법률저널 ${l.scope === 'multi' ? '종합 ' : ''}기사 ›</a>` : '';
    let h = '';
    if (st.year === 2022) {
      const u = (lecY && lecY.url) || (D.lec2022 && D.lec2022[st.school]), g22 = D.gongsi2022 && D.gongsi2022[st.school];
      h = `<div class="card pad an-head"><h2>2022학년도 ${esc(st.school)}</h2><p class="an-empty">2022학년도는 카페 분석 글이 없다. 법률저널의 합격자 분석 기사를 참고해 주세요.</p>${u || g22 ? `<div class="an-links">${u ? `<a class="an-btn" href="${esc(u)}" target="_blank" rel="noopener">${lecY && lecY.scope === 'multi' ? '법률저널 2022학년도 종합 기사' : `법률저널 2022학년도 ${esc(short(st.school))} 합격자 분석`} ›</a>` : ''}${g22 ? `<a class="an-btn ghost" href="${esc(g22)}" target="_blank" rel="noopener">학교 공시자료 ›</a>` : ''}</div>` : ''}</div>`;
    } else if (!it) {
      h = `<div class="card pad an-head"><h2>${st.year}학년도 ${esc(st.school)}</h2><p class="an-empty">이 학년도 분석 자료가 없다.</p></div>`;
    } else {
      h = `<div class="card pad an-head">
        <h2>${it.year}학년도 ${esc(it.school)}</h2>
        <div class="an-links">${it.url ? `<a class="an-btn" href="${esc(cafe(it.url))}" target="_blank" rel="noopener">카페 원문 보기 ›</a>` : ''}${it.gongsi ? `<a class="an-btn ghost" href="${esc(it.gongsi)}" target="_blank" rel="noopener">학교 공시자료 ›</a>` : ''}${lecBtn(lecY)}</div>
        ${it.chuhap ? `<p class="an-chu"><b>추가합격자</b> ${esc(it.chuhap)}</p>` : ''}
      </div>`;
      const txt = textHtml(it.text);
      if (txt) h += `<div class="card pad an-text"><h3>박도현 변호사의 분석</h3>${txt}</div>`;
      h += `<div class="an-secs">${it.sections.filter(x => !HIDE_KEYS.includes(x.key)).map(sectionHtml).join('')}</div>`;
    }
    // 학교별 법률저널 입학자 분석 기사(모든 학년도, 카페 글이 없는 2025·2026학년도 포함)
    const lys = Object.keys(lecAll).sort((a, b) => b - a);
    if (lys.length) h += `<div class="card pad an-lec"><h3>법률저널 ${esc(short(st.school))} 신입생 분석 기사</h3><ul>${lys.map(y => `<li${+y === st.year ? ' class="on"' : ''}><b>${y}학년도</b>${lecAll[y].scope === 'multi' ? '<i class="an-multi">종합</i>' : ''}<a href="${esc(lecAll[y].url)}" target="_blank" rel="noopener">${esc(lecAll[y].title || `법률저널 ${y}학년도 ${short(st.school)} 기사`)}</a>${lecAll[y].date ? `<span>${esc(lecAll[y].date.replace(/-/g, '.'))}</span>` : ''}</li>`).join('')}</ul></div>`;
    $('#anBody').innerHTML = h;
    drawComp();
    drawTrend();
  }

  // ---------- 추이 그래프(LEET·학점·영어) ----------
  // 원문 값 → 그릴 숫자. "970~985" 같은 구간은 가운데 값(approx), "P/F"·"900~"·"90+"처럼 숫자 하나로 못 정하는 값은 뺀다.
  function parseVal(raw) {
    let s = String(raw == null ? '' : raw).replace(/,/g, '').trim();
    const hint = (s.match(/\/\s*(4\.[35])\s*$/) || [])[1];
    s = s.replace(/\/\s*4\.[35]\s*$/, '').trim();
    if (/^\d+(\.\d+)?$/.test(s)) return { v: +s, raw: String(raw), hint };
    const m = s.match(/^(\d+(?:\.\d+)?)\s*~\s*(\d+(?:\.\d+)?)$/);
    if (m) return { v: Math.round((+m[1] + +m[2]) / 2 * 100) / 100, raw: String(raw), approx: true, hint };
    return null;
  }
  const METRICS = {
    leet: { name: 'LEET', unit: () => '표준점수', label: () => 'LEET(언어+추리 표준점수)' },
    gpa: {
      name: '학점',
      unit: (p, head) => p.v > 5 ? '100' : (p.hint || (/4\.3/.test(head) ? '4.3' : '4.5')),
      label: u => u === '100' ? '학점(100점 환산·백분위)' : `학점(평점, ${u} 만점)`
    },
    eng: {
      name: '영어',
      unit: p => p.v >= 100 ? 'TOEIC' : '환산',
      label: u => u === 'TOEIC' ? '영어(TOEIC 점수)' : '영어(학교 환산점)'
    }
  };
  const KEYS = ['평균', '상위 25%', '상위 75%'];

  // 화면 요소: 카드·제목·그래프·설명(index.html의 .an-trends)
  const TREND_EL = {
    leet: { card: '#anTrendLeetCard', title: '#anTrendTitle', cv: '#anTrend', note: '#anTrendLeetNote' },
    gpa: { card: '#anTrendGpaCard', title: '#anTrendGpaTitle', cv: '#anTrendGpa', note: '#anTrendGpaNote' },
    eng: { card: '#anTrendEngCard', title: '#anTrendEngTitle', cv: '#anTrendEng', note: '#anTrendEngNote' }
  };
  function drawMetric(field) {
    const M = METRICS[field], E = TREND_EL[field], cid = field, card = $(E.card);
    if (charts[cid]) { charts[cid].destroy(); delete charts[cid]; }
    const ys = years().filter(y => y !== 2022).sort((a, b) => a - b);
    // 해마다 대표 전형의 평균·상위 25%·상위 75% 값과 그 해의 단위
    const rows = ys.map(y => {
      const it = item(y, st.school), r = it && rep(it);
      const e = { y, track: r ? r.track : '', unit: null, vals: {}, skip: [] };
      if (!r) return e;
      // 학교가 25%·50%·75%를 총점 석차 지점 점수로 공개한 해(rankBased)는 평균만 찍는다
      e.rank = !!r._rank;
      KEYS.filter(k => !e.rank || k === '평균').forEach(k => {
        const raw = r.stats[k] && r.stats[k][field];
        if (raw == null || raw === '') return;
        const p = parseVal(raw);
        if (!p) { e.skip.push(`${k} ${raw}`); return; }
        const u = M.unit(p, r._head);
        if (!e.unit) e.unit = u;
        if (u === e.unit) e.vals[k] = p;
      });
      return e;
    });
    const cnt = {};
    rows.forEach(e => { if (e.unit) cnt[e.unit] = (cnt[e.unit] || 0) + 1; });
    const units = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
    if (!units.length) { card.hidden = true; return; }   // 그릴 값이 없으면 그래프를 띄우지 않는다
    // 고른 학년도에 그 항목이 반영되지 않았으면(P/F·공란 등) 그 그래프도 띄우지 않는다(예: 2024 건국대 영어)
    const sel = rows.find(e => e.y === st.year);
    if (sel && item(st.year, st.school) && !Object.keys(sel.vals).length) { card.hidden = true; return; }
    card.hidden = false;
    const main = units.slice(0, 2);
    const acc = getComputedStyle(card).getPropertyValue('--k').trim() || css('--accent'), dim = css('--ink-dim'), alt = css('--final');
    const style = { '평균': [], '상위 25%': [6, 4], '상위 50%': [12, 3, 2, 3], '상위 75%': [2, 3] };
    const ds = [];
    main.forEach((u, ui) => KEYS.forEach(k => {
      const data = rows.map(e => e.unit === u && e.vals[k] ? e.vals[k].v : null);
      if (!data.some(v => v != null)) return;   // 값이 없는 계열은 범례에서도 뺀다
      const color = k === '평균' ? (ui ? alt : acc) : dim;
      ds.push({
        label: k + (ui ? ' ▲' : ''), data, yAxisID: ui ? 'y1' : 'y',
        raws: rows.map(e => e.unit === u && e.vals[k] ? e.vals[k].raw : ''),
        borderColor: color, backgroundColor: color, borderDash: style[k], tension: .2, spanGaps: true,
        borderWidth: k === '평균' ? 4.5 : 1.8, order: k === '평균' ? 0 : 1,
        pointRadius: k === '평균' ? (ui ? 7 : 6) : (ui ? 4 : 3), pointStyle: ui ? 'triangle' : 'circle'
      });
    }));
    const notes = [];
    const rk = rows.filter(e => e.rank && Object.keys(e.vals).length).map(e => e.y);
    if (rk.length) notes.push(`${rk.join('·')}학년도는 학교가 총점 석차 기준 지점의 점수로 공개해 25%·75%는 생략하고 평균만 찍었다.`);
    if (main.length > 1) notes.push(`해마다 공개 기준이 달라 ${rows.filter(e => e.unit === main[1]).map(e => e.y).join('·')}학년도(▲)는 오른쪽 축(${M.label(main[1])}), 나머지 해는 왼쪽 축(${M.label(main[0])}) 기준이다.`);
    units.slice(2).forEach(u => notes.push(`${rows.filter(e => e.unit === u).map(e => e.y).join('·')}학년도는 ${M.label(u)} 기준이라 그래프에서 뺐다.`));
    const ap = rows.filter(e => e.unit && main.includes(e.unit) && Object.values(e.vals).some(p => p.approx));
    if (ap.length) notes.push(`구간으로 공개된 값(${ap.map(e => `${e.y} ${Object.values(e.vals).filter(p => p.approx).map(p => p.raw)[0]}`).join(', ')})은 구간의 가운데 값으로 찍었다.`);
    const sk = rows.filter(e => e.skip.length && !Object.keys(e.vals).length);
    if (sk.length) notes.push(`숫자 하나로 정할 수 없는 해(${sk.map(e => `${e.y} ${e.skip[0].replace(/^\S+ /, '').replace(/^\S+ /, '')}`).join(', ')})는 뺐다.`);
    $(E.title).textContent = `${short(st.school)} 신입생 ${M.name} 추이` + (main.length === 1 ? ` · ${M.label(main[0]).replace(/^\S+?\(/, '').replace(/\)$/, '')}` : '');
    $(E.note).textContent = notes.join(' ');
    $(E.note).hidden = !notes.length;
    const scales = { x: { grid: { display: false } }, y: { grid: { color: css('--border') }, title: { display: main.length > 1, text: M.label(main[0]) } } };
    if (main.length > 1) scales.y1 = { position: 'right', grid: { display: false }, title: { display: true, text: '▲ ' + M.label(main[1]) } };
    charts[cid] = new Chart($(E.cv), {
      type: 'line',
      data: { labels: ys.map(String), datasets: ds },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } },
          tooltip: { callbacks: { afterTitle: c => rows[c[0].dataIndex].track ? `전형: ${rows[c[0].dataIndex].track}` : '', label: c => `${c.dataset.label}: ${c.dataset.raws[c.dataIndex] || c.raw}` } }
        },
        scales,
        onClick: (e, els) => { if (els.length) { st.year = ys[els[0].index]; render(); } }
      }
    });
  }
  function drawTrend() {
    if (typeof Chart === 'undefined') return;
    drawMetric('leet');
    drawMetric('gpa');
    drawMetric('eng');
  }

  // ---------- 학교 비교 ----------
  // 학교 비교 산점도의 점(학년도별)
  function cmpPoints(y) {
    // LEET-학점 산점도: 대표 전형의 LEET 평균 × 학점 평균. 학점은 100점 환산·백분위로 공개한 학교만(평점 4.5·4.3 만점은 축이 달라 뺀다)
    const pts = [], out = [];
    const rows = D.items.filter(x => x.year === y && x.school !== SUMMARY), sum = D.items.find(x => x.year === y && x.school === SUMMARY);
    // 2025·2026처럼 요약표에 25개교 학점 평균(백분위)이 있으면 그 값을 쓴다
    const st0 = sum && sum.sections.find(x => (x.head || [])[0] && x.head[0].some(h => /학점\s*평균/.test(h)));
    if (st0) {
      const hd = st0.head[0].map(h => cellOf(h).t), iL = hd.findIndex(h => /LEET/.test(h)), iG = hd.findIndex(h => /학점/.test(h)), iT = hd.findIndex(h => /전형/.test(h));
      const ALIAS = { '외대': '한국외국어대학교', '시립': '서울시립대학교', '이화': '이화여자대학교', '성균관': '성균관대학교' };
      const scs = rows.map(it => it.school);
      const full = n => ALIAS[n] || scs.find(sc => sc === n + '대학교') || scs.find(sc => short(sc) === n || short(sc) === n + '대') || scs.find(sc => sc.startsWith(n));
      st0.rows.forEach(r => { const sc = full(cellOf(r[0]).t), L = num(cellOf(r[iL]).t), G = num(cellOf(r[iG]).t);
        if (sc && L != null && G != null) pts.push({ x: L, y: G, s: sc, t: iT >= 0 ? cellOf(r[iT]).t : '', g: (D.lawGroups || {})[sc] || 'regional' }); });
    }
    if (!pts.length) rows.forEach(it => {
      const r = rep(it); if (!r) return;
      const L = num(r.stats['평균'] && r.stats['평균'].leet), G = parseVal(r.stats['평균'] && r.stats['평균'].gpa);
      if (L == null) return;
      if (!G || G.v <= 5) { out.push(short(it.school)); return; }
      pts.push({ x: L, y: G.v, s: it.school, t: r.track, g: (D.lawGroups || {})[it.school] || 'regional' });
    });
    return { pts, out };
  }
  // 축 범위는 학년도 묶음 안에서 통일한다: 2023~2026학년도 한 묶음, 2019~2021학년도 한 묶음(LEET 5점, 학점 1점 단위로 넓힘)
  const _bounds = {};
  function cmpBounds(y) {
    const grp = y >= 2023 ? 'new' : 'old';
    if (_bounds[grp]) return _bounds[grp];
    const all = years().filter(v => v !== 2022 && (v >= 2023) === (grp === 'new')).flatMap(v => cmpPoints(v).pts);
    const xs = all.map(p => p.x), ys = all.map(p => p.y);
    return (_bounds[grp] = { x0: Math.floor(Math.min(...xs) / 5) * 5, x1: Math.ceil(Math.max(...xs) / 5) * 5, y0: Math.floor(Math.min(...ys)), y1: Math.min(100, Math.ceil(Math.max(...ys))) });
  }

  function renderCompare() {
    const y = st.year;
    const rows = D.items.filter(x => x.year === y && x.school !== SUMMARY);
    const sum = D.items.find(x => x.year === y && x.school === SUMMARY);
    // 맨 위: 25개 로스쿨 요약(정량 분포표 등)
    // 요약: 표(summary)와 참고 표만. 예전 카페 산점도 그림(image)은 위 산점도와 겹치고 '메가로스쿨' 표기가 있어 뺀다
    const sumNotes = sum ? sum.sections.filter(x => x.key === 'summary').flatMap(x => x.notes || []) : [];
    $('#anCmpTop').innerHTML = '';   // 오른쪽 요약표는 두지 않는다(2026.11.29). 요약표 값은 산점도 점·전체 평균 점선·각주에만 쓴다
    if (y === 2022 || !rows.length) {
      $('#anCmpWrap').hidden = true;   // 그래프는 지우지 않고 감춰, 다른 학년도로 돌아오면 점이 이어서 움직이게 한다
      $('#anCmpBody').innerHTML = `<p class="an-empty">${y}학년도는 카페 분석 글이 없다. '학교별 분석' 화면에서 법률저널 기사 링크를 볼 수 있다.</p>`;
      return;
    }
    const { pts, out } = cmpPoints(y);
    const B = cmpBounds(y);
    $('#anCmpWrap').hidden = !pts.length;
    $('#anCmpTitle').textContent = `${y}학년도 25개교 비교 · 신입생 평균 LEET-학점(대표 전형)`;
    // 전체 평균(요약표 '전체 평균' 줄)은 점선으로 긋는다
    const st1 = sum && sum.sections.find(x => x.key === 'summary' && (x.head || [])[0]);
    let avg = null;
    if (st1) { const hd = st1.head[0].map(h => cellOf(h).t), iL = hd.findIndex(h => /LEET/.test(h)), iG = hd.findIndex(h => /학점/.test(h));
      const ar = (st1.rows || []).find(r => /전체\s*평균/.test(cellOf(r[0]).t));
      if (ar) { const cs = ar.map(v => cellOf(v)); const pos = []; cs.forEach(c => { for (let k = 0; k < c.c; k++) pos.push(c.t); });
        const L = num(pos[iL]), G = num(pos[iG]); if (L != null && G != null) avg = { L, G }; } }
    const hint = ['가로는 LEET 평균, 세로는 학점 평균(100점 환산·백분위)이다. 점을 누르면 그 학교 분석으로 이동한다.'];
    if (out.length) hint.push(`학점을 평점(4.5·4.3 만점)이나 범위로 공개한 학교(${out.join('·')})는 축이 달라 뺐다.`);
    $('#anCmpHint').innerHTML = `<ul class="an-notes">${hint.concat(sumNotes.map(n => n.replace(/^[-*※]\s*/, ''))).map(n => `<li>${linkify(n)}</li>`).join('')}</ul>`;
    $('#anCmp').parentElement.style.height = '';
    const GL = D.groupLabels || {}, gc = { big: '#d62839', mini: '#1f6fd1', regional: '#e89b00' };   // 묶음끼리 색상·밝기가 확실히 다르게(빨강·파랑·주황)
    // 묶음별·학교 이름순으로 점 순서를 고정해, 학년도를 바꾸면 같은 학교 점이 새 자리로 미끄러져 가게 한다
    const GROUPS = ['big', 'mini', 'regional'];
    const dsData = GROUPS.map(g => pts.filter(p => p.g === g).sort((a, b) => a.s.localeCompare(b.s, 'ko')));
    if (charts.cmp && pts.length) {
      const ch = charts.cmp; ch.$avg = avg;
      GROUPS.forEach((g, i) => { ch.data.datasets[i].data = dsData[i]; });
      Object.assign(ch.options.scales.x, { min: B.x0, max: B.x1 }); Object.assign(ch.options.scales.y, { min: B.y0, max: B.y1 });
      ch.update();
    } else if (typeof Chart !== 'undefined' && pts.length) charts.cmp = new Chart($('#anCmp'), {
      type: 'scatter',
      data: { datasets: GROUPS.map((g, i) => ({ label: GL[g] || g, data: dsData[i], backgroundColor: gc[g], borderColor: gc[g], pointRadius: c => c.chart.width < 520 ? 4 : c.chart.width >= 1000 ? 7 : 6, pointHoverRadius: c => c.chart.width < 520 ? 6 : 9 })) },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,   // 처음 그릴 때는 아래에서 솟아오르지 않게 애니메이션 없이
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 10 } },
          tooltip: { callbacks: { label: c => `${short(c.raw.s)} · LEET ${c.raw.x} · 학점 ${c.raw.y} (${c.raw.t})` } }
        },
        scales: {
          x: { min: B.x0, max: B.x1, ticks: { stepSize: 5, font: c => ({ size: c.chart.width < 520 ? 10 : c.chart.width >= 1000 ? 13 : 12 }) }, title: { display: true, text: 'LEET 평균' }, grid: { color: css('--border') } },
          y: { min: B.y0, max: B.y1, ticks: { stepSize: 1, font: c => ({ size: c.chart.width < 520 ? 10 : c.chart.width >= 1000 ? 13 : 12 }) }, title: { display: c => c.chart.width >= 520, text: '학점 평균(100점 환산·백분위)' }, grid: { color: css('--border') } }
        },
        onClick: (e, els) => { if (els.length) { const el = els[0]; goSchool(charts.cmp.data.datasets[el.datasetIndex].data[el.index].s); } }
      },
      plugins: [{ id: 'anAvg', beforeDatasetsDraw(ch) {
        const avg = ch.$avg; if (!avg) return; const { ctx, chartArea: a, scales: { x, y } } = ch; ctx.save(); ctx.strokeStyle = css('--ink-dim'); ctx.setLineDash([6, 5]); ctx.lineWidth = 1.2;
        const px = x.getPixelForValue(avg.L), py = y.getPixelForValue(avg.G);
        ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = css('--ink-dim'); ctx.font = `800 ${ch.width >= 1000 ? 14 : ch.width < 520 ? 10.5 : 12}px Pretendard, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillText(`전체 평균 LEET ${avg.L}`, px + 4, a.bottom - 4); ctx.textAlign = 'right'; ctx.fillText(`전체 평균 학점 ${avg.G}`, a.right - 4, py - 3); ctx.restore();
      } }, { id: 'anLabels', afterDatasetsDraw(ch) {
        // 학교 이름이 겹치지 않게: 오른쪽 → 왼쪽 → 위 → 아래 → 대각선 순으로 빈 자리를 찾고, 다 막히면 조금 떨어진 자리에 가는 선으로 잇는다
        const sm = ch.width < 520, fs = sm ? 10 : ch.width >= 1000 ? 14 : 12;   // 넓으면 학교 이름을 키운다
        const ctx = ch.ctx; ctx.save(); ctx.font = `700 ${fs}px Pretendard, sans-serif`; ctx.textBaseline = 'middle';
        const a = ch.chartArea, H = fs + 2, placed = [], items = [];
        ch.data.datasets.forEach((d, di) => ch.getDatasetMeta(di).data.forEach((pt, i) => {
          const t = ({ '이화여대': '이화', '한국외대': '외대' })[short(d.data[i].s)] || short(d.data[i].s).replace(/대$/, '');
          items.push({ x: pt.x, y: pt.y, t, w: ctx.measureText(t).width });
          placed.push({ x0: pt.x - 6, y0: pt.y - 6, x1: pt.x + 6, y1: pt.y + 6 });   // 점 자리도 피한다
        }));
        const hit = b => b.x0 < a.left || b.x1 > a.right || b.y0 < a.top || b.y1 > a.bottom || placed.some(p => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
        items.sort((p, q) => p.y - q.y || p.x - q.x).forEach(it => {
          const c = (dx, dy, al) => { const x0 = al === 'left' ? it.x + dx : al === 'right' ? it.x + dx - it.w : it.x + dx - it.w / 2; return { x0, x1: x0 + it.w, y0: it.y + dy - H / 2, y1: it.y + dy + H / 2, tx: it.x + dx, ty: it.y + dy, al }; };
          const o = sm ? 6 : fs > 12 ? 11 : 9, v = sm ? 10 : fs > 12 ? 15 : 13;
          const cands = [c(o, 0, 'left'), c(-o, 0, 'right'), c(0, -v, 'center'), c(0, v, 'center'), c(o - 2, -v + 1, 'left'), c(o - 2, v - 1, 'left'), c(-o + 2, -v + 1, 'right'), c(-o + 2, v - 1, 'right')];
          let b = cands.find(x => !hit(x)), lead = false;
          if (!b) { lead = true; b = [c(16, -22, 'left'), c(16, 22, 'left'), c(-16, -22, 'right'), c(-16, 22, 'right'), c(26, 0, 'left'), c(-26, 0, 'right')].find(x => !hit(x)) || cands[0]; }
          if (lead) { ctx.save(); ctx.strokeStyle = css('--ink-dim'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(b.al === 'right' ? b.x1 : b.x0, b.ty); ctx.stroke(); ctx.restore(); }
          ctx.fillStyle = css('--ink'); ctx.textAlign = b.al; ctx.fillText(it.t, b.tx, b.ty);
          placed.push(b);
        });
        ctx.restore();
      } }]
    });
    if (charts.cmp && !charts.cmp.$avg) { charts.cmp.$avg = avg; charts.cmp.options.animation = { duration: 700, easing: 'easeInOutCubic' }; charts.cmp.update('none'); }
    // 표: 학교·전형별 정량 요약(원문 그대로)
    const g = (s, k, f) => s.stats[k] && s.stats[k][f] ? esc(s.stats[k][f]) : '<span class="empty">·</span>';
    const K6 = [['평균', '평균'], ['상위 25%', '25%'], ['상위 50%', '50%'], ['상위 75%', '75%'], ['최고', '최고'], ['최저', '최저']];
    // 학점이 평점(5 이하)이면 만점을 밝힌다: 표 머리글의 '학점(4.3)'·'학점(4.5)' 또는 값 뒤의 '/4.5'
    const gpaScale = s => { const v = s.stats['평균'] && s.stats['평균'].gpa; const p = parseVal(v); if (!p || p.v > 5 || /\/\s*4\.[35]/.test(v)) return '';
      return p.hint || (/학점\s*\(?\s*4\.3/.test(s._head || '') ? '4.3' : '4.5'); };
    // 그 학년도에 최고·최저를 공개한 학교가 하나도 없으면 그 칸을 뺀다(LEET·학점 따로)
    const allS = rows.flatMap(it => series(it));
    const hasMM = f => allS.some(s => ['최고', '최저'].some(k => s.stats[k] && s.stats[k][f]));
    const KS = { leet: hasMM('leet') ? K6 : K6.slice(0, 4), gpa: hasMM('gpa') ? K6 : K6.slice(0, 4) };
    const cells = (s, f) => { const sc = f === 'gpa' ? gpaScale(s) : '';
      return KS[f].map(([k], i) => `<td class="num${i === 0 ? ' tot gs' : ''}">${g(s, k, f)}${i === 0 && sc ? `<small class="an-scale">/${sc}</small>` : ''}</td>`).join(''); };
    let h = `<details class="an-more"><summary>학교·전형별 정량 표 펼쳐 보기</summary><div class="card scroll"><table class="grid an-cmp"><thead>
      <tr><th rowspan="2">학교</th><th rowspan="2">전형</th><th colspan="${KS.leet.length}" class="grp gs">LEET</th><th colspan="${KS.gpa.length}" class="grp gs">학점</th><th rowspan="2" class="gs">영어<br>평균</th></tr>
      <tr>${KS.leet.map(([, l], i) => `<th${i === 0 ? ' class="gs"' : ''}>${l}</th>`).join('')}${KS.gpa.map(([, l], i) => `<th${i === 0 ? ' class="gs"' : ''}>${l}</th>`).join('')}</tr></thead><tbody>`;
    rows.slice().sort((a, b) => a.school.localeCompare(b.school, 'ko')).forEach(it => {
      const ss = series(it);
      if (!ss.length) { h += `<tr class="split"><td class="sch"><a data-s="${esc(it.school)}">${esc(short(it.school))}</a></td><td colspan="${KS.leet.length + KS.gpa.length + 2}" class="note">정량 자료 없음(원문 참고)</td></tr>`; return; }
      ss.forEach((s, i) => {
        h += `<tr class="${i === 0 ? 'split' : ''}">${i === 0 ? `<td class="sch" rowspan="${ss.length}"><a data-s="${esc(it.school)}">${esc(short(it.school))}</a></td>` : ''}<td class="trk">${esc(s.track)}${s.basis ? `<small class="an-basis">${esc(s.basis)}</small>` : ''}</td>${cells(s, 'leet')}${cells(s, 'gpa')}<td class="num gs">${g(s, '평균', 'eng')}</td></tr>`;
      });
    });
    h += '</tbody></table></div><p class="hint">학점은 학교마다 반영 방식이 달라 그대로 비교할 수 없다. 평점으로 공개한 학교는 평균 옆에 만점(/4.5·/4.3)을 적었고, 나머지는 100점 환산·백분위다. 학교 이름을 누르면 그 학교 분석으로 이동한다.</p></details>';
    $('#anCmpBody').innerHTML = h;
  }

  window.Analysis = {
    show() { const first = !D; load().then(() => { if (!first) fromHash(); render(); }).catch(e => { console.error(e); $('#anBody').innerHTML = '<p class="an-empty">자료를 불러오지 못했다. 새로고침해 주세요.</p>'; }); }
  };
})();
