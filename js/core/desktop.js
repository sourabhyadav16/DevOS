(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});
  const DESKTOP_VFS_PATH = '/home/dev/Desktop';

  let selectedKey = null;

  function getDesktopEl() {
    return document.getElementById('desktop');
  }

  function getIconsEl() {
    return document.getElementById('desktop-icons');
  }

  function getMenuEl() {
    return document.getElementById('context-menu');
  }

  function hideContextMenu() {
    const menu = getMenuEl();
    if (!menu) return;
    menu.classList.add('hidden');
    menu.setAttribute('aria-hidden', 'true');
    menu.innerHTML = '';
  }

  function showContextMenu(x, y, items) {
    const menu = getMenuEl();
    if (!menu) return;

    menu.innerHTML = '';
    items.forEach((item) => {
      if (item.separator) {
        const sep = document.createElement('div');
        sep.className = 'context-menu-sep';
        menu.appendChild(sep);
        return;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `context-menu-item${item.danger ? ' danger' : ''}`;
      btn.innerHTML = `<span class="ctx-icon" aria-hidden="true">${item.icon || ''}</span><span>${item.label}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideContextMenu();
        item.action();
      });
      menu.appendChild(btn);
    });

    menu.classList.remove('hidden');
    menu.setAttribute('aria-hidden', 'false');

    // Clamp menu inside viewport
    const rect = menu.getBoundingClientRect();
    const maxLeft = Math.max(8, global.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, global.innerHeight - rect.height - 56);
    menu.style.left = `${Math.min(x, maxLeft)}px`;
    menu.style.top = `${Math.min(y, maxTop)}px`;
  }

  function openVfsEntry(entry) {
    if (entry.type === 'dir') {
      DevOS.apps.launch('explorer', { path: entry.path });
    } else {
      DevOS.apps.launch('editor', { path: entry.path });
    }
  }

  async function createDesktopItem(type) {
    const isDir = type === 'dir';
    const name = await DevOS.dialog.prompt(
      isDir ? 'New Desktop Folder' : 'New Desktop File',
      isDir ? 'New Folder' : 'untitled.txt',
      `Create inside ${DESKTOP_VFS_PATH}`
    );
    if (!name || !name.trim()) return;

    try {
      const targetPath = `${DESKTOP_VFS_PATH}/${name.trim()}`;
      if (isDir) {
        DevOS.vfs.mkdir(targetPath);
      } else {
        DevOS.vfs.writeFile(targetPath, '');
      }
      DevOS.notify('Created', `${name.trim()} added to Desktop.`, 'success');
    } catch (err) {
      DevOS.notify('Action Failed', err.message, 'error');
    }
  }

  async function renameDesktopItem(entry) {
    const nextName = await DevOS.dialog.prompt('Rename Item', entry.name);
    if (!nextName || !nextName.trim() || nextName.trim() === entry.name) return;

    try {
      DevOS.vfs.rename(entry.path, nextName.trim());
      DevOS.notify('Renamed', `${entry.name} → ${nextName.trim()}`, 'success');
    } catch (err) {
      DevOS.notify('Rename Failed', err.message, 'error');
    }
  }

  async function deleteDesktopItem(entry) {
    const ok = await DevOS.dialog.confirm(
      'Delete Item',
      `Move "${entry.name}" permanently out of DevOS VFS?`,
      { confirmLabel: 'Delete', danger: true }
    );
    if (!ok) return;

    try {
      DevOS.vfs.rm(entry.path, { recursive: true });
      DevOS.notify('Deleted', `${entry.name} removed.`, 'info');
    } catch (err) {
      DevOS.notify('Delete Failed', err.message, 'error');
    }
  }

  function createIconTile({ key, icon, label, subType, onOpen, onContext }) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `desktop-icon${selectedKey === key ? ' selected' : ''}`;
    tile.dataset.key = key;
    if (subType) tile.dataset.type = subType;
    tile.setAttribute('role', 'listitem');

    const iconEl = document.createElement('span');
    iconEl.className = 'desktop-icon-glyph';
    iconEl.textContent = icon;
    iconEl.setAttribute('aria-hidden', 'true');

    const labelEl = document.createElement('span');
    labelEl.className = 'desktop-icon-label';
    labelEl.textContent = label;

    tile.append(iconEl, labelEl);

    tile.addEventListener('click', (e) => {
      e.stopPropagation();
      hideContextMenu();
      DevOS.events.emit('desktop:interact');
      selectedKey = key;
      renderSelection();
    });

    tile.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      hideContextMenu();
      onOpen();
    });

    tile.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onOpen();
      }
    });

    tile.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      selectedKey = key;
      renderSelection();
      if (onContext) onContext(e);
    });

    return tile;
  }

  function renderSelection() {
    const container = getIconsEl();
    if (!container) return;
    container.querySelectorAll('.desktop-icon').forEach((el) => {
      el.classList.toggle('selected', el.dataset.key === selectedKey);
    });
  }

  function renderIcons() {
    const container = getIconsEl();
    if (!container) return;

    container.innerHTML = '';

    // Pinned built-in application shortcuts
    DevOS.apps
      .getAll()
      .filter((app) => app.pinnedDesktop)
      .forEach((app) => {
        container.appendChild(
          createIconTile({
            key: `app:${app.id}`,
            icon: app.icon,
            label: app.name,
            subType: 'app',
            onOpen: () => DevOS.apps.launch(app.id),
            onContext: (e) => {
              showContextMenu(e.clientX, e.clientY, [
                { icon: '▶', label: `Open ${app.name}`, action: () => DevOS.apps.launch(app.id) },
                { separator: true },
                { icon: '⚙', label: 'Personalize Desktop', action: () => DevOS.apps.launch('settings') },
              ]);
            },
          })
        );
      });

    // VFS items stored in /home/dev/Desktop
    try {
      if (DevOS.vfs.exists(DESKTOP_VFS_PATH)) {
        const entries = DevOS.vfs.readdir(DESKTOP_VFS_PATH);
        entries.forEach((entry) => {
          container.appendChild(
            createIconTile({
              key: `vfs:${entry.path}`,
              icon: entry.type === 'dir' ? '📁' : '📄',
              label: entry.name,
              subType: entry.type,
              onOpen: () => openVfsEntry(entry),
              onContext: (e) => {
                showContextMenu(e.clientX, e.clientY, [
                  { icon: '▶', label: 'Open', action: () => openVfsEntry(entry) },
                  { icon: '✎', label: 'Rename', action: () => renameDesktopItem(entry) },
                  { separator: true },
                  { icon: '🗑', label: 'Delete', danger: true, action: () => deleteDesktopItem(entry) },
                ]);
              },
            })
          );
        });
      }
    } catch (err) {
      console.warn('[DevOS.desktop] Could not read desktop VFS directory:', err);
    }
  }

  function init() {
    const desktop = getDesktopEl();
    if (!desktop) return;

    desktop.addEventListener('click', (e) => {
      if (e.target === desktop || e.target.id === 'desktop-icons') {
        selectedKey = null;
        renderSelection();
        hideContextMenu();
        DevOS.events.emit('desktop:interact');
      }
    });

    desktop.addEventListener('contextmenu', (e) => {
      if (e.target.closest('.os-window') || e.target.closest('.desktop-icon')) return;
      e.preventDefault();
      DevOS.events.emit('desktop:interact');

      showContextMenu(e.clientX, e.clientY, [
        { icon: '📁', label: 'New Folder', action: () => createDesktopItem('dir') },
        { icon: '📄', label: 'New Text File', action: () => createDesktopItem('file') },
        { separator: true },
        {
          icon: '>_',
          label: 'Open Terminal Here',
          action: () => DevOS.apps.launch('terminal', { cwd: DESKTOP_VFS_PATH }),
        },
        {
          icon: '🗂',
          label: 'Open File Explorer',
          action: () => DevOS.apps.launch('explorer', { path: DESKTOP_VFS_PATH }),
        },
        { separator: true },
        { icon: '↻', label: 'Refresh Desktop', action: renderIcons },
        { icon: '🎨', label: 'Change Wallpaper', action: () => DevOS.apps.launch('settings') },
      ]);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#context-menu')) {
        hideContextMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        hideContextMenu();
      }
    });

    DevOS.events.on('vfs:changed', renderIcons);
    renderIcons();
  }

  DevOS.desktop = {
    init,
    renderIcons,
    hideContextMenu,
  };
})(window);
