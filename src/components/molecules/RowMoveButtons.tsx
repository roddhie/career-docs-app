import RowActionButton from '../RowActionButton'

type Props = {
  rowLabel: string
  index: number
  total: number
  onMove: (direction: -1 | 1) => void
  disabled?: boolean
}

export function RowMoveButtons({ rowLabel, index, total, onMove, disabled }: Props) {
  return (
    <>
      <RowActionButton action="up" rowLabel={rowLabel} disabled={disabled || index <= 0} onClick={() => onMove(-1)} />
      <RowActionButton action="down" rowLabel={rowLabel} disabled={disabled || index >= total - 1} onClick={() => onMove(1)} />
    </>
  )
}
