import type { LessonTexts } from '../lessons.ts';

export const fr: LessonTexts = {
  portes: [
    {
      title: 'Le plateau',
      text: 'Vous avez les Blancs. Vos pions vont de la flèche 24 à la flèche 1, et les flèches dessinées montrent le chemin. Les Noirs vont en sens inverse. Amenez vos 15 pions dans votre maison, les flèches 6 à 1, puis sortez-les du plateau. Le premier qui les a tous sortis gagne.',
    },
    {
      title: 'Avancer et faire des portes',
      text: 'Chaque dé fait avancer un pion. Deux de vos pions ou plus sur une flèche forment une porte, où les Noirs ne peuvent pas entrer. Jouez ce 3 et 1 de façon à faire une porte sur la flèche 5.',
      done: 'Vous tenez maintenant les flèches 5, 6 et 8, et le chemin des Noirs est plus difficile.',
    },
    {
      title: 'Les flèches fermées',
      text: 'Vous ne pouvez pas vous poser sur une flèche où il y a deux pions noirs ou plus. Si un pion joue les deux dés, chaque pas doit arriver sur une flèche libre. Amenez le pion de 24 à 14 avec ce 6 et 4.',
      done: 'Le 6 était fermé, il fallait donc commencer par le 4.',
    },
    {
      title: 'Frapper',
      text: 'Un pion seul n’est pas en sécurité. Si vous arrivez dessus, il va sur la barre au milieu. Les Noirs ont un pion seul sur votre flèche 4. Frappez-le et faites-y tout de suite une porte.',
      done: 'Le pion noir est sur la barre et doit recommencer son chemin.',
    },
    {
      title: 'Rentrer depuis la barre',
      text: 'Cette fois, un de vos pions est sur la barre. Il doit rentrer avant tout autre coup : un 6 l’amène sur la flèche 19, un 1 sur la flèche 24. Avec ce 4 et 3, le 4 est fermé. Rentrez avec le 3, puis jouez le 4.',
      done: 'Si aucun dé ne permet de rentrer, le tour entier est perdu.',
    },
    {
      title: 'Jouer autant de dés que possible',
      text: 'Vous devez jouer les deux dés s’il existe un moyen de le faire. Si un seul des deux peut être joué, ce doit être le plus grand. Un double se joue quatre fois. Ici, vous pouvez jouer le 6 ou le 5, mais pas les deux.',
      done: 'Le plateau ne permettait que le 6, car c’est le plus grand des deux dés.',
    },
    {
      title: 'Sortir les pions',
      text: 'Quand tous les pions qui vous restent sont dans votre maison, vous pouvez les sortir. Un 6 sort un pion de la flèche 6, un 5 de la flèche 5. Sortez deux pions.',
      done: 'Si un de vos pions est frappé plus tard, il doit revenir à la maison avant que vous continuiez.',
    },
    {
      title: 'Les grands dés à la fin',
      text: 'Un dé plus grand que nécessaire sort un pion de votre flèche la plus haute, mais seulement s’il n’y a rien derrière. Vous n’avez plus de pions sur 6 et 5, donc ce lancer sort des pions de la flèche 4.',
      done: 'Avec des dés plus petits, vous devriez avancer à l’intérieur de votre maison.',
    },
    {
      title: 'Ce que vaut une victoire',
      text: 'Une victoire vaut 1 point. Elle en vaut 2, une partie double, si le perdant n’a sorti aucun pion, comme cela pourrait arriver ici aux Noirs. Le gagnant commence la partie suivante. Dans certaines maisons, un pion qui frappe dans sa propre maison doit y rester pour ce tour. Vous pouvez choisir cette règle pour un nouveau match.',
    },
  ],
  plakoto: [
    {
      title: 'Le départ',
      text: 'À Plakoto, les 15 pions partent ensemble de votre flèche 24. Vous descendez vers la flèche 1, et les Noirs vont en sens inverse. Comme à Portes, vous ramenez tous les pions à la maison, puis vous les sortez. La différence, c’est que personne n’est frappé ici.',
    },
    {
      title: 'Le premier coup',
      text: 'Vous pouvez jouer n’importe quel pion avec n’importe quel dé. Jouez ce 5 et 3 comme vous voulez.',
      done: 'Vous pouvez avancer un seul pion plus loin, ou deux pions un peu.',
    },
    {
      title: 'Bloquer un pion',
      text: 'Si vous arrivez sur un pion noir seul, vous le bloquez. Il reste sous le vôtre et ne peut plus bouger jusqu’à votre départ. Les Noirs ont un pion seul sur votre flèche 12. Bloquez-le avec deux pions.',
      done: 'La croix marque un pion bloqué. Avec deux pions dessus, vous pourrez aussi en retirer un plus tard.',
    },
    {
      title: 'Ce qui est fermé',
      text: 'Deux pions noirs ferment une flèche, comme à Portes. Un seul pion noir la ferme aussi s’il bloque un des vôtres. Ici, votre pion sur 10 est bloqué : il ne peut pas bouger, et vous ne pouvez pas vous y poser. Jouez ce 6 et 3.',
      done: 'Votre pion sur 10 doit attendre le départ des Noirs.',
    },
    {
      title: 'La mère',
      text: 'Le dernier pion sur sa flèche de départ s’appelle la mère. Si vous la bloquez et qu’il ne vous reste rien sur votre propre départ, vous gagnez 2 points tout de suite. La mère noire est sur votre flèche 1. Bloquez-la.',
      done: 'C’est une victoire à 2 points. Ne laissez donc jamais votre propre mère seule quand les Noirs peuvent l’atteindre.',
    },
    {
      title: 'Quand le départ n’est pas encore vide',
      text: 'Ici, les Blancs ont bloqué la mère noire, mais ils ont encore des pions sur 24. La partie continue. Les Blancs gagnent dès que tous ont quitté le départ, si la mère est toujours bloquée. Si les Noirs bloquent aussi la mère blanche, la partie est nulle et personne ne marque de points.',
    },
    {
      title: 'Sortir les pions',
      text: 'On sort les pions comme à Portes, quand tous ceux qui restent sont dans la maison. Une victoire vaut 1 point, ou 2 si le perdant n’a rien sorti. Certaines maisons ne permettent pas de sortir des pions tant qu’un des vôtres est bloqué dans votre maison. Jouez ce double 5 et sortez quatre pions.',
      done: 'Un double se joue quatre fois, donc quatre pions ont quitté la flèche 5 d’un coup.',
    },
  ],
  fevga: [
    {
      title: 'Tous les deux dans le même sens',
      text: 'À Fevga, les 15 pions partent de votre flèche 24, et les Noirs partent du coin opposé, sur votre flèche 12. Les deux joueurs font le tour du plateau dans le même sens. Votre maison reste les flèches 6 à 1. Personne n’est frappé ni bloqué.',
    },
    {
      title: 'Le premier pion',
      text: 'Au début, vous ne pouvez avancer qu’un seul pion. Les autres attendent qu’il ait dépassé le départ des Noirs, donc qu’il soit sur la flèche 11 ou plus bas. Jouez ce 6 et 4.',
      done: 'Votre premier pion est sur 14 et doit continuer seul.',
    },
    {
      title: 'Dépasser le départ des Noirs',
      text: 'Un seul pion noir ferme une flèche à Fevga, et ici les Noirs tiennent encore la flèche 12. Faites-la dépasser à votre premier pion avec ce 4 et 2.',
      done: 'Le 2 était d’abord fermé. Maintenant, tous vos pions peuvent avancer.',
    },
    {
      title: 'Un pion suffit',
      text: 'Comme un seul pion tient une flèche, répartissez vos pions au lieu de les empiler. Les Noirs tiennent vos flèches 6, 5 et 4. Amenez un pion sur la flèche 3 avec ce 5 et 3.',
      done: 'Avec le 3 puis le 5, votre pion a trouvé le passage.',
    },
    {
      title: 'Six à la suite',
      text: 'Six flèches à la suite forment un mur que personne ne peut franchir, car aucun dé ne dépasse 6. Complétez un mur de 11 à 6 avec ce 6 et 1.',
      done: 'Les pions noirs sur votre flèche 12 ne peuvent pas passer tant que vous n’ouvrez pas le mur.',
    },
    {
      title: 'Les murs interdits',
      text: 'Vous ne pouvez pas tenir les six flèches de votre départ, 24 à 19. Ici, les Blancs en tiennent cinq, et le plateau ne vous laissera pas prendre aussi la 19. Vous ne pouvez pas non plus compléter un mur juste devant les Noirs tant que les 15 pions noirs sont encore sur une seule flèche. Vous pouvez désactiver ces deux règles pour un nouveau match.',
    },
    {
      title: 'Sortir les pions',
      text: 'On sort les pions comme à Portes. Une victoire vaut 1 point, ou 2 si le perdant n’a rien sorti. Vous avez déjà sorti cinq pions. Sortez-en deux de plus.',
      done: 'Le 6 a sorti un pion de 5, votre flèche la plus haute. Vous connaissez maintenant les trois jeux du tavli.',
    },
  ],
};
