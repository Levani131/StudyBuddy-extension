(function () {
  const STORAGE_KEY = "studybuddy.tasks";
  const MAX_TASKS = 3;

  const form = document.querySelector("#task-form");
  const titleInput = document.querySelector("#task-title");
  const dateInput = document.querySelector("#task-date");
  const formError = document.querySelector("#form-error");
  const taskList = document.querySelector("#task-list");
  const emptyState = document.querySelector("#empty-state");
  const taskCount = document.querySelector("#task-count");
  const completeButton = document.querySelector("#complete-button");
  const tomorrowButton = document.querySelector("#tomorrow-button");

  let tasks = loadTasks();
  let selectedId = null;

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

  render();
})();
