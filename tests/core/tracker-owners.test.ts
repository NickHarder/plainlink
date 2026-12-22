/** Whose tracking a removed name is, as the popup says it. */
import { describe, expect, it } from "vitest";

import { trackingRuleData } from "../../src/rules/data.ts";
import { trackerOwnerOf } from "../../src/rules/tracker-owners.ts";

describe("trackerOwnerOf", () => {
  it.each([
    ["fbclid", "Facebook"],
    ["gclid", "Google"],
    ["gad_source", "Google"],
    ["hsa_cam", "HubSpot"],
    ["mc_eid", "Mailchimp"],
    ["mtm_campaign", "Matomo"],
  ])("[DR-02] says %s is %s's", (parameterName, companyName) => {
    expect(trackerOwnerOf(parameterName)).toEqual({ kind: "company", name: companyName });
  });

  it("[DR-02] calls every utm name a campaign tag, whoever reads it", () => {
    expect(trackerOwnerOf("utm_source")).toEqual({ kind: "campaign-tag" });
  });

  it("[DR-02] claims nothing about a name it does not know", () => {
    for (const parameterName of ["si", "ref_", "fbclid2", "my_own_name"]) {
      expect(trackerOwnerOf(parameterName)).toBeUndefined();
    }
  });

  it("[DR-02] agrees with the source written beside each global name", () => {
    const companiesInSources = trackingRuleData.globalParameters.flatMap(({ name, source }) => {
      const owner = trackerOwnerOf(name);
      return owner?.kind === "company" ? [{ name, source, company: owner.name }] : [];
    });
    expect(companiesInSources.length).toBeGreaterThan(50);
    /** The company as the source names it, where the popup's word is shorter or better known. */
    const nameInSource: Readonly<Record<string, string>> = {
      Facebook: "Meta",
      "Microsoft Ads": "Microsoft Advertising",
    };
    for (const { name, source, company } of companiesInSources) {
      expect(source, name).toContain(nameInSource[company] ?? company);
    }
  });
});
