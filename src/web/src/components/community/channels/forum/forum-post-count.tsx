"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"
import { Loader2 } from "@/components/icons/lucide";
import { useForumPostCounts } from "@/hooks/community/use-forum-post-counts"
import { Button } from "@/components/ui/button"
import { useTranslations } from "@/hooks/use-locale"

const ForumPostCounts = createContext<{
  data: Record<string, number> | undefined
  failed: boolean
  fetching: boolean
  retry: () => unknown
} | undefined>(undefined)

export function ForumPostCountsProvider({ serverId, enabled, children }: { serverId: string; enabled: boolean; children: ReactNode }) {
  const { data, isError, isFetching, refetch } = useForumPostCounts(serverId, enabled)
  const value = useMemo(() => ({ data, failed: isError, fetching: isFetching, retry: refetch }), [data, isError, isFetching, refetch])
  return <ForumPostCounts value={value}>{children}</ForumPostCounts>
}

export function ForumPostCountsStatus() {
  const t = useTranslations("channels")
  const counts = useContext(ForumPostCounts)
  if (!counts?.failed) return null
  return <div role="alert" className="mx-2 mt-1 flex items-center gap-2 text-xs text-muted-foreground">
    <span>{t("forum.couldNotRefreshPostCounts")}</span>
    <Button type="button" variant="ghost" size="sm" aria-label={t("forum.retryPostCounts")} disabled={counts.fetching} onClick={() => { void counts.retry() }}>{t("errorFrame.retry")}</Button>
  </div>
}

export function ForumPostCount({ channelId, previewCount }: { channelId: string; previewCount?: number }) {
  const t = useTranslations("channels")
  const counts = useContext(ForumPostCounts)
  const count = previewCount ?? counts?.data?.[channelId]
  const unavailable = count === undefined && counts?.failed
  const label = unavailable ? t("forum.unarchivedUnavailable") : count === undefined ? t("forum.loadingUnarchivedCount") : t("forum.unarchivedPosts", { count: count.toLocaleString("en-US") })
  return (
    <span className={`ml-auto flex h-5 w-[9ch] shrink-0 items-center justify-end text-xs leading-5 font-normal text-muted-foreground tabular-nums${count === 0 ? " invisible" : ""}`} title={count === 0 ? undefined : label} aria-label={count === 0 ? undefined : label} aria-hidden={count === 0 || undefined}>
      {count === 0 ? null : unavailable ? t("forum.unknown") : count === undefined ? <Loader2 aria-hidden="true" className="size-3 animate-spin motion-reduce:animate-none" /> : <>{count > 999 ? "999+" : count} {t("forum.open")}</>}
    </span>
  )
}
