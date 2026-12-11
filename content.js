(() => {
  'use strict';

  const DEFAULTS = {
    mode: 'auto',         // 'auto' (<= maxWidth), 'on', 'off'
    maxWidth: 960,
    fontScale: 'large',   // 'normal' | 'large' | 'xlarge'
    coverSize: 'compact', // 'mini' | 'compact' | 'medium'
    sidebar: 'hidden'     // 'hidden' | 'narrow' | 'normal'
  };

  let settings = { ...DEFAULTS };
  let isSyntheticResize = false;
  let resizeTimer = null;
  let playerResizeTimer = null;
  let bodyEnsureQueued = false;
  let barObserver = null;
  let playerPageObserver = null;
  let observedBarEl = null;
  let observedPlayerPageEl = null;
  let observedProgressEl = null;
  let progressObserver = null;
  let fallbackInterval = null;
  let menuCloseTimer = null;
  let isPointerDownInMenu = false;
  let menuHoverInitialized = false;

  const root = document.documentElement;

  function isExtensionActive() {
    if (document.fullscreenElement) {
      return false;
    }
    if (settings.mode === 'on') {
      return true;
    }
    if (settings.mode === 'off') {
      return false;
    }
    const maxW = Number(settings.maxWidth) || DEFAULTS.maxWidth;
    return window.innerWidth <= maxW;
  }

  function triggerPlayerResize() {
    if (playerResizeTimer) {
      clearTimeout(playerResizeTimer);
    }
    playerResizeTimer = setTimeout(() => {
      playerResizeTimer = null;
      isSyntheticResize = true;
      try {
        window.dispatchEvent(new Event('resize'));
      } finally {
        setTimeout(() => {
          isSyntheticResize = false;
        }, 0);
      }
    }, 80);
  }

  function applyAttributes(shouldTriggerResize = false) {
    const prevActive = root.getAttribute('data-ytm-tv') === 'on';
    const prevCover = root.getAttribute('data-ytm-cover');
    const nextActive = isExtensionActive();

    if (nextActive) {
      if (!prevActive) {
        root.setAttribute('data-ytm-tv', 'on');
      }
    } else if (prevActive) {
      root.removeAttribute('data-ytm-tv');
    }

    if (root.getAttribute('data-ytm-font') !== settings.fontScale) {
      root.setAttribute('data-ytm-font', settings.fontScale);
    }
    if (root.getAttribute('data-ytm-cover') !== settings.coverSize) {
      root.setAttribute('data-ytm-cover', settings.coverSize);
    }
    if (root.getAttribute('data-ytm-sidebar') !== settings.sidebar) {
      root.setAttribute('data-ytm-sidebar', settings.sidebar);
    }

    if (shouldTriggerResize && (prevActive !== nextActive || (nextActive && prevCover !== settings.coverSize))) {
      triggerPlayerResize();
    }

    const existingMeta = document.querySelector('ytmusic-player-page #main-panel > .ytm-tv-meta');
    if (existingMeta) {
      existingMeta.hidden = !nextActive;
    }
  }

  // Optimistic pre-DOM application to avoid FOUC on narrow windows
  applyAttributes(false);

  function loadSettings() {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.sync) {
      return;
    }
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      if (chrome.runtime && chrome.runtime.lastError) {
        return;
      }
      settings = { ...DEFAULTS, ...stored };
      applyAttributes(true);
    });
  }

  function readNormalizedText(selector, rootNode = document) {
    const el = rootNode.querySelector(selector);
    if (!el) {
      return '';
    }
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function ensureMetaCard() {
    const mainPanel = document.querySelector('ytmusic-player-page #main-panel');
    if (!mainPanel) {
      return null;
    }

    let meta = mainPanel.querySelector(':scope > .ytm-tv-meta');
    if (!meta) {
      meta = document.createElement('div');
      meta.className = 'ytm-tv-meta';

      const badge = document.createElement('div');
      badge.className = 'ytm-tv-badge';
      badge.textContent = 'ŞİMDİ ÇALIYOR';

      const title = document.createElement('div');
      title.className = 'ytm-tv-title';

      const byline = document.createElement('div');
      byline.className = 'ytm-tv-byline';

      const time = document.createElement('div');
      time.className = 'ytm-tv-time';

      meta.append(badge, title, byline, time);

      // Append without moving #player or #av-id nodes
      mainPanel.appendChild(meta);
    }

    meta.hidden = !isExtensionActive();
    return meta;
  }

  function syncNowPlaying() {
    const meta = ensureMetaCard();
    if (!meta) {
      return;
    }

    const bar = document.querySelector('ytmusic-player-bar:not(.top-player-bar)');
    if (!bar) {
      return;
    }

    const nextTitle = readNormalizedText('.content-info-wrapper .title', bar);
    const nextByline = readNormalizedText('.content-info-wrapper .byline', bar);
    const nextTime = readNormalizedText('.time-info', bar);

    const titleEl = meta.querySelector('.ytm-tv-title');
    const bylineEl = meta.querySelector('.ytm-tv-byline');
    const timeEl = meta.querySelector('.ytm-tv-time');

    if (titleEl && titleEl.textContent !== nextTitle) {
      titleEl.textContent = nextTitle;
    }
    if (bylineEl && bylineEl.textContent !== nextByline) {
      bylineEl.textContent = nextByline;
    }
    if (timeEl && timeEl.textContent !== nextTime) {
      timeEl.textContent = nextTime;
    }
  }

  function attachPlayerBarObserver() {
    const bar = document.querySelector('ytmusic-player-bar:not(.top-player-bar)');
    if (!bar) {
      return false;
    }

    if (observedBarEl === bar) {
      return true;
    }

    if (barObserver) {
      barObserver.disconnect();
    }

    observedBarEl = bar;
    barObserver = new MutationObserver(() => {
      syncNowPlaying();
    });

    barObserver.observe(bar, {
      childList: true,
      subtree: true,
      characterData: true
    });

    if (fallbackInterval) {
      clearInterval(fallbackInterval);
      fallbackInterval = null;
    }

    syncNowPlaying();
    return true;
  }

  function attachPlayerPageObserver() {
    const playerPage = document.querySelector('ytmusic-player-page');
    if (!playerPage || observedPlayerPageEl === playerPage) {
      return;
    }

    if (playerPageObserver) {
      playerPageObserver.disconnect();
    }

    observedPlayerPageEl = playerPage;
    playerPageObserver = new MutationObserver(() => {
      syncNowPlaying();
    });

    playerPageObserver.observe(playerPage, {
      attributes: true,
      attributeFilter: ['player-page-open', 'video-mode', 'player-ui-state']
    });
  }

  function unlockProgressBar() {
    if (!isExtensionActive()) {
      return;
    }
    const bar = document.querySelector('ytmusic-player-bar:not(.top-player-bar)');
    const pb = bar?.querySelector('#progress-bar');
    if (!pb) {
      return;
    }
    if (pb.disabled) {
      pb.disabled = false;
    }
    if (pb.hasAttribute('disabled')) {
      pb.removeAttribute('disabled');
    }
    if (pb.getAttribute('aria-disabled') === 'true') {
      pb.removeAttribute('aria-disabled');
    }
    if (pb.style.pointerEvents === 'none') {
      pb.style.pointerEvents = 'auto';
    }
    if (observedProgressEl !== pb) {
      if (progressObserver) {
        progressObserver.disconnect();
      }
      observedProgressEl = pb;
      progressObserver = new MutationObserver(() => {
        unlockProgressBar();
      });
      progressObserver.observe(pb, {
        attributes: true,
        attributeFilter: ['disabled', 'aria-disabled', 'style']
      });

      // Guarantee click & drag seeking works even when YT Music switches to narrow mweb mode
      if (!pb.dataset.ytmSeekBound) {
        pb.dataset.ytmSeekBound = '1';
        let dragging = false;
        const seekAtClientX = (clientX) => {
          const video = document.querySelector('video.html5-main-video');
          if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
            return;
          }
          const sc = pb.querySelector('#sliderContainer') || pb;
          const rect = sc.getBoundingClientRect();
          if (rect.width <= 0) {
            return;
          }
          const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
          const targetSec = ratio * video.duration;
          video.currentTime = targetSec;
          if ('value' in pb) {
            pb.value = Math.round(targetSec);
          }
        };

        pb.addEventListener('pointerdown', (e) => {
          if (!isExtensionActive() || e.button !== 0) {
            return;
          }
          dragging = true;
          try {
            pb.setPointerCapture(e.pointerId);
          } catch (_) {
            // ignore
          }
          seekAtClientX(e.clientX);
        }, true);

        pb.addEventListener('pointermove', (e) => {
          if (!dragging || !isExtensionActive()) {
            return;
          }
          seekAtClientX(e.clientX);
        }, true);

        const endDrag = (e) => {
          if (!dragging) {
            return;
          }
          dragging = false;
          try {
            pb.releasePointerCapture(e.pointerId);
          } catch (_) {
            // ignore
          }
        };
        pb.addEventListener('pointerup', endDrag, true);
        pb.addEventListener('pointercancel', endDrag, true);
      }
    }
  }

  function scheduleDomCheck() {
    if (bodyEnsureQueued) {
      return;
    }
    bodyEnsureQueued = true;
    requestAnimationFrame(() => {
      bodyEnsureQueued = false;
      ensureMetaCard();
      attachPlayerBarObserver();
      attachPlayerPageObserver();
      unlockProgressBar();
      syncNowPlaying();
    });
  }

  function closeExpandingMenuIfOpen() {
    const bar = document.querySelector('ytmusic-player-bar:not(.top-player-bar)');
    if (!bar) {
      return;
    }
    const expBtn = bar.querySelector('.expand-button');
    const menu = bar.querySelector('#expanding-menu');
    if (!expBtn || !menu) {
      return;
    }
    const isOpen = expBtn.getAttribute('aria-expanded') === 'true' ||
      (menu.getAttribute('aria-hidden') !== 'true' && getComputedStyle(menu).display !== 'none');
    if (!isOpen) {
      return;
    }
    // Trigger YouTube Music's own hover-close handler (never toggles open by mistake)
    bar.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
    setTimeout(() => {
      const stillOpen = expBtn.getAttribute('aria-expanded') === 'true' ||
        (menu.getAttribute('aria-hidden') !== 'true' && getComputedStyle(menu).display !== 'none');
      if (stillOpen && !isPointerDownInMenu) {
        (expBtn.querySelector('button') || expBtn).click();
      }
    }, 60);
  }

  function isPointInRect(x, y, r, pad = 0) {
    if (!r || (r.width === 0 && r.height === 0)) {
      return false;
    }
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  }

  function initExpandingMenuAutoClose() {
    if (menuHoverInitialized) {
      return;
    }
    menuHoverInitialized = true;

    document.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('ytmusic-player-expanding-menu#expanding-menu')) {
        isPointerDownInMenu = true;
      }
    }, true);

    window.addEventListener('pointerup', () => {
      isPointerDownInMenu = false;
    }, true);

    document.addEventListener('mousemove', (e) => {
      if (!isExtensionActive() || isPointerDownInMenu) {
        return;
      }
      const bar = document.querySelector('ytmusic-player-bar:not(.top-player-bar)');
      if (!bar) {
        return;
      }
      const expBtn = bar.querySelector('.expand-button');
      const menu = bar.querySelector('#expanding-menu');
      if (!expBtn || !menu) {
        return;
      }
      const isOpen = expBtn.getAttribute('aria-expanded') === 'true' ||
        (menu.getAttribute('aria-hidden') !== 'true' && getComputedStyle(menu).display !== 'none');
      if (!isOpen) {
        if (menuCloseTimer) {
          clearTimeout(menuCloseTimer);
          menuCloseTimer = null;
        }
        return;
      }

      const x = e.clientX;
      const y = e.clientY;
      const btnRect = expBtn.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();

      // Safe zone: inside expand button, inside menu, or vertical bridge directly between button and menu
      const inBtn = isPointInRect(x, y, btnRect, 4);
      const inMenu = isPointInRect(x, y, menuRect, 6);
      const inBridge = btnRect.width > 0 && menuRect.width > 0 &&
        x >= Math.min(btnRect.left, menuRect.left) - 4 &&
        x <= Math.max(btnRect.right, menuRect.right) + 4 &&
        y >= menuRect.bottom - 2 &&
        y <= btnRect.top + 4;

      if (inBtn || inMenu || inBridge) {
        if (menuCloseTimer) {
          clearTimeout(menuCloseTimer);
          menuCloseTimer = null;
        }
      } else if (!menuCloseTimer) {
        menuCloseTimer = setTimeout(() => {
          menuCloseTimer = null;
          if (!isPointerDownInMenu) {
            closeExpandingMenuIfOpen();
          }
        }, 140);
      }
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
      if (!isExtensionActive() || isPointerDownInMenu) {
        return;
      }
      if (!menuCloseTimer) {
        menuCloseTimer = setTimeout(() => {
          menuCloseTimer = null;
          if (!isPointerDownInMenu) {
            closeExpandingMenuIfOpen();
          }
        }, 140);
      }
    });
  }

  function initDomObservers() {
    if (!document.body) {
      return;
    }

    initExpandingMenuAutoClose();

    const bodyObserver = new MutationObserver((mutations) => {
      const hasExternalMutation = mutations.some(
        (m) => !(m.target instanceof Element && m.target.closest('.ytm-tv-meta'))
      );
      if (hasExternalMutation) {
        scheduleDomCheck();
      }
    });

    bodyObserver.observe(document.body, {
      childList: true,
      subtree: true
    });

    scheduleDomCheck();

    // Lightweight fallback only while bar hasn't attached yet and page is visible
    if (!observedBarEl && !fallbackInterval) {
      fallbackInterval = setInterval(() => {
        if (document.visibilityState !== 'visible') {
          return;
        }
        if (attachPlayerBarObserver()) {
          clearInterval(fallbackInterval);
          fallbackInterval = null;
        } else {
          syncNowPlaying();
        }
      }, 1000);
    }
  }

  window.addEventListener('resize', () => {
    if (isSyntheticResize) {
      return;
    }
    if (resizeTimer) {
      clearTimeout(resizeTimer);
    }
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      applyAttributes(true);
    }, 100);
  });

  document.addEventListener('fullscreenchange', () => {
    applyAttributes(true);
  });

  window.addEventListener('yt-navigate-finish', () => {
    scheduleDomCheck();
  });

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'sync') {
        return;
      }
      let changed = false;
      for (const key of Object.keys(DEFAULTS)) {
        if (changes[key]) {
          settings[key] = changes[key].newValue ?? DEFAULTS[key];
          changed = true;
        }
      }
      if (changed) {
        applyAttributes(true);
      }
    });
  }

  loadSettings();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDomObservers, { once: true });
  } else {
    initDomObservers();
  }
})();
