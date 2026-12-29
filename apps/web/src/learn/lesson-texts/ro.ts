import type { LessonTexts } from '../lessons.ts';

export const ro: LessonTexts = {
  portes: [
    {
      title: 'Tabla',
      text: 'Joci cu Alb. Pulurile tale merg de pe câmpul 24 până pe câmpul 1, cum arată săgețile. Negru merge în sens opus. Adu toate cele 15 puluri în casa ta, câmpurile de la 6 la 1, apoi scoate-le de pe tablă. Câștigă cine le scoate primul pe toate.',
    },
    {
      title: 'Mutări și porți',
      text: 'Fiecare zar mută un pul. Două sau mai multe puluri de-ale tale pe același câmp fac o poartă, în care Negru nu poate intra. Joacă acest 3 și 1 astfel încât să faci o poartă pe câmpul 5.',
      done: 'Acum ții câmpurile 5, 6 și 8, iar Negru ajunge mai greu acasă.',
    },
    {
      title: 'Câmpuri închise',
      text: 'Nu poți ajunge pe un câmp cu două sau mai multe puluri negre. Dacă joci ambele zaruri cu un singur pul, fiecare pas trebuie să se termine pe un câmp deschis. Du pulul de pe 24 pe 14 cu acest 6 și 4.',
      done: 'Cu 6 era închis, așa că 4 trebuia jucat primul.',
    },
    {
      title: 'Lovirea',
      text: 'Un pul singur nu este în siguranță. Dacă ajungi peste el, merge pe bară, la mijloc. Negru are un pul singur pe câmpul tău 4. Lovește-l și fă imediat o poartă acolo.',
      done: 'Pulul negru este pe bară și trebuie să o ia de la capăt.',
    },
    {
      title: 'Intrarea de pe bară',
      text: 'Acum unul dintre pulurile tale este pe bară. Trebuie să intre înainte să se miște altceva: un 6 îl aduce pe câmpul 19, un 1 pe câmpul 24. Cu acest 4 și 3, la 4 este închis. Intră cu 3 și apoi joacă 4.',
      done: 'Dacă niciun zar nu lasă pulul să intre, pierzi toată tura.',
    },
    {
      title: 'Folosește cât mai multe zaruri',
      text: 'Trebuie să joci ambele zaruri dacă există o cale. Dacă se poate juca doar unul dintre ele, trebuie să fie cel mai mare. O dublă se joacă de patru ori. Aici poți juca 6 sau 5, dar nu pe amândouă.',
      done: 'Tabla te-a lăsat să joci doar 6, pentru că este zarul mai mare.',
    },
    {
      title: 'Scoaterea pulurilor',
      text: 'Când toate pulurile care ți-au rămas sunt în casa ta, le poți scoate. Un 6 scoate un pul de pe câmpul 6, un 5 de pe câmpul 5. Scoate două puluri.',
      done: 'Dacă mai târziu un pul de-al tău este lovit, trebuie să ajungă din nou acasă înainte să continui.',
    },
    {
      title: 'Zaruri mari la sfârșit',
      text: 'Un zar mai mare decât este nevoie scoate un pul de pe câmpul tău cel mai înalt, dar numai dacă nu mai este niciunul în urma lui. Nu ai puluri pe 6 și 5, așa că aceste zaruri scot puluri de pe câmpul 4.',
      done: 'Cu zaruri mai mici ar trebui să muți în interiorul casei.',
    },
    {
      title: 'Cât valorează o victorie',
      text: 'O victorie valorează 1 punct. Valorează 2 puncte, adică dublu, dacă cel care pierde nu a scos niciun pul, cum i se poate întâmpla aici lui Negru. Câștigătorul începe partida următoare. În unele case, un pul care lovește în propria casă trebuie să rămână acolo în acea tură. Poți alege această regulă pentru un meci nou.',
    },
  ],
  plakoto: [
    {
      title: 'Începutul',
      text: 'În Plakoto toate cele 15 puluri pornesc împreună de pe câmpul tău 24. Tu cobori până la câmpul 1, iar Negru merge în sens opus. Ca în Portes, aduci toate pulurile acasă și apoi le scoți. Diferența este că aici nimeni nu este lovit.',
    },
    {
      title: 'Prima tură',
      text: 'Poți muta orice pul cu orice zar. Joacă acest 5 și 3 cum dorești.',
      done: 'Poți duce un pul mai departe sau două puluri câte puțin.',
    },
    {
      title: 'Blocarea',
      text: 'Dacă ajungi peste un singur pul negru, îl blochezi. El rămâne sub al tău și nu se poate mișca până nu pleci. Negru are un pul singur pe câmpul tău 12. Blochează-l cu două puluri.',
      done: 'Crucea arată un pul blocat. Cu două puluri deasupra, mai târziu poți muta și unul dintre ele.',
    },
    {
      title: 'Ce este închis',
      text: 'Două puluri negre închid un câmp, ca în Portes. Îl închide și un singur pul negru care blochează unul de-al tău. Aici pulul tău de pe 10 este blocat: nu se poate mișca, iar tu nu poți ajunge acolo. Joacă acest 6 și 3.',
      done: 'Pulul tău de pe 10 trebuie să aștepte până pleacă Negru.',
    },
    {
      title: 'Mama',
      text: 'Ultimul pul rămas pe câmpul lui de start se numește mamă. Dacă o blochezi și nu mai ai nimic pe propriul tău start, câștigi imediat 2 puncte. Mama lui Negru este pe câmpul tău 1. Blocheaz-o.',
      done: 'Este o victorie de 2 puncte. Așa că nu îți lăsa niciodată mama singură când Negru poate ajunge la ea.',
    },
    {
      title: 'Când startul nu este încă gol',
      text: 'Aici Alb a blocat mama lui Negru, dar mai are puluri pe 24. Partida continuă. Alb câștigă imediat ce toate au plecat de la start, dacă mama este încă blocată. Dacă și Negru blochează mama albă, partida se termină la egalitate și nimeni nu primește puncte.',
    },
    {
      title: 'Scoaterea pulurilor',
      text: 'Scoți pulurile ca în Portes, când toate cele rămase sunt în casa ta. O victorie valorează 1 punct, sau 2 dacă cel care pierde nu a scos nimic. În unele case nu ai voie să scoți puluri cât timp unul de-al tău este blocat în casa ta. Joacă această dublă de 5 și scoate patru puluri.',
      done: 'O dublă se joacă de patru ori, așa că patru puluri au plecat deodată de pe câmpul 5.',
    },
  ],
  fevga: [
    {
      title: 'Amândoi în același sens',
      text: 'În Fevga toate cele 15 puluri pornesc de pe câmpul tău 24, iar Negru pornește din colțul opus, câmpul tău 12. Ambii jucători înconjoară tabla în același sens. Casa ta este din nou de la 6 la 1. Nimeni nu este lovit sau blocat.',
    },
    {
      title: 'Primul pul',
      text: 'La început poți muta un singur pul. Celelalte așteaptă până când acesta trece de startul lui Negru, adică până ajunge pe câmpul 11 sau mai jos. Joacă acest 6 și 4.',
      done: 'Primul tău pul este pe 14 și trebuie să meargă singur mai departe.',
    },
    {
      title: 'Trecerea de startul lui Negru',
      text: 'În Fevga un singur pul negru închide un câmp, iar aici Negru ține încă câmpul 12. Treci cu primul tău pul folosind acest 4 și 2.',
      done: 'La început, cu 2 era închis. Acum toate pulurile tale se pot mișca.',
    },
    {
      title: 'Un pul este de ajuns',
      text: 'Pentru că un singur pul ține un câmp, răspândește-ți pulurile în loc să le aduni. Negru ține câmpurile tale 6, 5 și 4. Adu un pul pe câmpul 3 cu acest 5 și 3.',
      done: 'Cu 3 și apoi 5, pulul tău a găsit drumul.',
    },
    {
      title: 'Șase la rând',
      text: 'Șase câmpuri la rând sunt un zid peste care nimeni nu poate trece, pentru că niciun zar nu este mai mare de 6. Completează un zid de la 11 la 6 cu acest 6 și 1.',
      done: 'Pulurile negre de pe câmpul tău 12 nu pot trece până nu deschizi zidul.',
    },
    {
      title: 'Ziduri interzise',
      text: 'Nu ai voie să ții toate cele șase câmpuri de unde pornești, de la 24 la 19. Aici Alb ține cinci dintre ele, iar tabla nu te lasă să ocupi și 19. De asemenea, nu ai voie să completezi un zid chiar în fața lui Negru cât timp toate cele 15 puluri negre sunt încă pe un singur câmp. Poți dezactiva ambele reguli pentru un meci nou.',
    },
    {
      title: 'Scoaterea pulurilor',
      text: 'Scoți pulurile ca în Portes. O victorie valorează 1 punct, sau 2 dacă cel care pierde nu a scos nimic. Ai scos deja cinci puluri. Mai scoate două.',
      done: 'Zarul 6 a scos un pul de pe 5, câmpul tău cel mai înalt. Acum cunoști toate cele trei jocuri de tavli.',
    },
  ],
};
