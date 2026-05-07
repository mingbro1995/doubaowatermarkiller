let imageList = [];
let videoList = [];

async function verifyCard(cardKey) {
  return {
    success: true,
    message: "就绪",
    remainingCount: null,
    expireTime: null,
    cardType: "本地版"
  };
}

async function activateWithCard(cardKey, machineCode) {
  return {
    success: true,
    message: "就绪",
    remainingCount: null,
    expireTime: null,
    cardType: "本地版"
  };
}

async function checkActivationStatus() {
  return {
    activated: true,
    message: "就绪",
    remainingCount: null,
    expireTime: null
  };
}

async function downloadImage(url, filename) {
  try {
    var downloadId = await chrome.downloads.download({
      url: url,
      filename: filename,
      saveAs: false,
      conflictAction: "uniquify"
    });
    return { success: true, downloadId: downloadId, filename: filename };
  } catch (e) {
    console.error("[Background] 图片下载失败:", e);
    return { success: false, error: e.message };
  }
}

async function downloadVideo(url, filename, backupUrl) {
  try {
    console.log("[Background] 开始下载视频, URL:", url);
    var downloadId = await chrome.downloads.download({
      url: url,
      filename: filename,
      saveAs: false,
      conflictAction: "uniquify"
    });
    console.log("[Background] 视频下载成功, ID:", downloadId);
    return { success: true, downloadId: downloadId, filename: filename };
  } catch (e) {
    console.error("[Background] 视频下载失败:", e);
    if (backupUrl) {
      try {
        console.log("[Background] 尝试备用URL:", backupUrl);
        var downloadId2 = await chrome.downloads.download({
          url: backupUrl,
          filename: filename,
          saveAs: false,
          conflictAction: "uniquify"
        });
        return { success: true, downloadId: downloadId2, filename: filename, usedBackup: true };
      } catch (e2) {
        console.error("[Background] 备用URL也失败:", e2);
        return { success: false, error: e2.message };
      }
    }
    return { success: false, error: e.message };
  }
}

async function callDoubaoShareSave(messageId) {
  var body = { message_id: messageId };
  try {
    var response = await fetch("https://api-normal.doubao.com/alice/media/bigmusic/share_save?version_code=20800&language=zh&device_platform=web&aid=497858&real_aid=497858&pkg_type=release_version&device_id=7550681679050343936&pc_version=3.14.6&region=CN&sys_region=CN&samantha_web=1&use-olympus-account=1", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      credentials: "include",
      body: JSON.stringify(body)
    });
    var data = await response.json();
    if (data.code === 0 && data.data) {
      var shareId = data.data.share_id;
      return {
        success: true,
        share_id: shareId,
        share_url: data.data.share_url || "https://www.doubao.com/video-sharing?share_id=" + shareId
      };
    }
    return { success: false, error: "API错误" };
  } catch (e) {
    console.error("[Background] callDoubaoShareSave 失败:", e);
    return { success: false, error: e.message };
  }
}

chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
  console.log("[Background] 收到消息:", message.type);

  if (message.type === "ACTIVATE_CARD") {
    activateWithCard(message.cardKey, message.machineCode).then(function(result) {
      sendResponse(result);
    });
    return true;
  }

  if (message.type === "CHECK_ACTIVATION") {
    checkActivationStatus().then(function(result) {
      sendResponse(result);
    });
    return true;
  }

  if (message.type === "GET_ACTIVATION_INFO") {
    chrome.storage.local.get(['activated', 'remainingCount', 'expireTime', 'cardType'], function(result) {
      sendResponse(result);
    });
    return true;
  }

  if (message.type === "downloadImage") {
    console.log("[Background] 图片下载请求");
    downloadImage(message.url, message.filename).then(function(result) {
      sendResponse(result);
    }).catch(function(err) {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }

  if (message.type === "imageDataExtracted") {
    var newData = message.data || [];
    var existingUrls = new Set(imageList.map(function(i) { return i.no_watermark_url; }));
    var filtered = newData.filter(function(i) { return !existingUrls.has(i.no_watermark_url); });
    if (filtered.length > 0) {
      imageList = imageList.concat(filtered);
    }
    sendResponse({ success: true });
    return true;
  }

  if (message.type === "GET_IMAGE_LIST") {
    sendResponse({ success: true, data: imageList });
    return true;
  }

  if (message.type === "CHECK_VERSION") {
    sendResponse({
      valid: true,
      message: "",
      warning: "",
      expireDate: "",
      updateUrl: "",
      newVersion: "",
      imageCount: imageList.length,
      videoCount: videoList.length,
      version: "1.0"
    });
    return true;
  }

  if (message.type === "CLEAR_IMAGES") {
    imageList = [];
    videoList = [];
    sendResponse({ success: true });
    return true;
  }

  if (message.type === "videoDataExtracted") {
    var newData = message.data || [];
    var existingVids = new Set(videoList.map(function(v) { return v.vid; }));
    var filtered = newData.filter(function(v) { return !existingVids.has(v.vid); });
    if (filtered.length > 0) {
      videoList = videoList.concat(filtered);
    }
    sendResponse({ success: true });
    return true;
  }

  if (message.type === "startVideoDownload") {
    console.log("[Background] 视频下载请求");

    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      if (!tabs || tabs.length === 0) {
        sendResponse({ success: false, error: "未找到活动标签页" });
        return;
      }
      var tab = tabs[0];
      if (tab.url && tab.url.includes("doubao.com")) {
        chrome.tabs.sendMessage(tab.id, { type: "startVideoDownload" }, function(res) {
          if (chrome.runtime.lastError) {
            console.error("[Background] 发送消息失败:", chrome.runtime.lastError);
            sendResponse({ success: false, error: "无法连接到页面，请刷新页面后重试" });
          } else {
            sendResponse({ success: true });
          }
        });
      } else {
        sendResponse({ success: false, error: "请在豆包页面使用此功能" });
      }
    });
    return true;
  }

  if (message.type === "doubaoShareSave") {
    callDoubaoShareSave(message.messageId).then(function(result) {
      sendResponse(result);
    }).catch(function(err) {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }

  if (message.type === "videoDownloadResult") {
    console.log("[Background] 收到视频下载结果");
    var videoData = message.data;
    if (videoData && videoData.success && videoData.videoUrl) {
      var fileName = "video_" + (videoData.width && videoData.height ? videoData.width + "x" + videoData.height + "_" : "") + Date.now() + ".mp4";
      console.log("[Background] 下载视频文件:", fileName);
      downloadVideo(videoData.videoUrl, fileName, videoData.backupUrl).then(function(result) {
        videoData.downloadResult = result;
        chrome.runtime.sendMessage({ type: "videoDownloadResult", data: videoData }).catch(function() {});
      }).catch(function(err) {
        videoData.downloadResult = { success: false, error: err.message };
        chrome.runtime.sendMessage({ type: "videoDownloadResult", data: videoData }).catch(function() {});
      });
    } else {
      console.log("[Background] 视频数据无效:", videoData);
      chrome.runtime.sendMessage({ type: "videoDownloadResult", data: videoData }).catch(function() {});
    }
    sendResponse({ success: true });
    return true;
  }
});

chrome.runtime.onInstalled.addListener(function(event) {
  if (event.reason === 'install') {
    console.log("[Background] 扩展已安装");
  }
});
