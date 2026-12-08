const { getStore } = require("@netlify/blobs");

exports.handler = async (event, context) => {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const store = getStore({ name: "quiz-questions", consistency: "strong" });
    const data = await store.get("current", { type: "json" });

    if (data && Array.isArray(data.questions)) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: data.questions })
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questions: [] })
    };
  } catch (err) {
    console.error("Ошибка в get-questions:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};