# 実行環境と呼び出し手順

この手順はスキル単体でもプラグイン内でも同じ。スキルの名前やインストール先が付いた絶対パスを推測しない。ローカルの同梱スクリプトを実行できる場合は、そのまま使用する。

## ファイルの場所

`SKILL.md` のあるディレクトリがスキルのルート。この文書のある `references/` や、現在の作業フォルダをルートと取り違えない。

Python実行に必要な配置は次のとおり。

```text
sentence-maze-maker/
  SKILL.md
  scripts/
    run_maze_validator.py
    maze_data_validator.py
    requirements.txt
  references/
    maze-ai-request.schema.json
    maze-ai-result.schema.json
```

入口は `scripts/run_maze_validator.py`。`maze_data_validator.py` を直接起動しても検証CLIにはならない。
入口は自分と同じ場所の検証器と、隣の `references/` のSchemaだけを使用する。利用者の作業フォルダや過去のアップロードにある同名ファイルを代用しない。

### ChatGPTが参照資料をリソースとして提供する場合

SKILLが実ファイルではなくリソースURIとして提供される場合は、そのホストのスキル読取・ファイル取得機能で同梱ファイルを取得する。
Python環境から元の場所を参照できなければ、書き込み可能な作業場所に上記の `scripts/` と `references/` の相対配置を保ってコピーする。コードを要約・再生成せず、取得した内容を保存する。
検証器2本とSchema2本を欠かさない。依存関係を導入する場合は `requirements.txt` も取得する。コピー先の入口を使い、プラグインのルートや別スキルへ依存させない。
利用可能な取得機能では実行用ファイルを取り出せない場合は基盤エラーとして扱い、下記の代替検証・暫定出力へ進む。

## Pythonとコマンド

対応する実行環境はPython 3.10以上と `jsonschema` 4系。確認済みの組み合わせはPython 3.10.6 / jsonschema 4.26.0。
ホストが提供するPython実行ツール、またはその環境の作業規則で指定されたPythonを使う。インストール先、コマンド名、特定OS、入力アップロード先を固定しない。

以下はコマンドの形を示す例。`PYTHON`、`SKILL_ROOT`、`REQUEST`、`CANDIDATE` は文字列をそのまま実行せず、確認済みの実在する実行ファイル・絶対パスへ置き換える。空白を含むパスはシェルの規則に従って引用する。

```text
PYTHON SKILL_ROOT/scripts/run_maze_validator.py check-env
PYTHON SKILL_ROOT/scripts/run_maze_validator.py validate-request REQUEST
PYTHON SKILL_ROOT/scripts/run_maze_validator.py validate-pair REQUEST CANDIDATE
```

Python実行ツールから起動する場合の例（`skill_root` と入力パスは先に特定する）：

```python
import subprocess
import sys
from pathlib import Path

launcher = Path(skill_root) / "scripts" / "run_maze_validator.py"
completed = subprocess.run(
    [sys.executable, str(launcher), "validate-pair", str(request_path), str(candidate_path)],
    capture_output=True, text=True, encoding="utf-8", check=False,
)
print(completed.stdout)
print("exitCode:", completed.returncode)
```

`check-env` は依存関係、Schema、同梱検証器の読込を確認し、実際に選んだパスとバージョンをJSONで返す。request/resultの検証はしない。
依存関係を追加する手段が実行環境で利用可能なら、同じPythonの `-m pip install -r SKILL_ROOT/scripts/requirements.txt` を使える。導入できないことだけを理由に制作を中止しない。スクリプト自身はインストールや外部通信をしない。

## 入出力

利用者が渡した元の依頼ファイルは上書きしない。作業場所はホストが提供する書き込み可能なディレクトリを使う。候補は依頼ごとの作業場所に `maze-ai-result-candidate.json` として保存し、別の依頼のファイルと混同しない。
貼り付けられた依頼を保存するときは、ID・文字列・照合情報を正規化せず内容を保つ。候補もUTF-8 JSONで保存する。
CLIは入力ファイルを読んで標準出力へJSONを返す。結果ファイルの作成や文章の修正はしない。

終了コードは0＝合格、1＝内容不合格、2＝基盤エラー。JSONの `ok`、`infrastructureError` とエラー内容も確認する。
元のランチャーと同様に、JSONの構文エラーやファイル読取失敗も終了コード2になる場合がある。メッセージから入力JSONの不正が判明した場合は、基盤エラーとして無視せず入力を不合格とする。
候補が合格した後に文章・タイトル・IDなどを変えたら、ファイルを更新して全体を再検証する。

## 代替検証

同梱入口が動かなくてもPython自体は使える場合は、そのターンの実際の依頼と候補に対して代替検証する。
同梱Schemaや検証器を取得できる場合はその内容を使用し、既知のUnicode境界やハッシュ方式を独自に「改善」しない。

入力の代替検証で確認すること：

- UTF-8 JSONとして読み込める。
- request Schemaに適合する。
- `documentType` が `maze-ai-request`。
- `projectId`、`mazeRevision`、`requestId`、`contractHash` が存在する。
- スロットのIDと必要文字数、`writingRules`、`creativeRequest` が取得できる。

候補の代替検証で確認すること：

- 両JSONをUTF-8として読み込め、request/resultそれぞれのSchemaに適合する。
- `documentType` と `formatVersion` が正しい。
- `projectId`、`mazeRevision`、`requestId`、`contractHash` が依頼と完全一致する。
- M/W/FとKのID集合が依頼と完全一致する。
- 本文・タイトル・KがNFC正規化済み。各M/W/FのNFC後Unicodeコードポイント数が必要長と一致する。
- 禁止空白・改行・タブ・絵文字など、現行の規則を満たす。タイトルのタブも拒否する。
- タイトルは `titlePolicy` に、M/W/Fの文末はそれぞれの規則に適合する。
- Kは許容される漢字一文字。

内容エラーがあれば該当箇所を直して再検証する。代替検証に合格した候補は返してよい。
Schema検証の依存関係が使えないなど、確認できない項目を確認済みにしない。Python自体や必要な検証機能が利用できなければ、基盤エラーだけで完成候補を捨てず、SKILL.mdに従い未検証の暫定成果物として出力する。
最終的な合否はメーカーに委ねる。暫定状態のためにJSON形式を変えたり、独自フィールドを足したりしない。

## 維持する仕様

データ契約は `1.0.0-draft.2`、`writingRules.ruleSetVersion` は現行どおり。
Pythonとメーカー間のUnicode空白・絵文字・Kの許容差、contractHashのNFC差は保留を維持する。
W/Fの `prefer_omit` の句読点やMの自然な文末に関する警告を、独自に不合格へ引き上げない。
検証器の合格だけで、文章の自然さや分岐の意味的接続を保証したと扱わない。
