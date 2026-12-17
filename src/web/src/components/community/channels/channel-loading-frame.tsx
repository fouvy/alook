"use client"

import { UnresolvedMainSkeleton } from "../shell/unresolved-main-skeleton"
import { useTranslations } from "@/hooks/use-locale"

export function ChannelLoadingFrame() {
  const t = useTranslations("channels")
  return (
    <div
      aria-busy="true"
      aria-label={t("surface.loadingConversation")}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <UnresolvedMainSkeleton />
      <span className="sr-only">{t("surface.loadingConversation")}</span>
    </div>
  )
}