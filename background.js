// YouTube 日英同時通訳 - Background Service Worker

// インストール時の初期化
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ enabled: true });
  console.log('[YT通訳] 拡張機能がインストールされました');
});

// タブが更新されたとき（YouTubeのSPA遷移を検知）
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (
    changeInfo.status === 'complete' &&
    tab.url &&
    tab.url.includes('youtube.com/watch')
  ) {
    // コンテンツスクリプトにページ読み込み完了を通知
    chrome.tabs.sendMessage(tabId, { action: 'pageLoaded' }).catch(() => {
      // コンテンツスクリプトがまだ準備できていない場合は無視
    });
  }
});
