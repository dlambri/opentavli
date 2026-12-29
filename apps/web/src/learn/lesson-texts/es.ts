import type { LessonTexts } from '../lessons.ts';

export const es: LessonTexts = {
  portes: [
    {
      title: 'El tablero',
      text: 'Juegas con las Blancas. Tus fichas van de la casilla 24 a la casilla 1, como muestran las flechas. Las Negras van en sentido contrario. Lleva tus 15 fichas a tu casa, las casillas 6 a 1, y después sácalas del tablero. Gana quien las saque todas primero.',
    },
    {
      title: 'Mover y hacer puertas',
      text: 'Cada dado mueve una ficha. Dos o más fichas tuyas en una casilla forman una puerta, donde las Negras no pueden entrar. Juega este 3 y 1 para hacer una puerta en la casilla 5.',
      done: 'Ahora tienes las casillas 5, 6 y 8, y a las Negras les cuesta más volver a casa.',
    },
    {
      title: 'Casillas cerradas',
      text: 'No puedes caer en una casilla con dos o más fichas negras. Si usas los dos dados con una ficha, cada paso debe terminar en una casilla abierta. Lleva la ficha de 24 a 14 con este 6 y 4.',
      done: 'El 6 estaba cerrado, así que el 4 tenía que ir primero.',
    },
    {
      title: 'Comer',
      text: 'Una ficha sola no está segura. Si caes sobre ella, va a la barra, en el centro. Las Negras tienen una ficha sola en tu casilla 4. Cómela y haz allí una puerta enseguida.',
      done: 'La ficha negra está en la barra y tiene que empezar su camino otra vez.',
    },
    {
      title: 'Entrar desde la barra',
      text: 'Ahora una de tus fichas está en la barra. Tiene que entrar antes de que se mueva cualquier otra: un 6 la lleva a la casilla 19, un 1 a la casilla 24. Con este 4 y 3, el 4 está cerrado. Entra con el 3 y luego juega el 4.',
      done: 'Si ningún dado deja entrar la ficha, se pierde todo el turno.',
    },
    {
      title: 'Usa todos los dados que puedas',
      text: 'Tienes que jugar los dos dados si hay alguna forma de hacerlo. Si solo se puede jugar uno de los dos, tiene que ser el mayor. Un doble se juega cuatro veces. Aquí puedes jugar el 6 o el 5, pero no los dos.',
      done: 'El tablero solo te dejó jugar el 6, porque es el dado mayor.',
    },
    {
      title: 'Sacar fichas',
      text: 'Cuando todas las fichas que te quedan están en tu casa, puedes sacarlas. Un 6 saca una de la casilla 6 y un 5 una de la casilla 5. Saca dos fichas.',
      done: 'Si más tarde te comen una ficha, tiene que volver a casa antes de que sigas.',
    },
    {
      title: 'Dados altos al final',
      text: 'Un dado mayor de lo necesario saca una ficha de tu casilla más alta, pero solo si no queda ninguna más atrás. No tienes fichas en 6 ni en 5, así que esta tirada saca fichas de la casilla 4.',
      done: 'Con dados más bajos tendrías que mover dentro de tu casa.',
    },
    {
      title: 'Cuánto vale una victoria',
      text: 'Una victoria vale 1 punto. Vale 2, el doble, si quien pierde no ha sacado ni una sola ficha, como les puede pasar aquí a las Negras. Quien gana empieza la siguiente partida. En algunas casas, una ficha que come en su propia casa tiene que quedarse allí ese turno. Puedes elegir esta regla para un nuevo encuentro.',
    },
  ],
  plakoto: [
    {
      title: 'El comienzo',
      text: 'En Plakoto las 15 fichas empiezan juntas en tu casilla 24. Tú bajas hasta la casilla 1 y las Negras van en sentido contrario. Como en Portes, llevas todas las fichas a casa y después las sacas. La diferencia es que aquí no se come a nadie.',
    },
    {
      title: 'El primer turno',
      text: 'Puedes mover cualquier ficha con cualquier dado. Juega este 5 y 3 como quieras.',
      done: 'Puedes llevar una ficha más lejos o avanzar un poco con dos.',
    },
    {
      title: 'Atrapar',
      text: 'Si caes sobre una ficha negra sola, la atrapas. Se queda debajo de la tuya y no puede moverse hasta que te vayas. Las Negras tienen una ficha sola en tu casilla 12. Atrápala con dos fichas.',
      done: 'La cruz marca una ficha atrapada. Con dos fichas encima, más tarde también puedes mover una de ellas.',
    },
    {
      title: 'Qué está cerrado',
      text: 'Dos fichas negras cierran una casilla, como en Portes. También la cierra una sola ficha negra que atrapa a una tuya. Aquí tu ficha en 10 está atrapada: no puede moverse y tú no puedes caer allí. Juega este 6 y 3.',
      done: 'Tu ficha en 10 tiene que esperar a que se vayan las Negras.',
    },
    {
      title: 'La madre',
      text: 'La última ficha en su casilla de salida se llama madre. Si la atrapas y ya no te queda nada en tu propia salida, ganas 2 puntos al instante. La madre negra está en tu casilla 1. Atrápala.',
      done: 'Es una victoria de 2 puntos. Así que nunca dejes sola a tu madre cuando las Negras puedan alcanzarla.',
    },
    {
      title: 'Cuando la salida aún no está vacía',
      text: 'Aquí las Blancas han atrapado a la madre negra, pero todavía tienen fichas en 24. La partida sigue. Las Blancas ganan en cuanto todas hayan dejado la salida, si la madre sigue atrapada. Si las Negras también atrapan a la madre blanca, la partida termina en empate y nadie recibe puntos.',
    },
    {
      title: 'Sacar fichas',
      text: 'Sacas fichas como en Portes, cuando todas las que quedan están en tu casa. Una victoria vale 1 punto, o 2 si quien pierde no ha sacado nada. En algunas casas no se pueden sacar fichas mientras una de las tuyas esté atrapada en tu casa. Juega este doble 5 y saca cuatro fichas.',
      done: 'Un doble se juega cuatro veces, así que cuatro fichas salieron a la vez de la casilla 5.',
    },
  ],
  fevga: [
    {
      title: 'Los dos en el mismo sentido',
      text: 'En Fevga las 15 fichas empiezan en tu casilla 24, y las Negras empiezan en la esquina opuesta, tu casilla 12. Los dos jugadores rodean el tablero en el mismo sentido. Tu casa son otra vez las casillas 6 a 1. A nadie se le come ni se le atrapa.',
    },
    {
      title: 'La primera ficha',
      text: 'Al principio solo puedes mover una ficha. Las demás esperan hasta que haya pasado la salida de las Negras, es decir, hasta que esté en la casilla 11 o más abajo. Juega este 6 y 4.',
      done: 'Tu primera ficha está en 14 y tiene que seguir sola.',
    },
    {
      title: 'Pasar la salida de las Negras',
      text: 'En Fevga una sola ficha negra cierra una casilla, y aquí las Negras todavía tienen la casilla 12. Pasa con tu primera ficha usando este 4 y 2.',
      done: 'Al principio el 2 estaba cerrado. Ahora pueden moverse todas tus fichas.',
    },
    {
      title: 'Basta una ficha',
      text: 'Como una ficha ocupa una casilla, reparte tus fichas en vez de apilarlas. Las Negras tienen tus casillas 6, 5 y 4. Lleva una ficha a la casilla 3 con este 5 y 3.',
      done: 'Con el 3 y después el 5, tu ficha encontró el camino.',
    },
    {
      title: 'Seis seguidas',
      text: 'Seis casillas seguidas son un muro que nadie puede pasar, porque ningún dado es mayor que 6. Completa un muro de 11 a 6 con este 6 y 1.',
      done: 'Las fichas negras en tu casilla 12 no pueden pasar hasta que abras el muro.',
    },
    {
      title: 'Muros prohibidos',
      text: 'No puedes tener las seis casillas de tu salida, de 24 a 19. Aquí las Blancas tienen cinco, y el tablero no te deja tomar también la 19. Tampoco puedes completar un muro justo delante de las Negras mientras sus 15 fichas sigan en una sola casilla. Puedes desactivar las dos reglas para un nuevo encuentro.',
    },
    {
      title: 'Sacar fichas',
      text: 'Sacas fichas como en Portes. Una victoria vale 1 punto, o 2 si quien pierde no ha sacado nada. Ya has sacado cinco fichas. Saca dos más.',
      done: 'El 6 sacó una ficha de la 5, tu casilla más alta. Ahora conoces los tres juegos del tavli.',
    },
  ],
};
