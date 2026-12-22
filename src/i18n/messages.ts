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
    message: "links cleaned on this tab so far",
    description: "After a number, such as 3",
  },
  removedCount: { message: "×$1", description: "How many times a name was removed; $1 a number" },
  keepHere: { message: "Keep here", description: "Button: keep this parameter on this site" },
  keptOnSite: { message: "Kept on $1:", description: "Heading of a list; $1 a site" },
  removeAgain: { message: "Remove again", description: "Button: stop keeping a parameter" },
  offOnSites: { message: "Off on $1.", description: "$1 one or more sites" },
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
  sponsoredBySite: {
    message: "Marked sponsored by this site",
    description: "The program named for a link the page itself labels sponsored",
  },
  alsoRemoveEverywhere: {
    message: "Also remove everywhere:",
    description: "Heading of the user's own parameter names",
  },
  remove: { message: "Remove", description: "Button" },
  parameterNamePlaceholder: { message: "parameter name", description: "Input placeholder" },
  parameterNameLabel: {
    message: "A parameter name to remove everywhere",
    description: "Screen reader label of the input",
  },
  add: { message: "Add", description: "Button" },
  exportSettings: { message: "Export settings", description: "Button" },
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
    message: "It also skips a redirect or shortens it.",
    description: "Test a link: result",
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
    message: "Right-click a link, the page or selected text to copy it clean. Shortcut: $1.",
    description: "Welcome page; $1 is a key combination such as Alt+Shift+C",
  },
  welcomeWhatPaid: {
    message:
      "Marks links that pay the writer a commission, so you know who is paid for a pick. The link still works and the writer is still paid.",
    description: "Welcome page",
  },
  welcomeWhyHeading: {
    message: "Why it asks to read and change data on all sites",
    description: "Welcome page heading",
  },
  welcomeWhy: {
    message:
      "Tracking can sit in a link to any site, so the cleaning rules have to apply to every page you open. Plainlink looks at nothing on a page but its links, and sends nothing anywhere: no account, no analytics, no remote rules.",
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
  cleanedOnThisTab: "enlaces limpiados en esta pestaña hasta ahora",
  removedCount: "×$1",
  keepHere: "Mantener aquí",
  keptOnSite: "Se mantienen en $1:",
  removeAgain: "Volver a quitar",
  offOnSites: "Desactivado en $1.",
  turnOnFor: "Activar en $1",
  turnOffFor: "Desactivar en $1",
  copied: "Copiado.",
  clipboardRefused: "El portapapeles rechazó el enlace.",
  lifetimeCleaned: "enlaces limpiados desde que instalaste Plainlink",
  pauseEverywhere: "Pausar en todas partes",
  resumeCleaning: "Reanudar la limpieza",
  showCountOnButton: "Mostrar el recuento de esta pestaña en el botón",
  markPaidLinks: "Marcar los enlaces que pagan una comisión a quien escribe",
  paidMark: "Comisión",
  paidMarkHover: "Quien escribe gana una comisión si compras con este enlace ($1).",
  paidMarkSpoken: "Enlace con comisión, $1",
  paidLinksOnPage: "Enlaces con comisión en esta página: $1",
  sponsoredBySite: "Marcado como patrocinado por este sitio",
  alsoRemoveEverywhere: "Quitar también en todas partes:",
  remove: "Quitar",
  parameterNamePlaceholder: "nombre del parámetro",
  parameterNameLabel: "Un nombre de parámetro que quitar en todas partes",
  add: "Añadir",
  exportSettings: "Exportar ajustes",
  openSettingsPage: "Ajustes",
  importSettingsLabel: "Importar ajustes:",
  importSettingsFileLabel: "Importar ajustes desde un archivo",
  reportProblem: "Informar de un problema",
  howItWorks: "Cómo funciona",
  privacy: "Privacidad",
  replaceSettings: "Sustituir mis ajustes por estos",
  fileHolds: "Este archivo contiene: $1.",
  testALink: "Probar un enlace",
  pasteALink: "Pega un enlace",
  linkToTest: "Un enlace que probar",
  test: "Probar",
  notAWebLink: "Eso no es un enlace web (http o https).",
  nothingRemoved: "No se quitó nada.",
  removedNames: "Quitado: $1.",
  alsoSkipsRedirect: "Además, se salta una redirección o la acorta.",
  sitesTurnedOff: "Sitios desactivados",
  turnOn: "Activar",
  none: "Ninguno.",
  parametersKeptOnASite: "Parámetros que se mantienen en un sitio",
  nameOnSite: "$1 en $2",
  welcomeTitle: "Plainlink está activado",
  welcomeIntro:
    "A partir de ahora se quita el rastreo de cada enlace que abras, antes de que la petición salga del navegador. No hay nada que configurar.",
  welcomeWhatHeading: "Qué hace",
  welcomeWhatClean:
    "Quita parámetros de rastreo como utm_source y fbclid, para que la barra de direcciones quede limpia.",
  welcomeWhatSkip:
    "Se salta los envoltorios de redirección y las páginas AMP, y acorta los enlaces de productos de Amazon.",
  welcomeWhatCopy:
    "Haz clic derecho en un enlace, en la página o en un texto seleccionado para copiarlo limpio. Atajo: $1.",
  welcomeWhatPaid:
    "Marca los enlaces que pagan una comisión a quien escribe, para que sepas quién cobra por una recomendación. El enlace sigue funcionando y quien escribe sigue cobrando.",
  welcomeWhyHeading: "Por qué pide leer y cambiar datos en todos los sitios",
  welcomeWhy:
    "El rastreo puede ir en un enlace a cualquier sitio, así que las reglas de limpieza tienen que aplicarse a cada página que abras. Plainlink solo mira los enlaces de una página y no envía nada a ninguna parte: sin cuenta, sin analítica, sin reglas remotas.",
  welcomeBrokeHeading: "Si un sitio deja de funcionar",
  welcomeBroke:
    "Abre Plainlink desde la barra de herramientas y desactívalo en ese sitio, o mantén solo el parámetro que ese sitio necesita.",
  welcomeOpenSettings: "Abrir los ajustes",
  refusalTypeAName: "Escribe primero un nombre de parámetro.",
  refusalNotAName: "$1 no es un nombre de parámetro: usa solo letras, cifras, - _ y .",
  refusalTooCommon:
    "Muchos sitios necesitan $1 para funcionar, así que no se puede quitar en todas partes.",
  refusalBuiltIn: "$1 ya se quita en todas partes.",
  refusalOnYourList: "$1 ya está en tu lista.",
  refusalListFull: "Tu lista está llena con $1 nombres; quita uno primero.",
  fileNotSettings: "Esto no es un archivo de ajustes de Plainlink.",
  fileOtherVersion: "Este archivo de ajustes es de otra versión de Plainlink.",
  fileNoSettings: "Este archivo de ajustes no contiene ajustes.",
  fileUnknownContent:
    "Este archivo de ajustes contiene algo que Plainlink no conoce. No se cambió nada.",
  fileWouldDrop:
    "Este archivo de ajustes contiene un sitio o un parámetro que Plainlink no conservaría, o más de lo que permite. No se cambió nada.",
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
  cleanedOnThisTab: "Links in diesem Tab bisher bereinigt",
  removedCount: "×$1",
  keepHere: "Hier behalten",
  keptOnSite: "Behalten auf $1:",
  removeAgain: "Wieder entfernen",
  offOnSites: "Aus auf $1.",
  turnOnFor: "Für $1 einschalten",
  turnOffFor: "Für $1 ausschalten",
  copied: "Kopiert.",
  clipboardRefused: "Die Zwischenablage hat den Link abgelehnt.",
  lifetimeCleaned: "Links bereinigt, seit du Plainlink installiert hast",
  pauseEverywhere: "Überall pausieren",
  resumeCleaning: "Bereinigen fortsetzen",
  showCountOnButton: "Anzahl dieses Tabs auf der Schaltfläche zeigen",
  markPaidLinks: "Links markieren, die dem Autor eine Provision zahlen",
  paidMark: "Provision",
  paidMarkHover: "Der Autor erhält eine Provision, wenn du über diesen Link kaufst ($1).",
  paidMarkSpoken: "Provisionslink, $1",
  paidLinksOnPage: "Provisionslinks auf dieser Seite: $1",
  sponsoredBySite: "Von dieser Website als gesponsert markiert",
  alsoRemoveEverywhere: "Außerdem überall entfernen:",
  remove: "Entfernen",
  parameterNamePlaceholder: "Parametername",
  parameterNameLabel: "Ein Parametername, der überall entfernt wird",
  add: "Hinzufügen",
  exportSettings: "Einstellungen exportieren",
  openSettingsPage: "Einstellungen",
  importSettingsLabel: "Einstellungen importieren:",
  importSettingsFileLabel: "Einstellungen aus einer Datei importieren",
  reportProblem: "Problem melden",
  howItWorks: "So funktioniert es",
  privacy: "Datenschutz",
  replaceSettings: "Meine Einstellungen hierdurch ersetzen",
  fileHolds: "Diese Datei enthält: $1.",
  testALink: "Link testen",
  pasteALink: "Link einfügen",
  linkToTest: "Ein Link zum Testen",
  test: "Testen",
  notAWebLink: "Das ist kein Weblink (http oder https).",
  nothingRemoved: "Nichts entfernt.",
  removedNames: "Entfernt: $1.",
  alsoSkipsRedirect: "Außerdem wird eine Weiterleitung übersprungen oder der Link gekürzt.",
  sitesTurnedOff: "Ausgeschaltete Websites",
  turnOn: "Einschalten",
  none: "Keine.",
  parametersKeptOnASite: "Auf einer Website behaltene Parameter",
  nameOnSite: "$1 auf $2",
  welcomeTitle: "Plainlink ist aktiv",
  welcomeIntro:
    "Ab jetzt wird Tracking aus jedem Link entfernt, den du öffnest, bevor die Anfrage deinen Browser verlässt. Es gibt nichts einzurichten.",
  welcomeWhatHeading: "Was es tut",
  welcomeWhatClean:
    "Entfernt Tracking-Parameter wie utm_source und fbclid, damit die Adressleiste sauber bleibt.",
  welcomeWhatSkip: "Überspringt Weiterleitungen und AMP-Seiten und kürzt Amazon-Produktlinks.",
  welcomeWhatCopy:
    "Klicke mit der rechten Maustaste auf einen Link, die Seite oder markierten Text, um ihn bereinigt zu kopieren. Tastenkürzel: $1.",
  welcomeWhatPaid:
    "Markiert Links, die dem Autor eine Provision zahlen, damit du weißt, wer an einer Empfehlung verdient. Der Link funktioniert weiter, und der Autor wird weiter bezahlt.",
  welcomeWhyHeading: "Warum es Daten auf allen Websites lesen und ändern möchte",
  welcomeWhy:
    "Tracking kann in einem Link zu jeder Website stecken, daher müssen die Bereinigungsregeln für jede Seite gelten, die du öffnest. Plainlink sieht sich auf einer Seite nur die Links an und sendet nichts irgendwohin: kein Konto, keine Analyse, keine Regeln aus dem Netz.",
  welcomeBrokeHeading: "Wenn eine Website nicht mehr funktioniert",
  welcomeBroke:
    "Öffne Plainlink in der Symbolleiste und schalte es für diese Website aus, oder behalte nur den einen Parameter, den die Website braucht.",
  welcomeOpenSettings: "Einstellungen öffnen",
  refusalTypeAName: "Gib zuerst einen Parameternamen ein.",
  refusalNotAName: "$1 ist kein Parametername: nur Buchstaben, Ziffern, - _ und . sind erlaubt.",
  refusalTooCommon:
    "$1 wird von vielen Websites zum Funktionieren gebraucht und kann daher nicht überall entfernt werden.",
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
  pausedNotice: "En pause : Plainlink ne nettoie rien.",
  notAWebPage: "Plainlink ne fonctionne que sur les pages web.",
  allowOnSite: "Autoriser sur $1",
  notAllowedOnSite: "Plainlink n'est pas autorisé sur $1, donc les liens n'y sont pas nettoyés.",
  cleanedOnThisTab: "liens nettoyés dans cet onglet jusqu'ici",
  removedCount: "×$1",
  keepHere: "Garder ici",
  keptOnSite: "Gardés sur $1 :",
  removeAgain: "Retirer à nouveau",
  offOnSites: "Désactivé sur $1.",
  turnOnFor: "Activer pour $1",
  turnOffFor: "Désactiver pour $1",
  copied: "Copié.",
  clipboardRefused: "Le presse-papiers a refusé le lien.",
  lifetimeCleaned: "liens nettoyés depuis l'installation de Plainlink",
  pauseEverywhere: "Mettre en pause partout",
  resumeCleaning: "Reprendre le nettoyage",
  showCountOnButton: "Afficher le nombre de cet onglet sur le bouton",
  markPaidLinks: "Signaler les liens qui rapportent une commission à l'auteur",
  paidMark: "Commission",
  paidMarkHover: "L'auteur touche une commission si vous achetez via ce lien ($1).",
  paidMarkSpoken: "Lien commissionné, $1",
  paidLinksOnPage: "Liens commissionnés sur cette page : $1",
  sponsoredBySite: "Signalé comme sponsorisé par ce site",
  alsoRemoveEverywhere: "Retirer aussi partout :",
  remove: "Retirer",
  parameterNamePlaceholder: "nom du paramètre",
  parameterNameLabel: "Un nom de paramètre à retirer partout",
  add: "Ajouter",
  exportSettings: "Exporter les réglages",
  openSettingsPage: "Réglages",
  importSettingsLabel: "Importer des réglages :",
  importSettingsFileLabel: "Importer des réglages depuis un fichier",
  reportProblem: "Signaler un problème",
  howItWorks: "Comment ça marche",
  privacy: "Confidentialité",
  replaceSettings: "Remplacer mes réglages par ceux-ci",
  fileHolds: "Ce fichier contient : $1.",
  testALink: "Tester un lien",
  pasteALink: "Collez un lien",
  linkToTest: "Un lien à tester",
  test: "Tester",
  notAWebLink: "Ce n'est pas un lien web (http ou https).",
  nothingRemoved: "Rien n'a été retiré.",
  removedNames: "Retiré : $1.",
  alsoSkipsRedirect: "Il évite aussi une redirection ou raccourcit le lien.",
  sitesTurnedOff: "Sites désactivés",
  turnOn: "Activer",
  none: "Aucun.",
  parametersKeptOnASite: "Paramètres gardés sur un site",
  nameOnSite: "$1 sur $2",
  welcomeTitle: "Plainlink est activé",
  welcomeIntro:
    "Désormais, le pistage est retiré de chaque lien que vous ouvrez, avant que la requête ne quitte votre navigateur. Il n'y a rien à configurer.",
  welcomeWhatHeading: "Ce qu'il fait",
  welcomeWhatClean:
    "Retire les paramètres de pistage comme utm_source et fbclid, pour que la barre d'adresse reste propre.",
  welcomeWhatSkip:
    "Évite les redirections et les pages AMP, et raccourcit les liens de produits Amazon.",
  welcomeWhatCopy:
    "Faites un clic droit sur un lien, la page ou un texte sélectionné pour le copier propre. Raccourci : $1.",
  welcomeWhatPaid:
    "Signale les liens qui rapportent une commission à l'auteur, pour savoir qui est payé pour une recommandation. Le lien fonctionne toujours et l'auteur est toujours payé.",
  welcomeWhyHeading: "Pourquoi il demande à lire et modifier les données sur tous les sites",
  welcomeWhy:
    "Le pistage peut se trouver dans un lien vers n'importe quel site, donc les règles de nettoyage doivent s'appliquer à chaque page que vous ouvrez. Plainlink ne regarde rien d'autre que les liens d'une page et n'envoie rien nulle part : pas de compte, pas de statistiques, pas de règles à distance.",
  welcomeBrokeHeading: "Si un site ne fonctionne plus",
  welcomeBroke:
    "Ouvrez Plainlink depuis la barre d'outils et désactivez-le pour ce site, ou gardez seulement le paramètre dont ce site a besoin.",
  welcomeOpenSettings: "Ouvrir les réglages",
  refusalTypeAName: "Saisissez d'abord un nom de paramètre.",
  refusalNotAName: "$1 n'est pas un nom de paramètre : lettres, chiffres, - _ et . seulement.",
  refusalTooCommon:
    "$1 est nécessaire au fonctionnement de nombreux sites, il ne peut donc pas être retiré partout.",
  refusalBuiltIn: "$1 est déjà retiré partout.",
  refusalOnYourList: "$1 est déjà dans votre liste.",
  refusalListFull: "Votre liste est pleine avec $1 noms ; retirez-en un d'abord.",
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
  summaryNoOwn: "aucun paramètre à vous",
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
