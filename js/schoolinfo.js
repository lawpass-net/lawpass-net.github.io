// 학교정보 탭 — data/schoolinfo.json을 #schoolinfoRoot에 그린다(학교정보 세션 담당 파일).
// app.js가 탭을 처음 열 때 이 파일을 불러오고, 탭 전환·하위 주소 변경 때마다 SchoolInfo.open()을 부른다.
// 주소: #schoolinfo/bar/{회차}          변시 합격률 — 회차별 학교 표·그래프
//       #schoolinfo/bar/school/{학교}   변시 합격률 — 학교별 추이
//       #schoolinfo/tuition             정원·등록금·장학금(자료가 들어오면 열린다)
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
  const st = { sec: 'bar', round: 0, school: '', sort: 'rate', dir: -1 };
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
#schoolinfoRoot .grid thead th.on{color:var(--accent)}
#schoolinfoRoot .grid thead th.on::after{content:attr(data-arrow);margin-left:3px}
#schoolinfoRoot .grid td.rate{font-weight:800}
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
    if (!loading) loading = fetch('data/schoolinfo.json?v=' + encodeURIComponent((window.SITE_CONFIG || {}).bannerVersion || ''))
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
    const p = (location.hash || '').slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    st.sec = p[1] === 'tuition' ? 'tuition' : 'bar';
    if (st.sec !== 'bar') return;
    if (p[2] === 'school') { st.view = 'school'; if (schools().includes(p[3])) st.school = p[3]; }
    else { st.view = 'round'; if (exam(+p[2])) st.round = +p[2]; }
  }
  function toHash() {
    const h = st.sec === 'tuition' ? '#schoolinfo/tuition'
      : st.view === 'school' ? '#schoolinfo/bar/school/' + encodeURIComponent(st.school)
      : '#schoolinfo/bar/' + st.round;
    if (location.hash !== h) history.replaceState(null, '', h);
  }

  // ---------- 뼈대 ----------
  function frame() {
    if (!$('#si-style')) { const s = document.createElement('style'); s.id = 'si-style'; s.textContent = STYLE; document.head.appendChild(s); }
    root.innerHTML = `
      <div class="si-bar"><div class="seg" id="siSec">
        <button data-s="bar">변호사시험 합격률</button><button data-s="tuition">정원·등록금·장학금</button>
      </div></div>
      <div id="siBarSec">
        <p class="si-lead">법무부가 해마다 공개하는 법학전문대학원별 변호사시험 응시자·합격자 수다. 합격률은 합격자를 응시자로 나눈 값이고, 법무부 원자료로 사이트가 계산했다.</p>
        <div class="si-bar">
          <div class="seg yseg" id="siRound">${exams().map(e => `<button data-r="${e.round}">제${e.round}회<small>(${e.year})</small></button>`).join('')}</div>
          <div class="seg" id="siView"><button data-v="round">회차별 비교</button><button data-v="school">학교별 추이</button></div>
          <select class="select" id="siSchool" aria-label="학교 선택">${schools().map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>
        </div>
        <div id="siRoundView"></div>
        <div id="siSchoolView"></div>
        <p class="si-src" id="siSrc"></p>
      </div>
      <div id="siTuitionSec"></div>`;
    $('#siSec', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.sec = b.dataset.s; render(); track('schoolinfo_select', { view: st.sec }); });
    $('#siRound', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.round = +b.dataset.r; st.view = 'round'; render(); track('schoolinfo_select', { view: 'bar_round', year: exam(st.round).year }); });
    $('#siView', root).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.view = b.dataset.v; render(); track('schoolinfo_select', { view: 'bar_' + st.view, school: st.view === 'school' ? st.school : undefined }); });
    $('#siSchool', root).addEventListener('change', e => { st.school = e.target.value; render(); track('schoolinfo_select', { view: 'bar_school', school: st.school }); });
    root.addEventListener('click', e => {
      const th = e.target.closest('#siTable th.s');
      if (th) { const k = th.dataset.k; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === 'school' ? 1 : -1; } renderRound(); return; }
      const a = e.target.closest('a[data-s]');
      if (a) { e.preventDefault(); st.school = a.dataset.s; st.view = 'school'; render(); track('schoolinfo_select', { view: 'bar_school', school: st.school, from: 'table' }); window.scrollTo({ top: root.offsetTop - 80, behavior: 'smooth' }); }
    });
  }

  function render() {
    root.querySelectorAll('#siSec button').forEach(b => b.classList.toggle('on', b.dataset.s === st.sec));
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
      <div class="card pad" style="margin-top:12px"><h3>제${e.round}회 학교별 합격률 <span class="h3s">점선 = 전체 합격률 ${p2(tot.rate)}%</span></h3><div class="cv si-tall"><canvas id="siRoundChart"></canvas></div></div>`;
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
      <div class="card" style="margin-top:12px"><div class="scroll"><table class="grid"><thead><tr><th>회차</th><th>응시자</th><th>합격자</th><th>합격률(%)<small>계산값</small></th><th>합격률 순위</th><th>전체 합격률(%)</th><th class="mh">누적 합격자<small>1기~</small></th><th class="mh">누적 합격률(%)<small>석사학위 취득자 대비</small></th></tr></thead><tbody>${body}</tbody></table></div></div>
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
  function renderTuition() {
    const T = D.tuition;
    if (!T) { $('#siTuitionSec', root).innerHTML = '<div class="card si-wait">정원·등록금·장학금 자료를 공식 공시에서 모으는 중이다. 곧 열린다.</div>'; return; }
    $('#siTuitionSec', root).innerHTML = '';   // 자료 형식이 정해지면 채운다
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
      frame(); fromHash(); render();
    }).catch(err => { console.error('schoolinfo', err); root.innerHTML = '<p class="lazy-msg">자료를 불러오지 못했다. 잠시 뒤 새로 고침(Ctrl+F5)해 주세요.</p>'; });
  }
  window.SchoolInfo = { open };
})();
