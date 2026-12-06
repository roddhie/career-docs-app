import { useEffect, useState } from 'react'
import {
  connectRememberedWorkspace,
  isWorkspacePickerSupported,
  listDocumentFiles,
  pickWorkspaceDirectory,
  rememberWorkspace,
  restoreWorkspace,
  type DocumentFileItem,
  type WorkspaceConnection,
} from '../utils/workspaceStorage'

export function useWorkspace() {
  const supported = isWorkspacePickerSupported()
  const [connection, setConnection] = useState<WorkspaceConnection>(() => ({
    status: supported ? 'restoring' : 'empty',
  }))
  const directory = connection.status === 'connected' ? connection.directory : null

  useEffect(() => {
    if (!supported) return

    let active = true
    void restoreWorkspace().then((restored) => {
      if (!active) return
      // 手動で接続したフォルダを、遅れて完了した起動時の復元で置き換えない。
      setConnection((current) => current.status === 'restoring' ? restored : current)
    })
    return () => { active = false }
  }, [supported])

  async function selectWorkspace(switchEditors: () => boolean) {
    const selected = await pickWorkspaceDirectory()
    const files = await listDocumentFiles(selected)
    const sameDirectory = directory && await directory.isSameEntry(selected).catch(() => false)
    if (directory && !sameDirectory && !switchEditors()) return false

    setConnection({ status: 'connected', directory: selected, files })
    try {
      await rememberWorkspace(selected)
    } catch {
      setConnection((current) => current.status === 'connected' && current.directory === selected
        ? { ...current, rememberFailed: true }
        : current)
    }
    return true
  }

  async function reconnectWorkspace() {
    if (connection.status !== 'permission') return
    setConnection(await connectRememberedWorkspace(connection.directory, true))
  }

  function updateDocumentFiles(update: (files: DocumentFileItem[]) => DocumentFileItem[]) {
    setConnection((current) => current.status === 'connected' && current.directory === directory
      ? { ...current, files: update(current.files) }
      : current)
  }

  return { supported, connection, directory, selectWorkspace, reconnectWorkspace, updateDocumentFiles }
}
