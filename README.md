# ルーク語 ツール

五十音表をチェス盤に見立て、言葉の移動経路と、どの駒の動きで成立するかを調べるツールです。

- [ルーク語 ツールを開く](https://tatt61880.github.io/RookWord/)
- [「ルーク語」の提案（ダブリングさん）](https://x.com/saikoro2357/status/1517641183841128448)

## 判定例

「いあいぎり」と入力すると、初期設定では濁点を無視し、「い → あ → い → き → り」とたどります。
すべて縦か横の移動なのでルーク語です。クイーンの動きでも成立し、移動距離は合計10マスです。

カタカナや小さい仮名、濁点、伸ばし棒などの扱いは「判定関連設定」で変更できます。表にない文字や除外した文字は「他」として表示し、駒の判定と距離の計算は行いません。

「あ□き」のように1文字だけ「□」にして「□に入る仮名を探す」を押すと、今の設定でルーク語になる仮名を五十音表から探せます。候補を選ぶと空欄に入ります。

「画像を保存」で経路図をPNG画像として保存できます。「共有URLをコピー」で作るURLには、入力内容と設定が含まれます。共有前に内容をご確認ください。

## 主なファイル

- [src/analyze.js](src/analyze.js) に五十音表、初期設定、文字の扱い、駒の移動条件と距離の計算をまとめています。
- [src/analyze-url.js](src/analyze-url.js) が共有URLの生成と読み取りを担当します。設定を追加するときは、[index.html](index.html) のチェックボックスのIDを `options-設定名` とし、`defaultOptions` にも同じ設定名を追加します。
- [src/main.js](src/main.js) が判定結果の表示、SVGでの描画、PNGの保存を担当します。

## 作者欄のロゴ

[X](https://about.x.com/ja/who-we-are/brand-toolkit)、[Bluesky](https://bsky.social/about/support/icons)、[GitHub](https://brand.github.com/foundations/logo) のロゴの権利は各社に帰属します。

## ローカルでの確認

[index.html](index.html) をブラウザで開くと使用できます。

```
npm ci
npm test
npm run lint
```

`npm test` は [判定と共有URLのテスト](tests/analyze.test.js) を実行します。`npm run lint` はJavaScriptとCSSの自動修正・整形を含みます。
`npm run lint:check` はファイルを書き換えずに検査します。GitHub Pages には、整形チェックを含む検査に合格したコミットだけを公開します。

公開版のヘッダーには、配信用のHTMLを生成した日付を日本時間で表示します。日付にマウスを合わせるかタップすると、時刻も確認できます。ローカル版は `LOCAL` と表示します。
