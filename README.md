# 数式クエスト: Equation Front

`Openfront` の雰囲気を土台にした、数式難易度で殴り合うリアルタイム陣取りゲームのプロトタイプです。

## 現在できること

- `y = x` から試合開始
- 証明ポイントを消費して、`^2`、`sin`、`mol`、`Σ`、`∫`、`lim` などを数式に追加
- 数式難度に応じて前線圧・防衛力・解析精度が上昇
- リアルタイムで中立地帯・敵領土を奪い合う CPU 戦
- 敵の式難度を推定バーで表示し、解析精度が上がるほど誤差が減少
- 敵を全滅させると、その数式を自分の式に吸収
- 難易度 `Oracle` を選ぶと、ローカルの OpenAI プロキシ経由で 1 体の高性能 CPU を使用可能
- 白基調 UI、HQ 強調、凡例、チュートリアルを搭載

## ファイル構成

- `index.html` : 画面全体
- `styles.css` : UI / マップ / バー類
- `app.js` : ゲームループ、戦闘、CPU、ショップ
- `server.py` : 静的サーバー + Oracle CPU 用の OpenAI プロキシ
- `CODE_GUIDE.md` : コードの役割と改造時の入口ガイド
- `auto_commit.ps1` / `auto_commit.cmd` : 自動コミット補助

## まず遊ぶ

ビルドは不要です。以下のどちらかで起動できます。

### 1. すぐ試す

`index.html` をブラウザで開くと、そのまま通常 CPU 戦が遊べます。

### 2. Oracle CPU も使う

```powershell
$env:OPENAI_API_KEY="あなたのAPIキー"
$env:OPENAI_MODEL="gpt-5-mini"
python server.py
```

その後、ブラウザで `http://127.0.0.1:8000` を開いてください。

`OPENAI_MODEL` は省略可能です。省略時は `gpt-5-mini` を使います。

## OpenAI API をつなぐ

1. OpenAI のダッシュボードで API キーを作成
2. PowerShell で `OPENAI_API_KEY` を設定
3. 必要なら `OPENAI_MODEL` を設定
4. `python server.py` を起動
5. ブラウザで `http://127.0.0.1:8000` を開き、難易度を `Oracle` にする

例:

```powershell
$env:OPENAI_API_KEY="sk-..."
$env:OPENAI_MODEL="gpt-5-mini"
python server.py
```

モデル名は、あなたのアカウントで使えるものに変更して大丈夫です。

## 自動コミット

このリポジトリには、変更内容からコミットメッセージを自動生成して、そのままコミットするスクリプトを追加しています。

```powershell
.\auto_commit.ps1
```

または:

```powershell
.\auto_commit.cmd
```

できること:

- `git add -A`
- 変更ファイルと差分からコミットメッセージを自動生成
- `git commit -m "..."`

必要ならメッセージを手動指定できます。

```powershell
.\auto_commit.ps1 -Message "feat: update battle flow"
```

そのまま push までやる場合:

```powershell
.\auto_commit.ps1 -Push
```

## 操作

- 敵または中立の隣接セルをクリック: 前線フォーカスを設定
- マップ上で光る `HQ`: あなたの本拠
- `展開` : 中立地帯の制圧が少し速い
- `堅守` : 防衛が強い
- `突破` : 攻撃寄り。ただし証明ポイントを少し燃やす
- ショップのルーンカードをクリック: 拡大プレビューを開く
- プレビュー内の `この式を追加する` ボタン: 数式を拡張
- `対局設定` : 難易度や人数を変更して再開
- `チュートリアル` : ガイドを再表示

## 改造の入口

仕様をいじる前に `CODE_GUIDE.md` を開くと、どのファイルと関数を見ればいいかをすぐ追えます。

## メモ

- `Oracle` 難易度を選んでも API キーが無い場合は、通常の高難度 CPU に自動フォールバックします。
- この Oracle CPU はローカル試作用です。配布や本番向けでは、鍵の取り扱いを別設計にした方が安全です。
