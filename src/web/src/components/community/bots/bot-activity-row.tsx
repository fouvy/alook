"use client"

import type { ReactNode } from "react"
import { BOT_WEBHOOK_PROVIDER_META, formatCanonicalMessageRef, type BotWebhookProvider } from "@alook/shared"
import { useIsMobile } from "@/hooks/use-mobile"
import { tid } from "@/lib/community/testids"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { AuditEvent, AuditKind } from "@/lib/community/models/audit"
import {
  formatAlookAuditCommand,
  formatAuditToolName,
} from "@/lib/community/bots/audit-event-summary"
import { formatImSenderLabel } from "@/lib/community/private-events"
import { getTranslator, useTranslations } from "@/hooks/use-locale"
import type { Translator } from "@/hooks/use-locale"

export function BotActivityRow({ event }: { event: AuditEvent }) {
  return (
    <div
      data-testid="bot-activity-row"
      className="group grid min-h-11 grid-cols-[64px_56px_minmax(0,1fr)] items-center gap-x-3 px-4 hover:bg-accent/30 sm:min-h-0 sm:items-baseline sm:py-1.5"
    >
      <time
        dateTime={event.createdAt}
        title={new Date(event.createdAt).toLocaleString()}
        className="font-mono text-[11px] tabular-nums text-muted-foreground/70"
      >
        {formatClock(event.createdAt)}
      </time>
      <KindTag kind={event.kind} />
      <div className="min-w-0 text-left">
        <RowBody event={event} />
      </div>
    </div>
  )
}

function KindTag({ kind }: { kind: AuditKind }) {
  const t = useTranslations("botsExtra")
  const { label, tone } = kindMeta(kind, t)
  return (
    <span
      className={`select-none font-mono text-[10px] font-medium uppercase tracking-wider ${tone}`}
      aria-label={label}
    >
      {label}
    </span>
  )
}

function kindMeta(kind: AuditKind, t: Translator): { label: string; tone: string } {
  if (kind === "cli_invocation") return { label: t("kindConnector"), tone: "text-foreground/70" }
  if (kind === "tool_call") return { label: t("kindTool"), tone: "text-muted-foreground" }
  if (kind === "text") return { label: t("kindText"), tone: "text-foreground/70" }
  if (kind === "turn_interrupt") return { label: t("kindStop"), tone: "text-foreground/70" }
  if (kind === "wake_trigger") return { label: t("kindWake"), tone: "text-foreground/70" }
  if (kind === "session_reset") return { label: t("kindReset"), tone: "text-foreground/70" }
  if (kind === "nap") return { label: t("kindNap"), tone: "text-foreground/70" }
  if (kind === "model_changed") return { label: t("kindModel"), tone: "text-foreground/70" }
  if (kind === "provider_changed") return { label: t("kindAiAgent"), tone: "text-foreground/70" }
  if (kind === "error") return { label: t("kindErr"), tone: "text-destructive" }
  return { label: t("kindThink"), tone: "text-muted-foreground/70" }
}

function lifecycleText(kind: AuditKind, t: Translator): { lead: string; detail: string } | undefined {
  if (kind === "turn_interrupt") return { lead: t("lifecycleStopLead"), detail: t("lifecycleStopDetail") }
  if (kind === "session_reset") return { lead: t("lifecycleResetLead"), detail: t("lifecycleResetDetail") }
  if (kind === "nap") return { lead: t("lifecycleNapLead"), detail: t("lifecycleNapDetail") }
  return undefined
}

function RowBody({ event }: { event: AuditEvent }) {
  const t = getTranslator("botsExtra")
  if (event.kind === "cli_invocation") {
    const command = formatAlookAuditCommand(event.payload)
    const subcommand = command.replace(/^alook\s+/, "")
    return (
      <TruncatedAuditLog fullText={command}>
        alook <span className="text-muted-foreground">{subcommand}</span>
      </TruncatedAuditLog>
    )
  }
  if (event.kind === "tool_call") {
    const p = event.payload as { name?: string; target?: string } | null
    const name = formatAuditToolName(event.payload)
    if (p?.target) {
      return (
        <TruncatedAuditLog fullText={`${name} · ${p.target}`}>
          {name} <span className="text-muted-foreground/60">·</span>{" "}
          <span className="text-muted-foreground">{p.target}</span>
        </TruncatedAuditLog>
      )
    }
    return <TruncatedAuditLog fullText={name}>{name}</TruncatedAuditLog>
  }
  const lifecycle = lifecycleText(event.kind, t)
  if (lifecycle) {
    return (
      <TruncatedAuditLog fullText={`${lifecycle.lead} ${lifecycle.detail}`} data-testid={`bot-activity-event-${event.kind}`}>
        <span>{lifecycle.lead}</span>{" "}<span className="text-muted-foreground">{lifecycle.detail}</span>
      </TruncatedAuditLog>
    )
  }
  if (event.kind === "model_changed") {
    const p = event.payload as { from?: string | null; to?: string | null } | null
    // Developer-facing audit surface — print the RAW stored ids (no card-style
    // shortening), with the literal `default` standing in for `null`.
    const from = p?.from ?? "default"
    const to = p?.to ?? "default"
    return (
      <TruncatedAuditLog
        fullText={`${from} → ${to}`}
        data-testid="bot-activity-event-model_changed"
      >
        {from} <span className="text-muted-foreground/60">→</span> {to}
      </TruncatedAuditLog>
    )
  }
  if (event.kind === "provider_changed") {
    const p = event.payload as { from?: string; to?: string } | null
    const from = p?.from ?? "?"
    const to = p?.to ?? "?"
    return (
      <TruncatedAuditLog
        fullText={`${from} → ${to}`}
        data-testid="bot-activity-event-provider_changed"
      >
        {from} <span className="text-muted-foreground/60">→</span> {to}
      </TruncatedAuditLog>
    )
  }
  if (event.kind === "error") {
    const p = event.payload as {
      scope?: string
      code?: string
      message?: string
      model?: string | null
    } | null
    const message = p?.message || t("somethingWentWrong")
    // The code/scope is the machine detail; the model names the common
    // bad-model culprit inline. Both muted so the message reads first.
    const detail = p?.model ? `${p?.code ?? t("errorFallbackCode")} · ${p.model}` : p?.code ?? p?.scope ?? t("errorFallbackCode")
    return (
      <TruncatedAuditLog
        fullText={`${message} · ${detail}`}
        data-testid="bot-activity-event-error"
      >
        <span className="text-destructive">{message}</span>{" "}
        <span className="text-muted-foreground/60">·</span>{" "}
        <span className="text-[11px] text-muted-foreground/70">{detail}</span>
      </TruncatedAuditLog>
    )
  }
  if (event.kind === "wake_trigger") {
    const p = event.payload as {
      channel?: string | null
      seq?: number | null
      senderHandle?: string
      reason?: "unread" | "mention" | "webhook" | "schedule" | "im"
      triggerName?: string
      provider?: string
      platform?: string
      senderLabel?: string
      chatLabel?: string
      summary?: string
      title?: string
    } | null
    if (p?.reason === "im") {
      const platformLabel =
        p.platform && Object.hasOwn(BOT_WEBHOOK_PROVIDER_META, p.platform)
          ? BOT_WEBHOOK_PROVIDER_META[p.platform as BotWebhookProvider].label
          : p.triggerName?.trim() || t("imFallback")
      const chatLabel = p.chatLabel?.trim() || null
      const senderLabel = p.senderLabel?.trim() || t("unknownSender")
      const displaySenderLabel = formatImSenderLabel(senderLabel) || senderLabel
      const summary = p.summary?.trim() || ""
      const header = chatLabel
        ? `${platformLabel} · ${chatLabel} · ${senderLabel}`
        : `${platformLabel} · ${senderLabel}`
      const detail = summary ? `${header} — ${summary}` : header
      return (
        <TruncatedAuditLog fullText={detail} data-testid="bot-activity-event-wake_trigger">
          {platformLabel} <span className="text-muted-foreground/60">·</span>{" "}
          {chatLabel ? (
            <>
              {chatLabel} <span className="text-muted-foreground/60">·</span>{" "}
            </>
          ) : null}
          {displaySenderLabel}
          {summary ? (
            <>
              {" "}
              <span className="text-muted-foreground/60">—</span>{" "}
              <span className="text-muted-foreground">{summary}</span>
            </>
          ) : null}
        </TruncatedAuditLog>
      )
    }
    if (p?.reason === "webhook") {
      const providerLabel =
        p.provider &&
        p.provider !== "generic" &&
        Object.hasOwn(BOT_WEBHOOK_PROVIDER_META, p.provider)
          ? BOT_WEBHOOK_PROVIDER_META[p.provider as BotWebhookProvider].label
          : null
      const triggerName = p.triggerName?.trim() || t("triggerFallback")
      const showProvider = Boolean(
        providerLabel && providerLabel.toLowerCase() !== triggerName.toLowerCase(),
      )
      const source = showProvider ? `${providerLabel} · ${triggerName}` : triggerName
      const summary = p.summary?.trim() || ""
      const detail = summary ? `${t("triggeredBy")} ${source} — ${summary}` : `${t("triggeredBy")} ${source}`
      return (
        <TruncatedAuditLog fullText={detail} data-testid="bot-activity-event-wake_trigger">
          <span className="text-muted-foreground">{t("triggeredBy")}</span>{" "}
          {showProvider ? (
            <>
              {providerLabel} <span className="text-muted-foreground/60">·</span> {triggerName}
            </>
          ) : (
            triggerName
          )}
          {summary ? (
            <>
              {" "}
              <span className="text-muted-foreground/60">—</span>{" "}
              <span className="text-muted-foreground">{summary}</span>
            </>
          ) : null}
        </TruncatedAuditLog>
      )
    }
    if (p?.reason === "schedule") {
      const title = p.title?.trim() || t("scheduledTaskFallback")
      const channel = p.channel?.trim() || null
      const seqLabel = p.seq != null ? `#${p.seq}` : ""
      const channelDisplay = channel && p.seq != null
        ? formatCanonicalMessageRef(channel, p.seq)
        : channel
      const detail = channelDisplay
        ? `${t("scheduled")} · ${title} ${t("in")} ${channelDisplay}`
        : `${t("scheduled")} · ${title}`
      return (
        <TruncatedAuditLog fullText={detail} data-testid="bot-activity-event-wake_trigger">
          <span className="text-muted-foreground">{t("scheduled")}</span>{" "}
          <span className="text-muted-foreground/60">·</span> {title}
          {channel ? (
            <>
              {" "}
              <span className="text-muted-foreground">{t("in")}</span> {channel}
              {seqLabel ? <span className="text-muted-foreground/70">{seqLabel}</span> : null}
            </>
          ) : null}
        </TruncatedAuditLog>
      )
    }
    const sender = p?.senderHandle ?? t("senderUnavailable")
    const channel = p?.channel ?? t("conversationUnavailable")
    const seqLabel = p?.seq != null ? `#${p.seq}` : ""
    const channelDisplay = p?.channel && p?.seq != null
      ? formatCanonicalMessageRef(p.channel, p.seq)
      : `${channel}${seqLabel}`
    const verb = p?.reason === "mention" ? t("mentionedBy") : t("wokenBy")
    const detail = `${verb} ${sender} ${t("in")} ${channelDisplay}`
    return (
      <TruncatedAuditLog fullText={detail} data-testid="bot-activity-event-wake_trigger">
        <span className="text-muted-foreground">{verb}</span> {sender}{" "}
        <span className="text-muted-foreground">{t("in")}</span> {channel}
        {seqLabel ? <span className="text-muted-foreground/70">{seqLabel}</span> : null}
      </TruncatedAuditLog>
    )
  }
  const p = event.payload as { text?: string; truncated?: boolean; chars?: number } | null
  const text = p?.text ?? ""
  const truncated = p?.truncated ?? false
  const chars = p?.chars ?? countCodepoints(text)
  // The daemon can cap stored thinking text. The tooltip reveals every
  // retained character and states the unavailable remainder honestly.
  const omittedChars = truncated ? Math.max(0, chars - countCodepoints(text)) : 0
  const fullText = omittedChars > 0
    ? `${text}\n${omittedChars === 1 ? t("charsNotRetainedOne") : t("charsNotRetained", { count: omittedChars })}`
    : text
  if (event.kind === "text") {
    return (
      <div className="flex min-w-0 items-center gap-2" data-testid="bot-activity-event-text">
        <TruncatedAuditLog fullText={fullText}>{text || t("textUnavailable")}</TruncatedAuditLog>
        {truncated && <span className="shrink-0 text-[11px] text-muted-foreground">{t("truncated")}</span>}
      </div>
    )
  }
  return (
    <TruncatedAuditLog
      fullText={fullText}
      className="text-[12.5px] text-muted-foreground"
    >
      {text}
    </TruncatedAuditLog>
  )
}

function TruncatedAuditLog({
  children,
  fullText,
  className = "",
  ...props
}: {
  children: ReactNode
  fullText: string
  className?: string
  "data-testid"?: string
}) {
  const t = useTranslations("botsExtra")
  const mobile = useIsMobile()
  const trigger = (
    <button
      type="button"
      data-activity-tooltip-trigger
      className="block min-h-11 w-full min-w-0 cursor-default rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 sm:min-h-0"
    >
      <span
        className={`block truncate font-mono text-[13px] text-foreground ${className}`}
        {...props}
      >
        {children}
      </span>
    </button>
  )
  if (mobile) return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogTitle className="pr-11">{t("activityDetails")}</DialogTitle>
        <ScrollArea
          className="rounded-none"
          viewportProps={{ "data-testid": tid.botActivityDetail }}
          viewportClassName="max-h-[calc(var(--app-overlay-safe-height)-8rem)] select-text whitespace-pre-wrap wrap-break-word font-mono text-xs leading-relaxed"
        >
          {fullText}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
  return (
    <Tooltip>
      <TooltipTrigger closeOnClick={false} render={trigger} />
      <TooltipContent
        role="tooltip"
        side="bottom"
        align="start"
        className="max-w-[min(32rem,calc(var(--app-safe-width)-2rem))] overflow-hidden p-0 font-mono text-[12px] leading-relaxed"
      >
        <ScrollArea
          viewportClassName="max-h-[min(24rem,calc(var(--app-overlay-safe-height)-2rem))] select-text whitespace-pre-wrap wrap-break-word"
          contentClassName="px-3 py-1.5"
        >
          {fullText}
        </ScrollArea>
      </TooltipContent>
    </Tooltip>
  )
}

/** Count Unicode codepoints (matches daemon's `truncateThinking` chars). */
function countCodepoints(s: string): number {
  return [...s].length
}

/** HH:MM:SS in local time — the reader is looking at their own workday. */
function formatClock(iso: string): string {
  const d = new Date(iso)
  const h = String(d.getHours()).padStart(2, "0")
  const m = String(d.getMinutes()).padStart(2, "0")
  const s = String(d.getSeconds()).padStart(2, "0")
  return `${h}:${m}:${s}`
}
