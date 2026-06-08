const express = require("express");
const cors = require("cors");

const app = express();
app.use(express.json({ limit: "4mb" }));

// Allow your Netlify domain (and localhost for testing)
const ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  /\.netlify\.app$/,
  /\.netlify\.com$/,
];

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // allow non-browser / curl
      const ok = ALLOWED_ORIGINS.some((p) =>
        typeof p === "string" ? p === origin : p.test(origin)
      );
      cb(ok ? null : new Error("Not allowed by CORS"), ok);
    },
    methods: ["POST", "GET", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  })
);

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

// Health check
app.get("/", (req, res) =>
  res.json({ status: "StudySonic Proxy running 🚀" })
);

// Main proxy endpoint
app.post("/api/chat", async (req, res) => {
  if (!GROQ_API_KEY) {
    return res.status(503).json({ error: "Server not configured (missing GROQ_API_KEY)" });
  }

  const { messages, model, system } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "messages array required" });
  }

  const body = {
    model: model || "llama-3.3-70b-versatile",
    max_tokens: 2000,
    messages: system
      ? [{ role: "system", content: system }, ...messages]
      : messages,
  };

  try {
    const upstream = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify(body),
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error?.message || "Groq API error",
      });
    }

    res.json(data);
  } catch (err) {
    console.error("Proxy error:", err);
    res.status(500).json({ error: "Proxy server error: " + err.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`StudySonic Proxy listening on port ${PORT}`));
