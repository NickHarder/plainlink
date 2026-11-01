/**
 * The background service worker. On install and on each browser start it replaces the dynamic
 * ruleset with the rules built from the bundled rule data, so cleaning needs no network and no
 * page code (ARCHITECTURE.md, AD-01).
 */
import { buildGlobalRedirectRule } from "./core/dnr-rules.ts";
import { globalTrackingParameterNames } from "./rules/data.ts";

/** Replace every dynamic rule with the ones the bundled data describes. */
async function writeDynamicRules(): Promise<void> {
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingRuleIds = existingRules.map((existingRule) => existingRule.id);
  const globalRule = buildGlobalRedirectRule(globalTrackingParameterNames);
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingRuleIds,
    addRules: [globalRule],
  });
}

chrome.runtime.onInstalled.addListener(() => {
  void writeDynamicRules();
});

chrome.runtime.onStartup.addListener(() => {
  void writeDynamicRules();
});
