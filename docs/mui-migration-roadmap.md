# 編集画面へのMUI導入とコンポーネント設計

## 移行のロードマップ

「移行1〜6」は完了したMUI導入の段階。「機能」の番号は[機能ロードマップ](feature.md)のフェーズに対応する。機能5の作業は①から順に進める。

| 段階 | 対象 | MUIで対応する内容 | 状態 | 関連Issue | 関連PR |
|---|---|---|---|---|---|
| 移行1 | 書類管理 | 書類管理パネルを分離し、6つの操作にButtonを適用。 | 完了 | [#26](https://github.com/roddhie/career-docs-app/issues/26) | [#27](https://github.com/roddhie/career-docs-app/pull/27) |
| 移行2 | 単行入力 | 住所と職歴の会社名にLabeledTextFieldを共用。 | 完了 | [#30](https://github.com/roddhie/career-docs-app/issues/30) | [#31](https://github.com/roddhie/career-docs-app/pull/31) |
| 移行3 | 基本情報・職歴・案件 | 単行入力を展開し、ラベル付きチェック項目をCheckboxFieldに集約。 | 完了 | [#32](https://github.com/roddhie/career-docs-app/issues/32) | [#33](https://github.com/roddhie/career-docs-app/pull/33) |
| 移行4 | 操作パネル・タブ | プロフィール・写真・印刷操作を分け、編集4画面をMUIのタブで切り替える。 | 完了 | [#34](https://github.com/roddhie/career-docs-app/issues/34) | [#35](https://github.com/roddhie/career-docs-app/pull/35) |
| 移行5 | 行操作・画面配置 | RowActionButtonにIconButtonを使い、編集画面の配置をTemplateに集約。 | 完了 | [#36](https://github.com/roddhie/career-docs-app/issues/36) | [#37](https://github.com/roddhie/career-docs-app/pull/37) |
| 移行6 | 帳票と編集幅 | 長文欄とスキル表をMUI化。入力欄の折り返しを帳票に揃える。 | 完了 | [#38](https://github.com/roddhie/career-docs-app/issues/38) | [#39](https://github.com/roddhie/career-docs-app/pull/39) |
| 機能2 | 書類選択欄 | 保存済み書類の選択欄をラベル付きのMUI Selectに移す。 | 完了 | [#48](https://github.com/roddhie/career-docs-app/issues/48) | [#64](https://github.com/roddhie/career-docs-app/pull/64) |
| 機能4 | エラー・警告 | 行数・写真・プレビューの通知に共通のAlertを使う。重要度の判定は各画面が担当する。 | 完了 | [#46](https://github.com/roddhie/career-docs-app/issues/46)・[#47](https://github.com/roddhie/career-docs-app/issues/47) | [#66](https://github.com/roddhie/career-docs-app/pull/66) |
| 機能5① | 上下移動 | 既存のRowActionButtonを組み合わせ、移動方向の読み上げ名と両端の無効状態を共有する。 | レビュー待ち | [#42](https://github.com/roddhie/career-docs-app/issues/42) | [#67](https://github.com/roddhie/career-docs-app/pull/67) |
| 機能5② | 履歴・資格・スキルの編集表 | 表の配置を共有し、履歴の空行切替にToggleButtonを使う。履歴・資格は単行、スキルは帳票幅で折り返す。 | レビュー待ち | [#40](https://github.com/roddhie/career-docs-app/issues/40)・[#41](https://github.com/roddhie/career-docs-app/issues/41) | [#67](https://github.com/roddhie/career-docs-app/pull/67) |
| 機能5③ | 職歴・案件・レイアウトの行操作 | ①の移動部品とMUIの操作ボタンを使う。案件の移動範囲と改ページの関連付けを保つ。 | レビュー待ち | [#43](https://github.com/roddhie/career-docs-app/issues/43)・[#44](https://github.com/roddhie/career-docs-app/issues/44)・[#45](https://github.com/roddhie/career-docs-app/issues/45) | [#67](https://github.com/roddhie/career-docs-app/pull/67) |

## 更新方法

既存UIをMUIに移行するIssueと、その移行に必要な部品共通化のIssueを、対応するフェーズの行に記載する。新機能の実装予定は[機能ロードマップ](feature.md)で管理する。PRを開いたら「関連PR」を記入し、mainへのマージで「完了」にする。完了条件はIssueに、設計判断・レビュー・検証結果は実装PRに記録する。

## 共通部品と印刷の設計方針

- 標準操作にはMUIの部品を直接使う。複数画面で同じラベル付け・値変換・操作制限が必要になったときに共通部品を作る。
- 画面配置を変更する際は、印刷CSSが前提とする帳票とmainの親子関係を確認する。編集UIを印刷から除き、同じサンプルで入力欄の折り返し、履歴書のA4・2ページ、職務経歴書の改ページを照合する。
