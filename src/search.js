export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { provider, query, fromDate, toDate, apiKey } = req.body;

  try {
    if (provider === "tavily") {
      const response = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: apiKey,
          query,
          search_depth: "advanced",
          topic: "news",
          max_results: 20,
          time_range: `${fromDate}T00:00:00Z/${toDate}T23:59:59Z`,
          include_answer: false,
          include_raw_content: false,
        }),
      });
      const text = await response.text();
      res.status(response.status).send(text);
      return;
    }

    if (provider === "serper") {
      const q = `${query} after:${fromDate}`;
      const response = await fetch("https://google.serper.dev/news", {
        method: "POST",
        headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ q, gl: "us", hl: "en", num: 20 }),
      });
      const text = await response.text();
      res.status(response.status).send(text);
      return;
    }

    res.status(400).json({ error: "invalid provider" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}