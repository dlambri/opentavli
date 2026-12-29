import type { RuleTexts } from '../rules.ts';

export const it: RuleTexts = {
  intro:
    'Il tavli è la famiglia greca dei giochi di backgammon. In un incontro se ne alternano tre: Portes, Plakoto e Fevga. Questa pagina spiega le regole come valgono qui. In ogni figura giochi con il Bianco e le punte hanno i tuoi numeri.',
  arrows:
    'Una freccia continua mostra una mossa permessa. Una freccia tratteggiata con una croce mostra una mossa vietata.',
  sharedTitle: 'Che cosa vale per tutti e tre i giochi',
  questionsTitle: 'Domande frequenti',
  parts: {
    shared: {
      intro: 'Il tavoliere, i dadi e il modo di vincere sono uguali in ogni gioco.',
      rules: {
        goal: {
          title: 'Lo scopo',
          text: 'Ogni giocatore ha 15 pedine e le muove sulle 24 punte del tavoliere, dalla punta 24 fino alla punta 1. Le punte da 6 a 1 sono la tua casa. Quando tutte le tue pedine sono lì, le porti fuori. Vince la partita chi porta fuori per primo tutte le 15 pedine.',
        },
        dice: {
          title: 'Giocare i dadi',
          text: 'Lanci due dadi, e ognuno muove una pedina del suo numero. Una stessa pedina può usarli entrambi. Un doppio si gioca quattro volte. Devi giocare più dadi possibile. Se se ne può giocare solo uno dei due, deve essere il più alto, se si può. Se non c’è nessuna mossa, tocca all’avversario.',
          picture:
            'Con 6 e 5, l’ultima pedina fuori dalla tua casa può usare uno dei due dadi, ma non entrambi. Quindi devi giocare il 6.',
        },
        path: {
          title: 'Ogni passo deve finire su una punta aperta',
          text: 'Quando una pedina usa più dadi, si posa dopo ognuno di essi. Tutte queste punte devono essere aperte. Che cosa chiude una punta cambia da gioco a gioco.',
          picture:
            'Con 6 e 4, la pedina non può iniziare con il 6, perché il Nero tiene la punta 18. Va prima su 20 e poi su 14.',
        },
        bearOff: {
          title: 'Portare fuori',
          text: 'Puoi portare fuori le pedine appena tutte quelle che ti restano sono nella tua casa. Un 6 ne toglie una dalla punta 6, un 5 dalla punta 5 e così via. Puoi anche usare un dado per muovere dentro la casa.',
          picture: 'Un 6 e un 5 portano fuori una pedina dalla punta 6 e una dalla punta 5.',
        },
        highest: {
          title: 'Un dado troppo alto',
          text: 'Se un dado è più alto della tua punta più alta con una pedina, porta fuori una pedina da quella punta. Finché c’è una pedina più indietro, devi invece muovere quella.',
          picture:
            'Su 6 e 5 non c’è più nulla. Quindi questo 6 e 5 portano fuori entrambe le pedine dalla punta 4, la più alta.',
        },
        score: {
          title: 'I punti di una vittoria',
          text: 'Una vittoria vale 1 punto. Ne vale 2 se chi perde non ha portato fuori nemmeno una pedina. Non c’è la vittoria tripla e non c’è il dado del raddoppio.',
          picture:
            'Il Bianco sta per finire e il Nero non ha ancora portato fuori nulla. Sarebbe una vittoria da 2 punti.',
        },
        match: {
          title: 'L’incontro',
          text: 'Prima della prima partita, i due giocatori lanciano un dado a testa. Chi fa di più inizia, e lancia poi entrambi i dadi per il primo turno. Chi vince una partita inizia la successiva. In un incontro di tavli si giocano Portes, Plakoto e Fevga, poi di nuovo Portes, finché qualcuno arriva a 3, 5 o 7 punti. Puoi anche giocare una partita singola o un incontro con uno solo dei giochi.',
        },
      },
    },
    portes: {
      intro:
        'Portes vuol dire porte. È il gioco più vicino al backgammon: fai porte, colpisci le pedine sole e le rimandi indietro.',
      rules: {
        portesStart: {
          title: 'L’inizio',
          text: 'Ogni giocatore ha 2 pedine sulla punta 24, 5 sulla punta 13, 3 sulla punta 8 e 5 sulla punta 6. I giocatori muovono in direzioni opposte.',
          picture: 'L’inizio di Portes. La tua casa è in basso a destra, quella del Nero è sopra.',
        },
        door: {
          title: 'Le porte',
          text: 'Due o più pedine di un giocatore sulla stessa punta sono una porta. L’avversario non può arrivarci, ma può passarci sopra.',
          picture:
            'Un buon inizio con 3 e 1: le due pedine si incontrano sulla punta 5 e fanno una porta.',
        },
        hit: {
          title: 'Colpire',
          text: 'Una pedina sola può essere colpita. Se ci arrivi sopra, finisce sulla barra, al centro del tavoliere, e deve ricominciare il suo percorso.',
          picture: 'Con 4 e 2 colpisci la pedina nera sulla punta 4 e copri subito la tua.',
        },
        bar: {
          title: 'Rientrare dalla barra',
          text: 'Se hai una pedina sulla barra, deve rientrare prima che si muova qualsiasi altra. Un 1 la porta sulla punta 24, un 6 sulla punta 19. Se queste punte sono chiuse, perdi il turno.',
          picture:
            'Con 4 e 3, la punta 21 è chiusa. La pedina rientra con il 3, poi qualsiasi pedina può giocare il 4.',
        },
        hitAndRun: {
          title: 'Regola della casa: colpire e proseguire',
          text: 'Di norma una pedina che colpisce nella propria casa può proseguire nello stesso turno. In alcune case deve restare lì fino al turno seguente. Puoi disattivare questa possibilità per un nuovo incontro.',
          picture:
            'Con 4 e 2, questa pedina colpisce sulla punta 4 e prosegue fino alla punta 2. Se la regola è disattivata, deve restare su 4.',
        },
      },
    },
    plakoto: {
      intro:
        'In Plakoto nessuno viene colpito. Invece blocchi le pedine sole e le tieni ferme dove sono.',
      rules: {
        plakotoStart: {
          title: 'L’inizio',
          text: 'Tutte le 15 pedine partono dalla tua punta 24. I giocatori muovono in direzioni opposte, quindi la partenza del Nero è la tua punta 1.',
          picture: 'L’inizio di Plakoto. Tutte le pedine di ogni giocatore sono su una sola punta.',
        },
        pin: {
          title: 'Bloccare',
          text: 'Se arrivi su una pedina nera sola, la blocchi. Resta sotto la tua e non può muoversi finché tutte le tue pedine non hanno lasciato quella punta.',
          picture:
            'Con 6 e 3, due pedine bloccano quella nera sulla punta 12. Il Nero deve aspettare che se ne vadano entrambe.',
        },
        closed: {
          title: 'Punte chiuse',
          text: 'Due o più pedine chiudono una punta all’avversario. La chiude anche una pedina sola, se ne blocca un’altra lì.',
          picture:
            'La croce indica la tua pedina bloccata sulla punta 10. Non può muoversi, e le tue altre pedine non possono arrivare lì.',
        },
        mother: {
          title: 'La madre',
          text: 'L’ultima pedina sulla punta di partenza si chiama madre, in greco mana. Se la blocchi e non hai più pedine sulla tua partenza, vinci subito 2 punti.',
          picture:
            'La madre nera è sola sulla tua punta 1. Con il 4 il Bianco la blocca e vince subito.',
        },
        motherWaits: {
          title: 'Quando la tua partenza non è vuota',
          text: 'Se blocchi la madre mentre hai ancora pedine sulla tua partenza, la partita continua. Vinci appena sono uscite tutte, se la madre è ancora bloccata.',
          picture:
            'Il Bianco ha bloccato la madre nera sulla punta 1, ma 3 pedine sono ancora su 24. Prima devono andarsene.',
        },
        draw: {
          title: 'La patta',
          text: 'Se entrambe le madri sono bloccate, la partita è patta e nessuno prende punti. In un incontro di tavli si rigioca Plakoto e inizia lo stesso giocatore. Puoi anche scegliere di passare al gioco successivo.',
          picture: 'La madre bianca su 24 e la madre nera su 1 sono entrambe bloccate.',
        },
        pinnedHome: {
          title: 'Regola della casa: portare fuori con una pedina bloccata',
          text: 'Di norma puoi portare fuori le pedine anche se una delle tue è bloccata nella tua casa. Se disattivi questa possibilità, devi aspettare che sia libera.',
          picture:
            'La tua pedina sulla punta 3 è bloccata. Con la regola disattivata, il 6 non può portare fuori una pedina, e si può giocare solo il 5 dentro la casa.',
        },
      },
    },
    fevga: {
      intro:
        'In Fevga non si colpisce e non si blocca. Una pedina sola tiene una punta, e sono i muri a decidere la partita.',
      rules: {
        fevgaStart: {
          title: 'L’inizio',
          text: 'Tutte le 15 pedine partono dalla tua punta 24. Il Nero parte dall’angolo opposto, la tua punta 12. I due giocatori girano intorno al tavoliere nella stessa direzione.',
          picture: 'L’inizio di Fevga. Le frecce al centro mostrano la via per entrambi.',
        },
        first: {
          title: 'La prima pedina va da sola',
          text: 'Puoi muovere una sola pedina finché non ha superato la partenza del Nero, cioè finché non è sulla punta 11 o più in basso. Poi possono muoversi tutte.',
          picture:
            'La prima pedina è su 18. Con 3 e 2 prosegue fino a 13, appena prima della partenza del Nero. Le altre non possono ancora muoversi.',
        },
        single: {
          title: 'Una pedina chiude una punta',
          text: 'In Fevga non puoi arrivare su una punta dove l’avversario ha anche una sola pedina. Quindi conviene distribuire le pedine invece di impilarle.',
          picture:
            'Il Nero tiene le punte 6, 5 e 4. La pedina non può iniziare con il 5, ma può con il 3, e poi il 5 la porta sulla punta 3.',
        },
        wall: {
          title: 'I muri',
          text: 'Sei punte di fila sono un muro. Nessuno può superarlo, perché nessun dado è più alto di 6.',
          picture:
            'Con 6 e 1, il Bianco completa un muro da 11 a 6. Le pedine nere sulla punta 12 devono aspettare dietro.',
        },
        startQuarter: {
          title: 'Niente muro alla propria partenza',
          text: 'Alla fine del tuo turno non puoi tenere tutte le sei punte da 24 a 19. È una regola della casa che puoi disattivare.',
          picture:
            'Il Bianco tiene già le punte da 24 a 20. Con questo 5 e 1, il 5 non può occupare anche la punta 19.',
        },
        wallBeforeAll: {
          title: 'Niente muro davanti a tutte le 15 pedine',
          text: 'Non puoi completare un muro subito davanti all’avversario finché tutte le sue 15 pedine sono ancora su una sola punta. Puoi disattivare anche questa regola della casa.',
          picture:
            'Con 6 e 1, il Bianco potrebbe completare il muro da 11 a 6. Ma subito dietro ci sono tutte le pedine nere, quindi non è permesso.',
        },
      },
    },
  },
  questions: {
    price: {
      question: 'Costa qualcosa?',
      answer: 'No. Non c’è pubblicità, non c’è nulla da comprare e non si gioca per soldi.',
    },
    account: {
      question: 'Mi serve un account?',
      answer:
        'Non per imparare né per giocare. Come ospite puoi giocare contro il computer, in due sullo stesso dispositivo, con gli amici tramite un link o in incontri amichevoli dalla lobby. L’account serve per gli incontri classificati, per i tornei e per scrivere messaggi tuoi nella chat.',
    },
    backgammon: {
      question: 'In che cosa il tavli è diverso dal backgammon?',
      answer:
        'Il tavli è fatto di tre giochi, e solo Portes somiglia al backgammon. Anche lì qualcosa cambia. Non c’è il dado del raddoppio, e una vittoria non vale mai più di 2 punti. Chi vince il lancio iniziale lancia di nuovo per il primo turno.',
    },
    houseRules: {
      question: 'A casa giochiamo con altre regole. Posso sceglierle?',
      answer:
        'Sì, le più comuni. Apri le regole della casa quando inizi un incontro contro il computer, sullo stesso dispositivo, con un link o aperto nella lobby. Gli incontri classificati usano sempre le regole standard.',
    },
    noMove: {
      question: 'Perché non posso muovere una pedina?',
      answer:
        'Il tavoliere segna tutte le pedine che possono muoversi. Spesso la punta è chiusa, o c’è ancora una pedina sulla barra, o un’altra mossa usa più dadi. In Fevga la prima pedina deve superare la partenza dell’avversario prima che si muovano le altre.',
    },
    dice: {
      question: 'Posso fidarmi dei dadi?',
      answer:
        'Negli incontri online i lanci nascono da tre numeri segreti: uno per ogni giocatore e uno del server. Sono fissati prima dell’incontro e pubblicati dopo. Il controllo dei dadi ripete allora ogni lancio nel tuo browser. Contro il computer o sullo stesso dispositivo, i dadi li lancia il tuo browser.',
    },
    computer: {
      question: 'Il computer conosce il prossimo lancio?',
      answer:
        'No. Vede solo il tavoliere e il lancio che deve giocare. Ha cinque livelli, e nemmeno il più forte ha dadi migliori dei tuoi.',
    },
    connection: {
      question: 'Che cosa succede se perdo la connessione?',
      answer:
        'L’incontro continua, e quando tocca a te continua anche il tuo tempo. Riapri la pagina nello stesso browser e sei di nuovo nell’incontro. Se il tuo tempo finisce, perdi tutto l’incontro.',
    },
    rating: {
      question: 'Come funziona il rating?',
      answer:
        'Parti da 1500. Dopo ogni incontro classificato il tuo rating cambia, e cambia di più se il risultato è una sorpresa. È provvisorio finché non hai giocato abbastanza. Gli incontri di tavli e ciascuno dei tre giochi hanno un rating a parte.',
    },
    offline: {
      question: 'Posso giocare senza internet?',
      answer:
        'Sì, dopo la tua prima visita. Il gioco contro il computer o sullo stesso dispositivo, le lezioni, i problemi e questa pagina funzionano senza rete. La maggior parte dei browser può anche installare il sito come app.',
    },
    trouble: {
      question: 'Che cosa posso fare se qualcuno è maleducato o bara?',
      answer:
        'Durante un incontro puoi nascondere i messaggi degli avversari. Con un account puoi anche escludere e segnalare un giocatore. Ogni segnalazione viene letta da una persona, e l’altro giocatore non saprà chi l’ha inviata.',
    },
  },
};
