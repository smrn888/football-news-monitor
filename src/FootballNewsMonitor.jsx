import { useState, useEffect, useRef, useMemo } from "react";
import {
  Search,
  Loader2,
  CheckCircle2,
  ThumbsUp,
  MessageCircle,
  ExternalLink,
  TrendingUp,
  TrendingDown,
  Minus,
  Radio,
  Newspaper,
  AlertTriangle,
  Key,
  Globe,
} from "lucide-react";

const PERSIAN_SOURCES = [
  { id: "varzesh3", label: "ورزش۳" },
  { id: "tarafdari", label: "طرفداری" },
  { id: "khabarvarzeshi", label: "خبر ورزشی" },
  { id: "footballi", label: "فوتبالی‌نا" },
  { id: "fararu", label: "فرارو ورزشی" },
];

const INTL_SOURCES = [
  { id: "espn", label: "ESPN" },
  { id: "skysports", label: "Sky Sports" },
  { id: "bbcsport", label: "BBC Sport" },
  { id: "goal", label: "Goal.com" },
  { id: "marca", label: "Marca" },
  { id: "as", label: "AS" },
  { id: "lequipe", label: "L'Équipe" },
  { id: "gazzetta", label: "Gazzetta dello Sport" },
  { id: "yahoo", label: "Yahoo Sports" },
  { id: "teamtalk", label: "TEAMtalk" },
  { id: "aljazeera", label: "Al Jazeera Sport" },
];

const ALL_SOURCES = [...PERSIAN_SOURCES, ...INTL_SOURCES];

const TIMEFRAMES = [
  { id: "1m", label: "۱ ماه گذشته", months: 1 },
  { id: "3m", label: "۳ ماه گذشته", months: 3 },
  { id: "6m", label: "۶ ماه گذشته", months: 6 },
];

const GROQ_MODELS = [
  { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (پیشنهادی)" },
  { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B (سریع)" },
  { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
  { id: "qwen/qwen3-32b", label: "Qwen3 32B" },
];

const SEARCH_PROVIDERS = [
  { id: "tavily", label: "Tavily" },
  { id: "serper", label: "Serper (Google News)" },
];

// ---------- توابع کمکی جست‌وجو ----------

function extractDomain(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "—";
  }
}

async function searchWithTavily(query, fromDate, toDate, apiKey) {
  const res = await fetch("/api/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "tavily", query, fromDate, toDate, apiKey }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`tavily-${res.status}:${txt.slice(0, 200)}`);
  }
  const data = await res.json();
  return (data.results || []).map((r) => ({
    title: r.title || "",
    source: extractDomain(r.url),
    url: r.url,
    snippet: (r.content || "").slice(0, 600),
    date: r.published_date || "",
  }));
}

async function searchWithSerper(query, fromDate, toDate, apiKey) {
  const res = await fetch("/api/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "serper", query, fromDate, toDate, apiKey }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`serper-${res.status}:${txt.slice(0, 200)}`);
  }
  const data = await res.json();
  return (data.news || []).map((r) => ({
    title: r.title || "",
    source: r.source || extractDomain(r.link),
    url: r.link,
    snippet: (r.snippet || "").slice(0, 600),
    date: r.date || "",
  }));
}

// ---------- هوک‌ها و کامپوننت‌های UI ----------

function useCountUp(target, duration = 700) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setValue(target);
      return;
    }
    let raf;
    const start = performance.now();
    const animate = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => raf && cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function StatCard({ label, value, color, Icon }) {
  const animated = useCountUp(value);
  return (
    <div
      className="flex-1 rounded-xl p-4 flex items-center gap-3"
      style={{ background: "var(--panel)", border: "1px solid var(--line)" }}
    >
      <div className="rounded-lg p-2" style={{ background: color + "22" }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <div>
        <div className="fnm-display text-2xl font-extrabold leading-none" style={{ color: "var(--text)" }}>
          {animated}
        </div>
        <div className="text-xs mt-1" style={{ color: "var(--text-dim)" }}>
          {label}
        </div>
      </div>
    </div>
  );
}

function SentimentPill({ label, score }) {
  const map = {
    positive: { color: "var(--accent)", Icon: TrendingUp, text: "مثبت" },
    neutral: { color: "var(--neutral)", Icon: Minus, text: "خنثی" },
    negative: { color: "var(--negative)", Icon: TrendingDown, text: "منفی" },
  };
  const cfg = map[label] || { color: "var(--text-dim)", Icon: Minus, text: label || "—" };
  const { color, Icon, text } = cfg;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap"
      style={{ background: "color-mix(in srgb, " + color + " 16%, transparent)", color }}
    >
      <Icon className="w-3.5 h-3.5" />
      {text}
      {typeof score === "number" && (
        <span className="fnm-mono" style={{ opacity: 0.75 }}>
          {score.toFixed(2)}
        </span>
      )}
    </span>
  );
}

function SourceGroup({ title, sources, selected, onToggle, onToggleAll }) {
  const allOn = sources.every((s) => selected[s.id]);
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs fnm-mono uppercase tracking-widest" style={{ color: "var(--text-dim)" }}>
          {title}
        </span>
        <button
          type="button"
          onClick={() => onToggleAll(!allOn)}
          className="fnm-focus text-xs rounded px-1.5 py-0.5 font-medium"
          style={{ color: "var(--accent)" }}
        >
          {allOn ? "لغو همه" : "انتخاب همه"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {sources.map((s) => {
          const active = !!selected[s.id];
          return (
            <button
              type="button"
              key={s.id}
              onClick={() => onToggle(s.id)}
              className="fnm-focus flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-200 active:scale-95"
              style={{
                background: active ? "var(--accent)" : "var(--panel-2)",
                color: active ? "var(--ink)" : "var(--text-dim)",
                border: "1px solid " + (active ? "var(--accent)" : "var(--line)"),
              }}
            >
              {active && <CheckCircle2 className="w-3.5 h-3.5" />}
              {s.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- کامپوننت اصلی ----------

export default function FootballNewsMonitor() {
  const [playerName, setPlayerName] = useState("");
  const [timeframe, setTimeframe] = useState("1m");
  const [selected, setSelected] = useState(() => {
    const init = {};
    ALL_SOURCES.forEach((s) => (init[s.id] = true));
    return init;
  });
  const [status, setStatus] = useState("idle"); // idle | searching | analyzing | done | error
  const [results, setResults] = useState([]);
  const [scanIndex, setScanIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [searchCount, setSearchCount] = useState(0); // تعداد مقالات پیدا شده
  const scanTimerRef = useRef(null);

  // ---------- API Keys (ذخیره در localStorage) ----------
  const loadStored = (key, def = "") => {
    if (typeof window !== "undefined") {
      return localStorage.getItem(key) || def;
    }
    return def;
  };

  const [groqKey, setGroqKey] = useState(() => loadStored("groq_api_key"));
  const [tavilyKey, setTavilyKey] = useState(() => loadStored("tavily_api_key"));
  const [serperKey, setSerperKey] = useState(() => loadStored("serper_api_key"));
  const [model, setModel] = useState(() => loadStored("groq_model", "llama-3.3-70b-versatile"));
  const [searchProvider, setSearchProvider] = useState(() => loadStored("search_provider", "tavily"));

  useEffect(() => localStorage.setItem("groq_api_key", groqKey), [groqKey]);
  useEffect(() => localStorage.setItem("tavily_api_key", tavilyKey), [tavilyKey]);
  useEffect(() => localStorage.setItem("serper_api_key", serperKey), [serperKey]);
  useEffect(() => localStorage.setItem("groq_model", model), [model]);
  useEffect(() => localStorage.setItem("search_provider", searchProvider), [searchProvider]);

  const activeSourceList = useMemo(
    () => ALL_SOURCES.filter((s) => selected[s.id]),
    [selected]
  );
  const activeIndex = TIMEFRAMES.findIndex((t) => t.id === timeframe);

  const toggleSource = (id) => setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  const toggleGroup = (group, value) =>
    setSelected((prev) => {
      const next = { ...prev };
      group.forEach((s) => (next[s.id] = value));
      return next;
    });

  useEffect(() => {
    if (status !== "searching" && status !== "analyzing") return undefined;
    setScanIndex(0);
    scanTimerRef.current = setInterval(() => {
      setScanIndex((i) => (i >= activeSourceList.length - 1 ? i : i + 1));
    }, 420);
    return () => clearInterval(scanTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const handleSearch = async () => {
    if (!playerName.trim()) {
      setErrorMsg("اول اسم بازیکن یا تیم را وارد کن.");
      return;
    }
    if (activeSourceList.length === 0) {
      setErrorMsg("حداقل یک منبع را انتخاب کن.");
      return;
    }
    if (!groqKey.trim()) {
      setErrorMsg("Groq API Key را وارد کن.");
      return;
    }
    const searchKey = searchProvider === "tavily" ? tavilyKey : serperKey;
    if (!searchKey.trim()) {
      setErrorMsg(`${searchProvider === "tavily" ? "Tavily" : "Serper"} API Key را وارد کن.`);
      return;
    }
    setErrorMsg("");
    setStatus("searching");
    setResults([]);
    setSearchCount(0);

    const months = TIMEFRAMES[activeIndex].months;
    const toDate = new Date();
    const fromDate = new Date();
    fromDate.setMonth(fromDate.getMonth() - months);
    const fmt = (d) => d.toISOString().slice(0, 10);

    // ---------- مرحله ۱: جست‌وجو ----------
    let rawArticles = [];
    try {
      // ساخت کوئری — نام بازیکن + چند منبع کلیدی
      const sourceHint = activeSourceList
        .slice(0, 5)
        .map((s) => s.label)
        .join(" OR ");
      const query = `${playerName.trim()} (${sourceHint})`;

      if (searchProvider === "tavily") {
        rawArticles = await searchWithTavily(query, fmt(fromDate), fmt(toDate), tavilyKey.trim());
      } else {
        rawArticles = await searchWithSerper(query, fmt(fromDate), fmt(toDate), serperKey.trim());
      }
    } catch (err) {
      console.error("خطای جست‌وجو:", err);
      const msg = err.message || "";
      if (msg.includes("-401") || msg.includes("-403")) {
        setErrorMsg(`${searchProvider === "tavily" ? "Tavily" : "Serper"} API Key نامعتبر است.`);
      } else if (msg.includes("-429")) {
        setErrorMsg("محدودیت نرخ جست‌وجو. چند ثانیه بعد دوباره تلاش کن.");
      } else {
        setErrorMsg("جست‌وجو با مشکل مواجه شد. دوباره تلاش کن.");
      }
      setStatus("error");
      return;
    }

    if (rawArticles.length === 0) {
      setStatus("done");
      setResults([]);
      return;
    }
    setSearchCount(rawArticles.length);
    setStatus("analyzing");

    // ---------- مرحله ۲: تحلیل با Groq ----------
    const systemPrompt = [
      "You are a multilingual sports-news research assistant.",
      "You will receive a JSON array of real news articles found by a search engine about a given football player or team.",
      "Your job:",
      "1. Filter articles to those most relevant to the player/team and within the given date range (be lenient with dates if article date is missing — use snippet clues).",
      "2. Select up to 8 most relevant and reputable articles, prioritizing the listed preferred sources.",
      "3. For each selected article, output an object with EXACTLY these fields:",
      '  - date: "YYYY-MM-DD" (use article date if available; otherwise infer from snippet; if truly unknown, use today\'s date)',
      "  - title: in your own words, max 15 words, in the article's language",
      "  - source: publisher name (e.g., \"ESPN\", \"ورزش۳\")",
      '  - language: "Persian" or "English"',
      "  - summary: in your own words, max 25 words (NEVER copy exact sentences from the source)",
      '  - sentimentLabel: one of "positive", "neutral", "negative"',
      "  - sentimentScore: number 0 to 1 (your confidence in that label)",
      "  - url: article URL (from input)",
      "  - likes: null (never estimate)",
      "  - comments: null (never estimate)",
      "4. Sort by date descending.",
      "5. Respond with ONLY a valid JSON array (no markdown fences, no commentary before or after).",
    ].join(" ");

    const userPrompt =
      "بازیکن یا تیم: " +
      playerName.trim() +
      "\nبازه زمانی: از " +
      fmt(fromDate) +
      " تا " +
      fmt(toDate) +
      "\nمنابع ترجیحی: " +
      activeSourceList.map((s) => s.label).join("، ") +
      "\nتاریخ امروز: " +
      fmt(toDate) +
      "\n\nمقالات پیدا شده توسط موتور جست‌وجو (JSON):\n" +
      JSON.stringify(rawArticles, null, 2);

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey.trim()}`,
        },
        body: JSON.stringify({
          model: model,
          max_tokens: 3000,
          temperature: 0.4,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error("Groq API error:", response.status, errText);
        throw new Error(`groq-${response.status}`);
      }

      const data = await response.json();
      const rawText = data?.choices?.[0]?.message?.content || "";

            let cleaned = rawText.replace(/```json|```/g, "").trim();
      let parsed;

      function extractBalanced(text, openChar, closeChar) {
        const start = text.indexOf(openChar);
        if (start === -1) return null;
        let depth = 0;
        let inString = false;
        let escape = false;
        for (let i = start; i < text.length; i++) {
          const ch = text[i];
          if (escape) {
            escape = false;
            continue;
          }
          if (ch === "\\") {
            escape = true;
            continue;
          }
          if (ch === '"') {
            inString = !inString;
            continue;
          }
          if (inString) continue;
          if (ch === openChar) depth++;
          if (ch === closeChar) {
            depth--;
            if (depth === 0) return text.slice(start, i + 1);
          }
        }
        return null;
      }

      const arrSlice = extractBalanced(cleaned, "[", "]");
      const objSlice = extractBalanced(cleaned, "{", "}");

      if (arrSlice) {
        parsed = JSON.parse(arrSlice);
      } else if (objSlice) {
        const obj = JSON.parse(objSlice);
        parsed = Object.values(obj).find((v) => Array.isArray(v)) || [];
      } else {
        throw new Error("no-json-found");
      }

      setResults(Array.isArray(parsed) ? parsed : []);
      setStatus("done");
    } catch (err) {
      console.error("تحلیل با خطا مواجه شد:", err);
      const msg = err.message || "";
      if (msg.startsWith("groq-401")) {
        setErrorMsg("Groq API Key نامعتبر است.");
      } else if (msg.startsWith("groq-429")) {
        setErrorMsg("محدودیت نرخ Groq. چند ثانیه بعد دوباره تلاش کن.");
      } else if (msg.startsWith("groq-")) {
        setErrorMsg(`خطای سرور Groq (${msg}). دوباره تلاش کن.`);
      } else {
        setErrorMsg("تحلیل با مشکل مواجه شد. دوباره تلاش کن.");
      }
      setStatus("error");
    }
  };

  const counts = useMemo(() => {
    const c = { positive: 0, neutral: 0, negative: 0 };
    results.forEach((r) => {
      if (c[r.sentimentLabel] !== undefined) c[r.sentimentLabel] += 1;
    });
    return c;
  }, [results]);

  const isLoading = status === "searching" || status === "analyzing";

  return (
    <div className="fnm-body min-h-screen w-full" dir="rtl" style={{ background: "var(--ink)", color: "var(--text)" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');

        :root {
          --ink: #0a0d12;
          --panel: #12161f;
          --panel-2: #1a1f2b;
          --line: #262c38;
          --text: #edeff3;
          --text-dim: #8b93a3;
          --accent: #3ddc97;
          --accent-dim: rgba(61, 220, 151, 0.14);
          --negative: #ff5d6a;
          --negative-dim: rgba(255, 93, 106, 0.14);
          --neutral: #f5b544;
        }
        .fnm-display { font-family: 'Big Shoulders Display', sans-serif; }
        .fnm-mono { font-family: 'IBM Plex Mono', monospace; }
        .fnm-body { font-family: 'Inter', sans-serif; }

        .fnm-focus:focus-visible {
          outline: 2px solid var(--accent);
          outline-offset: 2px;
          border-radius: inherit;
        }

        @keyframes fnm-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.35; transform: scale(0.6); } }
        @keyframes fnm-fade-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fnm-shimmer { 0% { background-position: -400px 0; } 100% { background-position: 400px 0; } }
        @keyframes fnm-pop { 0% { transform: scale(0.4); opacity: 0; } 60% { transform: scale(1.15); } 100% { transform: scale(1); opacity: 1; } }

        .fnm-pulse-dot { animation: fnm-pulse 1.6s ease-in-out infinite; }
        .fnm-row-in { animation: fnm-fade-up 0.45s ease backwards; }
        .fnm-pop-in { animation: fnm-pop 0.35s ease; }
        .fnm-shimmer-bg {
          background: linear-gradient(90deg, var(--panel-2) 0%, #232938 50%, var(--panel-2) 100%);
          background-size: 800px 100%;
          animation: fnm-shimmer 1.4s infinite linear;
        }

        @media (prefers-reduced-motion: reduce) {
          .fnm-pulse-dot, .fnm-row-in, .fnm-pop-in, .fnm-shimmer-bg { animation: none !important; }
        }
      `}</style>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs tracking-widest fnm-mono mb-3" style={{ color: "var(--accent)" }}>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full fnm-pulse-dot" style={{ background: "var(--accent)" }} />
            </span>
            پایش زنده رسانه‌های ورزشی
          </div>
          <h1 className="fnm-display text-4xl sm:text-5xl font-extrabold mb-2">مانیتور خبر و احساسات فوتبال</h1>
          <p className="text-sm sm:text-base" style={{ color: "var(--text-dim)" }}>
            جست‌وجوی زنده با Tavily/Serper و تحلیل با Groq. اسم بازیکن یا تیم را بده و نتیجه را ببین.
          </p>
        </div>

        {/* Controls */}
        <div
          className="rounded-2xl p-5 sm:p-6 mb-6 space-y-6 transition-opacity duration-300"
          style={{
            background: "var(--panel)",
            border: "1px solid var(--line)",
            opacity: isLoading ? 0.55 : 1,
            pointerEvents: isLoading ? "none" : "auto",
          }}
        >
          {/* API Keys */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs fnm-mono uppercase tracking-widest" style={{ color: "var(--text-dim)" }}>
              <Key className="w-3.5 h-3.5" />
              کلیدهای API
            </div>

            {/* Groq */}
            <div>
              <label className="block text-xs mb-1.5" style={{ color: "var(--text-dim)" }}>
                Groq API Key
              </label>
              <input
                type="password"
                value={groqKey}
                onChange={(e) => setGroqKey(e.target.value)}
                placeholder="gsk_..."
                className="fnm-focus w-full rounded-xl px-4 py-3 text-sm fnm-mono outline-none"
                style={{ background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--line)" }}
              />
            </div>

            {/* Search provider */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--text-dim)" }}>
                  <Globe className="inline w-3 h-3 ml-1" />
                  موتور جست‌وجو
                </label>
                <select
                  value={searchProvider}
                  onChange={(e) => setSearchProvider(e.target.value)}
                  className="fnm-focus w-full rounded-xl px-4 py-3 text-sm outline-none"
                  style={{ background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--line)" }}
                >
                  {SEARCH_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id} style={{ background: "var(--panel-2)" }}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--text-dim)" }}>
                  مدل Groq
                </label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="fnm-focus w-full rounded-xl px-4 py-3 text-sm outline-none"
                  style={{ background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--line)" }}
                >
                  {GROQ_MODELS.map((m) => (
                    <option key={m.id} value={m.id} style={{ background: "var(--panel-2)" }}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tavily key */}
            {searchProvider === "tavily" && (
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--text-dim)" }}>
                  Tavily API Key (رایگان از{" "}
                  <a href="https://tavily.com" target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>
                    tavily.com
                  </a>
                  )
                </label>
                <input
                  type="password"
                  value={tavilyKey}
                  onChange={(e) => setTavilyKey(e.target.value)}
                  placeholder="tvly-..."
                  className="fnm-focus w-full rounded-xl px-4 py-3 text-sm fnm-mono outline-none"
                  style={{ background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--line)" }}
                />
              </div>
            )}

            {/* Serper key */}
            {searchProvider === "serper" && (
              <div>
                <label className="block text-xs mb-1.5" style={{ color: "var(--text-dim)" }}>
                  Serper API Key (رایگان از{" "}
                  <a href="https://serper.dev" target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>
                    serper.dev
                  </a>
                  )
                </label>
                <input
                  type="password"
                  value={serperKey}
                  onChange={(e) => setSerperKey(e.target.value)}
                  placeholder="..."
                  className="fnm-focus w-full rounded-xl px-4 py-3 text-sm fnm-mono outline-none"
                  style={{ background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--line)" }}
                />
              </div>
            )}

            <p className="text-xs" style={{ color: "var(--text-dim)" }}>
              همه کلیدها فقط در مرورگر شما ذخیره می‌شوند. Groq key از{" "}
              <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" className="fnm-mono" style={{ color: "var(--accent)" }}>
                console.groq.com
              </a>
              .
            </p>
          </div>

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: "1.5rem" }} />

          {/* Player input */}
          <div>
            <label className="block text-xs fnm-mono uppercase tracking-widest mb-2" style={{ color: "var(--text-dim)" }}>
              نام بازیکن یا تیم
            </label>
            <input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              placeholder="مثلاً کیلیان امباپه یا رئال مادرید"
              className="fnm-focus w-full rounded-xl px-4 py-3.5 text-lg font-medium outline-none transition-colors duration-200"
              style={{ background: "var(--panel-2)", color: "var(--text)", border: "1px solid var(--line)" }}
            />
          </div>

          {/* Timeframe */}
          <div>
            <label className="block text-xs fnm-mono uppercase tracking-widest mb-2" style={{ color: "var(--text-dim)" }}>
              بازه زمانی
            </label>
            <div className="relative flex rounded-xl p-1" style={{ background: "var(--panel-2)", border: "1px solid var(--line)" }}>
              <div
                className="absolute top-1 bottom-1 rounded-lg transition-all duration-300 ease-out"
                style={{
                  background: "var(--accent)",
                  left: "calc(4px + " + activeIndex + " * (100% - 8px) / 3)",
                  width: "calc((100% - 8px) / 3)",
                }}
              />
              {TIMEFRAMES.map((tf) => (
                <button
                  type="button"
                  key={tf.id}
                  onClick={() => setTimeframe(tf.id)}
                  className="fnm-focus relative z-10 flex-1 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-200"
                  style={{ color: timeframe === tf.id ? "var(--ink)" : "var(--text-dim)" }}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sources */}
          <div className="space-y-4">
            <SourceGroup
              title="منابع فارسی"
              sources={PERSIAN_SOURCES}
              selected={selected}
              onToggle={toggleSource}
              onToggleAll={(v) => toggleGroup(PERSIAN_SOURCES, v)}
            />
            <SourceGroup
              title="منابع بین‌المللی"
              sources={INTL_SOURCES}
              selected={selected}
              onToggle={toggleSource}
              onToggleAll={(v) => toggleGroup(INTL_SOURCES, v)}
            />
          </div>

          {/* Search button */}
          <button
            type="button"
            onClick={handleSearch}
            disabled={isLoading}
            className="fnm-focus w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-bold text-base transition-transform duration-150 active:scale-95 disabled:opacity-60"
            style={{ background: "var(--accent)", color: "var(--ink)" }}
          >
            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            {status === "searching"
              ? "در حال جست‌وجو..."
              : status === "analyzing"
              ? "در حال تحلیل..."
              : "جست‌وجو کن"}
          </button>
        </div>

        {/* Error banner */}
        {errorMsg && (
          <div
            className="rounded-xl p-4 flex items-center gap-3 mb-6"
            style={{ background: "var(--negative-dim)", border: "1px solid var(--negative)" }}
          >
            <AlertTriangle className="w-5 h-5 flex-shrink-0" style={{ color: "var(--negative)" }} />
            <p className="text-sm">{errorMsg}</p>
          </div>
        )}

        {/* Idle */}
        {status === "idle" && !errorMsg && (
          <div className="rounded-2xl p-10 text-center" style={{ background: "var(--panel)", border: "1px dashed var(--line)" }}>
            <Newspaper className="w-8 h-8 mx-auto mb-3" style={{ color: "var(--text-dim)" }} />
            <p style={{ color: "var(--text-dim)" }}>
              هنوز جست‌وجویی انجام نشده. کلیدهای API را وارد کن، نام بازیکن را بده و دکمه جست‌وجو را بزن.
            </p>
          </div>
        )}

        {/* Loading (searching or analyzing) */}
        {isLoading && (
          <div className="rounded-2xl p-6" style={{ background: "var(--panel)", border: "1px solid var(--line)" }}>
            <div className="flex items-center gap-2 mb-4">
              <Radio className="w-4 h-4" style={{ color: "var(--accent)" }} />
              <span className="text-sm fnm-mono" style={{ color: "var(--text-dim)" }}>
                {status === "searching"
                  ? `در حال جست‌وجو با ${searchProvider === "tavily" ? "Tavily" : "Serper"}...`
                  : `در حال تحلیل ${searchCount} مقاله با Groq...`}
              </span>
            </div>
            <div className="space-y-2 mb-6">
              {activeSourceList.map((s, i) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 text-sm"
                  style={{ color: i <= scanIndex ? "var(--text)" : "var(--text-dim)" }}
                >
                  {i < scanIndex ? (
                    <CheckCircle2 className="fnm-pop-in w-4 h-4 flex-shrink-0" style={{ color: "var(--accent)" }} />
                  ) : i === scanIndex ? (
                    <Loader2 className="w-4 h-4 flex-shrink-0 animate-spin" style={{ color: "var(--accent)" }} />
                  ) : (
                    <span className="w-4 h-4 rounded-full inline-block flex-shrink-0" style={{ border: "1px solid var(--line)" }} />
                  )}
                  {s.label}
                </div>
              ))}
            </div>
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-12 rounded-lg fnm-shimmer-bg" />
              ))}
            </div>
          </div>
        )}

        {/* No results */}
        {status === "done" && results.length === 0 && (
          <div className="rounded-2xl p-10 text-center" style={{ background: "var(--panel)", border: "1px dashed var(--line)" }}>
            <Newspaper className="w-8 h-8 mx-auto mb-3" style={{ color: "var(--text-dim)" }} />
            <p style={{ color: "var(--text-dim)" }}>
              برای این بازه چیزی پیدا نشد. بازه را بزرگ‌تر کن یا منابع بیشتری انتخاب کن.
            </p>
          </div>
        )}

        {/* Results */}
        {status === "done" && results.length > 0 && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-3">
              <StatCard label="کل اخبار" value={results.length} color="#9aa3b5" Icon={Newspaper} />
              <StatCard label="مثبت" value={counts.positive} color="#3ddc97" Icon={TrendingUp} />
              <StatCard label="خنثی" value={counts.neutral} color="#f5b544" Icon={Minus} />
              <StatCard label="منفی" value={counts.negative} color="#ff5d6a" Icon={TrendingDown} />
            </div>

            <div className="text-xs fnm-mono" style={{ color: "var(--text-dim)" }}>
              {searchCount} مقاله از موتور جست‌وجو دریافت شد → {results.length} مورد توسط Groq تحلیل و فیلتر شد.
            </div>

            <div className="overflow-x-auto rounded-2xl" style={{ border: "1px solid var(--line)" }}>
              <table className="w-full text-sm" style={{ minWidth: "780px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--line)" }}>
                    <th className="text-right px-4 py-3 fnm-mono text-xs uppercase tracking-wider font-medium" style={{ color: "var(--text-dim)" }}>
                      تاریخ
                    </th>
                    <th className="text-right px-4 py-3 fnm-mono text-xs uppercase tracking-wider font-medium" style={{ color: "var(--text-dim)" }}>
                      خبر
                    </th>
                    <th className="text-right px-4 py-3 fnm-mono text-xs uppercase tracking-wider font-medium" style={{ color: "var(--text-dim)" }}>
                      احساسات
                    </th>
                    <th className="text-right px-4 py-3 fnm-mono text-xs uppercase tracking-wider font-medium" style={{ color: "var(--text-dim)" }}>
                      <span className="block">تعامل</span>
                      <span className="block font-normal normal-case mt-0.5" style={{ fontSize: "10px", color: "var(--text-dim)" }}>
                        در صورت وجود
                      </span>
                    </th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => (
                    <tr
                      key={i}
                      className="fnm-row-in transition-colors duration-200"
                      style={{ borderBottom: "1px solid var(--line)", animationDelay: i * 60 + "ms" }}
                    >
                      <td className="px-4 py-4 align-top fnm-mono text-xs whitespace-nowrap" dir="ltr" style={{ color: "var(--text-dim)" }}>
                        {r.date}
                      </td>
                      <td className="px-4 py-4 align-top" style={{ maxWidth: "420px" }}>
                        <div className="font-semibold mb-1">{r.title}</div>
                        <div className="text-xs mb-1.5" style={{ color: "var(--text-dim)" }}>
                          {r.summary}
                        </div>
                        <div className="flex items-center gap-2 text-xs flex-wrap">
                          <span className="rounded px-1.5 py-0.5 fnm-mono" style={{ background: "var(--panel-2)", color: "var(--text-dim)" }}>
                            {r.source}
                          </span>
                          <span style={{ color: "var(--text-dim)" }}>{r.language === "Persian" ? "فارسی" : "English"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 align-top whitespace-nowrap">
                        <SentimentPill label={r.sentimentLabel} score={r.sentimentScore} />
                      </td>
                      <td className="px-4 py-4 align-top fnm-mono text-xs" dir="ltr">
                        <div className="flex items-center gap-3" style={{ color: "var(--text-dim)" }}>
                          <span className="flex items-center gap-1">
                            <ThumbsUp className="w-3.5 h-3.5" />
                            {r.likes ?? "—"}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageCircle className="w-3.5 h-3.5" />
                            {r.comments ?? "—"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 align-top">
                        {r.url ? (
                          <a href={r.url} target="_blank" rel="noreferrer" className="fnm-focus inline-flex" style={{ color: "var(--accent)" }}>
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        ) : (
                          <span style={{ color: "var(--text-dim)" }}>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <p className="text-xs mt-8 text-center" style={{ color: "var(--text-dim)" }}>
          اخبار از موتور جست‌وجوی زنده دریافت می‌شوند. امتیاز احساسات و خلاصه‌ها توسط Groq با هوش مصنوعی تولید می‌شود و قطعی نیست.
        </p>
      </div>
    </div>
  );
}