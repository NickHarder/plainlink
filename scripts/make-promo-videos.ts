/**
 * Makes Plainlink's two promo videos into `store/`, in the family's look (cream paper, dark ink,
 * Inter, Plainlink's green and mint) and in the brand guide's five beats, captions only:
 *
 * - `promo-trailer.mp4`: 40 seconds, 1920x1080, with music (`scripts/promo-music.ts`), for the
 *   listing's YouTube video: the name; a newsletter link that opens with its trackers; the same
 *   link with Plainlink, its trackers falling away; "Copy clean link" from the right-click menu;
 *   the popup listing what it removed, and the site turned off; the end card.
 * - `promo-video.mp4`: 19 seconds, 1280x720, silent, for social posts: the same scenes but the
 *   right-click one, quicker.
 *
 * Every picture of the extension is the real extension, built from this repository, in
 * Playwright's Chromium (`scripts/promo-shots.ts`), on an invented news story; the address each
 * browser ends on is read from the browser. The address bar, the newsletter, the menu and the
 * chat around them are drawn. Run after `npm run build`:
 *
 *     node scripts/make-promo-videos.ts [--stills <directory>]
 *
 * --stills saves a still of every scene of both cuts and encodes nothing, to check the framing.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { cleanForSite } from "../src/core/clean-url.ts";
import { trackingRuleData } from "../src/rules/data.ts";
import { beatSeconds, promoMusicWav } from "./promo-music.ts";
import { promoSharedUrl, takePromoShots } from "./promo-shots.ts";
import {
  type Filming,
  film,
  pointerPath,
  pointerPresses,
  pointerSvg,
  poppedIn,
  type StageAnimation,
  sceneShown,
  shownBetween,
  slammedIn,
  stills,
} from "./promo-stage.ts";
import { familyFontFaceCss } from "./store-frames.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const storeDirectory = path.join(repositoryRoot, "store");
const stillsArgument = process.argv.indexOf("--stills");
const stillsDirectory = stillsArgument >= 0 ? process.argv[stillsArgument + 1] : undefined;

/** The family's paper and ink, and Plainlink's green (`src/icons/icon.svg`). */
const paperColor = "#f5f1e8";
const inkColor = "#1f2430";
const mutedColor = "#6b6f7b";
const accentColor = "#0b6e4f";
/** The trackers' colour before they are removed: a warning red, as on the marquee tile. */
const trackerColor = "#c5221f";

/** The family's closing line, and Plainlink's summary sentence (the brand guide). */
const closingLine = "Nothing leaves your browser.";
const summarySentence = "Removes tracking from every link.";

/** The scenes, in order. */
const sceneNames = ["open", "problem", "fix", "share", "control", "close"] as const;
type SceneName = (typeof sceneNames)[number];

/** A cut of the video: when each scene starts and ends, its size, its file and its music. */
interface Cut {
  readonly fileName: string;
  readonly totalSeconds: number;
  readonly scale: number;
  readonly withMusic: boolean;
  /** Each scene's start and end, in seconds; a scene a cut leaves out is absent. */
  readonly sceneSeconds: Partial<Record<SceneName, readonly [number, number]>>;
}

/** The trailer follows the brand guide's outline, a scene on each bar line of the music. */
const trailerCut: Cut = {
  fileName: "promo-trailer.mp4",
  totalSeconds: 40,
  scale: 1.5,
  withMusic: true,
  sceneSeconds: {
    open: [0, 3],
    problem: [3, 10],
    fix: [10, 18],
    share: [18, 26],
    control: [26, 34],
    close: [34, 40],
  },
};

/** The short video: the same story, quicker, without the right-click scene. */
const shortCut: Cut = {
  fileName: "promo-video.mp4",
  totalSeconds: 19,
  scale: 1,
  withMusic: false,
  sceneSeconds: {
    open: [0, 2],
    problem: [2, 6.5],
    fix: [6.5, 11],
    control: [11, 15.5],
    close: [15.5, 19],
  },
};

const shots = await takePromoShots();
const sharedLinkCleaned = cleanForSite(promoSharedUrl, trackingRuleData).url;

/** A tracked address split into its kept part and its parameters, each marked tracker or not. */
interface AddressParts {
  readonly base: string;
  readonly parameters: readonly { readonly text: string; readonly isTracker: boolean }[];
}

/** Splits the tracked address by what the cleaned one kept, so the trackers can be shown apart. */
function addressPartsOf(trackedAddress: string, cleanedAddress: string): AddressParts {
  const trackedUrl = new URL(trackedAddress);
  const keptNames = new Set(new URL(cleanedAddress).searchParams.keys());
  const parameterPairs = [...trackedUrl.searchParams.entries()];
  return {
    base: `${trackedUrl.origin}${trackedUrl.pathname}?`,
    parameters: parameterPairs.map(([name, value], pairIndex) => ({
      text: `${name}=${value}${pairIndex < parameterPairs.length - 1 ? "&" : ""}`,
      isTracker: !keptNames.has(name),
    })),
  };
}

const storyAddressParts = addressPartsOf(shots.addressWithoutPlainlink, shots.addressWithPlainlink);
const trackerCount = storyAddressParts.parameters.filter((part) => part.isTracker).length;
if (trackerCount === 0 || shots.addressWithPlainlink === shots.addressWithoutPlainlink) {
  throw new Error("make-promo-videos: Plainlink did not clean the story's link; is dist/ built?");
}
const sharedAddressParts = addressPartsOf(promoSharedUrl, sharedLinkCleaned);

/** Escapes text for HTML. */
function escaped(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** A PNG or SVG as a data address. */
function dataAddressOf(bytes: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${bytes.toString("base64")}`;
}

const iconAddress = dataAddressOf(
  readFileSync(path.join(repositoryRoot, "src/icons/icon.svg")),
  "image/svg+xml",
);

/** The tracked address as spans: the trackers marked, each with an id for its own animation. */
function trackedAddressMarkup(parts: AddressParts, idPrefix: string): string {
  const parameterMarkup = parts.parameters
    .map((part, partIndex) =>
      part.isTracker
        ? `<span class="tracker" id="${idPrefix}-tracker-${partIndex}">${escaped(part.text)}</span>`
        : `<span>${escaped(part.text)}</span>`,
    )
    .join("");
  return `${escaped(parts.base)}${parameterMarkup}`;
}

/** The browser window around the story: its address field, drawn, and the real page below. */
function browserWindow(idPrefix: string, withCleanAddress: boolean): string {
  const cleanLayer = withCleanAddress
    ? `<div class="address-text clean" id="${idPrefix}-clean">${escaped(shots.addressWithPlainlink)}</div>`
    : "";
  return `<div class="window browser" id="${idPrefix}-window">
    <div class="toolbar"><span class="dots"><i></i><i></i><i></i></span>
      <div class="address" id="${idPrefix}-address">
        <div class="address-text" id="${idPrefix}-tracked">${trackedAddressMarkup(storyAddressParts, idPrefix)}</div>
        ${cleanLayer}
      </div></div>
    <img class="page" src="${dataAddressOf(shots.storyPage, "image/png")}" alt="">
  </div>`;
}

/** The popup's picture height, in CSS pixels, and the scale it is shown at. */
const popupScale = Math.min(600 / shots.popupSize.height, 1.15);
const popupPlace = {
  left: 1280 - 150 - shots.popupSize.width * popupScale,
  top: 380 - (shots.popupSize.height * popupScale) / 2,
};
const siteSwitchOnStage = {
  x: popupPlace.left + shots.siteSwitchCentre.x * popupScale,
  y: popupPlace.top + shots.siteSwitchCentre.y * popupScale,
};

/** Where the newsletter's button and the menu's last item are, on the stage. */
const newsletterButtonPoint = { x: 500, y: 382 };
const sharedLinkPoint = { x: 300, y: 362 };
const menuPlace = { left: sharedLinkPoint.x + 8, top: sharedLinkPoint.y + 10 };
const cleanLinkMenuItemPoint = { x: menuPlace.left + 120, y: menuPlace.top + 178 };

const stageHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
  ${familyFontFaceCss(repositoryRoot)}
  * { box-sizing: border-box; }
  body { margin: 0; width: 1280px; height: 720px; overflow: hidden; background: ${paperColor};
    color: ${inkColor}; font-family: "Family Inter", sans-serif; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; background: ${paperColor}; }
  .at { position: absolute; }
  .centered { left: 0; right: 0; text-align: center; }
  .caption { font-size: 52px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.1; }
  .sub { font-size: 27px; font-weight: 500; color: ${mutedColor}; line-height: 1.35; }
  .pop { opacity: 0; }
  .window { border-radius: 14px; overflow: hidden; background: #fff;
    box-shadow: 0 24px 60px rgba(40, 36, 28, .22); }
  .browser { position: absolute; left: 150px; top: 150px; width: 980px; height: 530px; }
  .toolbar { display: flex; align-items: center; gap: 18px; padding: 14px 18px; background: #eef0f2;
    border-bottom: 1px solid #dadce0; }
  .dots { display: flex; gap: 7px; } .dots i { width: 12px; height: 12px; border-radius: 50%; background: #c9ccd1; }
  .address { position: relative; flex: 1; min-height: 72px; border-radius: 12px; background: #fff;
    padding: 10px 18px; box-shadow: inset 0 0 0 1px #dadce0; }
  .address-text { font: 400 19px/26px ui-monospace, "SF Mono", Menlo, "DejaVu Sans Mono", monospace;
    color: #3c4043; word-break: break-all; }
  .address-text.clean { position: absolute; inset: 10px 18px; opacity: 0; color: ${accentColor}; font-weight: 600; }
  .tracker { display: inline-block; border-radius: 4px; }
  .page { display: block; width: 980px; }
  .chip { display: inline-flex; align-items: center; gap: 10px; padding: 10px 20px; border-radius: 999px;
    font-size: 22px; font-weight: 700; color: #fff; box-shadow: 0 10px 24px rgba(40, 36, 28, .18); }
  .pointer { position: absolute; left: 0; top: 0; opacity: 0; z-index: 10; }
  .pointer svg { display: block; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
  .mail { left: 330px; top: 170px; width: 620px; padding: 30px 36px; }
  .mail .from { font-size: 17px; color: ${mutedColor}; }
  .mail h2 { margin: 6px 0 14px; font-size: 30px; }
  .mail p { margin: 0 0 22px; font-size: 20px; color: #3c4043; line-height: 1.45; }
  .mail .button { display: inline-block; padding: 14px 26px; border-radius: 10px; background: #1f2430;
    color: #fff; font-size: 20px; font-weight: 600; }
  .shop { left: 110px; top: 190px; width: 470px; padding: 28px 32px; }
  .shop .label { font-size: 16px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: ${mutedColor}; }
  .shop .swatch { height: 150px; margin: 14px 0 16px; border-radius: 10px; background: linear-gradient(150deg, #dfe8df, #a9bfa9); }
  .shop a { font-size: 24px; color: #1a56c4; text-decoration: underline; }
  .menu { width: 300px; padding: 8px 0; border-radius: 10px; background: #fff; z-index: 5;
    box-shadow: 0 12px 34px rgba(0,0,0,.24), 0 0 0 1px rgba(0,0,0,.06); font-size: 19px; color: #202124; }
  .menu div { display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 18px; }
  .menu hr { border: 0; border-top: 1px solid #e3e3e3; margin: 6px 0; }
  .menu img { width: 24px; height: 24px; margin-left: -6px; }
  .chat { left: 660px; top: 180px; width: 510px; height: 430px; padding: 24px 26px; background: #fff; }
  .chat .who { font-size: 20px; font-weight: 700; padding-bottom: 14px; border-bottom: 1px solid #eee; }
  .bubble { position: absolute; right: 26px; max-width: 420px; padding: 14px 18px; border-radius: 18px 18px 4px 18px;
    background: ${accentColor}; color: #fff; font-size: 20px; line-height: 1.4; word-break: break-all; }
  .bubble.grey { left: 26px; right: auto; border-radius: 18px 18px 18px 4px; background: #eceef1; color: #202124; word-break: normal; }
</style></head><body>
  <div class="scene" id="open">
    <img class="at pop" id="open-icon" src="${iconAddress}" style="left:550px;top:150px;width:180px;height:180px" alt="">
    <div class="at centered pop" id="open-name" style="top:350px;font-size:104px;font-weight:800;letter-spacing:-0.03em">Plainlink</div>
  </div>

  <div class="scene" id="problem">
    <div class="at centered caption pop" id="problem-caption" style="top:52px">Links carry trackers.</div>
    <div class="at window mail" id="problem-mail">
      <div class="from">The Harbour Gazette · Weekend reads</div>
      <h2>This week on the waterfront</h2>
      <p>The ferry is back, the market moves indoors, and the lighthouse opens for one weekend only.</p>
      <span class="button">Read: The ferry returns</span>
    </div>
    ${browserWindow("problem", false)}
    <div class="at chip pop" id="problem-chip" style="left:150px;top:640px;background:${trackerColor}">${trackerCount} trackers ride along</div>
  </div>

  <div class="scene" id="fix">
    <div class="at centered caption pop" id="fix-caption" style="top:52px">Removed before the page loads.</div>
    ${browserWindow("fix", true)}
    <img class="at pop" id="fix-icon" src="${iconAddress}" style="left:1060px;top:104px;width:110px;height:110px" alt="">
    <div class="at chip pop" id="fix-chip" style="left:150px;top:640px;background:${accentColor}">✓ ${trackerCount} trackers removed. Same story.</div>
  </div>

  <div class="scene" id="share">
    <div class="at centered caption pop" id="share-caption" style="top:52px">Share links without the tail.</div>
    <div class="at window shop" id="share-page">
      <div class="label">Recommended for you</div>
      <div class="swatch"></div>
      <a>Sage kettle, 1.7 litres</a>
    </div>
    <div class="at menu pop" id="share-menu" style="left:${menuPlace.left}px;top:${menuPlace.top}px">
      <div>Open link in new tab</div><div>Open link in new window</div><div>Copy link address</div>
      <hr><div id="share-menu-item"><img src="${iconAddress}" alt="">Copy clean link</div>
    </div>
    <div class="at window chat" id="share-chat">
      <div class="who">Sam</div>
      <div class="bubble grey" style="top:84px">Which kettle did you get?</div>
      <div class="bubble pop" id="share-bubble" style="top:160px">${escaped(sharedLinkCleaned)}</div>
      <div class="at sub pop" id="share-note" style="left:26px;right:26px;top:${sharedAddressParts.parameters.length > 3 ? 290 : 270}px;font-size:20px">
        Copied without <span style="color:${trackerColor}">${sharedAddressParts.parameters
          .filter((part) => part.isTracker)
          .map((part) => escaped(part.text.split("=")[0] ?? ""))
          .join(", ")}</span>.</div>
    </div>
  </div>

  <div class="scene" id="control">
    <div class="at" style="left:110px;top:220px;width:560px">
      <div class="caption pop" id="control-caption">See what it removed.</div>
      <div class="caption pop" id="control-caption-2" style="margin-top:10px;color:${accentColor}">Pause any site.</div>
      <div class="sub pop" id="control-sub" style="margin-top:26px">Every tracker by name, on every tab. Turn a site off, or back on, in one click.</div>
    </div>
    <div class="at window" style="left:${popupPlace.left}px;top:${popupPlace.top}px;width:${shots.popupSize.width * popupScale}px;height:${shots.popupSize.height * popupScale}px">
      <img class="at" id="control-popup-on" src="${dataAddressOf(shots.popupOn, "image/png")}" style="left:0;top:0;width:100%" alt="">
      <img class="at" id="control-popup-off" src="${dataAddressOf(shots.popupOff, "image/png")}" style="left:0;top:0;width:100%;opacity:0" alt="">
    </div>
  </div>

  <div class="scene" id="close">
    <img class="at pop" id="close-icon" src="${iconAddress}" style="left:565px;top:70px;width:150px;height:150px" alt="">
    <div class="at centered pop" id="close-name" style="top:236px;font-size:92px;font-weight:800;letter-spacing:-0.03em">Plainlink</div>
    <div class="at centered pop" id="close-summary" style="top:370px;font-size:36px;font-weight:600">${summarySentence}</div>
    <div class="at centered pop" id="close-line" style="top:428px;font-size:36px;font-weight:700;color:${accentColor}">${closingLine}</div>
    <div class="at centered pop" id="close-store" style="top:528px"><span style="display:inline-block;background:${inkColor};color:${paperColor};border-radius:999px;padding:14px 32px;font-size:28px;font-weight:700">Free on the Chrome Web Store</span></div>
  </div>

  <div class="pointer" id="pointer"><div id="pointer-press">${pointerSvg}</div></div>
  <div class="at" style="left:0;right:0;bottom:0;height:10px;background:${accentColor};z-index:20"></div>
</body></html>`;

/** The scenes' own timings, in the trailer's seconds from the scene's start. */
function animationsOf(cut: Cut): StageAnimation[] {
  const animations: StageAnimation[] = [];
  const pointerStops: { at: number; x: number; y: number; shown: boolean }[] = [
    { at: 0, x: 1300, y: 760, shown: false },
  ];
  const pointerPressSeconds: number[] = [];
  for (const sceneName of sceneNames) {
    const sceneTimes = cut.sceneSeconds[sceneName];
    if (sceneTimes === undefined) continue;
    const [startSeconds, endSeconds] = sceneTimes;
    const trailerTimes = trailerCut.sceneSeconds[sceneName] ?? sceneTimes;
    // A shorter cut plays a scene's moments closer together, in the same proportions.
    const pace = (endSeconds - startSeconds) / (trailerTimes[1] - trailerTimes[0]);
    const at = (trailerOffsetSeconds: number): number => startSeconds + trailerOffsetSeconds * pace;
    animations.push(sceneShown(`#${sceneName}`, startSeconds, endSeconds, cut.totalSeconds));
    if (sceneName === "open") {
      animations.push(poppedIn("#open-icon", at(0.1), "scale(.3) rotate(-12deg)"));
      animations.push(slammedIn("#open-name", at(0.45)));
    }
    if (sceneName === "problem") {
      animations.push(poppedIn("#problem-caption", at(0.05)));
      animations.push({
        selector: "#problem-mail",
        keyframes: [
          { at: at(0), opacity: 0, transform: "translateY(30px)", easing: "ease-out" },
          { at: at(0.3), opacity: 1, transform: "none" },
          { at: at(2.0), opacity: 1, transform: "none", easing: "ease-in" },
          { at: at(2.3), opacity: 0, transform: "scale(.92)" },
        ],
      });
      animations.push(poppedIn("#problem-window", at(2.2), "translateY(40px) scale(.97)"));
      const pressSeconds = at(1.6);
      pointerStops.push(
        {
          at: at(0.4),
          x: newsletterButtonPoint.x + 220,
          y: newsletterButtonPoint.y + 180,
          shown: false,
        },
        {
          at: at(0.5),
          x: newsletterButtonPoint.x + 220,
          y: newsletterButtonPoint.y + 180,
          shown: true,
        },
        {
          at: at(1.4),
          x: newsletterButtonPoint.x - 6,
          y: newsletterButtonPoint.y - 6,
          shown: true,
        },
        {
          at: at(2.0),
          x: newsletterButtonPoint.x - 6,
          y: newsletterButtonPoint.y - 6,
          shown: true,
        },
        {
          at: at(2.1),
          x: newsletterButtonPoint.x - 6,
          y: newsletterButtonPoint.y - 6,
          shown: false,
        },
      );
      pointerPressSeconds.push(pressSeconds);
      storyAddressParts.parameters.forEach((part, partIndex) => {
        if (!part.isTracker) return;
        const trackerSeconds = at(3.0 + partIndex * 0.45);
        animations.push({
          selector: `#problem-tracker-${partIndex}`,
          keyframes: [
            {
              at: trackerSeconds,
              backgroundColor: "rgba(197,34,31,0)",
              color: "#3c4043",
              transform: "scale(1)",
            },
            {
              at: trackerSeconds + 0.12,
              backgroundColor: "rgba(197,34,31,.14)",
              color: trackerColor,
              transform: "scale(1.06)",
            },
            {
              at: trackerSeconds + 0.3,
              backgroundColor: "rgba(197,34,31,.14)",
              color: trackerColor,
              transform: "scale(1)",
            },
          ],
        });
      });
      animations.push(poppedIn("#problem-chip", at(3.2 + trackerCount * 0.45)));
    }
    if (sceneName === "fix") {
      animations.push(poppedIn("#fix-caption", at(0.05)));
      animations.push(poppedIn("#fix-icon", at(0.5), "scale(.3) rotate(-15deg)"));
      storyAddressParts.parameters.forEach((part, partIndex) => {
        if (!part.isTracker) return;
        const fallSeconds = at(1.1 + partIndex * 0.12);
        animations.push({
          selector: `#fix-tracker-${partIndex}`,
          keyframes: [
            {
              at: fallSeconds,
              backgroundColor: "rgba(197,34,31,.14)",
              color: trackerColor,
              opacity: 1,
              transform: "none",
              easing: "cubic-bezier(.5,0,.9,.6)",
            },
            {
              at: fallSeconds + 0.15,
              backgroundColor: "rgba(95,211,166,.35)",
              color: accentColor,
              opacity: 1,
              transform: "translateY(-4px)",
            },
            {
              at: fallSeconds + 0.75,
              backgroundColor: "rgba(95,211,166,.35)",
              color: accentColor,
              opacity: 0,
              transform: `translateY(70px) rotate(${partIndex % 2 === 0 ? 8 : -8}deg)`,
            },
          ],
        });
      });
      const swapSeconds = at(2.1 + trackerCount * 0.12);
      animations.push({
        selector: "#fix-tracked",
        keyframes: [
          { at: swapSeconds, opacity: 1 },
          { at: swapSeconds + 0.2, opacity: 0 },
        ],
      });
      animations.push({
        selector: "#fix-clean",
        keyframes: [
          { at: swapSeconds, opacity: 0 },
          { at: swapSeconds + 0.25, opacity: 1 },
        ],
      });
      animations.push({
        selector: "#fix-address",
        keyframes: [
          { at: swapSeconds, boxShadow: "inset 0 0 0 1px #dadce0, 0 0 0 0 rgba(95,211,166,0)" },
          {
            at: swapSeconds + 0.25,
            boxShadow: `inset 0 0 0 2px ${accentColor}, 0 0 0 8px rgba(95,211,166,.45)`,
          },
          {
            at: swapSeconds + 1.2,
            boxShadow: `inset 0 0 0 2px ${accentColor}, 0 0 0 0 rgba(95,211,166,0)`,
          },
        ],
      });
      animations.push(poppedIn("#fix-chip", swapSeconds + 0.4));
    }
    if (sceneName === "share") {
      animations.push(poppedIn("#share-caption", at(0.05)));
      animations.push(poppedIn("#share-page", at(0.1), "translateX(-40px)"));
      animations.push(poppedIn("#share-chat", at(0.2), "translateX(40px)"));
      const menuOpenSeconds = at(1.5);
      const clickSeconds = at(2.7);
      pointerStops.push(
        { at: at(0.3), x: sharedLinkPoint.x + 160, y: sharedLinkPoint.y + 200, shown: false },
        { at: at(0.4), x: sharedLinkPoint.x + 160, y: sharedLinkPoint.y + 200, shown: true },
        { at: at(1.2), x: sharedLinkPoint.x, y: sharedLinkPoint.y, shown: true },
        { at: menuOpenSeconds + 0.3, x: sharedLinkPoint.x, y: sharedLinkPoint.y, shown: true },
        {
          at: clickSeconds - 0.2,
          x: cleanLinkMenuItemPoint.x,
          y: cleanLinkMenuItemPoint.y,
          shown: true,
        },
        {
          at: clickSeconds + 0.5,
          x: cleanLinkMenuItemPoint.x,
          y: cleanLinkMenuItemPoint.y,
          shown: true,
        },
        {
          at: clickSeconds + 0.6,
          x: cleanLinkMenuItemPoint.x,
          y: cleanLinkMenuItemPoint.y,
          shown: false,
        },
      );
      pointerPressSeconds.push(menuOpenSeconds, clickSeconds);
      animations.push({
        selector: "#share-menu",
        keyframes: [
          { at: menuOpenSeconds, opacity: 0, transform: "scale(.96)", transformOrigin: "top left" },
          {
            at: menuOpenSeconds + 0.08,
            opacity: 1,
            transform: "none",
            transformOrigin: "top left",
          },
          { at: clickSeconds + 0.12, opacity: 1, transform: "none", transformOrigin: "top left" },
          { at: clickSeconds + 0.2, opacity: 0, transform: "none", transformOrigin: "top left" },
        ],
      });
      animations.push({
        selector: "#share-menu-item",
        keyframes: [
          { at: clickSeconds - 0.25, backgroundColor: "rgba(0,0,0,0)" },
          { at: clickSeconds - 0.2, backgroundColor: "#e8f0fe" },
        ],
      });
      animations.push(poppedIn("#share-bubble", clickSeconds + 0.7, "translateY(20px) scale(.9)"));
      animations.push(poppedIn("#share-note", clickSeconds + 1.3));
    }
    if (sceneName === "control") {
      animations.push(poppedIn("#control-caption", at(0.05)));
      animations.push(poppedIn("#control-caption-2", at(0.4)));
      animations.push(poppedIn("#control-sub", at(0.9)));
      const clickSeconds = at(3.2);
      pointerStops.push(
        { at: at(1.5), x: siteSwitchOnStage.x + 120, y: siteSwitchOnStage.y + 220, shown: false },
        { at: at(1.6), x: siteSwitchOnStage.x + 120, y: siteSwitchOnStage.y + 220, shown: true },
        {
          at: clickSeconds - 0.3,
          x: siteSwitchOnStage.x - 10,
          y: siteSwitchOnStage.y - 6,
          shown: true,
        },
        // Once pressed, the pointer moves off: the popup grows a line, and the switch moves down.
        {
          at: clickSeconds + 0.25,
          x: siteSwitchOnStage.x - 10,
          y: siteSwitchOnStage.y - 6,
          shown: true,
        },
        {
          at: clickSeconds + 1.0,
          x: siteSwitchOnStage.x + 140,
          y: siteSwitchOnStage.y + 330,
          shown: true,
        },
        {
          at: clickSeconds + 1.05,
          x: siteSwitchOnStage.x + 140,
          y: siteSwitchOnStage.y + 330,
          shown: false,
        },
      );
      pointerPressSeconds.push(clickSeconds);
      animations.push(
        shownBetween("#control-popup-off", clickSeconds + 0.05, endSeconds + 1, 0.12),
      );
    }
    if (sceneName === "close") {
      animations.push(poppedIn("#close-icon", at(0.05), "scale(.3)"));
      animations.push(slammedIn("#close-name", at(0.2)));
      animations.push(poppedIn("#close-summary", at(0.8)));
      animations.push(poppedIn("#close-line", at(1.4)));
      animations.push(poppedIn("#close-store", at(2.2)));
    }
  }
  animations.push(pointerPath("#pointer", pointerStops));
  animations.push(pointerPresses("#pointer-press", pointerPressSeconds));
  return animations;
}

/** The music's plan: D major, its parts on the trailer's cuts. */
const trailerMusicPlan = {
  totalSeconds: trailerCut.totalSeconds,
  problemSeconds: 3,
  fixSeconds: 10,
  closeSeconds: 34,
  // B minor and G under the problem; D, A, B minor, G under the groove; D to close.
  problemChords: [
    [59, 62, 66],
    [55, 59, 62],
    [59, 62, 66],
    [54, 58, 61],
  ],
  grooveChords: [
    [62, 66, 69],
    [57, 61, 64],
    [59, 62, 66],
    [55, 59, 62],
  ],
  closingChord: [62, 66, 69],
} as const;
if (trailerMusicPlan.fixSeconds % beatSeconds !== 0) {
  throw new Error("make-promo-videos: the fix must fall on a beat");
}

for (const cut of [trailerCut, shortCut]) {
  const filming: Filming = {
    stageHtml,
    animations: animationsOf(cut),
    totalSeconds: cut.totalSeconds,
    framesPerSecond: 30,
    scale: cut.scale,
    outputPath: path.join(storeDirectory, cut.fileName),
    ...(cut.withMusic ? { musicWav: promoMusicWav(trailerMusicPlan) } : {}),
  };
  if (stillsDirectory !== undefined) {
    mkdirSync(stillsDirectory, { recursive: true });
    const moments = sceneNames.flatMap((sceneName) => {
      const sceneTimes = cut.sceneSeconds[sceneName];
      if (sceneTimes === undefined) return [];
      const [startSeconds, endSeconds] = sceneTimes;
      return [
        { name: `${sceneName}-a`, seconds: startSeconds + (endSeconds - startSeconds) * 0.3 },
        { name: `${sceneName}-b`, seconds: endSeconds - 0.3 },
      ];
    });
    const pictures = await stills(
      filming,
      moments.map((moment) => moment.seconds),
    );
    pictures.forEach((picture, pictureIndex) => {
      const moment = moments[pictureIndex];
      if (moment === undefined) return;
      writeFileSync(path.join(stillsDirectory, `${cut.fileName}-${moment.name}.png`), picture);
    });
    continue;
  }
  await film(filming);
  console.log(`make-promo-videos: store/${cut.fileName}`);
}
