# Project: StudyBuddy Quick Plan

User and problem: High-school students have scattered assignments and often miss a simple next step. A StudyBuddy extension should give a student one clear, prioritized task in VS Code or a study workspace without requiring a full planning setup.

What already works / what is unknown: The StudyBuddy extension supports a three-priority task list, an adjustable focus timer with a five-minute break, local points and achievements, a customizable distraction list with focus-only domain blocking, and a learning journal that attaches student takeaways to completed focus sessions. Blocking behavior has automated mocked-API checks but has not yet been verified in an installed Chrome extension. We do not know whether students would use it during study time or prefer a phone calendar.

Assumption and how to check it: Assumption: students will complete a task faster when it is limited to three visible priorities. Check this with five willing students using a 10-minute paper or clickable prototype, recording whether they choose and finish one priority within the allotted time.

MVP journey: Open StudyBuddy → enter up to three assignment priorities → set a subject and focus duration → add distracting sites to a personal reminder list → complete a focus session → capture a learning takeaway → earn points and achievements.

Success check: In a 15-minute test, at least 4 of 5 participants can set a study subject and timer, complete a focus session, save a learning takeaway, take a five-minute break, and manage a priority without assistance. Verify that completed focus sessions and breaks award points and achievements once, and that progress remains after reopening StudyBuddy.

Constraints and out of scope: MVP remains local-only, supports only English text, uses no account or network service, and is limited to a few tasks and the 50 most recent focus-session records. Timer progress, rewards, learning takeaways, and the selected blocking domains are stored locally. The Chrome extension blocks selected domains and subdomains only while focus is running; it does not block sites in other browsers, apps, or through unlisted domains. Deferring: calendar syncing, collaboration, analytics, and rich project features.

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
