# 文章迷路メーカー ファイル形式ガイド

この文書は、文章迷路メーカーが保存・読込する主要ファイルの役割を説明します。

## 形式一覧

| 形式 | documentType | formatVersion | 用途 |
|---|---|---|---|
| `*.maze-project.json` | `maze-project` | `1.0.0-draft.2` | 作業状態の完全保存 |
| `*.textmaze` | `text-maze-data` | `1.0.0-draft.2` | 作品の構造と文章の受け渡し |
| `*.maze-ai-request.json` | `maze-ai-request` | `1.0.0-draft.2` | 文章生成スキルへの文章生成依頼 |
| `*.maze-ai-result.json` | `maze-ai-result` | `1.0.0-draft.2` | 文章生成スキルからの文章生成結果 |
| `*.textmaze-generations` | `text-maze-generation-presets` | `1.0.0` | 迷路生成ユーザープリセット集 |
| `*.textmaze-writings` | `text-maze-writing-presets` | `1.0.0` | 文章作成ユーザープリセット集 |
| `*.textmaze-designs` | `text-maze-design-presets` | `1.0.0` | デザインユーザープリセット集 |
| `*.png` | なし | なし | 完成画像 |

すべてのJSON系ファイルはUTF-8です。

---

## 完全プロジェクト `maze-project`

### 目的

作業を保存し、後で同じ状態から再開するための形式です。

### 保存する主な情報

- プロジェクトIDと名称
- 作成アプリとバージョン
- 作成日時・更新日時
- 迷路のrevision
- 生成アルゴリズム、シード、全生成パラメータ
- M、W、F、K、Dの構造と座標
- 創作希望と内容制限
- 文章規則
- タイトルと各区間文章
- 作者
- 色、フォント、タイトル、作者、出入口、PNG倍率
- 最後のAI依頼とAI結果取込情報

### 保存名

```text
プロジェクトID.maze-project.json
```

プロジェクトIDは半角英数字、ピリオド、アンダースコア、ハイフンを使用します。

### Schema

```text
schemas/maze-project.schema.json
```

Schemaに加えて、セル連続性、盤面被覆、文章文字数などをアプリ内で検証します。

---

## 文章迷路データ `.textmaze`

### 目的

作品の意味的内容だけを保存・交換する軽量形式です。

### ルート構造

```json
{
  "documentType": "text-maze-data",
  "formatVersion": "1.0.0-draft.2",
  "title": "作品タイトル",
  "author": "作者",
  "maze": {
    "grid": {},
    "structure": {},
    "layout": {}
  },
  "text": {
    "textBySegment": {},
    "decorationTextById": {}
  }
}
```

### 保存する情報

- タイトル
- 作者
- 盤面サイズ
- M、W、F、K、Dの構造と座標
- 入口と出口
- M、W、Fの文章
- Kの漢字

### 保存しない情報

- プロジェクトID
- 日時
- シードと生成条件
- 創作希望と内容制限
- AI依頼・結果の管理情報
- デザイン、色、フォント
- PNG出力倍率

### タイトルと作者

- タイトル: NFC正規化後2～40コードポイント
- 作者: 0～80コードポイント
- 改行・タブ禁止

### ファイル名

```text
タイトル(作者).textmaze
タイトル.textmaze  // 作者が空欄の場合
```

### 文字数

各M・W・FのNFC正規化後Unicodeコードポイント数は、対応するセル数と完全一致します。

### Schema

```text
schemas/text-maze-data.schema.json
```

---

## AI依頼 `maze-ai-request`

### 目的

文章生成スキルへ、文章作成に必要な契約情報だけを渡します。

### 主な情報

- `projectId`
- `mazeRevision`
- `requestId`
- `contractHash`
- 作成日時
- 創作希望と内容制限
- 文章規則
- Mの順序と必要文字数
- Wの分岐元と必要文字数
- Fの必要文字数
- KのID

迷路のセル座標、壁、色、フォント、シードは渡しません。

### 照合情報

`requestId` と `contractHash` により、AI結果が現在の迷路と創作条件に対応するかを確認します。

迷路再生成、創作希望変更、内容制限変更などで契約が変わると、以前のAI結果は使用できません。

### Schema

```text
schemas/maze-ai-request.schema.json
```

---

## AI結果 `maze-ai-result`

### 目的

文章生成スキルが生成したタイトルと文章をアプリへ戻します。

### 主な情報

- requestからコピーした照合情報
- `contentDesign`
- タイトル
- M、W、Fの区間別文章
- Kの漢字装飾

### アプリでの検証

- 照合情報の完全一致
- ID集合の完全一致
- 各区間の文字数
- NFC
- 禁止文字
- タイトル規則
- 漢字一文字
- 文末規則

### Schema

```text
schemas/maze-ai-result.schema.json
```

### 文章迷路エディターでの扱い

付属の `editor/index.html` は、作業途中やエラーを含む内容も同じ `maze-ai-result` オブジェクトとして保存します。独自の下書きデータ形式は使用しません。

- 検証済み: `<projectId>.maze-ai-result.json`
- エラーあり: `<projectId>.maze-ai-result.draft.json`

`.draft.json` はファイル名による作業中表示であり、内部構造は `maze-ai-result` と同じです。メーカー本体はファイル名ではなく内容を検証し、不合格のresultを取り込みません。

エディターの**本体確認用JSON**も標準の `maze-ai-result` です。独自プロパティは追加されず、クリップボードへのコピーだけを行います。


---

## 迷路生成プリセット集

### 拡張子

```text
.textmaze-generations
```

### 構造

```json
{
  "documentType": "text-maze-generation-presets",
  "formatVersion": "1.0.0",
  "presets": {
    "プリセット名": {
      "width": 21,
      "height": 21,
      "mainTarget": 205,
      "branchCount": 6,
      "branchMin": 16,
      "branchMax": 40,
      "targetDensity": 88,
      "irregularity": 100,
      "fillUnused": true,
      "fillerMin": 2,
      "fillerMax": 36,
      "qualityAttempts": 120
    }
  }
}
```

シードは保存しません。

値の範囲は `USER_GUIDE.md` の「迷路詳細設定」を参照してください。

---

## 文章作成プリセット集

### 拡張子

```text
.textmaze-writings
```

### 構造

```json
{
  "documentType": "text-maze-writing-presets",
  "formatVersion": "1.0.0",
  "presets": {
    "プリセット名": {
      "requestText": "作りたい文章の希望",
      "contentRestrictions": [
        "暴力的な表現を使わない"
      ]
    }
  }
}
```

迷路、タイトル、作者、シード、文章生成スキル結果は保存しません。

---

## デザインプリセット集

### 拡張子

```text
.textmaze-designs
```

### 保存対象

- 外側・内側背景色と透過
- 壁、本文、出入口の色
- 本文フォント、太さ、サイズ
- タイトル色、フォント、太さ、サイズ、位置、表示
- 作者色、フォント、太さ、サイズ、位置、表示

次は保存しません。

- 作品タイトルと作者名
- 出入口外壁の開閉
- PNG出力倍率
- 迷路構造と文章

---

## PNG

PNGは現在のデザインを描画した完成画像です。

```text
タイトル(作者).png
タイトル.png
```

PNGからプロジェクトや文章データを復元することはできません。編集可能なデータとしてプロジェクトJSONも保存してください。

---

## 後方互換性

### 旧v0.5.0プロジェクト

読込時のみv1へ変換します。再保存は `maze-project 1.0.0-draft.2` です。

### `.textmaze 1.0.0-draft.1`

読込時のみdraft.2へ変換します。再保存はdraft.2です。

旧形式への書き出しは行いません。

---

## v2.0.0 での扱い

製品とファイルのバージョンは独立しています。ブラウザとスキルの正本は `maze-project` で、座標・生成条件・表示設定と発行済み依頼の記録を保持します。描画を依頼する場合は依頼発行後の正本を使います。依頼JSONや結果だけから失われた座標を復元することはできません。

簡易版の `presetId` は `simplePortrait` です。品質判定の採用シードは既存の `maze.generation.seed` に格納し、判定履歴は正本に追加しません。取り込み時は既存配置を再評価しません。ブラウザ版の手動設定とユーザープリセットも引き続き使用できます。

出力HTMLとPNGは閲覧・印刷用です。単体HTMLには問題だけでなく答えや構造を表示するためのデータも含みます。再編集用にはプロジェクトを別途保存してください。

`samples/ai-exchange/` のペアは `samples/sample-maze-project.json` に対応しています。簡易版の完成例は `samples/simple.maze-project.json` と `samples/simple.textmaze` です。
