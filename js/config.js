// 사이트 설정 — 연도 탭을 추가하거나 링크를 바꿀 때 이 파일만 고치면 된다.
window.SITE_CONFIG = {
  sheetId: '11J1_WlzSdtp3BQuFiI9oVglM4RNSxuKrApN3nDaWVXs',

  // 시트를 "웹에 게시"하면 생기는 주소의 /d/e/ 뒤 값(2PACX-로 시작). 비워 두면 내장 스냅샷을 쓴다.
  publishedId: '',

  // 사이트에 보여줄 연도 탭 목록(최신이 위). gid = 시트 탭 주소의 #gid= 값
  years: [
    { year: 2026, gid: 803920049 },
    { year: 2025, gid: 1073536929 },
    { year: 2024, gid: 957964368 },
    { year: 2023, gid: 681780583 },
    { year: 2022, gid: 1914883348 },
    { year: 2021, gid: 1972707422 },
    { year: 2020, gid: 1789979094 }
  ],

  // 연도 선택에는 보이지 않고 '학교별 추이'의 연도별 통계에만 쓰는 이전 연도(필요할 때 years에서 옮겨 온다)
  historyYears: [],

  // 학교별 모집군. 시트는 한 군만 모집하는 학교도 첫 칸(가군 칸)에 입력하므로, 사이트가 이 표로 실제 군을 붙인다.
  // A = 가군만, B = 나군만, AB = 가·나군 분할. 2027학년도 요강 기준이며, 해마다 다른 학교는 groupsByYear에 따로 적는다.
  groups: {
    '강원대학교': 'B', '건국대학교': 'A', '경북대학교': 'AB', '경희대학교': 'A', '고려대학교': 'B',
    '동아대학교': 'AB', '부산대학교': 'AB', '서강대학교': 'AB', '서울대학교': 'A', '서울시립대학교': 'A',
    '성균관대학교': 'B', '아주대학교': 'AB', '연세대학교': 'B', '영남대학교': 'AB', '원광대학교': 'AB',
    '이화여자대학교': 'B', '인하대학교': 'AB', '전남대학교': 'AB', '전북대학교': 'AB', '제주대학교': 'AB',
    '중앙대학교': 'A', '충남대학교': 'AB', '충북대학교': 'AB', '한국외국어대학교': 'A', '한양대학교': 'B'
  },
  // 검색 노출용 정적 페이지(/추합/경희대/ 등, scripts/build-static.mjs가 만든다). short = 정식 이름 → 주소에 쓰는 약칭(수험생이 검색하는 말).
  // tabs = 만들어 둔 탭 폴더. 여기 없는 탭은 정적 주소로 바꾸지 않는다(해시 주소만 쓴다).
  staticPages: {
    tabs: ['추합', '입결', '경쟁률', '학교정보'],
    short: {
      '강원대학교': '강원대', '건국대학교': '건국대', '경북대학교': '경북대', '경희대학교': '경희대', '고려대학교': '고려대',
      '동아대학교': '동아대', '부산대학교': '부산대', '서강대학교': '서강대', '서울대학교': '서울대', '서울시립대학교': '서울시립대',
      '성균관대학교': '성균관대', '아주대학교': '아주대', '연세대학교': '연세대', '영남대학교': '영남대', '원광대학교': '원광대',
      '이화여자대학교': '이화여대', '인하대학교': '인하대', '전남대학교': '전남대', '전북대학교': '전북대', '제주대학교': '제주대',
      '중앙대학교': '중앙대', '충남대학교': '충남대', '충북대학교': '충북대', '한국외국어대학교': '한국외대', '한양대학교': '한양대'
    },
    // 영문 주소(2026.12.06 기획팀 요청·사용자 결정: 한글 주소를 없애고 영문으로 일원화).
    // english가 true면 정적 페이지를 /{dir}/(모음)·/{코드}/{dir}/(학교)에 만들고, /{코드}/에는 학교 안내 페이지(noindex)를 둔다. 한글 폴더는 지운다.
    // false면 지금처럼 /추합/경희대/ 등 한글 주소로 만든다. 코드 = 대학 홈페이지 도메인 앞부분(단어장 확정 전에는 false로 둔다).
    // shareButton이 true면 학교 페이지 요약 카드에 '공유 링크 복사' 버튼을 넣는다(사용자 결정 대기).
    english: true,
    shareButton: false,
    dir: { '추합': 'chuhap', '입결': 'result', '경쟁률': 'rate', '학교정보': 'info' },
    codes: {
      '강원대학교': 'kangwon', '건국대학교': 'konkuk', '경북대학교': 'knu', '경희대학교': 'khu', '고려대학교': 'korea',
      '동아대학교': 'donga', '부산대학교': 'pusan', '서강대학교': 'sogang', '서울대학교': 'snu', '서울시립대학교': 'uos',
      '성균관대학교': 'skku', '아주대학교': 'ajou', '연세대학교': 'yonsei', '영남대학교': 'yu', '원광대학교': 'wku',
      '이화여자대학교': 'ewha', '인하대학교': 'inha', '전남대학교': 'jnu', '전북대학교': 'jbnu', '제주대학교': 'jejunu',
      '중앙대학교': 'cau', '충남대학교': 'cnu', '충북대학교': 'chungbuk', '한국외국어대학교': 'hufs', '한양대학교': 'hanyang'
    }
  },
  // 예: groupsByYear: { 2021: { '강원대학교': 'A' } }
  groupsByYear: {},

  // 모든 페이지 맨 위 카운트다운. 시각(한국시간)이 빠른 것부터 하나씩 보여준다. afterText가 있으면 시각이 지난 뒤 그날 자정까지 그 문구를 보여주고, 그다음 것으로 넘어간다.
  // finals: true면 전형일정(schedule-data.js)의 학교별 최종 합격자 발표를 날짜별로 묶어 자동으로 이어 붙인다(그날 적힌 가장 이른 시각 기준, 시각이 하나도 없으면 09:00).
  countdown: {
    events: [
      { label: '나군 면접까지', note: '11.28(토) 09:00 기준', at: '2026-11-28T09:00:00+09:00', afterText: '나군 면접 응시생 모두 화이팅!' }
    ],
    finals: true,
    add1: true     // 1차 추가합격 발표(전형일정 dates.add1)까지 이어서 센다
  },

  // 배너 목록. 어느 탭에 무엇을 띄울지는 아래 bannerSets·bannerByTab이 정한다(목록에만 있고 묶음에 없는 배너는 뜨지 않는다).
  // 이미지 원본: E:\OneDrive_SH_Post_LEET6\홍보\이미지\배너_정사각_1080_*.png / 배너_가로_2000x400_*.png → img/banners/sq-*.png / wide-*.png
  // url이 비어 있으면 눌러도 이동하지 않는다(멘토링·서포터스는 주소 미정). 빼려면 목록에서 지운다.
  // 배너 그림을 같은 이름으로 덮어쓰면 이 값을 바꾼다(브라우저가 예전 그림을 다시 쓰지 않게).
  bannerVersion: '20261211e',
  banners: [
    { key: 'interview',  alt: '면접 문제 제보 — 가·나군 면접 응시생 리워드 증정', url: 'https://forms.cloud.microsoft/r/9hYfptwVrL' },
    { key: 'result',     alt: '로스쿨 입시 결과 제보 EVENT', url: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=1ICfF-pTR0aMf6pp8AfTI3vaZcR83p9LkI8bSIhFbN9UQUZFSFAwR1FTTEg3M1BKNFZZNlRKM0JaTC4u&r3c93f1f67bb041afbadf4f5fe4904613=%22Lawpass.net%20%EC%82%AC%EC%9D%B4%ED%8A%B8%22' },   // 유입 경로 'Lawpass.net 사이트' 미리 채움(2026.12.13)
    { key: 'leet',       alt: '박도현 변호사의 LEET 추리논증·논술 과외', url: 'https://cafe.daum.net/lsinfo/nafW/90?svc=cafeapi' },
    { key: 'civil',      alt: '박도현 변호사의 민법 사례형 클리닉(온라인)', url: 'https://cafe.daum.net/lsinfo/nafW/81?svc=cafeapi' },
    { key: 'mentoring',  alt: '로스쿨 생활 멘토링 특강', url: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=1ICfF-pTR0aMf6pp8AfTI3vaZcR83p9LkI8bSIhFbN9UQ1BTNlcxNTVHUkxYMFBDVUJMSTlGOEs2Ti4u&r27adf329ff534dbcbaa7bd0a52a0d180=%22Lawpass.net%20%EC%82%AC%EC%9D%B4%ED%8A%B8%22' },   // 유입 경로 미리 채움
    { key: 'supporters', alt: '재학생 서포터스 모집', url: 'https://cafe.daum.net/lsinfo/nafW/92?svc=cafeapi' },
    { key: 'barn',       alt: '외양간 고치기 프로젝트', url: 'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=1ICfF-pTR0aMf6pp8AfTI3vaZcR83p9LkI8bSIhFbN9UQUZFSFAwR1FTTEg3M1BKNFZZNlRKM0JaTC4u&r89b57eb41bec4d8194f508e13198bc2a=%22%5B%EC%99%B8%EC%96%91%EA%B0%84%20%EA%B3%A0%EC%B9%98%EA%B8%B0%20%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8%5D%20%EB%B0%95%EB%8F%84%ED%98%84%20%EB%B3%80%ED%98%B8%EC%82%AC%20%EC%83%81%EB%8B%B4%20(30%EB%B6%84)%22&r3c93f1f67bb041afbadf4f5fe4904613=%22Lawpass.net%20%EC%82%AC%EC%9D%B4%ED%8A%B8%22' },   // 입시 결과 제보 폼, 리워드 '외양간 상담'·유입 미리 채움(괄호는 인코딩하지 않는다, 2026.12.13)
    { key: 'casewriting', alt: '민·형·공 사례형 답안작성법 특강(2027 예비 로1 대상)', url: 'https://cafe.daum.net/lsinfo/nafW/93?svc=cafeapi' }
  ],

  // 탭별 배너 묶음(2026.12.13 기획팀). 위 칸 = 묶음 1번, 아래 칸 = 2번, 좌우 버튼·점은 그 묶음 안에서만 넘긴다.
  // bannerByTab 값이 { top, bottom }이면 칸마다 그 묶음의 1번을 띄운다. 시기가 바뀌면 이 두 값만 바꾼다.
  // interview·supporters·civil은 묶음에서만 뺐다(목록·이미지는 그대로).
  bannerSets: {
    rookie: ['casewriting', 'mentoring', 'result'],            // 합격자·로1 대비
    retry: ['barn', 'leet', 'result']                          // 재도전
  },
  bannerByTab: {
    chuhap: 'rookie', analysis: 'retry', compet: 'retry', schoolinfo: 'rookie', schedule: 'rookie',
    links: { top: 'rookie', bottom: 'retry' }
  },

  // 추합현황 '2027학년도 예측' 보기(js/predict.js). 계산한 예상 인원은 내지 않고 과거 기록만 정리한다.
  // 새 학년도로 넘어가면 target과 years만 바꾼다(주소 #chuhap/predict는 그대로).
  predict: {
    target: 2027,                       // 보기 이름 '2027학년도 예측'
    years: [2023, 2024, 2025, 2026],    // 통계 범위
    // 입학정원(정원 내): 각 학교 2027학년도 입학요강 모집인원 표(E:\OneDrive_SH\1_Post_LEET\2026\입학요강)
    quota: { '강원대학교': 40, '건국대학교': 40, '경북대학교': 120, '경희대학교': 60, '고려대학교': 120,
             '동아대학교': 80, '부산대학교': 120, '서강대학교': 40, '서울대학교': 150, '서울시립대학교': 50,
             '성균관대학교': 120, '아주대학교': 50, '연세대학교': 120, '영남대학교': 70, '원광대학교': 60,
             '이화여자대학교': 100, '인하대학교': 50, '전남대학교': 120, '전북대학교': 80, '제주대학교': 40,
             '중앙대학교': 50, '충남대학교': 100, '충북대학교': 70, '한국외국어대학교': 50, '한양대학교': 100 },
    // 결원 보충 한도: 2026학년도까지 10%, 2027학년도부터 7%(정원 50명 이하 +1명), 소수점 내림
    supplement: { until: 2026, before: 0.10, after: 0.07, smallBonus: { maxQuota: 50, add: 1 } },
    // 범위 안 제보값·빈칸 각주
    notes: {
    }
  },

  // 방문 통계(js/analytics.js가 읽는다). 값이 비어 있는 도구는 불러오지 않는다. lawpass.net에서만 켜진다.
  // cloudflareToken: Cloudflare 스크립트 한 줄의 data-cf-beacon 안 "token" 값 / ga4Id: GA4 측정 ID(G-…) / naverId: 네이버 애널리틱스 사이트 ID(wcs_add["wa"] 값)
  analytics: {
    cloudflareToken: '2427970e37d34c78a652f28ad08a4bf9',
    ga4Id: 'G-KMSDK8KMQP',
    naverId: '88bb66b10375d0'
  },

  // 추합현황 페이지 상단의 큰 제보 버튼
  report: {
    sheet: 'https://docs.google.com/spreadsheets/d/11J1_WlzSdtp3BQuFiI9oVglM4RNSxuKrApN3nDaWVXs/edit#gid=803920049',
    cafe: 'https://cafe.daum.net/lsinfo/nafW/82?svc=cafeapi'
  },

  links: [
    { title: '추합 현황 시트', desc: '수험생 제보로 갱신되는 원본 시트. 직접 수정·추가할 수 있다.', url: 'https://docs.google.com/spreadsheets/d/11J1_WlzSdtp3BQuFiI9oVglM4RNSxuKrApN3nDaWVXs', tag: '원본' },
    { title: '추합 제보 게시글', desc: '틀린 내용이나 새 소식은 이 게시글 댓글로 알려 달라.', url: 'https://cafe.daum.net/lsinfo/nafW/82?svc=cafeapi', tag: '제보' },
    { title: '입시결과 제보 게시글', desc: 'LEET·학점·영어 등 입시결과(합불) 제보 게시글.', url: 'https://cafe.daum.net/lsinfo/nafW/94?svc=cafeapi', tag: '제보' },
    { title: '다음 카페 로스쿨 입시정보', desc: '입시 정보·후기·질문 게시판.', url: 'https://cafe.daum.net/lsinfo', tag: '카페' },
    { title: '"박도현 변호사와 함께 로스쿨로 Go!" 오픈카톡방', desc: '로스쿨 입시생·예비합격자를 위한 오픈카톡방.', url: 'https://open.kakao.com/o/g0JMskL', tag: '오픈카톡' },
    { title: '"박도현 변호사와 함께 변시 합격으로 Go!" 오픈카톡방', desc: '로스쿨 재학생·변호사시험 수험생을 위한 오픈카톡방.', url: 'https://open.kakao.com/o/g50tYJdi', tag: '오픈카톡' }
  ]
};
