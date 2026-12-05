(function () {
  const STORAGE_KEY = "studybuddy.tasks";
  const PROGRESS_STORAGE_KEY = "studybuddy.progress";
  const TIMER_STORAGE_KEY = "studybuddy.timer";
  const DISTRACTION_STORAGE_KEY = "studybuddy.distractions";
  const MAX_TASKS = 3;
  const MAX_DISTRACTIONS = 30;
  const COMPLETED_TASKS_PER_PAGE = 2;
  const DISTRACTIONS_PER_PAGE = 4;
  const ALLOWLIST_PER_PAGE = 2;
  const SITE_SUGGESTIONS = [
    { id: "youtube", domains: ["youtube.com", "youtu.be"] },
    { id: "netflix", domains: ["netflix.com"] },
    { id: "twitch", domains: ["twitch.tv"] },
    { id: "tiktok", domains: ["tiktok.com"] },
    { id: "instagram", domains: ["instagram.com"] },
    { id: "facebook", domains: ["facebook.com"] },
    { id: "x", domains: ["x.com", "twitter.com"] },
    { id: "reddit", domains: ["reddit.com"] },
    { id: "discord", domains: ["discord.com", "discord.gg"] },
    { id: "steam", domains: ["steampowered.com", "steamcommunity.com"] },
    { id: "roblox", domains: ["roblox.com"] },
    { id: "spotify", domains: ["spotify.com"] },
  ];
  const LEARNING_WINS_PER_PAGE = 1;
  const TIMER_CONFIG = StudyBuddyTimerConfig;
  const MAX_LEARNING_WINS = TIMER_CONFIG.maxLearningWins;
  const DEFAULT_DURATION_MINUTES = TIMER_CONFIG.defaultDurationMinutes;
  const MAX_DURATION_MINUTES = TIMER_CONFIG.maxDurationMinutes;
  const BREAK_DURATION_SECONDS = TIMER_CONFIG.breakDurationSeconds;
  const FOCUS_POINTS = TIMER_CONFIG.focusPoints;
  const ACHIEVEMENTS = TIMER_CONFIG.achievements;
  const hasBackgroundTimer = typeof chrome !== "undefined" &&
    chrome.runtime && typeof chrome.runtime.sendMessage === "function" &&
    typeof chrome.runtime.id === "string";

  const form = document.querySelector("#task-form");
  const viewTabs = Array.from(document.querySelectorAll("[role='tab'][data-view]"));
  const titleInput = document.querySelector("#task-title");
  const dateInput = document.querySelector("#task-date");
  const formError = document.querySelector("#form-error");
  const taskList = document.querySelector("#task-list");
  const emptyState = document.querySelector("#empty-state");
  const taskCount = document.querySelector("#task-count");
  const completedSection = document.querySelector("#completed-section");
  const completedList = document.querySelector("#completed-list");
  const completedCount = document.querySelector("#completed-count");
  const completedPagination = document.querySelector("#completed-pagination");
  const completedPrevious = document.querySelector("#completed-previous");
  const completedNext = document.querySelector("#completed-next");
  const completedPageLabel = document.querySelector("#completed-page");
  const completeButton = document.querySelector("#complete-button");
  const tomorrowButton = document.querySelector("#tomorrow-button");
  const subjectInput = document.querySelector("#study-subject");
  const durationInput = document.querySelector("#study-duration");
  const timerSubject = document.querySelector("#timer-subject");
  const timerDisplay = document.querySelector("#timer-display");
  const timerStatus = document.querySelector("#timer-status");
  const timerStartButton = document.querySelector("#timer-start");
  const timerResetButton = document.querySelector("#timer-reset");
  const breakStartButton = document.querySelector("#break-start");
  const migrationPanel = document.querySelector("#legacy-migration");
  const migrationForm = document.querySelector("#migration-form");
  const migrationFile = document.querySelector("#migration-file");
  const migrationError = document.querySelector("#migration-error");
  const migrationSkipButton = document.querySelector("#migration-skip");
  const pointsTotal = document.querySelector("#points-total");
  const achievementCount = document.querySelector("#achievement-count");
  const achievementList = document.querySelector("#achievement-list");
  const reflectionForm = document.querySelector("#reflection-form");
  const reflectionLabel = document.querySelector("#reflection-label");
  const reflectionNote = document.querySelector("#reflection-note");
  const reflectionSkipButton = document.querySelector("#reflection-skip");
  const learningDetails = document.querySelector("#learning-wins");
  const learningCount = document.querySelector("#learning-count");
  const learningList = document.querySelector("#learning-list");
  const learningEmpty = document.querySelector("#learning-empty");
  const achievementPanel = document.querySelector(".progress-achievements");
  const learningPagination = document.querySelector("#learning-pagination");
  const learningPrevious = document.querySelector("#learning-previous");
  const learningNext = document.querySelector("#learning-next");
  const learningPageLabel = document.querySelector("#learning-page");
  const distractionForm = document.querySelector("#distraction-form");
  const distractionDomainInput = document.querySelector("#distraction-domain");
  const distractionError = document.querySelector("#distraction-error");
  const distractionSuggestion = document.querySelector("#distraction-suggestion");
  const addSuggestionButton = document.querySelector("#add-suggestion");
  const blockingStatus = document.querySelector("#blocking-status");
  const blockingError = document.querySelector("#blocking-error");
  const distractionList = document.querySelector("#distraction-list");
  const distractionCount = document.querySelector("#distraction-count");
  const distractionEmpty = document.querySelector("#distraction-empty");
  const distractionPagination = document.querySelector("#distraction-pagination");
  const distractionPrevious = document.querySelector("#distraction-previous");
  const distractionNext = document.querySelector("#distraction-next");
  const distractionPageLabel = document.querySelector("#distraction-page");
  const blockAllToggle = document.querySelector("#block-all-toggle");
  const distractionManagement = document.querySelector("#distraction-management");
  const allowlistManagement = document.querySelector("#allowlist-management");
  const allowlistForm = document.querySelector("#allowlist-form");
  const allowedDomainInput = document.querySelector("#allowed-domain");
  const allowlistError = document.querySelector("#allowlist-error");
  const allowlistList = document.querySelector("#allowlist-list");
  const allowlistEmpty = document.querySelector("#allowlist-empty");
  const allowlistPagination = document.querySelector("#allowlist-pagination");
  const allowlistPrevious = document.querySelector("#allowlist-previous");
  const allowlistNext = document.querySelector("#allowlist-next");
  const allowlistPageLabel = document.querySelector("#allowlist-page");
  const blockingDescription = document.querySelector("#blocking-description");
  migrationPanel.hidden = !hasBackgroundTimer;

  let taskState;
  let taskStorageError = "";
  try {
    taskState = loadTaskState();
  } catch (error) {
    taskState = { active: [], completed: [] };
    taskStorageError = "Saved priorities could not be read. They have not been changed; check browser storage before continuing.";
  }
  let tasks = taskState.active;
  let completedTasks = taskState.completed;
  let progress = loadProgress();
  let timer = loadTimer();
  let distractionStorageError = false;
  let distractions = loadDistractions();
  let allowedDomains = [];
  let blockAllEnabled = false;
  let selectedId = null;
  let ticker = null;
  let backgroundTimerReady = !hasBackgroundTimer;
  let backgroundMigrationPending = hasBackgroundTimer;
  let backgroundStateLoaded = false;
  let settingsSaveTimeout = null;
  let siteUpdatePending = false;
  let completedPage = 0;
  let distractionPage = 0;
  let allowlistPage = 0;
  let learningPage = 0;
  let lastPendingSessionId = null;

  dateInput.value = toIsoDate(new Date());

  viewTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      showView(tab.dataset.view);
    });
    tab.addEventListener("keydown", function (event) {
      const currentIndex = viewTabs.indexOf(tab);
      let nextIndex = currentIndex;
      if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % viewTabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + viewTabs.length) % viewTabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = viewTabs.length - 1;
      else return;
      event.preventDefault();
      const nextTab = viewTabs[nextIndex];
      showView(nextTab.dataset.view);
      nextTab.focus();
    });
  });

  completedPrevious.addEventListener("click", function () {
    completedPage -= 1;
    renderCompletedTasks();
  });
  completedNext.addEventListener("click", function () {
    completedPage += 1;
    renderCompletedTasks();
  });
  distractionPrevious.addEventListener("click", function () {
    distractionPage -= 1;
    renderDistractions();
  });
  distractionNext.addEventListener("click", function () {
    distractionPage += 1;
    renderDistractions();
  });
  learningPrevious.addEventListener("click", function () {
    learningPage -= 1;
    renderLearningWins();
  });
  learningNext.addEventListener("click", function () {
    learningPage += 1;
    renderLearningWins();
  });
  achievementPanel.querySelector("summary").addEventListener("click", function () {
    if (!achievementPanel.open) learningDetails.open = false;
  });
  learningDetails.querySelector("summary").addEventListener("click", function () {
    if (!learningDetails.open) achievementPanel.open = false;
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    formError.textContent = "";

    if (taskStorageError) {
      formError.textContent = taskStorageError;
      return;
    }

    const title = titleInput.value.trim();
    const date = dateInput.value;

    if (!title || title.length > 80 || !isValidTaskDate(date)) {
      formError.textContent = "Enter a task of up to 80 characters and a valid due date.";
      return;
    }

    if (tasks.length >= MAX_TASKS) {
      formError.textContent = "Complete or move a priority before adding another.";
      return;
    }

    const nextState = {
      active: tasks.concat({
        id: createTaskId(),
        title: title,
        date: date,
      }),
      completed: completedTasks,
    };

    if (!saveTaskState(nextState)) return;
    form.reset();
    dateInput.value = toIsoDate(new Date());
    titleInput.focus();
    render();
  });

  taskList.addEventListener("change", function (event) {
    const radio = event.target.closest("input[type='radio']");
    if (!radio) return;
    selectedId = radio.value;
    render();
  });

  completeButton.addEventListener("click", function () {
    if (taskStorageError) {
      formError.textContent = taskStorageError;
      return;
    }
    if (!selectedId) {
      formError.textContent = "Select a task before marking it complete.";
      return;
    }

    const task = tasks.find(function (item) { return item.id === selectedId; });
    if (!task) {
      selectedId = null;
      formError.textContent = "That priority is no longer active. Select an active priority and try again.";
      render();
      return;
    }
    const nextState = {
      active: tasks.filter(function (item) { return item.id !== selectedId; }),
      completed: [{
        id: task.id,
        title: task.title,
        date: task.date,
        completedAt: new Date().toISOString(),
      }].concat(completedTasks),
    };
    if (!saveTaskState(nextState)) return;
    selectedId = null;
    completedPage = 0;
    formError.textContent = "";
    render();
  });

  tomorrowButton.addEventListener("click", function () {
    if (taskStorageError) {
      formError.textContent = taskStorageError;
      return;
    }
    if (!selectedId) {
      formError.textContent = "Select a task before moving it.";
      return;
    }

    const nextTasks = tasks.map(function (task) {
      if (task.id !== selectedId) return task;

      const date = new Date(task.date + "T12:00:00");
      date.setDate(date.getDate() + 1);
      return Object.assign({}, task, { date: toIsoDate(date) });
    });

    if (!saveTaskState({ active: nextTasks, completed: completedTasks })) return;
    selectedId = null;
    formError.textContent = "";
    render();
  });

  reflectionForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const note = reflectionNote.value.trim();
    const session = findPendingSession();
    if (!session) return;
    if (!note) {
      reflectionNote.setCustomValidity("Write a short takeaway before saving.");
      reflectionNote.reportValidity();
      return;
    }

    if (hasBackgroundTimer) {
      requestBackgroundTimer("SAVE_TAKEAWAY", { note: note }).then(function (state) {
        if (!state) return;
        reflectionNote.value = "";
        timerStatus.textContent = "Learning win saved for " + session.subject + ".";
        renderProgress();
        renderLearningWins();
      });
      return;
    }

    session.takeaway = note;
    progress.takeawaysSaved += 1;
    progress.pendingSessionId = null;
    const unlockedAchievements = unlockAchievements();
    saveProgress();
    reflectionNote.value = "";
    renderLearningWins();
    timerStatus.textContent = "Learning win saved for " + session.subject + ".";
    if (unlockedAchievements.length) {
      timerStatus.textContent += " Achievement unlocked: " +
        unlockedAchievements.map(function (achievement) { return achievement.name; }).join(", ") +
        " (+" + unlockedAchievements.reduce(function (total, achievement) {
          return total + achievement.bonus;
        }, 0) + " bonus points).";
    }
    renderProgress();
  });

  reflectionNote.addEventListener("input", function () {
    reflectionNote.setCustomValidity("");
  });

  reflectionSkipButton.addEventListener("click", function () {
    const session = findPendingSession();
    if (!session) return;
    if (hasBackgroundTimer) {
      requestBackgroundTimer("SKIP_TAKEAWAY").then(function (state) {
        if (!state) return;
        timerStatus.textContent = "Session saved. You can add a takeaway next time.";
        renderProgress();
        renderLearningWins();
      });
      return;
    }
    session.takeaway = "";
    progress.pendingSessionId = null;
    saveProgress();
    renderLearningWins();
    timerStatus.textContent = "Session saved. You can add a takeaway next time.";
  });

  distractionForm.addEventListener("submit", function (event) {
    event.preventDefault();
    addDistraction(distractionDomainInput.value);
  });

  distractionSuggestion.addEventListener("change", function () {
    addSuggestionButton.disabled = !distractionSuggestion.value || siteUpdatePending;
  });

  addSuggestionButton.addEventListener("click", function () {
    addSuggestedDistraction(distractionSuggestion.value);
  });

  distractionList.addEventListener("click", function (event) {
    const button = event.target.closest("button[data-domain]");
    if (!button || siteUpdatePending) return;
    const next = distractions.filter(function (domain) {
      return domain !== button.dataset.domain;
    });
    distractionError.textContent = "";
    commitDistractions(next);
  });

  blockAllToggle.addEventListener("click", function () {
    setBlockAllEnabled(!blockAllEnabled);
  });

  allowlistForm.addEventListener("submit", function (event) {
    event.preventDefault();
    addAllowedDomain(allowedDomainInput.value);
  });

  allowlistList.addEventListener("click", function (event) {
    const button = event.target.closest("button[data-domain]");
    if (!button || siteUpdatePending) return;
    const next = allowedDomains.filter(function (domain) {
      return domain !== button.dataset.domain;
    });
    allowlistError.textContent = "";
    commitAllowedDomains(next);
  });

  allowlistPrevious.addEventListener("click", function () {
    allowlistPage -= 1;
    renderAllowedDomains();
  });

  allowlistNext.addEventListener("click", function () {
    allowlistPage += 1;
    renderAllowedDomains();
  });

  durationInput.addEventListener("change", function () {
    const duration = getDurationMinutes();
    durationInput.value = String(duration);
    if (!timer.isRunning && timer.mode === "focus") {
      timer.remainingSeconds = duration * 60;
      timer.focusDurationMinutes = duration;
      if (hasBackgroundTimer) saveBackgroundTimerSettings();
      else saveTimer();
      renderTimer();
    }
  });

  subjectInput.addEventListener("input", function () {
    if (!timer.isRunning && timer.mode === "focus") {
      timer.subject = subjectInput.value.trim();
      if (hasBackgroundTimer) saveBackgroundTimerSettings();
      else saveTimer();
      renderTimer();
    }
  });

  timerStartButton.addEventListener("click", function () {
    if (hasBackgroundTimer) {
      if (!backgroundTimerReady) {
        timerStatus.textContent = "The persistent timer is still loading.";
        return;
      }
      requestBackgroundTimer(timer.isRunning ? "PAUSE" : "START", {
        durationMinutes: getDurationMinutes(),
        subject: subjectInput.value.trim(),
      });
      return;
    }

    if (timer.isRunning) {
      pauseTimer();
      return;
    }

    if (timer.mode === "focus" && timer.remainingSeconds === 0) {
      timer.remainingSeconds = getDurationMinutes() * 60;
    }
    if (timer.mode === "focus" && !timer.focusDurationMinutes) {
      timer.focusDurationMinutes = getDurationMinutes();
      timer.subject = subjectInput.value.trim();
    }
    startTimer();
  });

  timerResetButton.addEventListener("click", function () {
    if (hasBackgroundTimer) {
      requestBackgroundTimer("RESET", {
        durationMinutes: getDurationMinutes(),
        subject: subjectInput.value.trim(),
      });
      return;
    }

    stopTicker();
    timer = {
      mode: "focus",
      isRunning: false,
      remainingSeconds: getDurationMinutes() * 60,
      focusRemainingSeconds: null,
      endsAt: null,
      focusDurationMinutes: getDurationMinutes(),
      subject: subjectInput.value.trim(),
    };
    saveTimer();
    renderTimer();
  });

  breakStartButton.addEventListener("click", function () {
    if (hasBackgroundTimer) {
      requestBackgroundTimer("START_BREAK", { subject: subjectInput.value.trim() });
      return;
    }

    const focusRemaining = timer.mode === "focus"
      ? getRemainingSeconds()
      : timer.focusRemainingSeconds;
    stopTicker();
    timer = {
      mode: "break",
      isRunning: true,
      remainingSeconds: BREAK_DURATION_SECONDS,
      focusRemainingSeconds: focusRemaining,
      endsAt: Date.now() + BREAK_DURATION_SECONDS * 1000,
      focusDurationMinutes: timer.focusDurationMinutes || getDurationMinutes(),
      subject: timer.subject || subjectInput.value.trim(),
    };
    saveTimer();
    startTicker();
    renderTimer();
  });

  migrationForm.addEventListener("submit", function (event) {
    event.preventDefault();
    migrationError.textContent = "";
    const file = migrationFile.files && migrationFile.files[0];
    if (!file) {
      migrationError.textContent = "Choose a StudyBuddy backup file first.";
      return;
    }

    importLegacyBackup(file).catch(function (error) {
      migrationError.textContent = "Could not import the backup: " + error.message;
    });
  });

  migrationSkipButton.addEventListener("click", function () {
    requestBackgroundTimer("DISMISS_MIGRATION").then(function (state) {
      if (state) migrationPanel.hidden = true;
    });
  });

  function render() {
    taskList.replaceChildren();

    tasks.forEach(function (task) {
      const item = document.createElement("li");
      item.className = "task-item";
      if (task.id === selectedId) item.classList.add("selected");

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "selected-task";
      radio.value = task.id;
      radio.checked = task.id === selectedId;
      radio.setAttribute("aria-label", "Select " + task.title);

      const title = document.createElement("span");
      title.className = "task-title";
      title.textContent = task.title;

      const date = document.createElement("time");
      date.className = "task-date";
      date.dateTime = task.date;
      date.textContent = formatDate(task.date);

      item.append(radio, title, date);
      item.addEventListener("click", function (event) {
        if (event.target !== radio) {
          radio.checked = true;
          selectedId = task.id;
          render();
        }
      });
      taskList.append(item);
    });

    taskCount.textContent = tasks.length + " / " + MAX_TASKS;
    emptyState.hidden = Boolean(taskStorageError) || tasks.length !== 0;
    tomorrowButton.disabled = Boolean(taskStorageError) || !selectedId;
    completeButton.disabled = Boolean(taskStorageError);
    form.querySelectorAll("input, button").forEach(function (control) {
      control.disabled = Boolean(taskStorageError);
    });
    if (taskStorageError) formError.textContent = taskStorageError;
    renderCompletedTasks();
    renderTimer();
    renderProgress();
    renderLearningWins();
  }

  function renderCompletedTasks() {
    completedList.replaceChildren();
    const pageCount = Math.max(1, Math.ceil(completedTasks.length / COMPLETED_TASKS_PER_PAGE));
    completedPage = Math.max(0, Math.min(completedPage, pageCount - 1));
    const firstIndex = completedPage * COMPLETED_TASKS_PER_PAGE;
    completedTasks.slice(firstIndex, firstIndex + COMPLETED_TASKS_PER_PAGE).forEach(function (task) {
      const item = document.createElement("li");
      item.className = "task-item completed-task";

      const marker = document.createElement("span");
      marker.className = "completed-marker";
      marker.setAttribute("aria-label", "Completed");
      marker.textContent = "✓";

      const title = document.createElement("span");
      title.className = "task-title";
      title.textContent = task.title;

      const date = document.createElement("time");
      date.className = "task-date";
      date.dateTime = task.completedAt;
      date.textContent = "Completed " + formatSessionDate(task.completedAt);

      item.append(marker, title, date);
      completedList.append(item);
    });
    completedCount.textContent = completedTasks.length + " completed";
    completedSection.hidden = completedTasks.length === 0;
    updatePagination(
      completedPagination,
      completedPrevious,
      completedNext,
      completedPageLabel,
      completedPage,
      pageCount
    );
  }

  function getDurationMinutes() {
    const parsed = Number.parseInt(durationInput.value, 10);
    if (!Number.isFinite(parsed)) return DEFAULT_DURATION_MINUTES;
    return Math.min(MAX_DURATION_MINUTES, Math.max(1, parsed));
  }

  function getRemainingSeconds() {
    if (timer.isRunning && timer.endsAt) {
      return Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
    }
    return Math.max(0, timer.remainingSeconds);
  }

  function startTimer() {
    timer.isRunning = true;
    timer.endsAt = Date.now() + timer.remainingSeconds * 1000;
    saveTimer();
    startTicker();
    renderTimer();
  }

  function pauseTimer() {
    timer.remainingSeconds = getRemainingSeconds();
    timer.isRunning = false;
    timer.endsAt = null;
    stopTicker();
    saveTimer();
    renderTimer();
  }

  function startTicker() {
    stopTicker();
    ticker = window.setInterval(tick, 250);
  }

  function stopTicker() {
    if (ticker !== null) {
      window.clearInterval(ticker);
      ticker = null;
    }
  }

  function tick() {
    timer.remainingSeconds = getRemainingSeconds();
    if (timer.remainingSeconds > 0) {
      renderTimer();
      return;
    }
    finishTimer();
  }

  function finishTimer() {
    const finishedMode = timer.mode;
    let unlockedAchievements = [];
    stopTicker();
    if (finishedMode === "focus") {
      progress.completedSessions += 1;
      progress.focusMinutes += timer.focusDurationMinutes || getDurationMinutes();
      progress.points += FOCUS_POINTS;
      const session = {
        id: String(Date.now()),
        subject: timer.subject || subjectInput.value.trim() || "Study session",
        minutes: timer.focusDurationMinutes || getDurationMinutes(),
        completedAt: new Date().toISOString(),
        takeaway: null,
      };
      progress.sessions.unshift(session);
      progress.sessions = progress.sessions.slice(0, MAX_LEARNING_WINS);
      progress.pendingSessionId = session.id;
      unlockedAchievements = unlockAchievements();
      timer = {
        mode: "focus",
        isRunning: false,
        remainingSeconds: 0,
        focusRemainingSeconds: null,
        endsAt: null,
      };
      timerStatus.textContent = "Focus session complete! You earned " + FOCUS_POINTS + " points.";
    } else {
      progress.completedBreaks += 1;
      unlockedAchievements = unlockAchievements();
      timer = {
        mode: "focus",
        isRunning: false,
        remainingSeconds: timer.focusRemainingSeconds !== null
          ? timer.focusRemainingSeconds
          : getDurationMinutes() * 60,
        focusRemainingSeconds: null,
        endsAt: null,
        focusDurationMinutes: timer.focusDurationMinutes,
        subject: timer.subject,
      };
      timerStatus.textContent = "Break complete. Ready to focus again?";
    }
    if (unlockedAchievements.length) {
      const bonus = unlockedAchievements.reduce(function (total, achievement) {
        return total + achievement.bonus;
      }, 0);
      timerStatus.textContent += " Achievement unlocked: " +
        unlockedAchievements.map(function (achievement) { return achievement.name; }).join(", ") +
        " (+" + bonus + " bonus points).";
    }
    saveProgress();
    saveTimer();
    renderTimer();
    renderProgress();
    renderLearningWins();
    if (finishedMode === "focus") showView("progress");
  }

  function unlockAchievements() {
    const unlocked = [];
    ACHIEVEMENTS.forEach(function (achievement) {
      if (progress.achievements.indexOf(achievement.id) !== -1) return;

      const earned = achievement.id === "first-session"
        ? progress.completedSessions >= 1
        : achievement.id === "five-sessions"
          ? progress.completedSessions >= 5
          : achievement.id === "hour-of-focus"
            ? progress.focusMinutes >= 60
            : achievement.id === "three-breaks"
              ? progress.completedBreaks >= 3
              : achievement.id === "five-takeaways"
                ? progress.takeawaysSaved >= 5
                : false;
      if (!earned) return;

      progress.achievements.push(achievement.id);
      progress.points += achievement.bonus;
      unlocked.push(achievement);
    });
    return unlocked;
  }

  function renderTimer() {
    const remaining = getRemainingSeconds();
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    timerDisplay.textContent = String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");

    if (timer.mode === "break") {
      timerSubject.textContent = "Take a breather";
      if (timer.isRunning) timerStatus.textContent = "Your five-minute break is underway.";
      else if (remaining > 0) timerStatus.textContent = "Break paused.";
    } else {
      const subject = subjectInput.value.trim() || timer.subject;
      timerSubject.textContent = subject || "Focus session";
      if (timer.isRunning) timerStatus.textContent = "Stay focused. You've got this!";
      else if (remaining > 0 && timerStatus.textContent === "Your five-minute break is underway.") {
        timerStatus.textContent = "Break finished. Your focus timer is ready.";
      } else if (remaining > 0 && timerStatus.textContent === "Stay focused. You've got this!") {
        timerStatus.textContent = "Focus timer paused.";
      }
    }

    timerStartButton.textContent = timer.isRunning
      ? "Pause"
      : timer.mode === "break"
        ? "Resume break"
        : remaining === 0
          ? "Start again"
          : "Start focus";
    timerStartButton.disabled = !backgroundTimerReady || backgroundMigrationPending ||
      (remaining === 0 && timer.mode === "break");
    timerResetButton.disabled = !backgroundTimerReady || backgroundMigrationPending;
    subjectInput.disabled = backgroundMigrationPending || timer.mode === "break" || timer.isRunning;
    durationInput.disabled = backgroundMigrationPending || timer.mode === "break" || timer.isRunning;
    breakStartButton.disabled = !backgroundTimerReady || backgroundMigrationPending || timer.mode === "break";
  }

  function applyBackgroundTimerState(state, action) {
    if (!state || !state.timer || !state.progress ||
      !Array.isArray(state.blockedDomains) ||
      !Array.isArray(state.allowedDomains) ||
      typeof state.blockAllEnabled !== "boolean") {
      timerStatus.textContent = "The persistent timer returned an invalid state.";
      blockingError.textContent = "The extension returned an invalid site-blocking state.";
      return;
    }
    const focusCompleted = action !== "IMPORT_BACKUP" && backgroundStateLoaded &&
      state.progress.completedSessions > progress.completedSessions;
    const breakCompleted = action !== "IMPORT_BACKUP" && backgroundStateLoaded &&
      state.progress.completedBreaks > progress.completedBreaks;
    const restoredPendingSession = !backgroundStateLoaded &&
      Boolean(state.progress.pendingSessionId) &&
      state.timer.mode === "focus" &&
      !state.timer.isRunning;
    timer = state.timer;
    progress = state.progress;
    distractions = state.blockedDomains.slice();
    allowedDomains = state.allowedDomains.slice();
    blockAllEnabled = state.blockAllEnabled;
    backgroundTimerReady = true;
    blockingError.textContent = "";
    distractionStorageError = false;
    distractionError.textContent = "";
    allowlistError.textContent = "";
    try {
      const serializedDistractions = JSON.stringify(distractions);
      if (localStorage.getItem(DISTRACTION_STORAGE_KEY) !== serializedDistractions) {
        localStorage.setItem(DISTRACTION_STORAGE_KEY, serializedDistractions);
      }
    } catch (error) {
      blockingError.textContent = "The extension saved the site list, but this page could not cache it: " + error.message;
    }
    backgroundMigrationPending = state.migrationPending === true;
    backgroundStateLoaded = true;
    migrationPanel.hidden = state.migrationPending !== true;
    renderDistractions();
    renderAllowedDomains();
    renderSiteMode();
    if (timer.focusDurationMinutes) durationInput.value = String(timer.focusDurationMinutes);
    subjectInput.value = timer.subject || "";
    renderTimer();
    renderBlockingStatus();
    renderProgress();
    renderLearningWins();
    if (focusCompleted || restoredPendingSession) showView("progress");
    if (focusCompleted) timerStatus.textContent = "Focus session complete! You earned " + FOCUS_POINTS + " points.";
    else if (breakCompleted) timerStatus.textContent = "Break complete. Ready to focus again?";
    else if (restoredPendingSession) timerStatus.textContent = "Your focus session completed while StudyBuddy was closed.";
  }

  async function importLegacyBackup(file) {
    const backup = JSON.parse(await file.text());
    if (!backup || backup.format !== "studybuddy-backup-v1" ||
      !backup.data || typeof backup.data !== "object") {
      throw new Error("This is not a valid StudyBuddy backup.");
    }

    const importedTasks = validateImportedTasks(backup.data.tasks);
    const importedDistractions = validateImportedDistractions(backup.data.distractions);
    const keys = [STORAGE_KEY, DISTRACTION_STORAGE_KEY];
    const previous = {};
    keys.forEach(function (key) { previous[key] = localStorage.getItem(key); });

    try {
      if (importedTasks === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(importedTasks));
      if (importedDistractions === null) localStorage.removeItem(DISTRACTION_STORAGE_KEY);
      else localStorage.setItem(DISTRACTION_STORAGE_KEY, JSON.stringify(importedDistractions));
    } catch (error) {
      restoreLocalData(previous);
      throw new Error("Browser storage rejected imported tasks or distractions: " + error.message);
    }

    const state = await requestBackgroundTimer("IMPORT_BACKUP", { backup: backup });
    if (!state) {
      restoreLocalData(previous);
      throw new Error(timerStatus.textContent.replace(/^Persistent timer error:\s*/, ""));
    }
    window.location.reload();
  }

  function validateImportedTasks(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw !== "string") throw new Error("The backup task data is invalid.");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      if (!parsed.every(isValidStoredTask)) throw new Error("The backup contains invalid tasks.");
      return { version: 2, active: parsed, completed: [] };
    }
    if (!parsed || parsed.version !== 2 ||
      !Array.isArray(parsed.active) ||
      !Array.isArray(parsed.completed) ||
      !parsed.active.every(isValidStoredTask) ||
      !parsed.completed.every(isValidCompletedTask)) {
      throw new Error("The backup contains invalid tasks.");
    }
    return parsed;
  }

  function validateImportedDistractions(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw !== "string") throw new Error("The backup distraction data is invalid.");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(function (domain) { return typeof domain === "string"; })) {
      throw new Error("The backup contains invalid distractions.");
    }
    return parsed;
  }

  function restoreLocalData(previous) {
    try {
      Object.keys(previous).forEach(function (key) {
        if (previous[key] === null) localStorage.removeItem(key);
        else localStorage.setItem(key, previous[key]);
      });
    } catch (error) {
      throw new Error("Rollback failed; check browser storage before continuing: " + error.message);
    }
  }

  function requestBackgroundTimer(action, payload) {
    const message = Object.assign({
      studyBuddyTimer: true,
      action: action,
    }, payload || {});
    if (action === "GET_STATE") {
      try {
        message.legacy = {
          timer: localStorage.getItem(TIMER_STORAGE_KEY),
          progress: localStorage.getItem(PROGRESS_STORAGE_KEY),
          distractions: localStorage.getItem(DISTRACTION_STORAGE_KEY),
        };
      } catch (error) {
        timerStatus.textContent = "Could not read the previous timer data for migration.";
        blockingError.textContent = "Could not read the saved site list for migration: " + error.message;
        return Promise.resolve(null);
      }
    }

    let response;
    try {
      response = chrome.runtime.sendMessage(message);
    } catch (error) {
      timerStatus.textContent = "Could not contact the persistent timer: " + error.message;
      blockingError.textContent = "Could not synchronize website blocking: " + error.message;
      return Promise.resolve(null);
    }
    return Promise.resolve(response).then(function (result) {
      if (!result || result.ok !== true) {
        throw new Error(result && result.error ? result.error : "The persistent timer did not respond.");
      }
      applyBackgroundTimerState(result.state, action);
      return result.state;
    }).catch(function (error) {
      timerStatus.textContent = "Persistent timer error: " + error.message;
      blockingError.textContent = "Website-blocking state could not be synchronized: " + error.message;
      return null;
    });
  }

  function saveBackgroundTimerSettings() {
    if (settingsSaveTimeout !== null) window.clearTimeout(settingsSaveTimeout);
    settingsSaveTimeout = window.setTimeout(function () {
      settingsSaveTimeout = null;
      requestBackgroundTimer("UPDATE_SETTINGS", {
        durationMinutes: getDurationMinutes(),
        subject: subjectInput.value.trim(),
      });
    }, 250);
  }

  function refreshBackgroundTimer() {
    if (hasBackgroundTimer) requestBackgroundTimer("GET_STATE");
  }

  function showView(name) {
    const selectedTab = viewTabs.find(function (tab) { return tab.dataset.view === name; });
    if (!selectedTab) return;
    activeView = name;
    viewTabs.forEach(function (tab) {
      const selected = tab === selectedTab;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
      document.querySelector("#view-" + tab.dataset.view).hidden = !selected;
    });
  }

  function updatePagination(container, previous, next, label, pageIndex, pageCount) {
    container.hidden = pageCount <= 1;
    previous.disabled = pageIndex <= 0;
    next.disabled = pageIndex >= pageCount - 1;
    label.textContent = (pageIndex + 1) + " / " + pageCount;
  }

  function renderProgress() {
    pointsTotal.textContent = String(progress.points);
    achievementCount.textContent = progress.achievements.length + " / " + ACHIEVEMENTS.length + " unlocked";
    achievementList.replaceChildren();

    ACHIEVEMENTS.forEach(function (achievement) {
      const item = document.createElement("li");
      const unlocked = progress.achievements.indexOf(achievement.id) !== -1;
      item.className = "achievement-item";
      if (unlocked) item.classList.add("unlocked");

      const name = document.createElement("strong");
      name.textContent = (unlocked ? "Unlocked: " : "Locked: ") + achievement.name;
      const description = document.createElement("span");
      description.textContent = achievement.description + " | +" + achievement.bonus + " pts";
      item.append(name, description);
      achievementList.append(item);
    });
  }

  function findPendingSession() {
    return progress.sessions.find(function (session) {
      return session.id === progress.pendingSessionId && session.takeaway === null;
    }) || null;
  }

  function renderLearningWins() {
    const pending = findPendingSession();
    reflectionForm.hidden = !pending;
    if (pending) {
      if (lastPendingSessionId !== pending.id) {
        learningPage = 0;
        learningDetails.open = true;
      }
      lastPendingSessionId = pending.id;
      reflectionLabel.textContent = "What did you figure out in " + pending.subject + "?";
    } else {
      lastPendingSessionId = null;
    }

    learningCount.textContent = progress.takeawaysSaved + " saved";
    learningList.replaceChildren();
    const pageCount = Math.max(1, Math.ceil(progress.sessions.length / LEARNING_WINS_PER_PAGE));
    learningPage = Math.max(0, Math.min(learningPage, pageCount - 1));
    const firstIndex = learningPage * LEARNING_WINS_PER_PAGE;
    progress.sessions.slice(firstIndex, firstIndex + LEARNING_WINS_PER_PAGE).forEach(function (session) {
      const item = document.createElement("li");
      item.className = "learning-item";

      const details = document.createElement("p");
      details.className = "learning-meta";
      details.textContent = session.subject + " | " + session.minutes + " min | " + formatSessionDate(session.completedAt);

      const takeaway = document.createElement("p");
      takeaway.className = session.takeaway ? "learning-takeaway" : "learning-takeaway empty-takeaway";
      takeaway.textContent = session.takeaway || "Session complete. No takeaway added.";
      item.append(details, takeaway);
      learningList.append(item);
    });

    learningEmpty.hidden = progress.sessions.length !== 0;
    updatePagination(
      learningPagination,
      learningPrevious,
      learningNext,
      learningPageLabel,
      learningPage,
      pageCount
    );
  }

  function formatSessionDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Recent";
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(date);
  }

  function addDistraction(value) {
    if (siteUpdatePending) return;
    distractionError.textContent = "";
    const domain = normalizeDomain(value);
    if (!domain) {
      distractionError.textContent = "Enter a valid website domain, such as example.com.";
      distractionDomainInput.focus();
      return;
    }
    if (distractions.indexOf(domain) !== -1) {
      distractionError.textContent = domain + " is already on your list.";
      distractionDomainInput.focus();
      return;
    }
    if (distractions.length >= MAX_DISTRACTIONS) {
      distractionError.textContent = "Your list is full. Remove a site before adding another.";
      return;
    }

    distractionPage = Math.floor(distractions.length / DISTRACTIONS_PER_PAGE);
    commitDistractions(distractions.concat(domain));
  }

  function addSuggestedDistraction(id) {
    if (siteUpdatePending) return;
    const suggestion = SITE_SUGGESTIONS.find(function (item) { return item.id === id; });
    if (!suggestion) {
      distractionError.textContent = "Choose one of the suggested sites first.";
      return;
    }

    const additions = suggestion.domains.filter(function (domain) {
      return distractions.indexOf(domain) === -1;
    });
    if (additions.length === 0) {
      distractionError.textContent = "Those suggested domains are already on your list.";
      return;
    }
    if (distractions.length + additions.length > MAX_DISTRACTIONS) {
      distractionError.textContent = "Your list is full. Remove a site before adding these suggestions.";
      return;
    }

    distractionPage = Math.floor(distractions.length / DISTRACTIONS_PER_PAGE);
    commitDistractions(distractions.concat(additions));
  }

  function addAllowedDomain(value) {
    if (siteUpdatePending) return;
    allowlistError.textContent = "";
    const domain = normalizeDomain(value);
    if (!domain) {
      allowlistError.textContent = "Enter a valid website domain, such as school.example.edu.";
      allowedDomainInput.focus();
      return;
    }
    if (allowedDomains.indexOf(domain) !== -1) {
      allowlistError.textContent = domain + " is already allowed.";
      allowedDomainInput.focus();
      return;
    }
    if (allowedDomains.length >= MAX_DISTRACTIONS) {
      allowlistError.textContent = "Your allowlist is full. Remove a domain before adding another.";
      return;
    }

    allowlistPage = Math.floor(allowedDomains.length / ALLOWLIST_PER_PAGE);
    commitAllowedDomains(allowedDomains.concat(domain));
  }

  function normalizeDomain(value) {
    return StudyBuddyDomainUtils.normalizeDomain(value);
  }

  function commitDistractions(next) {
    if (hasBackgroundTimer && !backgroundTimerReady) {
      distractionError.textContent = "Wait for the extension to load its saved site list before editing.";
      return;
    }
    if (hasBackgroundTimer) {
      siteUpdatePending = true;
      setSiteControlsDisabled(true);
      requestBackgroundTimer("UPDATE_BLOCKING_DOMAINS", { domains: next }).then(function (state) {
        siteUpdatePending = false;
        setSiteControlsDisabled(false);
        if (!state) return;
        distractionError.textContent = "";
        distractionDomainInput.value = "";
        distractionSuggestion.value = "";
        addSuggestionButton.disabled = true;
      });
      return;
    }

    if (distractionStorageError) {
      distractionError.textContent = "The saved site list could not be read, so it has not been changed.";
      return;
    }
    const previous = distractions;
    try {
      distractions = next;
      saveDistractions();
      distractionError.textContent = "";
      distractionDomainInput.value = "";
      distractionSuggestion.value = "";
    } catch (error) {
      distractions = previous;
      distractionError.textContent = "The site list could not be saved: " + error.message;
    }

    renderDistractions();
    renderSiteMode();
    renderBlockingStatus();
  }

  function commitAllowedDomains(next) {
    if (siteUpdatePending) return;
    if (!hasBackgroundTimer) {
      allowlistError.textContent = "Install the extension to manage sites allowed during focus.";
      return;
    }
    if (!backgroundTimerReady) {
      allowlistError.textContent = "Wait for the extension to load its saved allowlist before editing.";
      return;
    }
    siteUpdatePending = true;
    setSiteControlsDisabled(true);
    requestBackgroundTimer("UPDATE_ALLOWED_DOMAINS", { domains: next }).then(function (state) {
      siteUpdatePending = false;
      setSiteControlsDisabled(false);
      if (!state) return;
      allowlistError.textContent = "";
      allowedDomainInput.value = "";
    });
  }

  function setBlockAllEnabled(enabled) {
    if (siteUpdatePending) return;
    if (!hasBackgroundTimer) {
      blockingError.textContent = "Install the extension to block all websites.";
      return;
    }
    if (!backgroundTimerReady) {
      blockingError.textContent = "Wait for the extension to load before changing block-all mode.";
      return;
    }
    if (backgroundMigrationPending) {
      blockingError.textContent = "Finish the one-time setup on the Focus tab before changing block-all mode.";
      return;
    }

    siteUpdatePending = true;
    setSiteControlsDisabled(true);
    requestBackgroundTimer("SET_BLOCK_ALL", { enabled: enabled }).then(function (state) {
      siteUpdatePending = false;
      setSiteControlsDisabled(false);
      if (!state) return;
      renderSiteMode();
      renderBlockingStatus();
    });
  }

  function setSiteControlsDisabled(disabled) {
    distractionDomainInput.disabled = disabled;
    distractionForm.querySelector("button[type='submit']").disabled = disabled;
    distractionSuggestion.disabled = disabled;
    addSuggestionButton.disabled = disabled || !distractionSuggestion.value;
    allowedDomainInput.disabled = disabled;
    allowlistForm.querySelector("button[type='submit']").disabled = disabled;
    blockAllToggle.disabled = disabled || !hasBackgroundTimer || !backgroundTimerReady || backgroundMigrationPending;
    distractionList.querySelectorAll("button[data-domain]").forEach(function (button) {
      button.disabled = disabled;
    });
    allowlistList.querySelectorAll("button[data-domain]").forEach(function (button) {
      button.disabled = disabled;
    });
  }

  function renderSiteMode() {
    distractionManagement.hidden = blockAllEnabled;
    allowlistManagement.hidden = !blockAllEnabled;
    blockAllToggle.textContent = blockAllEnabled
      ? "Turn off block-all mode"
      : "Block all websites during focus";
    blockAllToggle.setAttribute("aria-pressed", blockAllEnabled ? "true" : "false");
    blockAllToggle.disabled = !hasBackgroundTimer || !backgroundTimerReady ||
      backgroundMigrationPending || siteUpdatePending;
    blockingDescription.textContent = blockAllEnabled
      ? "All HTTP/HTTPS websites are blocked during focus; allowed domains and their subdomains are exceptions."
      : "Selected domains and subdomains are blocked only during active focus. Suggestions are optional; remove a site to allow it.";
    distractionCount.textContent = blockAllEnabled
      ? allowedDomains.length + " / " + MAX_DISTRACTIONS + " allowed"
      : distractions.length + " / " + MAX_DISTRACTIONS + " blocked";
  }

  function renderBlockingStatus() {
    if (!hasBackgroundTimer) {
      blockingStatus.textContent = "Standalone mode only saves this list as a reminder; install the extension to block sites.";
      return;
    }
    if (!backgroundTimerReady) {
      blockingStatus.textContent = "Checking the saved timer and site-blocking rules...";
      return;
    }
    if (backgroundMigrationPending && !(timer.mode === "focus" && timer.isRunning)) {
      blockingStatus.textContent = "Finish the one-time setup on the Focus tab before starting website blocking.";
      return;
    }
    if (timer.mode === "focus" && timer.isRunning) {
      if (blockAllEnabled) {
        blockingStatus.textContent = allowedDomains.length
          ? "Blocking all websites during focus; " + allowedDomains.length +
            " allowed domain" + (allowedDomains.length === 1 ? " is" : "s are") + " exempt."
          : "Blocking all websites during focus with no exceptions.";
      } else {
        blockingStatus.textContent = distractions.length
          ? "Blocking " + distractions.length + " selected domain" + (distractions.length === 1 ? "" : "s") +
            " and their subdomains during focus."
          : "Focus is running; no sites are selected to block.";
      }
      return;
    }
    if (timer.mode === "break") {
      blockingStatus.textContent = "Sites are allowed during breaks.";
      return;
    }
    if (timer.mode === "focus" && timer.remainingSeconds > 0) {
      blockingStatus.textContent = "Sites are allowed while focus is paused.";
      return;
    }
    blockingStatus.textContent = blockAllEnabled
      ? "All websites are allowed until a focus session starts."
      : "Sites are allowed. Blocking starts when focus is running.";
  }

  function renderDistractions() {
    distractionList.replaceChildren();

    const pageCount = Math.max(1, Math.ceil(distractions.length / DISTRACTIONS_PER_PAGE));
    distractionPage = Math.max(0, Math.min(distractionPage, pageCount - 1));
    const firstIndex = distractionPage * DISTRACTIONS_PER_PAGE;
    distractions.slice(firstIndex, firstIndex + DISTRACTIONS_PER_PAGE).forEach(function (domain) {
      const item = document.createElement("li");
      item.className = "distraction-item";

      const site = document.createElement("span");
      site.className = "distraction-domain";
      site.textContent = domain;

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "remove-distraction";
      removeButton.dataset.domain = domain;
      removeButton.textContent = "Remove";
      removeButton.setAttribute("aria-label", "Remove " + domain + " from distraction list");

      item.append(site, removeButton);
      distractionList.append(item);
    });

    distractionCount.textContent = distractions.length + " / " + MAX_DISTRACTIONS + " blocked";
    distractionEmpty.hidden = distractions.length !== 0;
    updatePagination(
      distractionPagination,
      distractionPrevious,
      distractionNext,
      distractionPageLabel,
      distractionPage,
      pageCount
    );
    Array.from(distractionSuggestion.options).forEach(function (option) {
      if (!option.value) return;
      const suggestion = SITE_SUGGESTIONS.find(function (item) { return item.id === option.value; });
      option.disabled = suggestion.domains.every(function (domain) {
        return distractions.indexOf(domain) !== -1;
      });
    });
    if (distractionSuggestion.selectedOptions.length &&
      distractionSuggestion.selectedOptions[0].disabled) distractionSuggestion.value = "";
    addSuggestionButton.disabled = siteUpdatePending || !distractionSuggestion.value;
  }

  function renderAllowedDomains() {
    allowlistList.replaceChildren();

    const pageCount = Math.max(1, Math.ceil(allowedDomains.length / ALLOWLIST_PER_PAGE));
    allowlistPage = Math.max(0, Math.min(allowlistPage, pageCount - 1));
    const firstIndex = allowlistPage * ALLOWLIST_PER_PAGE;
    allowedDomains.slice(firstIndex, firstIndex + ALLOWLIST_PER_PAGE).forEach(function (domain) {
      const item = document.createElement("li");
      item.className = "distraction-item";

      const site = document.createElement("span");
      site.className = "distraction-domain";
      site.textContent = domain;

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "remove-distraction";
      removeButton.dataset.domain = domain;
      removeButton.textContent = "Remove";
      removeButton.setAttribute("aria-label", "Remove " + domain + " from the allowlist");

      item.append(site, removeButton);
      allowlistList.append(item);
    });

    allowlistEmpty.hidden = allowedDomains.length !== 0;
    updatePagination(
      allowlistPagination,
      allowlistPrevious,
      allowlistNext,
      allowlistPageLabel,
      allowlistPage,
      pageCount
    );
    if (blockAllEnabled) renderSiteMode();
  }

  function loadTaskState() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { active: [], completed: [] };

    let parsed;
    try {
      parsed = JSON.parse(stored);
    } catch (error) {
      throw new Error("Saved priorities are not valid JSON.");
    }

    if (Array.isArray(parsed)) {
      if (!parsed.every(isValidStoredTask)) {
        throw new Error("Saved priorities contain invalid task data.");
      }
      return { active: parsed, completed: [] };
    }

    if (!parsed || parsed.version !== 2 ||
      !Array.isArray(parsed.active) ||
      !Array.isArray(parsed.completed) ||
      !parsed.active.every(isValidStoredTask) ||
      !parsed.completed.every(isValidCompletedTask)) {
      throw new Error("Saved priorities contain an unsupported or invalid format.");
    }
    return { active: parsed.active, completed: parsed.completed };
  }

  function isValidStoredTask(task) {
    return Boolean(task) &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      task.title.trim().length > 0 &&
      task.title.length <= 80 &&
      isValidTaskDate(task.date);
  }

  function isValidCompletedTask(task) {
    return isValidStoredTask(task) &&
      typeof task.completedAt === "string" &&
      Number.isFinite(Date.parse(task.completedAt));
  }

  function saveTaskState(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 2,
        active: nextState.active,
        completed: nextState.completed,
      }));
    } catch (error) {
      formError.textContent = "Could not save this priority. Your current list is unchanged; check browser storage and try again.";
      return false;
    }
    taskState = nextState;
    tasks = taskState.active;
    completedTasks = taskState.completed;
    return true;
  }

  function createTaskId() {
    let id;
    do {
      id = String(Date.now()) + "-" + Math.random().toString(36).slice(2);
    } while (tasks.some(function (task) { return task.id === id; }) ||
      completedTasks.some(function (task) { return task.id === id; }));
    return id;
  }

  function isValidTaskDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00");
    return Number.isFinite(date.getTime()) && toIsoDate(date) === value;
  }

  function loadProgress() {
    const emptyProgress = {
      points: 0,
      completedSessions: 0,
      focusMinutes: 0,
      completedBreaks: 0,
      takeawaysSaved: 0,
      sessions: [],
      pendingSessionId: null,
      achievements: [],
    };
    try {
      const saved = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY));
      if (!saved || typeof saved !== "object") return emptyProgress;
      const loadedProgress = {
        points: Number.isFinite(saved.points) && saved.points >= 0 ? saved.points : 0,
        completedSessions: Number.isFinite(saved.completedSessions) ? saved.completedSessions : 0,
        focusMinutes: Number.isFinite(saved.focusMinutes) ? saved.focusMinutes : 0,
        completedBreaks: Number.isFinite(saved.completedBreaks) ? saved.completedBreaks : 0,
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
            }).slice(0, MAX_LEARNING_WINS)
          : [],
        pendingSessionId: typeof saved.pendingSessionId === "string" ? saved.pendingSessionId : null,
        achievements: Array.isArray(saved.achievements)
          ? saved.achievements.filter(function (id) {
              return ACHIEVEMENTS.some(function (achievement) { return achievement.id === id; });
            })
          : [],
      };
      if (!loadedProgress.sessions.some(function (session) {
        return session.id === loadedProgress.pendingSessionId && session.takeaway === null;
      })) {
        loadedProgress.pendingSessionId = null;
      }
      return loadedProgress;
    } catch (error) {
      return emptyProgress;
    }
  }

  function saveProgress() {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  }

  function loadDistractions() {
    try {
      const raw = localStorage.getItem(DISTRACTION_STORAGE_KEY);
      if (raw === null) return [];
      const saved = JSON.parse(raw);
      if (!Array.isArray(saved)) throw new Error("The saved data is not a list.");
      const normalized = [];
      saved.slice(0, MAX_DISTRACTIONS).forEach(function (value) {
        const domain = normalizeDomain(value);
        if (!domain) throw new Error("The saved list contains an invalid domain.");
        if (normalized.indexOf(domain) === -1) normalized.push(domain);
      });
      return normalized;
    } catch (error) {
      distractionStorageError = true;
      distractionError.textContent = "Saved sites could not be read and have not been changed: " + error.message;
      return [];
    }
  }

  function saveDistractions() {
    localStorage.setItem(DISTRACTION_STORAGE_KEY, JSON.stringify(distractions));
  }

  function loadTimer() {
    const fallback = {
      mode: "focus",
      isRunning: false,
      remainingSeconds: DEFAULT_DURATION_MINUTES * 60,
      focusRemainingSeconds: null,
      endsAt: null,
      focusDurationMinutes: DEFAULT_DURATION_MINUTES,
      subject: "",
    };
    try {
      const saved = JSON.parse(localStorage.getItem(TIMER_STORAGE_KEY));
      if (!saved || (saved.mode !== "focus" && saved.mode !== "break")) return fallback;
      const remaining = Number.isFinite(saved.remainingSeconds) ? Math.max(0, saved.remainingSeconds) : fallback.remainingSeconds;
      const timerState = {
        mode: saved.mode,
        isRunning: saved.isRunning === true && Number.isFinite(saved.endsAt),
        remainingSeconds: remaining,
        focusRemainingSeconds: Number.isFinite(saved.focusRemainingSeconds) ? Math.max(0, saved.focusRemainingSeconds) : null,
        endsAt: Number.isFinite(saved.endsAt) ? saved.endsAt : null,
        focusDurationMinutes: Number.isFinite(saved.focusDurationMinutes) ? saved.focusDurationMinutes : null,
        subject: typeof saved.subject === "string" ? saved.subject : "",
      };
      if (timerState.isRunning && timerState.endsAt <= Date.now()) {
        timerState.remainingSeconds = 0;
      }
      return timerState;
    } catch (error) {
      return fallback;
    }
  }

  function saveTimer() {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
  }

  function toIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(value + "T12:00:00"));
  }

  if (timer.focusDurationMinutes) durationInput.value = String(timer.focusDurationMinutes);
  if (timer.subject) subjectInput.value = timer.subject;
  showView("focus");
  renderDistractions();
  renderAllowedDomains();
  renderSiteMode();
  renderBlockingStatus();
  if (hasBackgroundTimer) {
    render();
    if (findPendingSession()) showView("progress");
    refreshBackgroundTimer();
    window.setInterval(refreshBackgroundTimer, 1000);
    window.addEventListener("focus", refreshBackgroundTimer);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) refreshBackgroundTimer();
    });
  } else {
    if (timer.isRunning) {
      if (getRemainingSeconds() === 0) finishTimer();
      else startTicker();
    }
    render();
    if (findPendingSession()) showView("progress");
  }
})();
