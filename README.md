# year-wrapped-kit

自分の1年を、Spotify の年末まとめのような縦動画にする道具一式です。
各サービスから**自分のデータ**を書き出し、AI に数えさせ、1枚ずつ絵にして、mp4 に書き出します。

![見本](docs/demo.gif)

数字は全部、見本の架空の値です。

![見本の8枚](docs/cards.jpg)

## いちばん早い始め方

### 準備

要る物は、手元のファイルを読み書きできる AI（[Claude Code](https://code.claude.com/docs) など）、Node.js 20 以上、Python 3.9 以上、ffmpeg です。

プログラムに慣れていなければ、AI を起動してこれを貼ります。

```text
https://github.com/KaiMiyazawa/year-wrapped-kit を使って動画を作りたい。
README の「準備」に要る物が、このパソコンに入っているか調べて。
足りない物は、何を入れるか説明して、私が OK と言ってから入れて。終わったら、フォルダの場所を教えて。
```

自分で入れるなら:

```sh
git clone https://github.com/KaiMiyazawa/year-wrapped-kit
cd year-wrapped-kit
npm install && npx playwright install --only-shell chromium
```

### 作る

このフォルダで AI を起動して、これを貼ります。

```text
私の1年のまとめ動画を作りたい。AGENTS.md を読んで、prompts/ の 1 から順に進めて。
まず、私が使っているサービスを聞いて、時間のかかるデータの申請から案内して。
```

**データの申請は早めに。** 届くまで数日から1か月かかるものがあります（[どこから何が取れるか](docs/data-sources.md)）。

## どのくらいの物ができるか

作った経緯を知らない AI 2つに、このリポジトリの最初の版と、架空の人のデータだけを渡して試しました。

![見本に無い題材で、AI が新しく作った4枚](docs/new-topics.jpg)

- 上の4枚は、Claude Opus 5.6 が見本に無い題材から作ったものです。人の手は入れていません。
- 軽い AI（Claude Sonnet）でも4枚の動画になりました。見本の題材は良く、新しい絵は上の4枚より単調でした。
- そのとき詰まった所は、今の版で直しています。
- 一度で完成とは思わず、出来た動画を見て「3枚目の字が小さい」「もっと本らしく」と何度か直してもらうと良くなります。
- 作る・審査する・直すを何枚も回すので、AI の利用枠をかなり使います。まず4〜5枚がおすすめです。

## 流れ

| 段 | すること | 使うもの |
| --- | --- | --- |
| 1 | データを集める | [prompts/1-collect.md](prompts/1-collect.md)・[docs/data-sources.md](docs/data-sources.md) |
| 2 | 数えて、使う数字を選ぶ | [prompts/2-pick.md](prompts/2-pick.md)・`scripts/count_*.py` |
| 3 | カードを作る | [prompts/3-build.md](prompts/3-build.md)・`cards/`・`data.js` |
| 4 | 別の AI に見てもらい、直す | [prompts/4-review.md](prompts/4-review.md) |
| 5 | 公開してよいか確かめて、書き出す | [prompts/5-publish.md](prompts/5-publish.md) |

## AI なしで、見本の数字だけ替える

`data.js` を `data.local.js` という名前で写し、そちらを書き換えて、書き出します。`data.local.js` は Git に入りません。使わないカードは `list.json` から消します。

```sh
node render.mjs sheet          # 時刻ごとの静止画を out/sheet/ に作る
node render.mjs video          # 1枚ずつ mp4 にする（out/cards/）
node render.mjs join           # 全部つないだ all.mp4 と、59秒以内に分けた story-N.mp4
node render.mjs player         # 1枚ずつ見返すページ（見なくてよければ省く）
python3 -m http.server 8000 --bind 127.0.0.1 --directory out   # http://127.0.0.1:8000/player.html
```

`out/all.mp4` を開けば、通しで見られます。メモリに余裕があれば、`video` に `--jobs 2` を付けると速くなります。

1080×1920、30fps、音なし。音楽は投稿するときにアプリで付けます。

## 見せ方の考え

**数字を、本物の数だけの物で見せる。** 注文が86回なら、段ボールを86個描く。棒グラフにする前に「その数は、何がいくつあることか」を考えます。
題材ごとに絵の世界（木版、ドット絵、3D、計器）を変えると、枚数が増えても飽きません。

## 気をつけること

- **扱うのは、自分のアカウントの自分のデータだけ。** 公式の書き出しか、自分の画面に出ている履歴を使います。他人のデータは集めません。
- **データは `my-data/` に置く。** Git には入りません。ただし AI に読ませた内容は、その AI のサービスへ送られます。DM・住所・位置情報などは、`scripts/` で手元で数え、結果の数だけを渡すのが安全です。
- 投稿する前に、家族・勤め先・住んでいる場所が分かる数字がないか見直します（[手順](prompts/5-publish.md)）。
- サービスのロゴ、作品の絵、キャラクターは描かず、名前の文字だけにします。

## 動作の確認

macOS で確かめました。Windows・Linux は未確認です。書体（Google Fonts）と three.js を読み込むので、書き出すときはネット接続が要ります。

## ライセンス

コードと文章は [MIT](LICENSE)。各サービスとは関係のない、個人の制作物です。

---

**English:** A kit for turning your own exported data into a "year in review" vertical video. Request your data, count it locally, let an AI coding agent design one card per number, and render to mp4. All sample numbers are fictional. Docs are in Japanese; your agent can translate them.
