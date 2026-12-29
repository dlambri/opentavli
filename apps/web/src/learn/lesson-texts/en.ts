import type { LessonTexts } from '../lessons.ts';

export const en: LessonTexts = {
  portes: [
    {
      title: 'The board',
      text: 'You are White. Your checkers go from point 24 down to point 1, and the arrows show the way. Black goes in the opposite direction. Bring all 15 checkers into your home, points 6 to 1, and then take them off the board. The first to take off all of them wins.',
    },
    {
      title: 'Moving and making doors',
      text: 'Each die moves one checker. Two or more of your checkers on a point make a door, which Black cannot enter. Play this 3 and 1 so that you make a door on point 5.',
      done: 'You now hold points 5, 6 and 8, and Black has a harder way home.',
    },
    {
      title: 'Blocked points',
      text: 'You cannot land on a point with two or more black checkers. With both dice on one checker, each step must land on an open point. Bring the checker from 24 to 14 with this 6 and 4.',
      done: 'The 6 was blocked, so the 4 had to come first.',
    },
    {
      title: 'Hitting',
      text: 'A single checker is not safe. If you land on it, it goes to the bar in the middle. Black has a single checker on your point 4. Hit it, and make a door there at once.',
      done: 'The black checker is on the bar and must start its way again.',
    },
    {
      title: 'Coming in from the bar',
      text: 'Now one of your checkers is on the bar. It must come in before anything else may move: a 6 brings it to point 19, a 1 to point 24. With this 4 and 3, the 4 is blocked. Enter with the 3 and then play the 4.',
      done: 'If no die lets a checker in, the whole turn is lost.',
    },
    {
      title: 'Use as many dice as you can',
      text: 'You must play both dice if there is a way to do it. If only one of the two can be played, it must be the larger one. A double is played four times. Here you can play the 6 or the 5, but not both.',
      done: 'The board let you play only the 6, because it is the larger die.',
    },
    {
      title: 'Bearing off',
      text: 'When all your remaining checkers are in your home, you may take them off. A 6 takes one from point 6, a 5 from point 5. Take off two checkers.',
      done: 'If one of your checkers is hit later, it must come home before you go on.',
    },
    {
      title: 'Large dice at the end',
      text: 'A die that is larger than needed takes off a checker from your highest point, but only when nothing is behind it. You have no checkers on 6 and 5, so this roll takes off checkers from point 4.',
      done: 'With smaller dice you would have to move inside your home.',
    },
    {
      title: 'What a win is worth',
      text: 'A win counts 1 point. It counts 2 points, a double, if the loser has not taken off a single checker, as could happen to Black here. The winner starts the next game. In some houses, a checker that hits inside its own home must stay there for that turn. You can choose this rule for a new match.',
    },
  ],
  plakoto: [
    {
      title: 'The start',
      text: 'In Plakoto all 15 checkers start together on your point 24. You go down to point 1, and Black goes in the opposite direction. As in Portes, you bring all checkers home and then take them off. The difference is that nobody is hit here.',
    },
    {
      title: 'The first turn',
      text: 'You may play any checker with any die. Play this 5 and 3 as you like.',
      done: 'You can bring one checker further, or two checkers a little.',
    },
    {
      title: 'Pinning',
      text: 'If you land on a single black checker, you pin it. It stays under yours and cannot move until you leave. Black has a single checker on your point 12. Pin it with two checkers.',
      done: 'The cross marks a pinned checker. With two checkers on top, you can also move one of them away later.',
    },
    {
      title: 'What is closed',
      text: 'Two black checkers close a point, as in Portes. So does a single black checker that pins one of yours. Here your checker on 10 is pinned: it cannot move, and you cannot land there. Play this 6 and 3.',
      done: 'Your checker on 10 has to wait until Black leaves.',
    },
    {
      title: 'The mother',
      text: 'The last checker on its starting point is called the mother. If you pin it and you have nothing left on your own start, you win 2 points at once. The black mother is on your point 1. Pin it.',
      done: 'That is a win for 2 points. So never leave your own mother alone when Black can reach it.',
    },
    {
      title: 'When the start is not empty yet',
      text: 'Here White has pinned the black mother, but still has checkers on 24. The game goes on. White wins as soon as all of them have left the start and the pin still holds. If Black pins the white mother as well, the game is a draw and nobody gets points.',
    },
    {
      title: 'Bearing off',
      text: 'You take checkers off as in Portes, when all that remain are in your home. A win counts 1 point, or 2 if the loser has taken off nothing. Some houses do not let you take off checkers while one of yours is pinned in your home. Play this double 5 and take off four checkers.',
      done: 'A double is played four times, so four checkers left point 5 at once.',
    },
  ],
  fevga: [
    {
      title: 'Both in the same direction',
      text: 'In Fevga all 15 checkers start on your point 24, and Black starts in the opposite corner, on your point 12. Both players go around the board in the same direction. Your home is again points 6 to 1. Nobody is hit or pinned.',
    },
    {
      title: 'The first checker',
      text: 'At the beginning you may move only one checker. The others wait until it has passed the start of Black, so until it is on point 11 or lower. Play this 6 and 4.',
      done: 'Your first checker is on 14 and must go on alone.',
    },
    {
      title: 'Passing the start of Black',
      text: 'A single black checker closes a point in Fevga, and here Black still holds point 12. Bring your first checker past it with this 4 and 2.',
      done: 'The 2 was blocked at first. Now all your checkers may move.',
    },
    {
      title: 'One checker is enough',
      text: 'Because one checker holds a point, spread your checkers instead of stacking them. Black holds your points 6, 5 and 4. Bring one checker to point 3 with this 5 and 3.',
      done: 'With 3 and then 5, your checker found the way around.',
    },
    {
      title: 'Six in a row',
      text: 'Six points in a row are a wall that nobody can pass, because no die is larger than 6. Complete a wall from 11 to 6 with this 6 and 1.',
      done: 'The black checkers on your point 12 cannot get through until you open the wall.',
    },
    {
      title: 'Walls that are not allowed',
      text: 'You may not hold all six points where you start, 24 to 19. Here White holds five of them, and the board will not let you take 19 as well. You also may not complete a wall directly in front of Black while all 15 black checkers are still on one point. You can switch off both rules for a new match.',
    },
    {
      title: 'Bearing off',
      text: 'You take checkers off as in Portes. A win counts 1 point, or 2 if the loser has taken off nothing. You have already taken off five checkers. Take off two more.',
      done: 'The 6 took off a checker from 5, your highest point. Now you know all three games of tavli.',
    },
  ],
};
