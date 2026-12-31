# Cluedoku

**A murder mystery you solve with logic.** Eight suspects, one victim, and a clue about each of them. Work out where everybody was, and you'll know who did it.

### 🔍 [Play it here](https://zordone.github.io/cluedoku/)

It's free, there is nothing to install and no sign-up, and you never run out of puzzles. Best on a computer or another large screen.

![A half-solved puzzle: the board with the rooms on the left, the clue cards on the right](docs/game.png)

## The rules

- Every row and every column has exactly one person in it.
- Every clue is true.
- The murderer was **alone in a room with the victim**.

People can be on some of the furniture, like chairs, beds and rugs, or in a car or a bathtub, but not on tables or shelves. The list below the board shows what's possible, along with the finer points, like what counts as "beside".

## How to play

1. **Rule things out.** Right-click a cell to cross it out, or use **Notes** to remember who could be there.
2. **Place somebody.** Pick a person, then click the cell where they were. If you're certain, double-click instead, or use the check mark next to them: that also crosses out the rest of their row and column.
3. **Name the murderer.** Once all nine people are on the board, choose who did it.

The clock only starts with your first click on the board, so take your time reading the clues.

## Stuck?

**Check** tells you if something is wrong. **Hint** shows who you can place next, and explains why, step by step.

When you solve a puzzle, you also see how much help you used. Only a win without hints can be a new record. Checks are fine, as long as they don't find mistakes. Solving a puzzle again after you've seen its solution doesn't count either.

![A hint: the red cell has just been ruled out, so only the green one is left, with the reasons under "How do we know?"](docs/hint.png)

## Make it yours

- **Easy or fiendish:** choose any difficulty from 0 to 100. Every puzzle has exactly one solution. Up to 50, every step follows from the clues. Above that, you sometimes have to try out a cell to see that it can't work, but never for long.
- **Seven crime scenes:** a country manor, an office, a seaside hotel, a museum, a theatre, a cruise ship and a hospital.
- **Challenge a friend:** **Share** gives you a link to the very same puzzle.
- **Pen and paper:** **Print** puts the puzzle on a single page that's light on ink. The solution is optional.
- **Six looks:** Stickers, Arcade, Candy, Chalk, Felt and Haunted, each in light and dark.
- **English and Hungarian:** switch any time, even in the middle of a puzzle.

Your game is saved in your browser, so you can close the page and carry on later.

| Case closed | On paper |
| :---: | :---: |
| <img src="docs/solved.png" alt="The message after solving a puzzle: who did it, a new record, your time, the difficulty, the seed, and that no help was used" width="560"> | <img src="docs/print.png" alt="A printed puzzle" width="240"> |


Inspired by the Murdoku puzzles, but not affiliated with them. Curious how it works, or want to run it yourself? See the [technical notes](docs/technical.md).
