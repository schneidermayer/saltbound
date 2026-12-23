// Complete English / German (Österreich/Tirol) localization module for Saltbound.
let currentLang = (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null
    if (q === 'de' || q === 'en') return q
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('saltbound-lang') : null
    if (saved === 'de' || saved === 'en') return saved
  } catch {}
  return 'en'
})()

export const getLang = () => currentLang
export function setLang(lang) {
  currentLang = lang === 'de' ? 'de' : 'en'
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem('saltbound-lang', currentLang)
  } catch {}
  return currentLang
}

const UI_DE = {
  title: 'Salzgebunden · Die Achte Glocke',
  subtitle: 'Die Achte Glocke',
  credits: 'Tirol   ◆   Eine Geschichte aus dem Inntal',
  continue: 'Reise fortsetzen',
  newJourney: 'Neue Reise',
  coopLan: 'Koop · LAN & Browser (Mara & Veit)',
  controls: 'Steuerung',
  langToggle: 'Sprache · Deutsch',
  langToggleEn: 'Language · English',
  guideBtn: 'Buch',
  mapBtn: 'Karte',
  gearBtn: 'Ausrüstung',
  coopBtn: 'Koop',
  chordBtn: 'Akkord',
  paused: 'Pausiert',
  resume: 'Fortsetzen',
  saveMemory: 'Erinnerung speichern',
  gearAlchemy: 'Ausrüstung & Alchemie',
  fieldGuide: 'Feldhandbuch',
  valleyMap: 'Inntalkarte',
  titleScreen: 'Titelbild',
  settings: 'Einstellungen',
  atmosphere: 'Atmosphäre',
  resolution: 'Auflösung',
  audio: 'Ton',
  music: 'Musik',
  voices: 'Stimmen',
  sfx: 'Effekte',
  volumeMaster: 'Gesamt',
  volumeMusic: 'Musik',
  volumeSfx: 'Effekte',
  volumeVoice: 'Stimmen',
  camSens: 'Kameratempo',
  invertY: 'Y-Achse umkehren',
  on: 'Ein',
  off: 'Aus',
  fullscreen: 'Vollbild umschalten',
  confirmTitle: 'Neue Reise beginnen?',
  confirmCopy: 'Ein Neubeginn überschreibt deine gespeicherte Erinnerung.',
  startNew: 'Neue Reise starten',
  done: 'Fertig ↵',
  next: 'Weiter ↵',
  keybinds: 'Tastenbelegung',
  saltArts: 'Salzkünste',
  free: 'Frei',
  focus: 'Fokus',
  downTitle: 'Die Glocke verstummt',
  downCopy: 'Veit bewahrt deine letzte Erinnerung im Salz.',
  wakeLast: 'An letzter Erinnerung erwachen',
  veitGreet: '„Soll ich diesen Augenblick im Salz festhalten?“',
  askDir: 'Nach dem Weg fragen',
  waitHere: 'Hier warten',
  followMe: 'Folge mir und kämpfe an meiner Seite',
  stanceTag: 'Gefährten-Haltung (Eigener Wille)',
  stanceFree: '✦ Freier Wille · Kundschaftet, flankiert & friert ein',
  stanceGuard: '🛡 Wächter · Bleibt nah, schützt & heilt Mara',
  stanceHold: '◇ Stellung halten · Wartet bis zum Ruf (G)',
  missingPostDone: 'Vermisste Post · Erledigt',
  missingPostAsk: 'Nach der vermissten Post fragen',
  learnShatter: 'Zerschmetternder Hieb lernen · 18 Silber',
  elsbethTitle: 'Elsbeths Stand',
  elsbethQuote: '„Stahl, Wolle und Bergtinkturen.“',
  silver: 'Silber',
  soldOut: 'Ausverkauft.',
  inheritance: 'Das Erbe',
  sevenFamilies: 'Die sieben Familien warten auf der Stiege.',
  endCommon: 'Den Berg unter den Familien teilen',
  endRiver: 'Den Stollen schließen und die Fähre bauen',
  armory: 'Waffenkammer',
  satchel: 'Beutel · zum Anlegen klicken',
  suppliesAlchemy: 'Vorräte & Alchemie',
  worn: 'Angelegt',
  draught: 'Trank',
  sage: 'Salbei',
  tonic: 'Tonikum',
  frostOil: 'Frostöl',
  sharpen: 'Schärfen · 15 Ag',
  quests: 'Aufgaben',
  arts: 'Künste',
  people: 'Personen',
  lore: 'Chronik',
  chapter: 'Kapitel',
  replayScenes: 'Szenen wiederholen',
  landmarkPages: 'Handbuchseiten',
  undiscovered: 'Unentdeckt',
  innValley: 'Inntal',
  trackStory: '◆ Geschichte verfolgen',
  fastTravel: 'Schnellreise',
  mapFoot: 'Klick: Markieren · Shift+Klick: Partner pingen · Gold: Ziel · Flamme: Schale · Weiß: Mara · Türkis: Veit',
  coopTitle: 'Koop · LAN & Browser (Mara & Veit)',
  coopHostTag: 'Host (Als Mara spielen)',
  coopHostDesc: 'Hoste deine Welt auf diesem Mac. Dein Mitspieler tritt als <b>Veit</b> über die Mac-App oder <b>jeden Browser</b> im selben WLAN bei.',
  coopHostDescBrowser: 'Hoste deine Welt in diesem Browser als <b>Mara</b>. Teile den Browser-Link, damit dein Mitspieler als <b>Veit</b> beitritt.',
  coopHostBtn: 'Spiel hosten (Mara)',
  coopHostOpenBrowser: 'Hosten & Browser-Tab öffnen (Veit)',
  coopHostingBtn: 'Hostet als Mara ✓',
  coopBrowserLinkLabel: 'Browser-Beitrittslink (jedes Gerät im selben WLAN)',
  coopCopyLink: 'Browser-Link kopieren',
  coopOpenBrowser: 'Im Browser öffnen',
  coopCopied: 'Browser-Beitrittslink kopiert',
  coopDisconnect: 'Koop trennen',
  coopRallyBtn: '✦ Zum Partner salzschreiten (2×G)',
  coopSparBtn: '⚔ Freundschaftsduell (PvP) starten',
  coopSparStopBtn: '⚔ Freundschaftsduell beenden',
  coopRolesTitle: 'Asymmetrische Rollen · Beide frei im gesamten Tal',
  coopRoleMara: '<b>Mara · Silberprobiererin</b> — 3er-Klingenkombo, Parade, Glut-Schmetterschlag, Silex-Flug & Fluchbiss.',
  coopRoleVeit: '<b>Veit · Salzseher</b> — Völlig frei im Tal & in Gebäuden, 3er-Stabkadenz (Resonanzlanze), Solensiegel, Eisbann, geteilte Zuflucht, Heilflut & Cinder-Drachenfeuer.',
  coopJoinTag: 'Beitreten (Als Veit spielen)',
  coopJoinBrowserLive: '✦ Mara im Browser beitreten (Veit)',
  coopBrowserJoinHint: 'Öffne den Browser-Link des Hosts oder füge IP / Link unten ein.',
  coopAddrPlaceholder: 'Host-IP oder http://… Link',
  coopScan: 'Suche im lokalen Netzwerk nach Saltbound-Macs…',
  coopJoinIp: 'Als Veit beitreten',
  // Atmospheres & Resolutions
  'Golden Hour': 'Goldene Stunde',
  'Alpine Noon': 'Alpenmittag',
  'Lantern Dusk': 'Laternendämmerung',
  Performance: 'Leistung',
  Balanced: 'Ausgewogen',
  Retina: 'Retina',
}

export function t(key) {
  if (currentLang !== 'de') return key
  return UI_DE[key] || key
}

export const DE_PLACES = {
  hall: 'Hall in Tirol',
  church: 'St. Nikolaus',
  mint: 'Burg Hasegg',
  shrine: 'Der Salzschrein',
  roof: 'Goldenes Dachl',
  bridge: 'Innbrücke',
  pit: 'Der Achte Schmelzofen',
  roost: 'Der Rote Horst',
  bank: 'Mariahilf',
}

export const DE_CHAPTERS = [
  ['Die achte Glocke', 'Sprich daheim mit Veit.'],
  ['Die hohle Münze', 'Wirke Revelio bei St. Nikolaus.'],
  ['Der Preis des Salzes', 'Besiege die Münzwachen mit Veit. Prüfe den Prägestempel auf Burg Hasegg.'],
  ['Atem des Berges', 'Verbrenne drei Siegel am Salzschrein mit Drachenfeuer.'],
  ['Ein Testament in zwei Händen', 'Lande am Schrein und öffne das Testament.'],
  ['Das Pferd im Fluss', 'Besiege die falschen Wachen und birg das Wachssiegel auf der Innbrücke.'],
  ['Unter tausend Sonnen', 'Wirke Revelio unter dem Goldenen Dachl.'],
  ['Eine geliehene Stimme', 'Frag Veit, wessen Stimme er geliehen hat.'],
  ['Die letzte Probiererin', 'Brich Ruprechts Rüstung, enthülle die Naht mit Revelio und beiß durch seinen silbernen Kragen.'],
  ['Was die Lebenden schulden', 'Kehre heim und entscheide mit Veit über das Erbe des Berges.'],
  ['Nach dem Tauwetter', 'Erkunde das Tal, erledige Aufträge und zähme den roten Drachen.'],
]

export const DE_TALE = {
  0: [
    ['Mara', 'Sieben Glocken für die sieben Männer im Stollen. Ich habe eine achte gehört, Veit. Sie sprach mit der Stimme meiner Mutter.'],
    ['Veit', 'Dann hat Ruprecht seine erste Münze ausgegeben. Hier — sie lag im Lohn einer Witwe. Halt sie zwischen deine Zähne.'],
    ['Mara', 'Sie summt. Das ist die Melodie, mit der sie früher die Salzwagen gezählt hat.'],
    ['Veit', 'Deine Mutter vermachte den Berg den Familien, die ihn abbauen. Im Morgengrauen verlas der Münzmeister ein zweites Testament. Darin nannte sie ihn als Alleinerben — sechs Tage nach ihrem Tod.'],
    ['Veit', 'Bring die Münze nach St. Nikolaus. Wirke Revelio, wo die Glocke ihren Schatten wirft. Ich gehe mit dir.'],
  ],
  1: [
    ['Mara', 'Auf dem Silber liegen zwei Gesichter. Eines ist meine Mutter. Das andere bin ich.'],
    ['Veit', 'Ruprecht vergoldet Blei mit gestohlenem Atem der Toten. Siehst du den feinen Zahnabdruck? Du hast einst jeden Rohling geprüft, bevor er Hasegg verließ.'],
    ['Mara', 'Ich habe diese Münzen beglaubigt. Jede einzelne. Ich will den Prägestempel sehen.'],
    ['Veit', 'Ruf Silex. Er kennt deinen Pfiff noch. Flieg südwärts über die Dächer zur Münze — ich treffe dich im Hof.'],
  ],
  2: [
    ['Mara', 'Eine kleine Mulde unter dem Stempel — und ein Milchzahn. Ich weiß noch, als ich ihn verlor. Mutter kaufte ihn mir für eine Zwetschke ab.'],
    ['Veit', 'Sie ließ ihn in den Stempel ein, um das Silber an dich zu binden. Nach dem alten Gesetz des Probierbisses kann keine Klinge und kein Drachenfeuer eine Fälschung aus diesem Stempel brechen — nur deine eigenen Zähne. Selbst den silbernen Kragen, den Ruprecht trägt.'],
    ['Mara', 'Jemand hat eine Karte ins Eisen geritzt. Drei Schlösser westlich der Stadt.'],
    ['Veit', 'Dort haben wir das wahre Testament verborgen. Salzschlösser schmelzen nur im Drachenfeuer. Flieg tief und gib Silex das Zeichen.'],
  ],
  4: [
    ['Mara', '„Ein Anteil für jede Hand, die eine Grubenlampe hinablässt.“ Ihre Handschrift. Aber jemand hat das Siegel herausgeschnitten.'],
    ['Veit', 'Ein Bote brachte es nach Innsbruck. Er erreichte die Brücke nie. Man fand seine Schimmelstute noch gesattelt am Ufer.'],
    ['Mara', 'Auf Hasegg sagtest du „wir“. Woher wusstest du, wo das Testament lag?'],
    ['Veit', 'Ich war ihr Zeuge. Bring das Siegel unter das Goldene Dachl — dort wirst du sehen, was ich bezeugt habe.'],
  ],
  5: [
    ['Mara', 'Ein Klumpen Wachs in einem bleiernen Hufeisen. Darunter ein zweiter Abdruck — ein kleiner Zweig Weinraute.'],
    ['Veit', 'Mein Siegel. Mit diesem Zweig habe ich deiner Mutter das Schreiben gelehrt.'],
    ['Mara', 'Dann sehen wir nach, was du damit besiegelt hast. Östlich von hier, unter den Kupferschindeln.'],
  ],
  6: [
    ['The seal', 'Im Gold erscheint ein Schlafgemach. Ruprecht dreht eine Schraube. Ein silberner Kragen schließt sich. Ein Mann im Tuch einer Sterbenden beginnt zu diktieren.'],
    ['Mara', 'Dieser Husten zwischen den Worten. Ich höre ihn jeden Winter, seit ich denken kann.'],
    ['Veit', 'Frag mich, Mara. Ich schulde dir die Antwort mit meiner eigenen Stimme.'],
  ],
  7: [
    ['Veit', 'Ich spielte deine Mutter. Der Gerichtsschreiber lauschte hinter dem Vorhang. Ruprecht versprach, den gefluteten Stollen zu öffnen, wenn ich ihm den Berg gäbe.'],
    ['Mara', 'Und die sieben Männer?'],
    ['Veit', 'Er schickte sieben Münzen an ihre Frauen. Ich hätte es dir sagen können — stattdessen folgte ich dir wie Vergil in jenem alten Buch, in der Hoffnung, dir noch dienen zu dürfen.'],
    ['Mara', 'In Bouguereaus Gemälde aus dem Achten Kreis der Fälscher beißt der Rächer dem Alchemisten in den Hals. Wolltest du das tun?'],
    ['Veit', 'Meine Zähne würden brechen. Nur dein Zahnabdruck im Hasegger Stempel hält den Fluch zusammen. Kein Schwert und kein Feuer kann ihn bannen — tötetest du ihn mit Stahl, blieben die acht Stimmen für immer im Blei gefangen. Enthülle mit Revelio die Naht an seinem Kragen und beiß hindurch. Nur so bricht der Fluch.'],
  ],
  8: [
    ['Ruprecht', 'Sieh dir das Tal an, kleine Probiererin. Jedes Brot mit unserem Silber bezahlt. Wie viele Witwen danken dir, wenn ihr Lohn zu Blei zerfällt?'],
    ['Mara', 'Ich habe die Bücher geführt. Ich weiß genau, was wir ihnen schulden.'],
    ['Ruprecht', 'Du rechnest noch in Münzen. Ich rechne in Wintern. Sehen wir, wer sich noch einen leisten kann.'],
  ],
  9: [
    ['The furnace', 'Das Silber spaltet sich zwischen deinen Zähnen. Der Fluch des Achten Kreises zerbricht — der Münzmeister stürzt als gebrochener Greis zu Boden, und acht Stimmen steigen wie Mauersegler aus seiner Kehle in den Nachthimmel.'],
    ['Mara', 'Die achte bleibt stumm. Sie nimmt meine Hand, zeichnet einen Zweig Weinraute in meine Handfläche und lässt los.'],
    ['Veit', 'Der Berg gehört nun deiner Entscheidung. Ich warte dort, wo das Küchenfenster das erste Licht fängt.'],
  ],
  common: [
    ['Mara', 'Wir teilen die Urkunde in sieben Anteile und einen gemeinsamen achten. Der achte bezahlt Holz und Pumpen, bevor irgendwer Gewinn zieht.'],
    ['Veit', 'Und was soll ich neben meinen eigenen Namen schreiben?'],
    ['Mara', 'Was du getan hast. Und darunter die Namen der Männer, die du retten wolltest. Lass das Buch offen.'],
    ['One winter later', 'Am ersten Tag des Tauwetters bringt ein Mädchen einen Salzwagen ans Küchentor. Er trägt acht Stempel. Sie bittet um Bezahlung in Zwetschken.'],
  ],
  river: [
    ['Mara', 'Niemand erbt einen Berg. Zerschlagt den Stempel. Gebt das eingelagerte Silber den Familien und lasst den Fluss die Stollen nehmen.'],
    ['Veit', 'Die Stadt wird ein neues Gewerbe brauchen.'],
    ['Mara', 'Wir haben zwei Städte, einen Fluss und einen Drachen, der einen Brückenbalken tragen kann. Damit beginnen wir. Den Rest erzählst du dem Gericht.'],
    ['One winter later', 'An der neuen Fähre schaukeln sieben Laternen über dem Wasser. Ein Kind zeigt auf ihr Spiegelbild: „Acht“, besteht es. Diesmal lasse ich die Zahl stehen.'],
  ],
}

export const DE_SPEAKERS = {
  Mara: { name: 'Mara', role: 'Silberprobiererin von Hall' },
  Veit: { name: 'Veit', role: 'Salzseher' },
  Ruprecht: { name: 'Ruprecht', role: 'Münzmeister · Der falsche Erbe' },
  Elsbeth: { name: 'Elsbeth', role: 'Kerzenzieherin von Hall' },
  Jörg: { name: 'Jörg', role: 'Kupferschmied von Innsbruck' },
  Leni: { name: 'Leni', role: 'Fährfrau von Mariahilf' },
  'The seal': { name: 'Das Siegel', role: 'Vision im Gold' },
  'The furnace': { name: 'Der Achte Ofen', role: 'Bann des Fluchs' },
  'One winter later': { name: 'Einen Winter später', role: 'Epilog · Inntal' },
  'The Inn': { name: 'Der Inn', role: 'Fluss der Laternen' },
  'Seven wicks': { name: 'Sieben Dochte', role: 'Gedenken' },
}

export const DE_SPELLS = {
  reveal: { name: 'Revelio', summary: 'Enthüllt verborgene Truhen, Briefe, Spuren und Schwachstellen für 10 Sekunden.' },
  ember: { name: 'Glut', summary: 'Schleudert einen Feuerblitz für 30 arkanen Schaden (löst bei gefrorenen Gegnern Schmetterschlag aus).' },
  ice: { name: 'Raureif', summary: 'Friert nahe Gegner in Alpenkristall ein (3,6 s) und verlangsamt Ruprecht.' },
  ward: { name: 'Ägis', summary: 'Errichtet für 4 Sekunden einen arkanen Schutzschild gegen alle Angriffe und Drachenfeuer.' },
  bloom: { name: 'Blüte', summary: 'Heilt sofort 44 Lebenskraft in einem Wirbel aus alpinem Licht (heilt im Koop auch den Partner).' },
}

export const DE_VEIT_SPELLS = {
  reveal: { name: 'Salzsicht', summary: 'Enthüllt Handbuchseiten, Briefe, Truhen und Schwachstellen und bricht gegnerische Schilde.' },
  ember: { name: 'Solensiegel', summary: 'Runenblitz: Belegt Gegner mit Solensiegel (+30 % Mara-Schaden, -25 % Gegnerschaden) oder zündet Zwillingsschmettern.' },
  ice: { name: 'Eisbann', summary: 'Weite 18-m-Frostwelle (3,8 s) — bereitet Maras Zwillingsschmettern perfekt vor.' },
  ward: { name: 'Zuflucht', summary: 'Schützt Veit UND Mara (22 m) mit einer Zwillings-Ägis und stellt +15 Fokus her.' },
  bloom: { name: 'Heilflut', summary: 'Heilt Veit und Mara (+44 LP, 22 m) und belebt Mara sogar aus bis zu 16 m Entfernung wieder.' },
}

export const DE_KIT = {
  sword: ['Probiererschwert', 'Waffe', '20 Schaden · schnelle Hiebe'],
  axe: ['Hasegger Beil', 'Waffe', '42 Schaden · weiter Schwung'],
  spear: ['Inn-Lanze', 'Waffe', '31 Schaden · große Reichweite'],
  armor: ['Münz-Brigantine', 'Rüstung', '25 % weniger Schaden'],
  cloak: ['Mantel vom Inn', 'Umhang', 'Doppelte Fokus-Erholung'],
  helm: ['Lindwurmreif', 'Kopf', '+35 maximale Lebenskraft'],
  charm: ['Stern der Witwe', 'Hals', '+40 % stärkere Salzkünste'],
}

export const DE_VEIT_KIT = {
  staff: ['Rautenstab', 'Stab', '22 Blitz · flinke Resonanz'],
  crystalStaff: ['Innsbrucker Kristallstab', 'Stab', '32 Blitz · verstärkte Runen'],
  scepter: ['Salzturm-Zepter', 'Stab', '38 Blitz · breite Resonanzlanze'],
  mantle: ['Sehermantel', 'Umhang', 'Doppelter Fokus & -15 % Schaden'],
  signet: ['Kantoren-Siegel', 'Kopf', '+35 maximale Lebenskraft für Veit'],
  brooch: ['Glockenbronze-Fibel', 'Hals', '+40 % stärkere Seherkünste & Heilung'],
}

export const DE_CONTROLS = [
  ['W A S D', 'Bewegen relativ zur Kamera'],
  ['Ziehen · ← → ↑ ↓', 'Kamera drehen und neigen'],
  ['Shift · Leertaste', 'Sprint / Drachenschub · Ausweichrolle'],
  ['Linksklick · F', '3er-Nahkampfkombo & Finisher · Drachenfeuer'],
  ['Rechtsklick · X', 'Salzparade · Flügelböe (Ausweichrolle) im Drachenflug'],
  ['R · 1 2 3 4', 'Revelio (+ Goldspur) · Glut · Raureif · Ägis · Blüte'],
  ['Z', 'Der Achte Akkord · Zwillings-Akkord im Koop (wenn voll)'],
  ['N · Tab', 'Goldene Spur / Koop-Ping · Ziel anvisieren'],
  ['E', 'Interagieren, öffnen, Partner wiederbeleben oder in den Hals beißen'],
  ['G · H', 'Partner rufen / 2×G Salzschritt · heimkehren'],
  ['V · T · C', 'Drachen rufen/landen · Autopilot · Sturzflug-Schub'],
  ['Mausrad', 'Kamerazoom anpassen'],
  ['Q · 5 · 6', 'Heiltrank · Salztonikum · Frostöl'],
  ['O · B · P', 'Atmosphäre wechseln · Fotomodus · FPS-Anzeige'],
  ['I · J · M · Esc', 'Ausrüstung · Feldhandbuch · Karte · Pause'],
]

export const DE_ERRANDS = [
  ['Sieben Dochte', 'Finde Elsbeth am Haller Marktplatz.'],
  ['Der Lampenschmied', 'Frag Jörg beim Goldenen Dachl nach sieben Kupferlaternen.'],
  ['Der Fährmannszoll', 'Bring die Laternen zu Leni am Ufer von Mariahilf. Nimm einen Heiltrank für ihre Hände mit.'],
  ['Die Rückkehr', 'Erzähl Elsbeth, was der Inn zurückgebracht hat.'],
  ['Sieben Dochte', 'Die Familien haben den Inn erleuchtet. Für jeden verlorenen Bergmann brennt ein Docht.'],
]

export const DE_BARKS = {
  Veit: [
    'Das Salz summt noch immer, Mara. Wann immer du bereit bist.',
    'Halt deinen Fokus ruhig. Das Tal hat Ohren.',
  ],
  Elsbeth: [
    'Mara! Frischer Talg, gute Wolle und scharfer Stahl, wenn du etwas brauchst.',
    'Der Markt ist heute still, abgesehen von den Glocken.',
  ],
  Jörg: ['Komm in die Schmiede, Probiererin. Pass auf die Funken auf.'],
  Leni: ['Die Strömung kommt heute eiskalt von den Bergen.'],
  mount_dragon: 'Silex! Hinauf in den Himmel!',
  mount_wild: 'Cinder! Breite deine Schwingen aus!',
}

export const DE_DIALOGUE = {
  "Veit::I gave the courier two letters for my sisters. He hid them in wayside chests on the west road.":
    'Ich gab dem Boten zwei Briefe für meine Schwestern mit. Er versteckte sie in Wegtruhen an der Weststraße.',
  "Veit::Cast Revelio near the blue marks on your map and bring both back to me.":
    'Wirke Revelio nahe den blauen Zeichen auf deiner Karte und bring beide zu mir zurück.',
  "Veit::Thank you. Take my mother's silver star — it strengthens every salt art.":
    'Danke dir. Nimm den silbernen Stern meiner Mutter — er stärkt jede deiner Salzkünste.',
  "Leni::I've burnt both palms trying to hold the rope. A healing draught would see us across. Try your kitchen, or ask Elsbeth.":
    'Ich habe mir beide Handflächen am Seil verbrannt. Ein Heiltrank würde uns hinüberhelfen. Schau in deiner Küche nach oder frag Elsbeth.',
  "Elsbeth::I know that sound. You carry my husband's last wage. Every time I put the coin away it rolled back under his empty chair.":
    'Diesen Klang kenne ich. Du trägst den letzten Lohn meines Mannes. Jedes Mal, wenn ich die Münze weglegte, rollte sie zurück unter seinen leeren Stuhl.',
  'Mara::What can I do?': 'Was kann ich tun?',
  'Elsbeth::I have seven wicks, one for each of the missing. Take them to Jörg in Innsbruck. Ask for the small lamps, the kind a person can float on the river.':
    'Ich habe sieben Dochte — einen für jeden der Vermissten. Bring sie zu Jörg nach Innsbruck und bitte ihn um die kleinen Laternen, die man auf dem Fluss treiben lassen kann.',
  'Jörg::I made these for the gallery. You can have them, but the copper is too heavy to float.':
    'Die habe ich für den Stollen geschmiedet. Du kannst sie haben, aber das Kupfer ist zu schwer zum Schwimmen.',
  "Veit::I can write a feather's name on each one. An old trick of mine.":
    'Ich kann auf jede den Namen einer Feder schreiben. Ein altes Kunststück von mir.',
  'Jörg::Then hurry to Leni. She tends the ferry west of the bridge. Take a draught. The ropes have cut her hands raw.':
    'Dann eil dich zu Leni. Sie hütet die Fähre westlich der Brücke. Nimm einen Heiltrank mit — die Seile haben ihre Hände wund geschnitten.',
  'Leni::That salve is good. Keep hold of the bow while I set them down.':
    'Die Salbe tut gut. Halt den Bug fest, während ich sie ins Wasser setze.',
  'The Inn::Three lamps turn in the current. Four join them. From each little copper dish a black crust of lead peels away and sinks.':
    'Drei Laternen drehen sich in der Strömung. Vier folgen ihnen. Von jeder kleinen Kupferschale löst sich eine schwarze Bleikruste und sinkt.',
  "Leni::Take this back to Elsbeth. It's the button off her man's cuff. It was lying in the bottom of the very last lamp.":
    'Bring das zurück zu Elsbeth. Das ist der Knopf vom Ärmel ihres Mannes — er lag am Boden der allerletzten Laterne.',
  'Elsbeth::Two holes too close together and one right through the edge. He made it himself.':
    'Zwei Löcher zu dicht beieinander und eines fast am Rand. Den hat er selbst geschnitzt.',
  'Mara::She puts it on the chair, in the hollow worn into the wood. This time it stays.':
    'Sie legt ihn auf den Stuhl, in die Mulde, die ins Holz abgewetzt ist. Diesmal bleibt er liegen.',
  'Seven wicks::You receive 24 silver and two sprigs of sage. The lanterns will keep burning at the bridge.':
    'Du erhältst 24 Silber und zwei Zweige Salbei. Die Laternen werden an der Brücke weiterbrennen.',
  "Jörg::Hold the silver to the light and turn it on its side. See the thin black line? I'd trust a promise from a fox before I'd trust that coin.":
    'Halt das Silber ins Licht und dreh es auf die Kante. Siehst du die feine schwarze Linie? Eher trau ich dem Wort eines Fuchses als dieser Münze.',
  "Leni::That mare was soaked to the ears. I dried her with my best shawl and still she wouldn't let me lift her hoof.":
    'Die Stute war bis über die Ohren durchnässt. Ich habe sie mit meinem besten Tuch abgerieben, und trotzdem ließ sie mich ihren Huf nicht heben.',
  "Elsbeth::I've taken a share in the ferry. We're calling it the Little Plum. Will you come to the launch?":
    'Ich habe einen Anteil an der Fähre genommen. Wir nennen sie die Kleine Zwetschke. Kommst du zum Stapellauf?',
  'Elsbeth::The pump broke yesterday. For once the foreman had money enough to mend it before the next shift.':
    'Gestern ist die Pumpe gebrochen. Zum ersten Mal hatte der Steiger genug Geld, um sie noch vor der nächsten Schicht zu flicken.',
  "Jörg::I've taken a share in the ferry. We're calling it the Little Plum. Will you come to the launch?":
    'Ich habe einen Anteil an der Fähre genommen. Wir nennen sie die Kleine Zwetschke. Kommst du zum Stapellauf?',
  'Jörg::The pump broke yesterday. For once the foreman had money enough to mend it before the next shift.':
    'Gestern ist die Pumpe gebrochen. Zum ersten Mal hatte der Steiger genug Geld, um sie noch vor der nächsten Schicht zu flicken.',
  "Leni::I've taken a share in the ferry. We're calling it the Little Plum. Will you come to the launch?":
    'Ich habe einen Anteil an der Fähre genommen. Wir nennen sie die Kleine Zwetschke. Kommst du zum Stapellauf?',
  'Leni::The pump broke yesterday. For once the foreman had money enough to mend it before the next shift.':
    'Gestern ist die Pumpe gebrochen. Zum ersten Mal hatte der Steiger genug Geld, um sie noch vor der nächsten Schicht zu flicken.',
}

export const DE_RANKS = [
  'Probiererlehrling',
  'Silberprobiererin',
  'Salzseherin',
  'Hüterin der Glocke',
  'Meisterin des Tals',
  'Herrin der Achten Glocke',
]

export const DE_DOORWAYS = {
  church: 'St. Nikolaus',
  shop: 'Elsbeths Laden',
  mint: 'Münze Burg Hasegg',
  smithy: 'Jörgs Werkstatt',
  'St. Nikolaus': 'St. Nikolaus',
  'Elsbeth’s Shop': 'Elsbeths Laden',
  'Burg Hasegg Mint': 'Münze Burg Hasegg',
  'Jörg’s Workshop': 'Jörgs Werkstatt',
}

export const DE_DISTRICTS = {
  'Hall   /   St. Nikolaus': 'Hall   /   St. Nikolaus',
  'Hall   /   Elsbeth’s Shop': 'Hall   /   Elsbeths Laden',
  'Hall   /   Burg Hasegg Mint': 'Hall   /   Münze Burg Hasegg',
  'Innsbruck   /   Jörg’s Workshop': 'Innsbruck   /   Jörgs Werkstatt',
}

export const DE_BRAZIERS = {
  hall: 'Haller Markt-Feuerschale',
  road: 'Salzstraßen-Feuerschale',
  shrine: 'Schrein-Feuerschale',
  innsbruck: 'Innkai-Feuerschale',
  'Hall Market Brazier': 'Haller Markt-Feuerschale',
  'Salt Road Brazier': 'Salzstraßen-Feuerschale',
  'Shrine Overlook Brazier': 'Schrein-Feuerschale',
  'Inn Quay Brazier': 'Innkai-Feuerschale',
}

export const DE_GUIDE_PAGES = {
  hearth: {
    title: 'Der Herd der Silberprobiererin',
    lore: 'Über dem gekalkten Kamin hängt das Drachenbanner von Hall. Jede ehrliche Probe beginnt an diesem Feuer, wo Silber gegen Bergsalz gewogen wird.',
  },
  nikolaus: {
    title: 'Die sieben Glocken von St. Nikolaus',
    lore: 'Sieben Bronzeglocken hängen im Haller Pfarrturm — geläutet in der Dämmerung für die sieben Bergleute, die im gefluteten Stollen blieben.',
  },
  fountain: {
    title: 'Brunnen am Oberen Stadtplatz',
    lore: 'Händler von Brixen bis Innsbruck tränkten hier ihre Saumpferde vor der Innbrücke. Sein Steinbecken trägt noch immer das Flüstern des Markts.',
  },
  hasegg: {
    title: 'Der Münzerturm von Burg Hasegg',
    lore: 'Hier wurden die ersten Silbertaler Tirols geprägt. Der Zahnabdruck einer Probiererin auf dem Rohling galt mehr als jedes Wachssiegel.',
  },
  shrine: {
    title: 'Der Alpine Salzschrein',
    lore: 'Aus Nordketten-Kalk gehauen, wo einst Solequellen die Wiese aufbrachen. Salzschlösser hier weichen allein dem Feuer eines Drachen.',
  },
  bridge: {
    title: 'Die alte Innbrücke',
    lore: 'Ein hölzerner Übergang zwischen Mariahilf und Innsbrucks Stadttor. Sieben Kupferlaternen unter diesen Pfeilern sinken selbst im Tauwetter nicht.',
  },
  goldenroof: {
    title: 'Das Goldene Dachl von Innsbruck',
    lore: 'Über zweitausend feuervergoldete Kupferschindeln fangen das letzte Alpenlicht. Unter Revelio erinnert sich das Gold an jedes Gelübde in seinem Schatten.',
  },
}

export const DE_ITEM_LORE = {
  sword: 'Ausgewogen für flinke Proben und enge Gassen; sein Messingknebel trägt den Haller Stempel.',
  axe: 'Im Hof von Burg Hasegg geschmiedet, um Silberbarren und Plattenpanzer gleichermaßen zu spalten.',
  spear: 'Eine schlanke Lanze von der Innbrücke, gewichtet für weite Stöße über schmalen Stein.',
  armor: 'Vernieteter geschwärzter Stahl über geöltem Leder. Lenkt ein Viertel jedes Treffers ab.',
  cloak: 'Schwerer petrolgrüner Samt mit achtzackigem Stern. Lässt Fokus doppelt so schnell zurückkehren.',
  helm: 'Geflügeltes Alpeneisen mit smaragdgrüner Jade. Stärkt die Trägerin mit +35 Lebenskraft.',
  charm: 'Trug dreißig Jahre lang den Mantel von Veits Mutter. Verstärkt jede Salzkunst um 40 %.',
  potion: 'Warme Bergsalbei-Tinktur. Taste Q im Kampf stellt sofort 60 Lebenskraft wieder her.',
  herb: 'Duftender silbergrüner Salbei vom Inn-Ufer. Ein Zweig daheim ergibt zwei Heiltränke.',
  silver: 'Ehrliche Tiroler Silbertaler. Nutzbar bei Elsbeth, in der Waffenkammer oder für Veits Lehre.',
  letter: 'Versiegelt mit blassem Zauberwachs und einem Zweig Weinraute. Nur unter Revelio sichtbar.',
  dragon: 'Folgt noch immer Maras Pfiff über die Dächer von Hall. Ruhige Schwingen, treuer Blick.',
  wild: 'Hoch über dem Roten Horst gezähmt. Sein Atem brennt heißer als jede Esse im Tal.',
  staff: 'Aus altem Rautenholz mit einem Steinsalzkristall in Messing. Lenkt flinke Salzblitze.',
  crystalStaff: 'Aus Innsbrucker Stollenquarz geschliffen. Verstärkt Solensiegel und Eisbann über weite Höfe.',
  scepter: 'Gekrönt von der Stimmgabel der achten Glocke. Entfesselt Resonanzlanzen für Maras Klinge.',
  mantle: 'Mit Salzsilberfaden gewebt. Verdoppelt Veits Fokus-Erholung und mildert Treffer um 15 %.',
  signet: 'Ein alter Kantorenring an einer Stirnschnur. Stärkt Veit mit +35 Lebenskraft.',
  brooch: 'Aus Haller Glockenbronze gegossen. Verstärkt Veits Seherkünste und die Heilflut.',
}

export const DE_CODEX = {
  Mara: {
    name: 'Mara',
    role: 'Silberprobiererin von Hall',
    bio: 'Tochter der verstorbenen Haller Bergmeisterin. Ihre Zähne prüften jeden Silberrohling aus Hasegg — und nun hört sie das Lied ihrer Mutter in der Münze einer Witwe.',
  },
  Veit: {
    name: 'Veit',
    role: 'Salzseher',
    bio: 'Gelehrter der Salzerinnerung und alter Chroniken. Er geht an Maras Seite, bannt Augenblicke in Kristall und trägt ein eigenes Geständnis mit sich.',
  },
  Ruprecht: {
    name: 'Ruprecht',
    role: 'Münzmeister · Der falsche Erbe',
    bio: 'Herr des Achten Schmelzofens. Er vergoldet Blei mit gestohlenen Stimmen und trägt einen silbernen Kragen, geschmiedet für ewige Winter.',
  },
  Elsbeth: {
    name: 'Elsbeth',
    role: 'Kerzenzieherin von Hall',
    bio: 'Führt einen Kerzen- und Warenstand am Haller Marktplatz. Der letzte Lohn ihres Mannes rollt immer wieder unter seinen leeren Stuhl zurück.',
  },
  Jörg: {
    name: 'Jörg',
    role: 'Kupferschmied von Innsbruck',
    bio: 'Meisterschmied nahe dem Goldenen Dachl. Er erkennt falsches Silber am schwarzen Grat und hämmert Laternen für die tiefen Stollen.',
  },
  Leni: {
    name: 'Leni',
    role: 'Fährfrau von Mariahilf',
    bio: 'Hütet die Überfahrt westlich der Innbrücke. Die kalten Seile haben ihre Handflächen wund geschnitten, doch die Fähre treibt niemals ab.',
  },
  Silex: {
    name: 'Silex',
    role: 'Verbundener Alpendrache',
    bio: 'Ein petrolblauer gehörnter Drache mit kupferroten Schwingen. Folgt Maras Pfiff über die Türme von Hall und schmilzt Salzschlösser mühelos.',
  },
  Cinder: {
    name: 'Cinder',
    role: 'Wilder Glutflügel vom Roten Horst',
    bio: 'Ein stolzer purpurroter Drache nördlich des Salzschreins. Beugt sich nur einer würdigen Reiterin; sein Atem glüht heißer als jede Esse.',
  },
  'The Eighth Circle (after Bouguereau)': {
    name: 'Der Achte Kreis (nach Bouguereau)',
    role: 'Ölgemälde · Münze Burg Hasegg',
    bio: 'Nach William-Adolphe Bouguereaus „Dante und Vergil in der Hölle“ (1850, Inferno XXX): Im Achten Kreis der Münzfälscher verbeißt sich der Rächer im Hals des Alchemisten, während Vergil zusieht. Ruprecht hing es als Prahlerei in die Münze — nicht ahnend, dass Maras Zahnabdruck es erfüllen würde.',
  },
  'The Furies of the Salt Gallery': {
    name: 'Die Furien des Salzstollens',
    role: 'Ölgemälde · Münze Burg Hasegg',
    bio: 'Nach Bouguereaus „Gewissensbisse des Orestes“ (1862): Ein gekrönter falscher Erbe weicht unter Gewölben vor sieben bleichen Bergmannsschatten mit Grubenlampen zurück.',
  },
  'The Choir of the Eight Bells': {
    name: 'Der Chor der acht Glocken',
    role: 'Ölgemälde · St. Nikolaus',
    bio: 'Nach Bouguereaus „Gesang der Engel“ (1881): Goldgewandete Musikanten wachen im Kerzenschein über ein schlafendes Kind — gestiftet von der Knappschaft für die sieben Verlorenen und die achte Stimme.',
  },
  'The Assayer’s Bite & The Curse of the Collar': {
    name: 'Der Probierbiss & Der Fluch des Kragens',
    role: 'Chronik · Gesetz der Münze Hasegg',
    bio: 'Nach altem Haller Probierrecht bindet der Zahnabdruck im Prägestempel jede Unze Metall an die lebende Hand. Weil Maras Mutter ihren Milchzahn im Hasegger Stempel verbarg, bricht weder Stahl noch Drachenfeuer Ruprechts Kragen — allein Maras Biss durch die silberne Naht bannt den Fluch und befreit die acht Stimmen.',
  },
  'The First Mourning of Hall': {
    name: 'Die erste Trauer von Hall',
    role: 'Ölgemälde · Elsbeths Laden',
    bio: 'Nach Bouguereaus „Erste Trauer“ (1888): Eine Tiroler Witwe kniet vor dem Winterherd, während sieben Silbertaler auf dunkler Eiche schimmern.',
  },
}

const DE_PROMPTS = {
  'Use the armory': 'Waffenkammer nutzen',
  'Attune Seer gear': 'Seherausrüstung abstimmen',
  'Brew draughts': 'Heiltränke brauen',
  'Rest & save': 'Ruhen & speichern',
  'Rest by the fire': 'Am Feuer ruhen',
  'Step into Hall': 'Nach Hall hinaustreten',
  'Talk to Veit': 'Mit Veit sprechen',
  'Confront Veit': 'Veit zur Rede stellen',
  'Go home': 'Heimkehren',
  'Step outside': 'Hinausgehen',
  'Open cache': 'Truhe öffnen',
  'Bite his neck': 'In seinen Hals beißen',
  'Revive Veit': 'Veit wiederbeleben',
  'Revive Mara': 'Mara wiederbeleben',
  'Inspect the mint die': 'Prägestempel untersuchen',
  'Read the will': 'Testament lesen',
  'Recover the seal': 'Wachssiegel bergen',
  'Ring the Eighth Bell shrine (Restore HP & Focus)': 'Schrein der Achten Glocke läuten (LP & Fokus)',
  'Inspect “The Choir of the Eight Bells” (after Bouguereau)': '„Der Chor der acht Glocken“ betrachten',
  'Open reliquary chest': 'Reliquientruhe öffnen',
  'Trade with Elsbeth': 'Mit Elsbeth handeln',
  'Brew healing draughts (1 sage → 2 draughts)': 'Heiltränke brauen (1 Salbei → 2 Tränke)',
  'Inspect “The First Mourning of Hall” (after Bouguereau)': '„Die erste Trauer von Hall“ betrachten',
  'Open chandler’s coffer': 'Truhe der Kerzenzieherin öffnen',
  'Sharpen weapons at the Mint Forge (15 silver)': 'Waffen an der Münzesse schärfen (15 Silber)',
  'Inspect “The Eighth Circle” & Law of the Assayer’s Bite': '„Der Achte Kreis“ & Gesetz des Probierbisses betrachten',
  'Inspect “The Furies of the Salt Gallery” (after Bouguereau’s Orestes)': '„Die Furien des Salzstollens“ betrachten',
  'Open mint strongbox': 'Münzkasse öffnen',
  'Hone weapons at Jörg’s Anvil (15 silver)': 'Waffen an Jörgs Amboss schärfen (15 Silber)',
  'Inspect Jörg’s copper river lanterns': 'Jörgs Kupferlaternen betrachten',
  'Open smithy chest': 'Schmiedetruhe öffnen',
}

export function trPrompt(label) {
  if (!label || currentLang !== 'de') return label
  if (DE_PROMPTS[label]) return DE_PROMPTS[label]
  if (label.startsWith('Speak to ')) return 'Sprechen mit ' + label.slice(9)
  if (label.startsWith('Enter ')) {
    const rest = label.slice(6)
    return 'Betreten: ' + (DE_DOORWAYS[rest] || rest)
  }
  if (label.startsWith('Light ')) {
    const rest = label.slice(6)
    return 'Entzünden: ' + (DE_BRAZIERS[rest] || rest)
  }
  return label
}

const DE_FLOATS = {
  'BRAZIER LIT': 'FEUERSCHALE ENTZÜNDET',
  'REVIVED!': 'WIEDERBELEBT!',
  'WING GUST': 'FLÜGELBÖE',
  '✦ TWIN EIGHTH CHORD!': '✦ ZWILLINGS-AKKORD!',
  'SALT CONVERGENCE': 'SALZKONVERGENZ',
  'THE EIGHTH CHORD': 'DER ACHTE AKKORD',
  AEGIS: 'ÄGIS',
  FROZEN: 'GEFROREN',
  'TWIN SHATTER!': 'ZWILLINGSSCHMETTERN!',
  'SHATTER!': 'ZERSCHMETTERT!',
  'RESONANCE BURST!': 'RESONANZSTOSS!',
  'PAGE FOUND': 'SEITE GEFUNDEN',
  'WARD BROKEN!': 'SCHILD GEBROCHEN!',
  UNBOUND: 'ENTBLÖSST',
  'FINISHER!': 'FINISHER!',
  'DASH STRIKE': 'STURMHIEB',
  'WARDED · R': 'GESCHÜTZT · R',
  'EMBERWING SLAIN': 'GLUTFLÜGEL BESIEGT',
  'CAPTAIN DEFEATED': 'HAUPTMANN BESIEGT',
  'INQUISITOR DEFEATED': 'INQUISITOR BESIEGT',
  'PARRY!': 'PARADE!',
  'VEIT PARRY!': 'VEIT-PARADE!',
  'VEIT WINS SPAR!': 'VEIT GEWINNT!',
  'MARA WINS SPAR!': 'MARA GEWINNT!',
  'DOWNED!': 'AM BODEN!',
  'VEIT DOWNED!': 'VEIT AM BODEN!',
  'SECOND WIND': 'ZWEITER ATEM',
  'SALT BARRIER': 'SALZBARRIERE',
  'SALT TONIC': 'SALZTONIKUM',
  'FROST OIL': 'FROSTÖL',
  'BRINE SEAL': 'SOLENSIEGEL',
  'GLACIAL BIND': 'EISBANN',
  SANCTUARY: 'ZUFLUCHT',
  'TWIN AEGIS': 'ZWILLINGS-ÄGIS',
  '✦ RESONANT LANCE!': '✦ RESONANZLANZE!',
  'SALT WARD · R': 'SALZSCHILD · R',
  'MOLTEN WAVE · SPACE/X': 'GLUTWELLE · LEERTASTE/X',
  'ATTUNED!': 'RESONANZ!',
  'VEIT AEGIS': 'VEIT-ÄGIS',
  'VEIT FREEZE · 1!': 'VEIT-FROST · 1!',
  'SALT BOND +20 MP': 'SALZBAND +20 FOKUS',
}

export function trFloat(text) {
  if (!text || currentLang !== 'de') return text
  if (DE_FLOATS[text]) return DE_FLOATS[text]
  if (text.startsWith('LEVEL ')) return 'STUFE ' + text.slice(6)
  if (text.startsWith('CRIT ')) return 'KRIT ' + text.slice(5)
  if (text.startsWith('SKY RING ')) return 'HIMMELSRING ' + text.slice(9)
  if (text.endsWith(' HP')) return text.slice(0, -3) + ' LP'
  if (text.endsWith(' CO-OP HEAL')) return text.replace(' CO-OP HEAL', ' KOOP-HEILUNG')
  if (text.endsWith(' MENDING TIDE')) return text.replace(' MENDING TIDE', ' HEILFLUT')
  if (text.endsWith(' VEIT HEAL')) return text.replace(' VEIT HEAL', ' VEIT-HEILUNG')
  return text
}

const DE_STATUS = {
  Offline: 'Offline',
  Connected: 'Verbunden',
  Disconnected: 'Getrennt',
  'Starting LAN & browser host…': 'Starte LAN- & Browser-Host…',
  'Hosting LAN & Browser — waiting for Veit…': 'Hostet LAN & Browser — warte auf Veit…',
  'Waiting for Veit to join…': 'Warte auf Veit…',
  'Waiting for Veit…': 'Warte auf Veit…',
  'Waiting for Mara…': 'Warte auf Mara…',
  'Veit connected!': 'Veit verbunden!',
  'Connected to Mara!': 'Mit Mara verbunden!',
  'Veit disconnected — waiting for Veit…': 'Veit getrennt — warte auf Veit…',
  'Reconnecting…': 'Verbinde neu…',
  'Connecting to browser relay…': 'Verbinde mit Browser-Relay…',
  'Joining as Veit…': 'Trete als Veit bei…',
  'Connected — waiting for Mara…': 'Verbunden — warte auf Mara…',
  'Connection failed — check host link or run npm run coop': 'Verbindung fehlgeschlagen — Link prüfen oder npm run coop starten',
}

export function trStatus(text) {
  if (!text || currentLang !== 'de') return text
  if (DE_STATUS[text]) return DE_STATUS[text]
  const retry = text.match(/^Connection lost — retrying \((\d+\/\d+)\)…$/)
  if (retry) return `Verbindung verloren — neuer Versuch (${retry[1]})…`
  if (text.startsWith('Connecting to ')) return 'Verbinde mit ' + text.slice(14)
  if (text.startsWith('Invalid address: ')) return 'Ungültige Adresse: ' + text.slice(17)
  return text
}

const DE_TOASTS = {
  'Press G to speak to Veit, or walk to him and press E.': 'Drücke G für Veit oder geh zu ihm und drücke E.',
  'Use your browser’s full screen command.': 'Nutze den Vollbild-Befehl deines Browsers.',
  'Storage unavailable. Memory lasts until you quit.': 'Speicher nicht verfügbar. Fortschritt gilt bis zum Beenden.',
  'Veit joined your co-op game! Both players roam & fight freely.': 'Veit ist beigetreten! Beide erkunden & kämpfen völlig frei.',
  'Joined Mara’s co-op game as Veit — explore, fly Cinder & fight freely!': 'Als Veit beigetreten — erkunde, flieg Cinder & kämpfe frei!',
  'Finish the duel before binding a memory.': 'Beende das Duell, bevor du speicherst.',
  'Finish the duel first.': 'Beende zuerst das Duell.',
  'Leave battle arts for outside.': 'Kampfkünste gehören nach draußen.',
  'Valley patrols & wild emberwings stir across the Inn Valley!': 'Talpatrouillen & wilde Glutflügel regen sich im Inntal!',
  'Complete the campaign to unlock the Furnace Rematch.': 'Schließe die Geschichte ab, um den Ofen-Rückkampf freizuschalten.',
  'Echo of the Eighth Furnace  ·  Face Ruprecht once more!': 'Echo des Achten Ofens  ·  Stelle dich Ruprecht erneut!',
  'Mara entered the Furnace Rematch! Press G twice to Salt-Step to the fight!': 'Mara startete den Ofen-Rückkampf! 2×G für den Salzschritt!',
  'Echo of Ruprecht vanquished  ·  +60 silver · +100 XP': 'Echo von Ruprecht besiegt  ·  +60 Silber · +100 EP',
  'You left the Furnace Rematch.': 'Du hast den Ofen-Rückkampf verlassen.',
  'Recover before binding a memory.': 'Erhole dich zuerst, bevor du speicherst.',
  'Memory bound  ·  Progress saved': 'Erinnerung gebunden  ·  Fortschritt gespeichert',
  'Lose your pursuers first.': 'Schüttle erst deine Verfolger ab.',
  'The furnace binds you until the duel ends.': 'Der Schmelzofen hält dich bis zum Ende des Duells.',
  'Veit returned to the Hearth.': 'Veit kehrte an den Herd zurück.',
  'Veit stepped out into Hall.': 'Veit trat nach Hall hinaus.',
  'Mara returned to the Hearth (press H to join or keep exploring).': 'Mara kehrte heim (H zum Folgen oder weiter erkunden).',
  'Mara stepped into Hall (press H to step outside too).': 'Mara trat nach Hall hinaus (H zum Mitkommen).',
  'Land before entering.': 'Lande vor dem Betreten.',
  'Land to speak with Veit.': 'Lande, um mit Veit zu sprechen.',
  'Salt Bond recharging…': 'Salzband lädt sich auf…',
  'Salt Bond resonates between Mara & Veit!': 'Das Salzband klingt zwischen Mara & Veit auf!',
  'Finish nearby combat before Salt-Stepping across zones.': 'Beende den Kampf, bevor du die Zone wechselst.',
  'Connect in Co-op first.': 'Zuerst im Koop verbinden.',
  'Both players must be outdoors outside the furnace to spar.': 'Für ein Duell müssen beide draußen außerhalb des Ofens sein.',
  '✦ FRIENDLY SPAR ACTIVE · Mara vs. Veit! First to yield loses.': '✦ FREUNDSCHAFTSDUELL AKTIV · Mara gegen Veit!',
  'Friendly Spar ended · Back to Co-op.': 'Freundschaftsduell beendet · Zurück zum Koop.',
  'Look for two lost letters west of Hall. Cast Revelio near their marks on the map.': 'Suche zwei verlorene Briefe westlich von Hall. Wirke Revelio nahe ihren Markierungen.',
  'Veit teaches you to strike twice as deep on frozen targets.': 'Veit lehrt dich, gefrorene Gegner doppelt so hart zu treffen.',
  'Training costs 18 silver.': 'Die Ausbildung kostet 18 Silber.',
  'Veit acts with free will — scouting, freezing, and fighting beside you.': 'Veit handelt aus freiem Willen — er kundschaftet, friert ein und kämpft neben dir.',
  'Veit waits here. Call him with G.': 'Veit wartet hier. Ruf ihn mit G.',
  'Veit: Free Will — scouts landmarks, flanks foes & chains Shatter combos.': 'Veit: Freier Wille — kundschaftet aus, flankiert & zündet Schmetterkombos.',
  'Veit: Guardian — protects Mara closely with Sanctuary Wards & Mending Tide.': 'Veit: Wächter — bleibt nah und schützt Mara mit Zuflucht & Heilflut.',
  'Sold spare equipment  ·  +12 silver': 'Ersatzausrüstung verkauft  ·  +12 Silber',
  'Mountain sage  ·  Brew draughts at home': 'Bergsalbei  ·  Braue daheim Heiltränke',
  'Cannot fast travel during the furnace duel.': 'Keine Schnellreise während des Ofenduells.',
  'Brewed 2 healing draughts.': '2 Heiltränke gebraut.',
  'Brewed Salt Tonic (+35% ATK & focus, 45s).': 'Salztonikum gebraut (+35 % ANG & Fokus, 45 s).',
  'Crafted Frost Oil (chilling strikes, 45s).': 'Frostöl hergestellt (frostige Hiebe, 45 s).',
  'Veit’s staff attuned  ·  +5 bolt & rune power': 'Veits Stab abgestimmt  ·  +5 Blitz- & Runenkraft',
  'Weapons honed  ·  +5 damage': 'Waffen geschärft  ·  +5 Schaden',
  'Veit rested by the fire.': 'Veit ruhte am Feuer.',
  'Rested by the fire. Memory bound.': 'Am Feuer geruht. Erinnerung gespeichert.',
  'You lack the supplies for this.': 'Dir fehlen die nötigen Vorräte.',
  'The Eighth Bell resonates  ·  Vitality & Focus restored': 'Die Achte Glocke erklingt  ·  Lebenskraft & Fokus wiederhergestellt',
  'Defeat the guards first. Hold F or cast Salt Arts.': 'Besiege zuerst die Wachen. Halte F oder wirke Salzkünste.',
  'Silex will answer outdoors after the first Revelio.': 'Silex antwortet draußen nach dem ersten Revelio.',
  'The furnace binds you to the earth.': 'Der Schmelzofen bannt dich an den Boden.',
  'Find clear ground to land. T guides you to your mark.': 'Suche freien Boden zum Landen. T lenkt dich zum Ziel.',
  'Find clear ground to land.': 'Suche freien Boden zum Landen.',
  'Space rise · C dive-boost · X wing-gust · T autopilot': 'Leertaste hoch · C Sturzflug · X Flügelböe · T Autopilot',
  'Landed   ·   V to summon': 'Gelandet   ·   V zum Rufen',
  'Landed  ·  V to summon Cinder': 'Gelandet  ·  V ruft Cinder',
  'Cinder answers Veit  ·  Space rise · C dive · X gust · T auto': 'Cinder folgt Veit  ·  Leertaste hoch · C Sturz · X Böe · T Auto',
  'Cannot summon Cinder here.': 'Cinder kann hier nicht gerufen werden.',
  'Following the wind  ·  WASD to steer': 'Mit dem Wind  ·  WASD zum Lenken',
  'Cinder follows your mark  ·  WASD to steer': 'Cinder folgt deinem Ziel  ·  WASD zum Lenken',
  'Free flight': 'Freier Flug',
  'Hold F to burn the seals': 'Halte F, um die Siegel zu schmelzen',
  'Hold F to burn the seals with Cinder': 'Halte F, um die Siegel mit Cinder zu schmelzen',
  'Over your mark  ·  V to land': 'Über deinem Ziel  ·  V zum Landen',
  'Let your focus recover.': 'Lass deinen Fokus erst erholen.',
  'THE EIGHTH CHORD READY  ·  Press Z': 'DER ACHTE AKKORD BEREIT  ·  Taste Z',
  'HARMONIC CHORD READY  ·  Press Z (Chain with partner!)': 'HARMONIE-AKKORD BEREIT  ·  Taste Z (Mit Partner verketten!)',
  '✦ HARMONIC RESONANCE · THE TWIN EIGHTH CHORD!': '✦ HARMONIE-RESONANZ · DER ZWILLINGS-AKKORD!',
  'Revelio  ·  Hidden things & golden trail revealed': 'Revelio  ·  Verborgenes & Goldspur enthüllt',
  'The seam is open. Mara — approach and press E.': 'Die Naht ist offen. Mara — tritt heran und drücke E.',
  'Silver unbound  ·  Strike now': 'Silber gebrochen  ·  Schlag jetzt zu',
  'All seals broken  ·  Land and read the will': 'Alle Siegel geschmolzen  ·  Lande und lies das Testament',
  'Silver mirror  ·  Shatter it with Revelio (R)': 'Silberspiegel  ·  Brich ihn mit Revelio (R)',
  'He kneels  ·  R to see the seam at his neck': 'Er kniet  ·  R enthüllt die Naht am Hals',
  'Cinder yields  ·  Second mount unlocked. Switch with I.': 'Cinder beugt sich  ·  Zweiter Drache freigeschaltet (Taste I).',
  '+30 silver  ·  +1 mountain sage  ·  Healing draught': '+30 Silber  ·  +1 Bergsalbei  ·  Heiltrank',
  '+9 silver  ·  Healing draught': '+9 Silber  ·  Heiltrank',
  '✦ VEIT WINS THE FRIENDLY SPAR! Vitality restored.': '✦ VEIT GEWINNT DAS DUELL! Lebenskraft wiederhergestellt.',
  '✦ MARA WINS THE FRIENDLY SPAR! Vitality restored.': '✦ MARA GEWINNT DAS DUELL! Lebenskraft wiederhergestellt.',
  'Mara is downed! Veit — approach and press E or cast Mending Tide (4) to revive.': 'Mara am Boden! Veit — drücke E oder Heilflut (4) zum Wiederbeleben.',
  'Veit is downed! Mara — approach and press E or cast Bloom (4) to revive him.': 'Veit am Boden! Mara — drücke E oder Blüte (4) zum Wiederbeleben.',
  'Veit rises back into the fray!': 'Veit kehrt in den Kampf zurück!',
  'Veit revived Mara!': 'Veit hat Mara wiederbelebt!',
  'Second wind  ·  Mara catches her breath': 'Zweiter Atem  ·  Mara fasst wieder Fuß',
  'Second wind  ·  Veit catches his breath': 'Zweiter Atem  ·  Veit fasst wieder Fuß',
  'Mara entered the Eighth Furnace! Press G twice to Salt-Step to the fight!': 'Mara hat den Achten Ofen betreten! 2×G für den Salzschritt!',
  'Veit entered the Eighth Furnace! Press G twice to Salt-Step to the fight!': 'Veit hat den Achten Ofen betreten! 2×G für den Salzschritt!',
  'You fled the furnace. Ruprecht has recovered.': 'Du bist aus dem Ofen geflohen. Ruprecht hat sich erholt.',
  'Veit weaves Mending Tide to restore your strength!': 'Veit wirkt Heilflut und stärkt dich!',
  'Veit inspects an unlit Salt Brazier nearby.': 'Veit entdeckt eine unentzündete Salzfeuerschale in der Nähe.',
  'Veit senses veiled wax nearby — try Revelio (R).': 'Veit spürt verhülltes Wachs in der Nähe — wirke Revelio (R).',
  'Veit spots an unopened cache nearby.': 'Veit erspäht eine ungeöffnete Truhe in der Nähe.',
  'Healing draught purchased.': 'Heiltrank gekauft.',
  'Tracking story': 'Verfolge Geschichte',
  'After Bouguereau’s Song of the Angels: golden-robed musicians keep vigil over a child—hung in St. Nikolaus for the seven lost miners and the eighth voice.':
    'Nach Bouguereaus „Gesang der Engel“: Goldgewandete Musikanten wachen über ein Kind — in St. Nikolaus für die sieben Bergleute und die achte Stimme.',
  'After Bouguereau’s First Mourning: a Tyrolean widow kneels beside a winter hearth as seven silver talers gleam on oak—Elsbeth’s remembrance of the flooded mine.':
    'Nach Bouguereaus „Erste Trauer“: Eine Tiroler Witwe kniet am Winterherd vor sieben Silbertalern — Elsbeths Gedenken an den gefluteten Stollen.',
  'Canto XXX, Eighth Circle of Forgers: after Bouguereau’s Dante and Virgil in Hell. By Hall’s Law of the Assayer’s Bite, no sword or dragon fire can break a collar struck from Mara’s tooth-marked die—only her living teeth biting through the seam at his throat can banish the curse and free the eight voices.':
    'Canto XXX, Achter Kreis der Fälscher (nach Bouguereau): Nach Haller Probierrecht bricht weder Schwert noch Drachenfeuer einen Kragen aus Maras Stempel — allein ihr Biss durch die Naht an seinem Hals bannt den Fluch.',
  'After Bouguereau’s Remorse of Orestes: seven pale miners’ shades pursue a false heir through Hasegg’s vaulted mint.':
    'Nach Bouguereaus „Gewissensbisse des Orestes“: Sieben bleiche Bergmannsschatten verfolgen einen falschen Erben durch das Gewölbe von Hasegg.',
  'Seven hammered-copper lantern bowls line the bench—light enough to float if Veit inscribes them.':
    'Sieben gehämmerte Kupferlaternen stehen auf der Werkbank — leicht genug zum Schwimmen, wenn Veit sie beschriftet.',
}

export function trToast(msg) {
  if (!msg || currentLang !== 'de') return msg
  if (DE_TOASTS[msg]) return DE_TOASTS[msg]
  let m
  if ((m = msg.match(/^You need (\d+) more silver\.$/))) return `Dir fehlen noch ${m[1]} Silber.`
  if ((m = msg.match(/^Seal broken  ·  (\d+\/\d+)$/))) return `Siegel geschmolzen  ·  ${m[1]}`
  if ((m = msg.match(/^Letter recovered  ·  (\d+\/\d+)$/))) return `Brief geborgen  ·  ${m[1]}`
  if ((m = msg.match(/^Sky Ring  ·  (\d+\/\d+)$/))) return `Himmelsring  ·  ${m[1]}`
  if ((m = msg.match(/^Charge Ancient Magic \((\d+)%\) with combos & parries\.$/)))
    return `Lade Alte Magie (${m[1]} %) mit Kombos & Paraden auf.`
  if ((m = msg.match(/^RANK UP  ·  .+  ·  Level (\d+)$/))) {
    const lvl = Number(m[1])
    const rank = DE_RANKS[Math.min(DE_RANKS.length - 1, Math.floor((lvl - 1) / 1.6))]
    return `AUFSTIEG  ·  ${rank}  ·  Stufe ${lvl}`
  }
  if ((m = msg.match(/^Entered (.+)$/))) return `Betreten: ${DE_DOORWAYS[m[1]] || m[1]}`
  if ((m = msg.match(/^Veit entered (.+)$/))) return `Veit betrat ${DE_DOORWAYS[m[1]] || m[1]}`
  if ((m = msg.match(/^(Arrived at|Veit arrived at) (.+)$/))) {
    const placeDe = Object.entries(DE_PLACES).find(([, v]) => v === m[2])?.[1] ||
      { 'Hall in Tirol': 'Hall in Tirol', 'St. Nikolaus': 'St. Nikolaus', 'Burg Hasegg': 'Burg Hasegg', 'The salt shrine': 'Der Salzschrein', 'Golden Roof': 'Goldenes Dachl', 'Inn bridge': 'Innbrücke', 'The eighth furnace': 'Der Achte Schmelzofen', 'The red aerie': 'Der Rote Horst', Mariahilf: 'Mariahilf' }[m[2]] || m[2]
    return `${m[1].startsWith('Veit') ? 'Veit erreichte' : 'Angekommen:'} ${placeDe}`
  }
  if ((m = msg.match(/^Discover (.+) first\.$/))) return `Entdecke zuerst ${m[1]}.`
  if ((m = msg.match(/^(.+)  ·  Discovered$/))) {
    const placeDe = { 'Hall in Tirol': 'Hall in Tirol', 'St. Nikolaus': 'St. Nikolaus', 'Burg Hasegg': 'Burg Hasegg', 'The salt shrine': 'Der Salzschrein', 'Golden Roof': 'Goldenes Dachl', 'Inn bridge': 'Innbrücke', 'The eighth furnace': 'Der Achte Schmelzofen', 'The red aerie': 'Der Rote Horst', Mariahilf: 'Mariahilf' }[m[1]] || m[1]
    return `${placeDe}  ·  Entdeckt`
  }
  if ((m = msg.match(/^(.+) lit  ·  (\d+\/\d+)$/))) return `${DE_BRAZIERS[m[1]] || m[1]} entzündet  ·  ${m[2]}`
  if ((m = msg.match(/^Field Guide Page  ·  (.+) \((\d+\/\d+)\)$/))) {
    const pg = Object.values(DE_GUIDE_PAGES).find((_, i) => i >= 0) && m[1]
    const byEn = {
      'The Salt Assayer’s Hearth': DE_GUIDE_PAGES.hearth.title,
      'The Seven Bells of St. Nikolaus': DE_GUIDE_PAGES.nikolaus.title,
      'Oberer Stadtplatz Fountain': DE_GUIDE_PAGES.fountain.title,
      'The Mint Tower of Burg Hasegg': DE_GUIDE_PAGES.hasegg.title,
      'The Alpine Salt Shrine': DE_GUIDE_PAGES.shrine.title,
      'The Old Inn Bridge': DE_GUIDE_PAGES.bridge.title,
      'The Golden Roof of Innsbruck': DE_GUIDE_PAGES.goldenroof.title,
    }[pg] || pg
    return `Handbuchseite  ·  ${byEn} (${m[2]})`
  }
  if ((m = msg.match(/^(.+)  ·  I to equip$/))) {
    const k = Object.entries(DE_KIT).find(([, v]) => v[0] === m[1])?.[1]?.[0] ||
      { 'Assayer’s sword': DE_KIT.sword[0], 'Hasegg cleaver': DE_KIT.axe[0], 'River lance': DE_KIT.spear[0], 'Mint brigandine': DE_KIT.armor[0], 'Cloak of the Inn': DE_KIT.cloak[0], 'Wyvern circlet': DE_KIT.helm[0], 'Widow’s star': DE_KIT.charm[0] }[m[1]] || m[1]
    return `${k}  ·  I zum Anlegen`
  }
  if ((m = msg.match(/^Veit received (.+)  ·  I to equip$/))) {
    const vk = { 'Ruewood staff': DE_VEIT_KIT.staff[0], 'Innsbruck crystal staff': DE_VEIT_KIT.crystalStaff[0], 'Saltspire scepter': DE_VEIT_KIT.scepter[0], 'Seer’s mantle': DE_VEIT_KIT.mantle[0], 'Cantor’s signet': DE_VEIT_KIT.signet[0], 'Bell-metal brooch': DE_VEIT_KIT.brooch[0] }[m[1]] || m[1]
    return `Veit erhielt ${vk}  ·  I zum Anlegen`
  }
  if ((m = msg.match(/^\+(\d+) silver(.*)$/))) {
    return `+${m[1]} Silber` + m[2].replace('+1 sage', '+1 Salbei').replace('+1 mountain sage', '+1 Bergsalbei').replace('+1 draught', '+1 Heiltrank').replace('+1 Salt Tonic', '+1 Salztonikum')
  }
  if ((m = msg.match(/^Tracking (.+)$/))) return `Verfolge ${m[1]}`
  if ((m = msg.match(/^(Mara|Veit) Salt-Stepped to (Mara|Veit)!$/))) return `${m[1]} salzschritt zu ${m[2]}!`
  if ((m = msg.match(/^(Mara|Veit) rings the Salt Bell! \(Tap G again to Salt-Step to (Mara|Veit)\)$/)))
    return `${m[1]} läutet die Salzglocke! (G erneut für Salzschritt zu ${m[2]})`
  if ((m = msg.match(/^(Mara|Veit) struck the Chord! (Mara|Veit) — press Z within 3\.5s for TWIN EIGHTH CHORD!$/)))
    return `${m[1]} schlug den Akkord! ${m[2]} — drücke Z (3,5 s) für ZWILLINGS-AKKORD!`
  return msg
}
