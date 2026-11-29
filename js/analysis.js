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
    if (!loading) loading = fetch('data/analysis.json').then(r => r.json()).then(d => { D = d; init(); });
    return loading;
  }
  const years = () => [...new Set(D.items.map(x => x.year))].concat([2022]).sort((a, b) => b - a);
  const schools = () => [...new Set(D.items.filter(x => x.school !== SUMMARY).map(x => x.school))].sort((a, b) => a.localeCompare(b, 'ko'));
  const item = (y, s) => D.items.find(x => x.year === y && x.school === s);
  const num = v => { const m = String(v == null ? '' : v).replace(/,/g, '').match(/^-?\d+(\.\d+)?$/); return m ? +m[0] : null; };

  // 학교 간 비교·추이에 쓰는 대표 전형: 신입생 전체(통합·일반+특별) → '일반'(특별 제외) → 첫 전형
  function series(it) {
    const out = [];
    (it.sections || []).filter(s => s.key === 'quant').forEach(s => (s.series || []).forEach(x => out.push(x)));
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
    const h = (location.hash || '').split('/');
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
    $('#anBuilt').textContent = D.built ? `자료 정리 ${D.built.replace(/-/g, '.')}` : '';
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
    if (location.hash !== hash) history.replaceState(null, '', hash);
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
  function tableHtml(sec) {
    const head = (sec.head || []).map(r => `<tr>${r.map(v => cellHtml(v, 'th')).join('')}</tr>`).join('');
    // 세로 병합으로 첫 칸이 빠진 줄은 첫 칸 강조를 하지 않는다
    let cover = 0;
    const body = (sec.rows || []).map(r => {
      const firstCovered = cover > 0;
      const rr = String(r[0] || '').match(/\{r(\d+)\}/);
      if (!firstCovered && rr) cover = +rr[1];
      const html = `<tr>${r.map((v, i) => cellHtml(v, 'td', i === 0 && !firstCovered)).join('')}</tr>`;
      if (cover > 0) cover--;
      return html;
    }).join('');
    return `<div class="scroll"><table class="an-t">${head ? `<thead>${head}</thead>` : ''}<tbody>${body}</tbody></table></div>`;
  }
  const linkify = s => esc(s).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`);
  function textHtml(lines) {
    if (!lines || !lines.length) return '';
    return lines.map(l => {
      const h = l.match(/^<\s*(.+?)\s*>$/) || l.match(/^\[(분석)\]$/);
      if (h) return `<h4>${esc(h[1])}</h4>`;
      return `<p>${linkify(l)}</p>`;
    }).join('');
  }
  function sectionHtml(s) {
    if (s.image && !(s.rows && s.rows.length)) return `<div class="card pad an-sec"><h3>${esc(s.title || '참고 그림')}</h3><img class="an-img" src="${esc(s.image)}" alt="${esc(s.title || '')}" loading="lazy"></div>`;
    const notes = (s.notes || []).filter(n => !/^그래프 비교선/.test(n));
    return `<div class="card pad an-sec"><h3>${esc(s.title || '')}</h3>${tableHtml(s)}${notes.length ? `<ul class="an-notes">${notes.map(n => `<li>${linkify(n.replace(/^[-*※]\s*/, ''))}</li>`).join('')}</ul>` : ''}</div>`;
  }

  // ---------- 학교별 ----------
  function renderSchool() {
    const it = item(st.year, st.school);
    let h = '';
    if (st.year === 2022) {
      const u = D.lec2022 && D.lec2022[st.school];
      h = `<div class="card pad an-head"><h2>2022학년도 ${esc(st.school)}</h2><p class="an-empty">2022학년도는 카페 분석 글이 없다. 법률저널의 합격자 분석 기사를 참고해 주세요.</p>${u ? `<div class="an-links"><a class="an-btn" href="${esc(u)}" target="_blank" rel="noopener">법률저널 2022학년도 ${esc(short(st.school))} 합격자 분석 ›</a></div>` : ''}</div>`;
    } else if (!it) {
      h = `<div class="card pad an-head"><h2>${st.year}학년도 ${esc(st.school)}</h2><p class="an-empty">이 학년도 분석 자료가 없다.</p></div>`;
    } else {
      h = `<div class="card pad an-head">
        <h2>${it.year}학년도 ${esc(it.school)}</h2>
        <div class="an-links"><a class="an-btn" href="${esc(it.url)}" target="_blank" rel="noopener">카페 원문 보기 ›</a>${it.gongsi ? `<a class="an-btn ghost" href="${esc(it.gongsi)}" target="_blank" rel="noopener">학교 공시자료 ›</a>` : ''}<span class="an-date">${esc(it.date.replace(/-/g, '.'))} 게시</span></div>
        ${it.chuhap ? `<p class="an-chu"><b>추가합격자</b> ${esc(it.chuhap)}</p>` : ''}
      </div>`;
      const txt = textHtml(it.text);
      if (txt) h += `<div class="card pad an-text"><h3>박도현 변호사의 분석</h3>${txt}</div>`;
      h += `<div class="an-secs">${it.sections.map(sectionHtml).join('')}</div>`;
    }
    $('#anBody').innerHTML = h;
    drawTrend();
  }

  function drawTrend() {
    if (typeof Chart === 'undefined') return;
    const ys = years().filter(y => y !== 2022).sort((a, b) => a - b);
    const pts = ys.map(y => { const it = item(y, st.school); const r = it && rep(it); return r ? { y, r } : { y, r: null }; });
    const val = (p, k) => p.r && p.r.stats[k] ? num(p.r.stats[k].leet) : null;
    $('#anTrendTitle').textContent = `${short(st.school)} 신입생 LEET 추이`;
    const mk = (label, k, color, dash) => ({ label, data: pts.map(p => val(p, k)), borderColor: color, backgroundColor: color, borderDash: dash || [], tension: .2, pointRadius: 4, spanGaps: true });
    const acc = css('--accent'), dim = css('--ink-dim');
    if (charts.trend) charts.trend.destroy();
    charts.trend = new Chart($('#anTrend'), {
      type: 'line',
      data: { labels: ys.map(String), datasets: [mk('평균', '평균', acc), mk('상위 25%', '상위 25%', dim, [5, 4]), mk('상위 75%', '상위 75%', dim, [2, 3])].filter(d => d.data.some(v => v != null)) },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } }, tooltip: { callbacks: { afterTitle: c => { const p = pts[c[0].dataIndex]; return p.r ? `전형: ${p.r.track}` : ''; } } } },
        scales: { x: { grid: { display: false } }, y: { grid: { color: css('--border') } } },
        onClick: (e, els) => { if (els.length) { st.year = ys[els[0].index]; render(); } }
      }
    });
  }

  // ---------- 학교 비교 ----------
  function renderCompare() {
    const y = st.year;
    const rows = D.items.filter(x => x.year === y && x.school !== SUMMARY);
    if (y === 2022 || !rows.length) {
      $('#anCmpWrap').hidden = true;
      $('#anCmpBody').innerHTML = `<p class="an-empty">${y}학년도는 카페 분석 글이 없다. 학교별 분석 화면에서 법률저널 기사 링크를 볼 수 있다.</p>`;
      return;
    }
    $('#anCmpWrap').hidden = false;
    $('#anCmpTitle').textContent = `${y}학년도 학교별 신입생 평균 LEET(대표 전형)`;
    const reps = rows.map(it => ({ it, r: rep(it) })).filter(x => x.r).sort((a, b) => num(b.r.stats['평균'].leet) - num(a.r.stats['평균'].leet));
    $('#anCmp').parentElement.style.height = Math.max(260, reps.length * 24 + 60) + 'px';
    if (charts.cmp) charts.cmp.destroy();
    if (typeof Chart !== 'undefined') charts.cmp = new Chart($('#anCmp'), {
      type: 'bar',
      data: { labels: reps.map(x => short(x.it.school)), datasets: [{ label: '평균 LEET', data: reps.map(x => num(x.r.stats['평균'].leet)), backgroundColor: css('--accent'), borderRadius: 3, tracks: reps.map(x => x.r.track) }] },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `평균 LEET ${c.raw} · ${c.dataset.tracks[c.dataIndex]}` } } },
        scales: { x: { grid: { color: css('--border') }, min: Math.floor(Math.min(...reps.map(x => num(x.r.stats['평균'].leet))) / 5) * 5 - 5 }, y: { grid: { display: false } } },
        onClick: (e, els) => { if (els.length) goSchool(reps[els[0].index].it.school); }
      }
    });
    // 표: 학교·전형별 정량 요약(원문 그대로)
    const g = (s, k, f) => s.stats[k] && s.stats[k][f] ? esc(s.stats[k][f]) : '<span class="empty">·</span>';
    let h = `<div class="card scroll"><table class="grid an-cmp"><thead><tr><th>학교</th><th>전형</th><th>LEET 평균</th><th>LEET 25%</th><th>LEET 50%</th><th>LEET 75%</th><th>학점 평균</th><th>영어 평균</th></tr></thead><tbody>`;
    rows.slice().sort((a, b) => a.school.localeCompare(b.school, 'ko')).forEach(it => {
      const ss = series(it);
      if (!ss.length) { h += `<tr class="split"><td class="sch"><a data-s="${esc(it.school)}">${esc(short(it.school))}</a></td><td colspan="7" class="note">정량 자료 없음(원문 참고)</td></tr>`; return; }
      ss.forEach((s, i) => {
        h += `<tr class="${i === 0 ? 'split' : ''}">${i === 0 ? `<td class="sch" rowspan="${ss.length}"><a data-s="${esc(it.school)}">${esc(short(it.school))}</a></td>` : ''}<td>${esc(s.track)}${s.basis ? `<small class="an-basis">${esc(s.basis)}</small>` : ''}</td>
          <td class="num tot">${g(s, '평균', 'leet')}</td><td class="num">${g(s, '상위 25%', 'leet')}</td><td class="num">${g(s, '상위 50%', 'leet')}</td><td class="num">${g(s, '상위 75%', 'leet')}</td><td class="num">${g(s, '평균', 'gpa')}</td><td class="num">${g(s, '평균', 'eng')}</td></tr>`;
      });
    });
    h += '</tbody></table></div><p class="hint">학점은 학교마다 반영 방식(4.5·4.3 만점, 백분위 등)이 달라 그대로 비교할 수 없다. 학교 이름을 누르면 그 학교 분석으로 이동한다.</p>';
    const sum = D.items.find(x => x.year === y && x.school === SUMMARY);
    if (sum) h += `<h3 class="an-sumh">${esc(sum.title)} <a href="${esc(sum.url)}" target="_blank" rel="noopener">카페 원문 ›</a></h3><div class="an-secs">${sum.sections.map(sectionHtml).join('')}</div>`;
    $('#anCmpBody').innerHTML = h;
  }

  window.Analysis = {
    show() { const first = !D; load().then(() => { if (!first) fromHash(); render(); }).catch(e => { console.error(e); $('#anBody').innerHTML = '<p class="an-empty">자료를 불러오지 못했다. 새로고침해 주세요.</p>'; }); }
  };
})();
