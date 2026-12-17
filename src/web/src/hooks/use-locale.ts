"use client"

import { useCallback, useSyncExternalStore } from "react"
import { createTranslator } from "next-intl"
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_STORAGE_KEY,
  LOCALE_OPTIONS,
  applyLocaleToDocument,
  getCurrentLocaleId,
  resolveLocaleId,
  setLocalePreference,
  type LocaleId,
} from "@/lib/i18n/locale"
import { getMessages, type Messages } from "@/lib/i18n/messages"

function subscribeLocale(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  const onStorage = (event: StorageEvent) => {
    if (event.key !== LOCALE_STORAGE_KEY) return
    applyLocaleToDocument(resolveLocaleId(event.newValue))
    onStoreChange()
  }
  window.addEventListener(LOCALE_CHANGE_EVENT, onStoreChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(LOCALE_CHANGE_EVENT, onStoreChange)
    window.removeEventListener("storage", onStorage)
  }
}

function getServerLocaleSnapshot(): LocaleId {
  return "en"
}

export function useLocaleId() {
  const localeId = useSyncExternalStore(
    subscribeLocale,
    getCurrentLocaleId,
    getServerLocaleSnapshot,
  )
  const setLocaleId = useCallback((next: LocaleId) => {
    setLocalePreference(next)
  }, [])
  return { localeId, setLocaleId, options: LOCALE_OPTIONS }
}

export type Translator = (
  key: string,
  values?: Record<string, string | number>,
) => string

/** Namespaced translator that follows the active locale; defaults to English. */
export function useTranslations(namespace?: keyof Messages): Translator {
  const localeId = useSyncExternalStore(
    subscribeLocale,
    getCurrentLocaleId,
    getServerLocaleSnapshot,
  )
  const messages = getMessages(localeId)
  const t = createTranslator({ locale: localeId, messages, namespace })
  return (key, values) => (t as unknown as (k: string, v?: Record<string, string | number>) => string)(key, values)
}
