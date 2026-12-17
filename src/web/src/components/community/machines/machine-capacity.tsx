"use client"

import { ArrowRight } from "@/components/icons/lucide";
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { MachineCapacitySummary } from "@alook/shared"
import { useTranslations } from "@/hooks/use-locale"

export function MachineCapacityUsage({ summary, onViewPlan }: { summary: MachineCapacitySummary | null; onViewPlan: () => void }) {
  const t = useTranslations("machinesExtra")
  const online = summary?.onlineCount ?? 0
  const limit = summary?.limit ?? 0
  const percent = limit > 0 ? Math.min(100, online / limit * 100) : 0
  const name = summary?.isFounder ? t("founder") : summary?.plan.displayName ?? ""
  return <Popover>
    <PopoverTrigger openOnHover delay={150} render={<button type="button" data-testid="machine-plan-summary" disabled={!summary}
      aria-label={summary ? t("onlineMachinesAria", { online, limit, owned: summary.ownedCount, plan: name }) : t("onlineMachinesLoading")}
      className="flex min-h-11 w-fit items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-6">
      {t("onlineMachines")}
      <svg aria-hidden="true" className="size-4 -rotate-90" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" className="text-border" />
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" pathLength="100" strokeDasharray={`${percent} 100`} strokeLinecap={percent > 0 ? "round" : "butt"} />
      </svg>
    </button>} />
    <PopoverContent className="w-64 overflow-hidden p-0" side="bottom" align="start">
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-baseline justify-between gap-3"><span className="text-sm font-medium">{t("onlineMachines")}</span><span className="font-brand text-xl font-bold leading-none">{name}</span></div>
        <p className="text-2xl font-semibold leading-none tracking-tight tabular-nums" aria-label={t("slotsUsedAria", { online, limit })}>{online}<span className="text-lg font-normal text-muted-foreground"> / {limit}</span></p>
        <p className="text-sm text-muted-foreground">{summary?.ownedCount === 1 ? t("machinesOwnedOne", { count: summary.ownedCount }) : t("machinesOwnedOther", { count: summary?.ownedCount ?? 0 })}</p>
        <PopoverClose onClick={onViewPlan} render={<Button variant="ghost" size="sm" className="-mx-2 min-h-11 justify-between sm:min-h-8" />}>{t("viewPlan")}<ArrowRight className="size-3.5" /></PopoverClose>
      </div>
    </PopoverContent>
  </Popover>
}

export function MachineLimitDialog({ open, onOpenChange, onViewPlan, limit, reconnect = false }: { open: boolean; onOpenChange: (open: boolean) => void; onViewPlan: () => void; limit: number; reconnect?: boolean }) {
  const t = useTranslations("machinesExtra")
  const machineWord = limit === 1 ? t("machineSingular") : t("machinePlural")
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-md" data-testid="machine-limit-modal">
      <DialogHeader><DialogTitle>{t("machineLimitReached")}</DialogTitle><DialogDescription>{reconnect ? t("planAllowsReconnect", { limit, machineWord }) : t("planAllowsPair", { limit, machineWord })}</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>{t("gotIt")}</Button><Button onClick={() => { onOpenChange(false); onViewPlan() }}>{t("viewPlan")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}
