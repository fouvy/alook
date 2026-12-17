"use client"

import { ChevronRight, CreditCard, KeyRound, LockKeyhole, Mail, Shield } from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import { useTranslations } from "@/hooks/use-locale"

const PII_STARTER_PRESETS = [
  {
    id: "phone-email",
    titleKey: "presetPhoneEmailTitle",
    descriptionKey: "presetPhoneEmailDescription",
    icon: Mail,
    promptKey: "presetPhoneEmailPrompt",
  },
  {
    id: "api-keys-tokens",
    titleKey: "presetApiKeysTitle",
    descriptionKey: "presetApiKeysDescription",
    icon: KeyRound,
    promptKey: "presetApiKeysPrompt",
  },
  {
    id: "card-id-numbers",
    titleKey: "presetCardIdTitle",
    descriptionKey: "presetCardIdDescription",
    icon: CreditCard,
    promptKey: "presetCardIdPrompt",
  },
  {
    id: "passwords-private-keys",
    titleKey: "presetPasswordsTitle",
    descriptionKey: "presetPasswordsDescription",
    icon: LockKeyhole,
    promptKey: "presetPasswordsPrompt",
  },
] as const

export function BotPiiStarterPresets({
  botName,
  disabled = false,
  onSelectPreset,
}: {
  botName: string
  disabled?: boolean
  onSelectPreset?: (prompt: string) => void
}) {
  const t = useTranslations("privacy")
  return (
    <div data-slot="pii-starter-presets" className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-xl border border-border/50 bg-muted/30 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
          <Shield aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-medium text-foreground">{t("noFiltersYet")}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("starterPresetHint", { botName })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PII_STARTER_PRESETS.map((preset) => {
          const Icon = preset.icon
          return (
            <Button
              key={preset.id}
              type="button"
              variant="ghost"
              disabled={disabled || !onSelectPreset}
              data-testid={`pii-preset-${preset.id}`}
              onClick={() => onSelectPreset?.(t(preset.promptKey))}
              className="h-auto min-h-11 w-full items-start justify-start gap-3 rounded-lg border border-border/50 bg-card/40 p-3 text-left font-normal whitespace-normal hover:border-foreground/20 hover:bg-accent/40"
            >
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                <Icon aria-hidden="true" className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{t(preset.titleKey)}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  {t(preset.descriptionKey)}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />
            </Button>
          )
        })}
      </div>
    </div>
  )
}
