import type { RuleTexts } from '../rules.ts';

export const en: RuleTexts = {
  intro:
    'Tavli is the Greek family of backgammon games. A match goes through three of them in turn: Portes, Plakoto and Fevga. This page explains the rules as they are played here. In every picture you are White, and the points have your numbers.',
  arrows:
    'A solid arrow shows an allowed move. A dashed arrow with a cross shows a move that is not allowed.',
  sharedTitle: 'What all three games share',
  questionsTitle: 'Common questions',
  parts: {
    shared: {
      intro: 'The board, the dice and the way to win are the same in every game.',
      rules: {
        goal: {
          title: 'The goal',
          text: 'Each player has 15 checkers and moves them around the 24 points of the board, from point 24 down to point 1. Points 6 to 1 are your home. When all your checkers are there, you take them off the board. Whoever takes off all 15 first wins the game.',
        },
        dice: {
          title: 'Playing the dice',
          text: 'You roll two dice, and each die moves one checker by its number. One checker may also use both. A double is played four times. You must use as many dice as you can. If only one of the two can be played, it must be the larger one if possible. If no move is possible, the turn passes.',
          picture:
            'With 6 and 5, the last checker outside your home can use either die, but not both. So you must play the 6.',
        },
        path: {
          title: 'Every step must land on an open point',
          text: 'When one checker uses several dice, it lands after each of them. Each of these points must be open. What closes a point is different in each game.',
          picture:
            'With 6 and 4, the checker cannot begin with the 6, because Black holds point 18. It goes to 20 first and then to 14.',
        },
        bearOff: {
          title: 'Bearing off',
          text: 'You may take off checkers as soon as all those you have left are in your home. A 6 takes one from point 6, a 5 from point 5, and so on. You may also use a die to move inside your home.',
          picture: 'A 6 and a 5 take off one checker from point 6 and one from point 5.',
        },
        highest: {
          title: 'A die that is too large',
          text: 'If a die is larger than your highest point with a checker, it takes off a checker from that point. While there is a checker farther back, you have to move that one instead.',
          picture:
            'Nothing is left on 6 and 5. So this 6 and 5 take off both checkers from point 4, the highest.',
        },
        score: {
          title: 'Points for a win',
          text: 'A win is worth 1 point. It is worth 2 points if the loser has not taken off a single checker. There is no triple win and no doubling cube.',
          picture:
            'White is about to finish, and Black has not taken off anything yet. This would be a win for 2 points.',
        },
        match: {
          title: 'The match',
          text: 'Before the first game, both players roll one die. The higher one starts and then rolls both dice for the first turn. The winner of a game starts the next one. In a tavli match the games are Portes, Plakoto and Fevga, and then Portes again, until someone has 3, 5 or 7 points. You can also play a single game, or a match of one game only.',
        },
      },
    },
    portes: {
      intro:
        'Portes means doors. It is the game closest to backgammon: you make doors, hit single checkers and send them back.',
      rules: {
        portesStart: {
          title: 'The start',
          text: 'Each player has 2 checkers on point 24, 5 on point 13, 3 on point 8 and 5 on point 6. The players move in opposite directions.',
          picture:
            'The start of Portes. Your home is at the bottom right, and Black’s is above it.',
        },
        door: {
          title: 'Doors',
          text: 'Two or more checkers of one player on a point are a door. The opponent cannot land there, but can pass over it.',
          picture: 'A good start with 3 and 1: both checkers meet on point 5 and make a door.',
        },
        hit: {
          title: 'Hitting',
          text: 'A single checker can be hit. If you land on it, it goes to the bar in the middle of the board and must begin its way again.',
          picture:
            'With 4 and 2 you hit the black checker on point 4 and cover your own checker at once.',
        },
        bar: {
          title: 'Coming in from the bar',
          text: 'If you have a checker on the bar, it must come in before any other checker moves. A 1 brings it to point 24, a 6 to point 19. If these points are closed, you lose the turn.',
          picture:
            'With 4 and 3, point 21 is closed. The checker comes in with the 3, and then any checker may play the 4.',
        },
        hitAndRun: {
          title: 'House rule: hit and move on',
          text: 'Normally a checker that hits in its own home may move on in the same turn. In some houses it must stay where it hit until the next turn. You can switch this off for a new match.',
          picture:
            'With 4 and 2, this checker hits on point 4 and goes on to point 2. If the house rule is switched off, it has to stay on 4.',
        },
      },
    },
    plakoto: {
      intro:
        'In Plakoto nobody is hit. Instead, you pin single checkers and hold them where they are.',
      rules: {
        plakotoStart: {
          title: 'The start',
          text: 'All 15 checkers begin on your own point 24. The players move in opposite directions, so the start of Black is your point 1.',
          picture: 'The start of Plakoto. All checkers of each player are on one point.',
        },
        pin: {
          title: 'Pinning',
          text: 'If you land on a single black checker, you pin it. It lies under yours and cannot move until all your checkers have left that point.',
          picture:
            'With 6 and 3, two checkers pin the black one on point 12. Black must wait until both are gone.',
        },
        closed: {
          title: 'Closed points',
          text: 'Two or more checkers close a point to the opponent. A single checker also closes it if it pins a checker there.',
          picture:
            'The cross marks your pinned checker on point 10. It cannot move, and your other checkers cannot land there.',
        },
        mother: {
          title: 'The mother',
          text: 'The last checker on its starting point is called the mother, or mana in Greek. If you pin it and have no checkers left on your own start, you win 2 points at once.',
          picture:
            'The black mother stands alone on your point 1. With the 4, White pins it and wins immediately.',
        },
        motherWaits: {
          title: 'When your own start is not empty',
          text: 'If you pin the mother while you still have checkers on your own start, the game goes on. You win as soon as they have all left, if the mother is still pinned.',
          picture:
            'White has pinned the black mother on point 1, but 3 checkers are still on 24. They have to leave first.',
        },
        draw: {
          title: 'A draw',
          text: 'If both mothers are pinned, the game is a draw and nobody gets points. In a tavli match, Plakoto is then played again and the same player starts. You can also choose to go on with the next game.',
          picture: 'The white mother on 24 and the black mother on 1 are both pinned.',
        },
        pinnedHome: {
          title: 'House rule: bearing off with a pinned checker',
          text: 'Normally you may bear off even while one of your checkers is pinned in your home. If you switch this off, you have to wait until it is free.',
          picture:
            'Your checker on point 3 is pinned. With the house rule switched off, the 6 cannot take off a checker, and only the 5 can be played inside your home.',
        },
      },
    },
    fevga: {
      intro:
        'In Fevga there is no hitting and no pinning. A single checker holds a point, and walls decide the game.',
      rules: {
        fevgaStart: {
          title: 'The start',
          text: 'All 15 checkers begin on your own point 24. Black begins in the opposite corner, on your point 12. Both players move around the board in the same direction.',
          picture: 'The start of Fevga. The arrows in the middle show the way for both players.',
        },
        first: {
          title: 'The first checker goes alone',
          text: 'You may move only one checker until it has passed the start of Black, so until it is on point 11 or lower. After that, all your checkers may move.',
          picture:
            'The first checker is on 18. With 3 and 2 it goes on to 13, just before the start of Black. The others may not move yet.',
        },
        single: {
          title: 'One checker closes a point',
          text: 'In Fevga you cannot land on a point with even one checker of your opponent. So it is better to spread your checkers than to stack them.',
          picture:
            'Black holds points 6, 5 and 4. The checker cannot begin with the 5, but it can with the 3, and then the 5 brings it to point 3.',
        },
        wall: {
          title: 'Walls',
          text: 'Six points in a row are a wall. Nobody can pass it, because no die is larger than 6.',
          picture:
            'With 6 and 1, White completes a wall from 11 to 6. The black checkers on point 12 have to wait behind it.',
        },
        startQuarter: {
          title: 'No wall at your own start',
          text: 'You may not hold all six points from 24 to 19 at the end of your turn. This is a house rule that you can switch off.',
          picture: 'White already holds 24 to 20. With this 5 and 1, the 5 may not fill point 19.',
        },
        wallBeforeAll: {
          title: 'No wall in front of all 15 checkers',
          text: 'You may not complete a wall directly in front of your opponent while all 15 of their checkers are still on one point. You can switch off this house rule as well.',
          picture:
            'With 6 and 1, White could complete the wall from 11 to 6. But all black checkers are right behind it, so this is not allowed.',
        },
      },
    },
  },
  questions: {
    price: {
      question: 'Does it cost anything?',
      answer: 'No. There are no ads, nothing to buy and no games for money.',
    },
    account: {
      question: 'Do I need an account?',
      answer:
        'Not to learn or to play. As a guest you can play against the computer, with someone on the same device, with a friend by link, or casual matches from the lobby. You need an account for rated matches, for tournaments and to write your own messages in the chat.',
    },
    backgammon: {
      question: 'How is tavli different from backgammon?',
      answer:
        'Tavli is three games, and only Portes is like backgammon. Even there, some things are different. There is no doubling cube, and a win is never worth more than 2 points. Whoever wins the opening roll rolls again for the first turn.',
    },
    houseRules: {
      question: 'We play by other rules at home. Can I choose them?',
      answer:
        'Yes, the most common ones. Open the house rules when you start a match against the computer, on one device, by link, or as an open match in the lobby. Rated matches always use the standard rules.',
    },
    noMove: {
      question: 'Why can I not move a checker?',
      answer:
        'The board marks all checkers that may move. Often the point is closed, or a checker is still on the bar, or another move would use more dice. In Fevga the first checker must pass the start of your opponent before the others move.',
    },
    dice: {
      question: 'Can I trust the dice?',
      answer:
        'In online matches the rolls come from three secret numbers: one from each player and one from the server. They are fixed before the match and published after it. Then the dice check repeats every roll in your browser. When you play the computer or on one device, your own browser rolls.',
    },
    computer: {
      question: 'Does the computer know the next roll?',
      answer:
        'No. It only sees the board and the roll that it has to play. It has five levels, and even the strongest one gets no better dice than you.',
    },
    connection: {
      question: 'What happens if I lose the connection?',
      answer:
        'The match goes on, and so does your clock when it is your turn. Open the page again in the same browser, and you are back in the match. If your time runs out, you lose the whole match.',
    },
    rating: {
      question: 'How does the rating work?',
      answer:
        'You start at 1500. After each rated match your rating changes, more so if the result was a surprise. It is provisional until you have played enough. Tavli matches and each of the three games have their own rating.',
    },
    offline: {
      question: 'Can I play without internet?',
      answer:
        'Yes, after your first visit. Playing against the computer or on one device, the lessons, the puzzles and this page all work without a network. Most browsers can also install the site as an app.',
    },
    trouble: {
      question: 'What can I do if someone is rude or cheats?',
      answer:
        'You can hide the messages of your opponents during a match. With an account, you can also block and report a player. A person reads every report, and the other player is not told who sent it.',
    },
  },
};
