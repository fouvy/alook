"use client"

import { useAtom, useCreateAtom } from "@tanstack/react-store";

import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  bugReportErrorMessage,
  type BugReportPhase,
  type BugReportUiErrorCode,
  useBotBugReport,
} from "@/hooks/community/use-bot-bug-report"
import { tid } from "@/lib/community/testids"
import { useTranslations } from "@/hooks/use-locale"
import type { Translator } from "@/hooks/use-locale"

type BugIdentity = { id: string; name: string }

type DialogViewProps = {
  bot: BugIdentity
  open: boolean
  phase: BugReportPhase
  isSubmitting: boolean
  reportId: string | null
  errorCode: BugReportUiErrorCode | null
  onConfirm: () => void | Promise<void>
  onOpenChange: (open: boolean) => void
}

type BugReportDialogProps =
  | (Pick<DialogViewProps, "bot" | "open" | "onOpenChange"> & { phase?: never })
  | DialogViewProps

function statusTitle(phase: BugReportPhase, errorCode: BugReportUiErrorCode | null, t: Translator): string {
  if (phase === "failed" && errorCode === "rate_limited") return t("bugStatusRateLimited")
  if (phase === "collecting") return t("bugStatusCollecting")
  if (phase === "uploaded") return t("bugStatusUploaded")
  if (phase === "timeout") return t("bugStatusTimeout")
  return t("bugStatusFailed")
}

function ReportIdCopy({ reportId }: { reportId: string }) {
  const t = useTranslations("botsExtra")
  const [copyStatus, setCopyStatus] = useAtom(useCreateAtom<"idle" | "copied" | "failed">("idle"))

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reportId)
      setCopyStatus("copied")
    } catch {
      setCopyStatus("failed")
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-foreground">{t("reportId")}</span>
      <code className="font-mono text-xs text-muted-foreground">{reportId}</code>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 px-2 text-xs"
        aria-label={t("copyReportId")}
        onClick={() => void copy()}
      >
        {t("copy")}
      </Button>
      {copyStatus === "copied" && <span className="text-xs text-muted-foreground">{t("copied")}</span>}
      {copyStatus === "failed" && (
        <span className="text-xs text-muted-foreground">{t("couldntCopySelectId")}</span>
      )}
    </div>
  )
}

function BugReportDialogView(props: DialogViewProps) {
  const t = useTranslations("botsExtra")
  const status = props.phase !== "confirm" && props.phase !== "submitting"
  const submitLabel = props.phase === "failed" || props.phase === "timeout"
    ? t("tryAgain")
    : props.isSubmitting
      ? t("submitting")
      : t("confirm")
  const showSubmit = props.phase !== "collecting"
    && props.phase !== "uploaded"
    && !(props.phase === "failed" && props.errorCode === "rate_limited")

  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogContent data-testid={tid.botReportProblemDialog}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("reportProblemTitle", { bot: props.bot.name })}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 text-left">
            <span className="block">
              {t("reportProblemLogs")}
            </span>
            <span className="block">
              {t("reportProblemNoHistory")}
            </span>
            <span className="block">{t("reportProblemDeleted")}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>

        {status && (
          <div
            data-testid={tid.botReportProblemStatus}
            className="rounded-md bg-muted/60 px-3 py-2 text-sm"
          >
            <p className="font-medium text-foreground">{statusTitle(props.phase, props.errorCode, t)}</p>
            {props.phase === "failed" && (
              <p className="mt-1 text-muted-foreground">
                {bugReportErrorMessage(props.errorCode)}
              </p>
            )}
            {props.reportId && (
              <ReportIdCopy key={props.reportId} reportId={props.reportId} />
            )}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>{t("close")}</AlertDialogCancel>
          {showSubmit && (
            <Button
              data-testid={tid.botReportProblemSubmit}
              disabled={props.isSubmitting}
              onClick={() => void props.onConfirm()}
            >
              {submitLabel}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function ConnectedBugReportDialog({
  bot,
  open,
  onOpenChange,
}: Pick<DialogViewProps, "bot" | "open" | "onOpenChange">) {
  const { state, confirm } = useBotBugReport({ agentId: bot.id, open })
  return (
    <BugReportDialogView
      bot={bot}
      open={open}
      phase={state.phase}
      isSubmitting={state.phase === "submitting"}
      reportId={state.reportId}
      errorCode={state.errorCode}
      onConfirm={confirm}
      onOpenChange={onOpenChange}
    />
  )
}

export function BugReportDialog(props: BugReportDialogProps) {
  if (props.phase !== undefined) return <BugReportDialogView {...props} />
  return <ConnectedBugReportDialog {...props} />
}
