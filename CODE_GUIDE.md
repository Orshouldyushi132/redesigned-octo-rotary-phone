# Code Guide

変更時の入口として使うためのガイドです。大きく直す前に、このファイルと実コードを見比べる想定です。

## ファイル構成

- `index.html`
  画面の土台です。ヘッダー、マップ、HUD、ショップ、チュートリアル、ショップ拡大プレビューを配置しています。

- `styles.css`
  見た目担当です。白基調テーマ、マップセル、バー、モーダル、ショッププレビュー、チュートリアルのスタイルが入っています。

- `app.js`
  メインのゲームロジックです。数式強化、マップ制圧、CPU、UI描画、チュートリアル、ショッププレビューをすべて管理しています。

- `server.py`
  ローカルサーバーです。静的ファイル配信と、Oracle CPU 用の OpenAI API プロキシを持っています。

- `auto_commit.ps1`
  変更を自動ステージングし、コミットメッセージを生成してコミットするスクリプトです。

## `app.js` の見どころ

### 1. 定数とデータ定義

- `GRID`
  マップサイズです。

- `STANCES`
  `展開` / `堅守` / `突破` の戦術補正です。

- `DIFFICULTY_PRESETS`
  CPU 難易度ごとの編成です。

- `RUNE_CATALOG`
  ショップで追加できる記号や関数の一覧です。
  コスト、説明、攻撃補正、防御補正、解析補正、式への適用方法を持っています。

### 2. 初期化

- `init()`
  全体の起動処理です。
  DOM 参照、マップ生成、イベント登録、初期 UI、チュートリアル表示まで行います。

- `cacheDom()`
  画面上の主要要素を `dom` にキャッシュします。
  新しい UI を追加したら、まずここに参照を増やします。

- `bindDomEvents()`
  ボタンやショップ、チュートリアル、ショッププレビューのイベントをつなぎます。
  クリックしても何も起きないときはここを最初に見ます。

### 3. 試合開始とブートストラップ

- `startMatch()`
  新しい試合を開始します。
  プレイヤー生成、セル生成、初期配置、初期ステータス反映、試合ループ開始を担当します。

- `applyQueryBootstrap()`
  デバッグ用の URL クエリを処理します。
  `autostart`、`autobuy`、`autofocus`、`simulate`、`previewrune` に対応しています。

### 4. ゲームループ

- `gameLoop()`
  毎フレーム呼ばれる中核です。
  経済、CPU、戦闘、敵式推定、勝敗判定を進めます。

- `stepEconomy(dt)`
  証明ポイントの自然増加を処理します。

- `stepAi(dt)`
  CPU の思考周期を進め、通常 AI または Oracle AI を動かします。

- `stepBattle(dt)`
  領地制圧の本体です。
  各セルの圧力、守備、安定度減少、占領処理を行います。
  「空白マスが取れない」調整は主にここです。

- `computePressureContribution(...)`
  1 マスから隣接セルへ送る圧力の計算です。
  中立補正や前線フォーカス補正もここに集約しています。

- `captureCell(cell, attackerId)`
  セルが占領された瞬間の処理です。

### 5. 数式とショップ

- `buyRune(player, runeId, silent)`
  記号や関数を式に追加する処理です。
  購入しても式が変わらないときは、まずここを確認します。
  追加後の式ハイライトもここから始まります。

- `calculateFormulaProfile(...)`
  数式から難度、攻撃、防御、解析などを算出します。

- `renderShopPanel()`
  通常のショップ一覧を描画します。

- `openShopPreview(runeId)`
  ショップ項目クリック時に、拡大プレビューを開きます。

- `renderShopPreview()`
  拡大プレビューの内容を作ります。
  追加後の式、能力差分、マップのスナップショットを表示します。

### 6. マップ操作と UI

- `onCellClick(cellId)`
  マップクリック時の処理です。
  前線フォーカスの設定、無効クリック時のメッセージなどを扱います。

- `renderBoard()`
  マップセルの色、HQ、ターゲット、脅威表示を更新します。

- `renderMapMeta()`
  本拠カード、攻め先カード、ショップサマリーの上部 UI を更新します。

- `renderPlayerPanel()`
  自分の式、トークン、バー類を更新します。
  「購入後に式が光る」見た目もここで切り替えています。

- `renderEnemyPanel()`
  敵の式難度推定 UI を更新します。

- `renderHoverCard()`
  セル情報の詳細カードを更新します。

### 7. チュートリアル

- `openTutorial()`
  チュートリアルを開きます。

- `renderTutorial()`
  現在ステップに応じた文言とハイライトを更新します。

## `server.py` の見どころ

- `MathQuestHandler.do_GET()`
  静的ファイル配信と `/api/oracle-status` を返します。

- `MathQuestHandler.do_POST()`
  `/api/oracle-turn` を受けて Oracle CPU の判断を返します。

- `ask_oracle(snapshot)`
  OpenAI Responses API に送る内容を組み立てます。

- `post_openai(payload)`
  OpenAI API に実際に POST します。

## 変更のコツ

- UI を追加する:
  `index.html` に要素追加 → `cacheDom()` に参照追加 → `render...()` に反映。

- ショップの仕様を変える:
  `RUNE_CATALOG`、`buyRune()`、`renderShopPanel()`、`renderShopPreview()` を見る。

- 領地制圧のテンポを変える:
  `stepBattle()` と `computeDefensePreview()` を見る。

- CPU を強く/弱くする:
  `DIFFICULTY_PRESETS` と `AI_PROFILES` を調整する。

- Oracle AI を変える:
  `server.py` の `ask_oracle()` と `app.js` の `maybeRequestOracleMove()` を見る。
