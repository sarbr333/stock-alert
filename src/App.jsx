import { useState, useEffect, useRef, useCallback } from "react";

const FINNHUB_BASE = "https://finnhub.io/api/v1";

async function fetchQuote(symbol, apiKey) {
  const res = await fetch(
    `${FINNHUB_BASE}/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(apiKey)}`
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.c === 0 && data.h === 0 && data.l === 0) return null;
  return data;
}

async function searchSymbol(query, apiKey) {
  const res = await fetch(
    `${FINNHUB_BASE}/search?q=${encodeURIComponent(query)}&token=${encodeURIComponent(apiKey)}`
  );
  if (!res.ok) return [];
  const data = await res.json();
  return (data.result || [])
    .filter((r) => r.type === "Common Stock" && !r.symbol.includes("."))
    .slice(0, 6);
}

function AlertItem({ alert, onRemove, quoteData }) {
  const cp = quoteData?.c ?? null;
  const triggered = cp !== null && cp <= alert.threshold;
  const pctFromThreshold =
    cp !== null
      ? (((cp - alert.threshold) / alert.threshold) * 100).toFixed(2)
      : null;

  return (
    <div
      style={{
        background: triggered
          ? "rgba(255, 59, 48, 0.08)"
          : "rgba(255,255,255,0.03)",
        border: triggered
          ? "1px solid rgba(255, 59, 48, 0.4)"
          : "1px solid rgba(255,255,255,0.06)",
        borderRadius: 16,
        padding: "20px 24px",
        marginBottom: 12,
        transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
        animation: triggered ? "pulse 2s infinite" : "none",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 22, fontWeight: 700, color: "#fff", letterSpacing: "0.02em" }}>
              {alert.symbol}
            </span>
            {triggered && (
              <span style={{ background: "rgba(255, 59, 48, 0.2)", color: "#ff3b30", fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 20, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: "'JetBrains Mono', monospace" }}>
                ⚠ 已触发
              </span>
            )}
          </div>
          {alert.name && (
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.3)", marginBottom: 10 }}>{alert.name}</div>
          )}
          <div style={{ display: "flex", gap: 24, alignItems: "baseline", flexWrap: "wrap" }}>
            <div>
              <span style={labelStyle}>提醒价</span>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, color: "#ff9f0a", fontWeight: 600, marginTop: 2 }}>
                ${alert.threshold.toFixed(2)}
              </div>
            </div>
            {cp !== null && (
              <>
                <div>
                  <span style={labelStyle}>当前价</span>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, color: triggered ? "#ff3b30" : "#30d158", fontWeight: 600, marginTop: 2 }}>
                    ${cp.toFixed(2)}
                  </div>
                </div>
                <div>
                  <span style={labelStyle}>日涨跌</span>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 14, color: quoteData.dp >= 0 ? "#30d158" : "#ff3b30", fontWeight: 500, marginTop: 4 }}>
                    {quoteData.dp >= 0 ? "+" : ""}{quoteData.dp?.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <span style={labelStyle}>距提醒价</span>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 14, color: triggered ? "#ff3b30" : "rgba(255,255,255,0.5)", fontWeight: 500, marginTop: 4 }}>
                    {pctFromThreshold > 0 ? "+" : ""}{pctFromThreshold}%
                  </div>
                </div>
              </>
            )}
            {cp === null && (
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.25)", marginTop: 6 }}>加载中...</div>
            )}
          </div>
        </div>
        <button
          onClick={() => onRemove(alert.id)}
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.4)", width: 32, height: 32, borderRadius: 10, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, transition: "all 0.2s", flexShrink: 0 }}
          onMouseEnter={(e) => { e.target.style.background = "rgba(255, 59, 48, 0.15)"; e.target.style.color = "#ff3b30"; }}
          onMouseLeave={(e) => { e.target.style.background = "rgba(255,255,255,0.05)"; e.target.style.color = "rgba(255,255,255,0.4)"; }}
        >
          ×
        </button>
      </div>
    </div>
  );
}

const labelStyle = {
  fontSize: 11, color: "rgba(255,255,255,0.35)", textTransform: "uppercase",
  letterSpacing: "0.1em", fontFamily: "'JetBrains Mono', monospace",
};

const inputStyle = {
  width: "100%", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 10, padding: "12px 14px", color: "#fff", fontSize: 15,
  fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, boxSizing: "border-box", transition: "all 0.2s",
};

export default function StockAlertApp() {
  const [apiKey, setApiKey] = useState("");
  const [apiKeySet, setApiKeySet] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [symbol, setSymbol] = useState("");
  const [threshold, setThreshold] = useState("");
  const [notifPermission, setNotifPermission] = useState("default");
  const [triggeredIds, setTriggeredIds] = useState(new Set());
  const [quotes, setQuotes] = useState({});
  const [showNotifBanner, setShowNotifBanner] = useState(true);
  const [searchResults, setSearchResults] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdate, setLastUpdate] = useState(null);
  const [pollInterval, setPollInterval] = useState(15);
  const searchTimeout = useRef(null);
  const pollRef = useRef(null);

  useEffect(() => {
    if (!apiKeySet || symbol.length < 1) { setSearchResults([]); setShowSearch(false); return; }
    clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(async () => {
      try {
        const results = await searchSymbol(symbol, apiKey);
        setSearchResults(results);
        setShowSearch(results.length > 0);
      } catch { setSearchResults([]); }
    }, 400);
    return () => clearTimeout(searchTimeout.current);
  }, [symbol, apiKeySet]);

  const fetchAllQuotes = useCallback(async () => {
    if (!apiKeySet || alerts.length === 0) return;
    const symbols = [...new Set(alerts.map((a) => a.symbol))];
    const newQuotes = { ...quotes };
    for (const sym of symbols) {
      try {
        const data = await fetchQuote(sym, apiKey);
        if (data) newQuotes[sym] = data;
        if (symbols.length > 1) await new Promise((r) => setTimeout(r, 250));
      } catch (err) { console.error(`Error fetching ${sym}:`, err); }
    }
    setQuotes(newQuotes);
    setLastUpdate(new Date());
  }, [apiKeySet, apiKey, alerts]);

  useEffect(() => {
    fetchAllQuotes();
    pollRef.current = setInterval(fetchAllQuotes, pollInterval * 1000);
    return () => clearInterval(pollRef.current);
  }, [fetchAllQuotes, pollInterval]);

  useEffect(() => {
    alerts.forEach((alert) => {
      const q = quotes[alert.symbol];
      if (!q) return;
      const cp = q.c;
      if (cp <= alert.threshold && !triggeredIds.has(alert.id)) {
        setTriggeredIds((prev) => new Set([...prev, alert.id]));
        if (Notification.permission === "granted") {
          try { new Notification(`📉 ${alert.symbol} 股价提醒`, { body: `当前价 $${cp.toFixed(2)} 已跌破你设定的 $${alert.threshold.toFixed(2)}`, tag: alert.id }); } catch {}
        }
      }
      if (cp > alert.threshold && triggeredIds.has(alert.id)) {
        setTriggeredIds((prev) => { const next = new Set(prev); next.delete(alert.id); return next; });
      }
    });
  }, [quotes, alerts]);

  const requestNotifPermission = async () => { try { const perm = await Notification.requestPermission(); setNotifPermission(perm); } catch {} };

  const addAlert = async () => {
    const sym = symbol.trim().toUpperCase();
    const thresh = parseFloat(threshold);
    if (!sym || isNaN(thresh) || thresh <= 0) return;
    setError("");
    try {
      const data = await fetchQuote(sym, apiKey);
      if (!data) { setError(`无法找到股票 ${sym}，请检查代码`); return; }
      setQuotes((prev) => ({ ...prev, [sym]: data }));
    } catch (err) {
      if (err.message.includes("401") || err.message.includes("403")) { setError("API Key 无效，请检查"); return; }
      setError(`获取 ${sym} 报价失败: ${err.message}`); return;
    }
    if (alerts.find((a) => a.symbol === sym && a.threshold === thresh)) { setError("已存在相同提醒"); return; }
    setAlerts((prev) => [...prev, { id: Date.now().toString(), symbol: sym, threshold: thresh, name: searchResults.find((r) => r.symbol === sym)?.description || "", createdAt: new Date() }]);
    setSymbol(""); setThreshold(""); setShowSearch(false);
  };

  const removeAlert = (id) => setAlerts((prev) => prev.filter((a) => a.id !== id));
  const handleKeyDown = (e) => { if (e.key === "Enter") { if (!apiKeySet) { if (apiKey.trim().length > 5) { setApiKeySet(true); setError(""); } } else addAlert(); } };
  const selectSearchResult = (result) => { setSymbol(result.symbol); setShowSearch(false); };

  if (!apiKeySet) {
    return (
      <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#fff", fontFamily: "'Outfit', 'Noto Sans SC', sans-serif", padding: "40px 20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@300;400;500;600;700&family=Noto+Sans+SC:wght@300;400;500;700&display=swap" rel="stylesheet" />
        <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } } input::placeholder { color: rgba(255,255,255,0.2); } input:focus { outline: none; border-color: rgba(255, 159, 10, 0.5) !important; box-shadow: 0 0 0 3px rgba(255, 159, 10, 0.08); }`}</style>
        <div style={{ maxWidth: 440, width: "100%", animation: "fadeIn 0.6s ease" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
            <div style={{ width: 44, height: 44, borderRadius: 14, background: "linear-gradient(135deg, #ff9f0a 0%, #ff6723 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>📉</div>
            <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>股价提醒</h1>
          </div>
          <p style={{ fontSize: 14, color: "rgba(255,255,255,0.4)", margin: "0 0 32px", lineHeight: 1.7 }}>
            接入 Finnhub 实时美股数据。跌破设定价格时弹窗通知你。
          </p>
          <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 18, padding: 28 }}>
            <label style={{ ...labelStyle, display: "block", marginBottom: 10 }}>Finnhub API Key</label>
            <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} onKeyDown={handleKeyDown} placeholder="粘贴你的 API Key" style={{ ...inputStyle, marginBottom: 12 }} />
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.25)", margin: "0 0 20px", lineHeight: 1.6 }}>
              免费获取 →{" "}
              <a href="https://finnhub.io/register" target="_blank" rel="noopener" style={{ color: "#ff9f0a", textDecoration: "none", borderBottom: "1px solid rgba(255,159,10,0.3)" }}>finnhub.io/register</a>
              　注册后即可获得 Key，免费版 60次/分钟
            </p>
            <button onClick={() => { if (apiKey.trim().length > 5) { setApiKeySet(true); } }} disabled={apiKey.trim().length <= 5}
              style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: apiKey.trim().length > 5 ? "linear-gradient(135deg, #ff9f0a 0%, #ff6723 100%)" : "rgba(255,255,255,0.05)", color: apiKey.trim().length > 5 ? "#000" : "rgba(255,255,255,0.2)", fontSize: 15, fontWeight: 600, cursor: apiKey.trim().length > 5 ? "pointer" : "not-allowed", transition: "all 0.3s", fontFamily: "'Outfit', sans-serif" }}>
              开始使用
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0f", color: "#fff", fontFamily: "'Outfit', 'Noto Sans SC', sans-serif", padding: "40px 20px" }}>
      <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@300;400;500;600;700&family=Noto+Sans+SC:wght@300;400;500;700&display=swap" rel="stylesheet" />
      <style>{`
        @keyframes pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255, 59, 48, 0.15); } 50% { box-shadow: 0 0 20px 4px rgba(255, 59, 48, 0.1); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes glow { 0%, 100% { opacity: 0.3; } 50% { opacity: 0.6; } }
        input::placeholder { color: rgba(255,255,255,0.2); }
        input:focus { outline: none; border-color: rgba(255, 159, 10, 0.5) !important; box-shadow: 0 0 0 3px rgba(255, 159, 10, 0.08); }
      `}</style>

      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 36, animation: "fadeIn 0.6s ease", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg, #ff9f0a 0%, #ff6723 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>📉</div>
              <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: "-0.02em" }}>股价提醒</h1>
            </div>
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.3)", margin: 0 }}>Finnhub 实时数据 · 每 {pollInterval} 秒刷新</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <select value={pollInterval} onChange={(e) => setPollInterval(Number(e.target.value))}
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, color: "rgba(255,255,255,0.5)", padding: "6px 8px", fontSize: 11, fontFamily: "'JetBrains Mono', monospace", cursor: "pointer" }}>
              <option value={10}>10s</option>
              <option value={15}>15s</option>
              <option value={30}>30s</option>
              <option value={60}>60s</option>
            </select>
            <button onClick={() => { setApiKeySet(false); setApiKey(""); }}
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, color: "rgba(255,255,255,0.4)", padding: "6px 10px", fontSize: 11, cursor: "pointer" }}>
              换 Key
            </button>
          </div>
        </div>

        {/* Notification Banner */}
        {showNotifBanner && notifPermission !== "granted" && (
          <div style={{ background: "linear-gradient(135deg, rgba(255,159,10,0.08) 0%, rgba(255,103,35,0.05) 100%)", border: "1px solid rgba(255,159,10,0.15)", borderRadius: 14, padding: "14px 20px", marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, animation: "fadeIn 0.6s ease 0.1s both" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>开启浏览器通知</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>股价触发时弹窗提醒</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={requestNotifPermission} style={{ background: "linear-gradient(135deg, #ff9f0a, #ff6723)", border: "none", color: "#000", padding: "8px 16px", borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>允许</button>
              <button onClick={() => setShowNotifBanner(false)} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)", padding: "8px 12px", borderRadius: 10, fontSize: 12, cursor: "pointer" }}>跳过</button>
            </div>
          </div>
        )}

        {/* Input Area */}
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 18, padding: 24, marginBottom: 28, animation: "fadeIn 0.6s ease 0.2s both" }}>
          <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 180px", position: "relative" }}>
              <label style={{ ...labelStyle, display: "block", marginBottom: 8 }}>股票代码</label>
              <input type="text" value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} onKeyDown={handleKeyDown} onFocus={() => searchResults.length > 0 && setShowSearch(true)} placeholder="搜索 如 AAPL" style={inputStyle} />
              {showSearch && (
                <div style={{ position: "absolute", top: "100%", left: 0, right: 0, marginTop: 4, background: "#1a1a24", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, overflow: "hidden", zIndex: 100, boxShadow: "0 12px 40px rgba(0,0,0,0.5)" }}>
                  {searchResults.map((r) => (
                    <div key={r.symbol} onClick={() => selectSearchResult(r)}
                      style={{ padding: "10px 14px", cursor: "pointer", borderBottom: "1px solid rgba(255,255,255,0.04)", transition: "background 0.15s", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,159,10,0.08)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                      <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: 600, color: "#ff9f0a" }}>{r.symbol}</span>
                      <span style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", maxWidth: "60%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ flex: "1 1 140px" }}>
              <label style={{ ...labelStyle, display: "block", marginBottom: 8 }}>跌破价格 (USD)</label>
              <input type="number" value={threshold} onChange={(e) => setThreshold(e.target.value)} onKeyDown={handleKeyDown} placeholder="如 150.00" style={inputStyle} />
            </div>
          </div>

          {error && (
            <div style={{ background: "rgba(255,59,48,0.08)", border: "1px solid rgba(255,59,48,0.2)", borderRadius: 10, padding: "10px 14px", marginBottom: 12, fontSize: 13, color: "#ff6961" }}>{error}</div>
          )}

          <button onClick={addAlert} disabled={!symbol.trim() || !threshold}
            style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: symbol.trim() && threshold ? "linear-gradient(135deg, #ff9f0a 0%, #ff6723 100%)" : "rgba(255,255,255,0.05)", color: symbol.trim() && threshold ? "#000" : "rgba(255,255,255,0.2)", fontSize: 15, fontWeight: 600, cursor: symbol.trim() && threshold ? "pointer" : "not-allowed", transition: "all 0.3s", fontFamily: "'Outfit', sans-serif" }}>
            + 添加提醒
          </button>
        </div>

        {/* Alerts List */}
        {alerts.length > 0 && (
          <div style={{ animation: "fadeIn 0.4s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0, color: "rgba(255,255,255,0.5)" }}>监控中 ({alerts.length})</h2>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#30d158", animation: "glow 2s infinite" }} />
                <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", fontFamily: "'JetBrains Mono', monospace" }}>
                  {lastUpdate ? `${lastUpdate.toLocaleTimeString("zh-CN")} 更新` : "连接中..."}
                </span>
              </div>
            </div>
            {alerts.map((alert) => (
              <AlertItem key={alert.id} alert={alert} onRemove={removeAlert} quoteData={quotes[alert.symbol] ?? null} />
            ))}
          </div>
        )}

        {/* Empty State */}
        {alerts.length === 0 && (
          <div style={{ textAlign: "center", padding: "60px 20px", animation: "fadeIn 0.6s ease 0.3s both" }}>
            <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.3 }}>📊</div>
            <div style={{ fontSize: 15, color: "rgba(255,255,255,0.25)", lineHeight: 1.6 }}>
              还没有提醒<br />输入股票代码和目标价格开始监控
            </div>
          </div>
        )}

        {/* Footer */}
        <div style={{ textAlign: "center", marginTop: 48, padding: "20px 0", borderTop: "1px solid rgba(255,255,255,0.04)" }}>
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.15)", margin: 0, lineHeight: 1.8 }}>
            数据来源: Finnhub.io · 免费版限 60次/分钟<br />请保持页面打开以持续监控 · 非交易时间显示最新收盘价
          </p>
        </div>
      </div>
    </div>
  );
}
