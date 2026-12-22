/**
 * Why the user's own parameter name is refused, in words. Apart from settings.ts because only the
 * settings page says it, and settings.ts runs on every page.
 */
import { translate } from "../i18n/messages.ts";
import {
  maximumCustomParameters,
  namesTooCommonToRemoveEverywhere,
  parameterNamePattern,
  type SiteSettings,
} from "./settings.ts";

/**
 * Why a name cannot be added to the user's own list, in the browser's language (English outside
 * the extension), or `undefined` when it can (UC-07: a refusal is always said, never silent).
 *
 * @param siteSettings - The current settings.
 * @param parameterName - The name as typed.
 * @param ruleData - The rule data, whose global names are already removed everywhere.
 * @returns The reason, or `undefined`.
 */
export function customNameRefusal(
  siteSettings: SiteSettings,
  parameterName: string,
  ruleData: { readonly globalParameters: readonly { readonly name: string }[] },
): string | undefined {
  const trimmedName = parameterName.trim();
  if (trimmedName === "") {
    return translate("refusalTypeAName");
  }
  if (!parameterNamePattern.test(trimmedName)) {
    return translate("refusalNotAName", trimmedName);
  }
  if (namesTooCommonToRemoveEverywhere.has(trimmedName)) {
    return translate("refusalTooCommon", trimmedName);
  }
  if (ruleData.globalParameters.some((parameter) => parameter.name === trimmedName)) {
    return translate("refusalBuiltIn", trimmedName);
  }
  if (siteSettings.customParameters.includes(trimmedName)) {
    return translate("refusalOnYourList", trimmedName);
  }
  if (siteSettings.customParameters.length >= maximumCustomParameters) {
    return translate("refusalListFull", String(maximumCustomParameters));
  }
  return undefined;
}
