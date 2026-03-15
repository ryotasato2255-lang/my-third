// YouTube 日英同時通訳 - Popup Script

async function getCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function isYouTubeWatch(url) {
  return url && url.includes('youtube.com/watch');
}

async function sendMessageToContent(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (e) {
    return null;
  }
}

async function updateUI(tab) {
  const loadingEl = document.getElementById('loading-msg');
  const youtubeEl = document.getElementById('youtube-controls');
  const notYoutubeEl = document.getElementById('not-youtube');

  loadingEl.style.display = 'none';

  if (!isYouTubeWatch(tab.url)) {
    notYoutubeEl.style.display = 'block';
    youtubeEl.style.display = 'none';
    return;
  }

  youtubeEl.style.display = 'block';
  notYoutubeEl.style.display = 'none';

  // コンテンツスクリプトにステータスを問い合わせ
  const status = await sendMessageToContent(tab.id, { action: 'getStatus' });

  if (status) {
    const toggleEl = document.getElementById('toggle-enabled');
    toggleEl.checked = status.enabled;

    updateDotStatus('ja-dot', 'ja-status', status.hasJa, '読み込み済み', '字幕なし');
    updateDotStatus('en-dot', 'en-status', status.hasEn, 'Loaded', 'Not available');
  } else {
    updateDotStatus('ja-dot', 'ja-status', false, '', 'ページを更新してください');
    updateDotStatus('en-dot', 'en-status', false, '', 'Refresh the page');
  }
}

function updateDotStatus(dotId, statusId, isActive, activeText, inactiveText) {
  const dot = document.getElementById(dotId);
  const statusEl = document.getElementById(statusId);

  if (dot) {
    dot.className = 'dot ' + (isActive ? 'active' : 'inactive');
  }
  if (statusEl) {
    statusEl.textContent = isActive ? activeText : inactiveText;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const tab = await getCurrentTab();
  await updateUI(tab);

  // トグルボタンの処理
  const toggleEl = document.getElementById('toggle-enabled');
  toggleEl.addEventListener('change', async () => {
    const response = await sendMessageToContent(tab.id, { action: 'toggle' });
    if (response) {
      toggleEl.checked = response.enabled;
    }
  });

  // 再読み込みボタンの処理
  const reloadBtn = document.getElementById('reload-btn');
  reloadBtn.addEventListener('click', async () => {
    reloadBtn.textContent = '🔄 再読み込み中...';
    reloadBtn.disabled = true;

    await sendMessageToContent(tab.id, { action: 'reload' });

    setTimeout(async () => {
      reloadBtn.textContent = '🔄 字幕を再読み込み';
      reloadBtn.disabled = false;
      await updateUI(tab);
    }, 2000);
  });
});
