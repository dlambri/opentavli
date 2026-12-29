import type { RuleTexts } from '../rules.ts';

export const fr: RuleTexts = {
  intro:
    'Le tavli est la famille grecque des jeux de backgammon. Un match en fait passer trois à tour de rôle : Portes, Plakoto et Fevga. Cette page explique les règles telles qu’on les joue ici. Sur chaque image, vous avez les Blancs, et les flèches portent vos numéros.',
  arrows:
    'Un trait plein montre un coup permis. Un trait en pointillé avec une croix montre un coup interdit.',
  sharedTitle: 'Ce que les trois jeux ont en commun',
  questionsTitle: 'Questions courantes',
  parts: {
    shared: {
      intro: 'Le plateau, les dés et la façon de gagner sont les mêmes dans tous les jeux.',
      rules: {
        goal: {
          title: 'Le but',
          text: 'Chaque joueur a 15 pions et leur fait parcourir les 24 flèches du plateau, de la flèche 24 à la flèche 1. Les flèches 6 à 1 sont votre maison. Quand tous vos pions y sont, vous les sortez du plateau. Le premier qui a sorti ses 15 pions gagne la partie.',
        },
        dice: {
          title: 'Jouer les dés',
          text: 'Vous lancez deux dés, et chaque dé fait avancer un pion de son nombre. Un même pion peut aussi jouer les deux. Un double se joue quatre fois. Vous devez utiliser autant de dés que possible. Si un seul des deux peut être joué, ce doit être le plus grand quand c’est possible. Si aucun coup n’est possible, vous passez votre tour.',
          picture:
            'Avec 6 et 5, le dernier pion hors de votre maison peut jouer l’un ou l’autre dé, mais pas les deux. Vous devez donc jouer le 6.',
        },
        path: {
          title: 'Chaque pas doit arriver sur une flèche libre',
          text: 'Quand un pion joue plusieurs dés, il se pose après chacun d’eux. Chacune de ces flèches doit être libre. Ce qui ferme une flèche change d’un jeu à l’autre.',
          picture:
            'Avec 6 et 4, le pion ne peut pas commencer par le 6, car les Noirs tiennent la flèche 18. Il va d’abord sur 20, puis sur 14.',
        },
        bearOff: {
          title: 'Sortir les pions',
          text: 'Vous pouvez sortir des pions dès que tous ceux qui vous restent sont dans votre maison. Un 6 en sort un de la flèche 6, un 5 de la flèche 5, et ainsi de suite. Vous pouvez aussi utiliser un dé pour avancer dans votre maison.',
          picture: 'Un 6 et un 5 sortent un pion de la flèche 6 et un de la flèche 5.',
        },
        highest: {
          title: 'Un dé trop grand',
          text: 'Si un dé dépasse votre flèche occupée la plus haute, il sort un pion de cette flèche. Tant qu’il y a un pion plus loin derrière, c’est lui que vous devez avancer.',
          picture:
            'Il ne reste rien sur 6 et 5. Ce 6 et 5 sortent donc les deux pions de la flèche 4, la plus haute.',
        },
        score: {
          title: 'Les points d’une victoire',
          text: 'Une victoire vaut 1 point. Elle vaut 2 points si le perdant n’a sorti aucun pion. Il n’y a ni victoire triple ni videau.',
          picture:
            'Les Blancs vont finir, et les Noirs n’ont encore rien sorti. Ce serait une victoire à 2 points.',
        },
        match: {
          title: 'Le match',
          text: 'Avant la première partie, chaque joueur lance un dé. Le plus haut commence, puis lance les deux dés pour le premier tour. Le gagnant d’une partie commence la suivante. Dans un match de tavli, on joue Portes, Plakoto et Fevga, puis de nouveau Portes, jusqu’à ce que quelqu’un ait 3, 5 ou 7 points. Vous pouvez aussi jouer une seule partie, ou un match d’un seul jeu.',
        },
      },
    },
    portes: {
      intro:
        'Portes veut dire « les portes ». C’est le jeu le plus proche du backgammon : on fait des portes, on frappe les pions seuls et on les renvoie en arrière.',
      rules: {
        portesStart: {
          title: 'Le départ',
          text: 'Chaque joueur a 2 pions sur la flèche 24, 5 sur la 13, 3 sur la 8 et 5 sur la 6. Les joueurs vont en sens inverse.',
          picture:
            'Le départ de Portes. Votre maison est en bas à droite, et celle des Noirs au-dessus.',
        },
        door: {
          title: 'Les portes',
          text: 'Deux pions ou plus d’un même joueur sur une flèche forment une porte. L’adversaire ne peut pas s’y poser, mais il peut passer par-dessus.',
          picture:
            'Un bon début avec 3 et 1 : les deux pions se rejoignent sur la flèche 5 et font une porte.',
        },
        hit: {
          title: 'Frapper',
          text: 'Un pion seul peut être frappé. Si vous arrivez dessus, il va sur la barre au milieu du plateau et doit recommencer son chemin.',
          picture:
            'Avec 4 et 2, vous frappez le pion noir sur la flèche 4 et couvrez tout de suite votre propre pion.',
        },
        bar: {
          title: 'Rentrer depuis la barre',
          text: 'Si vous avez un pion sur la barre, il doit rentrer avant qu’un autre pion avance. Un 1 l’amène sur la flèche 24, un 6 sur la flèche 19. Si ces flèches sont fermées, vous perdez le tour.',
          picture:
            'Avec 4 et 3, la flèche 21 est fermée. Le pion rentre avec le 3, puis n’importe quel pion peut jouer le 4.',
        },
        hitAndRun: {
          title: 'Règle maison : frapper et continuer',
          text: 'Normalement, un pion qui frappe dans sa propre maison peut continuer dans le même tour. Dans certaines maisons, il doit rester là où il a frappé jusqu’au tour suivant. Vous pouvez désactiver cela pour un nouveau match.',
          picture:
            'Avec 4 et 2, ce pion frappe sur la flèche 4 et continue vers la flèche 2. Si la règle maison est désactivée, il doit rester sur 4.',
        },
      },
    },
    plakoto: {
      intro:
        'À Plakoto, personne n’est frappé. On bloque les pions seuls et on les retient là où ils sont.',
      rules: {
        plakotoStart: {
          title: 'Le départ',
          text: 'Les 15 pions partent de votre propre flèche 24. Les joueurs vont en sens inverse, le départ des Noirs est donc votre flèche 1.',
          picture:
            'Le départ de Plakoto. Tous les pions de chaque joueur sont sur une seule flèche.',
        },
        pin: {
          title: 'Bloquer un pion',
          text: 'Si vous arrivez sur un pion noir seul, vous le bloquez. Il se trouve sous le vôtre et ne peut plus bouger tant que tous vos pions n’ont pas quitté cette flèche.',
          picture:
            'Avec 6 et 3, deux pions bloquent le pion noir sur la flèche 12. Les Noirs doivent attendre que les deux soient partis.',
        },
        closed: {
          title: 'Les flèches fermées',
          text: 'Deux pions ou plus ferment une flèche à l’adversaire. Un pion seul la ferme aussi s’il y bloque un pion.',
          picture:
            'La croix marque votre pion bloqué sur la flèche 10. Il ne peut pas bouger, et vos autres pions ne peuvent pas s’y poser.',
        },
        mother: {
          title: 'La mère',
          text: 'Le dernier pion sur sa flèche de départ s’appelle la mère, « mana » en grec. Si vous la bloquez et qu’il ne vous reste aucun pion sur votre propre départ, vous gagnez 2 points tout de suite.',
          picture:
            'La mère noire est seule sur votre flèche 1. Avec le 4, les Blancs la bloquent et gagnent aussitôt.',
        },
        motherWaits: {
          title: 'Quand votre propre départ n’est pas vide',
          text: 'Si vous bloquez la mère alors que vous avez encore des pions sur votre propre départ, la partie continue. Vous gagnez dès qu’ils sont tous partis, si la mère est toujours bloquée.',
          picture:
            'Les Blancs ont bloqué la mère noire sur la flèche 1, mais 3 pions sont encore sur 24. Ils doivent d’abord partir.',
        },
        draw: {
          title: 'Partie nulle',
          text: 'Si les deux mères sont bloquées, la partie est nulle et personne ne marque de points. Dans un match de tavli, on rejoue alors Plakoto et le même joueur commence. Vous pouvez aussi choisir de passer au jeu suivant.',
          picture: 'La mère blanche sur 24 et la mère noire sur 1 sont toutes les deux bloquées.',
        },
        pinnedHome: {
          title: 'Règle maison : sortir avec un pion bloqué',
          text: 'Normalement, vous pouvez sortir des pions même si un des vôtres est bloqué dans votre maison. Si vous désactivez cela, vous devez attendre qu’il soit libre.',
          picture:
            'Votre pion sur la flèche 3 est bloqué. Si la règle maison est désactivée, le 6 ne peut pas sortir de pion, et seul le 5 peut être joué dans votre maison.',
        },
      },
    },
    fevga: {
      intro:
        'À Fevga, on ne frappe pas et on ne bloque pas les pions. Un pion seul tient une flèche, et les murs décident de la partie.',
      rules: {
        fevgaStart: {
          title: 'Le départ',
          text: 'Les 15 pions partent de votre propre flèche 24. Les Noirs partent du coin opposé, sur votre flèche 12. Les deux joueurs font le tour du plateau dans le même sens.',
          picture: 'Le départ de Fevga. Les flèches au milieu montrent le chemin des deux joueurs.',
        },
        first: {
          title: 'Le premier pion part seul',
          text: 'Vous ne pouvez avancer qu’un seul pion tant qu’il n’a pas dépassé le départ des Noirs, donc jusqu’à la flèche 11 ou plus bas. Ensuite, tous vos pions peuvent avancer.',
          picture:
            'Le premier pion est sur 18. Avec 3 et 2, il va jusqu’à 13, juste avant le départ des Noirs. Les autres ne peuvent pas encore avancer.',
        },
        single: {
          title: 'Un pion ferme une flèche',
          text: 'À Fevga, vous ne pouvez pas vous poser sur une flèche où il y a ne serait-ce qu’un pion adverse. Il vaut donc mieux répartir vos pions que les empiler.',
          picture:
            'Les Noirs tiennent les flèches 6, 5 et 4. Le pion ne peut pas commencer par le 5, mais il le peut avec le 3, puis le 5 l’amène sur la flèche 3.',
        },
        wall: {
          title: 'Les murs',
          text: 'Six flèches à la suite forment un mur. Personne ne peut le franchir, car aucun dé ne dépasse 6.',
          picture:
            'Avec 6 et 1, les Blancs complètent un mur de 11 à 6. Les pions noirs sur la flèche 12 doivent attendre derrière.',
        },
        startQuarter: {
          title: 'Pas de mur à votre propre départ',
          text: 'Vous ne pouvez pas tenir les six flèches de 24 à 19 à la fin de votre tour. C’est une règle maison que vous pouvez désactiver.',
          picture:
            'Les Blancs tiennent déjà 24 à 20. Avec ce 5 et 1, le 5 ne peut pas occuper la flèche 19.',
        },
        wallBeforeAll: {
          title: 'Pas de mur devant les 15 pions',
          text: 'Vous ne pouvez pas compléter un mur juste devant votre adversaire tant que ses 15 pions sont encore sur une seule flèche. Vous pouvez aussi désactiver cette règle maison.',
          picture:
            'Avec 6 et 1, les Blancs pourraient compléter le mur de 11 à 6. Mais tous les pions noirs sont juste derrière, donc ce n’est pas permis.',
        },
      },
    },
  },
  questions: {
    price: {
      question: 'Est-ce que cela coûte quelque chose ?',
      answer: 'Non. Il n’y a pas de publicité, rien à acheter et pas de parties pour de l’argent.',
    },
    account: {
      question: 'Ai-je besoin d’un compte ?',
      answer:
        'Pas pour apprendre ni pour jouer. Comme invité, vous pouvez jouer contre l’ordinateur, à deux sur le même appareil, avec un ami grâce à un lien, ou des matchs amicaux depuis le salon. Il faut un compte pour les matchs classés, pour les tournois et pour écrire vos propres messages dans le chat.',
    },
    backgammon: {
      question: 'Quelle est la différence entre le tavli et le backgammon ?',
      answer:
        'Le tavli, ce sont trois jeux, et seul Portes ressemble au backgammon. Même là, il y a des différences. Il n’y a pas de videau, et une victoire ne vaut jamais plus de 2 points. Celui qui gagne le lancer d’ouverture relance les dés pour le premier tour.',
    },
    houseRules: {
      question: 'Chez nous, on joue avec d’autres règles. Puis-je les choisir ?',
      answer:
        'Oui, les plus courantes. Ouvrez les règles maison quand vous commencez un match contre l’ordinateur, sur un appareil, par lien, ou comme match ouvert dans le salon. Les matchs classés utilisent toujours les règles standard.',
    },
    noMove: {
      question: 'Pourquoi ne puis-je pas avancer un pion ?',
      answer:
        'Le plateau marque tous les pions qui peuvent avancer. Souvent, la flèche est fermée, ou un pion est encore sur la barre, ou un autre coup utiliserait plus de dés. À Fevga, le premier pion doit dépasser le départ de votre adversaire avant que les autres avancent.',
    },
    dice: {
      question: 'Puis-je faire confiance aux dés ?',
      answer:
        'Dans les matchs en ligne, les lancers viennent de trois nombres secrets : un de chaque joueur et un du serveur. Ils sont fixés avant le match et publiés après. La vérification des dés refait alors chaque lancer dans votre navigateur. Contre l’ordinateur ou sur un seul appareil, c’est votre propre navigateur qui lance les dés.',
    },
    computer: {
      question: 'L’ordinateur connaît-il le prochain lancer ?',
      answer:
        'Non. Il ne voit que le plateau et le lancer qu’il doit jouer. Il a cinq niveaux, et même le plus fort n’a pas de meilleurs dés que vous.',
    },
    connection: {
      question: 'Que se passe-t-il si je perds la connexion ?',
      answer:
        'Le match continue, et votre temps aussi quand c’est à vous de jouer. Rouvrez la page dans le même navigateur, et vous retrouvez le match. Si votre temps est écoulé, vous perdez le match entier.',
    },
    rating: {
      question: 'Comment fonctionne le classement ?',
      answer:
        'Vous commencez à 1500. Après chaque match classé, votre classement change, et davantage si le résultat est une surprise. Il est provisoire tant que vous n’avez pas assez joué. Les matchs de tavli et chacun des trois jeux ont leur propre classement.',
    },
    offline: {
      question: 'Puis-je jouer sans Internet ?',
      answer:
        'Oui, après votre première visite. Jouer contre l’ordinateur ou sur un seul appareil, les leçons, les problèmes et cette page fonctionnent sans réseau. La plupart des navigateurs peuvent aussi installer le site comme une application.',
    },
    trouble: {
      question: 'Que faire si quelqu’un est grossier ou triche ?',
      answer:
        'Vous pouvez masquer les messages de vos adversaires pendant un match. Avec un compte, vous pouvez aussi bloquer et signaler un joueur. Une personne lit chaque signalement, et l’autre joueur ne sait pas qui l’a envoyé.',
    },
  },
};
