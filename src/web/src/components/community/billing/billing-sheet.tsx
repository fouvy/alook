"use client"


import { captureAnalyticsOwner } from "@/lib/analytics-owner"
import { useOptionalCommunityDbRegistry } from "@/lib/community-db/projections"
import { useAtom, useCreateAtom } from "@tanstack/react-store"
import { FounderPlanChangeDialog } from "./founder-plan-change-dialog"
import { ExternalLink, RefreshCw } from "@/components/icons/lucide";
import type { BillingSummary } from "@alook/shared"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { Skeleton } from "@/components/ui/skeleton"
import type { BillingController } from "@/hooks/community/use-billing"
import { PlanBotDots } from "@/components/pricing/plan-bot-dots"
import styles from "./billing-plan.module.css"
import { tid } from "@/lib/community/testids"
import { toAnalyticsCurrentPlan, toAnalyticsPlanId, trackPricingCtaClick } from "@/lib/analytics"
import { handleMessageExternalLinkClick } from "@/components/community/messages/markdown/message-external-link"
import { useTranslations } from "@/hooks/use-locale"

function formatOffer(offer: BillingSummary["offers"][number]) {
  const currency = offer.currency.toUpperCase()
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
  const amount = new Intl.NumberFormat(undefined, { style: "currency", currency }).format(offer.unitAmount / 10 ** digits)
  const period = offer.intervalCount === 1 ? offer.interval : `${offer.intervalCount} ${offer.interval}s`
  return `${amount} ${currency} / ${period}`
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(new Date(value))
}

export function BillingContent({ billing }: { billing: BillingController }) {
  const t = useTranslations("billing")
  const registry = useOptionalCommunityDbRegistry()
  const [founderOfferId, setFounderOfferId] = useAtom(useCreateAtom<string | null>(null))
  const setFounderOffer = (offer: BillingSummary["offers"][number] | null) => setFounderOfferId(offer?.priceId ?? null)
  const summary = billing.data
  const currentRead = billing.isCurrentRead()
  const founderOffer = summary?.offers.find((offer) => offer.priceId === founderOfferId) ?? null
  const subscription = summary?.isFounder ? null : summary?.subscription
  const currentOffer = summary?.offers.find((offer) => offer.plan.id === summary.plan.id)
  const checkoutPending = billing.returnFrom === "checkout" && (summary?.isFounder || !subscription || subscription.plan.id !== summary?.plan.id)
  const chooseOffer = (offer: BillingSummary["offers"][number]) => {
    if (!summary || !billing.isCurrentRead()) return
    const planId = toAnalyticsPlanId(offer.plan.id)
    if (planId && planId !== "free") {
      const params = {
        plan_id: planId,
        cta_action: "choose_plan",
        auth_state: "signed_in",
        current_plan: toAnalyticsCurrentPlan(summary.plan.id, summary.isFounder),
        entry_point: "billing_sheet",
      } as const
      if (registry) void trackPricingCtaClick(params, captureAnalyticsOwner(registry.runtime.lifecycle))
      else void trackPricingCtaClick(params)
    }
    if (summary.isFounder) setFounderOffer(offer)
    else void (subscription ? billing.portal(offer.priceId) : billing.checkout(offer.priceId, false, "billing_sheet"))
  }

  return <div className={styles.content} data-testid={tid.billingSheet}>
    <section className="pb-2" aria-label={t("currentPlan")}>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          {billing.isPending && <Skeleton className="h-14 w-36" aria-label={t("loadingBilling")} />}
          {summary && <div className="flex flex-wrap items-start gap-2">
            <h2 className={styles.currentName}>{summary.isFounder ? t("founder") : summary.plan.displayName}</h2>
            <Badge variant="secondary" className="mt-1 rounded-md text-muted-foreground">{t("current")}</Badge>
          </div>}
        </div>
        <IconButton variant="ghost" size="icon-sm" className="size-11 shrink-0 text-muted-foreground sm:size-8" onClick={billing.refresh} disabled={billing.isFetching} tooltip={t("refreshStatus")} data-testid={tid.billingRefresh}>
          <RefreshCw className={`size-4 ${billing.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`} />
        </IconButton>
      </div>
      {summary && <>
        {(summary.isFounder || currentOffer || subscription) && <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          {summary.isFounder ? <p className="text-sm text-muted-foreground">{t("permanentAccess", { plan: summary.plan.displayName })}</p> : currentOffer && <p className="text-sm text-muted-foreground">{formatOffer(currentOffer)}</p>}
          {subscription && !summary.isFounder && <Button variant="outline" onClick={() => void billing.portal()} disabled={billing.isBusy || !currentRead} data-testid={tid.billingPortal}>{t("manageBilling")}<ExternalLink className="size-3.5" /></Button>}
        </div>}
        {(subscription?.scheduledChange || subscription?.cancelAt || subscription?.currentPeriodEnd || subscription?.status === "past_due") && <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 text-sm">
          {subscription?.scheduledChange && <div className="flex flex-wrap items-center justify-between gap-3">
            <p>{t("changesTo", { plan: subscription.scheduledChange.plan.displayName, date: dateLabel(subscription.scheduledChange.effectiveAt) })}</p>
            {!summary.isFounder && <Button variant="outline" size="sm" onClick={() => void billing.cancelChange()} disabled={billing.isBusy || !currentRead} data-testid={tid.billingCancelChange}>{billing.isCancelingChange ? t("keepingCurrentPlan") : t("keepCurrentPlan")}</Button>}
          </div>}
          {subscription?.cancelAt && <p>{t("endsOn", { date: dateLabel(subscription.cancelAt) })}</p>}
          {subscription && !subscription.cancelAt && !subscription.scheduledChange && subscription.currentPeriodEnd && <p className="text-muted-foreground">{t("periodEnds", { date: dateLabel(subscription.currentPeriodEnd) })}</p>}
          {subscription?.status === "past_due" && <p>{t("pastDue")}</p>}
        </div>}
      </>}
      <p className="mt-4 text-sm text-muted-foreground">{t("questionsAboutPlan")} <a href="/contact" target="_blank" rel="noopener noreferrer" aria-label={t("contactUsAria")} onClick={(event) => { void handleMessageExternalLinkClick(event, event.currentTarget.href) }} className="inline-flex min-h-11 items-center gap-1 rounded-sm text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{t("contactUs")}<ExternalLink className="size-3.5" aria-hidden="true" /></a></p>
    </section>
    {billing.isError && <p role="alert" className="text-sm text-destructive">{t("couldntRefreshPlan")}</p>}
    {billing.returnFrom && <p role="status" className="text-sm text-muted-foreground">
      {billing.returnFrom === "cancel" ? t("checkoutClosed") : checkoutPending ? billing.polling ? t("waitingPayment") : t("paymentPending") : billing.polling ? t("refreshingPlan") : t("currentPlanShown")}
    </p>}
    {summary && <section className="flex flex-col gap-4" aria-label={t("availablePlans")}>
      <h2 className="text-base font-medium">{subscription ? t("changePlan") : t("chooseAPlan")}</h2>
      {summary.offers.length === 0 && <p className="text-sm text-muted-foreground">{t("paidUnavailable")}</p>}
      <div className={styles.offers}>
        {summary.offers.map((offer) => {
          const isCurrent = Boolean(subscription && offer.plan.id === summary.plan.id)
          const isScheduled = subscription?.scheduledChange?.plan.id === offer.plan.id
          return <div key={offer.priceId} className={`${styles.offerSlot} stagger-fade`}>
            <article className={`${styles.offer} ${offer.plan.id === "house" ? styles.house : styles.studio}`}>
              <div className="flex flex-col gap-2">
                <h3 className={styles.name}>{offer.plan.displayName}</h3>
                <p className={styles.price}>{formatOffer(offer)}</p>
              </div>
              <div className="flex flex-col gap-2">
                <p className={styles.limit}>{t("upToActiveBots", { count: offer.botLimit })}</p>
                <p className={styles.limit}>{offer.machineLimit === 1 ? t("upToOnlineMachine", { count: offer.machineLimit }) : t("upToOnlineMachines", { count: offer.machineLimit })}</p>
              </div>
              <Button className={styles.action} variant={isCurrent || isScheduled ? "outline" : "default"} onClick={() => chooseOffer(offer)} disabled={billing.isBusy || !currentRead || Boolean(checkoutPending) || isCurrent || isScheduled} data-testid={subscription ? tid.billingChangePlan : tid.billingCheckout} data-price-id={offer.priceId}>
                {billing.isBusy && !billing.isCancelingChange ? t("opening") : isScheduled ? t("scheduled") : isCurrent ? t("currentPlanLabel") : t("choosePlan", { plan: offer.plan.displayName })}
              </Button>
              <div className={styles.stub}><span>{t("alookBotsStub", { count: offer.botLimit })}</span><PlanBotDots count={offer.botLimit} className={styles.botDots} /></div>
            </article>
          </div>
        })}
      </div>
      <p className="text-xs text-muted-foreground">{subscription ? t("reviewOnStripe") : t("continueToStripe")}</p>
    </section>}
    <FounderPlanChangeDialog offer={founderOffer} busy={billing.isBusy} confirmDisabled={!currentRead} onCancel={() => setFounderOffer(null)} onConfirm={() => { if (!founderOffer || !billing.isCurrentRead()) return; const priceId = founderOffer.priceId; setFounderOffer(null); void billing.checkout(priceId, true, "billing_sheet") }} />
    {billing.actionError && <p role="alert" className="text-sm text-destructive">{billing.actionError}</p>}
  </div>
}

export function BillingSheet({ open, onOpenChange, limit, onViewPlan }: { open: boolean; onOpenChange: (open: boolean) => void; limit: number; onViewPlan: () => void }) {
  const t = useTranslations("billing")
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-md" data-testid="upgrade-plan-modal">
      <DialogHeader>
        <DialogTitle>{t("planLimitReached")}</DialogTitle>
        <DialogDescription>{t("planLimitReachedDesc", { limit })}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>{t("gotIt")}</Button>
        <Button onClick={() => { onOpenChange(false); onViewPlan() }}>{t("viewPlan")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
