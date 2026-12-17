import en from "../../../messages/en.json"
import zh from "../../../messages/zh.json"
import privacyEn from "../../../messages/privacy.en.json"
import privacyZh from "../../../messages/privacy.zh.json"
import machinesExtraEn from "../../../messages/machinesExtra.en.json"
import machinesExtraZh from "../../../messages/machinesExtra.zh.json"
import channelsEn from "../../../messages/channels.en.json"
import channelsZh from "../../../messages/channels.zh.json"
import composerEn from "../../../messages/composer.en.json"
import composerZh from "../../../messages/composer.zh.json"
import type { LocaleId } from "./locale"

export type Messages = typeof en & {
  privacy: typeof privacyEn
  machinesExtra: typeof machinesExtraEn
  channels: typeof channelsEn
  composer: typeof composerEn
}

export const MESSAGES: Record<LocaleId, Messages> = {
  en: { ...en, privacy: privacyEn, machinesExtra: machinesExtraEn, channels: channelsEn, composer: composerEn },
  zh: { ...zh, privacy: privacyZh, machinesExtra: machinesExtraZh, channels: channelsZh, composer: composerZh },
}

export function getMessages(locale: LocaleId): Messages {
  return MESSAGES[locale] ?? MESSAGES.en
}
