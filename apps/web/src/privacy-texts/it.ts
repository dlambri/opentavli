import type { PrivacyTexts } from '../privacy.ts';

export const it: PrivacyTexts = {
  who: 'OpenTavli è un sito gratuito per giocare a tavli, senza pubblicità e senza tracciamento. Questa persona lo gestisce ed è responsabile dei tuoi dati. Scrivile per qualsiasi domanda in proposito.',
  storeTitle: 'Che cosa conserviamo, perché e per quanto tempo',
  storeIntro:
    'Puoi imparare, risolvere problemi e giocare con un’altra persona sullo stesso dispositivo senza darci alcun dato su di te. Quando giochi online o contro il computer, conserviamo quanto segue.',
  howLong: 'Per quanto:',
  data: {
    account: {
      what: 'Nome, indirizzo email, lingua, password (solo come hash)',
      why: 'Il tuo account, i link per confermarlo o cambiare la password, e le email quando qualcuno ti invita a una partita. Queste le puoi disattivare nella pagina del tuo account.',
      howLong: 'Finché non elimini l’account. Un account non confermato sparisce dopo 24 ore.',
    },
    matches: {
      what: 'Partite con ogni lancio e mossa, risultati e tempi',
      why: 'Gioco, replay, il controllo pubblico dei dadi, tornei.',
      howLong: 'Senza limiti di tempo. Quando elimini l’account, il tuo nome viene tolto.',
    },
    computerGames: {
      what: 'Partite contro il computer con ogni lancio e mossa, il risultato e l’ora, e il tuo nome se hai effettuato l’accesso',
      why: 'Perché chi amministra il sito possa vedere che cosa si gioca.',
      howLong: 'Senza limiti di tempo. Quando elimini l’account, il tuo nome viene tolto.',
    },
    ratings: {
      what: 'Punteggi, giocatori che segui o blocchi',
      why: 'Trovare avversari adatti, classifiche.',
      howLong: 'Finché non elimini l’account.',
    },
    chat: {
      what: 'Messaggi della chat',
      why: 'La conversazione durante una partita.',
      howLong: 'Finché non elimini l’account. I messaggi degli ospiti restano con la partita.',
    },
    reports: {
      what: 'Segnalazioni, con la chat della partita',
      why: 'Perché un moderatore possa decidere.',
      howLong: 'Finché l’account segnalato non viene eliminato.',
    },
    decisions: {
      what: 'Decisioni dei moderatori',
      why: 'Per verificarle in seguito.',
      howLong: 'Senza limiti di tempo, senza il nome di un account eliminato.',
    },
    signals: {
      what: 'Confronto delle tue partite classificate con il motore',
      why: 'Un indizio di aiuto scorretto. Decide sempre una persona.',
      howLong: 'Finché non elimini l’account.',
    },
    push: {
      what: 'Indirizzo del tuo browser per le notifiche',
      why: 'Solo se attivi le notifiche.',
      howLong: 'Finché non le disattivi, esci o elimini l’account.',
    },
    guest: {
      what: 'Un numero casuale per gli ospiti',
      why: 'Perché tu possa ritrovare la tua partita.',
      howLong: '30 giorni dopo l’ultima visita, o finché gli appartiene una partita.',
    },
    logs: {
      what: 'Indirizzo IP, ora e indirizzo di ogni richiesta, nei registri',
      why: 'Far funzionare il sito e fermare gli abusi.',
      howLong: '6 mesi.',
    },
    backups: {
      what: 'Copie di sicurezza del database',
      why: 'Per ripristinarlo dopo un guasto.',
      howLong: '14 giorni.',
    },
  },
  store: [
    'Una partita in pausa, o senza limiti di tempo, viene eliminata o finisce senza risultato dopo 90 giorni senza gioco.',
    'I dati dell’account ci servono per offrirti il servizio che chiedi. Registri, segnalazioni e confronto con il motore servono al nostro interesse per un sito sicuro e corretto. Le notifiche richiedono il tuo consenso, che puoi ritirare in qualsiasi momento.',
    'Tutti possono vedere il tuo nome, il giorno in cui ti sei iscritto, i tuoi punteggi e le tue partite finite. Le partite della lobby e dei tornei si possono guardare mentre vengono giocate. Il tuo indirizzo email lo può vedere solo chi amministra questo sito. Chi amministra questo sito può vedere tutte le partite, anche quelle private e quelle contro il computer, e guardarle mentre vengono giocate.',
  ],
  age: (years) => `Devi avere almeno ${years} anni per creare un account.`,
  othersTitle: 'Chi altro riceve dati',
  othersIntro:
    'Non vendiamo dati e non li cediamo per pubblicità. Il database è sul nostro server in Svizzera. Sono coinvolti tre tipi di aziende, che possono trattare dati fuori dalla Svizzera e dall’UE:',
  others: {
    Cloudflare:
      'trasporta tutto il traffico tra te e il nostro server. Vede il tuo indirizzo IP e tecnicamente può leggere ciò che viene inviato. Conserva anche nell’UE copie cifrate delle nostre copie di sicurezza, che non può leggere.',
    Resend:
      'consegna le nostre email. Riceve il tuo indirizzo email, il tuo nome e il testo dell’email. Conserva tutti i dati, compresi i dettagli delle email, i registri e le tracce dell’API, negli Stati Uniti.',
  },
  browserMaker: 'Il produttore del tuo browser',
  browserMakerText:
    '(Google, Mozilla, Apple o Microsoft) inoltra le notifiche, se le attivi. Il loro testo è cifrato, e solo il tuo browser può leggerlo.',
  browserTitle: 'Cookie e memoria nel tuo browser',
  browser: [
    'Usiamo solo ciò che serve al sito per funzionare, perciò non c’è un avviso sui cookie. Un cookie ti tiene collegato, e uno permette a un ospite di ritrovare la sua partita. Entrambi durano 30 giorni dopo la tua ultima visita.',
    'Le tue impostazioni, i tuoi progressi in lezioni e problemi, le partite salvate sul dispositivo e una copia dell’app per giocare offline restano nel tuo browser. Di questi dati, solo le partite contro il computer vengono inviate anche a noi. Puoi eliminarli nelle impostazioni del browser.',
  ],
  rightsTitle: 'I tuoi diritti',
  rights: [
    'Nella pagina del tuo account puoi scaricare i tuoi dati ed eliminare subito l’account. Dopo, alcune copie restano nelle copie di sicurezza fino a 14 giorni. Se il tuo account è sospeso quando lo elimini, un hash del tuo indirizzo email resta fino alla fine della sospensione.',
    'Puoi anche chiederci che cosa conserviamo su di te, farlo correggere o eliminare, opporti al suo uso o chiederci di limitarlo. Scrivi all’indirizzo email qui sopra.',
    'Se pensi che trattiamo male i tuoi dati, puoi presentare un reclamo all’Incaricato federale della protezione dei dati e della trasparenza (IFPDT) in Svizzera, o all’autorità per la protezione dei dati del luogo in cui vivi nell’UE.',
  ],
  changesTitle: 'Modifiche',
  changes:
    'Quando il sito comincia a conservare qualcosa di nuovo, modifichiamo prima questa informativa. La data in alto dice quale versione stai leggendo.',
};
