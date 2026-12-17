"use client"

import { REDACTED } from "@alook/shared/redaction"
import { getTranslator } from "@/hooks/use-locale"

function parts(text: string): string[] {
  return text.split(new RegExp(`(${REDACTED.source})`, "g"))
}

export function RedactedText({ text }: { text: string }) {
  const t = getTranslator("composer")
  return (
    <>
      {parts(text).map((value, index) =>
        index % 2 ? (
          <span
            key={index}
            data-redacted=""
            role="img"
            aria-label={t("markdown.redacted")}
            className="inline-flex items-center rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground"
          >
            {value}
          </span>
        ) : (
          value
        ),
      )}
    </>
  )
}
