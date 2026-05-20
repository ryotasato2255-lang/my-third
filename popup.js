// 元麻布 賃貸戸建て検索 - Popup Script

// 元麻布 = %E5%85%83%E9%BA%BB%E5%B8%83
// 港区コード: sc=13103 (SUUMO 東京都港区)
// 一戸建て賃貸: tc=0400301

const SITES = {
  suumo: {
    // 募集中物件: 港区・元麻布フリーワード・一戸建て
    available(rentMin, rentMax) {
      const cb = rentMin ? String(rentMin) : '0.0';
      const ct = rentMax ? String(rentMax) : '9999999';
      return (
        'https://suumo.jp/jj/chintai/ichiran/FR301FC001/' +
        `?ar=030&bs=040&ta=13&sc=13103&smk=%E5%85%83%E9%BA%BB%E5%B8%83` +
        `&cb=${cb}&ct=${ct}&mb=0&mt=9999999&et=9999999&cn=9999999&pc=50&tc=0400301`
      );
    },
    // 成約情報: 同エリアの成約済み一戸建て
    contracted(rentMin, rentMax) {
      const cb = rentMin ? String(rentMin) : '0.0';
      const ct = rentMax ? String(rentMax) : '9999999';
      return (
        'https://suumo.jp/jj/chintai/ikkodate/seiakuzumi/FR301FC001/' +
        `?ar=030&ta=13&sc=13103&smk=%E5%85%83%E9%BA%BB%E5%B8%83` +
        `&cb=${cb}&ct=${ct}&pc=50`
      );
    },
  },
  homes: {
    available(rentMin, rentMax) {
      const params = new URLSearchParams({ freeword: '元麻布' });
      if (rentMin) params.set('chinryo_min', String(rentMin * 10000));
      if (rentMax) params.set('chinryo_max', String(rentMax * 10000));
      return `https://www.homes.co.jp/chintai/ikodate/tokyo/minato-city/list/?${params}`;
    },
    contracted(rentMin, rentMax) {
      const params = new URLSearchParams({ freeword: '元麻布', pref: '13', city: '13103' });
      if (rentMin) params.set('chinryo_min', String(rentMin * 10000));
      if (rentMax) params.set('chinryo_max', String(rentMax * 10000));
      return `https://www.homes.co.jp/chintai/ikodate/tokyo/minato-city/list/?${params}&contract=1`;
    },
  },
  athome: {
    available(rentMin, rentMax) {
      const params = new URLSearchParams({ freeword: '元麻布' });
      if (rentMin) params.set('RENT_MIN', String(rentMin));
      if (rentMax) params.set('RENT_MAX', String(rentMax));
      return `https://www.athome.co.jp/chintai/ikkodate/tokyo/minato-city/list/?${params}`;
    },
    // athome は成約済み物件の専用URLが公開されていないため募集ページのみ
    contracted: null,
  },
};

function parseRent(value) {
  const n = parseFloat(value);
  return isNaN(n) || n <= 0 ? null : n;
}

document.addEventListener('DOMContentLoaded', () => {
  const searchBtn = document.getElementById('search-btn');
  const includeContracted = document.getElementById('include-contracted');
  const contractedNote = document.getElementById('contracted-note');

  // 制約済トグルで注記の表示切り替え
  includeContracted.addEventListener('change', () => {
    contractedNote.style.display = includeContracted.checked ? 'block' : 'none';
  });

  searchBtn.addEventListener('click', async () => {
    const selected = Array.from(document.querySelectorAll('.site-check:checked')).map(
      (el) => el.value
    );

    if (selected.length === 0) {
      searchBtn.textContent = '⚠️ サイトを選択してください';
      setTimeout(() => {
        searchBtn.textContent = '🔍 検索する';
      }, 2000);
      return;
    }

    const rentMin = parseRent(document.getElementById('rent-min').value);
    const rentMax = parseRent(document.getElementById('rent-max').value);
    const withContracted = includeContracted.checked;

    searchBtn.textContent = '検索中...';
    searchBtn.disabled = true;

    const openedUrls = [];

    for (const siteKey of selected) {
      const site = SITES[siteKey];
      if (!site) continue;

      // 募集中物件
      const availableUrl = site.available(rentMin, rentMax);
      await chrome.tabs.create({ url: availableUrl, active: false });
      openedUrls.push(availableUrl);

      // 制約済物件（対応サイトのみ）
      if (withContracted && site.contracted) {
        const contractedUrl = site.contracted(rentMin, rentMax);
        await chrome.tabs.create({ url: contractedUrl, active: false });
        openedUrls.push(contractedUrl);
      }
    }

    await chrome.storage.local.set({
      lastSearch: {
        rentMin,
        rentMax,
        includeContracted: withContracted,
        sites: selected,
        openedAt: Date.now(),
      },
    });

    searchBtn.textContent = `✅ ${openedUrls.length}タブを開きました`;
    setTimeout(() => {
      searchBtn.textContent = '🔍 検索する';
      searchBtn.disabled = false;
    }, 2500);
  });

  // 前回の設定を復元
  chrome.storage.local.get(['lastSearch'], ({ lastSearch }) => {
    if (!lastSearch) return;
    if (lastSearch.rentMin) document.getElementById('rent-min').value = lastSearch.rentMin;
    if (lastSearch.rentMax) document.getElementById('rent-max').value = lastSearch.rentMax;
    includeContracted.checked = lastSearch.includeContracted !== false;
    contractedNote.style.display = includeContracted.checked ? 'block' : 'none';
    if (Array.isArray(lastSearch.sites)) {
      document.querySelectorAll('.site-check').forEach((cb) => {
        cb.checked = lastSearch.sites.includes(cb.value);
      });
    }
  });
});
