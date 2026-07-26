# GPT CHANGELOG

## v1.0.0

- 正式公開版としてバージョン表記を統一
- 生成・検証ロジックはv1.0.0-rc.1から変更なし
- Knowledgeの5ファイルはv1.0.0-rc.1から変更なし
- InstructionsはVersion行以外、alpha.2.1から変更なし

## v1.0.0-rc.1

- 生成・検証ロジックはalpha.2.1から変更なし
- `GPT_INSTRUCTIONS_rev.txt` を `GPT_INSTRUCTIONS.txt` へ改名
- InstructionsのVersion行をrc.1へ更新
- READMEとGPT_CONFIGURATIONの表記を統一
- Knowledgeの5ファイルはalpha.2.1から変更なし

## v1.0.0-alpha.2.1

- 入力JSON不合格と検証基盤エラーを区別
- 検証基盤エラーだけでは制作・JSON出力を停止しない
- 参照バリデーターの複数の公開関数名を探索
- 必要に応じてPythonによる代替検証を行う
- 最終的な取込可否はアプリ側検証を正とする

## v1.0.0-alpha.2

- Knowledge平坦配置対応ランチャーを追加
- 完成サンプルJSONをKnowledge対象から除外
- 現在のrequestと候補ファイルそのものを検証対象として固定
