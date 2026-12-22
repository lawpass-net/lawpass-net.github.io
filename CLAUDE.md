# Lawpass.net 관리 — 작업 지침

이 저장소는 **박도현 변호사의 [로스쿨 입시 종합 정보] 사이트 Lawpass.net**이다. 이 문서는 사이트를 처음 만든 세션(2026.11.27~28)의 내용을 넘겨받기 위한 인수인계 문서이며, 앞으로 바뀌는 규칙·교훈은 이 문서에 계속 추가한다.

## 0. 작업 원칙

- 답변은 한국어, 자연스러운 이다/하다체로 쓴다. '세우다'라는 표현은 쓰지 않는다. 설정·메뉴는 한글 메뉴 이름으로 안내한다.
- **데이터 원본은 구글 시트**다. 사이트는 읽기 전용이며, 숫자를 사이트 코드에 직접 적지 않는다.
- 사이트 화면 문구(수험생이 읽는 글)는 기본적으로 '~다' 평서체, 버튼·권유 문구만 '~해 주세요'를 쓴다.
- 수정 후에는 로컬에서 띄워 화면을 확인하고(`python3 -m http.server`, Playwright 스크린샷), main에 커밋·푸시한다. GitHub Pages 반영까지 1~2분, 브라우저 캐시 때문에 사용자에게는 Ctrl+F5 안내가 필요하다.
- 커밋 작성자: `lawpass-net <lawpass-net@users.noreply.github.com>`
- **외부 사이트를 여러 번 검색·열람할 때는 천천히 한다 (2026.11.29 지시).** 요청 사이에 4초 이상 두고, 한 사이트에 한꺼번에 수십 건 넘게 보내지 않는다. 서브 에이전트에 맡길 때도 브리프에 이 규칙을 적는다. 같은 사이트를 여러 에이전트가 동시에 두드리지 않게 나눈다. 웹 검색 결과로 확인할 수 있으면 그쪽을 먼저 쓴다. 교훈: 2026.11.29 법률저널(lec.co.kr)을 짧은 시간에 수백 번 검색해 이 PC의 IP(SK브로드밴드)가 403으로 차단됐다. 휴대폰 핫스팟으로 우회해 확인했다.
- **팀 구성(2026.11.29)**: PM 세션 아래 개발팀(화면 코드·CLAUDE.md)·기획팀·입결분석(data/analysis.json)·배너(원본 이미지)·방문 통계. 같은 파일은 한 팀만 고친다. PM 현황판 `PM_현황.md`와 `_PM/`은 git 제외.
  - 화면 코드(index.html·js/ 전부·css/, js/compet.js·js/schoolinfo.js 포함)는 **개발팀만** 고친다. 학교정보·경쟁률 세션은 자료 수집과 data/schoolinfo.json·data/compet.json·scripts/build-compet.py만 맡는다(사용자 지시 "개발을 왜 직접 하냐").
  - 각 세션은 화면 수정 요청을 개발팀에 직접 보내고, PM에는 보냈다는 사실과 커밋 해시만 알린다(사용자 지시 "굳이 PM을 거쳐야 하나"). PM은 파일 담당 조율, 여러 팀이 걸린 일, 결정 모으기를 맡는다.

## 1. 주소·계정·인프라

| 항목 | 내용 |
|---|---|
| 사이트 | https://lawpass.net (www.lawpass.net → 자동 이동, HTTPS 강제 켜짐) |
| 저장소 | GitHub `lawpass-net/lawpass-net.github.io` (공개, main 브랜치 루트에서 Pages 배포) |
| 카페 이동 주소 | https://cafe.lawpass.net → 다음 카페. 저장소 `lawpass-net/cafe`(index.html 한 장, 즉시 이동 페이지, HTTPS 강제 켜짐) |
| GitHub 계정 | 사용자명 `lawpass-net`(표시 이름 zemisama), 기본 메일 Gmail. Claude GitHub 앱은 **`lawpass-net.github.io` 저장소에만** 설치됨 → `cafe` 저장소는 세션에서 푸시 불가(웹 편집기로 수정) |
| 도메인 업체 | 아이티이지(iteasy.co.kr), 네임서버 ns1/ns2.ksdom.kr, 마이페이지 → 도메인 → 웹DNS 설정 |
| 기타 도메인 | wenee.com → 다음 카페(cafe.daum.net/lsinfo) 유동포워딩(아이티이지 포워딩 서비스). 이전 연결 주소는 m.site.naver.com/1hOCB(추합 현황)였다 |

### lawpass.net DNS(아이티이지 웹DNS) — 건드리지 말 것
- 루트 A ×4: 185.199.108.153 / 109 / 110 / 111 (GitHub Pages)
- www CNAME lawpass-net.github.io, cafe CNAME lawpass-net.github.io
- TXT `_github-pages-challenge-lawpass-net` = bb6db9426782da2f65fbbdb1e4976f (도메인 소유 인증, 지우지 말 것)
- MX ×2 (ASPMX.daum.net 10, ALT.ASPMX.daum.net 20) — 다음 메일, **유지**
- class CNAME lawpass.synology.me — 시놀로지 NAS, **유지**
- ⚠️ 교훈: 아이티이지에서 **포워딩 해제를 하면 루트 A 레코드가 자동으로 삭제된다.** 포워딩·파킹 같은 부가서비스를 바꾼 뒤에는 반드시 웹DNS 레코드를 다시 확인한다.
- ⚠️ 교훈: 아이티이지 포워딩 서버(58.239.27.115)는 하위 주소(cafe.lawpass.net 등)를 처리하지 못한다. 하위 주소 이동은 GitHub Pages 저장소로 만든다.
- 웹DNS 화면은 `https://mypage.iteasy.co.kr/domain/webdns/popup01?idx=197528`(lawpass.net). 페이지 함수 `Add_record()`, `Modify_record(i)`, `Delete_record(i)`가 alert/confirm을 띄우므로 자동화할 때는 alert·confirm을 먼저 덮어쓴다. A 레코드의 호스트명은 '@'가 아니라 빈칸이다.

## 2. 데이터 원본

### 추가합격자 현황 시트
- https://docs.google.com/spreadsheets/d/11J1_WlzSdtp3BQuFiI9oVglM4RNSxuKrApN3nDaWVXs
- 탭: 2026·2025·2024·2023·2022·2021·2020학년도 (gid는 `js/config.js`의 years). 2026 탭은 누구나 편집, 이전 연도는 수정 불가.
- **연도마다 표 위치·열 배치가 다르다**(표 시작 행 6~15행, 총계 열 D 또는 E, 사이 빈 열 유무, 7주차/8주차+이후). `js/parser.js`가 "학교명" 머리글 행을 찾아 열을 자동으로 잡는다.
- 값은 자유 텍스트: `33(특1,지2)`(일반33·특별1·지역2), `77+`(이상), `3?`(추정), `법1 비4`(전북대: 합산 5), `80 내외`, `(특1)`. 원문은 그대로 보여주고 그래프에는 첫 숫자만 쓴다.
- **값의 기준은 언제나 각 학교가 보내온 원자료(정보공개 PDF 등)다(2026.11.29 지시).** 카페 글·엑셀 정리본·제보값과 다르면 학교 원자료를 따른다.
- **빨간 글자 = 박도현 변호사가 정보공개청구로 확인한 값.** CSV에는 색이 안 담기므로 `data/verified.json`에 따로 저장한다(학교명+칸 이름 기준).
- 정보공개청구 범위: 2023학년도부터 전 학교, 건국대·한국외대는 2026학년도부터(건국대 2023~2025는 행정소송 후 2026.6.30 공개받아 반영). 원자료는 `E:\OneDrive_SH\1_Post_LEET\{연도}\입결정보공개`.
- 확인값이 없는 칸(2026.11.28 기준): 2025 경희대(행정심판 인용 재결 2026.2.24, 자료 미수령), 2026 성균관대(비공개, 행정심판 중). 2023 한국외대는 비공개.
- 상단 배너(면접 문제 제보) 링크: https://forms.cloud.microsoft/r/9hYfptwVrL / 시트 B1 "입시결과 제보 바로가기" 링크(2026.12.13 변경, 이전 카페 nafW/79): 입시 결과 제보 폼, 유입 경로 '추가합격자 구글 시트' 미리 선택 — https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=1ICfF-pTR0aMf6pp8AfTI3vaZcR83p9LkI8bSIhFbN9UQUZFSFAwR1FTTEg3M1BKNFZZNlRKM0JaTC4u&r3c93f1f67bb041afbadf4f5fe4904613=%22%EC%B6%94%EA%B0%80%ED%95%A9%EA%B2%A9%EC%9E%90%20%EA%B5%AC%EA%B8%80%20%EC%8B%9C%ED%8A%B8%22

### 모집군 규칙 (`js/config.js` groups, 2027 요강 기준)
- 나군만: 강원·고려·성균관·연세·이화·한양 / 가군만: 건국·경희·서울·시립·중앙·외대 / 나머지 13개교 가·나 분할
- 시트는 한 군만 뽑는 학교도 첫 칸(가군 칸)에 적는다 → 사이트가 실제 군으로 옮겨 표시한다.
- **가·나 분할 학교인데 총계가 한 칸에만 적힌 해 = "가·나 통합"**(회색 배지·회색 막대). 현재 해당: 2024·2025 동아대(2025는 비고 "가나군/일반특별 합계", 사용자 확인 2026.11.29).
- 연도별로 군이 달랐던 학교는 `groupsByYear`에 따로 적는다(현재 없음).
- 미해결: 2022 부산대 — 총계 없음, 주차(이후) 가군 칸에만 1, 비고는 "나군 1명 추가모집". 사용자 확인 대기.

### 전형일정
- `js/schedule-data.js` — 2027학년도 25개교(각 학교 2027 입학요강 원문, 2026.9.13 기준). 원본은 claude.ai 아티팩트 https://claude.ai/artifact/4AvNyB8hsF6HmcUb5sNRWr 였다. 새 학년도에는 이 파일을 교체한다.

### 다음 카페
- **카페 글 링크는 끝에 `?svc=cafeapi`를 붙인다(로그인 없이 열림, 2026.11.29 지시).** config.js 주소, fetch-cafe.mjs가 만드는 공지 주소, analysis.js의 `cafe()`(analysis.json의 url은 원래 주소로 두고 화면에서 붙임).
- https://cafe.daum.net/lsinfo (grpid 1YIpC). 공지사항 게시판 fldid `nafW`, 추합 제보 게시글 nafW/82(2026.11.28 변경, 이전 nafx/82).
- 게시판 목록은 **로그인 없이** `https://cafe.daum.net/_c21_/bbs_list?grpid=1YIpC&fldid=nafW` HTML 안의 `notices.push({...})`(고정 공지), `articles.push({...})`(최근 20건)로 읽힌다. 원문 링크는 `https://cafe.daum.net/lsinfo/nafW/{dataid}`.

### 입결분석(입시 결과 분석) — 2026.11.29 추가
- 원본: 다음 카페 「입시 결과 분석」 게시판 **noLL**(회원 공개, 로그인 없이 본문이 안 보인다 → 내장 브라우저의 로그인 상태로 수집). 2019·2020·2021·2023·2024학년도 × 25개교 + 2023 요약글(nafx 아님, noLL/83). **2022학년도 글은 없다** → 학교별로 법률저널 기사 링크(2024 글의 관련자료)로 대신한다.
- 본문은 `bbs_read?grpid=1YIpC&fldid=noLL&datanum={id}` HTML 안의 `<xmp id="template_xmp">`에 있다. 2019·2020은 표가 HTML, 2021은 작은 PNG 표 5~6장(큰 JPG는 학교 공시 원본), 2023·2024는 PNG 표 2~3장(엑셀 캡처).
- 표 이미지를 사람이 읽듯 옮긴 값이 `data/analysis.json`이다(items: id·year·school·url·gongsi·chuhap·text·sections[key·title·head·rows·notes·series]). 칸 앞 `{c2}`·`{r3}`은 병합 칸 수. 새로 고칠 일이 있으면 카페 원문을 기준으로 이 파일을 직접 고친다.
- 작업 파일(수집 본문 posts.json, 이미지, 추출 명세 SPEC.md, 묶기 스크립트 build.py)은 `C:\Temp\입시결과분석\`. 교차 확인용 원본 엑셀은 `E:\OneDrive_SH\1_Post_LEET\{연도}\입결정보공개\{연도}학년도 로스쿨 입시 결과_*.xlsm`(2019는 `2019신입생선발결과.xlsx`·`2019신입생정량.xlsx`). 2025학년도 엑셀도 있으나 카페 글은 없다.
- 화면: `js/analysis.js`(탭을 처음 열 때 analysis.json을 불러온다). 주소 `#analysis/2024/서울대학교`, `#analysis/compare/2024`. 대표 전형(추이·비교 그래프) = 통합·일반+특별 → 일반 → 첫 전형. 학점은 학교마다 척도가 달라 비교 그래프에 쓰지 않는다. GA4 이벤트 `analysis_select`(year, school, view).

### 경쟁률 — 2026.11.29 추가
- 원본: 법학전문대학원협의회(akls.kr) 보도자료 「○○학년도 법학전문대학원별 원서접수 마감현황」 첨부 엑셀. 원본 폴더는 `E:\OneDrive_SH\1_Post_LEET\{연도}\경쟁률`이다.
- 범위: **2023~2027학년도**(사용자 지시, `scripts/build-compet.py`의 MIN_YEAR=2023). 학교 × 가·나군 × 일반·특별의 모집·지원 인원을 싣는다. 2022 전북대 경쟁률 불일치(5.75 vs 5.35)는 범위 밖이라 다루지 않는다.
- 갱신: 매년 10월 초 협의회 글이 올라오면 엑셀을 원본 폴더에 넣고 `python scripts/build-compet.py`를 다시 돌려 `data/compet.json`을 만든다.

### 학교정보 — 2026.11.29 추가
- 변호사시험 합격률: 법무부 「변호사시험 합격자 통계」(moj.go.kr/bbs/moj/292) 첨부 HWP, 제10~15회(2021~2026) 25개교. 합격률은 합격자 ÷ 응시자로 사이트가 계산한다(계산값으로 표기). 제9회 이전 학교별 자료는 없다. 첨부를 쿠키 없이 받으면 307이 반복되므로 `curl -c/-b` 쿠키와 `--max-redirs 3`을 쓴다.
- 정원·등록금·장학금: 대학알리미 공시데이터 다운로드(academyinfo.go.kr, 학교종류 '대학원' 학과별 자료). 「8-차 등록금 현황」은 2025·2026학년도로, 원자료는 학기당 금액이고 연간은 ×2 계산값이다. 「12-다-1 장학금 수혜 현황」은 2024·2025년 실적이다(공시 연도의 전년도 실적). 법학전문석사 행만 쓴다. 다운로드에는 신청 양식 제출이 필요하다(개인정보 불필요, 제출 전 사용자 승인).

## 3. 파일 구조

```
index.html              탭 6개(추합현황/입결분석/경쟁률/학교정보/전형일정/바로가기), 머리글 로고(SVG 인라인), 배너 자리
css/style.css
js/config.js            ★ 운영 설정: 시트 ID, publishedId, 연도·gid, 모집군, 배너, 제보 버튼, 바로가기 링크
js/parser.js            시트 CSV 해석(브라우저·Node 공용)
js/predict.js           '2027학년도 예측' 계산 모듈(브라우저·Node 공용, 화면 없음)
js/app.js               화면 렌더링, 그래프(Chart.js 4.4.1 CDN), 카페 공지 표시
js/schedule-data.js     전형일정 데이터
js/analysis.js          입결분석 탭(data/analysis.json, img/analysis/)
js/compet.js            경쟁률 탭(data/compet.json) — 경쟁률 세션 담당
js/schoolinfo.js        학교정보 탭(data/schoolinfo.json) — 학교정보 세션 담당
data/YYYY.csv           시트 저장본(실시간 읽기 실패·미설정 시 사용)
data/verified.json      빨간 글자(확인값) 위치
data/cafe-notice.json   카페 공지 목록(자동 생성, 직접 고치지 말 것)
img/                    배너 이미지, og.png(1200×630 공유 미리보기 그림)
scripts/fetch-cafe.mjs  카페 공지 수집(Actions가 실행)
scripts/sync-from-sheet.mjs  시트 → 저장본 CSV·verified.json 재생성
scripts/xlsx-to-sheet-json.py  시트 xlsx(키 없이 내려받음) → sync-from-sheet.mjs가 읽는 시트 JSON(글자색·수식 계산값 포함)
scripts/check-sheet.mjs  시트 JSON 점검(탭 수 = config.years, 탭마다 '학교명' 머리글·학교 20개 이상). 실패하면 저장본을 덮지 않는다
scripts/check-predict.js  예측 계산 점검(node scripts/check-predict.js [--json])
scripts/build-compet.py  협의회 원서접수 마감현황 엑셀 → data/compet.json(원본 폴더 1_Post_LEET\{연도}\경쟁률, MIN_YEAR=2023)
scripts/build-static.mjs  검색 노출용 정적 페이지 104개(chuhap/·result/·rate/·info/·{학교 코드}/ 폴더, 생성 전용이라 직접 고치지 말 것) + 학교 안내 25개 + 404.html + data/static-pages.json(주소 목록)
scripts/build-feed.mjs  rss.xml + sitemap.xml(둘 다 첫 화면 + 정적 페이지 104개 = 105건, lawpass.net 주소만. lastmod = 사이트 파일 마지막 커밋 날짜)
.github/workflows/cafe-notice.yml  1시간마다(매시 17분 UTC) 카페 공지 갱신 → build-feed.mjs, 수동 실행 가능
.github/workflows/sheet-sync.yml  1시간마다(매시 47분 UTC) 시트 xlsx → 점검 → 저장본·verified.json, 바뀌면 check-predict·build-static·build-feed까지 돌려 커밋(API 키·비밀값 없음), 수동 실행 가능
.github/workflows/static-pages.yml  data·index.html·config·생성 스크립트 변경 푸시 때와 매일 04:37(KST) build-static.mjs → build-feed.mjs, 봇이 커밋
chuhap/ result/ rate/ info/ {학교 코드}/  정적 페이지·학교 안내(자동 생성) · 404.html · rss.xml · sitemap.xml(자동 생성)
CNAME                   lawpass.net
robots.txt · naver63769d3457c7065919149d3a4f55ba64.html — 네이버 서치어드바이저 소유 확인용, 지우지 말 것
googlef1cb54abcc3f57bf.html  구글 Search Console 소유 확인, 지우지 말 것
```

- **검색 노출(2026.12.06, SEO 1·2단계)**:
  - 첫 화면 head에 canonical, og(url·type·site_name·locale·image), twitter 카드, JSON-LD(WebSite), RSS alternate를 둔다. 페이지 h1은 머리글 로고(`.brand-h`, display:contents) 하나이고, 탭 제목은 h2다(겉모습은 h1과 같다). 모든 탭 아래에 사이트 소개 상자(`.about`, 탭 내용·25개교 정식 이름)와 noscript 안내를 둔다.
  - **정적 페이지 주소는 영문이다(2026.12.06 사용자 결정 "한글주소 빼고 영문주소로 일원화", 커밋 e631fe2).** 모음 `/chuhap/`·`/result/`·`/rate/`·`/info/`(추합·입결·경쟁률·학교정보), 학교별 `/{코드}/chuhap|result|rate|info/` × 25개교, 모두 104개다. 이 주소가 canonical·sitemap·rss·내부 링크·주소창 경로다. 제목·설명·본문은 한글이다.
  - 학교 코드(사용자 확정, 대학 홈페이지 도메인 앞부분): 강원 kangwon, 건국 konkuk, 경북 knu, 경희 khu, 고려 korea, 동아 donga, 부산 pusan, 서강 sogang, 서울 snu, 시립 uos, 성균관 skku, 아주 ajou, 연세 yonsei, 영남 yu, 원광 wku, 이화 ewha, 인하 inha, 전남 jnu, 전북 jbnu, 제주 jejunu, 중앙 cau, 충남 cnu, 충북 chungbuk, 외대 hufs, 한양 hanyang. **대표 주소라 바꾸지 않는다.**
  - `/{코드}/`는 학교 안내 페이지(noindex, 탭 4개 링크, sitemap·rss 제외)다. 옛 한글 주소(`/추합/경희대/` 등)는 지웠고, 들어오면 404.html(첫 화면·모음 링크)이 뜬다. `?from=short` 같은 유입 표시는 쓰지 않는다.
  - 설정은 `config.staticPages` 한 곳이다: tabs(만든 탭), short(정식 이름 → 약칭, 화면 글자용), english(true = 영문 주소, false면 예전 한글 주소로 만든다), dir(탭 → 영문 폴더), codes(학교 → 코드), shareButton(요약 카드 '공유 링크 복사' 버튼, 꺼 둠·사용자 결정 대기). 주소는 build-static.mjs의 `pth(탭, 학교)`와 app.js의 `staticPath(해시)` 두 곳에서 만든다. 고치면 함께 고친다.
  - 학교별 종합 페이지와 학년도별 페이지는 만들지 않는다(보류).
  - 틀은 index.html 그대로 쓰고, 페이지마다 title·description·canonical·og·BreadcrumbList와 요약 카드(`#staticSum`, 숨기지 않는 정적 HTML)만 바꾼다. 카드에는 연도별 표, 두 문장 요약(=description), 다른 학교 25개 링크, 같은 학교 다른 탭 링크를 넣는다.
  - **카드 위치(2026.12.07, 커밋 da09e2d)**: 위쪽 조작 칸·그래프는 첫 화면과 같게 두고, 카드는 아래쪽 같은 성격 표 자리에 둔다. 추합 학교 페이지는 '연도별 원문' 상자 바로 뒤(카드 표에 주차별(제보)·비고 열)에 둔다. 그 밖의 페이지는 탭 섹션 맨 끝(하단 출처 문구 바로 위)에 둔다. 카드가 보이는 동안 app.js가 `<html class="lp-sum">`을 붙이고, css가 겹치는 화면 표(`#schoolHist`·`#cpHist`·학교정보 `.si-hist`)와 그 이미지 버튼을 숨긴다. 학교정보 카드 표는 화면 표와 같게 순위·누적 합격자·누적 합격률까지 싣는다. 숫자는 data 파일에서만 읽는다. 추합·입결 규칙은 app.js·analysis.js와 같은 식을 복사해 쓰므로, 고치면 함께 고친다.
  - 정적 페이지는 `<html data-static-path data-static-hash>`로 연다. app.js는 화면 상태를 예전과 같은 해시 문자열로 다루되 **주소창에는 해시를 붙이지 않는다**(2026.12.07, 커밋 6e4c6e2). 화면 코드는 해시를 `LPH.hash()`로 읽고, `history.replaceState(null, '', '#…')`·`<a href="#…">`·`LPH.go('#…')`로 바꾸면 app.js가 주소창을 그 화면의 정적 경로로 바꾼다(학교·탭이 바뀌면 pushState). 정적 페이지가 없는 화면(전형일정·바로가기)만 `/#schedule`처럼 해시를 쓴다. 보기 상태(2027 예측·학년도·군)는 주소에 남기지 않는다(새로고침하면 그 페이지 기본 보기). 첫 화면(`/`)을 해시 없이 열면 주소를 바꾸지 않는다. 옛 해시 링크(`/#chuhap/school/…` 등)는 정적 경로로 바꿔 보여 준다. 요약 카드는 경로가 자기 주소일 때만 보인다.
  - 그래서 **자원 주소는 모두 루트 기준**(`/css`·`/js`·`/data`·`/img`)으로 쓴다. 상대 주소를 쓰면 정적 페이지에서 깨진다.
  - 화면 틀(index.html)을 고치면 정적 페이지도 다시 만들어야 한다. 푸시하면 워크플로가 만든다. 로컬에서 바로 만들려면 `node scripts/build-static.mjs && node scripts/build-feed.mjs`를 돌린다.

- **경쟁률·학교정보 탭 연결 규칙(커밋 0dd6332)**: 각 파일이 `window.Compet = { open() }`·`window.SchoolInfo = { open() }`를 정의하고 `#competRoot`·`#schoolinfoRoot`에만 그린다. app.js는 탭을 처음 열 때 `js/compet.js?v={bannerVersion}`을 불러온다(index.html에 스크립트 태그 없음). 탭 전환·하위 주소 변경 때마다 `open()`을 부르고, 하위 주소는 각 파일이 `location.hash`로 해석한다. 파일이 없거나 오류가 나면 '준비 중'을 띄운다. 새 파일이 캐시로 안 보이면 bannerVersion을 올린다.

## 4. 화면 구성(현재 상태)

- **머리글**: 로고 마크(갈색 둥근 사각형 + L + 체크) + "Lawpass.net"(.net 갈색) + 구분선 + "**박도현 변호사**의 / 로스쿨 입시 종합 정보". 모바일은 2줄(이름 줄 / 메뉴 줄).
- **카운트다운**: 모든 탭 맨 위 한 줄에 [카운트다운 | 📢 카페 공지](바로가기 탭 아래쪽 공지는 숨김). `config.countdown.events`(label·note·at(+09:00)·afterText) + `finals: true`면 전형일정의 최종 합격자 발표를 날짜·시각별로 묶어(시각이 없는 학교는 09:00) 이어 붙인다. `add1: true`(2026.12.11 추가)면 같은 방식으로 1차 추가합격 발표(`dates.add1`, 문구는 `s.add1`)를 이어 붙인다. 기간형(`dates.add1b`, 고려대·인하대 1.6~1.8)은 첫날로 세고 기간 글자를 그대로 보이며, `dates.add1`이 없는 학교는 빠진다. 4개교 이상이 같은 시각이면 학교 이름 줄(`.cd-who`)을 따로 둔다. 빠른 순으로 하나씩 보여주고, afterText가 있으면 시각 뒤 그날 자정까지 그 문구를 보여준 뒤 다음으로 넘어간다. 점검은 주소 뒤 `?cdnow=2026-12-10T12:00:00%2B09:00`.
- **배너**: 8종(`config.banners`: key·alt·url; 그림을 덮어쓰면 `config.bannerVersion`을 바꿔 캐시를 무효화). 칸은 둘이다. ① 위 칸(position `top`): PC 맨 위 오른쪽 410px 정사각(왼쪽 타이머·공지 묶음은 그림 높이 410px에 맞춤)(`img/banners/sq-{key}.png`, 1080×1080). ② 본문 중간 칸(position `mid`, `#bnMid` 안 `#bannerBottom`, 2026.12.13 탭 맨 아래 칸을 옮김): PC는 가로(`wide-{key}.png`, 2000×400, 최대 폭 1000px), 휴대폰은 정사각 그림(최대 420px 가운데). mid 자리는 app.js `placeMid`가 화면마다 찾는다. 그 화면의 첫 그래프·표 상자 뒤(나란히 놓인 묶음이면 묶음 뒤, 바로 아래 `.hint` 설명 글 뒤), 추합 학년도별은 표·그래프 상자 바로 위, 전형일정은 달력(표) 뒤, 바로가기는 카드 뒤, 요약 카드(`#staticSum`)는 제외한다. 보기·학년도·탭이 바뀌면 MutationObserver로 따라간다. index.html의 `#bnMid`는 main 끝에 두고 스크립트가 옮긴다.
  - **탭별 묶음(2026.12.13, 무작위 폐지)**: `config.bannerSets`(묶음 이름 → key 목록)와 `config.bannerByTab`(탭 → 묶음 이름, 또는 칸마다 다른 묶음이면 `{ top, bottom }`) 두 값만 정한다. PC는 위 = 묶음 1번, mid = 2번(`{ top, bottom }`이면 칸마다 그 묶음 1번). 휴대폰(820px 이하)은 위 칸과 맨 위 줄을 없애고 mid 하나에 묶음 1번(바로가기는 top 묶음 1번)을 띄운다. 처음 뜨는 배너만 묶음에서 고르고, 좌우 버튼·점·자동 넘김은 묶음 배너 다음에 나머지 배너를 `config.banners` 줄 순서대로 잇는 전체 목록을 돈다(2026.12.13 사용자 지시 '좌우 클릭하면 나오는 배너는 다른 것도 다 보여달라'). 그래서 넘김 순서는 묶음 순서와 `config.banners` 줄 순서 두 가지로 정한다. `config.bannerHidden`(현재 interview·civil)은 넘겨도 나오지 않는다(다시 넣으려면 비운다). 다른 칸에 떠 있는 배너를 고르면 두 칸을 맞바꾼다. 탭을 바꾸거나 PC·휴대폰 폭이 바뀌면 다시 그린다(showTab → `bannerSetTab`). 정적 페이지도 같다. 현재: rookie = mentoring·supporters·casewriting·result(추합현황·학교정보·전형일정), retry = leet·barn·result(입결분석·경쟁률), 바로가기는 위 rookie·mid retry. `config.banners` 줄 순서는 result·mentoring·supporters·casewriting·leet·barn·interview·civil이다. 그래서 rookie 탭은 mentoring → supporters → casewriting → result → leet → barn, retry 탭은 leet → barn → result → mentoring → supporters → casewriting으로 돈다. 시기가 바뀌면 두 값만 바꾼다. 기획 문서는 `_PM/기획/배너측정_상황별배치.md`.
  - **PC 위 칸 자동 넘김**: 7초마다 그 묶음의 다음 배너(mid에 떠 있는 배너는 건너뜀). 마우스·포커스가 있으면 멈추고, 버튼·점을 한 번 누르면 그 페이지에서 끈다. 탭이 숨겨지면 멈추고 prefers-reduced-motion이면 하지 않는다. 자동 넘김은 banner_nav를 보내지 않는다.
  - 링크: result는 유입 경로 'Lawpass.net 사이트'를 미리 채운 MS Forms 주소(2026.12.13), mentoring은 패스온패스 무료 인강 페이지(https://leet.passonpass.com/lecture/subject_view.asp?Code=L02491&sec_time=8, 2026.12.20 변경, 이전 MS Forms 사전 신청), leet·barn·casewriting·supporters는 카페 글. url이 빈 배너는 눌러도 이동하지 않는다. 02(result)·07(barn) 문구는 '불합격자'를 빼고 '재도전자'로 쓴다(2026.11.29). 모바일(820px 이하)은 타이머·맨 위 카페 공지를 빼고 바로가기 탭 공지를 보인다.
- **무단 복사 방지 표시(2026.11.29)**: 표·그래프가 든 상자마다 오른쪽 위에 '박도현 변호사'(css `.card:has(table, canvas)::before`), 입결분석 표는 표 바로 위 오른쪽(`.lp-mark`), 그래프 그림 안 위쪽에는 '박도현 변호사 · Lawpass.net'(app.js의 Chart.js 플러그인 `lpMark`, 위 여백 18px). 입결분석 추이 그래프는 고른 학년도에 그 항목이 P/F·공란이면 숨긴다.
- **출처 표시 강화(2026.12.06, 기획팀 요청·사용자 결정)**: 값은 바꾸지 않고 캡처를 막지도 않는다. 출처를 데이터와 떼기 어려운 자리에 두고, 출처가 박힌 공유 방법을 함께 준다. 모두 app.js에서 전역으로 처리하므로 새 탭·새 그래프에도 자동으로 적용된다.
  - 그래프 가운데: Chart.js 플러그인 `lpWatermark`가 막대·선 뒤에 'Lawpass.net · 박도현 변호사'를 -20° 기울여 그린다. 글자 크기는 그림 폭의 1/14(18~48px)이고, 높이 360px 이상이면 두 번 그린다. 농도는 0.10, 다크 0.12, 산점도 0.07·다크 0.09다(사용자 결정). 농도 점검 주소는 `?wm=0.05`다.
  - 범례·축·표: 플러그인 `lpSource`가 범례 끝에 회색 '출처 Lawpass.net'을 붙인다(누르면 동작 없음). 범례가 없으면 X축 제목 끝에 붙인다. 표는 머리글 첫 칸 둘째 줄에 작은 'Lawpass.net'(`.lp-src`)을 넣는다(MutationObserver로 자동).
  - 모든 탭 맨 아래에 이용 조건 한 줄(`.lp-terms`)을 둔다. 법조문은 적지 않는다.
  - 복사: 탭 안에서 20자 이상 복사하면 끝에 '출처: Lawpass.net(박도현 변호사) {주소}'를 붙인다. 입력칸·선택 상자 안 복사는 건드리지 않는다.
  - 이미지 저장: 그래프(`.cv`)와 표 상자 위 오른쪽에 '⤓ 이미지' 버튼을 둔다. 저장하면 제목, 그림, 출처 띠(주소·날짜)가 한 장에 담기고, 파일 이름은 `lawpass_{탭}_{학년도 또는 학교}_{YYYYMMDD}.png`다. 표는 html2canvas-pro(2.6.6, 누를 때만 CDN에서 불러옴)로 찍는다. html2canvas 1.4.1은 CSS color() 함수를 읽지 못해 쓰지 않는다. 가로로 넘치는 표는 `.lp-cap`으로 잠시 펼쳐 전체 폭을 찍는다. 다크 모드에서는 흰 바탕이 아니라 그 모드 배경색으로 저장한다(그래프 글자가 밝아서).
- **입결분석 표 아래 그래프(2026.11.29)**: 출신대학·연령·계열 표(origin/age/major) 아래 구성비율 꺾은선 3개(학교 / 학교 묶음 `lawGroups`→`overallGroups` / 전체 로스쿨 `overall` 또는 2019~2021 표의 '로스쿨 전체' 줄). 섹션마다 색(정량 갈색·출신대학 파랑·연령 초록·계열 주황·지역인재 보라). 모의지원 추정 컷(mock)은 화면에서 뺀다. 링크: 카페 원문, 학교 공시자료(`gongsi`, 2022는 `gongsi2022`; 2019 서울대·제주대는 학교 게시판에 글이 없어 비어 있음), 법률저널 기사(`lec`, 200칸 모두, `scope:'multi'`는 종합 기사). 2025·2026 학교 공시는 모으지 않기로 했다(2026.11.29). 데이터는 분석 세션, 화면은 메인 세션이 맡는다.
- **선택 버튼 배치(2026.12.06, 모든 탭 공통)**: 선택 버튼(`.seg`)은 먹색(`--nv`) 네모 버튼을 하나씩 떼어 놓고, 고른 버튼만 먹색으로 칠한다(다크 모드는 회청색). 갈색은 로고·메뉴·제보 버튼 같은 강조에만 쓴다. 선택은 **2단**(`.ctl`)이다. 위 칸(`.ctl-year`)에서 학년도·회차·학교를 먼저 고르고, 아래 옵션 상자(`.ctl-opt`, 작은 버튼, 고른 것은 밑줄)에서 군·보기·검색을 고른다. 옵션 상자 꼭지는 고른 학년도를 가리킨다(app.js `placeCaret`, 모든 탭 공용). 한 단계 위 영역 탭(학교정보 4개, 추합현황·경쟁률 갈래)은 칸이 보이는 폴더형 탭(`.seg.tabs`, 고른 탭 먹색)이다(밑줄 탭은 버튼으로 안 보여 바꿨다).
- **보기 이름 규칙(2026.12.06)**: 한 학년도의 25개교를 나란히 놓는 보기는 '25개교 비교', 한 학교의 여러 해는 '학교별 추이'로 쓴다. 추합현황·경쟁률처럼 갈래 탭이 이미 '25개교'를 밝힌 곳에서는 보기를 형식으로만 나눠 [표로 보기 | 그래프로 보기]로 쓴다(입결분석은 '25개교 비교'·'학교별 분석' 순서, 25개교 비교에서는 학교 선택을 숨긴다). 비교 그래프 제목에도 학년도와 '25개교'를 넣는다. 주소와 GA4 view 값(compare·round 등)은 이름과 상관없이 그대로 둔다.
- **추합현황**: 안내문(빨간 글자 의미 포함) → 📢 카페 공지([공지] 고정글만) → 큰 제보 버튼 2개(시트 직접 입력 = 2026 탭 / 카페 제보 게시글) → 갈래 탭 **[학년도별 · 25개교 | 학교별 · 연도 추이]**(2026.12.06 사용자 지시: 한 학년도 전체 학교 보기와 한 학교 전체 연도 보기를 나눈다).
  - 학년도별: 학년도(2026~2020) → 옵션 상자[군 전체/가군/나군 · 보기 표로 보기/그래프로 보기 · 학교 검색]. 주소 `#chuhap`.
  - 학교별: 학교 선택(하나로 통합, 스크롤해도 위에 붙는다) → 옵션 상자[보기 2020~2026학년도 추이(범위는 자료 학년도에서 자동)/2027학년도 예측 · 군(학교별 추이는 가·나 분할 학교만 전체/가군/나군, 예측은 가군/나군/가+나 합계)]. 주소 `#chuhap/school/{정식 학교명}`, 예측은 아래.
  - 갈래를 오가면 그 갈래에서 마지막으로 본 보기로 돌아간다. 표·25개교 비교에서 학교를 누르면 학교별로, 학교별 추이의 연도별 막대를 누르면 그 학년도 표로 간다. 머리글 '추합현황'을 누르면 학년도별로 돌아간다. 갈래 전환 GA4는 `view_select`(view=year/school).
  - 표: 원문 그대로, 확인값 빨간 굵은 글씨, 머리글 가운데 정렬, 학교명 열 고정.
  - 학교별 추이: 연도별 총계 막대(확인값 빨강/제보값 검정, 나군은 연한 막대, 통합은 "통합 n") + 아래 범례 상자 + 주차별 누적 선그래프 + 연도별 원문 표.
  - 그래프로 보기(25개교 비교): 총계 가로 누적 막대(가 파랑·나 주황·통합 회색), 누르면 그 학교의 학교별 보기로 이동.
  - **2027학년도 예측(2026.11.29)**: 계산한 예상 인원은 내지 않고 `config.predict.years`(2023~2026) 기록을 학교·군 단위로 정리한다. '예측 아님, 과거 기록 참고용' 고지는 접지 않고 항상 보이며, 그래프 안에도 한 줄 넣는다. 구성은 고지 → (학교·군은 학교별 갈래의 선택 칸에서 고른다. 가·나 분할 학교는 '가+나 합계'까지, 통합한 해가 2개 이상인 동아대는 합계로 연다) → 요약(최소·평균·최대, 결보 한도) → 표 ① 연도별 총계 → 표 ② 주차별 진행 속도와 누적 비율 그래프 → 표 ③ 올해 비교 → 계산 방법 상자. 보기 이름 학년도는 `predict.target`에서 읽는다. 다음 학년도에는 target·years만 바꾼다.
    - 인원 규칙: **첫 숫자만 센다. 괄호 안 특별전형·지역인재 인원은 더하지 않는다**(2026.11.29 사용자 결정). 모든 보기가 같은 기준이다. '+'는 이상값, '?'·'내외'는 추정값으로 보고 평균에 넣되 표시한다. 가·나 통합한 해는 가군·나군 통계에서 빼고 합계에서만 센다.
    - 진행 속도: 누적 비율의 분모는 주차 칸 합이다. 주차 합이 총계의 80~120%인 해만 평균에 넣는다. 주차는 달력 날짜가 아니라 주차 번호로 맞춘다.
    - 결원 보충 한도(학교 전체): 2026학년도까지 정원 × 10%, 2027학년도부터 × 7%(정원 50명 이하 +1)다. 소수점은 내리고 과거 값은 깎지 않는다. 정원은 `predict.quota`(2027 요강)이며, 합계는 200 → 137명이다.
    - 표 ③은 `C.years[0].year`가 predict.years 마지막 해보다 클 때(2027 탭 추가 후)만 보인다. 점검 주소는 `?predictnow=2026`이다. 범위 안 제보값·빈칸 각주는 `predict.notes`에 둔다.
    - 주소는 `#chuhap/predict/{정식 학교명}/{가군|나군|합계}`(replaceState)다. GA4 이벤트는 `predict_view`(school, group, from: direct/select/table/school/compare)와 `predict_method_open`(school), 기존 view_select의 view=predict다.
    - 점검: `node scripts/check-predict.js`. 화면 값과 대조하면 51개 학교·군이 일치해야 한다.
  - 맨 아래 자료 출처 문구는 추합현황 탭에서만 보인다.
- **메뉴 순서**: 추합현황 | 입결분석 | 경쟁률 | 학교정보 | 전형일정 | 바로가기. 880px 이하에서는 메뉴 글자와 간격을 줄여 한 줄에 둔다.
- **경쟁률**: 추합현황과 같은 갈래 탭 [학년도별 · 25개교(학년도 → 군·보기 표로 보기/그래프로 보기·정렬·검색) | 학교별 · 연도 추이(학교 선택만)]. 주소 `#compet/table|compare/{학년도}[/{군}]`, `#compet/school/{학교}`. 학교별 추이의 지원자 막대는 가·나군을 나란히 놓고, 연도별 표는 군마다 일반·특별·계로 나눈다.
- **학교정보**: 맨 위 밑줄 탭 4개 [변호사시험 합격률 | 정원·등록금 | 장학금 | 실질 부담률]. 합격률은 회차 → 보기[25개교 비교 | 학교별 추이], 나머지는 학년도(연도)만 고른다. 주소 `#schoolinfo/bar/{회차}`, `#schoolinfo/bar/school/{학교}`, `#schoolinfo/tuition/fee/{학년도}`, `#schoolinfo/tuition/scholarship/{실적연도}`, `#schoolinfo/tuition/burden/{연도}`(GA4 view=tuition_burden).
  - 실질 부담률: 실질 부담액 = 연간 수업료(학기당 × 2) − 1인당 연간 장학금, 실질 부담률 = 실질 부담액 ÷ 수업료, 3년 환산 = 입학금 + 실질 부담액 × 3. 모두 '계산값'으로 표시한다. 등록금과 장학금 자료가 같은 해에 함께 있을 때만 계산한다(지금은 2025).
  - 기본 정렬은 실질 부담액 높은 순이다. 수업료·장학금·부담액·부담률 머리글의 ▲▼ 아이콘 8개 중 지금 정렬만 강조색으로 보이고, 정렬한 열의 값을 굵게 한다. 요약 카드는 부담률로 정렬하면 부담률 최저·최고, 그 밖에는 실질 부담액 최소·최대를 보여 준다. 정렬 선택 상자는 쓰지 않는다(사용자 결정).
- **전형일정**: 기본 달력, 옵션 상자[보기 달력 | 표 · 학교 검색 · 범례], 군 배지(가·나 분할 학교는 가군·나군 배지 2개).
- **바로가기**: 카드(원본 시트, 추합 제보 게시글, 입시결과 제보 게시글, 다음 카페, 로스쿨 오픈카톡 g0JMskL, 변시 오픈카톡 g50tYJdi) + 📢 카페 공지.

## 5. 자주 하는 작업

- **새 학년도(예: 2027) 추가**: 시트에 탭을 만들면 gid 확인 → `config.js` years 맨 위에 `{ year: 2027, gid: ... }` 추가, `report.sheet` 링크의 gid도 새 탭으로 변경 → `data/2027.csv` 저장본 생성.
- **저장본·빨간 글자 갱신(2026.12.06부터 자동)**: 시트를 고치면 **1시간 안에 사이트에 자동 반영된다**(sheet-sync.yml, 매시 47분 UTC). 시트를 키 없이 `export?format=xlsx`로 받아 글자색까지 읽으므로, 시트는 '링크가 있는 모든 사용자 보기' 공유를 유지해야 한다. 바로 반영하려면 작업(Actions) 탭 → "시트 저장본 갱신" → 워크플로 실행. 봇 커밋이 생기므로 푸시 전에 `git pull --rebase`. 로컬에서 돌릴 때는 xlsx를 받아 `python scripts/xlsx-to-sheet-json.py <xlsx> <json> && node scripts/check-sheet.mjs <json> && node scripts/sync-from-sheet.mjs <json>`(Sheets 커넥터 `get_spreadsheet` 결과 파일도 sync-from-sheet.mjs가 그대로 읽는다).
- **실시간 연결**: 시트에서 파일 → 공유 → 웹에 게시 → 전체 문서·쉼표로 구분된 값(.csv) 게시 후, 주소의 `/d/e/` 뒤 값(2PACX-...)을 `config.js`의 `publishedId`에 넣는다. ⚠️ 현재 **비어 있다 → 사이트는 저장본(2026.11.27 기준)을 보여주는 중**. `gviz/tq` 주소는 글자 섞인 칸(4+ 등)을 빈칸으로 바꾸므로 쓰지 않는다.
- **배너 추가·교체**: 원본은 `E:\OneDrive_SH\1_Post_LEET\2026\홍보\이미지\배너_정사각_1080_*.png`·`배너_가로_2000x400_*.png`(생성 스크립트 `_배너제작\make4.py`, 파일 이름 고정) → `img/banners/sq-{key}.png`·`wide-{key}.png`로 복사하고 `config.banners`에 key를 추가.
- **바로가기 링크**: `config.links` 수정.
- **카페 공지 수동 갱신**: 저장소의 작업(Actions) 탭 → "카페 공지 목록 갱신" → 워크플로 실행. 봇이 data/cafe-notice.json·rss.xml·sitemap.xml(정적 페이지 워크플로는 정적 페이지 폴더까지)을 커밋하므로 **푸시 전에 항상 `git pull --rebase`**.
- 빨간 막대 색 `#d1302a`, 가군 `--ga`, 나군 `--na`, 통합 회색 `#8f8a80`.

## 7. 방문 통계(2026.11.28)
- 도구 3개: **Cloudflare Web Analytics**(쿠키 없음, 방문 수의 기준), **GA4**(클릭·탭 이동 등 행동 분석), **네이버 애널리틱스**(네이버 검색 유입). 도구끼리 숫자가 다른 것은 정상이며 Cloudflare를 기준으로 본다. 쿠키 동의 창과 수집 고지 문구는 두지 않는다(2026.11.29 사용자 지시로 고지 문구 삭제).
- 통계 화면 바로가기·설정값·이벤트 목록은 노션 [Lawpass.net 운영 — 방문 통계](https://app.notion.com/p/42643513e27f81ecb076f2bf55710bef)에 둔다(사이트에는 관리자 링크를 두지 않는다).
- 값은 `js/config.js`의 `analytics: { cloudflareToken, ga4Id, naverId }` 한 곳에만 적는다. `js/analytics.js`가 값이 있는 도구만 비동기로 불러오며, **lawpass.net에서만 켜진다**(로컬 점검은 `?stats=1`, GA4 디버그 뷰는 `?gadebug=1`).
- GA4 이벤트(`window.track`, app.js에서 호출): `tab_change`(tab), `year_select`(year), `group_select`(group), `view_select`(view), `report_click`(button: sheet/cafe), `banner_view`(position: top/mid, banner_key, tab, set(묶음 이름, 묶음 밖 배너는 extra) — 배너 면적 50% 이상이 1초 이상 보이면 탭·위치·배너마다 한 번, IntersectionObserver, 2026.12.13), `banner_click`(position: top/mid, banner_key, linked, tab, set), `banner_nav`(position, method: prev/next/dot, banner_key, tab, set), `notice_view`(position: top/full, tab — 카페 공지 상자 면적 50% 이상이 1초 이상 보이면 탭·위치마다 한 번, 2026.12.13), `notice_click`(position, tab, kind: post/more, 글이면 pinned·notice_title(100자)·rank), `predict_view`(school, group, from: direct/select/table/school/compare), `predict_method_open`(school), `compet_view`(view, year, school, compet.js), `schoolinfo_select`(view: bar·tuition·bar_round·bar_school·tuition_fee·tuition_sch, year, school, from, schoolinfo.js), `image_save`(tab, view, year, school, kind: chart/table), `content_copy`(tab). GA4에서 맞춤 측정기준으로 보려면 관리 → 맞춤 정의에 position·banner_key·button·tab·view 등을 이벤트 범위로 등록한다.
- 계정: Cloudflare(dash.cloudflare.com, Web Analytics), GA4(계정 Lawpass / 속성 lawpass.net / 웹 스트림 Lawpass.net), 네이버 애널리틱스(사이트 Lawpass.net, 스크립트 주소 wcs.pstatic.net). 2026.11.28 세 도구 모두 실사이트 수집과 GA4 이벤트를 사용자가 각 화면에서 확인했다.
- 로컬에서 가짜 토큰으로 띄우면 Cloudflare 수집 요청이 CORS 오류를 내는데, 실제 사이트에서는 나지 않는다.
- GA4 맞춤 측정기준 16개 등록됨(속성 p566019932: tab·year·group·view·button·position·method·banner_key·linked·school·from(2026.11.29), kind(2026.12.06), set(2026.12.13, 배너 묶음), pinned·notice_title·rank(2026.12.13, 카페 공지)). 새 이벤트 매개변수를 추가하면 맞춤 정의에도 등록한다. 네이버 서치어드바이저 소유 확인·사이트맵 제출 완료(2026.11.29). 정적 페이지 104개 추가(2026.12.06)와 영문 주소 전환(같은 날) 뒤 사이트맵 재제출·수집 요청·RSS 제출은 통계 세션이 맡는다. 정적 페이지 방문은 GA4 page_location(착지 페이지)으로 본다.
- 구글 Search Console(URL 접두어 속성, HTML 파일 확인)·Bing 웹마스터 도구(GSC 가져오기) 등록, 사이트맵 105개 제출 완료(2026.12.06).

## 6. 남은 일·아이디어
- 시트 웹 게시 후 `publishedId` 설정(실시간 반영) — 사용자 작업 필요.
- 2022 부산대 군 확인.
- 다른 카페 게시판(nafx 칼럼 등) 목록 추가는 `scripts/fetch-cafe.mjs`의 BOARDS에 추가하면 된다.
- GitHub 예약 작업은 저장소 활동이 60일 없으면 멈출 수 있다(봇 커밋이 있으면 유지됨). 공지가 오래 안 바뀌면 확인.
