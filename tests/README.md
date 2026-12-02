# Tests

Browser tests that drive the real app in headless Chromium with a fake clock, so a 44-minute game runs in seconds. They cover lineups and fairness, notifications, the End game button, red cards and playing a man down, score and cards, live sharing, voice commands, teams and the practice planner.

```
npm install --no-save playwright
npx playwright install chromium
node tests/run-all.js            # everything
node tests/run-all.js teams voice  # only some
```

`run-all.js` serves the repo on port 8123 and starts a fake message relay on port 8124 (`mock-ntfy.js`), so nothing touches the internet. A single file can also be run by hand with `node tests/teams.js` while the server is up.

Notes:
- Voice tests use a fake speech recognizer; real voices and earbuds are untested.
- Headless Chromium has notifications blocked, so the notification tests replace `Notification.permission` and `showNotification`. A real phone and watch are untested.
- Screenshots are only written if you pass a folder as the first argument to a test file.
- Some suites take a minute or two (live sharing waits on timers).
