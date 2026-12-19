# PTT --- Personal Task Tracker

## Product Requirements Document

**Status:** Initial requirements draft\
**Application:** `ptt`\
**Target platform:** Windows desktop\
**Primary purpose:** A compact, local-first personal task tracker that
feels like a simple notepad while providing configurable daily sections,
task time tracking, and CSV reporting.

------------------------------------------------------------------------

## 1. Product vision

PTT is a personal task tracker built around a simple daily workspace.

The application must feel like a lightweight notepad, not a complex
project-management tool. Users should be able to open the app, quickly
add or edit tasks inline, move tasks between sections or days, and get
back to work without navigating through multiple screens or filling out
unnecessary forms.

The core principles are:

1.  **Compact and simple:** Keep the interface dense, calm, and easy to
    scan.
2.  **Fast task entry:** Adding a task should require as little
    interaction as possible.
3.  **Configurable workflow:** Sections are user-configurable rather
    than hardcoded.
4.  **Daily organization:** Users work with a horizontally navigable set
    of daily boards.
5.  **Local-first:** User data is stored locally in SQLite.
6.  **Reliable history:** Changes to one day's copy must not silently
    change another day's data.
7.  **Optional time tracking:** A timer is available on today's tasks,
    but it must not dominate the interface.

## 2. Platform and technology

### 2.1 Target platform

-   Windows desktop application.
-   Application name: `ptt`.
-   Built with Electron.
-   UI built using HTML and CSS.
-   TypeScript for application logic.
-   SQLite database stored in the user's home/application-data
    directory.

### 2.2 Suggested implementation choices

These are implementation recommendations, not strict product
requirements:

  -----------------------------------------------------------------------
  Area                                Suggested technology
  ----------------------------------- -----------------------------------
  Desktop runtime                     Electron

  Language                            TypeScript

  Database                            SQLite

  SQLite library                      `better-sqlite3` or an equivalent
                                      maintained library

  Drag and drop                       `dnd-kit` or an equivalent library

  Date utilities                      `date-fns` or equivalent

  Packaging                           `electron-builder`
  -----------------------------------------------------------------------

Use Electron's security best practices: context isolation enabled, Node
integration disabled in the renderer, and a narrowly scoped preload/IPC
API.

### 2.3 Local data

Store the database under the user's application-data directory, for
example:

``` text
%APPDATA%/ptt/
    ptt.db
    backups/
    exports/
```

The exact directory and backup strategy may be finalized during
implementation.

No cloud account or remote service is required for the initial version.

------------------------------------------------------------------------

## 3. Core information architecture

The application is organized as:

``` text
Application
└── Profiles
    ├── Profile settings
    ├── Projects
    ├── Section definitions
    └── Daily boards
        ├── Day
        │   ├── Section
        │   │   ├── Daily task entries
        │   │   └── Time-tracking data
        │   └── ...
        └── ...
```

### 3.1 Profiles

Profiles are the top-level workspaces.

Users must be able to:

-   Create a profile.
-   Rename a profile.
-   Switch between profiles.
-   Delete a profile.

Each profile has its own:

-   Sections and section configuration.
-   Projects.
-   Daily task entries and history.
-   Relevant preferences, where applicable.

Deleting a profile is destructive and should require confirmation. The
app should clearly communicate that the profile's data will be deleted.

### 3.2 Projects

Projects are optional labels/categories that can be assigned to tasks.

Users must be able to:

-   Create projects.
-   Rename projects.
-   Activate or deactivate projects.
-   Select active projects from a task's project dropdown.
-   Leave a task without a project.

Inactive projects should not appear as normal choices for new task
assignments, but existing historical task entries must retain their
project association and display it correctly.

The project dropdown should provide a convenient way to add a project
without leaving the task-entry workflow.

------------------------------------------------------------------------

## 4. Configurable sections

Sections are not hardcoded workflow states. TODO, INPROGRESS, and DAILY
DONE are suggested default sections only.

Each profile has its own section definitions.

### 4.1 Default sections

A newly created profile should initially contain:

1.  TODO
2.  INPROGRESS
3.  DAILY DONE

These are ordinary configurable sections. Users may rename, deactivate,
delete, reorder, or create sections.

### 4.2 Section management

Provide a section settings area with the following operations:

-   Create a new section.
-   Rename a section.
-   Activate or deactivate a section.
-   Delete a section.
-   Configure its daily-start behavior.
-   Reorder sections.

A section has at least these properties:

  -----------------------------------------------------------------------
  Property                            Meaning
  ----------------------------------- -----------------------------------
  Name                                User-defined section name

  Active                              Whether it appears in the daily
                                      workspace

  Start fresh daily                   Controls how its content is
                                      initialized on a new day

  Display order                       Position of the section in the
                                      workspace
  -----------------------------------------------------------------------

Inactive sections should be hidden from the normal daily workspace but
their historical data must be preserved.

Deleting a section must not silently delete its historical task entries
or time records. The implementation must preserve historical information
and avoid orphaned records. The exact historical display behavior for
deleted sections can be finalized during implementation.

### 4.3 Daily-start behavior

Each section has a setting named **Start fresh daily** with two options.

#### Yes --- Start fresh

-   The section starts empty on a new day.
-   No task entries are automatically copied from the previous day.
-   Previous days remain unchanged and accessible.
-   Users may manually copy or move tasks into the new day.

#### No --- Copy previous day

-   The section copies everything from the previous day's corresponding
    section into the new day.
-   This includes task information and displayed/accumulated hours.
-   Every copied daily task entry receives a new, unique ID.
-   The new daily copy is independent of the previous day's entry.
-   Editing the new copy must not modify the previous day's copy.
-   The copied entry's estimated hours are also independent.
-   The copied hours form the starting value for the new day's entry;
    additional work tracked that day adds to that day's value.
-   If there is no previous day's board/section content to copy, the
    section starts empty.

Copying a task into a new day is not the same as sharing a single task
record across days. Each daily copy is independently editable and
trackable.

**Important:** The app must distinguish carried-forward hours from newly
tracked work internally so that reports can avoid accidentally counting
copied hours as new work performed. The daily display may show the
carried-forward total, as requested. CSV reporting should make the
distinction available through clearly named fields or a documented
reporting mode.

------------------------------------------------------------------------

## 5. Daily workspace

### 5.1 Main layout

The primary screen is a daily workspace.

-   Each day is displayed as a vertical column.
-   Each active section appears within each day's column.
-   Days are navigated horizontally using left/right scrolling.
-   The current day should be easy to identify.
-   Today should be the default landing position when the app opens.
-   The user should be able to view previous and future days.
-   Sections should appear in their configured order.
-   The workspace should remain compact and avoid unnecessary visual
    decoration.

The user should not need to open a separate history screen just to
inspect another day. Daily history is part of the main workspace.

### 5.2 Scrolling and navigation

-   Support horizontal navigation between days.
-   Support vertical scrolling where the content exceeds the available
    height.
-   Avoid forcing the user through a page-by-page navigation flow.
-   Keep day headings and section names clear enough to maintain context
    while scrolling.

### 5.3 Daily totals

Each day should display a total-hours summary.

The total should be derived from the daily entries according to a
clearly defined rule. Since carried-forward hours may be present, the UI
and reports should distinguish displayed totals from newly tracked work
where necessary.

### 5.4 Creating entries anywhere

Users must be able to create a task entry:

-   In any active section.
-   On any displayed day, including a previous day.
-   In a section that currently has no tasks.
-   Directly from an always-visible or readily available **Add a
    task...** placeholder.

The add-task placeholder should be ready to use and should not require
opening a separate creation dialog.

------------------------------------------------------------------------

## 6. Tasks and daily task entries

### 6.1 Task-entry model

A task shown on a daily board is a **daily task entry**.

Each daily entry must have its own unique ID, including entries created
by copying or carrying forward another entry.

At minimum, a daily task entry should support:

-   Task title.
-   Optional project.
-   Estimated hours.
-   Accumulated/displayed hours.
-   Section assignment.
-   Day/date assignment.
-   Display order within its section.
-   Optional notes, if enabled in the task configuration.

The implementation may use a separate underlying task/template entity if
useful, but daily entries must remain independently editable.

### 6.2 Task creation

Task creation should be consistent across sections and days.

-   The user can type directly into the **Add a task...** placeholder.
-   Avoid a modal dialog for ordinary task creation.
-   The global/default task-entry behavior should be consistent
    everywhere.
-   Section-specific settings may override the default task-entry
    behavior.
-   Project assignment is optional.
-   A project can be selected from a dropdown.
-   The project dropdown should include an add-project action.
-   Estimated hours should be editable inline.
-   Task title and other editable values should be changed inline
    wherever practical.

### 6.3 Inline editing

Inline editing is the preferred interaction model.

Examples:

-   Click a task title to edit it.
-   Click the displayed hours to edit the value directly.
-   Click the estimated hours to edit them.
-   Click the project label/dropdown to change the project.
-   Use keyboard interactions to complete edits quickly.

Avoid opening dialogs for routine edits.

The UI should provide clear save/cancel behavior for inline edits,
including sensible keyboard support such as Enter and Escape.

### 6.4 Task actions

Tasks should support:

-   Create.
-   Edit.
-   Copy.
-   Move.
-   Reorder within a section.
-   Drag and drop between sections.
-   Drag and drop between days.
-   Delete, with suitable protection against accidental destructive
    actions.

Copy and move should be distinguishable. When a drag-and-drop operation
could mean either, ask the user whether to copy or move.

A copied daily entry must receive a new unique ID and independent
editable values. A move should preserve the identity of the moved daily
entry unless the operation crosses a boundary that explicitly creates a
new daily copy under the defined copy semantics.

### 6.5 Task display

The task row should prioritize:

1.  Task title.
2.  Project, if assigned.
3.  Accumulated/displayed hours.
4.  Estimated hours, where space permits.
5.  Timer control for today's entries only.

Keep the row compact. Secondary actions such as delete, copy, and other
less frequent operations should be available through a small context
menu or hover-revealed controls rather than permanently occupying space.

------------------------------------------------------------------------

## 7. Timer and time tracking

Time tracking is a convenient feature attached to an individual daily
task entry. It must not make the application feel like a dedicated
time-tracking system.

### 7.1 Availability

-   Timer controls are available only on today's task entries.
-   Every task in every active section on today's board can have timer
    controls.
-   Historical and future task entries must not display active timer
    controls.
-   The timer should be accessible directly from the task row.
-   No separate timer page is required.

### 7.2 Single active timer

Only one timer may run across the entire application, including all
profiles.

When a user starts a timer on a task:

1.  If another task's timer is running, pause it automatically.
2.  Start the selected task's timer.
3.  Update the UI immediately.

This prevents overlapping timers and accidental double-counting.

Switching profiles or navigating between days must not accidentally stop
the active timer. The active timer remains associated with its original
task entry.

### 7.3 Timer controls

Provide contextual controls:

  Timer state   Primary control
  ------------- -----------------
  Not running   Start
  Running       Pause
  Paused        Resume

Provide an End/Stop action to finish the current timing session and save
its elapsed time.

Ending a timer does not automatically move the task to another section.
Task movement remains a separate user action.

### 7.4 Time calculation and persistence

-   Store timestamps for timer sessions rather than relying on a counter
    that increments once per second.
-   Calculate elapsed time from timestamps.
-   Persist timer state so that application closure or a restart does
    not lose the active/paused session.
-   On application startup, recover the timer state safely.
-   Starting another task pauses the previous task's timer and records
    the elapsed interval.
-   Timer operations must not create overlapping active sessions.

### 7.5 Manual time editing

Users must be able to edit accumulated hours inline, whether or not the
timer was used.

Manual editing must be supported for historical entries as well as
today's entries.

The application should preserve enough underlying time-tracking
information to distinguish timer-recorded work, manual adjustments, and
carried-forward values where practical.

### 7.6 Time format

Provide a setting for displaying hours as either:

-   Hours and minutes, e.g. `2:30`.
-   Decimal hours, e.g. `2.50`.

The stored duration should use a consistent numeric representation,
preferably integer seconds or another precise duration unit. Formatting
should happen at the UI/reporting layer.

------------------------------------------------------------------------

## 8. Drag and drop

Drag and drop is a core interaction, not an advanced feature.

Support:

-   Reordering tasks within the same section and day.
-   Moving tasks between sections on the same day.
-   Copying tasks between sections on the same day.
-   Moving tasks between different days.
-   Copying tasks between different days.

When the operation is ambiguous, show a compact **Move / Copy** choice
after the drop.

The user should receive clear visual feedback about the destination
section/day.

Drag-and-drop must preserve task data and time history according to the
selected operation. A copy must create a new daily entry ID and
independent values. A move must not silently duplicate or lose time.

------------------------------------------------------------------------

## 9. Reports and CSV export

Users must be able to export task/time data to CSV.

### 9.1 Report selection

Support:

-   A selected month.
-   A custom date range.
-   Project-based reporting.
-   Data across all sections.
-   Data from selected sections, where practical.

The CSV should include section information so that users can filter and
group the data in Excel.

### 9.2 Suggested CSV fields

At minimum, consider:

-   Profile.
-   Date.
-   Section.
-   Project.
-   Task title.
-   Estimated hours.
-   Displayed/accumulated hours.
-   Newly tracked hours.
-   Carried-forward hours.

Where timer sessions are available, also consider:

-   Session start timestamp.
-   Session end timestamp.
-   Session duration.
-   Whether the time was timer-recorded or manually entered/adjusted.

Use consistent date and numeric formats suitable for spreadsheet
applications. Include a header row.

The report must not accidentally count carried-forward values as newly
performed work. Clearly label the relevant columns.

------------------------------------------------------------------------

## 10. Settings

Settings should be straightforward and should not interrupt normal task
entry.

### 10.1 Profile-level settings

-   Profile management.
-   Section management.
-   Project management.
-   Time display format.

### 10.2 Section settings

-   Name.
-   Active/inactive.
-   Start fresh daily: Yes/No.
-   Task-entry overrides, where supported.
-   Display order.

### 10.3 Project settings

-   Project name.
-   Active/inactive.

### 10.4 Task-entry configuration

Provide global/default task-entry behavior.

Sections may override supported task-entry settings. Avoid requiring
users to configure every section independently.

The initial task-entry experience should remain minimal. Advanced fields
and options should not clutter the normal task row.

------------------------------------------------------------------------

## 11. Persistence, responsiveness, and data integrity

### 11.1 Instant-save experience

The UI should feel immediate.

Recommended behavior:

1.  Update the visible UI optimistically after a user action.
2.  Queue the corresponding database write.
3.  Serialize writes where needed to preserve ordering and consistency.
4.  Use SQLite transactions for related changes.
5.  Reconcile the UI and show a clear error if persistence fails.

A write queue or lightweight in-memory state layer may be used. Avoid
introducing unnecessary infrastructure or a separate database server.

### 11.2 SQLite

Recommended SQLite configuration:

-   Enable WAL mode where appropriate.
-   Use transactions for multi-record operations.
-   Add indexes for common lookups, such as profile, date, section,
    project, and task-entry IDs.
-   Enforce foreign-key relationships.
-   Use stable unique IDs for profiles, sections, projects, daily
    entries, and time sessions.

### 11.3 Data integrity requirements

-   A daily copy must not share mutable time or estimate fields with its
    source entry.
-   Editing one day's copy must not change another day's copy.
-   Historical days must remain stable when future days are created.
-   Section rename/deactivation/deletion must not corrupt historical
    records.
-   A timer must never have more than one active task across the
    application.
-   Moving or copying entries must be transactional where multiple
    records are affected.
-   Application restart must not lose persisted task changes or timer
    state.

------------------------------------------------------------------------

## 12. UX and interaction requirements

These principles apply throughout the application.

### 12.1 Notepad-like simplicity

-   Compact layout.
-   Minimal navigation.
-   Fast inline task entry.
-   Inline editing wherever practical.
-   Avoid unnecessary dialogs.
-   Avoid oversized cards and excessive whitespace.
-   Avoid making the user configure advanced options before using the
    app.

### 12.2 Keyboard usability

Support sensible keyboard interactions for:

-   Creating a task.
-   Confirming an inline edit.
-   Cancelling an inline edit.
-   Moving between editable fields.
-   Navigating the daily workspace where practical.

Keyboard shortcuts should be discoverable and must not conflict with
normal text editing.

### 12.3 Visual behavior

-   Make the current day easy to identify.
-   Keep section headings clear.
-   Keep task rows compact and readable.
-   Reveal infrequent actions only when needed.
-   Provide clear drag-and-drop feedback.
-   Use consistent interactions in every section and day.

### 12.4 Avoid unnecessary complexity

Do not introduce:

-   Mandatory project assignment.
-   Mandatory task priority.
-   Separate task-creation pages.
-   A dedicated timer dashboard.
-   Complex workflows for ordinary task movement.
-   Confirmation dialogs for routine, reversible actions.

------------------------------------------------------------------------

## 13. Initial scope and implementation priorities

### Priority 1 --- Core application

-   Electron Windows application.
-   SQLite persistence.
-   Profile creation, rename, switching, and deletion.
-   Default sections and configurable section management.
-   Project creation and active/inactive behavior.
-   Daily workspace with horizontal day navigation.
-   Daily fresh/copy-previous-day behavior.
-   Inline task creation and editing.
-   Copy/move between days and sections.
-   Instant-save behavior.

### Priority 2 --- Time tracking

-   Single active timer across the application.
-   Timer controls on today's tasks only.
-   Automatic pause of the previous timer when another starts.
-   Pause, resume, and end.
-   Inline manual time editing.
-   Timer recovery after application restart.
-   Hours/minutes and decimal display formats.

### Priority 3 --- Reporting and refinement

-   Monthly CSV export.
-   Custom date-range CSV export.
-   Project and section filtering.
-   Clear separation of carried-forward hours and newly tracked hours.
-   UX refinement and keyboard interactions.

------------------------------------------------------------------------

## 14. Acceptance criteria

The initial implementation should be considered functionally complete
when the following are true:

1.  A user can create and switch between independent profiles.
2.  A profile starts with TODO, INPROGRESS, and DAILY DONE, but these
    are not hardcoded special states.
3.  A user can create, rename, activate/deactivate, reorder, and delete
    sections.
4.  Each section can be configured to start fresh or copy the previous
    day's content.
5.  A section configured to copy carries forward task details and
    displayed hours.
6.  Each carried-forward daily task entry has a new unique ID and
    independent estimates/time values.
7.  A user can add a task directly in any section on any day.
8.  A task can exist without a project.
9.  A user can add a project from the task's project dropdown.
10. Task title, project, estimated hours, and accumulated hours can be
    edited inline where applicable.
11. Tasks can be reordered, copied, and moved within and between
    days/sections.
12. A copy does not share mutable daily-entry data with its source.
13. Timer controls appear on today's tasks and not on historical/future
    tasks.
14. Starting a timer automatically pauses any other running timer,
    including one in another profile.
15. Timer state survives application restart.
16. Manual time editing works independently of the timer.
17. Users can export monthly and custom-range CSV reports.
18. Reports include section and project information and do not confuse
    carried-forward hours with newly tracked work.
19. Normal task entry and editing do not require navigating through
    complex forms or dialogs.
20. Task changes are persisted reliably in the local SQLite database.

------------------------------------------------------------------------

## 15. Decisions intentionally left open

The following details can be finalized during UI/technical design
without blocking the core product definition:

-   Exact visual theme, typography, and spacing.
-   Exact number of days initially visible in the workspace.
-   Whether future days are created on demand or shown automatically.
-   Exact keyboard shortcut assignments.
-   Whether deleted sections are shown in historical boards under their
    old names or a deleted-section label.
-   Exact behavior when a user changes a section's daily-start setting
    after days already exist.
-   Whether task notes and additional optional fields are included in
    the first release.
-   Backup frequency and restore UX.
-   Whether reports export one row per daily task or one row per
    individual time session by default.
-   Exact conflict/recovery UI for database write failures.

These decisions should be made consistently with the product's central
principle: **keep PTT compact, predictable, and easy to use.**

------------------------------------------------------------------------

## 16. Guiding product rule

When deciding whether to add a feature or interaction, ask:

> Does this make everyday task tracking faster or more useful without
> making the interface more complicated?

If not, keep it out of the primary workflow.

PTT should remain a simple notepad first, with configurable sections,
daily history, and time tracking available when needed.
