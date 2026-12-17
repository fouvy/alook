"use client"

import { useEffect, useId, useMemo } from "react"
import {
  releaseVersionGte,
  resolveReasoningEffort,
  type ReasoningEffort,
  type RuntimeReasoningDescriptor,
} from "@alook/shared"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { tid } from "@/lib/community/testids"
import { BotSelectMenuContent, BotSelectMenuItem } from "./bot-select-menu"
import { useTranslations } from "@/hooks/use-locale"
import type { Translator } from "@/hooks/use-locale"

const DEFAULT_VALUE = "__default__"
const REASONING_CATALOG_MIN_DAEMON_VERSION = "0.1.25"

const EFFORT_KEYS: Readonly<Record<string, string>> = {
  minimal: "effortMinimal",
  low: "effortLow",
  medium: "effortMedium",
  high: "effortHigh",
  max: "effortMax",
}

function effortLabel(value: string, t: Translator): string {
  const key = EFFORT_KEYS[value]
  if (key) return t(key)
  return value.length === 0 ? value : value[0]!.toUpperCase() + value.slice(1)
}

export function ReasoningEffortField({
  runtime,
  model,
  daemonVersion,
  value,
  onChange,
  disabled,
}: {
  runtime: RuntimeReasoningDescriptor | null
  model: string | null
  daemonVersion?: string
  value: ReasoningEffort | null
  onChange: (value: ReasoningEffort | null) => void
  disabled?: boolean
}) {
  const t = useTranslations("botsExtra")
  const resolution = useMemo(
    () => resolveReasoningEffort(runtime, model, value),
    [runtime, model, value],
  )

  const hasModelEvidence = runtime?.reasoning?.models.some((model) => model.id === resolution.modelId) ?? false

  useEffect(() => {
    if (hasModelEvidence && resolution.options.length > 0 && !resolution.supported && value !== null) {
      onChange(null)
    }
  }, [hasModelEvidence, onChange, resolution.options.length, resolution.supported, value])

  const defaultLabel = t("default")
  const options = value && !resolution.options.some((option) => option.value === value)
    ? [...resolution.options, { value }]
    : resolution.options
  const items = [
    { value: DEFAULT_VALUE, label: defaultLabel },
    ...options.map((option) => ({
      value: option.value,
      label: effortLabel(option.value, t),
    })),
  ]
  const selected = value ?? DEFAULT_VALUE
  const selectedDescription = value
    ? resolution.options.find((option) => option.value === value)?.description
    : undefined
  const unavailable = resolution.options.length === 0
  const needsCatalogUpgrade = unavailable
    && daemonVersion !== undefined
    && !releaseVersionGte(daemonVersion, REASONING_CATALOG_MIN_DAEMON_VERSION)
  const help = needsCatalogUpgrade
    ? t("updateConnectorForEffort")
    : unavailable
      ? t("effortNotAdjustable")
      : value === null
        ? t("effortRecommended")
        : selectedDescription ?? t("effortHigherLower")

  const triggerId = useId()
  const helpId = useId()

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={triggerId} className="text-xs text-muted-foreground">{t("reasoningEffort")}</Label>
      <Select
        items={items}
        value={selected}
        onValueChange={(next: string | null) => {
          onChange(!next || next === DEFAULT_VALUE ? null : next)
        }}
        disabled={disabled || unavailable}
      >
        <SelectTrigger
          id={triggerId}
          aria-label={t("reasoningEffort")}
          data-testid={tid.botReasoningEffort}
          className="w-full data-[size=default]:h-11 sm:data-[size=default]:h-8"
          aria-describedby={helpId}
        >
          <SelectValue placeholder={defaultLabel} />
        </SelectTrigger>
        <BotSelectMenuContent>
          <BotSelectMenuItem value={DEFAULT_VALUE}>{defaultLabel}</BotSelectMenuItem>
          {options.map((option) => (
            <BotSelectMenuItem key={option.value} value={option.value}>
              {effortLabel(option.value, t)}
            </BotSelectMenuItem>
          ))}
        </BotSelectMenuContent>
      </Select>
      <p id={helpId} className="text-xs text-muted-foreground">
        {help}
      </p>
    </div>
  )
}
