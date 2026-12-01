# 編集画面へのMUI導入とコンポーネント設計

履歴書・職務経歴書をブラウザで編集し、A4のPDFとして提出できるアプリの移行記録。編集時の操作にはMUIを取り入れ、入力欄の文字幅・スキル表の列幅・印刷時の改ページは、同じサンプル書類を使って検証する。2026年12月1日時点で全6段階が main に反映されている。

## 移行のロードマップ

| 段階 | 状態 | 対象と設計判断 | 完了を判断する操作 |
|---|---|---|---|
| 1. 書類管理 | 完了 | MUIとEmotionを導入。AppからDocumentManagementPanelを抽出し、6つの操作にMUI Buttonを採用 | 一覧ではAを選択し、編集中のBを保存するとBのJSONだけが更新される |
| 2. 単行入力の共有 | 完了 | 住所と職歴の会社名にLabeledTextFieldを導入し、文字列を返すpropsを共通化。[Issue #30](https://github.com/roddhie/career-docs-app/issues/30) · [PR #31](https://github.com/roddhie/career-docs-app/pull/31) | 別連絡先や別の職歴に影響せず、保存・再読込後も正しい項目に値が残る |
| 3. 入力部品の展開 | 完了 | 基本情報と職歴・プロジェクトの単行入力に展開し、ラベル付きチェック項目をCheckboxFieldにまとめた。[Issue #32](https://github.com/roddhie/career-docs-app/issues/32) · [PR #33](https://github.com/roddhie/career-docs-app/pull/33) | ラベルのクリックとキーボードで操作でき、チェックによる表示・無効状態の切り替えと改ページ指定が機能する |
| 4. パネルとタブ | 完了 | 共通プロフィール、顔写真、印刷操作をパネル単位に分割。EditorTabsが4タブの選択を通知。[Issue #34](https://github.com/roddhie/career-docs-app/issues/34) · [PR #35](https://github.com/roddhie/career-docs-app/pull/35) | 写真の再選択、プロフィールからの新規作成、印刷エラーと警告の区別、タブをまたぐ編集内容の保持を確認 |
| 5. 行操作と画面配置 | 完了 | RowActionButtonにIconButtonを導入。DocumentWorkspaceTemplateに画面配置を集約。それぞれ別の差分で確認。[Issue #36](https://github.com/roddhie/career-docs-app/issues/36) · [PR #37](https://github.com/roddhie/career-docs-app/pull/37) | 行ごとの読み上げ名・移動制限が正しく、印刷時は選択した帳票だけが表示される |
| 6. 帳票との照合 | 完了 | 全タブ共通の編集幅を設け、狭い画面はページ全体を横スクロールする。長文欄・スキル表をMUI化して帳票と同じ折り返しに揃え、履歴の内容欄を単行化した。[Issue #38](https://github.com/roddhie/career-docs-app/issues/38) · [PR #39](https://github.com/roddhie/career-docs-app/pull/39) | 画面幅を変えても折り返しが同じで右端まで操作できる。列幅変更が帳票に反映され、履歴書はA4・2ページ、職務経歴書は指定位置で改ページされる |

## 第1段階で確認できたこと

書類管理では「編集中のファイル」と「一覧で選んだファイル」が異なる場合がある。保存は前者、読み込みと削除は後者を対象とする。Appがこれらの状態とファイル操作を管理し、DocumentManagementPanelは表示用の値と操作コールバックを受け取る。MUI Buttonは直接利用し、画面固有の判断はパネルとAppに置いた。

この段階では従来のボタンCSSから .MuiButton-root を除外した。将来IconButtonを導入する際は、従来の余白や枠線がアイコン用ボタンに適用されるかを確認する。PRにはLint・ビルドとChromeでのファイル操作の検証結果がある。[Issue #26](https://github.com/roddhie/career-docs-app/issues/26) · [PR #27](https://github.com/roddhie/career-docs-app/pull/27)

## 第2段階の実装とレビュー

1. **変更前を記録する。** サンプル書類に現住所・別連絡先と2件の職歴を入力し、広い画面と狭い画面で住所欄・会社名欄の配置を記録する。
2. **入力の契約を決める。** `src/components/molecules/LabeledTextField.tsx` を作り、MUI TextFieldにラベルと値を渡す。必須propsは `label: string`、`value: string`、`onChange: (value: string) => void`。呼び出し元が無効化と配置を指定できるようにする。
3. **2つの親から利用する。** ResumeEditor内のAddressEditorでは、受け取った文字列で郵便番号・住所・ふりがなのうち該当項目を更新する。CareerEditorでは職歴IDを使って該当する会社名を更新する。この境界により、入力部品を保存先や書類全体の型から独立させる。
4. **配置を検証する。** 現行CSSの `.resume-address-fields > label:last-child` はふりがなの全幅配置、`.career-company-fields > label:first-child input` は会社名の文字幅・サイズ・太字を担う。MUI化で直下要素が変わるため、用途を表すクラスを起点に配置と文字組みを指定する。未移行の入力欄も並べて確認する。

| 確認操作 | 期待結果 |
|---|---|
| 現住所と別連絡先に異なる値を入れ、先頭が0の郵便番号を保存・再読込する | 2つの住所が独立し、先頭の0が残る |
| 2件目の職歴の会社名だけを変える | 1件目の会社名と応募先企業名がそのまま残る |
| 画面幅を変え、ラベルをクリックする | ふりがな欄が全幅を使い、会社名と雇用形態が重ならず、対応する入力欄にフォーカスする |
| 同じサンプルで両帳票をプレビューする | 住所・会社名が正しい帳票に反映され、履歴書がA4・2ページに収まる |

## 今後の設計判断と記録方法

- **共通化の単位。** 標準操作はMUIの部品を直接使う。複数画面で同じ値変換やラベル付けを行う場合にアプリの部品としてまとめる。Atomic Designの分類はその部品が利用者に提供する操作で判断する。
- **印刷との境界。** 画面配置をTemplateへ移す際は、帳票をmain直下に配置する。現行の印刷CSSはこの親子関係で編集UIと帳票の表示を切り替えている。
- **更新のタイミング。** 各段階のIssueを作り、ローカルブランチで実装する。PRには設計判断、Lint・ビルドの結果、Chromeで実際に確認した操作を記載する。マージ時に表の状態と該当PRへのリンクを更新すれば、計画から実装・検証までたどれる。
