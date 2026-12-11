(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});
  const STORAGE_KEY = 'devos_vfs_v1';
  const HOME_DIR = '/home/dev';

  function nowISO() {
    return new Date().toISOString();
  }

  function makeDir(children = {}) {
    const ts = nowISO();
    return { type: 'dir', createdAt: ts, updatedAt: ts, children };
  }

  function makeFile(content = '') {
    const ts = nowISO();
    return { type: 'file', createdAt: ts, updatedAt: ts, content: String(content) };
  }

  function createDefaultTree() {
    return makeDir({
      home: makeDir({
        dev: makeDir({
          Desktop: makeDir({
            'Welcome.txt': makeFile(
              [
                'Welcome to DevOS!',
                '=================',
                '',
                'DevOS is a browser-based Desktop Operating System built from scratch',
                'using pure Vanilla JavaScript, HTML5, and CSS3 — zero frameworks.',
                '',
                'Try out the built-in Core Suite:',
                '  - Terminal       : Run ls, cd, cat, touch, mkdir, echo, neofetch, open',
                '  - File Explorer  : Browse, create, rename, and manage virtual files',
                '  - Text Editor    : Edit and save files directly to the Virtual FS',
                '  - Calculator     : Evaluate expressions with history & keyboard input',
                '  - Settings       : Customize wallpapers, dark/light theme, and reset OS',
                '',
                'Tip: Right-click anywhere on the desktop for quick actions!',
              ].join('\n')
            ),
          }),
          Documents: makeDir({
            'notes.txt': makeFile(
              [
                'DevOS Architecture Notes',
                '------------------------',
                '1. EventBus (js/core/eventBus.js) — Pub/sub between OS components',
                '2. Virtual File System (js/core/vfs.js) — Persistent localStorage FS',
                '3. Window Manager (js/core/windowManager.js) — Drag, resize, z-index stack',
                '4. App Registry (js/core/appRegistry.js) — Modular app manifests',
                '5. Desktop & Taskbar — Icons, Start Menu, context menus, tray clock',
              ].join('\n')
            ),
            'todo.md': makeFile(
              [
                '# Portfolio Project Checklist',
                '',
                '- [x] Modular vanilla JS component architecture',
                '- [x] Draggable & resizable window manager with z-index stacking',
                '- [x] Persistent localStorage Virtual File System',
                '- [x] Interactive Terminal with VFS integration',
                '- [x] File Explorer, Text Editor, Calculator & Settings',
              ].join('\n')
            ),
          }),
          Projects: makeDir({
            'hello.js': makeFile(
              [
                '// Sample JavaScript file inside DevOS VFS',
                'function greet(user = "Developer") {',
                '  return `Hello, ${user}! Welcome to DevOS.`;',
                '}',
                '',
                'console.log(greet());',
              ].join('\n')
            ),
            'styles.css': makeFile(
              [
                '/* Sample stylesheet in DevOS VFS */',
                '.card {',
                '  border-radius: 12px;',
                '  padding: 16px;',
                '  backdrop-filter: blur(16px);',
                '}',
              ].join('\n')
            ),
          }),
          'README.txt': makeFile(
            [
              'DevOS Virtual File System (VFS)',
              'Home directory: /home/dev',
              'All changes made in Terminal, File Explorer, or Text Editor are saved',
              'automatically to browser localStorage.',
            ].join('\n')
          ),
        }),
      }),
    });
  }

  let rootTree = loadTree();

  function loadTree() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.type === 'dir' && parsed.children) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[DevOS.vfs] Failed to read storage, using default tree:', err);
    }
    const fresh = createDefaultTree();
    saveTree(fresh);
    return fresh;
  }

  function saveTree(tree = rootTree) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
    } catch (err) {
      console.warn('[DevOS.vfs] Failed to persist VFS:', err);
    }
  }

  function resolve(inputPath = HOME_DIR, cwd = HOME_DIR) {
    let raw = String(inputPath || '').trim();
    if (!raw || raw === '~') return HOME_DIR;
    if (raw.startsWith('~/')) {
      raw = `${HOME_DIR}/${raw.slice(2)}`;
    } else if (!raw.startsWith('/')) {
      raw = `${cwd}/${raw}`;
    }

    const parts = [];
    raw.split('/').forEach((segment) => {
      if (!segment || segment === '.') return;
      if (segment === '..') {
        parts.pop();
      } else {
        parts.push(segment);
      }
    });
    return `/${parts.join('/')}`;
  }

  function dirname(resolvedPath) {
    if (resolvedPath === '/') return '/';
    const idx = resolvedPath.lastIndexOf('/');
    return idx <= 0 ? '/' : resolvedPath.slice(0, idx);
  }

  function basename(resolvedPath) {
    if (resolvedPath === '/') return '/';
    const idx = resolvedPath.lastIndexOf('/');
    return resolvedPath.slice(idx + 1);
  }

  function getNode(resolvedPath) {
    if (resolvedPath === '/') return rootTree;
    const segments = resolvedPath.slice(1).split('/');
    let current = rootTree;
    for (const seg of segments) {
      if (!current || current.type !== 'dir' || !current.children[seg]) {
        return null;
      }
      current = current.children[seg];
    }
    return current;
  }

  function validateName(name) {
    if (!name || name === '.' || name === '..' || name.includes('/')) {
      throw new Error(`Invalid name: "${name}"`);
    }
  }

  function emitChange(action, path) {
    saveTree();
    DevOS.events.emit('vfs:changed', { action, path });
  }

  function exists(path, cwd) {
    return getNode(resolve(path, cwd)) !== null;
  }

  function stat(path, cwd) {
    const abs = resolve(path, cwd);
    const node = getNode(abs);
    if (!node) return null;
    return {
      path: abs,
      name: basename(abs),
      type: node.type,
      size: node.type === 'file' ? node.content.length : Object.keys(node.children).length,
      createdAt: node.createdAt,
      updatedAt: node.updatedAt,
    };
  }

  function readdir(path, cwd) {
    const abs = resolve(path, cwd);
    const node = getNode(abs);
    if (!node) throw new Error(`No such directory: ${abs}`);
    if (node.type !== 'dir') throw new Error(`Not a directory: ${abs}`);

    return Object.keys(node.children)
      .map((name) => {
        const child = node.children[name];
        const childPath = abs === '/' ? `/${name}` : `${abs}/${name}`;
        return {
          name,
          path: childPath,
          type: child.type,
          size: child.type === 'file' ? child.content.length : Object.keys(child.children).length,
          updatedAt: child.updatedAt,
        };
      })
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }

  function readFile(path, cwd) {
    const abs = resolve(path, cwd);
    const node = getNode(abs);
    if (!node) throw new Error(`No such file: ${abs}`);
    if (node.type !== 'file') throw new Error(`Is a directory: ${abs}`);
    return node.content;
  }

  function writeFile(path, content = '', cwd) {
    const abs = resolve(path, cwd);
    if (abs === '/') throw new Error('Cannot overwrite root directory');
    const parentPath = dirname(abs);
    const fileName = basename(abs);
    validateName(fileName);

    const parent = getNode(parentPath);
    if (!parent || parent.type !== 'dir') {
      throw new Error(`Parent directory does not exist: ${parentPath}`);
    }

    const existing = parent.children[fileName];
    if (existing && existing.type === 'dir') {
      throw new Error(`Is a directory: ${abs}`);
    }

    if (existing) {
      existing.content = String(content);
      existing.updatedAt = nowISO();
    } else {
      parent.children[fileName] = makeFile(content);
    }
    parent.updatedAt = nowISO();
    emitChange('write', abs);
    return abs;
  }

  function mkdir(path, options = {}, cwd) {
    const abs = resolve(path, cwd);
    if (abs === '/') return '/';
    const segments = abs.slice(1).split('/');

    if (options.recursive) {
      let current = rootTree;
      for (const seg of segments) {
        validateName(seg);
        if (!current.children[seg]) {
          current.children[seg] = makeDir();
        } else if (current.children[seg].type !== 'dir') {
          throw new Error(`File exists in path: ${seg}`);
        }
        current = current.children[seg];
      }
      emitChange('mkdir', abs);
      return abs;
    }

    const parentPath = dirname(abs);
    const dirName = basename(abs);
    validateName(dirName);
    const parent = getNode(parentPath);
    if (!parent || parent.type !== 'dir') {
      throw new Error(`Parent directory does not exist: ${parentPath}`);
    }
    if (parent.children[dirName]) {
      throw new Error(`Already exists: ${abs}`);
    }
    parent.children[dirName] = makeDir();
    parent.updatedAt = nowISO();
    emitChange('mkdir', abs);
    return abs;
  }

  function rm(path, options = {}, cwd) {
    const abs = resolve(path, cwd);
    if (abs === '/' || abs === '/home' || abs === HOME_DIR) {
      throw new Error(`Protected system path cannot be removed: ${abs}`);
    }
    const parentPath = dirname(abs);
    const name = basename(abs);
    const parent = getNode(parentPath);
    const node = parent && parent.children[name];
    if (!node) throw new Error(`No such file or directory: ${abs}`);

    if (node.type === 'dir' && Object.keys(node.children).length > 0 && !options.recursive) {
      throw new Error(`Directory not empty: ${abs}`);
    }

    delete parent.children[name];
    parent.updatedAt = nowISO();
    emitChange('rm', abs);
    return abs;
  }

  function rename(path, newName, cwd) {
    const abs = resolve(path, cwd);
    validateName(newName);
    if (abs === '/' || abs === HOME_DIR) {
      throw new Error('Cannot rename protected path');
    }
    const parentPath = dirname(abs);
    const oldName = basename(abs);
    const parent = getNode(parentPath);
    if (!parent || !parent.children[oldName]) {
      throw new Error(`No such file or directory: ${abs}`);
    }
    if (parent.children[newName]) {
      throw new Error(`Target already exists: ${newName}`);
    }

    const node = parent.children[oldName];
    delete parent.children[oldName];
    node.updatedAt = nowISO();
    parent.children[newName] = node;
    parent.updatedAt = nowISO();
    const newPath = parentPath === '/' ? `/${newName}` : `${parentPath}/${newName}`;
    emitChange('rename', newPath);
    return newPath;
  }

  function getStats() {
    let fileCount = 0;
    let dirCount = 0;
    let totalBytes = 0;

    function walk(node) {
      if (node.type === 'file') {
        fileCount += 1;
        totalBytes += node.content.length;
      } else {
        dirCount += 1;
        Object.values(node.children).forEach(walk);
      }
    }

    walk(rootTree);
    return { fileCount, dirCount, totalBytes };
  }

  function reset() {
    rootTree = createDefaultTree();
    emitChange('reset', '/');
  }

  DevOS.vfs = {
    HOME_DIR,
    resolve,
    dirname,
    basename,
    exists,
    stat,
    readdir,
    readFile,
    writeFile,
    mkdir,
    rm,
    rename,
    getStats,
    reset,
  };
})(window);
