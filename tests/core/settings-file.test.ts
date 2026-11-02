/** UC-11: settings leave as a file the user saves, and come back only as valid settings. */
import { describe, expect, it } from "vitest";
import {
  defaultSiteSettings,
  withCustomParameterAdded,
  withParameterKept,
  withSiteOff,
} from "../../src/core/settings.ts";
import {
  parseSettingsFile,
  serializeSettingsFile,
  summaryOfSettings,
} from "../../src/core/settings-file.ts";

const someSettings = withCustomParameterAdded(
  withParameterKept(withSiteOff(defaultSiteSettings, "breaks.example"), "www.youtube.com", "si"),
  "newtracker",
);

describe("the settings file", () => {
  it("[DR-03] round-trips the settings", () => {
    expect(parseSettingsFile(serializeSettingsFile(someSettings))).toEqual({
      isValid: true,
      settings: someSettings,
    });
  });

  it("[DR-03] says what an import would set", () => {
    expect(summaryOfSettings(someSettings)).toBe(
      "1 site turned off, 1 site with kept parameters, 1 parameter of your own",
    );
    expect(summaryOfSettings(defaultSiteSettings)).toBe(
      "0 sites turned off, 0 sites with kept parameters, 0 parameters of your own",
    );
  });

  it.each([
    ["not JSON", "{nope"],
    [
      "another kind of file",
      JSON.stringify({ format: "something-else", version: 1, settings: {} }),
    ],
    [
      "a newer version",
      JSON.stringify({ format: "link-cleaner-settings", version: 99, settings: {} }),
    ],
    [
      "settings that are not settings",
      JSON.stringify({ format: "link-cleaner-settings", version: 1, settings: 7 }),
    ],
  ])("[GR-01] refuses %s, changing nothing", (_label, fileText) => {
    expect(parseSettingsFile(fileText).isValid).toBe(false);
  });

  it("[GR-01] keeps only what is valid from a hand-edited file", () => {
    const editedFile = JSON.stringify({
      format: "link-cleaner-settings",
      version: 1,
      settings: { disabledHosts: ["ok.example", "not a host"], customParameters: ["id", "fine"] },
    });
    expect(parseSettingsFile(editedFile)).toEqual({
      isValid: true,
      settings: { disabledHosts: ["ok.example"], keptParameters: {}, customParameters: ["fine"] },
    });
  });
});
