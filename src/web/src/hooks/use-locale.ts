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

/**
 * Non-hook translator that reads the active locale from the document's `lang`
 * attribute. Use in plain render helpers (functions called like components but
 * not themselves hooks) and subscribe via `useLocaleId()` in the owning component.
 */
export function getTranslator(namespace?: keyof Messages): Translator {
  return createTranslatorFor(localeSnapshotFromDocument(), namespace)
}

function localeSnapshotFromDocument() {
  if (typeof document === "undefined") return "en"
  const lang = document.documentElement.getAttribute("lang")
  return lang === "zh" ? "zh" : "en"
}

function createTranslatorFor(localeId: LocaleId, namespace?: keyof Messages): Translator {
  const messages = getMessages(localeId)
  const t = createTranslator({ locale: localeId, messages, namespace })
  return (key, values) => (t as unknown as (k: string, v?: Record<string, string | number>) => string)(key, values)
}

/** Namespaced translator that follows the active locale; defaults to English. */
export function useTranslations(namespace?: keyof Messages): Translator {
  const localeId = useSyncExternalStore(
    subscribeLocale,
    getCurrentLocaleId,
    getServerLocaleSnapshot,
  )
  return createTranslatorFor(localeId, namespace)
}
