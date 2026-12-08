(function () {
  let questions = [];
  let userName = "";
  let answers = {};             // { qid: [индексы] }
  let checked = {};             // { qid: true } — проверен ли вопрос (для instant)
  let globalCheckMode = "deferred"; // deferred | instant | auto

  const startScreen = document.getElementById("startScreen");
  const quizScreen = document.getElementById("quizScreen");
  const resultScreen = document.getElementById("resultScreen");
  const questionsWrap = document.getElementById("questionsWrap");
  const quizProgress = document.getElementById("quizProgress");
  const progressFill = document.getElementById("progressFill");
  const modeBadge = document.getElementById("modeBadge");
  const startStatus = document.getElementById("startStatus");
  const quizStatus = document.getElementById("quizStatus");
  const resultStatus = document.getElementById("resultStatus");
  const resultScore = document.getElementById("resultScore");
  const resultText = document.getElementById("resultText");
  const resultDetails = document.getElementById("resultDetails");

  function setStatus(el, msg, type = "") {
    el.textContent = msg;
    el.className = "status " + type;
  }

  async function loadQuestions() {
    try {
      const res = await fetch("/.netlify/functions/get-questions");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const arr = Array.isArray(data) ? data : (data.questions || []);
      if (!arr.length) throw new Error("пустой список");
      return arr;
    } catch (err) {
      console.warn("Fallback на дефолтные вопросы:", err.message);
      return window.DEFAULT_QUESTIONS || [];
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }

  // Выбор режима проверки на стартовом экране
  document.querySelectorAll(".mode-card").forEach(card => {
    card.addEventListener("click", () => {
      document.querySelectorAll(".mode-card").forEach(c => c.classList.remove("active"));
      card.classList.add("active");
      globalCheckMode = card.dataset.mode;
    });
  });

  function getCheckMode(q) {
    if (globalCheckMode === "auto") return q.checkMode || "deferred";
    return globalCheckMode;
  }

  function isCorrect(q, selected) {
    if (!selected || !selected.length) return false;
    const correct = Array.isArray(q.correct) ? q.correct : [q.correct];
    if (selected.length !== correct.length) return false;
    const s = [...selected].sort((a, b) => a - b);
    const c = [...correct].sort((a, b) => a - b);
    return s.every((v, i) => v === c[i]);
  }

  function renderQuestions() {
    questionsWrap.innerHTML = "";
    answers = {};
    checked = {};

    questions.forEach((q, qi) => {
      const isMulti = q.type === "multiple";
      const block = document.createElement("div");
      block.className = "question";
      block.dataset.qid = q.id;

      block.innerHTML = `
        <div class="question-title">
          <span class="num">${qi + 1}</span>
          <span>${escapeHtml(q.text)}
            ${isMulti ? '<span class="question-badge multi">несколько</span>' : ''}
          </span>
        </div>
      `;

      const optionsWrap = document.createElement("div");
      optionsWrap.className = "options";

      q.options.forEach((opt, oi) => {
        const label = document.createElement("label");
        label.className = "option";
        label.dataset.oi = oi;

        const input = document.createElement("input");
        input.type = isMulti ? "checkbox" : "radio";
        input.name = "q_" + q.id;
        input.value = oi;

        input.addEventListener("change", () => {
          if (isMulti) {
            const set = new Set(answers[q.id] || []);
            if (input.checked) set.add(oi); else set.delete(oi);
            answers[q.id] = [...set].sort((a, b) => a - b);
          } else {
            answers[q.id] = [oi];
          }
          label.classList.toggle("selected", input.checked);
          updateProgress();

          if (getCheckMode(q) === "instant" && !isMulti) {
            // Для single — можно проверить сразу после клика
            checkInstant(q, block);
          }
        });

        label.appendChild(input);
        const span = document.createElement("span");
        span.textContent = opt;
        label.appendChild(span);
        optionsWrap.appendChild(label);
      });

      block.appendChild(optionsWrap);

      // Кнопка "Проверить" для instant + multiple
      if (getCheckMode(q) === "instant" && isMulti) {
        const checkBtn = document.createElement("button");
        checkBtn.className = "btn-secondary btn-sm";
        checkBtn.textContent = "Проверить";
        checkBtn.style.marginTop = "10px";
        checkBtn.addEventListener("click", () => checkInstant(q, block));
        block.appendChild(checkBtn);
      }

      const feedback = document.createElement("div");
      feedback.className = "option-feedback hidden";
      block.appendChild(feedback);

      questionsWrap.appendChild(block);
    });

    updateProgress();
    updateModeBadge();
  }

  function updateModeBadge() {
    const map = { deferred: "в конце", instant: "сразу", auto: "как в вопросе" };
    modeBadge.textContent = map[globalCheckMode] || "в конце";
  }

  function checkInstant(q, block) {
    if (checked[q.id]) return;
    checked[q.id] = true;

    const selected = answers[q.id] || [];
    const ok = isCorrect(q, selected);

    block.querySelectorAll(".option").forEach(optLabel => {
      const oi = Number(optLabel.dataset.oi);
      const correctArr = Array.isArray(q.correct) ? q.correct : [q.correct];
      optLabel.classList.add("disabled");
      const input = optLabel.querySelector("input");
      input.disabled = true;

      if (correctArr.includes(oi)) optLabel.classList.add("correct");
      else if (selected.includes(oi)) optLabel.classList.add("wrong");
    });

    const fb = block.querySelector(".option-feedback");
    fb.classList.remove("hidden");
    fb.classList.add(ok ? "ok" : "error");
    fb.textContent = ok ? "✔ Правильно" : "✖ Неправильно";
  }

  function updateProgress() {
    const answered = Object.keys(answers).filter(k => answers[k] && answers[k].length).length;
    quizProgress.textContent = `Отвечено ${answered} из ${questions.length}`;
    const pct = questions.length ? (answered / questions.length) * 100 : 0;
    progressFill.style.width = pct + "%";
  }

  document.getElementById("startForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    userName = document.getElementById("username").value.trim();
    if (!userName) { setStatus(startStatus, "Введите имя", "error"); return; }

    setStatus(startStatus, "Загрузка вопросов…");
    questions = await loadQuestions();
    if (!questions.length) {
      setStatus(startStatus, "Нет доступных вопросов. Добавьте их в админке.", "error");
      return;
    }
    setStatus(startStatus, "");
    startScreen.classList.add("hidden");
    quizScreen.classList.remove("hidden");
    renderQuestions();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("finishBtn").addEventListener("click", async () => {
    const unanswered = questions.filter(q => !answers[q.id] || !answers[q.id].length);
    if (unanswered.length && globalCheckMode !== "instant") {
      setStatus(quizStatus, `Ответьте на все вопросы (осталось ${unanswered.length})`, "error");
      return;
    }

    // Считаем результат
    let score = 0;
    const details = [];
    questions.forEach((q, i) => {
      const ok = isCorrect(q, answers[q.id] || []);
      if (ok) score++;
      details.push({ q, i, ok, selected: answers[q.id] || [] });
    });

    setStatus(quizStatus, "Сохранение…");
    try {
      const res = await fetch("/.netlify/functions/save-result", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: userName,
          result: score,
          total: questions.length,
          date: new Date().toISOString()
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      setStatus(quizStatus, "");

      quizScreen.classList.add("hidden");
      resultScreen.classList.remove("hidden");
      renderResult(score, details);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setStatus(quizStatus, "Ошибка сохранения: " + err.message, "error");
    }
  });

  function renderResult(score, details) {
    resultScore.textContent = `${score} / ${questions.length}`;
    const pct = Math.round((score / questions.length) * 100);
    resultText.textContent = `${userName}, вы набрали ${pct}% правильных ответов.`;

    resultDetails.innerHTML = "";
    details.forEach(({ q, i, ok, selected }) => {
      const block = document.createElement("div");
      block.className = "question";
      block.innerHTML = `
        <div class="question-title">
          <span class="num">${i + 1}</span>
          <span>${escapeHtml(q.text)}</span>
        </div>
      `;
      const opts = document.createElement("div");
      opts.className = "options";
      const correctArr = Array.isArray(q.correct) ? q.correct : [q.correct];

      q.options.forEach((opt, oi) => {
        const row = document.createElement("div");
        row.className = "option disabled";
        if (correctArr.includes(oi)) row.classList.add("correct");
        else if (selected.includes(oi)) row.classList.add("wrong");
        const mark = correctArr.includes(oi) ? "✔" : (selected.includes(oi) ? "✖" : "•");
        row.innerHTML = `<span style="width:20px;display:inline-block;">${mark}</span><span>${escapeHtml(opt)}</span>`;
        opts.appendChild(row);
      });
      block.appendChild(opts);

      const fb = document.createElement("div");
      fb.className = "option-feedback " + (ok ? "ok" : "error");
      fb.textContent = ok ? "✔ Верно" : "✖ Неверно";
      block.appendChild(fb);

      resultDetails.appendChild(block);
    });
  }

  document.getElementById("restartBtn").addEventListener("click", () => {
    resultScreen.classList.add("hidden");
    startScreen.classList.remove("hidden");
    document.getElementById("username").value = "";
    answers = {};
    checked = {};
    setStatus(resultStatus, "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();