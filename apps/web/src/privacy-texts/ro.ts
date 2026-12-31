import type { PrivacyTexts } from '../privacy.ts';

export const ro: PrivacyTexts = {
  who: 'OpenTavli este un site gratuit pentru jocul de tavli, fără reclame și fără urmărire. Această persoană îl administrează și răspunde de datele tale. Scrie-i dacă ai întrebări despre ele.',
  storeTitle: 'Ce păstrăm, de ce și cât timp',
  storeIntro:
    'Poți să înveți, să rezolvi probleme și să joci cu cineva pe același dispozitiv fără să ne dai date despre tine. Când joci online sau împotriva calculatorului, păstrăm următoarele.',
  howLong: 'Cât timp:',
  data: {
    account: {
      what: 'Nume, adresă de e-mail, limbă, parolă (numai ca hash)',
      why: 'Contul tău, linkurile pentru a-l confirma sau a schimba parola și e-mailuri când cineva te invită la un meci. Pe acestea le poți dezactiva pe pagina contului tău.',
      howLong: 'Până când ștergi contul. Un cont neconfirmat dispare după 24 de ore.',
    },
    matches: {
      what: 'Meciuri cu fiecare aruncare și mutare, rezultate și timpi',
      why: 'Joc, reluări, verificarea publică a zarurilor, turnee.',
      howLong: 'Fără limită de timp. Când ștergi contul, numele tău este scos din ele.',
    },
    computerGames: {
      what: 'Jocuri împotriva calculatorului cu fiecare aruncare și mutare, rezultatul și ora, și numele tău dacă ești conectat',
      why: 'Pentru ca administratorii să vadă ce se joacă pe site.',
      howLong: 'Fără limită de timp. Când ștergi contul, numele tău este scos din ele.',
    },
    ratings: {
      what: 'Ratinguri, jucători pe care îi urmărești sau îi blochezi',
      why: 'Găsirea unor adversari potriviți, clasamente.',
      howLong: 'Până când ștergi contul.',
    },
    chat: {
      what: 'Mesaje din chat',
      why: 'Conversația dintr-un meci.',
      howLong: 'Până când ștergi contul. Mesajele oaspeților rămân la meci.',
    },
    reports: {
      what: 'Raportări, cu chatul meciului',
      why: 'Pentru ca un moderator să poată decide.',
      howLong: 'Până când contul raportat este șters.',
    },
    decisions: {
      what: 'Deciziile moderatorilor',
      why: 'Pentru a le verifica mai târziu.',
      howLong: 'Fără limită de timp, fără numele unui cont șters.',
    },
    signals: {
      what: 'Compararea meciurilor tale cu rating cu motorul de joc',
      why: 'Un indiciu de ajutor necinstit. Decide întotdeauna o persoană.',
      howLong: 'Până când ștergi contul.',
    },
    push: {
      what: 'Adresa browserului tău pentru notificări',
      why: 'Numai dacă activezi notificările.',
      howLong: 'Până când le dezactivezi, te deconectezi sau ștergi contul.',
    },
    guest: {
      what: 'Un număr aleatoriu pentru oaspeți',
      why: 'Ca să îți regăsești meciul.',
      howLong: '30 de zile după ultima vizită sau cât timp îi aparține un meci.',
    },
    logs: {
      what: 'Adresa IP, ora și adresa fiecărei cereri, în jurnale',
      why: 'Funcționarea site-ului și oprirea abuzurilor.',
      howLong: '6 luni.',
    },
    backups: {
      what: 'Copii de siguranță ale bazei de date',
      why: 'Pentru a o restaura după o defecțiune.',
      howLong: '14 zile.',
    },
  },
  store: [
    'Un meci în pauză sau fără limită de timp este șters ori se termină fără rezultat după 90 de zile fără joc.',
    'Avem nevoie de datele contului pentru a oferi serviciul pe care îl ceri. Jurnalele, raportările și compararea cu motorul de joc servesc interesului nostru pentru un site sigur și corect. Notificările au nevoie de acordul tău, pe care îl poți retrage oricând.',
    'Toată lumea poate vedea numele tău, ziua în care te-ai înscris, ratingurile și meciurile tale terminate. Meciurile din lobby și din turnee pot fi urmărite în timp ce se joacă. Adresa ta de e-mail o pot vedea numai administratorii acestui site. Administratorii pot vedea toate meciurile, și pe cele private și pe cele împotriva calculatorului, și le pot urmări în timp ce se joacă.',
  ],
  age: (years) => `Trebuie să ai cel puțin ${years} ani pentru a crea un cont.`,
  othersTitle: 'Cine mai primește date',
  othersIntro:
    'Nu vindem date și nu le dăm mai departe pentru reclame. Baza de date se află pe propriul nostru server din Elveția. Sunt implicate trei feluri de companii, care pot prelucra date în afara Elveției și a UE:',
  others: {
    Cloudflare:
      'transportă tot traficul dintre tine și serverul nostru. Vede adresa ta IP și poate citi, din punct de vedere tehnic, ce se trimite. Păstrează și copii criptate ale copiilor noastre de siguranță în UE, pe care nu le poate citi.',
    Resend:
      'livrează e-mailurile noastre. Primește adresa ta de e-mail, numele tău și textul e-mailului. Păstrează toate datele, inclusiv detalii despre e-mailuri, jurnale și înregistrări API, în Statele Unite.',
  },
  browserMaker: 'Producătorul browserului tău',
  browserMakerText:
    '(Google, Mozilla, Apple sau Microsoft) transmite notificările, dacă le activezi. Textul lor este criptat și numai browserul tău îl poate citi.',
  browserTitle: 'Cookie-uri și stocare în browserul tău',
  browser: [
    'Folosim numai ce îi trebuie site-ului ca să funcționeze, de aceea nu există un banner pentru cookie-uri. Un cookie te ține conectat, iar altul îl ajută pe un oaspete să își regăsească meciul. Ambele durează 30 de zile după ultima ta vizită.',
    'Setările, progresul la lecții și probleme, meciurile salvate pe dispozitiv și o copie a aplicației pentru jocul offline rămân în browserul tău. Dintre acestea, doar meciurile împotriva calculatorului ne sunt trimise și nouă. Le poți șterge din setările browserului.',
  ],
  rightsTitle: 'Drepturile tale',
  rights: [
    'Pe pagina contului poți să îți descarci datele și să ștergi contul imediat. După aceea, copii rămân în copiile de siguranță cel mult 14 zile. Dacă ai contul suspendat când îl ștergi, un hash al adresei tale de e-mail rămâne până la sfârșitul suspendării.',
    'Poți, de asemenea, să ne întrebi ce păstrăm despre tine, să ceri corectarea sau ștergerea, să te opui folosirii sau să ceri limitarea ei. Scrie la adresa de e-mail de mai sus.',
    'Dacă crezi că folosim greșit datele tale, poți depune o plângere la Comisarul federal pentru protecția datelor și transparență (FDPIC) din Elveția sau la autoritatea pentru protecția datelor din locul în care trăiești în UE.',
  ],
  changesTitle: 'Modificări',
  changes:
    'Când site-ul începe să păstreze ceva nou, modificăm mai întâi această notă. Data de sus arată ce versiune citești.',
};
