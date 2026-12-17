"use client"

import { CircleAlert, Download, LoaderCircle } from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { MachineSummary } from "@/hooks/community/use-machines"
import { useIsMobile } from "@/hooks/use-mobile"
import { useTranslations } from "@/hooks/use-locale"
import { tid } from "@/lib/community/testids"
import { cn } from "@/lib/utils"
import type { UserBarUpdateState } from "../user-bar/user-bar-extension-state"

function updateDisplay(update: UserBarUpdateState) {
  const retry = update.phase === "retry"
  const updating = update.phase === "updating" || update.pendingMachineIds.length > 0
  return { retry, updating, Icon: retry ? CircleAlert : updating ? LoaderCircle : Download }
}

export function DaemonUpdatePanel({
  update, eligibleMachines, onRequestUpdate,
}: {
  update: UserBarUpdateState
  eligibleMachines: readonly MachineSummary[]
  onRequestUpdate: () => void
}) {
  let updatingCount = 0
  let availableCount = 0
  for (const id of update.targetMachineIds) {
    if (update.acceptedMachineIds.includes(id) || update.pendingMachineIds.includes(id)) updatingCount++
    else if (!update.failedMachineIds.includes(id)) availableCount++
  }
  const t = useTranslations("shell")
  const retryCount = update.failedMachineIds.length
  const initialCount = update.targetMachineIds.length
  const { retry, updating, Icon } = updateDisplay(update)
  const updatingText = (updatingCount || initialCount) === 1
    ? t("railMachineIsUpdating", { count: updatingCount || initialCount })
    : t("railMachinesAreUpdating", { count: updatingCount || initialCount })
  const failedText = retryCount === 1
    ? t("railUpdateDidntStartOne", { count: retryCount })
    : t("railUpdatesDidntStart", { count: retryCount })
  const readyText = availableCount === 1
    ? t("railMachineReady", { count: availableCount })
    : t("railMachinesReady", { count: availableCount })
  const updatingCountText = updatingCount === 1
    ? t("railMachineIsUpdating", { count: updatingCount })
    : t("railMachinesAreUpdating", { count: updatingCount })
  const description = retry
    ? updatingCount > 0
      ? t("railRetryWithUpdating", { updating: updatingCountText, failed: failedText })
      : failedText
    : updating
      ? availableCount > 0
        ? t("railUpdatingWithReady", { updating: updatingCountText, ready: readyText })
        : t("railUpdatingDisappear", { updating: updatingText })
      : initialCount === 1
        ? t("railUpdateConnectorOne")
        : t("railUpdateConnectorMany")

  return (
    <div data-testid={tid.daemonUpdateNotice} className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        <div className={cn("grid size-8 shrink-0 place-items-center rounded-lg", retry ? "bg-warning/15 text-warning" : "bg-secondary text-secondary-foreground")}>
          <Icon className={cn("size-4", updating && "animate-spin motion-reduce:animate-none")} aria-hidden />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold leading-snug text-foreground">
            {retry ? t("railConnectorUpdateAttention") : updating ? t("railUpdatingConnectors") : t("railConnectorUpdateAvailable")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
          {eligibleMachines.length > 0 && (
            <p className="mt-2 truncate text-xs text-muted-foreground">
              {eligibleMachines.map((machine) => machine.displayName || machine.hostname).join(", ")}
            </p>
          )}
        </div>
      </div>
      {(!updating || retry || availableCount > 0) && (
        <Button type="button" size="sm" data-testid={tid.daemonUpdateAction} className="self-end px-3" onClick={onRequestUpdate}>
          {retry ? t("retry") : t("railUpdate")}
        </Button>
      )}
    </div>
  )
}

export function DaemonUpdateRailAlert({
  update, eligibleMachines, open, onOpenChange, onRequestUpdate,
}: {
  update: UserBarUpdateState | null
  eligibleMachines: readonly MachineSummary[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onRequestUpdate: () => void
}) {
  const t = useTranslations("shell")
  const isMobile = useIsMobile()
  if (!update) return null

  const { retry, updating, Icon } = updateDisplay(update)
  const label = retry ? t("railRetryMachineUpdate") : updating ? t("railMachineUpdateInProgress") : t("railOpenMachineUpdate")

  return (
    <Popover open={open} onOpenChange={onOpenChange} modal={false}>
      <Tooltip disabled={open}>
        <TooltipTrigger
          render={(
            <div className="relative flex w-full justify-center">
              <PopoverTrigger
                render={(
                  <button
                    type="button"
                    data-testid={tid.daemonUpdateBadge}
                    data-update-phase={update.phase}
                    aria-label={label}
                    className={cn(
                      "relative grid size-11 shrink-0 place-items-center rounded-full shadow-md transition-colors duration-150 hover:rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-10",
                      retry
                        ? "bg-warning text-background ring-2 ring-warning/30 hover:bg-warning/90 hover:ring-warning/50"
                        : "bg-secondary text-secondary-foreground ring-2 ring-border/60 hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <Icon size={18} className={cn("shrink-0", updating && "animate-spin motion-reduce:animate-none")} aria-hidden />
                  </button>
                )}
              />
            </div>
          )}
        />
        <TooltipContent side="right" sideOffset={8}>{label}</TooltipContent>
      </Tooltip>
      <PopoverContent
        side={isMobile ? "top" : "right"}
        align={isMobile ? "start" : "end"}
        alignOffset={isMobile ? 6 : undefined}
        sideOffset={10}
        initialFocus={(openType) => openType === "keyboard"}
        finalFocus={false}
        data-testid={tid.serverRailDaemonUpdatePopover}
        className="w-[calc(100vw-1.5rem)] max-w-80 p-0 sm:w-72"
      >
        <DaemonUpdatePanel update={update} eligibleMachines={eligibleMachines} onRequestUpdate={onRequestUpdate} />
      </PopoverContent>
    </Popover>
  )
}
