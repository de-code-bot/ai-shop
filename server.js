import express from "express";

const app = express();
app.use(express.json());

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

let cache = null;
async function getProducts() {
  if (!cache) {
    const res = await fetch("https://dummyjson.com/products?limit=0");
    if (!res.ok) throw new Error(`Product API failed: ${res.status}`);
    cache = (await res.json()).products;
  }
  return cache;
}

app.get("/api/products", async (req, res) => {
  res.json(await getProducts());
});

app.post("/api/ask", async (req, res) => {
  const text = String(req.body?.text ?? "").trim().slice(0, 200);
  if (!text) return res.status(400).json({ error: "Empty request" });

  const categories = [...new Set((await getProducts()).map((p) => p.category))];
  const reply = await fetch(GEMINI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Return JSON with keys "category" (one of: ${categories.join(", ")}, or null) and "maxPrice" (number or null). Request: ${text}` }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  if (!reply.ok) throw new Error(`Gemini failed: ${reply.status}`);
  const data = await reply.json();
  const out = JSON.parse(data.candidates[0].content.parts[0].text);

  // Never trust model output: keep only valid values
  res.json({
    category: categories.includes(out.category) ? out.category : null,
    maxPrice: Number(out.maxPrice) > 0 ? Number(out.maxPrice) : null,
  });
});

// The browser sends only ids and quantities. Prices come from the server.
app.post("/api/checkout", async (req, res) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Cart is empty" });
  }
  const products = await getProducts();
  let cents = 0;
  for (const { id, qty } of items) {
    const product = products.find((p) => p.id === id);
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return res.status(400).json({ error: "Invalid item" });
    }
    cents += Math.round(product.price * 100) * qty;
  }
  res.json({ orderId: `ORD-${Date.now()}`, total: cents / 100 });
});

app.listen(3001, "localhost", () => console.log("API on http://localhost:3001"));