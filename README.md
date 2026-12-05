# StudyBuddy

StudyBuddy is a local-only study planner with a focus timer and student rewards.

- Add up to three assignment priorities, then complete one or move it to tomorrow. Completed priorities remain in a local archive.
- Choose a study subject and set a focus timer from 1 to 180 minutes (60 minutes by default).
- Pause or reset a session, or start a five-minute break. A break pauses and then resumes the remaining focus time.
- Earn 10 points for each completed focus session and bonus points for achievements.
- At the end of a focus session, save a short “learning win” tied to its subject and review recent study takeaways.
- Choose optional suggestions for common entertainment sites, or add your own domains. Remove any selected domain to allow it during focus.
- Use compact Focus, Tasks, Sites, and Progress views in a fixed-size popup; longer histories are paginated without deleting saved entries.

Tasks are stored in the extension page's local storage. The timer, rewards, and blocking list are stored in `chrome.storage.local` and maintained by the Manifest V3 service worker. The extension requests `alarms`, `storage`, and `declarativeNetRequest`; it does not request host permissions. Chrome may show a permission warning for declarative network blocking.

The optional site suggestions include YouTube, Netflix, Twitch, TikTok, Instagram, Facebook, X, Reddit, Discord, Steam, Roblox, and Spotify. Selecting a suggestion adds only its listed domains; Steam includes `steampowered.com` and `steamcommunity.com`. The distraction list blocks each selected domain and its subdomains only while a focus timer is running. Pause, break, stop/reset, and focus expiry remove StudyBuddy's dynamic rules; resuming focus and browser startup reconcile them against saved timer state. List edits during focus update the rules immediately. Matching uses a hostname boundary, so `example.com` does not match `example.company`. Remove a domain from the Sites list to stop blocking it; rules block requests to listed hosts, so sites may still be reachable through other domains, apps, browsers, or direct network tools. Standalone `index.html` mode only saves a reminder list.

Existing task arrays are read as-is and migrated to the versioned task format on the next successful task change. If saved task data cannot be read or a write fails, task changes are blocked or left unapplied and an error is shown.

## Install the extension

### Chrome

1. Open `chrome://extensions` and enable Developer mode.
2. Select **Load unpacked** and choose this folder.
3. Pin StudyBuddy and open its popup.

### Microsoft Edge

1. Open `edge://extensions` and enable Developer mode.
2. Select **Load unpacked** and choose this folder.
3. Pin StudyBuddy from the Extensions menu, then open its popup.

Both browsers need a Chromium version compatible with Manifest V3 (Chromium 111 or newer).

The standalone `index.html` remains available for prototyping, but it uses the page-based timer fallback; install the extension to get background alarms.

## Migrate data from the standalone page

Chrome extension pages have a different origin from a standalone page, so the extension cannot automatically read the old page's local storage. Before migrating, serve/open `legacy-export.html` at the exact same scheme, host, and port as the previous StudyBuddy page, download its JSON backup, then choose that backup in the extension popup. The backup includes tasks, completed priorities, timer state, progress, and distractions. Import is offered during initial extension setup; the original local data is not deleted.

## Timer behavior and limitations

Focus and break timers use persisted deadlines; pausing stores the remaining seconds. Closing the popup does not pause a timer. Sleep time and browser-closed time count toward the deadline, and the worker reconciles on alarms, browser startup, and popup requests. Chrome alarms are wake-up aids, not real-time guarantees: they may fire late and do not wake a sleeping computer. An expired timer is reconciled when Chrome next runs. Reward state and timer completion are committed together so a repeated alarm does not award twice. If storage or alarm scheduling fails, the popup reports the error and the worker logs background reconciliation failures.

Dynamic blocking rules are persistent too. Startup and timer/list events reconcile only the reserved StudyBuddy rule IDs (`20000`-`20029`); unrelated dynamic rules are left untouched. If Chrome is asleep or the service worker cannot run, a rule may remain installed until Chrome next reconciles the timer. DNR enforcement, actual sleep/wake behavior, and browser restart have not been verified in an installed Chrome extension; the automated checks mock these APIs.

## License

This repository's original code is proprietary. The [LICENSE](./LICENSE) file reserves all rights and grants no patent license; it is not an open-source license. Third-party components remain subject to their own license terms.

## Checks

Serve this folder with a static HTTP server, then open `tests/task-workflow.test.html`, `tests/timer-worker.test.html`, and `tests/popup-navigation.test.html`. These pages test task persistence, timer and site-rule lifecycle using mocked Chrome APIs, and popup navigation/pagination at a compact viewport. They are simulations, not a real Chrome DNR enforcement or unpacked-extension installation test.