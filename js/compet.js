// 경쟁률 탭 — 법학전문대학원협의회 「법학전문대학원별 원서접수 마감현황」(data/compet.json)을 보여준다.
// app.js가 탭을 처음 열 때 이 파일을 불러오고, 탭 전환·주소 변경 때마다 window.Compet.open()을 부른다.
// 주소: #compet/table/{학년도}[/{가군|나군}] · #compet/school/{정식 학교명|전체} · #compet/compare/{학년도}[/{가군|나군}]
// 화면은 두 갈래: 학년도별(표·25개교 비교) / 학교별(연도 추이). 각 갈래는 2단 선택(.ctl)이다.
// 데이터 원본은 협의회 엑셀이다. 다시 만들 때는 C:\Temp\경쟁률\build.py(엑셀 → data/compet.json)를 쓴다.
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const track = (name, params) => { if (window.track) window.track(name, params); };
  const SHORT = { '서울시립대학교': '시립대', '한국외국어대학교': '한국외대', '이화여자대학교': '이화여대' };
  const short = n => SHORT[n] || n.replace(/대학교$/, '대');
  const ALL = '전체';   // 학교별 추이에서 25개교 전체
  const fmt = n => n == null ? '' : Number(n).toLocaleString('ko-KR');
  const rt = (a, q) => q ? Math.round(a / q * 100) / 100 : null;     // 원자료와 같이 소수 셋째 자리에서 반올림
  const rs = r => r == null ? '' : r.toFixed(2);

  let D = null, loading = null, root = null, built = false;
  const st = { view: 'table', year: 0, group: 'all', school: ALL, sort: 'name', q: '' };
  const charts = {};

  // ---------- 데이터 ----------
  function load() {
    if (!loading) loading = fetch('/data/compet.json?v=' + encodeURIComponent((window.SITE_CONFIG || {}).bannerVersion || ''))
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => { D = d; D.years.sort((a, b) => b.year - a.year); st.year = D.years[0].year; });
    return loading;
  }
  const yearsDesc = () => D.years.map(y => y.year);
  const Y = y => D.years.find(x => x.year === y);
  const schools = () => D.years[0].schools.map(s => s.name).sort((a, b) => a.localeCompare(b, 'ko'));
  // 한 군(일반·특별) → { q, a, qi, ai, qt, at } 합산
  function sumPart(p) {
    if (!p) return null;
    const n = v => v || 0;
    return { qi: p.q[0], ai: p.a[0], qt: p.q[1], at: p.a[1], q: n(p.q[0]) + n(p.q[1]), a: n(p.a[0]) + n(p.a[1]) };
  }
  // 학교(또는 전체)의 한 해 요약: ga, na, all
  function rec(year, name) {
    const y = Y(year); if (!y) return null;
    const s = name === ALL ? y.total : y.schools.find(x => x.name === name);
    if (!s) return null;
    const ga = sumPart(s.ga), na = sumPart(s.na);
    const all = { q: (ga ? ga.q : 0) + (na ? na.q : 0), a: (ga ? ga.a : 0) + (na ? na.a : 0) };
    return { ga, na, all };
  }
  const pick = (r, g) => !r ? null : g === '가군' ? r.ga : g === '나군' ? r.na : r.all;

  // ---------- 주소 ----------
  function fromHash() {
    const h = ((window.LPH ? LPH.hash() : location.hash) || '').slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (h[0] !== 'compet') return;
    const v = h[1];
    if (v === 'school') {
      st.view = 'school';
      if (h[2] && (h[2] === ALL || schools().includes(h[2]))) st.school = h[2];
    } else if (v === 'table' || v === 'compare') {
      st.view = v;
      if (yearsDesc().includes(+h[2])) st.year = +h[2];
      st.group = h[3] === '가군' || h[3] === '나군' ? h[3] : 'all';
    }
  }
  function syncHash() {
    const g = st.group === 'all' ? '' : '/' + encodeURIComponent(st.group);
    const want = st.view === 'school' ? `#compet/school/${encodeURIComponent(st.school)}` : `#compet/${st.view}/${st.year}${g}`;
    if ((window.LPH ? LPH.hash() : location.hash) !== want) history.replaceState(null, '', want);
  }

  // ---------- 화면 뼈대 ----------
  function build() {
    if (!document.getElementById('compet-style')) {
      const s = document.createElement('style'); s.id = 'compet-style';
      s.textContent = `
#competRoot .cp-eye{display:inline-block;font-size:13.5px;font-weight:800;color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,var(--surface));border-radius:999px;padding:3px 11px;margin-bottom:8px}
#competRoot .cp-t{min-width:900px}
#competRoot .cp-t td.sch,#competRoot .cp-t thead tr:first-child th:first-child{position:sticky;left:0;z-index:1;background:var(--surface)}
#competRoot .cp-t thead th{text-align:center}
#competRoot .cp-t thead tr:first-child th:first-child{background:var(--surface-2);z-index:2}
#competRoot .cp-t th.ga{color:var(--ga)}#competRoot .cp-t th.na{color:var(--na)}
#competRoot .cp-t td.num b{display:block;font-size:15.5px}
#competRoot .cp-t td.num small{display:block;color:var(--ink-dim);font-size:12px;font-weight:500}
#competRoot .cp-t td.num.sum{background:color-mix(in srgb,var(--surface-2) 55%,transparent)}
#competRoot .cp-t td.num.all b{color:var(--accent)}
#competRoot .cp-t tr.tot td{border-top:2px solid var(--border);font-weight:700;background:var(--surface-2)}
#competRoot .cp-t td.none{color:var(--border);text-align:center}
#competRoot .up{color:var(--final)}#competRoot .dn{color:var(--ga)}
#competRoot .cp-sum{display:flex;flex-wrap:wrap;gap:10px 26px;align-items:baseline}
#competRoot .cp-sum div{display:flex;flex-direction:column}
#competRoot .cp-sum span{font-size:13px;color:var(--ink-dim);font-weight:600}
#competRoot .cp-sum b{font-size:22px;font-weight:900;letter-spacing:-.02em}
#competRoot .cp-sum b small{font-size:14px;font-weight:600;color:var(--ink-dim)}
#competRoot .cp-sum .ga b{color:var(--ga)}#competRoot .cp-sum .na b{color:var(--na)}
#competRoot .cp-y td.yr{font-weight:700;white-space:nowrap}
#competRoot .cp-t.cp-y{min-width:820px}
#competRoot .cp-notes{margin:6px 0 0;padding-left:18px;font-size:13.5px;color:var(--ink-dim)}
#competRoot .cv.cp-tall{height:640px}
@media(max-width:560px){#competRoot .cv.cp-tall{height:720px}}`;
      document.head.appendChild(s);
    }
    const ys = yearsDesc(), list = schools();
    root.innerHTML = `
      <span class="eyebrow cp-eye">${ys[ys.length - 1]}~${ys[0]}학년도 · 25개 로스쿨 · 원서접수 마감 기준</span>
      <p class="sub">법학전문대학원협의회가 원서접수 마감 뒤 공개하는 「법학전문대학원별 원서접수 마감현황」을 학교·군(가·나)·전형(일반·특별)별로 옮겼다. 정원 내 모집 기준이며, 경쟁률은 지원자 ÷ 모집정원이다.</p>
      <div class="seg tabs mode-tabs" id="cpMode"><button data-m="year">학년도별 <small>· 25개교</small></button><button data-m="school">학교별 <small>· 연도 추이</small></button></div>
      <div class="ctl" id="cpCtlY">
        <div class="ctl-year"><span class="ctl-k">학년도</span><div class="seg yseg" id="cpYear">${ys.map(y => `<button data-y="${y}">${y}<small>학년도</small></button>`).join('')}</div></div>
        <div class="ctl-opt">
          <div class="ctl-g" id="cpGroupG"><span class="ctl-k">군</span><div class="seg sub" id="cpGroup"><button data-g="all">전체</button><button data-g="가군">가군</button><button data-g="나군">나군</button></div></div>
          <div class="ctl-g"><span class="ctl-k">보기</span><div class="seg sub" id="cpView"><button data-v="table">표로 보기</button><button data-v="compare">그래프로 보기</button></div></div>
          <div class="ctl-g" id="cpSortG"><span class="ctl-k">정렬</span><div class="seg sub" id="cpSort"><button data-s="name">학교명순</button><button data-s="rate">경쟁률순</button></div></div>
          <input id="cpQ" class="search" placeholder="학교 검색">
        </div>
      </div>
      <div class="ctl" id="cpCtlS" hidden>
        <div class="ctl-year"><span class="ctl-k">학교</span><select id="cpSchool" class="select ctl-sel" aria-label="학교 선택"><option value="${ALL}">전체(25개교 합계)</option>${list.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></div>
      </div>
      <div class="card pad" id="cpSum"></div>
      <div id="cpTable" class="view"></div>
      <div id="cpSchoolV" class="view">
        <div class="charts">
          <div class="card pad"><h3 id="cpTrTitle">연도별 경쟁률</h3><div class="cv"><canvas id="cpTrend"></canvas></div><p class="hint">점을 누르면 그 학년도 표로 간다. 한 군만 모집하는 학교는 그 군 선만 보인다.</p></div>
          <div class="card pad"><h3 id="cpApTitle">연도별 지원자 수</h3><div class="cv"><canvas id="cpApp"></canvas></div><p class="hint">가·나군을 모두 모집하는 학교는 가군(파랑)·나군(주황) 지원자를 나란히 놓았다. 가·나군 합계는 막대에 손을 대면 보이고, 아래 표에도 있다.</p></div>
        </div>
        <div class="card pad"><h3 id="cpHistTitle">연도별 원서접수 현황</h3><div class="scroll"><table class="grid cp-t cp-y" id="cpHist"></table></div><p class="hint">칸 위 숫자는 경쟁률(: 1), 아래는 지원자 / 모집정원이다. '—'는 그 전형을 모집하지 않은 경우다.</p></div>
      </div>
      <div id="cpCompare" class="view">
        <div class="card pad"><h3 id="cpCmpTitle"></h3><div class="cv cp-tall"><canvas id="cpCmp"></canvas></div><p class="hint">고른 학년도·군의 25개교를 경쟁률 높은 순으로 놓았다. 막대를 누르면 그 학교의 학교별 보기로 간다. 세로 점선은 전체 평균 경쟁률이다.</p></div>
      </div>
      <p class="foot" id="cpFoot"></p>`;

    $('#cpYear', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.year = +b.dataset.y; render(); log(); });
    // 맨 위 갈래 탭: 학년도별(한 학년도 25개교) ↔ 학교별(한 학교 여러 학년도)
    $('#cpMode', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const sm = b.dataset.m === 'school'; if (sm === (st.view === 'school')) return; st.view = sm ? 'school' : (st.yview || 'table'); render(); log(); });
    $('#cpView', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.view = b.dataset.v; render(); log(); });
    $('#cpGroup', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.group = b.dataset.g; render(); log(); });
    $('#cpSort', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.sort = b.dataset.s; render(); });
    $('#cpSchool', root).addEventListener('change', e => { st.school = e.target.value; render(); log(); });
    $('#cpQ', root).addEventListener('input', e => { st.q = e.target.value.trim(); renderTable(); });
    $('#cpTable', root).addEventListener('click', e => { const a = e.target.closest('a[data-s]'); if (a) { e.preventDefault(); goSchool(a.dataset.s); } });
    built = true;
  }
  function log() { track('compet_view', { view: st.view, year: st.view === 'school' ? undefined : st.year, school: st.view === 'school' ? st.school : undefined }); }
  function goSchool(s) {
    st.school = s; st.view = 'school'; render(); log();
    window.scrollTo({ top: root.offsetTop - 90, behavior: 'smooth' });
  }

  function render() {
    const on = (sel, attr, val) => root.querySelectorAll(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset[attr] === String(val)));
    if (st.view !== 'school') st.yview = st.view;
    on('#cpMode', 'm', st.view === 'school' ? 'school' : 'year');
    $('#cpCtlY', root).hidden = st.view === 'school'; $('#cpCtlS', root).hidden = st.view !== 'school';
    on('#cpYear', 'y', st.year);
    on('#cpView', 'v', st.view);
    on('#cpGroup', 'g', st.group);
    on('#cpSort', 's', st.sort);
    const vis = (sel, on) => { $(sel, root).style.display = on ? '' : 'none'; };   // .seg의 display:flex가 hidden을 덮으므로 직접 숨긴다
    vis('#cpSortG', st.view === 'table');
    vis('#cpQ', st.view === 'table');
    $('#cpSchool', root).value = st.school;
    $('#cpTable', root).classList.toggle('on', st.view === 'table');
    $('#cpSchoolV', root).classList.toggle('on', st.view === 'school');
    $('#cpCompare', root).classList.toggle('on', st.view === 'compare');
    syncHash();
    renderSum();
    if (st.view === 'table') renderTable();
    else if (st.view === 'school') renderSchool();
    else renderCompare();
    renderFoot();
  }

  // ---------- 요약 줄 ----------
  function renderSum() {
    const year = st.view === 'school' ? null : st.year;
    if (st.view === 'school') {
      // 고른 학교의 최근 학년도 요약
      const y0 = D.years[0].year, r = rec(y0, st.school);
      $('#cpSum', root).innerHTML = sumHtml(`${st.school === ALL ? '25개교 전체' : st.school} · ${y0}학년도`, r, rec(y0 - 1, st.school));
      return;
    }
    $('#cpSum', root).innerHTML = sumHtml(`${year}학년도 25개교 전체`, rec(year, ALL), rec(year - 1, ALL));
  }
  function sumHtml(title, r, prev) {
    if (!r) return '';
    const cell = (label, cls, p, pp) => !p ? '' : `<div class="${cls}"><span>${label}</span><b>${rs(rt(p.a, p.q))}<small> : 1</small></b><span>${fmt(p.a)}명 지원 / ${fmt(p.q)}명 모집${pp ? ' · ' + delta(rt(p.a, p.q), rt(pp.a, pp.q), true) : ''}</span></div>`;
    return `<div class="cp-sum"><div><span>원서접수 결과</span><b style="font-size:18px">${esc(title)}</b><span>정원 내 · 협의회 집계</span></div>
      ${cell('합계', 'all', r.all, prev && prev.all)}${cell('가군', 'ga', r.ga, prev && prev.ga)}${cell('나군', 'na', r.na, prev && prev.na)}</div>`;
  }
  // 전년 대비(▲ 상승 / ▼ 하락)
  function delta(now, before, words) {
    if (now == null || before == null) return '';
    const d = Math.round((now - before) * 100) / 100;
    if (!d) return words ? '전년과 같음' : '–';
    return `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(2)}</span>${words ? ' (전년 대비)' : ''}`;
  }

  // ---------- 표 ----------
  function renderTable() {
    const y = Y(st.year); if (!y) return;
    const gs = st.group === 'all' ? ['가군', '나군'] : [st.group];
    const key = g => g === '가군' ? 'ga' : 'na';
    let rows = y.schools.filter(s => gs.some(g => s[key(g)]));
    if (st.q) rows = rows.filter(s => s.name.includes(st.q) || short(s.name).includes(st.q));
    const total = r => st.group === 'all' ? r.all : pick(r, st.group);
    if (st.sort === 'rate') rows.sort((a, b) => rt(total(rec(st.year, b.name)).a, total(rec(st.year, b.name)).q) - rt(total(rec(st.year, a.name)).a, total(rec(st.year, a.name)).q));
    else rows.sort((a, b) => a.name.localeCompare(b.name, 'ko'));

    const cell = (a, q, cls) => q ? `<td class="num ${cls || ''}"><b>${rs(rt(a, q))}</b><small>${fmt(a)} / ${fmt(q)}</small></td>` : '<td class="none">—</td>';
    const partCells = p => !p ? '<td class="none">—</td><td class="none">—</td><td class="none">—</td>'
      : cell(p.ai, p.qi) + cell(p.at, p.qt) + cell(p.a, p.q, 'sum');
    const head1 = `<tr><th rowspan="2">학교</th>${gs.map(g => `<th colspan="3" class="${key(g)}">${g}</th>`).join('')}${st.group === 'all' ? '<th rowspan="2">합계</th>' : ''}<th rowspan="2">전년 대비<small>${st.group === 'all' ? '합계' : st.group}</small></th></tr>`;
    const head2 = `<tr>${gs.map(() => '<th>일반</th><th>특별</th><th>계</th>').join('')}</tr>`;
    const line = (name, label, link) => {
      const r = rec(st.year, name), p = rec(st.year - 1, name);
      const now = total(r), before = p && total(p);
      return `<tr${name === ALL ? ' class="tot"' : ''}><td class="sch">${link ? `<a href="#compet/school/${encodeURIComponent(name)}" data-s="${esc(name)}" title="학교별 추이 보기">${esc(label)}</a>` : esc(label)}</td>`
        + gs.map(g => partCells(pick(r, g))).join('')
        + (st.group === 'all' ? cell(r.all.a, r.all.q, 'sum all') : '')
        + `<td class="num">${before && before.q && now && now.q ? delta(rt(now.a, now.q), rt(before.a, before.q)) : '–'}</td></tr>`;
    };
    const body = rows.map(s => line(s.name, s.name, true)).join('') + (st.q ? '' : line(ALL, `전체 (${st.group === 'all' ? 25 : rows.length}개교)`, false));
    $('#cpTable', root).innerHTML = `<div class="card scroll"><table class="grid cp-t"><thead>${head1}${head2}</thead><tbody>${body || '<tr><td colspan="9">찾는 학교가 없다.</td></tr>'}</tbody></table></div>
      <p class="hint">칸 위 숫자는 경쟁률(: 1), 아래는 지원자 / 모집정원이다. '—'는 그 군·전형을 모집하지 않은 경우다. 학교 이름을 누르면 학교별 추이로 간다.</p>`;
  }

  // ---------- 학교별 추이 ----------
  function renderSchool() {
    const name = st.school, ys = yearsDesc().slice().reverse();
    const rs_ = ys.map(y => rec(y, name));
    const has = g => rs_.some(r => r && pick(r, g));
    const label = name === ALL ? '25개교 전체' : name;
    $('#cpTrTitle', root).textContent = `${label} 연도별 경쟁률`;
    $('#cpApTitle', root).textContent = `${label} 연도별 지원자 수`;
    $('#cpHistTitle', root).textContent = `${label} 연도별 원서접수 현황`;
    const series = (g, color, dash) => ({
      label: g === 'all' ? '합계' : g, data: rs_.map(r => { const p = r && pick(r, g); return p && p.q ? rt(p.a, p.q) : null; }),
      borderColor: color, backgroundColor: color, borderWidth: g === 'all' ? 3 : 2, borderDash: dash || [], pointRadius: 4, pointHoverRadius: 6, tension: .2, spanGaps: true
    });
    const ds = [];
    if (has('가군')) ds.push(series('가군', css('--ga')));
    if (has('나군')) ds.push(series('나군', css('--na')));
    if (has('가군') && has('나군')) ds.push(series('all', css('--ink'), [6, 4]));
    draw('cpTrend', {
      type: 'line', data: { labels: ys.map(String), datasets: ds },
      options: opts({
        onClick: (e, els) => { if (!els.length) return; st.year = ys[els[0].index]; st.view = 'table'; render(); log(); },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${rs(c.raw)} : 1` } } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: css('--border') }, ticks: { callback: v => v + ' : 1' } } }
      })
    });
    // 가군·나군 막대를 나란히 놓는다(쌓지 않음). 막대마다 그 군의 지원자 수를 위에 적는다.
    const bar = (g, color) => ({ label: g, data: rs_.map(r => { const p = r && pick(r, g); return p ? p.a : null; }), backgroundColor: color, borderRadius: 3, categoryPercentage: .7, barPercentage: .9 });
    const bds = [];
    if (has('가군')) bds.push(bar('가군', css('--ga')));
    if (has('나군')) bds.push(bar('나군', css('--na')));
    draw('cpApp', {
      type: 'bar', data: { labels: ys.map(String), datasets: bds },
      options: opts({
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } },
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(c.raw)}명`, footer: items => { const r = rs_[items[0].dataIndex]; return r && bds.length > 1 ? `가·나군 합계 ${fmt(r.all.a)}명` : ''; } } }
        },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grace: '8%', grid: { color: css('--border') }, ticks: { precision: 0 } } }
      }),
      plugins: [{
        id: 'cpTop', afterDatasetsDraw(c) {
          const { ctx } = c;
          ctx.save(); ctx.font = `700 ${c.width < 480 ? 10 : 12}px Pretendard, sans-serif`; ctx.fillStyle = css('--ink'); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          c.data.datasets.forEach((d, k) => c.getDatasetMeta(k).data.forEach((b, i) => { if (d.data[i] != null) ctx.fillText(fmt(d.data[i]), b.x, b.y - 3); }));
          ctx.restore();
        }
      }]
    });
    // 연도별 표
    const gs = ['가군', '나군'].filter(has);
    // 군마다 일반·특별·계를 따로 칸으로 둔다(칸 위 경쟁률, 아래 지원 / 모집 — 표 보기와 같은 모양)
    const cell = (a, q, cls) => q ? `<td class="num ${cls || ''}"><b>${rs(rt(a, q))}</b><small>${fmt(a)} / ${fmt(q)}</small></td>` : '<td class="none">—</td>';
    const partCells = p => !p ? '<td class="none">—</td><td class="none">—</td><td class="none">—</td>' : cell(p.ai, p.qi) + cell(p.at, p.qt) + cell(p.a, p.q, 'sum');
    const key = g => g === '가군' ? 'ga' : 'na';
    const head = `<thead><tr><th rowspan="2">학년도</th>${gs.map(g => `<th colspan="3" class="${key(g)}">${g}</th>`).join('')}${gs.length > 1 ? '<th rowspan="2">합계</th>' : ''}</tr>
      <tr>${gs.map(() => '<th>일반</th><th>특별</th><th>계</th>').join('')}</tr></thead>`;
    const body = yearsDesc().map(y => {
      const r = rec(y, name); if (!r) return '';
      return `<tr><td class="yr sch">${y}</td>${gs.map(g => partCells(pick(r, g))).join('')}${gs.length > 1 ? cell(r.all.a, r.all.q, 'sum all') : ''}</tr>`;
    }).join('');
    $('#cpHist', root).innerHTML = head + `<tbody>${body}</tbody>`;
    $('#cpHist', root).style.minWidth = gs.length > 1 ? '' : '520px';
  }

  // ---------- 학교 비교 ----------
  function renderCompare() {
    const y = Y(st.year); if (!y) return;
    const g = st.group;
    const rows = y.schools.map(s => ({ name: s.name, p: pick(rec(st.year, s.name), g) })).filter(x => x.p && x.p.q)
      .map(x => ({ name: x.name, r: rt(x.p.a, x.p.q), a: x.p.a, q: x.p.q })).sort((a, b) => b.r - a.r);
    const tot = pick(rec(st.year, ALL), g), avg = rt(tot.a, tot.q);
    $('#cpCmpTitle', root).textContent = `${st.year}학년도 25개교 경쟁률 비교 · ${g === 'all' ? '가·나군 합계' : g} (${rows.length}개교, 평균 ${rs(avg)} : 1)`;
    const color = g === '가군' ? css('--ga') : g === '나군' ? css('--na') : css('--accent');
    draw('cpCmp', {
      type: 'bar',
      data: { labels: rows.map(x => short(x.name)), datasets: [{ label: '경쟁률', data: rows.map(x => x.r), backgroundColor: color, borderRadius: 3 }] },
      options: opts({
        indexAxis: 'y',
        onClick: (e, els) => { if (els.length) goSchool(rows[els[0].index].name); },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => { const x = rows[c.dataIndex]; return `${rs(x.r)} : 1 (${fmt(x.a)}명 / ${fmt(x.q)}명)`; } } } },
        scales: { x: { beginAtZero: true, grid: { color: css('--border') }, ticks: { callback: v => v + ' : 1' } }, y: { grid: { display: false }, ticks: { autoSkip: false } } }
      }),
      plugins: [{
        id: 'cpAvg', afterDatasetsDraw(c) {
          const { ctx, chartArea: a, scales: { x } } = c, px = x.getPixelForValue(avg);
          ctx.save(); ctx.strokeStyle = css('--ink-dim'); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
          ctx.setLineDash([]); ctx.font = '700 12px Pretendard, sans-serif'; ctx.fillStyle = css('--ink');
          // 막대 끝 숫자
          ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          c.getDatasetMeta(0).data.forEach((b, i) => ctx.fillText(rs(rows[i].r), b.x + 4, b.y));
          ctx.restore();
        }
      }]
    });
  }

  // ---------- 출처 ----------
  function renderFoot() {
    const y = st.view === 'school' ? null : Y(st.year);
    const link = y && y.url ? `<a href="${esc(y.url)}" target="_blank" rel="noopener">${y.year}학년도 원서접수 마감현황(${esc(y.posted)} 게시)</a>` : `<a href="${esc(D.sourceBoard)}" target="_blank" rel="noopener">협의회 보도자료 게시판</a>`;
    const period = y ? ` 접수기간: ${esc(y.period)}.` : '';
    $('#cpFoot', root).innerHTML = `자료: 법학전문대학원협의회 ${link}.${period} 정원 내 모집 기준이며, 협의회 집계라 각 학교 자체 집계와 다소 다를 수 있다. 출처를 밝히면 인용할 수 있으며, 임의 편집은 금한다.`
      + (D.notes && D.notes.length ? `<ul class="cp-notes">${D.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '');
  }

  // ---------- 그래프 공통 ----------
  function opts(extra) {
    Chart.defaults.font.family = "'Pretendard Variable',Pretendard,sans-serif";
    Chart.defaults.color = css('--ink-dim');
    return Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 250 } }, extra);
  }
  function draw(id, cfg) {
    if (!window.Chart) return;
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(document.getElementById(id), cfg);
  }

  // ---------- 연결 ----------
  function open() {
    root = document.getElementById('competRoot');
    if (!root) return;
    if (!D) {
      if (!root.querySelector('.lazy-msg')) root.innerHTML = '<p class="lazy-msg">불러오는 중…</p>';
      load().then(open).catch(e => { console.error('compet.json', e); root.innerHTML = '<p class="lazy-msg">경쟁률 자료를 불러오지 못했다. 잠시 뒤 새로 고침해 주세요.</p>'; loading = null; });
      return;
    }
    if (!built || !root.querySelector('#cpYear')) build();
    fromHash();
    render();
  }
  window.Compet = { open };
})();
