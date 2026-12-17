"use client"

import type { BillingSummary } from "@alook/shared"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useTranslations } from "@/hooks/use-locale"

export function FounderPlanChangeDialog({ offer, busy, confirmDisabled = false, onCancel, onConfirm }: {
  offer: BillingSummary["offers"][number] | null
  busy: boolean
  confirmDisabled?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const t = useTranslations("billing")
  return <Dialog open={offer !== null} onOpenChange={(open) => { if (!open && !busy) onCancel() }}>
    <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
      <DialogHeader>
        <DialogTitle>{t("leaveFounder", { plan: offer?.plan.displayName ?? "" })}</DialogTitle>
        <DialogDescription>{t("leaveFounderDesc")}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={onCancel}>{t("keepFounder")}</Button>
        <Button disabled={busy || confirmDisabled} onClick={onConfirm}>{busy ? t("opening") : t("continueToCheckout")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
