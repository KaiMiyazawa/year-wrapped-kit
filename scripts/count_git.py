"""手元の git リポジトリの、自分のコミットを日ごとに数える。
使い方: python3 scripts/count_git.py <リポジトリ> [年] [メールか名前]"""
import collections, datetime, json, os, subprocess, sys

if len(sys.argv) < 2: sys.exit(__doc__)
repo, year = os.path.expanduser(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else str(datetime.date.today().year)
git = lambda *a: subprocess.run(['git', '-C', repo, *a], capture_output=True, text=True, check=True).stdout
me = sys.argv[3] if len(sys.argv) > 3 else git('config', 'user.email').strip()
days = collections.Counter(d for d in git('log', '--no-merges', f'--author={me}', '--format=%ad', '--date=format-local:%Y-%m-%d').split() if d.startswith(year))
months = collections.Counter(int(d[5:7]) for d in days.elements())
print(f'{year}年のコミット', sum(days.values()), '月別', [months[m] for m in range(1, 13)], '最多', days.most_common(1))
print(json.dumps(dict(sorted(days.items()))))
