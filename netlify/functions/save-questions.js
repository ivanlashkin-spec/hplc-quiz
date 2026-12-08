const { getStore } = require("@netlify/blobs");
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405 };
  try {
    const payload = JSON.parse(event.body || "{}");
    const store = getStore({ name: "quiz-questions", consistency: "strong" });
    await store.setJSON("current", { questions: payload.questions, updatedAt: new Date().toISOString() });
    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};