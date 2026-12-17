"use client"

import { Component, type ErrorInfo, type ReactNode } from "react"
import { AlertCircle } from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import {
  discoverDocumentUpdate,
  isChunkLoadError,
  reloadForLatestDocument,
} from "@/lib/business-schema-lifecycle"
import { getTranslator } from "@/hooks/use-locale"

type CommunityChunkErrorBoundaryProps = {
  resetKey: string
  onRetry?: () => void
  onError?: (error: Error, errorInfo: ErrorInfo) => void
  compact?: boolean
  children: ReactNode
}

type CommunityChunkErrorBoundaryState = {
  hasError: boolean
  prevResetKey: string
}

export class CommunityChunkErrorBoundary extends Component<
  CommunityChunkErrorBoundaryProps,
  CommunityChunkErrorBoundaryState
> {
  static getDerivedStateFromError(): Partial<CommunityChunkErrorBoundaryState> {
    return { hasError: true }
  }

  static getDerivedStateFromProps(
    props: CommunityChunkErrorBoundaryProps,
    state: CommunityChunkErrorBoundaryState,
  ): Partial<CommunityChunkErrorBoundaryState> | null {
    if (props.resetKey !== state.prevResetKey) {
      return { hasError: false, prevResetKey: props.resetKey }
    }
    return null
  }

  constructor(props: CommunityChunkErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, prevResetKey: props.resetKey }
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.props.onError?.(error, errorInfo)
    if (isChunkLoadError(error)) {
      void discoverDocumentUpdate()
    }
  }

  private handleRetry = () => {
    this.props.onRetry?.()
    this.setState({ hasError: false })
  }

  private handleReload = () => {
    void reloadForLatestDocument()
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children
    }
    const t = getTranslator("shell")
    const Element = this.props.compact ? "div" : "main"
    return (
      <Element
        data-slot="community-chunk-load-error"
        className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-4 p-4 text-center"
      >
        <div role="alert" className="flex w-full max-w-sm flex-col items-center gap-2">
          <div
            data-slot="empty-state-icon"
            className="mb-1 grid size-12 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
          >
            <AlertCircle className="size-6" aria-hidden />
          </div>
          <p className="text-sm leading-snug font-medium">{t("chunkCouldntLoad")}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("chunkNewerVersion")}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" size={this.props.compact ? "sm" : "lg"} onClick={this.handleRetry}>
            {t("tryAgain")}
          </Button>
          <Button size={this.props.compact ? "sm" : "lg"} onClick={this.handleReload}>
            {t("reload")}
          </Button>
        </div>
      </Element>
    )
  }
}
