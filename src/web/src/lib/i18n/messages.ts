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
import shellEn from "../../../messages/shell.en.json"
import shellZh from "../../../messages/shell.zh.json"
import botsExtraEn from "../../../messages/botsExtra.en.json"
import botsExtraZh from "../../../messages/botsExtra.zh.json"
import type { LocaleId } from "./locale"

export type Messages = typeof en & {
  privacy: typeof privacyEn
  machinesExtra: typeof machinesExtraEn
  channels: typeof channelsEn
  composer: typeof composerEn
  shell: typeof shellEn
  botsExtra: typeof botsExtraEn
}

export const MESSAGES: Record<LocaleId, Messages> = {
  en: { ...en, privacy: privacyEn, machinesExtra: machinesExtraEn, channels: channelsEn, composer: composerEn, shell: shellEn, botsExtra: botsExtraEn },
  zh: { ...zh, privacy: privacyZh, machinesExtra: machinesExtraZh, channels: channelsZh, composer: composerZh, shell: shellZh, botsExtra: botsExtraZh },
}

export function getMessages(locale: LocaleId): Messages {
  return MESSAGES[locale] ?? MESSAGES.en
}
