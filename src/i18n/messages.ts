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
    message:
      "Strips tracking tags from the links you open, copy and share. Nothing leaves your device.",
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
    message: "Paused everywhere: Plainlink isn't cleaning anything.",
    description: "Shown while cleaning is paused everywhere",
  },
  notAWebPage: {
    message: "Plainlink works on web pages only.",
    description: "The popup on a browser page",
  },
  allowOnSite: {
    message: "Give access to $1",
    description: "Button; $1 is a site such as shop.example",
  },
  notAllowedOnSite: {
    message: "Plainlink has no access to $1, so links here aren't cleaned.",
    description: "$1 is a site",
  },
  cleanedOnThisTab: {
    message: "links cleaned on this tab",
    description: "After a number, such as 3",
  },
  removedCount: { message: "×$1", description: "How many times a name was removed; $1 a number" },
  keepHere: { message: "Keep here", description: "Button: keep this parameter on this site" },
  keptOnSite: { message: "Kept on $1:", description: "Heading of a list; $1 a site" },
  removeAgain: { message: "Remove again", description: "Button: stop keeping a parameter" },
  offOnSites: { message: "Off on $1.", description: "$1 one or more sites" },
  turnOnFor: { message: "Turn on for $1", description: "Button; $1 one or more sites" },
  turnOffFor: { message: "Turn off for $1", description: "Button; $1 a site" },
  copied: { message: "Copied", description: "After a copy" },
  clipboardRefused: {
    message: "Couldn't copy: Chrome blocked the clipboard. Try again.",
    description: "After a copy that failed",
  },
  lifetimeCleaned: {
    message: "links cleaned in total",
    description: "After a number, such as 1,284",
  },
  pauseEverywhere: { message: "Pause everywhere", description: "Button" },
  resumeCleaning: { message: "Resume cleaning", description: "Button" },
  showCountOnButton: {
    message: "Show the number of cleaned links on the toolbar icon",
    description: "Checkbox: the number on the toolbar button",
  },
  alsoRemoveEverywhere: {
    message: "Your own tracking tags",
    description: "Heading of the user's own parameter names",
  },
  remove: { message: "Remove", description: "Button" },
  parameterNamePlaceholder: {
    message: "tag name, such as ref_src",
    description: "Input placeholder",
  },
  parameterNameLabel: {
    message: "A tracking tag to remove on every site",
    description: "Screen reader label of the input",
  },
  add: { message: "Add", description: "Button" },
  exportSettings: { message: "Export settings", description: "Button" },
  openSettingsPage: {
    message: "More settings",
    description: "Button that opens the settings page",
  },
  importSettingsLabel: {
    message: "Import settings from a file",
    description: "Button that opens a file picker",
  },
  importSettingsFileLabel: {
    message: "Import settings from a file",
    description: "Screen reader label of the file picker",
  },
  reportProblem: {
    message: "Report a problem (opens GitHub)",
    description: "Link to the project's issue forms",
  },
  replaceSettings: { message: "Replace my settings with these", description: "Button" },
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
  sitesTurnedOff: { message: "Sites turned off", description: "Heading" },
  turnOn: { message: "Turn on", description: "Button" },
  parametersKeptOnASite: { message: "Tags you let through on a site", description: "Heading" },
  nameOnSite: { message: "$1 on $2", description: "$1 a parameter name, $2 a site" },
  welcomeTitle: { message: "Plainlink is on", description: "Welcome page heading" },
  welcomeIntro: {
    message:
      "Nothing to set up. From now on, Plainlink strips the well-known tracking tags from the links you open, before the page loads.",
    description: "Welcome page",
  },
  welcomeWhatHeading: { message: "What it does", description: "Welcome page heading" },
  welcomeWhatClean: {
    message:
      "Removes tracking tags such as utm_source and fbclid, so the address bar shows just the link.",
    description: "Welcome page",
  },
  welcomeWhatSkip: {
    message:
      "Skips the tracking detour Google, Facebook and others put in front of links, and shortens Amazon product links.",
    description: "Welcome page",
  },
  welcomeWhatCopy: {
    message: "Right-click a link, the page or selected text to copy it clean. Shortcut: $1.",
    description: "Welcome page; $1 is a key combination such as Alt+Shift+C",
  },
  welcomeWhyHeading: {
    message: "Why Chrome says it can read and change your data on all sites",
    description: "Welcome page heading",
  },
  welcomeWhy: {
    message:
      "Any website can put tracking tags in its links, so Plainlink has to work on all of them. It changes only links and the addresses you visit, and sends nothing anywhere: no account, no analytics, no remote rules.",
    description: "Welcome page",
  },
  welcomeBrokeHeading: { message: "If a site breaks", description: "Welcome page heading" },
  welcomeBroke: {
    message:
      "Click the Plainlink icon, turn it off for that site, then reload the page. Or keep just the one tag the site needs.",
    description: "Welcome page",
  },
  welcomeOpenSettings: { message: "See all settings", description: "Welcome page button" },
  refusalTypeAName: { message: "Type a tag name first.", description: "Refusal" },
  refusalNotAName: {
    message: "$1 isn't a tag name: it can't have spaces, &, =, #, ? or *.",
    description: "Refusal; $1 what the user typed",
  },
  refusalTooCommon: {
    message: "Many sites need $1 to work, so it can't be removed everywhere.",
    description: "Refusal; $1 a parameter name such as id",
  },
  refusalBuiltIn: {
    message: "Plainlink already removes $1 everywhere.",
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
    message: "This file has something Plainlink doesn't recognize, so nothing was changed.",
    description: "Import refused",
  },
  fileWouldDrop: {
    message: "This file has settings Plainlink can't use, so nothing was changed.",
    description: "Import refused",
  },
  summaryNoSiteOff: { message: "no site turned off", description: "Import summary part" },
  summarySitesOff: {
    message: "turned off on $1",
    description: "Import summary part; $1 a list of sites",
  },
  summaryNoKept: { message: "no tag let through", description: "Import summary part" },
  summaryKept: {
    message: "$1 let through on $2",
    description: "Import summary part; $1 parameter names, $2 a site",
  },
  summaryNoOwn: { message: "no tag of your own", description: "Import summary part" },
  summaryOwn: {
    message: "$1 removed everywhere",
    description: "Import summary part; $1 parameter names",
  },
  accessNotGiven: {
    message: "Access not given, so links on $1 stay as they are.",
    description: "After the user declines access; $1 a site",
  },
  statusOn: { message: "On for $1", description: "The popup's first line; $1 a site" },
  nothingCleaned: {
    message: "No tracking found on this tab yet. Links you open here are cleaned as you go.",
    description: "The popup when nothing was removed on the tab",
  },
  keepHint: {
    message: "Page not working? Keep a tag here to stop removing it on this site.",
    description: "Under the list of removed tags",
  },
  reloadToApply: {
    message: "Saved. Reload the page to apply it.",
    description: "After a change that applies from the next load",
  },
  reloadPage: { message: "Reload", description: "Button: reload the tab" },
  customNamesHint: {
    message:
      "Plainlink already removes the well-known tracking tags. Add one it misses, and it's removed on every site.",
    description: "Under the heading of the user's own tags",
  },
  sourceCode: { message: "Source code", description: "Link to the project's code" },
  privacyPolicy: { message: "Privacy policy", description: "Link to the privacy policy" },
  exportDone: {
    message: "Saved plainlink-settings.json to your downloads.",
    description: "After an export",
  },
  importDone: { message: "Your settings were replaced.", description: "After an import" },
  sectionGeneral: { message: "General", description: "Settings page heading" },
  sectionBackup: {
    message: "Back up and move your settings",
    description: "Settings page heading",
  },
  testLinkCleanLabel: { message: "Clean link:", description: "Test a link: before the result" },
  copyLink: { message: "Copy", description: "Button: copy the tested link" },
  stepRedirect: {
    message: "Skipped a tracking redirect and went straight to the real page.",
    description: "Test a link: a step",
  },
  stepAmp: {
    message: "Opened the publisher's own page instead of Google's AMP copy.",
    description: "Test a link: a step",
  },
  stepAmazon: {
    message: "Shortened the Amazon product link to just the product.",
    description: "Test a link: a step",
  },
  noSitesOff: {
    message:
      "No sites turned off. To turn one off, click the Plainlink icon on that site and choose Turn off.",
    description: "Empty list",
  },
  noTagsKept: {
    message:
      "No tags let through. To let one through, click the Plainlink icon on that site and choose Keep here.",
    description: "Empty list",
  },
  welcomeBefore: { message: "Before", description: "Welcome page: label of a link with tracking" },
  welcomeAfter: { message: "After", description: "Welcome page: label of the clean link" },
  welcomePinHeading: { message: "Pin it to your toolbar", description: "Welcome page heading" },
  welcomePin: {
    message:
      "Chrome hides new extensions under the puzzle-piece icon next to the address bar. Click it, then the pin next to Plainlink, so it's one click away.",
    description: "Welcome page",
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
    "Quita las etiquetas de rastreo de los enlaces que abres, copias y compartes. Nada sale de tu dispositivo.",
  commandCopyPageLink: "Copiar el enlace limpio de esta página",
  menuCopyCleanLink: "Copiar enlace limpio",
  menuCopyWithCleanLinks: "Copiar con enlaces limpios",
  menuCopyPageLink: "Copiar el enlace limpio de esta página",
  popupTitle: "Plainlink",
  settingsTitle: "Ajustes de Plainlink",
  pausedNotice: "En pausa en todas partes: Plainlink no está limpiando nada.",
  notAWebPage: "Plainlink solo funciona en páginas web.",
  allowOnSite: "Dar acceso a $1",
  notAllowedOnSite: "Plainlink no tiene acceso a $1, así que aquí no se limpian los enlaces.",
  cleanedOnThisTab: "enlaces limpiados en esta pestaña",
  removedCount: "×$1",
  keepHere: "Mantener aquí",
  keptOnSite: "Se mantienen en $1:",
  removeAgain: "Volver a quitar",
  offOnSites: "Desactivado en $1.",
  turnOnFor: "Activar en $1",
  turnOffFor: "Desactivar en $1",
  copied: "Copiado",
  clipboardRefused: "No se pudo copiar: Chrome bloqueó el portapapeles. Inténtalo de nuevo.",
  lifetimeCleaned: "enlaces limpiados en total",
  pauseEverywhere: "Pausar en todas partes",
  resumeCleaning: "Reanudar la limpieza",
  showCountOnButton: "Mostrar el número de enlaces limpiados en el icono de la barra",
  alsoRemoveEverywhere: "Tus propias etiquetas de rastreo",
  remove: "Quitar",
  parameterNamePlaceholder: "nombre de la etiqueta, como ref_src",
  parameterNameLabel: "Una etiqueta de rastreo que quitar en todos los sitios",
  add: "Añadir",
  exportSettings: "Exportar ajustes",
  openSettingsPage: "Más ajustes",
  importSettingsLabel: "Importar ajustes desde un archivo",
  importSettingsFileLabel: "Importar ajustes desde un archivo",
  reportProblem: "Informar de un problema (abre GitHub)",
  replaceSettings: "Sustituir mis ajustes por estos",
  fileHolds: "Este archivo contiene: $1.",
  testALink: "Probar un enlace",
  pasteALink: "Pega un enlace",
  linkToTest: "Un enlace que probar",
  test: "Probar",
  notAWebLink: "Eso no es un enlace web (http o https).",
  nothingRemoved: "No se quitó nada.",
  removedNames: "Quitado: $1.",
  sitesTurnedOff: "Sitios desactivados",
  turnOn: "Activar",
  parametersKeptOnASite: "Etiquetas que dejas pasar en un sitio",
  nameOnSite: "$1 en $2",
  welcomeTitle: "Plainlink está activado",
  welcomeIntro:
    "No hay nada que configurar. A partir de ahora, Plainlink quita las etiquetas de rastreo conocidas de los enlaces que abres, antes de que cargue la página.",
  welcomeWhatHeading: "Qué hace",
  welcomeWhatClean:
    "Quita etiquetas de rastreo como utm_source y fbclid, para que la barra de direcciones muestre solo el enlace.",
  welcomeWhatSkip:
    "Se salta el desvío de rastreo que Google, Facebook y otros ponen delante de los enlaces, y acorta los enlaces de productos de Amazon.",
  welcomeWhatCopy:
    "Haz clic derecho en un enlace, en la página o en un texto seleccionado para copiarlo limpio. Atajo: $1.",
  welcomeWhyHeading: "Por qué Chrome dice que puede leer y cambiar tus datos en todos los sitios",
  welcomeWhy:
    "Cualquier sitio web puede poner etiquetas de rastreo en sus enlaces, así que Plainlink tiene que funcionar en todos. Solo cambia enlaces y las direcciones que visitas, y no envía nada a ninguna parte: sin cuenta, sin analítica, sin reglas remotas.",
  welcomeBrokeHeading: "Si un sitio deja de funcionar",
  welcomeBroke:
    "Haz clic en el icono de Plainlink, desactívalo en ese sitio y recarga la página. O mantén solo la etiqueta que ese sitio necesita.",
  welcomeOpenSettings: "Ver todos los ajustes",
  refusalTypeAName: "Escribe primero el nombre de una etiqueta.",
  refusalNotAName: "$1 no es un nombre de etiqueta: no puede tener espacios, &, =, #, ? ni *.",
  refusalTooCommon:
    "Muchos sitios necesitan $1 para funcionar, así que no se puede quitar en todas partes.",
  refusalBuiltIn: "Plainlink ya quita $1 en todas partes.",
  refusalOnYourList: "$1 ya está en tu lista.",
  refusalListFull: "Tu lista está llena con $1 nombres; quita uno primero.",
  fileNotSettings: "Esto no es un archivo de ajustes de Plainlink.",
  fileOtherVersion: "Este archivo de ajustes es de otra versión de Plainlink.",
  fileNoSettings: "Este archivo de ajustes no contiene ajustes.",
  fileUnknownContent:
    "Este archivo contiene algo que Plainlink no reconoce, así que no se cambió nada.",
  fileWouldDrop:
    "Este archivo tiene ajustes que Plainlink no puede usar, así que no se cambió nada.",
  summaryNoSiteOff: "ningún sitio desactivado",
  summarySitesOff: "desactivado en $1",
  summaryNoKept: "ninguna etiqueta permitida",
  summaryKept: "$1 permitido en $2",
  summaryNoOwn: "ninguna etiqueta propia",
  summaryOwn: "$1 quitado en todas partes",
  accessNotGiven: "No se dio acceso, así que los enlaces de $1 se quedan como están.",
  statusOn: "Activado en $1",
  nothingCleaned:
    "Todavía no se ha encontrado rastreo en esta pestaña. Los enlaces que abras aquí se limpian sobre la marcha.",
  keepHint:
    "¿La página no funciona? Mantén aquí una etiqueta para dejar de quitarla en este sitio.",
  reloadToApply: "Guardado. Recarga la página para aplicarlo.",
  reloadPage: "Recargar",
  customNamesHint:
    "Plainlink ya quita las etiquetas de rastreo conocidas. Añade una que se le escape y se quitará en todos los sitios.",
  sourceCode: "Código fuente",
  privacyPolicy: "Política de privacidad",
  exportDone: "Se guardó plainlink-settings.json en tus descargas.",
  importDone: "Se sustituyeron tus ajustes.",
  sectionGeneral: "General",
  sectionBackup: "Copia y traslado de tus ajustes",
  testLinkCleanLabel: "Enlace limpio:",
  copyLink: "Copiar",
  stepRedirect: "Se saltó una redirección de rastreo y fue directo a la página real.",
  stepAmp: "Abrió la página del propio editor en lugar de la copia AMP de Google.",
  stepAmazon: "Acortó el enlace de producto de Amazon para dejar solo el producto.",
  noSitesOff:
    "Ningún sitio desactivado. Para desactivar uno, haz clic en el icono de Plainlink en ese sitio y elige Desactivar.",
  noTagsKept:
    "Ninguna etiqueta permitida. Para permitir una, haz clic en el icono de Plainlink en ese sitio y elige Mantener aquí.",
  welcomeBefore: "Antes",
  welcomeAfter: "Después",
  welcomePinHeading: "Fíjalo en la barra de herramientas",
  welcomePin:
    "Chrome oculta las extensiones nuevas bajo el icono de la pieza de puzle, junto a la barra de direcciones. Haz clic en él y luego en la chincheta junto a Plainlink para tenerlo a un clic.",
};

/** German. */
const germanMessages: Translation = {
  extensionName: "Plainlink",
  extensionDescription:
    "Entfernt Tracking-Tags aus den Links, die du öffnest, kopierst und teilst. Nichts verlässt dein Gerät.",
  commandCopyPageLink: "Bereinigten Link dieser Seite kopieren",
  menuCopyCleanLink: "Bereinigten Link kopieren",
  menuCopyWithCleanLinks: "Mit bereinigten Links kopieren",
  menuCopyPageLink: "Bereinigten Link dieser Seite kopieren",
  popupTitle: "Plainlink",
  settingsTitle: "Plainlink-Einstellungen",
  pausedNotice: "Überall pausiert: Plainlink bereinigt gerade nichts.",
  notAWebPage: "Plainlink funktioniert nur auf Webseiten.",
  allowOnSite: "Zugriff auf $1 erlauben",
  notAllowedOnSite: "Plainlink hat keinen Zugriff auf $1, daher werden Links hier nicht bereinigt.",
  cleanedOnThisTab: "Links in diesem Tab bereinigt",
  removedCount: "×$1",
  keepHere: "Hier behalten",
  keptOnSite: "Behalten auf $1:",
  removeAgain: "Wieder entfernen",
  offOnSites: "Aus auf $1.",
  turnOnFor: "Für $1 einschalten",
  turnOffFor: "Für $1 ausschalten",
  copied: "Kopiert",
  clipboardRefused:
    "Kopieren nicht möglich: Chrome hat die Zwischenablage blockiert. Versuch es noch einmal.",
  lifetimeCleaned: "Links insgesamt bereinigt",
  pauseEverywhere: "Überall pausieren",
  resumeCleaning: "Bereinigen fortsetzen",
  showCountOnButton: "Anzahl der bereinigten Links am Symbol in der Symbolleiste zeigen",
  alsoRemoveEverywhere: "Deine eigenen Tracking-Tags",
  remove: "Entfernen",
  parameterNamePlaceholder: "Name des Tags, z. B. ref_src",
  parameterNameLabel: "Ein Tracking-Tag, das überall entfernt werden soll",
  add: "Hinzufügen",
  exportSettings: "Einstellungen exportieren",
  openSettingsPage: "Weitere Einstellungen",
  importSettingsLabel: "Einstellungen aus einer Datei importieren",
  importSettingsFileLabel: "Einstellungen aus einer Datei importieren",
  reportProblem: "Problem melden (öffnet GitHub)",
  replaceSettings: "Meine Einstellungen hierdurch ersetzen",
  fileHolds: "Diese Datei enthält: $1.",
  testALink: "Link testen",
  pasteALink: "Link einfügen",
  linkToTest: "Ein Link zum Testen",
  test: "Testen",
  notAWebLink: "Das ist kein Weblink (http oder https).",
  nothingRemoved: "Nichts entfernt.",
  removedNames: "Entfernt: $1.",
  sitesTurnedOff: "Ausgeschaltete Websites",
  turnOn: "Einschalten",
  parametersKeptOnASite: "Tags, die du auf einer Website durchlässt",
  nameOnSite: "$1 auf $2",
  welcomeTitle: "Plainlink ist aktiv",
  welcomeIntro:
    "Nichts einzurichten. Ab jetzt entfernt Plainlink die bekannten Tracking-Tags aus den Links, die du öffnest, bevor die Seite lädt.",
  welcomeWhatHeading: "Was es tut",
  welcomeWhatClean:
    "Entfernt Tracking-Tags wie utm_source und fbclid, damit die Adressleiste nur den Link zeigt.",
  welcomeWhatSkip:
    "Überspringt den Tracking-Umweg, den Google, Facebook und andere vor Links setzen, und kürzt Amazon-Produktlinks.",
  welcomeWhatCopy:
    "Klicke mit der rechten Maustaste auf einen Link, die Seite oder markierten Text, um ihn bereinigt zu kopieren. Tastenkürzel: $1.",
  welcomeWhyHeading: "Warum Chrome sagt, es könne deine Daten auf allen Websites lesen und ändern",
  welcomeWhy:
    "Jede Website kann Tracking-Tags in ihre Links setzen, daher muss Plainlink auf allen arbeiten. Es ändert nur Links und die Adressen, die du besuchst, und sendet nichts irgendwohin: kein Konto, keine Analyse, keine Regeln aus dem Netz.",
  welcomeBrokeHeading: "Wenn eine Website nicht mehr funktioniert",
  welcomeBroke:
    "Klicke auf das Plainlink-Symbol, schalte es für diese Website aus und lade die Seite neu. Oder behalte nur das eine Tag, das die Website braucht.",
  welcomeOpenSettings: "Alle Einstellungen ansehen",
  refusalTypeAName: "Gib zuerst den Namen eines Tags ein.",
  refusalNotAName: "$1 ist kein Tag-Name: Leerzeichen, &, =, #, ? und * sind nicht erlaubt.",
  refusalTooCommon:
    "Viele Websites brauchen $1, um zu funktionieren, daher kann es nicht überall entfernt werden.",
  refusalBuiltIn: "Plainlink entfernt $1 bereits überall.",
  refusalOnYourList: "$1 steht bereits auf deiner Liste.",
  refusalListFull: "Deine Liste ist mit $1 Namen voll; entferne zuerst einen.",
  fileNotSettings: "Das ist keine Plainlink-Einstellungsdatei.",
  fileOtherVersion: "Diese Einstellungsdatei stammt aus einer anderen Version von Plainlink.",
  fileNoSettings: "Diese Einstellungsdatei enthält keine Einstellungen.",
  fileUnknownContent:
    "Diese Datei enthält etwas, das Plainlink nicht kennt, daher wurde nichts geändert.",
  fileWouldDrop:
    "Diese Datei enthält Einstellungen, die Plainlink nicht verwenden kann, daher wurde nichts geändert.",
  summaryNoSiteOff: "keine Website ausgeschaltet",
  summarySitesOff: "ausgeschaltet auf $1",
  summaryNoKept: "kein Tag durchgelassen",
  summaryKept: "$1 auf $2 durchgelassen",
  summaryNoOwn: "kein eigenes Tag",
  summaryOwn: "$1 überall entfernt",
  accessNotGiven: "Kein Zugriff erlaubt, daher bleiben Links auf $1 unverändert.",
  statusOn: "Aktiv auf $1",
  nothingCleaned:
    "In diesem Tab wurde noch kein Tracking gefunden. Links, die du hier öffnest, werden laufend bereinigt.",
  keepHint:
    "Seite funktioniert nicht? Behalte hier ein Tag, damit es auf dieser Website nicht mehr entfernt wird.",
  reloadToApply: "Gespeichert. Lade die Seite neu, damit es gilt.",
  reloadPage: "Neu laden",
  customNamesHint:
    "Plainlink entfernt die bekannten Tracking-Tags bereits. Füge eines hinzu, das fehlt, und es wird überall entfernt.",
  sourceCode: "Quellcode",
  privacyPolicy: "Datenschutzerklärung",
  exportDone: "plainlink-settings.json wurde in deinen Downloads gespeichert.",
  importDone: "Deine Einstellungen wurden ersetzt.",
  sectionGeneral: "Allgemein",
  sectionBackup: "Einstellungen sichern und übertragen",
  testLinkCleanLabel: "Bereinigter Link:",
  copyLink: "Kopieren",
  stepRedirect: "Hat eine Tracking-Weiterleitung übersprungen und direkt die echte Seite geöffnet.",
  stepAmp: "Hat die Seite des Herausgebers statt der AMP-Kopie von Google geöffnet.",
  stepAmazon: "Hat den Amazon-Produktlink auf das Produkt gekürzt.",
  noSitesOff:
    "Keine Website ausgeschaltet. Klicke dazu auf der Website auf das Plainlink-Symbol und wähle Ausschalten.",
  noTagsKept:
    "Keine Tags durchgelassen. Klicke dazu auf der Website auf das Plainlink-Symbol und wähle Hier behalten.",
  welcomeBefore: "Vorher",
  welcomeAfter: "Nachher",
  welcomePinHeading: "In der Symbolleiste anheften",
  welcomePin:
    "Chrome versteckt neue Erweiterungen hinter dem Puzzleteil-Symbol neben der Adressleiste. Klicke darauf und dann auf die Stecknadel neben Plainlink, damit es nur einen Klick entfernt ist.",
};

/** French. */
const frenchMessages: Translation = {
  extensionName: "Plainlink",
  extensionDescription:
    "Retire les balises de pistage des liens que vous ouvrez, copiez et partagez. Rien ne quitte votre appareil.",
  commandCopyPageLink: "Copier le lien propre de cette page",
  menuCopyCleanLink: "Copier le lien propre",
  menuCopyWithCleanLinks: "Copier avec des liens propres",
  menuCopyPageLink: "Copier le lien propre de cette page",
  popupTitle: "Plainlink",
  settingsTitle: "Réglages de Plainlink",
  pausedNotice: "En pause partout : Plainlink ne nettoie rien.",
  notAWebPage: "Plainlink ne fonctionne que sur les pages web.",
  allowOnSite: "Autoriser l'accès à $1",
  notAllowedOnSite: "Plainlink n'a pas accès à $1 : les liens n'y sont donc pas nettoyés.",
  cleanedOnThisTab: "liens nettoyés dans cet onglet",
  removedCount: "×$1",
  keepHere: "Garder ici",
  keptOnSite: "Gardés sur $1 :",
  removeAgain: "Retirer à nouveau",
  offOnSites: "Désactivé sur $1.",
  turnOnFor: "Activer pour $1",
  turnOffFor: "Désactiver pour $1",
  copied: "Copié",
  clipboardRefused: "Copie impossible : Chrome a bloqué le presse-papiers. Réessayez.",
  lifetimeCleaned: "liens nettoyés au total",
  pauseEverywhere: "Mettre en pause partout",
  resumeCleaning: "Reprendre le nettoyage",
  showCountOnButton: "Afficher le nombre de liens nettoyés sur l'icône de la barre d'outils",
  alsoRemoveEverywhere: "Vos propres balises de pistage",
  remove: "Retirer",
  parameterNamePlaceholder: "nom de la balise, par ex. ref_src",
  parameterNameLabel: "Une balise de pistage à retirer sur tous les sites",
  add: "Ajouter",
  exportSettings: "Exporter les réglages",
  openSettingsPage: "Plus de réglages",
  importSettingsLabel: "Importer des réglages depuis un fichier",
  importSettingsFileLabel: "Importer des réglages depuis un fichier",
  reportProblem: "Signaler un problème (ouvre GitHub)",
  replaceSettings: "Remplacer mes réglages par ceux-ci",
  fileHolds: "Ce fichier contient : $1.",
  testALink: "Tester un lien",
  pasteALink: "Collez un lien",
  linkToTest: "Un lien à tester",
  test: "Tester",
  notAWebLink: "Ce n'est pas un lien web (http ou https).",
  nothingRemoved: "Rien n'a été retiré.",
  removedNames: "Retiré : $1.",
  sitesTurnedOff: "Sites désactivés",
  turnOn: "Activer",
  parametersKeptOnASite: "Balises que vous laissez passer sur un site",
  nameOnSite: "$1 sur $2",
  welcomeTitle: "Plainlink est activé",
  welcomeIntro:
    "Rien à configurer. Désormais, Plainlink retire les balises de pistage connues des liens que vous ouvrez, avant le chargement de la page.",
  welcomeWhatHeading: "Ce qu'il fait",
  welcomeWhatClean:
    "Retire les balises de pistage comme utm_source et fbclid : la barre d'adresse n'affiche que le lien.",
  welcomeWhatSkip:
    "Évite le détour de pistage que Google, Facebook et d'autres placent devant les liens, et raccourcit les liens produits Amazon.",
  welcomeWhatCopy:
    "Faites un clic droit sur un lien, la page ou un texte sélectionné pour le copier propre. Raccourci : $1.",
  welcomeWhyHeading:
    "Pourquoi Chrome indique qu'elle peut lire et modifier vos données sur tous les sites",
  welcomeWhy:
    "N'importe quel site peut placer des balises de pistage dans ses liens : Plainlink doit donc fonctionner partout. Il ne modifie que les liens et les adresses que vous visitez, et n'envoie rien nulle part : pas de compte, pas de statistiques, pas de règles à distance.",
  welcomeBrokeHeading: "Si un site ne fonctionne plus",
  welcomeBroke:
    "Cliquez sur l'icône Plainlink, désactivez-le pour ce site, puis rechargez la page. Ou gardez seulement la balise dont le site a besoin.",
  welcomeOpenSettings: "Voir tous les réglages",
  refusalTypeAName: "Saisissez d'abord le nom d'une balise.",
  refusalNotAName: "$1 n'est pas un nom de balise : pas d'espaces, ni de &, =, #, ? ou *.",
  refusalTooCommon:
    "De nombreux sites ont besoin de $1 pour fonctionner : impossible de la retirer partout.",
  refusalBuiltIn: "Plainlink retire déjà $1 partout.",
  refusalOnYourList: "$1 est déjà dans votre liste.",
  refusalListFull: "Votre liste est pleine avec $1 noms ; retirez-en un d'abord.",
  fileNotSettings: "Ce n'est pas un fichier de réglages de Plainlink.",
  fileOtherVersion: "Ce fichier de réglages vient d'une autre version de Plainlink.",
  fileNoSettings: "Ce fichier de réglages ne contient aucun réglage.",
  fileUnknownContent:
    "Ce fichier contient quelque chose que Plainlink ne reconnaît pas : rien n'a été modifié.",
  fileWouldDrop:
    "Ce fichier contient des réglages que Plainlink ne peut pas utiliser : rien n'a été modifié.",
  summaryNoSiteOff: "aucun site désactivé",
  summarySitesOff: "désactivé sur $1",
  summaryNoKept: "aucune balise laissée passer",
  summaryKept: "$1 laissé passer sur $2",
  summaryNoOwn: "aucune balise à vous",
  summaryOwn: "$1 retiré partout",
  accessNotGiven: "Accès non accordé : les liens de $1 restent tels quels.",
  statusOn: "Activé sur $1",
  nothingCleaned:
    "Aucun pistage trouvé dans cet onglet pour l'instant. Les liens que vous ouvrez ici sont nettoyés au fur et à mesure.",
  keepHint:
    "La page ne fonctionne pas ? Gardez ici une balise pour ne plus la retirer sur ce site.",
  reloadToApply: "Enregistré. Rechargez la page pour l'appliquer.",
  reloadPage: "Recharger",
  customNamesHint:
    "Plainlink retire déjà les balises de pistage connues. Ajoutez-en une qui manque : elle sera retirée sur tous les sites.",
  sourceCode: "Code source",
  privacyPolicy: "Politique de confidentialité",
  exportDone: "plainlink-settings.json a été enregistré dans vos téléchargements.",
  importDone: "Vos réglages ont été remplacés.",
  sectionGeneral: "Général",
  sectionBackup: "Sauvegarder et transférer vos réglages",
  testLinkCleanLabel: "Lien nettoyé :",
  copyLink: "Copier",
  stepRedirect: "A sauté une redirection de pistage pour aller directement à la vraie page.",
  stepAmp: "A ouvert la page de l'éditeur plutôt que la copie AMP de Google.",
  stepAmazon: "A raccourci le lien produit Amazon au seul produit.",
  noSitesOff:
    "Aucun site désactivé. Pour en désactiver un, cliquez sur l'icône Plainlink sur ce site et choisissez Désactiver.",
  noTagsKept:
    "Aucune balise laissée passer. Pour en laisser passer une, cliquez sur l'icône Plainlink sur ce site et choisissez Garder ici.",
  welcomeBefore: "Avant",
  welcomeAfter: "Après",
  welcomePinHeading: "Épinglez-le dans la barre d'outils",
  welcomePin:
    "Chrome cache les nouvelles extensions sous l'icône en forme de pièce de puzzle, à côté de la barre d'adresse. Cliquez dessus, puis sur l'épingle à côté de Plainlink, pour l'avoir à portée de clic.",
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

/**
 * A message in the browser's language, with its substitutions: from `chrome.i18n` inside the
 * extension, from the English source anywhere else.
 *
 * @param messageKey - Which message.
 * @param substitutions - The values for `$1`, `$2`.
 * @returns The text to show.
 */
export function translate(messageKey: MessageKey, ...substitutions: string[]): string {
  const browserI18n = (globalThis as { chrome?: { i18n?: typeof chrome.i18n } }).chrome?.i18n;
  const fromBrowser = browserI18n?.getMessage(messageKey, substitutions) ?? "";
  return fromBrowser === ""
    ? fillSubstitutions(englishMessages[messageKey].message, substitutions)
    : fromBrowser;
}
