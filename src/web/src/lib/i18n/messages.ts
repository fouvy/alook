import en from "../../../messages/en.json"
import zh from "../../../messages/zh.json"
import type { LocaleId } from "./locale"

export type Messages = typeof en

export const MESSAGES: Record<LocaleId, Messages> = { en, zh }

export function getMessages(locale: LocaleId): Messages {
  return MESSAGES[locale] ?? MESSAGES.en
}
