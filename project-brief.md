# Project: StudyBuddy Quick Plan

User and problem: High-school students have scattered assignments and often miss a simple next step. A StudyBuddy extension should give a student one clear, prioritized task in VS Code or a study workspace without requiring a full planning setup.

What already works / what is unknown: No project or extension code is present yet. We know a browser-based or VS Code extension could collect and display a short task list, but we do not know whether students would use it during study time or prefer a phone calendar.

Assumption and how to check it: Assumption: students will complete a task faster when it is limited to three visible priorities. Check this with five willing students using a 10-minute paper or clickable prototype, recording whether they choose and finish one priority within the allotted time.

MVP journey: Open StudyBuddy → enter three assignment priorities with dates → choose one priority → mark it complete or move it to tomorrow.

Success check: In a 15-minute test, at least 4 of 5 participants can add priorities, select one, and mark it complete without assistance.

Constraints and out of scope: MVP remains local-only, supports only English text, uses no account or network service, and is limited to a few tasks. Deferring: calendar syncing, reminders, collaboration, analytics, and rich project features.

Prioritized tasks and rough estimates:
1. Create the smallest task-entry and task-list UI with local persistence. (45-60 min)
2. Add priority selection and one-click completion. (30-45 min)
3. Add input validation and an empty-state message. (20-30 min)
4. Write and run two focused interaction tests. (30-45 min)

Acceptance criteria for priority completion:
- Given a selected priority, when the student activates “Mark complete,” then the item shows as complete and disappears from the active list.
- Given no task is selected and the student activates “Mark complete,” then the MVP shows a clear prompt to select a task and leaves the list unchanged.

Risk and response: Privacy or scope creep could delay the MVP if the prototype adds accounts or cloud storage. Keep all data in a local test store, document the MVP boundary, and stop before adding any feature not needed for the journey.

AI suggestion accepted or changed, and why: I changed an initially broad suggestion for calendar integration into a deferred feature. It could help later, but it would obscure the riskiest assumption and add setup work beyond the one-page MVP.

Next question for my mentor: Is a five-person, 10-minute paper or clickable test sufficient to challenge the priority assumption, or would you suggest a different first test?
