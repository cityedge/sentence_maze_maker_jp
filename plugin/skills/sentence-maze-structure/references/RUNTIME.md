# 実行方法と正本の受け渡し

## 環境・配置

Node.js 20以上の標準機能のみを使う。Python、Playwright、ブラウザ、npm installは不要。`SKILL_ROOT` はホストから取得したこのスキルの実在位置。出力先は今回専用の書き込み可能なディレクトリにする。

スキルがリソースとして提供される場合は、`scripts/maze_project.cjs`、`scripts/maze_quality.cjs`、`scripts/maze_presets.cjs` と `assets/maze-core.js` をそのまま取得し、同じ相対配置で保存する。カレントディレクトリの同名ファイルや別スキル内のエンジンに置き換えない。`assets/core-source.json` は元コードのSHA-256記録。

```sh
node "SKILL_ROOT/scripts/maze_project.cjs" check-env
node "SKILL_ROOT/scripts/maze_project.cjs" list-presets
node "SKILL_ROOT/scripts/maze_project.cjs" generate --preset compactSquare --output-dir "WORK/01-structure"
```

`check-env` は環境確認だけ。`generate` の合格には構造の検証とF配置後の品質評価が含まれる。ファイル作成・実行が許可されたホストで実行し、自己申告でなく終了コードとJSONレポートを確認する。

## 新規生成

`--output-dir` は必須。`--mode standard|simple-auto` は省略時 `standard`。サイズ省略時は標準が21×21、簡易版全自動が13×17。指定された `--preset` または `--size 横x縦` を優先する。サイズは7プリセットに対応する値だけを受け付け、両方指定する場合は一致が必要。未知のモード、未知のサイズ、矛盾する指定は出力前に拒否する。サイズ選択でモードは変えない。

```sh
node "SKILL_ROOT/scripts/maze_project.cjs" generate --output-dir "WORK/standard-21x21"
node "SKILL_ROOT/scripts/maze_project.cjs" generate --mode simple-auto --output-dir "WORK/simple-13x17"
node "SKILL_ROOT/scripts/maze_project.cjs" generate --mode simple-auto --size 21x21 --output-dir "WORK/auto-21x21"
node "SKILL_ROOT/scripts/maze_project.cjs" generate --mode standard --preset simplePortrait --output-dir "WORK/dialogue-13x17"
```

CLIのモードは既定サイズとレポートの記録を決める。題材のおまかせ・確認省略・最終回答の制御は、起動時の指示を各スキルへ引き継いで行う。CLIだけでAIの文章を生成する機能ではない。`mode` は実行レポートの項目で、正本・依頼・契約ハッシュには追加しない。

任意引数：`--seed`、`--author`、`--project-name`、`--creative-request`。seed省略時は新規発行され、レポートとプロジェクトに残る。プロジェクト名は執筆前の仮題で、完成resultのタイトルが正式な作品名になる。

創作希望を渡す場合、次の形のUTF-8 JSONを実在ファイルとして用意する。既に利用者が指定した希望・制限を保ち、追加の制限は捏造しない。空欄でも有効。

```json
{"requestText":"雨の日の図書館で起こる小さな冒険","contentRestrictions":[]}
```

```sh
node "SKILL_ROOT/scripts/maze_project.cjs" generate --preset compactPortrait --seed "library-01" --creative-request "INPUT/creative.json" --output-dir "WORK/01-structure"
```

`generate` は新しいprojectId、mazeRevision 1、生成された座標を持つ `maze-project` を作り、同時に依頼を発行する。ブラウザ版と生成アルゴリズム、7種類のプリセット、品質判定を共有する。構造が同じでも新規制作のprojectId/requestIdは別になる。

### 完成形の品質評価と再生成

元エンジンによる生成・F配置・構造検証の後に、`maze_quality.cjs` がM/W/Fすべての通路を評価する。M区間の継ぎ目とW入口も描画と同じ通路として数え、壁で隔てられた区間はつながない。KやDは直線を延長しない。

- 横・縦のそれぞれで、軸方向の盤面長の35%以上（切り上げ、最低6マス）の直線を抽出する。
- 隣接する3本以上が、同方向の盤面長の30%以上（切り上げ、最低5マス）にわたって重なる最大領域を調べる。
- 最大領域の面積が盤面全体の10%以上なら `parallel-straights:dense` として不採用にする。単独の長い直線や離れた直線の本数だけでは不採用にしない。

この固定基準は6プリセット各100件の従来合格候補で60/600件（10.0%）、別seedの600件で50/600件（8.3%）を不採用にした。**毎回10%を抽選で捨てる仕組みではない**。プリセットやseedの集まりによって割合は変わり、迷路全般の主観的な良さを保証する評価でもない。

不採用なら設定を維持してseedだけを変え、F配置から評価までを繰り返す。初回を含め最大8回。依頼JSONは採用候補が決まってから発行する。8回とも不合格なら終了コード2、`quality:exhausted` と診断レポートを標準出力へ返し、プロジェクト・依頼ファイルは作らない。品質基準を無効にした代替出力は行わない。生成・構造検証そのもののエラーは品質再試行の対象にしない。

新規生成のレポートには `quality.version`（`parallel-straights-v1`）、`requestedSeed`、`acceptedSeed`、`attemptCount`、全候補の評価値・該当領域・理由を記録する。`seed` と正本の `maze.generation.seed` は**採用した候補の実seed**。同じ品質評価版・プリセット・入力seedなら再試行を含めて配置を再現でき、採用seedを指定すれば採用配置を直接再現できる。元版の同じ入力seedが不採用になる場合は配置が変わる。

品質評価は新しい `generate` の候補選択だけに適用し、既存正本の `prepare`・`integrate`・描画では再生成しない。品質レポートの項目をproject/request/resultのSchemaや契約ハッシュへ加えない。

## プロジェクトから再開

```sh
node "SKILL_ROOT/scripts/maze_project.cjs" prepare --project "INPUT/current.maze-project.json" --output-dir "WORK/02-prepared"
```

契約は現在の正本の `creativeRequest`、`writingRules`、座標から得られる `slots` で組み立てる。ハッシュは元メーカーの `stableStringify` とSHA-256。NFCへの独自変換はしない。

- `aiState.lastRequest` と現在の契約が一致：元のrequestId・contractHash・createdAtを保って依頼JSONを復元する。プロジェクト内容は変わらない。
- 依頼記録なし：新規発行し、出力するプロジェクトへ記録する。既存の文章・取込記録は出力コピーから外す。
- 依頼記録が古い／不正：不合格。条件変更が利用者の意図である場合に限り、下記で新規発行する。

```sh
node "SKILL_ROOT/scripts/maze_project.cjs" prepare --project "WORK/changed-copy.maze-project.json" --renew-request --output-dir "WORK/03-renewed"
```

`--renew-request` は契約内容を変更するオプションではない。変更済み正本から新しいrequestIdを発行し、旧文章・取込記録を出力コピーから外す。正本の構造・描画設定・希望を勝手に変更しない。原本は上書きしない。

## 完成結果を正本に取り込む

```sh
node "SKILL_ROOT/scripts/maze_project.cjs" integrate --project "WORK/01-structure/maze.maze-project.json" --result "WORK/candidate/maze-ai-result.json" --request "WORK/01-structure/maze-ai-request.json" --output-dir "WORK/04-written"
```

`--request` は任意。指定時は正本から復元した依頼との完全一致を確認する。どちらの場合も正本の契約と依頼記録が有効であることを確認し、元メーカーの `validateAiResult` と `integrateAiResult` で本文を照合・取り込む。新しい依頼を勝手に発行して不一致を通すことはない。タイトルのタブ、区間ID・文字数・禁止文字を含め、従来のJS規則を使う。

文章生成スキルは取り込み前に現在のrequestと候補をPython検証する。Pythonが使えない場合の候補出力は維持し、この取り込みの成否はJSで判定する。PythonとJSのUnicode等の保留差は統一しない。

取り込み後は `WORK/04-written/maze.maze-project.json` が正本。描画スキルにこのファイルを渡せば、別途resultを添付せずに描画できる。変更前の正本へ戻って処理を続けない。

## 出力と境界

| コマンド | 成功状態 | ファイル |
| --- | --- | --- |
| generate | generated | プロジェクト、依頼、レポート |
| prepare | prepared | プロジェクト、依頼、レポート |
| integrate | integrated | プロジェクト、依頼、実際に取り込んだ結果、レポート |

ファイル名は `maze.maze-project.json`、`maze-ai-request.json`、`maze-ai-result.json`、`project-report.json`。レポートの `files` は実在パス。正本と依頼の識別子、生成seed、実際の容量、依頼を新規発行したか、旧文章を外したかを確認できる。

終了コードは0=その処理に成功、1=入力・照合不合格、2=環境・読込・保存等の実行エラー。既存出力は上書きしない。途中成果物があるエラーを成功として扱わず、新しい作業先で原因に対応する。各工程の入力原本は保持する。

project/request/resultの既存formatVersionはすべて `1.0.0-draft.2` のまま。レポートは実行結果の補助情報で、執筆方針やプロジェクトデータの第二の正本ではない。会話を再開するときは最後のプロジェクトを使い、会話の記憶からID・ハッシュを復元しない。未執筆の相談メモは、必要なら利用者へ短く示して再開時に引き継ぐ。
