# Sideline Subs

Substitution timer for youth soccer (built for U10 7v7, 22-minute halves). It buzzes your phone and watch when a sub is due, picks who comes off and who goes on so everyone gets about the same time, and keeps tournament totals so game 2 starts with the kids who played least.

No server of its own and no account. Everything is saved on the phone, and after the first load it works with no signal. Live sharing with parents (below) is optional and off until you start it.

## Put it on your phone

The app is a handful of static files in this repo (`index.html`, `practice.html`, `watch.html`, `share.js`, `sw.js`, the manifest and two icons). It is hosted with GitHub Pages: Settings → Pages → Deploy from branch → `main` / `(root)` → Save. After a minute or two the site is at `https://<your-username>.github.io/soccer-subs/`.

On the Pixel: open that address in Chrome, menu → **Install app** (or Add to Home screen). Open it once with signal so it caches. Then in the app, tap **Enable notifications**, and **Test alert**.

To update: change the files on `main`. The installed app picks up the new version the next time you open it with signal.

## Several teams

If you coach more than one team, or kids move between teams, tap **Set up teams** at the top of setup. Your current roster becomes the first team. **+ Team** adds another, and the **Rename or delete this team** button changes its name. All the kids live in one pool, and each team is a list from that pool, so a kid can be on more than one team.

- Tap a team's name to switch to it. Only that team's kids are on the roster, and goalies you picked are remembered per team.
- **Borrow a player from another team** brings a kid in for today as a "guest". Tap any name on the roster to choose which teams they are on for good, rename them, or delete them.
- The ✕ on a team's roster takes the kid off that team; they stay in the pool and on their other teams.
- Minutes played, game results and tournament totals are kept per team, so a kid who played for the other team starts at zero here and a borrowed kid is not treated as already tired.
- Everything is stored on the phone. If you clear the browser's data for the site you lose it.

## Practice planner

Open it from **Practice** at the top of the setup screen, or go to `practice.html`. It is a separate page, so it can never interfere with a game.

- **Drills.** The library starts with 23 U10-friendly drills in nine types (warm-up, passing, dribbling, shooting, defending, small-sided, goalkeeping, game, cool-down), each with equipment, set up, how it works and coaching points. Search and filter them, edit any of them, delete the ones you do not like, or tap **New drill** to add your own. **Bring back starter drills** restores any you deleted.
- **Diagrams.** Every starter drill has a diagram on a small pitch: blue and red players, a yellow coach or neutral player, purple keepers, cones, gates, goals, balls and areas. Arrows show what happens: a white line is a pass, a yellow dashed line is a run, a wavy line is a dribble and an orange line is a shot, with numbers showing the order. You see the diagram when you tap a drill's name in the library or a plan, and above the timer while you run a session. For your own drills, the drill form has a diagram editor: pick a tool (players, ball, cone, gate, goal, area, text, pass, run, dribble, shot), tap the pitch to place it, and use Undo, Erase or Clear all. Arrows take two taps (start, then end), and **Label player** puts a one or two character label on a player. Editing a starter drill starts from its built-in diagram, and clearing it removes it from that drill.
- **Animation.** Under a diagram, tap **Play** and the players and balls move along the arrows, one numbered step at a time. The step that is playing is highlighted and named under the diagram (for example “Step 2 of 3 · Pass”), runs and dribbles move the player (a dribbled ball goes with them), passes and shots move the ball, and everything loops. **Pause** freezes it, and **Slow** halves the speed. While you run a session, the diagram plays by itself above the timer. The animation follows the same arrows you see, so your own drills animate too: put the arrows in order with the numbers, give arrows the same number when things happen together, and start each arrow at the player or ball that moves. Drills with no arrows, like the stretch and juggling ones, have nothing to play.
- **Plan a session.** Give it a name, date, team and length (default 75 minutes). Tap **Add a drill** and pick as many as you like, then set the minutes for each with − and + (tap the number to type one). Start times add up for you, and a bar shows how much of the length is used and warns when you are over. Tap a drill's name to see its details, add a note, move it up or down, or remove it. **Add a water break** puts a 3-minute break in. **Suggest a session** builds a plan to fit the length (warm-up, a technical drill, a small-sided game, a game, a cool-down) which you can then change.
- **Run it.** **Run this session** shows the current drill, a big countdown and its set up and coaching points. It beeps, buzzes and moves to the next drill when time is up. Pause, **+1 min**, **−1 min**, **Next drill** and **Previous drill** are there for real life. It keeps the screen on while running.
- **Share and keep.** **Copy outline**, **Copy full plan** or **Share…** send the plan as text (for example to an assistant coach). Sessions are saved automatically under **Sessions**, where you can open, duplicate or delete them.
- **Back up.** Everything is stored on the phone only. **Save a backup** under Drills writes a file with your drills and sessions, and **Restore from a backup** adds them back (nothing is overwritten).

## Game day

1. Roster: add names, untick anyone who is absent.
2. Pick the formation (2-3-1 by default). The starting lineup is a pitch: tap a spot (GK, LB, RB, LM, CM, RM, ST) to choose who starts there, switch two starters, or take someone out. Kids not starting are listed below the pitch; tap one to give them a spot. If you want goalies to take turns, tap those kids under Goalies. The kid you put in the GK spot starts in goal and the others follow in the order you tapped. Tap **Auto-fill lineup** to start over with the least-played kids. Then tap **Go to game screen**.
3. The pitch shows who is in each position (GK, LB, RB, LM, CM, RM, ST). Before kickoff, tap a player to swap them with the bench or switch positions with another player. These happen right away. Tap **Kick off** at the whistle (or **Kick off** on the watch notification).
4. To sub, tap the player who is coming off, then tap the bench player who goes on. Bench kids are listed least played first and the top one is marked Suggested. Do this for as many kids as you want (1, 2, 3 or more). Each pair goes into the box at the bottom, shown with a red ▼ by the kid coming off and a green ▲ by the kid going on, "Waiting at the half line". Nothing changes yet: play time keeps counting for the kid on the field.
5. When the ref waves them on, tap **On** next to that pair (or **All on now**). That moment is when the outgoing kid's clock stops and the incoming kid's clock starts. On the watch, the **Subs on** button does the same for everything in the box.
6. At each sub time the phone buzzes 30 seconds ahead and again at the time, and the box fills itself with suggested swaps. Change any of them by tapping a player, or tap the X to drop one.
7. **Who is due** (under the bench) lists the most-played kids on the field paired with the least-played on the bench. Tap **Queue** to use one. A dot on each player shows orange for more than the team average and blue for less.
8. At 22:00 it buzzes and beeps, but the clock keeps running so stoppage time is counted (the bar says how far over you are, for example +0:45). Pause and **End half** sit side by side at the top; tap **End half** twice when the ref blows the whistle. The second-half lineup is already set (and positions carry over); adjust if you like and tap **Start 2nd half**. In the 2nd half the same button reads **End game**.
9. After the game you get minutes per player. **Set up next game** keeps tournament totals.

**Score and cards.** The score bar under the clock has **We scored** (pick who scored) and **Them +1**, and **Undo last goal** fixes a mistake. You can also tap a player and choose **Scored a goal**, **Yellow card** or **Red card**. A goal shows a ball and the minute next to the name, for example ⚽ 12′ (a 2nd-half goal at 3:10 reads 26′, and stoppage time reads 22+1′). Yellow cards show 🟨 and red cards 🟥. **A red card sends the kid off.** After you confirm, they leave the field at once, their clock stops, and nobody replaces them, so you play a man down for the rest of the game. Their position stays on the pitch as an empty "Man down" spot, a red **1 DOWN** tag shows in the clock bar, and they are never suggested to come back on. Normal subs still work one for one but the bench cannot refill the empty spot. To cover it, tap the empty spot and move a player across (their old spot becomes the empty one). If the goalie is sent off, the GK spot is empty until you move someone into goal. If you took the card back by mistake, tap the kid on the bench and choose Remove, and they return to their old position. A card for a kid already on the bench keeps them out but does not cost you a player. The full-time screen lists the final score, scorers and cards, and the results of each game are kept for the tournament. To remove a goal or card, tap the player and choose Remove.

**End game (cancel at any point).** The red **End game** button at the very bottom of the game screen works before kickoff, mid-half, while paused, and at halftime. It always asks first, and offers two choices: **End now and keep the stats** goes to the full-time screen and counts the minutes, goals and result toward the tournament, exactly as played up to that moment; **Cancel the game and discard it** throws the game away, saves nothing, and takes you back to setup with your lineup still in place. Before kickoff only the cancel choice is offered. **No, keep playing** closes the question without changing anything. If you are sharing live, watchers see "Full time" or "No game is running" straight away.

**Game log.** The log under the bench is one timeline, newest first, of subs (▼ off, ▲ on), goals with the running score, and yellow and red cards, each with the game minute. Halftime subs show as HT. The full-time screen shows the same log. The notification text uses the same ▼ and ▲.

Tap any player for more: switch positions, make them goalie, or mark them hurt (they leave when their replacement goes on and are left out of suggestions). **Undo last change** reverses the last sub. **Lock** makes the screen ignore touches (press and hold to unlock) so it can live in a pocket.

## How subs are chosen

Whoever has played the least comes on, whoever has played the most goes off. Ties go to the kid who has waited longest. Goalies rotate in the order you tapped them, at evenly spaced sub windows (two goalies swap at halftime, three swap about every 15 minutes). The box at the bottom tells you when the goalie changes and brings the new keeper on if they are on the bench. The kid in goal is never taken off except by a goalie change. "Kids swapped each time: Auto" simulates the whole game and picks the count with the smallest gap between most and least played. Setup shows the expected gap and suggests a different number of windows if that would be fairer. With no goalie tracked, the gap is never more than one sub window.

## Watch

The watch cannot run the app. It shows the phone's notifications, including the buttons **Kick off**, **Subs on** and **End half**. Tapping one on the watch tells the app, with the time of the tap.

Things to know:

- Keep the app open with the screen on. It asks the phone to stay awake while a game is running. If you press the power button, the clock stays accurate but alerts wait until you open the app again.
- Run **Test alert** at home with the watch on. If the watch does not buzz, check that notifications from Chrome (or the installed app) are allowed on the watch in the Pixel Watch app.
- Vibration and sound work only after you have tapped something in the app since it opened.

## Live sharing

Parents can follow a game on their own phones, and one trusted person can send you score suggestions. You decide whether to use it.

**Set it up.** On the setup screen, open **Live sharing**, optionally type your team name and the opponent, and tap **Start sharing**. You get two links:

- **Watch link** (for parents). Read only. Shows the clock, score, who is playing where, the bench, and a game log of subs (▼ off, ▲ on), goals and cards. It cannot make or change anything. It does not show minutes played, the waiting-at-the-half-line box, or sub suggestions.
- **Scorer link** (for one trusted person). Same view plus **We scored** and **They scored** buttons. Their taps arrive on your phone as **Score suggestions** with the minute they saw. Nothing changes until you tap **Accept**, and **Reject** drops it.

Send the links with **Share…** or **Copy**. The same links work for every game that day. **Make new links** replaces both (the old ones stop working) and **Stop sharing** tells watchers sharing has ended. During a game, the **Share live** button next to Undo shows the status.

**Who can change what.** Only your phone creates the game. Subs, lineups, positions and cards can never be changed from a link. Watch pages verify every update against a key that only your phone holds, and ignore anything else. A scorer link can only send score suggestions, and your phone ignores any suggestion that was not made with the scorer key.

**Privacy.** Updates are encrypted on your phone and then sent through a free public message relay (ntfy.sh by default). The relay only sees scrambled text. The keys live in the part of the link after the `#`, which browsers do not send to any server. Player names are sent exactly as you typed them in the roster, so use first names or initials if you prefer. Anyone who has a link can watch, so only send it to people you trust.

**Bad signal.** The app works as normal without a connection and tells you when the relay cannot be reached. It sends again when the connection returns. Watchers' clocks run on their own between updates, so very little is sent: a message when something visible changes (kickoff, pause, a sub, a goal, a card) plus one every 10 minutes while the clock runs. I expect roughly 40 to 60 messages a game, but that is an estimate, not a measurement.

**The free relay's limit.** ntfy.sh allows each internet address 250 messages a day (I checked its published limits) and keeps messages for 12 hours. Your phone's address is shared with whoever else is on the same mobile connection, and it counts every message you send that day, so two or three games fit but a long tournament day might not. The **Live sharing** card shows how many messages you have sent in the last 24 hours. If the limit is reached the app says so, watchers stop getting updates until it resets, and the game itself is never affected. A scorer's taps count against the scorer's own phone, not yours. You can point the app at your own ntfy server under **Relay server** before you start sharing.

## Voice commands (beta)

Talk to the app instead of tapping, for example with an earbud in while you coach.

**Two ways to use it.** Tap the 🎤 next to Lock for one command. Or open **Voice settings** (under the game log) and turn on **Hands-free**: the mic turns red and the app keeps listening. With the wake word on (the default) it only acts after you say "Coach", so side chatter is ignored: "Coach, sub Owen for Andrew". You can also say just "Coach", wait for the reply, then say the command.

**What you can say.**

- **Subs:** "Sub Owen for Andrew" means Owen goes on and Andrew comes off. Also "Owen in for Andrew", "Andrew off, Owen on", "Take Andrew off for Owen". "Sub Andrew off" lets the app pick who comes on (least played), and "Sub Owen in" lets it pick who goes off. A spoken sub is queued at the half line like a tapped one. If you say it the other way round and only the reverse is possible, the app uses the reverse and tells you.
- **The ref waves them on:** "Subs on" (or "They're on", "All on") applies everything waiting right now. "Owen's on" applies just that sub.
- **Goals:** "Owen scored", "They scored", "We scored" (it asks who).
- **Cards:** "Yellow card Jack". "Red card Max" asks you to say **confirm** before it sends the player off. "Cancel" drops it.
- **Clock:** "Kick off", "Pause", "Resume", "End half" (asks you to say confirm).
- **Questions:** "Score", "Time", "Who's due" are read out.
- **Undo:** "Undo" or "Scratch that" takes back the last thing you said (a goal, a card, a queued sub, or the last "subs on").

**Safety.** The app reads back what it understood ("Owen on for Andrew. Waiting for the ref."). Nothing you say changes play time until you say "subs on" or tap On. It does not guess a name it did not recognise, and if two kids share a first name it asks for the full name. It never ends the whole game by voice; use the red End game button.

**Things to know.**

- Chrome turns your speech into text by sending the audio to Google's speech service, so it needs signal. The app keeps only the text. The microphone is on only while you are listening or hands-free is on.
- It works through Bluetooth earbuds when they are your phone's active microphone. The first time, Chrome asks for microphone permission; if you said no, allow it under Chrome ⋮ → Settings → Site settings → Microphone.
- Wind, kids and traffic will cost accuracy. Names are matched to your roster, and a name that is one letter off still matches.
- Chrome ends hands-free listening every so often; the app starts it again by itself, which may make a small sound on some phones.
- This is a beta: it was tested with a simulated speech recognizer, not with real voices on a real phone.
