# Privacy Policy for Plainlink

**Last updated:** December 30, 2026

Plainlink is a local-only Chrome extension that strips tracking parameters and redirect wrappers from links before navigation loads. It has **no servers, no accounts, no analytics or telemetry, and no remote rule fetches**. Plainlink makes no network requests of its own, and no personal data is ever transmitted off your device, shared, or sold.

## What Plainlink Processes Locally

All processing happens strictly inside your browser:

- **Navigation URLs (`declarativeNetRequestWithHostAccess`, `webRequest`, `<all_urls>`):** Plainlink inspects page addresses as they load so it can strip tracking parameters (such as `utm_source` or `fbclid`) before requests leave your browser, and record locally what was removed for the current tab's popup summary. In reports sent by pages to supported analytics/ad collectors (Google Analytics, Google Ads, Meta Pixel, Microsoft Advertising, and Yandex Metrica), it trims the reported page address down to the site's origin.
- **Links and copied text on web pages (content scripts):** On `http://` and `https://` pages (excluding `.gov`, `.mil`, and supported payment-processor frames such as Stripe, Braintree, Adyen, and PayPal), Plainlink inspects links to unwrap redirect wrappers, remove click beacons, and optionally mark affiliate/paid links. When you copy text or use the **Copy clean link** action (`contextMenus`, `offscreen`, `clipboardWrite`), Plainlink cleans links in the copied text or strips appended attribution lines and writes the result solely to your local clipboard.
- **Public link scanners (`scanner-guard`):** On public link-scanning sites (such as `urlscan.io`), Plainlink inspects text you paste or drop locally so it can warn you before you accidentally submit a secret or capability link that acts like a password.

Visited URLs and copied text are never stored persistently or sent anywhere.

## What Plainlink Stores in Your Browser

Plainlink uses Chrome's local and session storage (`storage`) strictly on your device—nothing is synced to any cloud account:

- **Session storage (cleared when the tab or browser closes):**
  - Up to the last 20 cleaning events per tab (hostname and removed parameter names) to display in the popup.
  - Which tracker reports had their reported page address trimmed on the current tab.
  - Temporary per-tab fallback state if a site refuses to load without a stripped parameter.
- **Local storage (persisted locally until you change settings or uninstall):**
  - Your preferences and per-site rules (disabled sites, kept parameters, custom parameters, pause state, badge counter visibility, and paid-link markers).
  - A single numeric counter of how many links have been cleaned since installation.

If you export your settings, the file is saved only where you choose on your device; Plainlink reads a settings file only if you explicitly import it.

## Why Broad Host Access (`<all_urls>`) Is Requested

Tracking parameters and redirect wrappers appear on links across the web, and an extension cannot know in advance which domain a link points to. Plainlink requests access to websites solely to perform the local link-cleaning behavior described above, and you can disable it for any site at any time from the extension popup.

## Data Sharing, Sale, and Third Parties

Plainlink does not collect, transmit, sell, rent, or transfer user data to any developer server or third party. All rules are bundled directly inside the extension package.

## Contact

If you have questions about this privacy policy or want to report an issue:

- **Email:** [me@nickharder.dev](mailto:me@nickharder.dev)
- **GitHub Issues:** [https://github.com/NickHarder/plainlink/issues](https://github.com/NickHarder/plainlink/issues)
