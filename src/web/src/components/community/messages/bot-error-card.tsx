"use client"

import { memo } from "react"
import { botErrorActivityHref, formatBotErrorFixPrompt, type BotErrorEmbed } from "@alook/shared"
import { Check, ChevronRight, CircleAlert, Copy } from "@/components/icons/lucide"
import { IconButton } from "@/components/ui/icon-button"
import { useTransientState } from "@/hooks/use-transient-state"
import { useUiHandlers } from "@/stores/community"
import { tid } from "@/lib/community/testids"
import { cn } from "@/lib/utils"
import { useTranslations, getTranslator } from "@/hooks/use-locale"

const COPY_FEEDBACK_MS = 1800

const KNOWN_ERROR_TITLES: Record<string, string> = {
  abnormal_exit: "abnormal_exit",
  runtime_not_available: "runtime_not_available",
  incompatible_configuration: "incompatible_configuration",
  handshake_timeout: "handshake_timeout",
  reset_required: "reset_required",
  provider_overloaded: "provider_overloaded",
  server_overloaded: "provider_overloaded",
  rate_limited: "rate_limited",
  model_not_found: "model_not_found",
  usage_limit_exceeded: "usage_limit_exceeded",
  unauthorized: "unauthorized",
  prompt_failed: "prompt_failed",
  native_execution_failed: "native_execution_failed",
  http_connection_failed: "http_connection_failed",
  response_too_many_failed_attempts: "response_too_many_failed_attempts",
  missing_outcome: "missing_outcome",
  turn_completed_before_command_acceptance: "turn_completed_before_command_acceptance",
  duplicate_conflict: "duplicate_conflict",
  enospc: "enospc",
  exit: "exit",
  failed_to_start: "failed_to_start",
  error: "error",
}

export function formatBotErrorTitle(code: string): string {
  const t = getTranslator("composer")
  const fallback = t("botError.titles.error")
  const trimmed = code.trim()
  if (!trimmed) return fallback
  const lower = trimmed.toLowerCase()
  const direct = KNOWN_ERROR_TITLES[lower]
  if (direct) return t(`botError.titles.${direct}`)
  const dotIdx = lower.lastIndexOf(".")
  const tail = dotIdx >= 0 && dotIdx < lower.length - 1 ? lower.slice(dotIdx + 1) : lower
  const mapped = KNOWN_ERROR_TITLES[tail]
  if (mapped) return t(`botError.titles.${mapped}`)
  const words = tail.replace(/[_-]+/gu, " ").replace(/\s+/gu, " ").trim()
  if (!words) return fallback
  return `${words.slice(0, 1).toUpperCase()}${words.slice(1)}`
}

function formatErrorClock(iso: string): { short: string; full: string } {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return { short: iso, full: iso }
  }
  const h = String(date.getHours()).padStart(2, "0")
  const m = String(date.getMinutes()).padStart(2, "0")
  const s = String(date.getSeconds()).padStart(2, "0")
  return {
    short: `${h}:${m}:${s}`,
    full: date.toLocaleString(),
  }
}

interface BotErrorCardProps {
  card: BotErrorEmbed
  readOnly?: boolean
  onOpenActivity?: (href: string) => void
  className?: string
}

export function BotErrorCard({
  card,
  readOnly = false,
  onOpenActivity,
  className,
}: BotErrorCardProps) {
  const t = useTranslations("composer")
  const uiHandlers = useUiHandlers()
  const [copied, setCopied] = useTransientState<boolean>(COPY_FEEDBACK_MS)
  const href = botErrorActivityHref(card.botId)
  const title = formatBotErrorTitle(card.code)
  const time = formatErrorClock(card.occurredAt)
  const showScope = Boolean(card.scope && card.scope !== card.code)
  const showModel = Boolean(card.model)

  const handleOpen = () => {
    if (readOnly) return
    if (onOpenActivity) {
      onOpenActivity(href)
      return
    }
    uiHandlers.cancelPendingNavigation?.()
    uiHandlers.navigatePath?.(href)
  }

  const handleCopy = async () => {
    if (readOnly) return
    const prompt = formatBotErrorFixPrompt(card)
    try {
      await navigator.clipboard?.writeText(prompt)
      setCopied(true)
    } catch {
      // Ignore clipboard permission failures.
    }
  }

  return (
    <div
      data-slot="bot-error-card"
      data-testid={tid.botErrorCard}
      role={readOnly ? "group" : undefined}
      aria-label={readOnly ? card.code : undefined}
      className={cn(
        "group/bot-error-card relative mt-1 flex w-full max-w-104 flex-col overflow-hidden rounded-xl border border-border/75 bg-card text-left text-card-foreground",
        !readOnly && "transition-colors duration-150 ease-out hover:border-foreground/20 hover:bg-muted/35 dark:hover:bg-accent/35 motion-reduce:transition-none",
        className,
      )}
    >
      {!readOnly && (
        <button
          type="button"
          data-testid={tid.botErrorCardOpen}
          aria-label={t("botError.openBotActivity", { code: card.code })}
          onClick={handleOpen}
          className="absolute inset-0 z-0 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        />
      )}

      <div className="pointer-events-none relative z-10 flex w-full flex-col">
        <div className="flex w-full flex-col gap-1.5 px-3.5 py-2.5">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="grid size-5 shrink-0 place-items-center rounded-md bg-destructive/10 text-destructive"
              >
                <CircleAlert className="size-3" strokeWidth={2} />
              </span>
              <span className="truncate text-sm font-medium leading-tight tracking-tight text-foreground">
                {title}
              </span>
            </div>

            {!readOnly && (
              <div className="inline-flex shrink-0 items-center gap-0.5 text-muted-foreground">
                <IconButton
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  data-testid={tid.botErrorCardCopy}
                  data-copied={copied ? "true" : undefined}
                  tooltip={copied ? t("common.copied") : t("botError.copyFixPrompt")}
                  aria-label={t("botError.copyFixPrompt")}
                  onClick={() => void handleCopy()}
                  className="pointer-events-auto relative z-20 size-6 rounded-md text-muted-foreground/75 hover:bg-accent hover:text-foreground"
                >
                  {copied ? (
                    <Check aria-hidden="true" className="size-3 text-primary" />
                  ) : (
                    <Copy aria-hidden="true" className="size-3" />
                  )}
                </IconButton>
                <ChevronRight
                  aria-hidden="true"
                  className="size-3.5 text-muted-foreground/45 transition-transform duration-150 group-hover/bot-error-card:translate-x-0.5 group-hover/bot-error-card:text-muted-foreground motion-reduce:transition-none motion-reduce:group-hover/bot-error-card:translate-x-0"
                />
              </div>
            )}
          </div>

          {card.message && (
            <div className="line-clamp-2 text-xs leading-relaxed text-muted-foreground wrap-anywhere">
              {card.message}
            </div>
          )}
        </div>

        <div className="flex w-full items-start justify-between gap-x-3 gap-y-1 border-t border-border/50 bg-muted/25 px-3.5 py-1.5 font-mono text-xs leading-snug text-muted-foreground dark:bg-muted/15">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="max-w-full truncate">{card.code}</span>
            {showScope && <span className="shrink-0">{card.scope}</span>}
            {showModel && <span className="max-w-full truncate">{card.model}</span>}
          </div>
          <time
            dateTime={card.occurredAt}
            title={time.full}
            className="shrink-0 tabular-nums"
          >
            {time.short}
          </time>
        </div>
      </div>
    </div>
  )
}

function foldGutterClassName(avatarSize: number): string {
  return avatarSize === 32 ? "h-6 w-8 shrink-0" : "h-6 w-10 shrink-0"
}

function foldGutterStyle(avatarSize: number): { width: number } | undefined {
  return avatarSize !== 40 && avatarSize !== 32 ? { width: avatarSize } : undefined
}

export const BotErrorFoldRow = memo(function BotErrorFoldRow({
  count,
  expanded,
  collapseAll = false,
  dateRangeLabel,
  avatarSize = 40,
  groupId,
  memberIds,
  onToggle,
  onToggleGroup,
}: {
  count: number
  expanded: boolean
  collapseAll?: boolean
  dateRangeLabel?: string
  avatarSize?: number
  groupId?: string
  memberIds?: readonly string[]
  onToggle?: () => void
  onToggleGroup?: (groupId: string, memberIds?: readonly string[]) => void
}) {
  const t = getTranslator("composer")
  const label = collapseAll
    ? expanded
      ? (count === 1 ? t("botError.hideAllErrorOne", { count }) : t("botError.hideAllErrorOther", { count }))
      : (count === 1 ? t("botError.allErrorOne", { count }) : t("botError.allErrorOther", { count }))
    : expanded
      ? (count === 1 ? t("botError.hideErrorOne", { count }) : t("botError.hideErrorOther", { count }))
      : (count === 1 ? t("botError.errorOne", { count }) : t("botError.errorOther", { count }))

  return (
    <div
      data-slot="bot-error-fold"
      data-bot-error-fold={expanded ? "expanded" : "collapsed"}
      className="flex h-6 min-w-0 items-center gap-2 text-xs text-muted-foreground"
    >
      <span
        aria-hidden="true"
        className={foldGutterClassName(avatarSize)}
        style={foldGutterStyle(avatarSize)}
      />
      <button
        type="button"
        data-testid={tid.botErrorFold}
        onClick={() => {
          if (onToggleGroup && groupId !== undefined) onToggleGroup(groupId, memberIds)
          else onToggle?.()
        }}
        aria-expanded={expanded}
        className="inline-flex h-6 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-2.5 text-left text-xs leading-none text-muted-foreground transition-colors duration-150 hover:border-foreground/20 hover:bg-muted/75 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronRight
          aria-hidden="true"
          className={cn(
            "size-3 shrink-0 text-muted-foreground/75 transition-transform duration-150 motion-reduce:transition-none",
            expanded && "rotate-90",
          )}
        />
        {!expanded && (
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-destructive/75"
          />
        )}
        <span className="truncate font-medium">{label}</span>
        {!expanded && dateRangeLabel && (
          <>
            <span aria-hidden="true" className="shrink-0 opacity-45">·</span>
            <span className="truncate font-normal">{dateRangeLabel}</span>
          </>
        )}
      </button>
    </div>
  )
})
