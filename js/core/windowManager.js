(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  const TASKBAR_HEIGHT = 48;
  const BASE_Z_INDEX = 100;

  const windows = new Map();
  let zCounter = BASE_Z_INDEX;
  let idCounter = 0;
  let cascadeStep = 0;
  let activeWindowId = null;

  function getLayer() {
    return document.getElementById('window-layer');
  }

  function getViewportBounds() {
    return {
      width: global.innerWidth,
      height: Math.max(240, global.innerHeight - TASKBAR_HEIGHT),
    };
  }

  function normalizeZIndices() {
    const sorted = Array.from(windows.values()).sort((a, b) => a.zIndex - b.zIndex);
    zCounter = BASE_Z_INDEX;
    sorted.forEach((win) => {
      zCounter += 1;
      win.zIndex = zCounter;
      win.el.style.zIndex = String(win.zIndex);
    });
  }

  function nextZIndex() {
    if (zCounter > 8000) {
      normalizeZIndices();
    }
    zCounter += 1;
    return zCounter;
  }

  function findNextTopWindowId(excludeId) {
    let best = null;
    windows.forEach((win) => {
      if (win.id === excludeId || win.minimized) return;
      if (!best || win.zIndex > best.zIndex) {
        best = win;
      }
    });
    return best ? best.id : null;
  }

  function updateFocusStyles() {
    windows.forEach((win) => {
      win.el.classList.toggle('focused', win.id === activeWindowId && !win.minimized);
    });
  }

  function focus(id) {
    const win = windows.get(id);
    if (!win) return;

    if (win.minimized) {
      win.minimized = false;
      win.el.classList.remove('minimized');
    }

    win.zIndex = nextZIndex();
    win.el.style.zIndex = String(win.zIndex);
    activeWindowId = id;
    updateFocusStyles();
    DevOS.events.emit('window:focused', getSummary(win));
  }

  function minimize(id) {
    const win = windows.get(id);
    if (!win || win.minimized) return;

    win.minimized = true;
    win.el.classList.add('minimized');

    if (activeWindowId === id) {
      activeWindowId = findNextTopWindowId(id);
      if (activeWindowId) {
        focus(activeWindowId);
      } else {
        updateFocusStyles();
      }
    }

    DevOS.events.emit('window:minimized', getSummary(win));
  }

  function toggleMaximize(id) {
    const win = windows.get(id);
    if (!win) return;

    if (win.maximized) {
      win.maximized = false;
      win.el.classList.remove('maximized');
      applyBounds(win, win.restoreBounds);
    } else {
      win.restoreBounds = { ...win.bounds };
      win.maximized = true;
      win.el.classList.add('maximized');
    }

    focus(id);
    DevOS.events.emit('window:maximized', getSummary(win));
  }

  function close(id) {
    const win = windows.get(id);
    if (!win) return;

    if (typeof win.onCloseHandler === 'function') {
      try {
        const shouldClose = win.onCloseHandler();
        if (shouldClose === false) return;
      } catch (err) {
        console.error(`[DevOS.wm] Error in onClose for ${win.appId}:`, err);
      }
    }

    win.el.remove();
    windows.delete(id);

    if (activeWindowId === id) {
      activeWindowId = findNextTopWindowId(id);
      if (activeWindowId) {
        focus(activeWindowId);
      } else {
        updateFocusStyles();
      }
    }

    DevOS.events.emit('window:closed', { id, appId: win.appId });
  }

  function minimizeAll() {
    windows.forEach((win) => {
      if (!win.minimized) {
        win.minimized = true;
        win.el.classList.add('minimized');
      }
    });
    activeWindowId = null;
    updateFocusStyles();
    DevOS.events.emit('window:minimizeAll');
  }

  function applyBounds(win, bounds) {
    const vp = getViewportBounds();
    const width = Math.max(win.minWidth, Math.min(bounds.width, vp.width));
    const height = Math.max(win.minHeight, Math.min(bounds.height, vp.height));
    const left = Math.max(0, Math.min(bounds.left, Math.max(0, vp.width - 80)));
    const top = Math.max(0, Math.min(bounds.top, Math.max(0, vp.height - 40)));

    win.bounds = { left, top, width, height };
    win.el.style.left = `${left}px`;
    win.el.style.top = `${top}px`;
    win.el.style.width = `${width}px`;
    win.el.style.height = `${height}px`;
  }

  function attachWindowInteractions(win, titlebarEl) {
    // Focus whenever user interacts inside the window
    win.el.addEventListener('pointerdown', () => {
      focus(win.id);
    });

    // Double-click titlebar to maximize/restore
    titlebarEl.addEventListener('dblclick', (e) => {
      if (e.target.closest('.window-controls')) return;
      toggleMaximize(win.id);
    });

    // Dragging via titlebar
    titlebarEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.window-controls') || win.maximized) return;
      e.preventDefault();
      focus(win.id);

      const startX = e.clientX;
      const startY = e.clientY;
      const startLeft = win.bounds.left;
      const startTop = win.bounds.top;
      win.el.classList.add('dragging');

      const onMove = (moveEvent) => {
        const vp = getViewportBounds();
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        const nextLeft = Math.max(
          -win.bounds.width + 100,
          Math.min(startLeft + dx, vp.width - 100)
        );
        const nextTop = Math.max(0, Math.min(startTop + dy, vp.height - 38));

        win.bounds.left = nextLeft;
        win.bounds.top = nextTop;
        win.el.style.left = `${nextLeft}px`;
        win.el.style.top = `${nextTop}px`;
      };

      const onUp = () => {
        win.el.classList.remove('dragging');
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
      };

      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
    });

    // 8-direction resizing
    win.el.querySelectorAll('.resize-handle').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || win.maximized) return;
        e.preventDefault();
        e.stopPropagation();
        focus(win.id);

        const dir = handle.dataset.dir;
        const startX = e.clientX;
        const startY = e.clientY;
        const startBounds = { ...win.bounds };
        const vp = getViewportBounds();
        win.el.classList.add('resizing');

        const onMove = (moveEvent) => {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;

          let { left, top, width, height } = startBounds;

          if (dir.includes('e')) {
            width = Math.max(win.minWidth, Math.min(startBounds.width + dx, vp.width - left));
          }
          if (dir.includes('s')) {
            height = Math.max(win.minHeight, Math.min(startBounds.height + dy, vp.height - top));
          }
          if (dir.includes('w')) {
            const maxShrink = startBounds.width - win.minWidth;
            const clampedDx = Math.max(-startBounds.left, Math.min(dx, maxShrink));
            left = startBounds.left + clampedDx;
            width = startBounds.width - clampedDx;
          }
          if (dir.includes('n')) {
            const maxShrink = startBounds.height - win.minHeight;
            const clampedDy = Math.max(-startBounds.top, Math.min(dy, maxShrink));
            top = startBounds.top + clampedDy;
            height = startBounds.height - clampedDy;
          }

          win.bounds = { left, top, width, height };
          win.el.style.left = `${left}px`;
          win.el.style.top = `${top}px`;
          win.el.style.width = `${width}px`;
          win.el.style.height = `${height}px`;
        };

        const onUp = () => {
          win.el.classList.remove('resizing');
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
        };

        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
      });
    });
  }

  function createWindowElement(win, manifest) {
    const el = document.createElement('section');
    el.className = 'os-window';
    el.id = win.id;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', win.title);
    el.dataset.appId = manifest.id;

    // Titlebar
    const titlebar = document.createElement('header');
    titlebar.className = 'window-titlebar';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'window-title-wrap';

    const iconSpan = document.createElement('span');
    iconSpan.className = 'window-app-icon';
    iconSpan.textContent = manifest.icon;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'window-title-text';
    titleSpan.textContent = win.title;

    titleWrap.append(iconSpan, titleSpan);

    const controls = document.createElement('div');
    controls.className = 'window-controls';

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'win-ctrl-btn win-ctrl-min';
    minBtn.title = 'Minimize';
    minBtn.setAttribute('aria-label', 'Minimize window');
    minBtn.textContent = '─';
    minBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      minimize(win.id);
    });

    const maxBtn = document.createElement('button');
    maxBtn.type = 'button';
    maxBtn.className = 'win-ctrl-btn win-ctrl-max';
    maxBtn.title = 'Maximize / Restore';
    maxBtn.setAttribute('aria-label', 'Maximize or restore window');
    maxBtn.textContent = '□';
    maxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMaximize(win.id);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'win-ctrl-btn win-ctrl-close';
    closeBtn.title = 'Close';
    closeBtn.setAttribute('aria-label', 'Close window');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      close(win.id);
    });

    controls.append(minBtn, maxBtn, closeBtn);
    titlebar.append(titleWrap, controls);

    const body = document.createElement('div');
    body.className = 'window-body';

    el.append(titlebar, body);

    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach((dir) => {
      const handle = document.createElement('div');
      handle.className = `resize-handle resize-${dir}`;
      handle.dataset.dir = dir;
      el.appendChild(handle);
    });

    return { el, titlebar, titleSpan, body };
  }

  function openApp(manifest, params = {}) {
    if (manifest.singleton) {
      const existing = Array.from(windows.values()).find((w) => w.appId === manifest.id);
      if (existing) {
        focus(existing.id);
        if (typeof existing.onParamsHandler === 'function') {
          existing.onParamsHandler(params);
        }
        return existing.id;
      }
    }

    const layer = getLayer();
    if (!layer) return null;

    idCounter += 1;
    const id = `win-${manifest.id}-${idCounter}`;
    const vp = getViewportBounds();

    const width = Math.min(manifest.defaultWidth, Math.max(320, vp.width - 32));
    const height = Math.min(manifest.defaultHeight, Math.max(220, vp.height - 32));
    const offset = (cascadeStep % 7) * 28;
    cascadeStep += 1;

    const initialLeft = Math.max(16, Math.min(124 + offset, vp.width - width - 16));
    const initialTop = Math.max(16, Math.min(36 + offset, vp.height - height - 16));

    const win = {
      id,
      appId: manifest.id,
      title: manifest.name,
      icon: manifest.icon,
      zIndex: nextZIndex(),
      minimized: false,
      maximized: false,
      minWidth: manifest.minWidth || 300,
      minHeight: manifest.minHeight || 200,
      bounds: { left: initialLeft, top: initialTop, width, height },
      restoreBounds: { left: initialLeft, top: initialTop, width, height },
      el: null,
      titleEl: null,
      onCloseHandler: null,
      onParamsHandler: null,
    };

    const { el, titlebar, titleSpan, body } = createWindowElement(win, manifest);
    win.el = el;
    win.titleEl = titleSpan;

    windows.set(id, win);
    applyBounds(win, win.bounds);
    attachWindowInteractions(win, titlebar);
    layer.appendChild(el);

    const ctx = {
      windowId: id,
      params,
      setTitle(nextTitle) {
        win.title = String(nextTitle);
        win.titleEl.textContent = win.title;
        win.el.setAttribute('aria-label', win.title);
        DevOS.events.emit('window:updated', getSummary(win));
      },
      close() {
        close(id);
      },
      focus() {
        focus(id);
      },
      minimize() {
        minimize(id);
      },
      onClose(fn) {
        win.onCloseHandler = fn;
      },
      onParams(fn) {
        win.onParamsHandler = fn;
      },
    };

    try {
      manifest.mount(body, ctx);
    } catch (err) {
      console.error(`[DevOS.wm] Failed mounting "${manifest.id}":`, err);
      body.innerHTML = `<div class="app-crash">Failed to start ${manifest.name}: ${err.message}</div>`;
    }

    focus(id);
    DevOS.events.emit('window:opened', getSummary(win));
    return id;
  }

  function getSummary(win) {
    return {
      id: win.id,
      appId: win.appId,
      title: win.title,
      icon: win.icon,
      minimized: win.minimized,
      maximized: win.maximized,
      focused: win.id === activeWindowId && !win.minimized,
    };
  }

  function getOpenWindows() {
    return Array.from(windows.values()).map(getSummary);
  }

  function getActiveWindowId() {
    return activeWindowId;
  }

  // Keep windows inside viewport when browser window resizes
  global.addEventListener('resize', () => {
    windows.forEach((win) => {
      if (!win.maximized) {
        applyBounds(win, win.bounds);
      }
    });
  });

  DevOS.wm = {
    openApp,
    focus,
    minimize,
    toggleMaximize,
    close,
    minimizeAll,
    getOpenWindows,
    getActiveWindowId,
  };
})(window);
