const { getStore } = require("@netlify/blobs");

exports.handler = async (event) => {
  if (event.httpMethod !== "GET")
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };

  try {
    const store = getStore("results");
    const { blobs } = await store.list();
    const items = [];
    for (const blob of blobs) {
      const data = await store.get(blob.key, { type: "json" });
      if (data) items.push(data);
    }
    items.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ results: items })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};