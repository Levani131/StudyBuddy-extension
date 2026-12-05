importScripts("timer-config.js", "domain-utils.js");

(function () {
  const STORAGE_KEY = "studybuddy.runtime";
  const ALARM_NAME = "studybuddy.timer.deadline";
  const CONFIG = StudyBuddyTimerConfig;
  const MAX_BLOCKED_DOMAINS = 30;
  const BLOCKING_RULE_ID_BASE = 20000;
  const BLOCKING_RULE_ID_LIMIT = BLOCKING_RULE_ID_BASE + MAX_BLOCKED_DOMAINS + 2;
  const EMPTY_PROGRESS = {
    points: 0,
    completedSessions: 0,
    focusMinutes: 0,
    completedBreaks: 0,
    takeawaysSaved: 0,
    sessions: [],
    pendingSessionId: null,
    achievements: [],
  };
  let operationQueue = Promise.resolve();

  function serialize(operation) {
    const result = operationQueue.then(operation, operation);
    operationQueue = result.then(function () {}, function () {});
    return result;
  }

  function createId() {
    return Date.now().toString(36) + "-" + crypto.randomUUID();
  }

  function defaultTimer() {
    return {
      mode: "focus",
      isRunning: false,
      remainingSeconds: CONFIG.defaultDurationMinutes * 60,
      focusRemainingSeconds: null,
      endsAt: null,
      focusDurationMinutes: CONFIG.defaultDurationMinutes,
      subject: "",
      runId: null,
    };
  }

  function parseLegacy(raw, label) {
    if (raw === null || raw === undefined) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      throw new Error("Existing " + label + " data could not be read. It has not been overwritten.");
    }
  }

  function normalizeProgress(saved) {
    if (saved === null || saved === undefined) {
      return Object.assign({}, EMPTY_PROGRESS, { sessions: [], achievements: [] });
    }
    if (typeof saved !== "object" || Array.isArray(saved)) {
      throw new Error("Existing progress data has an invalid format. It has not been overwritten.");
    }
    const progress = {
      points: Number.isFinite(saved.points) && saved.points >= 0 ? saved.points : 0,
      completedSessions: Number.isFinite(saved.completedSessions) && saved.completedSessions >= 0
        ? saved.completedSessions
        : 0,
      focusMinutes: Number.isFinite(saved.focusMinutes) && saved.focusMinutes >= 0 ? saved.focusMinutes : 0,
      completedBreaks: Number.isFinite(saved.completedBreaks) && saved.completedBreaks >= 0
        ? saved.completedBreaks
        : 0,
      takeawaysSaved: Number.isFinite(saved.takeawaysSaved) && saved.takeawaysSaved >= 0
        ? saved.takeawaysSaved
        : 0,
      sessions: Array.isArray(saved.sessions)
        ? saved.sessions.filter(function (session) {
            return session && typeof session.id === "string" &&
              typeof session.subject === "string" &&
              Number.isFinite(session.minutes) &&
              typeof session.completedAt === "string" &&
              (typeof session.takeaway === "string" || session.takeaway === null);
          }).slice(0, CONFIG.maxLearningWins)
        : [],
      pendingSessionId: typeof saved.pendingSessionId === "string" ? saved.pendingSessionId : null,
      achievements: Array.isArray(saved.achievements)
        ? saved.achievements.filter(function (id, index, list) {
            return list.indexOf(id) === index &&
              CONFIG.achievements.some(function (achievement) { return achievement.id === id; });
          })
        : [],
    };
    if (!progress.sessions.some(function (session) {
      return session.id === progress.pendingSessionId && session.takeaway === null;
    })) {
      progress.pendingSessionId = null;
    }
    return progress;
  }

  function normalizeTimer(saved) {
    if (saved === null || saved === undefined) return defaultTimer();
    if (typeof saved !== "object" ||
      (saved.mode !== "focus" && saved.mode !== "break")) {
      throw new Error("Existing timer data has an invalid format. It has not been overwritten.");
    }
    const timer = defaultTimer();
    timer.mode = saved.mode;
    timer.isRunning = saved.isRunning === true && Number.isFinite(saved.endsAt);
    timer.remainingSeconds = Number.isFinite(saved.remainingSeconds)
      ? Math.max(0, saved.remainingSeconds)
      : timer.remainingSeconds;
    timer.focusRemainingSeconds = Number.isFinite(saved.focusRemainingSeconds)
      ? Math.max(0, saved.focusRemainingSeconds)
      : null;
    timer.endsAt = timer.isRunning ? saved.endsAt : null;
    timer.focusDurationMinutes = Number.isFinite(saved.focusDurationMinutes)
      ? Math.min(CONFIG.maxDurationMinutes, Math.max(1, saved.focusDurationMinutes))
      : CONFIG.defaultDurationMinutes;
    timer.subject = typeof saved.subject === "string" ? saved.subject : "";
    timer.runId = typeof saved.runId === "string" ? saved.runId : null;
    return timer;
  }

  function validateStoredState(value) {
    if (!value || value.version !== 1 ||
      !value.timer || typeof value.timer !== "object" ||
      (value.timer.mode !== "focus" && value.timer.mode !== "break") ||
      (Object.prototype.hasOwnProperty.call(value, "blockAllEnabled") &&
        typeof value.blockAllEnabled !== "boolean") ||
      !value.progress || typeof value.progress !== "object" || Array.isArray(value.progress)) {
      throw new Error("Saved timer data has an unsupported format. It has not been changed.");
    }
    return {
      version: 1,
      timer: normalizeTimer(value.timer),
      progress: normalizeProgress(value.progress),
      migrationPending: value.migrationPending === true,
      blockedDomains: Object.prototype.hasOwnProperty.call(value, "blockedDomains")
        ? normalizeDomainList(value.blockedDomains, "site-blocking")
        : [],
      blockAllEnabled: value.blockAllEnabled === true,
      allowedDomains: Object.prototype.hasOwnProperty.call(value, "allowedDomains")
        ? normalizeDomainList(value.allowedDomains, "allowlist")
        : [],
    };
  }

  function normalizeDomainList(domains, label) {
    const listName = label === "allowlist" ? "allowlist" : "site-blocking list";
    if (!Array.isArray(domains) || domains.length > MAX_BLOCKED_DOMAINS) {
      throw new Error("The " + listName + " must contain at most " + MAX_BLOCKED_DOMAINS + " domains.");
    }
    const normalized = [];
    domains.forEach(function (value) {
      const domain = StudyBuddyDomainUtils.normalizeDomain(value);
      if (!domain) throw new Error("The " + listName + " contains an invalid domain.");
      if (normalized.indexOf(domain) === -1) normalized.push(domain);
    });
    return normalized;
  }

  function normalizeLegacyDomains(raw) {
    const saved = parseLegacy(raw, "distraction list");
    if (saved === null) return [];
    if (!Array.isArray(saved)) {
      throw new Error("Existing distraction data has an invalid format. It has not been overwritten.");
    }
    return normalizeDomainList(saved.slice(0, MAX_BLOCKED_DOMAINS), "site-blocking");
  }

  async function loadState(legacy) {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    if (Object.prototype.hasOwnProperty.call(stored, STORAGE_KEY)) {
      const state = validateStoredState(stored[STORAGE_KEY]);
      const needsSave = !Object.prototype.hasOwnProperty.call(stored[STORAGE_KEY], "blockedDomains") ||
        !Object.prototype.hasOwnProperty.call(stored[STORAGE_KEY], "blockAllEnabled") ||
        !Object.prototype.hasOwnProperty.call(stored[STORAGE_KEY], "allowedDomains");
      if (!Object.prototype.hasOwnProperty.call(stored[STORAGE_KEY], "blockedDomains")) {
        state.blockedDomains = normalizeLegacyDomains(legacy && legacy.distractions);
      }
      if (needsSave) await saveState(state);
      return state;
    }

    const oldTimer = parseLegacy(legacy && legacy.timer, "timer");
    const oldProgress = parseLegacy(legacy && legacy.progress, "progress");
    const state = {
      version: 1,
      timer: normalizeTimer(oldTimer),
      progress: normalizeProgress(oldProgress),
      migrationPending: true,
      blockedDomains: normalizeLegacyDomains(legacy && legacy.distractions),
      blockAllEnabled: false,
      allowedDomains: [],
    };
    await saveState(state);
    return state;
  }

  async function saveState(state) {
    await chrome.storage.local.set({ [STORAGE_KEY]: state });
  }

  function remainingSeconds(timer, now) {
    if (timer.isRunning && Number.isFinite(timer.endsAt)) {
      return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
    }
    return Math.max(0, timer.remainingSeconds);
  }

  function unlockAchievements(progress) {
    const earned = {
      "first-session": progress.completedSessions >= 1,
      "five-sessions": progress.completedSessions >= 5,
      "hour-of-focus": progress.focusMinutes >= 60,
      "three-breaks": progress.completedBreaks >= 3,
      "five-takeaways": progress.takeawaysSaved >= 5,
    };
    const unlocked = [];
    CONFIG.achievements.forEach(function (achievement) {
      if (!earned[achievement.id] || progress.achievements.indexOf(achievement.id) !== -1) return;
      progress.achievements.push(achievement.id);
      progress.points += achievement.bonus;
      unlocked.push(achievement);
    });
    return unlocked;
  }

  function finishTimer(state, now) {
    const timer = state.timer;
    const progress = state.progress;
    const finishedMode = timer.mode;
    if (!timer.isRunning || remainingSeconds(timer, now) > 0) return false;

    if (finishedMode === "focus") {
      const sessionId = timer.runId || createId();
      const alreadyRecorded = progress.sessions.some(function (session) { return session.id === sessionId; });
      if (!alreadyRecorded) {
        const minutes = timer.focusDurationMinutes || CONFIG.defaultDurationMinutes;
        progress.completedSessions += 1;
        progress.focusMinutes += minutes;
        progress.points += CONFIG.focusPoints;
        progress.sessions.unshift({
          id: sessionId,
          subject: timer.subject || "Study session",
          minutes: minutes,
          completedAt: new Date(now).toISOString(),
          takeaway: null,
        });
        progress.sessions = progress.sessions.slice(0, CONFIG.maxLearningWins);
        progress.pendingSessionId = sessionId;
        unlockAchievements(progress);
      }
      state.timer = Object.assign(defaultTimer(), {
        isRunning: false,
        remainingSeconds: 0,
        focusDurationMinutes: timer.focusDurationMinutes,
        subject: timer.subject,
      });
    } else {
      progress.completedBreaks += 1;
      unlockAchievements(progress);
      state.timer = {
        mode: "focus",
        isRunning: false,
        remainingSeconds: timer.focusRemainingSeconds !== null
          ? timer.focusRemainingSeconds
          : timer.focusDurationMinutes * 60,
        focusRemainingSeconds: null,
        endsAt: null,
        focusDurationMinutes: timer.focusDurationMinutes,
        subject: timer.subject,
        runId: timer.focusRemainingSeconds > 0 ? timer.runId : null,
      };
    }
    return true;
  }

  async function reconcile(state, now) {
    const previous = cloneState(state);
    const changed = finishTimer(state, now);
    try {
      await syncRuntime(state, now);
      if (changed) await saveState(state);
    } catch (error) {
      if (changed) {
        restoreState(state, previous);
        try {
          await syncRuntime(state, Date.now());
        } catch (rollbackError) {
          console.error("StudyBuddy could not restore timer and site-blocking state after reconciliation failed:", rollbackError);
        }
      }
      throw error;
    }
    return state;
  }

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function restoreState(state, previous) {
    Object.keys(state).forEach(function (key) { delete state[key]; });
    Object.assign(state, previous);
  }

  async function syncRuntime(state, now) {
    await syncAlarm(state.timer, now);
    await syncBlockingRules(state);
  }

  async function syncBlockingRules(state) {
    const isFocusRunning = state.timer.mode === "focus" && state.timer.isRunning;
    let expected = [];
    if (isFocusRunning && state.blockAllEnabled) {
      expected = [
        {
          id: BLOCKING_RULE_ID_BASE,
          priority: 1,
          action: { type: "block" },
          condition: { urlFilter: "|http://" },
        },
        {
          id: BLOCKING_RULE_ID_BASE + 1,
          priority: 1,
          action: { type: "block" },
          condition: { urlFilter: "|https://" },
        },
      ];
      state.allowedDomains.forEach(function (domain, index) {
        expected.push({
          id: BLOCKING_RULE_ID_BASE + 2 + index,
          priority: 2,
          action: { type: "allow" },
          condition: { urlFilter: "||" + domain + "^" },
        });
      });
    } else if (isFocusRunning) {
      expected = state.blockedDomains.map(function (domain, index) {
        return {
          id: BLOCKING_RULE_ID_BASE + index,
          priority: 1,
          action: { type: "block" },
          condition: { urlFilter: "||" + domain + "^" },
        };
      });
    }
    const current = await chrome.declarativeNetRequest.getDynamicRules();
    const owned = current.filter(function (rule) {
      return rule.id >= BLOCKING_RULE_ID_BASE && rule.id < BLOCKING_RULE_ID_LIMIT;
    });
    const same = owned.length === expected.length && expected.every(function (rule) {
      return owned.some(function (currentRule) {
        return currentRule.id === rule.id &&
          currentRule.priority === rule.priority &&
          currentRule.action.type === rule.action.type &&
          currentRule.condition.urlFilter === rule.condition.urlFilter;
      });
    });
    if (same) return;
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: owned.map(function (rule) { return rule.id; }),
      addRules: expected,
    });
  }

  async function saveBlockingState(state, previous, label) {
    try {
      await syncBlockingRules(state);
      await saveState(state);
    } catch (error) {
      restoreState(state, previous);
      try {
        await syncBlockingRules(state);
      } catch (rollbackError) {
        console.error("StudyBuddy could not restore " + label + " after an update failed:", rollbackError);
      }
      throw error;
    }
  }

  async function syncAlarm(timer, now) {
    const existing = await chrome.alarms.get(ALARM_NAME);
    if (!timer.isRunning || !Number.isFinite(timer.endsAt)) {
      if (existing) await chrome.alarms.clear(ALARM_NAME);
      return;
    }
    if (existing && Math.abs(existing.scheduledTime - timer.endsAt) < 1000) return;
    await chrome.alarms.create(ALARM_NAME, { when: Math.max(timer.endsAt, now + 1000) });
  }

  function changeTimer(state, message, now) {
    const timer = state.timer;
    if (message.action === "UPDATE_SETTINGS") {
      if (!timer.isRunning && timer.mode === "focus") {
        const duration = Number.isFinite(message.durationMinutes)
          ? Math.min(CONFIG.maxDurationMinutes, Math.max(1, Math.floor(message.durationMinutes)))
          : CONFIG.defaultDurationMinutes;
        timer.focusDurationMinutes = duration;
        timer.remainingSeconds = duration * 60;
        timer.subject = typeof message.subject === "string" ? message.subject.trim().slice(0, 80) : "";
      }
      return;
    }

    if (message.action === "RESET") {
      const duration = Number.isFinite(message.durationMinutes)
        ? Math.min(CONFIG.maxDurationMinutes, Math.max(1, Math.floor(message.durationMinutes)))
        : timer.focusDurationMinutes || CONFIG.defaultDurationMinutes;
      state.timer = Object.assign(defaultTimer(), {
        remainingSeconds: duration * 60,
        focusDurationMinutes: duration,
        subject: typeof message.subject === "string" ? message.subject.trim().slice(0, 80) : timer.subject,
      });
      return;
    }

    if (message.action === "START_BREAK") {
      const focusRemaining = timer.mode === "focus"
        ? remainingSeconds(timer, now)
        : timer.focusRemainingSeconds;
      state.timer = {
        mode: "break",
        isRunning: true,
        remainingSeconds: CONFIG.breakDurationSeconds,
        focusRemainingSeconds: focusRemaining,
        endsAt: now + CONFIG.breakDurationSeconds * 1000,
        focusDurationMinutes: timer.focusDurationMinutes || CONFIG.defaultDurationMinutes,
        subject: timer.subject || (typeof message.subject === "string" ? message.subject.trim() : ""),
        runId: timer.runId || (focusRemaining > 0 ? createId() : null),
      };
      return;
    }

    if (message.action === "PAUSE") {
      if (timer.isRunning) {
        timer.remainingSeconds = remainingSeconds(timer, now);
        timer.isRunning = false;
        timer.endsAt = null;
      }
      return;
    }

    if (message.action === "START") {
      if (timer.mode === "focus" && timer.remainingSeconds === 0) {
        const duration = Number.isFinite(message.durationMinutes)
          ? Math.min(CONFIG.maxDurationMinutes, Math.max(1, Math.floor(message.durationMinutes)))
          : timer.focusDurationMinutes || CONFIG.defaultDurationMinutes;
        timer.remainingSeconds = duration * 60;
        timer.focusDurationMinutes = duration;
      }
      if (timer.mode === "focus" && !timer.runId) timer.runId = createId();
      if (timer.mode === "focus" && typeof message.subject === "string" && message.subject.trim()) {
        timer.subject = message.subject.trim().slice(0, 80);
      }
      timer.isRunning = true;
      timer.endsAt = now + timer.remainingSeconds * 1000;
    }
  }

  async function handleMessage(message) {
    const now = Date.now();
    const legacy = message.legacy || null;
    const state = await loadState(legacy);
    await reconcile(state, now);

    if (message.action === "GET_STATE") {
      return { state: state };
    }

    if (message.action === "IMPORT_BACKUP") {
      if (!state.migrationPending) throw new Error("A backup can only be imported before timer setup is completed.");
      const backup = message.backup;
      if (!backup || backup.format !== "studybuddy-backup-v1" ||
        !backup.data || typeof backup.data !== "object") {
        throw new Error("This is not a valid StudyBuddy backup.");
      }
      const previous = cloneState(state);
      state.timer = normalizeTimer(parseLegacy(backup.data.timer, "timer"));
      state.progress = normalizeProgress(parseLegacy(backup.data.progress, "progress"));
      state.blockedDomains = normalizeLegacyDomains(backup.data.distractions);
      state.migrationPending = false;
      const now = Date.now();
      finishTimer(state, now);
      try {
        await syncRuntime(state, now);
        await saveState(state);
      } catch (error) {
        restoreState(state, previous);
        try {
          await syncRuntime(state, Date.now());
        } catch (rollbackError) {
          console.error("StudyBuddy could not restore timer and site-blocking state after import failed:", rollbackError);
        }
        throw error;
      }
      return { state: state };
    }

    if (message.action === "DISMISS_MIGRATION") {
      state.migrationPending = false;
      await saveState(state);
      return { state: state };
    }

    if (message.action === "SAVE_TAKEAWAY" || message.action === "SKIP_TAKEAWAY") {
      const session = state.progress.sessions.find(function (item) {
        return item.id === state.progress.pendingSessionId && item.takeaway === null;
      });
      if (!session) throw new Error("There is no completed focus session waiting for a takeaway.");
      if (message.action === "SAVE_TAKEAWAY") {
        const note = typeof message.note === "string" ? message.note.trim() : "";
        if (!note || note.length > 240) throw new Error("Enter a takeaway of up to 240 characters.");
        session.takeaway = note;
        state.progress.takeawaysSaved += 1;
        unlockAchievements(state.progress);
      } else {
        session.takeaway = "";
      }
      state.progress.pendingSessionId = null;
      await saveState(state);
      return { state: state };
    }

    if (message.action === "UPDATE_BLOCKING_DOMAINS") {
      const previous = cloneState(state);
      state.blockedDomains = normalizeDomainList(message.domains, "site-blocking");
      await saveBlockingState(state, previous, "site-blocking rules");
      return { state: state };
    }

    if (message.action === "UPDATE_ALLOWED_DOMAINS") {
      const previous = cloneState(state);
      state.allowedDomains = normalizeDomainList(message.domains, "allowlist");
      await saveBlockingState(state, previous, "allowed-site rules");
      return { state: state };
    }

    if (message.action === "SET_BLOCK_ALL") {
      if (typeof message.enabled !== "boolean") {
        throw new Error("The block-all setting must be on or off.");
      }
      const previous = cloneState(state);
      state.blockAllEnabled = message.enabled;
      await saveBlockingState(state, previous, "block-all rules");
      return { state: state };
    }

    if (["START", "PAUSE", "RESET", "START_BREAK", "UPDATE_SETTINGS"].indexOf(message.action) === -1) {
      throw new Error("Unknown persistent timer action.");
    }
    const previous = cloneState(state);
    changeTimer(state, message, now);
    try {
      await syncRuntime(state, Date.now());
      await saveState(state);
    } catch (error) {
      restoreState(state, previous);
      try {
        await syncRuntime(state, Date.now());
      } catch (rollbackError) {
        console.error("StudyBuddy could not restore timer and site-blocking state after an operation failed:", rollbackError);
      }
      throw error;
    }
    return { state: state };
  }

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (!message || message.studyBuddyTimer !== true) return false;
    serialize(function () { return handleMessage(message); })
      .then(function (result) {
        sendResponse(Object.assign({ ok: true }, result));
      }, function (error) {
        console.error("StudyBuddy timer operation failed:", error);
        sendResponse({ ok: false, error: error && error.message ? error.message : "Timer operation failed." });
      });
    return true;
  });

  function reconcileStoredState() {
    return serialize(async function () {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      if (!Object.prototype.hasOwnProperty.call(stored, STORAGE_KEY)) {
        const timer = defaultTimer();
        await syncAlarm(timer, Date.now());
        await syncBlockingRules({
          timer: timer,
          blockedDomains: [],
          blockAllEnabled: false,
          allowedDomains: [],
        });
        return;
      }
      const state = validateStoredState(stored[STORAGE_KEY]);
      await reconcile(state, Date.now());
    }).catch(async function (error) {
      console.error("StudyBuddy timer reconciliation failed:", error);
      try {
        await chrome.alarms.create(ALARM_NAME, { when: Date.now() + 60 * 1000 });
      } catch (retryError) {
        console.error("StudyBuddy timer retry alarm could not be scheduled:", retryError);
      }
    });
  }

  chrome.alarms.onAlarm.addListener(function (alarm) {
    if (!alarm || alarm.name !== ALARM_NAME) return;
    reconcileStoredState();
  });
  chrome.runtime.onStartup.addListener(reconcileStoredState);
  chrome.runtime.onInstalled.addListener(reconcileStoredState);
})();
