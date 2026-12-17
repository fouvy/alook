"use client"

import { useCallback } from "react"
import { Plus } from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import { useCommunityViewSource } from "@/hooks/community/use-community-view-source"
import { useStartBotChat } from "@/hooks/community/use-start-bot-chat"
import { getTranslator, useTranslations } from "@/hooks/use-locale"


export function useBotPiiChatStarter(botId: string) {
  const source = useCommunityViewSource(`pii-chat:${botId}`)
  const { start, pending } = useStartBotChat(source)
  const startPrompt = useCallback(
    (prompt?: string) => {
      const t = getTranslator("privacy")
      void start({
        botId,
        content: prompt ?? t("defaultPrompt"),
        errorMessage: t("startChatError"),
      })
    },
    [botId, start],
  )
  return { startPrompt, pending }
}

export function BotPiiChatAction({ botId }: { botId: string }) {
  const { startPrompt, pending } = useBotPiiChatStarter(botId)
  const t = useTranslations("privacy")

  return (
    <Button
      type="button"
      onClick={() => startPrompt()}
      disabled={pending}
      aria-busy={pending}
      data-testid="pii-ask-bot"
      className="max-w-full gap-2 whitespace-normal px-4"
    >
      <Plus aria-hidden="true" className="size-4" />
      {pending ? t("startingChat") : t("addFilterWithBot")}
    </Button>
  )
}
