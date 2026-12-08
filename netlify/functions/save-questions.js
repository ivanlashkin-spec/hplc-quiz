const { getStore } = require("@netlify/blobs");

exports.handler = async (event, context) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  let payload;
  try {
    payload = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON" }) };
  }

  const questions = payload.questions;
  if (!Array.isArray(questions) || !questions.length) {
    return { statusCode: 400, body: JSON.stringify({ error: "questions должен быть непустым массивом" }) };
  }

  // Валидация
  for (const [i, q] of questions.entries()) {
    if (!q || typeof q.text !== "string" || !q.text.trim())
      return { statusCode: 400, body: JSON.stringify({ error: `Вопрос ${i+1}: пустой текст` }) };
    if (!Array.isArray(q.options) || q.options.filter(o => String(o).trim()).length < 2)
      return { statusCode: 400, body: JSON.stringify({ error: `Вопрос ${i+1}: нужно ≥2 варианта` }) };
    if (!Array.isArray(q.correct) || !q.correct.length)
      return { statusCode: 400, body: JSON.stringify({ error: `Вопрос ${i+1}: не указан correct` }) };
    if (!q.id || typeof q.id !== "string")
      return { statusCode: 400, body: JSON.stringify({ error: `Вопрос ${i+1}: нет id` }) };
  }

  try {
    const store = getStore({ name: "quiz-questions", consistency: "strong" });
    await store.setJSON("current", {
      questions,
      updatedAt: new Date().toISOString()
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true, count: questions.length })
    };
  } catch (err) {
    console.error("Ошибка в save-questions:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};