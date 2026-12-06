import type { ReactNode } from 'react'
import './EditableTable.css'

export type EditableTableColumn<Row> = {
  key: string
  heading: ReactNode
  width?: string
  cellClassName?: string
  render: (row: Row, index: number) => ReactNode
}

type Props<Row extends { id: string }> = {
  label: string
  className?: string
  columns: readonly EditableTableColumn<Row>[]
  rows: readonly Row[]
  actions?: {
    move: (row: Row, index: number) => ReactNode
    edit: (row: Row, index: number) => ReactNode
    addFirst: ReactNode
  }
}

export function EditableTable<Row extends { id: string }>({ label, className, columns, rows, actions }: Props<Row>) {
  return (
    <table aria-label={label} className={className ? `editable-table ${className}` : 'editable-table'}>
      <colgroup>
        {actions && <col className="editable-table-action-column" />}
        {columns.map(({ key, width }) => <col key={key} style={{ width }} />)}
        {actions && <col className="editable-table-action-column" />}
      </colgroup>
      <thead>
        <tr>
          {actions && <th scope="col" className="editable-table-actions" aria-label="行移動" />}
          {columns.map(({ key, heading }) => <th key={key} scope="col">{heading}</th>)}
          {actions && (
            <th scope="col" className="editable-table-actions" aria-label="行操作">
              {rows.length === 0 && actions.addFirst}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.id}>
            {actions && (
              <td className="editable-table-actions">
                <div>{actions.move(row, index)}</div>
              </td>
            )}
            {columns.map(({ key, cellClassName, render }) => (
              <td key={key} className={cellClassName}>{render(row, index)}</td>
            ))}
            {actions && (
              <td className="editable-table-actions">
                <div>{actions.edit(row, index)}</div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
