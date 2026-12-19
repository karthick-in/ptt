# PTT --- Personal Task Tracker

## Product Requirements Document

**Status:** Revised requirements (post-review)\
**Application:** `ptt`\
**Target platform:** Windows desktop\
**Primary purpose:** A compact, local-first personal task tracker that
feels like a simple notepad while providing configurable daily sections,
an optional per-task stopwatch timer, and simple CSV reporting.

------------------------------------------------------------------------

## 1. Product vision

PTT is a personal task tracker built around a simple daily workspace.

The application must feel like a lightweight notepad, not a complex
project-management tool. Users should be able to open the app, quickly
add or edit tasks inline, drag to move or copy tasks between sections or
days, and get back to work without navigating through multiple screens
or filling out unnecessary forms.

The core principles are:

1.  **Compact and simple:** Keep the interface dense, calm, and easy to
    scan.
2.  **Fast task entry:** Adding a task should require as little
    interaction as possible.
3.  **Configurable workflow:** Sections are user-configurable rather
    than hardcoded.
4.  **Daily organization:** Users work with a horizontally navigable set
    of daily boards (`Yesterday | Today | Tomorrow`).
5.  **Self-contained daily entries:** Every task entry on a day is an
    independent record with its own hours. No hidden tracking or
    cross-day linking.
6.  **Local-first:** User data is stored locally in SQLite.
7.  **Optional, decoupled timer:** A lightweight stopwatch is available
    on today's tasks to measure work, with a manual **Append** action to
    add elapsed time to a task's actual hours.

------------------------------------------------------------------------

## 2. Platform and technology

### 2.1 Target platform

-   Windows desktop application.
-   Application name: `ptt`.
-   Built with Electron.
-   UI built using HTML and CSS.
-   TypeScript for application logic.
-   SQLite database stored in the user's application-data directory.
-   Installer/distribution **must not require administrator privileges**
    (no UAC prompt). Either a per-user NSIS installer (`perMachine: false`,
    `allowElevation: false`) or a portable `.exe` is acceptable.
-   Keep the app snappy and dependencies lightweight (~80--100 MB
    Electron package size is acceptable).

### 2.2 Suggested implementation choices

These are implementation recommendations, not strict product
requirements:

  -----------------------------------------------------------------------
  Area                                Suggested technology
  ----------------------------------- -----------------------------------
  Desktop runtime                     Electron

  Language                            TypeScript

  UI layer                            Lightweight React + Vite (or
                                      vanilla TypeScript/HTML/CSS)

  Database                            SQLite

  SQLite library                      `better-sqlite3` or an equivalent
                                      maintained library

  Drag and drop                       `dnd-kit` or native HTML5 drag and
                                      drop

  Date utilities                      `date-fns` or equivalent

  Packaging                           `electron-builder` (per-user, no
                                      elevation)
  -----------------------------------------------------------------------

Use Electron's security best practices: context isolation enabled, Node
integration disabled in the renderer, and a narrowly scoped preload/IPC
API.

### 2.3 Local data and backups

Store the database under the user's application-data directory, for
example:

``` text
%APPDATA%/ptt/
    ptt.db
    backups/
    exports/
```

-   Automatically copy `ptt.db` once per day on app startup into
    `%APPDATA%/ptt/backups/`, keeping the last **14** daily backups.
-   Provide an **Open backups folder** button in Settings.
-   No cloud account or remote service is required.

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
        │   ├── Section (with section total hours)
        │   │   ├── Daily task entries (independent records)
        │   │   └── Optional stopwatch state (today only)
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
-   Relevant preferences (where applicable).

Rules:

-   Deleting a profile is destructive and requires confirmation that
    clearly states the profile's data will be deleted.
-   Deleting the **last remaining profile is allowed**. Do **not**
    auto-create a replacement profile; instead show an empty state
    prompting the user to create a new profile to continue using the
    app.
-   Remember the last active profile on restart (if one exists).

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

The project dropdown should provide a convenient inline way to add a new
project without leaving the task-entry workflow.

------------------------------------------------------------------------

## 4. Configurable sections

Sections are not hardcoded workflow states. `TODO` and `DAILY DONE` are
default sections only.

Each profile has its own section definitions.

### 4.1 Default sections

A newly created profile initially contains **two** sections:

1.  **TODO** --- Start fresh daily: **No** (deep-copy previous day)
2.  **DAILY DONE** --- Start fresh daily: **Yes** (start empty)

These are ordinary configurable sections. Users may rename, deactivate,
delete, reorder, or create additional sections.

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

  Active                              Whether it appears in active daily
                                      workspaces

  Start fresh daily                   Controls how its content is
                                      initialized when a new day becomes
                                      Today

  Display order                       Position of the section in the
                                      workspace
  -----------------------------------------------------------------------

Historical behavior for inactive/deleted sections:

-   Inactive and deleted sections are hidden from active/new days.
-   In historical days where they already have task entries, they remain
    visible as **muted / read-only** sections under their original name.
-   Users **cannot** edit, add, or copy tasks out of muted/read-only
    sections.
-   Deleting a section shows a simple confirmation: *"Remove this section
    from active days? Existing history will remain read-only."*
-   Historical data and records are preserved without orphans.

### 4.3 Daily-start behavior

Each section has a setting named **Start fresh daily** with two options.

Changing this setting only applies **going forward** to newly
initialized days; it never retroactively modifies already-existing days.

#### Yes --- Start fresh

-   The section starts empty when a new day becomes Today.
-   No task entries are automatically copied from previous days.
-   Previous days remain unchanged and accessible.
-   Users may manually copy or move tasks into the day.

#### No --- Deep-copy previous day

-   When a day **actually becomes Today** (first time the app runs on or
    after that date), the section **deep-copies** all entries from the
    **most recent previous day that has entries** in that section (so
    weekends or skipped days do not result in an empty list).
-   Every copied entry is a **brand-new, independent daily task entry**
    with a new unique ID.
-   All task fields are copied as-is: title, project, estimated hours,
    actual hours, and notes (if enabled).
-   The deep copy simply **appends** the copied entries to Today's
    section; it does not overwrite or care about tasks that may already
    have been manually added to that day.
-   Editing, moving, or deleting the new copy never affects the source
    day's entry, and vice versa.
-   If there is no prior day with entries in that section, nothing is
    copied.

**Important model rule:** There is **no** concept of "carried-forward"
hours and **no** silent internal tracking of copied vs. newly worked
hours. Every task entry on a day is simply its own standalone entry with
its own hours.

**Important Tomorrow rule:** Viewing **Tomorrow** never triggers
auto-copy. Tomorrow starts empty unless the user manually adds, copies,
or moves tasks into it. When Tomorrow later becomes Today, auto-copy
appends the deep-copied entries alongside anything already placed there.

------------------------------------------------------------------------

## 5. Daily workspace

### 5.1 Main layout

The primary screen is a compact daily workspace with a single top bar:

`[Profile ▾]` · `[Active timer pill (always visible when running/paused)]`
· `[Today]` · `[Export CSV]` · `[Settings ⚙]`

Workspace columns:

-   Default view shows **3 day columns**: **Yesterday | Today |
    Tomorrow**.
-   Each active section appears within each day's column in configured
    display order.
-   Today is clearly highlighted and is the default landing view.
-   **Past days:** Scroll left to load earlier days on demand.
-   **Future days:** Capped at **1 future day (Tomorrow)**---no infinite
    future calendar.
-   Deleted/deactivated sections appear in historical columns where they
    have data, rendered muted and read-only.
-   Users do not need a separate history screen to inspect past days.

### 5.2 Scrolling and navigation

-   Horizontal navigation between days (scroll left for history, right
    up to Tomorrow).
-   Vertical scrolling where content exceeds available height.
-   Quick **Today** button in the top bar to snap back to the default
    view.
-   Keep day headings and section names clear while scrolling.

### 5.3 Totals

-   **Section-level totals only:** Each section header displays the sum
    of actual hours for all tasks in that section on that day.
-   **No day-level grand total** is shown on the day column header.

### 5.4 Creating entries anywhere

Users must be able to create a task entry:

-   In any active section.
-   On any displayed day (past days, Today, or Tomorrow).
-   In a section that currently has no tasks.
-   Directly from an always-visible **Add a task...** inline
    placeholder, without opening a dialog.

------------------------------------------------------------------------

## 6. Tasks and daily task entries

### 6.1 Task-entry model

Every task shown on a daily board is an independent **daily task entry**
with its own unique ID.

Keep v1 minimal. Each entry supports:

-   Task title.
-   Optional project.
-   Estimated hours.
-   Actual hours (final value for the day's task).
-   Optional notes (if enabled in Settings; off by default).
-   Section assignment.
-   Day/date assignment.
-   Display order within its section.

**No checkboxes** on tasks. Status/completion is represented by which
section a task is placed in (e.g. moving a task to `DAILY DONE`).

### 6.2 Task creation

-   Type directly into the **Add a task...** placeholder; pressing
    `Enter` creates the task immediately.
-   Avoid modal dialogs for ordinary task creation.
-   Project assignment is optional, selectable from a dropdown with an
    inline add-project option.
-   Estimated hours and actual hours can be entered/edited inline.

### 6.3 Inline editing

Inline editing is the preferred interaction model:

-   Click a task title to edit it.
-   Click actual hours to edit the final hours value directly.
-   Click estimated hours to edit them.
-   Click the project label/dropdown to change the project.
-   Use `Enter` to confirm and `Escape` to cancel inline edits.

Manual time input parsing should flexibly accept formats such as
`2:30`, `2.5`, `90m`, or `1h 30m`, and display them according to the
user's chosen time format setting.

Manual editing of actual hours **completely overrides** the task's
stored hours. Whatever value the user enters is the final hours for that
task on that day. It is completely independent of the stopwatch timer.

### 6.4 Task actions

Editable tasks support:

-   Create.
-   Edit inline.
-   Deep copy (creates a brand-new task with new ID and copied title,
    project, estimate, actual hours, and notes; source is untouched).
-   Move (relocates the task and its hours to the target section/day;
    source forgets about it).
-   Reorder within a section.
-   Drag and drop using two always-visible handles (Move & Copy).
-   Right-click / context menu with Move, Copy, and Delete options.
-   Delete, with lightweight protection against accidental deletion.

### 6.5 Task display

Keep each task row compact and notepad-clean. Prioritize:

1.  **Move** drag handle and **Copy** drag handle (always visible).
2.  Task title.
3.  Project badge/dropdown (if assigned or on interaction).
4.  Actual hours (inline editable).
5.  Estimated hours (where space permits, inline editable).
6.  Optional stopwatch timer controls and read-only elapsed readout
    (strictly on **Today's** entries only, positioned to the right of
    the task).

Muted/read-only tasks in deleted/deactivated historical sections do not
show edit, drag, or copy controls.

------------------------------------------------------------------------

## 7. Optional stopwatch timer (Today only)

The timer is a lightweight, **optional stopwatch** to help users see how
long they have spent on a task. It does **not** track session logs and
does **not** automatically overwrite or modify a task's actual hours.

### 7.1 Availability

-   Timer controls appear **strictly on Today's** active task entries,
    to the right of each task row.
-   Past and future day entries never display timer controls.
-   No separate timer dashboard/page is required.

### 7.2 Decoupled from actual hours

-   The timer shows its own **separate read-only elapsed readout**
    (e.g. `00:24:15`).
-   The timer never modifies actual hours on its own and ignores any
    manual edits to the task's actual hours.
-   Provide an explicit **Append** button that adds the timer's elapsed
    time onto the task's actual hours.
-   **No session history / session log** is stored in the database or
    exported to CSV.

### 7.3 Single active timer

Only **one** timer may run across the entire application (including all
profiles).

When a user starts a timer on a task:

1.  If another task's timer is running, pause it automatically.
2.  Start the selected task's timer.
3.  Update the UI immediately.

Switching profiles or scrolling away from Today must not stop the active
timer.

### 7.4 Controls and persistence

-   Contextual controls: **Start**, **Pause**, **Resume**,
    **Stop/Reset** (discards without appending), and **Append** (adds
    the elapsed time to the task's actual hours and resets the timer to
    `0:00`).
-   Store timestamps (`started_at`) and accumulated elapsed milliseconds
    rather than relying on a tick counter.
-   **Keep running while the app is closed:** Because elapsed time is
    computed from timestamps, closing and reopening the app includes the
    time spent closed.
-   Recover timer state safely on startup.
-   **Midnight rollover:** When midnight passes, the timer **stops on
    the previous day**. If that task's section has deep-copy enabled,
    the timer resumes on **Today's** deep-copied entry. If the section
    starts fresh, the timer simply stays stopped on the previous day.
-   **Moving a timed task off Today:** Moving a task from Today to a
    past or future day is allowed, and automatically **stops** its timer
    since timers are strictly for Today.

### 7.5 Time display format

Provide a setting for displaying hours as either:

-   Hours and minutes, e.g. `2:30`.
-   Decimal hours, e.g. `2.50`.

Store durations internally as integer seconds. Format at the UI and
reporting layers.

------------------------------------------------------------------------

## 8. Drag and drop

Drag and drop is a core interaction.

-   Every editable task row shows **two always-visible drag handles**:
    -   **Move handle:** Reorders within a section, or moves the task to
        another section or day (source loses the task and its hours;
        target is its new home).
    -   **Copy handle:** Deep-copies the task (title, project, estimate,
        actual hours, notes) with a new unique ID to the target section
        or day (source is completely untouched).
-   Because the handle itself specifies the intent, **no Move / Copy
    popover is needed** after dropping.
-   Show clear visual drop-zone feedback (highlighting target section/day
    and indicating `Move` vs. `Copy`).
-   Also provide a right-click context menu for Copy, Move, and Delete
    when dragging long distances is inconvenient.

------------------------------------------------------------------------

## 9. Reports and CSV export

Users can export daily task data to CSV via the **Export CSV** action in
the top bar.

### 9.1 Report filters and options

-   Selected month.
-   Custom date range.
-   Project filter (all or selected projects).
-   Section filter (all or selected sections).
-   Checkbox: **Always export decimal hours for Excel** (unchecked by
    default, so hours follow the current UI display setting: `2:30` or
    `2.50`).
-   Native Windows **Save As** dialog for destination.

### 9.2 CSV contents

-   Export **one row per daily task entry**, with hours **exported as
    is**.
-   **No session logs** and **no carried-forward vs. newly-tracked
    calculations or splitting.**
-   Include a header row.

Columns:

-   Profile
-   Date
-   Section
-   Project
-   Task title
-   Estimated hours
-   Actual hours
-   Notes (if enabled)

------------------------------------------------------------------------

## 10. Settings

Settings should be accessible via a clean drawer/modal from the top bar
and must not interrupt normal task entry.

### 10.1 Profile & app settings

-   Profile management (create, rename, switch, delete).
-   Section management.
-   Project management.
-   Time display format (`H:MM` or decimal `0.00`).
-   Theme: **Light mode (default)**, Dark mode (and optionally Follow
    system).
-   Optional Notes field toggle (off by default).
-   Backups: **Open backups folder** button.

### 10.2 Section settings

-   Name.
-   Active / inactive.
-   Start fresh daily: Yes / No.
-   Display order.

### 10.3 Project settings

-   Project name.
-   Active / inactive.

------------------------------------------------------------------------

## 11. Persistence, responsiveness, and data integrity

### 11.1 Instant-save experience

1.  Update the visible UI optimistically after a user action.
2.  Queue and serialize the corresponding SQLite write.
3.  Use SQLite transactions for multi-record operations (moves, copies,
    reordering, auto-copy initialization).
4.  Reconcile the UI and show a clear error if persistence fails.

### 11.2 SQLite

-   Enable WAL mode.
-   Use transactions for multi-record operations.
-   Index common lookups (profile, date, section, project).
-   Enforce foreign-key relationships.
-   Use stable unique IDs for profiles, sections, projects, and daily
    task entries.

### 11.3 Data integrity requirements

-   Every daily task entry is independent; editing one entry never
    changes another entry on any day.
-   Historical days remain stable when future days are initialized.
-   Section rename/deactivation/deletion preserves historical records
    and shows deleted/inactive sections read-only in past days.
-   Never allow more than one active timer across the entire app.
-   Application closure and restart preserve all persisted tasks and
    timer state (including elapsed time while closed).

------------------------------------------------------------------------

## 12. UX and interaction guidelines

-   Compact, calm, notepad-like layout with minimal whitespace and no
    oversized cards.
-   Inline task creation and inline editing everywhere; avoid dialogs
    for routine actions.
-   No checkboxes, no mandatory project, no mandatory priority, no day
    grand totals, no session-log screens.
-   Sensible keyboard support (`Enter` to save/create, `Escape` to
    cancel, `Tab` between fields).
-   Clear visual distinction for Today and for muted/read-only history
    sections.
-   Light theme by default; dark theme toggle in Settings.

------------------------------------------------------------------------

## 13. Implementation priorities

### Priority 1 --- Core application

-   Electron Windows app + SQLite (`better-sqlite3`) + daily backups.
-   Profile CRUD (including empty state when last profile is deleted).
-   Default sections (`TODO` copy, `DAILY DONE` fresh) + section
    management + read-only historical display.
-   Project CRUD + inline add inside project dropdown.
-   3-column daily workspace (`Yesterday | Today | Tomorrow`), left
    scroll for history, Today auto-copy from most recent day with
    entries (appending to Today).
-   Section-level totals only.
-   Inline task creation, inline editing, flexible time input parsing,
    optional Notes toggle.
-   Two always-visible drag handles (Move & Copy) + right-click menu.
-   Light/dark theme + `H:MM` / decimal format setting.

### Priority 2 --- Optional stopwatch timer

-   Per-task stopwatch strictly on Today's tasks (right side of row).
-   Single active timer across the entire app.
-   Separate read-only elapsed readout + explicit **Append** button.
-   Start / Pause / Resume / Stop, persisted via timestamps (continues
    running when app is closed).
-   Stop timer when moving a task off Today.
-   Active timer indicator when scrolled away or on another profile.

### Priority 3 --- CSV export & packaging

-   CSV export dialog (month, custom range, project/section filters,
    "Always export decimals for Excel" checkbox, native Save As).
-   Per-user Windows packaging with no admin/UAC prompt.
-   Keyboard and visual polish.

------------------------------------------------------------------------

## 14. Acceptance criteria

1.  A user can create, rename, switch, and delete profiles, including
    deleting the last profile (showing a create-profile empty state).
2.  A new profile defaults to `TODO` (copy) and `DAILY DONE` (fresh).
3.  A user can create, rename, activate/deactivate, reorder, and delete
    sections.
4.  Auto-copy triggers only when a day becomes Today, copies from the
    most recent day with entries in that section, and appends new
    independent entries without overwriting existing tasks.
5.  Tomorrow starts empty unless the user manually places tasks there.
6.  Deleted/deactivated sections appear muted and read-only in past days
    with data; muted tasks cannot be edited or copied.
7.  Every day shows section-level total hours only (no day-level total).
8.  Users can add tasks inline in any active section on any displayed
    day.
9.  Tasks have no checkboxes; project is optional with inline project
    creation inside the dropdown.
10. Title, project, estimated hours, and actual hours are inline
    editable; manual time edit accepts flexible formats (`2:30`, `2.5`,
    `90m`, `1h 30m`) and completely overrides stored hours.
11. Every editable task shows two always-visible drag handles (Move and
    Copy) with no Move/Copy popover on drop, plus a right-click menu.
12. Deep copy creates an independent entry with a new ID and leaves the
    source untouched; move relocates the entry and its hours.
13. Optional stopwatch controls appear strictly on Today's tasks, with a
    separate read-only readout, an explicit **Append** button (adds
    elapsed time to actual hours and resets timer to `0:00`), and an
    active timer pill in the top bar whenever a timer is running/paused.
14. Only one timer runs across the entire app; timer ignores manual
    edits to actual hours and keeps counting while the app is closed.
15. On midnight rollover, the timer stops on Yesterday and resumes on
    Today's copied task if its section has deep-copy enabled. Moving a
    task with a running timer off Today stops its timer.
16. No session logs or carried-forward tracking exist anywhere in the
    app or CSV.
17. CSV export writes one row per daily task entry with hours as-is,
    supports filters, follows the UI format by default, and includes an
    "Always export decimals for Excel" checkbox.
18. Light mode is default with a dark mode setting.
19. Daily automatic SQLite backups keep the last 14 copies.
20. Windows packaging installs/runs without admin privileges (no UAC
    prompt).

------------------------------------------------------------------------

## 15. Guiding product rule

When deciding whether to add a feature or interaction, ask:

> Does this make everyday task tracking faster or more useful without
> making the interface more complicated?

If not, keep it out of the primary workflow.
