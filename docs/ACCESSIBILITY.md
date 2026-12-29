# Accessibility

Checked against WCAG 2.2, levels A and AA, on 2026-12-29. We found no remaining failure, but **nobody
who uses a screen reader or another aid has tried the app yet**, and we did not test with a real
screen reader. That is the next step before calling the app accessible.

## How it was checked

- axe in Chrome on every kind of page, in the light and the dark theme, at desktop size and at 360 px.
- Browser tests that play a game with the keyboard alone, and check titles, focus, the skip link, and
  that nothing is cut off at 320 px (400% zoom), with text at 200%, and with the text spacing of
  criterion 1.4.12, in all seven languages.
- A test that computes the contrast of the three boards, because axe does not look at drawings.
- By hand: reading the code of each page, and looking at the boards also in forced colors.

## Criteria that need more than ordinary HTML

| Criterion                        | How the app meets it                                                            |
| -------------------------------- | ------------------------------------------------------------------------------- |
| 1.1.1, 1.3.1 Board               | Each point is a button that says its number, checkers, and what can move there  |
| 1.3.4 Orientation, 1.4.10 Reflow | Every page works from 320 px, upright and sideways                              |
| 1.4.1 Use of color               | Checkers differ in brightness and pattern, and marks in shape                   |
| 1.4.3, 1.4.11 Contrast           | Text 4.5 to 1. Checkers, points and marks 3 to 1 by their body or their edge    |
| 1.4.12 Text spacing              | Nothing is cut off                                                              |
| 2.1.1 Keyboard, 2.5.7 Dragging   | Dragging is optional. Selecting two places does the same                        |
| 2.2.1 Timing                     | No clock at all is a choice. Players can agree on more time or a pause          |
| 2.3.3 Movement (AAA)             | Follows the setting of the system, and has a switch of its own                  |
| 2.4.1 Skip blocks                | "Skip to content" is the first stop                                             |
| 2.4.2 Page titled                | Each page has its own title                                                     |
| 2.4.3 Focus order                | Going to another page moves the focus to its content, which has the page's name |
| 2.5.8 Target size                | Checked by axe                                                                  |
| 3.1.1 Language                   | Follows the chosen language                                                     |
| 3.3.8 Signing in                 | Password managers and pasting work. No puzzles                                  |
| 4.1.3 Status messages            | Rolls, turns, results, errors and little time on the clock are announced        |

## Fixed in this audit

- Pages had no titles of their own, the focus stayed on the old link, and there was no skip link.
- White checkers on some boards, the points of the light boards, and marks on the dark frame had too
  little contrast.
- The links at the top were cut off with more space in the text.
- Little time on the clock was shown only by color.

## Known limits

- The boards keep their colors in forced colors mode, because the colors carry the players. The board
  "contrast" has the strongest ones.
- The table of all players is wider than a phone. It scrolls sideways, also with the keyboard.
- The texts in Greek, German, Spanish, Italian, Romanian and French, also those for screen readers, have not been
  checked by native speakers.
