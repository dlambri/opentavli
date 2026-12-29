import type { LessonTexts } from '../lessons.ts';

export const it: LessonTexts = {
  portes: [
    {
      title: 'Il tavoliere',
      text: 'Giochi con il Bianco. Le tue pedine vanno dalla punta 24 fino alla punta 1, come mostrano le frecce. Il Nero va nella direzione opposta. Porta tutte le 15 pedine nella tua casa, le punte da 6 a 1, e poi portale fuori. Vince chi le porta fuori tutte per primo.',
    },
    {
      title: 'Muovere e fare porte',
      text: 'Ogni dado muove una pedina. Due o più tue pedine sulla stessa punta fanno una porta, dove il Nero non può entrare. Gioca questo 3 e 1 in modo da fare una porta sulla punta 5.',
      done: 'Ora tieni le punte 5, 6 e 8, e per il Nero tornare a casa è più difficile.',
    },
    {
      title: 'Punte chiuse',
      text: 'Non puoi arrivare su una punta con due o più pedine nere. Se giochi entrambi i dadi con una pedina, ogni passo deve finire su una punta aperta. Porta la pedina da 24 a 14 con questo 6 e 4.',
      done: 'Il 6 era chiuso, quindi il 4 doveva venire prima.',
    },
    {
      title: 'Colpire',
      text: 'Una pedina sola non è al sicuro. Se ci arrivi sopra, finisce sulla barra, al centro. Il Nero ha una pedina sola sulla tua punta 4. Colpiscila e fai subito una porta lì.',
      done: 'La pedina nera è sulla barra e deve ricominciare il suo percorso.',
    },
    {
      title: 'Rientrare dalla barra',
      text: 'Ora una tua pedina è sulla barra. Deve rientrare prima che si muova qualsiasi altra: un 6 la porta sulla punta 19, un 1 sulla punta 24. Con questo 4 e 3, il 4 è chiuso. Rientra con il 3 e poi gioca il 4.',
      done: 'Se nessun dado fa rientrare la pedina, perdi tutto il turno.',
    },
    {
      title: 'Usa più dadi possibile',
      text: 'Devi giocare entrambi i dadi, se c’è un modo per farlo. Se se ne può giocare solo uno dei due, deve essere il più alto. Un doppio si gioca quattro volte. Qui puoi giocare il 6 o il 5, ma non entrambi.',
      done: 'Il tavoliere ti ha fatto giocare solo il 6, perché è il dado più alto.',
    },
    {
      title: 'Portare fuori',
      text: 'Quando tutte le pedine che ti restano sono nella tua casa, puoi portarle fuori. Un 6 ne toglie una dalla punta 6, un 5 dalla punta 5. Porta fuori due pedine.',
      done: 'Se più tardi una tua pedina viene colpita, deve prima tornare a casa.',
    },
    {
      title: 'Dadi alti alla fine',
      text: 'Un dado più alto del necessario porta fuori una pedina dalla tua punta più alta, ma solo se non ce ne sono altre più indietro. Non hai pedine su 6 e 5, quindi questo lancio porta fuori pedine dalla punta 4.',
      done: 'Con dadi più bassi dovresti muovere dentro la tua casa.',
    },
    {
      title: 'Quanto vale una vittoria',
      text: 'Una vittoria vale 1 punto. Ne vale 2, cioè doppio, se chi perde non ha portato fuori nemmeno una pedina, come può succedere qui al Nero. Chi vince inizia la partita successiva. In alcune case, una pedina che colpisce nella propria casa deve restare lì per quel turno. Puoi scegliere questa regola per un nuovo incontro.',
    },
  ],
  plakoto: [
    {
      title: 'L’inizio',
      text: 'In Plakoto tutte le 15 pedine partono insieme dalla tua punta 24. Tu scendi verso la punta 1 e il Nero va nella direzione opposta. Come in Portes, porti tutte le pedine a casa e poi fuori. La differenza è che qui nessuno viene colpito.',
    },
    {
      title: 'Il primo turno',
      text: 'Puoi muovere qualsiasi pedina con qualsiasi dado. Gioca questo 5 e 3 come preferisci.',
      done: 'Puoi portare una pedina più lontano o due pedine un po’ avanti.',
    },
    {
      title: 'Bloccare',
      text: 'Se arrivi su una pedina nera sola, la blocchi. Resta sotto la tua e non può muoversi finché non te ne vai. Il Nero ha una pedina sola sulla tua punta 12. Bloccala con due pedine.',
      done: 'La croce indica una pedina bloccata. Con due pedine sopra, più tardi puoi anche spostarne una.',
    },
    {
      title: 'Che cosa è chiuso',
      text: 'Due pedine nere chiudono una punta, come in Portes. La chiude anche una sola pedina nera che ne blocca una tua. Qui la tua pedina su 10 è bloccata: non può muoversi e tu non puoi arrivare lì. Gioca questo 6 e 3.',
      done: 'La tua pedina su 10 deve aspettare che il Nero se ne vada.',
    },
    {
      title: 'La madre',
      text: 'L’ultima pedina sulla punta di partenza si chiama madre. Se la blocchi e non hai più nulla sulla tua punta di partenza, vinci subito 2 punti. La madre nera è sulla tua punta 1. Bloccala.',
      done: 'È una vittoria da 2 punti. Quindi non lasciare mai sola la tua madre quando il Nero può raggiungerla.',
    },
    {
      title: 'Quando la partenza non è ancora vuota',
      text: 'Qui il Bianco ha bloccato la madre nera, ma ha ancora pedine su 24. La partita continua. Il Bianco vince appena tutte hanno lasciato la partenza, se la madre è ancora bloccata. Se anche il Nero blocca la madre bianca, la partita è patta e nessuno prende punti.',
    },
    {
      title: 'Portare fuori',
      text: 'Porti fuori le pedine come in Portes, quando tutte quelle rimaste sono nella tua casa. Una vittoria vale 1 punto, o 2 se chi perde non ha portato fuori nulla. In alcune case non puoi portare fuori pedine finché una delle tue è bloccata nella tua casa. Gioca questo doppio 5 e porta fuori quattro pedine.',
      done: 'Un doppio si gioca quattro volte, quindi quattro pedine hanno lasciato insieme la punta 5.',
    },
  ],
  fevga: [
    {
      title: 'Tutti e due nella stessa direzione',
      text: 'In Fevga tutte le 15 pedine partono dalla tua punta 24, e il Nero parte dall’angolo opposto, la tua punta 12. I due giocatori girano intorno al tavoliere nella stessa direzione. La tua casa è di nuovo da 6 a 1. Nessuno viene colpito o bloccato.',
    },
    {
      title: 'La prima pedina',
      text: 'All’inizio puoi muovere una sola pedina. Le altre aspettano che abbia superato la partenza del Nero, cioè che sia sulla punta 11 o più in basso. Gioca questo 6 e 4.',
      done: 'La tua prima pedina è su 14 e deve proseguire da sola.',
    },
    {
      title: 'Superare la partenza del Nero',
      text: 'In Fevga basta una pedina nera per chiudere una punta, e qui il Nero tiene ancora la punta 12. Fai passare la tua prima pedina con questo 4 e 2.',
      done: 'All’inizio il 2 era chiuso. Ora tutte le tue pedine possono muoversi.',
    },
    {
      title: 'Basta una pedina',
      text: 'Dato che una pedina tiene una punta, distribuisci le tue invece di impilarle. Il Nero tiene le tue punte 6, 5 e 4. Porta una pedina sulla punta 3 con questo 5 e 3.',
      done: 'Con il 3 e poi il 5, la tua pedina ha trovato la strada.',
    },
    {
      title: 'Sei di fila',
      text: 'Sei punte di fila sono un muro che nessuno può superare, perché nessun dado è più alto di 6. Completa un muro da 11 a 6 con questo 6 e 1.',
      done: 'Le pedine nere sulla tua punta 12 non passano finché non apri il muro.',
    },
    {
      title: 'Muri vietati',
      text: 'Non puoi tenere tutte le sei punte da cui parti, da 24 a 19. Qui il Bianco ne tiene cinque, e il tavoliere non ti lascia prendere anche la 19. Non puoi nemmeno completare un muro subito davanti al Nero finché tutte le 15 pedine nere sono ancora su una sola punta. Puoi disattivare entrambe le regole per un nuovo incontro.',
    },
    {
      title: 'Portare fuori',
      text: 'Porti fuori le pedine come in Portes. Una vittoria vale 1 punto, o 2 se chi perde non ha portato fuori nulla. Hai già portato fuori cinque pedine. Portane fuori altre due.',
      done: 'Il 6 ha portato fuori una pedina dalla 5, la tua punta più alta. Ora conosci tutti e tre i giochi del tavli.',
    },
  ],
};
