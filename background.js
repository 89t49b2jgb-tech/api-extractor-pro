let capturedApis = [];
let networkHeaders = {};
let targetDomain = "";

const IGNORE_EXT = /\.(js|css|png|jpg|jpeg|gif|svg|woff|woff2|ttf|ico|map|mp4|webm)(\?|$)/i;
const IGNORE_WORDS = [
  "assets-proxy", "google-analytics", "googletagmanager", "facebook.com",
  "doubleclick", "sentry.io", "hotjar", "static/", "/assets/",
  "event_logging", "/rum", "telemetry", "metrics", "/log", "analytics", "tracking", "pixel", "collect"
];

chrome.runtime.onInstalled.addListener(() => {
  capturedApis = [];
  chrome.storage.local.set({ apis: [] });
});

function isJsonData(text) {
  if (!text) return false;
  const trimmed = text.trim();
  return (trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"));
}

function analyzeForApp(url, responseText) {
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.includes("health") || lowerUrl.includes("ping") || lowerUrl.includes("check") || lowerUrl.includes("config") || lowerUrl.includes("flags")) {
    return {
      score: 1,
      badge: "⚙️ إعدادات داخلية للموقع",
      advice: "خاص بعمل الموقع نفسه، غالباً مش هتحتاجه في الـ App.",
      color: "#94a3b8"
    };
  }

  try {
    const data = JSON.parse(responseText);
    if (Array.isArray(data)) {
      if (data.length > 0) {
        return {
          score: 3,
          badge: `🌟 ممتاز للتطبيق (${data.length} عنصر)`,
          advice: "يحتوي على قائمة بيانات جاهزة للعرض في شاشات التطبيق.",
          color: "#4ade80"
        };
      } else {
        return {
          score: 2,
          badge: "⚠️ قائمة فارغة (0 عنصر)",
          advice: "الرابط شغال لكن مفيهوش بيانات حالياً.",
          color: "#facc15"
        };
      }
    }

    const keys = Object.keys(data);
    const listKey = keys.find(k => Array.isArray(data[k]));
    if (listKey) {
      const count = data[listKey].length;
      if (count > 0) {
        return {
          score: 3,
          badge: `🌟 ممتاز للتطبيق (${listKey}: ${count} عنصر)`,
          advice: "مناسب جداً لسحب البيانات وعرضها في تطبيقك.",
          color: "#4ade80"
        };
      } else {
        return {
          score: 2,
          badge: `⚠️ قائمة فارغة (${listKey}: 0)`,
          advice: "فارغ حالياً، تصفح الموقع أو ابحث عن منتج عشان يتملي.",
          color: "#facc15"
        };
      }
    }

    if (keys.length >= 2) {
      return {
        score: 2,
        badge: "📄 بيانات تفاصيل / عنصر واحد",
        advice: "ينفع لصفحة تفاصيل منتج أو بيانات مستخدم في الـ App.",
        color: "#38bdf8"
      };
    }
  } catch (e) {}

  return {
    score: 1,
    badge: "⚙️ استجابة نظام",
    advice: "بيانات تقنية بسيطة، غالباً غير مفيدة للتطبيق.",
    color: "#94a3b8"
  };
}

chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    networkHeaders[details.url] = details.requestHeaders;
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders", "extraHeaders"]
);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "save_api") {
    const item = msg.data;
    if (!item.url || item.url.startsWith("data:") || item.url.startsWith("blob:")) return;

    const fullUrl = item.url.startsWith("http") ? item.url : (sender.tab ? new URL(item.url, sender.tab.url).href : item.url);

    if (IGNORE_EXT.test(fullUrl)) return;
    if (IGNORE_WORDS.some(word => fullUrl.toLowerCase().includes(word))) return;
    if (!isJsonData(item.response)) return;

    if (targetDomain && sender.tab && sender.tab.url && !sender.tab.url.includes(targetDomain)) {
      return;
    }

    const extraHeaders = networkHeaders[fullUrl] || [];
    const analysis = analyzeForApp(fullUrl, item.response);

    const entry = {
      ...analysis,
      url: fullUrl,
      method: item.method,
      status: item.status,
      headers: { ...item.headers, _browserHeaders: extraHeaders },
      body: item.body,
      responseSample: item.response,
      time: new Date().toLocaleTimeString()
    };

    capturedApis = capturedApis.filter(a => !(a.url === entry.url && a.method === entry.method));
    capturedApis.unshift(entry);
    // ترتيب تلقائي بحيث الممتاز للتطبيق يظهر فوق دايماً
    capturedApis.sort((a, b) => b.score - a.score);

    if (capturedApis.length > 20) capturedApis.pop();
    chrome.storage.local.set({ apis: capturedApis });
  }

  if (msg.action === "open_url") {
    let target = msg.url.trim();
    if (!target.startsWith("http")) target = "https://" + target;
    try {
      targetDomain = new URL(target).hostname.replace("www.", "");
    } catch (e) {
      targetDomain = "";
    }
    capturedApis = [];
    networkHeaders = {};
    chrome.storage.local.set({ apis: [] }, () => {
      chrome.tabs.create({ url: target, active: true });
    });
  }

  if (msg.action === "clear") {
    capturedApis = [];
    networkHeaders = {};
    targetDomain = "";
    chrome.storage.local.set({ apis: [] });
    sendResponse({ status: "cleared" });
  }
});
