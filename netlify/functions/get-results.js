const { getStore, connectLambda } = require("@netlify/blobs");

exports.handler = async (event) => {
  connectLambda(event); // <--- ВОТ ОНА
  try {
    const store = getStore({ name: "results", consistency: "strong" });
    const { blobs } = await store.list();
    const items = [];
    for (const blob of blobs) {
      const data = await store.get(blob.key, { type: "json" });
      if (data) items.push(data);
    }
    items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return { statusCode: 200, body: JSON.stringify({ results: items }) };
  } catch (err) {
    console.error("Ошибка в get-results:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};