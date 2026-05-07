document.addEventListener("DOMContentLoaded", function() {
  var refreshBtn = document.getElementById("refreshBtn");
  var imageCountEl = document.getElementById("imageCount");
  var videoCountEl = document.getElementById("videoCount");
  var versionTextEl = document.getElementById("versionText");

  function loadStats() {
    chrome.runtime.sendMessage({type: "GET_IMAGE_LIST"}, function(response) {
      if (response && response.success && imageCountEl) {
        imageCountEl.textContent = (response.data && response.data.length) || 0;
      }
    });

    chrome.runtime.sendMessage({type: "CHECK_VERSION"}, function(response) {
      if (response && response.videoCount !== undefined && videoCountEl) {
        videoCountEl.textContent = response.videoCount || 0;
      }
      if (response && response.version && versionTextEl) {
        versionTextEl.textContent = response.version;
      }
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", function() {
      loadStats();
    });
  }

  loadStats();
});
