(function () {
  const ADMIN_PASSWORD = "admin123";
  if (sessionStorage.getItem("adminAuth") !== "1") {
    const pwd = prompt("Введите пароль администратора:");
    if (pwd === ADMIN_PASSWORD) sessionStorage.setItem("adminAuth", "1");
    else { alert("Неверный пароль"); window.location.href = "index.html"; return; }
  }

  document.querySelectorAll(".tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      const name = tab.dataset.tab;
      document.getElementById("tab-results").classList.toggle("hidden", name !== "results");
      document.getElementById("tab-questions").classList.toggle("hidden", name !== "questions");
      if (name === "questions") loadQuestions();
    });
  });

  function setStatus(el, msg, type = "") { el.textContent = msg; el.className = "status " + type; }
  function escapeHtml(str) {
    return String(str).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }

  // ==================== РЕЗУЛЬТАТЫ ====================
  const resultsBody = document.getElementById("resultsBody");
  const resultsTableWrap = document.getElementById("resultsTableWrap");
  const resultsEmpty = document.getElementById("resultsEmpty");
  const resultsStatus = document.getElementById("resultsStatus");
  let cachedResults = [];

  function normalizeResult(item) {
    return {
      user: item.user ?? item.username ?? item.login ?? "—",
      result: item.result ?? item.score ?? item.value ?? "—",
      total: item.total ?? "",
      date: item.date ?? item.createdAt ?? item.timestamp ?? "—"
    };
  }

  function renderResults(items) {
    document.getElementById("totalCount").textContent = items.length;
    const users = new Set(items.map(i => i.user).filter(u => u && u !== "—"));
    document.getElementById("uniqueUsers").textContent = users.size;
    const scored = items.map(i => Number(i.result)).filter(n => !isNaN(n));
    const avg = scored.length ? (scored.reduce((a, b) => a + b, 0) / scored.length).toFixed(1) : "—";
    document.getElementById("avgScore").textContent = avg;

    resultsBody.innerHTML = "";
    if (!items.length) {
      resultsTableWrap.classList.add("hidden");
      resultsEmpty.classList.remove("hidden");
      return;
    }
    resultsEmpty.classList.add("hidden");
    resultsTableWrap.classList.remove("hidden");

    items.forEach((item, idx) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td>${escapeHtml(item.user)}</td>
        <td>${escapeHtml(item.result)}${item.total ? " / " + escapeHtml(item.total) : ""}</td>
        <td>${escapeHtml(item.date)}</td>
      `;
      resultsBody.appendChild(tr);
    });
  }

  async function loadResults() {
    setStatus(resultsStatus, "Загрузка…");
    try {
      const res = await fetch("/.netlify/functions/get-results");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const raw = Array.isArray(data) ? data : (data.results || []);
      cachedResults = raw.map(normalizeResult);
      renderResults(cachedResults);
      setStatus(resultsStatus, "Загружено: " + cachedResults.length, "ok");
    } catch (err) {
      setStatus(resultsStatus, "Ошибка: " + err.message, "error");
    }
  }

  document.getElementById("refreshResults").addEventListener("click", loadResults);

  document.getElementById("exportBtn").addEventListener("click", () => {
    if (!cachedResults.length) { alert("Нет данных"); return; }
    const headers = ["user", "result", "total", "date"];
    const rows = cachedResults.map(i => [i.user, i.result, i.total, i.date]);
    const csv = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "results-" + new Date().toISOString().slice(0, 10) + ".csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("logoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem("adminAuth");
    window.location.href = "index.html";
  });

  // ==================== ВОПРОСЫ (CRUD) ====================
  const questionsWrap = document.getElementById("questionsEditorWrap");
  const questionsEmpty = document.getElementById("questionsEmpty");
  const questionsStatus = document.getElementById("questionsStatus");
  let editorQuestions = [];

  function uid() { return "q_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function blankQuestion() {
    return { id: uid(), text: "", options: ["", ""], correct: [0], type: "single", checkMode: "deferred" };
  }

  function renderEditor() {
    questionsWrap.innerHTML = "";
    if (!editorQuestions.length) { questionsEmpty.classList.remove("hidden"); return; }
    questionsEmpty.classList.add("hidden");

    editorQuestions.forEach((q, qi) => {
      const card = document.createElement("div");
      card.className = "question-editor";

      // Шапка: номер + переключатели
      const header = document.createElement("div");
      header.className = "editor-header";
      header.innerHTML = `<span class="num-badge">${qi + 1}</span>`;

      const toggles = document.createElement("div");
      toggles.className = "editor-toggles";

      // Тип ответа
      const typePill = document.createElement("div");
      typePill.className = "toggle-pill" + (q.type === "multiple" ? " active" : "");
      typePill.innerHTML = `<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;margin:0;font-weight:600;">
        <input type="checkbox" ${q.type === "multiple" ? "checked" : ""} style="display:none;">
        ${q.type === "multiple" ? "☑ Несколько ответов" : "◯ Один ответ"}
      </label>`;
      typePill.addEventListener("click", () => {
        q.type = q.type === "multiple" ? "single" : "multiple";
        if (q.type === "single" && q.correct.length > 1) q.correct = [q.correct[0] ?? 0];
        renderEditor();
      });

      // Режим проверки
      const checkPill = document.createElement("div");
      checkPill.className = "toggle-pill" + (q.checkMode === "instant" ? " active" : "");
      checkPill.textContent = q.checkMode === "instant" ? "⚡ Сразу" : "📋 В конце";
      checkPill.addEventListener("click", () => {
        q.checkMode = q.checkMode === "instant" ? "deferred" : "instant";
        renderEditor();
      });

      toggles.append(typePill, checkPill);
      header.appendChild(toggles);
      card.appendChild(header);

      // Текст вопроса
      const textGroup = document.createElement("div");
      textGroup.className = "form-group";
      textGroup.innerHTML = `<label>Текст вопроса</label>`;
      const textInput = document.createElement("input");
      textInput.type = "text";
      textInput.value = q.text;
      textInput.placeholder = "Введите текст вопроса";
      textInput.addEventListener("input", () => { q.text = textInput.value; });
      textGroup.appendChild(textInput);
      card.appendChild(textGroup);

      // Варианты
      const optLabel = document.createElement("label");
      optLabel.textContent = q.type === "multiple"
        ? "Варианты (отметьте все правильные)"
        : "Варианты (отметьте один правильный)";
      card.appendChild(optLabel);

      q.options.forEach((opt, oi) => {
        const row = document.createElement("div");
        row.className = "opt-row";

        const check = document.createElement("input");
        check.type = q.type === "multiple" ? "checkbox" : "radio";
        check.name = "correct_" + q.id;
        check.checked = q.correct.includes(oi);
        check.addEventListener("change", () => {
          if (q.type === "multiple") {
            const set = new Set(q.correct);
            if (check.checked) set.add(oi); else set.delete(oi);
            q.correct = [...set].sort((a, b) => a - b);
          } else {
            q.correct = [oi];
          }
        });

        const inp = document.createElement("input");
        inp.type = "text";
        inp.value = opt;
        inp.placeholder = "Вариант " + (oi + 1);
        inp.addEventListener("input", () => { q.options[oi] = inp.value; });

        const removeBtn = document.createElement("button");
        removeBtn.className = "remove-opt";
        removeBtn.textContent = "✕";
        removeBtn.addEventListener("click", () => {
          if (q.options.length <= 2) { alert("Минимум 2 варианта"); return; }
          q.options.splice(oi, 1);
          q.correct = q.correct.filter(c => c !== oi).map(c => c > oi ? c - 1 : c);
          if (!q.correct.length) q.correct = [0];
          renderEditor();
        });

        row.append(check, inp, removeBtn);
        card.appendChild(row);
      });

      // Кнопки вопроса
      const actions = document.createElement("div");
      actions.className = "editor-actions";

      const addOpt = document.createElement("button");
      addOpt.className = "btn-secondary btn-sm";
      addOpt.textContent = "+ Вариант";
      addOpt.addEventListener("click", () => { q.options.push(""); renderEditor(); });

      const delQ = document.createElement("button");
      delQ.className = "btn-danger btn-sm";
      delQ.textContent = "Удалить вопрос";
      delQ.addEventListener("click", () => {
        if (!confirm("Удалить вопрос?")) return;
        editorQuestions.splice(qi, 1);
        renderEditor();
      });

      actions.append(addOpt, delQ);
      card.appendChild(actions);
      questionsWrap.appendChild(card);
    });
  }

  function validateQuestions() {
    for (let i = 0; i < editorQuestions.length; i++) {
      const q = editorQuestions[i];
      if (!q.text.trim()) return `Вопрос ${i + 1}: пустой текст`;
      const filled = q.options.filter(o => o.trim());
      if (filled.length < 2) return `Вопрос ${i + 1}: нужно минимум 2 варианта`;
      if (!q.correct.length) return `Вопрос ${i + 1}: не отмечен правильный ответ`;
      for (const c of q.correct) {
        if (!q.options[c] || !q.options[c].trim())
          return `Вопрос ${i + 1}: правильный ответ пуст`;
      }
    }
    return null;
  }

  async function loadQuestions() {
    setStatus(questionsStatus, "Загрузка вопросов…");
    try {
      const res = await fetch("/.netlify/functions/get-questions");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const arr = Array.isArray(data) ? data : (data.questions || []);
      editorQuestions = arr.length ? arr.map(normalizeQ) : [blankQuestion()];
      renderEditor();
      setStatus(questionsStatus, "Загружено вопросов: " + editorQuestions.length, "ok");
    } catch (err) {
      editorQuestions = (window.DEFAULT_QUESTIONS || []).map(normalizeQ);
      renderEditor();
      setStatus(questionsStatus, "Blobs недоступен, показаны дефолтные: " + err.message, "error");
    }
  }

  function normalizeQ(q) {
    return {
      id: q.id || uid(),
      text: q.text || "",
      options: Array.isArray(q.options) ? q.options.slice() : ["", ""],
      correct: Array.isArray(q.correct) ? q.correct.slice()
        : (typeof q.correct === "number" ? [q.correct] : [0]),
      type: q.type === "multiple" ? "multiple" : "single",
      checkMode: q.checkMode === "instant" ? "instant" : "deferred"
    };
  }

  document.getElementById("addQuestionBtn").addEventListener("click", () => {
    editorQuestions.push(blankQuestion());
    renderEditor();
  });

  document.getElementById("reloadQuestionsBtn").addEventListener("click", () => {
    if (confirm("Отменить несохранённые изменения и перезагрузить?")) loadQuestions();
  });

  document.getElementById("resetQuestionsBtn").addEventListener("click", async () => {
    if (!confirm("Сбросить вопросы к дефолтным? Текущие будут перезаписаны.")) return;
    editorQuestions = (window.DEFAULT_QUESTIONS || []).map(normalizeQ);
    renderEditor();
    await saveQuestions();
  });

  async function saveQuestions() {
    const err = validateQuestions();
    if (err) { setStatus(questionsStatus, err, "error"); return; }

    setStatus(questionsStatus, "Сохранение…");
    try {
      const res = await fetch("/.netlify/functions/save-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: editorQuestions })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      setStatus(questionsStatus, "Вопросы сохранены ✔", "ok");
    } catch (e) {
      setStatus(questionsStatus, "Ошибка сохранения: " + e.message, "error");
    }
  }

  document.getElementById("saveQuestionsBtn").addEventListener("click", saveQuestions);
  document.getElementById("logoutBtn2").addEventListener("click", () => {
    sessionStorage.removeItem("adminAuth");
    window.location.href = "index.html";
  });

  loadResults();
})();