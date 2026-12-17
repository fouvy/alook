"use client"

import { PresenceStatus } from "../presence-status"
import { useMemo, useState, type ReactNode } from "react"
import { ArrowUp, Check, Copy, Loader2, Monitor, MoreVertical } from "@/components/icons/lucide";
import { isPresenceOnline } from "@alook/shared"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { useHoverCapable } from "@/hooks/use-hover-capable"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { copyTextToClipboard } from "@/lib/clipboard"
import { timeAgo } from "@/lib/time"
import { machineName } from "@/lib/community/bots/machine-name"
import { runtimeLabel } from "@/lib/community/bots/runtime-label"
import { buildRuntimeFixPrompt } from "@/lib/community/fix-prompt"
import { tid } from "@/lib/community/testids"
import {
  getUpgradableRuntimeIds,
  type MachineWithOptionalCapabilities,
  type RuntimeUpdateTarget,
} from "@/lib/community/bots/runtime-updates"
import { MachineRuntimes } from "./machine-runtimes"
import { useTranslations } from "@/hooks/use-locale"

function MachineCardFrame({ children }: { children: ReactNode }) {
  return <Card data-shell="jewel-case" className="flex flex-col gap-3 p-4">{children}</Card>
}

function formatMachinePlatform(platform?: string | null, arch?: string | null): string {
  const os = platform === "darwin" ? "macOS" : platform === "win32" ? "Windows" : platform === "linux" ? "Linux" : platform || ""
  const cpu = platform === "darwin" && arch === "arm64" ? "Apple Silicon" : arch === "x64" ? "Intel / x64" : arch || ""
  return [os, cpu].filter(Boolean).join(" · ")
}

export function MachineCard({
  machine,
  onDelete,
  onReconnect,
  onUpdate,
  onStop,
  stopping = false,
  onRefresh,
  refreshing = false,
  latestRuntimeVersions,
  onTriggerRuntimeUpdate,
  onTriggerMachineRuntimeUpdates,
}: {
  machine: MachineWithOptionalCapabilities
  onDelete: () => void
  onReconnect: () => void
  onUpdate?: () => void
  onStop?: () => void
  stopping?: boolean
  onRefresh?: () => void
  refreshing?: boolean
  latestRuntimeVersions?: Readonly<Record<string, string | null>>
  onTriggerRuntimeUpdate?: (input: RuntimeUpdateTarget) => unknown | Promise<unknown>
  onTriggerMachineRuntimeUpdates?: (machineId: string, runtimeIds: readonly string[]) => unknown | Promise<unknown>
}) {
  const t = useTranslations("machinesExtra")
  const [copiedFixPrompt, setCopiedFixPrompt] = useState(false)
  const [updatingClis, setUpdatingClis] = useState(false)
  const isOnline = isPresenceOnline(machine.status)
  const upgradableRuntimeIds = useMemo(
    () => getUpgradableRuntimeIds(machine, latestRuntimeVersions),
    [machine, latestRuntimeVersions],
  )
  const showUpdateClisButton = upgradableRuntimeIds.length > 0 && Boolean(onTriggerMachineRuntimeUpdates)
  const updateClisLabel = updatingClis
    ? t("updating")
    : upgradableRuntimeIds.length === 1
      ? t("updateAgent")
      : t("updateAgents", { count: upgradableRuntimeIds.length })
  const handleUpdateClis = async () => {
    if (!onTriggerMachineRuntimeUpdates || upgradableRuntimeIds.length === 0 || updatingClis) return
    setUpdatingClis(true)
    try {
      await onTriggerMachineRuntimeUpdates(machine.id, upgradableRuntimeIds)
    } finally {
      setUpdatingClis(false)
    }
  }
  const lastSeenLabel = useMemo(
    () => machine.lastSeenAt === undefined ? t("checkingLastSeen") : machine.lastSeenAt ? t("lastSeen", { time: timeAgo(machine.lastSeenAt) }) : t("notConnectedYet"),
    [machine.lastSeenAt, t]
  )
  const platformLabel = formatMachinePlatform(machine.platform, machine.arch)
  const displayName = machineName(machine)
  const copyLastRuntimeErrorPrompt = async () => {
    const requested = machine.lastRuntimeError?.requested?.trim() || null
    const prompt = buildRuntimeFixPrompt({
      runtimeLabel: requested ? runtimeLabel(requested) : t("yourAiAgent"),
      runtimeId: requested,
      machineName: displayName,
      error: machine.lastRuntimeError
        ? t("neededFound", {
            requested: requested ?? t("anAiAgent"),
            available: machine.lastRuntimeError.available.length > 0 ? machine.lastRuntimeError.available.join(", ") : t("none"),
          })
        : null,
    })
    try {
      await copyTextToClipboard(prompt)
      setCopiedFixPrompt(true)
      toast.success(t("fixPromptCopied"))
    } catch {
      toast.error(t("copyFailed"))
    }
  }
  const hoverCapable = useHoverCapable()
  const actionsTriggerButton = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t("machineActions")}
      data-testid={tid.machineActions(machine.id)}
      className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
    >
      <MoreVertical className="size-4" />
    </Button>
  )
  return (
    <MachineCardFrame>
      <div
        className={
          showUpdateClisButton
            ? "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            : "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-3"
        }
      >
        <div className="order-1 flex min-w-0 items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
            <Monitor className="size-5" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[15px] font-medium text-foreground">
                {machineName(machine)}
              </span>
              <PresenceStatus online={isOnline} known={machine.status !== undefined} label={machine.status === undefined ? t("checking") : isOnline ? t("online") : t("offline")} />
            </div>
            <span className="truncate text-xs text-muted-foreground">
              {platformLabel}
              {machine.daemonVersion ? `${platformLabel ? " · " : ""}v${machine.daemonVersion}` : ""}
              {(platformLabel || machine.daemonVersion) ? " · " : ""}
              <Tooltip>
                <TooltipTrigger render={<span className="text-xs text-muted-foreground" />}>
                  {lastSeenLabel}
                </TooltipTrigger>
                <TooltipContent side="bottom" sideOffset={4}>
                  {machine.lastSeenAt ? new Date(machine.lastSeenAt).toLocaleString() : "—"}
                </TooltipContent>
              </Tooltip>
            </span>
            <MachineRuntimes
              runtimes={machine.availableRuntimes}
              machineId={machine.id}
              machineName={displayName}
              machineOnline={isOnline}
              machineCapabilities={machine.capabilities}
              latestVersions={latestRuntimeVersions}
              onTriggerRuntimeUpdate={onTriggerRuntimeUpdate}
              onRefresh={onRefresh}
              refreshing={refreshing}
              suppressEmptyNotice={Boolean(machine.lastRuntimeError)}
            />
            {machine.lastRuntimeError && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/20 bg-destructive/5 p-2 text-xs text-destructive">
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{t("aiAgentNotReady")}</span>
                  <span className="ml-1 text-destructive/80">
                    {t("neededFoundShort", {
                      requested: machine.lastRuntimeError.requested || t("anAiAgent"),
                      available: machine.lastRuntimeError.available.length > 0
                        ? machine.lastRuntimeError.available.join(", ")
                        : t("none"),
                    })}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1.5 border-destructive/30 bg-background/80 text-xs text-foreground hover:bg-background"
                  onClick={() => void copyLastRuntimeErrorPrompt()}
                >
                  {copiedFixPrompt ? <Check className="size-3" aria-hidden /> : <Copy className="size-3" aria-hidden />}
                  {copiedFixPrompt ? t("copied") : t("copyFixPrompt")}
                </Button>
              </div>
            )}
          </div>
        </div>
        {showUpdateClisButton && (
          <div className="order-3 col-span-2 flex justify-end sm:order-2 sm:col-span-1">
            <Button
              type="button"
              size="sm"
              disabled={updatingClis}
              data-testid={tid.machineRuntimeUpdateAllButton(machine.id)}
              className="w-full shrink-0 gap-1.5 sm:w-auto"
              onClick={() => void handleUpdateClis()}
            >
              {updatingClis ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ArrowUp className="size-3.5" aria-hidden />}
              {updateClisLabel}
            </Button>
          </div>
        )}
        <div className="order-2 justify-self-end sm:order-3">
          <DropdownMenu>
            {hoverCapable ? (
              <Tooltip>
                <DropdownMenuTrigger render={<TooltipTrigger render={actionsTriggerButton} />} />
                <TooltipContent>{t("machineActions")}</TooltipContent>
              </Tooltip>
            ) : (
              <DropdownMenuTrigger render={actionsTriggerButton} />
            )}
            <DropdownMenuContent align="end">
              {onRefresh && (isOnline || refreshing) && (
                <DropdownMenuItem
                  data-testid={tid.machineRefresh(machine.id)}
                  onClick={onRefresh}
                  disabled={refreshing || stopping}
                >
                  {refreshing ? t("restarting") : t("restart")}
                </DropdownMenuItem>
              )}
              {onUpdate && (
                <DropdownMenuItem
                  data-testid={tid.machineUpdate(machine.id)}
                  onClick={onUpdate}
                  disabled={refreshing}
                >
                  {t("installUpdateEllipsis")}
                </DropdownMenuItem>
              )}
              {isOnline ? (
                onStop && (
                  <DropdownMenuItem data-testid={tid.machineStop(machine.id)} onClick={onStop} disabled={stopping || refreshing}>
                    {stopping ? t("disconnecting") : t("disconnectEllipsis")}
                  </DropdownMenuItem>
                )
              ) : (
                <DropdownMenuItem onClick={onReconnect} disabled={refreshing}>
                  {t("reconnectEllipsis")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={onDelete} disabled={refreshing} className="text-destructive">
                {t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {!isOnline && !refreshing && (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            data-onboarding-target="reconnect-machine"
            data-onboarding-id={machine.id}
            onClick={onReconnect}
          >
            {t("reconnect")}
          </Button>
        </div>
      )}
    </MachineCardFrame>
  )
}
