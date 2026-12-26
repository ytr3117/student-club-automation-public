"""部屋割りの表を Google Calendar 用 CSV に変換する公開版。"""
import argparse
import csv
import re
import sys
from datetime import date, datetime, time
from pathlib import Path

HEADERS = ['Subject', 'Start Date', 'Start Time', 'End Date', 'End Time', 'Location']
MONTH = re.compile(r'^(\d{1,2})月$')
TIME = re.compile(r'^(\d{1,2})(?::(\d{2}))?\s*[-－–〜～]\s*(\d{1,2})(?::(\d{2}))?$')


def parse_time_range(value):
    """半角の時刻範囲を検証する。片側だけ分が付く形式にも対応。"""
    m = TIME.fullmatch(str(value).strip())
    if not m:
        return None
    try:
        start = time(int(m[1]), int(m[2] or 0))
        end = time(int(m[3]), int(m[4] or 0))
    except ValueError:
        return None
    if end <= start:
        return None
    return start.strftime('%H:%M'), end.strftime('%H:%M')


def as_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str) and re.fullmatch(r'\d{4}[-/]\d{1,2}[-/]\d{1,2}', value.strip()):
        try:
            return date(*map(int, re.split('[-/]', value.strip())))
        except ValueError:
            pass
    return None


def load_rows(path, sheet='予定表'):
    if path.suffix.lower() == '.csv':
        with path.open(encoding='utf-8-sig', newline='') as f:
            return list(csv.reader(f))
    if path.suffix.lower() != '.xlsx':
        raise ValueError('入力は .xlsx または .csv にしてください。')
    from openpyxl import load_workbook
    wb = load_workbook(path, data_only=True, read_only=True)
    try:
        return list(wb[sheet].values)
    finally:
        wb.close()


def extract_events(rows):
    """ヘッダーの境界を先に決定し、全日付行を処理する。"""
    events, warnings = [], []
    month, columns = None, {}
    for i, row in enumerate(rows):
        month_header = next((MONTH.fullmatch(str(v).strip()) for v in row if MONTH.fullmatch(str(v).strip())), None)
        if month_header:
            month = int(month_header[1])
            columns = {j: str(v).strip() for j, v in enumerate(row) if v is not None and str(v).strip() and not MONTH.fullmatch(str(v).strip()) and str(v).strip() not in {'曜日','日付','凡例','備考','記入例'}}
            continue
        if month is None:
            continue
        dates = [(j, as_date(v)) for j, v in enumerate(row) if as_date(v)]
        if not dates:
            continue
        date_col, day = dates[0]
        if day.month != month:
            warnings.append(f'{i+1}行: 日付の月と見出しが一致しません。日付を優先。')
        following = rows[i+1] if i+1 < len(rows) else []
        note_row = not any(as_date(v) or MONTH.fullmatch(str(v).strip()) for v in following)
        # 日付列と曜日列より右側が予定。会場名自体の列も対象。
        for j in range(date_col+2,len(row)):
            value = row[j]
            if value is None or not str(value).strip():
                continue
            raw = str(value).strip()
            if j not in columns:
                warnings.append(f'{i+1}行 {j+1}列: 部屋見出しがありません。要確認。')
                continue
            hours = parse_time_range(raw)
            if hours is None:
                warnings.append(f'{i+1}行 {j+1}列: 時間形式が不正または未確定です。要確認。')
                continue
            extra = str(following[j]).strip() if note_row and j<len(following) and following[j] is not None else ''
            extra = extra if extra and not parse_time_range(extra) else ''
            subject = f'{raw}（{extra}）' if extra else raw
            location = columns[j]
            # 重複部屋名は列番号で区別し、会場までは自動推測しない。
            if list(columns.values()).count(location)>1:
                location += f'（{j+1}列）'
                warnings.append(f'{i+1}行 {j+1}列: 同名部屋あり。会場を確認。')
            events.append({'Subject':subject,'Start Date':day.strftime('%m/%d/%Y'),'Start Time':hours[0],
                           'End Date':day.strftime('%m/%d/%Y'),'End Time':hours[1],'Location':location})
    return sorted(events,key=lambda e:(datetime.strptime(e['Start Date'],'%m/%d/%Y'),e['Start Time'],e['Location'])), warnings


def write_csv(path, events):
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=HEADERS)
        w.writeheader()
        w.writerows(events)


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('excel',type=Path)
    p.add_argument('--sheet',default='予定表')
    p.add_argument('--month',type=int,choices=range(1,13))
    p.add_argument('--split',action='store_true')
    p.add_argument('--output','-o',type=Path)
    p.add_argument('--out-dir',type=Path,default=Path('.'))
    args=p.parse_args(argv)
    if args.split and args.output:
        p.error('--split と --output は併用できません。')
    events,warnings=extract_events(load_rows(args.excel,args.sheet))
    # 全件解析後に日付で絞る：月見出しの境界が失われない。
    if args.month:
        events=[e for e in events if int(e['Start Date'][:2])==args.month]
    for w in warnings:
        print('警告:',w,file=sys.stderr)
    if not events:
        print('有効な予定がありません。',file=sys.stderr)
        return 1
    if args.split:
        groups={}
        for e in events:
            m,_,y=e['Start Date'].split('/')
            groups.setdefault((y,m),[]).append(e)
        for (y,m),group in sorted(groups.items()):
            out=args.out_dir/f'カレンダー用_{y}-{m}.csv'
            write_csv(out,group); print(f'{len(group)}件 → {out}')
    else:
        name=f'カレンダー用_{args.month}月.csv' if args.month else 'カレンダー用_全月.csv'
        out=args.output or args.out_dir/name
        if out.resolve()==args.excel.resolve():
            p.error('入力と出力は別ファイルにしてください。')
        write_csv(out,events)
        print(f'{len(events)}件 → {out}')
    print(f'警告 {len(warnings)}件。登録前に元の表と照合してください。')
    return 0


if __name__=='__main__':
    raise SystemExit(main())
