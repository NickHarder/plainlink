---
type: Audit Area
title: "Audit, compliance: privacy, data disclosure and the two stores' review rules"
description: The compliance findings of the audit, with no model provider to assess, on Firefox's required data-collection declaration and source upload, the Chrome Web Store's disclosure of locally handled browsing data and review of broad host access, and storage.sync carrying data off the machine.
tags: [audit, compliance, privacy]
status: stable
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T20:25:00Z }
sources:
  - id: amo-consent
    resource: https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
    title: Firefox Extension Workshop, built-in consent for data collection and transmission
  - id: amo-source
    resource: https://extensionworkshop.com/documentation/publish/source-code-submission/
    title: Firefox Extension Workshop, source code submission
  - id: amo-policies
    resource: https://extensionworkshop.com/documentation/publish/add-on-policies/
    title: Firefox Add-on Policies
  - id: cws-faq
    resource: https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
    title: Chrome Web Store, User Data FAQ
  - id: cws-policies
    resource: https://developer.chrome.com/docs/webstore/program-policies/policies
    title: Chrome Web Store, Program Policies
  - id: cws-readability
    resource: https://developer.chrome.com/docs/webstore/program-policies/code-readability
    title: Chrome Web Store, Code Readability Requirements
  - id: cws-review
    resource: https://developer.chrome.com/docs/webstore/review-process
    title: Chrome Web Store, the review process
  - id: chrome-storage
    resource: https://developer.chrome.com/docs/extensions/reference/api/storage
    title: Chrome's storage API reference
  - id: mdn-sync
    resource: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/storage/sync
    title: MDN, storage.sync
  - id: bcd
    resource: https://github.com/mdn/browser-compat-data/tree/main/webextensions
    title: MDN browser-compat-data, webextensions, read 2026-11-01
  - id: plan
    resource: /PLAN.md
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:13Z }
approved_sha256: 9694726bb917e8528be58884ba11594b4bbe5a2042712315992440f4806c1e68
---

# Compliance

Link Cleaner calls no model provider and has no backend, so there is no audit log to keep, no
retention to set and nothing sent to a provider: that part of the area does not apply. What
applies is privacy (the brief's "nothing leaves my machine") and the two stores' rules on data
disclosure and code review. No store can be submitted to from here; each finding is reproduced by
fetching the policy page and reading the sentence quoted, on 2026-11-01. To read one as text:

```bash
curl -sS <page> | python3 -I -c "import sys,re,html;t=sys.stdin.read();t=re.sub(r'<script.*?</script>|<style.*?</style>','',t,flags=re.S);print(re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',t))))" | grep -oE '.{0,200}<phrase>.{0,300}'
```

## Probes asked

- Confirm what Firefox requires a new extension to declare about data, and the manifest key.
- Confirm whether a bundled build needs its source uploaded to Firefox Add-ons.
- Confirm whether the Chrome Web Store counts URLs handled only on the device as user data to disclose.
- Confirm what the Chrome Web Store says of broad host access, minification and obfuscation.
- Confirm where `storage.sync` puts its data.

## Findings

### [CMP-01] Firefox requires every new extension to declare its data collection, `none` included
- **Severity:** high
- **Location:** `browser_specific_settings.gecko.data_collection_permissions` of the Firefox manifest (Phase 6)
- **Reproduction:** the consent page, phrase `From November 3, 2025`: "all new extensions must
  adopt the Firefox built-in data collection consent system. Extensions must state if and what data
  they collect or transmit." Its example of an extension that collects nothing:
  `"data_collection_permissions": { "required": ["none"] }`[^amo-consent]. MDN's compatibility
  data: `browser_specific_settings.gecko.data_collection_permissions`, Firefox 140[^bcd].
- **Impact on the project:** a Firefox build without the key fails the Firefox Add-ons submission.
- **Mitigation:** the Firefox manifest carries `gecko.id` and `data_collection_permissions:
  { required: ["none"] }`; the manifest test of Phase 6 asserts both, and `strict_min_version`
  says 140.

### [CMP-02] Firefox Add-ons wants the source and build steps of a bundled build
- **Severity:** high
- **Location:** Phase 7 of `docs/PLAN.md` (the zip step); the esbuild build of Phase 1
- **Reproduction:** the source-code page, phrase `You must upload`: "You must upload your
  extension's source code when its code was created using: code minifiers ... tools that generate
  a single file from other files, such as browserify or webpack ... any other custom tool that
  takes files, applies pre-processing"; reviewers check "that it's the same code"[^amo-source].
  The policies, phrase `obfuscated`: "Minification of code with the intent to reduce file size is
  permitted"[^amo-policies]. The Chrome Web Store, phrase `obfuscate`: "Developers must not
  obfuscate code ... Minification is allowed"[^cws-readability].
- **Impact on the project:** esbuild's bundle is such a file, so each Firefox submission needs a
  source archive and a build a reviewer can repeat to the same bytes; without it, rejection.
- **Mitigation:** Phase 7's zip step also writes a source archive with the lock file and one
  build command; the build is deterministic (no timestamps), and the Firefox bundle is left
  unminified, so a reviewer can read it.

### [CMP-03] The Chrome Web Store counts URLs handled only on the device as user data to disclose
- **Severity:** medium
- **Location:** the store's privacy practices form and the privacy policy of Phase 7
- **Reproduction:** the User Data FAQ, phrase `only processed or stored locally`: "Does an extension
  need to disclose user data handling if the data is only processed or stored locally on a user's
  device? Yes." It names "web browsing activity ... including the domains or URLs the browser
  interacts with" as user data[^cws-faq].
- **Impact on the project:** Link Cleaner reads every URL it cleans and keeps the per-tab list and
  the exempted sites. "No data collected", as the plan words the privacy policy[^plan], is not the
  disclosure the store asks for.
- **Mitigation:** the policy and the form say that web browsing activity is handled, on the device
  only, for the cleaning and the popup's list, and that none of it is transmitted or kept past the
  tab. The owner approves the wording (Phase 7).

### [CMP-04] Broad host access lengthens Chrome Web Store review and must be justified as the narrowest set
- **Severity:** medium
- **Location:** `host_permissions: ["<all_urls>"]` ([SEC-02](security.md))
- **Reproduction:** the review page, phrase `broad host`: "Reviews may take longer for extensions
  that request broad host permissions"[^cws-review]. The policies, phrase `narrowest`: request "the
  narrowest permissions necessary ... Don't attempt to 'future proof'"[^cws-policies].
  `p03-rules-perms.mjs` case c5 shows a narrower host list leaves other sites uncleaned.
- **Impact on the project:** a slower first review; a rejection if a permission is not justified
  or not used.
- **Mitigation:** Phase 7's justification for each permission cites its probe; nothing is asked
  for ahead of the slice that uses it, which the permission-list test enforces.

### [CMP-05] `storage.sync` carries the exempted sites to the browser vendor's account sync
- **Severity:** medium
- **Location:** Phase 5 of `docs/PLAN.md` ("stored in `chrome.storage.sync`")
- **Reproduction:** Chrome's storage reference, phrase `If the user enables syncing`: "the data
  syncs with every Chrome browser that the user is logged into. If disabled, it behaves like
  storage.local"[^chrome-storage]. MDN: items "are synced by the browser ... when using a Mozilla
  account ... or a Google account", and Firefox's sync relies on the add-on id[^mdn-sync].
  `p01-constants.mjs` reads `storage.sync` quotas from Chromium; the sync itself cannot be shown
  offline.
- **Impact on the project:** the list of sites where a user keeps a parameter is browsing
  information, and with sync on it leaves the machine through Google or Mozilla. The extension
  makes no request of its own, so the plan's invariant holds as written; the brief's "nothing
  leaves my machine" does not, for a user who syncs.
- **Mitigation:** an owner's decision, for the architecture gate: `storage.local` (the brief's
  words kept), or `storage.sync` with the privacy policy saying the browser syncs it. Either way
  the store disclosure of [CMP-03](compliance.md) names it.

### [CMP-06] Firefox's add-on policies change on 1 December 2026
- **Severity:** info
- **Location:** the policies page[^amo-policies]
- **Reproduction:** the policies page, phrase `Preview (Dec 1, 2026)`: it links "Preview Policies
  for Listed and Self-distributed Add-ons" alongside the current ones.
- **Impact on the project:** the findings above are read against the current policies; a
  submission after that date is held to the new ones, which this audit has not read.
- **Mitigation:** Phase 7 reads the policies in force on the day of submission before it submits.

[^amo-consent]: Firefox Extension Workshop, built-in data consent, read 2026-11-01.
[^amo-source]: Firefox Extension Workshop, source code submission, read 2026-11-01.
[^amo-policies]: Firefox Add-on Policies, read 2026-11-01.
[^cws-faq]: Chrome Web Store, User Data FAQ, read 2026-11-01.
[^cws-policies]: Chrome Web Store, Program Policies, read 2026-11-01.
[^cws-readability]: Chrome Web Store, Code Readability Requirements, read 2026-11-01.
[^cws-review]: Chrome Web Store, the review process, read 2026-11-01.
[^chrome-storage]: Chrome's storage API reference, read 2026-11-01.
[^mdn-sync]: MDN, `storage.sync`, read 2026-11-01.
[^bcd]: MDN browser-compat-data, webextensions, read 2026-11-01.
[^plan]: [PLAN.md](../PLAN.md), Phases 5 and 7.
