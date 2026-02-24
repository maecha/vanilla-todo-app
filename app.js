// ===== State =====
let todos = [];
let filter = 'all';
let searchQuery = '';
let sortMode = 'created';
let dragSrcIdx = null;

// ===== Persistence =====
const STORAGE_KEY = 'ultrathink-todos-v1';
const THEME_KEY = 'ultrathink-theme';

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    todos = raw ? JSON.parse(raw) : [];
  } catch { todos = []; }
}

// ===== Theme =====
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark') applyTheme('dark');
}

function applyTheme(mode) {
  document.documentElement.setAttribute('data-theme', mode);
  document.getElementById('theme-toggle').textContent = mode === 'dark' ? '☀️' : '🌙';
  localStorage.setItem(THEME_KEY, mode);
}

document.getElementById('theme-toggle').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});

// ===== Date Helpers =====
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  const now = new Date(); now.setHours(0,0,0,0);
  const diff = Math.round((d - now) / 86400000);
  if (diff < 0) return `期限切れ ${Math.abs(diff)}日前`;
  if (diff === 0) return '今日が期限';
  if (diff === 1) return '明日が期限';
  return `${d.getMonth()+1}/${d.getDate()} 期限`;
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr + 'T00:00:00');
  const now = new Date(); now.setHours(0,0,0,0);
  return d < now;
}

function todayStr() {
  return new Date().toLocaleDateString('ja-JP', { year:'numeric', month:'long', day:'numeric', weekday:'long' });
}

// ===== CRUD =====
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function addTodo() {
  const input = document.getElementById('todo-input');
  const text = input.value.trim();
  if (!text) { input.focus(); return; }

  const priority = document.getElementById('priority-select').value;
  const due = document.getElementById('due-date').value;

  todos.unshift({
    id: genId(),
    text,
    completed: false,
    priority,
    due: due || null,
    createdAt: Date.now()
  });

  input.value = '';
  document.getElementById('due-date').value = '';
  save();
  render();
  input.focus();
}

function toggleTodo(id) {
  const t = todos.find(t => t.id === id);
  if (t) { t.completed = !t.completed; save(); render(); }
}

function deleteTodo(id) {
  todos = todos.filter(t => t.id !== id);
  save(); render();
}

function startEdit(id) {
  const t = todos.find(t => t.id === id);
  if (!t) return;
  const item = document.querySelector(`[data-id="${id}"]`);
  const textEl = item.querySelector('.todo-text');
  const input = document.createElement('input');
  input.className = 'todo-edit-input';
  input.value = t.text;
  textEl.replaceWith(input);
  input.focus();
  input.select();

  const commit = () => {
    const newText = input.value.trim();
    if (newText && newText !== t.text) {
      t.text = newText; save();
    }
    render();
  };

  input.addEventListener('blur', commit);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') render();
  });
}

function clearCompleted() {
  const count = todos.filter(t => t.completed).length;
  if (count === 0) return;
  if (confirm(`完了済みタスク ${count} 件を削除しますか？`)) {
    todos = todos.filter(t => !t.completed);
    save(); render();
  }
}

// ===== Filter & Sort =====
function getFiltered() {
  let list = [...todos];

  // search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(t => t.text.toLowerCase().includes(q));
  }

  // filter
  if (filter === 'active') list = list.filter(t => !t.completed);
  if (filter === 'completed') list = list.filter(t => t.completed);

  // sort
  const pOrder = { high: 0, medium: 1, low: 2 };
  if (sortMode === 'priority') {
    list.sort((a, b) => pOrder[a.priority] - pOrder[b.priority]);
  } else if (sortMode === 'due') {
    list.sort((a, b) => {
      if (!a.due && !b.due) return 0;
      if (!a.due) return 1;
      if (!b.due) return -1;
      return a.due.localeCompare(b.due);
    });
  } else if (sortMode === 'alpha') {
    list.sort((a, b) => a.text.localeCompare(b.text, 'ja'));
  } else {
    list.sort((a, b) => b.createdAt - a.createdAt);
  }

  return list;
}

// ===== Render =====
function render() {
  const list = getFiltered();
  const container = document.getElementById('todo-list');

  // stats
  const total = todos.length;
  const done = todos.filter(t => t.completed).length;
  const active = total - done;
  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-active').textContent = active;
  document.getElementById('stat-done').textContent = done;

  // progress
  const pct = total > 0 ? Math.round(done / total * 100) : 0;
  const prog = document.getElementById('progress-section');
  prog.style.display = total > 0 ? 'block' : 'none';
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('progress-pct').textContent = pct + '%';

  // bulk
  const bulk = document.getElementById('bulk-actions');
  bulk.style.display = total > 0 ? 'flex' : 'none';
  document.getElementById('bulk-info').textContent = `${total} 件のタスク`;

  // today
  document.getElementById('today-date').textContent = todayStr();

  // empty state
  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${todos.length === 0 ? '📋' : '🔍'}</div>
        <div class="empty-text">${todos.length === 0 ? 'タスクがありません。新しいタスクを追加しましょう！' : '条件に一致するタスクが見つかりません'}</div>
      </div>`;
    return;
  }

  container.innerHTML = '';
  list.forEach((t, idx) => {
    const overdue = !t.completed && isOverdue(t.due);
    const item = document.createElement('div');
    item.className = `todo-item priority-${t.priority}${t.completed ? ' completed' : ''}`;
    item.setAttribute('data-id', t.id);
    item.setAttribute('draggable', 'true');
    item.setAttribute('role', 'listitem');

    item.innerHTML = `
      <span class="drag-handle" title="ドラッグして並び替え">⠿</span>
      <div class="todo-check${t.completed ? ' checked' : ''}" role="checkbox" aria-checked="${t.completed}" tabindex="0" title="完了にする"></div>
      <div class="todo-content">
        <div class="todo-text">${escapeHtml(t.text)}</div>
        <div class="todo-meta">
          <span class="priority-badge">${{high:'高',medium:'中',low:'低'}[t.priority]}</span>
          ${t.due ? `<span class="todo-date${overdue ? ' overdue' : ''}" title="${t.due}">📅 ${formatDate(t.due)}</span>` : ''}
          <span class="created-at">${new Date(t.createdAt).toLocaleDateString('ja-JP')}</span>
        </div>
      </div>
      <div class="todo-actions">
        <button class="action-btn edit" title="編集 (e)">✎</button>
        <button class="action-btn delete" title="削除 (Del)">×</button>
      </div>`;

    // Events
    const check = item.querySelector('.todo-check');
    check.addEventListener('click', () => toggleTodo(t.id));
    check.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') toggleTodo(t.id); });

    item.querySelector('.action-btn.edit').addEventListener('click', () => startEdit(t.id));
    item.querySelector('.action-btn.delete').addEventListener('click', () => deleteTodo(t.id));

    // Drag & Drop
    item.addEventListener('dragstart', (e) => {
      dragSrcIdx = idx;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', () => item.classList.remove('dragging'));
    item.addEventListener('dragover', (e) => { e.preventDefault(); item.classList.add('drag-over'); });
    item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
    item.addEventListener('drop', (e) => {
      e.preventDefault();
      item.classList.remove('drag-over');
      if (dragSrcIdx === null || dragSrcIdx === idx) return;
      // Reorder in filtered list, then sync to todos
      const filtered = getFiltered();
      const srcId = filtered[dragSrcIdx].id;
      const dstId = filtered[idx].id;
      const srcTodoIdx = todos.findIndex(x => x.id === srcId);
      const dstTodoIdx = todos.findIndex(x => x.id === dstId);
      const [moved] = todos.splice(srcTodoIdx, 1);
      todos.splice(dstTodoIdx, 0, moved);
      dragSrcIdx = null;
      save(); render();
    });

    container.appendChild(item);
  });
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ===== Events =====
document.getElementById('add-btn').addEventListener('click', addTodo);

document.getElementById('todo-input').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing) addTodo();
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    filter = btn.dataset.filter;
    render();
  });
});

document.getElementById('search-input').addEventListener('input', e => {
  searchQuery = e.target.value;
  render();
});

document.getElementById('sort-select').addEventListener('change', e => {
  sortMode = e.target.value;
  render();
});

document.getElementById('clear-completed-btn').addEventListener('click', clearCompleted);

document.getElementById('export-btn').addEventListener('click', () => {
  const data = JSON.stringify(todos, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `todos-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('complete-all-btn').addEventListener('click', () => {
  const anyActive = todos.some(t => !t.completed);
  todos.forEach(t => t.completed = anyActive);
  save(); render();
});

document.getElementById('delete-completed-btn').addEventListener('click', () => {
  const count = todos.filter(t => t.completed).length;
  if (count === 0) return;
  todos = todos.filter(t => !t.completed);
  save(); render();
});

document.getElementById('select-all-btn').addEventListener('click', () => {
  todos.forEach(t => t.completed = true);
  save(); render();
});

// Keyboard shortcut: '/' to focus search
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== document.getElementById('todo-input')) {
    e.preventDefault();
    document.getElementById('search-input').focus();
  }
});

// ===== Init =====
load();
initTheme();
render();
