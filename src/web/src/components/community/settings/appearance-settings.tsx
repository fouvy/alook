"use client"

import { Sun, Moon, Monitor } from "@/components/icons/lucide"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { useHydratedClient } from "@/hooks/use-hydrated-client"
import { useTextScale } from "@/hooks/use-text-scale"
import { useLocaleId, useTranslations } from "@/hooks/use-locale"
import styles from "./appearance-settings.module.css"

const THEME_OPTIONS = [
  { value: "light", labelKey: "light", icon: Sun },
  { value: "dark", labelKey: "dark", icon: Moon },
  { value: "system", labelKey: "system", icon: Monitor },
] as const

const TEXT_SCALE_LABEL_KEYS: Record<string, string> = {
  compact: "compact",
  default: "default",
  large: "large",
  xlarge: "extraLarge",
}

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme()
  const { scaleId, setScaleId, options: textScaleOptions } = useTextScale()
  const { localeId, setLocaleId, options: localeOptions } = useLocaleId()
  const t = useTranslations("settings")
  const mounted = useHydratedClient()
  const active = mounted ? (theme ?? "system") : undefined

  return (
    <div className="flex flex-col gap-6">
      <FieldSet className="min-w-0 gap-2">
        <FieldLegend variant="label" className="mb-1.5 text-xs font-normal text-muted-foreground">
          {t("theme")}
        </FieldLegend>
        <div className={styles.switch}>
          {THEME_OPTIONS.map(({ value, labelKey, icon: Icon }) => (
            <Button
              key={value}
              variant={active === value ? "secondary" : "ghost"}
              onClick={() => setTheme(value)}
              aria-pressed={active === value}
            >
              <Icon aria-hidden="true" className="size-4" />{t(labelKey)}
            </Button>
          ))}
        </div>
      </FieldSet>
      <FieldSet className="min-w-0 gap-2">
        <FieldLegend variant="label" className="mb-1.5 text-xs font-normal text-muted-foreground">
          {t("textSize")}
        </FieldLegend>
        <div className={styles.switch}>
          {textScaleOptions.map((option) => (
            <Button
              key={option.id}
              variant={mounted && scaleId === option.id ? "secondary" : "ghost"}
              onClick={() => setScaleId(option.id)}
              aria-pressed={mounted ? scaleId === option.id : undefined}
            >
              {t(TEXT_SCALE_LABEL_KEYS[option.id] ?? "default")}
            </Button>
          ))}
        </div>
        <FieldDescription className="text-center text-xs">
          {t("textSizeDesc")}
        </FieldDescription>
      </FieldSet>
      <FieldSet className="min-w-0 gap-2">
        <FieldLegend variant="label" className="mb-1.5 text-xs font-normal text-muted-foreground">
          {t("language")}
        </FieldLegend>
        <div className={styles.switch}>
          {localeOptions.map((option) => (
            <Button
              key={option.id}
              variant={mounted && localeId === option.id ? "secondary" : "ghost"}
              onClick={() => setLocaleId(option.id)}
              aria-pressed={mounted ? localeId === option.id : undefined}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <FieldDescription className="text-center text-xs">
          {t("languageDescription")}
        </FieldDescription>
      </FieldSet>
    </div>
  )
}
