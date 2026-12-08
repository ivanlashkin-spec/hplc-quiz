const { getStore, connectLambda } = require("@netlify/blobs");

exports.handler = async (event) => {
  connectLambda(event); // <--- ВОТ ОНА
  try {
    const store = getStore({ name: "quiz-questions", consistency: "strong" });
    const data = await store.get("current", { type: "json" });
    return { statusCode: 200, body: JSON.stringify({ questions: data ? data.questions : [] }) };
  } catch (err) {
    console.error("Ошибка в get-questions:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};