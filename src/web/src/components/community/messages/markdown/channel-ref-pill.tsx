"use client"

import type React from "react"
import { ChannelPill } from "./inline-marks"
import { useIsShareImage } from "@/components/remote-image/share-image-context"
import { useChannelRefTarget, type ChannelRefTargetState } from "@/hooks/community/use-channel-ref-target"
import { navigateToChannelRefTarget } from "@/lib/community/messages/channel-ref"
import { useCommunityStore, useUiHandlers } from "@/stores/community"
import { tid } from "@/lib/community/testids"
import { useMessagePaneNavigation } from "../message-pane-navigation"
import { getTranslator } from "@/hooks/use-locale"

function statusLabel(t: ReturnType<typeof getTranslator>, state: Exclude<ChannelRefTargetState, "ready">): string {
  if (state === "loading") return t("markdown.loadingLink")
  if (state === "missing") return t("markdown.linkUnavailable")
  if (state === "forbidden") return t("markdown.noAccessToChannel")
  return t("markdown.couldntLoadLinkRetry")
}

export function ChannelRefPill({ children }: { children?: React.ReactNode }) {
  const ref = String(children ?? "")
  const currentServerId = useCommunityStore((s) => s.currentServerId)
  const currentChannelId = useCommunityStore((s) => s.currentChannelId)
  const ui = useUiHandlers()
  const paneNav = useMessagePaneNavigation()
  const shareMode = useIsShareImage()
  const resolution = useChannelRefTarget(ref)
  const { target, state, messageSeq } = resolution
  if (!target || state !== "ready") return (
    <ChannelPill muted showIcon={false} state={state} statusLabel={statusLabel(getTranslator("composer"), state === "ready" ? "loading" : state)}
      canonicalText={ref}
      onClick={!shareMode && state === "error" ? () => { void resolution.retry() } : undefined}>
      {ref}
    </ChannelPill>
  )
  return (
    <ChannelPill
      state="ready"
      icon={target.server ? "channel" : "group"}
      serverPrefix={target.server && target.server.id !== currentServerId ? target.server.name : undefined}
      canonicalText={ref}
      onClick={shareMode ? undefined : () => {
        const current = resolution.currentTarget()
        if (!current) return
        if (messageSeq !== undefined && paneNav && paneNav.channelId === current.channel.id) {
          paneNav.jumpToSeq(messageSeq)
          return
        }
        navigateToChannelRefTarget(current, messageSeq, ui, currentChannelId)
      }}
      seqSuffix={messageSeq}
      testId={tid.channelRefPill(target.channel.id)}
    >
      {target.channel.name}
    </ChannelPill>
  )
}
