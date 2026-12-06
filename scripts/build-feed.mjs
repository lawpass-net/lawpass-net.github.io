// 검색 노출용 파일을 만든다(GitHub Actions의 카페 공지 갱신 뒤에 실행, 로컬에서도 node scripts/build-feed.mjs).
// 1) rss.xml: 첫 화면 + 정적 페이지 104개(lawpass.net 주소만)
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

// ---- rss.xml: lawpass.net 페이지만 넣는다(네이버 서치어드바이저는 소유 확인한 도메인 주소만 받는다. 카페 주소를 넣으면 형식 오류로 거부된다) ----
// 항목 = 첫 화면 + 정적 페이지(모음 → 학교), 제목·설명은 각 페이지 HTML의 <title>·description을 그대로 쓴다.
const pages = existsSync('data/static-pages.json') ? JSON.parse(readFileSync('data/static-pages.json', 'utf8')) : [];
const unesc = t => String(t).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const meta = p => {
  const f = p === '/' ? 'index.html' : '.' + p + 'index.html';
  const h = existsSync(f) ? readFileSync(f, 'utf8') : '';
  return { title: unesc((h.match(/<title>([^<]*)<\/title>/) || [])[1] || 'Lawpass.net'), desc: unesc((h.match(/<meta name="description" content="([^"]*)">/) || [])[1] || '') };
};
const order = ['/', ...pages.filter(p => p.split('/').length === 3), ...pages.filter(p => p.split('/').length > 3)];   // 첫 화면 → 모음 4 → 학교 100
const items = order.map(p => { const m = meta(p); return { title: m.title, link: 'https://lawpass.net' + encodeURI(p), date: day + 'T09:00:00+09:00', desc: m.desc }; });
const latest = items.reduce((m, x) => (x.date > m ? x.date : m), '');
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Lawpass.net 소식</title>
<link>${SITE}</link>
<atom:link href="${SITE}rss.xml" rel="self" type="application/rss+xml"/>
<description>박도현 변호사의 로스쿨 입시 종합 정보 Lawpass.net — 25개 로스쿨 추합·입결·경쟁률·변호사시험 합격률·등록금</description>
<language>ko</language>
<lastBuildDate>${rfc(latest)}</lastBuildDate>
${items.map(x => `<item>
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
