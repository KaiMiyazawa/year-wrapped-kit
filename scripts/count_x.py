"""X（旧 Twitter）の公式アーカイブを数える。本文は表示しない。
使い方: python3 scripts/count_x.py <展開したアーカイブのフォルダ> [年] [時差=9] [--words 眠い おはよう]
--words の後の言葉が、何回の投稿に出てくるかも数える。"""
import collections, datetime, glob, json, os, re, sys

words = sys.argv[sys.argv.index('--words') + 1:] if '--words' in sys.argv else []
if '--words' in sys.argv: sys.argv = sys.argv[:sys.argv.index('--words')]
if len(sys.argv) < 2: sys.exit(__doc__)
root, year = os.path.expanduser(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else datetime.date.today().year
tz = datetime.timedelta(hours=float(sys.argv[3]) if len(sys.argv) > 3 else 9)
data = os.path.join(root, 'data') if os.path.isdir(os.path.join(root, 'data')) else root

def load(path):  # 中身は「window.YTD.xxx.part0 = [...]」。右側だけが JSON
    s = open(path, encoding='utf-8').read()
    return json.loads(s[s.index('=') + 1:])

files = [p for p in glob.glob(os.path.join(data, 'tweet*.js')) if re.fullmatch(r'tweets?(-part\d+)?\.js', os.path.basename(p))]
if not files: sys.exit(f'tweets.js が見つからない: {data}')
tweets = [x['tweet'] for p in files for x in load(p)]
own = [t for t in tweets if not t['full_text'].startswith('RT @')]
when = {id(t): datetime.datetime.strptime(t['created_at'], '%a %b %d %H:%M:%S %z %Y').replace(tzinfo=None) + tz for t in own}
now = [t for t in own if when[id(t)].year == year]
count = lambda key, ts: collections.Counter(key(when[id(t)]) for t in ts)
months, hours = count(lambda d: d.month, now), count(lambda d: d.hour, now)
print('年ごとの投稿（リポスト除く）', dict(sorted(count(lambda d: d.year, own).items())))
print(f'{year}年', len(now), '月別', [months[m] for m in range(1, 13)])
print('時間帯別（0〜23時）', [hours[h] for h in range(24)])
print('1日の最多', [(str(d), n) for d, n in count(lambda d: d.date(), own).most_common(3)])
print('もらったいいね', sum(int(t['favorite_count']) for t in own), f'うち{year}年の投稿', sum(int(t['favorite_count']) for t in now))
if words: print(f'{year}年の言葉', {w: sum(w.lower() in t['full_text'].lower() for t in now) for w in words})
likes = glob.glob(os.path.join(data, 'like*.js'))
if likes: print('押したいいね（押した日は入っていない）', sum(len(load(p)) for p in likes))
if own: print('最後の投稿', max(when.values()), '← アーカイブを作った日より後は入らない')
