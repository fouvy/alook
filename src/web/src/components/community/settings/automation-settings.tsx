"use client"

import type { CSSProperties } from "react"
import { useAtom, useCreateAtom } from "@tanstack/react-store"
import { AUTOMATION_PERMISSION_LIMITS, AUTOMATION_READ_PERMISSIONS, AutomationAccessCodeCreateSchema, type AutomationAccessCode, type AutomationAccessCodeCreate, type AutomationAccessCodeCreateResponse, type AutomationExpiry, type AutomationPermissionPolicy } from "@alook/shared"
import { ChevronDown, Copy, KeyRound, Pencil, Trash2 } from "@/components/icons/lucide";
import { EmptyState } from "../empty-state"
import { ConversationResolutionErrorFrame } from "../channels/conversation-resolution-error-frame"
import { Button } from "@/components/ui/button"
import { IconButton } from "@/components/ui/icon-button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { useAutomation } from "@/hooks/community/use-automation"
import { useCommunityViewSource } from "@/hooks/community/use-community-view-source"
import { getErrorMessage } from "@/lib/api/client"
import { isAbortError } from "@/lib/errors"
import { tid } from "@/lib/community/testids"
import { tagColorClassName } from "@/lib/community/channels/tag-color"
import { AutomationSetupPrompt } from "./automation-setup-prompt"
import { useTranslations, getTranslator } from "@/hooks/use-locale"

const expiryOptions = [
  ["1h", "hour1"], ["24h", "hour24"], ["7d", "day7"], ["30d", "day30"], ["forever", "neverExpires"],
] as const
const permissionOptions = [
  { permission: "bot.create", labelKey: "createBots", group: "Write" },
  { permission: "server.create", labelKey: "createServers", group: "Write" },
  { permission: "server.invite", labelKey: "inviteFriendsToServers", group: "Write" },
  { permission: "message.send", labelKey: "sendMessages", group: "Write" },
  { permission: "machine.read", labelKey: "listMachines", group: "Read" },
  { permission: "friend.read", labelKey: "listFriends", group: "Read" },
  { permission: "server.read", labelKey: "listServersAndMembers", group: "Read" },
] as const
const permissionColors: Record<"Read" | "Write", CSSProperties & { "--forum-tag-hue": number }> = {
  Read: { "--forum-tag-hue": 145 },
  Write: { "--forum-tag-hue": 30 },
}
const control = "h-11 sm:h-8"
const selectControl = "data-[size=default]:h-11 sm:data-[size=default]:h-8"

function expiryLabel(code: AutomationAccessCode) {
  const t = getTranslator("automation")
  if (!code.expiresAt) return t("neverExpires")
  const time = new Date(code.expiresAt)
  return `${time.getTime() <= Date.now() ? t("expired") : t("expires")} ${time.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`
}

type DraftPolicy = { enabled: boolean; limit: string; period: AutomationPermissionPolicy["period"] }

export function AutomationCodeForm({ code, pending, onCancel, onSave }: {
  code?: AutomationAccessCode
  pending: boolean
  onCancel: () => void
  onSave: (data: AutomationAccessCodeCreate, renew: boolean) => Promise<void>
}) {
  const t = useTranslations("automation")
  const initialPolicies = permissionOptions.map(({ permission }) => {
    const existing = code?.permissions.find((policy) => policy.permission === permission)
    return { enabled: code ? Boolean(existing) : (AUTOMATION_READ_PERMISSIONS as readonly string[]).includes(permission), limit: String(existing?.limit ?? AUTOMATION_PERMISSION_LIMITS.hour), period: existing?.period ?? "hour" }
  })
  const [advanced, setAdvanced] = useAtom(useCreateAtom(false))
  const [name, setName] = useAtom(useCreateAtom(code?.name ?? ""))
  const [expiry, setExpiry] = useAtom(useCreateAtom<AutomationExpiry | "keep">(code ? "keep" : "24h"))
  const [policies, setPolicies] = useAtom(useCreateAtom<DraftPolicy[]>(initialPolicies))
  const [error, setError] = useAtom(useCreateAtom<string | null>(null))
  const updatePolicy = (index: number, patch: Partial<DraftPolicy>) => setPolicies((current) => current.map((policy, i) => i === index ? { ...policy, ...patch } : policy))
  const dirty = !code ||
    name !== code.name ||
    expiry !== "keep" ||
    policies.some((policy, index) => {
      const initial = initialPolicies[index]
      if (policy.enabled !== initial.enabled) return true
      if (!policy.enabled) return false
      return policy.limit !== initial.limit || policy.period !== initial.period
    })
  return (
    <form className="space-y-8" onSubmit={async (event) => {
      event.preventDefault()
      if (pending || !dirty) return
      setError(null)
      const parsed = AutomationAccessCodeCreateSchema.safeParse({
        name, expiresIn: expiry === "keep" ? "24h" : expiry,
        permissions: policies.flatMap((policy, index) => policy.enabled ? [{ permission: permissionOptions[index].permission, limit: Number(policy.limit), period: policy.period }] : []),
      })
      if (!parsed.success) { if (parsed.error.issues.some((issue) => issue.path.includes("limit"))) setAdvanced(true); setError(getTranslator("automation")("validationError", { hour: AUTOMATION_PERMISSION_LIMITS.hour, day: AUTOMATION_PERMISSION_LIMITS.day.toLocaleString("en-US") })); return }
      try { await onSave(parsed.data, expiry !== "keep") } catch (cause) {
        if (!isAbortError(cause)) setError(getErrorMessage(cause, getTranslator("automation")("saveError")))
      }
    }}>
      <h2 className="text-base font-medium">{code ? t("editAccessCode") : t("createAccessCode")}</h2>
      <div className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="automation-name" className="text-sm font-medium">{t("name")}</label>
          <Input id="automation-name" data-testid={tid.automationName} className={control} value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required autoComplete="off" placeholder={t("namePlaceholder")} disabled={pending} />
        </div>
        <div className="space-y-2">
          <label id="automation-expiry-label" className="text-sm font-medium">{code ? t("expiration") : t("expiresIn")}</label>
          <Select value={expiry} onValueChange={(value) => { if (value) setExpiry(value) }} disabled={pending}>
            <SelectTrigger aria-labelledby="automation-expiry-label" data-testid={tid.automationExpiry} className={`${selectControl} w-full`}><SelectValue>{expiry === "keep" ? t("keepCurrentExpiration") : t(expiryOptions.find(([value]) => value === expiry)?.[1] ?? "neverExpires")}</SelectValue></SelectTrigger>
            <SelectContent>{code ? <SelectItem value="keep" className="min-h-11 sm:min-h-8">{t("keepCurrentExpiration")}</SelectItem> : null}{expiryOptions.map(([value, labelKey]) => <SelectItem key={value} value={value} className="min-h-11 sm:min-h-8">{t(labelKey)}</SelectItem>)}</SelectContent>
          </Select>
          {code ? <p className="text-xs leading-5 text-muted-foreground">{expiry === "keep" ? expiryLabel(code) : t("newExpirationNote")}</p> : null}
        </div>
      </div>
      <fieldset className="space-y-4" disabled={pending}>
        <legend className="mb-2 text-sm font-medium">{t("permissions")}</legend>
        <p className="text-sm text-muted-foreground">{t("permissionsDesc")}</p>
        {(["Read", "Write"] as const).map((group) => <fieldset key={group} className="space-y-2">
          <legend className="mb-2 text-xs font-medium text-muted-foreground">
            {group === "Read" ? t("viewOnly") : t("takeActions")}
          </legend>
          {permissionOptions.map(({ permission, labelKey, group: permissionGroup }, index) => {
          if (permissionGroup !== group) return null
          const policy = policies[index]
          return <div key={permission} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm sm:min-h-8">
              <Switch checked={policy.enabled} onCheckedChange={(checked) => updatePolicy(index, { enabled: checked })} disabled={pending} />
              {t(labelKey)}
            </label>
          </div>
        })}
        </fieldset>)}
      </fieldset>
      <section className="space-y-4">
        <Button type="button" variant="ghost" className={`${control} -ml-2 justify-start gap-2 px-2`} aria-expanded={advanced} aria-controls="automation-rate-limits" onClick={() => setAdvanced(!advanced)} disabled={pending}>
          <ChevronDown className={`size-4 transition-transform ${advanced ? "rotate-180" : ""}`} />{t("advanced")}
        </Button>
        {advanced ? <fieldset id="automation-rate-limits" className="space-y-4" disabled={pending}>
          <legend className="mb-2 text-sm font-medium">{t("requestLimits")}</legend>
          <p className="text-xs leading-5 text-muted-foreground">{t("requestLimitsDesc", { hour: AUTOMATION_PERMISSION_LIMITS.hour })}</p>
          {permissionOptions.map(({ permission, labelKey }, index) => {
            const policy = policies[index]
            if (!policy.enabled) return null
            return <div key={permission} className="flex items-center gap-4">
              <span className="min-w-0 flex-1 text-sm">{t(labelKey)}</span>
              <div className="flex shrink-0 items-center gap-2">
                <Input type="number" aria-label={t("requestLimitAria", { label: t(labelKey) })} className={`${control} w-24 font-mono tabular-nums`} min={1} max={AUTOMATION_PERMISSION_LIMITS[policy.period]} step={1} required value={policy.limit} onChange={(event) => updatePolicy(index, { limit: event.target.value })} />
                <Select value={policy.period} onValueChange={(value) => { if (value) updatePolicy(index, { period: value }) }} disabled={pending}>
                  <SelectTrigger className={selectControl} aria-label={t("limitPeriodAria", { label: t(labelKey) })}><SelectValue>{policy.period === "hour" ? t("perHour") : t("perDay")}</SelectValue></SelectTrigger>
                  <SelectContent><SelectItem value="hour" className="min-h-11 sm:min-h-8">{t("perHour")}</SelectItem><SelectItem value="day" className="min-h-11 sm:min-h-8">{t("perDay")}</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          })}
        </fieldset> : null}
      </section>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className={control} onClick={onCancel} disabled={pending}>{t("cancel")}</Button>
        <Button type="submit" className={control} data-testid={tid.automationSave} disabled={pending || !dirty}>{pending ? t("saving") : code ? t("saveChanges") : t("createAccessCode")}</Button>
      </div>
    </form>
  )
}

function CreatedCode({ result, onDone }: { result: AutomationAccessCodeCreateResponse; onDone: () => void }) {
  const t = useTranslations("automation")
  const [copyState, setCopyState] = useAtom(useCreateAtom<"idle" | "copied" | "error">("idle"))
  const [confirmDone, setConfirmDone] = useAtom(useCreateAtom(false))
  const source = useCommunityViewSource("automation-secret")
  return <section className="space-y-8">
    <div className="space-y-2">
      <h2 className="text-base font-medium">{t("accessCodeCreated")}</h2>
      <p className="text-sm leading-6 text-muted-foreground">{t("accessCodeCreatedDesc")}</p>
    </div>
    <div className="space-y-2">
      <label htmlFor="automation-secret" className="block wrap-break-word text-sm font-medium">{result.accessCode.name}</label>
      <Input id="automation-secret" data-testid={tid.automationSecret} className={`${control} font-mono`} readOnly value={result.secret} autoComplete="off" spellCheck={false} onFocus={(event) => event.target.select()} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" className={control} onClick={async () => {
          const assert = source.capture()
          try { assert(); await navigator.clipboard.writeText(result.secret); assert(); setCopyState("copied") } catch (cause) {
            if (!isAbortError(cause)) { try { assert(); setCopyState("error") } catch { return } }
          }
        }}><Copy className="size-4" />{copyState === "copied" ? t("copied") : t("copyCode")}</Button>
        <span role="status" className="text-xs text-muted-foreground">{copyState === "error" ? t("copyFailed") : copyState === "copied" ? t("codeCopied") : ""}</span>
      </div>
    </div>
    <div className="flex justify-end"><Button variant="outline" className={control} onClick={() => setConfirmDone(true)}>{t("done")}</Button></div>
    <ConfirmDialog open={confirmDone} onOpenChange={setConfirmDone} title={t("savedConfirmTitle")} description={t("savedConfirmDesc")} confirmLabel={t("iveSavedIt")} confirmVariant="default" onConfirm={onDone} />
  </section>
}

export function AutomationSettings({ userId }: { userId: string }) {
  const t = useTranslations("automation")
  const { list, isCurrentRead, execute, pending } = useAutomation(userId)
  const [editing, setEditing] = useAtom(useCreateAtom<AutomationAccessCode | "new" | null>(null))
  const [created, setCreated] = useAtom(useCreateAtom<AutomationAccessCodeCreateResponse | null>(null))
  const [deleting, setDeleting] = useAtom(useCreateAtom<AutomationAccessCode | null>(null))
  const [error, setError] = useAtom(useCreateAtom<string | null>(null))
  return <div className="flex w-full flex-1 flex-col space-y-8" data-testid={tid.automationPanel}>
    {created ? <CreatedCode result={created} onDone={() => setCreated(null)} /> : editing ? (
      <AutomationCodeForm key={editing === "new" ? "new" : editing.id} code={editing === "new" ? undefined : editing} pending={pending} onCancel={() => setEditing(null)} onSave={async (data, renew) => {
        if (editing === "new") await execute({ kind: "create", data }, setCreated)
        else await execute({ kind: "update", id: editing.id, data: { name: data.name, permissions: data.permissions, ...(renew ? { expiresIn: data.expiresIn } : {}) } })
        setEditing(null)
      }} />
    ) : <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h2 className="text-base font-medium text-foreground">{t("accessCodes")}</h2>
          <p className="max-w-prose text-sm text-muted-foreground">
            {t("accessCodesDesc")}
          </p>
        </div>
        <Button variant="outline" className={`${control} shrink-0`} data-testid={tid.automationCreate} onClick={() => { setError(null); setEditing("new") }}>{t("createAccessCode")}</Button>
      </div>
      {list.isError ? <ConversationResolutionErrorFrame as="div" title={t("couldNotLoadAccessCodes")} retrying={list.isFetching} onRetry={() => { void list.refetch() }} /> : null}
      {list.isPending && !list.data ? <div aria-label={t("loadingAccessCodes")} role="status" className="space-y-4">{[0, 1].map((i) => <div key={i} className="space-y-2 py-4"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-64 max-w-full" /><Skeleton className="h-4 w-48" /></div>)}</div>
        : !list.data ? null : !list.data.accessCodes.length ? <EmptyState icon={KeyRound} label={t("noAccessCodesYet")} description={t("noAccessCodesYetDesc")} />
        : <ul className="divide-y divide-border">{list.data.accessCodes.map((code) => <li key={code.id} data-testid={tid.automationCode(code.id)} className="space-y-4 py-4 first:pt-0">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2">
            <h2 className="flex min-h-11 min-w-0 items-center gap-2 text-base leading-6 font-medium sm:min-h-8"><span className="min-w-0 wrap-break-word">{code.name}</span>{code.purpose === "onboarding" ? <Badge variant="secondary">{t("onboardingBadge")}</Badge> : null}</h2>
            <div className="flex items-center gap-2">
              <IconButton variant="ghost" size="icon" className="size-11 sm:size-8" disabled={!isCurrentRead(code.id)} tooltip={t("edit")} aria-label={t("editNamed", { name: code.name })} onClick={() => { setError(null); setEditing(code) }}><Pencil className="size-4" /></IconButton>
              <IconButton variant="ghost" size="icon" className="size-11 sm:size-8" disabled={!isCurrentRead(code.id)} tooltip={t("delete")} aria-label={t("deleteNamed", { name: code.name })} onClick={() => { setError(null); setDeleting(code) }}><Trash2 className="size-4" /></IconButton>
            </div>
            <p className="col-span-2 text-xs leading-5 text-muted-foreground">{expiryLabel(code)}</p>
          </div>
          <div className="flex flex-wrap gap-2">{(["Read", "Write"] as const).flatMap((group) => permissionOptions.filter((option) => option.group === group && code.permissions.some((policy) => policy.permission === option.permission)).map(({ permission, labelKey }) => <Badge key={permission} variant="secondary" className={group === "Write" ? "automation-write-color" : tagColorClassName} style={permissionColors[group]} aria-label={`${t(group === "Read" ? "groupRead" : "groupWrite")}: ${t(labelKey)}`} title={group}>{t(labelKey)}</Badge>))}</div>
        </li>)}</ul>}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="space-y-3 pt-2">
        <Separator />
        <AutomationSetupPrompt />
      </div>
    </>}
    <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => { if (!open && !pending) setDeleting(null) }} title={t("deleteCodeTitle", { name: deleting?.name ?? "access code" })} description={t("deleteCodeDesc")} confirmLabel={t("deleteCode")} loadingLabel={t("deleting")} loading={pending} onConfirm={async () => {
      if (!deleting || pending) return
      setError(null)
      try { await execute({ kind: "delete", id: deleting.id }); setDeleting(null) } catch (cause) {
        if (!isAbortError(cause)) { setDeleting(null); setError(getErrorMessage(cause, getTranslator("automation")("deleteError"))) }
      }
    }} />
  </div>
}
