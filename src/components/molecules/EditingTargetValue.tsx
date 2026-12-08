/** @file 書類選択欄のラベルと未保存バッジを共通の配置で表示する。 */
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'

/** 選択中の書類名の右端、開閉アイコンの手前に未保存バッジを配置する。 */
export function EditingTargetValue({ label, dirty }: { label: string; dirty: boolean }) {
  return (
    <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</Box>
      {dirty && (
        <Chip component="span" label="未保存" size="small" sx={{ flexShrink: 0, height: 20, bgcolor: 'grey.200', color: 'grey.800' }} />
      )}
    </Box>
  )
}
