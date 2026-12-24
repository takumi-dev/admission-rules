# Admission Rules

有効時間、定員、再入場履歴から入場可否と理由を判定します。

[デモを試す](https://takumi-dev.github.io/admission-rules/) · [英語版とAPI](README.md) · [サンプル](example/) · [MIT](LICENSE)

## 使い方

定員50人で3人を受け入れるには在場47人以下が必要です。1日の上限を1回に変えると再入場を制限できます。

初期値での結果は「空き2人のため3人の申請はFULL」です。

`docs/index.html` はブラウザだけで試せます。アプリに組み込む場合はGitとNode.js 22以上を用意し、ESMのプロジェクトで次を実行してください。

```sh
npm install github:takumi-dev/admission-rules#v0.1.0
```

## 特定エリアに独自の同伴条件を加える

```ts
import { defineAdmissionPolicy } from 'admission-rules';
const policy = defineAdmissionPolicy({
  rules: {
    backstageEscort: (r) => r.area !== 'backstage' || r.hasCompanion === true,
  },
});
const decision = policy.evaluate({
  now: 10,
  area: 'backstage',
  ticket: { from: 0, until: 60 },
  history: [],
});
if (decision.failedRules[0] !== 'backstageEscort')
  throw Error('Expected an escort requirement');
```

チケットの真正性の確認と、同時入場を防ぐ確定処理はサーバー側で行います。日次の集計は指定したタイムゾーンに従います。

リポジトリ直下で `npm ci`、`npm test`、`npm run example` の順に実行すると基本例と応用例を確認できます。
