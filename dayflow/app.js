/* DayFlow — نسخة المرحلة الأولى
   التعديلات: مفتاح التاريخ بالتوقيت المحلي · عدّاد العادات · زر الحذف على الموبايل
   · الضغط على صف المهمة بيعلّمها · حماية القراءة والكتابة + تصدير نسخة احتياطية
   · «اليوم» بيتحدّث لو الصفحة سايبة مفتوحة */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const STORE_KEY = 'dayflow-data';
const arabicDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

let today = new Date();
let selectedDate = new Date(today);

/* مفتاح اليوم بالتوقيت المحلي. toISOString كان بيحسب بالتوقيت العالمي،
   فأي مهمة بعد منتصف الليل كانت بتتحفظ تحت اليوم اللي قبله وتختفي من يومها. */
function dayKey(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function defaultData() {
  return {
    tasks: [
      { id: 1, name: 'شرب كوب كبير من الماء', period: 'صباحاً', done: false },
      { id: 2, name: 'إنهاء أهم مهمة في القائمة', period: 'صباحاً', done: false },
      { id: 3, name: 'استراحة قصيرة بعيداً عن الشاشة', period: 'بعد الظهر', done: false },
      { id: 4, name: 'ترتيب مساحة العمل', period: 'مساءً', done: false },
    ],
    habits: [
      { name: 'شرب الماء', icon: '💧', done: false },
      { name: 'قراءة 20 دقيقة', icon: '📖', done: false },
      { name: 'حركة وتمدد', icon: '🌱', done: false },
      { name: 'نوم مبكر', icon: '🌙', done: false },
    ],
    mood: '',
    note: '',
  };
}

/* كل البيانات في الذاكرة، والقرص بيتكتب بس عند التغيير. */
let store = loadStore();

function loadStore() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORE_KEY);
  } catch (e) {
    return {}; // التخزين مقفول في المتصفح (تصفح خاص مثلاً)
  }
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape');
    return parsed;
  } catch (e) {
    // البيانات القديمة مش بتتفقد: بنحتفظ بنسخة منها قبل ما نبدأ من جديد
    try {
      localStorage.setItem(`${STORE_KEY}-broken-${Date.now()}`, raw);
      localStorage.setItem(STORE_KEY, '{}');
    } catch (_) {}
    showStorageAlert();
    return {};
  }
}

function persist() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
    return true;
  } catch (e) {
    showToast('مش قادر أحفظ على الجهاز. نزّل نسخة احتياطية.');
    return false;
  }
}

function getData() {
  const k = dayKey(selectedDate);
  if (!store[k] || typeof store[k] !== 'object') store[k] = defaultData();
  const d = store[k];
  if (!Array.isArray(d.tasks)) d.tasks = defaultData().tasks;
  if (!Array.isArray(d.habits)) d.habits = defaultData().habits;
  if (typeof d.note !== 'string') d.note = '';
  if (typeof d.mood !== 'string') d.mood = '';
  return d;
}

function updateData(data) {
  store[dayKey(selectedDate)] = data;
  persist();
  renderAll();
}

function renderDates() {
  const strip = $('#dateStrip');
  strip.innerHTML = '';
  for (let i = -2; i <= 4; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'date-pill ' + (dayKey(d) === dayKey(selectedDate) ? 'active' : '');
    pill.innerHTML = `<small>${i === 0 ? 'اليوم' : arabicDays[d.getDay()]}</small><strong>${d.getDate()}</strong>`;
    pill.onclick = () => {
      selectedDate = d;
      renderAll();
    };
    strip.appendChild(pill);
  }
}

function renderTasks(data) {
  const groups = ['صباحاً', 'بعد الظهر', 'مساءً'];
  $('#taskGroups').innerHTML = groups
    .map((period) => {
      const tasks = data.tasks.filter((t) => t.period === period);
      const body = tasks.length
        ? tasks
            .map(
              (t) => `<div class="task-row ${t.done ? 'done' : ''}">
            <input class="task-check" type="checkbox" data-task="${t.id}" ${t.done ? 'checked' : ''} aria-label="${escapeHTML(t.name)}">
            <span class="task-name">${escapeHTML(t.name)}</span>
            <button type="button" class="delete-task" data-delete="${t.id}" title="حذف" aria-label="حذف المهمة">×</button>
          </div>`
            )
            .join('')
        : '<div class="task-row empty-row"><span class="task-name">لا توجد مهام هنا</span></div>';
      return `<div><p class="task-group-title">${period}</p>${body}</div>`;
    })
    .join('');

  $$('[data-task]').forEach((el) => {
    const row = el.closest('.task-row');
    el.addEventListener('change', () => {
      const t = data.tasks.find((x) => String(x.id) === el.dataset.task);
      if (!t) return;
      t.done = el.checked;
      updateData(data);
    });
    // الضغط على أي مكان في الصف بيعلّم المهمة، مش المربع الصغير بس
    row.addEventListener('click', (ev) => {
      if (ev.target.closest('.delete-task') || ev.target === el) return;
      el.checked = !el.checked;
      el.dispatchEvent(new Event('change'));
    });
  });

  $$('[data-delete]').forEach((el) => {
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      data.tasks = data.tasks.filter((t) => String(t.id) !== el.dataset.delete);
      updateData(data);
      showToast('تم حذف المهمة');
    });
  });
}

function renderHabits(data) {
  $('#habitList').innerHTML = data.habits
    .map(
      (h, i) => `<label class="habit-item"><input class="habit-check" type="checkbox" data-habit="${i}" ${h.done ? 'checked' : ''}><span class="habit-icon">${h.icon}</span><span>${h.name}</span></label>`
    )
    .join('');
  const done = data.habits.filter((h) => h.done).length;
  const total = data.habits.length;
  // «من» بدل الشرطة المايلة: الشرطة بتخلي الرقمين يترتبوا من الشمال فيقرأوا مقلوبين في RTL
  $('#habitCount').textContent = `${done} من ${total}`;
  $('#habitProgressBar').style.width = `${total ? (done / total) * 100 : 0}%`;
  $$('[data-habit]').forEach((el) => {
    el.addEventListener('change', () => {
      data.habits[el.dataset.habit].done = el.checked;
      updateData(data);
    });
  });
}

function renderAll() {
  renderDates();
  const data = getData();
  $('#dateTitle').textContent = `${arabicDays[selectedDate.getDay()]} هادئ يبدأ بنية واضحة.`;
  $('#noteInput').value = data.note;
  renderTasks(data);
  renderHabits(data);
  $$('[data-mood]').forEach((b) => b.classList.toggle('active', b.dataset.mood === data.mood));
  const total = data.tasks.length + data.habits.length;
  const done = data.tasks.filter((t) => t.done).length + data.habits.filter((h) => h.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  $('#progressValue').textContent = pct + '%';
  $('#progressRing').style.background = `conic-gradient(var(--sage-dark) ${pct * 3.6}deg,#eef3e9 ${pct * 3.6}deg)`;
}

function openModal() {
  $('#modalBackdrop').hidden = false;
  setTimeout(() => $('#taskInput').focus(), 30);
}
function closeModal() {
  $('#modalBackdrop').hidden = true;
  $('#taskForm').reset();
}
function showToast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function showStorageAlert() {
  const box = $('#storageAlert');
  if (box) box.hidden = false;
}

/* لو الصفحة سايبة مفتوحة وعدّى منتصف الليل، «اليوم» بيتحدّث لوحده */
function refreshToday() {
  const now = new Date();
  if (dayKey(now) === dayKey(today)) return;
  const wasOnToday = dayKey(selectedDate) === dayKey(today);
  today = now;
  if (wasOnToday) selectedDate = new Date(now);
  renderAll();
  boardLoad();
}

function exportBackup() {
  try {
    const payload = { app: 'dayflow', exported_at: new Date().toISOString(), days: store };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dayflow-backup-${dayKey(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('نزّلنا نسخة احتياطية من بياناتك');
  } catch (e) {
    showToast('التصدير مش شغال في المتصفح ده');
  }
}

$('#taskForm').onsubmit = (e) => {
  e.preventDefault();
  const name = $('#taskInput').value.trim();
  if (!name) return;
  const data = getData();
  data.tasks.push({ id: Date.now(), name, period: $('#taskPeriod').value, done: false });
  updateData(data);
  closeModal();
  showToast('أضيفت المهمة إلى يومك');
};
$('#addTaskBtn').onclick = openModal;
$('#addTaskHero').onclick = openModal;
$('#closeModal').onclick = closeModal;
$('#modalBackdrop').onclick = (e) => {
  if (e.target.id === 'modalBackdrop') closeModal();
};
$('#todayBtn').onclick = () => {
  today = new Date();
  selectedDate = new Date(today);
  renderAll();
};
$('#exportBtn').onclick = exportBackup;
const alertClose = $('#alertClose');
if (alertClose) alertClose.onclick = () => ($('#storageAlert').hidden = true);
$('#noteInput').oninput = (e) => {
  const data = getData();
  data.note = e.target.value;
  persist();
};
$$('[data-mood]').forEach((b) => {
  b.onclick = () => {
    const data = getData();
    data.mood = b.dataset.mood;
    updateData(data);
    showToast('تم تسجيل شعورك اليوم');
  };
});
$$('[data-scroll]').forEach((b) => {
  b.onclick = () => document.getElementById(b.dataset.scroll).scrollIntoView({ behavior: 'smooth' });
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshToday();
});
window.addEventListener('focus', refreshToday);
setInterval(refreshToday, 60 * 1000);


/* ===== مهام البورد — قراءة فقط من data.json ===== */
const BOARD_CACHE_KEY = 'dayflow-board';
const BOARD_URLS = ['../data.json', 'data.json'];
const BOARD_PRIORITY = { high: 0, mid: 1, low: 2 };

function boardReadCache() {
  try {
    const raw = localStorage.getItem(BOARD_CACHE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return obj && Array.isArray(obj.groups) ? obj : null;
  } catch (e) {
    return null;
  }
}

function boardWriteCache(state) {
  try {
    localStorage.setItem(BOARD_CACHE_KEY, JSON.stringify(state));
  } catch (e) {}
}

/* بنختار النهاردة بس: اللي مستني رأيه، واللي شغال عليه، والمتأخر */
function boardSelect(payload) {
  const tasks = payload && payload.tasks && typeof payload.tasks === 'object' ? payload.tasks : {};
  const projects = (payload && payload.projects) || {};
  const isToday = (v) => typeof v === 'string' && v.trim().indexOf('اليوم') === 0;
  const rows = [];
  Object.keys(tasks).forEach((id) => {
    const t = tasks[id] || {};
    if (!t || t.status === 'done') return;
    const proj = projects[t.projectId];
    rows.push({
      id,
      title: String(t.title || '').trim(),
      project: proj && proj.name ? proj.name : '',
      status: t.status || '',
      priority: t.priority || 'mid',
      updated: t.updated || '',
      review: !!t.review,
      stale: !isToday(t.updated),
    });
  });
  const rank = (r) => (BOARD_PRIORITY[r.priority] === undefined ? 1 : BOARD_PRIORITY[r.priority]);
  const byRank = (a, b) => rank(a) - rank(b);
  const isReview = (r) => r.review || r.status === 'review' || r.status === 'revision';
  const review = rows.filter(isReview).sort(byRank);
  const doing = rows.filter((r) => !isReview(r) && r.status === 'doing').sort(byRank);
  const late = rows.filter((r) => !isReview(r) && r.status === 'todo' && (r.stale || r.priority === 'high')).sort(byRank);
  const groups = [];
  if (review.length) groups.push({ key: 'review', label: 'مستني رأيك', items: review.slice(0, 3), total: review.length });
  if (doing.length) groups.push({ key: 'doing', label: 'شغال دلوقتي', items: doing.slice(0, 2), total: doing.length });
  if (late.length) groups.push({ key: 'late', label: 'متأخرة ومستحقة', items: late.slice(0, 2), total: late.length });
  return { groups, open: rows.length, generated: (payload && payload.generated_label) || '', savedAt: dayKey(new Date()) };
}

function boardRender(state, mode) {
  const wrap = $('#boardGroups');
  const chip = $('#boardStatus');
  const rest = $('#boardRest');
  if (!wrap || !chip) return;
  const groups = state && Array.isArray(state.groups) ? state.groups : [];
  if (!groups.length) {
    chip.textContent = mode === 'offline' ? 'مش متاح' : 'مفيش حاجة';
    chip.dataset.state = mode === 'offline' ? 'stale' : 'live';
    wrap.innerHTML =
      '<p class="board-empty">' +
      (mode === 'offline'
        ? 'مش قادر أوصل للبورد ومفيش نسخة محفوظة بعد. <button type="button" class="board-retry" id="boardRetry">جرّب تاني</button>'
        : 'مفيش حاجة مستنية منك على البورد النهاردة.') +
      '</p>';
    if (rest) rest.textContent = '';
    return;
  }
  chip.textContent = mode === 'live' ? 'محدّث' : 'آخر نسخة';
  chip.dataset.state = mode === 'live' ? 'live' : 'stale';
  wrap.innerHTML = groups
    .map(
      (g) => `<div class="board-group">
        <p class="board-group-title">${g.label}${g.total > g.items.length ? ' · ' + g.items.length + ' من ' + g.total : ''}</p>
        ${g.items
          .map(
            (r) => `<div class="board-row" data-state="${g.key}">
          <span class="board-dot"></span>
          <div class="board-copy">
            <span class="board-title">${escapeHTML(r.title)}</span>
            <span class="board-meta">${escapeHTML(r.project)}${r.updated ? ' · ' + escapeHTML(r.updated) : ''}</span>
          </div>
        </div>`
          )
          .join('')}
      </div>`
    )
    .join('');
  if (rest) {
    const shown = groups.reduce((n, g) => n + g.items.length, 0);
    const hidden = Math.max(0, (state.open || 0) - shown);
    rest.textContent = hidden ? `و${hidden} مهمة تانية على البورد` : '';
  }
}

let boardLoading = false;
async function boardLoad() {
  if (boardLoading) return;
  boardLoading = true;
  const cached = boardReadCache();
  if (cached) boardRender(cached, 'cache');
  let payload = null;
  for (const url of BOARD_URLS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(url + '?d=' + dayKey(new Date()), { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      payload = await res.json();
      break;
    } catch (e) {
      /* جرّب المسار اللي بعده، ولو كلهم فشلوا نكمل بآخر نسخة */
    }
  }
  boardLoading = false;
  if (!payload) {
    if (!cached) boardRender(null, 'offline');
    return;
  }
  const state = boardSelect(payload);
  boardWriteCache(state);
  boardRender(state, 'live');
}

document.addEventListener('click', (ev) => {
  const retry = ev.target && ev.target.closest ? ev.target.closest('#boardRetry') : null;
  if (retry) boardLoad();
});

renderAll();
boardLoad();
