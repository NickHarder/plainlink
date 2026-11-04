/**
 * Every message Link Cleaner shows, in English with a note for translators, and in Spanish,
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
  extensionName: { message: "Link Cleaner", description: "The extension's name" },
  extensionDescription: {
    message: "Removes tracking from links automatically. Nothing leaves your machine.",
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
  popupTitle: { message: "Link Cleaner", description: "The popup's heading" },
  settingsTitle: { message: "Link Cleaner settings", description: "The settings page's heading" },
  pausedNotice: {
    message: "Paused: Link Cleaner is not cleaning anything.",
    description: "Shown while cleaning is paused everywhere",
  },
  notAWebPage: {
    message: "Link Cleaner works on web pages only.",
    description: "The popup on a browser page",
  },
  allowOnSite: { message: "Allow on $1", description: "Button; $1 is a site such as shop.example" },
  notAllowedOnSite: {
    message: "Link Cleaner is not allowed on $1, so links here are not cleaned.",
    description: "$1 is a site",
  },
  cleanedOnThisTab: {
    message: "links cleaned on this tab so far",
    description: "After a number, such as 3",
  },
  removedCount: { message: "×$1", description: "How many times a name was removed; $1 a number" },
  keepHere: { message: "Keep here", description: "Button: keep this parameter on this site" },
  keepNameOnSite: {
    message: "Keep $1 on $2",
    description: "Screen reader label; $1 a parameter name, $2 a site",
  },
  keptOnSite: { message: "Kept on $1:", description: "Heading of a list; $1 a site" },
  removeAgain: { message: "Remove again", description: "Button: stop keeping a parameter" },
  stopKeepingNameOnSite: {
    message: "Stop keeping $1 on $2",
    description: "Screen reader label; $1 a parameter name, $2 a site",
  },
  offOnSites: { message: "Off on $1.", description: "$1 one or more sites" },
  turnOnFor: { message: "Turn on for $1", description: "Button; $1 one or more sites" },
  turnOffFor: { message: "Turn off for $1", description: "Button; $1 a site" },
  copied: { message: "Copied.", description: "After a copy" },
  clipboardRefused: {
    message: "The clipboard refused the link.",
    description: "After a copy that failed",
  },
  lifetimeCleaned: {
    message: "links cleaned since you installed Link Cleaner",
    description: "After a number, such as 1,284",
  },
  pauseEverywhere: { message: "Pause everywhere", description: "Button" },
  resumeCleaning: { message: "Resume cleaning", description: "Button" },
  showCountOnButton: {
    message: "Show this tab's count on the button",
    description: "Checkbox: the number on the toolbar button",
  },
  alsoRemoveEverywhere: {
    message: "Also remove everywhere:",
    description: "Heading of the user's own parameter names",
  },
  remove: { message: "Remove", description: "Button" },
  stopRemovingName: {
    message: "Stop removing $1",
    description: "Screen reader label; $1 a parameter name",
  },
  parameterNamePlaceholder: { message: "parameter name", description: "Input placeholder" },
  parameterNameLabel: {
    message: "A parameter name to remove everywhere",
    description: "Screen reader label of the input",
  },
  add: { message: "Add", description: "Button" },
  exportSettings: { message: "Export settings", description: "Button" },
  openSettingsPage: {
    message: "All settings, import, test a link…",
    description: "Button that opens the settings page",
  },
  importSettingsLabel: { message: "Import settings:", description: "Label before a file picker" },
  importSettingsFileLabel: {
    message: "Import settings from a file",
    description: "Screen reader label of the file picker",
  },
  reportProblem: { message: "Report a problem", description: "Link to the project's issue forms" },
  replaceSettings: { message: "Replace my settings with these", description: "Button" },
  fileHolds: {
    message: "This file holds: $1.",
    description: "$1 lists the sites and parameters in an imported file (in English)",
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
  turnOnForSiteLabel: {
    message: "Turn Link Cleaner on for $1",
    description: "Screen reader label; $1 a site",
  },
  none: { message: "None.", description: "An empty list" },
  parametersKeptOnASite: { message: "Parameters kept on a site", description: "Heading" },
  nameOnSite: { message: "$1 on $2", description: "$1 a parameter name, $2 a site" },
  welcomeTitle: { message: "Link Cleaner is on", description: "Welcome page heading" },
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
  welcomeWhyHeading: {
    message: "Why it asks to read and change data on all sites",
    description: "Welcome page heading",
  },
  welcomeWhy: {
    message:
      "Tracking can sit in a link to any site, so the cleaning rules have to apply to every page you open. Link Cleaner looks at nothing on a page but its links, and sends nothing anywhere: no account, no analytics, no remote rules.",
    description: "Welcome page",
  },
  welcomeBrokeHeading: { message: "If a site breaks", description: "Welcome page heading" },
  welcomeBroke: {
    message:
      "Open Link Cleaner from the toolbar and turn it off for that site, or keep just the one parameter the site needs.",
    description: "Welcome page",
  },
  welcomeOpenSettings: { message: "Open the settings", description: "Welcome page button" },
} as const satisfies Record<string, EnglishMessage>;

/** The key of a message. */
export type MessageKey = keyof typeof englishMessages;

/** A translation: every message, nothing more. */
type Translation = { readonly [Key in MessageKey]: string };

/** Spanish. */
const spanishMessages: Translation = {
  extensionName: "Link Cleaner",
  extensionDescription: "Quita el rastreo de los enlaces automáticamente. Nada sale de tu equipo.",
  commandCopyPageLink: "Copiar el enlace limpio de esta página",
  menuCopyCleanLink: "Copiar enlace limpio",
  menuCopyWithCleanLinks: "Copiar con enlaces limpios",
  menuCopyPageLink: "Copiar el enlace limpio de esta página",
  popupTitle: "Link Cleaner",
  settingsTitle: "Ajustes de Link Cleaner",
  pausedNotice: "En pausa: Link Cleaner no está limpiando nada.",
  notAWebPage: "Link Cleaner solo funciona en páginas web.",
  allowOnSite: "Permitir en $1",
  notAllowedOnSite: "Link Cleaner no tiene permiso en $1, así que aquí no se limpian los enlaces.",
  cleanedOnThisTab: "enlaces limpiados en esta pestaña hasta ahora",
  removedCount: "×$1",
  keepHere: "Mantener aquí",
  keepNameOnSite: "Mantener $1 en $2",
  keptOnSite: "Se mantienen en $1:",
  removeAgain: "Volver a quitar",
  stopKeepingNameOnSite: "Dejar de mantener $1 en $2",
  offOnSites: "Desactivado en $1.",
  turnOnFor: "Activar en $1",
  turnOffFor: "Desactivar en $1",
  copied: "Copiado.",
  clipboardRefused: "El portapapeles rechazó el enlace.",
  lifetimeCleaned: "enlaces limpiados desde que instalaste Link Cleaner",
  pauseEverywhere: "Pausar en todas partes",
  resumeCleaning: "Reanudar la limpieza",
  showCountOnButton: "Mostrar el recuento de esta pestaña en el botón",
  alsoRemoveEverywhere: "Quitar también en todas partes:",
  remove: "Quitar",
  stopRemovingName: "Dejar de quitar $1",
  parameterNamePlaceholder: "nombre del parámetro",
  parameterNameLabel: "Un nombre de parámetro que quitar en todas partes",
  add: "Añadir",
  exportSettings: "Exportar ajustes",
  openSettingsPage: "Todos los ajustes, importar, probar un enlace…",
  importSettingsLabel: "Importar ajustes:",
  importSettingsFileLabel: "Importar ajustes desde un archivo",
  reportProblem: "Informar de un problema",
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
  turnOnForSiteLabel: "Activar Link Cleaner en $1",
  none: "Ninguno.",
  parametersKeptOnASite: "Parámetros que se mantienen en un sitio",
  nameOnSite: "$1 en $2",
  welcomeTitle: "Link Cleaner está activado",
  welcomeIntro:
    "A partir de ahora se quita el rastreo de cada enlace que abras, antes de que la petición salga del navegador. No hay nada que configurar.",
  welcomeWhatHeading: "Qué hace",
  welcomeWhatClean:
    "Quita parámetros de rastreo como utm_source y fbclid, para que la barra de direcciones quede limpia.",
  welcomeWhatSkip:
    "Se salta los envoltorios de redirección y las páginas AMP, y acorta los enlaces de productos de Amazon.",
  welcomeWhatCopy:
    "Haz clic derecho en un enlace, en la página o en un texto seleccionado para copiarlo limpio. Atajo: $1.",
  welcomeWhyHeading: "Por qué pide leer y cambiar datos en todos los sitios",
  welcomeWhy:
    "El rastreo puede ir en un enlace a cualquier sitio, así que las reglas de limpieza tienen que aplicarse a cada página que abras. Link Cleaner solo mira los enlaces de una página y no envía nada a ninguna parte: sin cuenta, sin analítica, sin reglas remotas.",
  welcomeBrokeHeading: "Si un sitio deja de funcionar",
  welcomeBroke:
    "Abre Link Cleaner desde la barra de herramientas y desactívalo en ese sitio, o mantén solo el parámetro que ese sitio necesita.",
  welcomeOpenSettings: "Abrir los ajustes",
};

/** German. */
const germanMessages: Translation = {
  extensionName: "Link Cleaner",
  extensionDescription: "Entfernt Tracking automatisch aus Links. Nichts verlässt deinen Rechner.",
  commandCopyPageLink: "Bereinigten Link dieser Seite kopieren",
  menuCopyCleanLink: "Bereinigten Link kopieren",
  menuCopyWithCleanLinks: "Mit bereinigten Links kopieren",
  menuCopyPageLink: "Bereinigten Link dieser Seite kopieren",
  popupTitle: "Link Cleaner",
  settingsTitle: "Link-Cleaner-Einstellungen",
  pausedNotice: "Pausiert: Link Cleaner bereinigt gerade nichts.",
  notAWebPage: "Link Cleaner funktioniert nur auf Webseiten.",
  allowOnSite: "Auf $1 erlauben",
  notAllowedOnSite:
    "Link Cleaner ist auf $1 nicht erlaubt, daher werden Links hier nicht bereinigt.",
  cleanedOnThisTab: "Links in diesem Tab bisher bereinigt",
  removedCount: "×$1",
  keepHere: "Hier behalten",
  keepNameOnSite: "$1 auf $2 behalten",
  keptOnSite: "Behalten auf $1:",
  removeAgain: "Wieder entfernen",
  stopKeepingNameOnSite: "$1 auf $2 nicht mehr behalten",
  offOnSites: "Aus auf $1.",
  turnOnFor: "Für $1 einschalten",
  turnOffFor: "Für $1 ausschalten",
  copied: "Kopiert.",
  clipboardRefused: "Die Zwischenablage hat den Link abgelehnt.",
  lifetimeCleaned: "Links bereinigt, seit du Link Cleaner installiert hast",
  pauseEverywhere: "Überall pausieren",
  resumeCleaning: "Bereinigen fortsetzen",
  showCountOnButton: "Anzahl dieses Tabs auf der Schaltfläche zeigen",
  alsoRemoveEverywhere: "Außerdem überall entfernen:",
  remove: "Entfernen",
  stopRemovingName: "$1 nicht mehr entfernen",
  parameterNamePlaceholder: "Parametername",
  parameterNameLabel: "Ein Parametername, der überall entfernt wird",
  add: "Hinzufügen",
  exportSettings: "Einstellungen exportieren",
  openSettingsPage: "Alle Einstellungen, Import, Link testen …",
  importSettingsLabel: "Einstellungen importieren:",
  importSettingsFileLabel: "Einstellungen aus einer Datei importieren",
  reportProblem: "Problem melden",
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
  turnOnForSiteLabel: "Link Cleaner für $1 einschalten",
  none: "Keine.",
  parametersKeptOnASite: "Auf einer Website behaltene Parameter",
  nameOnSite: "$1 auf $2",
  welcomeTitle: "Link Cleaner ist aktiv",
  welcomeIntro:
    "Ab jetzt wird Tracking aus jedem Link entfernt, den du öffnest, bevor die Anfrage deinen Browser verlässt. Es gibt nichts einzurichten.",
  welcomeWhatHeading: "Was es tut",
  welcomeWhatClean:
    "Entfernt Tracking-Parameter wie utm_source und fbclid, damit die Adressleiste sauber bleibt.",
  welcomeWhatSkip: "Überspringt Weiterleitungen und AMP-Seiten und kürzt Amazon-Produktlinks.",
  welcomeWhatCopy:
    "Klicke mit der rechten Maustaste auf einen Link, die Seite oder markierten Text, um ihn bereinigt zu kopieren. Tastenkürzel: $1.",
  welcomeWhyHeading: "Warum es Daten auf allen Websites lesen und ändern möchte",
  welcomeWhy:
    "Tracking kann in einem Link zu jeder Website stecken, daher müssen die Bereinigungsregeln für jede Seite gelten, die du öffnest. Link Cleaner sieht sich auf einer Seite nur die Links an und sendet nichts irgendwohin: kein Konto, keine Analyse, keine Regeln aus dem Netz.",
  welcomeBrokeHeading: "Wenn eine Website nicht mehr funktioniert",
  welcomeBroke:
    "Öffne Link Cleaner in der Symbolleiste und schalte es für diese Website aus, oder behalte nur den einen Parameter, den die Website braucht.",
  welcomeOpenSettings: "Einstellungen öffnen",
};

/** French. */
const frenchMessages: Translation = {
  extensionName: "Link Cleaner",
  extensionDescription:
    "Retire automatiquement le pistage des liens. Rien ne quitte votre appareil.",
  commandCopyPageLink: "Copier le lien propre de cette page",
  menuCopyCleanLink: "Copier le lien propre",
  menuCopyWithCleanLinks: "Copier avec des liens propres",
  menuCopyPageLink: "Copier le lien propre de cette page",
  popupTitle: "Link Cleaner",
  settingsTitle: "Réglages de Link Cleaner",
  pausedNotice: "En pause : Link Cleaner ne nettoie rien.",
  notAWebPage: "Link Cleaner ne fonctionne que sur les pages web.",
  allowOnSite: "Autoriser sur $1",
  notAllowedOnSite: "Link Cleaner n'est pas autorisé sur $1, donc les liens n'y sont pas nettoyés.",
  cleanedOnThisTab: "liens nettoyés dans cet onglet jusqu'ici",
  removedCount: "×$1",
  keepHere: "Garder ici",
  keepNameOnSite: "Garder $1 sur $2",
  keptOnSite: "Gardés sur $1 :",
  removeAgain: "Retirer à nouveau",
  stopKeepingNameOnSite: "Ne plus garder $1 sur $2",
  offOnSites: "Désactivé sur $1.",
  turnOnFor: "Activer pour $1",
  turnOffFor: "Désactiver pour $1",
  copied: "Copié.",
  clipboardRefused: "Le presse-papiers a refusé le lien.",
  lifetimeCleaned: "liens nettoyés depuis l'installation de Link Cleaner",
  pauseEverywhere: "Mettre en pause partout",
  resumeCleaning: "Reprendre le nettoyage",
  showCountOnButton: "Afficher le nombre de cet onglet sur le bouton",
  alsoRemoveEverywhere: "Retirer aussi partout :",
  remove: "Retirer",
  stopRemovingName: "Ne plus retirer $1",
  parameterNamePlaceholder: "nom du paramètre",
  parameterNameLabel: "Un nom de paramètre à retirer partout",
  add: "Ajouter",
  exportSettings: "Exporter les réglages",
  openSettingsPage: "Tous les réglages, importer, tester un lien…",
  importSettingsLabel: "Importer des réglages :",
  importSettingsFileLabel: "Importer des réglages depuis un fichier",
  reportProblem: "Signaler un problème",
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
  turnOnForSiteLabel: "Activer Link Cleaner pour $1",
  none: "Aucun.",
  parametersKeptOnASite: "Paramètres gardés sur un site",
  nameOnSite: "$1 sur $2",
  welcomeTitle: "Link Cleaner est activé",
  welcomeIntro:
    "Désormais, le pistage est retiré de chaque lien que vous ouvrez, avant que la requête ne quitte votre navigateur. Il n'y a rien à configurer.",
  welcomeWhatHeading: "Ce qu'il fait",
  welcomeWhatClean:
    "Retire les paramètres de pistage comme utm_source et fbclid, pour que la barre d'adresse reste propre.",
  welcomeWhatSkip:
    "Évite les redirections et les pages AMP, et raccourcit les liens de produits Amazon.",
  welcomeWhatCopy:
    "Faites un clic droit sur un lien, la page ou un texte sélectionné pour le copier propre. Raccourci : $1.",
  welcomeWhyHeading: "Pourquoi il demande à lire et modifier les données sur tous les sites",
  welcomeWhy:
    "Le pistage peut se trouver dans un lien vers n'importe quel site, donc les règles de nettoyage doivent s'appliquer à chaque page que vous ouvrez. Link Cleaner ne regarde rien d'autre que les liens d'une page et n'envoie rien nulle part : pas de compte, pas de statistiques, pas de règles à distance.",
  welcomeBrokeHeading: "Si un site ne fonctionne plus",
  welcomeBroke:
    "Ouvrez Link Cleaner depuis la barre d'outils et désactivez-le pour ce site, ou gardez seulement le paramètre dont ce site a besoin.",
  welcomeOpenSettings: "Ouvrir les réglages",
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
