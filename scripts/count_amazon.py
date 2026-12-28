"""Amazon の「データをリクエスト」で届く Order History.csv を数える。住所と商品名は表示しない。
使い方: python3 scripts/count_amazon.py "<Order History.csv>" [年] [時差=9] [--top]
--top を付けると、多く買った物の名前も出す。健康や贈り物の品が混ざるので、本人に聞いてから使う。"""
import collections, csv, datetime, os, sys

top = '--top' in sys.argv; sys.argv = [a for a in sys.argv if a != '--top']
if len(sys.argv) < 2: sys.exit(__doc__)
year = int(sys.argv[2]) if len(sys.argv) > 2 else datetime.date.today().year
tz = datetime.timedelta(hours=float(sys.argv[3]) if len(sys.argv) > 3 else 9)
orders, items, broken = {}, collections.Counter(), 0
for r in csv.DictReader(open(os.path.expanduser(sys.argv[1]), encoding='utf-8-sig')):
    if r['Order Status'].lower().startswith('cancel'): continue
    try: d = datetime.datetime.fromisoformat(r['Order Date'].replace('Z', '+00:00')).replace(tzinfo=None) + tz
    except ValueError: broken += 1; continue
    if d.year != year: continue
    n = r.get('Original Quantity') or r.get('Quantity') or '1'
    items[r.get('Product Name', '')] += int(n) if n.isdigit() else 1
    orders[r['Order ID']] = d   # 1回の注文が商品の数だけ行に分かれるので、注文番号で数える
months = collections.Counter(d.month for d in orders.values())
print(f'{year}年の注文', len(orders), '月別', [months[m] for m in range(1, 13)])
if orders: print('入っている期間', min(orders.values()).date(), '〜', max(orders.values()).date())
if top: print('多く買った物（1つの商品に何個入っているかは、名前を見て掛ける）', *(f'  {n}  {name[:60]}' for name, n in items.most_common(10)), sep='\n')
if broken: print('日付を読めず飛ばした行', broken)
