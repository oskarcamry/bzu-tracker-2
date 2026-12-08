/* ============================================================
   FORGE — питание и силовые
   Чистый JS, без зависимостей. Данные — в localStorage.
   ============================================================ */

(() => {
  "use strict";

  /* ---------------- Константы ---------------- */

  const LS = {
    goals: "forge.goals.v1",
    nutrition: "forge.nutrition.v1",
    strength: "forge.strength.v1",
  };

  const DEFAULT_GOALS = { p: 150, c: 220, f: 65 };

  const MONTHS = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря",
  ];
  const MONTHS_SHORT = [
    "янв", "фев", "мар", "апр", "май", "июн",
    "июл", "авг", "сен", "окт", "ноя", "дек",
  ];
  const WEEKDAYS = [
    "воскресенье", "понедельник", "вторник", "среда",
    "четверг", "пятница", "суббота",
  ];

  const ICON_TRASH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/></svg>`;
  const ICON_EMPTY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12a1 1 0 011 1v17l-3.5-2L12 21l-3.5-2L5 21V4a1 1 0 011-1z"/><path d="M9 8h6M9 12h4"/></svg>`;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const numFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });

  /* ---------------- Утилиты ---------------- */

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function clampNum(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n * 10) / 10;
  }

  function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function parseKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  function isDateKey(key) {
    return typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key);
  }

  function shiftKey(key, delta) {
    const d = parseKey(key);
    d.setDate(d.getDate() + delta);
    return dateKey(d);
  }

  function fmtDate(key) {
    const d = parseKey(key);
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }

  function fmtDateTime(ts) {
    const d = new Date(ts);
    return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function weekdayOf(key) {
    return WEEKDAYS[parseKey(key).getDay()];
  }

  function cap(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function relativeLabel(key) {
    const today = todayKey();
    if (key === today) return "сегодня";
    if (key === shiftKey(today, -1)) return "вчера";
    return "";
  }

  function subLine(key) {
    const rel = relativeLabel(key);
    return `${cap(weekdayOf(key))}${rel ? ` · ${rel}` : ""}`;
  }

  function fmtNum(value) {
    return numFmt.format(Number(value) || 0);
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function plural(n, forms) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return forms[0];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
    return forms[2];
  }

  function readNum(input) {
    if (!input) return 0;
    const raw = String(input.value).replace(",", ".").trim();
    if (!raw) return 0;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n * 10) / 10;
  }

  /* ---------------- Хранилище ---------------- */

  function loadJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      toast("Не удалось сохранить данные в браузере", true);
      return false;
    }
  }

  function loadGoals() {
    const saved = loadJSON(LS.goals);
    if (
      saved &&
      Number.isFinite(Number(saved.p)) && Number(saved.p) > 0 &&
      Number.isFinite(Number(saved.c)) && Number(saved.c) > 0 &&
      Number.isFinite(Number(saved.f)) && Number(saved.f) > 0
    ) {
      return {
        p: Math.round(Number(saved.p)),
        c: Math.round(Number(saved.c)),
        f: Math.round(Number(saved.f)),
      };
    }
    return { ...DEFAULT_GOALS };
  }

  function normalizeNutrition(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;

    for (const [key, day] of Object.entries(raw)) {
      if (!isDateKey(key) || !day || typeof day !== "object" || !Array.isArray(day.entries)) continue;

      const entries = day.entries
        .filter((e) => e && typeof e === "object")
        .map((e) => {
          const p = clampNum(e.p);
          const c = clampNum(e.c);
          const f = clampNum(e.f);
          const manualKcal = Number(e.kcal);
          const kcal = Number.isFinite(manualKcal) && manualKcal > 0
            ? Math.round(manualKcal)
            : Math.round(p * 4 + c * 4 + f * 9);

          return {
            id: e.id ? String(e.id) : uid(),
            name: String(e.name || "Приём пищи").slice(0, 80),
            p,
            c,
            f,
            kcal,
            ts: Number(e.ts) || Date.now(),
          };
        })
        .filter((e) => e.p > 0 || e.c > 0 || e.f > 0 || e.kcal > 0)
        .sort((a, b) => a.ts - b.ts);

      const closed = Boolean(day.closed);

      if (entries.length || closed) {
        out[key] = {
          entries,
          closed,
          closedAt: closed ? Number(day.closedAt) || Date.now() : null,
        };
      }
    }

    return out;
  }

  function normalizeStrength(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;

    for (const [key, day] of Object.entries(raw)) {
      if (!isDateKey(key) || !day || typeof day !== "object" || !Array.isArray(day.entries)) continue;

      const entries = day.entries
        .filter((e) => e && typeof e === "object" && String(e.name || "").trim())
        .map((e) => ({
          id: e.id ? String(e.id) : uid(),
          name: String(e.name).trim().slice(0, 80),
          weight: clampNum(e.weight),
          sets: Math.max(1, Math.round(Number(e.sets) || 1)),
          reps: Math.max(1, Math.round(Number(e.reps) || 1)),
          ts: Number(e.ts) || Date.now(),
        }))
        .sort((a, b) => a.ts - b.ts);

      if (entries.length) out[key] = { entries };
    }

    return out;
  }

  /* ---------------- Состояние ---------------- */

  const state = {
    goals: loadGoals(),
    nutrition: normalizeNutrition(loadJSON(LS.nutrition)),
    strength: normalizeStrength(loadJSON(LS.strength)),
    dates: { nutrition: todayKey(), strength: todayKey() },
    filter: "all",
  };

  let currentDay = todayKey();
  let toastTimer = null;
  let confirmResolver = null;

  /* ---------------- Подсчёты ---------------- */

  function nutritionTotals(entries) {
    return (entries || []).reduce(
      (acc, e) => {
        acc.p += Number(e.p) || 0;
        acc.c += Number(e.c) || 0;
        acc.f += Number(e.f) || 0;
        return acc;
      },
      { p: 0, c: 0, f: 0 }
    );
  }

  function kcalOf(macros) {
    return Math.round((Number(macros.p) || 0) * 4 + (Number(macros.c) || 0) * 4 + (Number(macros.f) || 0) * 9);
  }

  function nutritionKcal(entries) {
    return (entries || []).reduce((sum, entry) => {
      const manualKcal = Number(entry.kcal);
      return sum + (Number.isFinite(manualKcal) && manualKcal > 0 ? manualKcal : kcalOf(entry));
    }, 0);
  }

  function entryVolume(entry) {
    return (Number(entry.weight) || 0) * (Number(entry.sets) || 0) * (Number(entry.reps) || 0);
  }

  function workoutTotals(entries) {
    return (entries || []).reduce(
      (acc, e) => {
        acc.sets += Number(e.sets) || 0;
        acc.volume += entryVolume(e);
        return acc;
      },
      { sets: 0, volume: 0 }
    );
  }

  function computeStreak() {
    const closed = new Set(
      Object.keys(state.nutrition).filter((key) => state.nutrition[key]?.closed)
    );
    let cursor = todayKey();
    if (!closed.has(cursor)) cursor = shiftKey(cursor, -1);

    let streak = 0;
    while (closed.has(cursor)) {
      streak += 1;
      cursor = shiftKey(cursor, -1);
    }
    return streak;
  }

  function historyItems() {
    const keys = new Set([...Object.keys(state.nutrition), ...Object.keys(state.strength)]);
    const items = [];

    for (const key of keys) {
      const n = state.nutrition[key];
      const s = state.strength[key];
      const hasNutrition = Boolean(n && n.entries.length);
      const hasWorkout = Boolean(s && s.entries.length);
      const closed = Boolean(n && n.closed);

      if (!hasNutrition && !hasWorkout && !closed) continue;
      if (state.filter === "nutrition" && !hasNutrition && !closed) continue;
      if (state.filter === "strength" && !hasWorkout) continue;

      items.push({ key, n, s, hasNutrition, hasWorkout, closed });
    }

    return items.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  }

  /* ---------------- Общие помощники UI ---------------- */

  function emptyHTML(title, text) {
    return `<div class="empty">
      <span class="empty-icon" aria-hidden="true">${ICON_EMPTY}</span>
      <div><strong>${esc(title)}</strong><p>${esc(text)}</p></div>
    </div>`;
  }

  function macroChips(entry) {
    const parts = [];
    if (entry.p > 0) parts.push(`<span class="chip-macro p" title="Белки">Б ${fmtNum(entry.p)}</span>`);
    if (entry.c > 0) parts.push(`<span class="chip-macro c" title="Углеводы">У ${fmtNum(entry.c)}</span>`);
    if (entry.f > 0) parts.push(`<span class="chip-macro f" title="Жиры">Ж ${fmtNum(entry.f)}</span>`);
    return parts.join("");
  }

  function liftSpec(entry) {
    return `${fmtNum(entry.weight)} кг × ${entry.sets} × ${entry.reps}`;
  }

  function toast(message, isError = false) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("error", isError);
    el.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove("show"), 2800);
  }

  function askConfirm({ title, message, confirmText = "Подтвердить", danger = false }) {
    const dialog = $("#confirm-dialog");
    if (!dialog) return Promise.resolve(false);

    if (confirmResolver) {
      confirmResolver(false);
      confirmResolver = null;
    }

    $("#confirm-title").textContent = title;
    $("#confirm-text").textContent = message;

    const okBtn = $("#confirm-ok");
    okBtn.textContent = confirmText;
    okBtn.className = danger ? "btn danger solid" : "btn primary";

    return new Promise((resolve) => {
      confirmResolver = resolve;
      dialog.showModal();
    });
  }

  /* ---------------- Рендер: питание ---------------- */

  function setRing(id, value, goal) {
    const fill = $(`#ring-${id}`);
    const card = $(`#ring-card-${id}`);
    if (!fill) return;

    const pct = goal > 0 ? Math.min(value / goal, 1) * 100 : (value > 0 ? 100 : 0);
    fill.style.strokeDashoffset = String((100 - pct).toFixed(2));

    $(`#ring-${id}-val`).textContent = fmtNum(value);
    $(`#ring-${id}-goal`).textContent = `из ${fmtNum(goal)} г`;
    if (card) card.classList.toggle("is-over", value > goal);
  }

  function renderNutrition() {
    const key = state.dates.nutrition;
    const day = state.nutrition[key];
    const entries = day?.entries ?? [];
    const locked = Boolean(day?.closed);
    const totals = nutritionTotals(entries);
    const kcal = Math.round(nutritionKcal(entries));
    const goalKcal = kcalOf(state.goals);
    const today = todayKey();

    $("#nutri-date").textContent = fmtDate(key);
    $("#nutri-sub").textContent = subLine(key);

    $("#nutri-prev").disabled = false;
    $("#nutri-next").disabled = key >= today;
    $("#nutri-today").disabled = key >= today;

    const statusPill = $("#nutri-status");
    statusPill.classList.toggle("is-closed", locked);
    statusPill.querySelector("span").textContent = locked ? "День закрыт" : "День открыт";

    $("#nutri-kcal").textContent = fmtNum(kcal);
    $("#nutri-kcal-goal").textContent = `/ ${fmtNum(goalKcal)} ккал`;

    const barPct = goalKcal > 0 ? Math.min(kcal / goalKcal, 1) * 100 : 0;
    $("#nutri-kcal-bar").style.width = `${barPct.toFixed(2)}%`;

    const note = $("#nutri-kcal-note");
    const diff = goalKcal - kcal;
    if (diff >= 0) {
      note.textContent = `Осталось ${fmtNum(diff)} ккал`;
      note.classList.remove("is-over");
    } else {
      note.textContent = `Перебор на ${fmtNum(Math.abs(diff))} ккал`;
      note.classList.add("is-over");
    }

    setRing("p", totals.p, state.goals.p);
    setRing("c", totals.c, state.goals.c);
    setRing("f", totals.f, state.goals.f);

    $("#goals-summary").textContent =
      `Б ${fmtNum(state.goals.p)} г · У ${fmtNum(state.goals.c)} г · Ж ${fmtNum(state.goals.f)} г`;

    $("#food-count").textContent = String(entries.length);
    const list = $("#food-list");
    if (!entries.length) {
      list.innerHTML = emptyHTML(
        "Пока пусто",
        locked ? "В этот день не было записей." : "Добавьте первый приём пищи за этот день."
      );
    } else {
      list.innerHTML = [...entries]
        .sort((a, b) => a.ts - b.ts)
        .map(
          (entry) => `<div class="row">
            <div class="row-main">
              <span class="row-title">${esc(entry.name)}</span>
              <span class="row-sub">${fmtTime(entry.ts)} · ${fmtNum(entry.kcal)} ккал</span>
            </div>
            <div class="row-chips">${macroChips(entry)}</div>
            ${locked ? "" : `<button class="icon-btn del" data-del-food="${esc(entry.id)}" type="button" title="Удалить запись" aria-label="Удалить запись">${ICON_TRASH}</button>`}
          </div>`
        )
        .join("");
    }

    const totalsMacros = [
      totals.p > 0 ? `<span>Б <b>${fmtNum(totals.p)}</b></span>` : "",
      totals.c > 0 ? `<span>У <b>${fmtNum(totals.c)}</b></span>` : "",
      totals.f > 0 ? `<span>Ж <b>${fmtNum(totals.f)}</b></span>` : "",
    ].filter(Boolean).join("");

    $("#food-totals").innerHTML = entries.length
      ? `<div class="totals-kcal">${fmtNum(kcal)}<small>ккал</small></div>
         ${totalsMacros ? `<div class="totals-macros">${totalsMacros}</div>` : ""}`
      : "";

    ["food-name", "food-kcal", "food-p", "food-c", "food-f", "food-submit"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = locked;
    });

    const foodHint = $("#food-form .form-hint");
    if (foodHint) {
      foodHint.textContent = locked
        ? "День закрыт — откройте его ниже, чтобы изменить записи."
        : "Калории можно ввести вручную — если оставить поле пустым, они посчитаются из БЖУ. Название необязательно.";
    }

    const closeCard = $("#close-card");
    closeCard.classList.toggle("is-closed", locked);
    $("#close-title").textContent = locked ? "День закрыт" : "Завершить день";

    if (locked) {
      const when = day?.closedAt ? ` · ${fmtDateTime(day.closedAt)}` : "";
      $("#close-desc").textContent = `Сохранён в историю${when}. Можно открыть день снова, чтобы исправить записи.`;
      $("#close-actions").innerHTML = `
        <button class="btn ghost sm" data-action="reopen" type="button">Открыть снова</button>
        <button class="btn ghost sm" data-action="history" type="button">История</button>`;
    } else {
      $("#close-desc").textContent = entries.length
        ? "Итоги будут сохранены в историю. После закрытия день нельзя будет редактировать без повторного открытия."
        : "В дневнике пока нет записей. Закрыть пустой день всё равно можно.";
      $("#close-actions").innerHTML =
        `<button class="btn primary" data-action="close" type="button">Закрыть день</button>`;
    }
  }

  /* ---------------- Рендер: силовые ---------------- */

  function renderStrength() {
    const key = state.dates.strength;
    const entries = state.strength[key]?.entries ?? [];
    const today = todayKey();
    const totals = workoutTotals(entries);
    const uniqueExercises = new Set(entries.map((e) => e.name.toLowerCase())).size;

    $("#str-date").textContent = fmtDate(key);
    $("#str-sub").textContent = subLine(key);

    $("#str-prev").disabled = false;
    $("#str-next").disabled = key >= today;
    $("#str-today").disabled = key >= today;

    $("#str-volume").textContent = fmtNum(Math.round(totals.volume));
    $("#str-sets").textContent = fmtNum(totals.sets);
    $("#str-count").textContent = fmtNum(uniqueExercises);
    $("#lift-list-count").textContent = String(entries.length);

    const list = $("#lift-list");
    if (!entries.length) {
      list.innerHTML = emptyHTML("Тренировка пуста", "Добавьте первое упражнение за этот день.");
    } else {
      list.innerHTML = [...entries]
        .sort((a, b) => a.ts - b.ts)
        .map(
          (entry, index) => `<div class="row lift-row">
            <span class="lift-index">${pad(index + 1)}</span>
            <div class="row-main">
              <span class="row-title">${esc(entry.name)}</span>
              <span class="row-sub">${fmtTime(entry.ts)}</span>
            </div>
            <div class="lift-metrics">
              <span class="lift-spec"><b>${fmtNum(entry.weight)}</b> кг <span>×</span> ${entry.sets} <span>×</span> ${entry.reps}</span>
              <span class="lift-vol">${fmtNum(Math.round(entryVolume(entry)))} кг</span>
            </div>
            <button class="icon-btn del" data-del-lift="${esc(entry.id)}" type="button" title="Удалить упражнение" aria-label="Удалить упражнение">${ICON_TRASH}</button>
          </div>`
        )
        .join("");
    }

    $("#lift-totals").innerHTML = entries.length
      ? `<span class="totals-note">Объём: ${fmtNum(Math.round(totals.volume))} кг · ${fmtNum(totals.sets)} ${plural(totals.sets, ["подход", "подхода", "подходов"])}</span>`
      : "";

    const names = new Set();
    Object.values(state.strength).forEach((day) => {
      day.entries.forEach((e) => names.add(e.name));
    });
    $("#lift-names").innerHTML = Array.from(names)
      .sort((a, b) => a.localeCompare(b, "ru"))
      .map((name) => `<option value="${esc(name)}"></option>`)
      .join("");
  }

  /* ---------------- Рендер: история ---------------- */

  function renderDayCard(item) {
    const { key, n, s, hasNutrition, hasWorkout, closed } = item;
    const d = parseKey(key);
    const totals = nutritionTotals(n?.entries ?? []);
    const kcal = Math.round(nutritionKcal(n?.entries ?? []));
    const workout = workoutTotals(s?.entries ?? []);

    const macroParts = [];
    if (totals.p > 0) macroParts.push(`<span class="mm p"><i></i>Б <b>${fmtNum(totals.p)}</b> г</span>`);
    if (totals.c > 0) macroParts.push(`<span class="mm c"><i></i>У <b>${fmtNum(totals.c)}</b> г</span>`);
    if (totals.f > 0) macroParts.push(`<span class="mm f"><i></i>Ж <b>${fmtNum(totals.f)}</b> г</span>`);

    const nutritionBlock = hasNutrition
      ? `<div class="day-macros">
          ${macroParts.join("")}
          <span class="kcal-badge">${fmtNum(kcal)} ккал</span>
        </div>`
      : "";

    const workoutBlock = hasWorkout
      ? `<div class="day-lifts">
          ${[...s.entries]
            .sort((a, b) => a.ts - b.ts)
            .map(
              (entry) => `<div class="day-lift">
                <span>${esc(entry.name)}</span>
                <b>${liftSpec(entry)}</b>
              </div>`
            )
            .join("")}
          <div class="day-lift-total">Объём: ${fmtNum(Math.round(workout.volume))} кг · ${fmtNum(workout.sets)} ${plural(workout.sets, ["подход", "подхода", "подходов"])}</div>
        </div>`
      : "";

    return `<article class="card day-card${closed ? " is-closed" : ""}">
      <div class="day-date">
        <strong>${pad(d.getDate())}</strong>
        <span>${MONTHS_SHORT[d.getMonth()]}</span>
      </div>
      <div class="day-body">
        <div class="day-head">
          <div>
            <h3>${fmtDate(key)}</h3>
            <p>${weekdayOf(key)}</p>
          </div>
          <div class="day-badges">
            ${closed
              ? `<span class="badge done">Закрыт</span>`
              : hasNutrition
                ? `<span class="badge open">Не закрыт</span>`
                : ""}
            ${hasWorkout ? `<span class="badge gym">Тренировка</span>` : ""}
            <button class="icon-btn del" data-del-day="${key}" type="button" title="Удалить день" aria-label="Удалить день">${ICON_TRASH}</button>
          </div>
        </div>
        ${nutritionBlock}
        ${workoutBlock}
        ${closed
          ? `<div class="day-actions"><button class="link-btn" data-reopen-day="${key}" type="button">Редактировать день</button></div>`
          : ""}
      </div>
    </article>`;
  }

  function renderHistory() {
    const closedCount = Object.values(state.nutrition).filter((day) => day.closed).length;
    const workoutDays = Object.values(state.strength).filter((day) => day.entries.length > 0).length;
    const totalVolume = Object.values(state.strength).reduce(
      (sum, day) => sum + workoutTotals(day.entries).volume,
      0
    );

    $("#hist-closed").textContent = fmtNum(closedCount);
    $("#hist-workouts").textContent = fmtNum(workoutDays);
    $("#hist-streak").textContent = fmtNum(computeStreak());
    $("#hist-volume").textContent = fmtNum(Math.round(totalVolume));

    $$(".filters .chip").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.filter === state.filter);
    });

    const items = historyItems();
    $("#hist-count").textContent = items.length
      ? `${items.length} ${plural(items.length, ["день", "дня", "дней"])}`
      : "";

    const list = $("#history-list");
    if (!items.length) {
      const text =
        state.filter === "nutrition"
          ? "Нет дней с записями питания."
          : state.filter === "strength"
            ? "Нет дней с тренировками. Добавьте упражнения во вкладке «Силовые»."
            : "История пуста. Начните с дневника питания или добавьте тренировку.";
      list.innerHTML = `<div class="card empty-card">${emptyHTML(
        state.filter === "all" ? "Здесь появится история" : "Ничего не найдено",
        text
      )}</div>`;
    } else {
      list.innerHTML = items.map(renderDayCard).join("");
    }
  }

  function renderAll() {
    renderNutrition();
    renderStrength();
    renderHistory();
  }

  /* ---------------- Вкладки ---------------- */

  function setTab(tab) {
    $$(".tab").forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    $$(".panel").forEach((panel) => {
      panel.hidden = panel.id !== `panel-${tab}`;
    });

    if (tab === "nutrition") renderNutrition();
    if (tab === "strength") renderStrength();
    if (tab === "history") renderHistory();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  $$(".tab").forEach((btn) => {
    btn.addEventListener("click", () => setTab(btn.dataset.tab));
  });

  $("#brand").addEventListener("click", (event) => {
    event.preventDefault();
    setTab("nutrition");
  });

  /* ---------------- Питание: действия ---------------- */

  function ensureNutrition(key) {
    if (!state.nutrition[key]) {
      state.nutrition[key] = { entries: [], closed: false, closedAt: null };
    }
    return state.nutrition[key];
  }

  $("#food-form").addEventListener("submit", (event) => {
    event.preventDefault();

    const key = state.dates.nutrition;
    const existing = state.nutrition[key];
    if (existing?.closed) {
      toast("День закрыт. Откройте его, чтобы вносить изменения", true);
      return;
    }

    const p = readNum($("#food-p"));
    const c = readNum($("#food-c"));
    const f = readNum($("#food-f"));
    const manualKcal = readNum($("#food-kcal"));
    const kcal = manualKcal > 0
      ? Math.round(manualKcal)
      : Math.round(p * 4 + c * 4 + f * 9);

    if (kcal <= 0) {
      toast("Укажите калории или хотя бы один макронутриент", true);
      $("#food-kcal").focus();
      return;
    }

    const name = $("#food-name").value.trim() || "Приём пищи";
    const day = ensureNutrition(key);

    day.entries.push({ id: uid(), name, p, c, f, kcal, ts: Date.now() });
    saveJSON(LS.nutrition, state.nutrition);
    renderNutrition();
    renderHistory();

    event.currentTarget.reset();
    $("#food-kcal").focus();
    toast("Добавлено в дневник");
  });

  $("#food-list").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-del-food]");
    if (!btn) return;

    const key = state.dates.nutrition;
    const day = state.nutrition[key];
    if (!day) return;
    if (day.closed) {
      toast("День закрыт. Откройте его, чтобы удалить запись", true);
      return;
    }

    const id = btn.dataset.delFood;
    day.entries = day.entries.filter((entry) => entry.id !== id);

    if (!day.entries.length && !day.closed) delete state.nutrition[key];

    saveJSON(LS.nutrition, state.nutrition);
    renderNutrition();
    renderHistory();
    toast("Запись удалена");
  });

  function openGoalsForm() {
    $("#goal-p").value = state.goals.p;
    $("#goal-c").value = state.goals.c;
    $("#goal-f").value = state.goals.f;
    $("#goals-form").hidden = false;
    $("#goals-toggle").textContent = "Свернуть";
    $("#goal-p").focus();
    $("#goal-p").select();
  }

  function closeGoalsForm() {
    $("#goals-form").hidden = true;
    $("#goals-toggle").textContent = "Изменить";
  }

  $("#goals-toggle").addEventListener("click", () => {
    if ($("#goals-form").hidden) openGoalsForm();
    else closeGoalsForm();
  });

  $("#goals-cancel").addEventListener("click", closeGoalsForm);

  $("#goals-form").addEventListener("submit", (event) => {
    event.preventDefault();

    const p = Math.round(readNum($("#goal-p")));
    const c = Math.round(readNum($("#goal-c")));
    const f = Math.round(readNum($("#goal-f")));

    if (p < 1 || c < 1 || f < 1) {
      toast("Нормы должны быть больше нуля", true);
      return;
    }

    state.goals = { p, c, f };
    saveJSON(LS.goals, state.goals);
    closeGoalsForm();
    renderNutrition();
    toast("Дневные нормы обновлены");
  });

  async function closeDay() {
    const key = state.dates.nutrition;
    const day = ensureNutrition(key);

    if (day.closed) return;

    const totals = nutritionTotals(day.entries);
    const kcal = Math.round(nutritionKcal(day.entries));
    const macrosText = [
      totals.p > 0 ? `Б ${fmtNum(totals.p)}` : "",
      totals.c > 0 ? `У ${fmtNum(totals.c)}` : "",
      totals.f > 0 ? `Ж ${fmtNum(totals.f)}` : "",
    ].filter(Boolean).join(" · ");

    const message = day.entries.length
      ? `Итог дня: ${fmtNum(kcal)} ккал${macrosText ? ` (${macrosText})` : ""}. День будет сохранён в историю.`
      : "В дневнике нет записей. Всё равно закрыть день?";

    const ok = await askConfirm({
      title: "Закрыть день?",
      message,
      confirmText: "Закрыть день",
    });

    if (!ok) return;

    day.closed = true;
    day.closedAt = Date.now();
    saveJSON(LS.nutrition, state.nutrition);
    renderNutrition();
    renderHistory();
    toast("День закрыт и сохранён в историю");
  }

  function reopenDay(key) {
    const day = state.nutrition[key];
    if (!day) return;

    day.closed = false;
    day.closedAt = null;

    if (!day.entries.length) delete state.nutrition[key];

    saveJSON(LS.nutrition, state.nutrition);
    state.dates.nutrition = key;
    setTab("nutrition");
    renderHistory();
    toast("День открыт для редактирования");
  }

  $("#close-actions").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    if (action === "close") closeDay();
    if (action === "reopen") reopenDay(state.dates.nutrition);
    if (action === "history") setTab("history");
  });

  $("#nutri-prev").addEventListener("click", () => {
    state.dates.nutrition = shiftKey(state.dates.nutrition, -1);
    renderNutrition();
  });

  $("#nutri-next").addEventListener("click", () => {
    if (state.dates.nutrition >= todayKey()) return;
    state.dates.nutrition = shiftKey(state.dates.nutrition, 1);
    renderNutrition();
  });

  $("#nutri-today").addEventListener("click", () => {
    state.dates.nutrition = todayKey();
    renderNutrition();
  });

  /* ---------------- Силовые: действия ---------------- */

  function ensureStrength(key) {
    if (!state.strength[key]) state.strength[key] = { entries: [] };
    return state.strength[key];
  }

  $("#lift-form").addEventListener("submit", (event) => {
    event.preventDefault();

    const name = $("#lift-name").value.trim();
    if (!name) {
      toast("Введите название упражнения", true);
      $("#lift-name").focus();
      return;
    }

    const weight = readNum($("#lift-weight"));
    const sets = Math.max(1, Math.round(readNum($("#lift-sets")) || 1));
    const reps = Math.max(1, Math.round(readNum($("#lift-reps")) || 1));
    const key = state.dates.strength;
    const day = ensureStrength(key);

    day.entries.push({ id: uid(), name, weight, sets, reps, ts: Date.now() });
    saveJSON(LS.strength, state.strength);
    renderStrength();
    renderHistory();

    event.currentTarget.reset();
    $("#lift-name").focus();
    toast("Упражнение добавлено");
  });

  $("#lift-list").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-del-lift]");
    if (!btn) return;

    const key = state.dates.strength;
    const day = state.strength[key];
    if (!day) return;

    day.entries = day.entries.filter((entry) => entry.id !== btn.dataset.delLift);
    if (!day.entries.length) delete state.strength[key];

    saveJSON(LS.strength, state.strength);
    renderStrength();
    renderHistory();
    toast("Упражнение удалено");
  });

  $("#str-prev").addEventListener("click", () => {
    state.dates.strength = shiftKey(state.dates.strength, -1);
    renderStrength();
  });

  $("#str-next").addEventListener("click", () => {
    if (state.dates.strength >= todayKey()) return;
    state.dates.strength = shiftKey(state.dates.strength, 1);
    renderStrength();
  });

  $("#str-today").addEventListener("click", () => {
    state.dates.strength = todayKey();
    renderStrength();
  });

  /* ---------------- История: действия ---------------- */

  $$(".filters .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.filter;
      renderHistory();
    });
  });

  async function deleteDay(key) {
    const ok = await askConfirm({
      title: "Удалить день?",
      message: `Все записи питания и тренировок за ${fmtDate(key)} будут удалены безвозвратно.`,
      confirmText: "Удалить",
      danger: true,
    });
    if (!ok) return;

    delete state.nutrition[key];
    delete state.strength[key];
    saveJSON(LS.nutrition, state.nutrition);
    saveJSON(LS.strength, state.strength);
    renderAll();
    toast("День удалён из истории");
  }

  $("#history-list").addEventListener("click", (event) => {
    const delBtn = event.target.closest("[data-del-day]");
    if (delBtn) {
      deleteDay(delBtn.dataset.delDay);
      return;
    }

    const reopenBtn = event.target.closest("[data-reopen-day]");
    if (reopenBtn) reopenDay(reopenBtn.dataset.reopenDay);
  });

  /* ---------------- Экспорт / импорт / сброс ---------------- */

  function exportData() {
    const payload = {
      app: "forge-tracker",
      version: 1,
      exportedAt: new Date().toISOString(),
      goals: state.goals,
      nutrition: state.nutrition,
      strength: state.strength,
    };

    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `forge-backup-${todayKey()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Резервная копия скачана");
    } catch {
      toast("Не удалось создать файл", true);
    }
  }

  $("#export-btn").addEventListener("click", exportData);
  $("#import-btn").addEventListener("click", () => $("#import-file").click());

  $("#import-file").addEventListener("change", async (event) => {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;

    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      toast("Не удалось прочитать JSON-файл", true);
      return;
    }

    if (
      !data || typeof data !== "object" ||
      !data.nutrition || typeof data.nutrition !== "object" ||
      !data.strength || typeof data.strength !== "object"
    ) {
      toast("Неверный формат резервной копии", true);
      return;
    }

    const ok = await askConfirm({
      title: "Импортировать данные?",
      message: "Текущие записи будут заменены содержимым файла. Это действие нельзя отменить.",
      confirmText: "Импортировать",
      danger: true,
    });
    if (!ok) return;

    state.nutrition = normalizeNutrition(data.nutrition);
    state.strength = normalizeStrength(data.strength);

    if (
      data.goals && typeof data.goals === "object" &&
      Number(data.goals.p) > 0 && Number(data.goals.c) > 0 && Number(data.goals.f) > 0
    ) {
      state.goals = {
        p: Math.round(Number(data.goals.p)),
        c: Math.round(Number(data.goals.c)),
        f: Math.round(Number(data.goals.f)),
      };
    }

    state.dates.nutrition = todayKey();
    state.dates.strength = todayKey();

    saveJSON(LS.nutrition, state.nutrition);
    saveJSON(LS.strength, state.strength);
    saveJSON(LS.goals, state.goals);
    renderAll();
    toast("Данные импортированы");
  });

  $("#reset-btn").addEventListener("click", async () => {
    const ok = await askConfirm({
      title: "Сбросить все данные?",
      message: "Питание, тренировки, история и нормы будут удалены из этого браузера. Рекомендуем сначала сделать экспорт.",
      confirmText: "Сбросить всё",
      danger: true,
    });
    if (!ok) return;

    try {
      localStorage.removeItem(LS.nutrition);
      localStorage.removeItem(LS.strength);
      localStorage.removeItem(LS.goals);
    } catch {
      // ничего не делаем — состояние всё равно очистим
    }

    state.goals = { ...DEFAULT_GOALS };
    state.nutrition = {};
    state.strength = {};
    state.dates.nutrition = todayKey();
    state.dates.strength = todayKey();
    state.filter = "all";
    closeGoalsForm();
    renderAll();
    toast("Все данные удалены");
  });

  /* ---------------- Диалог подтверждения ---------------- */

  const confirmDialog = $("#confirm-dialog");

  $("#confirm-ok").addEventListener("click", () => {
    confirmDialog.returnValue = "ok";
    confirmDialog.close();
  });

  $("#confirm-cancel").addEventListener("click", () => {
    confirmDialog.returnValue = "cancel";
    confirmDialog.close();
  });

  confirmDialog.addEventListener("close", () => {
    const resolve = confirmResolver;
    confirmResolver = null;
    if (resolve) resolve(confirmDialog.returnValue === "ok");
  });

  confirmDialog.addEventListener("click", (event) => {
    if (event.target === confirmDialog) {
      confirmDialog.returnValue = "cancel";
      confirmDialog.close();
    }
  });

  /* ---------------- Смена суток / синхронизация ---------------- */

  function checkDayRollover() {
    const now = todayKey();
    if (now === currentDay) return;

    const previous = currentDay;
    currentDay = now;

    if (state.dates.nutrition === previous) state.dates.nutrition = now;
    if (state.dates.strength === previous) state.dates.strength = now;
    renderAll();
  }

  window.setInterval(checkDayRollover, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkDayRollover();
  });
  window.addEventListener("focus", checkDayRollover);

  window.addEventListener("storage", (event) => {
    if (!event.key || !Object.values(LS).includes(event.key)) return;

    state.goals = loadGoals();
    state.nutrition = normalizeNutrition(loadJSON(LS.nutrition));
    state.strength = normalizeStrength(loadJSON(LS.strength));
    renderAll();
  });

  /* ---------------- Старт ---------------- */

  renderAll();
})();
