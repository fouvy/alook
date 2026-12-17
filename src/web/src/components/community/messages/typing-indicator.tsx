"use client"

import { Badge } from "@/components/ui/badge"
import { tid } from "@/lib/community/testids"
import { cn } from "@/lib/utils"
import { getTranslator } from "@/hooks/use-locale"

export function TypingIndicator({
  names,
  className,
}: {
  names: string[]
  className?: string
}) {
  if (names.length === 0) return null
  const t = getTranslator("composer")
  const label = names.length === 1
      ? <><span className="font-medium text-foreground">{names[0]}</span> {t("typing.isTyping")}</>
      : names.length <= 3
        ? <><span className="font-medium text-foreground">{names.slice(0, -1).join(", ")} {t("typing.and")} {names[names.length - 1]}</span> {t("typing.areTyping")}</>
        : <><span className="font-medium text-foreground">{t("typing.people", { count: names.length })}</span> {t("typing.areTyping")}</>
  return (
    <Badge
      variant="ghost"
      data-testid={tid.typingIndicator}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        "pointer-events-none h-8 border-border bg-background min-w-0 max-w-full gap-2 text-muted-foreground",
        className,
      )}
    >
      <span className="flex shrink-0 gap-1">
        <span className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-[typing-dot_1.4s_ease-in-out_infinite]" />
        <span className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-[typing-dot_1.4s_ease-in-out_160ms_infinite]" />
        <span className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-[typing-dot_1.4s_ease-in-out_320ms_infinite]" />
      </span>
      <span className="min-w-0 truncate">{label}</span>
    </Badge>
  )
}
