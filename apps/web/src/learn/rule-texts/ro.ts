import type { RuleTexts } from '../rules.ts';

export const ro: RuleTexts = {
  intro:
    'Tavli este familia grecească a jocurilor de table. Într-un meci se joacă pe rând trei dintre ele: Portes, Plakoto și Fevga. Această pagină explică regulile așa cum se aplică aici. În fiecare imagine joci cu Alb, iar câmpurile au numerele tale.',
  arrows:
    'O săgeată continuă arată o mutare permisă. O săgeată întreruptă cu o cruce arată o mutare care nu este permisă.',
  sharedTitle: 'Ce au în comun cele trei jocuri',
  questionsTitle: 'Întrebări frecvente',
  parts: {
    shared: {
      intro: 'Tabla, zarurile și felul în care câștigi sunt la fel în fiecare joc.',
      rules: {
        goal: {
          title: 'Scopul',
          text: 'Fiecare jucător are 15 puluri și le mută pe cele 24 de câmpuri ale tablei, de la câmpul 24 până la câmpul 1. Câmpurile de la 6 la 1 sunt casa ta. Când toate pulurile tale sunt acolo, le scoți de pe tablă. Cine scoate primul toate cele 15 puluri câștigă partida.',
        },
        dice: {
          title: 'Jucarea zarurilor',
          text: 'Arunci două zaruri, iar fiecare mută un pul cu numărul lui. Același pul le poate folosi pe amândouă. O dublă se joacă de patru ori. Trebuie să joci cât mai multe zaruri. Dacă se poate juca doar unul dintre ele, trebuie să fie cel mai mare, dacă este posibil. Dacă nu există nicio mutare, este rândul adversarului.',
          picture:
            'Cu 6 și 5, ultimul pul din afara casei tale poate folosi oricare dintre zaruri, dar nu pe amândouă. Deci trebuie să joci 6.',
        },
        path: {
          title: 'Fiecare pas trebuie să se termine pe un câmp deschis',
          text: 'Când un pul folosește mai multe zaruri, se așază după fiecare dintre ele. Toate aceste câmpuri trebuie să fie deschise. Ce închide un câmp diferă de la joc la joc.',
          picture:
            'Cu 6 și 4, pulul nu poate începe cu 6, pentru că Negru ține câmpul 18. Merge întâi pe 20 și apoi pe 14.',
        },
        bearOff: {
          title: 'Scoaterea pulurilor',
          text: 'Poți scoate puluri imediat ce toate cele care ți-au rămas sunt în casa ta. Un 6 scoate un pul de pe câmpul 6, un 5 de pe câmpul 5 și așa mai departe. Poți folosi un zar și ca să muți în interiorul casei.',
          picture: 'Un 6 și un 5 scot un pul de pe câmpul 6 și unul de pe câmpul 5.',
        },
        highest: {
          title: 'Un zar prea mare',
          text: 'Dacă un zar este mai mare decât câmpul tău cel mai înalt cu un pul, scoate un pul de pe acel câmp. Cât timp există un pul mai în urmă, trebuie să îl muți pe acela.',
          picture:
            'Pe 6 și 5 nu a mai rămas nimic. Așa că acest 6 și 5 scot ambele puluri de pe câmpul 4, cel mai înalt.',
        },
        score: {
          title: 'Punctele pentru o victorie',
          text: 'O victorie valorează 1 punct. Valorează 2 puncte dacă cel care pierde nu a scos niciun pul. Nu există victorie triplă și nici zar de dublare.',
          picture:
            'Alb este pe cale să termine, iar Negru nu a scos încă nimic. Ar fi o victorie de 2 puncte.',
        },
        match: {
          title: 'Meciul',
          text: 'Înainte de prima partidă, fiecare jucător aruncă un zar. Cine dă mai mult începe și aruncă apoi ambele zaruri pentru prima tură. Cine câștigă o partidă o începe pe următoarea. Într-un meci de tavli se joacă Portes, Plakoto și Fevga, apoi din nou Portes, până când cineva are 3, 5 sau 7 puncte. Poți juca și o singură partidă sau un meci cu un singur joc.',
        },
      },
    },
    portes: {
      intro:
        'Portes înseamnă porți. Este jocul cel mai apropiat de table: faci porți, lovești pulurile singure și le trimiți înapoi.',
      rules: {
        portesStart: {
          title: 'Începutul',
          text: 'Fiecare jucător are 2 puluri pe câmpul 24, 5 pe câmpul 13, 3 pe câmpul 8 și 5 pe câmpul 6. Jucătorii mută în sensuri opuse.',
          picture:
            'Începutul la Portes. Casa ta este în dreapta jos, iar casa lui Negru este deasupra ei.',
        },
        door: {
          title: 'Porțile',
          text: 'Două sau mai multe puluri ale unui jucător pe același câmp sunt o poartă. Adversarul nu poate ajunge acolo, dar poate trece peste ea.',
          picture:
            'Un început bun cu 3 și 1: cele două puluri se întâlnesc pe câmpul 5 și fac o poartă.',
        },
        hit: {
          title: 'Lovirea',
          text: 'Un pul singur poate fi lovit. Dacă ajungi peste el, merge pe bară, în mijlocul tablei, și trebuie să o ia de la capăt.',
          picture: 'Cu 4 și 2 lovești pulul negru de pe câmpul 4 și îl acoperi imediat pe al tău.',
        },
        bar: {
          title: 'Intrarea de pe bară',
          text: 'Dacă ai un pul pe bară, trebuie să intre înainte să se miște oricare altul. Un 1 îl aduce pe câmpul 24, un 6 pe câmpul 19. Dacă aceste câmpuri sunt închise, pierzi tura.',
          picture:
            'Cu 4 și 3, câmpul 21 este închis. Pulul intră cu 3, apoi orice pul poate juca 4.',
        },
        hitAndRun: {
          title: 'Regula casei: lovești și mergi mai departe',
          text: 'De obicei, un pul care lovește în propria casă poate merge mai departe în aceeași tură. În unele case trebuie să rămână acolo până la tura următoare. Poți dezactiva această posibilitate pentru un meci nou.',
          picture:
            'Cu 4 și 2, acest pul lovește pe câmpul 4 și merge mai departe pe câmpul 2. Dacă regula este dezactivată, trebuie să rămână pe 4.',
        },
      },
    },
    plakoto: {
      intro:
        'În Plakoto nimeni nu este lovit. În schimb, blochezi pulurile singure și le ții acolo unde sunt.',
      rules: {
        plakotoStart: {
          title: 'Începutul',
          text: 'Toate cele 15 puluri pornesc de pe propriul tău câmp 24. Jucătorii mută în sensuri opuse, așa că startul lui Negru este câmpul tău 1.',
          picture: 'Începutul la Plakoto. Toate pulurile fiecărui jucător sunt pe un singur câmp.',
        },
        pin: {
          title: 'Blocarea',
          text: 'Dacă ajungi peste un singur pul negru, îl blochezi. Rămâne sub al tău și nu se poate mișca până când toate pulurile tale au părăsit acel câmp.',
          picture:
            'Cu 6 și 3, două puluri îl blochează pe cel negru de pe câmpul 12. Negru trebuie să aștepte până pleacă amândouă.',
        },
        closed: {
          title: 'Câmpuri închise',
          text: 'Două sau mai multe puluri închid un câmp pentru adversar. Îl închide și un singur pul, dacă blochează altul acolo.',
          picture:
            'Crucea arată pulul tău blocat pe câmpul 10. Nu se poate mișca, iar celelalte puluri ale tale nu pot ajunge acolo.',
        },
        mother: {
          title: 'Mama',
          text: 'Ultimul pul rămas pe câmpul lui de start se numește mamă, în greacă mana. Dacă o blochezi și nu mai ai puluri pe propriul tău start, câștigi imediat 2 puncte.',
          picture:
            'Mama lui Negru este singură pe câmpul tău 1. Cu 4, Alb o blochează și câștigă imediat.',
        },
        motherWaits: {
          title: 'Când propriul tău start nu este gol',
          text: 'Dacă blochezi mama cât timp mai ai puluri pe propriul start, partida continuă. Câștigi imediat ce au plecat toate, dacă mama este încă blocată.',
          picture:
            'Alb a blocat mama lui Negru pe câmpul 1, dar 3 puluri sunt încă pe 24. Mai întâi trebuie să plece.',
        },
        draw: {
          title: 'Egalitatea',
          text: 'Dacă ambele mame sunt blocate, partida se termină la egalitate și nimeni nu primește puncte. Într-un meci de tavli se joacă din nou Plakoto și începe același jucător. Poți alege și să se continue cu jocul următor.',
          picture: 'Mama albă de pe 24 și mama neagră de pe 1 sunt blocate amândouă.',
        },
        pinnedHome: {
          title: 'Regula casei: scoaterea cu un pul blocat',
          text: 'De obicei poți scoate puluri chiar dacă unul dintre ale tale este blocat în casa ta. Dacă dezactivezi această posibilitate, trebuie să aștepți până este liber.',
          picture:
            'Pulul tău de pe câmpul 3 este blocat. Cu regula dezactivată, 6 nu poate scoate un pul, și doar 5 se poate juca în interiorul casei.',
        },
      },
    },
    fevga: {
      intro:
        'În Fevga nu se lovește și nu se blochează. Un singur pul ține un câmp, iar zidurile hotărăsc partida.',
      rules: {
        fevgaStart: {
          title: 'Începutul',
          text: 'Toate cele 15 puluri pornesc de pe propriul tău câmp 24. Negru pornește din colțul opus, câmpul tău 12. Ambii jucători înconjoară tabla în același sens.',
          picture: 'Începutul la Fevga. Săgețile din mijloc arată drumul pentru amândoi.',
        },
        first: {
          title: 'Primul pul merge singur',
          text: 'Poți muta un singur pul până când trece de startul lui Negru, adică până ajunge pe câmpul 11 sau mai jos. Apoi se pot mișca toate.',
          picture:
            'Primul pul este pe 18. Cu 3 și 2 merge mai departe pe 13, chiar înainte de startul lui Negru. Celelalte nu se pot mișca încă.',
        },
        single: {
          title: 'Un pul închide un câmp',
          text: 'În Fevga nu poți ajunge pe un câmp pe care adversarul are chiar și un singur pul. De aceea este mai bine să îți răspândești pulurile decât să le aduni.',
          picture:
            'Negru ține câmpurile 6, 5 și 4. Pulul nu poate începe cu 5, dar poate cu 3, iar apoi 5 îl aduce pe câmpul 3.',
        },
        wall: {
          title: 'Zidurile',
          text: 'Șase câmpuri la rând sunt un zid. Nimeni nu poate trece de el, pentru că niciun zar nu este mai mare de 6.',
          picture:
            'Cu 6 și 1, Alb completează un zid de la 11 la 6. Pulurile negre de pe câmpul 12 trebuie să aștepte în spatele lui.',
        },
        startQuarter: {
          title: 'Fără zid la propriul start',
          text: 'La sfârșitul turei tale nu ai voie să ții toate cele șase câmpuri de la 24 la 19. Este o regulă a casei pe care o poți dezactiva.',
          picture:
            'Alb ține deja câmpurile de la 24 la 20. Cu acest 5 și 1, zarul 5 nu poate ocupa și câmpul 19.',
        },
        wallBeforeAll: {
          title: 'Fără zid în fața tuturor celor 15 puluri',
          text: 'Nu ai voie să completezi un zid chiar în fața adversarului cât timp toate cele 15 puluri ale lui sunt încă pe un singur câmp. Poți dezactiva și această regulă a casei.',
          picture:
            'Cu 6 și 1, Alb ar putea completa zidul de la 11 la 6. Dar toate pulurile negre sunt chiar în spatele lui, așa că nu este permis.',
        },
      },
    },
  },
  questions: {
    price: {
      question: 'Costă ceva?',
      answer: 'Nu. Nu există reclame, nu este nimic de cumpărat și nu se joacă pe bani.',
    },
    account: {
      question: 'Am nevoie de un cont?',
      answer:
        'Nu ca să înveți sau ca să joci. Ca vizitator poți juca împotriva calculatorului, cu cineva pe același dispozitiv, cu prieteni printr-un link sau meciuri amicale din sala de așteptare. Ai nevoie de cont pentru meciurile cu punctaj, pentru turnee și ca să scrii propriile mesaje în chat.',
    },
    backgammon: {
      question: 'Prin ce diferă tavli de tablele obișnuite?',
      answer:
        'Tavli înseamnă trei jocuri, și doar Portes seamănă cu tablele obișnuite. Chiar și acolo pot fi diferențe față de regulile pe care le știi. Nu există zar de dublare, iar o victorie nu valorează niciodată mai mult de 2 puncte. Cine câștigă prima aruncare aruncă din nou pentru prima tură.',
    },
    houseRules: {
      question: 'Acasă jucăm după alte reguli. Le pot alege?',
      answer:
        'Da, pe cele mai obișnuite. Deschide regulile casei când începi un meci împotriva calculatorului, pe același dispozitiv, printr-un link sau deschis în sala de așteptare. Meciurile cu punctaj folosesc mereu regulile standard.',
    },
    noMove: {
      question: 'De ce nu pot muta un pul?',
      answer:
        'Tabla marchează toate pulurile care se pot mișca. Adesea câmpul este închis, sau mai este un pul pe bară, sau o altă mutare folosește mai multe zaruri. În Fevga primul pul trebuie să treacă de startul adversarului înainte să se miște celelalte.',
    },
    dice: {
      question: 'Pot avea încredere în zaruri?',
      answer:
        'În meciurile online zarurile provin din trei numere secrete: câte unul de la fiecare jucător și unul de la server. Sunt fixate înainte de meci și publicate după el. Apoi verificarea zarurilor repetă fiecare aruncare în browserul tău. Împotriva calculatorului sau pe același dispozitiv, zarurile sunt aruncate de browserul tău.',
    },
    computer: {
      question: 'Știe calculatorul ce zaruri urmează?',
      answer:
        'Nu. Vede doar tabla și zarurile pe care trebuie să le joace. Are cinci niveluri, și nici cel mai puternic nu primește zaruri mai bune decât tine.',
    },
    connection: {
      question: 'Ce se întâmplă dacă pierd conexiunea?',
      answer:
        'Meciul continuă, iar când este rândul tău continuă și ceasul tău. Deschide din nou pagina în același browser și ești înapoi în meci. Dacă ți se termină timpul, pierzi tot meciul.',
    },
    rating: {
      question: 'Cum funcționează punctajul?',
      answer:
        'Începi de la 1500. După fiecare meci cu punctaj, punctajul tău se schimbă, și anume mai mult dacă rezultatul a fost o surpriză. Este provizoriu până când ai jucat destul. Meciurile de tavli și fiecare dintre cele trei jocuri au propriul punctaj.',
    },
    offline: {
      question: 'Pot juca fără internet?',
      answer:
        'Da, după prima vizită. Jocul împotriva calculatorului sau pe același dispozitiv, lecțiile, problemele și această pagină funcționează fără rețea. Cele mai multe browsere pot și instala site-ul ca aplicație.',
    },
    trouble: {
      question: 'Ce pot face dacă cineva este nepoliticos sau trișează?',
      answer:
        'În timpul unui meci poți ascunde mesajele adversarilor. Cu un cont poți și să blochezi și să raportezi un jucător. Fiecare raport este citit de un om, iar celălalt jucător nu află cine l-a trimis.',
    },
  },
};
