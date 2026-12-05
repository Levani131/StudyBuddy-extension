(function (root) {
  root.StudyBuddyTimerConfig = {
    defaultDurationMinutes: 60,
    maxDurationMinutes: 180,
    breakDurationSeconds: 5 * 60,
    focusPoints: 10,
    maxLearningWins: 50,
    achievements: [
      { id: "first-session", name: "First Focus", description: "Complete your first focus session", bonus: 5 },
      { id: "five-sessions", name: "Focus Regular", description: "Complete 5 focus sessions", bonus: 15 },
      { id: "hour-of-focus", name: "Hour of Power", description: "Focus for 60 minutes in total", bonus: 20 },
      { id: "three-breaks", name: "Balance Keeper", description: "Complete 3 five-minute breaks", bonus: 10 },
      { id: "five-takeaways", name: "Curious Mind", description: "Save 5 learning takeaways", bonus: 15 },
    ],
  };
})(globalThis);
