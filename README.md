[![Boardwalk Blitz, a sunset basketball game in Bay City](media/boardwalk.jpg)](https://boardwalk-blitz.legendarygainz.chatgpt.site/)

<h2 align="center"><a href="https://boardwalk-blitz.legendarygainz.chatgpt.site/">Play now</a>　·　<a href="https://github.com/vibecodooor/boardwalk-blitz/releases/download/v1.1.0/Boardwalk-Blitz-Trailer.mp4">30-second trailer</a>　·　<a href="https://github.com/vibecodooor/boardwalk-blitz/releases/download/v1.1.0/Boardwalk-Blitz.html">Play offline</a></h2>

<p align="center"><b>Three hoops. Sixty seconds. One crowded boardwalk.</b></p>

The first rim is on your left. Cut across the planks to the second, then look back toward the water for the third. The clock starts on your first throw.

<p align="center"><a href="https://boardwalk-blitz.legendarygainz.chatgpt.site/"><img src="media/boardwalk.gif" width="100%" alt="A dribble down the pier sends a coffee cup flying and a phone bouncing across the planks."></a></p>

## Trouble on the pier

Catch someone mid-sip and watch the coffee spill. A phone skips across the boards. A skateboard rolls on without its rider. Each restart shuffles the crowd, their routes and the timing of the next crossing.

A body hit buys a few seconds. A headshot keeps someone down for the round. Knock someone over the edge and wait for them to surface. Each follow-up dunk earns **75 points** before the combo multiplier. Only the first trip overboard counts toward **OUT**.

## Beat the clock

A basket earns **250 points**. Shoot from beyond 12 metres for **450**. Score again within three seconds to build a combo up to **5×**. Hit all three hoops in one round for a **1,000-point** bonus.

**Three-hoop sprint** ranks the fastest runs in the [online game](https://boardwalk-blitz.legendarygainz.chatgpt.site/). Hold your aim until the arc turns mint. Sink a direct shot on each hoop before the minute runs out. The sprint clock keeps ticking through pauses.

Open **Pause → Sprint times** for the top ten. After a sweep, enter three letters or digits and choose **Post time publicly**. Only your tag and time appear on the board. Leave it blank to keep your result to yourself.

## Take a shot

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag at the lower left |
| Look around | Drag | Swipe outside the movement area |
| Aim and throw | Hold, aim and release, or click | Hold, aim and release, or tap |
| Change camera | V | Pause → Wide view |
| Pause | Esc | Tap the pause icon |

Turn on **Sound** in the pause menu for footsteps, a bouncing ball, startled yelps, clattering phones, splashes and the snap of the net. Pick **Free play** to explore the waterfront without a timer.

## Run it locally

[Download the standalone HTML](https://github.com/vibecodooor/boardwalk-blitz/releases/download/v1.1.0/Boardwalk-Blitz.html) and open it in a browser with WebGL 2. It includes the models, textures, fonts and sounds. Your browser saves your best Blitz score and sprint time locally.

To build from source, use Node.js 24 or later.

```sh
npm ci
npm run build
```

Open `dist/Boardwalk Blitz.html`. The [asset credits](ASSETS.md) include source links and instructions for rebuilding the models.

<details>
<summary><b>How sprint timing works</b></summary>

The hosted game starts a single-use ticket on the first Blitz throw. When you clear all three hoops, the server checks the launch positions, travel speed, throw intervals and ball trajectories. It measures the elapsed time itself. Network latency can make that time differ from your local record.

The server accepts each ticket once. The game sends shot data for validation and only publishes a time when you choose to post it. A tag is an arcade name, so two players can use the same one. The checks reject impossible runs but cannot rule out a bot that submits plausible shots.

The hosted build uses an ES module Worker and a SQLite-compatible D1 database. Run `npm run build:site` to build the client and Worker. Apply [the migration](drizzle/0000_sprints.sql) and bind the database as `DB`. Serve the contents of `dist/client` as `ASSETS` alongside `dist/server/index.js`.

</details>

<details>
<summary><b>Test the game</b></summary>

```sh
npm run build:site
npx playwright install chromium webkit
npm test
npm run test:route
npm run test:route -- --hosted
```

The hosted test plays a full three-hoop route against the Worker with an in-memory database. It leaves the public board untouched.

</details>
