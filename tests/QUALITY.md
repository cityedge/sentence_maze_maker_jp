# 完成形の直線密集評価

ブラウザ版と構造スキルの新規生成が対象。初回の測定は構造スキル1.2.0／プラグイン0.10.0で実施。評価版は `parallel-straights-v1`。元メーカーのエンジンとプリセットを保持し、F配置と構造検証が済んだ候補に追加フィルターを適用する。[具体的な評価・再生成規則](../plugin/skills/sentence-maze-structure/references/RUNTIME.md#完成形の品質評価と再生成)は配布スキルにも含める。

## 基準の調整と独立確認

既存6プリセットを等数で使い、各100件を生成。既存の構造検証に合格した候補を母集団にした。調整用seedは `quality-calibration-0`〜`99`、独立確認用seedは `quality-holdout-0`〜`99`。一つのseedで元エンジンが内部選抜した、F配置済みの完成候補を1件と数える。内部の試作候補数は母数に入れない。

調整用600件で約10%を除く境界として、最大の直線密集領域／盤面面積が0.10以上を不採用にした。その後に独立確認用600件で確認し、基準を変更していない。これは形状に基づく固定基準であり、不採用率を一定に保つ抽選・割当ではない。

| プリセット | 調整用 不採用/100 | 独立確認 不採用/100 |
| --- | ---: | ---: |
| compactLandscape | 4 | 4 |
| standardLandscape | 7 | 9 |
| compactSquare | 9 | 5 |
| standardSquare | 18 | 16 |
| compactPortrait | 9 | 3 |
| standardPortrait | 13 | 13 |
| 計 | 60/600（10.0%） | 50/600（8.3%） |

両群計1,200件の初回不採用は110件（9.2%）。同じ設定を保った再生成により、全1,200件が初回を含め最大5回で合格した（実装上限8回）。形による分布差があるため、各プリセットで一律10%になる保証はしない。文字数・接続・非重複等の従来検証も通している。

再現コマンド（リポジトリルート、新しい出力先を指定）:

```powershell
node tests/quality_benchmark.cjs --count 100 --output-dir output/sentence-maze-quality/recheck
```

候補ごとの全試行記録、プリセット別集計、不採用と採用後の代表プロジェクトを出力する。現行版の既定実行は簡易版を含む7種。元の測定と比較するときは簡易版を除く6種を集計する。生成物は配布ZIP・Git管理対象に含めない。

## 回帰で守る挙動

`quality_regression.cjs` はFだけでできる密集、孤立した長い直線、散在する直線、壁による分断、縦横転置・反転、M継ぎ目・W入口、実在するF配置前後の差、seed維持・再試行・上限・構造エラー時の停止、既存作品と契約の保持を確認する。例として `standardLandscape / quality-calibration-0` はFを除いた評価値0.06964、完成形0.1375となり、完成形でのみ不採用になる。

`test_structure.py` は実CLIで不採用から再生成されること、元の入力seedと採用seedのどちらでも配置を再現できること、実seed・診断の保存、既存Schemaとの整合性を確認する。使い捨てコピーのエンジンを常に単調な候補を返す状態にする試験では、上限8回で未完成の診断を返し、正本・依頼を保存しないことも確認する。`project_pipeline.py` は単独ZIPで再生成を経た正本を使い、依頼復元・本文検証・取り込み・ブラウザなしのPNG/HTML出力まで通す。

```powershell
node --test tests/quality_regression.cjs
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -p "test_*.py" -v
```

通常のPython回帰からもNodeの品質回帰を呼ぶ。1,200件の集計は毎回の単体テストには含めず、評価基準や生成エンジンを変更するときに再実行する。文章の自然さや迷路の難しさ全般は、この評価の対象ではない。


## 13×17の簡易版追加（プラグイン0.11.0）

`simplePortrait` は221マス、正解文目標100字、分岐3本、W12〜36字、F2〜24字。他の生成設定と品質基準は維持。簡易版の設定比較では3分岐・4分岐・正解文105字の3構成を各100件生成し、いずれも生成可能なことを確認した。日々の軽い作品として、分岐を3本、正解文を約100字にした。

採用設定を `quality-calibration-0..199` と `quality-holdout-0..199` で追加確認。初回不採用は3/200件（1.5%）と7/200件（3.5%）、合計10/400件（2.5%）。全400件が2回以内に合格した。既存6種で調整した密集領域の面積基準をそのまま使い、小さい盤面で不採用率を10%に合わせるための引き締めは行っていない。

```powershell
node tests/quality_benchmark.cjs --preset simplePortrait --count 200 --output-dir output/sentence-maze-quality/simple-recheck
```

記録は `output/sentence-maze-quality/simple-verified-v1/quality-benchmark.json`。プリセット追加はスキル側のカタログで行い、元アプリと同梱エンジンのバイト列は維持する。モード・インライン提示の試験は通常の回帰と `project_pipeline.py` に含め、ホストでの会話・画像表示は `ACCEPTANCE.md` の実機確認に分ける。

v0.11.0の回帰は53件成功（Node品質回帰12件を内部実行）。プラグイン7プリセット、単独スキル、簡易版全自動の既定・別サイズの計10経路で、ZIP展開→生成→Python本文検証→JS取り込み→ネイティブPNG/HTML→インライン返答整形を確認した。記録は `output/sentence-maze-project-pipeline/run-lt1n22l8/pipeline-cases.json`。未検証・欠落PNGの成功扱い拒否、画像表示不可時のリンク代替、要求時のみのデータリンクも別途試験している。

[簡易版の制作例「笑い声の郵便」](../images/simple.png)は13×17、M99字、3分岐。対応する[プロジェクト](../samples/simple.maze-project.json)も収録した。

## v2.0.0 の再確認

各サイズを調整用100件、別シード100件で確認した。旧6種では上表の初回不採用数が全サイズで一致した。簡易版は2件と5件。7種合計では117/1,400件で再試行し、全件が最大5候補で合格した。上限は8候補のまま。既存6種の初回配置は `studio_regression.cjs` でv1公開版の固定シードとも照合する。
