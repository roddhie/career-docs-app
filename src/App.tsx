import { useEffect, useMemo, useRef, useState } from 'react'
import Button from '@mui/material/Button'
import type {
  ApplicationDocument,
  CareerEntry,
  PersonalProfile,
  ProfileFile,
} from './types/documents'
import { createSampleApplication } from './data/createSampleApplication'
import { isApplicationDocument } from './utils/validateApplication'
import CareerPreview from './components/CareerPreview'
import { CareerLayoutEditor } from './components/CareerLayoutEditor'
import ResumePreview from './components/ResumePreview'
import ResumeEditor from './components/ResumeEditor'
import { CareerEditor, CareerEntriesEditor, type CareerImportRequest } from './components/CareerEditor'
import { createApplicationFromProfile, getProfileDocumentContent } from './data/createApplicationFromProfile'
import { isProfileFile } from './utils/validateProfileFile'
import { checkDocument, type DocumentCheckResult } from './utils/checkDocument'
import { checkResumeLayout } from './utils/resumeLayout'
import { savePhoto, loadPhoto } from './utils/photoStorage'
import { useResumePhoto } from './hooks/useResumePhoto'
import { useWorkspace } from './hooks/useWorkspace'
import { listDocumentFiles } from './utils/workspaceStorage'
import { DocumentManagementPanel } from './components/organisms/DocumentManagementPanel'
import { CommonProfilePanel } from './components/organisms/CommonProfilePanel'
import { CreateApplicationDialog } from './components/organisms/CreateApplicationDialog'
import { ImportFromProfileDialog } from './components/organisms/ImportFromProfileDialog'
import { ResumePhotoPanel } from './components/organisms/ResumePhotoPanel'
import { PreviewControls, type PreviewType } from './components/organisms/PreviewControls'
import type { EditorTab } from './components/molecules/EditorTabs'
import { DocumentWorkspaceTemplate } from './components/templates/DocumentWorkspaceTemplate'
import { WorkspaceFolderControls } from './components/organisms/WorkspaceFolderControls'

function getErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'AbortError':
        return '操作をキャンセルしました。'
      case 'NotAllowedError':
        return 'フォルダへのアクセスが許可されていません。保存先を選び直してください。'
      case 'NotFoundError':
        return '対象のファイルが見つかりません。書類一覧を更新してください。'
    }
  }

  if (error instanceof SyntaxError) {
    return 'JSONの形式が正しくありません。入力内容は保持しています。'
  }

  return error instanceof Error
    ? error.message
    : '処理に失敗しました。もう一度お試しください。'
}

function emptyCommonProfile(): PersonalProfile {
  return {
    fullName: '',
    fullNameKana: '',
    birthDate: '',
    gender: '',
    phone: '',
    email: '',
    currentAddress: { postalCode: '', address: '', addressKana: '' },
    contactAddress: { postalCode: '', address: '', addressKana: '' },
    useCurrentAddressForContact: true,
    education: [],
    employment: [],
    qualifications: [],
    photoPath: null,
  }
}

async function writeJson(directory: FileSystemDirectoryHandle, fileName: string, data: object) {
  const handle = await directory.getFileHandle(fileName, { create: true })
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

async function readCommonProfile(directory: FileSystemDirectoryHandle): Promise<ProfileFile | null> {
  let handle: FileSystemFileHandle
  try {
    handle = await directory.getFileHandle('profile.json')
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null
    throw error
  }

  const file = await handle.getFile()
  const data: unknown = JSON.parse(await file.text())
  if (!isProfileFile(data)) {
    throw new Error('共通プロフィールの形式が正しくありません。入力内容は保持しています。')
  }
  return data
}

export default function App() {
  const [application, setApplication] =  useState<ApplicationDocument>(createSampleApplication)
  const [editingCommon, setEditingCommon] = useState(false)
  const [commonProfile, setCommonProfile] = useState(emptyCommonProfile)
  const [commonCareers, setCommonCareers] = useState<CareerEntry[]>([])
  const [commonDirty, setCommonDirty] = useState(false)
  const [commonProfileLoaded, setCommonProfileLoaded] = useState(false)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [profileImport, setProfileImport] = useState<{
    request: CareerImportRequest
    careers: CareerEntry[]
  } | null>(null)

  const { supported, connection, directory, selectWorkspace, reconnectWorkspace, updateDocumentFiles } = useWorkspace()
  const documentFiles = connection.status === 'connected' ? connection.files : []

  const [previewType, setPreviewType] = useState<PreviewType>('career')

  const [activeTab, setActiveTab] = useState<EditorTab>('basic')

  // 現在編集中の書類の保存先。複製直後は未保存なのでnull。
  const [currentFileName, setCurrentFileName] = useState<string | null>(null)

  // 一覧で選択した「次に読み込む書類」。
  const [selectedName, setSelectedFileName] = useState('')
  const selectedFileName = documentFiles.some((item) => item.fileName === selectedName) ? selectedName : ''

  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(true)
  const operationRunning = useRef(false)

  const editingProfile = editingCommon ? commonProfile : application.profile
  const { photoUrl, photoError, photoLoading } = useResumePhoto(directory, editingProfile.photoPath)
  const hasPhotoPath = Boolean(editingProfile.photoPath)
  const previewPhotoIssue = previewType === 'resume' && hasPhotoPath && !photoUrl
    ? photoError || '写真を読み込んでいます。表示されてから印刷してください。'
    : null

  useEffect(() => {
    if (!dirty && !commonDirty) return

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [dirty, commonDirty])

  async function runOperation(operation: () => Promise<void>) {
    if (operationRunning.current) return

    operationRunning.current = true
    setBusy(true)

    try {
      await operation()
    } catch (error) {
      setMessage(getErrorMessage(error))
    } finally {
      operationRunning.current = false
      setBusy(false)
    }
  }

  function switchFolderEditors() {
    if ((dirty || commonDirty) && !window.confirm(
      '現在のフォルダでの未保存の変更を破棄して、別の保存フォルダに切り替えますか？',
    )) return false

    setSelectedFileName('')
    setCurrentFileName(null)
    setApplication(createSampleApplication())
    setDirty(true)
    setCommonProfile(emptyCommonProfile())
    setCommonCareers([])
    setCommonDirty(false)
    setCommonProfileLoaded(false)
    setCreateDialogOpen(false)
    setProfileImport(null)
    return true
  }

  async function selectDirectory() {
    const connected = await selectWorkspace(switchFolderEditors)
    setMessage(connected ? '' : 'フォルダの切り替えをキャンセルしました。')
  }

  async function refreshDocumentFiles() {
    if (!directory) return

    const files = await listDocumentFiles(directory)
    updateDocumentFiles(() => files)

    setSelectedFileName((current) =>
      files.some((item) => item.fileName === current)
        ? current
        : '',
    )

    setMessage('書類一覧を更新しました。入力内容は変更していません。')
  }

  async function saveApplication() {
    if (!directory) return

    if (application.profile.photoPath) {
      await loadPhoto(directory, application.profile.photoPath)
    }

    // 外部から読み込んだIDに、パスとして使えない文字が
    // 含まれている場合は新しいIDを割り当てる。
    const documentId = /^[a-zA-Z0-9-]+$/.test(application.id)
      ? application.id
      : crypto.randomUUID()

    const targetFileName =
      currentFileName ?? `application-${documentId}.json`

    let exists = false

    try {
      await directory.getFileHandle(targetFileName)
      exists = true
    } catch (error) {
      if (
        !(error instanceof DOMException &&
          error.name === 'NotFoundError')
      ) {
        throw error
      }
    }

    if (
      exists &&
      !window.confirm(
        `${targetFileName}を現在の内容で上書きしますか？`,
      )
    ) {
      setMessage('保存をキャンセルしました。')
      return
    }

    const savedApplication: ApplicationDocument = {
      ...application,
      id: documentId,
      updatedAt: new Date().toISOString(),
    }

    await writeJson(directory, targetFileName, savedApplication)

    setApplication(savedApplication)
    setCurrentFileName(targetFileName)
    if (!selectedFileName) setSelectedFileName(targetFileName)
    setDirty(false)

    // 保存に成功した後、一覧の更新だけが失敗した場合は
    // 保存失敗とは区別して案内する。
    try {
      const files = await listDocumentFiles(directory)
      updateDocumentFiles(() => files)
      setMessage(`${targetFileName}を保存しました。`)
    } catch {
      setMessage(
        `${targetFileName}は保存済みです。` +
          '一覧の取得に失敗したため「一覧を更新」を押してください。',
      )
    }
  }

  async function selectPhoto(file: File) {
    if (!directory) {
      throw new Error('先にデータ保存フォルダを選択してください。')
    }

    const photoPath = await savePhoto(directory, file)
    updateEditingProfile({ photoPath })
  }

  async function loadApplication() {
    if (!directory || !selectedFileName) return

    if (
      dirty &&
      !window.confirm(
        '未保存の入力内容を破棄して、選択した書類を読み込みますか？',
      )
    ) {
      setMessage('読込をキャンセルしました。')
      return
    }

    const handle = await directory.getFileHandle(selectedFileName)
    const file = await handle.getFile()
    const data: unknown = JSON.parse(await file.text())

    if (!isApplicationDocument(data)) {
      throw new Error(
        '対応していない書類データです。入力内容は保持しています。',
      )
    }

    setApplication(data)
    setCurrentFileName(selectedFileName)
    setDirty(false)
    setMessage(`${selectedFileName}を読み込みました。`)
  }

  async function deleteSelectedApplication() {
    if (!directory || !selectedFileName) return

    const selectedFile = documentFiles.find(
      (item) => item.fileName === selectedFileName,
    )
    if (!selectedFile) return

    const deletingCurrent = selectedFileName === currentFileName
    const editorNotice = deletingCurrent
      ? '\n削除後はサンプルの書類を表示します。' + (dirty ? '未保存の入力内容も破棄されます。' : '')
      : ''
    if (
      !window.confirm(
        `「${selectedFile.label}」を削除しますか？` + editorNotice,
      )
    ) {
      setMessage('削除をキャンセルしました。')
      return
    }

    await directory.getFileHandle(selectedFile.fileName)
    await directory.removeEntry(selectedFile.fileName)

    updateDocumentFiles((files) =>
      files.filter((item) => item.fileName !== selectedFile.fileName),
    )
    setSelectedFileName('')
    if (deletingCurrent) {
      setCurrentFileName(null)
      setApplication(createSampleApplication())
      setDirty(true)
      setActiveTab('basic')
      setPreviewType('career')
    }
    setMessage(`${selectedFile.fileName}を削除しました。`)
  }

  function editApplication(
    update: (current: ApplicationDocument) => ApplicationDocument,
  ) {
    if (operationRunning.current) return

    setApplication(update)
    setDirty(true)
    setMessage('書類を変更しました。保存してください。')
  }

  function updateEditingProfile(patch: Partial<PersonalProfile>) {
    if (editingCommon) {
      setCommonProfile((current) => ({ ...current, ...patch }))
      setCommonDirty(true)
      setMessage('共通プロフィールを変更しました。保存してください。')
    } else {
      setApplication((current) => ({ ...current, profile: { ...current.profile, ...patch } }))
      setDirty(true)
      setMessage('書類を変更しました。保存してください。')
    }
  }

  function duplicateApplication() {
    if (operationRunning.current) return

    if (
      dirty &&
      !window.confirm(
        '現在の入力内容を複製します。' +
          '元の書類への未保存の変更は、元ファイルには保存されません。' +
          '続けますか？',
      )
    ) {
      return
    }

    const companyName = window.prompt('複製先の応募企業名を入力してください。')

    if (companyName === null) return

    if (!companyName.trim()) {
      setMessage('複製先の応募企業名を入力してください。')
      return
    }

    const now = new Date()
    const timestamp = now.toISOString()
    const documentDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-')

    const duplicated: ApplicationDocument = {
      ...structuredClone(application),
      id: crypto.randomUUID(),
      companyName: companyName.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
      documentDate,
      status: 'draft',
    }

    setApplication(duplicated)
    setCurrentFileName(null)
    setSelectedFileName('')
    setDirty(true)
    setActiveTab('basic')

    setMessage(
      '別企業用に複製しました。内容を確認して保存してください。' +
        '志望動機など、元の企業向けの文章もコピーされています。',
    )
  }


  async function saveCommonProfile() {
    if (!directory || !editingCommon) return

    if (commonProfile.photoPath) {
      await loadPhoto(directory, commonProfile.photoPath)
    }

    try {
      await directory.getFileHandle('profile.json')
      if (!window.confirm('profile.jsonを現在の共通プロフィールで上書きしますか？')) {
        setMessage('共通プロフィールの保存をキャンセルしました。')
        return
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
    }

    const profileFile: ProfileFile = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      profile: commonProfile,
      careers: commonCareers,
    }
    await writeJson(directory, 'profile.json', profileFile)
    setCommonProfileLoaded(true)
    setCommonDirty(false)
    setMessage('共通プロフィールをprofile.jsonに保存しました。')
  }

  async function loadCommonProfile() {
    if (!directory) return

    const data = await readCommonProfile(directory)
    if (!data) {
      throw new Error('profile.jsonがありません。入力した内容は「共通プロフィールを保存」で登録できます。')
    }

    if (commonDirty && !window.confirm('共通プロフィールの未保存の入力内容を破棄して読み込みますか？')) {
      setMessage('共通プロフィールの読み込みをキャンセルしました。')
      return
    }

    setCommonProfile(data.profile)
    setCommonCareers(data.careers ?? [])
    setCommonProfileLoaded(true)
    setCommonDirty(false)
    setMessage('共通プロフィールをprofile.jsonから読み込みました。')
  }

  function editCommonCareers(update: (careers: CareerEntry[]) => CareerEntry[]) {
    setCommonCareers(update)
    setCommonDirty(true)
    setMessage('共通プロフィールを変更しました。保存してください。')
  }

  function createFromCommonProfile(companyName: string, careers: CareerEntry[]) {
    if (
      dirty &&
      !window.confirm(
        '企業別書類の未保存の入力内容を破棄して、新しい書類を作成しますか？' +
          '残したい内容がある場合は、キャンセルして先に書類を保存してください。',
      )
    ) {
      return
    }

    setApplication(createApplicationFromProfile(commonProfile, companyName, careers))
    setCurrentFileName(null)
    setSelectedFileName('')
    setDirty(true)
    setEditingCommon(false)
    setCreateDialogOpen(false)
    setActiveTab('basic')
    setMessage('共通プロフィールから新しい書類を作成しました。内容を確認して保存してください。')
  }

  async function openProfileImport(request: CareerImportRequest) {
    const careers = directory && !commonDirty && !commonProfileLoaded
      ? (await readCommonProfile(directory))?.careers ?? []
      : commonCareers
    setProfileImport({ request, careers })
  }

  const previewContent = useMemo(
    () => editingCommon ? getProfileDocumentContent(commonProfile, commonCareers) : application,
    [editingCommon, commonProfile, commonCareers, application],
  )
  const resumePreviewRef = useRef<HTMLElement>(null)
  const [resumeLayoutErrors, setResumeLayoutErrors] = useState<string[]>([])

  useEffect(() => {
    if (activeTab !== 'preview' || previewType !== 'resume') return

    let cancelled = false
    void document.fonts.ready.then(() => {
      if (!cancelled) {
        setResumeLayoutErrors(checkResumeLayout(previewContent.resume, resumePreviewRef.current))
      }
    })
    return () => { cancelled = true }
  }, [activeTab, previewType, previewContent, photoUrl])

  const documentCheck = checkDocument(previewContent, previewType)
  if (previewType === 'resume') documentCheck.errors.push(...resumeLayoutErrors)

  function getPrintBlockingMessage(result?: DocumentCheckResult) {
    if (previewPhotoIssue !== null) {
      return '写真の読み込みが完了していません。基本情報タブで写真を確認してください。'
    }

    const check = result ?? checkDocument(previewContent, previewType)
    const layoutErrors = !result && previewType === 'resume'
      ? checkResumeLayout(previewContent.resume, resumePreviewRef.current)
      : []
    return check.errors.length > 0 || layoutErrors.length > 0
      ? '印刷前に、プレビューに表示されたエラーを修正してください。'
      : null
  }

  function printCurrentDocument() {
    if (operationRunning.current) return

    const blockingMessage = getPrintBlockingMessage()
    if (blockingMessage) {
      setMessage(blockingMessage)
      return
    }

    window.print()
  }

  function switchEditingTarget(common: boolean) {
    setEditingCommon(common)
    setMessage(common ? '共通プロフィールを編集中です。' : '企業別書類を編集中です。')
  }

  const resumeEditorProps = {
    profile: editingProfile,
    disabled: busy,
    onProfileChange: updateEditingProfile,
    document: editingCommon ? undefined : { application, onChange: editApplication },
  }

  return (
    <DocumentWorkspaceTemplate
      activeTab={activeTab}
      onTabChange={setActiveTab}
      busy={busy}
      directoryPickerSupported={supported}
      statusMessage={busy ? '処理中です…' : message}
      documentManagement={
        <>
          <fieldset disabled={busy}>
            <legend>保存フォルダ・編集対象</legend>
            <WorkspaceFolderControls
              connection={connection}
              supported={supported}
              busy={busy}
              onSelect={() => void runOperation(selectDirectory)}
              onReconnect={() => void runOperation(async () => {
                setMessage('')
                await reconnectWorkspace()
              })}
            />
            <div className="actions">
              <Button
                type="button"
                variant={editingCommon ? 'contained' : 'outlined'}
                aria-pressed={editingCommon}
                onClick={() => switchEditingTarget(true)}
              >
                共通プロフィール
              </Button>
              <Button
                type="button"
                variant={editingCommon ? 'outlined' : 'contained'}
                aria-pressed={!editingCommon}
                onClick={() => switchEditingTarget(false)}
              >
                企業別書類
              </Button>
            </div>
          </fieldset>
          {editingCommon ? (
            <CommonProfilePanel
              hasDirectory={directory !== null}
              busy={busy}
              dirty={commonDirty}
              onLoad={() => void runOperation(loadCommonProfile)}
              onSave={() => void runOperation(saveCommonProfile)}
              onCreate={() => setCreateDialogOpen(true)}
            />
          ) : (
            <DocumentManagementPanel
              busy={busy}
              dirty={dirty}
              directoryName={directory?.name ?? null}
              companyName={application.companyName}
              currentFileName={currentFileName}
              selectedFileName={selectedFileName}
              documentFiles={documentFiles}
              onSave={() => void runOperation(saveApplication)}
              onDuplicate={duplicateApplication}
              onSelectFile={setSelectedFileName}
              onLoad={() => void runOperation(loadApplication)}
              onDelete={() => void runOperation(deleteSelectedApplication)}
              onRefresh={() => void runOperation(refreshDocumentFiles)}
            />
          )}
          {createDialogOpen && (
            <CreateApplicationDialog
              careers={commonCareers}
              onClose={() => setCreateDialogOpen(false)}
              onCreate={createFromCommonProfile}
            />
          )}
          {profileImport && (
            <ImportFromProfileDialog
              {...profileImport.request}
              careers={profileImport.careers}
              onClose={() => setProfileImport(null)}
            />
          )}
        </>
      }
      tabPanels={{
        basic: (
          <>
            <ResumeEditor
              key={editingCommon ? 'common' : 'application'}
              {...resumeEditorProps}
              section="basic"
            />

            <ResumePhotoPanel
              hasDirectory={directory !== null}
              hasPhotoPath={hasPhotoPath}
              photoUrl={photoUrl}
              photoLoading={photoLoading}
              photoError={photoError}
              busy={busy}
              common={editingCommon}
              onSelectPhoto={(file) => void runOperation(() => selectPhoto(file))}
              onRemovePhoto={() => updateEditingProfile({ photoPath: null })}
            />
          </>
        ),
        resume: (
          <ResumeEditor
            key={editingCommon ? 'common' : 'application'}
            {...resumeEditorProps}
            section="resume"
          />
        ),
        career: editingCommon ? (
          <fieldset className="document-editor career-editor" disabled={busy}>
            <legend>共通プロフィールの職務経歴</legend>
            <CareerEntriesEditor careers={commonCareers} disabled={busy} onChange={editCommonCareers} />
          </fieldset>
        ) : (
          <>
            <CareerEditor
              application={application}
              disabled={busy}
              onChange={editApplication}
              onImport={(request) => void runOperation(() => openProfileImport(request))}
            />

            <CareerLayoutEditor
              application={application}
              disabled={busy}
              onChange={editApplication}
            />
          </>
        ),
        preview: (
          <PreviewControls
            previewType={previewType}
            targetLabel={editingCommon ? '共通プロフィール' : application.companyName || '企業名未入力'}
            documentCheck={documentCheck}
            photoIssue={previewPhotoIssue}
            busy={busy}
            dirty={editingCommon ? commonDirty : dirty}
            canPrint={!busy && !getPrintBlockingMessage(documentCheck)}
            onPreviewTypeChange={setPreviewType}
            onPrint={printCurrentDocument}
          />
        ),
      }}
      previewDocument={
        previewType === 'career' ? (
          <CareerPreview
            fullName={previewContent.profile.fullName}
            documentDate={previewContent.documentDate}
            content={previewContent.careerHistory}
            layout={previewContent.layout}
          />
        ) : (
          <ResumePreview
            ref={resumePreviewRef}
            profile={previewContent.profile}
            content={previewContent.resume}
            documentDate={previewContent.documentDate}
            photoUrl={photoUrl}
          />
        )
      }
    />
  )
}
