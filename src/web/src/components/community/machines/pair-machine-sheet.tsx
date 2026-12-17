"use client"

import { PresenceStatus } from "../presence-status"
import { useCreateAtom } from "@tanstack/react-store";
import { useMutation } from "@tanstack/react-query"
import { useCommunityMutationOrigin } from "@/hooks/community/community-origin"
import { useCommunityViewSource } from "@/hooks/community/use-community-view-source"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { ChevronDown, CircleHelp, Copy, Loader2, RefreshCw, TerminalIcon } from "@/components/icons/lucide";
import { isDesktop, isTauri } from "@alook/shared"
import {
  DESKTOP_CONNECT_TIMEOUT_MS,
  useDesktopMachinePair,
  type DaemonRuntimeCapability,
} from "@/hooks/community/use-desktop-machine-pair"
import { CommunitySheet } from "@/components/community/shell/community-sheet"
import { ProviderLogo } from "@/components/brand/provider-logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { PromptCopyPreview } from "@/components/ui/prompt-copy-preview"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toastApiError } from "@/lib/api/client"
import { copyTextToClipboard } from "@/lib/clipboard"
import { buildPairMachineAgentPrompt } from "@/lib/community/fix-prompt"
import { tid } from "@/lib/community/testids"
import { isLocalServiceEnvironment, WS_DO_PORT_DEFAULT } from "@/lib/utils"
import dynamic from "next/dynamic"
import { websocketUrl } from "@/lib/websocket-url"
import { useTranslations } from "@/hooks/use-locale"

const MachinePairMessageDiagram = dynamic(
  () => import("./machine-pair-message-diagram").then((m) => m.MachinePairMessageDiagram),
  { loading: () => null },
)

// Production daemons use their built-in endpoints. Local development appends
// the browser origin and local ws-do address so the command stays on the dev stack.
// Only ever called once `pendingTokenId` is set, which happens from a
// client-only effect — safe to touch `location` in the local branch.
const SEMVER_VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

function resolveDaemonTag(daemonVersion?: string | null): string {
  const trimmed = daemonVersion?.trim()
  return trimmed && SEMVER_VERSION_RE.test(trimmed) ? trimmed : "latest"
}

export function buildPairCommand(machineKey: string, machineId?: string, daemonVersion?: string | null): string {
  const isLocal = isLocalServiceEnvironment()
  const bin = `npx --yes @alook/daemon@${resolveDaemonTag(daemonVersion)} daemon`
  const action = machineId
    ? `reconnect --id ${machineId} --machine-key ${machineKey}`
    : `start --machine-key ${machineKey}`
  const command = `${bin} ${action}`
  if (!isLocal) return command
  const { serverUrl, wsUrl } = pairEndpoints()
  return `${command} --server-url ${serverUrl} --ws-url ${wsUrl}`
}

function pairEndpoints(): { serverUrl: string; wsUrl: string } {
  const wsUrl = websocketUrl("community-daemon", { local: true, port: WS_DO_PORT_DEFAULT })
  return { serverUrl: location.origin, wsUrl }
}

export { DESKTOP_CONNECT_TIMEOUT_MS }

export type PairMachineSheetMode =
  | { kind: "pair" }
  | { kind: "reconnect"; machineId: string; hostname: string }

export function PairMachineSheet({
  open,
  onOpenChange,
  pendingTokenId,
  setPendingTokenId,
  connectedHostname,
  mode = { kind: "pair" },
  daemonVersion = null,
  onLimitReached,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pendingTokenId: string | null
  setPendingTokenId: (tokenId: string | null) => void
  connectedHostname: string | null
  mode?: PairMachineSheetMode
  daemonVersion?: string | null
  onLimitReached?: () => void
}) {
  const t = useTranslations("machinesExtra")
  const isReconnect = mode.kind === "reconnect"
  const origin = useCommunityMutationOrigin()
  const openKey = mode.kind === "reconnect" ? `reconnect:${mode.machineId}` : "pair"
  const source = useCommunityViewSource(`machine-pair:${openKey}`, open)
  const desktopNative = isTauri() && isDesktop()
  const generation = useMutation({
    gcTime: 0,
    mutationKey: ["community", "machine-pair", openKey],
    mutationFn: async ({ token, assert }: { token: ReturnType<typeof origin.begin>["token"]; assert: ReturnType<typeof source.capture> }) => {
      assert()
      const endpoint = mode.kind === "reconnect" ? `/api/community/machines/${mode.machineId}/reconnect` : "/api/community/machines/pair"
      const result = await origin.request<{ tokenId: string; expiresAt: string }>(token, endpoint, { method: "POST", signal: assert.signal, assertActive: assert })
      assert()
      return result
    },
  })
  const generating = generation.isPending && generation.variables?.assert.signal === source.signal
  const generationError = generation.variables?.assert.signal === source.signal && generation.isError && !(generation.error instanceof DOMException && generation.error.name === "AbortError") ? t("couldntGenerateKey") : null
  const mutateGeneration = generation.mutateAsync
  const generate = useCallback(async () => {
    const assert = source.tryCapture()
    if (!assert) return
    try {
      const token = origin.begin().token
      assert()
      const result = await mutateGeneration({ token, assert })
      assert()
      setPendingTokenId(result.tokenId)
    } catch (error) {
      try { assert() } catch { return }
      if (error instanceof Error && error.message === "MACHINE_LIMIT_REACHED" && onLimitReached) { onLimitReached(); return }
      toastApiError(error, t("couldntGenerateKey"), assert)
    }
  }, [mutateGeneration, source, origin, setPendingTokenId, onLimitReached, t])
  const generatedForKey = useCreateAtom<{ key: string; signal: AbortSignal } | null>(null)
  useEffect(() => {
    if (!open) { generatedForKey.set(null); return }
    const previous = generatedForKey.get()
    if (previous?.key === openKey && previous.signal === source.signal) return
    if (!source.tryCapture()) return
    generatedForKey.set({ key: openKey, signal: source.signal })
    setPendingTokenId(null)
    void generate()
  }, [open, openKey, setPendingTokenId, source, generatedForKey, generate])
  const {
    runtimeCapability,
    checkingRuntime,
    connecting,
    started,
    connectTimedOut: connectTimedOutActive,
    launchError,
    connect: connectDesktop,
  } = useDesktopMachinePair({
    enabled: open && desktopNative,
    mutationKey: ["community", "machine-pair", openKey, "launch"],
    origin,
    source,
    machineId: mode.kind === "reconnect" ? mode.machineId : null,
    pendingTokenId,
    connectedHostname,
    successMessage: isReconnect ? t("reconnectingMachine") : t("thisComputerConnecting"),
    errorFallback: t("couldntStartLocalConnector"),
    toastErrorFallback: t("couldntStartConnector"),
  })
  const command = pendingTokenId ? buildPairCommand(pendingTokenId, mode.kind === "reconnect" ? mode.machineId : undefined, daemonVersion) : ""
  const copyCommand = async () => {
    if (!command) return
    const assert = source.capture()
    assert()
    try { await copyTextToClipboard(command); assert(); toast.success(t("commandCopied")) }
    catch (error) { try { assert() } catch { return }; if (!(error instanceof DOMException && error.name === "AbortError")) toast.error(t("copyFailed")) }
  }


  const [tabOverride, setTabOverride] = useState<"agent" | "manual" | null>(null)
  const [promptCopied, setPromptCopied] = useState(false)
  const defaultTab: "agent" | "manual" = desktopNative ? "manual" : "agent"
  const activeTab = tabOverride ?? defaultTab
  const agentPrompt = command ? buildPairMachineAgentPrompt(command, isReconnect) : ""

  const copyAgentPrompt = async () => {
    if (!agentPrompt) return
    const assert = source.capture()
    assert()
    try {
      await copyTextToClipboard(agentPrompt)
      assert()
      setPromptCopied(true)
      toast.success(t("promptCopied"))
    } catch {
      try { assert() } catch { return }
      toast.error(t("copyFailed"))
    }
  }

  return (
    <CommunitySheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setTabOverride(null)
          setPromptCopied(false)
        }
        onOpenChange(nextOpen)
      }}
      title={isReconnect ? t("reconnectTitle", { hostname: mode.hostname || t("machineFallback") }) : t("connectAMachine")}
      description={isReconnect
        ? t("reconnectDescription")
        : t("pairDescription")}
      bodyClassName="flex flex-col gap-6"
      footer={(requestClose) => (
        <Button variant="secondary" onClick={requestClose}>
          {t("done")}
        </Button>
      )}
    >
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (value === "agent" || value === "manual") setTabOverride(value)
        }}
        className="flex flex-col gap-6"
      >
        <TabsList aria-label={t("connectionMethodAriaLabel")} className="w-fit">
          <TabsTrigger value="agent">{t("withAiAgent")}</TabsTrigger>
          <TabsTrigger value="manual">{t("manualSetup")}</TabsTrigger>
        </TabsList>

        <TabsContent value="agent" className="flex flex-col gap-6">
          <section className="flex flex-col gap-3">
            <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Marker n={1} done={!(generating || !command)} />
              <h3 className="font-heading text-sm font-medium leading-tight tracking-tight text-foreground">
                {t("pasteIntoAgent")}
              </h3>
              <MachinePairHelpPopover
                triggerLabel={t("isThisSafe")}
                popoverTitle={t("isThisSafeTitle")}
              />
            </header>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
              {([
                ["claude", "Claude Code"],
                ["agy", "Antigravity CLI"],
                ["codex", "Codex"],
                ["cursor", "Cursor"],
              ] as const).map(([provider, label]) => (
                <Badge key={provider} variant="outline" className="gap-1.5 font-normal">
                  <ProviderLogo provider={provider} className="size-3" />
                  {label}
                </Badge>
              ))}
              <span className="text-xs text-muted-foreground">{t("anyLocalAgent")}</span>
            </div>
            {generationError ? (
              <div className="flex flex-col items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
                <p role="alert" className="text-sm text-destructive">
                  {generationError}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid={tid.machinePairRetry}
                  onClick={() => void generate()}
                >
                  <RefreshCw className="size-4" />
                  {t("tryAgain")}
                </Button>
              </div>
            ) : generating || !command ? (
              <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                {t("preparingSetupPrompt")}
              </div>
            ) : (
              <PromptCopyPreview
                value={agentPrompt}
                label={t("promptForAgent")}
                copied={promptCopied}
                onCopy={copyAgentPrompt}
                onManualCopy={() => setPromptCopied(true)}
              />
            )}
          </section>
          <Step2
            ready={Boolean(command)}
            connectedHostname={connectedHostname}
            headingAs="h3"
          />
        </TabsContent>

        <TabsContent value="manual" className="flex flex-col gap-6">
          <PairMachineSteps
            command={command}
            generating={generating || !command}
            generationError={generationError}
            onRetry={() => void generate()}
            onCopy={copyCommand}
            desktopNative={desktopNative}
            checkingRuntime={checkingRuntime}
            runtimeCapability={runtimeCapability}
            launchError={launchError}
            connecting={connecting}
            started={started}
            connectTimedOut={connectTimedOutActive}
            onConnectDesktop={connectDesktop}
            connectedHostname={connectedHostname}
          />
        </TabsContent>
      </Tabs>
    </CommunitySheet>
  )
}

export function PairMachineSteps({
  command,
  generating,
  generationError = null,
  onRetry,
  onCopy,
  connectedHostname,
  step1MotionTarget,
  step2MotionTarget,
  step1ClassName,
  step2ClassName,
  headingAs = "h3",
  desktopNative = false,
  checkingRuntime = false,
  runtimeCapability = null,
  launchError = null,
  connecting = false,
  started = false,
  connectTimedOut = false,
  onConnectDesktop,
  concise = false,
}: {
  command: string
  generating: boolean
  generationError?: string | null
  onRetry?: () => void
  onCopy: () => void
  connectedHostname: string | null
  step1MotionTarget?: string
  step2MotionTarget?: string
  step1ClassName?: string
  step2ClassName?: string
  headingAs?: "h3" | "div"
  desktopNative?: boolean
  checkingRuntime?: boolean
  runtimeCapability?: DaemonRuntimeCapability | null
  launchError?: string | null
  connecting?: boolean
  started?: boolean
  connectTimedOut?: boolean
  onConnectDesktop?: () => void
  concise?: boolean
}) {
  return (
    <>
      <div data-motion-target={step1MotionTarget} className={step1ClassName}>
        <Step1
          command={command}
          generating={generating}
          generationError={generationError}
          onRetry={onRetry}
          onCopy={onCopy}
          headingAs={headingAs}
          desktopNative={desktopNative}
          checkingRuntime={checkingRuntime}
          runtimeCapability={runtimeCapability}
          launchError={launchError}
          connecting={connecting}
          started={started}
          connectTimedOut={connectTimedOut}
          onConnectDesktop={onConnectDesktop}
          concise={concise}
        />
      </div>
      <div data-motion-target={step2MotionTarget} className={step2ClassName}>
        <Step2
          ready={desktopNative && runtimeCapability?.available ? started : Boolean(command)}
          connectedHostname={connectedHostname}
          headingAs={headingAs}
        />
      </div>
    </>
  )
}

function MachinePairHelpPopover({
  triggerLabel,
  popoverTitle,
}: {
  triggerLabel?: string
  popoverTitle?: string
}) {
  const t = useTranslations("machinesExtra")
  const resolvedTriggerLabel = triggerLabel ?? t("whyRunCommand")
  const title = popoverTitle ?? resolvedTriggerLabel
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        data-testid={tid.machinePairHelp}
        render={<Button variant="ghost" size="sm" type="button" />}
        className="h-11 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground sm:h-8"
      >
        <CircleHelp aria-hidden className="size-3.5 shrink-0" />
        {resolvedTriggerLabel}
      </PopoverTrigger>
      <PopoverContent
        data-testid={tid.machinePairHelpContent}
        side="bottom"
        align="end"
        className="flex w-104 max-w-[calc(var(--app-safe-width)-2rem)] max-h-[calc(var(--app-overlay-safe-height)-2rem)] flex-col overflow-hidden p-0"
      >
        <ScrollArea
          className="flex min-h-0 flex-1 flex-col"
          viewportClassName="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
          contentClassName="flex flex-col gap-4 p-4 sm:p-6"
        >
          <div className="flex flex-col gap-2">
            <PopoverTitle className="text-lg leading-tight tracking-tight">{title}</PopoverTitle>
            <p className="text-sm leading-relaxed text-muted-foreground">{t("helpBody")}</p>
          </div>
          <MachinePairMessageDiagram />
          <div className="flex flex-col gap-2">
            <h4 className="text-base font-semibold leading-tight">{t("filesStayLocalTitle")}</h4>
            <p className="text-sm leading-relaxed text-muted-foreground">{t("filesStayLocalDescription")}</p>
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}

function Step1({
  command,
  generating,
  generationError,
  onRetry,
  onCopy,
  headingAs: Heading,
  desktopNative,
  checkingRuntime,
  runtimeCapability,
  launchError,
  connecting,
  started,
  connectTimedOut,
  onConnectDesktop,
  concise,
}: {
  command: string
  generating: boolean
  generationError: string | null
  onRetry?: () => void
  onCopy: () => void
  headingAs: "h3" | "div"
  desktopNative: boolean
  checkingRuntime: boolean
  runtimeCapability: DaemonRuntimeCapability | null
  launchError: string | null
  connecting: boolean
  started: boolean
  connectTimedOut: boolean
  onConnectDesktop?: () => void
  concise: boolean
}) {
  const t = useTranslations("machinesExtra")
  const [terminalHelpOpen, setTerminalHelpOpen] = useState(false)
  return (
    <section className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Marker n={1} done={!generating} />
        <Heading className="font-heading text-sm font-medium leading-tight tracking-tight text-foreground">
          {concise ? t("runOneCommand") : t("runInTerminal")}
        </Heading>
        <MachinePairHelpPopover
          triggerLabel={concise ? t("whyRunCommand") : t("whyRunThis")}
          popoverTitle={t("whyRunCommand")}
        />
      </header>
      <p className="text-sm text-muted-foreground">
        {t("pasteIntoTerminal")}{" "}
        <span className="inline-flex items-center gap-1 align-middle text-foreground">
          <TerminalIcon aria-hidden className="size-3.5" />
          {t("terminal")}
        </span>{" "}
        {t("requiresNodeNpm")}
      </p>
      {generationError ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
          <p role="alert" className="text-sm text-destructive">
            {generationError}
          </p>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid={tid.machinePairRetry}
              onClick={onRetry}
            >
              <RefreshCw className="size-4" />
              {t("tryAgain")}
            </Button>
          ) : null}
        </div>
      ) : generating ? (
        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          {t("preparingCommand")}
        </div>
      ) : (
        <>
          {desktopNative && (
            <div className="flex flex-col gap-2">
              {runtimeCapability?.available && (
                <Button
                  data-testid={tid.machinePairDesktopConnect}
                  onClick={onConnectDesktop}
                  disabled={connecting || (started && !connectTimedOut)}
                  className="w-full"
                >
                  {connecting && <Loader2 className="size-4 animate-spin" />}
                  {connecting
                    ? t("connecting")
                    : connectTimedOut
                      ? t("retryConnection")
                      : started
                        ? t("connecting")
                        : t("connectThisComputer")}
                </Button>
              )}
              {(checkingRuntime || !runtimeCapability?.available || launchError || connectTimedOut) && (
                <p
                  data-testid={tid.machinePairRuntimeHint}
                  role={launchError || connectTimedOut || runtimeCapability?.reason ? "status" : undefined}
                  className="wrap-break-word text-sm text-muted-foreground"
                >
                  {launchError
                    ? t("launchErrorSuffix", { launchError })
                    : connectTimedOut
                      ? t("connectorStartedNotConnected")
                      : checkingRuntime
                        ? t("checkingNodeNpm")
                        : runtimeCapability?.reason ?? t("nodeNpmRequired")}
                </p>
              )}
            </div>
          )}
          <div data-slot="command-block" className="flex min-w-0 items-center gap-2 rounded-lg border bg-muted/30 p-3 font-mono text-xs">
            <code data-testid={tid.machinePairCommand} title={command} className="min-w-0 flex-1 truncate leading-relaxed">
              {command}
            </code>
            <IconButton
              type="button"
              variant="ghost"
              size="icon-xs"
              data-testid={tid.machinePairCopy}
              onClick={onCopy}
              className="shrink-0 text-muted-foreground hover:text-foreground"
              tooltip={t("copyCommand")}
            >
              <Copy className="size-3.5" />
            </IconButton>
          </div>
          <div className="flex flex-col gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={terminalHelpOpen}
              onClick={() => setTerminalHelpOpen((open) => !open)}
              className="-ml-2 h-11 w-fit gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground sm:h-7"
            >
              <ChevronDown
                aria-hidden
                className={`size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none ${terminalHelpOpen ? "rotate-0" : "-rotate-90"}`}
              />
              {t("howOpenTerminal")}
            </Button>
            {terminalHelpOpen ? (
              <ul className="space-y-1 pl-4 list-disc text-xs leading-relaxed text-muted-foreground">
                <li><span className="font-medium text-foreground">{t("macosLabel")}</span> {t("macosPress")} <kbd className="font-mono text-xs">⌘ + Space</kbd>{t("macosType")} <span className="font-mono text-xs">Terminal</span>{t("macosReturn")}</li>
                <li><span className="font-medium text-foreground">{t("windowsLabel")}</span> {t("windowsPress")} <kbd className="font-mono text-xs">Win</kbd> {t("windowsKeySuffix")} <span className="font-mono text-xs">Terminal</span> {t("windowsOr")} <span className="font-mono text-xs">PowerShell</span>{t("windowsEnter")}</li>
                <li><span className="font-medium text-foreground">{t("linuxLabel")}</span> {t("linuxPress")} <kbd className="font-mono text-xs">Ctrl + Alt + T</kbd>{t("linuxPeriod")}</li>
              </ul>
            ) : null}
          </div>
        </>
      )}
    </section>
  )
}

function Step2({
  ready,
  connectedHostname,
  headingAs: Heading,
}: {
  ready: boolean
  connectedHostname: string | null
  headingAs: "h3" | "div"
}) {
  const t = useTranslations("machinesExtra")
  if (connectedHostname) {
    return (
      <section data-testid={tid.machinePairStatus} className="flex flex-col gap-3">
        <header className="flex items-center gap-2">
          <Marker n={2} done />
          <Heading className="font-heading text-sm font-medium leading-tight tracking-tight text-foreground">
            {t("connected")}
          </Heading>
        </header>
        <div className="flex flex-col gap-1 text-sm">
          <span className="flex items-center gap-2">
            <span className="text-base font-medium text-foreground">{connectedHostname}</span>
            <PresenceStatus online label={t("online")} />
          </span>
          <span className="text-muted-foreground">{t("readyForBotFriends")}</span>
        </div>
      </section>
    )
  }
  return (
    <section data-testid={tid.machinePairStatus} className="flex flex-col gap-3">
      <header className="flex items-center gap-2">
        <Marker n={2} muted={!ready} spinning={ready} />
        <Heading
          className={[
            "font-heading text-sm font-medium leading-tight tracking-[-0.015em]",
            ready ? "text-foreground" : "text-muted-foreground",
          ].join(" ")}
        >
          {t("waitingForComputer")}
        </Heading>
      </header>
    </section>
  )
}

function Marker({
  n,
  muted,
  done,
  spinning,
}: {
  n: number
  muted?: boolean
  done?: boolean
  spinning?: boolean
}) {
  return (
    <span
      data-slot="step-number"
      data-state={done ? "done" : muted ? "pending" : "active"}
      className={[
        "relative grid size-6 place-items-center rounded-full text-xs font-medium",
        done
          ? "bg-status-online text-white"
          : muted
            ? "bg-muted text-muted-foreground"
            : "bg-primary text-primary-foreground",
      ].join(" ")}
    >
      {spinning && (
        <span className="absolute -inset-0.75 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      )}
      {n}
    </span>
  )
}
