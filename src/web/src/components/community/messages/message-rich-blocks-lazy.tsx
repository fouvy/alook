"use client"

import { Button } from "@/components/ui/button"
import { createPreloadableLazy } from "@/lib/preloadable-lazy"
import { getTranslator } from "@/hooks/use-locale"

const loadMessageRichBlocksBundle = () => import("./message-rich-blocks-bundle")

function renderRichBlockLoadError(label: string, retry: () => void) {
  const t = getTranslator("composer")
  return (
    <div
      role="alert"
      data-slot="community-chunk-load-error"
      className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
    >
      <span>{t("richBlocks.couldntLoad", { label })}</span>
      <Button type="button" variant="outline" size="sm" onClick={retry}>
        {t("common.tryAgain")}
      </Button>
    </div>
  )
}

const workTurnBlocksLazy = createPreloadableLazy(
  () => loadMessageRichBlocksBundle().then((m) => m.WorkTurnBlocks),
  undefined,
  { errorFallback: (retry) => renderRichBlockLoadError(getTranslator("composer")("richBlocks.workTurn"), retry) },
)

const botTriggerRequestCardLazy = createPreloadableLazy(
  () => loadMessageRichBlocksBundle().then((m) => m.BotTriggerRequestCard),
  undefined,
  { errorFallback: (retry) => renderRichBlockLoadError(getTranslator("composer")("richBlocks.triggerRequest"), retry) },
)

export const LazyWorkTurnBlocks = workTurnBlocksLazy.Component
export const LazyBotTriggerRequestCard = botTriggerRequestCardLazy.Component

export function preloadMessageRichBlocks(): Promise<void> {
  return Promise.all([
    workTurnBlocksLazy.preload(),
    botTriggerRequestCardLazy.preload(),
  ]).then(() => undefined, () => undefined)
}
