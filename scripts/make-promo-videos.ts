/**
 * Makes Plainlink's promo videos into `store/`, to the family's promo plan ("Promo review and
 * relaunch plan"): one idea, *Open the link. Leave the tracker.*, opened on the viewer's own
 * problem rather than the logo, with the family's brand codes (the icon in the corner from the
 * first frame, the subtract stroke and its sting, the shared end card):
 *
 * - `promo-trailer.mp4`: 30 seconds, 1920x1080, with music (`scripts/promo-music.ts`), for the
 *   listing's YouTube video: a newsletter link in the address bar, each tracker lit and said in
 *   plain words ("This link talks about you."); the subtract, which sweeps the trackers away and
 *   leaves the clean address; "Copy clean link" from the right-click menu; the popup listing what
 *   it removed, and the site turned off; the end card.
 * - `promo-video.mp4`: 15 seconds, 1280x720, with music, for X and LinkedIn: the trackers, the
 *   subtract, the end card.
 * - `promo-short.mp4`: the same 15 seconds upright, 1080x1920, for Shorts, Reels and TikTok.
 *
 * Every picture of the extension is the real extension, built from this repository, in
 * Playwright's Chromium (`scripts/promo-shots.ts`), on an invented news story; the address each
 * browser ends on is read from the browser. The address bar, the menu and the chat around them
 * are drawn. Run after `npm run build`:
 *
 *     node scripts/make-promo-videos.ts [--stills <directory>]
 *
 * --stills saves a still of every scene of every cut and encodes nothing, to check the framing.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { cleanForSite } from "../src/core/clean-url.ts";
import { trackingRuleData } from "../src/rules/data.ts";
import { beatSeconds, type MusicPlan, promoMusicWav } from "./promo-music.ts";
import { promoSharedUrl, takePromoShots } from "./promo-shots.ts";
import {
  cornerIconHtml,
  cornerIconShown,
  easings,
  endCardAnimations,
  endCardHtml,
  type FamilyBrand,
  type Filming,
  familyStageCss,
  film,
  flownIn,
  pointerPath,
  pointerPresses,
  pointerSvg,
  poppedIn,
  type StageAnimation,
  sceneShown,
  shownBetween,
  shownOnCut,
  slammedIn,
  stageSize,
  stills,
  subtractAnimations,
  subtractStrokeHtml,
  uprightStageSize,
} from "./promo-stage.ts";
import { familyFontFaceCss } from "./store-frames.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const storeDirectory = path.join(repositoryRoot, "store");
const stillsArgument = process.argv.indexOf("--stills");
const stillsDirectory = stillsArgument >= 0 ? process.argv[stillsArgument + 1] : undefined;

/** The family's muted text, and Plainlink's green and mint (`src/icons/icon.svg`). */
const mutedColor = "#666a76";
const accentColor = "#0b6e4f";
const brightAccentColor = "#5fd3a6";
/** The trackers' colour before they are removed: a warning red, as on the marquee tile. */
const trackerColor = "#c5221f";

/** The scenes, in order; a cut plays some of them. */
const sceneNames = ["problem", "fix", "share", "control", "close"] as const;
type SceneName = (typeof sceneNames)[number];

/** A cut of the video: when each scene starts and ends, its size, its file and its music. */
interface Cut {
  readonly fileName: string;
  readonly totalSeconds: number;
  readonly upright: boolean;
  readonly scale: number;
  /** Each scene's start and end, in seconds; a scene a cut leaves out is absent. */
  readonly sceneSeconds: Partial<Record<SceneName, readonly [number, number]>>;
}

/** The trailer: the plan's beat sheet. */
const trailerCut: Cut = {
  fileName: "promo-trailer.mp4",
  totalSeconds: 30,
  upright: false,
  scale: 1.5,
  sceneSeconds: {
    problem: [0, 6],
    fix: [6, 11],
    share: [11, 18],
    control: [18, 25],
    close: [25, 30],
  },
};

/** The 15-second cuts: the trackers, the subtract, the end card. */
const shortScenes = { problem: [0, 4], fix: [4, 10], close: [10, 15] } as const;
const shortCut: Cut = {
  fileName: "promo-video.mp4",
  totalSeconds: 15,
  upright: false,
  scale: 1,
  sceneSeconds: shortScenes,
};
const uprightCut: Cut = {
  fileName: "promo-short.mp4",
  totalSeconds: 15,
  upright: true,
  scale: 1.5,
  sceneSeconds: shortScenes,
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

const brand: FamilyBrand = {
  name: "Plainlink",
  iconAddress,
  deepAccent: accentColor,
  brightAccent: brightAccentColor,
  tagline: "Open the link. Leave the tracker.",
  detail: null,
};

/** What a tracking parameter tells, in plain words, for the problem scene. */
function meaningOf(parameterText: string): string {
  const [name = "", value = ""] = parameterText.replace(/&$/, "").split("=");
  if (name === "utm_source") return `You came from the ${value}.`;
  if (name === "utm_medium") return `You clicked in an ${value}.`;
  if (name === "utm_campaign") return `Which campaign got you: \u201c${value}\u201d.`;
  if (name === "fbclid") return "Facebook can tie this click to you.";
  if (name === "gclid") return "Google Ads can tie this click to you.";
  return "A tag that follows your click.";
}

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
function browserWindow(idPrefix: string, withCleanAddress: boolean, upright: boolean): string {
  const cleanLayer = withCleanAddress
    ? `<div class="address-text clean" id="${idPrefix}-clean">${escaped(shots.addressWithPlainlink)}</div>`
    : "";
  return `<div class="window browser${upright ? " upright" : ""}" id="${idPrefix}-window">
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

/** The middle of the popup's list of removed names, in percent of its height. */
const namesMiddlePercent = (shots.removedNamesMiddle / shots.popupSize.height) * 100;

/** Where the shared link and the menu's last item are, on the stage. */
const sharedLinkPoint = { x: 300, y: 362 };
const menuPlace = { left: sharedLinkPoint.x + 8, top: sharedLinkPoint.y + 10 };
const cleanLinkMenuItemPoint = { x: menuPlace.left + 120, y: menuPlace.top + 178 };

/** The plain words for each tracker of the story's link, under the address. */
function meaningsHtml(idPrefix: string, top: number, left: number, width: number): string {
  const rows = storyAddressParts.parameters
    .map((part, partIndex) =>
      part.isTracker
        ? `<div class="meaning pop" id="${idPrefix}-meaning-${partIndex}"><code>${escaped(part.text.replace(/&$/, "").split("=")[0] ?? "")}</code>${escaped(meaningOf(part.text))}</div>`
        : "",
    )
    .join("");
  return `<div class="at meanings" style="left:${left}px;top:${top}px;width:${width}px">${rows}</div>`;
}

/** The stage, wide or upright: every scene, the corner icon and the pointer. */
function stageHtmlOf(upright: boolean): string {
  const size = upright ? uprightStageSize : stageSize;
  const captionTop = upright ? 150 : 40;
  const caption = (id: string, text: string, extraStyle = ""): string =>
    `<div class="at centered caption pop" id="${id}" style="top:${captionTop}px;${extraStyle}">${text}</div>`;
  const addressBox = upright
    ? { left: 30, top: 380, width: 660, height: 190 }
    : { left: 150, top: 150, width: 980, height: 96 };
  const meanings = upright
    ? meaningsHtml("problem", 640, 30, 660)
    : meaningsHtml("problem", 290, 230, 820);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
  ${familyFontFaceCss(repositoryRoot)}
  ${familyStageCss(size.width, size.height)}
  .window { background: #fff; }
  .browser { position: absolute; left: 150px; top: 130px; width: 980px; height: 560px; }
  .browser.upright { left: 30px; top: 360px; width: 660px; height: 760px; }
  .toolbar { display: flex; align-items: center; gap: 18px; padding: 14px 18px; background: #eef0f2;
    border-bottom: 1px solid #dadce0; }
  .dots { display: flex; gap: 7px; } .dots i { width: 12px; height: 12px; border-radius: 50%; background: #c9ccd1; }
  .address { position: relative; flex: 1; min-height: 72px; border-radius: 12px; background: #fff;
    padding: 10px 18px; box-shadow: inset 0 0 0 1px #dadce0; }
  .address-text { font: 400 ${upright ? 27 : 21}px/${upright ? 38 : 29}px ui-monospace, "SF Mono", Menlo, "DejaVu Sans Mono", monospace;
    color: #3c4043; word-break: break-all; }
  .address-text.clean { position: absolute; inset: 10px 18px; opacity: 0; color: ${accentColor}; font-weight: 600; }
  .tracker { display: inline-block; border-radius: 4px; }
  .page { display: block; width: 100%; }
  .meanings { z-index: 6; display: flex; flex-direction: column; gap: 10px; }
  .meaning { display: flex; align-items: center; gap: 14px; padding: 12px 18px; border-radius: 12px; background: #fff;
    box-shadow: 0 10px 28px rgba(40, 36, 28, .2); border-left: 6px solid ${trackerColor};
    font-size: ${upright ? 26 : 24}px; font-weight: 600; color: #1f2430; }
  .meaning code { font: 600 ${upright ? 20 : 18}px ui-monospace, "SF Mono", Menlo, monospace; color: ${trackerColor};
    background: rgba(197,34,31,.1); padding: 3px 8px; border-radius: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 10px; padding: 10px 20px; border-radius: 999px;
    font-size: 22px; font-weight: 700; color: #fff; box-shadow: 0 10px 24px rgba(40, 36, 28, .18); z-index: 7; }
  .pointer { position: absolute; left: 0; top: 0; opacity: 0; z-index: 10; }
  .pointer svg { display: block; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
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
  ${cornerIconHtml(brand)}

  <div class="scene" id="problem">
    ${caption("problem-caption", "This link talks about you.")}
    ${browserWindow("problem", false, upright)}
    ${meanings}
  </div>

  <div class="scene" id="fix">
    ${browserWindow("fix", true, upright)}
    ${subtractStrokeHtml("fix-stroke", brand, addressBox)}
    ${caption("fix-caption", "Open the link. Leave the tracker.")}
    <div class="at chip pop" id="fix-chip" style="left:${upright ? 30 : 150}px;top:${upright ? 1150 : 640}px;background:${accentColor}">\u2713 ${trackerCount} trackers removed. Same story.</div>
  </div>

  ${
    upright
      ? ""
      : `<div class="scene" id="share">
    <div class="at centered caption pop" id="share-caption" style="top:52px">Share the link, not the tail.</div>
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
      <div class="at sub pop" id="share-note" style="left:26px;right:26px;top:${sharedAddressParts.parameters.length > 3 ? 290 : 270}px;padding:0;font-size:20px">
        Copied without <span style="color:${trackerColor}">${sharedAddressParts.parameters
          .filter((part) => part.isTracker)
          .map((part) => escaped(part.text.split("=")[0] ?? ""))
          .join(", ")}</span>.</div>
    </div>
  </div>

  <div class="scene" id="control">
    <div class="at" style="left:110px;top:220px;width:560px">
      <div class="caption pop" id="control-caption" style="padding:0">See whose tracker it was.</div>
      <div class="caption pop" id="control-caption-2" style="padding:0;margin-top:10px;color:${accentColor}">Turn off any site.</div>
      <div class="sub pop" id="control-sub" style="padding:0;margin-top:26px">Every tracker, on every tab. One click turns a site off, or back on.</div>
    </div>
    <div class="at window" style="left:${popupPlace.left}px;top:${popupPlace.top}px;width:${shots.popupSize.width * popupScale}px;height:${shots.popupSize.height * popupScale}px">
      <div class="at" id="control-camera" style="inset:0">
        <img class="at" id="control-popup-on" src="${dataAddressOf(shots.popupOn, "image/png")}" style="left:0;top:0;width:100%" alt="">
        <img class="at" id="control-popup-off" src="${dataAddressOf(shots.popupOff, "image/png")}" style="left:0;top:0;width:100%;opacity:0" alt="">
      </div>
    </div>
  </div>`
  }

  ${endCardHtml(brand, upright)}

  <div class="pointer" id="pointer"><div id="pointer-press">${pointerSvg}</div></div>
  <div class="at" style="left:0;right:0;bottom:0;height:10px;background:${accentColor};z-index:20"></div>
</body></html>`;
}

/** The scenes' own timings, in the trailer's seconds from the scene's start. */
function animationsOf(cut: Cut): StageAnimation[] {
  const animations: StageAnimation[] = [];
  const pointerStops: { at: number; x: number; y: number; shown: boolean }[] = [
    { at: 0, x: 1300, y: 760, shown: false },
  ];
  const pointerPressSeconds: number[] = [];
  animations.push(cornerIconShown(cut.sceneSeconds.close?.[0] ?? cut.totalSeconds));
  for (const sceneName of sceneNames) {
    const sceneTimes = cut.sceneSeconds[sceneName];
    if (sceneTimes === undefined) continue;
    const [startSeconds, endSeconds] = sceneTimes;
    const trailerTimes = trailerCut.sceneSeconds[sceneName] ?? sceneTimes;
    // A shorter cut plays a scene's moments closer together, in the same proportions.
    const pace = (endSeconds - startSeconds) / (trailerTimes[1] - trailerTimes[0]);
    const at = (trailerOffsetSeconds: number): number => startSeconds + trailerOffsetSeconds * pace;
    animations.push(sceneShown(`#${sceneName}`, startSeconds, endSeconds, cut.totalSeconds));
    if (sceneName === "problem") {
      animations.push(shownOnCut("#problem-caption", at(0)));
      const trackerIndexes = storyAddressParts.parameters.flatMap((part, partIndex) =>
        part.isTracker ? [partIndex] : [],
      );
      trackerIndexes.forEach((partIndex, order) => {
        const trackerSeconds = at(0.8 + order * 0.9);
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
        animations.push(poppedIn(`#problem-meaning-${partIndex}`, trackerSeconds + 0.1));
      });
    }
    if (sceneName === "fix") {
      const subtractAt = at(0.4);
      // The trackers start lit, as the problem scene left them.
      const trackerSelectors = storyAddressParts.parameters.flatMap((part, partIndex) =>
        part.isTracker ? [`#fix-tracker-${partIndex}`] : [],
      );
      for (const selector of trackerSelectors) {
        animations.push({
          selector,
          keyframes: [{ at: 0, backgroundColor: "rgba(197,34,31,.14)", color: trackerColor }],
        });
      }
      animations.push(...subtractAnimations("fix-stroke", subtractAt, trackerSelectors));
      const swapSeconds = subtractAt + 0.9;
      animations.push({
        selector: "#fix-tracked",
        keyframes: [
          { at: swapSeconds - 0.001, opacity: 1 },
          { at: swapSeconds, opacity: 0 },
        ],
      });
      // The clean address flies in where the cut one was.
      animations.push(flownIn("#fix-clean", swapSeconds, "translateX(-120px) scale(1.08)"));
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
      animations.push(slammedIn("#fix-caption", swapSeconds + 0.3));
      animations.push(poppedIn("#fix-chip", at(3)));
    }
    if (sceneName === "share") {
      animations.push(shownOnCut("#share-caption", at(0)));
      animations.push(shownOnCut("#share-page", at(0)));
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
      animations.push(poppedIn("#share-bubble", clickSeconds + 0.9, "translateY(20px) scale(.9)"));
      animations.push(poppedIn("#share-note", clickSeconds + 1.9));
    }
    if (sceneName === "control") {
      animations.push(shownOnCut("#control-caption", at(0)));
      animations.push(poppedIn("#control-caption-2", at(0.4)));
      animations.push(poppedIn("#control-sub", at(0.9)));
      // In close on the removed names, so they can be read on a phone, then back for the switch.
      const namesInView = {
        transform: "scale(1.7)",
        transformOrigin: `0% ${namesMiddlePercent}%`,
      };
      const wholePopup = { ...namesInView, transform: "scale(1)" };
      animations.push({
        selector: "#control-camera",
        keyframes: [
          { at: at(0.3), ...wholePopup, easing: easings.glide },
          { at: at(1.2), ...namesInView },
          { at: at(3), ...namesInView, easing: easings.glide },
          { at: at(3.8), ...wholePopup },
        ],
      });
      const clickSeconds = at(4.6);
      pointerStops.push(
        { at: at(3.7), x: siteSwitchOnStage.x + 120, y: siteSwitchOnStage.y + 220, shown: false },
        { at: at(3.8), x: siteSwitchOnStage.x + 120, y: siteSwitchOnStage.y + 220, shown: true },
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
      animations.push(...endCardAnimations(startSeconds, brand.detail !== null));
    }
  }
  animations.push(pointerPath("#pointer", pointerStops));
  if (pointerPressSeconds.length > 0) {
    animations.push(pointerPresses("#pointer-press", pointerPressSeconds));
  }
  return animations;
}

/** The music's plan: D major, its parts on a cut's scenes; B minor and G under the trackers. */
function musicPlanOf(cut: Cut): MusicPlan {
  const fix = cut.sceneSeconds.fix ?? [0, 0];
  const close = cut.sceneSeconds.close ?? [cut.totalSeconds, cut.totalSeconds];
  const trailerFix = trailerCut.sceneSeconds.fix ?? [0, 5];
  const pace = (fix[1] - fix[0]) / (trailerFix[1] - trailerFix[0]);
  const subtractAt = fix[0] + 0.4 * pace;
  return {
    totalSeconds: cut.totalSeconds,
    problemSeconds: 0,
    fixSeconds: Math.ceil((subtractAt + 0.6) / beatSeconds) * beatSeconds,
    closeSeconds: close[0],
    subtractSeconds: subtractAt,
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
  };
}

for (const cut of [trailerCut, shortCut, uprightCut]) {
  const filming: Filming = {
    stageHtml: stageHtmlOf(cut.upright),
    animations: animationsOf(cut),
    totalSeconds: cut.totalSeconds,
    framesPerSecond: 30,
    scale: cut.scale,
    outputPath: path.join(storeDirectory, cut.fileName),
    ...(cut.upright ? { stage: uprightStageSize } : {}),
    ...(stillsDirectory === undefined ? { musicWav: promoMusicWav(musicPlanOf(cut)) } : {}),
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
