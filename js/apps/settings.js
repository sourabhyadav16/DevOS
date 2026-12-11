(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  const WALLPAPERS = [
    { id: 'aurora', name: 'Aurora', bg: 'linear-gradient(135deg, #090d1a, #38bdf8, #a855f7)' },
    { id: 'midnight', name: 'Midnight', bg: 'linear-gradient(135deg, #060812, #3b82f6, #1e1b4b)' },
    { id: 'sunset', name: 'Sunset', bg: 'linear-gradient(135deg, #1b0f26, #fb923c, #ec4899)' },
    { id: 'emerald', name: 'Emerald', bg: 'linear-gradient(135deg, #061816, #10b981, #06b6d4)' },
    { id: 'obsidian', name: 'Obsidian', bg: 'linear-gradient(135deg, #09090b, #27272a, #09090b)' },
    { id: 'solar', name: 'Solar Light', bg: 'linear-gradient(135deg, #bfdbfe, #c7d2fe, #fbcfe8)' },
  ];

  function setWallpaper(id) {
    document.documentElement.setAttribute('data-wallpaper', id);
    try {
      global.localStorage.setItem('devos_wallpaper', id);
    } catch (_) {}
    DevOS.events.emit('wallpaper:changed', id);
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      global.localStorage.setItem('devos_theme', theme);
    } catch (_) {}
    DevOS.events.emit('theme:changed', theme);
  }

  DevOS.apps.register({
    id: 'settings',
    name: 'Settings',
    icon: '⚙',
    description: 'Customize theme, wallpaper, and system state',
    category: 'System',
    singleton: true,
    defaultWidth: 560,
    defaultHeight: 500,
    minWidth: 420,
    minHeight: 360,
    mount(container, ctx) {
      const app = document.createElement('div');
      app.className = 'settings-app';

      // Appearance Section
      const appearance = document.createElement('section');
      appearance.className = 'settings-section';
      appearance.innerHTML = '<h3>Appearance</h3>';

      const themeRow = document.createElement('div');
      themeRow.className = 'settings-row';
      themeRow.innerHTML = `
        <div>
          <div class="settings-label-title">Color Theme</div>
          <div class="settings-label-sub">Switch between Dark and Light glass surfaces</div>
        </div>
      `;

      const themeBtnWrap = document.createElement('div');
      themeBtnWrap.style.display = 'flex';
      themeBtnWrap.style.gap = '6px';

      const darkBtn = document.createElement('button');
      darkBtn.type = 'button';
      darkBtn.className = 'os-btn os-btn-secondary';
      darkBtn.textContent = 'Dark';
      darkBtn.addEventListener('click', () => setTheme('dark'));

      const lightBtn = document.createElement('button');
      lightBtn.type = 'button';
      lightBtn.className = 'os-btn os-btn-secondary';
      lightBtn.textContent = 'Light';
      lightBtn.addEventListener('click', () => setTheme('light'));

      themeBtnWrap.append(darkBtn, lightBtn);
      themeRow.appendChild(themeBtnWrap);
      appearance.appendChild(themeRow);

      // Wallpaper Picker
      const wpLabel = document.createElement('div');
      wpLabel.innerHTML = `
        <div class="settings-label-title">Desktop Wallpaper</div>
        <div class="settings-label-sub">Pure CSS gradient meshes with zero external assets</div>
      `;
      appearance.appendChild(wpLabel);

      const wpGrid = document.createElement('div');
      wpGrid.className = 'wallpaper-grid';

      const wpCards = WALLPAPERS.map((wp) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `wallpaper-card${wp.id === 'solar' ? ' light-card' : ''}`;
        card.style.background = wp.bg;
        card.textContent = wp.name;
        card.addEventListener('click', () => setWallpaper(wp.id));
        wpGrid.appendChild(card);
        return { id: wp.id, card };
      });

      appearance.appendChild(wpGrid);

      // System Overview Section
      const sysSection = document.createElement('section');
      sysSection.className = 'settings-section';
      sysSection.innerHTML = '<h3>System & Virtual File System</h3>';

      const statsGrid = document.createElement('div');
      statsGrid.className = 'settings-stats';
      sysSection.appendChild(statsGrid);

      const resetRow = document.createElement('div');
      resetRow.className = 'settings-row';
      resetRow.innerHTML = `
        <div>
          <div class="settings-label-title">Reset Virtual File System</div>
          <div class="settings-label-sub">Restore default folders and sample portfolio files</div>
        </div>
      `;

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'os-btn os-btn-danger';
      resetBtn.textContent = 'Reset VFS';
      resetBtn.addEventListener('click', async () => {
        const ok = await DevOS.dialog.confirm(
          'Reset Virtual File System',
          'This will restore /home/dev to its initial default files and remove custom files.',
          { confirmLabel: 'Reset VFS', danger: true }
        );
        if (!ok) return;
        DevOS.vfs.reset();
        DevOS.notify('VFS Restored', 'Default files and directories have been restored.', 'success');
      });

      resetRow.appendChild(resetBtn);
      sysSection.appendChild(resetRow);

      // About Section
      const aboutSection = document.createElement('section');
      aboutSection.className = 'settings-section';
      aboutSection.innerHTML = `
        <h3>About DevOS</h3>
        <div class="settings-label-sub">
          Browser-Based Desktop OS built from scratch using modular Vanilla JavaScript, HTML5, and CSS3 — with no frameworks or external libraries.
        </div>
      `;

      app.append(appearance, sysSection, aboutSection);
      container.appendChild(app);

      function syncUI() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const currentWp = document.documentElement.getAttribute('data-wallpaper') || 'aurora';

        darkBtn.className = `os-btn ${currentTheme === 'dark' ? 'os-btn-primary' : 'os-btn-secondary'}`;
        lightBtn.className = `os-btn ${currentTheme === 'light' ? 'os-btn-primary' : 'os-btn-secondary'}`;

        wpCards.forEach(({ id, card }) => {
          card.classList.toggle('active', id === currentWp);
        });

        const stats = DevOS.vfs.getStats();
        const openCount = DevOS.wm.getOpenWindows().length;
        statsGrid.innerHTML = `
          <div class="stat-box">
            <div class="stat-value">${openCount}</div>
            <div class="stat-label">Open Windows</div>
          </div>
          <div class="stat-box">
            <div class="stat-value">${stats.fileCount}</div>
            <div class="stat-label">VFS Files</div>
          </div>
          <div class="stat-box">
            <div class="stat-value">${stats.totalBytes} B</div>
            <div class="stat-label">Stored Data</div>
          </div>
        `;
      }

      const unsubs = [
        DevOS.events.on('theme:changed', syncUI),
        DevOS.events.on('wallpaper:changed', syncUI),
        DevOS.events.on('vfs:changed', syncUI),
        DevOS.events.on('window:opened', syncUI),
        DevOS.events.on('window:closed', syncUI),
      ];

      ctx.onClose(() => unsubs.forEach((fn) => fn()));
      syncUI();
    },
  });
})(window);
