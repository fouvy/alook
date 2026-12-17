"use client"

import { handleMessageExternalLinkClick } from "@/components/community/messages/markdown/message-external-link"
import { useTranslations } from "@/hooks/use-locale"

export function SignInTermsNotice() {
  const t = useTranslations("auth")
  const linkClass =
    "rounded-xs underline underline-offset-3 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

  return (
    <p
      className="border-t border-border/60 pt-2 text-left text-xs leading-relaxed text-muted-foreground sm:pt-4 [@media(min-height:740px)]:pt-4"
      data-testid="sign-in-terms"
    >
      {t("termsPrefix")}{" "}
      <a
        href="/terms"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
        onClick={(event) => {
          void handleMessageExternalLinkClick(event, event.currentTarget.href)
        }}
      >
        {t("termsLink")}
      </a>{" "}
      {t("termsAnd")}{" "}
      <a
        href="/privacy"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
        onClick={(event) => {
          void handleMessageExternalLinkClick(event, event.currentTarget.href)
        }}
      >
        {t("privacyLink")}
      </a>{"."}
    </p>
  )
}
