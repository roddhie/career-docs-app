/**
 * @file 書類の日付や日付付きメモに使う、端末のローカル日付を整形する。
 */

/** Dateのローカル年月日を、入力欄とJSONで共用できるYYYY-MM-DD形式に変換する。 */
export function formatLocalDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
