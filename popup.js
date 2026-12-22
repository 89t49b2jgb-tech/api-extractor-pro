function renderApis() {
  chrome.storage.local.get(["apis"], (result) => {
    const list = document.getElementById("apiList");
    const apis = result.apis || [];
    list.innerHTML = "";

    if (apis.length === 0) {
      list.innerHTML = "<p style='text-align:center; color:#64748b; padding: 20px 0;'>لا توجد بيانات حالياً.. اكتب رابط أي موقع بالأعلى واضغط <b>استخراج</b></p>";
      return;
    }

    apis.forEach((api, idx) => {
      const div = document.createElement("div");
      div.className = "item";
      div.style.borderRight = `4px solid ${api.color || "#38bdf8"}`;
      div.innerHTML = `
        <div class="top">
          <span class="cat" style="color:${api.color || "#4ade80"};">${api.badge || "📄 API بيانات"}</span>
          <span class="method">${api.method} • ${api.status}</span>
        </div>
        <div style="font-size: 11px; color: #e2e8f0; margin-bottom: 6px; background: #0f172a; padding: 4px 8px; border-radius: 4px;">
          💡 ${api.advice || ""}
        </div>
        <div class="url">${api.url}</div>
        <div class="actions">
          <button class="copyFull" data-idx="${idx}">نسخ الكود الكامل للمبرمج</button>
          <button class="copyUrl" data-url="${api.url}">الرابط فقط</button>
        </div>
      `;
      list.appendChild(div);
    });

    document.querySelectorAll(".copyFull").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const api = apis[e.target.getAttribute("data-idx")];
        navigator.clipboard.writeText(JSON.stringify(api, null, 2));
        e.target.innerText = "تم النسخ بنجاح ✅";
        setTimeout(() => e.target.innerText = "نسخ الكود الكامل للمبرمج", 1500);
      });
    });

    document.querySelectorAll(".copyUrl").forEach(btn => {
      btn.addEventListener("click", (e) => {
        navigator.clipboard.writeText(e.target.getAttribute("data-url"));
        e.target.innerText = "تم ✅";
        setTimeout(() => e.target.innerText = "الرابط فقط", 1500);
      });
    });
  });
}

document.getElementById("scanBtn").addEventListener("click", () => {
  const url = document.getElementById("targetUrl").value;
  if (url) chrome.runtime.sendMessage({ action: "open_url", url });
});

document.getElementById("clearBtn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "clear" }, () => renderApis());
});

renderApis();
