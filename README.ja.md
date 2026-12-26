# Admission Rules

チケットを提示した人が今、そのエリアに入れるかを判定するTypeScriptライブラリです。有効期間・空き人数・利用履歴・事前確認をまとめて調べ、入れない場合は**該当する理由をすべて**返します。

[デモを試す](https://takumi-dev.github.io/admission-rules/?lang=ja) · [利用者と活用例](#利用者と活用例) · [使い方](#基本の使い方) · [English](README.md) · [API](src/index.ts) · [サンプル](example/) · [MIT](LICENSE)

![サンプルデータによる操作デモ](docs/demo-ja.png)

## 使用例　定員50人の展示室に、3人組は再入場できる？

定員50人の展示室で、3人組が10時05分に入場し、10時20分に退場しました。10時30分に同じ券で再入場を希望しています。券は有効で、事前説明も受講済み。1日の上限は2回です。

![在場48人では空きが2人分で保留。47人では3人全員が入るとちょうど定員50人。](docs/return-visit.ja.png)

**48人**いると3人を加えて51人になるため、`FULL` です。**47人**なら合計50人で入場できます。ただし、1日の上限を1回にすると、空きがあっても `DAILY_LIMIT` になります。

[デモ](https://takumi-dev.github.io/admission-rules/?lang=ja)で「会場内の人数を48人と47人で切り替える」を押してください。在場48人で上限を1回にすると、`reasons` に `DAILY_LIMIT` と `FULL` が両方入ります。

[docs/index.html](docs/index.html) を保存するとオフラインでも試せます。設定に合わせて変わるサンプルは「コードをコピー」で取得できます。

## 利用者と活用例

| 利用者 | 活用例 |
|---|---|
| 自治体の体育館 | 休館日や利用券の対象曜日に照らして受付可否を判定する。 |
| イベント会社 | 一度退場した来場者が同じ券で当日何回まで入場できるか確認する。 |
| 遊園地 | 入園券の対象エリアと、アトラクションに必要な同伴者の有無を確認する。 |
| 美術館・博物館 | 日時指定券の入場時間帯と展示室の空きを同時に確認する。 |
| 工場見学の担当者 | 見学前の説明を受けていない人に、未確認の項目を案内する。 |

## 導入

Gitからの導入時にTypeScriptをビルドします。実行時の外部依存はありません。アプリに組み込む場合はGitとNode.js 22以上を用意し、ESMのプロジェクトで次を実行してください。

```sh
npm install github:takumi-dev/admission-rules#v0.1.0
```

手元のソースから使う場合は、リポジトリ直下で `npm ci`、`npm pack` の順に実行します。アプリのフォルダで `npm install /path/to/admission-rules-0.1.0.tgz` を実行してください。

## 基本の使い方

**会場のルールを `defineAdmissionPolicy` で作る → 受付ごとに `evaluate` で照合 → `allowed` と `reasons` を表示**

10時から11時まで有効なチケットを、10時30分にもう一度読み取ります。受付では `allowed` を見て、入れない場合は理由を表示します。

導入先のアプリで、次のコードを `example.mts` に保存し、Node.js 22.18以降で `node example.mts` を実行してください。末尾の `// =>` が期待する出力です。

```ts
import { defineAdmissionPolicy } from 'admission-rules';

// 1. すでにいる人数と、これから入る人数を分ける。limit は1日あたりの入場回数。
const headcount = 48;
const partySize = 3;
const limit = 2;

// 2. 会場共通の条件を決める。日付の区切りは日本時間。
const policy = defineAdmissionPolicy({
  capacity: 50, maxEntriesPerDay: limit, timeZone: 'Asia/Tokyo',
  requiredChecks: ['orientation'],
});

// 3. 10時を基準に、分をミリ秒に換算して券の有効期間と履歴を作る。
const opens = Date.parse('2027-04-05T10:00:00+09:00');
const minute = 60000;
const result = policy.evaluate({
  // 券は展示室用。10時から11時直前まで有効で、判定時刻は10時30分。
  ticket: { from: opens, until: opens + 60 * minute, areas: ['gallery'] },
  area: 'gallery', now: opens + 30 * minute,
  // checks は完了済みの項目。ここでは必須の事前説明を受けている。
  occupancy: headcount, partySize, checks: ['orientation'],
  // 10時05分に入って10時20分に退場済み。次が本日2回目の入場になる。
  history: [
    { at: opens + 5 * minute, type: 'in' },
    { at: opens + 20 * minute, type: 'out' },
  ],
});

// 4. 入場を認める場合は OK、保留なら該当する理由をすべて連結する。
console.log(result.allowed ? 'OK' : result.reasons.join(', ')); // => FULL
```

| 条件・確認箇所 | 結果の読み方 |
|---|---|
| `headcount = 48` | 48＋3＝51人で定員超過。結果は `FULL`。 |
| `headcount = 47` | 合計50人。入場上限も2回なので `OK`。 |
| 47人のまま `limit = 1` | 履歴の `in` がすでに1回あるため `DAILY_LIMIT`。 |
| 48人で `limit = 1` | `DAILY_LIMIT, FULL`。人数が減っても、利用回数の制限が残ります。 |

`requiredChecks` は会場が求める項目、`checks` はその人が済ませた項目です。受付では `result.missingChecks` を使えば、次に何を確認すべきか案内できます。判定を呼んでも履歴や在場人数は更新されないので、入場を確定した時点でアプリ側に記録します。

## 特定エリアに独自の同伴条件を加える

```ts
import { defineAdmissionPolicy } from 'admission-rules';
const policy = defineAdmissionPolicy({
  rules: {
    // 楽屋以外なら通す。楽屋の場合だけ同伴者が必要。
    backstageEscort: (r) => r.area !== 'backstage' || r.hasCompanion === true,
  },
});
const decision = policy.evaluate({
  now: 10,
  area: 'backstage',
  ticket: { from: 0, until: 60 },
  history: [],
});

// 今回の申請では hasCompanion がないため、独自ルール名が返る。
if (decision.failedRules[0] !== 'backstageEscort')
  throw Error('同伴者が必要な場合の判定が正しくありません');
```

## 入場を断った理由をすべて表示する

同伴者と本人確認の両方が必要な例です。`hasCompanion: true` と `checks: ['id']` をリクエストに加えると入場できます。`allowed` が真なら `reason` は `null`、拒否なら最初の理由です。画面にすべて表示するときは `reasons`、未確認の項目は `missingChecks`、独自の条件は `failedRules` を使います。

`ticket.revoked` で無効な券を除外し、`ticket.areas` で利用場所を限定できます。`partySize` は省略すると1人です。`maxEntriesPerDay` は `localDate` 当日の入場済み回数 `entriesToday` と比較します。

| 確認する項目 | 拒否の理由 |
|---|---|
| 券と利用場所 | `REVOKED` 無効な券、`AREA` 対象エリア外 |
| 時刻と営業日 | `TOO_EARLY` 開始前、`EXPIRED` 期限切れ、`CLOSED` 休業日 |
| 入退場の履歴 | `ALREADY_INSIDE` 在場中、`NO_REENTRY` 再入場不可、`DAILY_LIMIT` 当日の上限、`INVALID_HISTORY` 未来の記録や入場前の退場など |
| 定員 | `FULL` 空き不足、`UNKNOWN_CAPACITY` 在場人数が不明 |
| その他の条件 | `COMPANION` 同伴者なし、`MISSING_CHECK` 未確認の項目あり、`CUSTOM_RULE` 独自条件を満たさない |

次の例をアプリのフォルダに `example.mts` として保存し、Node.js 22.18以降で `node example.mts` を実行すると、末尾のコメントと同じ結果になります。

```ts
import { defineAdmissionPolicy } from 'admission-rules';

const policy = defineAdmissionPolicy({ requiresCompanion: true, requiredChecks: ['id'] });
const result = policy.evaluate({
  now: 1, area: 'A', ticket: { from: 0, until: 60 }, history: [],
});

// 同伴者と本人確認が両方不足。reasons に2件入る。
console.log(result.allowed, result.reasons.join(',')); // => false COMPANION,MISSING_CHECK
```

## APIと制約

`defineAdmissionPolicy`

時刻と所要時間は0以上の整数（ミリ秒）で指定します。検証済みのチケットとその全履歴を使います。有効期間には開始時刻を含み、終了時刻を含みません。日次の入場回数は現地の午前0時にリセットします。判定だけでは席を確保できません。本人確認は別途行い、入場の記録と同時に条件を再確認してください。

| 設定 | 動作 |
|---|---|
| `timeZone` | 曜日と日次集計に使うIANAタイムゾーン。既定はUTC。 |
| `allowReentry` | falseで日をまたいだ再入場も禁止。 |
| `requireExitBeforeReentry` | 既定はtrue。退場していない場合は再入場を拒否。 |
| `earlyMs` | 開始時刻を指定ミリ秒だけ早めます。 |
| `lateMs` | 終了時刻を指定ミリ秒だけ延ばします。 |
| `capacity` | グループ全員が入れるかを判定。在場人数が不明なら `UNKNOWN_CAPACITY`。 |
| `weekdays` | 現地の営業曜日。日曜0〜土曜6。空配列で全日休業。 |
| `closedDates` | 現地の休業日を `YYYY-MM-DD` で指定。 |
| `rules` | 名前付きの同期判定。trueのみ合格で、組み込み条件による拒否は覆せません。 |
| `history` | 入場管理の範囲ごとに、1枚のチケットの全履歴をエポックミリ秒で指定。 |

## 開発と動作確認

リポジトリ直下で実行します。

```sh
npm ci
npm test
npm run check:examples
npm run example
npm pack --dry-run
```

[デモ](docs/index.html)にはライブラリと[基本例](example/main.ts)が含まれます。変更後は `npm run build` で再生成してください。生成されるTypeScriptの型宣言にも使用例が含まれます。CIで使用例の型検査と基本例・応用例の実行を行います。[開発ガイド](CONTRIBUTING.md)にテストと個人情報の取り扱いをまとめています。
