(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  let startOpen = false;

  function getEls() {
    return {
      startBtn: document.getElementById('start-button'),
      startMenu: document.getElementById('start-menu'),
      startSearch: document.getElementById('start-search'),
      startAppsList: document.getElementById('start-apps-list'),
      startThemeBtn: document.getElementById('start-theme-btn'),
      startSettingsBtn: document.getElementById('start-settings-btn'),
      windowsBar: document.getElementById('taskbar-windows'),
      trayThemeBtn: document.getElementById('tray-theme-toggle'),
      showDesktopBtn: document.getElementById('show-desktop-btn'),
      clockTime: document.getElementById('clock-time'),
      clockDate: document.getElementById('clock-date'),
    };
  }

  function setStartMenuOpen(open) {
    const { startBtn, startMenu, startSearch } = getEls();
    if (!startBtn || !startMenu) return;

    startOpen = Boolean(open);
    startMenu.classList.toggle('hidden', !startOpen);
    startMenu.setAttribute('aria-hidden', String(!startOpen));
    startBtn.classList.toggle('active', startOpen);
    startBtn.setAttribute('aria-expanded', String(startOpen));

    if (startOpen) {
      DevOS.desktop.hideContextMenu();
      renderStartApps(startSearch ? startSearch.value : '');
      if (startSearch) {
        startSearch.value = '';
        renderStartApps('');
        setTimeout(() => startSearch.focus(), 20);
      }
    }
  }

  function renderStartApps(query = '') {
    const { startAppsList } = getEls();
    if (!startAppsList) return;

    const term = query.trim().toLowerCase();
    const apps = DevOS.apps.getAll().filter((app) => {
      if (!term) return true;
      return (
        app.name.toLowerCase().includes(term) ||
        (app.description && app.description.toLowerCase().includes(term)) ||
        (app.category && app.category.toLowerCase().includes(term))
      );
    });

    startAppsList.innerHTML = '';

    if (apps.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'start-empty';
      empty.textContent = `No apps matching "${query}"`;
      startAppsList.appendChild(empty);
      return;
    }

    apps.forEach((app) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'start-app-item';
      btn.setAttribute('role', 'listitem');

      btn.innerHTML = `
        <span class="start-app-icon" aria-hidden="true">${app.icon}</span>
        <span class="start-app-meta">
          <span class="start-app-name">${app.name}</span>
          <span class="start-app-desc">${app.description || app.category}</span>
        </span>
      `;

      btn.addEventListener('click', () => {
        setStartMenuOpen(false);
        DevOS.apps.launch(app.id);
      });

      startAppsList.appendChild(btn);
    });
  }

  function renderWindowPills() {
    const { windowsBar } = getEls();
    if (!windowsBar) return;

    const list = DevOS.wm.getOpenWindows();
    windowsBar.innerHTML = '';

    list.forEach((win) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'taskbar-window-pill';
      if (win.focused) pill.classList.add('active');
      if (win.minimized) pill.classList.add('minimized');
      pill.setAttribute('role', 'listitem');
      pill.title = win.title;

      const iconSpan = document.createElement('span');
      iconSpan.className = 'pill-icon';
      iconSpan.textContent = win.icon;
      iconSpan.setAttribute('aria-hidden', 'true');

      const titleSpan = document.createElement('span');
      titleSpan.className = 'pill-title';
      titleSpan.textContent = win.title;

      pill.append(iconSpan, titleSpan);

      pill.addEventListener('click', () => {
        setStartMenuOpen(false);
        if (win.focused && !win.minimized) {
          DevOS.wm.minimize(win.id);
        } else {
          DevOS.wm.focus(win.id);
        }
      });

      pill.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.preventDefault();
          DevOS.wm.close(win.id);
        }
      });

      windowsBar.appendChild(pill);
    });
  }

  function updateClock() {
    const { clockTime, clockDate } = getEls();
    if (!clockTime || !clockDate) return;

    const now = new Date();
    clockTime.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    clockDate.textContent = now.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      global.localStorage.setItem('devos_theme', next);
    } catch (_) {}
    DevOS.events.emit('theme:changed', next);
  }

  function init() {
    const els = getEls();

    if (els.startBtn) {
      els.startBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        setStartMenuOpen(!startOpen);
      });
    }

    if (els.startSearch) {
      els.startSearch.addEventListener('input', (e) => {
        renderStartApps(e.target.value);
      });
    }

    if (els.startThemeBtn) {
      els.startThemeBtn.addEventListener('click', () => {
        toggleTheme();
      });
    }

    if (els.trayThemeBtn) {
      els.trayThemeBtn.addEventListener('click', () => {
        toggleTheme();
      });
    }

    if (els.startSettingsBtn) {
      els.startSettingsBtn.addEventListener('click', () => {
        setStartMenuOpen(false);
        DevOS.apps.launch('settings');
      });
    }

    if (els.showDesktopBtn) {
      els.showDesktopBtn.addEventListener('click', () => {
        setStartMenuOpen(false);
        DevOS.wm.minimizeAll();
      });
    }

    document.addEventListener('click', (e) => {
      if (startOpen && !e.target.closest('#start-menu') && !e.target.closest('#start-button')) {
        setStartMenuOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && startOpen) {
        setStartMenuOpen(false);
      } else if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        setStartMenuOpen(!startOpen);
      }
    });

    DevOS.events.on('desktop:interact', () => setStartMenuOpen(false));
    DevOS.events.on('window:opened', renderWindowPills);
    DevOS.events.on('window:focused', renderWindowPills);
    DevOS.events.on('window:minimized', renderWindowPills);
    DevOS.events.on('window:maximized', renderWindowPills);
    DevOS.events.on('window:closed', renderWindowPills);
    DevOS.events.on('window:updated', renderWindowPills);
    DevOS.events.on('window:minimizeAll', renderWindowPills);

    renderStartApps();
    renderWindowPills();
    updateClock();
    setInterval(updateClock, 10000);
  }

  DevOS.taskbar = {
    init,
    toggleTheme,
    setStartMenuOpen,
  };
})(window);
