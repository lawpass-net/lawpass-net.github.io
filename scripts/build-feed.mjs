// 검색 노출용 파일을 만든다(GitHub Actions의 카페 공지 갱신 뒤에 실행, 로컬에서도 node scripts/build-feed.mjs).
// 1) rss.xml: data/cafe-notice.json의 카페 공지 + 사이트 소개 항목
// 2) sitemap.xml: 첫 화면과 정적 페이지 주소, lastmod는 사이트 파일(봇이 만드는 파일 제외)을 마지막으로 고친 커밋 날짜
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const SITE = 'https://lawpass.net/';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rfc = d => new Date(d).toUTCString();

// 사이트 파일을 마지막으로 고친 날짜(봇 커밋 파일은 뺀다). git이 없으면 오늘.
let siteDate;
try {
  siteDate = execSync(`git log -1 --format=%cI -- . ":(exclude)data/cafe-notice.json" ":(exclude)rss.xml" ":(exclude)sitemap.xml"`, { encoding: 'utf8' }).trim();
} catch { /* 무시 */ }
if (!siteDate) siteDate = new Date().toISOString();
const day = siteDate.slice(0, 10);

// ---- rss.xml ----
const cafe = existsSync('data/cafe-notice.json') ? JSON.parse(readFileSync('data/cafe-notice.json', 'utf8')) : { boards: [] };
const seen = new Set(), items = [];
for (const b of cafe.boards || []) for (const it of b.items || []) {
  if (seen.has(it.url)) continue; seen.add(it.url);
  items.push({ title: `[${b.name}] ${it.title}`, link: it.url, date: (it.date || day) + 'T09:00:00+09:00', desc: `다음 카페 로스쿨 입시 정보(박도현 변호사) ${b.name} 게시글` });
}
items.sort((a, b) => b.date.localeCompare(a.date));
items.push({ title: 'Lawpass.net · 박도현 변호사의 로스쿨 입시 종합 정보', link: SITE, date: day + 'T09:00:00+09:00',   // 날짜만 쓴다(커밋마다 rss가 바뀌지 않게)
  desc: '25개 로스쿨 추가합격 현황, 입시 결과 분석, 원서 경쟁률, 변호사시험 합격률·등록금·장학금, 전형일정' });
const latest = items.reduce((m, x) => (x.date > m ? x.date : m), '');
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Lawpass.net 소식</title>
<link>${SITE}</link>
<atom:link href="${SITE}rss.xml" rel="self" type="application/rss+xml"/>
<description>박도현 변호사의 로스쿨 입시 종합 정보 Lawpass.net과 다음 카페 공지</description>
<language>ko</language>
<lastBuildDate>${rfc(latest)}</lastBuildDate>
${items.slice(0, 30).map(x => `<item>
<title>${esc(x.title)}</title>
<link>${esc(x.link)}</link>
<guid isPermaLink="true">${esc(x.link)}</guid>
<pubDate>${rfc(x.date)}</pubDate>
<description>${esc(x.desc)}</description>
</item>`).join('\n')}
</channel>
</rss>
`;
writeFileSync('rss.xml', rss);

// ---- sitemap.xml: 첫 화면 + 정적 페이지(data/static-pages.json, scripts/build-static.mjs가 만든다) ----
const pages = existsSync('data/static-pages.json') ? JSON.parse(readFileSync('data/static-pages.json', 'utf8')) : [];
const locs = ['/', ...pages];
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${locs.map(p => `  <url>
    <loc>${esc('https://lawpass.net' + encodeURI(p))}</loc>
    <lastmod>${day}</lastmod>
  </url>`).join('\n')}
</urlset>
`);
console.log('rss.xml', items.length, '건 · sitemap', locs.length, '개 · lastmod', day);
