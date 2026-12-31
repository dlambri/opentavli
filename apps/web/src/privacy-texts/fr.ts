import type { PrivacyTexts } from '../privacy.ts';

export const fr: PrivacyTexts = {
  who: 'OpenTavli est un site gratuit pour jouer au tavli, sans publicité et sans pistage. Cette personne le gère et est responsable de vos données. Écrivez-lui pour toute question à ce sujet.',
  storeTitle: 'Ce que nous conservons, pourquoi et combien de temps',
  storeIntro:
    'Vous pouvez apprendre, résoudre des problèmes et jouer à deux sur le même appareil sans nous donner de données sur vous. Quand vous jouez en ligne ou contre l’ordinateur, nous enregistrons ce qui suit.',
  howLong: 'Durée :',
  data: {
    account: {
      what: 'Nom, adresse e-mail, langue, mot de passe (seulement son empreinte)',
      why: 'Votre compte, les liens pour le confirmer ou changer le mot de passe, et des e-mails quand quelqu’un vous invite à un match. Vous pouvez désactiver ces derniers sur la page de votre compte.',
      howLong:
        'Jusqu’à la suppression du compte. Un compte non confirmé disparaît après 24 heures.',
    },
    matches: {
      what: 'Matchs avec chaque lancer et chaque coup, résultats et temps',
      why: 'Le jeu, les rediffusions, la vérification publique des dés, les tournois.',
      howLong: 'Sans limite de temps. Quand vous supprimez le compte, votre nom en est retiré.',
    },
    computerGames: {
      what: 'Parties contre l’ordinateur avec chaque lancer et chaque coup, le résultat et l’heure, et votre nom si vous êtes connecté',
      why: 'Pour que les personnes qui administrent ce site voient ce qui s’y joue.',
      howLong: 'Sans limite de temps. Quand vous supprimez le compte, votre nom en est retiré.',
    },
    ratings: {
      what: 'Classements, joueurs que vous suivez ou bloquez',
      why: 'Trouver des adversaires adaptés, tableaux des meilleurs.',
      howLong: 'Jusqu’à la suppression du compte.',
    },
    chat: {
      what: 'Messages du chat',
      why: 'La conversation pendant un match.',
      howLong: 'Jusqu’à la suppression du compte. Les messages des invités restent avec le match.',
    },
    reports: {
      what: 'Signalements, avec le chat du match',
      why: 'Pour qu’un modérateur puisse décider.',
      howLong: 'Jusqu’à la suppression du compte signalé.',
    },
    decisions: {
      what: 'Décisions des modérateurs',
      why: 'Pour les vérifier plus tard.',
      howLong: 'Sans limite de temps, sans le nom d’un compte supprimé.',
    },
    signals: {
      what: 'Comparaison de vos matchs classés avec le moteur',
      why: 'Un indice d’aide déloyale. C’est toujours une personne qui décide.',
      howLong: 'Jusqu’à la suppression du compte.',
    },
    push: {
      what: 'Adresse de votre navigateur pour les notifications',
      why: 'Seulement si vous activez les notifications.',
      howLong: 'Jusqu’à ce que vous les désactiviez, vous déconnectiez ou supprimiez le compte.',
    },
    guest: {
      what: 'Un nombre aléatoire pour les invités',
      why: 'Pour que vous retrouviez votre match.',
      howLong: '30 jours après la dernière visite, ou tant qu’un match y est lié.',
    },
    logs: {
      what: 'Adresse IP, heure et adresse de chaque requête, dans des journaux',
      why: 'Faire fonctionner le site et arrêter les abus.',
      howLong: '6 mois.',
    },
    backups: {
      what: 'Sauvegardes de la base de données',
      why: 'Pour la restaurer après une panne.',
      howLong: '14 jours.',
    },
  },
  store: [
    'Un match en pause, ou sans limite de temps, est supprimé ou se termine sans résultat après 90 jours sans jeu.',
    'Nous avons besoin des données du compte pour fournir le service que vous demandez. Les journaux, les signalements et la comparaison avec le moteur servent notre intérêt à offrir un site sûr et équitable. Les notifications demandent votre accord, que vous pouvez retirer à tout moment.',
    'Tout le monde peut voir votre nom, le jour de votre inscription, vos classements et vos matchs terminés. On peut regarder les matchs du salon et des tournois pendant qu’ils se jouent. Seules les personnes qui administrent ce site peuvent voir votre adresse e-mail. Les personnes qui administrent ce site peuvent voir tous les matchs, même privés ou contre l’ordinateur, et les regarder pendant qu’ils se jouent.',
  ],
  age: (years) => `Vous devez avoir au moins ${years} ans pour créer un compte.`,
  othersTitle: 'Qui d’autre reçoit des données',
  othersIntro:
    'Nous ne vendons pas de données et ne les transmettons pas pour de la publicité. La base de données se trouve sur notre propre serveur en Suisse. Trois sortes d’entreprises interviennent, et elles peuvent traiter des données hors de Suisse et de l’UE :',
  others: {
    Cloudflare:
      'transporte tout le trafic entre vous et notre serveur. Cette entreprise voit votre adresse IP et peut techniquement lire ce qui est envoyé. Elle conserve aussi dans l’UE des copies chiffrées de nos sauvegardes, qu’elle ne peut pas lire.',
    Resend:
      'distribue nos e-mails. Cette entreprise reçoit votre adresse e-mail, votre nom et le texte de l’e-mail. Elle conserve toutes les données, y compris les détails des e-mails, les journaux et les traces de l’API, aux États-Unis.',
  },
  browserMaker: 'Le fabricant de votre navigateur',
  browserMakerText:
    '(Google, Mozilla, Apple ou Microsoft) transmet les notifications, si vous les activez. Leur texte est chiffré, et seul votre navigateur peut le lire.',
  browserTitle: 'Cookies et stockage dans votre navigateur',
  browser: [
    'Nous n’utilisons que ce dont le site a besoin pour fonctionner, il n’y a donc pas de bandeau de cookies. Un cookie vous garde connecté, et un autre permet à un invité de retrouver son match. Les deux durent 30 jours après votre dernière visite.',
    'Vos réglages, vos progrès dans les leçons et les problèmes, les matchs enregistrés sur l’appareil et une copie de l’application pour jouer hors ligne restent dans votre navigateur. Parmi eux, seuls les matchs contre l’ordinateur nous sont aussi envoyés. Vous pouvez les supprimer dans les réglages du navigateur.',
  ],
  rightsTitle: 'Vos droits',
  rights: [
    'Sur la page de votre compte, vous pouvez télécharger vos données et supprimer votre compte immédiatement. Des copies restent ensuite jusqu’à 14 jours dans les sauvegardes. Si votre compte est suspendu quand vous le supprimez, une empreinte de votre adresse e-mail reste jusqu’à la fin de la suspension.',
    'Vous pouvez aussi nous demander ce que nous conservons sur vous, le faire corriger ou supprimer, vous opposer à son utilisation ou demander de la limiter. Écrivez à l’adresse e-mail ci-dessus.',
    'Si vous pensez que nous traitons mal vos données, vous pouvez vous plaindre auprès du Préposé fédéral à la protection des données et à la transparence (PFPDT) en Suisse, ou de l’autorité de protection des données de votre lieu de résidence dans l’UE.',
  ],
  changesTitle: 'Modifications',
  changes:
    'Quand le site commence à conserver quelque chose de nouveau, nous modifions d’abord cette notice. La date en haut indique quelle version vous lisez.',
};
