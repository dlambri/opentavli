import type { LessonTexts } from '../lessons.ts';

export const de: LessonTexts = {
  portes: [
    {
      title: 'Das Brett',
      text: 'Du spielst Weiß. Deine Steine ziehen von Feld 24 bis Feld 1, wie die Pfeile zeigen. Schwarz zieht in die Gegenrichtung. Bring alle 15 Steine in dein Heimfeld, die Felder 6 bis 1, und trage sie dann ab. Wer zuerst alle abgetragen hat, gewinnt.',
    },
    {
      title: 'Ziehen und Türen bauen',
      text: 'Jeder Würfel bewegt einen Stein. Zwei oder mehr deiner Steine auf einem Feld bilden eine Tür, die Schwarz nicht betreten kann. Spiele diese 3 und 1 so, dass auf Feld 5 eine Tür entsteht.',
      done: 'Du hältst jetzt die Felder 5, 6 und 8, und Schwarz hat es schwerer auf dem Heimweg.',
    },
    {
      title: 'Gesperrte Felder',
      text: 'Auf einem Feld mit zwei oder mehr schwarzen Steinen kannst du nicht landen. Wenn ein Stein beide Würfel nutzt, muss jeder Schritt auf einem offenen Feld enden. Bring den Stein mit dieser 6 und 4 von 24 nach 14.',
      done: 'Die 6 war gesperrt, deshalb musste die 4 zuerst kommen.',
    },
    {
      title: 'Schlagen',
      text: 'Ein einzelner Stein ist nicht sicher. Landest du auf ihm, kommt er auf die Bar in der Mitte. Schwarz hat einen einzelnen Stein auf deinem Feld 4. Schlage ihn und baue dort gleich eine Tür.',
      done: 'Der schwarze Stein ist auf der Bar und muss seinen Weg neu beginnen.',
    },
    {
      title: 'Von der Bar hereinkommen',
      text: 'Jetzt ist einer deiner Steine auf der Bar. Er muss hereinkommen, bevor sich etwas anderes bewegen darf: Eine 6 bringt ihn auf Feld 19, eine 1 auf Feld 24. Bei dieser 4 und 3 ist die 4 gesperrt. Komm mit der 3 herein und spiele dann die 4.',
      done: 'Wenn kein Würfel einen Stein hereinlässt, verfällt der ganze Zug.',
    },
    {
      title: 'So viele Würfel wie möglich',
      text: 'Du musst beide Würfel spielen, wenn das irgendwie geht. Lässt sich nur einer von beiden spielen, muss es der größere sein. Ein Pasch wird viermal gespielt. Hier geht die 6 oder die 5, aber nicht beides.',
      done: 'Das Brett ließ nur die 6 zu, weil sie der größere Würfel ist.',
    },
    {
      title: 'Abtragen',
      text: 'Wenn alle deine übrigen Steine im Heimfeld sind, darfst du sie abtragen. Eine 6 trägt einen Stein von Feld 6 ab, eine 5 von Feld 5. Trage zwei Steine ab.',
      done: 'Wird später einer deiner Steine geschlagen, muss er erst zurück ins Heimfeld, bevor du weitermachst.',
    },
    {
      title: 'Große Würfel am Ende',
      text: 'Ein Würfel, der größer ist als nötig, trägt einen Stein von deinem höchsten Feld ab, aber nur, wenn dahinter keiner mehr steht. Auf 6 und 5 hast du keine Steine, deshalb trägt dieser Wurf Steine von Feld 4 ab.',
      done: 'Mit kleineren Würfeln müsstest du innerhalb deines Heimfelds ziehen.',
    },
    {
      title: 'Was ein Sieg zählt',
      text: 'Ein Sieg zählt 1 Punkt. Er zählt doppelt, also 2 Punkte, wenn die andere Seite noch keinen einzigen Stein abgetragen hat, wie es Schwarz hier passieren kann. Wer gewinnt, beginnt die nächste Partie. Mancherorts muss ein Stein, der im eigenen Heimfeld schlägt, für diesen Zug dort bleiben. Diese Regel kannst du für ein neues Match wählen.',
    },
  ],
  plakoto: [
    {
      title: 'Der Anfang',
      text: 'In Plakoto beginnen alle 15 Steine gemeinsam auf deinem Feld 24. Du ziehst hinunter bis Feld 1, Schwarz zieht in die Gegenrichtung. Wie in Portes bringst du alle Steine ins Heimfeld und trägst sie dann ab. Der Unterschied ist, dass hier niemand geschlagen wird.',
    },
    {
      title: 'Der erste Zug',
      text: 'Du darfst mit jedem Würfel jeden Stein ziehen. Spiele diese 5 und 3, wie du möchtest.',
      done: 'Du kannst einen Stein weiter bringen oder zwei Steine ein wenig.',
    },
    {
      title: 'Festsetzen',
      text: 'Landest du auf einem einzelnen schwarzen Stein, setzt du ihn fest. Er bleibt unter deinem liegen und kann nicht ziehen, bis du gehst. Schwarz hat einen einzelnen Stein auf deinem Feld 12. Setze ihn mit zwei Steinen fest.',
      done: 'Das Kreuz zeigt einen festgesetzten Stein. Wenn zwei Steine auf ihm liegen, kannst du später auch einen davon wegziehen.',
    },
    {
      title: 'Was gesperrt ist',
      text: 'Zwei schwarze Steine sperren ein Feld, wie in Portes. Das tut auch ein einzelner schwarzer Stein, der einen von deinen festsetzt. Hier sitzt dein Stein auf 10 fest: Er kann nicht ziehen, und du kannst dort nicht landen. Spiele diese 6 und 3.',
      done: 'Dein Stein auf 10 muss warten, bis Schwarz geht.',
    },
    {
      title: 'Die Mutter',
      text: 'Der letzte Stein auf seinem Startfeld heißt Mutter. Wenn du sie festsetzt und auf deinem eigenen Startfeld nichts mehr hast, gewinnst du sofort 2 Punkte. Die schwarze Mutter steht auf deinem Feld 1. Setze sie fest.',
      done: 'Das ist ein Sieg für 2 Punkte. Lass also deine eigene Mutter nie allein, wenn Schwarz sie erreichen kann.',
    },
    {
      title: 'Wenn das Startfeld noch nicht leer ist',
      text: 'Hier hat Weiß die schwarze Mutter festgesetzt, hat aber noch Steine auf 24. Die Partie geht weiter. Weiß gewinnt, sobald alle das Startfeld verlassen haben und die Mutter noch festsitzt. Setzt Schwarz auch die weiße Mutter fest, endet die Partie unentschieden, und niemand bekommt Punkte.',
    },
    {
      title: 'Abtragen',
      text: 'Du trägst wie in Portes ab, wenn alle übrigen Steine in deinem Heimfeld sind. Ein Sieg zählt 1 Punkt, oder 2, wenn die andere Seite nichts abgetragen hat. Mancherorts darfst du nicht abtragen, solange einer deiner Steine in deinem Heimfeld festsitzt. Spiele diesen Fünferpasch und trage vier Steine ab.',
      done: 'Ein Pasch wird viermal gespielt, deshalb verließen vier Steine auf einmal Feld 5.',
    },
  ],
  fevga: [
    {
      title: 'Beide in dieselbe Richtung',
      text: 'In Fevga beginnen alle 15 Steine auf deinem Feld 24, und Schwarz beginnt in der gegenüberliegenden Ecke, auf deinem Feld 12. Beide ziehen in derselben Richtung um das Brett. Dein Heimfeld sind wieder die Felder 6 bis 1. Niemand wird geschlagen oder festgesetzt.',
    },
    {
      title: 'Der erste Stein',
      text: 'Am Anfang darfst du nur einen Stein ziehen. Die anderen warten, bis er am Startfeld von Schwarz vorbei ist, also auf Feld 11 oder tiefer steht. Spiele diese 6 und 4.',
      done: 'Dein erster Stein steht auf 14 und muss allein weiterziehen.',
    },
    {
      title: 'Am Startfeld von Schwarz vorbei',
      text: 'In Fevga sperrt schon ein einzelner schwarzer Stein ein Feld, und hier hält Schwarz noch Feld 12. Bring deinen ersten Stein mit dieser 4 und 2 daran vorbei.',
      done: 'Die 2 war zuerst gesperrt. Jetzt dürfen alle deine Steine ziehen.',
    },
    {
      title: 'Ein Stein genügt',
      text: 'Weil ein Stein ein Feld hält, verteile deine Steine, statt sie zu stapeln. Schwarz hält deine Felder 6, 5 und 4. Bring mit dieser 5 und 3 einen Stein auf Feld 3.',
      done: 'Mit der 3 und dann der 5 hat dein Stein den Weg gefunden.',
    },
    {
      title: 'Sechs in einer Reihe',
      text: 'Sechs Felder in einer Reihe sind eine Mauer, an der niemand vorbeikommt, weil kein Würfel mehr als 6 zeigt. Schließe mit dieser 6 und 1 die Mauer von 11 bis 6.',
      done: 'Die schwarzen Steine auf deinem Feld 12 kommen nicht durch, bis du die Mauer öffnest.',
    },
    {
      title: 'Verbotene Mauern',
      text: 'Du darfst nicht alle sechs Felder halten, auf denen du beginnst, 24 bis 19. Hier hält Weiß fünf davon, und das Brett lässt dich 19 nicht auch noch nehmen. Du darfst auch keine Mauer direkt vor Schwarz schließen, solange alle 15 schwarzen Steine noch auf einem Feld stehen. Beide Regeln kannst du für ein neues Match ausschalten.',
    },
    {
      title: 'Abtragen',
      text: 'Du trägst wie in Portes ab. Ein Sieg zählt 1 Punkt, oder 2, wenn die andere Seite nichts abgetragen hat. Du hast schon fünf Steine abgetragen. Trage zwei weitere ab.',
      done: 'Die 6 hat einen Stein von Feld 5 abgetragen, deinem höchsten Feld. Jetzt kennst du alle drei Spiele des Tavli.',
    },
  ],
};
