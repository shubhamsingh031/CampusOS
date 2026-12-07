/* =========================================================
   CAMPUSOS | Student Workspace
   Client-side app: localStorage, tasks, notes, planner & Gemini
   ========================================================= */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const STORE = "campusos.v1";
  const AUTH_ACCOUNTS = "campusos.accounts";
  const AUTH_SESSION = "campusos.session";
  const defaults = {
    name: "Student",
    theme: "dark",
    tasks: [],
    notes: [],
    focusMinutes: 0,
    focusSessions: 0,
    focusLog: [],
    events: [
      { title: "Vibe Code 1.0", type: "Hackathon", date: "8–9 Dec 2026", description: "Build an AI-powered web experience with a team." },
      { title: "Tech Talk: AI in Practice", type: "Workshop", date: "12 Dec 2026", description: "Explore practical applications of machine learning." },
      { title: "Project Showcase", type: "Community", date: "18 Dec 2026", description: "Share your work, get feedback and meet builders." }
    ],
    members: [
      { name: "Aarav", course: "CSE · Web development", skills: ["HTML", "CSS", "JavaScript"], looking: "Frontend project" },
      { name: "Mira", course: "CSE · AI/ML", skills: ["Python", "ML", "Data"], looking: "AI project" },
      { name: "Rohan", course: "ECE · Hardware", skills: ["Arduino", "IoT", "C"], looking: "IoT collaboration" }
    ]
  };

  let state = loadState();
  let toastTimer;
  let modalReturnFocus = null;

  function loadState() {
    try {
      const stored = localStorage.getItem(STORE);
      const saved = stored ? JSON.parse(stored) : {};
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new Error("Invalid workspace state");
      const cleanDefaults = JSON.parse(JSON.stringify(defaults));
      return { ...cleanDefaults, ...saved,
        name: typeof saved.name === "string" && saved.name.trim() ? saved.name.trim().slice(0, 40) : "Student",
        tasks: Array.isArray(saved.tasks) ? saved.tasks : [],
        notes: Array.isArray(saved.notes) ? saved.notes : [],
        focusMinutes: Number.isFinite(Number(saved.focusMinutes)) ? Number(saved.focusMinutes) : 0,
        focusSessions: Number.isFinite(Number(saved.focusSessions)) ? Number(saved.focusSessions) : 0,
        focusLog: Array.isArray(saved.focusLog) ? saved.focusLog : [],
        events: Array.isArray(saved.events) ? saved.events : defaults.events,
        members: Array.isArray(saved.members) ? saved.members : defaults.members
      };
    } catch {
      return JSON.parse(JSON.stringify(defaults));
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch {
      showToast("Changes could not be saved because browser storage is unavailable");
    }
    renderDashboard();
    renderTasks();
    renderNotes();
    renderEvents();
    renderCommunity();
    renderAnalytics();
    renderCalendar();
    renderFocusStats();
  }

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function createId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function simpleHash(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `demo-${(hash >>> 0).toString(16)}`;
  }

  async function hashPassword(value) {
    if (globalThis.crypto?.subtle && globalThis.TextEncoder) {
      try {
        const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
        return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
      } catch {
        return simpleHash(value);
      }
    }
    return simpleHash(value);
  }

  function readAccounts() {
    try {
      const accounts = JSON.parse(localStorage.getItem(AUTH_ACCOUNTS) || "[]");
      return Array.isArray(accounts) ? accounts : [];
    } catch {
      return [];
    }
  }

  function readSession() {
    try {
      const session = JSON.parse(sessionStorage.getItem(AUTH_SESSION) || "null");
      return session && typeof session === "object" ? session : null;
    } catch {
      return null;
    }
  }

  function setAuthenticatedSession(session) {
    try {
      sessionStorage.setItem(AUTH_SESSION, JSON.stringify(session));
    } catch {
      showToast("Browser session storage is unavailable");
    }
    if (session.name) {
      state.name = session.name;
      save();
    }
    document.body.classList.add("authenticated");
  }

  function logout() {
    try {
      sessionStorage.removeItem(AUTH_SESSION);
    } catch {}
    document.body.classList.remove("authenticated");
    $("#authEmail").value = "";
    $("#authPassword").value = "";
    $("#authError").textContent = "";
    closeModal();
  }

  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function todayISO() {
    const d = new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function niceDate(date) {
    if (!date) return "No deadline";
    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return "No deadline";
    return parsed.toLocaleDateString(undefined, {
      day: "numeric", month: "short", year: "numeric"
    });
  }

  function updateProfile() {
    $("#profileName").textContent = state.name;
    $("#welcomeName").textContent = state.name;
    $("#topAvatar").textContent = (state.name.trim()[0] || "S").toUpperCase();
    $(".user-profile .avatar").textContent = (state.name.trim()[0] || "S").toUpperCase();
    $("#todayLabel").textContent = new Date().toLocaleDateString(undefined, {
      weekday: "long", month: "long", day: "numeric"
    }).toUpperCase() + " · YOUR NEXT CHAPTER STARTS HERE";
  }

  function navigate(page) {
    const target = $(`#page-${page}`);
    if (!target) return;
    $$(".page").forEach(el => el.classList.toggle("active", el === target));
    $$(".nav-item[data-page]").forEach(el => {
      const active = el.dataset.page === page;
      el.classList.toggle("active", active);
      if (active) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    const labels = {
      dashboard: "Overview", assistant: "AI Assistant", planner: "Study planner",
      tasks: "Tasks", notes: "Smart notes", quiz: "AI Quiz Generator",
      focus: "Focus mode", analytics: "Analytics", events: "Events",
      community: "Community", calendar: "Academic calendar", copilot: "Academic Copilot"
    };
    $("#currentSection").textContent = labels[page] || "Overview";
    document.title = `${labels[page] || "CampusOS"} | CampusOS`;
    if (history.replaceState) history.replaceState(null, "", `#${page}`);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setSidebarOpen(open) {
    $("#sidebar").classList.toggle("open", open);
    const menuButton = $("#mobileMenu");
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menuButton.textContent = open ? "×" : "☰";
  }

  function openModal(title, content) {
    modalReturnFocus = document.activeElement;
    $("#modalTitle").textContent = title;
    $("#modalBody").innerHTML = content;
    $("#modalBackdrop").classList.add("open");
    $("#modalBackdrop").setAttribute("aria-hidden", "false");
    setTimeout(() => {
      if ($("#modalBackdrop").classList.contains("open")) {
        const firstField = $("#modalBody input, #modalBody textarea, #modalBody select");
        (firstField || $("#closeModal")).focus();
      }
    }, 50);
  }

  function closeModal() {
    $("#modalBackdrop").classList.remove("open");
    $("#modalBackdrop").setAttribute("aria-hidden", "true");
    $("#modalBody").innerHTML = "";
    if (modalReturnFocus?.isConnected) modalReturnFocus.focus();
    modalReturnFocus = null;
  }

  function taskForm(task = null) {
    openModal(task ? "Edit task" : "Add a task", `
      <form id="taskForm">
        <div class="modal-field"><label for="taskTitle">Task title</label><input id="taskTitle" required maxlength="100" placeholder="e.g. Complete physics assignment" value="${escapeHTML(task?.title || "")}"></div>
        <div class="modal-field"><label for="taskSubject">Subject / category</label><input id="taskSubject" maxlength="50" placeholder="e.g. Engineering Physics" value="${escapeHTML(task?.subject || "")}"></div>
        <div class="form-two">
          <div class="modal-field"><label for="taskDate">Deadline</label><input id="taskDate" type="date" value="${escapeHTML(task?.date || "")}"></div>
          <div class="modal-field"><label for="taskPriority">Priority</label><select id="taskPriority"><option ${task?.priority === "Low" ? "selected" : ""}>Low</option><option ${!task || task.priority === "Medium" ? "selected" : ""}>Medium</option><option ${task?.priority === "High" ? "selected" : ""}>High</option></select></div>
        </div>
        <div class="modal-actions"><button type="button" class="button button-secondary" data-close>Cancel</button><button class="button button-primary" type="submit">Save task</button></div>
      </form>`);
    $("#taskForm").addEventListener("submit", e => {
      e.preventDefault();
      const title = $("#taskTitle").value.trim();
      if (!title) return showToast("Enter a task title");
      const data = {
        id: task?.id || createId(),
        title,
        subject: $("#taskSubject").value.trim(),
        date: $("#taskDate").value,
        priority: $("#taskPriority").value,
        done: task?.done || false
      };
      if (task) state.tasks = state.tasks.map(t => t.id === task.id ? data : t);
      else state.tasks.unshift(data);
      save(); closeModal(); showToast(task ? "Task updated" : "Task added to your list");
    });
  }

  function noteForm(note = null) {
    openModal(note ? "Edit note" : "Create a note", `
      <form id="noteForm">
        <div class="modal-field"><label for="noteTitle">Title</label><input id="noteTitle" required maxlength="90" placeholder="Give your note a title" value="${escapeHTML(note?.title || "")}"></div>
        <div class="modal-field"><label for="noteBody">Your notes</label><textarea id="noteBody" required maxlength="12000" placeholder="Write down the important things...">${escapeHTML(note?.body || "")}</textarea></div>
        <div class="modal-field"><label for="noteTag">Subject / tag</label><input id="noteTag" maxlength="35" placeholder="e.g. Mathematics" value="${escapeHTML(note?.tag || "")}"></div>
        <div class="modal-actions"><button type="button" class="button button-secondary" data-close>Cancel</button><button class="button button-primary" type="submit">Save note</button></div>
      </form>`);
    $("#noteForm").addEventListener("submit", e => {
      e.preventDefault();
      const title = $("#noteTitle").value.trim();
      const body = $("#noteBody").value.trim();
      if (!title) return showToast("Enter a note title");
      if (!body) return showToast("Write something in your note");
      const data = { id: note?.id || createId(), title, body, tag: $("#noteTag").value.trim(), updated: new Date().toISOString() };
      if (note) state.notes = state.notes.map(n => n.id === note.id ? data : n);
      else state.notes.unshift(data);
      save(); closeModal(); showToast(note ? "Note updated" : "Note saved");
    });
  }

  function renderDashboard() {
    const done = state.tasks.filter(t => t.done).length;
    const pending = state.tasks.length - done;
    const rate = state.tasks.length ? Math.round(done / state.tasks.length * 100) : 0;
    $("#statCompleted").textContent = done;
    $("#statPending").textContent = pending;
    $("#statNotes").textContent = state.notes.length;
    $("#statEvents").textContent = state.events.length;
    $("#statTaskRate").textContent = `${rate}%`;
    $("#taskProgressBar").style.width = `${rate}%`;

    const upcoming = state.tasks.filter(t => !t.done).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999")).slice(0, 4);
    $("#dashboardTaskList").innerHTML = upcoming.length ? upcoming.map(taskMarkup).join("") :
      `<div class="empty-inline">You're all clear. Add a task to plan your next move.</div>`;
    $("#dashboardEvents").innerHTML = state.events.slice(0, 3).map((event, i) => {
      const date = event.date || "Campus";
      return `<div class="event-row"><div class="date-tile"><b>${i + 1}</b><small>EVENT</small></div><div><strong>${escapeHTML(event.title)}</strong><small>${escapeHTML(date)} · ${escapeHTML(event.type || "Campus")}</small></div></div>`;
    }).join("") || `<div class="empty-inline">No events yet.</div>`;
  }

  function taskMarkup(task) {
    const overdue = task.date && task.date < todayISO() && !task.done;
    return `<div class="task-row ${task.done ? "is-done" : ""}">
      <input class="task-check" type="checkbox" aria-label="Mark ${escapeHTML(task.title)} complete" data-task-check="${task.id}" ${task.done ? "checked" : ""}>
      <div class="task-row-content"><strong>${escapeHTML(task.title)}</strong><small class="${overdue ? "overdue" : ""}">${escapeHTML(task.subject || "Personal")} · ${overdue ? "Overdue · " : ""}${niceDate(task.date)}</small></div>
      <span class="priority priority-${(task.priority || "medium").toLowerCase()}">${escapeHTML(task.priority || "Medium")}</span>
      <button class="task-delete" data-task-edit="${task.id}" title="Edit task" aria-label="Edit task">✎</button>
      <button class="task-delete" data-task-delete="${task.id}" title="Delete task" aria-label="Delete task">×</button>
    </div>`;
  }

  function renderTasks() {
    const filter = $("#taskFilter")?.value || "all";
    const filtered = state.tasks.filter(t => filter === "all" || (filter === "done" ? t.done : !t.done));
    $("#allTaskList").innerHTML = filtered.length ? filtered.map(taskMarkup).join("") :
      `<div class="empty-inline">${filter === "done" ? "No completed tasks yet." : "Nothing here right now. Add a task and make a start."}</div>`;
    $("#taskTotal").textContent = state.tasks.length;
    $("#taskOpen").textContent = state.tasks.filter(t => !t.done).length;
    $("#taskDone").textContent = state.tasks.filter(t => t.done).length;
  }

  function renderNotes() {
    const query = ($("#noteSearch")?.value || "").toLowerCase().trim();
    const notes = state.notes.filter(n => `${n.title} ${n.body} ${n.tag}`.toLowerCase().includes(query));
    $("#noteCount").textContent = `${state.notes.length} NOTE${state.notes.length === 1 ? "" : "S"}`;
    $("#notesGrid").innerHTML = notes.length ? notes.map(note => `
      <article class="note-card">
        <h3>${escapeHTML(note.title)}</h3><p>${escapeHTML(note.body)}</p>
        <div class="note-card-footer"><small>${escapeHTML(note.tag || "General")} · ${new Date(note.updated || Date.now()).toLocaleDateString()}</small>
          <div class="note-actions"><button class="tiny-button" data-note-ai="${note.id}">AI study</button><button class="tiny-button" data-note-edit="${note.id}">Edit</button><button class="tiny-button" data-note-delete="${note.id}">Delete</button></div>
        </div>
      </article>`).join("") : `<div class="empty-inline">${query ? "No notes match your search." : "Your notes space is ready. Create your first note."}</div>`;
  }

  function renderEvents() {
    $("#eventCards").innerHTML = state.events.map((event, i) => `
      <article class="event-card"><span class="event-type">${escapeHTML(event.type || "CAMPUS EVENT")}</span>
        <h3>${escapeHTML(event.title)}</h3><p>${escapeHTML(event.description || "A campus opportunity to learn and connect.")}</p>
        <small>◷ ${escapeHTML(parseCalendarDate(event.date) ? niceDate(event.date) : event.date || "Date to be announced")}</small>
      </article>`).join("");
  }

  function renderCommunity() {
    $("#communityGrid").innerHTML = state.members.map(member => `
      <article class="member-card"><div class="member-avatar">${escapeHTML((member.name || "?")[0].toUpperCase())}</div>
        <h3>${escapeHTML(member.name)}</h3><p>${escapeHTML(member.course || "Campus member")}<br>${escapeHTML(member.looking || "")}</p>
        <div class="skill-list">${(member.skills || []).map(skill => `<span class="skill-chip">${escapeHTML(skill)}</span>`).join("")}</div>
      </article>`).join("");
  }

  function addEvent() {
    openModal("Add campus event", `<form id="eventForm">
      <div class="modal-field"><label for="eventTitle">Event name</label><input id="eventTitle" required maxlength="90"></div>
      <div class="modal-field"><label for="eventType">Category</label><input id="eventType" placeholder="Workshop, hackathon, seminar..."></div>
      <div class="modal-field"><label for="eventDate">Date</label><input id="eventDate" type="date"></div>
      <div class="modal-field"><label for="eventDescription">Description</label><textarea id="eventDescription"></textarea></div>
      <div class="modal-actions"><button type="button" class="button button-secondary" data-close>Cancel</button><button class="button button-primary">Add event</button></div>
    </form>`);
    $("#eventForm").addEventListener("submit", e => {
      e.preventDefault();
      const title = $("#eventTitle").value.trim();
      if (!title) return showToast("Enter an event name");
      state.events.push({ title, type: $("#eventType").value.trim() || "Campus event", date: $("#eventDate").value, description: $("#eventDescription").value.trim() });
      save(); closeModal(); showToast("Event added");
    });
  }

  function addMember() {
    openModal("Create community profile", `<form id="memberForm">
      <div class="modal-field"><label for="memberName">Your name</label><input id="memberName" required maxlength="50" value="${escapeHTML(state.name)}"></div>
      <div class="modal-field"><label for="memberCourse">Course / area</label><input id="memberCourse" placeholder="e.g. CSE · AIML"></div>
      <div class="modal-field"><label for="memberSkills">Skills (comma separated)</label><input id="memberSkills" placeholder="JavaScript, Python, UI design"></div>
      <div class="modal-field"><label for="memberLooking">What would you like to build?</label><input id="memberLooking" placeholder="e.g. A student productivity app"></div>
      <div class="modal-actions"><button type="button" class="button button-secondary" data-close>Cancel</button><button class="button button-primary">Save profile</button></div>
    </form>`);
    $("#memberForm").addEventListener("submit", e => {
      e.preventDefault();
      const name = $("#memberName").value.trim();
      if (!name) return showToast("Enter your name");
      state.members.unshift({ name, course: $("#memberCourse").value.trim() || "Campus member", skills: $("#memberSkills").value.split(",").map(x => x.trim()).filter(Boolean), looking: $("#memberLooking").value.trim() });
      save(); closeModal(); showToast("Your profile is live on this device");
    });
  }

  function settingsModal() {
    openModal("AI & workspace settings", `
      <form id="settingsForm">
        <div class="modal-field"><label for="settingsName">Display name</label><input id="settingsName" maxlength="40" value="${escapeHTML(state.name)}"></div>
        <div class="modal-field"><label for="geminiKey">Gemini API key</label><input id="geminiKey" type="password" autocomplete="off" placeholder="Paste your Google AI Studio API key">
          <div class="field-help">Optional. The key is stored only in this browser's local storage and sent to Google's Gemini API when you use AI features. Do not use a key on a shared device. For a public deployment, use a secure backend instead.</div></div>
        <div class="modal-field"><label for="geminiModel">Gemini model</label><select id="geminiModel"><option value="gemini-2.5-flash">Gemini 2.5 Flash</option><option value="gemini-2.0-flash">Gemini 2.0 Flash</option></select></div>
        <div class="modal-actions"><button type="button" class="button button-secondary" id="logoutButton">Log out</button><button type="button" class="button button-secondary" data-close>Cancel</button><button class="button button-primary">Save settings</button></div>
      </form>`);
    $("#geminiKey").value = localStorage.getItem("campusos.geminiKey") || "";
    $("#geminiModel").value = localStorage.getItem("campusos.geminiModel") || "gemini-2.5-flash";
    $("#settingsForm").addEventListener("submit", e => {
      e.preventDefault();
      state.name = $("#settingsName").value.trim() || "Student";
      const key = $("#geminiKey").value.trim();
      try {
        if (key) localStorage.setItem("campusos.geminiKey", key);
        else localStorage.removeItem("campusos.geminiKey");
        localStorage.setItem("campusos.geminiModel", $("#geminiModel").value);
      } catch {
        closeModal();
        return showToast("Browser storage is unavailable. Settings could not be saved.");
      }
      save(); updateProfile(); updateAIStatus(); closeModal(); showToast("Settings saved on this device");
    });
  }

  function updateAIStatus() {
    const connected = Boolean(localStorage.getItem("campusos.geminiKey"));
    $("#aiStatus").textContent = connected ? "Gemini connected" : "Local mode";
    $("#chatStatus").textContent = connected ? "Gemini ready" : "Local assistant ready";
    $("#chatProvider").textContent = connected ? "Powered by Gemini" : "Local assistant";
    $("#topStatusDot").classList.toggle("connected", connected);
  }

  async function askGemini(prompt, system = "You are Campus AI, a friendly and accurate engineering college study assistant. Explain clearly, use examples, and structure answers for learning.") {
    const key = localStorage.getItem("campusos.geminiKey");
    if (!key) return null;
    const model = localStorage.getItem("campusos.geminiModel") || "gemini-2.5-flash";
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.65, maxOutputTokens: 3200 } })
      });
      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error(`Gemini returned an invalid response (${response.status})`);
      }
      if (!response.ok) throw new Error(data.error?.message || `Gemini request failed (${response.status})`);
      return data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n").trim() || "I couldn't generate a response. Please try again.";
    } catch (error) {
      if (error instanceof TypeError) throw new Error("Network request failed. Check your internet connection.");
      throw error;
    }
  }

  function addMessage(text, who = "assistant") {
    const wrap = document.createElement("div");
    wrap.className = who === "user" ? "user-message" : "assistant-message";
    const avatar = document.createElement("div");
    avatar.className = who === "user" ? "message-avatar" : "message-avatar";
    avatar.textContent = who === "user" ? (state.name[0] || "S").toUpperCase() : "✦";
    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    const p = document.createElement("p");
    p.textContent = text;
    bubble.appendChild(p);
    wrap.append(avatar, bubble);
    $("#chatMessages").appendChild(wrap);
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
    return wrap;
  }

  function localAnswer(question) {
    const q = question.toLowerCase();
    if (/photoelectric/.test(q)) return "The photoelectric effect is the emission of electrons from a material when light of sufficiently high frequency falls on it. Each photon carries energy E = hf. Some energy releases the electron (work function φ), and the remainder becomes kinetic energy: Kmax = hf − φ. Increasing intensity increases the number of emitted electrons, while frequency controls their maximum kinetic energy.";
    if (/\b(c|programming|loop|array|pointer)\b/.test(q)) return "A good way to learn programming is to work in small steps: understand the concept, trace a tiny example, write the code yourself, then change the input and predict the output. Tell me the exact C topic or paste your code and I'll walk through it step by step.";
    if (/study|revision|plan|roadmap/.test(q)) return "Try this focused study cycle: 1) 10 minutes to list the exact topics, 2) 40 minutes learning one topic, 3) 20 minutes solving questions without looking, 4) 10 minutes checking mistakes. Repeat, then finish with a short closed-book recall session. Share your subjects and deadline for a tailored plan.";
    return "I'm in local mode, so I can help with a few built-in study prompts, but I need a Gemini API key for full AI answers. Open AI settings in the sidebar to connect Gemini. You can also ask me to make a study plan, explain the photoelectric effect, or help with C programming.";
  }

  async function sendChat() {
    const input = $("#chatInput");
    const prompt = input.value.trim();
    if (!prompt) return;
    if ($("#sendChat").disabled) return;
    input.value = "";
    addMessage(prompt, "user");
    const typing = document.createElement("div");
    typing.className = "typing";
    typing.textContent = "Campus AI is thinking";
    $("#chatMessages").appendChild(typing);
    $("#sendChat").disabled = true;
    try {
      const answer = await askGemini(prompt);
      typing.remove();
      addMessage(answer || localAnswer(prompt));
    } catch (error) {
      typing.remove();
      addMessage(`I couldn't reach Gemini: ${error.message}. Check your API key and connection, or continue in local mode.`);
    } finally {
      $("#sendChat").disabled = false;
      input.focus();
    }
  }

  function splitTopics(text) {
    return text.split(/\n|,|;/).map(x => x.trim()).filter(Boolean);
  }

  async function generatePlan() {
    const subject = $("#plannerSubject").value.trim() || "My studies";
    const topics = splitTopics($("#plannerTopics").value);
    const hours = Math.max(1, Math.min(16, Number($("#plannerHours").value) || 3));
    const days = Math.max(1, Math.min(90, Number($("#plannerDays").value) || 7));
    const level = $("#plannerLevel").value;
    if (!topics.length) return showToast("Add at least one topic to build your roadmap");
    const button = $("#generatePlan");
    button.disabled = true; button.textContent = "✧ Building your roadmap...";
    const output = $("#roadmapOutput");
    output.innerHTML = `<div class="empty-state"><div class="empty-illustration">◷</div><h3>Putting your plan together</h3><p>Breaking the syllabus into manageable sessions...</p></div>`;
    try {
      const prompt = `Create a practical ${days}-day study roadmap for ${subject}. Available time: ${hours} hours per day. Student level: ${level}. Topics in order: ${topics.join("; ")}. Distribute every topic across the days, include practice and revision, and keep each day's workload realistic. Return plain text with headings Day 1, Day 2, etc.`;
      const ai = await askGemini(prompt, "You are an expert academic planner. Create realistic, specific study plans. Do not invent syllabus topics. Use only the topics supplied by the student.");
      const plan = ai || localPlan(topics, days, hours);
      output.innerHTML = `<div class="roadmap-result"><div class="roadmap-day"><div class="roadmap-day-head"><strong>${escapeHTML(subject)} · ${days}-day plan</strong><span>${hours} hrs/day</span></div><div class="roadmap-topic">${escapeHTML(level)}. Use active recall and solve questions after each topic.</div></div>${plan.split(/\n/).filter(Boolean).map(line => {
        const heading = line.match(/^(day\s*\d+[^:]*:?)$/i);
        return heading ? `<div class="roadmap-day-head"><strong>${escapeHTML(line)}</strong></div>` : `<div class="roadmap-topic">${escapeHTML(line.replace(/^[-*•]\s*/, ""))}</div>`;
      }).join("")}<div class="roadmap-actions"><button class="button button-primary" id="savePlanTasks">＋ Add plan topics to tasks</button><button class="button button-secondary" id="copyPlan">Copy roadmap</button></div></div>`;
      $("#savePlanTasks").addEventListener("click", () => {
        topics.forEach(topic => state.tasks.push({ id: createId(), title: `${subject}: ${topic}`, subject, date: "", priority: "Medium", done: false }));
        save(); showToast("Topics added to your task list");
      });
      $("#copyPlan").addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(`${subject}\n${plan}`); showToast("Roadmap copied"); }
        catch { showToast("Clipboard access is unavailable in this browser"); }
      });
    } catch (error) {
      output.innerHTML = `<div class="empty-inline">Couldn't generate the plan: ${escapeHTML(error.message)}</div>`;
    } finally {
      button.disabled = false; button.textContent = "✧ Generate AI roadmap";
    }
  }

  function localPlan(topics, days, hours) {
    const chunks = Array.from({ length: days }, () => []);
    topics.forEach((topic, index) => chunks[Math.floor(index * days / topics.length)]?.push(topic));
    return chunks.map((items, index) => {
      const day = index + 1;
      const content = items.length ? items.map(t => `- Study: ${t}`).join("\n") : "- Revise previous topics and solve practice questions";
      return `Day ${day}:\n${content}\n- Spend the final 20 minutes on active recall (${hours} hours total).`;
    }).join("\n");
  }


  // ---------------------------------------------------------
  // CampusOS feature pack: quiz, focus, analytics, calendar,
  // AI notes assistant and academic copilot.
  // ---------------------------------------------------------
  let focusRemaining = 25 * 60;
  let focusInterval = null;
  let quizState = null;

  function renderFocusTimer() {
    const display = $("#timerDisplay");
    if (!display) return;
    const minutes = Math.floor(focusRemaining / 60);
    const seconds = focusRemaining % 60;
    display.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    const total = Number($("#focusDuration")?.value || 25) * 60;
    const progress = Math.max(0, Math.min(100, (1 - focusRemaining / total) * 100));
    $("#timerRing").style.setProperty("--timer-progress", `${progress}%`);
    $("#focusStart").textContent = focusInterval ? "Pause session" : "Start focusing";
  }

  function renderFocusStats() {
    const sessions = $("#focusSessionCount");
    if (sessions) sessions.textContent = state.focusSessions || 0;
    const total = $("#focusTotalTime");
    if (total) total.textContent = `${state.focusMinutes || 0} min`;
    const history = $("#focusHistory");
    if (history) {
      const recent = (state.focusLog || []).slice(-5).reverse();
      history.innerHTML = recent.length ? recent.map(item => `<div class="focus-history-row"><span>${escapeHTML(item.task || "Study session")}</span><small>${item.minutes} min · ${escapeHTML(item.date)}</small></div>`).join("") : `<div class="empty-inline">Your completed sessions will show up here.</div>`;
    }
  }

  function stopFocusTimer() {
    if (focusInterval) clearInterval(focusInterval);
    focusInterval = null;
    renderFocusTimer();
  }

  function completeFocusSession() {
    stopFocusTimer();
    const minutes = Number($("#focusDuration")?.value || 25);
    state.focusMinutes = (state.focusMinutes || 0) + minutes;
    state.focusSessions = (state.focusSessions || 0) + 1;
    state.focusLog = [...(state.focusLog || []), { date: todayISO(), minutes, task: $("#focusTask")?.value.trim() || "Study session" }].slice(-60);
    save();
    focusRemaining = minutes * 60;
    renderFocusTimer();
    showToast("Focus session complete. Take a short break!");
  }

  function toggleFocusTimer() {
    if (focusInterval) {
      stopFocusTimer();
      return;
    }
    if (focusRemaining <= 0) focusRemaining = Number($("#focusDuration").value || 25) * 60;
    focusInterval = setInterval(() => {
      focusRemaining -= 1;
      renderFocusTimer();
      if (focusRemaining <= 0) completeFocusSession();
    }, 1000);
    renderFocusTimer();
  }

  function resetFocusTimer() {
    stopFocusTimer();
    focusRemaining = Number($("#focusDuration")?.value || 25) * 60;
    renderFocusTimer();
  }

  function renderAnalytics() {
    const stats = $("#analyticsStats");
    if (!stats) return;
    const done = state.tasks.filter(task => task.done).length;
    const pending = state.tasks.length - done;
    const rate = state.tasks.length ? Math.round(done / state.tasks.length * 100) : 0;
    stats.innerHTML = [
      ["Focus sessions", state.focusSessions || 0, "Completed Pomodoro sessions"],
      ["Focus minutes", state.focusMinutes || 0, "Time spent in focus mode"],
      ["Tasks completed", done, "Finished checklist items"],
      ["Notes saved", state.notes.length, "Knowledge captured"],
    ].map(([label, value, hint]) => `<article class="stat-card"><div class="stat-head"><span>${label}</span><span class="stat-icon violet">✦</span></div><div class="stat-value">${value}</div><div class="stat-foot">${hint}</div></article>`).join("");
    const percent = $("#completionPercent");
    if (percent) percent.textContent = `${rate}%`;
    const donut = $("#completionDonut");
    if (donut) donut.style.setProperty("--completion", `${rate}%`);
    $("#analyticsDone").textContent = done;
    $("#analyticsPending").textContent = pending;
    const chart = $("#weeklyChart");
    if (chart) {
      const days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() - (6 - i));
        const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
        const minutes = (state.focusLog || []).filter(x => x.date === key).reduce((sum, x) => sum + (Number(x.minutes) || 0), 0);
        return { label: d.toLocaleDateString(undefined, { weekday: "short" }), minutes };
      });
      const max = Math.max(60, ...days.map(x => x.minutes));
      chart.innerHTML = days.map(day => `<div class="chart-column"><div class="chart-value">${day.minutes || ""}</div><div class="chart-track"><i style="height:${Math.max(day.minutes ? 5 : 0, day.minutes / max * 100)}%"></i></div><small>${day.label}</small></div>`).join("");
    }
    const insight = $("#analyticsInsight");
    if (insight) {
      if (!state.tasks.length && !state.focusSessions) insight.textContent = "Complete a task or a focus session to start building your progress picture.";
      else if (rate >= 75 && state.tasks.length) insight.textContent = `Great momentum: you've completed ${rate}% of your tracked tasks. Keep the next task small and specific.`;
      else if (state.focusSessions) insight.textContent = `You've logged ${state.focusMinutes} focused minutes across ${state.focusSessions} sessions. Consistency beats one enormous study sprint.`;
      else insight.textContent = `You have ${pending} pending task${pending === 1 ? "" : "s"}. Pick one and give it a clear deadline.`;
    }
  }

  function parseCalendarDate(value) {
    if (!value) return null;
    let date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
      const match = String(value).match(/(\d{1,2})(?:–\d{1,2})?\s+([A-Za-z]+)\s+(\d{4})/);
      if (match) date = new Date(`${match[1]} ${match[2]} ${match[3]} 00:00:00`);
    }
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function renderCalendar() {
    const agenda = $("#calendarAgenda");
    if (!agenda) return;
    const filter = $("#calendarFilter")?.value || "all";
    const items = [];
    if (filter !== "events") state.tasks.filter(t => !t.done && t.date).forEach(t => items.push({ kind: "Task", title: t.title, date: t.date, detail: t.subject || "Assignment", priority: t.priority || "Medium" }));
    if (filter !== "tasks") state.events.forEach(e => items.push({ kind: "Event", title: e.title, date: e.date || "Date to be announced", detail: e.type || "Campus event", priority: "" }));
    items.sort((a, b) => {
      const da = parseCalendarDate(a.date), db = parseCalendarDate(b.date);
      if (da && db) return da - db;
      if (da) return -1;
      if (db) return 1;
      return String(a.date).localeCompare(String(b.date));
    });
    const summary = $("#calendarSummary");
    if (summary) summary.innerHTML = `<div><small>OPEN TASK DEADLINES</small><strong>${state.tasks.filter(t => !t.done && t.date).length}</strong></div><div><small>SAVED CAMPUS EVENTS</small><strong>${state.events.length}</strong></div><div><small>COMPLETED TASKS</small><strong>${state.tasks.filter(t => t.done).length}</strong></div>`;
    agenda.innerHTML = items.length ? items.map(item => {
      const parsed = parseCalendarDate(item.date);
      const dateLabel = parsed ? parsed.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : item.date;
      const overdue = item.kind === "Task" && parsed && parsed < new Date(`${todayISO()}T00:00:00`);
      return `<div class="agenda-row"><div class="agenda-date"><strong>${parsed ? parsed.getDate() : "•"}</strong><small>${parsed ? parsed.toLocaleDateString(undefined,{month:"short"}).toUpperCase() : "DATE"}</small></div><div class="agenda-main"><span class="agenda-type">${item.kind}${overdue ? " · OVERDUE" : ""}</span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail)} · ${escapeHTML(dateLabel)}</small></div>${item.priority ? `<span class="priority priority-${item.priority.toLowerCase()}">${escapeHTML(item.priority)}</span>` : ""}</div>`;
    }).join("") : `<div class="empty-inline">No matching agenda items yet. Add a task deadline or campus event.</div>`;
  }

  async function generateQuiz() {
    const topic = $("#quizTopic").value.trim();
    if (!topic) return showToast("Enter a subject or topic first");
    const count = Number($("#quizCount").value || 5);
    const difficulty = $("#quizDifficulty").value;
    const button = $("#generateQuiz");
    button.disabled = true; button.textContent = "✧ Creating questions...";
    $("#quizStatus").textContent = "Campus AI is preparing your quiz.";
    try {
      const prompt = `Create exactly ${count} multiple-choice questions about: ${topic}. Difficulty: ${difficulty}. Return ONLY valid JSON, no markdown, in this schema: {"questions":[{"question":"...","options":["A","B","C","D"],"answer":0,"explanation":"..."}]}. Each question must have exactly four plausible options, answer must be a zero-based integer from 0 to 3, and explanations must be concise. Ensure factual accuracy.`;
      const raw = await askGemini(prompt, "You create accurate educational quizzes. Follow the requested JSON schema exactly. Never include markdown fences or text outside JSON.");
      if (!raw) throw new Error("Connect Gemini in AI settings to generate topic-specific quizzes.");
      const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed.questions) || parsed.questions.length !== count || parsed.questions.some(q => !q.question || !Array.isArray(q.options) || q.options.length !== 4 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3)) throw new Error("The generated quiz format was incomplete. Please try again.");
      quizState = { topic, questions: parsed.questions, answers: {} };
      renderQuiz();
      $("#quizStatus").textContent = `${count} questions · ${difficulty} · ${topic}`;
    } catch (error) {
      $("#quizStatus").textContent = "Quiz not generated";
      $("#quizOutput").innerHTML = `<div class="empty-inline">${escapeHTML(error.message)}</div>`;
      if (!localStorage.getItem("campusos.geminiKey")) showToast("Add your Gemini API key in AI settings to use the quiz generator");
    } finally {
      button.disabled = false; button.textContent = "✧ Generate quiz";
    }
  }

  function renderQuiz() {
    if (!quizState) return;
    const questions = quizState.questions;
    const answered = Object.keys(quizState.answers).length;
    const score = questions.reduce((sum, q, i) => sum + (quizState.answers[i] === q.answer ? 1 : 0), 0);
    $("#quizOutput").innerHTML = `<div class="quiz-progress"><span>${answered} of ${questions.length} answered</span><strong>${answered === questions.length ? `Score: ${score}/${questions.length}` : "Choose one answer per question"}</strong></div>${questions.map((q, i) => {
      const chosen = quizState.answers[i];
      return `<article class="quiz-question"><div class="quiz-q-number">QUESTION ${i+1}</div><h3>${escapeHTML(q.question)}</h3><div class="quiz-options">${q.options.map((option, j) => {
        const status = chosen === undefined ? "" : j === q.answer ? " is-correct" : chosen === j ? " is-wrong" : "";
        return `<button class="quiz-option${status}" data-quiz-answer="${i}" data-option="${j}" ${chosen !== undefined ? "disabled" : ""}><span>${String.fromCharCode(65+j)}</span>${escapeHTML(option)}</button>`;
      }).join("")}</div>${chosen !== undefined ? `<div class="quiz-explanation">${chosen === q.answer ? "Correct. " : "Not quite. "}${escapeHTML(q.explanation || "Review the concept and try another question.")}</div>` : ""}</article>`;
    }).join("")}${answered === questions.length ? `<button class="button button-primary" id="retryQuiz">Generate another quiz</button>` : ""}`;
  }

  async function runCopilot() {
    const goal = $("#copilotGoal").value.trim();
    const topics = $("#copilotTopics").value.trim();
    const hours = Math.max(1, Math.min(16, Number($("#copilotHours").value) || 3));
    const deadline = $("#copilotDeadline").value;
    if (!goal || !topics) return showToast("Add your goal and pending topics first");
    const button = $("#runCopilot");
    button.disabled = true; button.textContent = "✧ Thinking through your plan...";
    $("#copilotResult").innerHTML = `<div class="empty-inline">Reviewing your workload and building practical next steps...</div>`;
    try {
      const prompt = `Student goal: ${goal}. Topics and pending work: ${topics}. Available study time: ${hours} hours/day. Target date: ${deadline || "not specified"}. Create a practical academic action plan with: (1) immediate next step, (2) prioritized topic sequence, (3) realistic daily schedule using the available hours, (4) revision/practice method, (5) risks and adjustment advice. Use only the supplied topics. End with a short checklist of 3-6 actionable task titles, each on its own line prefixed with TASK:.`;
      const answer = await askGemini(prompt, "You are an academic copilot for university students. Be realistic, supportive and specific. Do not invent topics or deadlines. Clearly distinguish assumptions from supplied facts.");
      if (!answer) throw new Error("Connect Gemini in AI settings to use the Academic Copilot.");
      const taskLines = answer.split("\n").filter(line => /^\s*TASK:/i.test(line)).map(line => line.replace(/^\s*TASK:\s*/i, "").trim()).filter(Boolean);
      $("#copilotResult").innerHTML = `<div class="copilot-answer">${answer.split("\n").filter(Boolean).map(line => `<p>${escapeHTML(line)}</p>`).join("")}</div>${taskLines.length ? `<button class="button button-primary" id="copilotSaveTasks">＋ Add ${taskLines.length} action items to tasks</button>` : ""}`;
      const saveButton = $("#copilotSaveTasks");
      if (saveButton) saveButton.addEventListener("click", () => {
        taskLines.forEach(title => state.tasks.unshift({ id: createId(), title, subject: goal, date: deadline, priority: "Medium", done: false }));
        save(); showToast("Copilot action items added to tasks"); saveButton.disabled = true; saveButton.textContent = "✓ Added to tasks";
      });
    } catch (error) {
      $("#copilotResult").innerHTML = `<div class="empty-inline">${escapeHTML(error.message)}</div>`;
    } finally {
      button.disabled = false; button.textContent = "✧ Build my action plan";
    }
  }

  async function assistWithNote(id) {
    const note = state.notes.find(item => item.id === id);
    if (!note) return;
    openModal("AI note assistant", `<div class="ai-note-result"><p class="muted">Choose what Campus AI should do with “${escapeHTML(note.title)}”.</p><div class="modal-actions"><button class="button button-secondary" type="button" data-note-action="summary">Summarize</button><button class="button button-secondary" type="button" data-note-action="questions">Make revision questions</button><button class="button button-secondary" type="button" data-note-action="flashcards">Create flashcards</button></div><div id="noteAIOutput" class="note-ai-output">Your result will appear here.</div></div>`);
    $("#modalBody").dataset.noteId = id;
  }

  async function runNoteAI(action) {
    const id = $("#modalBody").dataset.noteId;
    const note = state.notes.find(item => item.id === id);
    if (!note) return;
    const output = $("#noteAIOutput");
    output.textContent = "Campus AI is working on your note...";
    const instruction = action === "summary" ? "Summarize the note into clear, exam-ready bullet points. Preserve key definitions and formulas." : action === "questions" ? "Create 8 useful revision questions from this note, followed by a concise answer key." : "Turn this note into concise question-and-answer flashcards. Use 8 cards.";
    try {
      const answer = await askGemini(`${instruction}\n\nNote title: ${note.title}\nSubject: ${note.tag || "General"}\nNote content:\n${note.body}`, "You are a careful study assistant. Use only the content in the supplied note. If the note does not contain an answer, say so rather than inventing one.");
      output.textContent = answer || "Connect Gemini in AI settings to use AI note tools.";
    } catch (error) {
      output.textContent = `Couldn't process this note: ${error.message}`;
    }
  }

  // Delegated interactions keep dynamically rendered elements functional.
  document.addEventListener("click", e => {
    const brand = e.target.closest(".brand");
    if (brand) {
      e.preventDefault();
      navigate("dashboard");
      return;
    }
    if ($("#sidebar").classList.contains("open") && !e.target.closest("#sidebar, #mobileMenu")) {
      setSidebarOpen(false);
    }
    const quickAction = e.target.closest("[data-action]");
    if (quickAction?.dataset.action === "new-note") return noteForm();
    if (quickAction?.dataset.action === "new-task") return taskForm();
    const goto = e.target.closest("[data-goto]");
    if (goto) return navigate(goto.dataset.goto);
    const nav = e.target.closest("[data-page]");
    if (nav) return navigate(nav.dataset.page);
    if (e.target.closest("[data-close]") || e.target.id === "closeModal") return closeModal();
    if (e.target.id === "logoutButton") return logout();
    if (e.target.id === "addTaskButton") return taskForm();
    if (e.target.id === "addNoteButton") return noteForm();
    if (e.target.id === "openSettings") return settingsModal();
    if (e.target.id === "joinCommunity") return addMember();
    if (e.target.id === "profileMenu" || e.target.id === "topAvatar") return settingsModal();
    if (e.target.id === "mobileMenu") return setSidebarOpen(!$("#sidebar").classList.contains("open"));
    if (e.target.id === "themeToggle") {
      document.body.classList.toggle("light");
      state.theme = document.body.classList.contains("light") ? "light" : "dark";
      localStorage.setItem(STORE, JSON.stringify(state));
      return;
    }
    if (e.target.id === "clearChat") {
      $("#chatMessages").innerHTML = "";
      addMessage("Chat cleared. What would you like to learn next?");
      return;
    }
    if (e.target.id === "sendChat") return sendChat();
    if (e.target.id === "generatePlan") return generatePlan();
    if (e.target.id === "addEventButton") return addEvent();
    const suggestion = e.target.closest("[data-prompt]");
    if (suggestion) { $("#chatInput").value = suggestion.dataset.prompt; navigate("assistant"); return sendChat(); }
    const editTask = e.target.closest("[data-task-edit]");
    if (editTask) return taskForm(state.tasks.find(t => t.id === editTask.dataset.taskEdit));
    const deleteTask = e.target.closest("[data-task-delete]");
    if (deleteTask) {
      state.tasks = state.tasks.filter(t => t.id !== deleteTask.dataset.taskDelete);
      save(); return showToast("Task deleted");
    }
    const editNote = e.target.closest("[data-note-edit]");
    if (editNote) return noteForm(state.notes.find(n => n.id === editNote.dataset.noteEdit));
    const deleteNote = e.target.closest("[data-note-delete]");
    if (deleteNote) {
      state.notes = state.notes.filter(n => n.id !== deleteNote.dataset.noteDelete);
      save(); return showToast("Note deleted");
    }
    const noteAI = e.target.closest("[data-note-ai]");
    if (noteAI) return assistWithNote(noteAI.dataset.noteAi);
    if (e.target.id === "focusStart") return toggleFocusTimer();
    if (e.target.id === "focusReset") return resetFocusTimer();
    if (e.target.id === "generateQuiz") return generateQuiz();
    if (e.target.id === "runCopilot") return runCopilot();
    if (e.target.id === "retryQuiz") return generateQuiz();
    const quizAnswer = e.target.closest("[data-quiz-answer]");
    if (quizAnswer && quizState) {
      const qIndex = Number(quizAnswer.dataset.quizAnswer);
      if (quizState.answers[qIndex] === undefined) { quizState.answers[qIndex] = Number(quizAnswer.dataset.option); renderQuiz(); }
      return;
    }
    const noteAction = e.target.closest("[data-note-action]");
    if (noteAction) return runNoteAI(noteAction.dataset.noteAction);
    if (e.target.id === "calendarAddEvent") return addEvent();
  });

  document.addEventListener("change", e => {
    if (e.target.matches("[data-task-check]")) {
      const task = state.tasks.find(t => t.id === e.target.dataset.taskCheck);
      if (task) { task.done = e.target.checked; save(); showToast(task.done ? "Nice work. Task completed!" : "Task moved back to to-do"); }
    }
  });

  $("#taskFilter").addEventListener("change", renderTasks);
  $("#calendarFilter")?.addEventListener("change", renderCalendar);
  $("#focusDuration")?.addEventListener("change", resetFocusTimer);
  $("#noteSearch").addEventListener("input", renderNotes);
  $("#chatInput").addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); }
  });
  $("#modalBackdrop").addEventListener("click", e => { if (e.target.id === "modalBackdrop") closeModal(); });
  document.addEventListener("keydown", e => {
    const backdrop = $("#modalBackdrop");
    if (backdrop.classList.contains("open")) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === "Tab") {
        const focusable = $$('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', backdrop)
          .filter(element => element.getClientRects().length);
        if (!focusable.length) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !backdrop.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !backdrop.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (e.key === "Escape" && $("#sidebar").classList.contains("open")) setSidebarOpen(false);
  });

  let authMode = "login";

  function setAuthMode(mode) {
    authMode = mode;
    const registering = mode === "register";
    $("#loginTab").classList.toggle("active", !registering);
    $("#registerTab").classList.toggle("active", registering);
    $("#loginTab").setAttribute("aria-selected", String(!registering));
    $("#registerTab").setAttribute("aria-selected", String(registering));
    $("#authTitle").textContent = registering ? "Create your account" : "Welcome back";
    $("#authSubtitle").textContent = registering ? "Set up your local student workspace." : "Sign in to continue to your workspace.";
    $("#authSubmit").textContent = registering ? "Create account" : "Sign in";
    $("#authName").closest(".register-only").hidden = !registering;
    $("#authPassword").autocomplete = registering ? "new-password" : "current-password";
    $("#authError").textContent = "";
  }

  $("#loginTab").addEventListener("click", () => setAuthMode("login"));
  $("#registerTab").addEventListener("click", () => setAuthMode("register"));
  $("#togglePassword").addEventListener("click", () => {
    const password = $("#authPassword");
    const showing = password.type === "text";
    password.type = showing ? "password" : "text";
    $("#togglePassword").textContent = showing ? "Show" : "Hide";
  });
  $("#continueGuest").addEventListener("click", () => {
    setAuthenticatedSession({ name: "Student", email: "", guest: true });
  });
  $("#authForm").addEventListener("submit", async e => {
    e.preventDefault();
    const name = $("#authName").value.trim();
    const email = $("#authEmail").value.trim().toLowerCase();
    const password = $("#authPassword").value;
    const error = $("#authError");
    if (authMode === "register" && !name) {
      error.textContent = "Enter your name.";
      $("#authName").focus();
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      error.textContent = "Enter a valid email address.";
      $("#authEmail").focus();
      return;
    }
    if (password.length < 6) {
      error.textContent = "Password must be at least 6 characters.";
      $("#authPassword").focus();
      return;
    }
    const submit = $("#authSubmit");
    submit.disabled = true;
    submit.textContent = authMode === "register" ? "Creating account..." : "Signing in...";
    try {
      const passwordHash = await hashPassword(password);
      const accounts = readAccounts();
      if (authMode === "register") {
        if (accounts.some(account => account.email === email)) {
          error.textContent = "An account with this email already exists.";
          return;
        }
        accounts.push({ name, email, passwordHash });
        localStorage.setItem(AUTH_ACCOUNTS, JSON.stringify(accounts));
        setAuthenticatedSession({ name, email, guest: false });
      } else {
        const account = accounts.find(item => item.email === email);
        if (!account || account.passwordHash !== passwordHash) {
          error.textContent = "Email or password is incorrect.";
          return;
        }
        setAuthenticatedSession({ name: account.name, email: account.email, guest: false });
      }
    } catch {
      error.textContent = "Authentication could not be completed. Browser storage may be unavailable.";
    } finally {
      submit.disabled = false;
      submit.textContent = authMode === "register" ? "Create account" : "Sign in";
    }
  });

  const existingSession = readSession();
  if (existingSession) {
    if (existingSession.name) state.name = existingSession.name;
    document.body.classList.add("authenticated");
  }
  document.body.classList.toggle("light", state.theme === "light");
  updateProfile();
  updateAIStatus();
  renderDashboard();
  renderTasks();
  renderNotes();
  renderEvents();
  renderCommunity();
  renderAnalytics();
  renderCalendar();
  renderFocusStats();
  focusRemaining = Number($("#focusDuration")?.value || 25) * 60;
  renderFocusTimer();
  const initialPage = location.hash.replace("#", "");
  if ($(`#page-${initialPage}`)) navigate(initialPage);
  window.addEventListener("hashchange", () => {
    const page = location.hash.replace("#", "");
    if ($(`#page-${page}`)) navigate(page);
  });
})();
