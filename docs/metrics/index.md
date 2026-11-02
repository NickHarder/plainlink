# Metric

* [Every rule entry is proved by a corpus case](GR-02.md) - The share of entries in the bundled rule data, global names, per-host names and wrapper hosts, that at least one positive corpus case shows being removed or unwrapped.
* [Links that must not change are left byte for byte](GR-01.md) - The share of must-not-touch URLs and refused wrapper targets that the extension leaves exactly as they were, so that no cleaning ever changes where a page goes.
* [Nothing leaves the machine](GR-03.md) - The number of ways out of the machine found in a build, a network call in the bundle, a permission outside the justified set, or settings in synced storage, which must be zero.
* [Site settings hold where they are set and nowhere else](DR-03.md) - The share of site-switch and kept-parameter cases in which the user's setting is honoured on its host and its subdomains and leaks to no other host.
* [The core and the browser clean alike](DR-01.md) - The share of corpus URLs, tracked and must-not-touch, for which the URL the local server received in Chromium equals what cleanUrl returns, byte for byte.
* [The popup's proof matches what was removed](DR-02.md) - The share of popup scenarios in which the popup shows exactly what happened on the tab, the names removed, nothing claimed for a redirect that disagrees with cleanUrl, and the notice when the site is not allowed.
* [Tracked links that land clean](NS-01.md) - The share of tracked corpus URLs that, opened through the built extension in Chromium, reach the local server and the address bar as exactly the expected clean URL.
* [Wrapped and copied links reach the real, clean target](DR-04.md) - The share of wrapper and copy cases in which a wrapped link lands on its clean target and "Copy clean link" puts the clean form of the clicked link on the clipboard.
