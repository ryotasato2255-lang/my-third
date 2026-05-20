// 不動産サイトで制約済・申込中物件の表示を試みるコンテンツスクリプト

const hostname = window.location.hostname;

function tryEnableContractedDisplay() {
  if (hostname.includes('suumo.jp')) {
    enableSuumoContracted();
  } else if (hostname.includes('homes.co.jp')) {
    enableHomesContracted();
  } else if (hostname.includes('athome.co.jp')) {
    enableAthomeContracted();
  }
}

// SUUMO: 「申込あり」物件を表示するチェックボックスを探して有効化
function enableSuumoContracted() {
  const checkboxes = document.querySelectorAll('input[type="checkbox"]');
  for (const cb of checkboxes) {
    const label =
      document.querySelector(`label[for="${cb.id}"]`) ||
      cb.closest('label');
    if (!label) continue;
    const text = label.textContent;
    if (
      text.includes('申込') ||
      text.includes('成約') ||
      text.includes('制約') ||
      text.includes('契約済')
    ) {
      if (!cb.checked) {
        cb.click();
      }
      return;
    }
  }
}

// HOMES: 成約・制約済み物件の表示オプションを有効化
function enableHomesContracted() {
  const checkboxes = document.querySelectorAll('input[type="checkbox"]');
  for (const cb of checkboxes) {
    const label =
      document.querySelector(`label[for="${cb.id}"]`) ||
      cb.closest('label');
    if (!label) continue;
    const text = label.textContent;
    if (
      text.includes('成約') ||
      text.includes('制約') ||
      text.includes('契約済') ||
      text.includes('申込')
    ) {
      if (!cb.checked) {
        cb.click();
      }
      return;
    }
  }
}

// athome: 成約・制約済み物件の表示オプションを有効化
function enableAthomeContracted() {
  const checkboxes = document.querySelectorAll('input[type="checkbox"]');
  for (const cb of checkboxes) {
    const label =
      document.querySelector(`label[for="${cb.id}"]`) ||
      cb.closest('label');
    if (!label) continue;
    const text = label.textContent;
    if (
      text.includes('成約') ||
      text.includes('制約') ||
      text.includes('契約済') ||
      text.includes('申込')
    ) {
      if (!cb.checked) {
        cb.click();
      }
      return;
    }
  }
}

// ページロード後に実行
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', tryEnableContractedDisplay);
} else {
  tryEnableContractedDisplay();
}

// popup からのメッセージを受信
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'enableContracted') {
    tryEnableContractedDisplay();
    sendResponse({ success: true });
  }
  return true;
});
