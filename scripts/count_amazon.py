"""Amazon の「データをリクエスト」で届く Order History.csv を数える。住所と商品名は表示しない。
使い方: python3 scripts/count_amazon.py "<Order History.csv>" [年] [時差=9]"""
import collections, csv, datetime, os, sys

if len(sys.argv) < 2: sys.exit(__doc__)
year = int(sys.argv[2]) if len(sys.argv) > 2 else datetime.date.today().year
tz = datetime.timedelta(hours=float(sys.argv[3]) if len(sys.argv) > 3 else 9)
orders, broken = {}, 0
for r in csv.DictReader(open(os.path.expanduser(sys.argv[1]), encoding='utf-8-sig')):
    if r['Order Status'].lower().startswith('cancel'): continue
    try: d = datetime.datetime.fromisoformat(r['Order Date'].replace('Z', '+00:00')).replace(tzinfo=None) + tz
    except ValueError: broken += 1; continue
    if d.year == year: orders[r['Order ID']] = d   # 1回の注文が商品の数だけ行に分かれるので、注文番号で数える
months = collections.Counter(d.month for d in orders.values())
print(f'{year}年の注文', len(orders), '月別', [months[m] for m in range(1, 13)])
if broken: print('日付を読めず飛ばした行', broken)
