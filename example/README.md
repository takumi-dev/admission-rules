# Admission Rules example

チケットの有効期間、会場の空き、過去の入退場をもとに、入場できるかを判定します。入れない場合は、受付で説明できるように理由をまとめて返します。

定員50人の展示室に48人いるとき、3人で再入場しようとすると、空きが足りず `FULL` が返ります。会場内の人数を47人に変えると入場できます。さらに1日の入場上限を1回にすると、使用済みのチケットでは再入場できなくなります。

Node.js 22以上でリポジトリ直下から `npm ci && npm run example` を実行します。別のESMアプリでは[日本語ガイド](../README.ja.md)に従ってGitタグから導入し、[main.ts](main.ts)をコピーしてTypeScriptのNodeNextモードで型検査します。[デモ](../docs/index.html)でも同じ計算を試せます。

## English

Check ticket validity, capacity and entry history together. Staff can see every reason a guest needs to wait.

A party of three returns to a gallery with two places left. The decision is `FULL`. Lower the occupancy to 47 and then reduce the daily limit to 1. Inspect every reason before presenting a message.

Run `npm ci && npm run example` from the repository root with Node 22+.
For a separate ESM app, copy main.ts into your app and install this library from the Git tag in the main README. Type-check with TypeScript in NodeNext mode. The playground runs the same calculation.

## Attach a named rule to one area

See [custom.ts](custom.ts) for the integration check. 特定エリアに独自の同伴条件を加える例です。
