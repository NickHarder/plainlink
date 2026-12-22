/**
 * Makes Plainlink's promo videos into `store/`, to the family's plainer style (the brand guide's
 * "Videos"): one story for someone who has never heard of a tracking tag, in everyday words, one
 * thing moving at a time, each line held long enough to read.
 *
 * - `promo-trailer.mp4`: 30 seconds, 1920x1080, with music (`scripts/promo-music.ts`), for the
 *   listing's YouTube video: you click a link on Facebook; a tracking tag comes with it; Plainlink
 *   cuts the tag off and you still get the same page; it works by itself, with the real popup; the
 *   end card.
 * - `promo-video.mp4`: 15 seconds, 1280x720, with music, for X and LinkedIn: the same story in three
 *   lines, then the end card.
 * - `promo-short.mp4`: the same 15 seconds upright, 1080x1920, for Shorts, Reels and TikTok.
 *
 * The page, the popup and both addresses come from the real extension, built from this repository,
 * in Playwright's Chromium (`scripts/promo-shots.ts`), on an invented news story. An address is shown
 * as Chrome shows it, without `https://www.`. The post and the address field are drawn. Run after
 * `npm run build`:
 *
 *     node scripts/make-promo-videos.ts [--stills <directory>]
 *
 * --stills saves a still of every moment to check of every cut and encodes nothing.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { beatSeconds, promoMusicWav } from "./promo-music.ts";
import { takePromoShots } from "./promo-shots.ts";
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
  pointerPath,
  pointerPresses,
  pointerSvg,
  type StageAnimation,
  shownPlainly,
  stageSize,
  stills,
  subtractAnimations,
  subtractSeconds,
  subtractStrokeHtml,
  uprightStageSize,
} from "./promo-stage.ts";
import { familyFontFaceCss } from "./store-frames.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const storeDirectory = path.join(repositoryRoot, "store");
const stillsArgument = process.argv.indexOf("--stills");
const stillsDirectory = stillsArgument >= 0 ? process.argv[stillsArgument + 1] : undefined;

/** The family's ink and muted text, and Plainlink's green and mint (`src/icons/icon.svg`). */
const inkColor = "#1f2430";
const mutedColor = "#666a76";
const accentColor = "#0b6e4f";
const brightAccentColor = "#5fd3a6";
/** The tag's colours before it is cut off: a warning red. */
const tagColor = "#c5221f";
const tagGround = "rgba(197,34,31,.14)";

/** A PNG or SVG as a data address. */
function dataAddressOf(bytes: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${bytes.toString("base64")}`;
}

const brand: FamilyBrand = {
  name: "Plainlink",
  iconAddress: dataAddressOf(
    readFileSync(path.join(repositoryRoot, "src/icons/icon.svg")),
    "image/svg+xml",
  ),
  deepAccent: accentColor,
  brightAccent: brightAccentColor,
  tagline: "Open the link. Leave the tracker.",
  detail: "Takes tracking tags off your links.",
};

const shots = await takePromoShots();

/** An address as Chrome's address bar shows it: without its scheme and `www.`. */
function asShownInAddressBar(address: string): string {
  return address.replace(/^https:\/\/(www\.)?/, "");
}

const cleanAddress = asShownInAddressBar(shots.addressWithPlainlink);
const trackedAddress = asShownInAddressBar(shots.addressWithoutPlainlink);
const trackingTag = trackedAddress.slice(cleanAddress.length);
if (!trackedAddress.startsWith(cleanAddress) || !trackingTag.startsWith("?fbclid=")) {
  throw new Error("make-promo-videos: Plainlink did not clean the story's link; is dist/ built?");
}

/** The address field and the page under it, on the wide and the upright stage. */
interface StageLayout {
  readonly captionTop: number;
  readonly address: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly fontSize: number;
    readonly lineHeight: number;
    /** The tag goes on a line of its own where the whole address would be too small to read. */
    readonly isTagOnOwnLine: boolean;
  };
  readonly page: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
    readonly pictureWidth: number;
  };
}

const wideLayout: StageLayout = {
  captionTop: 52,
  address: {
    left: 60,
    top: 230,
    width: 1160,
    fontSize: 50,
    lineHeight: 130,
    isTagOnOwnLine: false,
  },
  page: { left: 260, top: 440, width: 760, height: 300, pictureWidth: 760 },
};
const uprightLayout: StageLayout = {
  captionTop: 170,
  address: { left: 30, top: 350, width: 660, fontSize: 47, lineHeight: 110, isTagOnOwnLine: true },
  page: { left: 30, top: 510, width: 660, height: 343, pictureWidth: 660 },
};
const addressPadding = 38;
/** How wide one character of the address is, as a part of its font size: the font is monospaced. */
const characterWidthOfFontSize = 0.602;

/** Where the tag stands on the stage: what the blade crosses. */
function tagBoxOf({ address }: StageLayout): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  const characterWidth = address.fontSize * characterWidthOfFontSize;
  const charactersBefore = address.isTagOnOwnLine ? 0 : cleanAddress.length;
  return {
    left: address.left + addressPadding + charactersBefore * characterWidth,
    top: address.top + (address.isTagOnOwnLine ? address.lineHeight : 0),
    width: trackingTag.length * characterWidth,
    height: address.lineHeight,
  };
}

/** A caption at the top of its scene. */
function captionHtml(id: string, text: string, layout: StageLayout): string {
  return `<div class="at centered caption pop" id="${id}" style="top:${layout.captionTop}px">${text}</div>`;
}

/** The address, large, its tag in a span of its own. */
function addressHtml(sceneName: string): string {
  return `<div class="at address" id="${sceneName}-address"><span>${cleanAddress}</span><span class="tag" id="${sceneName}-tag">${trackingTag}</span></div>`;
}

/** The styles both stages share. */
function stageCssOf(layout: StageLayout): string {
  const { address } = layout;
  const lineCount = address.isTagOnOwnLine ? 2 : 1;
  const tagHeight = address.lineHeight * 0.66;
  return `
  .window { background: #fff; }
  .address { left: ${address.left}px; top: ${address.top}px; width: ${address.width}px;
    height: ${address.lineHeight * lineCount}px; padding: 0 ${addressPadding}px; border-radius: 22px;
    background: #fff; box-shadow: 0 24px 60px rgba(40, 36, 28, .16); white-space: pre; color: ${inkColor};
    font: 600 ${address.fontSize}px/${address.lineHeight}px ui-monospace, "SF Mono", Menlo, "DejaVu Sans Mono", monospace; }
  .address span:first-child { ${address.isTagOnOwnLine ? "display: block;" : ""} }
  .tag { display: inline-block; height: ${tagHeight}px; line-height: ${tagHeight}px; border-radius: 12px; }
  /* The tag is still lit from the scene before, both halves of it. */
  #cut .tag { background: ${tagGround}; color: ${tagColor}; }
  .note { font-size: 40px; font-weight: 700; }
  .post { left: 330px; top: 160px; width: 620px; height: 500px; }
  .post-author { display: flex; align-items: center; gap: 16px; padding: 22px 26px; font-size: 28px; font-weight: 700; }
  .post-author i { width: 54px; height: 54px; border-radius: 50%; background: #5d8799; }
  .post-picture { height: 240px; background: linear-gradient(160deg, #cfe3ea, #8fb3c2 60%, #5d8799); }
  .post-link { height: 160px; padding: 22px 26px; font-size: 36px; font-weight: 700; background: #f1f3f5; }
  .post-link small { display: block; margin-bottom: 6px; font-size: 24px; font-weight: 500; color: ${mutedColor}; }
  .pointer { position: absolute; left: 0; top: 0; opacity: 0; z-index: 10; }
  .pointer svg { display: block; width: 48px; height: 66px; filter: drop-shadow(0 3px 4px rgba(0,0,0,.35)); }`;
}

/** The popup in the trailer's last scene, from its top to just under the name it removed. */
const popupWidth = 720;
const popupScale = popupWidth / shots.popupSize.width;
const removedNameRow = shots.removedNameRows[0] ?? { top: 0, height: 0 };

/** Wraps a video's scenes in its page, with the corner icon and the end card. */
function stageHtmlOf(scenesHtml: string, layout: StageLayout, isUpright: boolean): string {
  const size = isUpright ? uprightStageSize : stageSize;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
  ${familyFontFaceCss(repositoryRoot)}${familyStageCss(size.width, size.height)}${stageCssOf(layout)}
  </style></head><body>${cornerIconHtml(brand)}${scenesHtml}${endCardHtml(brand, isUpright)}
  <div class="at" style="left:0;right:0;bottom:0;height:10px;background:${accentColor};z-index:20"></div>
  </body></html>`;
}

/** The scene where the tag is cut off and the page still comes; its captions differ per video. */
function cutSceneHtml(captionsHtml: string, layout: StageLayout): string {
  const { page } = layout;
  return `<div class="scene" id="cut">${captionsHtml}
    <div class="at window pop" id="cut-page" style="left:${page.left}px;top:${page.top}px;width:${page.width}px;height:${page.height}px">
      <img class="at" alt="" src="${dataAddressOf(shots.storyPage, "image/png")}" style="top:0;left:${(page.width - page.pictureWidth) / 2}px;width:${page.pictureWidth}px"></div>
    ${addressHtml("cut")}${subtractStrokeHtml("cut-stroke", brand, tagBoxOf(layout))}`;
}

/** Fades an element in at a time, from a little below its place if asked. */
function fadedIn(selector: string, atSeconds: number, fromBelow = 0): StageAnimation {
  return {
    selector,
    keyframes: [
      {
        at: atSeconds,
        opacity: 0,
        transform: `translateY(${fromBelow}px)`,
        easing: easings.settle,
      },
      { at: atSeconds + 0.5, opacity: 1, transform: "none" },
    ],
  };
}

/** Lights the tag up in red. */
function tagLit(atSeconds: number): StageAnimation {
  return {
    selector: "#tag-tag",
    keyframes: [
      { at: atSeconds, backgroundColor: "rgba(197,34,31,0)", color: inkColor },
      { at: atSeconds + 0.5, backgroundColor: tagGround, color: tagColor },
    ],
  };
}

/** Cuts the tag off; then the address left turns green, in a field of one line. */
function tagCutOff(bladeSeconds: number, { address }: StageLayout): StageAnimation[] {
  const settledSeconds = bladeSeconds + 0.9;
  const lineCount = address.isTagOnOwnLine ? 2 : 1;
  return [
    ...subtractAnimations("cut-stroke", bladeSeconds, ["#cut-tag"]),
    {
      selector: "#cut-address",
      keyframes: [
        { at: settledSeconds, color: inkColor, height: `${address.lineHeight * lineCount}px` },
        { at: settledSeconds + 0.4, color: accentColor, height: `${address.lineHeight}px` },
      ],
    },
  ];
}

/** One video: its stage and animations, when the blade falls, and the moments worth a still. */
interface PromoVideo {
  readonly fileName: string;
  readonly totalSeconds: number;
  readonly scale: number;
  readonly isUpright: boolean;
  readonly stageHtml: string;
  readonly animations: readonly StageAnimation[];
  readonly bladeSeconds: number;
  readonly closeSeconds: number;
  readonly stillSeconds: readonly number[];
}

/** The 30-second trailer: click, tag, cut, by itself. */
function trailerVideo(): PromoVideo {
  const totalSeconds = 30;
  const starts = { click: 0, tag: 5, cut: 11.5, auto: 19.5, close: 25 };
  const bladeSeconds = starts.cut + 1.8;
  const pressSeconds = 3.4;
  const layout = wideLayout;
  const popupHeight = (removedNameRow.top + removedNameRow.height + 10) * popupScale;
  const scenesHtml = `
  <div class="scene" id="click">${captionHtml("click-caption", "You click a link on Facebook.", layout)}
    <div class="at window post"><div class="post-author"><i></i>The Harbour Gazette</div><div class="post-picture"></div>
      <div class="post-link" id="click-link"><small>${new URL(shots.addressWithPlainlink).hostname.replace(/^www\./, "")}</small>The ferry is back</div></div>
    <div class="pointer" id="pointer"><div id="pointer-press">${pointerSvg}</div></div></div>
  <div class="scene" id="tag">${captionHtml("tag-caption", "A tracking tag comes with it.", layout)}${addressHtml("tag")}
    <div class="at centered note pop" id="tag-note" style="top:410px;color:${tagColor}">It helps Facebook follow where you go.</div></div>
  ${cutSceneHtml(captionHtml("cut-caption", "Plainlink cuts the tag off.", layout), layout)}
    <div class="at centered note pop" id="cut-note" style="top:376px;color:${accentColor}">You still get the same page.</div></div>
  <div class="scene" id="auto">${captionHtml("auto-caption", "It works by itself.", layout)}
    <div class="at window" style="left:${(stageSize.width - popupWidth) / 2}px;top:170px;width:${popupWidth}px;height:${popupHeight}px">
      <img alt="" src="${dataAddressOf(shots.popup, "image/png")}" style="width:100%">
      <div class="at" id="auto-light" style="left:0;width:100%;top:${removedNameRow.top * popupScale}px;height:${removedNameRow.height * popupScale}px;background:${brightAccentColor};mix-blend-mode:multiply;opacity:0"></div></div></div>`;
  return {
    fileName: "promo-trailer.mp4",
    totalSeconds,
    scale: 1.5,
    isUpright: false,
    stageHtml: stageHtmlOf(scenesHtml, layout, false),
    bladeSeconds,
    closeSeconds: starts.close,
    stillSeconds: [1, 4.6, 6, 11, 12.5, 13.6, 15, 19, 20.5, 24.5, 28],
    animations: [
      cornerIconShown(starts.close),
      shownPlainly("#click", starts.click, starts.tag, totalSeconds),
      shownPlainly("#tag", starts.tag, starts.cut, totalSeconds),
      shownPlainly("#cut", starts.cut, starts.auto, totalSeconds),
      shownPlainly("#auto", starts.auto, starts.close, totalSeconds),
      shownPlainly("#close", starts.close, totalSeconds, totalSeconds),
      shownPlainly("#click-caption", starts.click, totalSeconds, totalSeconds),
      shownPlainly("#tag-caption", starts.tag, totalSeconds, totalSeconds),
      shownPlainly("#cut-caption", starts.cut, totalSeconds, totalSeconds),
      shownPlainly("#auto-caption", starts.auto, totalSeconds, totalSeconds),
      pointerPath("#pointer", [
        { at: 0.6, x: 1060, y: 640, shown: true },
        { at: 2.4, x: 640, y: 590, shown: true },
        { at: starts.tag, x: 640, y: 590, shown: true },
      ]),
      pointerPresses("#pointer-press", [pressSeconds]),
      {
        selector: "#click-link",
        keyframes: [
          { at: pressSeconds, backgroundColor: "#f1f3f5" },
          { at: pressSeconds + 0.2, backgroundColor: "#bfe0f0" },
        ],
      },
      tagLit(starts.tag + 1.6),
      fadedIn("#tag-note", starts.tag + 3),
      ...tagCutOff(bladeSeconds, layout),
      fadedIn("#cut-page", bladeSeconds + 2.2, 60),
      fadedIn("#cut-note", bladeSeconds + 3.2),
      {
        selector: "#auto-light",
        keyframes: [
          { at: starts.auto + 1.8, opacity: 0 },
          { at: starts.auto + 2.3, opacity: 0.45 },
        ],
      },
      ...endCardAnimations(starts.close, true),
    ],
  };
}

/** The 15-second cut, wide or upright: the same story in three lines. */
function shortVideo(isUpright: boolean): PromoVideo {
  const totalSeconds = 15;
  const starts = { tag: 0, cut: 4, samePage: 6.6, close: 10 };
  const bladeSeconds = starts.cut + 0.6;
  const layout = isUpright ? uprightLayout : wideLayout;
  const scenesHtml = `
  <div class="scene" id="tag">${captionHtml("tag-caption", "This link carries a tracking tag.", layout)}${addressHtml("tag")}</div>
  ${cutSceneHtml(captionHtml("cut-caption", "Plainlink cuts it off.", layout) + captionHtml("same-page-caption", "You still get the same page.", layout), layout)}</div>`;
  return {
    fileName: isUpright ? "promo-short.mp4" : "promo-video.mp4",
    totalSeconds,
    scale: isUpright ? 1.5 : 1,
    isUpright,
    stageHtml: stageHtmlOf(scenesHtml, layout, isUpright),
    bladeSeconds,
    closeSeconds: starts.close,
    stillSeconds: [0, 2, 4.2, 4.8, 6.4, 9.5, 13],
    animations: [
      cornerIconShown(starts.close),
      shownPlainly("#tag", starts.tag, starts.cut, totalSeconds),
      shownPlainly("#cut", starts.cut, starts.close, totalSeconds),
      shownPlainly("#close", starts.close, totalSeconds, totalSeconds),
      shownPlainly("#tag-caption", starts.tag, totalSeconds, totalSeconds),
      shownPlainly("#cut-caption", starts.cut, starts.samePage, totalSeconds),
      shownPlainly("#same-page-caption", starts.samePage, totalSeconds, totalSeconds),
      tagLit(0.8),
      ...tagCutOff(bladeSeconds, layout),
      fadedIn("#cut-page", starts.samePage, 60),
      ...endCardAnimations(starts.close, true),
    ],
  };
}

/** The music: D major, its groove from the first beat after the cut; B minor and G before it. */
function musicWavOf(video: PromoVideo): Buffer {
  return promoMusicWav({
    totalSeconds: video.totalSeconds,
    problemSeconds: 0,
    fixSeconds: Math.ceil((video.bladeSeconds + subtractSeconds) / beatSeconds) * beatSeconds,
    closeSeconds: video.closeSeconds,
    subtractSeconds: video.bladeSeconds,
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
  });
}

for (const video of [trailerVideo(), shortVideo(false), shortVideo(true)]) {
  const filming: Filming = {
    stageHtml: video.stageHtml,
    animations: video.animations,
    totalSeconds: video.totalSeconds,
    framesPerSecond: 30,
    scale: video.scale,
    outputPath: path.join(storeDirectory, video.fileName),
    ...(video.isUpright ? { stage: uprightStageSize } : {}),
    ...(stillsDirectory === undefined ? { musicWav: musicWavOf(video) } : {}),
  };
  if (stillsDirectory !== undefined) {
    mkdirSync(stillsDirectory, { recursive: true });
    const pictures = await stills(filming, video.stillSeconds);
    pictures.forEach((picture, pictureIndex) => {
      const seconds = String(video.stillSeconds[pictureIndex]).padStart(4, "0");
      writeFileSync(path.join(stillsDirectory, `${video.fileName}-${seconds}.png`), picture);
    });
    continue;
  }
  await film(filming);
  console.log(`make-promo-videos: store/${video.fileName}`);
}
