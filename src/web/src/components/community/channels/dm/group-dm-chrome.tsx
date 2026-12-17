"use client"

import { MAX_GROUP_DM_MEMBERS, USE_SERVER_DEFAULT, type NotifLevel } from "@alook/shared"
import { Badge } from "@/components/ui/badge"
import { ChannelHeader } from "@/components/community/channels/channel-header"
import { GroupDmAvatar } from "@/components/community/group-dm-avatar"
import { CommunityPanel } from "@/components/community/shell/community-panel"
import type { OpenProfile } from "@/components/community/social/profile-types"
import { tid } from "@/lib/community/testids"
import type { GroupDmViewController } from "./use-group-dm-view"
import { useTranslations } from "@/hooks/use-locale"

export function GroupDmHeader({
  group,
  notifLevel,
  onSetNotifLevel,
  onBack,
}: {
  group: GroupDmViewController
  notifLevel: NotifLevel
  onSetNotifLevel: (level: NotifLevel) => void
  onBack: () => void
}) {
  const t = useTranslations("channels")
  return (
    <ChannelHeader
      channel={group.displayName}
      kind="text"
      leadingIcon={<GroupDmAvatar members={group.memberPreviews} size={24} />}
      badge={(
        <Badge
          variant="secondary"
          data-testid={tid.groupDmHeaderCount}
          className="tabular-nums text-muted-foreground"
        >
          {group.memberCount} / {MAX_GROUP_DM_MEMBERS}
        </Badge>
      )}
      rightPanel={group.rightPanel}
      onToggle={group.toggleRightPanel}
      tools={{ threads: true, pinned: false, members: true }}
      mobileBack={onBack}
      noServerDefaultNotif
      notifLevel={notifLevel}
      onSetNotifLevel={(level) => {
        if (level === USE_SERVER_DEFAULT) return
        onSetNotifLevel(level)
      }}
      allowFreeformRename
      renameValue={group.rawName ?? ""}
      renameTitle={t("dm.renameGroup")}
      onRename={group.onRename}
      onLeave={group.onLeave}
      leaveDescription={group.isCreator
        ? t("dm.ownerLeaveDescription")
        : t("dm.memberLeaveDescription")}
      leaveDisabledReason={group.isLastHumanCreator
        ? t("dm.lastHumanLeaveReason")
        : undefined}
      onDissolve={group.onDissolve}
    />
  )
}

export function GroupDmHero({ group }: { group: GroupDmViewController }) {
  const t = useTranslations("channels")
  return (
    <div className="mb-4 flex flex-col items-start gap-2.5">
      <GroupDmAvatar members={group.memberPreviews} size={56} />
      <div>
        <h2 className="font-heading text-2xl font-medium tracking-tight text-foreground">{group.displayName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("dm.groupHeroSubtitle", { count: group.memberCount, max: MAX_GROUP_DM_MEMBERS })}
        </p>
      </div>
    </div>
  )
}

export function GroupDmSidePanel({
  dmId,
  viewerUserId,
  historyAllowed,
  group,
  onOpenThread,
  onOpenProfile,
}: {
  dmId: string
  viewerUserId: string
  historyAllowed: boolean
  group: GroupDmViewController
  onOpenThread: (threadId: string) => void
  onOpenProfile: OpenProfile
}) {
  return (
    <CommunityPanel
      open={group.rightPanel !== null}
      onOpenChange={(open) => { if (!open) group.setRightPanel(null) }}
      kind={group.rightPanel}
      members={group.panelMembers}
      memberScopeId={`group-dm:${dmId}`}
      membersLoading={group.membersLoading}
      membersKnown={group.membersKnown}
      membersFailed={group.membersFailed}
      onRetryMembers={group.refetchMembers}
      onSearchMembers={group.setMemberSearchQuery}
      onAddMember={historyAllowed && !group.isFull ? () => group.setInviteOpen(true) : undefined}
      manageContext={{
        viewerUserId,
        viewerIsCreator: group.isCreator,
        unitLabel: group.displayName,
        unitKind: "channel",
        onLeave: group.leaveGroup,
        onRemove: group.onRemoveMember,
      }}
      pinned={[]}
      threads={group.threads}
      threadsLoading={group.threadsLoading}
      threadsKnown={group.threadsKnown}
      threadsError={group.threadsError}
      onRetryThreads={group.retryThreads}
      onOpenThread={onOpenThread}
      onOpenProfile={onOpenProfile}
    />
  )
}
