const { getStore, connectLambda } = require("@netlify/blobs");

exports.handler = async (event) => {
  connectLambda(event); // <--- ВОТ ОНА
  if (event.httpMethod !== "POST") return { statusCode: 405 };
  
  try {
    const payload = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {});
    const store = getStore({ name: "results", consistency: "strong" });
    await store.setJSON(`${Date.now()}-${Math.random()}`, payload);
    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error("Ошибка в save-result:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};