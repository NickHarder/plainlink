/**
 * The named errors Link Cleaner throws, so a stack trace says which kind of failure it is. Each
 * message says what to do next.
 */

/** A page of the extension is missing an element its script needs: the build is broken. */
export class ExtensionPageError extends Error {
  override readonly name = "ExtensionPageError";
}

/** The browser refused to put the clean link on the clipboard. */
export class ClipboardRefusedError extends Error {
  override readonly name = "ClipboardRefusedError";
}

/** The build cannot go on: its inputs are wrong or the rule data is too large. */
export class BuildConfigurationError extends Error {
  override readonly name = "BuildConfigurationError";
}

/** A measurement was asked for in a way its computation does not allow. */
export class MeasurementSetupError extends Error {
  override readonly name = "MeasurementSetupError";
}

/** A browser test could not set up what it needs: the extension or the page is not as expected. */
export class TestSetupError extends Error {
  override readonly name = "TestSetupError";
}
