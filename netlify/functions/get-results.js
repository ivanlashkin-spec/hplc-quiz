const { getStore } = require("@netlify/blobs");

exports.handler = async (event, context) => {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    // Вызываем getStore ВНУТРИ функции
    const store = getStore({ name: "results", consistency: "strong" });
    const { blobs } = await store.list();

    const items = [];
    for (const blob of blobs) {
      const data = await store.get(blob.key, { type: "json" });
      if (data) items.push(data);
    }

    // Сортируем по дате (сначала новые)
    items.sort((a, b) => String(b.date).localeCompare(String(a.date)));

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ results: items })
    };
  } catch (err) {
    console.error("Ошибка в get-results:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};