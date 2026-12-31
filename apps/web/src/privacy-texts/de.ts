import type { PrivacyTexts } from '../privacy.ts';

export const de: PrivacyTexts = {
  who: 'OpenTavli ist eine kostenlose Seite zum Tavlispielen, ohne Werbung und ohne Tracking. Diese Person betreibt sie und ist für deine Daten verantwortlich. Schreib ihr, wenn du Fragen dazu hast.',
  storeTitle: 'Was wir speichern, warum und wie lange',
  storeIntro:
    'Du kannst lernen, Aufgaben lösen und zu zweit an einem Gerät spielen, ohne uns Daten über dich zu geben. Wenn du im Internet oder gegen den Computer spielst, speichern wir Folgendes.',
  howLong: 'Wie lange:',
  data: {
    account: {
      what: 'Name, E-Mail-Adresse, Sprache, Passwort (nur als Hash)',
      why: 'Dein Konto, Links, um es zu bestätigen oder das Passwort zu ersetzen, und E-Mails, wenn dich jemand zu einem Match einlädt. Diese kannst du auf der Seite deines Kontos ausschalten.',
      howLong:
        'Bis du das Konto löschst. Ein nicht bestätigtes Konto verschwindet nach 24 Stunden.',
    },
    matches: {
      what: 'Matches mit jedem Wurf und Zug, Ergebnissen und Zeiten',
      why: 'Spielen, Wiederholungen, die öffentliche Würfelprüfung, Turniere.',
      howLong: 'Ohne Frist. Wenn du das Konto löschst, wird dein Name daraus entfernt.',
    },
    computerGames: {
      what: 'Spiele gegen den Computer mit jedem Wurf und Zug, Ergebnis und Zeit, und dein Name, wenn du angemeldet bist',
      why: 'Damit die Personen, die diese Seite verwalten, sehen können, was gespielt wird.',
      howLong: 'Ohne Frist. Wenn du das Konto löschst, wird dein Name daraus entfernt.',
    },
    ratings: {
      what: 'Wertungen, Spieler, denen du folgst oder die du blockierst',
      why: 'Passende Gegner finden, Ranglisten.',
      howLong: 'Bis du das Konto löschst.',
    },
    chat: {
      what: 'Chatnachrichten',
      why: 'Das Gespräch in einem Match.',
      howLong: 'Bis du das Konto löschst. Nachrichten von Gästen bleiben beim Match.',
    },
    reports: {
      what: 'Meldungen, mit dem Chat des Matches',
      why: 'Damit ein Moderator entscheiden kann.',
      howLong: 'Bis das gemeldete Konto gelöscht wird.',
    },
    decisions: {
      what: 'Entscheidungen von Moderatoren',
      why: 'Um sie später zu prüfen.',
      howLong: 'Ohne Frist, ohne den Namen eines gelöschten Kontos.',
    },
    signals: {
      what: 'Vergleich deiner gewerteten Matches mit der Engine',
      why: 'Ein Hinweis auf unfaire Hilfe. Es entscheidet immer ein Mensch.',
      howLong: 'Bis du das Konto löschst.',
    },
    push: {
      what: 'Adresse deines Browsers für Benachrichtigungen',
      why: 'Nur wenn du Benachrichtigungen einschaltest.',
      howLong: 'Bis du sie ausschaltest, dich abmeldest oder das Konto löschst.',
    },
    guest: {
      what: 'Eine Zufallszahl für Gäste',
      why: 'Damit du dein Match wiederfindest.',
      howLong: '30 Tage nach dem letzten Besuch, oder solange ein Match dazu gehört.',
    },
    logs: {
      what: 'IP-Adresse, Zeit und Adresse jeder Anfrage, in Protokollen',
      why: 'Damit die Seite läuft und Missbrauch gestoppt wird.',
      howLong: '6 Monate.',
    },
    backups: {
      what: 'Sicherungen der Datenbank',
      why: 'Um sie nach einem Ausfall wiederherzustellen.',
      howLong: '14 Tage.',
    },
  },
  store: [
    'Ein pausiertes Match oder eines ohne Zeitlimit wird nach 90 Tagen ohne Spiel gelöscht oder endet ohne Ergebnis.',
    'Die Kontodaten brauchen wir für den Dienst, den du nutzen willst. Protokolle, Meldungen und der Vergleich mit der Engine dienen unserem Interesse an einer sicheren und fairen Seite. Benachrichtigungen brauchen deine Einwilligung, die du jederzeit zurücknehmen kannst.',
    'Alle können deinen Namen, den Tag deiner Anmeldung, deine Wertungen und deine beendeten Matches sehen. Bei Matches aus der Lobby und aus Turnieren kann man zuschauen, während sie gespielt werden. Deine E-Mail-Adresse können nur die Personen sehen, die diese Seite verwalten. Die Personen, die diese Seite verwalten, können alle Matches sehen, auch private und solche gegen den Computer, und ihnen zuschauen, während sie gespielt werden.',
  ],
  age: (years) => `Du musst mindestens ${years} Jahre alt sein, um ein Konto zu erstellen.`,
  othersTitle: 'Wer sonst noch Daten bekommt',
  othersIntro:
    'Wir verkaufen keine Daten und geben sie nicht für Werbung weiter. Die Datenbank liegt auf unserem eigenen Server in der Schweiz. Drei Arten von Firmen sind beteiligt, und sie können Daten auch außerhalb der Schweiz und der EU verarbeiten:',
  others: {
    Cloudflare:
      'leitet den gesamten Verkehr zwischen dir und unserem Server. Die Firma sieht deine IP-Adresse und kann technisch lesen, was gesendet wird. Sie speichert auch verschlüsselte Kopien unserer Sicherungen in der EU, die sie nicht lesen kann.',
    Resend:
      'stellt unsere E-Mails zu. Die Firma bekommt deine E-Mail-Adresse, deinen Namen und den Text der E-Mail. Sie speichert alle Daten, auch Angaben zu E-Mails, Protokolle und API-Aufzeichnungen, in den USA.',
  },
  browserMaker: 'Der Hersteller deines Browsers',
  browserMakerText:
    '(Google, Mozilla, Apple oder Microsoft) leitet Benachrichtigungen weiter, wenn du sie einschaltest. Ihr Text ist verschlüsselt, und nur dein Browser kann ihn lesen.',
  browserTitle: 'Cookies und Speicher in deinem Browser',
  browser: [
    'Wir verwenden nur, was die Seite zum Funktionieren braucht, darum gibt es kein Cookie-Banner. Ein Cookie hält dich angemeldet, und einer lässt Gäste ihr Match wiederfinden. Beide gelten bis 30 Tage nach deinem letzten Besuch.',
    'Deine Einstellungen, dein Fortschritt bei Lektionen und Aufgaben, auf dem Gerät gespeicherte Matches und eine Kopie der App zum Spielen ohne Netz bleiben in deinem Browser. Davon werden nur Matches gegen den Computer auch an uns gesendet. Du kannst sie in den Einstellungen des Browsers löschen.',
  ],
  rightsTitle: 'Deine Rechte',
  rights: [
    'Auf deiner Kontoseite kannst du deine Daten herunterladen und dein Konto sofort löschen. Kopien bleiben danach bis zu 14 Tage in Sicherungen. Wenn dein Konto beim Löschen gesperrt ist, bleibt ein Hash deiner E-Mail-Adresse bis zum Ende der Sperre.',
    'Du kannst uns auch fragen, was wir über dich speichern, es berichtigen oder löschen lassen, der Verwendung widersprechen oder sie einschränken lassen. Schreib an die E-Mail-Adresse oben.',
    'Wenn du meinst, dass wir falsch mit deinen Daten umgehen, kannst du dich beim Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB) in der Schweiz beschweren oder bei der Datenschutzbehörde an deinem Wohnort in der EU.',
  ],
  changesTitle: 'Änderungen',
  changes:
    'Wenn die Seite etwas Neues zu speichern beginnt, ändern wir zuerst diese Erklärung. Das Datum oben sagt, welche Fassung du liest.',
};
