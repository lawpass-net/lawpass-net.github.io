# 구글 시트를 xlsx로 받은 파일 → Sheets API spreadsheets.get(includeGridData)과 같은 모양의 JSON.
# scripts/sync-from-sheet.mjs가 이 JSON을 그대로 읽어 data/YYYY.csv·data/verified.json을 만든다.
# 사용: python scripts/xlsx-to-sheet-json.py <시트.xlsx> <저장할 JSON>
# - 범위는 탭마다 A1:AP80(Sheets API 호출과 같다). 'YYYY학년도' 탭만 넣는다.
# - 값은 시트 표시값처럼 만든다: 1.0 → '1', 그 밖의 소수는 그대로. 수식 칸은 xlsx에 저장된 계산값을 쓴다.
# - 글자색: 셀 전체 색(effectiveFormat)과 일부 글자 색(textFormatRuns)을 옮긴다. 빨간 글자 = 정보공개청구로 확인한 값.
import json, re, sys
from openpyxl import load_workbook
from openpyxl.cell.rich_text import CellRichText, TextBlock

MAX_R, MAX_C = 80, 42   # A1:AP80


def rgb(color):
    """openpyxl 색 → {'rgbColor': {red, green, blue}} (ARGB 문자열만, 테마색은 빨강이 아니므로 None)"""
    v = getattr(color, 'rgb', None) if color is not None else None
    if not isinstance(v, str) or not re.fullmatch(r'[0-9A-Fa-f]{8}', v):
        return None
    r, g, b = (int(v[i:i + 2], 16) / 255 for i in (2, 4, 6))
    return {'rgbColor': {'red': r, 'green': g, 'blue': b}}


def text(v):
    if v is None:
        return ''
    if isinstance(v, CellRichText):
        return ''.join(x.text if isinstance(x, TextBlock) else str(x) for x in v)
    if isinstance(v, bool):
        return 'TRUE' if v else 'FALSE'
    if isinstance(v, float):
        return str(int(v)) if v.is_integer() else repr(v)
    return str(v)


def cell_json(c, cached):
    v = c.value
    if isinstance(v, str) and v.startswith('='):   # 수식 칸은 계산된 값(xlsx에 저장된 값)을 쓴다
        v = cached
    t = text(v)
    if t == '':
        return {}
    out = {'formattedValue': t}
    base = rgb(c.font.color if c.font else None)
    if base:
        out['effectiveFormat'] = {'textFormat': {'foregroundColorStyle': base}}
    if isinstance(c.value, CellRichText):
        runs, pos = [], 0
        for x in c.value:   # Sheets API처럼 run마다 시작 글자 위치(startIndex)를 단다
            f = rgb(x.font.color if isinstance(x, TextBlock) and x.font else None)
            run = {'startIndex': pos} if pos else {}
            run['format'] = {'foregroundColorStyle': f} if f else {}
            runs.append(run)
            pos += len(x.text if isinstance(x, TextBlock) else str(x))
        if any(r['format'] for r in runs):
            out['textFormatRuns'] = runs
    return out


def main(src, dst):
    wb = load_workbook(src, rich_text=True)        # 글자색·일부 글자 색
    wv = load_workbook(src, data_only=True)        # 수식의 계산값
    sheets = []
    for ws in wb.worksheets:
        if not re.fullmatch(r'\d{4}학년도', ws.title.strip()):
            continue
        rows = []
        wsv = wv[ws.title]
        for r in ws.iter_rows(min_row=1, max_row=MAX_R, min_col=1, max_col=MAX_C):
            vals = [cell_json(c, wsv.cell(row=c.row, column=c.column).value) for c in r]
            while vals and not vals[-1]:   # API처럼 줄 끝 빈칸은 뺀다
                vals.pop()
            rows.append({'values': vals} if vals else {})
        while rows and not rows[-1]:       # 끝의 빈 줄도 뺀다
            rows.pop()
        sheets.append({'properties': {'title': ws.title.strip()}, 'data': [{'rowData': rows}]})
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump({'sheets': sheets}, f, ensure_ascii=False)
    print('탭', len(sheets), '개 →', dst)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit('사용: python scripts/xlsx-to-sheet-json.py <시트.xlsx> <저장할 JSON>')
    main(sys.argv[1], sys.argv[2])
