# Audit Area

* [Audit, architecture: how declarativeNetRequest, the popup, the clipboard and Firefox behave](architecture.md) - The architecture findings of the audit, each reproduced in headless Chromium or read from MDN's compatibility data, on how redirect rules combine, where an exemption must live, what Firefox lacks, wrappers, the clipboard and the address bar.
* [Audit, compliance: privacy, data disclosure and the two stores' review rules](compliance.md) - The compliance findings of the audit, with no model provider to assess, on Firefox's required data-collection declaration and source upload, the Chrome Web Store's disclosure of locally handled browsing data and review of broad host access, and storage.sync carrying data off the machine.
* [Audit, data quality: the rule data, and the parameters that look like tracking but are not](data-quality.md) - The data-quality findings of the audit, on the parameter list Link Cleaner removes rather than a dataset, from a committed profile script and the Chromium probes of how removeParams matches and rewrites a query.
* [Audit, performance: what a cleaning redirect costs and how far the platform's limits are](performance.md) - The performance findings of the audit, reproduced in headless Chromium, on the time a removeParams redirect adds, the rule and storage limits against the plan's needs, and a start-up race in observation.
* [Audit, security: what Link Cleaner's permissions, wrappers and dependencies expose](security.md) - The security findings of the audit, each reproduced locally, on the host access cleaning needs, decoded wrapper targets, the permissions to leave out, and the npm dependencies.

# Subdirectories

* [probes](probes/index.md) - 10 files.

# Files

* [rule_data_profile.mjs](rule_data_profile.mjs)
