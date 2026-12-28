"""Claude Code に打った言葉を数える（~/.claude/history.jsonl。形は公開の約束ではなく、変わることがある）。本文は表示しない。
使い方: python3 scripts/count_claude.py [年] [数えたい言葉 ...]"""
import collections, datetime, json, os, sys

year = int(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today().year
words = sys.argv[2:] or ['OK', 'やって', 'いいよ', '進めて', 'ありがとう']
path = os.path.expanduser('~/.claude/history.jsonl')
if not os.path.exists(path): sys.exit(f'見つからない: {path}')
said, first = [], None
for line in open(path, encoding='utf-8', errors='ignore'):
    try: d = json.loads(line); t = datetime.datetime.fromtimestamp(d['timestamp'] / 1000); s = d['display'].strip()
    except (ValueError, KeyError): continue
    first = min(first or t, t)
    if t.year == year and s and not s.startswith('/'): said.append((t, s))
if not said: sys.exit(f'{year}年の記録がない')
hours, days = collections.Counter(t.hour for t, _ in said), collections.Counter(t.date() for t, _ in said)
print(f'{year}年に話しかけた回数', len(said), '記録の始まり', first.date())
print('言葉（400字以下の発言だけ）', {w: sum(w.lower() in s.lower() for _, s in said if len(s) <= 400) for w in words})
print('0〜6時', sum(hours[h] for h in range(6)), '1日の最多', [(str(d), n) for d, n in days.most_common(1)])
