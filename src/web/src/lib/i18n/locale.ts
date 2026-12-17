export const LOCALE_STORAGE_KEY = "alook-locale"
export const LOCALE_ATTR = "lang"
export const LOCALE_CHANGE_EVENT = "alook:locale-change"

/** Supported UI locales. `en` is the source language and the fallback. */
export const LOCALES = ["en", "zh"] as const
export type LocaleId = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: LocaleId = "en"

export interface LocaleOption {
  readonly id: LocaleId
  /** Label shown in the picker, rendered in that locale's own language. */
  readonly label: string
}

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { id: "en", label: "English" },
  { id: "zh", label: "简体中文" },
] as const

export function isLocaleId(value: string | null | undefined): value is LocaleId {
  return value === "en" || value === "zh"
}

export function resolveLocaleId(value: string | null | undefined): LocaleId {
  return isLocaleId(value) ? value : DEFAULT_LOCALE
}

/** Reads the active locale from the root document `<html lang>`. */
export function getCurrentLocaleId(): LocaleId {
  if (typeof document === "undefined") return DEFAULT_LOCALE
  return resolveLocaleId(document.documentElement.getAttribute(LOCALE_ATTR))
}

export function applyLocaleToDocument(locale: LocaleId): void {
  if (typeof document === "undefined") return
  document.documentElement.setAttribute(LOCALE_ATTR, locale)
}

export function setLocalePreference(next: LocaleId): void {
  const resolved = resolveLocaleId(next)
  applyLocaleToDocument(resolved)
  if (typeof window !== "undefined") {
    try {
      if (resolved === DEFAULT_LOCALE) {
        window.localStorage.removeItem(LOCALE_STORAGE_KEY)
      } else {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, resolved)
      }
    } catch {}
    window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT))
  }
}

/** Runs in `<head>` before paint so the first render already has the right lang. */
export const localeBootstrapScript = `(function(){try{var s=localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY)});if(s==="zh"||s==="en"){document.documentElement.setAttribute(${JSON.stringify(LOCALE_ATTR)},s)}}catch(e){}})();`
