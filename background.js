// 元麻布 賃貸戸建て検索 - Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ includeContracted: true });
});
