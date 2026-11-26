"""실제 목록 페이지(로컬 전용, git 제외)에서 행 마크업 구조만 가져와 가짜 값으로 바꾼 샘플 fixture를 만든다.
공개 저장소에는 이 샘플만 올린다. 사이트 구조가 바뀌면 원본을 다시 저장하고 이 스크립트를 다시 돌린다.
실행: python3 -I scripts/make-sample-fixture.py
"""
import re

SRC = "test/fixtures/private/job_yoga_list.html"
SRC2 = "test/fixtures/private/job_yoga_list_p2.html"

def rows(path):
    s = open(path, "rb").read().decode("utf-8", "replace")
    parts = s.split('<td class="no">')[1:]
    return ['<td class="no">' + p.split("</tr>")[0] for p in parts]

def fake(row, *, no, srl, status=None, region=None, deadline=None, bump=None, title, author):
    r = re.sub(r'(<td class="no">\s*)\d+', lambda m: m.group(1) + str(no), row, count=1)
    r = re.sub(r"/job_yoga/\d+", f"/job_yoga/{srl}", r)
    r = re.sub(r"document_srl=\d+", f"document_srl={srl}", r)
    if status:
        r = re.sub(r'(class="ico_secret"[^>]*>)[^<]*', lambda m: m.group(1) + status, r)
    if region:
        r = re.sub(r'(<td class="m_no" style="text-align:left;  " >\s*)[^<]*?(\s*</td>)', lambda m: m.group(1) + region + "  " + m.group(2), r, count=1)
    if deadline is not None:
        r = re.sub(r'title="\d{4}-\d{2}-\d{2}"', f'title="{deadline}"', r)
        r = re.sub(r"~\d{4}-\d{2}-\d{2}", f"~{deadline}", r)
    if bump:
        r = re.sub(r"\(\s*\d{2}\.\d{2}\.\d{2} \d{2}:\d{2} 갱신 \)", f"( {bump} 갱신 )", r)
    r = re.sub(r'(class="hx"[^>]*>\s*)[\s\S]*?(\s*</a>)', lambda m: m.group(1) + title + "\t\t\t\t" + m.group(2), r, count=1)
    r = re.sub(r'class="member_\d+"', 'class="member_1000"', r)
    r = re.sub(r'title="포인트:[^"]*"', 'title="포인트:0point"', r)
    r = re.sub(r'(class="xe_point_level_icon"[^>]*/>)[^<]*', lambda m: m.group(1) + author, r)
    return r

p1, p2 = rows(SRC), rows(SRC2)
# 원본 행 중 유형별 하나씩: [0] 마감일 있음, [2] 제한 없음, [3] 엔티티 포함
by_deadline = next(r for r in p1 if re.search(r'title="\d{4}-', r))
no_deadline = next(r for r in p1 if 'title=""' in r)
p2_closed = next((r for r in p2 if "기간종료" in r), p2[0])
p2_open = next(r for r in p2 if "진행중" in r)

page1 = [
    fake(by_deadline, no=900005, srl=50000005, region="서울 중구", deadline="2026-12-31", bump="26.11.26 12:12",
         title="[주 1회/수요일 22시] 샘플복싱 요가 강사 모집합니다.", author="샘플짐"),
    fake(by_deadline, no=900004, srl=50000004, region="서울 도봉구", deadline="2026-12-15", bump="26.11.26 11:41",
         title="쌍문역 인근 샘플요가원 월,수,금 오후 강사님 구인합니다.", author="샘플요가원"),
    fake(no_deadline, no=900003, srl=50000003, region="서울 금천구", bump="26.11.26 11:41",
         title="[샘플 금천점] 1월 오픈 예정! 함께 근무하실 강사님 구인합니다!", author="샘플필라테스금천점"),
    fake(by_deadline, no=900002, srl=50000002, region="서울 마포구", deadline="2026-12-05", bump="26.11.26 11:30",
         title="[공덕요가] 샘플필라테스 공덕점 월수금 오후 요가 &amp; 플라잉  구인 (12월부터)", author="샘플플라잉요가&amp;필라테스"),
    fake(by_deadline, no=900001, srl=50000001, region="서울 광진구", deadline="2026-12-09", bump="26.11.26 10:05",
         title="[샘플요가&amp;필라테스]12월14일부터 근무, 광진구 저녁 월.수.금 7시10분 8시20분 2타임 선생님 구인", author="샘플요가"),
]
page2 = [
    fake(p2_open, no=899999, srl=49999999, region="서울 강서구", deadline="2026-12-20", bump="26.11.25 09:00",
         title="강서구 샘플요가 주말 오전 하타 강사님", author="샘플강서"),
    fake(p2_closed, no=899998, srl=49999998, status="기간종료", region="서울 종로구", deadline="2026-11-25", bump="26.11.24 18:00",
         title="종로구 샘플짐 월 수 오후 7시 요가 강사님 구인합니다!", author="샘플짐종로점"),
    fake(p2_open, no=899997, srl=49999997, region="경기 과천시", deadline="2026-12-31", bump="26.11.24 15:00",
         title="과천 샘플센터 화목 오전 빈야사 강사님", author="샘플과천"),
]

def page(rows_):
    body = "\t\t\t\t</tr><tr>\n".join(rows_)
    return f"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>샘플 목록(가짜 데이터)</title>
<style>/* 원본 페이지의 EUC-KR 주석 흉내: \xb7\xce */</style></head>
<body><!-- scripts/make-sample-fixture.py 로 만든 샘플. 실제 공고가 아님 -->
<table class="bd_lst bd_tb_lst bd_tb"><tbody><tr>
{body}
</tr></tbody></table></body></html>
"""

for name, rs in [("test/fixtures/job_yoga_list.sample.html", page1), ("test/fixtures/job_yoga_list_p2.sample.html", page2)]:
    # EUC-KR 바이트(잘못된 UTF-8)를 일부러 넣어 디코딩 내성까지 확인한다
    open(name, "wb").write(page(rs).encode("utf-8").replace("\\xb7\\xce".encode(), b"\xb7\xce"))
    print(name, len(rs), "rows")
