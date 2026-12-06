import { isApplicationDocument } from './validateApplication'

type PermissionOptions = { mode: 'readwrite' }

export type WorkspaceDirectory = FileSystemDirectoryHandle & {
  queryPermission(options: PermissionOptions): Promise<PermissionState>
  requestPermission(options: PermissionOptions): Promise<PermissionState>
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options: PermissionOptions) => Promise<WorkspaceDirectory>
}

export type DocumentFileItem = {
  fileName: string
  label: string
}

type ConnectedWorkspace = {
  status: 'connected'
  directory: WorkspaceDirectory
  files: DocumentFileItem[]
  rememberFailed?: boolean
}

export type WorkspaceConnection =
  | ConnectedWorkspace
  | { status: 'restoring' | 'empty' }
  | { status: 'permission'; directory: WorkspaceDirectory; denied?: boolean }
  | { status: 'unavailable'; name?: string }

const permissionOptions = { mode: 'readwrite' } as const
const handleKey = 'last-directory'
const storeName = 'handles'

export function isWorkspacePickerSupported() {
  return typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
}

export function pickWorkspaceDirectory() {
  const pickerWindow = window as DirectoryPickerWindow
  if (!pickerWindow.showDirectoryPicker) {
    throw new Error('保存先の選択に対応したChromeで開いてください。')
  }
  return pickerWindow.showDirectoryPicker(permissionOptions)
}

async function withHandleStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('career-docs-workspace', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, mode)
      const request = run(transaction.objectStore(storeName))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? request.error)
    })
  } finally {
    db.close()
  }
}

export function rememberWorkspace(directory: WorkspaceDirectory) {
  return withHandleStore('readwrite', (store) => store.put(directory, handleKey))
}

export async function restoreWorkspace(): Promise<WorkspaceConnection> {
  try {
    const directory: WorkspaceDirectory | undefined = await withHandleStore('readonly', (store) => store.get(handleKey))
    return directory ? await connectRememberedWorkspace(directory) : { status: 'empty' }
  } catch {
    return { status: 'unavailable' }
  }
}

export async function connectRememberedWorkspace(
  directory: WorkspaceDirectory,
  requestPermission = false,
): Promise<WorkspaceConnection> {
  try {
    // requestPermission は再接続ボタンのイベントから直接呼ばれる。
    const permission = await (requestPermission
      ? directory.requestPermission(permissionOptions)
      : directory.queryPermission(permissionOptions))
    if (permission !== 'granted') {
      return { status: 'permission', directory, denied: requestPermission }
    }

    return { status: 'connected', directory, files: await listDocumentFiles(directory) }
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')) {
      return { status: 'permission', directory, denied: requestPermission }
    }
    return { status: 'unavailable', name: directory.name }
  }
}

export async function listDocumentFiles(
  directory: FileSystemDirectoryHandle,
): Promise<DocumentFileItem[]> {
  const items: DocumentFileItem[] = []

  for await (const entry of directory.values()) {
    if (entry.kind !== 'file') continue

    const isDocumentFile =
      entry.name === 'application.json' ||
      /^application-[a-zA-Z0-9-]+\.json$/.test(entry.name)

    if (!isDocumentFile) continue

    let label = `${entry.name}（読込不可）`

    try {
      const file = await entry.getFile()
      const data: unknown = JSON.parse(await file.text())

      if (isApplicationDocument(data)) {
        label =
          `${data.companyName || '企業名未入力'}` +
          ` ／ ${data.jobTitle || '職種未入力'}` +
          ` ／ ${entry.name}`
      }
    } catch {
      // 読めないファイルも一覧に残し、
      // 読込操作時にエラーを表示する。
    }

    items.push({
      fileName: entry.name,
      label,
    })
  }

  return items.sort((a, b) => a.label.localeCompare(b.label, 'ja'))
}
