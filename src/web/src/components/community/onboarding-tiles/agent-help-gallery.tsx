"use client"

import { useAtom, useCreateAtom } from "@tanstack/react-store";

import { ChevronLeft, ChevronRight, X } from "@/components/icons/lucide";
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { IconButton } from "@/components/ui/icon-button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useHoverCapable } from "@/hooks/use-hover-capable"
import { MemoryTile } from "./memory-tile"
import { WorkspaceTile } from "./workspace-tile"
import { NapTile } from "./nap-tile"
import { useTranslations } from "@/hooks/use-locale"

// "How your agent works" — a help gallery of the agent mechanics that don't get
// their own empty state (Memory / Local workspace / Nap). One explainer per view,
// stepped left/right (Gus's call: not all at once). Opened from the ? in the My
// Bots header. Each slide mounts its own animated tile only while visible, so the
// GSAP timelines don't run for hidden slides.
const SLIDES = [
  {
    key: "memory",
    titleKey: "helpSlideMemoryTitle",
    bodyKey: "helpSlideMemoryBody",
    tile: MemoryTile,
  },
  {
    key: "workspace",
    titleKey: "helpSlideWorkspaceTitle",
    bodyKey: "helpSlideWorkspaceBody",
    tile: WorkspaceTile,
  },
  {
    key: "nap",
    titleKey: "helpSlideNapTitle",
    bodyKey: "helpSlideNapBody",
    tile: NapTile,
  },
] as const

export function AgentHelpGallery({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations("botsExtra")
  const [i, setI] = useAtom(useCreateAtom(0))
  const hoverCapable = useHoverCapable()
  const slide = SLIDES[i]
  const Tile = slide.tile
  const go = (dir: 1 | -1) => setI((n) => (n + dir + SLIDES.length) % SLIDES.length)
  const closeButton = (
    <Button variant="ghost" size="icon-sm" aria-label={t("helpGalleryClose")} className="-mr-1 shrink-0 text-muted-foreground hover:text-foreground" />
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-own-padding=""
        showCloseButton={false}
        className="flex w-full max-w-lg flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <DialogTitle className="text-base font-medium">{t("helpGalleryTitle")}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t("helpGallerySubtitle")}
            </DialogDescription>
          </div>
          {hoverCapable ? (
            <Tooltip>
              <DialogClose render={<TooltipTrigger render={closeButton} />}>
                <X className="size-4" />
              </DialogClose>
              <TooltipContent>{t("helpGalleryClose")}</TooltipContent>
            </Tooltip>
          ) : (
            <DialogClose render={closeButton}>
              <X className="size-4" />
            </DialogClose>
          )}
        </header>

        <div className="flex flex-col gap-3 px-5 pb-5">
          {/* the animated explainer for the current slide. No border here: the
              Workspace tile draws its own pane frame, so a wrapper border would
              double up — a soft fill gives containment without a second stroke. */}
          <div className="overflow-hidden rounded-xl bg-muted/40">
            <div className="aspect-200/130 w-full">
              {/* key remounts the tile per slide so its GSAP timeline restarts */}
              <Tile key={slide.key} />
            </div>
          </div>
          {/* fixed height so the dialog doesn't wobble as slides swap (bodies
              differ in length); sized to the tallest copy. */}
          <div className="flex h-28 flex-col gap-1 text-center">
            <h3 className="text-sm font-medium text-foreground">{t(slide.titleKey)}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{t(slide.bodyKey)}</p>
          </div>

          {/* stepper: prev · dots · next */}
          <div className="mt-1 flex items-center justify-between">
            <IconButton variant="ghost" size="icon-sm" tooltip={t("helpGalleryPrevious")} onClick={() => go(-1)} className="text-muted-foreground hover:text-foreground">
              <ChevronLeft className="size-5" />
            </IconButton>
            <div className="flex items-center gap-1.5">
              {SLIDES.map((s, n) => (
                <button
                  key={s.key}
                  type="button"
                  aria-label={t("helpGalleryGoTo", { title: t(s.titleKey) })}
                  aria-current={n === i}
                  onClick={() => setI(n)}
                  className={
                    "size-1.5 rounded-full transition-colors " +
                    (n === i ? "bg-foreground" : "bg-border hover:bg-muted-foreground")
                  }
                />
              ))}
            </div>
            <IconButton variant="ghost" size="icon-sm" tooltip={t("helpGalleryNext")} onClick={() => go(1)} className="text-muted-foreground hover:text-foreground">
              <ChevronRight className="size-5" />
            </IconButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
