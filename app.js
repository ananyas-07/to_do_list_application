/* ==========================================================================
   TASK MANAGEMENT SYSTEM — APPLICATION LOGIC

   Tasks are plain objects in localStorage. The URL hash picks the page:
   #/ = dashboard, #/create = new-task form, #/task/ID = task details.
   Page functions return HTML strings that go inside <div id="page">.
   Sections: 1 constants · 2 helpers · 3 storage · 4 state · 5 operations
             6 filtering · 7 UI pieces · 8 pages · 9 theme/toasts
             10 events · 11 startup
   ========================================================================== */

'use strict';

/* 1. CONSTANTS — names and selectors live here so they are changed once. */
const TASKS_KEY = 'task-management:tasks';
const THEME_KEY = 'task-management:theme';
const STATUSES = ['Pending', 'Open', 'In Progress', 'Completed']; // "Open" supports older saved tasks
const STATUS_CLASSES = { Pending: 'pending', Open: 'open', 'In Progress': 'progress', Completed: 'complete' };
const pageElement = document.getElementById('page');
const toastRegion = document.getElementById('toast-region');
const formTemplate = document.getElementById('task-form-template').innerHTML;

/* 2. HELPERS */
function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}

// Escape text so a title like "<script>" stays text, not real markup.
function escapeHTML(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function padTwoDigits(number) { return String(number).padStart(2, '0'); }
function toDateTimeLocal(date) {
  return `${date.getFullYear()}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}T${padTwoDigits(date.getHours())}:${padTwoDigits(date.getMinutes())}`;
}
function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/* 3. STORAGE — saved as JSON; corrupt/missing data falls back to examples. */
// A date relative to today, e.g. sampleDate(-1, 18) = yesterday at 18:00.
function sampleDate(dayOffset, hour) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset); date.setHours(hour, 0, 0, 0);
  return toDateTimeLocal(date);
}

// These examples intentionally cover every status and due-date state.
function makeSampleTasks() {
  return [
    { id: 'FM001', title: 'Login Page', description: 'Create a login page for the application.', status: 'Pending', owner: 'Aditri Birla', dueDate: sampleDate(1, 9) },
    { id: 'FM002', title: 'Signup Page', description: 'Create a signup page for the application.', status: 'In Progress', owner: 'Lavisha Agrawal', dueDate: sampleDate(2, 17) },
    { id: 'FM003', title: 'Review API docs', description: 'Read the endpoint guide & note any breaking changes before the next release.', status: 'Open', owner: 'Rohan Kapoor', dueDate: sampleDate(4, 12) },
    { id: 'FM004', title: 'Fix checkout bug', description: 'The payment button sometimes does nothing. Reproduce, patch, and verify.', status: 'Pending', owner: 'Aditri Birla', dueDate: sampleDate(-1, 18) }, // overdue
    { id: 'FM005', title: 'Deploy release v1.0', description: 'Push the approved build to production and smoke-test the main flows.', status: 'Completed', owner: 'Meera Nair', dueDate: sampleDate(-7, 15) },
    { id: 'FM006', title: 'Archive old reports', description: 'Move last quarter’s reports into the archive folder.', status: 'Open', owner: 'Lavisha Agrawal', dueDate: '' }, // no due date
  ];
}

function isStoredTask(task) {
  return task && typeof task.id === 'string' && typeof task.title === 'string' && typeof task.description === 'string' && typeof task.owner === 'string' && (task.dueDate == null || typeof task.dueDate === 'string') && STATUSES.includes(task.status);
}

function saveTasks(list) {
  try { localStorage.setItem(TASKS_KEY, JSON.stringify(list)); } catch (error) { /* storage may be unavailable */ }
}

function loadTasks() {
  try {
    const stored = localStorage.getItem(TASKS_KEY);
    if (stored === null) { const samples = makeSampleTasks(); saveTasks(samples); return samples; }
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error('Stored tasks are not an array.');
    return parsed.filter(isStoredTask).map(task => ({ dueDate: '', ...task })); // fill in missing dueDate
  } catch (error) {
    const samples = makeSampleTasks(); saveTasks(samples); return samples;
  }
}

/* 4. STATE — changes as the user searches, filters, and navigates. */
let tasks = loadTasks();
let searchTerm = '';
let statusFilter = 'All';
let currentPath = location.hash.slice(1) || '/';

/* 5. TASK OPERATIONS — every change is saved immediately. */
function findTask(taskId) { return tasks.find(task => task.id === taskId); }

function nextTaskId() {
  const highest = tasks.reduce((max, task) => {
    const match = /^FM(\d+)$/.exec(task.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `FM${String(highest + 1).padStart(3, '0')}`;
}

function addTask(fields) {
  const task = { ...fields, id: nextTaskId() };
  tasks = [...tasks, task]; saveTasks(tasks); return task;
}
function editTask(taskId, fields) {
  tasks = tasks.map(task => (task.id === taskId ? { ...task, ...fields } : task)); saveTasks(tasks);
}
function deleteTask(taskId) { tasks = tasks.filter(task => task.id !== taskId); saveTasks(tasks); }

// The action button flips Completed <-> Pending and returns the new status.
function toggleTaskStatus(taskId) {
  const task = findTask(taskId);
  if (!task) return undefined;
  const newStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
  editTask(taskId, { status: newStatus }); return newStatus;
}

/* 6. FILTERING — a task must pass both the search and status tests. */
function matchesSearch(task) {
  const query = searchTerm.trim().toLowerCase();
  return !query || [task.title, task.owner].some(value => value.toLowerCase().includes(query));
}
function visibleTasks() {
  return tasks.filter(task => (statusFilter === 'All' || task.status === statusFilter) && matchesSearch(task));
}

/* 7. UI PIECES — each returns HTML for one part of a row or card. */
function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => (word[0] ? word[0].toUpperCase() : '')).join('');
}
function isOverdue(task) {
  if (task.status === 'Completed' || !task.dueDate) return false;
  const dueDate = new Date(task.dueDate);
  return !Number.isNaN(dueDate.getTime()) && dueDate < Date.now();
}
function renderDueDate(task) {
  if (!task.dueDate) return `<span class="due-date">${icon('calendar', 15)} No due date</span>`;
  const overdue = isOverdue(task);
  const title = escapeHTML(new Date(task.dueDate).toLocaleString());
  const text = escapeHTML(formatDateTime(task.dueDate) || 'Invalid date');
  return `<span class="due-date has-date${overdue ? ' overdue' : ''}" title="${title}">${icon('clock', 15)} ${overdue ? 'Overdue · ' : ''}${text}</span>`;
}
function renderStatusBadge(status) {
  return `<span class="status-badge status-${STATUS_CLASSES[status]}"><span class="status-dot"></span>${status}</span>`;
}
function renderToggleButton(task) {
  const isDone = task.status === 'Completed', label = isDone ? 'Mark as pending' : 'Mark as completed';
  return `<button type="button" class="icon-btn task-toggle ${isDone ? 'is-done' : 'is-pending'}" data-action="toggle-status" data-id="${escapeHTML(task.id)}" aria-label="${label}: ${escapeHTML(task.title)}" title="${label}">${icon(isDone ? 'rotate' : 'check', 17)}</button>`;
}
function renderDeleteButton(task) {
  return `<button type="button" class="icon-btn delete-btn" data-action="delete-task" data-id="${escapeHTML(task.id)}" aria-label="Delete task: ${escapeHTML(task.title)}" title="Delete task">${icon('trash', 16)}</button>`;
}

/* 8. PAGES AND MARKUP — the same task data is drawn as a table or cards. */
function renderTableRow(task) {
  return `
    <tr class="task-row" tabindex="0" role="link" data-href="/task/${encodeURIComponent(task.id)}" aria-label="View task ${escapeHTML(task.title)}">
      <td class="cell-title"><span class="task-title-text">${escapeHTML(task.title)}</span></td>
      <td class="cell-desc"><span class="task-desc-text">${escapeHTML(task.description)}</span></td>
      <td class="cell-due">${renderDueDate(task)}</td>
      <td class="cell-status">${renderStatusBadge(task.status)}</td>
      <td class="cell-owner"><div class="owner"><span class="avatar">${escapeHTML(getInitials(task.owner))}</span><span class="owner-name">${escapeHTML(task.owner)}</span></div></td>
      <td class="cell-actions"><div class="task-actions">${renderToggleButton(task)}${renderDeleteButton(task)}</div></td>
    </tr>`;
}

function renderTaskCard(task) {
  return `
    <div class="task-card" data-href="/task/${encodeURIComponent(task.id)}" tabindex="0" role="link" aria-label="View task ${escapeHTML(task.title)}">
      <div class="task-card-top"><div><h3>${escapeHTML(task.title)}</h3></div><span class="task-card-arrow">${icon('arrowUpRight', 17)}</span></div>
      <p>${escapeHTML(task.description)}</p>
      <div class="task-card-bottom">${renderStatusBadge(task.status)}<span class="card-owner"><span class="avatar">${escapeHTML(getInitials(task.owner))}</span><span class="card-owner-name">${escapeHTML(task.owner)}</span></span></div>
      <div class="card-meta">${renderDueDate(task)}<div class="task-actions">${renderToggleButton(task)}${renderDeleteButton(task)}</div></div>
    </div>`;
}

function renderResults() {
  const list = visibleTasks(), isFiltered = searchTerm.trim() !== '' || statusFilter !== 'All';
  if (!list.length) {
    const heading = isFiltered ? 'No matching tasks' : 'No tasks yet';
    const message = isFiltered ? 'Try a different search term or status filter to find what you need.' : 'Your task list is empty. Create your first task to get started.';
    const action = isFiltered ? `<button type="button" class="btn btn-secondary" data-action="clear-filters">Clear filters</button>` : `<a class="btn btn-primary" href="#/create">${icon('plus', 17)} Create Task</a>`;
    return `<div class="empty-state"><div class="empty-icon-wrap"><div class="empty-glow"></div><div class="empty-icon">${icon(isFiltered ? 'searchX' : 'listTodo', 30)}</div></div><h3 class="empty-title">${heading}</h3><p class="empty-desc">${message}</p><div class="empty-action">${action}</div></div>`;
  }
  return `<div class="task-table-wrap"><table class="task-table"><thead><tr><th scope="col">Title</th><th scope="col">Description</th><th scope="col">Due</th><th scope="col">Status</th><th scope="col">Owner</th><th scope="col">Actions</th></tr></thead><tbody>${list.map(renderTableRow).join('')}</tbody></table></div><div class="task-cards">${list.map(renderTaskCard).join('')}</div>`;
}

function renderDashboard() {
  const statusOptions = ['All', ...STATUSES].map(status => `<option value="${status}" ${statusFilter === status ? 'selected' : ''}>${status === 'All' ? 'All statuses' : status}</option>`).join('');
  return `
    <div class="page-stack">
      <section class="hero"><div class="hero-blob-one"></div><div class="hero-blob-two"></div><div class="hero-inner">
        <div class="hero-copy"><span class="hero-badge">${icon('sparkles', 13)} Your workspace overview</span><h1>Task Management System</h1><p>Plan, prioritize, and track every task in one clean, focused place.</p></div>
        <div class="hero-actions"><div class="total-card"><span class="total-icon">${icon('listChecks', 22)}</span><div><p class="total-label">Total Tasks</p><p class="total-value" id="total-count">${tasks.length}</p></div></div><a class="btn-white" href="#/create">${icon('plus', 18)} Create Task</a></div>
      </div></section>
      <section class="surface-card">
        <div class="card-header"><div><h2 class="card-title">All Tasks <span class="count-pill" id="visible-count">${visibleTasks().length}</span></h2><p class="card-subtitle">Click any task to view or edit its details.</p></div><a class="btn btn-primary mobile-create" href="#/create">${icon('plus', 17)} Create Task</a></div>
        <div class="filters">
          <div class="search-wrap"><span class="input-icon">${icon('search', 18)}</span><input id="search" class="input-field has-icon has-trailing-icon" type="search" placeholder="Search by title or owner..." aria-label="Search tasks" value="${escapeHTML(searchTerm)}" autocomplete="off" /><button type="button" class="clear-search" data-action="clear-search" aria-label="Clear search" ${searchTerm ? '' : 'hidden'}>${icon('x', 16)}</button></div>
          <div class="select-wrap"><span class="input-icon">${icon('filter', 17)}</span><select id="filter" class="input-field select-field" aria-label="Filter tasks by status">${statusOptions}</select><span class="input-icon input-icon-right">${icon('chevronDown', 16)}</span></div>
        </div>
        <div id="results">${renderResults()}</div>
      </section>
    </div>`;
}

function renderBreadcrumb(currentLabel) {
  return `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="#/">Dashboard</a>${icon('chevronRight', 14)}<span class="breadcrumb-current">${escapeHTML(currentLabel)}</span></nav>`;
}

// Copy the HTML template from index.html and replace each __placeholder__.
// Placeholders are lowercase because HTML lowercases bare attribute names.
function fillFormTemplate(values) {
  let html = formTemplate;
  STATUSES.forEach((status, index) => { html = html.replace(`__sel${index}__`, values.status === status ? 'selected' : ''); });
  return html.replace(/__(\w+)__/g, (_, key) => escapeHTML(values[key] ?? ''));
}

function renderCreatePage() {
  const form = fillFormTemplate({ mode: 'create', id: nextTaskId(), heading: 'Task information', subtitle: 'Fields marked with * are required.', submit: 'Save Task', title: '', description: '', due: '', status: 'Pending', owner: '' });
  return `<div class="page-narrow page-stack"><div>${renderBreadcrumb('Create Task')}<h1 class="page-title">Create a new task</h1><p class="page-subtitle">Fill in the details below, then save the task.</p></div>${form}</div>`;
}

function renderTaskDetailPage(task) {
  const form = fillFormTemplate({ mode: 'edit', id: task.id, heading: 'Edit task', subtitle: 'Update the fields below, then save your changes.', submit: 'Save Changes', title: task.title, description: task.description, due: task.dueDate, status: task.status, owner: task.owner });
  return `<div class="page-narrow page-stack"><div class="detail-header"><div>${renderBreadcrumb(task.title)}<h1 class="page-title">Task details</h1><p class="page-subtitle">Review the information below and make any needed changes.</p></div><div class="detail-actions">${renderStatusBadge(task.status)}${renderToggleButton(task)}${renderDeleteButton(task)}</div></div>${form}</div>`;
}

function renderEmptyPage(iconName, title, description) {
  return `<div class="page-narrow"><div class="surface-card"><div class="empty-state"><div class="empty-icon-wrap"><div class="empty-glow"></div><div class="empty-icon">${icon(iconName, 30)}</div></div><h3 class="empty-title">${title}</h3><p class="empty-desc">${description}</p><div class="empty-action"><a class="btn btn-primary" href="#/">${icon('arrowLeft', 17)} Back to Dashboard</a></div></div></div></div>`;
}

// Pick the page for the current URL, then display it.
function renderCurrentPage() {
  let html;
  if (currentPath === '/') html = renderDashboard();
  else if (currentPath === '/create') html = renderCreatePage();
  else if (currentPath.startsWith('/task/')) {
    const task = findTask(decodeURIComponent(currentPath.slice(6)));
    html = task ? renderTaskDetailPage(task) : renderEmptyPage('searchX', 'Task not found', 'This task may have been removed or the link is incorrect. Head back to the dashboard to see your tasks.');
  } else html = renderEmptyPage('inbox', 'Page not found', "The page you're looking for doesn't exist or has moved.");

  pageElement.innerHTML = html;
  pageElement.classList.remove('page-fade'); void pageElement.offsetWidth; pageElement.classList.add('page-fade'); // reading offsetWidth replays the animation
  document.querySelector('[data-nav-dashboard]').classList.toggle('active', currentPath === '/');
}

// Update only the changing parts of the dashboard after a search or action.
function refreshTaskList() {
  const resultsElement = document.getElementById('results');
  if (!resultsElement) return; // we are on another page
  resultsElement.innerHTML = renderResults();
  document.getElementById('visible-count').textContent = visibleTasks().length;
  document.getElementById('total-count').textContent = tasks.length;
}

/* 9. THEME AND TOASTS */
function syncThemeToggle() {
  const button = document.getElementById('theme-toggle'), isDark = document.documentElement.classList.contains('dark');
  button.setAttribute('aria-pressed', String(isDark));
  button.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
  button.title = isDark ? 'Light mode' : 'Dark mode';
}
function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (error) { /* still works for this visit */ }
  syncThemeToggle();
}
function dismissToast(toastElement) {
  if (!toastElement.isConnected) return;
  toastElement.classList.add('toast-leave'); setTimeout(() => toastElement.remove(), 200);
}
function showToast(message, tone = 'success') {
  const toastElement = document.createElement('div');
  toastElement.className = `toast toast-${tone}`; toastElement.setAttribute('role', 'status');
  toastElement.innerHTML = `<span class="toast-icon">${icon(tone === 'success' ? 'checkCircle' : 'xCircle', 21)}</span><p class="toast-text">${escapeHTML(message)}</p><button type="button" class="toast-close" aria-label="Dismiss notification">${icon('x', 16)}</button>`;
  toastRegion.append(toastElement);
  const timer = setTimeout(() => dismissToast(toastElement), 3500); // auto-close
  toastElement.querySelector('button').onclick = () => { clearTimeout(timer); dismissToast(toastElement); };
}

/* 10. EVENT HANDLERS — one listener per event type on the whole document. */
function handleClick(event) {
  const target = event.target;
  if (target.closest('#theme-toggle')) { toggleTheme(); return; }

  const clearSearchButton = target.closest('[data-action="clear-search"]');
  if (clearSearchButton) {
    searchTerm = ''; document.getElementById('search').value = ''; clearSearchButton.hidden = true; refreshTaskList(); return;
  }
  if (target.closest('[data-action="clear-filters"]')) { searchTerm = ''; statusFilter = 'All'; renderCurrentPage(); return; }

  const toggleButton = target.closest('[data-action="toggle-status"]');
  if (toggleButton) {
    const task = findTask(toggleButton.dataset.id);
    const newStatus = toggleTaskStatus(toggleButton.dataset.id);
    if (newStatus) {
      const word = newStatus === 'Completed' ? 'completed' : 'pending';
      showToast(`Task “${task.title}” marked as ${word}`);
      if (currentPath === '/') refreshTaskList(); else renderCurrentPage();
    }
    return;
  }

  const deleteButton = target.closest('[data-action="delete-task"]');
  if (deleteButton) {
    const task = findTask(deleteButton.dataset.id);
    if (task && confirm(`Delete task “${task.title}”?`)) {
      deleteTask(task.id); showToast(`Task “${task.title}” deleted`, 'error');
      if (currentPath === '/') refreshTaskList(); else location.hash = '/';
    }
    return;
  }

  const taskLink = target.closest('[data-href]'); // rows/cards; <a> links handle themselves
  if (taskLink && !target.closest('a')) location.hash = taskLink.dataset.href;
}

function handleKeydown(event) {
  if (!['Enter', ' '].includes(event.key) || event.target.closest('button,[data-action]')) return;
  const taskLink = event.target.closest('[data-href][role="link"]');
  if (taskLink) { event.preventDefault(); location.hash = taskLink.dataset.href; }
}
function handleSearchInput(event) {
  if (event.target.id !== 'search') return;
  searchTerm = event.target.value;
  document.querySelector('[data-action="clear-search"]').hidden = !searchTerm;
  refreshTaskList();
}
function handleFilterChange(event) {
  if (event.target.id !== 'filter') return;
  statusFilter = event.target.value; refreshTaskList();
}
function handleFormSubmit(event) {
  // Only handle submissions from the task form.
  if (!event.target.matches('#task-form')) return;
  event.preventDefault();
  const form = event.target, readField = name => form.elements.namedItem(name).value.trim();
  const fields = { title: readField('title'), description: readField('description'), status: readField('status'), owner: readField('owner'), dueDate: readField('dueDate') };
  if (form.dataset.mode === 'create') {
    addTask(fields); showToast(`Task “${fields.title}” created successfully`);
  } else {
    editTask(form.dataset.id, fields); showToast(`Task “${fields.title}” updated successfully`);
  }
  location.hash = '/';
}
function handleHashChange() {
  currentPath = location.hash.slice(1) || '/'; searchTerm = ''; statusFilter = 'All';
  renderCurrentPage(); scrollTo({ top: 0, behavior: 'smooth' });
}

/* 11. STARTUP */
document.addEventListener('click', handleClick);
document.addEventListener('keydown', handleKeydown);
document.addEventListener('input', handleSearchInput);
document.addEventListener('change', handleFilterChange);
document.addEventListener('submit', handleFormSubmit);
addEventListener('hashchange', handleHashChange);
syncThemeToggle();
renderCurrentPage();
