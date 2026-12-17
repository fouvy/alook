"use client"

import { useAtom, useCreateAtom } from "@tanstack/react-store"
import {
  BOT_WEBHOOK_MAX_PER_BOT,
  BOT_WEBHOOK_NAME_MAX_LENGTH,
  BOT_WEBHOOK_PROVIDER_META,
  BOT_WEBHOOK_SECRET_MAX_LENGTH,
  BotWebhookCreateSchema,
  BotWebhookUpdateSchema,
  defaultBotImAccessPolicy,
  isFeishuFamilyProvider,
  type BotImAccessPolicy,
  type BotTriggerCategory,
  type BotWebhookCreateInput,
  type BotWebhookDelivery,
  type BotWebhookProvider,
  type BotWebhookSummary,
  type BotWebhookUpdateInput,
} from "@alook/shared"
import {
  ChevronDown,
  ChevronLeft,
  CircleCheck,
  KeyRound,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Trash2,
  UserPlus,
} from "@/components/icons/lucide"
import { toast } from "sonner"
import { AgentAvatar } from "@/components/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { ConfirmDialog, UnsavedChangesDialog } from "@/components/ui/confirm-dialog"
import { FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsCount, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  useBotWebhookDeliveries,
  useBotWebhooks,
} from "@/hooks/community/use-bot-webhooks"
import { useSyncUnsavedDirty, useUnsavedCloseGuard } from "@/hooks/use-unsaved-close-guard"
import { getErrorMessage } from "@/lib/api/client"
import { formatRelativeTime } from "@/lib/community/format-time"
import { tid } from "@/lib/community/testids"
import { isAbortError } from "@/lib/errors"
import { cn } from "@/lib/utils"
import { ConversationResolutionErrorFrame } from "../channels/conversation-resolution-error-frame"
import { CommunitySheet } from "../shell/community-sheet"
import {
  CopyableWellField,
  DisclosureToggle,
  ExternalSecretSaveForm,
  ImPairingCodeWell,
  MonoInputField,
  SetupStepsList,
  TRIGGER_CONTROL_CLASS,
  triggerUrlLabel,
  WeChatQrStage,
} from "./bot-trigger-shared"
import { BotTriggerProviderChooser } from "./bot-trigger-provider-chooser"
import { WebhookProviderIcon } from "./webhook-provider-icon"
import { getTranslator, useTranslations } from "@/hooks/use-locale"

const control = TRIGGER_CONTROL_CLASS

type SheetView =
  | { kind: "list" }
  | { kind: "choose"; category: BotTriggerCategory }
  | { kind: "create"; provider: BotWebhookProvider }
  | { kind: "edit"; webhook: BotWebhookSummary }
  | { kind: "pair"; webhookId: string; fallbackWebhook: BotWebhookSummary }
  | { kind: "qr"; webhookId: string; fallbackWebhook: BotWebhookSummary }

type RevealedCredentials = {
  heading: string
  webhook: BotWebhookSummary
  webhookUrl?: string
  signingSecret: string | null
}

type DoneDialogState = {
  open: boolean
  title: string
  description: string
  confirmLabel: string
}

type ConfirmWebhookDialogState = {
  open: boolean
  webhook: BotWebhookSummary | null
}

function formatDeliveryError(error: string | null): string | null {
  if (!error) return null
  const t = getTranslator("botsExtra")
  switch (error) {
    case "machine_offline":
      return t("deliveryMachineOffline")
    case "bot_inactive":
      return t("deliveryBotInactive")
    case "bot_unbound":
      return t("deliveryBotUnbound")
    case "event_filtered":
      return null
    case "sender_not_allowed":
      return null
    case "mention_required":
      return null
    case "pairing_code_expired":
      return t("deliveryPairingCodeExpired")
    case "session_expired":
      return t("deliverySessionExpired")
    default:
      return error
  }
}

function isConnectionHandshake(delivery: Pick<BotWebhookDelivery, "status" | "eventType">): boolean {
  return (
    delivery.status === "ignored" &&
    (delivery.eventType === "ping" || delivery.eventType === "url_verification")
  )
}

function triggerStateNote(
  delivery: Pick<BotWebhookDelivery, "direction" | "status" | "eventType" | "lastError">,
): string | null {
  const t = getTranslator("botsExtra")
  if (delivery.direction === "outbound") {
    return delivery.status === "failed" ? t("usageReplyFailed") : t("usageReplied")
  }
  if (isConnectionHandshake(delivery)) return t("usageConnected")
  switch (delivery.status) {
    case "dispatched":
      return null
    case "pending":
      return delivery.lastError === "machine_offline" ? t("usageQueuedOffline") : t("usagePending")
    case "blocked":
      return t("usageBlockedNotAllowed")
    case "ignored":
      if (delivery.lastError === "mention_required") return t("usageIgnoredNoMention")
      return delivery.lastError === "event_filtered" ? t("usageFiltered") : t("usageSkipped")
    case "failed":
      return t("usageFailed")
  }
}

function triggerDotClass(
  delivery: Pick<BotWebhookDelivery, "direction" | "status" | "eventType">,
): string {
  if (delivery.direction === "outbound") {
    return delivery.status === "failed" ? "bg-destructive" : "bg-status-online"
  }
  if (isConnectionHandshake(delivery)) return "bg-status-online"
  switch (delivery.status) {
    case "dispatched":
      return "bg-status-online"
    case "failed":
      return "bg-destructive"
    case "pending":
      return "bg-warning"
    case "blocked":
    case "ignored":
      return "bg-muted-foreground/50"
  }
}

function effectiveWebhookProvider(webhook: Pick<BotWebhookSummary, "provider" | "region">): BotWebhookProvider {
  return webhook.provider === "feishu" && webhook.region === "global" ? "lark" : webhook.provider
}

function triggerSubtitle(webhook: BotWebhookSummary): string {
  const t = getTranslator("botsExtra")
  const effectiveProvider = effectiveWebhookProvider(webhook)
  const meta = BOT_WEBHOOK_PROVIDER_META[effectiveProvider]
  if (webhook.category === "im") {
    const parts: string[] = [meta.label]
    if (webhook.provider === "telegram" && webhook.botUsername) {
      parts.push(`@${webhook.botUsername.replace(/^@/, "")}`)
    }
    if (webhook.provider === "wechat") {
      parts.push(t("webhookSubtitleWechatDmOnly"))
      if (webhook.botAccountLabel) parts.push(webhook.botAccountLabel)
      if (webhook.machineName) parts.push(t("webhookSubtitleVia", { machine: webhook.machineName }))
    } else {
      parts.push(webhook.requireMentionInGroups ? t("webhookSubtitleDmMentions") : t("webhookSubtitleDmGroups"))
    }
    if (webhook.lastTriggeredAt) {
      parts.push(t("webhookSubtitleLastMessage", { time: formatRelativeTime(webhook.lastTriggeredAt) }))
    }
    return parts.join(" · ")
  }
  const parts: string[] = [meta.label]
  if (webhook.lastTriggeredAt) {
    parts.push(t("webhookSubtitleLastTriggered", { time: formatRelativeTime(webhook.lastTriggeredAt) }))
  }
  return parts.join(" · ")
}

function parseAllowedSendersInput(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(/[\n,]+/)
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0),
    ),
  ]
}

function parseEventFilterInput(raw: string): string[] | null {
  const entries = [
    ...new Set(
      raw
        .split(/[\n,]+/)
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0),
    ),
  ]
  return entries.length > 0 ? entries : null
}

function eventFilterPlaceholder(provider: BotWebhookProvider): string {
  switch (provider) {
    case "github":
      return "workflow_run.completed, pull_request.opened"
    case "linear":
      return "issue.create, comment.create"
    case "sentry":
      return "issue.created, event_alert"
    case "stripe":
      return "invoice.payment_failed, customer.subscription"
    case "vercel":
      return "deployment.error, deployment.created"
    case "gitlab":
      return "pipeline.failed, merge_request.open"
    case "openai":
      return "batch.completed, response.failed"
    case "resend":
      return "email.bounced, email.complained"
    case "clerk":
      return "user.created, organization.created"
    case "polar":
      return "order.created, subscription.canceled"
    default:
      return "deploy.failed, alert"
  }
}

function eventFilterHint(provider: BotWebhookProvider): string {
  const t = getTranslator("botsExtra")
  switch (provider) {
    case "github":
      return t("webhookEventFilterHintGithub")
    case "stripe":
      return t("webhookEventFilterHintStripe")
    default:
      return t("webhookEventFilterHintGeneric")
  }
}

function StatusDotLabel({
  tone,
  label,
}: {
  tone: "warning" | "destructive"
  label: string
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", tone === "warning" ? "text-warning" : "text-destructive")}>
      <span aria-hidden="true" className={cn("inline-block size-1.5 rounded-full", tone === "warning" ? "bg-warning" : "bg-destructive")} />
      <span>{label}</span>
    </span>
  )
}

function TriggerStatusBadge({ webhook }: { webhook: BotWebhookSummary }) {
  const t = useTranslations("botsExtra")
  switch (webhook.connectionStatus) {
    case "connected":
      return webhook.category === "im" ? (
        <span
          aria-label={t("webhookConnected")}
          title={t("webhookConnected")}
          className="inline-block size-2 shrink-0 rounded-full bg-status-online"
        />
      ) : null
    case "paused":
      return <Badge variant="outline">{t("webhookPaused")}</Badge>
    case "setup_required":
      return <Badge variant="outline">{t("webhookFinishSetup")}</Badge>
    case "pairing_required":
      return <Badge variant="outline">{t("webhookPairAccount")}</Badge>
    case "scan_required":
      return <Badge variant="outline">{t("webhookScanToConnect")}</Badge>
    case "session_expired":
      return <StatusDotLabel tone="warning" label={t("webhookSessionExpired")} />
    case "machine_offline":
      return <StatusDotLabel tone="warning" label={t("webhookMachineOffline")} />
    case "error":
      return <StatusDotLabel tone="destructive" label={t("webhookError")} />
  }
}

function ImPairingSection({
  botName,
  webhook,
  refreshing,
  onRefreshCode,
}: {
  botName: string
  webhook: BotWebhookSummary
  refreshing: boolean
  onRefreshCode: (webhookId: string) => Promise<void>
}) {
  const t = useTranslations("botsExtra")
  const [refreshError, setRefreshError] = useAtom(useCreateAtom<string | null>(null))
  const meta = BOT_WEBHOOK_PROVIDER_META[effectiveWebhookProvider(webhook)]
  const isPaired = webhook.accessPolicy === "anyone" || webhook.allowedSenders.length > 0
  const code = webhook.pairingCode
  const isExpired = !code && Boolean(webhook.pairingExpiresAt)

  const triggerRefresh = async () => {
    setRefreshError(null)
    try {
      await onRefreshCode(webhook.id)
    } catch (cause) {
      if (!isAbortError(cause)) {
        setRefreshError(getErrorMessage(cause, t("couldNotGeneratePairingCode")))
      }
    }
  }

  if (isPaired) {
    return (
      <div
        data-testid={tid.botImPairingPanel}
        className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/40 p-3.5"
      >
        <CircleCheck className="mt-0.5 size-4 shrink-0 text-status-online" aria-hidden />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-sm font-medium text-foreground">{t("accountVerified")}</p>
          <p className="text-xs leading-5 text-muted-foreground">
            {t("accountVerifiedDesc", { bot: botName, provider: meta.label })}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div data-testid={tid.botImPairingPanel} className="space-y-3">
      <Separator />
      <ImPairingCodeWell
        sourceKey={`im-pair:${webhook.id}`}
        provider={webhook.provider}
        code={code}
        isExpired={isExpired}
        botUsername={webhook.botUsername}
        refreshing={refreshing}
        refreshError={refreshError}
        onRefresh={() => {
          void triggerRefresh()
        }}
        codeTestId={tid.botImPairingCode}
        refreshTestId={tid.botImPairingRefresh}
      />
    </div>
  )
}

function ImPairingPanel({
  botName,
  webhook,
  refreshing,
  onRefreshCode,
  onDone,
}: {
  botName: string
  webhook: BotWebhookSummary
  refreshing: boolean
  onRefreshCode: (webhookId: string) => Promise<void>
  onDone: () => void
}) {
  const t = useTranslations("botsExtra")
  const meta = BOT_WEBHOOK_PROVIDER_META[effectiveWebhookProvider(webhook)]
  const isPaired = webhook.accessPolicy === "anyone" || webhook.allowedSenders.length > 0

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <WebhookProviderIcon provider={webhook.provider} className="size-5 shrink-0" />
          <h3 className="text-base font-medium">
            {isPaired ? t("webhookReadyTitle", { name: webhook.name }) : t("verifyWebhookTitle", { name: webhook.name })}
          </h3>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">
          {isPaired
            ? t("webhookLinkedAccount", { provider: meta.label, bot: botName })
            : t("webhookQuickCheck", { bot: botName })}
        </p>
      </div>

      <ImPairingSection
        botName={botName}
        webhook={webhook}
        refreshing={refreshing}
        onRefreshCode={onRefreshCode}
      />

      <div className="flex justify-end gap-2">
        <Button type="button" variant={isPaired ? "default" : "ghost"} className={control} onClick={onDone}>
          {isPaired ? t("done") : t("skipForNow")}
        </Button>
      </div>
    </section>
  )
}

function CredentialsReveal({
  botName,
  revealed,
  liveWebhook,
  testing,
  savingSecret,
  refreshingPairing,
  onDirtyChange,
  onSaveExternalSecret,
  onRefreshPairingCode,
  onSendTest,
  onRequestDone,
}: {
  botName: string
  revealed: RevealedCredentials
  liveWebhook: BotWebhookSummary
  testing: boolean
  savingSecret: boolean
  refreshingPairing: boolean
  onDirtyChange?: (dirty: boolean) => void
  onSaveExternalSecret: (webhookId: string, secret: string) => Promise<void>
  onRefreshPairingCode: (webhookId: string) => Promise<void>
  onSendTest: (webhook: BotWebhookSummary) => Promise<void>
  onRequestDone: (needsConfirm: boolean) => void
}) {
  const t = useTranslations("botsExtra")
  const [externalSecret, setExternalSecret] = useAtom(useCreateAtom(""))
  const meta = BOT_WEBHOOK_PROVIDER_META[effectiveWebhookProvider(liveWebhook)]
  const isIm = liveWebhook.category === "im"
  const showImPairing =
    isIm &&
    liveWebhook.transport === "cloud_webhook" &&
    (liveWebhook.pairingCode !== null ||
      (liveWebhook.accessPolicy === "allowlist" && liveWebhook.allowedSenders.length === 0) ||
      (revealed.webhook.pairingCode !== null && liveWebhook.allowedSenders.length > 0))
  const needsExternalSecret = !isIm && meta.secretMode === "external"
  useSyncUnsavedDirty(
    needsExternalSecret &&
      !revealed.webhook.hasSigningSecret &&
      externalSecret.trim().length > 0 &&
      !savingSecret,
    onDirtyChange,
  )
  const hasOneTimeSecret = Boolean(revealed.webhookUrl || revealed.signingSecret)
  const urlLabel = triggerUrlLabel(liveWebhook.provider)

  return (
    <section className="space-y-6" data-testid={tid.botWebhookCredentialsPanel}>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <WebhookProviderIcon provider={revealed.webhook.provider} className="size-5 shrink-0" />
          <h3 className="text-base font-medium">{revealed.heading}</h3>
        </div>
        {hasOneTimeSecret ? (
          <p className="text-sm leading-6 text-muted-foreground">
            {revealed.webhookUrl && revealed.signingSecret
              ? t("copyLinkAndKey")
              : revealed.webhookUrl
                ? t("copyLinkNow")
                : t("copyKeyNow")}
          </p>
        ) : null}
      </div>

      <div className="space-y-4">
        {revealed.webhookUrl ? (
          <CopyableWellField
            id="bot-webhook-url"
            label={urlLabel}
            value={revealed.webhookUrl}
            testId={tid.botWebhookUrlValue}
          />
        ) : null}
        {revealed.signingSecret ? (
          <CopyableWellField
            id="bot-webhook-secret"
            label={t("verificationKey")}
            value={revealed.signingSecret}
            testId={tid.botWebhookSecretValue}
          />
        ) : null}
      </div>

      {needsExternalSecret ? (
        <div className="space-y-2">
          <ExternalSecretSaveForm
            id="bot-webhook-external-secret"
            provider={liveWebhook.provider}
            saved={revealed.webhook.hasSigningSecret}
            saving={savingSecret}
            value={externalSecret}
            onChange={setExternalSecret}
            onSave={(secret) => onSaveExternalSecret(revealed.webhook.id, secret)}
            inputTestId={tid.botWebhookExternalSecretInput}
            saveTestId={tid.botWebhookExternalSecretSave}
          />
        </div>
      ) : null}

      <SetupStepsList label={meta.label} steps={meta.setupSteps} />

      {showImPairing ? (
        <ImPairingSection
          botName={botName}
          webhook={liveWebhook}
          refreshing={refreshingPairing}
          onRefreshCode={onRefreshPairingCode}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {!isIm ? (
          <Button
            type="button"
            variant="ghost"
            className={`${control} gap-1.5`}
            disabled={testing}
            onClick={() => { void onSendTest(revealed.webhook) }}
          >
            <Play className="size-3.5" aria-hidden />
            {testing ? t("sendingTest") : t("sendTest")}
          </Button>
        ) : null}
        <Button
          type="button"
          className={control}
          onClick={() => onRequestDone(hasOneTimeSecret)}
        >
          {t("done")}
        </Button>
      </div>
    </section>
  )
}

function WeChatQrPanel({
  botId,
  webhook,
  starting,
  onStartQr,
  onBack,
}: {
  botId: string
  webhook: BotWebhookSummary
  starting: boolean
  onStartQr: (triggerId: string) => Promise<void>
  onBack: () => void
}) {
  const t = useTranslations("botsExtra")
  const [startError, setStartError] = useAtom(useCreateAtom<string | null>(null))
  const machineLabel = webhook.machineName ?? t("yourMachine")

  const triggerGenerate = async () => {
    setStartError(null)
    try {
      await onStartQr(webhook.id)
    } catch (cause) {
      if (!isAbortError(cause)) {
        setStartError(getErrorMessage(cause, t("couldNotGenerateWechatQr")))
      }
    }
  }

  return (
    <section className="space-y-6" data-testid={tid.botImQrPanel}>
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <IconButton
            type="button"
            variant="ghost"
            size="icon-sm"
            tooltip={t("backToTriggers")}
            className="-ml-1.5 size-11 text-muted-foreground hover:text-foreground sm:size-7"
            onClick={onBack}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </IconButton>
          <WebhookProviderIcon provider="wechat" className="size-5 shrink-0" />
          <h3 className="text-base font-medium">{webhook.name}</h3>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          {t("wechatRunsOn", { machine: machineLabel })}
        </p>
      </div>

      <WeChatQrStage
        botId={botId}
        triggerId={webhook.id}
        machineName={webhook.machineName}
        machineOnline={webhook.machineOnline}
        starting={starting}
        startError={startError}
        initialConnected={webhook.connectionStatus === "connected"}
        initialAccountLabel={webhook.botAccountLabel}
        initialDaemonError={webhook.connectionStatus === "error" ? webhook.daemonLastError : null}
        onGenerate={() => {
          void triggerGenerate()
        }}
        svgTestId={tid.botImQrSvg}
        statusTestId={tid.botImQrStatus}
        generateTestId={tid.botImQrGenerate}
        backAction={
          <Button type="button" variant="ghost" className={control} onClick={onBack}>
            {t("back")}
          </Button>
        }
        laterAction={
          <Button type="button" variant="ghost" className={control} onClick={onBack}>
            {t("later")}
          </Button>
        }
        doneAction={
          <Button type="button" className={control} onClick={onBack}>
            {t("done")}
          </Button>
        }
      />
    </section>
  )
}

function TriggerForm({
  botName,
  provider,
  webhook,
  pending,
  onDirtyChange,
  onChangeProvider,
  onCancel,
  onSubmitCreate,
  onSubmitUpdate,
}: {
  botName: string
  provider: BotWebhookProvider
  webhook?: BotWebhookSummary
  pending: boolean
  onDirtyChange?: (dirty: boolean) => void
  onChangeProvider?: () => void
  onCancel: () => void
  onSubmitCreate: (input: BotWebhookCreateInput) => Promise<void>
  onSubmitUpdate: (webhookId: string, input: BotWebhookUpdateInput) => Promise<void>
}) {
  const t = useTranslations("botsExtra")
  const effectiveProvider = webhook ? effectiveWebhookProvider(webhook) : provider
  const meta = BOT_WEBHOOK_PROVIDER_META[effectiveProvider]
  const isIm = meta.category === "im"
  const isFeishuFamily = isFeishuFamilyProvider(effectiveProvider)
  const defaultName = webhook
    ? webhook.name
    : provider === "generic"
      ? ""
      : meta.label
  const initialRequireSecret = webhook?.hasSigningSecret ?? false
  const initialFeishuAppId = webhook?.feishuAppId ?? ""
  const initialAccessPolicy: BotImAccessPolicy = webhook?.accessPolicy ?? defaultBotImAccessPolicy(provider)
  const initialAllowedSendersText = (webhook?.allowedSenders ?? []).join("\n")
  const initialRequireMentionInGroups = webhook?.requireMentionInGroups ?? true
  const initialEventFilterText = (webhook?.eventFilter ?? []).join(", ")

  const [name, setName] = useAtom(useCreateAtom(defaultName))
  const [requireSecret, setRequireSecret] = useAtom(useCreateAtom(initialRequireSecret))
  const [externalSecret, setExternalSecret] = useAtom(useCreateAtom(""))
  const [botToken, setBotToken] = useAtom(useCreateAtom(""))
  const [feishuAppId, setFeishuAppId] = useAtom(useCreateAtom(initialFeishuAppId))
  const [feishuAppSecret, setFeishuAppSecret] = useAtom(useCreateAtom(""))
  const [feishuVerificationToken, setFeishuVerificationToken] = useAtom(useCreateAtom(""))
  const [feishuEncryptKey, setFeishuEncryptKey] = useAtom(useCreateAtom(""))
  const [accessPolicy, setAccessPolicy] = useAtom(
    useCreateAtom<BotImAccessPolicy>(initialAccessPolicy),
  )
  const [allowedSendersText, setAllowedSendersText] = useAtom(
    useCreateAtom(initialAllowedSendersText),
  )
  const [eventFilterText, setEventFilterText] = useAtom(
    useCreateAtom(initialEventFilterText),
  )
  const [setupStepsOpen, setSetupStepsOpen] = useAtom(useCreateAtom(false))
  const [feishuSecurityOpen, setFeishuSecurityOpen] = useAtom(useCreateAtom(false))
  const [allowedSendersOpen, setAllowedSendersOpen] = useAtom(
    useCreateAtom(Boolean(initialAllowedSendersText.trim())),
  )
  const [eventFilterOpen, setEventFilterOpen] = useAtom(
    useCreateAtom(!isIm && (Boolean(webhook) || initialEventFilterText.length > 0)),
  )
  const [requireMentionInGroups, setRequireMentionInGroups] = useAtom(
    useCreateAtom(initialRequireMentionInGroups),
  )
  const [error, setError] = useAtom(useCreateAtom<string | null>(null))
  const [pendingLeaveAction, setPendingLeaveAction] = useAtom(
    useCreateAtom<"cancel" | "change-provider" | null>(null),
  )

  const dirty =
    name !== defaultName ||
    requireSecret !== initialRequireSecret ||
    externalSecret.length > 0 ||
    botToken.length > 0 ||
    feishuAppId !== initialFeishuAppId ||
    feishuAppSecret.length > 0 ||
    feishuVerificationToken.length > 0 ||
    feishuEncryptKey.length > 0 ||
    accessPolicy !== initialAccessPolicy ||
    allowedSendersText !== initialAllowedSendersText ||
    (!isIm && eventFilterText !== initialEventFilterText) ||
    requireMentionInGroups !== initialRequireMentionInGroups

  useSyncUnsavedDirty(dirty && !pending, onDirtyChange)

  const leaveGuard = useUnsavedCloseGuard({
    dirty,
    disabled: pending,
    onClose: () => {
      const action = pendingLeaveAction
      setPendingLeaveAction(null)
      if (action === "change-provider" && onChangeProvider) onChangeProvider()
      else onCancel()
    },
  })

  const requestCancel = () => {
    if (!dirty || pending) {
      onCancel()
      return
    }
    setPendingLeaveAction("cancel")
    leaveGuard.requestClose()
  }

  const requestChangeProvider = () => {
    if (!onChangeProvider) return
    if (!dirty || pending) {
      onChangeProvider()
      return
    }
    setPendingLeaveAction("change-provider")
    leaveGuard.requestClose()
  }

  return (
    <>
      <form
        className="space-y-6"
        onSubmit={async (event) => {
          event.preventDefault()
          if (pending || (Boolean(webhook) && !dirty)) return
        setError(null)

        const trimmedSecret = externalSecret.trim()
        const trimmedBotToken = botToken.trim()
        const trimmedAppId = feishuAppId.trim()
        const trimmedAppSecret = feishuAppSecret.trim()
        const trimmedVerifyToken = feishuVerificationToken.trim()
        const trimmedEncryptKey = feishuEncryptKey.trim()
        const allowedSenders = isIm ? parseAllowedSendersInput(allowedSendersText) : undefined
        const eventFilter = !isIm ? parseEventFilterInput(eventFilterText) : null

        if (!webhook && isIm) {
          if (provider === "telegram" && !trimmedBotToken) {
            setError(t("botTokenRequired"))
            return
          }
          if (isFeishuFamily && (!trimmedAppId || !trimmedAppSecret)) {
            setError(t("appIdAndSecretRequired"))
            return
          }
          if (provider === "slack") {
            if (!trimmedSecret) {
              setError(t("slackSigningSecretRequired"))
              return
            }
            if (!trimmedBotToken) {
              setError(t("slackOauthTokenRequired"))
              return
            }
          }
        }

        const commonFields = {
          name,
          ...(meta.secretMode === "optional" ? { requireSecret } : {}),
          ...(isFeishuFamily
            ? {
                ...(trimmedVerifyToken.length > 0 ? { feishuVerificationToken: trimmedVerifyToken } : {}),
                ...(trimmedEncryptKey.length > 0 ? { feishuEncryptKey: trimmedEncryptKey } : {}),
              }
            : {}),
          ...(isIm
            ? {
                accessPolicy,
                allowedSenders,
                ...(meta.supportsGroups ? { requireMentionInGroups } : {}),
              }
            : {}),
        }

        if (webhook) {
          const updatePayload: BotWebhookUpdateInput = {
            ...commonFields,
            ...(!isIm && eventFilterText !== initialEventFilterText ? { eventFilter } : {}),
            ...((meta.secretMode === "external" || provider === "slack") && trimmedSecret.length > 0
              ? { signingSecret: trimmedSecret }
              : {}),
            ...((provider === "telegram" || provider === "slack") && trimmedBotToken.length > 0
              ? { botToken: trimmedBotToken }
              : {}),
            ...(isFeishuFamily
              ? {
                  ...(trimmedAppId.length > 0 ? { feishuAppId: trimmedAppId } : {}),
                  ...(trimmedAppSecret.length > 0 ? { feishuAppSecret: trimmedAppSecret } : {}),
                }
              : {}),
          }
          const parsed = BotWebhookUpdateSchema.safeParse(updatePayload)
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? t("checkFieldsTryAgain"))
            return
          }
          try {
            await onSubmitUpdate(webhook.id, parsed.data)
          } catch (cause) {
            if (!isAbortError(cause)) {
              setError(getErrorMessage(cause, t("couldNotUpdateTrigger")))
            }
          }
          return
        }

        const createPayload = {
          ...commonFields,
          provider,
          instruction: "",
          eventFilter,
          ...(provider === "slack" ? { signingSecret: trimmedSecret, botToken: trimmedBotToken } : {}),
          ...(provider === "telegram" ? { botToken: trimmedBotToken } : {}),
          ...(isFeishuFamily ? { feishuAppId: trimmedAppId, feishuAppSecret: trimmedAppSecret } : {}),
        }
        const parsed = BotWebhookCreateSchema.safeParse(createPayload)
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? t("checkFieldsTryAgain"))
          return
        }
        try {
          await onSubmitCreate(parsed.data)
        } catch (cause) {
          if (!isAbortError(cause)) {
            setError(getErrorMessage(cause, t("couldNotCreateTrigger")))
          }
        }
      }}
    >
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          {!webhook && onChangeProvider ? (
            <IconButton
              type="button"
              variant="ghost"
              size="icon-sm"
              data-testid={tid.botWebhookChangeProvider}
              tooltip={t("chooseAnotherSource")}
              className="-ml-1.5 size-11 text-muted-foreground hover:text-foreground sm:size-7"
              onClick={requestChangeProvider}
              disabled={pending}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </IconButton>
          ) : null}
          <WebhookProviderIcon provider={provider} className="size-5 shrink-0" />
          <h3 className="text-base font-medium">
            {webhook
              ? t("editProviderTitle", { provider: meta.label })
              : isIm
                ? t("connectProviderTitle", { provider: meta.label })
                : t("newProviderTriggerTitle", { provider: meta.label })}
          </h3>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          {provider === "wechat"
            ? t("wechatShortDescription")
            : meta.shortDescription}
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="bot-webhook-name">{t("name")}</Label>
        <Input
          id="bot-webhook-name"
          data-testid={tid.botWebhookNameInput}
          className={control}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={BOT_WEBHOOK_NAME_MAX_LENGTH}
          placeholder={meta.defaultNamePlaceholder}
          autoComplete="off"
          required
          disabled={pending}
        />
      </div>

      {provider === "telegram" ? (
        <div className="space-y-3">
          <MonoInputField
            id="bot-im-telegram-token"
            label={webhook?.hasOutboundCredentials ? t("replaceBotToken") : t("botToken")}
            testId={tid.botImBotTokenInput}
            value={botToken}
            onChange={setBotToken}
            placeholder={
              webhook?.hasOutboundCredentials ? t("leaveBlankKeepToken") : "123456789:AA..."
            }
            required={!webhook}
            disabled={pending}
          />
          <div className="flex flex-col gap-1.5">
            <DisclosureToggle
              open={setupStepsOpen}
              onToggle={() => setSetupStepsOpen((open) => !open)}
              label={t("howToGetTelegramToken")}
            />
            {setupStepsOpen ? <SetupStepsList label="Telegram" steps={meta.setupSteps} /> : null}
          </div>
        </div>
      ) : isFeishuFamily ? (
        <div className="space-y-4">
          <MonoInputField
            id="bot-im-feishu-appid"
            label={t("appId")}
            testId={tid.botImFeishuAppIdInput}
            type="text"
            autoComplete="off"
            value={feishuAppId}
            onChange={setFeishuAppId}
            placeholder="cli_a1b2c3d4e5f6"
            required={!webhook}
            disabled={pending}
          />
          <MonoInputField
            id="bot-im-feishu-secret"
            label={webhook?.hasOutboundCredentials ? t("replaceAppSecret") : t("appSecret")}
            testId={tid.botImFeishuAppSecretInput}
            value={feishuAppSecret}
            onChange={setFeishuAppSecret}
            placeholder={
              webhook?.hasOutboundCredentials
                ? t("leaveBlankKeepSecret")
                : meta.secretPlaceholder
            }
            required={!webhook}
            disabled={pending}
          />
          <div className="flex flex-col gap-2">
            <DisclosureToggle
              open={feishuSecurityOpen}
              onToggle={() => setFeishuSecurityOpen((open) => !open)}
              label={t("feishuSecurity")}
            />
            {feishuSecurityOpen ? (
              <div className="space-y-3 pt-1">
                <MonoInputField
                  id="bot-im-feishu-verify"
                  label={t("verificationToken")}
                  testId={tid.botImFeishuVerificationTokenInput}
                  value={feishuVerificationToken}
                  onChange={setFeishuVerificationToken}
                  placeholder={t("optionalVerificationToken")}
                  disabled={pending}
                  compact
                />
                <MonoInputField
                  id="bot-im-feishu-encrypt"
                  label={t("encryptKey")}
                  testId={tid.botImFeishuEncryptKeyInput}
                  value={feishuEncryptKey}
                  onChange={setFeishuEncryptKey}
                  placeholder={t("optionalEncryptKey")}
                  disabled={pending}
                  compact
                />
              </div>
            ) : null}
          </div>
          {!webhook ? (
            <div className="space-y-2">
              <p className="text-xs leading-5 text-muted-foreground">
                {t("nextFeishuCallback", { provider: meta.label })}
              </p>
              <div className="flex flex-col gap-1.5">
                <DisclosureToggle
                  open={setupStepsOpen}
                  onToggle={() => setSetupStepsOpen((open) => !open)}
                  label={t("howToGetFeishuAppIdSecret", { provider: meta.label })}
                />
                {setupStepsOpen ? <SetupStepsList label={meta.label} steps={meta.setupSteps} /> : null}
              </div>
            </div>
          ) : (
            <SetupStepsList label={meta.label} steps={meta.setupSteps} />
          )}
        </div>
      ) : provider === "slack" ? (
        <div className="space-y-4">
          <MonoInputField
            id="bot-im-slack-signing"
            label={webhook?.hasSigningSecret ? t("replaceSigningSecret") : t("signingSecret")}
            testId={tid.botWebhookExternalSecretInput}
            value={externalSecret}
            onChange={setExternalSecret}
            maxLength={BOT_WEBHOOK_SECRET_MAX_LENGTH}
            placeholder={
              webhook?.hasSigningSecret
                ? t("leaveBlankKeepSecret")
                : meta.secretPlaceholder
            }
            required={!webhook}
            disabled={pending}
          />
          <MonoInputField
            id="bot-im-slack-token"
            label={
              webhook?.hasOutboundCredentials
                ? t("replaceSlackToken")
                : t("slackTokenLabel")
            }
            testId={tid.botImBotTokenInput}
            value={botToken}
            onChange={setBotToken}
            placeholder={
              webhook?.hasOutboundCredentials ? t("leaveBlankKeepToken") : "xoxb-..."
            }
            required={!webhook}
            disabled={pending}
          />
          {!webhook ? (
            <div className="space-y-2">
              <p className="text-xs leading-5 text-muted-foreground">
                {t("nextSlackRequestUrl")}
              </p>
              <div className="flex flex-col gap-1.5">
                <DisclosureToggle
                  open={setupStepsOpen}
                  onToggle={() => setSetupStepsOpen((open) => !open)}
                  label={t("howToGetSlackSecretToken")}
                />
                {setupStepsOpen ? <SetupStepsList label="Slack" steps={meta.setupSteps} /> : null}
              </div>
            </div>
          ) : (
            <SetupStepsList label="Slack" steps={meta.setupSteps} />
          )}
        </div>
      ) : provider === "wechat" ? null : meta.secretMode === "optional" ? (
        <div className="space-y-2">
          <Label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 sm:min-h-8">
            <span>{t("protectWithKey")}</span>
            <Switch
              data-testid={tid.botWebhookRequireSecret}
              checked={requireSecret}
              onCheckedChange={setRequireSecret}
              disabled={pending}
            />
          </Label>
          <p className="text-xs leading-5 text-muted-foreground">
            {requireSecret
              ? t("requireSecretDesc")
              : webhook
                ? t("anyonePrivateLinkDesc")
                : t("nextPrivateLinkDesc")}
          </p>
        </div>
      ) : meta.secretMode === "external" && webhook ? (
        <div className="space-y-4">
          <MonoInputField
            id="bot-webhook-edit-secret"
            label={webhook.hasSigningSecret ? t("replaceVerificationKey") : t("verificationKey")}
            testId={tid.botWebhookExternalSecretInput}
            value={externalSecret}
            onChange={setExternalSecret}
            maxLength={BOT_WEBHOOK_SECRET_MAX_LENGTH}
            placeholder={
              webhook.hasSigningSecret ? t("leaveBlankKeepKey") : meta.secretPlaceholder
            }
            disabled={pending}
          />
          <SetupStepsList label={meta.label} steps={meta.setupSteps} />
        </div>
      ) : !webhook ? (
        <p className="text-xs leading-5 text-muted-foreground">
          {meta.secretMode === "generated"
            ? t("nextGeneratedLinkKey", { provider: meta.label })
            : t("nextExternalLink", { provider: meta.label })}
        </p>
      ) : null}

      {!isIm ? (
        <div className="flex flex-col gap-1.5">
          <DisclosureToggle
            open={eventFilterOpen}
            onToggle={() => setEventFilterOpen((open) => !open)}
            label={t("filterEventsOptional")}
            testId={tid.botWebhookEventFilterToggle}
          />
          {eventFilterOpen ? (
            <div className="space-y-1.5 pt-1">
              <Label htmlFor="bot-webhook-event-filter" className="text-xs text-muted-foreground">
                {t("eventsToAllow")}
              </Label>
              <Textarea
                id="bot-webhook-event-filter"
                data-testid={tid.botWebhookEventFilterInput}
                rows={2}
                value={eventFilterText}
                onChange={(event) => setEventFilterText(event.target.value)}
                placeholder={eventFilterPlaceholder(provider)}
                autoComplete="off"
                spellCheck={false}
                disabled={pending}
                className="font-mono text-xs"
              />
              <p className="text-xs leading-5 text-muted-foreground">
                {eventFilterHint(provider)}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {isIm ? (
        <div className="space-y-4">
          <Separator />
          <div className="space-y-2">
            <Label>{t("whoCanReach", { bot: botName })}</Label>
            <RadioGroup
              value={accessPolicy}
              name="im-access-policy"
              aria-label={t("whoCanReach", { bot: botName })}
              onValueChange={(value) => setAccessPolicy(value as BotImAccessPolicy)}
              className="flex flex-col gap-2"
            >
              {(
                [
                  {
                    value: "allowlist",
                    label: t("allowedSendersOnly"),
                    description: t("allowedSendersOnlyDesc"),
                  },
                  {
                    value: "anyone",
                    label: t("anyone"),
                    description:
                      provider === "wechat"
                        ? t("anyoneWechatDesc")
                        : t("anyoneDesc"),
                  },
                ] as const
              ).map((option) => {
                const selected = accessPolicy === option.value
                return (
                  <FieldLabel
                    key={option.value}
                    data-selected={selected || undefined}
                    data-testid={tid.botImAccessPolicy(option.value)}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition-colors",
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border/50 hover:border-foreground/20",
                      pending && "pointer-events-none opacity-40",
                    )}
                  >
                    <RadioGroupItem value={option.value} disabled={pending} className="mt-0.5 size-3.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">{option.label}</span>
                      <span
                        className={cn(
                          "block text-xs leading-5",
                          option.value === "anyone" && provider !== "wechat" && selected
                            ? "text-warning"
                            : "text-muted-foreground",
                        )}
                      >
                        {option.description}
                      </span>
                    </span>
                  </FieldLabel>
                )
              })}
            </RadioGroup>
            {accessPolicy === "allowlist" ? (
              <div className="flex flex-col gap-1.5 pt-1">
                <DisclosureToggle
                  open={allowedSendersOpen}
                  onToggle={() => setAllowedSendersOpen((open) => !open)}
                  label={t("preapproveSenderIds")}
                />
                {allowedSendersOpen ? (
                  <div className="space-y-1.5 pt-1">
                    <Label htmlFor="bot-im-allowed-senders" className="text-xs text-muted-foreground">
                      {t("allowedSenderIds")}
                    </Label>
                    <Textarea
                      id="bot-im-allowed-senders"
                      data-testid={tid.botImAllowedSendersInput}
                      rows={2}
                      value={allowedSendersText}
                      onChange={(event) => setAllowedSendersText(event.target.value)}
                      placeholder={t("allowedSenderIdsPlaceholder")}
                      disabled={pending}
                      className="font-mono text-xs"
                    />
                    <p className="text-xs leading-5 text-muted-foreground">
                      {t("allowedSenderIdsHelp")}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {meta.supportsGroups ? (
            <Label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 sm:min-h-8">
              <span>{t("onlyRespondMentioned")}</span>
              <Switch
                data-testid={tid.botImRequireMention}
                checked={requireMentionInGroups}
                onCheckedChange={setRequireMentionInGroups}
                disabled={pending}
              />
            </Label>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className={control} onClick={requestCancel} disabled={pending}>
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          className={control}
          data-testid={tid.botWebhookSubmit}
          disabled={pending || (Boolean(webhook) && !dirty)}
        >
          {pending
            ? t("saving")
            : webhook
              ? t("saveChanges")
              : provider === "wechat"
                ? t("continueToQr")
                : isIm
                  ? t("connectProviderTitle", { provider: meta.label })
                  : t("createTrigger")}
        </Button>
      </div>
      </form>
      {dirty || leaveGuard.confirmOpen ? (
        <UnsavedChangesDialog
          open={leaveGuard.confirmOpen}
          onKeepEditing={() => {
            setPendingLeaveAction(null)
            leaveGuard.cancelDiscard()
          }}
          onDiscard={leaveGuard.confirmDiscard}
        />
      ) : null}
    </>
  )
}

function TriggerHistoryPanel({
  botId,
  webhook,
  allowingSenderKey,
  onAllowSender,
}: {
  botId: string
  webhook: BotWebhookSummary
  allowingSenderKey: string | null
  onAllowSender: (webhook: BotWebhookSummary, senderId: string) => Promise<void>
}) {
  const t = useTranslations("botsExtra")
  const deliveriesQuery = useBotWebhookDeliveries(botId, webhook.id, true)
  const meta = BOT_WEBHOOK_PROVIDER_META[effectiveWebhookProvider(webhook)]
  const isIm = webhook.category === "im"

  return (
    <div className="space-y-3 rounded-lg bg-muted/35 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {isIm ? t("recentMessages") : t("recentTriggers")}
        </span>
        <IconButton
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-8 text-muted-foreground hover:text-foreground"
          tooltip={t("refreshHistory")}
          disabled={deliveriesQuery.isFetching}
          onClick={() => { void deliveriesQuery.refetch() }}
        >
          <RefreshCw
            aria-hidden
            className={`size-3.5 ${deliveriesQuery.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`}
          />
        </IconButton>
      </div>
      {deliveriesQuery.isPending && !deliveriesQuery.data ? (
        <div className="space-y-2" aria-label={t("loadingTriggerHistory")} role="status">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : deliveriesQuery.isError ? (
        <div className="flex items-center justify-between gap-2 text-xs text-destructive">
          <span>{t("couldNotLoadHistory")}</span>
          <Button type="button" variant="ghost" size="sm" className="h-7" onClick={() => { void deliveriesQuery.refetch() }}>
            {t("retry")}
          </Button>
        </div>
      ) : deliveriesQuery.deliveries.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {isIm
            ? t("noMessagesYet", { provider: meta.label })
            : t("noTriggersYet")}
        </p>
      ) : (
        <ul className="divide-y divide-border/50">
          {deliveriesQuery.deliveries.map((delivery: BotWebhookDelivery) => {
            const stateNote = triggerStateNote(delivery)
            const errorDetail = formatDeliveryError(delivery.lastError)
            const senderId = delivery.senderId?.trim() || null
            const canAllow =
              isIm &&
              delivery.status === "blocked" &&
              Boolean(senderId) &&
              !webhook.allowedSenders.includes(senderId!)
            const alreadyAllowed =
              isIm &&
              delivery.status === "blocked" &&
              Boolean(senderId) &&
              webhook.allowedSenders.includes(senderId!)
            const allowingThis = senderId ? allowingSenderKey === `${webhook.id}:${senderId}` : false
            const actorHeader = [delivery.chatLabel, delivery.senderLabel].filter(Boolean).join(" · ")
            return (
              <li
                key={delivery.id}
                data-testid={tid.botWebhookDeliveryRow(delivery.id)}
                className="space-y-1 py-2 first:pt-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn("inline-block size-1.5 shrink-0 rounded-full", triggerDotClass(delivery))}
                    />
                    <span className="shrink-0 font-medium text-foreground">
                      {formatRelativeTime(delivery.createdAt)}
                    </span>
                    {stateNote ? (
                      <span className="truncate text-muted-foreground">{stateNote}</span>
                    ) : null}
                  </div>
                  {canAllow && senderId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 shrink-0 gap-1 px-2 text-xs text-foreground"
                      data-testid={tid.botImAllowSender(delivery.id)}
                      disabled={allowingThis}
                      onClick={() => { void onAllowSender(webhook, senderId) }}
                    >
                      <UserPlus className="size-3.5" aria-hidden />
                      {allowingThis ? t("allowing") : t("allow")}
                    </Button>
                  ) : alreadyAllowed ? (
                    <span className="shrink-0 text-xs text-status-online">{t("allowed")}</span>
                  ) : null}
                </div>
                {actorHeader ? (
                  <p className="truncate text-xs font-medium text-foreground/85">{actorHeader}</p>
                ) : null}
                <p className="wrap-break-word text-xs leading-5 text-muted-foreground">{delivery.summary}</p>
                {errorDetail ? (
                  <p className="text-xs text-muted-foreground">{errorDetail}</p>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function BotWebhooksSheet({
  bot,
  open,
  onOpenChange,
}: {
  bot: { id: string; name: string; image?: string | null }
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <BotWebhooksSheetContent
      key={`${bot.id}:${open ? "open" : "closed"}`}
      bot={bot}
      open={open}
      onOpenChange={onOpenChange}
    />
  )
}

function BotWebhooksSheetContent({
  bot,
  open,
  onOpenChange,
}: {
  bot: { id: string; name: string; image?: string | null }
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations("botsExtra")
  const [selectedTab, setSelectedTab] = useAtom(useCreateAtom<BotTriggerCategory | null>(null))
  const [view, setView] = useAtom(useCreateAtom<SheetView>({ kind: "list" }))
  const [revealed, setRevealed] = useAtom(useCreateAtom<RevealedCredentials | null>(null))
  const [confirmDone, setConfirmDone] = useAtom(
    useCreateAtom<DoneDialogState>({
      open: false,
      title: t("confirmDoneLinkTitle"),
      description: t("confirmDoneLinkDesc"),
      confirmLabel: t("savedIt"),
    }),
  )
  const [expandedDeliveriesId, setExpandedDeliveriesId] = useAtom(useCreateAtom<string | null>(null))
  const [confirmRotate, setConfirmRotate] = useAtom(
    useCreateAtom<ConfirmWebhookDialogState>({ open: false, webhook: null }),
  )
  const [confirmDelete, setConfirmDelete] = useAtom(
    useCreateAtom<ConfirmWebhookDialogState>({ open: false, webhook: null }),
  )
  const [actionError, setActionError] = useAtom(useCreateAtom<string | null>(null))
  const [formDirty, setFormDirty] = useAtom(useCreateAtom(false))

  const pollForPairing =
    view.kind === "pair" ||
    Boolean(
      revealed &&
        revealed.webhook.category === "im" &&
        revealed.webhook.transport === "cloud_webhook" &&
        revealed.webhook.accessPolicy === "allowlist",
    )
  const webhooksApi = useBotWebhooks(bot.id, open, { pollWhile: pollForPairing })

  const imTriggers = webhooksApi.webhooks.filter((item) => item.category === "im")
  const webhookTriggers = webhooksApi.webhooks.filter((item) => item.category === "webhook")
  const activeTab: BotTriggerCategory =
    selectedTab ??
    (imTriggers.length > 0 ? "im" : webhookTriggers.length > 0 ? "webhook" : "im")
  const visibleTriggers = activeTab === "im" ? imTriggers : webhookTriggers
  const atLimit = webhooksApi.webhooks.length >= BOT_WEBHOOK_MAX_PER_BOT

  const handleSendTest = async (webhook: BotWebhookSummary) => {
    setActionError(null)
    try {
      const { delivery } = await webhooksApi.testWebhook(webhook.id)
      if (delivery.status === "dispatched") {
        toast.success(t("testSent", { bot: bot.name }))
      } else if (delivery.status === "pending") {
        toast.success(t("testQueuedOffline", { bot: bot.name }))
      } else {
        toast.error(formatDeliveryError(delivery.lastError) ?? t("couldNotWakeBot"))
      }
      setExpandedDeliveriesId(webhook.id)
    } catch (cause) {
      if (!isAbortError(cause)) {
        setActionError(getErrorMessage(cause, t("couldNotSendTest")))
      }
    }
  }

  const handleAllowSender = async (webhook: BotWebhookSummary, senderId: string) => {
    setActionError(null)
    try {
      await webhooksApi.allowSender(webhook.id, senderId)
      toast.success(t("senderAllowed"))
    } catch (cause) {
      if (!isAbortError(cause)) {
        setActionError(getErrorMessage(cause, t("couldNotAllowSender")))
      }
    }
  }

  const rotateDialogDescription = (() => {
    const target = confirmRotate.webhook
    if (!target) return ""
    if (target.provider === "telegram") {
      return t("rotateTelegramDesc")
    }
    const meta = BOT_WEBHOOK_PROVIDER_META[target.provider]
    if (meta.secretMode === "generated" || (meta.secretMode === "optional" && target.hasSigningSecret)) {
      return t("rotateLinkKeyDesc")
    }
    if ((meta.secretMode === "external" || target.category === "im") && target.hasSigningSecret) {
      return t("rotateLinkCredsDesc")
    }
    return t("rotateLinkDesc")
  })()

  const activeQrWebhook =
    view.kind === "qr"
      ? (webhooksApi.webhooks.find((item) => item.id === view.webhookId) ?? view.fallbackWebhook)
      : null
  const activePairWebhook =
    view.kind === "pair"
      ? (webhooksApi.webhooks.find((item) => item.id === view.webhookId) ?? view.fallbackWebhook)
      : null
  const liveRevealedWebhook = revealed
    ? (webhooksApi.webhooks.find((item) => item.id === revealed.webhook.id) ?? revealed.webhook)
    : null

  const handleRefreshPairingCode = async (webhookId: string) => {
    const updated = await webhooksApi.updateWebhook(webhookId, { regeneratePairingCode: true })
    setRevealed((current) =>
      current && current.webhook.id === webhookId
        ? { ...current, webhook: updated.webhook }
        : current,
    )
  }

  const sheetDirty = formDirty && !webhooksApi.creating && !webhooksApi.updating
  const createTriggerButton = (extraClass: string) => (
    <Button
      type="button"
      className={`${control} ${extraClass} gap-1.5`}
      data-testid={tid.botWebhooksCreateOpen}
      disabled={atLimit}
      title={atLimit ? t("maxTriggersReached", { max: BOT_WEBHOOK_MAX_PER_BOT }) : undefined}
      onClick={() => {
        setActionError(null)
        setView({ kind: "choose", category: activeTab })
      }}
    >
      <Plus className="size-4" aria-hidden />
      {activeTab === "im" ? t("connectMessaging") : t("connectAnApp")}
    </Button>
  )

  return (
    <>
      <CommunitySheet
        open={open}
        dirty={sheetDirty}
        onOpenChange={(next) => {
          if (!next) {
            setFormDirty(false)
            setConfirmDone((current) => ({ ...current, open: false }))
            setConfirmRotate((current) => ({ ...current, open: false }))
            setConfirmDelete((current) => ({ ...current, open: false }))
          }
          onOpenChange(next)
        }}
        title={t("triggersTitle")}
        description={
          <span className="flex min-w-0 items-center gap-2">
            <AgentAvatar name={bot.name} avatarUrl={bot.image} seed={bot.id} size={24} />
            <span className="min-w-0 truncate" title={bot.name}>
              {bot.name}
            </span>
          </span>
        }
        contentTestId={tid.botWebhooksSheet}
        bodyClassName="flex flex-col gap-6"
      >
        {revealed && liveRevealedWebhook ? (
          <CredentialsReveal
            key={`${revealed.webhook.id}:${revealed.heading}`}
            botName={bot.name}
            revealed={revealed}
            liveWebhook={liveRevealedWebhook}
            testing={webhooksApi.testingWebhookId === revealed.webhook.id}
            savingSecret={webhooksApi.updating}
            refreshingPairing={webhooksApi.updating}
            onDirtyChange={setFormDirty}
            onSaveExternalSecret={async (webhookId, signingSecret) => {
              const updated = await webhooksApi.updateWebhook(webhookId, { signingSecret })
              setRevealed((current) =>
                current && current.webhook.id === webhookId
                  ? { ...current, webhook: updated.webhook }
                  : current,
              )
              toast.success(t("verificationKeySaved"))
            }}
            onRefreshPairingCode={handleRefreshPairingCode}
            onSendTest={handleSendTest}
            onRequestDone={(needsConfirm) => {
              if (!needsConfirm) {
                setRevealed(null)
                return
              }
              if (revealed.webhookUrl && revealed.signingSecret) {
                setConfirmDone({
                  open: true,
                  title: t("confirmDoneLinkKeyTitle"),
                  description: t("confirmDoneLinkKeyDesc"),
                  confirmLabel: t("savedThem"),
                })
              } else if (revealed.webhookUrl) {
                setConfirmDone({
                  open: true,
                  title: t("confirmDoneLinkTitle"),
                  description: t("confirmDoneLinkDesc"),
                  confirmLabel: t("savedIt"),
                })
              } else {
                setConfirmDone({
                  open: true,
                  title: t("confirmDoneKeyTitle"),
                  description: t("confirmDoneKeyDesc"),
                  confirmLabel: t("savedIt"),
                })
              }
            }}
          />
        ) : view.kind === "pair" && activePairWebhook ? (
          <ImPairingPanel
            key={`pair:${activePairWebhook.id}`}
            botName={bot.name}
            webhook={activePairWebhook}
            refreshing={webhooksApi.updating}
            onRefreshCode={handleRefreshPairingCode}
            onDone={() => setView({ kind: "list" })}
          />
        ) : view.kind === "qr" && activeQrWebhook ? (
          <WeChatQrPanel
            key={`qr:${activeQrWebhook.id}`}
            botId={bot.id}
            webhook={activeQrWebhook}
            starting={webhooksApi.startingQrTriggerId === activeQrWebhook.id}
            onStartQr={async (triggerId) => {
              await webhooksApi.startImQr(triggerId)
            }}
            onBack={() => setView({ kind: "list" })}
          />
        ) : view.kind === "choose" ? (
          <BotTriggerProviderChooser
            category={view.category}
            canGoBack
            onSelect={(provider) => setView({ kind: "create", provider })}
            onCancel={() => setView({ kind: "list" })}
          />
        ) : view.kind === "create" ? (
          <TriggerForm
            key={`create:${view.provider}`}
            botName={bot.name}
            provider={view.provider}
            pending={webhooksApi.creating}
            onDirtyChange={setFormDirty}
            onChangeProvider={() => {
              const category = BOT_WEBHOOK_PROVIDER_META[view.provider].category
              const categoryTriggers = category === "im" ? imTriggers : webhookTriggers
              if (categoryTriggers.length === 0) {
                setSelectedTab(category)
                setView({ kind: "list" })
              } else {
                setView({ kind: "choose", category })
              }
            }}
            onCancel={() => setView({ kind: "list" })}
            onSubmitCreate={async (input) => {
              const created = await webhooksApi.createWebhook(input)
              setSelectedTab(created.webhook.category)
              if (created.webhook.provider === "wechat") {
                setView({ kind: "qr", webhookId: created.webhook.id, fallbackWebhook: created.webhook })
                if (created.webhook.machineOnline !== false) {
                  void webhooksApi.startImQr(created.webhook.id).catch(() => undefined)
                }
                return
              }
              if (created.webhook.provider === "telegram") {
                if (created.webhook.pairingCode) {
                  setView({
                    kind: "pair",
                    webhookId: created.webhook.id,
                    fallbackWebhook: created.webhook,
                  })
                  return
                }
                setView({ kind: "list" })
                const handle = created.webhook.botUsername
                  ? `@${created.webhook.botUsername.replace(/^@/, "")}`
                  : created.webhook.name
                toast.success(t("connectedAs", { handle }))
              } else if (created.webhookUrl || created.signingSecret) {
                setView({ kind: "list" })
                setRevealed({
                  heading: t("webhookReadyTitle", { name: created.webhook.name }),
                  webhook: created.webhook,
                  webhookUrl: created.webhookUrl,
                  signingSecret: created.signingSecret,
                })
              } else {
                setView({ kind: "list" })
                toast.success(t("connectedAs", { handle: created.webhook.name }))
              }
            }}
            onSubmitUpdate={async () => {}}
          />
        ) : view.kind === "edit" ? (
          <TriggerForm
            key={`edit:${view.webhook.id}`}
            botName={bot.name}
            provider={view.webhook.provider}
            webhook={view.webhook}
            pending={webhooksApi.updating}
            onDirtyChange={setFormDirty}
            onCancel={() => setView({ kind: "list" })}
            onSubmitCreate={async () => {}}
            onSubmitUpdate={async (webhookId, input) => {
              const updated = await webhooksApi.updateWebhook(webhookId, input)
              setView({ kind: "list" })
              if (updated.webhook.provider !== "telegram" && (updated.webhookUrl || updated.signingSecret)) {
                setRevealed({
                  heading: t("verificationKeyCreated"),
                  webhook: updated.webhook,
                  webhookUrl: updated.webhookUrl,
                  signingSecret: updated.signingSecret ?? null,
                })
              } else {
                toast.success(t("triggerUpdated"))
              }
            }}
          />
        ) : (
          <>
            {webhooksApi.isError && webhooksApi.data ? (
              <ConversationResolutionErrorFrame
                as="div"
                title={t("couldNotRefreshTriggers")}
                retrying={webhooksApi.isFetching}
                onRetry={() => { void webhooksApi.refetch() }}
              />
            ) : null}

            {webhooksApi.isPending && !webhooksApi.data ? (
              <div className="space-y-4" aria-label={t("loadingTriggers")} role="status">
                {[0, 1].map((index) => (
                  <div key={index} className="space-y-2 py-3">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-4 w-56 max-w-full" />
                    <Skeleton className="h-8 w-48" />
                  </div>
                ))}
              </div>
            ) : webhooksApi.isError && !webhooksApi.data ? (
              <ConversationResolutionErrorFrame
                as="div"
                title={t("couldNotLoadTriggers")}
                retrying={webhooksApi.isFetching}
                onRetry={() => { void webhooksApi.refetch() }}
              />
            ) : (
              <>
                <Tabs
                  value={activeTab}
                  onValueChange={(value) => {
                    setActionError(null)
                    setSelectedTab(value as BotTriggerCategory)
                  }}
                >
                  <TabsList aria-label={t("triggerCategories")} className="w-fit scrollbar-none">
                    <TabsTrigger value="im" data-testid={tid.botTriggersTab("im")}>
                      <span className="inline-flex items-center gap-1.5">
                        {t("tabMessaging")}
                        {imTriggers.length > 0 ? (
                          <TabsCount
                            aria-label={imTriggers.length === 1 ? t("messagingTriggerCount", { count: imTriggers.length }) : t("messagingTriggerCountPlural", { count: imTriggers.length })}
                          >
                            {imTriggers.length}
                          </TabsCount>
                        ) : null}
                      </span>
                    </TabsTrigger>
                    <TabsTrigger value="webhook" data-testid={tid.botTriggersTab("webhook")}>
                      <span className="inline-flex items-center gap-1.5">
                        {t("tabApps")}
                        {webhookTriggers.length > 0 ? (
                          <TabsCount
                            aria-label={webhookTriggers.length === 1 ? t("appTriggerCount", { count: webhookTriggers.length }) : t("appTriggerCountPlural", { count: webhookTriggers.length })}
                          >
                            {webhookTriggers.length}
                          </TabsCount>
                        ) : null}
                      </span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                {visibleTriggers.length === 0 ? (
                  <BotTriggerProviderChooser
                    category={activeTab}
                    canGoBack={false}
                    disabled={atLimit}
                    disabledReason={
                      atLimit
                        ? t("maxTriggersReached", { max: BOT_WEBHOOK_MAX_PER_BOT })
                        : undefined
                    }
                    onSelect={(provider) => {
                      setActionError(null)
                      setView({ kind: "create", provider })
                    }}
                    onCancel={() => setView({ kind: "list" })}
                  />
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 flex-1 text-xs leading-5 text-muted-foreground">
                        {activeTab === "im"
                          ? t("imTabHint", { bot: bot.name })
                          : t("webhookTabHint", { bot: bot.name })}
                      </p>
                      {createTriggerButton("shrink-0")}
                    </div>

                    <ul className="divide-y divide-border/70">
                      {visibleTriggers.map((webhook) => {
                        const isIm = webhook.category === "im"
                        const isWeChat = webhook.provider === "wechat"
                        const canRotateLink =
                          webhook.transport === "cloud_webhook" && webhook.provider !== "telegram"
                        const historyExpanded = expandedDeliveriesId === webhook.id
                        const toggling = webhooksApi.togglingWebhookId === webhook.id
                        const testingThis = webhooksApi.testingWebhookId === webhook.id
                        const needsSetup = webhook.connectionStatus === "setup_required"
                        const needsPairing =
                          isIm && !isWeChat && webhook.connectionStatus === "pairing_required"
                        const needsQr =
                          isWeChat &&
                          (webhook.connectionStatus === "scan_required" ||
                            webhook.connectionStatus === "session_expired" ||
                            webhook.connectionStatus === "error")

                        return (
                          <li
                            key={webhook.id}
                            data-testid={tid.botWebhookCard(webhook.id)}
                            className="space-y-3 py-4 first:pt-0"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                <WebhookProviderIcon provider={webhook.provider} className="mt-0.5 size-4 shrink-0" />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="min-w-0 wrap-break-word text-sm font-medium text-foreground">
                                      {webhook.name}
                                    </h3>
                                    <TriggerStatusBadge webhook={webhook} />
                                  </div>
                                  <p className="text-xs leading-5 text-muted-foreground">
                                    {triggerSubtitle(webhook)}
                                  </p>
                                  {!isIm && webhook.eventFilter && webhook.eventFilter.length > 0 ? (
                                    <div
                                      data-testid={tid.botWebhookEventFilters(webhook.id)}
                                      className="flex flex-wrap items-center gap-1 pt-0.5"
                                    >
                                      {webhook.eventFilter.slice(0, 3).map((eventName) => (
                                        <Badge
                                          key={eventName}
                                          variant="secondary"
                                          className="max-w-full truncate font-mono font-normal"
                                        >
                                          {eventName}
                                        </Badge>
                                      ))}
                                      {webhook.eventFilter.length > 3 ? (
                                        <span className="text-xs text-muted-foreground">
                                          {t("moreEvents", { count: webhook.eventFilter.length - 3 })}
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : null}
                                  {webhook.connectionStatus === "error" && webhook.daemonLastError ? (
                                    <p className="text-xs leading-5 text-destructive">
                                      {webhook.daemonLastError}
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                              <Switch
                                data-testid={tid.botWebhookToggle(webhook.id)}
                                checked={webhook.enabled}
                                disabled={toggling}
                                aria-label={webhook.enabled ? t("pauseTrigger", { name: webhook.name }) : t("enableTrigger", { name: webhook.name })}
                                onCheckedChange={async (checked) => {
                                  setActionError(null)
                                  try {
                                    await webhooksApi.updateWebhook(webhook.id, { enabled: checked })
                                    toast.success(checked ? t("triggerEnabledToast", { name: webhook.name }) : t("triggerPausedToast", { name: webhook.name }))
                                  } catch (cause) {
                                    if (!isAbortError(cause)) {
                                      setActionError(getErrorMessage(cause, t("couldNotUpdateTriggerStatus")))
                                    }
                                  }
                                }}
                              />
                            </div>

                            <div className="flex flex-wrap items-center gap-1">
                              {needsQr ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-11 gap-1.5 text-foreground sm:h-7"
                                  data-testid={tid.botImRescan(webhook.id)}
                                  onClick={() => {
                                    setActionError(null)
                                    setView({ kind: "qr", webhookId: webhook.id, fallbackWebhook: webhook })
                                  }}
                                >
                                  <Smartphone className="size-3.5" aria-hidden />
                                  {webhook.connectionStatus === "scan_required" ? t("scanQr") : t("rescanQr")}
                                </Button>
                              ) : needsPairing ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-11 gap-1.5 text-foreground sm:h-7"
                                  data-testid={tid.botImPairOpen(webhook.id)}
                                  onClick={() => {
                                    setActionError(null)
                                    setView({ kind: "pair", webhookId: webhook.id, fallbackWebhook: webhook })
                                    if (!webhook.pairingCode) {
                                      void handleRefreshPairingCode(webhook.id).catch(() => undefined)
                                    }
                                  }}
                                >
                                  <KeyRound className="size-3.5" aria-hidden />
                                  {t("webhookPairAccount")}
                                </Button>
                              ) : needsSetup ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-11 gap-1.5 text-foreground sm:h-7"
                                  onClick={() => {
                                    setActionError(null)
                                    setView({ kind: "edit", webhook })
                                  }}
                                >
                                  <KeyRound className="size-3.5" aria-hidden />
                                  {isIm ? t("webhookFinishSetup") : t("addKey")}
                                </Button>
                              ) : null}

                              {!isIm ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-11 gap-1.5 text-muted-foreground hover:text-foreground sm:h-7"
                                  data-testid={tid.botWebhookTest(webhook.id)}
                                  disabled={testingThis}
                                  onClick={() => { void handleSendTest(webhook) }}
                                >
                                  <Play className="size-3.5" aria-hidden />
                                  {testingThis ? t("sending") : t("sendTest")}
                                </Button>
                              ) : null}

                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className={cn(
                                  "h-11 gap-1 sm:h-7",
                                  historyExpanded ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                                )}
                                data-testid={tid.botWebhookDeliveriesToggle(webhook.id)}
                                aria-expanded={historyExpanded}
                                onClick={() =>
                                  setExpandedDeliveriesId((current) => (current === webhook.id ? null : webhook.id))
                                }
                              >
                                <ChevronDown
                                  aria-hidden
                                  className={cn(
                                    "size-3.5 transition-transform duration-150",
                                    historyExpanded && "rotate-180",
                                  )}
                                />
                                {t("history")}
                              </Button>

                              <div className="ml-auto flex shrink-0 items-center gap-0.5">
                                <IconButton
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-11 text-muted-foreground hover:text-foreground sm:size-7"
                                  data-testid={tid.botWebhookEdit(webhook.id)}
                                  tooltip={t("edit")}
                                  aria-label={t("editTriggerAria", { name: webhook.name })}
                                  onClick={() => {
                                    setActionError(null)
                                    setView({ kind: "edit", webhook })
                                  }}
                                >
                                  <Pencil className="size-3.5" aria-hidden />
                                </IconButton>
                                {isWeChat && !needsQr ? (
                                  <IconButton
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="size-11 text-muted-foreground hover:text-foreground sm:size-7"
                                    tooltip={t("rescanQr")}
                                    aria-label={t("rescanQrAria", { name: webhook.name })}
                                    onClick={() => {
                                      setActionError(null)
                                      setView({ kind: "qr", webhookId: webhook.id, fallbackWebhook: webhook })
                                    }}
                                  >
                                    <Smartphone className="size-3.5" aria-hidden />
                                  </IconButton>
                                ) : canRotateLink ? (
                                  <IconButton
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="size-11 text-muted-foreground hover:text-foreground sm:size-7"
                                    data-testid={tid.botWebhookRotate(webhook.id)}
                                    tooltip={t("resetLink")}
                                    aria-label={t("resetLinkAria", { name: webhook.name })}
                                    onClick={() => {
                                      setActionError(null)
                                      setConfirmRotate({ open: true, webhook })
                                    }}
                                  >
                                    <RotateCcw className="size-3.5" aria-hidden />
                                  </IconButton>
                                ) : null}
                                <IconButton
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-11 text-muted-foreground hover:text-destructive sm:size-7"
                                  data-testid={tid.botWebhookDelete(webhook.id)}
                                  tooltip={t("delete")}
                                  aria-label={t("deleteTriggerAria", { name: webhook.name })}
                                  onClick={() => {
                                    setActionError(null)
                                    setConfirmDelete({ open: true, webhook })
                                  }}
                                >
                                  <Trash2 className="size-3.5" aria-hidden />
                                </IconButton>
                              </div>
                            </div>

                            {historyExpanded ? (
                              <TriggerHistoryPanel
                                botId={bot.id}
                                webhook={webhook}
                                allowingSenderKey={webhooksApi.allowingSenderKey}
                                onAllowSender={handleAllowSender}
                              />
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
              </>
            )}

            {actionError ? (
              <p role="alert" className="text-sm text-destructive">
                {actionError}
              </p>
            ) : null}
          </>
        )}
      </CommunitySheet>

      <ConfirmDialog
        open={open && confirmDone.open}
        onOpenChange={(next) => setConfirmDone((current) => ({ ...current, open: next }))}
        title={confirmDone.title}
        description={confirmDone.description}
        confirmLabel={confirmDone.confirmLabel}
        confirmVariant="default"
        onConfirm={() => {
          setConfirmDone((current) => ({ ...current, open: false }))
          setRevealed(null)
        }}
      />

      <ConfirmDialog
        open={open && confirmRotate.open}
        onOpenChange={(next) => {
          if (!next && !webhooksApi.updating) {
            setConfirmRotate((current) => ({ ...current, open: false }))
          }
        }}
        title={t("resetLinkTitle", { name: confirmRotate.webhook?.name ?? t("triggerFallbackName") })}
        description={rotateDialogDescription}
        confirmLabel={t("resetLinkConfirm")}
        loadingLabel={t("resetting")}
        confirmVariant="destructive"
        loading={webhooksApi.updating}
        onConfirm={async () => {
          const target = confirmRotate.webhook
          if (!target || webhooksApi.updating) return
          setActionError(null)
          try {
            const rotated = await webhooksApi.updateWebhook(target.id, { rotateCredentials: true })
            setConfirmRotate((current) => ({ ...current, open: false }))
            if (rotated.webhook.provider === "telegram") {
              toast.success(t("telegramLinkReset"))
            } else {
              setRevealed({
                heading: t("linkReset"),
                webhook: rotated.webhook,
                webhookUrl: rotated.webhookUrl,
                signingSecret: rotated.signingSecret ?? null,
              })
            }
          } catch (cause) {
            if (!isAbortError(cause)) {
              setConfirmRotate((current) => ({ ...current, open: false }))
              setActionError(getErrorMessage(cause, t("couldNotResetLink")))
            }
          }
        }}
      />

      <ConfirmDialog
        open={open && confirmDelete.open}
        onOpenChange={(next) => {
          if (!next && !webhooksApi.deleting) {
            setConfirmDelete((current) => ({ ...current, open: false }))
          }
        }}
        title={t("deleteTriggerTitle", { name: confirmDelete.webhook?.name ?? t("triggerFallbackName") })}
        description={
          confirmDelete.webhook?.category === "im"
            ? t("deleteImTriggerDesc", { bot: bot.name })
            : t("deleteWebhookTriggerDesc")
        }
        confirmLabel={t("deleteTriggerConfirm")}
        loadingLabel={t("deleting")}
        confirmVariant="destructive"
        loading={webhooksApi.deleting}
        onConfirm={async () => {
          const target = confirmDelete.webhook
          if (!target || webhooksApi.deleting) return
          setActionError(null)
          try {
            await webhooksApi.deleteWebhook(target.id)
            if (expandedDeliveriesId === target.id) setExpandedDeliveriesId(null)
            setConfirmDelete((current) => ({ ...current, open: false }))
            toast.success(t("deletedTrigger", { name: target.name }))
          } catch (cause) {
            if (!isAbortError(cause)) {
              setConfirmDelete((current) => ({ ...current, open: false }))
              setActionError(getErrorMessage(cause, t("couldNotDeleteTrigger")))
            }
          }
        }}
      />
    </>
  )
}
