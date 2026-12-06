// 학교정보 탭 — data/schoolinfo.json을 #schoolinfoRoot에 그린다(학교정보 세션 담당 파일).
// app.js가 탭을 처음 열 때 이 파일을 불러오고, 탭 전환·하위 주소 변경 때마다 SchoolInfo.open()을 부른다.
// 주소: #schoolinfo/bar/{회차}          변시 합격률 — 회차별 학교 표·그래프
//       #schoolinfo/bar/school/{학교}   변시 합격률 — 학교별 추이
//       #schoolinfo/tuition/fee/{학년도}          정원·등록금(대학알리미 등록금 현황)
//       #schoolinfo/tuition/scholarship/{실적연도} 장학금(대학알리미 장학금 수혜 현황)
//       #schoolinfo/tuition/burden/{연도}         실질 부담률(같은 해 연간 수업료 − 1인당 장학금, 계산값)
// 합격률은 법무부 표에 없으므로 합격자 ÷ 응시자로 여기서 계산한다(계산값). 누적 합격률은 누적 합격자 ÷ 누적 석사학위 취득자다.
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const track = (name, params) => { if (window.track) window.track(name, params); };
  const fmt = n => n == null ? '' : Number(n).toLocaleString('ko-KR');
  const pct = (a, b) => b ? Math.round(a / b * 10000) / 100 : null;   // 소수 둘째 자리(법무부 표기와 같다)
  const p2 = v => v == null ? '–' : v.toFixed(2);
  const SHORT = { '서울시립대학교': '시립대', '한국외국어대학교': '한국외대', '이화여자대학교': '이화여대' };
  const short = n => SHORT[n] || n.replace(/대학교$/, '대');

  let D = null, loading = null, root = null;
  const st = { sec: 'bar', round: 0, school: '', sort: 'rate', dir: -1, tv: 'fee', fy: 0, sy: 0, by: 0, tsort: { fee: ['tuition', -1], sch: ['annual', -1], burden: ['net', -1] } };
  const charts = {};

  const STYLE = `
#schoolinfoRoot .si-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 12px}
#schoolinfoRoot .si-lead{color:var(--ink-dim);font-size:15px;margin:0 0 12px}
#schoolinfoRoot .si-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}
#schoolinfoRoot .si-sum div{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:10px 14px}
#schoolinfoRoot .si-sum small{display:block;color:var(--ink-dim);font-size:13px;font-weight:600}
#schoolinfoRoot .si-sum b{font-size:21px;font-variant-numeric:tabular-nums}
#schoolinfoRoot .si-sum b em{font-style:normal;font-size:14px;font-weight:600;color:var(--ink-dim);margin-left:2px}
#schoolinfoRoot table.grid{min-width:760px}
#schoolinfoRoot .grid td.sch,#schoolinfoRoot .grid thead th:first-child{position:sticky;left:0;z-index:1;background:var(--surface)}
#schoolinfoRoot .grid thead th:first-child{background:var(--surface-2);z-index:2}
#schoolinfoRoot .grid thead th.s{cursor:pointer;user-select:none}
#schoolinfoRoot .grid thead th.s:hover{color:var(--ink)}
#schoolinfoRoot .grid thead th.cur{color:var(--accent)}
#schoolinfoRoot .si-ar{display:inline-flex;gap:1px;margin-left:4px;vertical-align:1px}
#schoolinfoRoot .si-ar b{font-size:11px;line-height:1;padding:3px 3px;border-radius:4px;color:var(--ink-dim);opacity:.4;cursor:pointer;transition:.12s}
#schoolinfoRoot .si-ar b:hover{opacity:1;color:var(--ink);background:color-mix(in srgb,var(--ink) 8%,transparent)}
#schoolinfoRoot .si-ar b.on{opacity:1;color:var(--accent-ink);background:var(--accent)}
@media(max-width:560px){#schoolinfoRoot .grid thead th.ar{white-space:normal}#schoolinfoRoot .si-ar{margin-left:2px}#schoolinfoRoot .si-ar b{padding:3px 2px}}
#schoolinfoRoot .grid thead th.on{color:var(--accent)}
#schoolinfoRoot .grid thead th.on::after{content:attr(data-arrow);margin-left:3px}
#schoolinfoRoot .grid td.rate{font-weight:800}
#schoolinfoRoot .grid td.sk{font-weight:800}
#schoolinfoRoot .grid tr.tot td{font-weight:700;background:var(--surface-2);border-top:2px solid var(--border)}
#schoolinfoRoot .grid tr.tot td.sch{background:var(--surface-2)}
#schoolinfoRoot .si-rk{display:inline-block;min-width:22px;color:var(--ink-dim);font-weight:600;font-size:13px}
#schoolinfoRoot .si-meter{display:inline-block;vertical-align:middle;width:70px;height:7px;border-radius:4px;background:var(--surface-2);margin-left:8px;overflow:hidden}
#schoolinfoRoot .si-meter i{display:block;height:100%;background:var(--accent)}
#schoolinfoRoot .si-src{font-size:13.5px;color:var(--ink-dim);margin:10px 2px 0;line-height:1.7}
#schoolinfoRoot .si-src a{color:var(--ink-dim)}
#schoolinfoRoot .si-wait{padding:26px 18px;text-align:center;color:var(--ink-dim)}
#schoolinfoRoot .cv.si-tall{height:640px}
@media(max-width:560px){#schoolinfoRoot .cv.si-tall{height:600px}#schoolinfoRoot .si-meter{display:none}#schoolinfoRoot .mh{display:none}#schoolinfoRoot table.grid{min-width:0}#schoolinfoRoot .grid th,#schoolinfoRoot .grid td{padding:9px 7px}#schoolinfoRoot .si-sum{grid-template-columns:1fr 1fr}#schoolinfoRoot .si-sum b{font-size:18px}}
`;

  // ---------- 데이터 ----------
  function load() {
    if (!loading) loading = fetch('/data/schoolinfo.json?v=' + encodeURIComponent((window.SITE_CONFIG || {}).bannerVersion || ''))
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => { D = d; });
    return loading;
  }
  const exams = () => D.bar.exams;                       // 최신 회차가 맨 앞
  const exam = r => exams().find(e => e.round === r);
  const schools = () => exams()[0].rows.map(x => x.school);
  const rowOf = (e, s) => e.rows.find(x => x.school === s);

  // ---------- 주소 ----------
  function fromHash() {
    const p = ((window.LPH ? LPH.hash() : location.hash) || '').slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    st.sec = p[1] === 'tuition' ? 'tuition' : 'bar';
    if (st.sec === 'tuition') {
      if (!D.tuition) return;
      if (p[2] === 'scholarship') { st.tv = 'sch'; if (D.tuition.scholarships.some(x => x.year === +p[3])) st.sy = +p[3]; }
      else if (p[2] === 'burden') { st.tv = 'burden'; if (burdenYears().includes(+p[3])) st.by = +p[3]; }
      else if (p[2] === 'fee') { st.tv = 'fee'; if (D.tuition.fees.some(x => x.year === +p[3])) st.fy = +p[3]; }
      return;
    }
    if (p[2] === 'school') { st.view = 'school'; if (schools().includes(p[3])) st.school = p[3]; }
    else { st.view = 'round'; if (exam(+p[2])) st.round = +p[2]; }
  }
  function toHash() {
    const h = st.sec === 'tuition' ? (!D.tuition ? '#schoolinfo/tuition' : st.tv === 'sch' ? '#schoolinfo/tuition/scholarship/' + st.sy : st.tv === 'burden' ? '#schoolinfo/tuition/burden/' + st.by : '#schoolinfo/tuition/fee/' + st.fy)
      : st.view === 'school' ? '#schoolinfo/bar/school/' + encodeURIComponent(st.school)
      : '#schoolinfo/bar/' + st.round;
    if ((window.LPH ? LPH.hash() : location.hash) !== h) history.replaceState(null, '', h);
  }

  // ---------- 뼈대 ----------
  function frame() {
    if (!$('#si-style')) { const s = document.createElement('style'); s.id = 'si-style'; s.textContent = STYLE; document.head.appendChild(s); }
    root.innerHTML = `
      <div class="si-bar"><div class="seg tabs" id="siSec">
        <button data-s="bar">변호사시험 합격률</button><button data-s="fee">정원·등록금</button><button data-s="sch">장학금</button><button data-s="burden">실질 부담률</button>
      </div></div>
      <div id="siBarSec">
        <p class="si-lead">법무부가 해마다 공개하는 법학전문대학원별 변호사시험 응시자·합격자 수다. 합격률은 합격자를 응시자로 나눈 값이고, 법무부 원자료로 사이트가 계산했다.</p>
        <div class="ctl">
          <div class="ctl-year"><span class="ctl-k">회차</span><div class="seg yseg" id="siRound">${exams().map(e => `<button data-r="${e.round}">제${e.round}회<small>(${e.year})</small></button>`).join('')}</div></div>
          <div class="ctl-opt">
            <div class="ctl-g"><span class="ctl-k">보기</span><div class="seg sub" id="siView"><button data-v="round">25개교 비교</button><button data-v="school">학교별 추이</button></div></div>
            <select class="select" id="siSchool" aria-label="학교 선택">${schools().map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>
          </div>
        </div>
        <div id="siRoundView"></div>
        <div id="siSchoolView"></div>
        <p class="si-src" id="siSrc"></p>
      </div>
      <div id="siTuitionSec"></div>`;
    $('#siSec', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.s; if (k === 'bar') st.sec = 'bar'; else { st.sec = 'tuition'; st.tv = k; } render(); track('schoolinfo_select', { view: k === 'bar' ? 'bar' : 'tuition_' + k }); });
    $('#siRound', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.round = +b.dataset.r; st.view = 'round'; render(); track('schoolinfo_select', { view: 'bar_round', year: exam(st.round).year }); });
    $('#siView', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.view = b.dataset.v; render(); track('schoolinfo_select', { view: 'bar_' + st.view, school: st.view === 'school' ? st.school : undefined }); });
    $('#siSchool', root).addEventListener('change', e => { st.school = e.target.value; render(); track('schoolinfo_select', { view: 'bar_school', school: st.school }); });
    root.addEventListener('click', e => {
      const th = e.target.closest('#siTable th.s');
      const ar = e.target.closest('#siTTable .si-ar b');
      if (ar) { const k = ar.dataset.k, d = +ar.dataset.d; st.tsort[st.tv] = [k, d]; renderTuition(); track('schoolinfo_select', { view: 'tuition_' + st.tv, from: 'sort_' + k + (d > 0 ? '_asc' : '_desc') }); return; }
      const tt = e.target.closest('#siTTable th.s');
      if (tt) { const S = st.tsort[st.tv], k = tt.dataset.k; if (S[0] === k) S[1] = -S[1]; else { S[0] = k; S[1] = k === 'school' || k === 'type' ? 1 : -1; } renderTuition(); return; }
      const ty = e.target.closest('#siTYear button');
      if (ty) { if (st.tv === 'fee') st.fy = +ty.dataset.y; else if (st.tv === 'burden') st.by = +ty.dataset.y; else st.sy = +ty.dataset.y; render(); track('schoolinfo_select', { view: 'tuition_' + st.tv, year: +ty.dataset.y }); return; }
      if (th) { const k = th.dataset.k; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === 'school' ? 1 : -1; } renderRound(); return; }
      const a = e.target.closest('a[data-s]');
      if (a) { e.preventDefault(); st.school = a.dataset.s; st.view = 'school'; render(); track('schoolinfo_select', { view: 'bar_school', school: st.school, from: 'table' }); window.scrollTo({ top: root.offsetTop - 80, behavior: 'smooth' }); }
    });
  }

  function render() {
    root.querySelectorAll('#siSec button').forEach(b => b.classList.toggle('on', b.dataset.s === (st.sec === 'bar' ? 'bar' : st.tv)));   // 정원·등록금/장학금은 맨 위 탭에서 바로 고른다
    $('#siBarSec', root).hidden = st.sec !== 'bar';
    $('#siTuitionSec', root).hidden = st.sec !== 'tuition';
    toHash();
    if (st.sec === 'tuition') return renderTuition();
    root.querySelectorAll('#siRound button').forEach(b => b.classList.toggle('on', st.view === 'round' && +b.dataset.r === st.round));
    root.querySelectorAll('#siView button').forEach(b => b.classList.toggle('on', b.dataset.v === st.view));
    $('#siSchool', root).hidden = st.view !== 'school';
    $('#siSchool', root).value = st.school;
    $('#siRoundView', root).hidden = st.view !== 'round';
    $('#siSchoolView', root).hidden = st.view !== 'school';
    if (st.view === 'round') renderRound(); else renderSchool();
    renderSrc();
  }

  // ---------- 회차별 비교 ----------
  function calc(e) {
    return e.rows.map(x => ({ ...x, quota: D.bar.quota[x.school], rate: pct(x.passed, x.applicants), cumRate: pct(x.passedCum, x.graduatesCum) }));
  }
  function renderRound() {
    const e = exam(st.round), rows = calc(e);
    const tot = { applicants: e.total.applicants, passed: e.total.passed };
    tot.rate = pct(tot.passed, tot.applicants);
    const sumOf = k => rows.reduce((a, x) => a + x[k], 0);
    tot.passedCum = sumOf('passedCum'); tot.graduatesCum = sumOf('graduatesCum'); tot.cumRate = pct(tot.passedCum, tot.graduatesCum);
    // 합격률 순위(동률은 같은 순위)
    const byRate = rows.slice().sort((a, b) => b.rate - a.rate);
    rows.forEach(x => { x.rank = byRate.findIndex(y => y.rate === x.rate) + 1; });
    const k = st.sort, dir = st.dir;
    rows.sort((a, b) => k === 'school' ? dir * a.school.localeCompare(b.school, 'ko') : dir * ((a[k] - b[k]) || (b.rate - a.rate)));
    const max = Math.max(...rows.map(x => x.rate));
    const cols = [['school', '학교'], ['quota', '입학정원'], ['applicants', '응시자'], ['passed', '합격자'], ['rate', '합격률(%)<small>계산값</small>'], ['passedCum', '누적 합격자<small>1기~</small>'], ['cumRate', '누적 합격률(%)<small>석사학위 취득자 대비</small>']];
    const MH = ['quota', 'passedCum', 'cumRate'];
    const th = cols.map(([key, label]) => `<th class="s${k === key ? ' on' : ''}${MH.includes(key) ? ' mh' : ''}" data-k="${key}" data-arrow="${dir > 0 ? '▲' : '▼'}">${label}</th>`).join('');
    const body = rows.map(x => `<tr>
        <td class="sch"><span class="si-rk">${x.rank}</span><a href="#" data-s="${esc(x.school)}">${esc(x.school)}</a></td>
        <td class="num mh">${fmt(x.quota)}</td><td class="num">${fmt(x.applicants)}</td><td class="num">${fmt(x.passed)}</td>
        <td class="num rate">${p2(x.rate)}<span class="si-meter"><i style="width:${(x.rate / max * 100).toFixed(1)}%"></i></span></td>
        <td class="num mh">${fmt(x.passedCum)}</td><td class="num mh">${p2(x.cumRate)}</td></tr>`).join('');
    const totRow = `<tr class="tot"><td class="sch">전체 25개교</td><td class="num mh">${fmt(sumOf('quota'))}</td><td class="num">${fmt(tot.applicants)}</td><td class="num">${fmt(tot.passed)}</td><td class="num rate">${p2(tot.rate)}</td><td class="num mh">${fmt(tot.passedCum)}</td><td class="num mh">${p2(tot.cumRate)}</td></tr>`;
    const top = byRate[0], low = byRate[byRate.length - 1];
    $('#siRoundView', root).innerHTML = `
      <div class="si-sum">
        <div><small>제${e.round}회(${e.year}) 응시자</small><b>${fmt(tot.applicants)}<em>명</em></b></div>
        <div><small>합격자</small><b>${fmt(tot.passed)}<em>명</em></b></div>
        <div><small>전체 합격률</small><b>${p2(tot.rate)}<em>%</em></b></div>
        <div><small>가장 높은 학교</small><b>${esc(short(top.school))} <em>${p2(top.rate)}%</em></b></div>
        <div><small>가장 낮은 학교</small><b>${esc(short(low.school))} <em>${p2(low.rate)}%</em></b></div>
      </div>
      <div class="card"><div class="scroll"><table class="grid" id="siTable"><thead><tr>${th}</tr></thead><tbody>${body}${totRow}</tbody></table></div></div>
      <p class="hint">머리글을 누르면 정렬한다. 좁은 화면에서는 입학정원·누적 칸을 숨긴다. 학교 이름을 누르면 그 학교의 회차별 추이로 간다. 순위는 합격률 기준이다.</p>
      <div class="card pad" style="margin-top:12px"><h3>제${e.round}회 25개교 합격률 비교 <span class="h3s">점선 = 전체 합격률 ${p2(tot.rate)}%</span></h3><div class="cv si-tall"><canvas id="siRoundChart"></canvas></div></div>`;
    drawRoundChart(byRate, tot.rate);
  }

  // 전체 합격률 점선(세로)
  const avgLine = (val, horizontal) => ({
    id: 'siAvg',
    afterDatasetsDraw(c) {
      const { ctx, chartArea: a, scales } = c; if (!a || val == null) return;
      ctx.save(); ctx.strokeStyle = css('--na') || '#c2572b'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (horizontal) { const x = scales.x.getPixelForValue(val); ctx.moveTo(x, a.top); ctx.lineTo(x, a.bottom); }
      else { const y = scales.y.getPixelForValue(val); ctx.moveTo(a.left, y); ctx.lineTo(a.right, y); }
      ctx.stroke(); ctx.restore();
    }
  });

  function drawRoundChart(byRate, avg) {
    if (typeof Chart === 'undefined') return;
    if (charts.round) charts.round.destroy();
    const ink = css('--ink-dim'), grid = css('--border'), acc = css('--accent');
    charts.round = new Chart($('#siRoundChart', root), {
      type: 'bar',
      data: { labels: byRate.map(x => short(x.school)), datasets: [{ label: '합격률(%)', data: byRate.map(x => x.rate), backgroundColor: acc, borderRadius: 4, barPercentage: .78, categoryPercentage: .9 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: t => { const x = byRate[t.dataIndex]; return ` ${p2(x.rate)}% (응시 ${fmt(x.applicants)} · 합격 ${fmt(x.passed)})`; } } } },
        scales: {
          x: { min: 0, max: 100, ticks: { color: ink, callback: v => v + '%' }, grid: { color: grid } },
          y: { ticks: { color: ink, autoSkip: false, font: { size: 13 } }, grid: { display: false } }
        },
        onClick: (ev, els) => { if (!els.length) return; st.school = byRate[els[0].index].school; st.view = 'school'; render(); track('schoolinfo_select', { view: 'bar_school', school: st.school, from: 'chart' }); }
      },
      plugins: [avgLine(avg, true)]
    });
  }

  // ---------- 학교별 추이 ----------
  function renderSchool() {
    const s = st.school;
    const list = exams().slice().reverse().map(e => {
      const x = rowOf(e, s); const all = pct(e.total.passed, e.total.applicants);
      return { round: e.round, year: e.year, ...x, rate: pct(x.passed, x.applicants), cumRate: pct(x.passedCum, x.graduatesCum), all,
        rank: e.rows.map(y => pct(y.passed, y.applicants)).filter(v => v > pct(x.passed, x.applicants)).length + 1 };
    });
    const last = list[list.length - 1];
    const avg = Math.round(list.reduce((a, x) => a + x.rate, 0) / list.length * 100) / 100;
    const body = list.slice().reverse().map(x => `<tr><td class="sch">제${x.round}회 <small style="color:var(--ink-dim);font-weight:500">(${x.year})</small></td>
        <td class="num">${fmt(x.applicants)}</td><td class="num">${fmt(x.passed)}</td><td class="num rate">${p2(x.rate)}</td>
        <td class="num">${x.rank} / 25</td><td class="num">${p2(x.all)}</td><td class="num mh">${fmt(x.passedCum)}</td><td class="num mh">${p2(x.cumRate)}</td></tr>`).join('');
    $('#siSchoolView', root).innerHTML = `
      <div class="si-sum">
        <div><small>입학정원</small><b>${fmt(D.bar.quota[s])}<em>명</em></b></div>
        <div><small>제${last.round}회 합격률</small><b>${p2(last.rate)}<em>%</em></b></div>
        <div><small>제${last.round}회 순위</small><b>${last.rank}<em>/ 25</em></b></div>
        <div><small>제${list[0].round}~${last.round}회 평균</small><b>${p2(avg)}<em>%</em></b></div>
        <div><small>누적 합격률(제${last.round}회까지)</small><b>${p2(last.cumRate)}<em>%</em></b></div>
      </div>
      <div class="card pad"><h3>${esc(s)} 회차별 합격률 <span class="h3s">전체 25개교와 비교</span></h3><div class="cv"><canvas id="siSchoolChart"></canvas></div></div>
      <div class="card si-hist" style="margin-top:12px"><div class="scroll"><table class="grid"><thead><tr><th>회차</th><th>응시자</th><th>합격자</th><th>합격률(%)<small>계산값</small></th><th>합격률 순위</th><th>전체 합격률(%)</th><th class="mh">누적 합격자<small>1기~</small></th><th class="mh">누적 합격률(%)<small>석사학위 취득자 대비</small></th></tr></thead><tbody>${body}</tbody></table></div></div>
      <p class="hint">평균은 회차별 합격률을 단순 평균한 값이다. 누적 합격률은 1기부터 그 회차까지의 누적 합격자를 누적 석사학위 취득자로 나눈 값이다.</p>`;
    drawSchoolChart(list);
  }
  function drawSchoolChart(list) {
    if (typeof Chart === 'undefined') return;
    if (charts.school) charts.school.destroy();
    const ink = css('--ink-dim'), grid = css('--border');
    const lo = Math.max(0, Math.floor((Math.min(...list.map(x => Math.min(x.rate, x.all))) - 10) / 10) * 10);
    const hi = Math.min(100, Math.ceil((Math.max(...list.map(x => Math.max(x.rate, x.all))) + 8) / 10) * 10);
    charts.school = new Chart($('#siSchoolChart', root), {
      type: 'line',
      data: {
        labels: list.map(x => `제${x.round}회(${x.year})`),
        datasets: [
          { label: short(st.school), data: list.map(x => x.rate), borderColor: css('--accent'), backgroundColor: css('--accent'), borderWidth: 3, pointRadius: 4, tension: .2 },
          { label: '전체 25개교', data: list.map(x => x.all), borderColor: css('--ink-dim'), backgroundColor: css('--ink-dim'), borderDash: [6, 4], borderWidth: 2, pointRadius: 3, tension: .2 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { position: 'bottom', labels: { color: ink, boxWidth: 14 } }, tooltip: { callbacks: { label: t => ` ${t.dataset.label} ${p2(t.parsed.y)}%` } } },
        scales: { x: { ticks: { color: ink }, grid: { display: false } }, y: { min: lo, max: hi, ticks: { color: ink, callback: v => v + '%' }, grid: { color: grid } } }
      }
    });
  }

  // ---------- 출처 ----------
  function renderSrc() {
    const links = exams().map(e => `<a href="${esc(e.source)}" target="_blank" rel="noopener">제${e.round}회(${e.year})</a>`).join(' · ');
    $('#siSrc', root).innerHTML = `자료: ${esc(D.bar.sourceName)} — ${links}. ${esc(D.bar.note)} 정리: 박도현 변호사, 최종 확인 ${esc(D.updated)}.`;
  }

  // ---------- 정원·등록금·장학금 ----------
  // 등록금: 대학알리미 「8-차. 등록금 현황」(학기당 금액, 공시연도 = 학년도). 장학금: 「12-다-1. 장학금 수혜 현황」(공시 전년도 실적, 1·2학기).
  const won = v => v == null ? '–' : Math.round(v).toLocaleString('ko-KR');
  const man = v => v == null ? '–' : (Math.round(v / 1000) / 10).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });   // 만 원, 소수 첫째 자리
  const typeOf = t => t === '사립' ? '사립' : '국공립';
  function sortRows(rows, key, dir) {
    return rows.sort((a, b) => {
      if (key === 'school' || key === 'type') return dir * String(a[key]).localeCompare(String(b[key]), 'ko') || a.school.localeCompare(b.school, 'ko');
      const x = a[key], y = b[key];
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
      return dir * (x - y);
    });
  }
  // 실질 부담률 표: 지정한 칸에 ▲(낮은 순)·▼(높은 순)를 늘 두고, 지금 정렬만 진하게 표시한다
  function tHeadArrows(cols, key, dir, arrowKeys) {
    return cols.map(([k, label, mh]) => {
      if (!arrowKeys.includes(k)) return `<th class="s${key === k ? ' on' : ''}${mh ? ' mh' : ''}" data-k="${k}" data-arrow="${dir > 0 ? '▲' : '▼'}">${label}</th>`;
      const i = label.indexOf('<small>'), main = i < 0 ? label : label.slice(0, i), sub = i < 0 ? '' : label.slice(i);
      const b = (d, t, tip) => `<b data-k="${k}" data-d="${d}" class="${key === k && dir === d ? 'on' : ''}" title="${tip}" role="button" aria-label="${tip}">${t}</b>`;
      return `<th class="s ar${key === k ? ' cur' : ''}${mh ? ' mh' : ''}" data-k="${k}">${main}<span class="si-ar">${b(1, '▲', '낮은 순')}${b(-1, '▼', '높은 순')}</span>${sub}</th>`;
    }).join('');
  }
  function tHead(cols, key, dir) {
    return cols.map(([k, label, mh]) => `<th class="s${key === k ? ' on' : ''}${mh ? ' mh' : ''}" data-k="${k}" data-arrow="${dir > 0 ? '▲' : '▼'}">${label}</th>`).join('');
  }
  function feeRows(y) {
    const T = D.tuition, cur = T.fees.find(x => x.year === y), prev = T.fees.find(x => x.year === y - 1);
    return cur.rows.map(r => {
      const p = prev && prev.rows.find(x => x.school === r.school);
      return { ...r, typeL: typeOf(r.type), quota: D.bar.quota[r.school], annual: r.tuition * 2,
        change: p && p.tuition ? Math.round((r.tuition - p.tuition) / p.tuition * 1000) / 10 : null };
    });
  }

  function renderTuition() {
    const T = D.tuition, box = $('#siTuitionSec', root);
    if (!T) { box.innerHTML = '<div class="card si-wait">정원·등록금·장학금 자료를 공식 공시에서 모으는 중이다. 곧 열린다.</div>'; return; }
    const years = st.tv === 'fee' ? T.fees.map(x => [x.year, `${x.year}학년도`]) : st.tv === 'burden' ? burdenYears().map(y => [y, `${y}년`]) : T.scholarships.map(x => [x.year, `${x.year}년 실적`]);
    const sel = st.tv === 'fee' ? st.fy : st.tv === 'burden' ? st.by : st.sy;
    box.innerHTML = `
      <p class="si-lead">대학알리미에 공시된 법학전문대학원 ${st.tv === 'fee' ? '입학정원과 등록금' : st.tv === 'burden' ? '등록금과 장학금으로 계산한 실질 부담' : '장학금'}이다. ${st.tv === 'burden' ? '같은 해의 연간 수업료에서 재학생 1인당 장학금을 빼서 학생이 평균적으로 실제 내는 몫을 계산했다.' : '법학전문석사 과정 값만 원자료 그대로 싣고, 연간 금액·비율은 사이트가 계산했다.'}</p>
      <div class="ctl">
        <div class="ctl-year"><span class="ctl-k">${st.tv === 'fee' ? '학년도' : '연도'}</span><div class="seg yseg" id="siTYear">${years.map(([y, l]) => `<button data-y="${y}" class="${y === sel ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      </div>
      <div id="siTBody"></div>
      <p class="si-src">자료: <a href="${esc(T.source)}" target="_blank" rel="noopener">${esc(T.sourceName)}</a>. ${esc(T.note)} 입학정원은 법무부 변호사시험 통계의 학교별 입학정원이다. 정리: 박도현 변호사, 최종 확인 ${esc(D.updated)}.</p>`;
    if (st.tv === 'fee') renderFee(); else if (st.tv === 'burden') renderBurden(); else renderSch();
  }

  function renderFee() {
    const y = st.fy, rows = feeRows(y), [key, dir] = st.tsort.fee;
    const avg = a => a.length ? a.reduce((s, x) => s + x.tuition, 0) / a.length : null;
    const pri = rows.filter(x => x.typeL === '사립'), pub = rows.filter(x => x.typeL !== '사립');
    const byT = rows.slice().sort((a, b) => b.tuition - a.tuition);
    const hasPrev = rows.some(x => x.change != null);
    const cols = [['school', '학교'], ['type', '설립', 1], ['quota', '입학정원', 1], ['admission', '입학금(원)<small>입학할 때 한 번</small>', 1], ['tuition', '학기당 수업료(원)<small>원자료</small>'], ['annual', '연간 수업료(만 원)<small>학기당 × 2, 계산값</small>']];
    if (hasPrev) cols.push(['change', `전년 대비(%)<small>${y - 1}학년도 학기당 수업료와 비교</small>`, 1]);
    const max = byT[0].tuition;
    const body = sortRows(rows.slice(), key, dir).map(x => `<tr>
        <td class="sch">${esc(x.school)}</td><td class="num mh">${esc(x.type)}</td><td class="num mh">${fmt(x.quota)}</td><td class="num mh">${won(x.admission)}</td>
        <td class="num rate">${won(x.tuition)}<span class="si-meter"><i style="width:${(x.tuition / max * 100).toFixed(1)}%"></i></span></td>
        <td class="num">${man(x.annual)}</td>${hasPrev ? `<td class="num mh">${x.change == null ? '–' : (x.change > 0 ? '+' : '') + x.change.toFixed(1)}</td>` : ''}</tr>`).join('');
    const aAll = avg(rows), aPri = avg(pri), aPub = avg(pub);
    $('#siTBody', root).innerHTML = `
      <div class="si-sum">
        <div><small>${y}학년도 25개교 평균(연간)</small><b>${man(aAll * 2)}<em>만 원</em></b></div>
        <div><small>사립 ${pri.length}개교 평균(연간)</small><b>${man(aPri * 2)}<em>만 원</em></b></div>
        <div><small>국공립 ${pub.length}개교 평균(연간)</small><b>${man(aPub * 2)}<em>만 원</em></b></div>
        <div><small>가장 높은 학교(연간)</small><b>${esc(short(byT[0].school))} <em>${man(byT[0].annual)}만 원</em></b></div>
        <div><small>가장 낮은 학교(연간)</small><b>${esc(short(byT[byT.length - 1].school))} <em>${man(byT[byT.length - 1].annual)}만 원</em></b></div>
      </div>
      <div class="card"><div class="scroll"><table class="grid" id="siTTable"><thead><tr>${tHead(cols, key, dir)}</tr></thead><tbody>${body}</tbody></table></div></div>
      <p class="hint">머리글을 누르면 정렬한다. 평균은 학교별 값을 단순 평균했다(학생 수 가중 아님). 좁은 화면에서는 설립·입학정원·입학금·전년 대비 칸을 숨긴다.</p>
      <div class="card pad" style="margin-top:12px"><h3>${y}학년도 학교별 연간 수업료 <span class="h3s">사립·국공립 색 구분, 단위 만 원</span></h3><div class="cv si-tall"><canvas id="siTChart"></canvas></div></div>`;
    hbar(byT.map(x => short(x.school)), byT.map(x => x.annual / 10000), byT.map(x => x.typeL === '사립' ? css('--na') : css('--ga')),
      i => ` ${byT[i].typeL} · 연간 ${man(byT[i].annual)}만 원(학기당 ${won(byT[i].tuition)}원)`, v => v + '만', [['사립', css('--na')], ['국공립', css('--ga')]]);
  }

  function schRows(y) {
    const T = D.tuition, cur = T.scholarships.find(x => x.year === y), fee = T.fees.find(x => x.year === y);
    return cur.rows.map(r => {
      const a = r.s1, b = r.s2, f = fee && fee.rows.find(x => x.school === r.school);
      const annual = Math.round(a.perStudent + b.perStudent);
      return { school: r.school, students: Math.round((a.students + b.students) / 2), total: a.total + b.total,
        ext: a.extTotal + b.extTotal, nat: a.national + b.national, int: a.intTotal + b.intTotal, low: a.lowIncome + b.lowIncome,
        annual, ratio: f ? Math.round(annual / (f.tuition * 2) * 1000) / 10 : null, type: f ? typeOf(f.type) : '' };
    });
  }
  function renderSch() {
    const y = st.sy, rows = schRows(y), [key, dir] = st.tsort.sch;
    const byA = rows.slice().sort((a, b) => b.annual - a.annual);
    const hasRatio = rows.some(x => x.ratio != null);
    const sum = k => rows.reduce((s, x) => s + x[k], 0);
    const cols = [['school', '학교'], ['students', '재학생(명)<small>1·2학기 평균</small>', 1], ['total', '장학금 총액(만 원)<small>1·2학기 합</small>'], ['ext', '교외(만 원)<small>국가·지자체·사설</small>', 1], ['int', '교내(만 원)', 1], ['low', '교내 저소득층(만 원)', 1], ['annual', '1인당 연간 장학금(만 원)<small>학기별 1인당 값의 합</small>']];
    if (hasRatio) cols.push(['ratio', `연간 수업료 대비(%)<small>${y}학년도 수업료 기준, 계산값</small>`]);
    const max = byA[0].annual;
    const body = sortRows(rows.slice(), key, dir).map(x => `<tr>
        <td class="sch">${esc(x.school)}</td><td class="num mh">${fmt(x.students)}</td><td class="num">${man(x.total)}</td>
        <td class="num mh">${man(x.ext)}</td><td class="num mh">${man(x.int)}</td><td class="num mh">${man(x.low)}</td>
        <td class="num rate">${man(x.annual)}<span class="si-meter"><i style="width:${(x.annual / max * 100).toFixed(1)}%"></i></span></td>
        ${hasRatio ? `<td class="num">${x.ratio == null ? '–' : x.ratio.toFixed(1)}</td>` : ''}</tr>`).join('');
    const avgA = rows.reduce((s, x) => s + x.annual, 0) / rows.length;
    $('#siTBody', root).innerHTML = `
      <div class="si-sum">
        <div><small>${y}년 25개교 장학금 총액</small><b>${(Math.round(sum('total') / 1e7) / 10).toLocaleString('ko-KR')}<em>억 원</em></b></div>
        <div><small>1인당 연간 장학금 평균</small><b>${man(avgA)}<em>만 원</em></b></div>
        <div><small>교외 장학금 비중</small><b>${(sum('ext') / sum('total') * 100).toFixed(1)}<em>%</em></b></div>
        <div><small>가장 많은 학교(1인당)</small><b>${esc(short(byA[0].school))} <em>${man(byA[0].annual)}만 원</em></b></div>
        <div><small>가장 적은 학교(1인당)</small><b>${esc(short(byA[byA.length - 1].school))} <em>${man(byA[byA.length - 1].annual)}만 원</em></b></div>
      </div>
      <div class="card"><div class="scroll"><table class="grid" id="siTTable"><thead><tr>${tHead(cols, key, dir)}</tr></thead><tbody>${body}</tbody></table></div></div>
      <p class="hint">${y}년 한 해 실적이다(${y + 1}년 공시). 1인당 연간 장학금은 학기마다 장학금 총액을 재학생 수로 나눈 원자료 값을 1·2학기 더한 것이다. 평균은 학교별 값을 단순 평균했다. 좁은 화면에서는 재학생·교외·교내 칸을 숨긴다.</p>
      <div class="card pad" style="margin-top:12px"><h3>${y}년 학교별 1인당 연간 장학금 <span class="h3s">단위 만 원</span></h3><div class="cv si-tall"><canvas id="siTChart"></canvas></div></div>`;
    hbar(byA.map(x => short(x.school)), byA.map(x => x.annual / 10000), byA.map(x => x.type === '사립' ? css('--na') : x.type ? css('--ga') : css('--accent')),
      i => ` 1인당 연간 ${man(byA[i].annual)}만 원${byA[i].ratio != null ? ` · 수업료의 ${byA[i].ratio.toFixed(1)}%` : ''}`, v => v + '만', byA.some(x => x.type) ? [['사립', css('--na')], ['국공립', css('--ga')]] : null);
  }

  // ---------- 실질 부담률 ----------
  // 같은 해의 연간 수업료(학기당 × 2)에서 1인당 연간 장학금을 뺀 값. 등록금·장학금 자료가 모두 있는 해만 계산한다.
  const burdenYears = () => D.tuition.scholarships.map(x => x.year).filter(y => D.tuition.fees.some(f => f.year === y)).sort((a, b) => b - a);
  function burdenRows(y) {
    const fee = D.tuition.fees.find(x => x.year === y);
    return schRows(y).map(s => {
      const f = fee.rows.find(x => x.school === s.school), annualFee = f.tuition * 2, net = annualFee - s.annual;
      return { school: s.school, type: f.type, typeL: typeOf(f.type), annualFee, sch: s.annual, net, rate: Math.round(net / annualFee * 1000) / 10,
        three: f.admission + net * 3 };
    });
  }
  function renderBurden() {
    const y = st.by, rows = burdenRows(y), [key, dir] = st.tsort.burden;
    const byNet = rows.slice().sort((a, b) => b.net - a.net), byRate = rows.slice().sort((a, b) => a.rate - b.rate);
    const avg = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
    const pri = rows.filter(x => x.typeL === '사립'), pub = rows.filter(x => x.typeL !== '사립');
    const cols = [['school', '학교'], ['type', '설립', 1], ['annualFee', '연간 수업료(만 원)<small>학기당 × 2</small>', 1], ['sch', '1인당 연간 장학금(만 원)', 1], ['net', '실질 부담액(만 원)<small>수업료 − 장학금</small>'], ['rate', '실질 부담률(%)<small>실질 부담액 ÷ 수업료</small>'], ['three', '3년 환산(만 원)<small>입학금 + 실질 부담액 × 3</small>', 1]];
    const sk = k => key === k ? ' sk' : '';   // 정렬한 열의 값을 굵게(기본: 실질 부담액)
    const body = sortRows(rows.slice(), key, dir).map(x => `<tr>
        <td class="sch">${esc(x.school)}</td><td class="num mh${sk('type')}">${esc(x.type)}</td><td class="num mh${sk('annualFee')}">${man(x.annualFee)}</td><td class="num mh${sk('sch')}">${man(x.sch)}</td>
        <td class="num${sk('net')}">${man(x.net)}</td><td class="num${sk('rate')}">${x.rate.toFixed(1)}<span class="si-meter"><i style="width:${Math.max(0, Math.min(100, x.rate)).toFixed(1)}%"></i></span></td>
        <td class="num mh${sk('three')}">${man(x.three)}</td></tr>`).join('');
    $('#siTBody', root).innerHTML = `
      <div class="si-sum">
        <div><small>25개교 평균 실질 부담률</small><b>${avg(rows, 'rate').toFixed(1)}<em>%</em></b></div>
        <div><small>평균 실질 부담액(연간)</small><b>${man(avg(rows, 'net'))}<em>만 원</em></b></div>
        <div><small>사립 ${pri.length}개교 / 국공립 ${pub.length}개교 평균</small><b>${man(avg(pri, 'net'))}<em>/ ${man(avg(pub, 'net'))}만 원</em></b></div>
        ${key === 'rate'   // 부담률로 정렬하면 부담률, 그 밖에는 실질 부담액 기준(사용자 지시)
          ? `<div><small>부담률이 가장 낮은 학교</small><b>${esc(short(byRate[0].school))} <em>${byRate[0].rate.toFixed(1)}%</em></b></div>
        <div><small>부담률이 가장 높은 학교</small><b>${esc(short(byRate[byRate.length - 1].school))} <em>${byRate[byRate.length - 1].rate.toFixed(1)}%</em></b></div>`
          : `<div><small>실질 부담액이 가장 적은 학교</small><b>${esc(short(byNet[byNet.length - 1].school))} <em>${man(byNet[byNet.length - 1].net)}만 원</em></b></div>
        <div><small>실질 부담액이 가장 많은 학교</small><b>${esc(short(byNet[0].school))} <em>${man(byNet[0].net)}만 원</em></b></div>`}
      </div>
      <div class="card"><div class="scroll"><table class="grid" id="siTTable"><thead><tr>${tHeadArrows(cols, key, dir, ['annualFee', 'sch', 'net', 'rate'])}</tr></thead><tbody>${body}</tbody></table></div></div>
      <p class="hint">모두 사이트가 계산한 값이다. ${y}학년도 학기당 수업료(${y}년 공시)와 ${y}년 장학금 실적(${y + 1}년 공시)을 맞췄다. 장학금은 재학생 전체의 1인당 평균이라 개인이 실제로 내는 돈은 장학금을 받는지에 따라 크게 다르다. 장학금에는 국가장학금·근로장학금도 들어 있다. 3년 환산은 한 해 값이 3년 동안 같다고 보고 입학금을 더한 단순 계산이다. 좁은 화면에서는 설립·수업료·장학금·3년 환산 칸을 숨긴다.</p>
      <div class="card pad" style="margin-top:12px"><h3>${y}년 학교별 연간 수업료 = 장학금 + 실질 부담 <span class="h3s">실질 부담액이 큰 순서, 단위 만 원</span></h3><div class="cv si-tall"><canvas id="siTChart"></canvas></div></div>`;
    if (typeof Chart === 'undefined') return;
    if (charts.t) charts.t.destroy();
    const ink = css('--ink-dim'), grid = css('--border');
    charts.t = new Chart($('#siTChart', root), {
      type: 'bar',
      data: { labels: byNet.map(x => short(x.school)), datasets: [
        { label: '실질 부담', data: byNet.map(x => x.net / 10000), backgroundColor: byNet.map(x => x.typeL === '사립' ? css('--na') : css('--ga')), borderRadius: 3, stack: 's' },
        { label: '1인당 장학금', data: byNet.map(x => x.sch / 10000), backgroundColor: css('--border'), borderRadius: 3, stack: 's' }
      ] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: ink, boxWidth: 14, generateLabels: () => [['실질 부담(사립)', css('--na')], ['실질 부담(국공립)', css('--ga')], ['1인당 장학금', css('--border')]].map(([t, c]) => ({ text: t, fillStyle: c, strokeStyle: c, fontColor: ink })) }, onClick: () => {} },
          tooltip: { callbacks: { label: t => { const x = byNet[t.dataIndex]; return t.datasetIndex === 0 ? ` 실질 부담 ${man(x.net)}만 원(${x.rate.toFixed(1)}%)` : ` 1인당 장학금 ${man(x.sch)}만 원 · 수업료 ${man(x.annualFee)}만 원`; } } }
        },
        scales: { x: { stacked: true, min: 0, ticks: { color: ink, callback: v => v + '만' }, grid: { color: grid } }, y: { stacked: true, ticks: { color: ink, autoSkip: false, font: { size: 13 } }, grid: { display: false } } }
      }
    });
  }

  // 가로 막대 그래프(학교별)
  function hbar(labels, data, colors, tip, tick, legend) {
    if (typeof Chart === 'undefined') return;
    if (charts.t) charts.t.destroy();
    const ink = css('--ink-dim'), grid = css('--border');
    charts.t = new Chart($('#siTChart', root), {
      type: 'bar',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderRadius: 4, barPercentage: .78, categoryPercentage: .9 }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
        plugins: {
          legend: legend ? { display: true, position: 'bottom', labels: { color: ink, boxWidth: 14, generateLabels: () => legend.map(([t, c]) => ({ text: t, fillStyle: c, strokeStyle: c, fontColor: ink })) }, onClick: () => {} } : { display: false },
          tooltip: { callbacks: { label: t => tip(t.dataIndex) } }
        },
        scales: { x: { min: 0, ticks: { color: ink, callback: tick }, grid: { color: grid } }, y: { ticks: { color: ink, autoSkip: false, font: { size: 13 } }, grid: { display: false } } }
      }
    });
  }

  // ---------- 진입점 ----------
  function open() {
    root = root || $('#schoolinfoRoot');
    if (!root) return;
    if (D) { fromHash(); render(); return; }
    root.innerHTML = '<p class="lazy-msg">불러오는 중…</p>';
    load().then(() => {
      st.round = exams()[0].round;
      st.school = '서울대학교';
      st.view = 'round';
      if (D.tuition) { st.fy = D.tuition.fees[0].year; st.sy = D.tuition.scholarships[0].year; st.by = burdenYears()[0] || 0; }
      frame(); fromHash(); render();
    }).catch(err => { console.error('schoolinfo', err); root.innerHTML = '<p class="lazy-msg">자료를 불러오지 못했다. 잠시 뒤 새로 고침(Ctrl+F5)해 주세요.</p>'; });
  }
  window.SchoolInfo = { open };
})();
