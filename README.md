# East Delta: The Africa Airship

East Delta is a pinball game in the style of the 1930s. It follows the Zeppelin L 59, which flew from Bulgaria to Africa in 1917.

![The pinball table, with the score display beside it](cards/index.jpg)

## Play it

- **In [Roda](https://github.com/Erlbon/Roda):** open the Games room, select **Web Games**, and then **Add the games** or **Add more games**.
- **In a web browser:** download `East-Delta.zip` from the [latest release](https://github.com/Erlbon/East-Delta/releases/latest). Unpack it, and open `index.html`.

The game works without the internet.

## Keys

Click the machine first.

| Key | What it does |
|---|---|
| **Left arrow** or **left Shift** | Left flipper |
| **Right arrow** or **right Shift** | Right flipper |
| **Space** | Launch the ball. Hold it longer for more speed |
| **Enter** | Start a new game, when the game is over |
| **M** | Sound on or off |

## Rules

You have three balls. Knock down the three targets on the left to fly to the next place: Yambol, Crete, the African coast, Dakhla and the Nile.

| Hit | Points |
|---|---|
| A target | 500 |
| All three targets | 5,000 for each part of the flight so far |
| A bumper | 100 to 1,000. The colour decides |
| A lane at the top (1, 2 or 3) | 250, and 1,500 more for all three |
| A kicker above the flippers | 10 |

## For developers

The game is one web page, `index.html`. The table, the physics and the rules are in `table.js`.

```
node --test test.js          # the tests
python scripts/wood.py       # draws the wood pictures in textures/ (needs numpy and pillow)
node scripts/package.mjs     # makes out/East-Delta.zip and out/SHA256SUMS.txt
```

Commit your changes before you make the package: `CREDITS.txt` names the commit.

To make a release, write the new version number in the first line of `RELEASE-NOTES.md`, and what is new below it. When this is merged to `main`, GitHub Actions runs the tests and publishes the package.

## Questions and problems

[Open an issue](https://github.com/Erlbon/East-Delta/issues).

## Licence

[Apache License 2.0](LICENSE). The typeface is Jost by Owen Earl, under the [SIL Open Font License 1.1](fonts/Jost-OFL.txt).
