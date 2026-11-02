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

  it("[DR-03] says what an import would set, naming every site and parameter", () => {
    expect(summaryOfSettings(someSettings)).toBe(
      "turned off on breaks.example; si kept on www.youtube.com; newtracker removed everywhere",
    );
    expect(summaryOfSettings(defaultSiteSettings)).toBe(
      "no site turned off; no parameter kept; no parameter of your own",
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

  // UC-11 and P-06: an import never silently drops or alters a setting, so a file holding any
  // entry the settings would not keep is refused whole (this replaced a test that accepted the
  // valid part, on the review of 2026-11-02).
  it.each([
    ["an invalid host", { disabledHosts: ["ok.example", "not a host"] }],
    ["a refused name of your own", { disabledHosts: [], customParameters: ["id", "fine"] }],
    ["an invalid kept name", { disabledHosts: [], keptParameters: { "ok.example": ["a b"] } }],
    [
      "more names than the cap",
      {
        disabledHosts: [],
        customParameters: Array.from({ length: 201 }, (_, index) => `tracker${index}`),
      },
    ],
  ])("[GR-01] refuses a file with %s, changing nothing", (_label, storedSettings) => {
    const editedFile = JSON.stringify({
      format: "link-cleaner-settings",
      version: 1,
      settings: storedSettings,
    });
    expect(parseSettingsFile(editedFile).isValid).toBe(false);
  });
});
