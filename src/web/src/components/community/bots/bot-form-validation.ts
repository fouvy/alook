import { BOT_MODEL_NAME_MAX_LENGTH, requiresExplicitModel } from "@alook/shared"
import { getTranslator } from "@/hooks/use-locale"

export interface BotCreateRequiredFields {
  name: string
  machineId: string
  runtime: string
  model: string | null
}

export interface BotCreateFieldErrors {
  name?: string
  machineId?: string
  runtime?: string
  model?: string
}

export function validateBotCreateFields({
  name,
  machineId,
  runtime,
  model,
}: BotCreateRequiredFields): BotCreateFieldErrors {
  const t = getTranslator("botsExtra")
  const errors: BotCreateFieldErrors = {}

  if (!name.trim()) {
    errors.name = t("nameRequired")
  }
  if (!machineId) {
    errors.machineId = t("fieldErrorPickMachine")
  }
  if (!runtime) {
    errors.runtime = t("fieldErrorPickAiAgent")
  }
  errors.model = validateBotModel(model, runtime)

  return errors
}

export function hasBotCreateFieldErrors(errors: BotCreateFieldErrors): boolean {
  return Boolean(errors.name || errors.machineId || errors.runtime || errors.model)
}

export function validateBotModel(model: string | null, runtime?: string): string | undefined {
  const t = getTranslator("botsExtra")
  if (requiresExplicitModel(runtime) && !model?.trim()) return t("fieldErrorChooseModel")
  if (model === null) return undefined
  if (model.trim().length === 0) return t("fieldErrorEnterModelName")
  if (model.length > BOT_MODEL_NAME_MAX_LENGTH) return t("fieldErrorModelTooLong", { max: BOT_MODEL_NAME_MAX_LENGTH })
  return undefined
}
