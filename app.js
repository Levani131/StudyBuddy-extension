(function () {
  const STORAGE_KEY = "studybuddy.tasks";
  const PROGRESS_STORAGE_KEY = "studybuddy.progress";
  const TIMER_STORAGE_KEY = "studybuddy.timer";
  const DISTRACTION_STORAGE_KEY = "studybuddy.distractions";
  const MAX_TASKS = 3;
  const MAX_DISTRACTIONS = 30;
  const MAX_LEARNING_WINS = 50;
  const DEFAULT_DURATION_MINUTES = 60;
  const MAX_DURATION_MINUTES = 180;
  const BREAK_DURATION_SECONDS = 5 * 60;
  const FOCUS_POINTS = 10;

  const ACHIEVEMENTS = [
    { id: "first-session", name: "First Focus", description: "Complete your first focus session", bonus: 5 },
    { id: "five-sessions", name: "Focus Regular", description: "Complete 5 focus sessions", bonus: 15 },
    { id: "hour-of-focus", name: "Hour of Power", description: "Focus for 60 minutes in total", bonus: 20 },
    { id: "three-breaks", name: "Balance Keeper", description: "Complete 3 five-minute breaks", bonus: 10 },
    { id: "five-takeaways", name: "Curious Mind", description: "Save 5 learning takeaways", bonus: 15 },
  ];

  const form = document.querySelector("#task-form");
  const titleInput = document.querySelector("#task-title");
  const dateInput = document.querySelector("#task-date");
  const formError = document.querySelector("#form-error");
  const taskList = document.querySelector("#task-list");
  const emptyState = document.querySelector("#empty-state");
  const taskCount = document.querySelector("#task-count");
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
  const pointsTotal = document.querySelector("#points-total");
  const achievementCount = document.querySelector("#achievement-count");
  const achievementList = document.querySelector("#achievement-list");
  const reflectionForm = document.querySelector("#reflection-form");
  const reflectionLabel = document.querySelector("#reflection-label");
  const reflectionNote = document.querySelector("#reflection-note");
  const reflectionSkipButton = document.querySelector("#reflection-skip");
  const learningCount = document.querySelector("#learning-count");
  const learningList = document.querySelector("#learning-list");
  const learningEmpty = document.querySelector("#learning-empty");
  const distractionForm = document.querySelector("#distraction-form");
  const distractionDomainInput = document.querySelector("#distraction-domain");
  const distractionError = document.querySelector("#distraction-error");
  const distractionList = document.querySelector("#distraction-list");
  const distractionCount = document.querySelector("#distraction-count");
  const distractionEmpty = document.querySelector("#distraction-empty");
  const presetButtons = document.querySelectorAll(".preset-button");

  let tasks = loadTasks();
  let progress = loadProgress();
  let timer = loadTimer();
  let distractions = loadDistractions();
  let selectedId = null;
  let ticker = null;

  dateInput.value = toIsoDate(new Date());

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    formError.textContent = "";

    const title = titleInput.value.trim();
    const date = dateInput.value;

    if (!title || !date) {
      formError.textContent = "Enter both a task and a due date.";
      return;
    }

    if (tasks.length >= MAX_TASKS) {
      formError.textContent = "Complete or move a priority before adding another.";
      return;
    }

    tasks.push({
      id: String(Date.now()),
      title: title,
      date: date,
    });

    saveTasks();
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
    if (!selectedId) {
      formError.textContent = "Select a task before marking it complete.";
      return;
    }

    tasks = tasks.filter(function (task) {
      return task.id !== selectedId;
    });
    selectedId = null;
    formError.textContent = "";
    saveTasks();
    render();
  });

  tomorrowButton.addEventListener("click", function () {
    if (!selectedId) {
      formError.textContent = "Select a task before moving it.";
      return;
    }

    tasks = tasks.map(function (task) {
      if (task.id !== selectedId) return task;

      const date = new Date(task.date + "T12:00:00");
      date.setDate(date.getDate() + 1);
      return Object.assign({}, task, { date: toIsoDate(date) });
    });

    selectedId = null;
    formError.textContent = "";
    saveTasks();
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

  presetButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      addDistraction(button.dataset.domain);
    });
  });

  distractionList.addEventListener("click", function (event) {
    const button = event.target.closest("button[data-domain]");
    if (!button) return;
    distractions = distractions.filter(function (domain) {
      return domain !== button.dataset.domain;
    });
    saveDistractions();
    distractionError.textContent = "";
    renderDistractions();
  });

  durationInput.addEventListener("change", function () {
    const duration = getDurationMinutes();
    durationInput.value = String(duration);
    if (!timer.isRunning && timer.mode === "focus") {
      timer.remainingSeconds = duration * 60;
      timer.focusDurationMinutes = duration;
      saveTimer();
      renderTimer();
    }
  });

  subjectInput.addEventListener("input", function () {
    if (!timer.isRunning && timer.mode === "focus") {
      timer.subject = subjectInput.value.trim();
      saveTimer();
      renderTimer();
    }
  });

  timerStartButton.addEventListener("click", function () {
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
    emptyState.hidden = tasks.length !== 0;
    tomorrowButton.disabled = !selectedId;
    renderTimer();
    renderProgress();
    renderLearningWins();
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
    timerStartButton.disabled = remaining === 0 && timer.mode === "break";
    subjectInput.disabled = timer.mode === "break" || timer.isRunning;
    durationInput.disabled = timer.mode === "break" || timer.isRunning;
    breakStartButton.disabled = timer.mode === "break";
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
      reflectionLabel.textContent = "What did you figure out in " + pending.subject + "?";
    }

    learningCount.textContent = progress.takeawaysSaved + " saved";
    learningList.replaceChildren();
    progress.sessions.slice(0, 5).forEach(function (session) {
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

    distractions.push(domain);
    saveDistractions();
    distractionDomainInput.value = "";
    renderDistractions();
  }

  function normalizeDomain(value) {
    const input = value.trim();
    if (!input || /\s/.test(input)) return null;

    const hasProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(input);
    if (hasProtocol && !/^https?:\/\//i.test(input)) return null;

    try {
      const url = new URL(hasProtocol ? input : "https://" + input);
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      if (url.username || url.password) return null;

      const domain = url.hostname.toLowerCase().replace(/^www\./, "");
      const validDomain = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
      return validDomain.test(domain) ? domain : null;
    } catch (error) {
      return null;
    }
  }

  function renderDistractions() {
    distractionList.replaceChildren();

    distractions.forEach(function (domain) {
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

    distractionCount.textContent = distractions.length + " / " + MAX_DISTRACTIONS + " sites";
    distractionEmpty.hidden = distractions.length !== 0;
    presetButtons.forEach(function (button) {
      const alreadyAdded = distractions.indexOf(button.dataset.domain) !== -1;
      button.disabled = alreadyAdded;
      button.textContent = alreadyAdded
        ? "Added " + (button.dataset.domain === "steampowered.com" ? "Steam" : "YouTube")
        : "+ " + (button.dataset.domain === "steampowered.com" ? "Steam" : "YouTube");
    });
  }

  function loadTasks() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(parsed) ? parsed.slice(0, MAX_TASKS) : [];
    } catch (error) {
      return [];
    }
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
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
      const saved = JSON.parse(localStorage.getItem(DISTRACTION_STORAGE_KEY));
      if (!Array.isArray(saved)) return [];
      return saved
        .filter(function (domain) { return typeof domain === "string"; })
        .map(normalizeDomain)
        .filter(function (domain, index, list) {
          return domain !== null && list.indexOf(domain) === index;
        })
        .slice(0, MAX_DISTRACTIONS);
    } catch (error) {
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
  renderDistractions();
  if (timer.isRunning) {
    if (getRemainingSeconds() === 0) finishTimer();
    else startTicker();
  }
  render();
})();
