(function () {
  'use strict';
  const C = window.SITE_CONFIG, P = window.Chuhap, S = window.SCHEDULE;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const track = (name, params) => { if (window.track) window.track(name, params); };  // GA4 이벤트(js/analytics.js)

  // ---------------- 주소 ↔ 화면 상태(가상 해시) ----------------
  // 화면 상태는 예전처럼 '#chuhap/school/경희대학교' 같은 해시 문자열로 다룬다(LPH.hash()). 주소창에는 해시를 붙이지 않는다:
  //  - 그 상태에 정적 페이지가 있으면 그 경로만 쓴다(/khu/chuhap/, /rate/ …, scripts/build-static.mjs가 만든 페이지)
  //  - 없으면(전형일정·바로가기 등) 첫 화면 + 해시(/#schedule)
  //  - 첫 화면(/)을 해시 없이 열면 주소를 건드리지 않는다. 옛 해시 링크(/#chuhap/school/…)는 정적 경로로 바꿔 보여 준다.
  // 정적 페이지는 <html data-static-path="/khu/chuhap/" data-static-hash="#chuhap/school/경희대학교">로 열린다.
  // 화면 코드: 해시 읽기는 LPH.hash(), 상태 반영은 history.replaceState(null, '', '#…')(아래에서 경로로 바꾼다), 이동은 <a href="#…"> 또는 LPH.go('#…').
  const SPC = C.staticPages || {}, SP_SHORT = SPC.short || {}, BUILT = SPC.tabs || [];
  const TABDIR = { chuhap: '추합', analysis: '입결', compet: '경쟁률', schoolinfo: '학교정보' };
  function staticPath(hash) {
    const p = String(hash || '').slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    const dir = TABDIR[p[0] || 'chuhap']; if (!dir || !BUILT.includes(dir)) return '/';
    const sch = p.find(x => SP_SHORT[x]);
    const one = p[0] === 'chuhap' ? /^(school|predict)$/.test(p[1] || '') : p[0] === 'analysis' ? p[1] !== 'compare' : p[0] === 'compet' ? p[1] === 'school' : p[0] === 'schoolinfo' ? p[2] === 'school' : false;
    if (SPC.english) { const d = (SPC.dir || {})[dir], c = (SPC.codes || {})[sch]; return one && sch && c ? `/${c}/${d}/` : `/${d}/`; }
    return one && sch ? `/${dir}/${SP_SHORT[sch]}/` : `/${dir}/`;
  }
  const STD = document.documentElement.dataset;
  const syncStatic = () => { const c = $('#staticSum'); const on = !!STD.staticPath && decodeURI(location.pathname) === STD.staticPath; if (c) c.hidden = !on; document.documentElement.classList.toggle('lp-sum', !!c && on); };   // lp-sum: 요약 카드가 보이는 동안 겹치는 화면 표를 숨긴다(css)
  const rs = history.replaceState.bind(history), ps = history.pushState.bind(history);
  let vh = location.hash || (STD.staticPath && decodeURI(location.pathname) === STD.staticPath ? STD.staticHash || '' : '');
  const urlFor = h => { const p = staticPath(h); return p !== '/' ? encodeURI(p) + location.search : '/' + location.search + h; };
  function setUrl(h, push) {
    vh = h;
    (push ? ps : rs)({ lph: h }, '', h ? urlFor(h) : location.pathname + location.search);
    syncStatic();
  }
  window.LPH = {
    hash: () => vh,
    go(h, push) { if (h === vh) return; setUrl(h, push !== false); window.dispatchEvent(new HashChangeEvent('hashchange')); }
  };
  history.replaceState = (st, t, u) => (typeof u === 'string' && u[0] === '#') ? setUrl(u, false) : rs(st, t, u);
  history.pushState = (st, t, u) => (typeof u === 'string' && u[0] === '#') ? setUrl(u, true) : ps(st, t, u);
  setUrl(vh, false);
  // 주소창에 해시를 직접 넣었을 때(옛 링크·손으로 입력): 상태로 받아들이고 주소는 경로로 바꾼다. 다른 hashchange 처리보다 먼저 돈다.
  window.addEventListener('hashchange', () => { if (location.hash) { const h = location.hash; vh = h; rs({ lph: h }, '', urlFor(h)); syncStatic(); } }, true);
  // 뒤로·앞으로: 기록에 담아 둔 상태로 화면을 다시 그린다
  window.addEventListener('popstate', e => {
    if (!(e.state && 'lph' in e.state)) return;   // 해시만 바뀐 기록은 hashchange가 처리한다
    if (e.state.lph === vh) { syncStatic(); return; }
    vh = e.state.lph; syncStatic();
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  // <a href="#…"> 클릭: 주소창에 해시를 붙이지 않고 가상 해시로 이동한다(새 탭 열기 등 보조 클릭은 그대로)
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const h = a.getAttribute('href'); if (h.length < 2) return;
    e.preventDefault(); LPH.go(h);
  });

  // ---------------- 탭 이동 ----------------
  let bannerSetTab = null;   // 배너 묶음 바꾸기(아래 banners()가 채운다)
  const tabHooks = [];       // 탭이 바뀔 때 부를 함수(카페 공지 노출 측정 등)
  function showTab() {
    const t = (LPH.hash() || '#chuhap').slice(1).split('/')[0];
    const id = ['chuhap', 'schedule', 'analysis', 'compet', 'schoolinfo', 'links'].includes(t) ? t : 'chuhap';
    document.querySelectorAll('.tab').forEach(el => el.classList.toggle('on', el.id === 'tab-' + id));
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.tab === id));
    document.body.dataset.tab = id;
    if (bannerSetTab) bannerSetTab(id);
    tabHooks.forEach(fn => fn(id));
    $('#chuhapFoot').hidden = id !== 'chuhap';
    if (id === 'chuhap') chuhapRoute();
    if (id === 'chuhap') drawCharts();
    if (id === 'analysis' && window.Analysis) window.Analysis.show();
    if (LAZY[id]) lazyTab(id);
  }

  // 경쟁률·학교정보 탭: 탭을 처음 열 때 그 탭의 스크립트를 불러오고, 탭을 열 때마다 open()을 부른다. 연결 규칙(각 파일이 지킨다):
  //   js/compet.js     → window.Compet     = { open() }   그릴 자리 #competRoot(패널 #tab-compet), 주소 #compet/{보기}/{학년도|학교}
  //   js/schoolinfo.js → window.SchoolInfo = { open() }   그릴 자리 #schoolinfoRoot(패널 #tab-schoolinfo), 주소 #schoolinfo/…
  //   open()은 탭 전환·하위 주소 변경(hashchange) 때마다 불린다. 처음 열릴 때 json을 불러오고, 하위 주소는 각 파일이 LPH.hash()(가상 해시)로 해석한다.
  //   app.js는 주소가 'compet'·'schoolinfo'로 시작하면 탭만 연다. 파일이 없거나 오류가 나면 '준비 중'을 띄운다.
  const LAZY = {
    compet: { src: '/js/compet.js', api: 'Compet', root: '#competRoot' },
    schoolinfo: { src: '/js/schoolinfo.js', api: 'SchoolInfo', root: '#schoolinfoRoot' }
  };
  function lazyTab(id) {
    const L = LAZY[id], el = $(L.root);
    const ready = () => { el.innerHTML = '<p class="lazy-msg">준비 중이다. 곧 열린다.</p>'; };
    const open = () => {
      const A = window[L.api];
      if (!A || typeof A.open !== 'function') { L.state = 'fail'; ready(); return; }
      try { A.open(); L.state = 'ready'; } catch (e) { console.error(L.src, e); if (L.state !== 'ready') { L.state = 'fail'; ready(); } }
    };
    if (L.state === 'ready') return open();
    if (L.state) return;   // 불러오는 중이거나 실패
    L.state = 'loading';
    if (window[L.api]) return open();   // index.html에서 이미 불러온 경우
    el.innerHTML = '<p class="lazy-msg">불러오는 중…</p>';
    const s = document.createElement('script');
    s.src = L.src + '?v=' + encodeURIComponent(C.bannerVersion || '');
    s.onload = () => { if (el.querySelector('.lazy-msg')) el.innerHTML = ''; open(); };
    s.onerror = () => { L.state = 'fail'; ready(); };
    document.body.appendChild(s);
  }
  window.addEventListener('hashchange', () => { showTab(); track('tab_change', { tab: document.body.dataset.tab }); });

  // 추합현황 하위 주소: #chuhap(학년도별) · #chuhap/school/{정식 학교명}(학교별 추이) · #chuhap/predict[/{학교}[/{가군|나군|합계}]]
  const SCHOOL_VIEWS = ['school', 'predict'];
  const isSchoolMode = () => SCHOOL_VIEWS.includes(state.view);
  function chuhapRoute() {
    const parts = (LPH.hash() || '').slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (parts[1] === 'predict' && PD) {
      if (state.view !== 'predict') pdFrom = 'direct';
      state.view = 'predict';
      if (parts[2] && C.groups[parts[2]]) { if (state.school !== parts[2]) state.pgroup = ''; state.school = parts[2]; }
      if (parts[3]) state.pgroup = parts[3];
    } else if (parts[1] === 'school') {
      state.view = 'school';
      if (parts[2]) state.school = parts[2];
    } else if (isSchoolMode()) state.view = state.yview || 'table';   // 머리글 '추합현황'을 누르면 학년도별로 돌아간다
    else return;
    if (DATA[state.year]) render();
  }
  // 학교별 보기의 학교·군을 주소에 반영(기록을 쌓지 않게 replaceState)
  function syncHash() {
    if (document.body.dataset.tab !== 'chuhap') return;
    const want = state.view === 'predict' ? `#chuhap/predict/${encodeURIComponent(state.school)}/${encodeURIComponent(state.pgroup || '')}`
      : state.view === 'school' ? `#chuhap/school/${encodeURIComponent(state.school)}`
      : (/^#chuhap\/(predict|school)/.test(LPH.hash()) ? '#chuhap' : null);
    if (want && want !== LPH.hash()) history.replaceState(null, '', want);
  }

  function segment(el, attr, onPick) {
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      onPick(b.dataset[attr]);
    });
  }

  // ---------------- 추합현황 데이터 ----------------
  const DATA = {};            // year -> parsed
  const state = { year: C.years[0].year, group: 'all', view: 'table', q: '', school: '', yview: 'table', sview: 'school' };   // yview·sview: 갈래를 오갈 때 돌아갈 보기
  let source = '';

  function csvUrl(y) {
    if (C.publishedId) return `https://docs.google.com/spreadsheets/d/e/${C.publishedId}/pub?gid=${y.gid}&single=true&output=csv&t=${Date.now()}`;
    return null;
  }

  async function loadYear(y) {
    const live = csvUrl(y);
    if (live) {
      try {
        const r = await fetch(live, { cache: 'no-store' });
        if (!r.ok) throw new Error(r.status);
        const t = await r.text();
        if (!/학교명/.test(t)) throw new Error('형식 오류');
        return { text: t, live: true };
      } catch (e) { console.warn(y.year, '실시간 읽기 실패 → 스냅샷 사용', e); }
    }
    const r = await fetch(`/data/${y.year}.csv`);
    return { text: await r.text(), live: false };
  }

  // 한 군만 모집하는 학교: 시트의 첫 칸 값을 실제 군으로 옮긴다
  function applyGroups(d) {
    const over = (C.groupsByYear || {})[d.year] || {};
    d.schools.forEach(s => {
      const g = over[s.school] || (C.groups || {})[s.school];
      s.kind = g || '';
      const has = k => (s.total[k] && s.total[k].raw) || Object.values(s.weeks).some(w => w[k] && w[k].raw);
      if (g === 'AB') {
        // 가·나군 분할 모집 학교인데 총계가 한 칸에만 있으면 가·나 통합 선발로 본다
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

  let VERIFIED = {};
  // 정보공개청구로 확인한 값(시트의 빨간 글자) 표시
  function applyVerified(d) {
    const v = VERIFIED[d.year] || {};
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
        const cellv = key === 'total' ? s.total[g] : (s.weeks[key] || {})[g];
        if (cellv) cellv.verified = true;
      });
    });
    return d;
  }

  async function loadAll() {
    try { VERIFIED = await (await fetch('/data/verified.json', { cache: 'no-cache' })).json(); } catch (e) { VERIFIED = {}; }
    const ALL = C.years.concat(C.historyYears || []);
    const res = await Promise.all(ALL.map(async y => {
      try {
        const { text, live } = await loadYear(y);
        DATA[y.year] = applyGroups(applyVerified(P.parseYearSheet(P.parseCSV(text), y.year)));
        return live;
      } catch (e) { console.error(y.year, e); return null; }
    }));
    const liveCnt = res.filter(x => x === true).length;
    const cur = DATA[C.years[0].year];
    const st = $('#dataStatus');
    if (liveCnt === ALL.length) { source = 'live'; st.textContent = `시트 실시간 연결 · ${cur ? cur.year + '학년도 ' + cur.updated : ''}`; }
    else if (liveCnt > 0) { source = 'mixed'; st.textContent = `일부 연도만 실시간 연결됨(${liveCnt}/${ALL.length}) · 나머지는 저장본`; st.classList.add('warn'); }
    else { source = 'snapshot'; st.textContent = `저장본 표시 중 · ${cur ? cur.year + '학년도 ' + cur.updated : ''}`; }
    buildControls();
    render();
  }

  // ---------------- 컨트롤 ----------------
  function buildControls() {
    $('#yearSeg').innerHTML = C.years.filter(y => DATA[y.year]).map(y =>
      `<button data-y="${y.year}" class="${y.year === state.year ? 'on' : ''}">${y.year}<small>학년도</small></button>`).join('');
    const names = new Set();
    C.years.concat(C.historyYears || []).forEach(y => DATA[y.year] && DATA[y.year].schools.forEach(s => names.add(s.school)));
    const list = [...names].sort((a, b) => a.localeCompare(b, 'ko'));
    state.school = state.school || list[0];
    // 학교별 갈래의 첫 보기 이름: 자료가 있는 학년도 범위(예: 2020~2026학년도 추이)
    const ys = C.years.concat(C.historyYears || []).map(y => y.year).filter(y => DATA[y]);
    if (ys.length) $('#trendBtn').textContent = `${Math.min(...ys)}~${Math.max(...ys)}학년도 추이`;
    $('#schoolSel').innerHTML = list.map(n => `<option ${n === state.school ? 'selected' : ''}>${esc(n)}</option>`).join('');
  }
  segment($('#yearSeg'), 'y', v => { state.year = +v; render(); track('year_select', { year: +v }); });
  const pickGroup = v => { state.group = v; render(); track('group_select', { group: v }); };
  segment($('#groupSeg'), 'g', pickGroup);
  segment($('#groupSeg2'), 'g', pickGroup);
  const pickView = v => { if (v === 'predict' && state.view !== 'predict') pdFrom = state.view; state.view = v; render(); track('view_select', { view: v }); };
  segment($('#viewSeg'), 'v', pickView);
  segment($('#viewSeg2'), 'v', pickView);
  // 맨 위 갈래 탭: 학년도별(한 학년도 25개교) ↔ 학교별(한 학교 여러 학년도). 각 갈래에서 마지막으로 본 보기로 돌아간다
  segment($('#modeSeg'), 'm', m => {
    if ((m === 'school') === isSchoolMode()) return;
    if (m === 'school' && state.sview === 'predict') pdFrom = state.view;
    state.view = m === 'school' ? state.sview : state.yview;
    render(); track('view_select', { view: m });
  });
  $('#q').addEventListener('input', e => { state.q = e.target.value.trim(); render(); });
  $('#schoolSel').addEventListener('change', e => { state.school = e.target.value; state.pgroup = ''; render(); });
  $('#pdGroup').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { state.pgroup = b.dataset.g; render(); } });

  // 학년도별 표·25개교 비교에서 학교를 누르면 → 그 학교의 학교별 보기
  function goSchool(name) {
    if (state.sview === 'predict') pdFrom = state.view;
    state.school = name; state.view = state.sview || 'school'; state.pgroup = '';
    render(); $('#modeSeg').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // 학교별 추이 그래프에서 학년도를 누르면 → 그 학년도의 학년도별 표
  function goYear(y) {
    if (!C.years.some(x => x.year === y)) return;
    state.year = y; state.view = state.yview || 'table';
    render(); $('#modeSeg').scrollIntoView({ behavior: 'smooth', block: 'start' });
    track('year_select', { year: y });
  }
  // 갈래·보기에 맞게 선택 버튼 상태를 맞춘다
  function syncControls() {
    const sm = isSchoolMode();
    if (sm) state.sview = state.view; else state.yview = state.view;
    const on = (sel, attr, val) => document.querySelectorAll(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset[attr] === String(val)));
    on('#modeSeg', 'm', sm ? 'school' : 'year');
    on('#yearSeg', 'y', state.year);
    on('#groupSeg', 'g', state.group); on('#groupSeg2', 'g', state.group);
    on('#viewSeg', 'v', state.view); on('#viewSeg2', 'v', state.view);
    $('#ctlYear').hidden = sm; $('#ctlSchool').hidden = !sm;
    if (state.school && $('#schoolSel').value !== state.school) $('#schoolSel').value = state.school;
    // 학교별 추이의 군: 가·나 분할 학교만 고른다. 예측은 예측 전용 군(가군·나군·가+나 합계)
    $('#groupSeg2G').hidden = state.view !== 'school' || (C.groups || {})[state.school] !== 'AB';
    $('#pdGroupG').hidden = state.view !== 'predict';
  }

  // ---------------- 렌더 ----------------
  const pill = g => g === '통합' ? '<span class="pill tg" title="가·나군 통합 선발">가·나 통합</span>' : `<span class="pill ${g === '가군' ? 'ga' : 'na'}">${g === '가군' ? '가' : '나'}</span>`;
  const sGroups = s => s.combined ? ['통합'] : showGroups();
  // 칸 일부만 빨간 글자면 그 구간만 칠한다(verified.json _spans). 아니면 칸 전체.
  const redRaw = (t, spans, vf) => {
    if (spans && spans.length) { let h = '', p = 0; spans.forEach(([a, b]) => { h += esc(t.slice(p, a)) + `<span class="vf" title="정보공개청구로 확인한 값">${esc(t.slice(a, b))}</span>`; p = b; }); return h + esc(t.slice(p)); }
    return vf ? `<span class="vf" title="정보공개청구로 확인한 값">${esc(t)}</span>` : esc(t);
  };
  const cell = v => v && v.raw ? redRaw(v.raw, v.spans, v.verified) : '<span class="empty">·</span>';
  const noteHtml = s => redRaw(s.note, s.noteSpans, s.noteVerified);

  // 2단 선택(.ctl): 옵션 상자 꼭지를 고른 학년도 버튼 아래로 옮긴다. 학년도 줄이 흐리거나(.dim) 고른 버튼이 없으면 숨긴다.
  // 모든 탭 공용: 버튼 class가 바뀌거나 탭이 바뀌면 다시 잰다.
  function placeCaret() {
    document.querySelectorAll('.ctl').forEach(c => {
      const box = c.querySelector('.ctl-opt'), seg = c.querySelector('.ctl-year .seg');
      if (!box || !seg || !box.offsetParent) return;
      const on = seg.querySelector('button.on');
      if (!on || seg.classList.contains('dim')) { box.style.setProperty('--caret', 'none'); return; }
      const x = on.getBoundingClientRect(), bx = box.getBoundingClientRect();
      const p = x.left + x.width / 2 - bx.left - 6;
      box.style.setProperty('--caret', p < 8 || p > bx.width - 20 ? 'none' : 'block');
      box.style.setProperty('--caret-x', p + 'px');
    });
  }
  let caretRaf = 0;
  const caretSoon = () => { cancelAnimationFrame(caretRaf); caretRaf = requestAnimationFrame(placeCaret); };
  window.addEventListener('resize', caretSoon);
  document.addEventListener('scroll', e => { if (e.target.closest && e.target.closest('.ctl-year')) caretSoon(); }, true);
  new MutationObserver(ms => { if (ms.some(m => m.target.closest && (m.target.closest('.ctl') || m.target.classList.contains('tab')))) caretSoon(); })
    .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });

  function render() {
    document.querySelectorAll('#tab-chuhap .view').forEach(v => v.classList.toggle('on', v.id === 'view-' + state.view));
    syncControls();
    placeCaret();
    renderTable();
    if (state.view === 'school') renderSchoolHist();
    if (state.view === 'predict') renderPredict(); else pdLastKey = '';
    syncHash();
    drawCharts();
  }

  function renderTable() {
    const d = DATA[state.year]; if (!d) return;
    const groups = state.group === 'all' ? ['가군', '나군'] : [state.group];
    let h = `<thead><tr><th>학교</th><th>총계</th>${d.weeks.map(w => `<th>${w.after ? w.week + '주차 이후' : w.week + '주차'}<small>${esc(w.range)}</small></th>`).join('')}<th>비고</th></tr></thead><tbody>`;
    let rows = 0;
    d.schools.filter(s => !state.q || s.school.includes(state.q) || s.short.includes(state.q)).forEach(s => {
      let gs = s.combined ? ['통합'] : groups.filter(g => s.groups.includes(g));
      if (!gs.length) { if (state.group !== 'all') return; gs = []; }
      const span = Math.max(gs.length, 1);
      const first = `<td class="sch" rowspan="${span}"><a data-s="${esc(s.school)}">${esc(s.short)}</a></td>`;
      const note = `<td class="note" rowspan="${span}">${noteHtml(s)}</td>`;
      if (!gs.length) {
        h += `<tr class="split">${first}<td class="num empty" colspan="${d.weeks.length + 1}">제보 없음</td>${note}</tr>`; rows++; return;
      }
      gs.forEach((g, i) => {
        h += `<tr class="${i === 0 ? 'split' : ''}">${i === 0 ? first : ''}<td class="num tot">${pill(g)} ${cell(s.total[g])}</td>${d.weeks.map(w => `<td class="num">${cell(s.weeks[w.key] && s.weeks[w.key][g])}</td>`).join('')}${i === 0 ? note : ''}</tr>`;
        rows++;
      });
    });
    if (!rows) h += `<tr><td colspan="${d.weeks.length + 3}" class="num">검색 결과 없음</td></tr>`;
    $('#chTable').innerHTML = h + '</tbody>';
  }
  $('#chTable').addEventListener('click', e => { const a = e.target.closest('a[data-s]'); if (a) goSchool(a.dataset.s); });

  function renderSchoolHist() {
    let h = '<thead><tr><th>학년도</th><th>군</th><th>총계</th><th>주차별(제보)</th><th>비고</th></tr></thead><tbody>';
    C.years.concat(C.historyYears || []).sort((a, b) => b.year - a.year).forEach(y => {
      const d = DATA[y.year]; if (!d) return;
      const s = d.schools.find(x => x.school === state.school);
      if (!s) return;
      const gs = s.groups.length ? s.groups : [null];
      gs.forEach((g, i) => {
        const weeks = g ? d.weeks.map(w => { const v = s.weeks[w.key] && s.weeks[w.key][g]; return v && v.raw ? `${w.after ? '이후' : w.week + '주'} ${cell(v)}` : ''; }).filter(Boolean).join(' · ') : '';
        h += `<tr class="${i === 0 ? 'split' : ''}">${i === 0 ? `<td class="sch" rowspan="${gs.length}">${y.year}</td>` : ''}<td>${g ? pill(g) : '-'}</td><td class="num tot">${g ? cell(s.total[g]) : '<span class="empty">제보 없음</span>'}</td><td>${weeks || '<span class="empty">·</span>'}</td>${i === 0 ? `<td class="note" rowspan="${gs.length}">${noteHtml(s)}</td>` : ''}</tr>`;
      });
    });
    $('#schoolHist').innerHTML = h + '</tbody>';
  }

  // ---------------- 2027학년도 예측(추합 참고표) ----------------
  // 계산한 예상 인원은 내지 않는다. predict.years 기록을 학교·군 단위로 정리할 뿐이다(js/predict.js).
  const PD = C.predict && window.Predict ? C.predict : null;
  const PR = window.Predict;
  if (PD) {
    const y0 = PD.years[0], y1 = PD.years[PD.years.length - 1];
    $('#pdBtn').innerHTML = `<span class="full">${PD.target}학년도 예측</span><span class="shortl">${PD.target} 예측</span>`;
    $('#pdNotice').innerHTML = `<span class="long">이 화면은 계산으로 만든 예상 인원을 내지 않는다. ${y0}~${y1}학년도 추합 기록을 정리한 참고 자료다. 이 기간 값은 대부분 정보공개청구로 확인한 값(<span class="vf">빨간 글자</span>)이다. 올해 추합 인원은 등록 포기·결원 보충·특별전형 운영에 따라 과거와 크게 다를 수 있다. <b>특히 ${PD.supplement.until + 1}학년도부터 결원 보충 한도가 입학정원의 ${Math.round(PD.supplement.before * 100)}%에서 ${Math.round(PD.supplement.after * 100)}%로 줄어들기 때문에, 과거 기록보다 추합 인원이 적을 수 있다.</b></span>`
      + `<span class="short">계산된 예상치가 아니라 ${y0}~${y1} 기록 정리다. <b>${PD.supplement.until + 1}학년도부터 결보 한도가 ${Math.round(PD.supplement.before * 100)}%→${Math.round(PD.supplement.after * 100)}%로 줄어 추합이 적을 수 있다.</b></span>`;
    const pc = n => Math.round(n * 100) + '%';
    $('#pdHowList').innerHTML = [
      `${y0}~${y1}학년도 기록만 쓴다. ${y0 - 1}학년도 이전은 대부분 제보값이라 쓰지 않는다.`,
      '인원은 첫 숫자로 센다. 괄호 안 <b>특별전형</b>·<b>지역인재</b> 인원은 더하지 않는다(학교별 추이·학교 비교와 같은 기준). 예: <code>33(특1,지2)</code> → 33명.',
      '<b>+</b>는 ‘그 이상’, <b>?</b>·‘내외’는 추정이다. 평균에는 넣고 결과 옆에 표시한다. 빈칸과 숫자 없는 칸은 통계에서 뺀다.',
      '평균은 반올림한 정수로 보이고, 기록이 2개 해 미만이면 평균을 내지 않는다.',
      '가·나 통합으로 선발한 해는 가군·나군 표에서 빼고, ‘가+나 합계’에서만 센다. 합계는 그해 가군과 나군을 더한 값이다.',
      '진행 속도는 1주차부터 그 주차까지 나온 인원 ÷ 그해 주차 칸 합이다. 주차 칸 합이 총계의 80~120%인 해만 평균에 넣는다.',
      `결원 보충 한도는 입학정원 × ${pc(PD.supplement.before)}(${PD.supplement.until}학년도까지), × ${pc(PD.supplement.after)}(${PD.supplement.until + 1}학년도부터, 정원 ${PD.supplement.smallBonus.maxQuota}명 이하 +${PD.supplement.smallBonus.add}명)이며 소수점은 버린다. 학교 전체 한도다.`,
      '과거 값은 고치거나 깎지 않는다. 결보 인원이 따로 기록돼 있지 않아 정확히 뺄 수 없기 때문이다.'
    ].map(x => `<li>${x}</li>`).join('');
    $('#pdHow').addEventListener('toggle', e => { if (e.target.open) track('predict_method_open', { school: state.school }); });
    $('#pdFoot').textContent = `추합 기록: 구글 추가합격자 현황 시트(수험생 제보) + 박도현 변호사 정보공개청구 확인값(빨간 글자). 값의 기준은 각 학교 원자료다. 입학정원: 각 학교 ${PD.target}학년도 입학요강.`;
  } else $('#pdBtn').remove();
  // 학교·군 선택 줄을 머리글 바로 아래에 붙인다(모바일은 머리글 높이가 달라 실제 높이를 잰다)
  const topH = () => document.documentElement.style.setProperty('--toph', ($('header.top') || {}).offsetHeight + 'px');
  topH(); window.addEventListener('resize', topH);

  let pdFrom = 'direct', pdLastKey = '';   // GA4 predict_view: 어디서 왔는지, 같은 학교·군 중복 방지
  const pdName = g => g === '합계' ? '가+나 합계' : g;
  const pdNum = (v, plus) => v == null ? '–' : v + (plus ? '+' : '');
  const pdShort = n => n.replace(/대학교$/, '대').replace('한국외국어대', '한국외대').replace('이화여자대', '이화여대').replace('서울시립대', '시립대');

  function pdGroupOf(school) {
    // 가·나 분할 학교는 '가+나 합계'까지 셋. 통합한 해가 많은 학교(동아대)는 합계로 연다
    const opts = PR.groupOptions(C.groups[school]);
    if (state.pgroup && opts.includes(state.pgroup)) return { opts, g: state.pgroup };
    const def = PR.defaultGroup(DATA, school, C.groups[school], PD);
    const g = def === '합계' ? def : opts.includes(state.group) ? state.group : def;
    return { opts, g };
  }

  function renderPredict() {
    if (!PD) return;
    if (!C.groups[state.school]) state.school = Object.keys(C.groups).sort((a, b) => a.localeCompare(b, 'ko'))[0];
    $('#schoolSel').value = state.school;
    const { opts, g } = pdGroupOf(state.school);
    state.pgroup = g;
    if (pdLastKey !== state.school + '|' + g) {
      pdLastKey = state.school + '|' + g;
      track('predict_view', { school: state.school, group: g, from: pdFrom });
    }
    pdFrom = 'select';
    $('#pdGroup').innerHTML = opts.map(x => `<button data-g="${x}" class="${x === g ? 'on' : ''}">${pdName(x)}</button>`).join('');
    $('#pdGroupG').hidden = opts.length < 2;
    const R = PR.summarize(DATA, state.school, g, PD), st = R.stat;
    const cap = PR.supplementCap(PD.quota[state.school], PD.supplement);
    const y0 = PD.years[0], y1 = PD.years[PD.years.length - 1];

    // 요약
    let h = `<div class="big">${esc(pdShort(state.school))} <em>${pdName(g)}</em> · ${y0}~${y1} 추합 총계</div>`;
    if (st && st.n >= 2) {
      h += `<div class="pd-stat">`
        + `<div><small>최소</small><strong>${pdNum(st.min.v, st.min.plus)}</strong><span>${st.min.year}<i class="yl">학년도</i></span></div>`
        + `<div title="평균 ${st.avg.toFixed(1)}명"><small>평균</small><strong>${Math.round(st.avg)}</strong><span>${st.avg.toFixed(1)}명<i class="yl"> · ${st.n}개 해</i></span></div>`
        + `<div><small>최대</small><strong>${pdNum(st.max.v, st.max.plus)}</strong><span>${st.max.year}<i class="yl">학년도</i></span></div></div>`;
      h += `<div>기록 ${st.n}개 해 중 <span class="vf">확인값 ${st.vf}개 해</span>${st.n - st.vf ? ` · 제보값 ${st.n - st.vf}개 해` : ''}${st.flag ? ' · ※ 제보 추정치 포함' : ''}</div>`;
    } else h += `<div>기록 부족(${st ? st.n : 0}개 해)${st ? ` · ${st.min.year}학년도 ${pdNum(st.min.v, st.min.plus)}명` : ''}</div>`;
    if (R.avgPct) h += `<div>1주차까지 평균 <b>${R.avgPct[0]}%</b>, 3주차까지 평균 <b>${R.avgPct[2]}%</b>가 나왔다(${R.inc}개 해 기준).</div>`;
    if (cap) h += `<div class="cap">결원 보충 한도(학교 전체): ${PD.supplement.until}학년도까지 정원 ${cap.q}명의 ${Math.round(PD.supplement.before * 100)}% 최대 ${cap.a}명 → <b>${PD.supplement.until + 1}학년도부터 ${Math.round(PD.supplement.after * 100)}% 최대 ${cap.b}명</b>${cap.bonus ? ` (정원 ${PD.supplement.smallBonus.maxQuota}명 이하 +${cap.bonus}명 포함)` : ''}</div>`;
    $('#pdSum').innerHTML = h;

    // 표 ① 연도별 총계(최신 해가 위)
    let t = '<thead><tr><th>학년도</th><th>시트 원문</th><th>센 인원</th><th>구분</th></tr></thead><tbody>';
    const notes = [];
    R.rows.slice().reverse().forEach(r => {
      const mark = r.note ? (notes.push(r.note), ' <sup>*' + notes.length + '</sup>') : '';
      if (r.empty) { t += `<tr class="off"><td class="sch">${r.year}</td><td colspan="3" class="empty-t">기록 없음${mark}</td></tr>`; return; }
      if (r.combined) { t += `<tr class="off"><td class="sch">${r.year}</td><td>${esc(r.raw)}</td><td class="num">${pdNum(r.count)}</td><td><span class="tag c">가·나 통합</span> 통계 제외</td></tr>`; return; }
      const raw = r.parts ? r.parts.map((v, i) => (i ? ' + ' : '') + `${i ? '나' : '가'} ` + redRaw(v.raw, v.spans, v.verified)).join('') : redRaw(r.raw, r.spans, r.verified);
      const how = r.count == null ? '<small>인원 미상</small>' : r.plus ? '<small>이상</small>' : '';
      t += `<tr><td class="sch">${r.year}</td><td class="${r.guess ? 'guess' : ''}"${r.tip ? ` title="${esc(r.tip)}"` : ''}>${raw}${r.combinedYear ? ' <span class="tag c">통합</span>' : ''}</td>`
        + `<td class="num tot">${pdNum(r.count, r.plus)}${r.guess ? '?' : ''}${how}</td>`
        + `<td>${r.verified ? '<span class="tag v">확인값</span>' : '<span class="tag r">제보값</span>'}${mark}</td></tr>`;
    });
    $('#pdT1').innerHTML = t + '</tbody>';
    $('#pdT1n').innerHTML = notes.map((n, i) => `<p class="pd-foot">*${i + 1} ${esc(n)}</p>`).join('');

    // 표 ② 주차별 진행 속도(누적 비율)
    const BL = PR.BLABEL, rowsW = R.rows.filter(r => r.cum);
    let t2 = `<thead><tr><th>학년도</th>${BL.map(b => `<th>${b}</th>`).join('')}<th>주차 합 / 총계</th></tr></thead><tbody>`;
    rowsW.slice().reverse().forEach(r => {
      t2 += `<tr class="${r.included ? '' : 'off'}"><td class="sch">${r.year}</td>${r.pct.map((p, i) => `<td class="num">${p}%<small>${r.cum[i]}명</small></td>`).join('')}`
        + `<td class="num">${r.weekSum} / ${pdNum(r.count)}${r.included ? '' : '<small>비율에서 뺌</small>'}</td></tr>`;
    });
    if (R.avgPct) t2 += `<tr class="split"><td class="sch"><b>평균</b></td>${R.avgPct.map(p => `<td class="num tot">${p}%</td>`).join('')}<td class="num">포함 ${R.inc}개 해</td></tr>`;
    else if (rowsW.length) t2 += `<tr class="split"><td class="sch"><b>평균</b></td><td colspan="${BL.length + 1}" class="empty-t">기록 부족(포함 ${R.inc}개 해)</td></tr>`;
    if (!rowsW.length) t2 = '<tbody><tr><td class="empty-t">주차별 제보가 없다.</td></tr>';
    $('#pdT2').innerHTML = t2 + '</tbody>';
    $('#pdChartBox').hidden = !rowsW.length;
    pdChart = { rows: rowsW, avg: R.avgPct };

    // 표 ③ 올해 비교: 올해 탭(통계 범위 다음 해)이 생긴 뒤에만 보인다. 점검은 ?predictnow=2026
    const nowY = +new URLSearchParams(location.search).get('predictnow') || (C.years[0].year > y1 ? C.years[0].year : 0);
    let c3 = '';
    if (nowY && DATA[nowY]) {
      const sNow = DATA[nowY].schools.find(x => x.school === state.school);
      const cp = PR.currentProgress(DATA[nowY], sNow, g);
      const past = R.rows.filter(r => r.included && r.year < nowY);
      const wk = cp ? (cp.label === '이후' ? '8주차 이후' : (cp.k + 1) + '주차') : '';
      c3 += `<div class="warn">① 올해 값은 수험생 제보이고, 결보·특전 반영 시점이 학교마다 달라 주마다 흔들린다.<br>② ${PD.supplement.until + 1}학년도부터 결원 보충 한도가 정원의 ${Math.round(PD.supplement.before * 100)}%에서 ${Math.round(PD.supplement.after * 100)}%로 줄었다. 과거 같은 주차 누적에는 ${Math.round(PD.supplement.before * 100)}% 한도의 결보가 들어 있을 수 있다.</div>`;
      if (!cp) c3 += `<div>${nowY}학년도 ${esc(pdShort(state.school))} ${pdName(g)} 주차별 제보가 아직 없다${sNow && sNow.combined && g !== '합계' ? "(가·나 통합으로 적혀 있어 '가+나 합계'에서 볼 수 있다)" : ''}.</div>`;
      else {
        c3 += `<div class="now">${nowY}학년도 ${esc(pdShort(state.school))} ${pdName(g)}, ${wk}까지 누적 ${cp.cum}명 <span class="tag r">제보</span></div>`;
        c3 += past.length
          ? `<div>과거 같은 ${wk} 누적: ${past.map(r => `${r.year} <b>${r.cum[cp.k]}</b>`).join(' · ')} · 평균 <b>${Math.round(past.reduce((a, r) => a + r.cum[cp.k], 0) / past.length)}</b> (포함 ${past.length}개 해)</div>`
          : '<div>비교할 과거 기록이 부족하다(주차 자료가 총계와 맞는 해가 없다).</div>';
      }
      c3 = `<div class="card pad"><h3>③ 올해와 과거 같은 주차 비교${nowY <= y1 ? ` <span class="demo">점검: ${nowY}학년도를 올해로 가정</span>` : ''}</h3><div class="pd-cmp">${c3}</div></div>`;
    }
    $('#pdMore').innerHTML = c3;   // 그래프는 render() → drawCharts()가 그린다
  }
  let pdChart = null;
  const PD_COL = ['#9c8f6b', '#6b7fd7', '#2f9e6f', '#c97a2b', '#b0453f', '#7a5ab5'];   // 해마다 선 색(오래된 해부터)

  function drawPredict() {
    if (typeof Chart === 'undefined' || !pdChart || !pdChart.rows.length || !$('#view-predict').classList.contains('on')) return;
    const { rows, avg } = pdChart;
    const ds = rows.map(r => {
      const col = PD_COL[PD.years.indexOf(r.year)] || '#999';
      return { label: r.year + (r.included ? '' : '(제외)'), data: r.pct, cum: r.cum, borderColor: r.included ? col : col + '55', backgroundColor: r.included ? col : col + '55',
        borderWidth: 2, borderDash: r.included ? [] : [4, 4], pointRadius: 2, tension: .2 };
    });
    if (avg) ds.push({ label: '평균', data: avg, borderColor: css('--ink'), backgroundColor: css('--ink'), borderWidth: 4, pointRadius: 3.5, tension: .2 });
    chart('cPd', {
      type: 'line',
      data: { labels: PR.BLABEL, datasets: ds },
      plugins: [{
        id: 'pdNote',   // 그래프만 잘라 가도 남게 그림 안에 고지 한 줄
        afterDraw(c) {
          const { ctx, chartArea: a } = c; if (!a) return;
          ctx.save(); ctx.font = "700 12.5px 'Pretendard Variable',sans-serif"; ctx.fillStyle = css('--ink-dim');
          ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('과거 기록 참고용 · 예측 아님', a.left, a.width < 520 ? 22 : 4); ctx.restore();   // 좁으면 lpMark 아래 줄
        }
      }],
      options: baseOpts({
        scales: { x: { grid: { display: false } }, y: { min: 0, max: 100, grid: { color: css('--border') }, ticks: { stepSize: 25, callback: v => v + '%' } } },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } },
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.raw}%${c.dataset.cum ? ` · 누적 ${c.dataset.cum[c.dataIndex]}명` : ''}` } } }
      })
    });
  }

  // ---------------- 그래프 ----------------
  const charts = {};
  function chart(id, cfg) {
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(document.getElementById(id), cfg);
    return charts[id];
  }
  function baseOpts(extra) {
    const ink = css('--ink-dim'), grid = css('--border');
    Chart.defaults.font.family = "'Pretendard Variable',Pretendard,sans-serif";
    Chart.defaults.color = ink;
    return Object.assign({
      responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } } },
      scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: grid }, ticks: { precision: 0 } } }
    }, extra || {});
  }
  // 학교별 추이에서 한 군만 뽑는 학교는 군 선택을 숨기므로 늘 두 군을 다 본다
  const showGroups = () => state.group === 'all' || (state.view === 'school' && (C.groups || {})[state.school] !== 'AB') ? ['가군', '나군'] : [state.group];
  const gColor = g => g === '가군' ? css('--ga') : g === '통합' ? css('--ink-dim') : css('--na');

  function drawCharts() {
    if (typeof Chart === 'undefined' || !DATA[state.year]) return;
    if (!$('#tab-chuhap').classList.contains('on')) return;
    if (state.view === 'school') drawSchool();
    if (state.view === 'compare') drawCompare();
    if (state.view === 'predict') drawPredict();
  }

  function drawSchool() {
    const years = C.years.concat(C.historyYears || []).map(y => y.year).filter(y => DATA[y]).sort();
    const find = y => DATA[y].schools.find(s => s.school === state.school);
    const RED = '#d1302a', BLK = css('--ink');
    // 통합 선발한 해는 첫 번째 막대 자리에 '통합'으로 그린다
    const tv = (y, g) => { const s = find(y); if (!s) return null; if (s.combined) return g === showGroups()[0] ? s.total['통합'] : null; return s.total[g]; };
    const comb = y => { const s = find(y); return !!(s && s.combined); };
    const gs = showGroups().filter(g => years.some(y => { const v = tv(y, g); return v && v.n != null; }));
    const two = gs.length > 1 || years.some(comb);
    chart('cYear', {
      type: 'bar',
      data: {
        labels: years.map(y => y + ''),
        datasets: gs.map(g => ({
          label: g, borderRadius: 4,
          data: years.map(y => { const v = tv(y, g); return v && v.n != null ? v.n : null; }),
          raws: years.map(y => { const v = tv(y, g); return v ? v.raw : ''; }),
          vf: years.map(y => { const v = tv(y, g); return !!(v && v.verified); }),
          backgroundColor: years.map(y => { const v = tv(y, g); const c = v && v.verified ? RED : BLK; return g === '나군' && two && !comb(y) ? c + '99' : c; })
        }))
      },
      plugins: [{
        id: 'labels',
        afterDatasetsDraw(ch) {
          const ctx = ch.ctx; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ch.data.datasets.forEach((ds, di) => ch.getDatasetMeta(di).data.forEach((bar, i) => {
            if (ds.data[i] == null) return;
            ctx.fillStyle = ds.vf[i] ? RED : BLK; ctx.font = "700 12px 'Pretendard Variable',sans-serif";
            ctx.fillText((two ? (comb(years[i]) ? '통합 ' : ds.label === '가군' ? '가 ' : '나 ') : '') + ds.data[i] + (/\+/.test(ds.raws[i]) ? '+' : ''), bar.x, bar.y - 3);
          }));
          ctx.restore();
        }
      }],
      options: baseOpts({
        layout: { padding: { top: 40 } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${comb(years[c.dataIndex]) ? '가·나 통합' : c.dataset.label}: ${c.dataset.raws[c.dataIndex] || c.raw} · ${c.dataset.vf[c.dataIndex] ? '정보공개청구 확인' : '수험생 제보(미확인)'}`, footer: () => '누르면 그 학년도 25개교 표로 간다' } } },
        onClick: (e, els) => { if (els.length) goYear(years[els[0].index]); }
      })
    });

    const d = DATA[state.year], s = find(state.year);
    $('#cWeekTitle').textContent = `${state.year}학년도 주차별 누적 추합`;
    const labels = d.weeks.map(w => w.after ? '이후' : w.week + '주');
    chart('cWeek', {
      type: 'line',
      data: {
        labels,
        datasets: (s ? sGroups(s) : []).map(g => {
          let acc = 0, any = false;
          const vals = d.weeks.map(w => { const v = s.weeks[w.key] && s.weeks[w.key][g]; if (v && v.n != null) { acc += v.n; any = true; } return acc; });
          return { label: g, data: any ? vals : [], borderColor: gColor(g), backgroundColor: gColor(g), tension: .25, pointRadius: 3,
            raws: d.weeks.map(w => { const v = s.weeks[w.key] && s.weeks[w.key][g]; return v ? v.raw : ''; }) };
        }).filter(ds => ds.data.length)
      },
      options: baseOpts({ plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: 누적 ${c.raw}${c.dataset.raws[c.dataIndex] ? ' (해당 주 ' + c.dataset.raws[c.dataIndex] + ')' : ''}` } } } })
    });
  }

  function drawCompare() {
    const d = DATA[state.year];
    $('#cCmpTitle').textContent = `${state.year}학년도 25개교 추합 총계 비교${state.group === 'all' ? '' : ' · ' + state.group}`;
    // 가·나 통합 선발한 학교는 별도 막대(회색)로 그린다
    const gs = showGroups().concat(d.schools.some(s => s.combined) ? ['통합'] : []);
    const cv = (s, g) => s.combined ? (g === '통합' ? s.total['통합'] : null) : (g === '통합' ? null : s.total[g]);
    const rows = d.schools.map(s => ({ s, v: gs.map(g => { const x = cv(s, g); return x && x.n; }), sum: gs.reduce((a, g) => { const x = cv(s, g); return a + ((x && x.n) || 0); }, 0) }))
      .filter(r => r.v.some(x => x != null)).sort((a, b) => b.sum - a.sum);
    $('#cCmp').parentElement.style.height = Math.max(260, rows.length * 24 + 60) + 'px';
    const c = chart('cCmp', {
      type: 'bar',
      data: {
        labels: rows.map(r => r.s.short),
        datasets: gs.map((g, i) => ({ label: g === '통합' ? '가·나 통합' : g, backgroundColor: g === '통합' ? '#8f8a80' : gColor(g), borderRadius: 3, data: rows.map(r => r.v[i]), raws: rows.map(r => { const x = cv(r.s, g); return x ? x.raw : ''; }) }))
      },
      options: baseOpts({
        indexAxis: 'y',
        scales: { x: { stacked: true, beginAtZero: true, grid: { color: css('--border') }, ticks: { precision: 0 } }, y: { stacked: true, grid: { display: false } } },
        plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.dataset.raws[c.dataIndex] || c.raw}` } } },
        onClick: (e, els) => { if (els.length) goSchool(rows[els[0].index].s.school); }
      })
    });
    return c;
  }

  // ---------------- 전형일정 ----------------
  const GL = { A: '가군', B: '나군', AB: '가/나군' };
  const TYPES = ['doc', 'intA', 'intB', 'final', 'add1', 'add2'];
  const TL = { doc: '1차', intA: '가군', intB: '나군', final: '최종', add1: '추가1', add2: '추가2+' };
  const TF = { doc: '1차(서류) 발표', intA: '가군 면접', intB: '나군 면접', final: '최종 발표', add1: '1차 추가합격', add2: '2차+ 추가/마감' };
  const SHORT = { '서울시립대': '시립', '한국외대': '외대', '이화여대': '이화', '성균관대': '성균관' };
  const short = n => SHORT[n] || n.replace(/대$/, '');
  let schView = 'cal', schQ = '';

  function renderSchedule() {
    $('#schTitle').textContent = S.title;
    $('#schSub').textContent = '1차(서류) 합격자 발표 · 가/나군 면접 · 최종 합격자 발표 · 추가합격자 발표. ' + S.basis + '.';
    const list = S.schools.filter(s => !schQ || s.name.includes(schQ));
    $('#schBody').innerHTML = list.map(s => `<tr>
      <td class="sch">${esc(s.name)}${s.group !== 'B' ? '<span class="pill ga">가군</span>' : ''}${s.group !== 'A' ? '<span class="pill na">나군</span>' : ''}</td>
      <td>${esc(s.doc)}</td>
      <td>${s.interview.map(i => `${i.g === 'A' ? '가' : '나'} ${esc(i.d)}`).join('<br>')}</td>
      <td>${esc(s.final)}</td><td>${esc(s.add1)}</td><td class="note">${esc(s.add2)}</td></tr>`).join('')
      || '<tr><td colspan="6" class="num">검색 결과 없음</td></tr>';

    const by = {};
    list.forEach(s => {
      const d = s.dates, tg = s.tags || {}, push = (k, t) => { if (d[k]) (by[d[k]] = by[d[k]] || []).push({ n: s.name, t, tag: tg[k] }); };
      push('doc', 'doc'); push('docB', 'doc'); push('intA', 'intA'); push('intB', 'intB'); push('intB2', 'intB');
      push('final', 'final'); push('add1', 'add1'); push('add1b', 'add1'); push('add2', 'add2');
    });
    const pad = n => String(n).padStart(2, '0');
    const now = new Date(), today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    $('#calMonths').innerHTML = S.months.map(mo => {
      const start = new Date(mo.y, mo.m, 1).getDay(), days = new Date(mo.y, mo.m + 1, 0).getDate();
      let cells = '<div class="dow">일</div><div class="dow">월</div><div class="dow">화</div><div class="dow">수</div><div class="dow">목</div><div class="dow">금</div><div class="dow">토</div>';
      for (let i = 0; i < start; i++) cells += '<div class="cell x"></div>';
      for (let day = 1; day <= days; day++) {
        const ds = `${mo.y}-${pad(mo.m + 1)}-${pad(day)}`, dow = (start + day - 1) % 7, evs = by[ds] || [];
        const groups = {}; evs.forEach(e => (groups[e.t] = groups[e.t] || []).push(e));
        const body = TYPES.filter(t => groups[t]).map(t => `<div class="ev" style="--c:var(--${t})"><b>${TL[t]}</b><div class="tags">${groups[t].map(e => `<i title="${esc(e.n)} · ${TF[t]}">${esc(e.tag || short(e.n))}</i>`).join('')}</div></div>`).join('');
        cells += `<div class="cell ${dow > 4 ? 'wide' : ''} ${ds === today ? 'today' : ''}"><span class="d">${day}</span>${body}</div>`;
      }
      return `<div><h4>${mo.y}년 ${mo.m + 1}월</h4><div class="cal">${cells}</div></div>`;
    }).join('');
  }
  segment($('#schSeg'), 'v', v => {
    schView = v;
    $('#sch-table').classList.toggle('on', v === 'table');
    $('#sch-cal').classList.toggle('on', v === 'cal');
  });
  $('#schQ').addEventListener('input', e => { schQ = e.target.value.trim(); renderSchedule(); });

  // ---------------- 바로가기 ----------------
  $('#linkList').innerHTML = C.links.map(l => `<a class="${l.url ? '' : 'off'}" href="${esc(l.url || '#')}" target="_blank" rel="noopener">
    <span class="k">${esc(l.tag)}</span><div class="t">${esc(l.title)}</div><div class="d">${esc(l.desc)}${l.url ? '' : ' (준비 중)'}</div></a>`).join('');

  // 배너: 탭마다 정한 묶음(config.bannerSets·bannerByTab)으로 위(정사각, PC만)·본문 중간(가로, mid)을 채운다.
  // PC: 위 = 묶음 1번, mid = 2번(바로가기는 위 rookie 1번·mid retry 1번). 휴대폰(820px 이하): 위 칸 없이 mid에 묶음 1번을 정사각 그림으로(바로가기는 위 칸 묶음 1번).
  // 처음 뜨는 배너는 묶음에서 고르고, 좌우 버튼·점·자동 넘김은 묶음 배너 다음에 나머지 배너(bannerHidden 제외)까지 돈다. 다른 칸에 떠 있는 배너를 고르면 두 칸을 맞바꿔 겹치지 않게 한다.
  // mid 자리: 그 화면의 첫 그래프·표 상자 바로 뒤(추합 학년도별은 PC는 표·그래프 상자 바로 위, 휴대폰은 그 뒤에 두고 공지만 위에 남긴다, 전형일정은 달력 뒤, 바로가기는 카드 뒤). 화면이 바뀌면 따라간다(placeMid).
  // PC 위 칸 자동 넘김: 7초마다 넘김 목록의 다음 배너(mid 배너는 건너뜀). 마우스·포커스가 있으면 멈추고, 사용자가 한 번 넘기면 그 페이지에서 끈다.
  //   탭이 숨겨지면 멈추고, prefers-reduced-motion이면 하지 않는다. 자동 넘김은 banner_nav를 보내지 않는다.
  // 노출 측정: 배너 면적 50% 이상이 1초 이상 보이면 GA4 banner_view(position: top/mid, banner_key, tab, set)를 탭·위치·배너마다 한 번 보낸다.
  bannerSetTab = (function banners() {
    const all = C.banners || []; if (!all.length) return null;
    const byKey = Object.fromEntries(all.map(b => [b.key, b]));
    const SETS = C.bannerSets || {}, BY = C.bannerByTab || {};
    const mq = window.matchMedia('(max-width: 820px)');
    const midBox = $('#bnMid');
    const slots = [
      { el: $('#bannerTop'), kind: 'sq', w: 1080, h: 1080, pos: 'top', k: 0 },
      { el: $('#bannerBottom'), kind: 'wide', w: 2000, h: 400, pos: 'mid', k: 1 }
    ].filter(x => x.el);
    let below = false;
    let tab = null, act = [];   // act = 지금 쓰는 칸(휴대폰은 mid만)
    const cur = x => x.list[x.i];
    // set: 지금 뜬 배너가 그 칸 묶음 안이면 묶음 이름, 묶음 밖(좌우로 넘겨 본 나머지)이면 'extra'
    const posOf = x => x.pos === 'mid' && below ? 'below' : x.pos;   // below = 휴대폰 추합 학년도별에서 표 아래에 뜬 mid 배너
    const p = x => ({ position: posOf(x), tab, set: x.setKeys && !x.setKeys.includes(cur(x).key) ? 'extra' : x.set });
    const HIDE = C.bannerHidden || [], shownAll = all.filter(b => !HIDE.includes(b.key));
    // 탭 → 칸마다 { set, list, 시작 번호 }
    function plan(id) {
      const v = BY[id] || BY.chuhap, mobile = mq.matches;
      return slots.map(x => {
        const name = typeof v === 'string' ? v : v && (mobile ? v.top : v[x.pos === 'top' ? 'top' : 'bottom']);
        const first = ((SETS[name] || []).map(k => byKey[k]).filter(b => b && !HIDE.includes(b.key)));
        const k = mobile ? 0 : x.k, on = !(mobile && x.pos === 'top');
        if (!first.length) return { set: 'all', setKeys: null, list: shownAll, i: k % shownAll.length, on };
        // 좌우 넘김 목록 = 그 묶음 배너 먼저, 나머지 배너는 config.banners 순서(bannerHidden 제외)
        const list = first.concat(shownAll.filter(b => !first.includes(b)));
        return { set: name, setKeys: first.map(b => b.key), list, i: typeof v === 'string' ? k % first.length : 0, on };
      });
    }
    // ---- 노출 측정 ----
    const seen = new Set();
    function view(x) {
      clearTimeout(x.tm); x.tm = null;
      if (!x.vis || !x.on) return;
      x.tm = setTimeout(() => {
        const b = cur(x), id = tab + '|' + posOf(x) + '|' + b.key;
        if (x.vis && !seen.has(id)) { seen.add(id); track('banner_view', Object.assign(p(x), { banner_key: b.key })); }
      }, 1000);
    }
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
      const x = slots.find(y => y.el === en.target); if (!x) return;
      const v = en.isIntersecting && en.intersectionRatio >= 0.5;
      if (v !== x.vis) { x.vis = v; view(x); }
    }), { threshold: [0, 0.5, 1] }) : null;

    function render(x) {
      const b = cur(x);
      const sq = x.kind === 'sq' || mq.matches;   // 휴대폰 mid는 정사각 그림(가로 그림은 글자가 너무 작다)
      const img = `<img src="/img/banners/${sq ? 'sq' : 'wide'}-${esc(b.key)}.png?v=${esc(C.bannerVersion || "")}" alt="${esc(b.alt)}" width="${sq ? 1080 : 2000}" height="${sq ? 1080 : 400}">`;
      x.el.querySelector('.bn-link').outerHTML = b.url
        ? `<a class="bn-link" href="${esc(b.url)}" target="_blank" rel="noopener">${img}</a>`
        : `<span class="bn-link nolink">${img}</span>`;
      const other = act.filter(y => y !== x).map(y => cur(y).key);
      x.el.querySelectorAll('.bn-dots button').forEach((d, k) => { d.classList.toggle('on', k === x.i); d.classList.toggle('other', other.includes(x.list[k].key)); });
      if (x.shown !== b.key) { x.shown = b.key; view(x); }
    }
    // 고른 배너가 다른 칸에 떠 있으면 그 칸에 이 칸의 배너를 넘긴다(그 칸 묶음에 없으면 그 칸의 다음 배너)
    function go(x, i) {
      const key = x.list[i].key, mine = cur(x).key;
      act.forEach(y => {
        if (y === x || cur(y).key !== key) return;
        const j = y.list.findIndex(b => b.key === mine);
        if (j >= 0) y.i = j;
        else for (let d = 1; d < y.list.length; d++) { const n = (y.i + d) % y.list.length; if (y.list[n].key !== key) { y.i = n; break; } }
      });
      x.i = i; act.forEach(render);
    }
    // ---- PC 위 칸 자동 넘김 ----
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let autoOff = reduce, hold = false;
    const top = slots.find(x => x.pos === 'top');
    setInterval(() => {
      if (autoOff || hold || document.hidden || !top || !top.on || top.list.length < 2) return;
      const mid = act.find(y => y !== top), skip = mid ? cur(mid).key : null;
      for (let d = 1; d < top.list.length; d++) { const n = (top.i + d) % top.list.length; if (top.list[n].key !== skip) { top.i = n; render(top); break; } }
    }, 7000);
    if (top) {
      top.el.addEventListener('mouseenter', () => { hold = true; });
      top.el.addEventListener('mouseleave', () => { hold = top.el.contains(document.activeElement); });
      top.el.addEventListener('focusin', () => { hold = true; });
      top.el.addEventListener('focusout', e => { if (!top.el.contains(e.relatedTarget)) hold = top.el.matches(':hover'); });
    }
    function build(x) {
      const n = x.list.length;
      x.el.innerHTML = '<span class="bn-link"></span>' + (n > 1 ? `<div class="bn-ctl"><button class="bn-nav prev" aria-label="이전 배너">‹</button><div class="bn-dots">${x.list.map((b, k) => `<button aria-label="${k + 1}번 배너"></button>`).join('')}</div><button class="bn-nav next" aria-label="다음 배너">›</button></div>` : '');
      x.el.querySelectorAll('.bn-dots button').forEach((d, k) => d.addEventListener('click', () => { autoOff = true; go(x, k); track('banner_nav', Object.assign(p(x), { method: 'dot', banner_key: x.list[k].key })); }));
      x.el.querySelectorAll('.bn-nav').forEach(btn => btn.addEventListener('click', () => {
        autoOff = true;
        const dd = btn.classList.contains('prev') ? -1 : 1, i = (x.i + dd + n) % n;
        go(x, i); track('banner_nav', Object.assign(p(x), { method: dd < 0 ? 'prev' : 'next', banner_key: x.list[i].key }));
      }));
    }
    slots.forEach(x => {
      x.el.addEventListener('click', e => { if (e.target.closest('.bn-link')) { const b = cur(x); track('banner_click', Object.assign(p(x), { banner_key: b.key, linked: !!b.url })); } });
      if (io) io.observe(x.el);
    });

    // ---- mid 자리 ----
    const shown = el => !!(el && el.getClientRects().length);
    function anchor() {
      const sec = document.querySelector('.tab.on'); if (!sec) return null;
      const id = sec.id.slice(4);
      if (id === 'links') return { el: $('#linkList'), after: true };
      if (id === 'schedule') { const v = [$('#sch-cal'), $('#sch-table')].find(shown); return v && { el: v, after: true }; }
      if (id === 'chuhap') { const v = [$('#view-table'), $('#view-compare')].find(shown); if (v) return mq.matches ? { el: v, after: true, split: true } : { el: v, after: false }; }   // 휴대폰은 배너만 표 아래, 공지는 표 위
      const hit = [...sec.querySelectorAll('canvas, table')].find(e => shown(e) && !e.closest('#staticSum, #bnMid'));
      if (!hit) return { el: sec.lastElementChild, after: true };
      let el = hit.closest('.card') || hit;
      // 상자가 나란히 놓인 묶음(grid·flex) 안이면 그 묶음 뒤에 둔다
      while (el.parentElement && el.parentElement !== sec && /grid|flex/.test(getComputedStyle(el.parentElement).display) && !el.parentElement.classList.contains('view')) el = el.parentElement;
      // 상자 바로 아래 설명 글(.hint)은 상자와 떼지 않는다
      while (el.nextElementSibling && el.nextElementSibling.matches('p.hint, .hint')) el = el.nextElementSibling;
      return { el, after: true };
    }
    let raf = 0;
    function placeMid() {
      raf = 0; if (!midBox) return;
      const a = anchor(); if (!a || !a.el) return;
      if (a.after ? a.el.nextElementSibling !== midBox : a.el.previousElementSibling !== midBox) a.el.insertAdjacentElement(a.after ? 'afterend' : 'beforebegin', midBox);
      midBox.hidden = false;
      // 카페 공지(#noticeMid): 보통은 배너 바로 아래, split이면 표·그래프 상자 바로 위
      const nm = $('#noticeMid');
      if (nm && a.split) { if (a.el.previousElementSibling !== nm) a.el.insertAdjacentElement('beforebegin', nm); }
      else if (nm && nm.parentElement !== midBox) midBox.appendChild(nm);
      if (below !== !!a.split) { below = !!a.split; const m = slots.find(x => x.pos === 'mid'); if (m && m.list) view(m); }   // 자리가 바뀌면 노출을 다시 잰다
    }
    const queue = () => { if (!raf) raf = requestAnimationFrame(placeMid); };
    new MutationObserver(ms => { if (ms.some(m => !midBox || !midBox.contains(m.target))) queue(); })
      .observe(document.querySelector('main') || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    window.addEventListener('resize', queue);

    // 탭이 바뀌거나 PC·휴대폰 폭이 바뀌면 그 탭 묶음으로 다시 그린다
    function setTab(id, force) {
      if (id === tab && !force) return;
      tab = id;
      plan(id).forEach((v, k) => { const x = slots[k]; x.set = v.set; x.setKeys = v.setKeys; x.list = v.list; x.i = v.i; x.on = v.on; x.shown = null; build(x); });
      act = slots.filter(x => x.on);
      slots.forEach(x => { x.el.hidden = !x.on; if (x.on) render(x); });
      queue();
    }
    mq.addEventListener('change', () => setTab(tab, true));
    return setTab;
  })();

  // 그래프 그림 안 오른쪽 위에 '박도현 변호사'를 찍는다(그래프만 잘라 복사해도 남게). 입결분석 그래프에도 적용된다.
  if (window.Chart && !Chart.registry.plugins.get('lpMark')) {
  Chart.defaults.layout.padding = { top: 40 };   // 표시 글자 자리(그래프 위 여백)
  Chart.register({
    id: 'lpMark',
    afterDraw(c) {
      const { ctx, chartArea: a } = c; if (!a) return;
      ctx.save();
      ctx.font = '900 15px Pretendard, "Pretendard Variable", sans-serif';
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#222';
      ctx.globalAlpha = .9; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillText('박도현 변호사 · Lawpass.net', a.right, 2);
      ctx.restore();
    }
  });
  // 그래프 가운데 반투명 표시: 막대·선보다 먼저(뒤에) 그려 값을 가리지 않는다. 높은 그래프는 1/3·2/3 지점에 두 번.
  const wmQ = new URLSearchParams(location.search).get('wm');   // 농도 점검용(?wm=0.05)
  Chart.register({
    id: 'lpWatermark',
    beforeDatasetsDraw(c) {
      const { ctx, chartArea: a } = c; if (!a || a.width < 60) return;
      const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
      const scatter = ['scatter', 'bubble'].includes(c.config.type);
      let alpha = wmQ ? +wmQ : (dark ? .12 : .10);
      if (scatter && !wmQ) alpha = dark ? .09 : .07;
      const size = Math.max(18, Math.min(48, Math.round(a.width / 14)));
      const ys = a.height >= 360 ? [a.top + a.height / 3, a.top + a.height * 2 / 3] : [a.top + a.height / 2];
      ctx.save();
      ctx.beginPath(); ctx.rect(a.left, a.top, a.width, a.height); ctx.clip();
      ctx.font = `800 ${size}px Pretendard, "Pretendard Variable", sans-serif`;
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#222';
      ctx.globalAlpha = alpha; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ys.forEach(y => { ctx.save(); ctx.translate(a.left + a.width / 2, y); ctx.rotate(-20 * Math.PI / 180); ctx.fillText('Lawpass.net · 박도현 변호사', 0, 0); ctx.restore(); });
      ctx.restore();
    }
  });
  // 해석에 꼭 필요한 곳에 출처: 범례가 있으면 범례 끝 회색 항목, 없으면 X축 제목 끝. 그래프를 만들기 전(beforeInit)에 설정을 고친다.
  const SRC = '출처 Lawpass.net', SRC_C = '#9a948a';
  Chart.register({
    id: 'lpSource',
    beforeInit(c) {
      const o = c.config.options; if (!o || o._lpSrc) return; o._lpSrc = true;
      const P = o.plugins || (o.plugins = {}), L = P.legend || (P.legend = {});
      if (L.display !== false) {
        const lab = L.labels || (L.labels = {}), D = Chart.defaults.plugins.legend;
        const gen = lab.generateLabels || D.labels.generateLabels, click = L.onClick || D.onClick;
        lab.generateLabels = ch => [...gen(ch), { text: SRC, fillStyle: 'rgba(0,0,0,0)', strokeStyle: 'rgba(0,0,0,0)', lineWidth: 0, fontColor: SRC_C, pointStyle: false, hidden: false, datasetIndex: -1, index: -1, _lp: true }];
        L.onClick = function (e, item, lg) { if (item && item._lp) return; return click.call(this, e, item, lg); };
        return;
      }
      if (!['bar', 'line', 'scatter', 'bubble'].includes(c.config.type)) return;
      const S = o.scales || (o.scales = {}), ax = S.x && S.x.display === false && S.y ? S.y : (S.x || (S.x = {}));
      const t = ax.title || (ax.title = {});
      if (t.display && t.text) { if (!String(t.text).includes('Lawpass.net')) t.text = t.text + ' · ' + SRC; }
      else Object.assign(t, { display: true, text: SRC, color: SRC_C, font: { size: 11 } });
    }
  });
  }

  // 표 머리글 첫 칸에 둘째 줄로 작은 'Lawpass.net'(머리글이 고정이라 어디를 찍어도 같이 찍힌다). 모든 탭의 표에 자동으로 붙인다.
  (function tableSource() {
    const stamp = () => document.querySelectorAll('main table thead tr:first-child > th:first-child:not([data-lp])').forEach(th => {
      th.dataset.lp = '1'; th.insertAdjacentHTML('beforeend', '<span class="lp-src">Lawpass.net</span>');
    });
    stamp();
    let q = false;
    new MutationObserver(() => { if (!q) { q = true; requestAnimationFrame(() => { q = false; stamp(); }); } }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
  })();

  // 글자를 복사하면(탭 안, 20자 이상) 끝에 출처를 붙인다. 입력칸·선택 상자 안 복사는 건드리지 않는다.
  document.addEventListener('copy', e => {
    const a = document.activeElement;
    if (a && (a.matches('input, textarea, select') || a.isContentEditable)) return;
    const sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const node = sel.getRangeAt(0).commonAncestorContainer, el = node.nodeType === 1 ? node : node.parentElement;
    const tab = el && el.closest('.tab'); if (!tab) return;
    const text = sel.toString(); if (text.trim().length < 20 || !e.clipboardData) return;
    const box = document.createElement('div'); box.appendChild(sel.getRangeAt(0).cloneContents());
    const url = location.href, src = `출처: Lawpass.net(박도현 변호사) ${decodeURI(url)}`;
    e.clipboardData.setData('text/plain', text + '\n\n' + src);
    e.clipboardData.setData('text/html', box.innerHTML + `<p>출처: Lawpass.net(박도현 변호사) <a href="${esc(url)}">${esc(decodeURI(url))}</a></p>`);
    e.preventDefault();
    track('content_copy', { tab: tab.id.replace(/^tab-/, '') });
  });

  // 그래프 '이미지로 저장': 제목 + 그래프 + 출처 띠를 한 장으로 묶어 PNG로 내려받는다.
  (function imageSave() {
    const ymd = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')];
    function where() {
      const parts = decodeURIComponent(LPH.hash().slice(1)).split('/').filter(Boolean);
      const tab = parts[0] || (document.querySelector('.tab.on') || {}).id?.replace(/^tab-/, '') || 'chuhap';
      const year = parts.find(p => /^\d{4}$/.test(p)) || '', school = parts.find(p => /[가-힣]/.test(p) && !/^[가나]군$|^합계$/.test(p)) || '';
      const view = parts.slice(1).find(p => /^[a-z_]+$/.test(p)) || '';
      let y = year;   // 주소에 학년도가 없으면(#chuhap) 고른 학년도 버튼에서 읽는다
      if (!y && !school) { const on = document.querySelector('section.tab.on .ctl:not([hidden]) .ctl-year .on'); y = (on && (on.textContent.match(/\d{4}/) || [])[0]) || ''; }
      return { tab, year: y, school, view };
    }
    function titleOf(el) {
      if (el.closest('.an-comp')) return clean(el.closest('.an-sec')?.querySelector('h3, h4'));
      const own = el.closest('.card')?.querySelector('h3, h2'); if (own) return clean(own);
      for (let n = el; n && !n.matches('section.tab'); n = n.parentElement) {   // 표 바로 위 제목을 찾는다
        for (let p = n.previousElementSibling; p; p = p.previousElementSibling) {
          const h = p.matches('h2, h3, h4') ? p : [...p.querySelectorAll('h2, h3, h4')].pop(); if (h) return clean(h);
        }
      }
      const w = where(), tabName = clean(document.querySelector('nav .on, .tabs .on')) || document.title;
      return [w.year && w.year + '학년도', w.school, tabName].filter(Boolean).join(' ');
    }
    function clean(h) { return h ? h.textContent.replace(/\s+/g, ' ').trim() : ''; }
    // 그림(canvas) 위에 제목, 아래에 출처 띠를 붙여 내려받는다
    function compose(src, s, title, kind) {
      const css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--ink').trim() || '#222';
      const bg = css.getPropertyValue('--surface').trim() || '#fff', dim = css.getPropertyValue('--ink-dim').trim() || '#666';
      const pad = 20 * s, tH = 30 * s, fH = 30 * s;
      const out = document.createElement('canvas'); out.width = src.width + pad * 2; out.height = src.height + pad * 2 + tH + fH;
      const x = out.getContext('2d');
      x.fillStyle = bg; x.fillRect(0, 0, out.width, out.height);
      x.fillStyle = ink; x.font = `800 ${18 * s}px Pretendard, "Pretendard Variable", sans-serif`; x.textBaseline = 'top';
      x.fillText(title, pad, pad);
      x.drawImage(src, pad, pad + tH);
      const d = ymd(), fy = pad + tH + src.height + 8 * s;
      x.fillStyle = dim; x.fillRect(pad, fy - 4 * s, out.width - pad * 2, Math.max(1, s));
      x.font = `500 ${12 * s}px Pretendard, "Pretendard Variable", sans-serif`;
      x.fillText(`출처: Lawpass.net(박도현 변호사) · ${decodeURI(location.href)} · ${d.join('.')} 기준`, pad, fy + 2 * s, out.width - pad * 2);
      const w = where(), name = ['lawpass', w.tab, w.year || w.school, d.join('')].filter(Boolean).join('_').replace(/[\/:*?"<>|\s]+/g, '') + '.png';
      out.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
      track('image_save', { tab: w.tab, view: w.view, year: w.year, school: w.school, kind });
    }
    function saveChart(cv) {
      const src = cv.querySelector('canvas'); if (!src) return;
      compose(src, src.width / (src.clientWidth || src.width), titleOf(cv), 'chart');
    }
    // 표: html2canvas를 누를 때만 불러온다. 가로로 넘치는 표는 스크롤 상자를 잠시 펼쳐 전체 폭을 찍는다.
    let h2c;
    const loadH2C = () => h2c || (h2c = new Promise((ok, no) => {
      const fn = () => { const f = window.html2canvas; return typeof f === 'function' ? f : f && (f.default || f.html2canvas); };
      if (fn()) return ok(fn());
      const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/html2canvas-pro@2.6.6/dist/html2canvas-pro.min.js';
      sc.onload = () => fn() ? ok(fn()) : no(new Error('html2canvas')); sc.onerror = () => { h2c = null; no(new Error('html2canvas')); }; document.head.appendChild(sc);
    }));
    async function saveTable(box, btn) {
      const label = btn.textContent; btn.disabled = true; btn.textContent = '만드는 중…';
      try {
        const html2canvas = await loadH2C(), s = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
        const bg = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#fff';
        box.classList.add('lp-cap');
        const cap = await html2canvas(box, { backgroundColor: bg, scale: s, logging: false, windowWidth: Math.max(innerWidth, box.scrollWidth + 40),
          ignoreElements: el => el.classList && el.classList.contains('lp-save-row') });
        box.classList.remove('lp-cap');
        const t = titleOf(box), w = where();   // 제목에 학년도·학교가 없으면 앞에 붙인다(입결분석 '정량' → '2024학년도 서울대학교 정량')
        compose(cap, s, [w.year && !t.includes(w.year) && w.year + '학년도', w.school && !t.includes(w.school) && w.school, t].filter(Boolean).join(' '), 'table');
      } catch (e) { box.classList.remove('lp-cap'); console.error(e); alert('이미지를 만들지 못했다. 잠시 뒤 다시 눌러 주세요.'); }
      btn.disabled = false; btn.textContent = label;
    }
    const button = fn => {
      const row = document.createElement('div'); row.className = 'lp-save-row';
      row.innerHTML = '<button type="button" class="lp-save" title="출처를 붙여 그림 파일로 저장">⤓ 이미지</button>';
      row.firstChild.addEventListener('click', e => fn(e.currentTarget));
      return row;
    };
    const add = () => {
      document.querySelectorAll('main .cv:not([data-lps])').forEach(cv => {
        if (!cv.querySelector('canvas')) return;
        cv.dataset.lps = '1'; cv.before(button(() => saveChart(cv)));
      });
      document.querySelectorAll('main section.tab table').forEach(t => {
        if (t.closest('.cv') || !t.querySelector('tbody tr')) return;
        const box = t.closest('.an-tw') || t.closest('.card'); if (!box || box.dataset.lps) return;
        box.dataset.lps = '1'; box.before(button(btn => saveTable(box, btn)));
      });
    };
    add();
    let q = false;
    new MutationObserver(() => { if (!q) { q = true; requestAnimationFrame(() => { q = false; add(); }); } }).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
  })();

  // 정적 페이지 요약 카드의 '공유 링크 복사'(config.staticPages.shortLinks.shareButton일 때만 버튼이 있다)
  document.addEventListener('click', e => {
    const b = e.target.closest('.ss-share'); if (!b) return;
    const u = b.dataset.url, done = () => { const t = b.textContent; b.textContent = '✓ 복사했다'; setTimeout(() => { b.textContent = t; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, () => prompt('주소를 복사해 주세요', u));
    else prompt('주소를 복사해 주세요', u);
  });

  // ---------------- 카운트다운 ----------------
  (function countdown() {
    const cfg = C.countdown, box = $('#countdown'); if (!cfg || !box) return;
    const events = (cfg.events || []).map(e => ({ ...e, t: new Date(e.at).getTime(), until: new Date(e.at.slice(0, 10) + 'T23:59:59+09:00').getTime() }));
    // 학교별 발표(최종 합격자·1차 추가합격)를 날짜·시각으로 묶어 센다. 시각이 적히지 않은 학교는 09:00으로 본다.
    // 같은 날 시각이 다른 학교가 섞이면(예: 시립대 15:00 + 강원대 17:00) 시각마다 따로 세어 이른 쪽부터 보여 준다.
    // 기간으로 적힌 학교(고려대·인하대 1.6(수)~1.8(금), dates.add1b)는 첫날로 세고 기간 글자를 그대로 보인다.
    function addSchoolEvents(key, what) {
      const byDay = {};
      SCHEDULE.schools.forEach(s => {
        const day = s.dates && s.dates[key]; if (!day) return;
        const txt = String(s[key] || '');
        const tm = txt.match(/(\d{1,2}):(\d{2})/);
        const hm = tm ? tm[1].padStart(2, '0') + ':' + tm[2] : '09:00';
        const range = !!(s.dates[key + 'b']);
        const label = (range ? txt.match(/^[\d.]+\([^)]+\)\s*~\s*[\d.]+\([^)]+\)/) : txt.match(/^[\d.]+\([^)]+\)/))?.[0] || day;
        const k = day + ' ' + hm + ' ' + label;
        const g = byDay[k] || (byDay[k] = { day, label, range, hm, timed: !!tm, names: [] });
        g.names.push(s.name);
      });
      Object.values(byDay).forEach(g => {
        // 학교 이름을 모두 보여 준다. 4개교 이상이면 이름 줄을 따로 두고 작게 쓴다
        const many = g.names.length > 3;
        const note = g.range && !g.timed ? `${g.label} (첫날 ${g.hm} 기준)` : `${g.label} ${g.hm} 기준`;
        events.push({ label: many ? `${what}까지` : `${g.names.join('·')} ${what}까지`, who: many ? g.names.join(' · ') : '', note, title: g.names.join(', '), t: new Date(`${g.day}T${g.hm}:00+09:00`).getTime() });
      });
    }
    if (window.SCHEDULE) {
      if (cfg.finals) addSchoolEvents('final', '합격자 발표');
      if (cfg.add1) addSchoolEvents('add1', '1차 추합 발표');
    }
    events.sort((a, b) => a.t - b.t);
    const nowOverride = new URLSearchParams(location.search).get('cdnow');   // 점검용: ?cdnow=2026-12-10T12:00:00%2B09:00
    const offset = nowOverride ? new Date(nowOverride).getTime() - Date.now() : 0;
    const p2 = n => String(n).padStart(2, '0');
    const unit = (v, l) => `<div class="cd-u"><b>${p2(v)}</b><span>${l}</span></div>`;
    let t;
    function tick() {
      const now = Date.now() + offset;
      const after = events.find(e => e.afterText && e.t <= now && now <= e.until);
      if (after) { box.title = ''; box.innerHTML = `<div class="cd-after">${esc(after.afterText)}</div>`; box.hidden = false; return; }
      const ev = events.find(e => e.t > now);
      if (!ev) { box.hidden = true; clearInterval(t); return; }
      const s = Math.floor((ev.t - now) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
      box.title = ev.title || '';
      box.innerHTML = `<div class="cd-txt">${ev.who ? `<i class="cd-who">${esc(ev.who)}</i>` : ''}<b>${esc(ev.label)}</b><small>${esc(ev.note || '')}</small></div><div class="cd-units">${unit(d, '일')}${unit(h, '시간')}${unit(m, '분')}</div>`;
      box.hidden = false;
    }
    t = setInterval(tick, 1000); tick();
  })();

  if (C.report) { $('#btnSheet').href = C.report.sheet; $('#btnCafe').href = C.report.cafe; }
  $('#btnSheet').addEventListener('click', () => track('report_click', { button: 'sheet' }));
  $('#btnCafe').addEventListener('click', () => track('report_click', { button: 'cafe' }));

  // ---------------- 카페 공지 ----------------
  async function loadNotices() {
    let d;
    try { d = await (await fetch('/data/cafe-notice.json', { cache: 'no-cache' })).json(); } catch (e) { return; }
    const b = (d.boards || [])[0]; if (!b || !b.items || !b.items.length) return;
    const pinned = b.items.filter(x => x.pinned);
    const yr = String(new Date().getFullYear());
    const md = s => !s ? '' : s.slice(0, 4) === yr ? s.slice(5).replace('-', '.') : s.slice(2).replace(/-/g, '.');
    const row = (x, i) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener" data-rank="${i + 1}">${x.pinned ? '<span class="pin">공지</span>' : ''}<span class="t">${esc(x.title)}</span><span class="d">${esc(md(x.date))}</span></a></li>`;
    if (!pinned.length) return;
    $('#noticeTopList').innerHTML = pinned.map(row).join('');
    $('#noticeFullList').innerHTML = pinned.map(row).join('');
    $('#noticeMidList').innerHTML = pinned.slice(0, 3).map(row).join('');   // 휴대폰 본문 중간 배너 아래(바로가기 탭 제외, 표시 여부는 css)
    $('#noticeMore').href = $('#noticeMore2').href = $('#noticeMore3').href = b.url;
    $('#noticeTop').hidden = $('#noticeFull').hidden = $('#noticeMid').hidden = false;

    // GA4: notice_view(상자 면적 50% 이상이 1초 이상 보이면 탭·위치마다 한 번), notice_click(글·전체 보기 링크)
    const boxes = [{ el: $('#noticeTop'), pos: 'top' }, { el: $('#noticeFull'), pos: 'full' }, { el: $('#noticeMid'), pos: 'mid' }];
    const seen = new Set(), tab = () => document.body.dataset.tab;
    const view = x => {
      clearTimeout(x.tm); x.tm = null;
      if (x.vis) x.tm = setTimeout(() => { const k = tab() + '|' + x.pos; if (x.vis && !seen.has(k)) { seen.add(k); track('notice_view', { position: x.pos, tab: tab() }); } }, 1000);
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => es.forEach(en => {
        const x = boxes.find(y => y.el === en.target); if (!x) return;
        const v = en.isIntersecting && en.intersectionRatio >= 0.5;
        if (v !== x.vis) { x.vis = v; view(x); }
      }), { threshold: [0, 0.5, 1] });
      boxes.forEach(x => io.observe(x.el));
      tabHooks.push(() => boxes.forEach(view));   // 탭이 바뀌면 그 탭으로 다시 센다
    }
    boxes.forEach(x => x.el.addEventListener('click', e => {
      const a = e.target.closest('a'); if (!a) return;
      const more = /^noticeMore/.test(a.id), i = +a.dataset.rank || 0;
      track('notice_click', more ? { position: x.pos, tab: tab(), kind: 'more' }
        : { position: x.pos, tab: tab(), kind: 'post', pinned: !!(pinned[i - 1] || {}).pinned, notice_title: String((pinned[i - 1] || {}).title || '').slice(0, 100), rank: i });
    }));
  }

  // ---------------- 시작 ----------------
  loadNotices();
  renderSchedule();
  showTab();
  loadAll();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawCharts);
})();
