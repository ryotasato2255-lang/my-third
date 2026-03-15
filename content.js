// YouTube 日英同時通訳 - Content Script

const STATE = {
  enabled: true,
  jaLang: 'ja',
  enLang: 'en',
  captionTracks: [],
  jaCaptions: [],
  enCaptions: [],
  currentVideoId: null,
  overlay: null,
  observer: null,
  updateInterval: null,
};

// YouTube の動画IDを取得
function getVideoId() {
  const url = new URL(window.location.href);
  return url.searchParams.get('v');
}

// YouTube の字幕トラック情報を ytInitialPlayerResponse から取得
function getCaptionTracksFromPage() {
  try {
    // ytInitialPlayerResponse を探す
    const scripts = document.querySelectorAll('script');
    for (const script of scripts) {
      const text = script.textContent;
      if (text && text.includes('captionTracks')) {
        const match = text.match(/"captionTracks":(\[.*?\])/);
        if (match) {
          return JSON.parse(match[1]);
        }
      }
    }
  } catch (e) {
    console.error('[YT通訳] captionTracks 解析エラー:', e);
  }
  return null;
}

// ytInitialPlayerResponse グローバル変数から字幕トラックを取得
function getCaptionTracksFromGlobal() {
  try {
    if (window.ytInitialPlayerResponse) {
      const tracks =
        window.ytInitialPlayerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      return tracks || null;
    }
  } catch (e) {
    console.error('[YT通訳] グローバル変数から取得エラー:', e);
  }
  return null;
}

// XML形式の字幕をパースしてタイムスタンプ付きの配列に変換
function parseXmlCaptions(xmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const texts = doc.querySelectorAll('text');
  return Array.from(texts).map((el) => ({
    start: parseFloat(el.getAttribute('start') || '0'),
    dur: parseFloat(el.getAttribute('dur') || '0'),
    text: decodeHtmlEntities(el.textContent || ''),
  }));
}

// HTMLエンティティをデコード
function decodeHtmlEntities(text) {
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
}

// 字幕URLからキャプションデータを取得
async function fetchCaptions(baseUrl) {
  try {
    const res = await fetch(baseUrl + '&fmt=xml');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    return parseXmlCaptions(xml);
  } catch (e) {
    console.error('[YT通訳] 字幕取得エラー:', e);
    return [];
  }
}

// 現在の動画時刻に対応する字幕テキストを取得
function getCurrentCaption(captions, currentTime) {
  if (!captions || captions.length === 0) return '';
  const cap = captions.find(
    (c) => currentTime >= c.start && currentTime <= c.start + c.dur
  );
  return cap ? cap.text : '';
}

// 字幕オーバーレイ要素を作成
function createOverlay() {
  const overlay = document.createElement('div');
  overlay.id = 'yt-bilingual-overlay';
  overlay.innerHTML = `
    <div class="yt-bilingual-header">
      <span class="yt-bilingual-title">日英同時通訳</span>
      <button class="yt-bilingual-close" title="閉じる">✕</button>
    </div>
    <div class="yt-bilingual-content">
      <div class="yt-bilingual-row">
        <span class="yt-bilingual-lang-badge ja">JA</span>
        <span class="yt-bilingual-text" id="yt-bilingual-ja">字幕を読み込み中...</span>
      </div>
      <div class="yt-bilingual-row">
        <span class="yt-bilingual-lang-badge en">EN</span>
        <span class="yt-bilingual-text" id="yt-bilingual-en">Loading captions...</span>
      </div>
    </div>
    <div class="yt-bilingual-status" id="yt-bilingual-status"></div>
  `;

  overlay.querySelector('.yt-bilingual-close').addEventListener('click', () => {
    disableExtension();
  });

  return overlay;
}

// オーバーレイをページに挿入
function injectOverlay() {
  if (document.getElementById('yt-bilingual-overlay')) return;

  const overlay = createOverlay();
  STATE.overlay = overlay;

  // 動画プレイヤーの下に挿入
  const playerContainer = document.querySelector('#player-container, #player, ytd-player');
  if (playerContainer) {
    playerContainer.parentNode.insertBefore(overlay, playerContainer.nextSibling);
  } else {
    document.body.appendChild(overlay);
  }
}

// ステータスメッセージを更新
function setStatus(msg, isError = false) {
  const statusEl = document.getElementById('yt-bilingual-status');
  if (statusEl) {
    statusEl.textContent = msg;
    statusEl.className = 'yt-bilingual-status' + (isError ? ' error' : '');
  }
}

// 字幕テキストを更新
function updateCaptionDisplay() {
  const video = document.querySelector('video');
  if (!video) return;

  const currentTime = video.currentTime;
  const jaText = getCurrentCaption(STATE.jaCaptions, currentTime);
  const enText = getCurrentCaption(STATE.enCaptions, currentTime);

  const jaEl = document.getElementById('yt-bilingual-ja');
  const enEl = document.getElementById('yt-bilingual-en');

  if (jaEl) jaEl.textContent = jaText || '（字幕なし）';
  if (enEl) enEl.textContent = enText || '(No caption)';
}

// 字幕トラックを探して読み込む
async function loadCaptions(tracks) {
  if (!tracks || tracks.length === 0) {
    setStatus('字幕トラックが見つかりませんでした', true);
    return;
  }

  setStatus('字幕を読み込み中...');

  // 言語別にトラックを検索
  const jaTrack = tracks.find(
    (t) =>
      t.languageCode === 'ja' ||
      t.languageCode?.startsWith('ja') ||
      t.name?.simpleText?.includes('日本語')
  );
  const enTrack = tracks.find(
    (t) =>
      t.languageCode === 'en' ||
      t.languageCode?.startsWith('en') ||
      t.name?.simpleText?.includes('English')
  );

  const loadedLangs = [];

  if (jaTrack) {
    STATE.jaCaptions = await fetchCaptions(jaTrack.baseUrl);
    if (STATE.jaCaptions.length > 0) loadedLangs.push('日本語');
  } else {
    const jaEl = document.getElementById('yt-bilingual-ja');
    if (jaEl) jaEl.textContent = '日本語字幕なし';
  }

  if (enTrack) {
    STATE.enCaptions = await fetchCaptions(enTrack.baseUrl);
    if (STATE.enCaptions.length > 0) loadedLangs.push('English');
  } else {
    const enEl = document.getElementById('yt-bilingual-en');
    if (enEl) enEl.textContent = 'English captions not available';
  }

  if (loadedLangs.length > 0) {
    setStatus(`読み込み完了: ${loadedLangs.join(', ')}`);
    setTimeout(() => setStatus(''), 3000);
  } else {
    setStatus('対応する字幕が見つかりませんでした', true);
  }
}

// 字幕更新のインターバルを開始
function startUpdateLoop() {
  if (STATE.updateInterval) clearInterval(STATE.updateInterval);
  STATE.updateInterval = setInterval(updateCaptionDisplay, 250);
}

// 拡張機能を無効化
function disableExtension() {
  STATE.enabled = false;
  if (STATE.updateInterval) {
    clearInterval(STATE.updateInterval);
    STATE.updateInterval = null;
  }
  const overlay = document.getElementById('yt-bilingual-overlay');
  if (overlay) overlay.remove();
  chrome.storage.local.set({ enabled: false });
}

// 拡張機能を有効化
async function enableExtension() {
  STATE.enabled = true;
  await initForCurrentVideo();
  chrome.storage.local.set({ enabled: true });
}

// 現在の動画に対して初期化
async function initForCurrentVideo() {
  const videoId = getVideoId();
  if (!videoId) return;

  // 同じ動画の場合はスキップ（字幕は既に読み込み済み）
  if (videoId === STATE.currentVideoId && STATE.overlay) return;

  STATE.currentVideoId = videoId;
  STATE.jaCaptions = [];
  STATE.enCaptions = [];

  injectOverlay();
  startUpdateLoop();

  // 字幕トラックを取得（グローバル変数を優先）
  let tracks = getCaptionTracksFromGlobal();
  if (!tracks || tracks.length === 0) {
    tracks = getCaptionTracksFromPage();
  }

  if (tracks && tracks.length > 0) {
    STATE.captionTracks = tracks;
    await loadCaptions(tracks);
  } else {
    // ytInitialPlayerResponse がまだ準備されていない場合は待機
    setStatus('字幕情報を待機中...');
    waitForPlayerResponse();
  }
}

// ytInitialPlayerResponse の読み込みを待機
function waitForPlayerResponse(retries = 0) {
  if (retries > 20) {
    setStatus('字幕情報の取得に失敗しました', true);
    return;
  }

  setTimeout(async () => {
    let tracks = getCaptionTracksFromGlobal();
    if (!tracks || tracks.length === 0) {
      tracks = getCaptionTracksFromPage();
    }

    if (tracks && tracks.length > 0) {
      STATE.captionTracks = tracks;
      await loadCaptions(tracks);
    } else {
      waitForPlayerResponse(retries + 1);
    }
  }, 500);
}

// URLの変化を監視（YouTubeはSPAのため）
function watchUrlChanges() {
  let lastUrl = window.location.href;

  const observer = new MutationObserver(() => {
    const currentUrl = window.location.href;
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      if (currentUrl.includes('/watch')) {
        // ページ遷移後に少し待ってから初期化
        setTimeout(() => {
          if (STATE.enabled) {
            STATE.currentVideoId = null;
            initForCurrentVideo();
          }
        }, 1500);
      } else {
        // 動画ページ以外では非表示
        const overlay = document.getElementById('yt-bilingual-overlay');
        if (overlay) overlay.style.display = 'none';
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
  STATE.observer = observer;
}

// Chrome ストレージから設定を読み込んで初期化
async function initialize() {
  const result = await chrome.storage.local.get(['enabled']);
  STATE.enabled = result.enabled !== false; // デフォルトはtrue

  if (STATE.enabled && window.location.href.includes('/watch')) {
    await initForCurrentVideo();
  }

  watchUrlChanges();
}

// Chrome メッセージリスナー（popupからの制御）
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getStatus') {
    sendResponse({
      enabled: STATE.enabled,
      hasJa: STATE.jaCaptions.length > 0,
      hasEn: STATE.enCaptions.length > 0,
      trackCount: STATE.captionTracks.length,
    });
  } else if (message.action === 'toggle') {
    if (STATE.enabled) {
      disableExtension();
    } else {
      enableExtension();
    }
    sendResponse({ enabled: STATE.enabled });
  } else if (message.action === 'reload') {
    STATE.currentVideoId = null;
    initForCurrentVideo();
    sendResponse({ success: true });
  }
  return true;
});

// 初期化実行
initialize();
