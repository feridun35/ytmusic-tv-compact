(() => {
  'use strict';

  const DEFAULTS = {
    mode: 'auto',
    maxWidth: 960,
    fontScale: 'large',
    coverSize: 'compact',
    sidebar: 'hidden'
  };

  const STATUS_MAP = {
    on: { text: 'Aktif', className: 'status-on' },
    auto: { text: 'Otomatik', className: 'status-auto' },
    off: { text: 'Kapalı', className: 'status-off' }
  };

  let current = { ...DEFAULTS };

  const statusPill = document.getElementById('status-pill');
  const resetBtn = document.getElementById('reset-btn');
  const cards = document.querySelectorAll('.card[data-setting]');

  function render() {
    const status = STATUS_MAP[current.mode] || STATUS_MAP.auto;
    if (statusPill) {
      statusPill.textContent = status.text;
      statusPill.className = `status-pill ${status.className}`;
    }

    cards.forEach((card) => {
      const key = card.getAttribute('data-setting');
      const value = current[key];
      const buttons = card.querySelectorAll('.seg-btn');
      buttons.forEach((btn) => {
        const isActive = btn.getAttribute('data-value') === value;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    });
  }

  function saveSetting(patch) {
    current = { ...current, ...patch };
    render();
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set(patch);
    }
  }

  cards.forEach((card) => {
    const key = card.getAttribute('data-setting');
    card.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn || !key) {
        return;
      }
      const value = btn.getAttribute('data-value');
      if (!value || current[key] === value) {
        return;
      }
      saveSetting({ [key]: value });
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      current = { ...DEFAULTS };
      render();
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.set({ ...DEFAULTS });
      }
    });
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      if (chrome.runtime && chrome.runtime.lastError) {
        render();
        return;
      }
      current = { ...DEFAULTS, ...stored };
      render();
    });
  } else {
    render();
  }
})();
