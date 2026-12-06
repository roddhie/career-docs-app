/**
 * @file 作業フォルダで共通して使う、JSONファイルの書き込みとファイルハンドルの取得を提供する。
 */

/** データをJSONとして書き込み、書き込みに失敗した場合はストリームの中止を試みる。 */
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

/** 指定名のファイルを探し、存在しない場合はnullを返す。 */
export async function findFile(directory: FileSystemDirectoryHandle, fileName: string) {
  try {
    return await directory.getFileHandle(fileName)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null
    throw error
  }
}
