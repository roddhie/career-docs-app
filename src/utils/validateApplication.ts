/**
 * @file 保存済みの企業別書類を検証し、共通プロフィールや選考記録の読み込みにも使う型チェックを提供する。
 */
import type { ApplicationDocument, CareerEntry, DocumentLayout, PersonalProfile, SkillEntry } from '../types/documents'
import { isResumeRowLimits } from './resumeLayout'
import { isCareerHeaderPosition } from '../data/documentLayout'
import { isSkillColumnWidths } from './skillColumnWidths'
import { isApplicationCaseId } from '../data/applicationSelection'

type JsonObject = Record<string, unknown>

/** 読み込んだ値をキーで参照できるJSONオブジェクトか確認する。 */
export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 指定した必須キーそれぞれに文字列が入っているか確認する。 */
export function hasStrings(value: JsonObject, keys: string[]): boolean {
  return keys.every((key) => typeof value[key] === 'string')
}

/** 配列を読み込むときに、すべての要素が指定の検証を通るか確認する。 */
export function isArrayOf(
  value: unknown,
  validate: (item: unknown) => boolean,
): boolean {
  return Array.isArray(value) && value.every(validate)
}

/** 改ページの対象IDなどを格納する配列の要素を、文字列として検証する。 */
function isString(value: unknown): boolean {
  return typeof value === 'string'
}

/** 履歴書の学歴・職歴・免許・資格で使う1行の形式を確認する。 */
function isDatedEntry(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, ['id', 'year', 'month', 'description'])
  )
}

/** 現住所・連絡先に共通する住所データの形式を確認する。 */
function isAddress(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, ['postalCode', 'address', 'addressKana'])
  )
}

/** 基本情報と履歴書の項目が、プロフィールとして読み込める形式か確認する。 */
export function isPersonalProfile(value: unknown): value is PersonalProfile {
  return (
    isObject(value) &&
    hasStrings(value, [
      'fullName',
      'fullNameKana',
      'birthDate',
      'gender',
      'phone',
      'email',
    ]) &&
    isAddress(value.currentAddress) &&
    isAddress(value.contactAddress) &&
    typeof value.useCurrentAddressForContact === 'boolean' &&
    isArrayOf(value.education, isDatedEntry) &&
    isArrayOf(value.employment, isDatedEntry) &&
    isArrayOf(value.qualifications, isDatedEntry) &&
    (value.photoPath === null || typeof value.photoPath === 'string')
  )
}

/** 職務経歴書の技術・スキル表で使用する1行の形式を確認する。 */
function isSkill(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, [
      'id',
      'category',
      'technology',
      'experience',
      'description',
    ])
  )
}

/** 共通プロフィールと職務経歴書で共用する技術・スキルの一覧を検証する。 */
export function isSkillList(value: unknown): value is SkillEntry[] {
  return isArrayOf(value, isSkill)
}

/** 職歴に含まれるプロジェクトを検証し、旧形式で省略される開発環境も扱う。 */
function isProject(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, [
      'id',
      'name',
      'startDate',
      'endDate',
      'overview',
      'responsibilities',
      'achievements',
      'technologies',
      'role',
      'teamSize',
    ]) &&
    (value.developmentEnvironment === undefined || isString(value.developmentEnvironment)) &&
    typeof value.ongoing === 'boolean'
  )
}

/** 職歴1件の基本項目と、その配下のプロジェクトを検証する。 */
function isCareer(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, [
      'id',
      'companyName',
      'startDate',
      'endDate',
      'employmentType',
      'businessDescription',
    ]) &&
    typeof value.ongoing === 'boolean' &&
    isArrayOf(value.projects, isProject)
  )
}

/** 共通プロフィールと企業別書類の職歴一覧を検証する。 */
export function isCareerList(value: unknown): value is CareerEntry[] {
  return isArrayOf(value, isCareer)
}

/** 職務要約、技術・スキル、職歴、自己PRを企業別の職務経歴書として検証する。 */
function isCareerHistory(value: unknown): boolean {
  return (
    isObject(value) &&
    hasStrings(value, ['summary', 'selfPromotion']) &&
    isSkillList(value.skills) &&
    isCareerList(value.careers)
  )
}

/** 並び順や改ページ指定に使われるIDが既知の帳票セクションを指すか確認する。 */
function isSectionId(value: unknown): boolean {
  return (
    value === 'summary' ||
    value === 'skills' ||
    value === 'careers' ||
    value === 'selfPromotion'
  )
}

/** 帳票の種類、ヘッダー配置、セクション順、列幅とサンプル、改ページ指定を検証する。 */
export function isDocumentLayout(value: unknown): value is DocumentLayout {
  if (!isObject(value)) return false

  const order = value.careerSectionOrder

  return (
    value.resumeTemplate === 'mhlw-a4' &&
    (value.resumeTemplateVersion === 1 || value.resumeTemplateVersion === 2) &&
    (value.resumeRowLimits === undefined || isResumeRowLimits(value.resumeRowLimits, value.resumeTemplateVersion)) &&
    value.careerTemplate === 'standard-a4' &&
    value.careerTemplateVersion === 1 &&
    (value.careerHeaderPosition === undefined || isCareerHeaderPosition(value.careerHeaderPosition)) &&
    (value.skillColumnWidths === undefined || isSkillColumnWidths(value.skillColumnWidths)) &&
    (value.skillColumnSample === undefined ||
      (isObject(value.skillColumnSample) && hasStrings(value.skillColumnSample, ['category', 'technology', 'experience', 'description']))) &&
    (order === undefined ||
      (Array.isArray(order) && order.length === 4 && order.every(isSectionId) && new Set(order).size === 4)) &&
    (value.blankLineBetweenEducationAndEmployment === undefined ||
      typeof value.blankLineBetweenEducationAndEmployment === 'boolean') &&
    isArrayOf(value.pageBreakBeforeSectionIds, isSectionId) &&
    isArrayOf(value.pageBreakBeforeCareerIds, isString) &&
    isArrayOf(value.pageBreakBeforeProjectIds, isString)
  )
}

/** 企業別書類を検証し、応募案件IDを持たない旧形式も読み込めるようにする。 */
export function isApplicationDocument(
  value: unknown,
): value is ApplicationDocument {
  return (
    isObject(value) &&
    value.schemaVersion === 1 &&
    (value.applicationCaseId === undefined || isApplicationCaseId(value.applicationCaseId)) &&
    hasStrings(value, [
      'id',
      'companyName',
      'jobTitle',
      'createdAt',
      'updatedAt',
      'documentDate',
    ]) &&
    (value.status === 'draft' || value.status === 'submitted') &&
    isPersonalProfile(value.profile) &&
    isObject(value.resume) &&
    hasStrings(value.resume, ['motivation', 'personalRequests']) &&
    (value.resume.blankLineBetweenEducationAndEmployment === undefined ||
      typeof value.resume.blankLineBetweenEducationAndEmployment === 'boolean') &&
    isCareerHistory(value.careerHistory) &&
    isDocumentLayout(value.layout)
  )
}
