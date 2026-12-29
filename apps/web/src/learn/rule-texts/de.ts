import type { RuleTexts } from '../rules.ts';

export const de: RuleTexts = {
  intro:
    'Tavli ist die griechische Familie der Backgammon-Spiele. In einem Match wechseln sich drei davon ab: Portes, Plakoto und Fevga. Diese Seite erklärt die Regeln, wie sie hier gelten. In jedem Bild spielst du Weiß, und die Felder tragen deine Nummern.',
  arrows:
    'Ein durchgezogener Pfeil zeigt einen erlaubten Zug. Ein gestrichelter Pfeil mit einem Kreuz zeigt einen Zug, der nicht erlaubt ist.',
  sharedTitle: 'Was für alle drei Spiele gilt',
  questionsTitle: 'Häufige Fragen',
  parts: {
    shared: {
      intro: 'Das Brett, die Würfel und das Ziel sind in jedem Spiel gleich.',
      rules: {
        goal: {
          title: 'Das Ziel',
          text: 'Jede Seite hat 15 Steine und zieht sie über die 24 Felder des Bretts, von Feld 24 bis Feld 1. Die Felder 6 bis 1 sind dein Heimfeld. Wenn alle deine Steine dort sind, trägst du sie ab. Wer zuerst alle 15 abgetragen hat, gewinnt die Partie.',
        },
        dice: {
          title: 'Würfel nutzen',
          text: 'Du wirfst zwei Würfel, und jeder bewegt einen Stein um seine Zahl. Ein Stein darf auch beide nutzen. Ein Pasch wird viermal gespielt. Du musst so viele Würfel spielen wie möglich. Lässt sich nur einer von beiden spielen, muss es nach Möglichkeit der größere sein. Geht gar kein Zug, ist die andere Seite dran.',
          picture:
            'Bei 6 und 5 kann der letzte Stein außerhalb deines Heimfelds jeden der beiden Würfel nutzen, aber nicht beide. Also musst du die 6 spielen.',
        },
        path: {
          title: 'Jeder Schritt muss auf einem offenen Feld enden',
          text: 'Wenn ein Stein mehrere Würfel nutzt, setzt er nach jedem davon auf. Jedes dieser Felder muss offen sein. Was ein Feld sperrt, ist in jedem Spiel anders.',
          picture:
            'Bei 6 und 4 kann der Stein nicht mit der 6 beginnen, weil Schwarz Feld 18 hält. Er zieht erst nach 20 und dann nach 14.',
        },
        bearOff: {
          title: 'Abtragen',
          text: 'Du darfst Steine abtragen, sobald alle, die du noch hast, in deinem Heimfeld sind. Eine 6 trägt einen Stein von Feld 6 ab, eine 5 von Feld 5 und so weiter. Du darfst mit einem Würfel auch innerhalb des Heimfelds ziehen.',
          picture: 'Eine 6 und eine 5 tragen je einen Stein von Feld 6 und von Feld 5 ab.',
        },
        highest: {
          title: 'Ein zu großer Würfel',
          text: 'Ist ein Würfel größer als dein höchstes Feld mit einem Stein, trägt er einen Stein von diesem Feld ab. Solange weiter hinten noch ein Stein steht, musst du stattdessen diesen ziehen.',
          picture:
            'Auf 6 und 5 steht nichts mehr. Also tragen diese 6 und 5 beide Steine von Feld 4 ab, dem höchsten.',
        },
        score: {
          title: 'Punkte für einen Sieg',
          text: 'Ein Sieg zählt 1 Punkt. Er zählt 2 Punkte, wenn die andere Seite noch keinen einzigen Stein abgetragen hat. Es gibt keinen dreifachen Sieg und keinen Verdopplungswürfel.',
          picture:
            'Weiß ist gleich fertig, und Schwarz hat noch nichts abgetragen. Das wäre ein Sieg für 2 Punkte.',
        },
        match: {
          title: 'Das Match',
          text: 'Vor der ersten Partie werfen beide einen Würfel. Wer höher wirft, beginnt und würfelt dann mit beiden Würfeln für den ersten Zug. Wer eine Partie gewinnt, beginnt die nächste. In einem Tavli-Match folgen Portes, Plakoto und Fevga aufeinander, dann wieder Portes, bis jemand 3, 5 oder 7 Punkte hat. Du kannst auch eine einzelne Partie spielen oder ein Match mit nur einem der Spiele.',
        },
      },
    },
    portes: {
      intro:
        'Portes heißt Türen. Es ist das Spiel, das Backgammon am nächsten kommt: Du baust Türen, schlägst einzelne Steine und schickst sie zurück.',
      rules: {
        portesStart: {
          title: 'Der Anfang',
          text: 'Jede Seite hat 2 Steine auf Feld 24, 5 auf Feld 13, 3 auf Feld 8 und 5 auf Feld 6. Beide ziehen in entgegengesetzte Richtungen.',
          picture:
            'Die Grundstellung von Portes. Dein Heimfeld ist unten rechts, das von Schwarz darüber.',
        },
        door: {
          title: 'Türen',
          text: 'Zwei oder mehr Steine einer Seite auf einem Feld sind eine Tür. Die andere Seite kann dort nicht landen, aber darüber hinwegziehen.',
          picture:
            'Ein guter Anfang mit 3 und 1: Beide Steine treffen sich auf Feld 5 und bilden eine Tür.',
        },
        hit: {
          title: 'Schlagen',
          text: 'Ein einzelner Stein kann geschlagen werden. Landest du auf ihm, kommt er auf die Bar in der Mitte des Bretts und muss seinen Weg neu beginnen.',
          picture:
            'Mit 4 und 2 schlägst du den schwarzen Stein auf Feld 4 und deckst deinen eigenen gleich ab.',
        },
        bar: {
          title: 'Von der Bar hereinkommen',
          text: 'Hast du einen Stein auf der Bar, muss er hereinkommen, bevor ein anderer zieht. Eine 1 bringt ihn auf Feld 24, eine 6 auf Feld 19. Sind diese Felder gesperrt, verfällt der Zug.',
          picture:
            'Bei 4 und 3 ist Feld 21 gesperrt. Der Stein kommt mit der 3 herein, danach darf jeder Stein die 4 spielen.',
        },
        hitAndRun: {
          title: 'Hausregel: schlagen und weiterziehen',
          text: 'Normalerweise darf ein Stein, der im eigenen Heimfeld schlägt, im selben Zug weiterziehen. Mancherorts muss er bis zum nächsten Zug dort bleiben. Du kannst das für ein neues Match ausschalten.',
          picture:
            'Mit 4 und 2 schlägt dieser Stein auf Feld 4 und zieht weiter nach Feld 2. Ist die Hausregel ausgeschaltet, muss er auf 4 bleiben.',
        },
      },
    },
    plakoto: {
      intro:
        'In Plakoto wird niemand geschlagen. Stattdessen setzt du einzelne Steine fest und hältst sie dort, wo sie sind.',
      rules: {
        plakotoStart: {
          title: 'Der Anfang',
          text: 'Alle 15 Steine beginnen auf deinem eigenen Feld 24. Beide Seiten ziehen in entgegengesetzte Richtungen, daher ist das Startfeld von Schwarz dein Feld 1.',
          picture:
            'Die Grundstellung von Plakoto. Alle Steine jeder Seite stehen auf einem einzigen Feld.',
        },
        pin: {
          title: 'Festsetzen',
          text: 'Landest du auf einem einzelnen schwarzen Stein, setzt du ihn fest. Er liegt unter deinem und kann nicht ziehen, bis alle deine Steine das Feld verlassen haben.',
          picture:
            'Mit 6 und 3 setzen zwei Steine den schwarzen auf Feld 12 fest. Schwarz muss warten, bis beide weg sind.',
        },
        closed: {
          title: 'Gesperrte Felder',
          text: 'Zwei oder mehr Steine sperren ein Feld für die andere Seite. Auch ein einzelner Stein sperrt es, wenn er dort einen Stein festsetzt.',
          picture:
            'Das Kreuz zeigt deinen festgesetzten Stein auf Feld 10. Er kann nicht ziehen, und deine anderen Steine können dort nicht landen.',
        },
        mother: {
          title: 'Die Mutter',
          text: 'Der letzte Stein auf seinem Startfeld heißt Mutter, auf Griechisch Mana. Wenn du sie festsetzt und auf deinem eigenen Startfeld keine Steine mehr hast, gewinnst du sofort 2 Punkte.',
          picture:
            'Die schwarze Mutter steht allein auf deinem Feld 1. Mit der 4 setzt Weiß sie fest und gewinnt sofort.',
        },
        motherWaits: {
          title: 'Wenn dein eigenes Startfeld nicht leer ist',
          text: 'Setzt du die Mutter fest, während du noch Steine auf deinem Startfeld hast, geht die Partie weiter. Du gewinnst, sobald alle es verlassen haben, wenn die Mutter dann noch festsitzt.',
          picture:
            'Weiß hat die schwarze Mutter auf Feld 1 festgesetzt, aber 3 Steine stehen noch auf 24. Sie müssen erst weg.',
        },
        draw: {
          title: 'Unentschieden',
          text: 'Sitzen beide Mütter fest, endet die Partie unentschieden, und niemand bekommt Punkte. In einem Tavli-Match wird Plakoto dann wiederholt, und dieselbe Seite beginnt. Du kannst auch einstellen, dass es mit dem nächsten Spiel weitergeht.',
          picture: 'Die weiße Mutter auf 24 und die schwarze Mutter auf 1 sitzen beide fest.',
        },
        pinnedHome: {
          title: 'Hausregel: Abtragen trotz festgesetztem Stein',
          text: 'Normalerweise darfst du abtragen, auch wenn einer deiner Steine in deinem Heimfeld festsitzt. Schaltest du das aus, musst du warten, bis er frei ist.',
          picture:
            'Dein Stein auf Feld 3 sitzt fest. Ist die Hausregel ausgeschaltet, kann die 6 keinen Stein abtragen, und nur die 5 lässt sich im Heimfeld spielen.',
        },
      },
    },
    fevga: {
      intro:
        'In Fevga wird weder geschlagen noch festgesetzt. Ein einzelner Stein hält ein Feld, und Mauern entscheiden die Partie.',
      rules: {
        fevgaStart: {
          title: 'Der Anfang',
          text: 'Alle 15 Steine beginnen auf deinem eigenen Feld 24. Schwarz beginnt in der gegenüberliegenden Ecke, auf deinem Feld 12. Beide ziehen in derselben Richtung um das Brett.',
          picture: 'Die Grundstellung von Fevga. Die Pfeile in der Mitte zeigen den Weg für beide.',
        },
        first: {
          title: 'Der erste Stein geht allein',
          text: 'Du darfst nur einen Stein ziehen, bis er am Startfeld von Schwarz vorbei ist, also auf Feld 11 oder tiefer steht. Danach dürfen alle deine Steine ziehen.',
          picture:
            'Der erste Stein steht auf 18. Mit 3 und 2 zieht er weiter nach 13, kurz vor das Startfeld von Schwarz. Die anderen dürfen noch nicht ziehen.',
        },
        single: {
          title: 'Ein Stein sperrt ein Feld',
          text: 'In Fevga kannst du auf keinem Feld landen, auf dem auch nur ein Stein der anderen Seite steht. Deshalb ist es besser, deine Steine zu verteilen, als sie zu stapeln.',
          picture:
            'Schwarz hält die Felder 6, 5 und 4. Der Stein kann nicht mit der 5 beginnen, aber mit der 3, und dann bringt ihn die 5 auf Feld 3.',
        },
        wall: {
          title: 'Mauern',
          text: 'Sechs Felder in einer Reihe sind eine Mauer. Niemand kommt daran vorbei, weil kein Würfel mehr als 6 zeigt.',
          picture:
            'Mit 6 und 1 schließt Weiß eine Mauer von 11 bis 6. Die schwarzen Steine auf Feld 12 müssen dahinter warten.',
        },
        startQuarter: {
          title: 'Keine Mauer am eigenen Start',
          text: 'Am Ende deines Zuges darfst du nicht alle sechs Felder von 24 bis 19 halten. Das ist eine Hausregel, die du ausschalten kannst.',
          picture:
            'Weiß hält schon 24 bis 20. Bei dieser 5 und 1 darf die 5 nicht auch noch Feld 19 füllen.',
        },
        wallBeforeAll: {
          title: 'Keine Mauer vor allen 15 Steinen',
          text: 'Du darfst keine Mauer direkt vor der anderen Seite schließen, solange alle ihre 15 Steine noch auf einem Feld stehen. Auch diese Hausregel kannst du ausschalten.',
          picture:
            'Mit 6 und 1 könnte Weiß die Mauer von 11 bis 6 schließen. Direkt dahinter stehen aber alle schwarzen Steine, deshalb ist das nicht erlaubt.',
        },
      },
    },
  },
  questions: {
    price: {
      question: 'Kostet das etwas?',
      answer: 'Nein. Es gibt keine Werbung, nichts zu kaufen und keine Spiele um Geld.',
    },
    account: {
      question: 'Brauche ich ein Konto?',
      answer:
        'Nicht zum Lernen und nicht zum Spielen. Als Gast kannst du gegen den Computer spielen, zu zweit an einem Gerät, per Link mit Freunden oder ungewertete Matches aus der Lobby. Ein Konto brauchst du für gewertete Matches, für Turniere und um eigene Nachrichten im Chat zu schreiben.',
    },
    backgammon: {
      question: 'Was ist an Tavli anders als an Backgammon?',
      answer:
        'Tavli besteht aus drei Spielen, und nur Portes ähnelt Backgammon. Auch dort ist einiges anders. Es gibt keinen Verdopplungswürfel, und ein Sieg zählt nie mehr als 2 Punkte. Wer den ersten Wurf gewinnt, würfelt für den ersten Zug noch einmal.',
    },
    houseRules: {
      question: 'Zu Hause spielen wir nach anderen Regeln. Kann ich sie wählen?',
      answer:
        'Ja, die häufigsten. Öffne die Hausregeln, wenn du ein Match gegen den Computer, an einem Gerät, per Link oder offen in der Lobby startest. Gewertete Matches nutzen immer die Standardregeln.',
    },
    noMove: {
      question: 'Warum kann ich einen Stein nicht ziehen?',
      answer:
        'Das Brett markiert alle Steine, die ziehen dürfen. Oft ist das Feld gesperrt, oder ein Stein ist noch auf der Bar, oder ein anderer Zug nutzt mehr Würfel. In Fevga muss der erste Stein am Startfeld der anderen Seite vorbei sein, bevor die übrigen ziehen.',
    },
    dice: {
      question: 'Kann ich den Würfeln trauen?',
      answer:
        'In Online-Matches entstehen die Würfe aus drei geheimen Zahlen: je einer von beiden Spielern und einer vom Server. Sie stehen vor dem Match fest und werden danach veröffentlicht. Die Würfelprüfung rechnet dann jeden Wurf in deinem Browser nach. Gegen den Computer oder an einem Gerät würfelt dein eigener Browser.',
    },
    computer: {
      question: 'Kennt der Computer den nächsten Wurf?',
      answer:
        'Nein. Er sieht nur das Brett und den Wurf, den er spielen muss. Es gibt fünf Stufen, und auch die stärkste bekommt keine besseren Würfel als du.',
    },
    connection: {
      question: 'Was passiert, wenn meine Verbindung abbricht?',
      answer:
        'Das Match läuft weiter, und wenn du am Zug bist, auch deine Uhr. Öffne die Seite im selben Browser noch einmal, dann bist du wieder im Match. Läuft deine Zeit ab, verlierst du das ganze Match.',
    },
    rating: {
      question: 'Wie funktioniert die Wertung?',
      answer:
        'Du beginnst bei 1500. Nach jedem gewerteten Match ändert sich deine Wertung, und zwar stärker, wenn das Ergebnis überrascht. Sie ist vorläufig, bis du genug gespielt hast. Tavli-Matches und jedes der drei Spiele haben eine eigene Wertung.',
    },
    offline: {
      question: 'Kann ich ohne Internet spielen?',
      answer:
        'Ja, nach deinem ersten Besuch. Das Spiel gegen den Computer oder an einem Gerät, die Lektionen, die Aufgaben und diese Seite funktionieren ohne Netz. Die meisten Browser können die Seite auch als App installieren.',
    },
    trouble: {
      question: 'Was kann ich tun, wenn jemand unhöflich ist oder betrügt?',
      answer:
        'Du kannst während eines Matches die Nachrichten deiner Gegner ausblenden. Mit einem Konto kannst du jemanden auch blockieren und melden. Ein Mensch liest jede Meldung, und die andere Person erfährt nicht, von wem sie kommt.',
    },
  },
};
