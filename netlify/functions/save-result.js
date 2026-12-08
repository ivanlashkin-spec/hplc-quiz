const { getStore } = require("@netlify/blobs");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST")
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };

  let payload;
  try { 
  payload = typeof event.body === "string" ? JSON.parse(event.body || "{}") : (event.body || {}); 
}
  catch { return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON" }) }; }

  const { user, result, total, date } = payload;
  if (!user || result === undefined)
    return { statusCode: 400, body: JSON.stringify({ error: "user и result обязательны" }) };

  try {
    const store = getStore("results");
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await store.setJSON(id, {
      user, result, total: total ?? null, date: date || new Date().toISOString()
    });
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true, id })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};