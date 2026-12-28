# どこから何が取れるか

2026年12月に確かめた範囲です。画面の名前は変わることがあります。
「公式」は公式の説明ページを読んだもの、「実物」は実際に書き出して中身を数えたもの、「未確認」は公式ページを読めなかったものです。

| サービス | 取り方 | 待つ時間 | 数えられること | 確かめ方 |
| --- | --- | --- | --- | --- |
| X | 設定 → アカウント → データのアーカイブをダウンロード | 1日から数日 | 投稿数、時間帯、もらった・押したいいね | 実物。時間は未確認 |
| Instagram | アカウントセンター → あなたの情報とアクセス許可 → 情報をエクスポート。形式は JSON | 最長30日とされる | 投稿、ストーリーズ、いいねなど | 未確認 |
| YouTube・検索・Chrome | [Google Takeout](https://takeout.google.com)。形式は JSON を選ぶ | 数分から数日。期限は約7日 | 再生した回数、月ごとの変化、検索した言葉 | [公式](https://support.google.com/accounts/answer/3024190)・実物 |
| Google マップのタイムライン | Android の設定 → 位置情報 → 位置情報サービス → タイムライン → エクスポート | その場 | 移動距離、乗り物、行った都道府県 | [公式](https://support.google.com/maps/answer/6258979)・実物 |
| Netflix | アカウント → プロフィール → 視聴履歴 → いちばん下の「すべてダウンロード」。CSV | その場 | 話数、作品、いちばん観た日 | [公式](https://help.netflix.com/en/node/101917) |
| Amazon | 「データをリクエスト」→ 注文履歴 | 数日。長いと1か月とされる | 注文の回数、月ごとの数 | 実物。時間は未確認 |
| Spotify | [プライバシー設定](https://www.spotify.com/account/privacy/) → データをダウンロード。全期間なら Extended streaming history | 最長30日とされる | 曲、アーティスト、聴いた時間 | [公式](https://support.spotify.com/us/article/understanding-my-data/)。時間は未確認 |
| GitHub・git | 手元のリポジトリ | その場 | コミット数、いちばん書いた日 | 実物 |
| Claude Code | `~/.claude/history.jsonl` | その場 | 話しかけた回数、よく言った言葉、夜ふかし | 実物。公開された仕様ではない |

ほかに使えるもの: アプリの年末まとめの画面、スマホの利用時間、カレンダー、歩数、家計簿、「やりたいことリスト」、カメラロールの枚数。

## 置き場所

`my-data/<サービス名>/` に置きます。zip は展開します。違う場所に置いても、スクリプトに場所を渡せば動きます。

## 数えるスクリプト

本文や住所は表示しません。Netflix は作品名も出します。Amazon の商品名は `--top` を付けたときだけ出します。追加の部品は要りません。

```sh
python3 scripts/count_x.py my-data/x 2026
python3 scripts/count_x.py my-data/x 2026 9 --words 眠い おはよう
python3 scripts/count_amazon.py "my-data/amazon/Order History.csv" 2026
python3 scripts/count_netflix.py my-data/netflix/NetflixViewingHistory.csv 2026
python3 scripts/count_git.py ~/path/to/repo 2026
python3 scripts/count_claude.py 2026
```

X・Amazon・git・Claude Code は実物で、Netflix は小さな見本の CSV で動かしました。X と Amazon の時刻は日本時間にします（年の次の数字で時差を変えられます。例: ロンドンの冬は 0）。

ここに無いサービスの CSV や JSON は、AI に数えるスクリプトを書いてもらいます。

## 間違えやすいところ

- **期間が1年ぶんない。** X のアーカイブは作った日まで。古い履歴が消えているサービスもある。カードに「11月まで」と書く。
- **時差。** 世界標準時のまま数えると、夜の記録が前の日に入る。
- **家族の再生が混ざる。** 動画のプロフィールを共有していたら、端末や時間帯で確かめる。
- **1行が1回とは限らない。** Amazon は1回の注文が商品ごとに分かれる。注文番号で数える。
- **開いただけと、観たは違う。** 「観た」と言えないなら「再生した」と書く。
- 公式の年末まとめと自分で数えた値は、期間と数え方が違う。混ぜない。
