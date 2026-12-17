"use client"

import { useTranslations } from "@/hooks/use-locale"
import { UnresolvedMainSkeleton } from "./unresolved-main-skeleton"

export function ServerLandingPendingFrame() {
  const t = useTranslations("shell")
  return (
    <main
      aria-busy="true"
      aria-label={t("loadingServer")}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <UnresolvedMainSkeleton />
    </main>
  )
}