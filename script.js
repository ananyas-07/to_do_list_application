// 1. Select DOM Elements
const todoForm = document.getElementById('todoForm');
const taskInput = document.getElementById('taskInput');
const categorySelect = document.getElementById('categorySelect');
const errorMessage = document.getElementById('errorMessage');
const taskList = document.getElementById('taskList');
const emptyState = document.getElementById('emptyState');
const pendingCount = document.getElementById('pendingCount');
const totalCount = document.getElementById('totalCount');
const clearCompletedBtn = document.getElementById('clearCompletedBtn');
const filterButtons = document.querySelectorAll('.filter-btn');

// 2. Application State
let currentFilter = 'all';
let tasks = [
  { id: 1, text: 'Revise HTML tags and forms', category: 'Study', completed: true },
  { id: 2, text: 'Practice CSS Flexbox layout', category: 'Study', completed: false },
  { id: 3, text: 'Build To-Do List with JavaScript DOM', category: 'Work', completed: false }
];

// Load saved tasks from localStorage if available
try {
  const saved = localStorage.getItem('basic_todo_tasks');
  if (saved) {
    tasks = JSON.parse(saved);
  }
} catch (e) {
  // Ignore storage errors
}

// Save tasks helper
function saveTasks() {
  try {
    localStorage.setItem('basic_todo_tasks', JSON.stringify(tasks));
  } catch (e) {
    // Ignore storage errors
  }
}

// 3. Render Tasks to the Page
function renderTasks() {
  taskList.innerHTML = '';

  // Filter tasks based on active tab
  const filteredTasks = tasks.filter(function (task) {
    if (currentFilter === 'pending') return !task.completed;
    if (currentFilter === 'completed') return task.completed;
    return true;
  });

  // Show or hide empty state message
  if (filteredTasks.length === 0) {
    emptyState.style.display = 'block';
  } else {
    emptyState.style.display = 'none';
  }

  // Create <li> element for each task
  filteredTasks.forEach(function (task) {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.completed ? ' completed' : '');

    // Left container: checkbox + task text + category badge
    const leftDiv = document.createElement('div');
    leftDiv.className = 'task-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-checkbox';
    checkbox.checked = task.completed;
    checkbox.addEventListener('change', function () {
      toggleTask(task.id);
    });

    const spanText = document.createElement('span');
    spanText.className = 'task-text';
    spanText.textContent = task.text;

    const badge = document.createElement('span');
    badge.className = 'category-badge';
    badge.textContent = task.category;

    leftDiv.appendChild(checkbox);
    leftDiv.appendChild(spanText);
    leftDiv.appendChild(badge);

    // Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'delete-btn';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', function () {
      deleteTask(task.id);
    });

    li.appendChild(leftDiv);
    li.appendChild(deleteBtn);
    taskList.appendChild(li);
  });

  // Update counters
  const remaining = tasks.filter(function (t) { return !t.completed; }).length;
  pendingCount.textContent = remaining;
  totalCount.textContent = tasks.length;
}

// 4. Add a New Task
todoForm.addEventListener('submit', function (event) {
  event.preventDefault();
  const text = taskInput.value.trim();

  if (text === '') {
    errorMessage.textContent = 'Please type a task before clicking Add Task.';
    taskInput.focus();
    return;
  }

  errorMessage.textContent = '';

  const newTask = {
    id: Date.now(),
    text: text,
    category: categorySelect.value,
    completed: false
  };

  tasks.push(newTask);
  taskInput.value = '';
  saveTasks();
  renderTasks();
});

// 5. Toggle Task Completed State
function toggleTask(taskId) {
  tasks.forEach(function (task) {
    if (task.id === taskId) {
      task.completed = !task.completed;
    }
  });
  saveTasks();
  renderTasks();
}

// 6. Delete a Single Task
function deleteTask(taskId) {
  tasks = tasks.filter(function (task) {
    return task.id !== taskId;
  });
  saveTasks();
  renderTasks();
}

// 7. Clear All Completed Tasks
clearCompletedBtn.addEventListener('click', function () {
  tasks = tasks.filter(function (task) {
    return !task.completed;
  });
  saveTasks();
  renderTasks();
});

// 8. Filter Button Clicks
filterButtons.forEach(function (btn) {
  btn.addEventListener('click', function () {
    filterButtons.forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    currentFilter = btn.getAttribute('data-filter');
    renderTasks();
  });
});

// Initial Render
renderTasks();