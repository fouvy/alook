import { afterEach, describe, expect, it } from "vitest"
import {
  LOCALE_ATTR,
  LOCALE_STORAGE_KEY,
  applyLocaleToDocument,
  getCurrentLocaleId,
  localeBootstrapScript,
  resolveLocaleId,
  setLocalePreference,
} from "./locale"

describe("locale preference", () => {
  afterEach(() => {
    document.documentElement.removeAttribute(LOCALE_ATTR)
    document.documentElement.setAttribute(LOCALE_ATTR, "en")
    window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  })

  it("resolves valid locale ids and falls back to English", () => {
    expect(resolveLocaleId("en")).toBe("en")
    expect(resolveLocaleId("zh")).toBe("zh")
    expect(resolveLocaleId("fr")).toBe("en")
    expect(resolveLocaleId(null)).toBe("en")
  })

  it("persists selection and exposes it via the root html lang attribute", () => {
    document.documentElement.setAttribute(LOCALE_ATTR, "en")
    expect(getCurrentLocaleId()).toBe("en")

    setLocalePreference("zh")
    expect(document.documentElement.getAttribute(LOCALE_ATTR)).toBe("zh")
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh")
    expect(getCurrentLocaleId()).toBe("zh")

    setLocalePreference("en")
    expect(document.documentElement.getAttribute(LOCALE_ATTR)).toBe("en")
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull()
    expect(getCurrentLocaleId()).toBe("en")
  })

  it("applies stored locale cleanly via the pre-paint bootstrap script", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "zh")
    applyLocaleToDocument("en")
    new Function(localeBootstrapScript)()
    expect(document.documentElement.getAttribute(LOCALE_ATTR)).toBe("zh")
    expect(getCurrentLocaleId()).toBe("zh")
  })
})
