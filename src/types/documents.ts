/**
 * @file 共通プロフィール、企業別書類、帳票のレイアウトに共通する型を定義する。
 */
// 履歴書に記載する年月付きの1行。
// 年・月は空欄や編集中の入力も扱えるように文字列で保持する。
export type DatedEntry = {
  id: string
  year: string
  month: string
  description: string
}

export type ContactAddress = {
  postalCode: string
  address: string
  addressKana: string
}

// 共通プロフィールとして登録し、企業別書類の作成時にコピーする。
export type PersonalProfile = {
  fullName: string
  fullNameKana: string
  birthDate: string
  gender: string
  phone: string
  email: string
  currentAddress: ContactAddress
  contactAddress: ContactAddress
  useCurrentAddressForContact: boolean
  education: DatedEntry[]
  employment: DatedEntry[]
  qualifications: DatedEntry[]

  // 保存フォルダからの相対パス。写真未登録の場合はnull。
  photoPath: string | null
}

export type ResumeContent = {
  blankLineBetweenEducationAndEmployment?: boolean
  motivation: string
  personalRequests: string
}

export type SkillEntry = {
  id: string
  category: string
  technology: string
  experience: string
  description: string
}

export type ProjectEntry = {
  id: string
  name: string
  startDate: string
  endDate: string
  ongoing: boolean
  overview: string
  responsibilities: string
  achievements: string
  // 旧形式の書類では未設定。従来の入力内容は technologies に残る。
  developmentEnvironment?: string
  technologies: string
  role: string
  teamSize: string
}

export type CareerEntry = {
  id: string
  companyName: string
  startDate: string
  endDate: string
  ongoing: boolean
  employmentType: string
  businessDescription: string
  projects: ProjectEntry[]
}

export type CareerHistoryContent = {
  summary: string
  skills: SkillEntry[]
  careers: CareerEntry[]
  selfPromotion: string
}

export type ProfileCareerHistory = Omit<CareerHistoryContent, 'selfPromotion'>

export type CareerSectionId =
  | 'summary'
  | 'skills'
  | 'careers'
  | 'selfPromotion'

export type SkillColumnWidths = [number, number, number, number]
export type SkillColumnSample = Omit<SkillEntry, 'id'>
export type CareerHeaderPosition = 'below' | 'beside'

/** 履歴書の入力行数と、帳票に確保する行数の設定。 */
export type ResumeRowLimits = {
  history: number
  qualifications: number
  motivation: number
  personalRequests: number
}

export type DocumentLayout = {
  resumeTemplate: 'mhlw-a4'
  resumeTemplateVersion: 1 | 2
  // 未設定の旧書類では既定の行数を使用する。
  resumeRowLimits?: ResumeRowLimits
  careerTemplate: 'standard-a4'
  careerTemplateVersion: 1
  careerHeaderPosition?: CareerHeaderPosition

  // 技術・スキル表の列幅（分類、技術、経験、対応できる内容の順で合計100%）。
  skillColumnWidths?: SkillColumnWidths
  // レイアウト設定の調整用サンプル。帳票の技術・スキルには含めない。
  skillColumnSample?: SkillColumnSample

  // この配列の順番で職務経歴書の各セクションを表示する。
  careerSectionOrder?: CareerSectionId[]
  blankLineBetweenEducationAndEmployment?: boolean

  // 指定したセクション・職歴・プロジェクトの直前で改ページする。
  pageBreakBeforeSectionIds: CareerSectionId[]
  pageBreakBeforeCareerIds: string[]
  pageBreakBeforeProjectIds: string[]
}

// 共通プロフィールを保存するprofile.jsonの形式。
export type ProfileFile = {
  schemaVersion: 1
  updatedAt: string
  profile: PersonalProfile
  // 旧形式の profile.json にはこの項目がない。
  careers?: CareerEntry[]
  summary?: string
  skills?: SkillEntry[]
  layout?: DocumentLayout
}

// 応募先ごとに保存するJSONの形式。
export type ApplicationDocument = {
  schemaVersion: 1
  id: string
  // 旧形式では未設定。既存書類の保存や上書きで保持する。
  applicationCaseId?: string
  companyName: string
  jobTitle: string
  createdAt: string
  updatedAt: string
  documentDate: string
  status: 'draft' | 'submitted'

  // 作成時の共通プロフィールを複製して保持する。
  profile: PersonalProfile
  resume: ResumeContent
  careerHistory: CareerHistoryContent
  layout: DocumentLayout
}
