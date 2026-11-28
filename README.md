# Task Management System

A small, dependency-free task manager built with plain HTML, CSS, and JavaScript. Tasks are saved in the browser, so no backend or build step is needed.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, SVG icon sprite, and the task form as a `<template>`. Also applies the saved theme before the page loads. |
| `styles.css` | All styling: light/dark colours, responsive layout, badges, animations, and toasts. Grouped into 11 commented sections. |
| `app.js` | State, localStorage, page rendering, and event handling. Grouped into 11 commented sections. |
| `README.md` | This guide. |

## How to run

1. Open the folder in VS Code.
2. Right-click `index.html` → **Open with Live Server**.

That is it. There is nothing to install and nothing to compile.

You can also double-click `index.html` directly, or serve the folder yourself:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000/index.html`.

## Features

- Create, edit, and delete tasks.
- Internal task IDs (`FM001`, `FM002`, …) — not shown anywhere in the interface.
- Title, description, owner, and optional due date/time.
- Statuses: Pending, Open, In Progress, Completed (older "Open" tasks still load).
- One-click toggle between Completed and Pending.
- Search by title or owner; filter by status.
- Dark mode with the choice saved locally.
- Toast notifications for create/update/delete/status changes.
- Data persists in `localStorage`.
- Responsive: a table on desktop and cards on phones.
- Native browser validation for required fields and date input.

### Demo tasks

On first launch the app seeds six tasks that show off each feature:

| Task | What it demonstrates |
| --- | --- |
| Login Page | Pending status, future due date, single-owner avatar |
| Signup Page | In Progress status, future due date |
| Review API docs | Open status, `&` escaping in a description |
| Fix checkout bug | Overdue highlighting (past due date, not completed) |
| Deploy release v1.0 | Completed status and the "mark as pending" toggle |
| Archive old reports | Empty due-date state ("No due date") |

Clear browser storage to see the demo data again.

## How the code works

### 1. Routing

The app uses the URL hash to decide what to show:

| Hash | Page |
| --- | --- |
| `#/` | Dashboard with search, filters, and task list |
| `#/create` | New task form |
| `#/task/FM001` | Details/edit page for one task |

The ID in the URL is only an internal key. It is never displayed as a form field or table column. Changing `location.hash` fires a `hashchange` event; `handleHashChange()` updates `currentPath` and calls `renderCurrentPage()`.

### 2. State and storage

`app.js` keeps four state variables:

```js
let tasks = loadTasks();             // array of task objects
let searchTerm = '';                 // current search box text
let statusFilter = 'All';            // current status dropdown value
let currentPath = location.hash.slice(1) || '/';
```

Tasks are stored as JSON under `task-management:tasks`; the theme is stored under `task-management:theme`. If storage is empty or unreadable, six sample tasks are created automatically. They are chosen to demonstrate every visible feature, so the dashboard is useful on first launch.

A task looks like this:

```js
{
  id: 'FM003', // internal key only; hidden from the user interface
  title: 'Build dashboard',
  description: 'Create the main overview screen.',
  status: 'Pending',
  owner: 'Aditri Birla',
  dueDate: '2026-12-24T10:30' // or '' when there is no deadline
}
```

Every change (`addTask`, `editTask`, `deleteTask`, `toggleTaskStatus`) saves the whole array back to localStorage.

### 3. Rendering

Each page function returns an HTML string:

- `renderDashboard()` — hero, counts, search, filter, and `renderResults()`
- `renderCreatePage()` / `renderTaskDetailPage()` — the shared form
- `renderEmptyPage()` — "not found" / "no tasks" screens

`renderCurrentPage()` puts that string into `<div id="page">`. `refreshTaskList()` is a faster path used after searching or clicking an action button: it only replaces the results and count numbers.

### 4. The form template

The form markup lives once in `index.html` inside `<template id="task-form-template">`. `fillFormTemplate()` copies it and replaces placeholders such as `__title__` with safely escaped values. `__id__` is still filled into a hidden `data-id` attribute so the app knows which task to update. The browser handles `required` fields, `pattern`, and `datetime-local` validation.

### 5. Icons and dark mode

All icons are defined once as `<svg><symbol id="i-name">` in `index.html`. JavaScript draws them with `icon('trash', 16)`, which writes a `<use href="#i-trash">` reference.

Dark mode is a single `dark` class on `<html>`. CSS then swaps the colour variables declared at the top of `styles.css`. A small script in `index.html` applies the saved theme before the first paint to avoid a flash of the wrong colours.

### 6. Events

One listener is attached per event type to the whole document (`click`, `keydown`, `input`, `change`, `submit`, `hashchange`). Each handler checks the target and calls the matching function. Buttons carry `data-action` and `data-id` attributes; rows and cards carry `data-href` for navigation.

## Where to make common changes

- **Colours / spacing:** the variables at the top of `styles.css`, or the relevant numbered section.
- **Add a status:** add it to `STATUSES` and `STATUS_CLASSES` in `app.js`, add an `<option>` in `index.html`, and add a `.status-*` CSS block.
- **Change sample tasks:** `makeSampleTasks()` in `app.js`.
- **Change form fields:** edit the `<template>` in `index.html`, then update `handleFormSubmit()`, `fillFormTemplate()`, and `isStoredTask()` in `app.js`.
- **Change storage keys:** `TASKS_KEY` / `THEME_KEY` in `app.js` and the inline script in `index.html`.

## Notes

- No frameworks, packages, or network requests are used.
- All user-provided text is escaped with `escapeHTML()` before being inserted into HTML strings.
- Deleting a task asks for confirmation with `window.confirm()`.
- Task IDs are internal only: they appear in the URL hash, `data-*` attributes, and localStorage, but not in any visible field or label.
