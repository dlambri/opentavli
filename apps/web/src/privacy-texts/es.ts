import type { PrivacyTexts } from '../privacy.ts';

export const es: PrivacyTexts = {
  who: 'OpenTavli es un sitio gratuito para jugar al tavli, sin publicidad y sin rastreo. Esta persona lo gestiona y es responsable de tus datos. Escríbele si tienes cualquier pregunta sobre ellos.',
  storeTitle: 'Qué guardamos, por qué y durante cuánto tiempo',
  storeIntro:
    'Puedes aprender, resolver problemas y jugar con otra persona en el mismo dispositivo sin darnos ningún dato sobre ti. Cuando juegas en línea o contra el ordenador, guardamos lo siguiente.',
  howLong: 'Cuánto tiempo:',
  data: {
    account: {
      what: 'Nombre, dirección de correo, idioma, contraseña (solo como hash)',
      why: 'Tu cuenta, los enlaces para confirmarla o cambiar la contraseña, y correos cuando alguien te invita a una partida. Estos los puedes desactivar en la página de tu cuenta.',
      howLong:
        'Hasta que elimines la cuenta. Una cuenta sin confirmar desaparece después de 24 horas.',
    },
    matches: {
      what: 'Partidos con cada tirada y jugada, resultados y tiempos',
      why: 'Jugar, repeticiones, la comprobación pública de los dados, torneos.',
      howLong: 'Sin límite de tiempo. Cuando eliminas la cuenta, se quita tu nombre de ellos.',
    },
    computerGames: {
      what: 'Partidas contra el ordenador con cada tirada y jugada, el resultado y la hora, y tu nombre si has iniciado sesión',
      why: 'Para que quienes administran el sitio puedan ver qué se juega en él.',
      howLong: 'Sin límite de tiempo. Cuando eliminas la cuenta, se quita tu nombre de ellas.',
    },
    ratings: {
      what: 'Puntuaciones, jugadores que sigues o bloqueas',
      why: 'Encontrar rivales adecuados, clasificaciones.',
      howLong: 'Hasta que elimines la cuenta.',
    },
    chat: {
      what: 'Mensajes del chat',
      why: 'La conversación de un partido.',
      howLong: 'Hasta que elimines la cuenta. Los mensajes de invitados se quedan con el partido.',
    },
    reports: {
      what: 'Denuncias, con el chat del partido',
      why: 'Para que un moderador pueda decidir.',
      howLong: 'Hasta que se elimine la cuenta denunciada.',
    },
    decisions: {
      what: 'Decisiones de los moderadores',
      why: 'Para revisarlas más tarde.',
      howLong: 'Sin límite de tiempo, sin el nombre de una cuenta eliminada.',
    },
    signals: {
      what: 'Comparación de tus partidos puntuados con el motor',
      why: 'Un indicio de ayuda injusta. Siempre decide una persona.',
      howLong: 'Hasta que elimines la cuenta.',
    },
    push: {
      what: 'Dirección de tu navegador para las notificaciones',
      why: 'Solo si activas las notificaciones.',
      howLong: 'Hasta que las desactives, cierres la sesión o elimines la cuenta.',
    },
    guest: {
      what: 'Un número aleatorio para invitados',
      why: 'Para que vuelvas a encontrar tu partido.',
      howLong: '30 días después de la última visita, o mientras le pertenezca un partido.',
    },
    logs: {
      what: 'Dirección IP, hora y dirección de cada petición, en registros',
      why: 'Mantener el sitio en marcha y frenar los abusos.',
      howLong: '6 meses.',
    },
    backups: {
      what: 'Copias de seguridad de la base de datos',
      why: 'Para restaurarla después de un fallo.',
      howLong: '14 días.',
    },
  },
  store: [
    'Un partido en pausa, o sin límite de tiempo, se elimina o termina sin resultado después de 90 días sin jugar.',
    'Necesitamos los datos de la cuenta para ofrecerte el servicio que pides. Los registros, las denuncias y la comparación con el motor sirven a nuestro interés en un sitio seguro y justo. Las notificaciones necesitan tu consentimiento, y puedes retirarlo en cualquier momento.',
    'Todo el mundo puede ver tu nombre, el día en que te uniste, tus puntuaciones y tus partidos terminados. Los partidos de la sala y de los torneos se pueden ver mientras se juegan. Tu dirección de correo solo la pueden ver quienes administran este sitio. Quienes administran este sitio pueden ver todos los partidos, también los privados y los que se juegan contra el ordenador, y seguirlos mientras se juegan.',
  ],
  age: (years) => `Debes tener al menos ${years} años para crear una cuenta.`,
  othersTitle: 'Quién más recibe datos',
  othersIntro:
    'No vendemos datos ni los cedemos para publicidad. La base de datos está en nuestro propio servidor en Suiza. Intervienen tres tipos de empresas, que pueden tratar datos fuera de Suiza y de la UE:',
  others: {
    Cloudflare:
      'transporta todo el tráfico entre tú y nuestro servidor. Ve tu dirección IP y técnicamente puede leer lo que se envía. También guarda en la UE copias cifradas de nuestras copias de seguridad, que no puede leer.',
    Resend:
      'entrega nuestros correos. Recibe tu dirección de correo, tu nombre y el texto del correo. Guarda todos los datos, también los detalles de los correos, los registros y las trazas de la API, en Estados Unidos.',
  },
  browserMaker: 'El fabricante de tu navegador',
  browserMakerText:
    '(Google, Mozilla, Apple o Microsoft) transmite las notificaciones, si las activas. Su texto va cifrado, y solo tu navegador puede leerlo.',
  browserTitle: 'Cookies y almacenamiento en tu navegador',
  browser: [
    'Usamos solo lo que el sitio necesita para funcionar, por eso no hay aviso de cookies. Una cookie mantiene tu sesión abierta, y otra permite a un invitado volver a encontrar su partido. Las dos duran 30 días después de tu última visita.',
    'Tus ajustes, tu progreso en lecciones y problemas, los partidos guardados en el dispositivo y una copia de la aplicación para jugar sin conexión se quedan en tu navegador. De todo esto, solo los partidos contra el ordenador se nos envían también. Puedes borrarlos en los ajustes del navegador.',
  ],
  rightsTitle: 'Tus derechos',
  rights: [
    'En la página de tu cuenta puedes descargar tus datos y eliminar tu cuenta al instante. Después quedan copias en las copias de seguridad hasta 14 días. Si tu cuenta está suspendida cuando la eliminas, queda un hash de tu dirección de correo hasta que termine la suspensión.',
    'También puedes preguntarnos qué guardamos sobre ti, hacer que se corrija o se elimine, oponerte a su uso o pedir que lo limitemos. Escribe a la dirección de correo de arriba.',
    'Si crees que tratamos mal tus datos, puedes reclamar ante el Comisionado Federal de Protección de Datos e Información (FDPIC) en Suiza, o ante la autoridad de protección de datos de tu lugar de residencia en la UE.',
  ],
  changesTitle: 'Cambios',
  changes:
    'Cuando el sitio empieza a guardar algo nuevo, cambiamos antes este aviso. La fecha de arriba dice qué versión estás leyendo.',
};
