import type { RuleTexts } from '../rules.ts';

export const es: RuleTexts = {
  intro:
    'El tavli es la familia griega de los juegos de backgammon. En un encuentro se alternan tres: Portes, Plakoto y Fevga. Esta página explica las reglas tal como se aplican aquí. En todas las imágenes juegas con las Blancas y las casillas llevan tus números.',
  arrows:
    'Una flecha continua muestra una jugada permitida. Una flecha discontinua con una cruz muestra una jugada que no está permitida.',
  sharedTitle: 'Lo que comparten los tres juegos',
  questionsTitle: 'Preguntas frecuentes',
  parts: {
    shared: {
      intro: 'El tablero, los dados y la forma de ganar son iguales en todos los juegos.',
      rules: {
        goal: {
          title: 'El objetivo',
          text: 'Cada jugador tiene 15 fichas y las mueve por las 24 casillas del tablero, de la casilla 24 a la casilla 1. Las casillas 6 a 1 son tu casa. Cuando todas tus fichas están allí, las sacas del tablero. Quien saca primero las 15 gana la partida.',
        },
        dice: {
          title: 'Jugar los dados',
          text: 'Tiras dos dados, y cada uno mueve una ficha tantas casillas como marca. Una misma ficha puede usar los dos. Un doble se juega cuatro veces. Tienes que jugar todos los dados que puedas. Si solo se puede jugar uno de los dos, tiene que ser el mayor, si es posible. Si no hay ninguna jugada, le toca al rival.',
          picture:
            'Con 6 y 5, la última ficha fuera de tu casa puede usar cualquiera de los dos dados, pero no los dos. Así que tienes que jugar el 6.',
        },
        path: {
          title: 'Cada paso debe terminar en una casilla abierta',
          text: 'Cuando una ficha usa varios dados, se posa después de cada uno. Todas esas casillas tienen que estar abiertas. Lo que cierra una casilla es distinto en cada juego.',
          picture:
            'Con 6 y 4, la ficha no puede empezar con el 6, porque las Negras tienen la casilla 18. Va primero a 20 y luego a 14.',
        },
        bearOff: {
          title: 'Sacar fichas',
          text: 'Puedes sacar fichas en cuanto todas las que te quedan están en tu casa. Un 6 saca una de la casilla 6, un 5 una de la casilla 5, y así sucesivamente. También puedes usar un dado para mover dentro de tu casa.',
          picture: 'Un 6 y un 5 sacan una ficha de la casilla 6 y otra de la casilla 5.',
        },
        highest: {
          title: 'Un dado demasiado alto',
          text: 'Si un dado es mayor que tu casilla más alta con una ficha, saca una ficha de esa casilla. Mientras haya una ficha más atrás, tienes que mover esa.',
          picture:
            'En 6 y 5 ya no queda nada. Así que este 6 y 5 sacan las dos fichas de la casilla 4, la más alta.',
        },
        score: {
          title: 'Los puntos de una victoria',
          text: 'Una victoria vale 1 punto. Vale 2 puntos si quien pierde no ha sacado ni una sola ficha. No hay victoria triple ni dado de doblar.',
          picture:
            'Las Blancas están a punto de terminar y las Negras todavía no han sacado nada. Sería una victoria de 2 puntos.',
        },
        match: {
          title: 'El encuentro',
          text: 'Antes de la primera partida, cada jugador tira un dado. Quien saca más empieza, y después tira los dos dados para su primer turno. Quien gana una partida empieza la siguiente. En un encuentro de tavli se juegan Portes, Plakoto y Fevga, y luego otra vez Portes, hasta que alguien llega a 3, 5 o 7 puntos. También puedes jugar una sola partida o un encuentro de un solo juego.',
        },
      },
    },
    portes: {
      intro:
        'Portes significa puertas. Es el juego más parecido al backgammon: haces puertas, comes fichas solas y las mandas atrás.',
      rules: {
        portesStart: {
          title: 'El comienzo',
          text: 'Cada jugador tiene 2 fichas en la casilla 24, 5 en la casilla 13, 3 en la casilla 8 y 5 en la casilla 6. Los jugadores se mueven en sentidos contrarios.',
          picture:
            'El comienzo de Portes. Tu casa está abajo a la derecha, y la de las Negras justo encima.',
        },
        door: {
          title: 'Las puertas',
          text: 'Dos o más fichas de un jugador en una casilla son una puerta. El rival no puede caer allí, pero puede pasar por encima.',
          picture:
            'Un buen comienzo con 3 y 1: las dos fichas se encuentran en la casilla 5 y forman una puerta.',
        },
        hit: {
          title: 'Comer',
          text: 'Una ficha sola se puede comer. Si caes sobre ella, va a la barra, en el centro del tablero, y tiene que empezar su camino otra vez.',
          picture: 'Con 4 y 2 comes la ficha negra de la casilla 4 y cubres la tuya enseguida.',
        },
        bar: {
          title: 'Entrar desde la barra',
          text: 'Si tienes una ficha en la barra, tiene que entrar antes de que se mueva cualquier otra. Un 1 la lleva a la casilla 24, un 6 a la casilla 19. Si esas casillas están cerradas, pierdes el turno.',
          picture:
            'Con 4 y 3, la casilla 21 está cerrada. La ficha entra con el 3, y después cualquier ficha puede jugar el 4.',
        },
        hitAndRun: {
          title: 'Regla de la casa: comer y seguir',
          text: 'Normalmente, una ficha que come en su propia casa puede seguir en el mismo turno. En algunas casas tiene que quedarse allí hasta el turno siguiente. Puedes desactivar esta posibilidad para un nuevo encuentro.',
          picture:
            'Con 4 y 2, esta ficha come en la casilla 4 y sigue hasta la casilla 2. Si la regla está desactivada, tiene que quedarse en 4.',
        },
      },
    },
    plakoto: {
      intro:
        'En Plakoto no se come a nadie. En su lugar, atrapas fichas solas y las retienes donde están.',
      rules: {
        plakotoStart: {
          title: 'El comienzo',
          text: 'Las 15 fichas empiezan en tu propia casilla 24. Los jugadores se mueven en sentidos contrarios, así que la salida de las Negras es tu casilla 1.',
          picture:
            'El comienzo de Plakoto. Todas las fichas de cada jugador están en una sola casilla.',
        },
        pin: {
          title: 'Atrapar',
          text: 'Si caes sobre una ficha negra sola, la atrapas. Queda debajo de la tuya y no puede moverse hasta que todas tus fichas hayan dejado esa casilla.',
          picture:
            'Con 6 y 3, dos fichas atrapan a la negra en la casilla 12. Las Negras tienen que esperar a que se vayan las dos.',
        },
        closed: {
          title: 'Casillas cerradas',
          text: 'Dos o más fichas cierran una casilla al rival. También la cierra una sola ficha si atrapa a otra allí.',
          picture:
            'La cruz marca tu ficha atrapada en la casilla 10. No puede moverse, y tus otras fichas no pueden caer allí.',
        },
        mother: {
          title: 'La madre',
          text: 'La última ficha en su casilla de salida se llama madre, en griego mana. Si la atrapas y ya no te quedan fichas en tu propia salida, ganas 2 puntos al instante.',
          picture:
            'La madre negra está sola en tu casilla 1. Con el 4, las Blancas la atrapan y ganan al instante.',
        },
        motherWaits: {
          title: 'Cuando tu propia salida no está vacía',
          text: 'Si atrapas a la madre mientras aún tienes fichas en tu salida, la partida sigue. Ganas en cuanto todas se hayan ido, si la madre sigue atrapada.',
          picture:
            'Las Blancas han atrapado a la madre negra en la casilla 1, pero todavía hay 3 fichas en 24. Primero tienen que irse.',
        },
        draw: {
          title: 'El empate',
          text: 'Si las dos madres están atrapadas, la partida termina en empate y nadie recibe puntos. En un encuentro de tavli se repite Plakoto y empieza el mismo jugador. También puedes elegir que se siga con el juego siguiente.',
          picture: 'La madre blanca en 24 y la madre negra en 1 están atrapadas las dos.',
        },
        pinnedHome: {
          title: 'Regla de la casa: sacar fichas con una atrapada',
          text: 'Normalmente puedes sacar fichas aunque una de las tuyas esté atrapada en tu casa. Si desactivas esta posibilidad, tienes que esperar a que quede libre.',
          picture:
            'Tu ficha en la casilla 3 está atrapada. Con la regla desactivada, el 6 no puede sacar una ficha, y solo se puede jugar el 5 dentro de tu casa.',
        },
      },
    },
    fevga: {
      intro:
        'En Fevga no se come ni se atrapa. Una sola ficha ocupa una casilla, y los muros deciden la partida.',
      rules: {
        fevgaStart: {
          title: 'El comienzo',
          text: 'Las 15 fichas empiezan en tu propia casilla 24. Las Negras empiezan en la esquina opuesta, tu casilla 12. Los dos jugadores rodean el tablero en el mismo sentido.',
          picture: 'El comienzo de Fevga. Las flechas del centro muestran el camino de los dos.',
        },
        first: {
          title: 'La primera ficha va sola',
          text: 'Solo puedes mover una ficha hasta que haya pasado la salida de las Negras, es decir, hasta que esté en la casilla 11 o más abajo. Después pueden moverse todas.',
          picture:
            'La primera ficha está en 18. Con 3 y 2 sigue hasta 13, justo antes de la salida de las Negras. Las demás todavía no pueden moverse.',
        },
        single: {
          title: 'Una ficha cierra una casilla',
          text: 'En Fevga no puedes caer en una casilla donde el rival tenga aunque sea una sola ficha. Por eso es mejor repartir las fichas que apilarlas.',
          picture:
            'Las Negras tienen las casillas 6, 5 y 4. La ficha no puede empezar con el 5, pero sí con el 3, y luego el 5 la lleva a la casilla 3.',
        },
        wall: {
          title: 'Los muros',
          text: 'Seis casillas seguidas son un muro. Nadie puede pasarlo, porque ningún dado es mayor que 6.',
          picture:
            'Con 6 y 1, las Blancas completan un muro de 11 a 6. Las fichas negras de la casilla 12 tienen que esperar detrás.',
        },
        startQuarter: {
          title: 'Sin muro en la propia salida',
          text: 'Al final de tu turno no puedes tener las seis casillas de 24 a 19. Es una regla de la casa que puedes desactivar.',
          picture:
            'Las Blancas ya tienen de 24 a 20. Con este 5 y 1, el 5 no puede ocupar también la casilla 19.',
        },
        wallBeforeAll: {
          title: 'Sin muro delante de las 15 fichas',
          text: 'No puedes completar un muro justo delante del rival mientras sus 15 fichas sigan en una sola casilla. También puedes desactivar esta regla de la casa.',
          picture:
            'Con 6 y 1, las Blancas podrían completar el muro de 11 a 6. Pero todas las fichas negras están justo detrás, así que no está permitido.',
        },
      },
    },
  },
  questions: {
    price: {
      question: '¿Cuesta algo?',
      answer: 'No. No hay publicidad, no hay nada que comprar y no se juega por dinero.',
    },
    account: {
      question: '¿Necesito una cuenta?',
      answer:
        'No para aprender ni para jugar. Como invitado puedes jugar contra el ordenador, con alguien en el mismo dispositivo, con amigos mediante un enlace o encuentros amistosos desde la sala. Necesitas una cuenta para los encuentros puntuados, para los torneos y para escribir tus propios mensajes en el chat.',
    },
    backgammon: {
      question: '¿En qué se diferencia el tavli del backgammon?',
      answer:
        'El tavli son tres juegos, y solo Portes se parece al backgammon. Incluso ahí hay diferencias. No hay dado de doblar, y una victoria nunca vale más de 2 puntos. Quien gana la tirada inicial vuelve a tirar para su primer turno.',
    },
    houseRules: {
      question: 'En casa jugamos con otras reglas. ¿Puedo elegirlas?',
      answer:
        'Sí, las más habituales. Abre las reglas de la casa cuando empieces un encuentro contra el ordenador, en el mismo dispositivo, con un enlace o abierto en la sala. Los encuentros puntuados usan siempre las reglas estándar.',
    },
    noMove: {
      question: '¿Por qué no puedo mover una ficha?',
      answer:
        'El tablero marca todas las fichas que pueden moverse. A menudo la casilla está cerrada, o todavía hay una ficha en la barra, u otra jugada usa más dados. En Fevga la primera ficha tiene que pasar la salida del rival antes de que se muevan las demás.',
    },
    dice: {
      question: '¿Puedo fiarme de los dados?',
      answer:
        'En los encuentros en línea las tiradas salen de tres números secretos: uno de cada jugador y uno del servidor. Se fijan antes del encuentro y se publican después. Entonces la comprobación de los dados repite cada tirada en tu navegador. Contra el ordenador o en el mismo dispositivo, los dados los tira tu propio navegador.',
    },
    computer: {
      question: '¿Sabe el ordenador cuál será la próxima tirada?',
      answer:
        'No. Solo ve el tablero y la tirada que tiene que jugar. Tiene cinco niveles, y ni siquiera el más fuerte recibe mejores dados que tú.',
    },
    connection: {
      question: '¿Qué pasa si pierdo la conexión?',
      answer:
        'El encuentro sigue, y cuando es tu turno también sigue tu reloj. Vuelve a abrir la página en el mismo navegador y estarás otra vez en el encuentro. Si se te acaba el tiempo, pierdes todo el encuentro.',
    },
    rating: {
      question: '¿Cómo funciona la puntuación?',
      answer:
        'Empiezas con 1500. Después de cada encuentro puntuado tu puntuación cambia, y cambia más si el resultado fue una sorpresa. Es provisional hasta que hayas jugado lo suficiente. Los encuentros de tavli y cada uno de los tres juegos tienen su propia puntuación.',
    },
    offline: {
      question: '¿Puedo jugar sin internet?',
      answer:
        'Sí, después de tu primera visita. El juego contra el ordenador o en el mismo dispositivo, las lecciones, los problemas y esta página funcionan sin red. La mayoría de los navegadores también pueden instalar el sitio como aplicación.',
    },
    trouble: {
      question: '¿Qué puedo hacer si alguien es grosero o hace trampas?',
      answer:
        'Durante un encuentro puedes ocultar los mensajes de tus rivales. Con una cuenta también puedes bloquear y denunciar a un jugador. Una persona lee cada denuncia, y el otro jugador no sabrá quién la ha enviado.',
    },
  },
};
