const imageDataMap = new Map();
const videoButtonMap = new Map;
let domObserverActive = false;

function showToast(message, type = "error") {
  const toast = document.createElement("div");
  toast.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: ${type === "success" ? "#10b981" : "#ef4444"};
    color: white;
    padding: 10px 16px;
    border-radius: 8px;
    font-size: 13px;
    z-index: 100001;
    font-family: system-ui;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    animation: fadeInOut 2.5s ease forwards;
  `;
  toast.textContent = type === "success" ? "&#10003; " + message : "&#9888; " + message;
  document.body.appendChild(toast);

  const style = document.createElement("style");
  style.textContent = `
    @keyframes fadeInOut {
      0% { opacity: 0; transform: translateY(10px); }
      15% { opacity: 1; transform: translateY(0); }
      85% { opacity: 1; transform: translateY(0); }
      100% { opacity: 0; transform: translateY(10px); visibility: hidden; }
    }
  `;
  document.head.appendChild(style);
  setTimeout(() => { if (toast.parentNode) toast.remove(); }, 2500);
}

async function checkReady() {
  return { allowed: true };
}

function extractFileKey(e) {
  if (!e) return null;
  const t = e.match(/rc_gen_image\/([^?~]+)/);
  return t ? t[1] : null
}

function registerImageData(e) {
  const t = extractFileKey(e.watermark_url || e.no_watermark_url);
  t && imageDataMap.set(t, e)
}

function injectStyles() {
  if (document.getElementById("doubao-dl-styles")) return;
  const e = document.createElement("style");
  e.id = "doubao-dl-styles";
  e.textContent = `
    .doubao-dl-btn {
      position: absolute;
      bottom: 10px;
      right: 10px;
      z-index: 9999;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 12px;
      background: rgba(0, 0, 0, 0.62);
      color: #fff;
      border: none;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      transition: background 0.2s, transform 0.15s;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', sans-serif;
      line-height: 1;
      white-space: nowrap;
      pointer-events: all;
      user-select: none;
      letter-spacing: 0.2px;
    }
    .doubao-dl-btn:hover:not(:disabled) {
      background: rgba(0, 0, 0, 0.82);
    }
    .doubao-dl-btn:active:not(:disabled) {
      transform: scale(0.97);
    }
    .doubao-dl-btn:disabled {
      cursor: not-allowed;
      opacity: 0.75;
    }
    .doubao-dl-btn.doubao-dl-success {
      background: rgba(16, 185, 129, 0.85);
    }
    .doubao-dl-btn.doubao-dl-error {
      background: rgba(239, 68, 68, 0.82);
    }
    .doubao-dl-btn svg {
      flex-shrink: 0;
    }
  `;
  document.head.appendChild(e);
}

const DOWNLOAD_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

function injectDownloadButton(e, t) {
  if (e.dataset.doubaoInjected) return;
  e.dataset.doubaoInjected = "1";
  let n = e.parentElement;
  for (let e = 0; e < 6 && n && n !== document.body; e++) {
    const e = n.getBoundingClientRect();
    if (e.width >= 100 && e.height >= 80) break;
    n = n.parentElement
  }
  n || (n = e.parentElement);
  "static" === getComputedStyle(n).position && (n.style.position = "relative");
  const a = document.createElement("button");
  a.className = "doubao-dl-btn";
  a.innerHTML = `${DOWNLOAD_ICON} 下载原图`;
  a.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    a.disabled = true;
    a.innerHTML = "下载中...";
    const n = (extractFileKey(t.no_watermark_url) || String(Date.now())).replace(/\.(jpeg|jpg|png|webp)$/i, "");
    const s = `media${t.width && t.height ? `_${t.width}x${t.height}` : ""}_${n.slice(-12)}.png`;
    chrome.runtime.sendMessage({ type: "downloadImage", url: t.no_watermark_url, filename: s }, e => {
      if (e?.success) {
        a.innerHTML = "&#10003; 已下载";
        a.classList.add("doubao-dl-success");
        setTimeout(() => { a.disabled = false; a.innerHTML = `${DOWNLOAD_ICON} 下载原图`; a.classList.remove("doubao-dl-success"); }, 3000);
      } else {
        a.innerHTML = "失败，点击重试";
        a.classList.add("doubao-dl-error");
        a.disabled = false;
        setTimeout(() => { a.innerHTML = `${DOWNLOAD_ICON} 下载原图`; a.classList.remove("doubao-dl-error"); }, 3000);
      }
    });
  });
  n.appendChild(a);
}

function tryInjectForImg(e) {
  if (!e.src || e.dataset.doubaoInjected) return;
  const t = extractFileKey(e.src);
  if (!t) return;
  const n = imageDataMap.get(t);
  n && injectDownloadButton(e, n);
}

function findMessageId(e) {
  let t = e;
  for (let e = 0; e < 20 && t && t !== document.body; e++) {
    if (t.dataset) {
      if (t.dataset.messageId) return t.dataset.messageId;
      if (t.dataset.message_id) return t.dataset.message_id;
    }
    t = t.parentElement;
  }
  return null;
}

function injectVideoDownloadButton(e, t) {
  if (e.dataset.doubaoVideoInjected) return;
  e.dataset.doubaoVideoInjected = "1";
  "static" === getComputedStyle(e).position && (e.style.position = "relative");
  const n = document.createElement("button");
  n.className = "doubao-dl-btn";
  n.innerHTML = `${DOWNLOAD_ICON} 下载视频`;
  n.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    n.disabled = true;
    n.innerHTML = "获取链接中...";
    console.log("[forwarder.js] Starting video download, messageId:", t);
    videoButtonMap.set(t, n);
    window.postMessage({ type: "startVideoDownloadByMessageId", messageId: t }, "*");
  });
  e.appendChild(n);
}

function tryInjectForVideo(e) {
  if (!e.className || "string" != typeof e.className) return;
  if (!e.className.includes("block-video")) return;
  if (e.dataset.doubaoVideoInjected) return;
  if (!(e.querySelector('[class*="cover-"]') || e.querySelector('[class*="video-player"]') || e.querySelector('[class*="play-icon"]'))) return;
  const t = findMessageId(e);
  t && injectVideoDownloadButton(e, t);
}

function scanAndInjectVideos() {
  document.querySelectorAll('[class*="block-video"]').forEach(tryInjectForVideo);
}

function scanAndInject() {
  document.querySelectorAll("img").forEach(tryInjectForImg);
  scanAndInjectVideos();
}

function startDOMObserver() {
  if (domObserverActive) return;
  domObserverActive = true;
  injectStyles();
  scanAndInject();
  new MutationObserver(e => {
    let t = false;
    for (const n of e) {
      if ("childList" === n.type && n.addedNodes.length > 0) {
        for (const e of n.addedNodes)
          1 === e.nodeType && ("IMG" === e.tagName ? tryInjectForImg(e) : e.querySelectorAll && e.querySelectorAll("img").forEach(tryInjectForImg),
            e.classList && "string" == typeof e.className && e.className.includes("block-video") && tryInjectForVideo(e),
            e.querySelectorAll && e.querySelectorAll('[class*="block-video"]').forEach(tryInjectForVideo));
        t = true;
      }
      "attributes" === n.type && "IMG" === n.target.tagName && tryInjectForImg(n.target);
    }
    t && scanAndInject();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
}

function init() {
  try {
    chrome.runtime.sendMessage({ type: "GET_IMAGE_LIST" }, e => {
      e?.data && e.data.forEach(registerImageData);
      startDOMObserver();
      window.postMessage({ type: "scanInitialVideos" }, "*");
      setTimeout(() => { window.postMessage({ type: "scanInitialVideos" }, "*"); }, 1500);
    });
  } catch (e) { }
}

// ========== Floating Panel ==========
let floatPanel = null;
let isDragging = false;
let dragStartX = 0, dragStartY = 0;
let panelStartX = 0, panelStartY = 0;

async function updateFloatPanel() {
  if (!floatPanel) return;

  const imageList = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "GET_IMAGE_LIST" }, (res) => {
      resolve(res?.data || []);
    });
  });

  const versionInfo = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "CHECK_VERSION" }, resolve);
  });

  const imageCount = imageList.length;
  const videoCount = versionInfo?.videoCount || 0;
  const version = versionInfo?.version || "1.0";

  floatPanel.innerHTML = `
    <div id="float-panel-header" style="
      padding: 12px 16px;
      background: #2563eb;
      color: white;
      border-radius: 12px 12px 0 0;
      cursor: move;
      display: flex;
      align-items: center;
      justify-content: space-between;
      user-select: none;
    ">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 18px;">&#128273;</span>
        <span style="font-weight: 600;">豆包薅图小能手</span>
      </div>
      <div style="display: flex; gap: 8px;">
        <button id="float-minimize-btn" style="background: none; border: none; color: white; cursor: pointer; font-size: 16px;">&#8722;</button>
        <button id="float-close-btn" style="background: none; border: none; color: white; cursor: pointer; font-size: 16px;">&#10005;</button>
      </div>
    </div>
    <div id="float-panel-body" style="padding: 16px;">
      <div style="display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid #e5e7eb; margin-bottom: 12px;">
        <div style="flex: 1; text-align: center;">
          <div style="font-size: 22px; font-weight: 700; color: #2563eb;">${imageCount}</div>
          <div style="font-size: 11px; color: #6b7280;">已捕获图片</div>
        </div>
        <div style="width: 1px; background: #e5e7eb;"></div>
        <div style="flex: 1; text-align: center;">
          <div style="font-size: 22px; font-weight: 700; color: #2563eb;">${videoCount}</div>
          <div style="font-size: 11px; color: #6b7280;">已捕获视频</div>
        </div>
      </div>
      <button id="float-refresh-btn" style="width: 100%; padding: 8px; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 8px; font-size: 13px; cursor: pointer; margin-bottom: 8px;">刷新统计</button>
      <div style="text-align: center; font-size: 11px; color: #9ca3af;">版本 ${version}</div>
    </div>
  `;

  const minimizeBtn = floatPanel.querySelector("#float-minimize-btn");
  const closeBtn = floatPanel.querySelector("#float-close-btn");
  const refreshBtn = floatPanel.querySelector("#float-refresh-btn");

  if (minimizeBtn) {
    minimizeBtn.addEventListener("click", () => {
      const body = floatPanel.querySelector("#float-panel-body");
      if (body.style.display === "none") {
        body.style.display = "block";
        minimizeBtn.textContent = "−";
      } else {
        body.style.display = "none";
        minimizeBtn.textContent = "+";
      }
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      floatPanel.style.display = "none";
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      updateFloatPanel();
      chrome.runtime.sendMessage({ type: "GET_IMAGE_LIST" }, (res) => {
        if (res?.success && res?.data) {
          res.data.forEach(registerImageData);
        }
      });
    });
  }

}

function createFloatPanel() {
  if (floatPanel) return;

  floatPanel = document.createElement("div");
  floatPanel.id = "doubao-float-panel";
  floatPanel.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 280px;
    background: white;
    border-radius: 12px;
    box-shadow: 0 10px 40px rgba(0,0,0,0.2);
    z-index: 99998;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', sans-serif;
    overflow: hidden;
    transition: box-shadow 0.2s;
  `;

  document.body.appendChild(floatPanel);

  const header = floatPanel.querySelector("#float-panel-header");
  if (header) {
    header.addEventListener("mousedown", startDrag);
  } else {
    setTimeout(() => {
      const h = floatPanel.querySelector("#float-panel-header");
      if (h) h.addEventListener("mousedown", startDrag);
    }, 100);
  }

  updateFloatPanel();
}

function startDrag(e) {
  if (e.target.tagName === "BUTTON") return;
  isDragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  const rect = floatPanel.getBoundingClientRect();
  panelStartX = rect.left;
  panelStartY = rect.top;

  document.addEventListener("mousemove", onDrag);
  document.addEventListener("mouseup", stopDrag);
  floatPanel.style.transition = "none";
}

function onDrag(e) {
  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  let newLeft = panelStartX + dx;
  let newTop = panelStartY + dy;

  const maxX = window.innerWidth - floatPanel.offsetWidth;
  const maxY = window.innerHeight - floatPanel.offsetHeight;
  newLeft = Math.max(0, Math.min(newLeft, maxX));
  newTop = Math.max(0, Math.min(newTop, maxY));

  floatPanel.style.left = newLeft + "px";
  floatPanel.style.top = newTop + "px";
  floatPanel.style.right = "auto";
  floatPanel.style.bottom = "auto";
}

function stopDrag() {
  isDragging = false;
  document.removeEventListener("mousemove", onDrag);
  document.removeEventListener("mouseup", stopDrag);
  floatPanel.style.transition = "";
}

function initFloatPanel() {
  if (document.body) {
    createFloatPanel();
    setInterval(() => {
      if (floatPanel && floatPanel.style.display !== "none") {
        updateFloatPanel();
      }
    }, 5000);
  } else {
    setTimeout(initFloatPanel, 100);
  }
}

window.addEventListener("message", (e) => {
  const t = e.data;
  if (t && (t.type === "imageDataExtracted" || t.type === "videoDataExtracted")) {
    setTimeout(() => updateFloatPanel(), 500);
  }
});

initFloatPanel();

window.addEventListener("message", e => {
  const t = e.data;
  if (t) {
    if ("imageDataExtracted" === t.type) {
      const e = t.data || [];
      try {
        chrome?.runtime?.sendMessage && chrome.runtime.sendMessage({ type: "imageDataExtracted", data: e })
      } catch (e) {
        e.message?.includes("Extension context invalidated")
      }
      e.forEach(registerImageData);
      setTimeout(scanAndInject, 300);
      setTimeout(scanAndInject, 1000);
      setTimeout(scanAndInject, 2500);
    }
    if ("videoDownloadResult" === t.type) {
      const e = t.data,
        n = e?.messageId,
        a = n ? videoButtonMap.get(n) : null;
      a && (e?.success
        ? (a.innerHTML = "&#10003; 下载已开始", a.classList.add("doubao-dl-success"),
          setTimeout(() => { a.disabled = !1; a.innerHTML = `${DOWNLOAD_ICON} 下载视频`; a.classList.remove("doubao-dl-success"); }, 3000))
        : (a.innerHTML = "失败，点击重试", a.classList.add("doubao-dl-error"), a.disabled = !1,
          setTimeout(() => { a.innerHTML = `${DOWNLOAD_ICON} 下载视频`; a.classList.remove("doubao-dl-error"); }, 3000)),
        videoButtonMap.delete(n));
      try {
        chrome?.runtime?.sendMessage && chrome.runtime.sendMessage({ type: "videoDownloadResult", data: e })
      } catch (e) {
        e.message?.includes("Extension context invalidated")
      }
    }
    if ("videoDataExtracted" === t.type) {
      const e = t.data || [];
      try {
        chrome?.runtime?.sendMessage && chrome.runtime.sendMessage({ type: "videoDataExtracted", data: e })
      } catch (e) {
        e.message?.includes("Extension context invalidated")
      }
      setTimeout(scanAndInjectVideos, 300);
      setTimeout(scanAndInjectVideos, 1000);
      setTimeout(scanAndInjectVideos, 2500);
    }
    if ("doubaoShareSave" === t.type)
      try {
        chrome.runtime.sendMessage({ type: "doubaoShareSave", messageId: t.messageId }, e => {
          window.postMessage({ type: "doubaoShareSaveResult", data: e }, "*");
        });
      } catch (e) {
        window.postMessage({ type: "doubaoShareSaveResult", data: null }, "*");
      }
  }
});

chrome.runtime.onMessage.addListener((e, t, n) =>
  "newImageData" === e.type
    ? ((e.data || []).forEach(registerImageData), setTimeout(scanAndInject, 300), n({ success: !0 }), !0)
    : "startVideoDownload" === e.type
      ? (window.postMessage({ type: "startVideoDownload" }, "*"), n({ success: !0 }), !0)
      : void 0
);

init();
