/**
 * Makes Plainlink's promo videos into `store/`, to the family's promo plan ("Promo review and
 * relaunch plan"): one idea, *Open the link. Leave the tracker.*, opened on the viewer's own
 * problem rather than the logo, with the family's brand codes (the icon in the corner from the
 * first frame, the subtract stroke and its sting, the shared end card):
 *
 * - `promo-trailer.mp4`: 30 seconds, 1920x1080, with music (`scripts/promo-music.ts`), for the
 *   listing's YouTube video: a newsletter link's address alone, large, each tracker lit and said in
 *   plain words ("This link talks about you."); the subtract, which leaves the short address at the
 *   same size in the same place; "Copy clean link" from the right-click menu and the message it is
 *   pasted into, both close up; the popup's list of what it removed and whose each was; the end card.
 * - `promo-video.mp4`: 15 seconds, 1280x720, with music, for X and LinkedIn: the trackers, the
 *   subtract, the end card.
 * - `promo-short.mp4`: the same 15 seconds upright, 1080x1920, for Shorts, Reels and TikTok.
 *
 * Every picture of the extension is the real extension, built from this repository, in
 * Playwright's Chromium (`scripts/promo-shots.ts`), on an invented news story; the address each
 * browser ends on is read from the browser, and shown as Chrome shows it, without `https://www.`.
 * The address field, the menu and the chat are drawn. Run after `npm run build`:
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
    share: [11, 19],
    control: [19, 25],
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

/** An address as Chrome's address bar shows it: without its scheme and `www.`. */
function asShownInAddressBar(address: string): string {
  return address.replace(/^https:\/\/(www\.)?/, "");
}

/** Splits the tracked address by what the cleaned one kept, so the trackers can be shown apart. */
function addressPartsOf(trackedAddress: string, cleanedAddress: string): AddressParts {
  const trackedUrl = new URL(trackedAddress);
  const keptNames = new Set(new URL(cleanedAddress).searchParams.keys());
  const parameterPairs = [...trackedUrl.searchParams.entries()];
  return {
    base: asShownInAddressBar(`${trackedUrl.origin}${trackedUrl.pathname}?`),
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

/** The address alone, large: the tracked one, and in the fix scene the clean one over it. */
function addressField(idPrefix: string, withCleanAddress: boolean): string {
  const cleanLayer = withCleanAddress
    ? `<div class="address-text clean" id="${idPrefix}-clean">${escaped(asShownInAddressBar(shots.addressWithPlainlink))}</div>`
    : "";
  return `<div class="address" id="${idPrefix}-address">
    <div class="address-text" id="${idPrefix}-tracked">${trackedAddressMarkup(storyAddressParts, idPrefix)}</div>
    ${cleanLayer}
  </div>`;
}

/** The address field on each stage: its place, its type, and its height long and clean. */
const addressPlaces = {
  wide: {
    left: 70,
    top: 140,
    width: 1140,
    fontSize: 36,
    lineHeight: 58,
    longLines: 3,
    cleanLines: 1,
  },
  upright: {
    left: 30,
    top: 310,
    width: 660,
    fontSize: 36,
    lineHeight: 52,
    longLines: 6,
    cleanLines: 2,
  },
} as const;
const addressPadding = { block: 24, inline: 20 };

/** The address field's height with some lines of text in it. */
function addressHeight(place: { readonly lineHeight: number }, lineCount: number): number {
  return place.lineHeight * lineCount + addressPadding.block * 2;
}

/** The part of the popup the control scene shows: from its top to just under the last name. */
const popupPartScale = 2.25;
const lastNameRow = shots.removedNameRows.at(-1) ?? { top: 0, height: 0 };
const firstNameRow = shots.removedNameRows[0] ?? lastNameRow;
const popupPartTop = firstNameRow.top - 56;
const popupPart = {
  left: (1280 - shots.popupSize.width * popupPartScale) / 2,
  top: 146,
  height: (lastNameRow.top + lastNameRow.height + 6 - popupPartTop) * popupPartScale,
};

/** The share scene's view, under its caption, and the world the camera moves over inside it. */
const shareView = { top: 136, height: 574 };
const sharedLinkPoint = { x: 300, y: 262 };
const menuPlace = { left: sharedLinkPoint.x + 8, top: sharedLinkPoint.y + 22 };
const cleanLinkMenuItemPoint = { x: menuPlace.left + 240, y: menuPlace.top + 160 };

/** The camera looking at a point of the share scene's world, at a scale. */
function shareCameraAt(x: number, y: number, scale: number): string {
  return `translate(${640 - x * scale}px, ${shareView.height / 2 - y * scale}px) scale(${scale})`;
}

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
  const place = upright ? addressPlaces.upright : addressPlaces.wide;
  const addressBox = { ...place, height: addressHeight(place, place.longLines) };
  const belowLong = place.top + addressBox.height + 26;
  const belowClean = place.top + addressHeight(place, place.cleanLines) + 28;
  const meanings = upright
    ? meaningsHtml("problem", belowLong, 30, 660)
    : meaningsHtml("problem", belowLong, 200, 880);
  // The page under the clean address: small, only to say it is the same story.
  const pageBox = upright
    ? { left: 30, top: belowClean + 90, width: 660, height: 343, pictureWidth: 660 }
    : { left: 260, top: belowClean + 86, width: 760, height: 420, pictureWidth: 760 };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
  ${familyFontFaceCss(repositoryRoot)}
  ${familyStageCss(size.width, size.height)}
  .window { background: #fff; }
  .address { position: absolute; left: ${place.left}px; top: ${place.top}px; width: ${place.width}px;
    height: ${addressBox.height}px; border-radius: 18px; background: #fff;
    padding: ${addressPadding.block}px ${addressPadding.inline}px; box-shadow: inset 0 0 0 1px #dadce0;
    font: 500 ${place.fontSize}px/${place.lineHeight}px ui-monospace, "SF Mono", Menlo, "DejaVu Sans Mono", monospace;
    color: #3c4043; word-break: break-all; }
  .address-text.clean { position: absolute; inset: ${addressPadding.block}px ${addressPadding.inline}px; opacity: 0;
    color: ${accentColor}; font-weight: 700; }
  .tracker { display: inline-block; border-radius: 6px; }
  /* The fix scene's trackers are lit from its start, as the problem scene left them, both halves. */
  #fix .tracker { background: rgba(197,34,31,.14); color: ${trackerColor}; }
  .meanings { z-index: 6; display: flex; flex-direction: column; gap: 10px; }
  .meaning { display: flex; align-items: center; gap: ${upright ? "4px" : "16px"}; ${upright ? "flex-direction: column; align-items: flex-start;" : ""} padding: ${upright ? "14px 20px" : "13px 20px"}; border-radius: 12px; background: #fff;
    box-shadow: 0 6px 18px rgba(40, 36, 28, .12); border-left: 6px solid ${trackerColor};
    font-size: ${upright ? 32 : 30}px; line-height: 1.2; font-weight: 600; color: #1f2430; }
  .meaning code { font: 600 ${upright ? 24 : 23}px ui-monospace, "SF Mono", Menlo, monospace; color: ${trackerColor};
    background: rgba(197,34,31,.1); padding: 3px 8px; border-radius: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 10px; padding: 10px 20px; border-radius: 999px;
    font-size: 28px; font-weight: 700; color: #fff; box-shadow: 0 10px 24px rgba(40, 36, 28, .18); z-index: 7; }
  .pointer { position: absolute; left: 0; top: 0; opacity: 0; z-index: 10; }
  .pointer svg { display: block; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }
  .share-view { left: 0; top: ${shareView.top}px; width: 1280px; height: ${shareView.height}px; overflow: hidden;
    mask-image: linear-gradient(transparent, #000 28px); }
  .shop { left: 110px; top: 20px; background: #fff; width: 470px; padding: 28px 32px; }
  .shop .label { font-size: 16px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: ${mutedColor}; }
  .shop .swatch { height: 150px; margin: 14px 0 16px; border-radius: 10px; background: linear-gradient(150deg, #dfe8df, #a9bfa9); }
  .shop a { font-size: 24px; color: #1a56c4; text-decoration: underline; }
  .menu { width: 300px; padding: 8px 0; border-radius: 10px; background: #fff; z-index: 5;
    box-shadow: 0 12px 34px rgba(0,0,0,.24), 0 0 0 1px rgba(0,0,0,.06); font-size: 19px; color: #202124; }
  .menu div { display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 18px; }
  .menu hr { border: 0; border-top: 1px solid #e3e3e3; margin: 6px 0; }
  .menu img { width: 24px; height: 24px; margin-left: -6px; }
  .name-light { left: 0; width: 100%; background: ${brightAccentColor}; mix-blend-mode: multiply; }
  .chat { left: 1400px; top: 0; width: 510px; height: 430px; padding: 24px 26px; background: #fff; }
  .chat .who { font-size: 20px; font-weight: 700; padding-bottom: 14px; border-bottom: 1px solid #eee; }
  .bubble { position: absolute; right: 26px; max-width: 420px; padding: 14px 18px; border-radius: 18px 18px 4px 18px;
    background: ${accentColor}; color: #fff; font-size: 20px; line-height: 1.4; word-break: break-all; }
  .bubble.grey { left: 26px; right: auto; border-radius: 18px 18px 18px 4px; background: #eceef1; color: #202124; word-break: normal; }
</style></head><body>
  ${cornerIconHtml(brand)}

  <div class="scene" id="problem">
    ${caption("problem-caption", "This link talks about you.")}
    ${addressField("problem", false)}
    ${meanings}
  </div>

  <div class="scene" id="fix">
    <div class="at window pop" id="fix-page" style="left:${pageBox.left}px;top:${pageBox.top}px;width:${pageBox.width}px;height:${pageBox.height}px">
      <img class="at" src="${dataAddressOf(shots.storyPage, "image/png")}" alt="" style="width:${pageBox.pictureWidth}px;left:${(pageBox.width - pageBox.pictureWidth) / 2}px;top:0"></div>
    ${addressField("fix", true)}
    ${subtractStrokeHtml("fix-stroke", brand, addressBox)}
    ${caption("fix-caption", "Open the link. Leave the tracker.")}
    <div class="at centered pop" id="fix-chip" style="top:${belowClean}px"><span class="chip" style="background:${accentColor}">\u2713 ${trackerCount} trackers removed. Same story.</span></div>
  </div>

  ${
    upright
      ? ""
      : `<div class="scene" id="share">
    <div class="at centered caption pop" id="share-caption" style="top:${captionTop}px">Share the link, not the tail.</div>
    <div class="at share-view"><div class="at" id="share-camera" style="left:0;top:0;transform-origin:0 0">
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
      <div class="at sub pop" id="share-note" style="left:26px;right:26px;top:${sharedAddressParts.parameters.length > 3 ? 276 : 256}px;padding:0;font-size:20px">
        Copied without <span style="color:${trackerColor}">${sharedAddressParts.parameters
          .filter((part) => part.isTracker)
          .map((part) => escaped(part.text.split("=")[0] ?? ""))
          .join(", ")}</span>.</div>
    </div>
    <div class="pointer" id="pointer"><div id="pointer-press">${pointerSvg}</div></div>
    </div></div>
  </div>

  <div class="scene" id="control">
    ${caption("control-caption", "See whose tracker it was.")}
    <div class="at window" id="control-popup" style="left:${popupPart.left}px;top:${popupPart.top}px;width:${shots.popupSize.width * popupPartScale}px;height:${popupPart.height}px">
      <img class="at" src="${dataAddressOf(shots.popup, "image/png")}" style="left:0;top:${-popupPartTop * popupPartScale}px;width:100%" alt="">
      <div class="at name-light" id="control-light" style="top:0;height:${firstNameRow.height * popupPartScale}px"></div>
    </div>
  </div>`
  }

  ${endCardHtml(brand, upright)}

  <div class="at" style="left:0;right:0;bottom:0;height:10px;background:${accentColor};z-index:20"></div>
</body></html>`;
}

/** The scenes' own timings, in the trailer's seconds from the scene's start. */
function animationsOf(cut: Cut): StageAnimation[] {
  const animations: StageAnimation[] = [];
  const place = cut.upright ? addressPlaces.upright : addressPlaces.wide;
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
      const trackerSelectors = storyAddressParts.parameters.flatMap((part, partIndex) =>
        part.isTracker ? [`#fix-tracker-${partIndex}`] : [],
      );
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
          {
            at: swapSeconds,
            height: `${addressHeight(place, place.longLines)}px`,
            easing: easings.glide,
          },
          { at: swapSeconds + 0.4, height: `${addressHeight(place, place.cleanLines)}px` },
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
      animations.push(slammedIn("#fix-caption", swapSeconds + 0.3));
      animations.push(poppedIn("#fix-chip", at(3.2)));
      animations.push(poppedIn("#fix-page", at(2.4), "translateY(60px)"));
    }
    if (sceneName === "share") {
      animations.push(shownOnCut("#share-caption", at(0)));
      animations.push(shownOnCut("#share-page", at(0)));
      const menuOpenSeconds = at(1.1);
      const clickSeconds = at(3);
      // The message is in the chat before the camera gets there, so the chat is never seen empty.
      const bubbleSeconds = clickSeconds + 0.6;
      // From the link, in on the whole link and its menu, then across to the message.
      const linkView = shareCameraAt(380, 262, 1.2);
      const menuView = shareCameraAt(375, 360, 2.2);
      const chatView = shareCameraAt(1655, 178, 1.75);
      animations.push({
        selector: "#share-camera",
        keyframes: [
          { at: menuOpenSeconds + 0.3, transform: linkView, easing: easings.glide },
          { at: menuOpenSeconds + 1, transform: menuView },
          { at: clickSeconds + 0.5, transform: menuView, easing: easings.glide },
          { at: clickSeconds + 1.2, transform: chatView },
        ],
      });
      const { x: itemX, y: itemY } = cleanLinkMenuItemPoint;
      const { x: linkX, y: linkY } = sharedLinkPoint;
      animations.push(
        pointerPath("#pointer", [
          { at: at(0), x: linkX + 200, y: linkY + 160, shown: true },
          { at: at(0.9), x: linkX, y: linkY, shown: true },
          { at: menuOpenSeconds + 0.9, x: linkX, y: linkY, shown: true },
          { at: clickSeconds - 0.3, x: itemX, y: itemY, shown: true },
          { at: clickSeconds + 0.5, x: itemX, y: itemY, shown: true },
          { at: clickSeconds + 0.6, x: itemX, y: itemY, shown: false },
        ]),
        pointerPresses("#pointer-press", [menuOpenSeconds, clickSeconds]),
      );
      const menuOrigin = { transformOrigin: "top left" };
      animations.push({
        selector: "#share-menu",
        keyframes: [
          { at: menuOpenSeconds, opacity: 0, transform: "scale(.96)", ...menuOrigin },
          { at: menuOpenSeconds + 0.08, opacity: 1, transform: "none", ...menuOrigin },
        ],
      });
      animations.push({
        selector: "#share-menu-item",
        keyframes: [
          { at: clickSeconds - 0.45, backgroundColor: "rgba(0,0,0,0)" },
          { at: clickSeconds - 0.4, backgroundColor: "#e8f0fe" },
          { at: clickSeconds, backgroundColor: "#e8f0fe" },
          { at: clickSeconds + 0.08, backgroundColor: "#bfe6d5" },
        ],
      });
      animations.push(poppedIn("#share-bubble", bubbleSeconds, "translateY(20px) scale(.9)"));
      animations.push(poppedIn("#share-note", bubbleSeconds + 2));
    }
    if (sceneName === "control") {
      animations.push(shownOnCut("#control-caption", at(0)));
      // A light goes down the list, name by name, and rests on the last.
      const lightAt = (row: { readonly top: number }): string =>
        `translateY(${(row.top - popupPartTop) * popupPartScale}px)`;
      animations.push({
        selector: "#control-light",
        keyframes: [
          { at: at(0.6), opacity: 0, transform: lightAt(firstNameRow) },
          ...shots.removedNameRows.flatMap((row, rowIndex) => [
            {
              at: at(0.8 + rowIndex),
              opacity: 0.45,
              transform: lightAt(row),
              easing: "linear",
            },
            {
              at: at(1.5 + rowIndex),
              opacity: 0.45,
              transform: lightAt(row),
              easing: easings.glide,
            },
          ]),
        ],
      });
    }
    if (sceneName === "close") {
      animations.push(...endCardAnimations(startSeconds, brand.detail !== null));
    }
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
