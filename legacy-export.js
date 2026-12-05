(function () {
  const KEYS = {
    tasks: "studybuddy.tasks",
    timer: "studybuddy.timer",
    progress: "studybuddy.progress",
    distractions: "studybuddy.distractions",
  };
  const status = document.querySelector("#status");

  document.querySelector("#export").addEventListener("click", function () {
    try {
      const data = {};
      Object.keys(KEYS).forEach(function (name) {
        data[name] = localStorage.getItem(KEYS[name]);
      });
      const backup = {
        format: "studybuddy-backup-v1",
        exportedAt: new Date().toISOString(),
        data: data,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "studybuddy-backup.json";
      link.click();
      window.setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
      status.textContent = "Backup downloaded. Import it from the StudyBuddy extension popup.";
    } catch (error) {
      status.textContent = "Could not read the previous StudyBuddy data: " + error.message;
    }
  });
})();
