"use client"

import { useAtom, useCreateAtom } from "@tanstack/react-store"
import { ChevronDown } from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import { PromptCopyPreview } from "@/components/ui/prompt-copy-preview"
import { useTranslations } from "@/hooks/use-locale"

const setupPrompt = "Read https://alook.ai/agent.md and help me configure Alook Automation. Ask what I want to automate, guide me through choosing access-code permissions and limits, then help me configure the code locally and run the right CLI commands."

export function AutomationSetupPrompt() {
  const t = useTranslations("automation")
  const [open, setOpen] = useAtom(useCreateAtom(false))
  const [copyState, setCopyState] = useAtom(useCreateAtom<"idle" | "copied" | "error">("idle"))
  return (
    <section className="space-y-3" data-testid="automation-setup-prompt">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls="automation-setup-prompt-panel"
        onClick={() => setOpen(!open)}
        className="-ml-2 h-11 w-fit justify-start gap-2 px-2 text-sm text-muted-foreground hover:text-foreground sm:h-8"
      >
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-0" : "-rotate-90"}`}
        />
        {t("setUpWithAgent")}
      </Button>
      {open ? (
        <div id="automation-setup-prompt-panel" className="space-y-2.5">
          <p className="text-xs leading-5 text-muted-foreground">
            {t("pasteIntoAgent")}
          </p>
          <PromptCopyPreview
            value={t("setupPrompt")}
            label={t("setupPromptLabel")}
            copied={copyState === "copied"}
            onCopy={async () => {
              try {
                await navigator.clipboard.writeText(setupPrompt)
                setCopyState("copied")
              } catch {
                setCopyState("error")
              }
            }}
          />
          <span
            role="status"
            className={copyState === "error" ? "block text-xs leading-5 text-muted-foreground" : "sr-only"}
          >
            {copyState === "copied" ? t("promptCopied") : copyState === "error" ? t("copyPromptFailed") : ""}
          </span>
        </div>
      ) : null}
    </section>
  )
}
