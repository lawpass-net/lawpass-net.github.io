# 법학전문대학원협의회 「법학전문대학원별 원서접수 마감현황」 첨부 엑셀 → data/compet.json (경쟁률 탭)
#
# 사용:  python scripts/build-compet.py [폴더나 파일 …]
#   인자가 없으면 SRC_DIRS의 폴더를 읽는다. 파일 이름에 '학년도'가 들어간 .xls/.xlsx만 쓰고,
#   학년도는 엑셀 첫 줄 제목(예: '2027학년도 법학전문대학원별 원서접수 현황')에서 읽는다. 같은 학년도가 둘이면 먼저 찾은 것을 쓴다.
#   필요 패키지: openpyxl(.xlsx), xlrd(.xls)
#
# 새 학년도(매년 10월 초): 협의회 보도자료 게시판(https://www.akls.kr/notice/notice03.php?boardid=notice03)의
#   「[입학] ○○학년도 법학전문대학원별 원서접수 마감현황」 첨부 엑셀을 받아 SRC_DIRS 중 한 곳에 두고,
#   아래 POSTS에 게시글 주소·게시일을 더한 뒤 이 스크립트를 돌린다. 끝에 'errors 0'(알려진 예외는 KNOWN)인지 본다.
import json, os, re, sys, glob

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'compet.json')

# 원본 엑셀이 있는 곳(박도현 변호사 자료 폴더). 2025\경쟁률 = 2023~2026학년도, 2026\경쟁률 = 2021·2022·2027학년도, 2020\경쟁률 = 2020학년도
SRC_DIRS = [
    r'E:\OneDrive_SH\1_Post_LEET\2026\경쟁률',
    r'E:\OneDrive_SH\1_Post_LEET\2025\경쟁률',
    r'E:\OneDrive_SH\1_Post_LEET\2020\경쟁률',
]

# 사이트에 싣는 첫 학년도(2026.11.29 사용자 지시: 2023~2027학년도로 구축). 그보다 앞선 엑셀은 읽지 않는다.
MIN_YEAR = 2023

# 이웃 학년도 대조에서 이미 확인한 원자료 차이(errors에 세지 않는다).
# 2023학년도 파일의 전북대 「2022학년도 경쟁률」 열은 5.75이나 2022학년도 파일(모집 80·지원 428)로는 5.35다(MIN_YEAR 이전이라 지금은 대조하지 않는다).
KNOWN = {('2023', '전북대학교')}

# 학년도별 협의회 게시글(보도자료 게시판). 2020·2023은 같은 협의회 파일의 로컬 사본(게시글은 목록에서 확인하지 않았다).
POSTS = {
    2027: {'url': 'https://www.akls.kr/notice/notice03.php?boardid=notice03&mode=view&idx=3025', 'posted': '2026-10-06'},
    2026: {'url': 'https://www.akls.kr/notice/notice03.php?boardid=notice03&mode=view&idx=2992', 'posted': '2025-09-29'},
    2025: {'url': 'https://www.akls.kr/notice/notice03.php?boardid=notice03&mode=view&idx=2977', 'posted': '2024-09-30'},
    2024: {'url': 'https://www.akls.kr/notice/notice03.php?boardid=notice03&mode=view&idx=2812', 'posted': '2023-09-25'},
    2022: {'url': 'https://www.akls.kr/notice/notice03.php?boardid=notice03&mode=view&idx=2451', 'posted': '2021-10-05'},
    2021: {'url': 'https://www.akls.kr/notice/notice03.php?boardid=notice03&mode=view&idx=2267', 'posted': '2020-10-12'},
}

def rows_of(path):
    if path.endswith('.xls'):
        import xlrd
        sh = xlrd.open_workbook(path).sheet_by_index(0)
        return [sh.row_values(i) for i in range(sh.nrows)]
    import openpyxl
    ws = openpyxl.load_workbook(path, data_only=True).worksheets[0]
    return [list(r) for r in ws.iter_rows(values_only=True)]

def num(v):
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    return int(round(float(v)))

def rate(v):
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    return round(float(v), 2)

def part(r, q0, a0, r0):
    """한 군: 모집(일반,특별,계) r[q0..q0+2], 지원 r[a0..], 경쟁률 r[r0..]"""
    q = [num(r[q0]), num(r[q0 + 1])]
    a = [num(r[a0]), num(r[a0 + 1])]
    if q[0] is None and q[1] is None:
        return None
    return {'q': q, 'a': a}

errors = []
years = []

def sources(args):
    files = []
    for a in (args or SRC_DIRS):
        if os.path.isdir(a):
            files += sorted(glob.glob(os.path.join(a, '*.xls*')))
        elif os.path.isfile(a):
            files.append(a)
        else:
            print('없음:', a)
    found = {}
    for f in files:
        base = os.path.basename(f)
        if '학년도' not in base or base.startswith('~$') or 'DESKTOP' in base:
            continue
        rows = rows_of(f)
        m = re.match(r'\s*(\d{4})학년도', str(rows[0][0] or ''))
        if not m:
            print('건너뜀(제목 없음):', f)
            continue
        if int(m.group(1)) >= MIN_YEAR:
            found.setdefault(int(m.group(1)), (f, rows))
    return [(y,) + found[y] for y in sorted(found, reverse=True)]

for y, path, rows in sources(sys.argv[1:]):
    title = str(rows[0][0]).strip()
    print(y, path)
    period = next((re.sub(r'^접수기간\s*:\s*', '', str(r[0]).strip()) for r in rows[:6]
                   if r and str(r[0] or '').strip().startswith('접수기간')), '')
    assert str(y) in title, (path, title)
    schools, total = [], None
    for r in rows:
        name = str(r[0] or '').strip()
        if not name:
            continue
        if name.endswith('대학교') or name.replace(' ', '') == '합계':
            ga = part(r, 1, 8, 15)
            na = part(r, 4, 11, 18)
            rec = {'name': name, 'ga': ga, 'na': na,
                   'q': num(r[7]), 'a': num(r[14]), 'rate': rate(r[21]), 'prevRate': rate(r[22])}
            # 원자료의 소계·경쟁률과 대조
            for g, qi, ai, ri in (('ga', 3, 10, 17), ('na', 6, 13, 20)):
                p = rec[g]
                if not p:
                    continue
                sq = sum(x or 0 for x in p['q']); sa = sum(x or 0 for x in p['a'])
                if sq != num(r[qi]) or sa != num(r[ai]):
                    errors.append(f'{y} {name} {g} 소계 불일치 {sq}/{sa} vs {r[qi]}/{r[ai]}')
                if sq and abs(round(sa / sq, 2) - rate(r[ri])) > 0.006:
                    errors.append(f'{y} {name} {g} 경쟁률 불일치 {sa/sq:.3f} vs {r[ri]}')
            tq = sum(sum(x or 0 for x in rec[g]['q']) for g in ('ga', 'na') if rec[g])
            ta = sum(sum(x or 0 for x in rec[g]['a']) for g in ('ga', 'na') if rec[g])
            if tq != rec['q'] or ta != rec['a']:
                errors.append(f'{y} {name} 합계 불일치 {tq}/{ta} vs {rec["q"]}/{rec["a"]}')
            if name.endswith('대학교'):
                schools.append(rec)
            else:
                total = rec
    # 학교 합 = 원자료 합계 줄
    for g in ('ga', 'na'):
        for k in ('q', 'a'):
            for i in (0, 1):
                s = sum((sc[g][k][i] or 0) for sc in schools if sc[g])
                if s != (total[g][k][i] or 0):
                    errors.append(f'{y} 합계줄 {g}.{k}[{i}] {s} vs {total[g][k][i]}')
    if len(schools) != 25:
        errors.append(f'{y} 학교 수 {len(schools)}')
    post = POSTS.get(y, {})
    years.append({
        'year': y,
        'period': period,
        'url': post.get('url', ''),
        'posted': post.get('posted', ''),
        'total': {'ga': total['ga'], 'na': total['na'], 'q': total['q'], 'a': total['a'], 'rate': total['rate']},
        'schools': [{k: s[k] for k in ('name', 'ga', 'na', 'prevRate')} for s in schools],
    })

# 이웃 학년도 교차 확인: 올해 파일의 '전년도 경쟁률' = 전년도 파일의 합계 경쟁률
by = {d['year']: d for d in years}
for d in years:
    p = by.get(d['year'] - 1)
    if not p:
        continue
    pr = {s['name']: s for s in p['schools']}
    for s in d['schools']:
        ps = pr[s['name']]
        pq = sum(sum(x or 0 for x in ps[g]['q']) for g in ('ga', 'na') if ps[g])
        pa = sum(sum(x or 0 for x in ps[g]['a']) for g in ('ga', 'na') if ps[g])
        if s['prevRate'] is not None and abs(round(pa / pq, 2) - s['prevRate']) > 0.006 and (str(d['year']), s['name']) not in KNOWN:
            errors.append(f"{d['year']} {s['name']} 전년도 경쟁률 {s['prevRate']} vs {d['year']-1} 파일 {pa/pq:.3f}")

for d in years:
    for s in d['schools']:
        del s['prevRate']

data = {
    'title': '법학전문대학원별 원서접수 현황',
    'source': '법학전문대학원협의회 보도자료 게시판 「○○학년도 법학전문대학원별 원서접수 마감현황」 첨부 엑셀',
    'sourceBoard': 'https://www.akls.kr/notice/notice03.php?boardid=notice03',
    'note': '정원 내 모집 기준. 협의회 집계이며 법학전문대학원 자체 집계와 다소 다를 수 있다(원자료 주석). '
            'ga/na = 가군/나군, q = 모집인원 [일반, 특별], a = 지원자 [일반, 특별], null = 해당 전형 없음. 경쟁률은 화면에서 지원/모집으로 계산한다.',
    'notes': [],   # 화면 출처 아래에 붙는 각주(필요할 때만)
    'updated': '2026-11-29',
    'years': years,
}
if not years:
    sys.exit('읽은 학년도가 없다. 원본 엑셀 폴더를 확인한다(data/compet.json은 그대로 둔다).')
with open(os.path.normpath(OUT), 'w', encoding='utf-8', newline='\n') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    f.write('\n')

print('years', [d['year'] for d in years], 'bytes', os.path.getsize(OUT), '→', os.path.normpath(OUT))
print('errors', len(errors))
for e in errors:
    print(' ', e)
