export async function writeJson(handle: FileSystemFileHandle, data: object) {
  const writable = await handle.createWritable()

  try {
    await writable.write(JSON.stringify(data, null, 2))
    await writable.close()
  } catch (error) {
    try {
      await writable.abort()
    } catch {
      // 元の書き込みエラーを表示する。
    }
    throw error
  }
}

export async function findFile(directory: FileSystemDirectoryHandle, fileName: string) {
  try {
    return await directory.getFileHandle(fileName)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null
    throw error
  }
}
