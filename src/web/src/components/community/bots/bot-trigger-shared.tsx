"use client"

import { useState, type ReactNode } from "react"
import {
  BOT_WEBHOOK_PROVIDER_META,
  BOT_WEBHOOK_SECRET_MAX_LENGTH,
  BOT_WEBHOOK_SECRET_MIN_LENGTH,
  BotWebhookUpdateSchema,
  isFeishuFamilyProvider,
  type BotWebhookProvider,
} from "@alook/shared"
import {
  Check,
  ChevronDown,
  CircleCheck,
  Copy,
  RefreshCw,
} from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useBotImQrStatus } from "@/hooks/community/use-bot-webhooks"
import { useCommunityViewSource } from "@/hooks/community/use-community-view-source"
import { getErrorMessage } from "@/lib/api/client"
import { encodeQrCode } from "@/lib/community/qr-code"
import { isAbortError } from "@/lib/errors"
import { cn } from "@/lib/utils"
import { handleMessageExternalLinkClick } from "@/components/community/messages/markdown/message-external-link"
import { getTranslator, useTranslations } from "@/hooks/use-locale"

export const TRIGGER_CONTROL_CLASS = "h-11 sm:h-8"
const TRIGGER_COMPACT_CONTROL_CLASS = "h-10 sm:h-8"

export function triggerUrlLabel(provider: BotWebhookProvider): string {
  const t = getTranslator("botsExtra")
  if (isFeishuFamilyProvider(provider)) return t("botTriggerEventCallbackUrl")
  if (provider === "slack") return t("botTriggerEventRequestUrl")
  return t("botTriggerLink")
}

function useCopyText(sourceKey: string) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle")
  const source = useCommunityViewSource(sourceKey)

  const copy = async (text: string) => {
    const assert = source.capture()
    try {
      assert()
      await navigator.clipboard.writeText(text)
      assert()
      setCopyState("copied")
    } catch (cause) {
      if (!isAbortError(cause)) {
        try {
          assert()
          setCopyState("error")
        } catch {
          return
        }
      }
    }
  }

  return { copyState, setCopyState, copy }
}

export function DisclosureToggle({
  open,
  onToggle,
  label,
  testId,
  compact = false,
}: {
  open: boolean
  onToggle: () => void
  label: string
  testId?: string
  compact?: boolean
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-testid={testId}
      aria-expanded={open}
      onClick={onToggle}
      className={cn(
        "-ml-2 w-fit gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground",
        compact ? "h-9 sm:h-7" : "h-11 sm:h-7",
      )}
    >
      <ChevronDown
        aria-hidden
        className={cn(
          "size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
          open ? "rotate-0" : "-rotate-90",
        )}
      />
      {label}
    </Button>
  )
}

export function MonoInputField({
  id,
  label,
  testId,
  value,
  onChange,
  placeholder,
  disabled,
  required,
  maxLength,
  type = "password",
  autoComplete = "new-password",
  compact = false,
}: {
  id: string
  label: string
  testId: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled: boolean
  required?: boolean
  maxLength?: number
  type?: "password" | "text"
  autoComplete?: string
  compact?: boolean
}) {
  const control = compact ? TRIGGER_COMPACT_CONTROL_CLASS : TRIGGER_CONTROL_CLASS
  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      <Label htmlFor={id} className={compact ? "text-xs font-medium text-foreground" : undefined}>
        {label}
      </Label>
      <Input
        id={id}
        data-testid={testId}
        type={type === "password" ? "password" : undefined}
        className={`${control} font-mono text-xs`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
      />
    </div>
  )
}

export function SetupStepsList({
  label,
  steps,
  boxed = false,
}: {
  label: string
  steps: readonly string[]
  boxed?: boolean
}) {
  const t = useTranslations("botsExtra")
  return (
    <div className={boxed ? "space-y-1.5 rounded-lg bg-muted/40 p-2.5" : "space-y-2"}>
      <p className="text-xs font-medium text-foreground">{t("connectInLabel", { label })}</p>
      <ol className="list-decimal space-y-1 pl-4 text-xs leading-5 text-muted-foreground">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  )
}

export function CopyableWellField({
  id,
  label,
  value,
  testId,
  compact = false,
}: {
  id: string
  label: string
  value: string
  testId: string
  compact?: boolean
}) {
  const t = useTranslations("botsExtra")
  const { copyState, copy } = useCopyText(`webhook-copy:${id}`)
  const control = compact ? TRIGGER_COMPACT_CONTROL_CLASS : TRIGGER_CONTROL_CLASS

  return (
    <div
      data-slot="invite-link-well"
      className={compact ? "space-y-1.5 rounded-lg p-2.5" : "space-y-2 rounded-xl p-3"}
    >
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <div className={compact ? "flex items-center gap-1.5" : "flex items-center gap-2"}>
        <Input
          id={id}
          data-testid={testId}
          className={`${control} min-w-0 flex-1 font-mono text-xs`}
          readOnly
          value={value}
          autoComplete="off"
          spellCheck={false}
          onFocus={(event) => event.target.select()}
        />
        <Button
          type="button"
          variant="ghost"
          size={compact ? "sm" : undefined}
          className={cn(control, "shrink-0 gap-1.5", compact ? "px-2.5" : "px-3")}
          aria-label={t("copyAria", { label })}
          onClick={() => {
            void copy(value)
          }}
        >
          {copyState === "copied" ? (
            <Check className={compact ? "size-3.5" : "size-4"} aria-hidden />
          ) : (
            <Copy className={compact ? "size-3.5" : "size-4"} aria-hidden />
          )}
          {copyState === "copied" ? t("copied") : t("copy")}
        </Button>
      </div>
      {copyState === "error" ? (
        <p role="status" className="text-xs text-muted-foreground">
          {t("copyFailedManual")}
        </p>
      ) : null}
    </div>
  )
}

export function ExternalSecretSaveForm({
  id,
  provider,
  saved,
  saving,
  value,
  onChange,
  onSave,
  inputTestId,
  saveTestId,
  compact = false,
}: {
  id: string
  provider: BotWebhookProvider
  saved: boolean
  saving: boolean
  value: string
  onChange: (value: string) => void
  onSave: (secret: string) => Promise<void>
  inputTestId: string
  saveTestId: string
  compact?: boolean
}) {
  const t = useTranslations("botsExtra")
  const [error, setError] = useState<string | null>(null)
  const meta = BOT_WEBHOOK_PROVIDER_META[provider]
  const control = compact ? TRIGGER_COMPACT_CONTROL_CLASS : TRIGGER_CONTROL_CLASS

  if (saved) {
    return (
      <p className={cn("flex items-center gap-2 text-foreground", compact ? "text-xs" : "text-sm")}>
        <Check className="size-4 shrink-0 text-status-online" aria-hidden />
        <span>{t("verificationKeySavedActive", { provider: meta.label })}</span>
      </p>
    )
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (saving) return
        setError(null)
        const parsed = BotWebhookUpdateSchema.safeParse({ signingSecret: value })
        if (!parsed.success || !parsed.data.signingSecret) {
          setError(
            parsed.error?.issues[0]?.message ??
              t("keyMinLength", { min: BOT_WEBHOOK_SECRET_MIN_LENGTH }),
          )
          return
        }
        void onSave(parsed.data.signingSecret)
          .then(() => {
            onChange("")
          })
          .catch((cause) => {
            if (!isAbortError(cause)) {
              setError(getErrorMessage(cause, t("couldNotSaveVerificationKey")))
            }
          })
      }}
    >
      <Label htmlFor={id} className={compact ? "text-xs" : undefined}>
        {t("pasteKeyFrom", { provider: meta.label })}
      </Label>
      <div className={compact ? "flex items-center gap-1.5" : "flex items-center gap-2"}>
        <Input
          id={id}
          data-testid={inputTestId}
          type="password"
          className={`${control} min-w-0 flex-1 font-mono text-xs`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={BOT_WEBHOOK_SECRET_MAX_LENGTH}
          placeholder={meta.secretPlaceholder}
          autoComplete="new-password"
          disabled={saving}
        />
        <Button
          type="submit"
          variant={compact ? "default" : "secondary"}
          size={compact ? "sm" : undefined}
          className={cn(control, "shrink-0", compact ? undefined : "px-3")}
          data-testid={saveTestId}
          disabled={saving || value.trim().length === 0}
        >
          {saving ? t("saving") : t("save")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  )
}

export function ImPairingCodeWell({
  sourceKey,
  provider,
  code,
  isExpired = false,
  botUsername,
  refreshing,
  refreshError,
  onRefresh,
  codeTestId,
  refreshTestId,
  compact = false,
}: {
  sourceKey: string
  provider: BotWebhookProvider
  code: string | null
  isExpired?: boolean
  botUsername: string | null
  refreshing: boolean
  refreshError: string | null
  onRefresh: () => void
  codeTestId: string
  refreshTestId: string
  compact?: boolean
}) {
  const t = useTranslations("botsExtra")
  const { copyState, setCopyState, copy } = useCopyText(sourceKey)
  const meta = BOT_WEBHOOK_PROVIDER_META[provider]
  const formattedCode = code && code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code
  const tgHandle =
    provider === "telegram" && botUsername ? botUsername.replace(/^@/, "") : null
  const control = compact ? TRIGGER_COMPACT_CONTROL_CLASS : TRIGGER_CONTROL_CLASS

  return (
    <>
      <div className={compact ? "space-y-0.5" : "space-y-1 pt-1"}>
        <p className={cn("font-medium text-foreground", compact ? "text-xs" : "text-sm")}>
          {t("verifyAccount", { label: meta.label })}
        </p>
        <p className="text-xs leading-5 text-muted-foreground">
          {tgHandle
            ? t("sendCodeTelegram", { handle: tgHandle })
            : t("sendCodeGeneric", { label: meta.label })}
        </p>
      </div>

      {code && !isExpired ? (
        <div
          data-slot="invite-link-well"
          className={compact ? "space-y-2 rounded-lg p-2.5" : "space-y-2 rounded-xl p-3"}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              data-testid={codeTestId}
              className={cn(
                "font-mono font-semibold tracking-widest text-foreground",
                compact ? "text-lg" : "text-xl",
              )}
            >
              {formattedCode}
            </span>
            <Button
              type="button"
              variant="ghost"
              size={compact ? "sm" : undefined}
              className={cn(control, "shrink-0 gap-1.5", compact ? "px-2.5" : "px-3")}
              aria-label={t("copyPairingCode")}
              onClick={() => {
                void copy(code)
              }}
            >
              {copyState === "copied" ? (
                <Check className={compact ? "size-3.5" : "size-4"} aria-hidden />
              ) : (
                <Copy className={compact ? "size-3.5" : "size-4"} aria-hidden />
              )}
              {copyState === "copied" ? t("copied") : t("copy")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-warning" />
              <span>{t("waitingForMessage")}</span>
            </span>
            {tgHandle ? (
              <a
                href={`https://t.me/${encodeURIComponent(tgHandle)}?start=${encodeURIComponent(code)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  void handleMessageExternalLinkClick(event, event.currentTarget.href)
                }}
                className="font-medium text-foreground underline underline-offset-2"
              >
                {t("openHandle", { handle: tgHandle })}
              </a>
            ) : null}
          </div>

          {copyState === "error" ? (
            <p role="status" className="text-xs text-muted-foreground">
              {t("copyFailedEnterCode", { code, label: meta.label })}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border border-border/70 bg-muted/40 p-3.5">
          <p className="text-xs leading-5 text-muted-foreground">
            {isExpired
              ? t("pairingCodeExpired")
              : t("generatePairingCode")}
          </p>
        </div>
      )}

      {refreshError ? (
        <p role="alert" className="text-xs text-destructive">
          {refreshError}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            "gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground",
            compact ? "-ml-2 h-8" : "h-9 sm:h-7",
          )}
          data-testid={refreshTestId}
          disabled={refreshing}
          onClick={() => {
            setCopyState("idle")
            onRefresh()
          }}
        >
          <RefreshCw className="size-3.5" aria-hidden />
          {refreshing ? t("refreshing") : t("refreshCode")}
        </Button>
      </div>
    </>
  )
}

export function WeChatQrStage({
  botId,
  triggerId,
  machineName,
  machineOnline,
  starting,
  startError,
  initialConnected = false,
  initialAccountLabel = null,
  initialDaemonError = null,
  onGenerate,
  svgTestId,
  statusTestId,
  generateTestId,
  compact = false,
  backAction,
  laterAction,
  doneAction,
}: {
  botId: string
  triggerId: string
  machineName: string | null
  machineOnline: boolean | null
  starting: boolean
  startError: string | null
  initialConnected?: boolean
  initialAccountLabel?: string | null
  initialDaemonError?: string | null
  onGenerate: () => void
  svgTestId: string
  statusTestId: string
  generateTestId: string
  compact?: boolean
  backAction?: ReactNode
  laterAction?: ReactNode
  doneAction?: ReactNode
}) {
  const t = useTranslations("botsExtra")
  const qrQuery = useBotImQrStatus(botId, triggerId, true)
  const qrState = qrQuery.qrState
  const machineLabel = machineName ?? t("yourMachine")
  const isOffline = machineOnline === false || qrState?.connectionStatus === "machine_offline"
  const control = compact ? TRIGGER_COMPACT_CONTROL_CLASS : TRIGGER_CONTROL_CLASS
  const qrSize = compact ? 176 : 200
  const skeletonSizeClass = compact ? "size-44" : "size-50"

  const qrStatus =
    qrState?.qrStatus ??
    (qrState?.connectionStatus === "connected" || initialConnected ? "confirmed" : "idle")
  const qrUrl = qrState?.qrUrl ?? null
  const accountLabel = qrState?.botAccountLabel ?? initialAccountLabel
  const errorText = startError ?? qrState?.error ?? initialDaemonError

  let qrMatrix: ReturnType<typeof encodeQrCode> | null = null
  if (qrUrl && (qrStatus === "pending" || qrStatus === "scanned")) {
    try {
      qrMatrix = encodeQrCode(qrUrl)
    } catch {
      qrMatrix = null
    }
  }

  if (isOffline) {
    return (
      <div className={compact ? "space-y-2.5" : "space-y-4"}>
        <p className={cn("text-warning", compact ? "text-xs" : "text-sm")} data-testid={statusTestId}>
          {t("startMachineToLinkWechat", { machine: machineLabel })}
        </p>
        <div className={cn("flex gap-2", compact ? "justify-start" : "justify-end")}>
          {backAction}
          <Button
            type="button"
            size={compact ? "sm" : undefined}
            variant={compact ? "secondary" : "default"}
            className={control}
            data-testid={generateTestId}
            disabled
          >
            {t("generateQrCode")}
          </Button>
        </div>
      </div>
    )
  }

  if (starting) {
    return (
      <div
        className={cn("flex flex-col items-center", compact ? "gap-2.5 py-2" : "gap-3 py-4")}
        data-testid={statusTestId}
      >
        <Skeleton className={`${skeletonSizeClass} rounded-xl`} aria-label={t("generatingQrCode")} />
        <p className="text-xs text-muted-foreground">
          {t("requestingWechatQr", { machine: machineLabel })}
        </p>
      </div>
    )
  }

  if (qrStatus === "confirmed") {
    return (
      <div className={compact ? "space-y-2" : "space-y-5 py-2"} data-testid={statusTestId}>
        <div
          className={cn(
            "flex items-center font-medium text-foreground",
            compact ? "gap-2 text-xs" : "gap-2.5 text-sm",
          )}
        >
          <CircleCheck
            className={cn("shrink-0 text-status-online", compact ? "size-4" : "size-5")}
            aria-hidden
          />
          <span>{t("connectedViaMachine", { machine: machineLabel })}</span>
        </div>
        {accountLabel ? (
          <p className="font-mono text-xs text-muted-foreground">{accountLabel}</p>
        ) : null}
        <div className={cn("flex gap-2", compact ? "justify-start" : "justify-end")}>
          <Button
            type="button"
            variant="ghost"
            size={compact ? "sm" : undefined}
            className={compact ? "h-8 px-2 text-xs" : control}
            data-testid={generateTestId}
            onClick={onGenerate}
          >
            {t("rescanQr")}
          </Button>
          {doneAction}
        </div>
      </div>
    )
  }

  if (qrStatus === "pending" || qrStatus === "scanned") {
    return (
      <div className={cn("flex flex-col items-center", compact ? "gap-2.5 py-1" : "gap-4 py-2")}>
        <div
          className={cn(
            "relative inline-flex items-center justify-center rounded-xl bg-white shadow-xs",
            compact ? "p-2.5" : "p-3",
          )}
        >
          {qrMatrix ? (
            <svg
              data-testid={svgTestId}
              role="img"
              aria-label={t("wechatLoginQrCode")}
              viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
              width={qrSize}
              height={qrSize}
              shapeRendering="crispEdges"
              className={cn("text-black", qrStatus === "scanned" && "opacity-35")}
            >
              <rect width={qrMatrix.size} height={qrMatrix.size} className="fill-white" />
              <path d={qrMatrix.pathData} fill="currentColor" />
            </svg>
          ) : (
            <div
              className={`flex ${skeletonSizeClass} items-center justify-center text-center text-xs text-black/70`}
            >
              {t("qrCodeUnavailable")}
            </div>
          )}
          {qrStatus === "scanned" ? (
            <div className="absolute inset-0 flex items-center justify-center p-3 text-center">
              <span className="rounded-lg bg-black/90 px-2.5 py-1 text-xs font-medium text-white">
                {t("scannedConfirmOnPhone")}
              </span>
            </div>
          ) : null}
        </div>
        <p className="text-center text-xs text-muted-foreground" data-testid={statusTestId}>
          {qrStatus === "scanned"
            ? t("scannedConfirmLogin")
            : t("scanWithWechat")}
        </p>
        <div className={cn("flex gap-2", compact ? "justify-center" : "w-full justify-end")}>
          {laterAction}
          <Button
            type="button"
            variant="secondary"
            size={compact ? "sm" : undefined}
            className={control}
            data-testid={generateTestId}
            onClick={onGenerate}
          >
            {t("refreshQr")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={compact ? "space-y-2.5" : "space-y-4"}>
      {qrStatus === "expired" ? (
        <p className={cn("text-warning", compact ? "text-xs" : "text-sm")} data-testid={statusTestId}>
          {errorText || t("qrCodeExpired")}
        </p>
      ) : errorText ? (
        <p
          role="alert"
          className={cn("text-destructive", compact ? "text-xs" : "text-sm")}
          data-testid={statusTestId}
        >
          {errorText}
        </p>
      ) : (
        <p
          className={cn("text-muted-foreground", compact ? "text-xs" : "text-sm")}
          data-testid={statusTestId}
        >
          {t("generateQrAndScan")}
        </p>
      )}
      <div className={cn("flex gap-2", compact ? "justify-start" : "justify-end")}>
        {backAction}
        <Button
          type="button"
          size={compact ? "sm" : undefined}
          className={control}
          data-testid={generateTestId}
          onClick={onGenerate}
        >
          {qrStatus === "expired" || errorText ? t("generateNewQr") : t("generateQrCode")}
        </Button>
      </div>
    </div>
  )
}
