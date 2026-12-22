/**
 * Every message Plainlink shows, in English with a note for translators, and in Spanish,
 * German and French. `$1`, `$2` are filled in at run time. The type makes a language missing a
 * message fail to compile, and tests/i18n.test.ts checks each keeps the same substitutions. The
 * build writes the browsers' `_locales/<language>/messages.json` from this file.
 */

/** One English message and what it is for. */
interface EnglishMessage {
  readonly message: string;
  readonly description: string;
}

/** The English messages: the source every translation follows. */
export const englishMessages = {
  extensionName: { message: "Plainlink", description: "The extension's name" },
  extensionDescription: {
    message: "Removes tracking from every link before it loads. Nothing leaves your browser.",
    description: "The extension's one-line description in the browser and the stores",
  },
  commandCopyPageLink: {
    message: "Copy the clean link of this page",
    description: "The keyboard shortcut's description",
  },
  menuCopyCleanLink: { message: "Copy clean link", description: "Menu item on a link" },
  menuCopyWithCleanLinks: {
    message: "Copy with clean links",
    description: "Menu item on selected text",
  },
  menuCopyPageLink: {
    message: "Copy clean link of this page",
    description: "Menu item on the page, and the popup's button",
  },
  popupTitle: { message: "Plainlink", description: "The popup's heading" },
  settingsTitle: { message: "Plainlink settings", description: "The settings page's heading" },
  pausedNotice: {
    message: "Paused: Plainlink is not cleaning anything.",
    description: "Shown while cleaning is paused everywhere",
  },
  notAWebPage: {
    message: "Plainlink works on web pages only.",
    description: "The popup on a browser page",
  },
  allowOnSite: { message: "Allow on $1", description: "Button; $1 is a site such as shop.example" },
  notAllowedOnSite: {
    message: "Plainlink is not allowed on $1, so links here are not cleaned.",
    description: "$1 is a site",
  },
  cleanedOnThisTab: {
    message: "links cleaned on this tab",
    description: "After a number, such as 3",
  },
  oneCleanedOnThisTab: { message: "link cleaned on this tab", description: "After the number 1" },
  nothingCleanedYet: {
    message: "No tracking found on this tab yet. Links are cleaned as you open them.",
    description: "The popup before anything was cleaned on this tab",
  },
  campaignTag: {
    message: "Campaign tag",
    description:
      "Under a removed name such as utm_source: a label a marketer adds to a link; two short words",
  },
  removedCount: { message: "×$1", description: "How many times a name was removed; $1 a number" },
  keepHere: { message: "Keep here", description: "Button: keep this parameter on this site" },
  keptOnSite: { message: "Kept on $1:", description: "Heading of a list; $1 a site" },
  removeAgain: { message: "Remove again", description: "Button: stop keeping a parameter" },
  stuckInRedirects: {
    message:
      "$1 puts its tracker back each time, so the page cannot load. Turn Plainlink off for this site, then open the link again.",
    description: "The popup on a page that redirects without end; $1 a site",
  },
  letThroughHere: {
    message: "$1 does not load without its tracker, so Plainlink let it through on this tab.",
    description: "The popup on a site that puts its tracker back each time; $1 a site",
  },
  offOnSites: { message: "Off on $1.", description: "$1 one or more sites" },
  reopenLink: {
    message: "Open the link again to load it as it was.",
    description:
      "After a site is turned off or a parameter kept: the page that is open was already cleaned",
  },
  turnOnFor: { message: "Turn on for $1", description: "Button; $1 one or more sites" },
  turnOffFor: { message: "Turn off for $1", description: "Button; $1 a site" },
  copied: { message: "Copied.", description: "After a copy" },
  clipboardRefused: {
    message: "The clipboard refused the link.",
    description: "After a copy that failed",
  },
  lifetimeCleaned: {
    message: "links cleaned since you installed Plainlink",
    description: "After a number, such as 1,284",
  },
  oneLifetimeCleaned: {
    message: "link cleaned since you installed Plainlink",
    description: "After the number 1",
  },
  pauseEverywhere: { message: "Pause everywhere", description: "Button" },
  resumeCleaning: { message: "Resume cleaning", description: "Button" },
  showCountOnButton: {
    message: "Show this tab's count on the button",
    description: "Checkbox: the number on the toolbar button",
  },
  markPaidLinks: {
    message: "Mark links that pay the writer a commission",
    description: "Checkbox on the settings page: Paid Link's marks on pages",
  },
  paidMark: {
    message: "Paid",
    description: "The small mark shown after an affiliate link on a page; one short word",
  },
  paidMarkHover: {
    message: "The writer earns a commission if you buy through this link ($1).",
    description: "Shown when hovering the Paid mark; $1 is a program such as Amazon Associates",
  },
  paidMarkSpoken: {
    message: "Paid link, $1",
    description: "What a screen reader says after an affiliate link; $1 is a program",
  },
  paidLinksOnPage: {
    message: "Paid links on this page: $1",
    description: "Popup line; $1 is a number",
  },
  addressTrimmedFor: {
    message: "On this tab, shortened the page address in reports to: $1.",
    description:
      "Popup; $1 the trackers whose reports held only the site's name, such as Google Analytics",
  },
  secretLinkHeading: {
    message: "This link may work like a password",
    description: "Question on a link scanner; heading",
  },
  secretLinkWhy: {
    message:
      "Others may be able to see what is scanned on $1, and use this link themselves. The part that works like a key:",
    description: "Question on a link scanner; $1 the scanner's site; the part follows",
  },
  secretLinkSiteOnly: {
    message: "Scan only the site's address",
    description: "Question on a link scanner; button: puts in https://site.example/ alone",
  },
  secretLinkWhole: {
    message: "Put in the whole link",
    description: "Question on a link scanner; button",
  },
  secretLinkCancel: { message: "Cancel", description: "Question on a link scanner; button" },
  sponsoredBySite: {
    message: "Marked sponsored by this site",
    description: "The program named for a link the page itself labels sponsored",
  },
  alsoRemoveEverywhere: {
    message: "Also remove everywhere",
    description: "Heading of the user's own parameter names",
  },
  customNamesHint: {
    message:
      "Does a link still carry a tracking name? Add it, and Plainlink removes it from every link.",
    description: "Under that heading, above an input",
  },
  remove: { message: "Remove", description: "Button" },
  parameterNamePlaceholder: { message: "parameter name", description: "Input placeholder" },
  parameterNameLabel: {
    message: "A parameter name to remove everywhere",
    description: "Screen reader label of the input",
  },
  add: { message: "Add", description: "Button" },
  exportSettings: { message: "Export settings", description: "Button" },
  settingsFile: {
    message: "Move your settings",
    description: "Heading above the export and import controls",
  },
  openSettingsPage: {
    message: "Settings",
    description: "Button that opens the settings page",
  },
  importSettingsLabel: { message: "Import settings:", description: "Label before a file picker" },
  importSettingsFileLabel: {
    message: "Import settings from a file",
    description: "Screen reader label of the file picker",
  },
  reportProblem: { message: "Report a problem", description: "Link to the project's issue forms" },
  howItWorks: { message: "How it works", description: "Popup foot link to the welcome page" },
  privacy: { message: "Privacy", description: "Popup foot link to the privacy policy" },
  replaceSettings: { message: "Replace my settings with these", description: "Button" },
  settingsReplaced: { message: "Your settings were replaced.", description: "After an import" },
  fileHolds: {
    message: "This file holds: $1.",
    description: "$1 lists the sites and parameters in an imported file",
  },
  testALink: { message: "Test a link", description: "Heading" },
  pasteALink: { message: "Paste a link", description: "Input placeholder" },
  linkToTest: { message: "A link to test", description: "Screen reader label of the input" },
  test: { message: "Test", description: "Button" },
  notAWebLink: {
    message: "That is not a web link (http or https).",
    description: "Test a link: refused",
  },
  nothingRemoved: { message: "Nothing removed.", description: "Test a link: result" },
  removedNames: {
    message: "Removed: $1.",
    description: "Test a link: result; $1 parameter names",
  },
  alsoSkipsRedirect: {
    message: "It also skips a redirect or shortens the link.",
    description: "Test a link: result",
  },
  shortLinkHides: {
    message:
      "This is a short link: it hides where it goes until you open it. Plainlink cleans the address it leads to as it opens.",
    description: "Test a link: result for a link such as bit.ly/abc",
  },
  sitesTurnedOff: { message: "Sites turned off", description: "Heading" },
  turnOn: { message: "Turn on", description: "Button" },
  none: { message: "None.", description: "An empty list" },
  parametersKeptOnASite: { message: "Parameters kept on a site", description: "Heading" },
  nameOnSite: { message: "$1 on $2", description: "$1 a parameter name, $2 a site" },
  welcomeTitle: { message: "Plainlink is on", description: "Welcome page heading" },
  welcomeIntro: {
    message:
      "From now on, tracking is removed from every link you open, before the request leaves your browser. There is nothing to set up.",
    description: "Welcome page",
  },
  welcomeTryHeading: {
    message: "See it work",
    description: "Welcome page heading over an example link",
  },
  welcomeTry: {
    message:
      "This link carries two trackers. Open it and look at the address bar: they are gone before the page loads. Then click Plainlink's button in the toolbar to see what was removed.",
    description:
      "Welcome page, under an example address whose tracking parameters are struck through",
  },
  welcomeTryButton: {
    message: "Open the example link",
    description: "Button that opens the example link",
  },
  welcomePin: {
    message: "No button? Click the puzzle piece in the toolbar, then the pin beside Plainlink.",
    description: "Welcome page: how to find the toolbar button",
  },
  welcomeWhatHeading: { message: "What it does", description: "Welcome page heading" },
  welcomeWhatClean: {
    message:
      "Removes tracking parameters such as utm_source and fbclid, so the address bar stays clean.",
    description: "Welcome page",
  },
  welcomeWhatSkip: {
    message: "Skips redirect wrappers and AMP pages, and shortens Amazon product links.",
    description: "Welcome page",
  },
  welcomeWhatCopy: {
    message: "Right-click a link, the page or selected text to copy it clean.",
    description: "Welcome page",
  },
  welcomeShortcut: {
    message: "Shortcut for the page: $1.",
    description: "Welcome page, after how to copy; $1 is a key combination such as Alt+Shift+L",
  },
  welcomeWhatPaid: {
    message:
      "Marks links that pay the writer a commission, so you know who is paid for a pick. The link still works and the writer is still paid.",
    description: "Welcome page",
  },
  welcomeWhatAddress: {
    message:
      "Cuts the page address down to the site's name in reports to Google Analytics, Google Ads, Meta Pixel, Microsoft Advertising and Yandex Metrica.",
    description: "Welcome page",
  },
  welcomeWhatScanner: {
    message:
      "Asks first when you paste a link that works like a password into a public link scanner.",
    description: "Welcome page",
  },
  welcomeWhyHeading: {
    message: "Why it asks to read and change data on all sites",
    description: "Welcome page heading",
  },
  welcomeWhy: {
    message:
      "Tracking can sit in a link to any site, so the cleaning rules have to apply to every page you open. Plainlink looks only at links, page addresses and text you copy or paste into a link scanner, and sends nothing anywhere: no account, no analytics, no remote rules.",
    description: "Welcome page",
  },
  welcomeBrokeHeading: { message: "If a site breaks", description: "Welcome page heading" },
  welcomeBroke: {
    message:
      "Open Plainlink from the toolbar and turn it off for that site, or keep just the one parameter the site needs.",
    description: "Welcome page",
  },
  welcomeOpenSettings: { message: "Open the settings", description: "Welcome page button" },
  refusalTypeAName: { message: "Type a parameter name first.", description: "Refusal" },
  refusalNotAName: {
    message: "$1 is not a parameter name: use letters, digits, - _ and . only.",
    description: "Refusal; $1 what the user typed",
  },
  refusalTooCommon: {
    message: "$1 is used by many sites to work, so it cannot be removed everywhere.",
    description: "Refusal; $1 a parameter name such as id",
  },
  refusalBuiltIn: {
    message: "$1 is already removed everywhere.",
    description: "Refusal; $1 a parameter name",
  },
  refusalOnYourList: {
    message: "$1 is already on your list.",
    description: "Refusal; $1 a parameter name",
  },
  refusalListFull: {
    message: "Your list is full at $1 names; remove one first.",
    description: "Refusal; $1 a number",
  },
  fileNotSettings: {
    message: "This is not a Plainlink settings file.",
    description: "Import refused",
  },
  fileOtherVersion: {
    message: "This settings file is from another version of Plainlink.",
    description: "Import refused",
  },
  fileNoSettings: {
    message: "This settings file holds no settings.",
    description: "Import refused",
  },
  fileUnknownContent: {
    message: "This settings file holds something Plainlink does not know. Nothing was changed.",
    description: "Import refused",
  },
  fileWouldDrop: {
    message:
      "This settings file holds a site or a parameter Plainlink would not keep, or more than it allows. Nothing was changed.",
    description: "Import refused",
  },
  summaryNoSiteOff: { message: "no site turned off", description: "Import summary part" },
  summarySitesOff: {
    message: "turned off on $1",
    description: "Import summary part; $1 a list of sites",
  },
  summaryNoKept: { message: "no parameter kept", description: "Import summary part" },
  summaryKept: {
    message: "$1 kept on $2",
    description: "Import summary part; $1 parameter names, $2 a site",
  },
  summaryNoOwn: { message: "no parameter of your own", description: "Import summary part" },
  summaryOwn: {
    message: "$1 removed everywhere",
    description: "Import summary part; $1 parameter names",
  },
} as const satisfies Record<string, EnglishMessage>;

/** The key of a message. */
export type MessageKey = keyof typeof englishMessages;

/** A translation: every message, nothing more. */
type Translation = { readonly [Key in MessageKey]: string };

/** Spanish. */
const spanishMessages: Translation = {
  extensionName: "Plainlink",
  extensionDescription:
    "Quita el rastreo de cada enlace antes de que cargue. Nada sale de tu navegador.",
  commandCopyPageLink: "Copiar el enlace limpio de esta página",
  menuCopyCleanLink: "Copiar enlace limpio",
  menuCopyWithCleanLinks: "Copiar con enlaces limpios",
  menuCopyPageLink: "Copiar el enlace limpio de esta página",
  popupTitle: "Plainlink",
  settingsTitle: "Ajustes de Plainlink",
  pausedNotice: "En pausa: Plainlink no está limpiando nada.",
  notAWebPage: "Plainlink solo funciona en páginas web.",
  allowOnSite: "Permitir en $1",
  notAllowedOnSite: "Plainlink no tiene permiso en $1, así que aquí no se limpian los enlaces.",
  cleanedOnThisTab: "enlaces limpiados en esta pestaña",
  oneCleanedOnThisTab: "enlace limpiado en esta pestaña",
  nothingCleanedYet:
    "Todavía no se ha encontrado rastreo en esta pestaña. Los enlaces se limpian al abrirlos.",
  campaignTag: "Etiqueta de campaña",
  removedCount: "×$1",
  keepHere: "Mantener aquí",
  keptOnSite: "Se mantienen en $1:",
  removeAgain: "Volver a quitar",
  stuckInRedirects:
    "$1 vuelve a poner su rastreador cada vez, así que la página no puede cargar. Desactiva Plainlink en este sitio y vuelve a abrir el enlace.",
  letThroughHere:
    "$1 no carga sin su rastreador, así que Plainlink lo ha dejado pasar en esta pestaña.",
  offOnSites: "Desactivado en $1.",
  reopenLink: "Vuelve a abrir el enlace para cargarlo como estaba.",
  turnOnFor: "Activar en $1",
  turnOffFor: "Desactivar en $1",
  copied: "Copiado.",
  clipboardRefused: "El portapapeles ha rechazado el enlace.",
  lifetimeCleaned: "enlaces limpiados desde que instalaste Plainlink",
  oneLifetimeCleaned: "enlace limpiado desde que instalaste Plainlink",
  pauseEverywhere: "Pausar en todas partes",
  resumeCleaning: "Reanudar la limpieza",
  showCountOnButton: "Mostrar el recuento de esta pestaña en el botón",
  markPaidLinks: "Marcar los enlaces que pagan una comisión a quien escribe",
  paidMark: "Comisión",
  paidMarkHover: "Quien escribe gana una comisión si compras con este enlace ($1).",
  paidMarkSpoken: "Enlace con comisión, $1",
  paidLinksOnPage: "Enlaces con comisión en esta página: $1",
  addressTrimmedFor:
    "En esta pestaña se ha acortado la dirección de la página en los informes a: $1.",
  secretLinkHeading: "Puede que este enlace funcione como una contraseña",
  secretLinkWhy:
    "Es posible que otras personas vean lo que se analiza en $1 y usen este enlace. La parte que funciona como una llave:",
  secretLinkSiteOnly: "Analizar solo la dirección del sitio",
  secretLinkWhole: "Poner el enlace completo",
  secretLinkCancel: "Cancelar",
  sponsoredBySite: "Marcado como patrocinado por este sitio",
  alsoRemoveEverywhere: "Quitar también en todas partes",
  customNamesHint:
    "¿Un enlace todavía lleva un nombre de rastreo? Añádelo y Plainlink lo quitará de todos los enlaces.",
  remove: "Quitar",
  parameterNamePlaceholder: "nombre del parámetro",
  parameterNameLabel: "Un nombre de parámetro que quitar en todas partes",
  add: "Añadir",
  exportSettings: "Exportar ajustes",
  settingsFile: "Llevar tus ajustes a otro equipo",
  openSettingsPage: "Ajustes",
  importSettingsLabel: "Importar ajustes:",
  importSettingsFileLabel: "Importar ajustes desde un archivo",
  reportProblem: "Informar de un problema",
  howItWorks: "Cómo funciona",
  privacy: "Privacidad",
  replaceSettings: "Sustituir mis ajustes por estos",
  settingsReplaced: "Tus ajustes se han sustituido.",
  fileHolds: "Este archivo contiene: $1.",
  testALink: "Probar un enlace",
  pasteALink: "Pega un enlace",
  linkToTest: "Un enlace que probar",
  test: "Probar",
  notAWebLink: "Eso no es un enlace web (http o https).",
  nothingRemoved: "No se ha quitado nada.",
  removedNames: "Quitado: $1.",
  alsoSkipsRedirect: "Además, se salta una redirección o se acorta el enlace.",
  shortLinkHides:
    "Este es un enlace corto: oculta adónde lleva hasta que lo abres. Plainlink limpia la dirección de destino al abrirse.",
  sitesTurnedOff: "Sitios desactivados",
  turnOn: "Activar",
  none: "Ninguno.",
  parametersKeptOnASite: "Parámetros que se mantienen en un sitio",
  nameOnSite: "$1 en $2",
  welcomeTitle: "Plainlink está activado",
  welcomeIntro:
    "A partir de ahora se quita el rastreo de cada enlace que abras, antes de que la petición salga del navegador. No hay nada que configurar.",
  welcomeTryHeading: "Míralo funcionar",
  welcomeTry:
    "Este enlace lleva dos rastreadores. Ábrelo y mira la barra de direcciones: desaparecen antes de que cargue la página. Después haz clic en el botón de Plainlink en la barra de herramientas para ver qué se ha quitado.",
  welcomeTryButton: "Abrir el enlace de ejemplo",
  welcomePin:
    "¿No ves el botón? Haz clic en la pieza de puzle de la barra de herramientas y luego en la chincheta junto a Plainlink.",
  welcomeWhatHeading: "Qué hace",
  welcomeWhatClean:
    "Quita parámetros de rastreo como utm_source y fbclid, para que la barra de direcciones quede limpia.",
  welcomeWhatSkip:
    "Se salta las redirecciones intermedias y las páginas AMP, y acorta los enlaces de productos de Amazon.",
  welcomeWhatCopy:
    "Haz clic derecho en un enlace, en la página o en un texto seleccionado para copiarlo limpio.",
  welcomeShortcut: "Atajo para la página: $1.",
  welcomeWhatPaid:
    "Marca los enlaces que pagan una comisión a quien escribe, para que sepas quién cobra por una recomendación. El enlace sigue funcionando y quien escribe sigue cobrando.",
  welcomeWhatAddress:
    "Reduce la dirección de la página al nombre del sitio en los informes a Google Analytics, Google Ads, Meta Pixel, Microsoft Advertising y Yandex Metrica.",
  welcomeWhatScanner:
    "Pregunta antes cuando pegas un enlace que funciona como una contraseña en un analizador público de enlaces.",
  welcomeWhyHeading: "Por qué pide leer y cambiar datos en todos los sitios",
  welcomeWhy:
    "El rastreo puede ir en un enlace a cualquier sitio, así que las reglas de limpieza tienen que aplicarse a cada página que abras. Plainlink solo mira los enlaces, las direcciones de las páginas y el texto que copias o pegas en un analizador de enlaces, y no envía nada a ninguna parte: sin cuenta, sin analítica, sin reglas remotas.",
  welcomeBrokeHeading: "Si un sitio deja de funcionar",
  welcomeBroke:
    "Abre Plainlink desde la barra de herramientas y desactívalo en ese sitio, o mantén solo el parámetro que ese sitio necesita.",
  welcomeOpenSettings: "Abrir los ajustes",
  refusalTypeAName: "Escribe primero un nombre de parámetro.",
  refusalNotAName: "$1 no es un nombre de parámetro: usa solo letras, números, - _ y .",
  refusalTooCommon:
    "Muchos sitios necesitan $1 para funcionar, así que no se puede quitar en todas partes.",
  refusalBuiltIn: "$1 ya se quita en todas partes.",
  refusalOnYourList: "$1 ya está en tu lista.",
  refusalListFull: "Tu lista está llena con $1 nombres; quita uno primero.",
  fileNotSettings: "Esto no es un archivo de ajustes de Plainlink.",
  fileOtherVersion: "Este archivo de ajustes es de otra versión de Plainlink.",
  fileNoSettings: "Este archivo de ajustes no contiene ajustes.",
  fileUnknownContent:
    "Este archivo de ajustes contiene algo que Plainlink no conoce. No se ha cambiado nada.",
  fileWouldDrop:
    "Este archivo de ajustes contiene un sitio o un parámetro que Plainlink no conservaría, o más de lo que permite. No se ha cambiado nada.",
  summaryNoSiteOff: "ningún sitio desactivado",
  summarySitesOff: "desactivado en $1",
  summaryNoKept: "ningún parámetro mantenido",
  summaryKept: "$1 mantenido en $2",
  summaryNoOwn: "ningún parámetro propio",
  summaryOwn: "$1 quitado en todas partes",
};

/** German. */
const germanMessages: Translation = {
  extensionName: "Plainlink",
  extensionDescription:
    "Entfernt Tracking aus jedem Link, bevor er lädt. Nichts verlässt deinen Browser.",
  commandCopyPageLink: "Bereinigten Link dieser Seite kopieren",
  menuCopyCleanLink: "Bereinigten Link kopieren",
  menuCopyWithCleanLinks: "Mit bereinigten Links kopieren",
  menuCopyPageLink: "Bereinigten Link dieser Seite kopieren",
  popupTitle: "Plainlink",
  settingsTitle: "Plainlink-Einstellungen",
  pausedNotice: "Pausiert: Plainlink bereinigt gerade nichts.",
  notAWebPage: "Plainlink funktioniert nur auf Webseiten.",
  allowOnSite: "Auf $1 erlauben",
  notAllowedOnSite: "Plainlink ist auf $1 nicht erlaubt, daher werden Links hier nicht bereinigt.",
  cleanedOnThisTab: "Links in diesem Tab bereinigt",
  oneCleanedOnThisTab: "Link in diesem Tab bereinigt",
  nothingCleanedYet:
    "In diesem Tab wurde noch kein Tracking gefunden. Links werden beim Öffnen bereinigt.",
  campaignTag: "Kampagnen-Tag",
  removedCount: "×$1",
  keepHere: "Hier behalten",
  keptOnSite: "Auf $1 behalten:",
  removeAgain: "Wieder entfernen",
  stuckInRedirects:
    "$1 setzt seinen Tracker jedes Mal wieder ein, daher kann die Seite nicht laden. Schalte Plainlink für diese Website aus und öffne den Link erneut.",
  letThroughHere:
    "$1 lädt nicht ohne seinen Tracker, daher hat Plainlink ihn in diesem Tab durchgelassen.",
  offOnSites: "Ausgeschaltet auf $1.",
  reopenLink: "Öffne den Link erneut, um ihn unverändert zu laden.",
  turnOnFor: "Für $1 einschalten",
  turnOffFor: "Für $1 ausschalten",
  copied: "Kopiert.",
  clipboardRefused: "Die Zwischenablage hat den Link abgelehnt.",
  lifetimeCleaned: "Links bereinigt, seit du Plainlink installiert hast",
  oneLifetimeCleaned: "Link bereinigt, seit du Plainlink installiert hast",
  pauseEverywhere: "Überall pausieren",
  resumeCleaning: "Bereinigen fortsetzen",
  showCountOnButton: "Anzahl dieses Tabs auf der Schaltfläche zeigen",
  markPaidLinks: "Links markieren, die dem Autor eine Provision zahlen",
  paidMark: "Provision",
  paidMarkHover: "Der Autor erhält eine Provision, wenn du über diesen Link kaufst ($1).",
  paidMarkSpoken: "Provisionslink, $1",
  paidLinksOnPage: "Provisionslinks auf dieser Seite: $1",
  addressTrimmedFor: "In diesem Tab wurde die Seitenadresse gekürzt, in Meldungen an: $1.",
  secretLinkHeading: "Dieser Link funktioniert vielleicht wie ein Passwort",
  secretLinkWhy:
    "Andere können möglicherweise sehen, was auf $1 gescannt wird, und diesen Link selbst benutzen. Der Teil, der wie ein Schlüssel funktioniert:",
  secretLinkSiteOnly: "Nur die Adresse der Website scannen",
  secretLinkWhole: "Den ganzen Link einfügen",
  secretLinkCancel: "Abbrechen",
  sponsoredBySite: "Von dieser Website als gesponsert markiert",
  alsoRemoveEverywhere: "Außerdem überall entfernen",
  customNamesHint:
    "Enthält ein Link noch einen Tracking-Namen? Füge ihn hinzu, und Plainlink entfernt ihn aus jedem Link.",
  remove: "Entfernen",
  parameterNamePlaceholder: "Parametername",
  parameterNameLabel: "Ein Parametername, der überall entfernt wird",
  add: "Hinzufügen",
  exportSettings: "Einstellungen exportieren",
  settingsFile: "Einstellungen übertragen",
  openSettingsPage: "Einstellungen",
  importSettingsLabel: "Einstellungen importieren:",
  importSettingsFileLabel: "Einstellungen aus einer Datei importieren",
  reportProblem: "Problem melden",
  howItWorks: "So funktioniert es",
  privacy: "Datenschutz",
  replaceSettings: "Meine Einstellungen durch diese ersetzen",
  settingsReplaced: "Deine Einstellungen wurden ersetzt.",
  fileHolds: "Diese Datei enthält: $1.",
  testALink: "Link testen",
  pasteALink: "Link einfügen",
  linkToTest: "Ein Link zum Testen",
  test: "Testen",
  notAWebLink: "Das ist kein Weblink (http oder https).",
  nothingRemoved: "Nichts entfernt.",
  removedNames: "Entfernt: $1.",
  alsoSkipsRedirect: "Außerdem wird eine Weiterleitung übersprungen oder der Link gekürzt.",
  shortLinkHides:
    "Das ist ein Kurzlink: Er verrät sein Ziel erst beim Öffnen. Plainlink bereinigt die Zieladresse, während sie geöffnet wird.",
  sitesTurnedOff: "Ausgeschaltete Websites",
  turnOn: "Einschalten",
  none: "Keine.",
  parametersKeptOnASite: "Auf einer Website behaltene Parameter",
  nameOnSite: "$1 auf $2",
  welcomeTitle: "Plainlink ist aktiv",
  welcomeIntro:
    "Ab jetzt wird Tracking aus jedem Link entfernt, den du öffnest, bevor die Anfrage deinen Browser verlässt. Es gibt nichts einzurichten.",
  welcomeTryHeading: "Sieh es in Aktion",
  welcomeTry:
    "Dieser Link enthält zwei Tracker. Öffne ihn und sieh in die Adressleiste: Sie sind weg, bevor die Seite lädt. Klicke danach auf die Plainlink-Schaltfläche in der Symbolleiste, um zu sehen, was entfernt wurde.",
  welcomeTryButton: "Beispiellink öffnen",
  welcomePin:
    "Keine Schaltfläche zu sehen? Klicke auf das Puzzleteil in der Symbolleiste und dann auf die Stecknadel neben Plainlink.",
  welcomeWhatHeading: "Was es tut",
  welcomeWhatClean:
    "Entfernt Tracking-Parameter wie utm_source und fbclid, damit die Adressleiste sauber bleibt.",
  welcomeWhatSkip: "Überspringt Weiterleitungen und AMP-Seiten und kürzt Amazon-Produktlinks.",
  welcomeWhatCopy:
    "Klicke mit der rechten Maustaste auf einen Link, die Seite oder markierten Text, um ihn bereinigt zu kopieren.",
  welcomeShortcut: "Tastenkürzel für die Seite: $1.",
  welcomeWhatPaid:
    "Markiert Links, die dem Autor eine Provision zahlen, damit du weißt, wer an einer Empfehlung verdient. Der Link funktioniert weiter, und der Autor wird weiter bezahlt.",
  welcomeWhatAddress:
    "Kürzt die Seitenadresse in Meldungen an Google Analytics, Google Ads, Meta Pixel, Microsoft Advertising und Yandex Metrica auf den Namen der Website.",
  welcomeWhatScanner:
    "Fragt nach, wenn du einen Link, der wie ein Passwort funktioniert, in einen öffentlichen Link-Scanner einfügst.",
  welcomeWhyHeading: "Warum es Daten auf allen Websites lesen und ändern möchte",
  welcomeWhy:
    "Tracking kann in einem Link zu jeder Website stecken, daher müssen die Bereinigungsregeln für jede Seite gelten, die du öffnest. Plainlink sieht sich nur Links, Seitenadressen und den Text an, den du kopierst oder in einen Link-Scanner einfügst, und sendet nirgendwohin Daten: kein Konto, keine Analyse, keine Regeln aus dem Netz.",
  welcomeBrokeHeading: "Wenn eine Website nicht mehr funktioniert",
  welcomeBroke:
    "Öffne Plainlink in der Symbolleiste und schalte es für diese Website aus, oder behalte nur den einen Parameter, den die Website braucht.",
  welcomeOpenSettings: "Einstellungen öffnen",
  refusalTypeAName: "Gib zuerst einen Parameternamen ein.",
  refusalNotAName: "$1 ist kein Parametername: nur Buchstaben, Ziffern, - _ und . sind erlaubt.",
  refusalTooCommon:
    "Viele Websites brauchen $1, um zu funktionieren, daher kann es nicht überall entfernt werden.",
  refusalBuiltIn: "$1 wird bereits überall entfernt.",
  refusalOnYourList: "$1 steht bereits auf deiner Liste.",
  refusalListFull: "Deine Liste ist mit $1 Namen voll; entferne zuerst einen.",
  fileNotSettings: "Das ist keine Plainlink-Einstellungsdatei.",
  fileOtherVersion: "Diese Einstellungsdatei stammt aus einer anderen Version von Plainlink.",
  fileNoSettings: "Diese Einstellungsdatei enthält keine Einstellungen.",
  fileUnknownContent:
    "Diese Einstellungsdatei enthält etwas, das Plainlink nicht kennt. Nichts wurde geändert.",
  fileWouldDrop:
    "Diese Einstellungsdatei enthält eine Website oder einen Parameter, den Plainlink nicht übernehmen würde, oder mehr als erlaubt. Nichts wurde geändert.",
  summaryNoSiteOff: "keine Website ausgeschaltet",
  summarySitesOff: "ausgeschaltet auf $1",
  summaryNoKept: "kein Parameter behalten",
  summaryKept: "$1 behalten auf $2",
  summaryNoOwn: "kein eigener Parameter",
  summaryOwn: "$1 überall entfernt",
};

/** French. */
const frenchMessages: Translation = {
  extensionName: "Plainlink",
  extensionDescription:
    "Retire le pistage de chaque lien avant son chargement. Rien ne quitte votre navigateur.",
  commandCopyPageLink: "Copier le lien propre de cette page",
  menuCopyCleanLink: "Copier le lien propre",
  menuCopyWithCleanLinks: "Copier avec des liens propres",
  menuCopyPageLink: "Copier le lien propre de cette page",
  popupTitle: "Plainlink",
  settingsTitle: "Réglages de Plainlink",
  pausedNotice: "En pause\u00a0: Plainlink ne nettoie rien.",
  notAWebPage: "Plainlink ne fonctionne que sur les pages web.",
  allowOnSite: "Autoriser sur $1",
  notAllowedOnSite: "Plainlink n'est pas autorisé sur $1, donc les liens n'y sont pas nettoyés.",
  cleanedOnThisTab: "liens nettoyés dans cet onglet",
  oneCleanedOnThisTab: "lien nettoyé dans cet onglet",
  nothingCleanedYet:
    "Aucun pistage trouvé dans cet onglet pour l'instant. Les liens sont nettoyés quand vous les ouvrez.",
  campaignTag: "Étiquette de campagne",
  removedCount: "×$1",
  keepHere: "Garder ici",
  keptOnSite: "Gardés sur $1\u00a0:",
  removeAgain: "Retirer à nouveau",
  stuckInRedirects:
    "$1 remet son traceur à chaque fois, donc la page ne peut pas se charger. Désactivez Plainlink pour ce site, puis rouvrez le lien.",
  letThroughHere:
    "$1 ne se charge pas sans son traceur, donc Plainlink l'a laissé passer dans cet onglet.",
  offOnSites: "Désactivé sur $1.",
  reopenLink: "Rouvrez le lien pour le charger tel qu'il était.",
  turnOnFor: "Activer pour $1",
  turnOffFor: "Désactiver pour $1",
  copied: "Copié.",
  clipboardRefused: "Le presse-papiers a refusé le lien.",
  lifetimeCleaned: "liens nettoyés depuis l'installation de Plainlink",
  oneLifetimeCleaned: "lien nettoyé depuis l'installation de Plainlink",
  pauseEverywhere: "Mettre en pause partout",
  resumeCleaning: "Reprendre le nettoyage",
  showCountOnButton: "Afficher le nombre de cet onglet sur le bouton",
  markPaidLinks: "Signaler les liens qui rapportent une commission à l'auteur",
  paidMark: "Commission",
  paidMarkHover: "L'auteur touche une commission si vous achetez via ce lien ($1).",
  paidMarkSpoken: "Lien avec commission, $1",
  paidLinksOnPage: "Liens avec commission sur cette page\u00a0: $1",
  addressTrimmedFor:
    "Dans cet onglet, adresse de la page raccourcie dans les rapports à\u00a0: $1.",
  secretLinkHeading: "Ce lien fonctionne peut-être comme un mot de passe",
  secretLinkWhy:
    "D'autres personnes peuvent peut-être voir ce qui est analysé sur $1 et utiliser ce lien. La partie qui sert de clé\u00a0:",
  secretLinkSiteOnly: "Analyser seulement l'adresse du site",
  secretLinkWhole: "Mettre le lien entier",
  secretLinkCancel: "Annuler",
  sponsoredBySite: "Signalé comme sponsorisé par ce site",
  alsoRemoveEverywhere: "Retirer aussi partout",
  customNamesHint:
    "Un lien contient encore un nom de pistage\u00a0? Ajoutez-le et Plainlink le retirera de tous les liens.",
  remove: "Retirer",
  parameterNamePlaceholder: "nom du paramètre",
  parameterNameLabel: "Un nom de paramètre à retirer partout",
  add: "Ajouter",
  exportSettings: "Exporter les réglages",
  settingsFile: "Transférer vos réglages",
  openSettingsPage: "Réglages",
  importSettingsLabel: "Importer des réglages\u00a0:",
  importSettingsFileLabel: "Importer des réglages depuis un fichier",
  reportProblem: "Signaler un problème",
  howItWorks: "Comment ça marche",
  privacy: "Confidentialité",
  replaceSettings: "Remplacer mes réglages par ceux-ci",
  settingsReplaced: "Vos réglages ont été remplacés.",
  fileHolds: "Ce fichier contient\u00a0: $1.",
  testALink: "Tester un lien",
  pasteALink: "Collez un lien",
  linkToTest: "Un lien à tester",
  test: "Tester",
  notAWebLink: "Ce n'est pas un lien web (http ou https).",
  nothingRemoved: "Rien n'a été retiré.",
  removedNames: "Retiré\u00a0: $1.",
  alsoSkipsRedirect: "Plainlink évite aussi une redirection ou raccourcit le lien.",
  shortLinkHides:
    "C'est un lien court\u00a0: il cache sa destination tant que vous ne l'ouvrez pas. Plainlink nettoie l'adresse d'arrivée à l'ouverture.",
  sitesTurnedOff: "Sites désactivés",
  turnOn: "Activer",
  none: "Aucun.",
  parametersKeptOnASite: "Paramètres gardés sur un site",
  nameOnSite: "$1 sur $2",
  welcomeTitle: "Plainlink est activé",
  welcomeIntro:
    "Désormais, le pistage est retiré de chaque lien que vous ouvrez, avant que la requête ne quitte votre navigateur. Il n'y a rien à configurer.",
  welcomeTryHeading: "Voyez-le à l'œuvre",
  welcomeTry:
    "Ce lien contient deux traceurs. Ouvrez-le et regardez la barre d'adresse\u00a0: ils disparaissent avant le chargement de la page. Cliquez ensuite sur le bouton Plainlink dans la barre d'outils pour voir ce qui a été retiré.",
  welcomeTryButton: "Ouvrir le lien d'exemple",
  welcomePin:
    "Pas de bouton\u00a0? Cliquez sur la pièce de puzzle dans la barre d'outils, puis sur l'épingle à côté de Plainlink.",
  welcomeWhatHeading: "Ce qu'il fait",
  welcomeWhatClean:
    "Retire les paramètres de pistage comme utm_source et fbclid, pour que la barre d'adresse reste propre.",
  welcomeWhatSkip:
    "Évite les redirections et les pages AMP, et raccourcit les liens de produits Amazon.",
  welcomeWhatCopy:
    "Faites un clic droit sur un lien, la page ou un texte sélectionné pour le copier propre.",
  welcomeShortcut: "Raccourci pour la page\u00a0: $1.",
  welcomeWhatPaid:
    "Signale les liens qui rapportent une commission à l'auteur, pour savoir qui est payé pour une recommandation. Le lien fonctionne toujours et l'auteur est toujours payé.",
  welcomeWhatAddress:
    "Réduit l'adresse de la page au nom du site dans les rapports à Google Analytics, Google Ads, Meta Pixel, Microsoft Advertising et Yandex Metrica.",
  welcomeWhatScanner:
    "Demande d'abord quand vous collez un lien qui sert de mot de passe dans un outil public d'analyse de liens.",
  welcomeWhyHeading: "Pourquoi il demande à lire et modifier les données sur tous les sites",
  welcomeWhy:
    "Le pistage peut se trouver dans un lien vers n'importe quel site, donc les règles de nettoyage doivent s'appliquer à chaque page que vous ouvrez. Plainlink ne regarde que les liens, les adresses des pages et le texte que vous copiez ou collez dans un outil d'analyse de liens, et n'envoie rien nulle part\u00a0: pas de compte, pas de statistiques, pas de règles à distance.",
  welcomeBrokeHeading: "Si un site ne fonctionne plus",
  welcomeBroke:
    "Ouvrez Plainlink depuis la barre d'outils et désactivez-le pour ce site, ou gardez seulement le paramètre dont ce site a besoin.",
  welcomeOpenSettings: "Ouvrir les réglages",
  refusalTypeAName: "Saisissez d'abord un nom de paramètre.",
  refusalNotAName: "$1 n'est pas un nom de paramètre\u00a0: lettres, chiffres, - _ et . seulement.",
  refusalTooCommon:
    "$1 est nécessaire au fonctionnement de nombreux sites, il ne peut donc pas être retiré partout.",
  refusalBuiltIn: "$1 est déjà retiré partout.",
  refusalOnYourList: "$1 est déjà dans votre liste.",
  refusalListFull: "Votre liste est pleine avec $1 noms\u00a0; retirez-en un d'abord.",
  fileNotSettings: "Ce n'est pas un fichier de réglages de Plainlink.",
  fileOtherVersion: "Ce fichier de réglages vient d'une autre version de Plainlink.",
  fileNoSettings: "Ce fichier de réglages ne contient aucun réglage.",
  fileUnknownContent:
    "Ce fichier de réglages contient quelque chose que Plainlink ne connaît pas. Rien n'a été modifié.",
  fileWouldDrop:
    "Ce fichier de réglages contient un site ou un paramètre que Plainlink ne garderait pas, ou plus qu'il n'en permet. Rien n'a été modifié.",
  summaryNoSiteOff: "aucun site désactivé",
  summarySitesOff: "désactivé sur $1",
  summaryNoKept: "aucun paramètre gardé",
  summaryKept: "$1 gardé sur $2",
  summaryNoOwn: "aucun paramètre ajouté par vous",
  summaryOwn: "$1 retiré partout",
};

/** Every translation, by the browser's language code. */
export const translatedMessages: Readonly<Record<string, Translation>> = {
  es: spanishMessages,
  de: germanMessages,
  fr: frenchMessages,
};

/**
 * Put substitutions into a message: `$1` is the first, `$2` the second.
 *
 * @param message - The message, with `$n` holes.
 * @param substitutions - The values, in order.
 * @returns The message filled in.
 */
export function fillSubstitutions(message: string, substitutions: readonly string[]): string {
  return message.replaceAll(/\$(\d)/g, (hole, position: string) => {
    const substitution = substitutions[Number(position) - 1];
    return substitution ?? hole;
  });
}

/** Defined by the build (scripts/build.ts); absent outside one, as in the unit tests. */
declare const LINK_CLEANER_BROWSER: string | undefined;

/**
 * A message in the browser's language, with its substitutions: from `chrome.i18n` in the built
 * extension, whose `_locales/` files hold every message, and from the English source anywhere
 * else. The build drops the second branch, and the messages with it, from every script.
 *
 * @param messageKey - Which message.
 * @param substitutions - The values for `$1`, `$2`.
 * @returns The text to show.
 */
export function translate(messageKey: MessageKey, ...substitutions: string[]): string {
  return typeof LINK_CLEANER_BROWSER === "undefined"
    ? fillSubstitutions(englishMessages[messageKey].message, substitutions)
    : chrome.i18n.getMessage(messageKey, substitutions);
}
