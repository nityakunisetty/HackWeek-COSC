// --- STATE MANAGEMENT ---
let tasks = JSON.parse(localStorage.getItem('kanban-tasks')) || [];

// --- DOM ELEMENTS ---
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const priorityInput = document.getElementById('priority-input');
const columnInput = document.getElementById('column-input');
const columns = document.querySelectorAll('.column-body');
const themeToggle = document.getElementById('theme-toggle');
const clearAllBtn = document.getElementById('clear-all');

// --- INITIALIZE APPLICATION ---
document.addEventListener('DOMContentLoaded', () => {
    renderTasks();
    initDragAndDrop();
    initTheme();
});

// --- THEME CONFIGURATION ---
function initTheme() {
    const savedTheme = localStorage.getItem('kanban-theme') || 'dark-theme';
    document.body.className = savedTheme;
    updateThemeIcon(savedTheme);
}

themeToggle.addEventListener('click', () => {
    if (document.body.classList.contains('dark-theme')) {
        document.body.className = 'light-theme';
        localStorage.setItem('kanban-theme', 'light-theme');
        updateThemeIcon('light-theme');
    } else {
        document.body.className = 'dark-theme';
        localStorage.setItem('kanban-theme', 'dark-theme');
        updateThemeIcon('dark-theme');
    }
});

function updateThemeIcon(theme) {
    const icon = themeToggle.querySelector('i');
    if (theme === 'dark-theme') {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}

// --- TASK CRUD OPERATIONS ---
taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const newTask = {
        id: 'task-' + Date.now(),
        text: taskInput.value.trim(),
        priority: priorityInput.value,
        status: columnInput.value
    };

    tasks.push(newTask);
    saveToLocalStorage();
    renderTasks();
    taskForm.reset();
});

function deleteTask(id) {
    tasks = tasks.filter(task => task.id !== id);
    saveToLocalStorage();
    renderTasks();
}

clearAllBtn.addEventListener('click', () => {
    if(confirm('Are you sure you want to scrub all tasks from the board?')) {
        tasks = [];
        saveToLocalStorage();
        renderTasks();
    }
});

function saveToLocalStorage() {
    localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
}

// --- RENDERING ENGINE ---
function renderTasks() {
    // Clear columns out first
    columns.forEach(col => col.innerHTML = '');

    // Distribution
    tasks.forEach(task => {
        const cardElement = createCardElement(task);
        const targetColumn = document.getElementById(task.status);
        if (targetColumn) targetColumn.appendChild(cardElement);
    });

    updateCounters();
}

function createCardElement(task) {
    const card = document.createElement('div');
    card.classList.add('card');
    card.setAttribute('draggable', 'true');
    card.setAttribute('data-id', task.id);

    card.innerHTML = `
        <div class="card-text">${escapeHTML(task.text)}</div>
        <div class="card-footer">
            <span class="tag ${task.priority}">${task.priority}</span>
            <button class="delete-card" onclick="deleteTask('${task.id}')" title="Delete Task">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `;

    // Local Drag Listeners per card
    card.addEventListener('dragstart', () => card.classList.add('dragging'));
    card.addEventListener('dragend', () => card.classList.add('dragging'));

    return card;
}

function updateCounters() {
    document.getElementById('count-todo').textContent = tasks.filter(t => t.status === 'todo').length;
    document.getElementById('count-inprogress').textContent = tasks.filter(t => t.status === 'inprogress').length;
    document.getElementById('count-done').textContent = tasks.filter(t => t.status === 'done').length;
}

// --- DRAG AND DROP ENGINE ---
function initDragAndDrop() {
    columns.forEach(column => {
        column.addEventListener('dragover', (e) => {
            e.preventDefault();
            column.classList.add('drag-over');
        });

        column.addEventListener('dragleave', () => {
            column.classList.remove('drag-over');
        });

        column.addEventListener('drop', (e) => {
            e.preventDefault();
            column.classList.remove('drag-over');
            
            const draggingCard = document.querySelector('.dragging');
            if (!draggingCard) return;

            const taskId = draggingCard.getAttribute('data-id');
            const targetStatus = column.id;

            // State mutation
            const taskIndex = tasks.findIndex(t => t.id === taskId);
            if (taskIndex !== -1) {
                tasks[taskIndex].status = targetStatus;
                saveToLocalStorage();
                renderTasks();
            }
        });
    });
}

// Security Helper to avoid XSS issues
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}