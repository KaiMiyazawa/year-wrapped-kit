"""Netflix の視聴履歴の CSV（Title, Date）を数える。1行＝1回の再生の記録で、最後まで観たとは限らない。
使い方: python3 scripts/count_netflix.py <csv> [年] [日付の並び=ymd|mdy|dmy]"""
import collections, csv, datetime, os, re, sys

if len(sys.argv) < 2: sys.exit(__doc__)
year = int(sys.argv[2]) if len(sys.argv) > 2 else datetime.date.today().year
order = sys.argv[3] if len(sys.argv) > 3 else None
rows = [(r['Title'], [int(x) for x in re.findall(r'\d+', r['Date'])]) for r in csv.DictReader(open(os.path.expanduser(sys.argv[1]), encoding='utf-8-sig'))]
rows = [(t, n) for t, n in rows if len(n) == 3]
if not rows: sys.exit('読める行がない')
if order is None:   # 並びは言語の設定で変わる。12 より大きい数の位置から決め、決まらなければ止める
    if all(n[0] > 31 for _, n in rows): order = 'ymd'
    elif any(n[0] > 12 for _, n in rows): order = 'dmy'
    elif any(n[1] > 12 for _, n in rows): order = 'mdy'
    else: sys.exit('日付の並びが決められない。3番目の引数に ymd・mdy・dmy のどれかを付ける')
def date(n):
    v = dict(zip(order, n)); y = v['y'] if v['y'] > 99 else 2000 + v['y']
    return datetime.date(y, v['m'], v['d'])
seen = [(t, date(n)) for t, n in rows]; seen = [(t, d) for t, d in seen if d.year == year]
months, days = collections.Counter(d.month for _, d in seen), collections.Counter(d for _, d in seen)
titles = collections.Counter(re.split(r'[:：]', t)[0].strip() for t, _ in seen)
print('日付の並び', order)
print(f'{year}年の再生', len(seen), '月別', [months[m] for m in range(1, 13)], '日数', len(days))
if seen: print('入っている期間', min(days), '〜', max(days))
print('1日の最多', [(str(d), n) for d, n in days.most_common(3)])
print('よく観た作品（題の「:」より前でまとめた。コロンを含む題は手で直す）', titles.most_common(5))
