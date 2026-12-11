(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  const PLACES = [
    { label: 'Home', icon: '🏠', path: '/home/dev' },
    { label: 'Desktop', icon: '🖥', path: '/home/dev/Desktop' },
    { label: 'Documents', icon: '📄', path: '/home/dev/Documents' },
    { label: 'Projects', icon: '💻', path: '/home/dev/Projects' },
    { label: 'Root (/)', icon: '💾', path: '/' },
  ];

  DevOS.apps.register({
    id: 'explorer',
    name: 'File Explorer',
    icon: '📁',
    description: 'Browse and manage virtual files and folders',
    category: 'System',
    defaultWidth: 740,
    defaultHeight: 470,
    minWidth: 460,
    minHeight: 300,
    mount(container, ctx) {
      let currentPath =
        ctx.params && ctx.params.path && DevOS.vfs.exists(ctx.params.path)
          ? DevOS.vfs.resolve(ctx.params.path)
          : DevOS.vfs.HOME_DIR;

      const history = [currentPath];
      let historyIndex = 0;
      let viewMode = 'grid';
      let selectedEntry = null;

      const app = document.createElement('div');
      app.className = 'explorer-app';

      // Toolbar
      const toolbar = document.createElement('div');
      toolbar.className = 'app-toolbar';

      const backBtn = makeBtn('←', 'Back');
      const fwdBtn = makeBtn('→', 'Forward');
      const upBtn = makeBtn('↑', 'Up');

      const pathInput = document.createElement('input');
      pathInput.type = 'text';
      pathInput.className = 'explorer-path-input';
      pathInput.setAttribute('aria-label', 'Current path');

      const newFolderBtn = makeBtn('+ Folder', 'Create Folder');
      const newFileBtn = makeBtn('+ File', 'Create File');
      const renameBtn = makeBtn('Rename', 'Rename selected item');
      const deleteBtn = makeBtn('Delete', 'Delete selected item');
      const viewBtn = makeBtn('☰ List', 'Toggle Grid/List view');

      toolbar.append(
        backBtn,
        fwdBtn,
        upBtn,
        pathInput,
        newFolderBtn,
        newFileBtn,
        renameBtn,
        deleteBtn,
        viewBtn
      );

      // Body layout
      const layout = document.createElement('div');
      layout.className = 'explorer-layout';

      const sidebar = document.createElement('aside');
      sidebar.className = 'explorer-sidebar';
      const sideLabel = document.createElement('div');
      sideLabel.className = 'explorer-side-label';
      sideLabel.textContent = 'Places';
      sidebar.appendChild(sideLabel);

      const placeButtons = PLACES.map((place) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'explorer-side-btn';
        btn.innerHTML = `<span>${place.icon}</span><span>${place.label}</span>`;
        btn.addEventListener('click', () => navigate(place.path));
        sidebar.appendChild(btn);
        return { btn, path: place.path };
      });

      const main = document.createElement('div');
      main.className = 'explorer-main';

      const itemsEl = document.createElement('div');
      itemsEl.className = `explorer-items ${viewMode}`;

      const statusBar = document.createElement('div');
      statusBar.className = 'explorer-statusbar';

      main.append(itemsEl, statusBar);
      layout.append(sidebar, main);
      app.append(toolbar, layout);
      container.appendChild(app);

      function makeBtn(label, title) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'app-tool-btn';
        b.textContent = label;
        b.title = title;
        return b;
      }

      function navigate(targetPath, recordHistory = true) {
        const resolved = DevOS.vfs.resolve(targetPath);
        const info = DevOS.vfs.stat(resolved);
        if (!info || info.type !== 'dir') {
          DevOS.notify('Navigation Error', `Directory not found: ${resolved}`, 'error');
          pathInput.value = currentPath;
          return;
        }
        currentPath = resolved;
        selectedEntry = null;
        if (recordHistory && history[historyIndex] !== currentPath) {
          history.splice(historyIndex + 1);
          history.push(currentPath);
          historyIndex = history.length - 1;
        }
        render();
      }

      function openEntry(entry) {
        if (entry.type === 'dir') {
          navigate(entry.path);
        } else {
          DevOS.apps.launch('editor', { path: entry.path });
        }
      }

      function updateToolbarState() {
        backBtn.disabled = historyIndex <= 0;
        fwdBtn.disabled = historyIndex >= history.length - 1;
        upBtn.disabled = currentPath === '/';
        renameBtn.disabled = !selectedEntry;
        deleteBtn.disabled = !selectedEntry;
        viewBtn.textContent = viewMode === 'grid' ? '☰ List' : '⊞ Grid';
        pathInput.value = currentPath;
        ctx.setTitle(`File Explorer — ${currentPath}`);

        placeButtons.forEach(({ btn, path }) => {
          btn.classList.toggle('active', currentPath === path);
        });
      }

      function render() {
        updateToolbarState();
        itemsEl.className = `explorer-items ${viewMode}`;
        itemsEl.innerHTML = '';

        let entries = [];
        try {
          entries = DevOS.vfs.readdir(currentPath);
        } catch (err) {
          itemsEl.innerHTML = `<div class="explorer-empty">${err.message}</div>`;
          return;
        }

        if (entries.length === 0) {
          itemsEl.innerHTML = '<div class="explorer-empty">This folder is empty.</div>';
        } else {
          entries.forEach((entry) => {
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = `explorer-item${
              selectedEntry && selectedEntry.path === entry.path ? ' selected' : ''
            }`;

            const left = document.createElement('div');
            left.className = 'explorer-item-left';

            const icon = document.createElement('span');
            icon.className = 'explorer-item-icon';
            icon.textContent = entry.type === 'dir' ? '📁' : '📄';

            const name = document.createElement('span');
            name.className = 'explorer-item-name';
            name.textContent = entry.name;

            if (viewMode === 'grid') {
              tile.append(icon, name);
            } else {
              const meta = document.createElement('span');
              meta.className = 'explorer-item-meta';
              meta.textContent =
                entry.type === 'dir' ? `${entry.size} items` : `${entry.size} B`;
              left.append(icon, name);
              tile.append(left, meta);
            }

            tile.addEventListener('click', (e) => {
              e.stopPropagation();
              selectedEntry = entry;
              render();
            });

            tile.addEventListener('dblclick', (e) => {
              e.stopPropagation();
              openEntry(entry);
            });

            itemsEl.appendChild(tile);
          });
        }

        const selText = selectedEntry ? `Selected: ${selectedEntry.name}` : 'Double-click to open';
        statusBar.innerHTML = `<span>${entries.length} item(s)</span><span>${selText}</span>`;
      }

      backBtn.addEventListener('click', () => {
        if (historyIndex > 0) {
          historyIndex -= 1;
          navigate(history[historyIndex], false);
        }
      });

      fwdBtn.addEventListener('click', () => {
        if (historyIndex < history.length - 1) {
          historyIndex += 1;
          navigate(history[historyIndex], false);
        }
      });

      upBtn.addEventListener('click', () => {
        if (currentPath !== '/') {
          navigate(DevOS.vfs.dirname(currentPath));
        }
      });

      pathInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          navigate(pathInput.value);
        }
      });

      viewBtn.addEventListener('click', () => {
        viewMode = viewMode === 'grid' ? 'list' : 'grid';
        render();
      });

      newFolderBtn.addEventListener('click', async () => {
        const name = await DevOS.dialog.prompt('Create Folder', 'New Folder');
        if (!name || !name.trim()) return;
        try {
          DevOS.vfs.mkdir(`${currentPath}/${name.trim()}`);
        } catch (err) {
          DevOS.notify('Create Folder Failed', err.message, 'error');
        }
      });

      newFileBtn.addEventListener('click', async () => {
        const name = await DevOS.dialog.prompt('Create File', 'untitled.txt');
        if (!name || !name.trim()) return;
        try {
          DevOS.vfs.writeFile(`${currentPath}/${name.trim()}`, '');
        } catch (err) {
          DevOS.notify('Create File Failed', err.message, 'error');
        }
      });

      renameBtn.addEventListener('click', async () => {
        if (!selectedEntry) return;
        const nextName = await DevOS.dialog.prompt('Rename Item', selectedEntry.name);
        if (!nextName || !nextName.trim() || nextName.trim() === selectedEntry.name) return;
        try {
          DevOS.vfs.rename(selectedEntry.path, nextName.trim());
          selectedEntry = null;
        } catch (err) {
          DevOS.notify('Rename Failed', err.message, 'error');
        }
      });

      deleteBtn.addEventListener('click', async () => {
        if (!selectedEntry) return;
        const ok = await DevOS.dialog.confirm(
          'Delete Item',
          `Delete "${selectedEntry.name}" permanently?`,
          { confirmLabel: 'Delete', danger: true }
        );
        if (!ok) return;
        try {
          DevOS.vfs.rm(selectedEntry.path, { recursive: true });
          selectedEntry = null;
        } catch (err) {
          DevOS.notify('Delete Failed', err.message, 'error');
        }
      });

      itemsEl.addEventListener('click', () => {
        selectedEntry = null;
        render();
      });

      const unsub = DevOS.events.on('vfs:changed', () => {
        if (!DevOS.vfs.exists(currentPath)) {
          currentPath = DevOS.vfs.HOME_DIR;
        }
        render();
      });

      ctx.onClose(() => unsub());
      render();
    },
  });
})(window);
