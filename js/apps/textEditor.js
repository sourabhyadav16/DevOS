(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  DevOS.apps.register({
    id: 'editor',
    name: 'Text Editor',
    icon: '📝',
    description: 'Create and edit files saved in DevOS VFS',
    category: 'Productivity',
    defaultWidth: 680,
    defaultHeight: 470,
    minWidth: 380,
    minHeight: 260,
    mount(container, ctx) {
      let currentPath = null;
      let savedContent = '';
      let dirty = false;
      let useSans = false;

      const app = document.createElement('div');
      app.className = 'editor-app';

      const toolbar = document.createElement('div');
      toolbar.className = 'app-toolbar';

      const newBtn = makeBtn('New');
      const openBtn = makeBtn('Open...');
      const saveBtn = makeBtn('Save', true);
      const saveAsBtn = makeBtn('Save As...');
      const fontBtn = makeBtn('Font: Mono');

      const fileLabel = document.createElement('span');
      fileLabel.className = 'editor-file-label';

      toolbar.append(newBtn, openBtn, saveBtn, saveAsBtn, fontBtn, fileLabel);

      const textarea = document.createElement('textarea');
      textarea.className = 'editor-textarea';
      textarea.placeholder = 'Start typing or open a file from DevOS VFS...';
      textarea.spellcheck = false;

      const statusbar = document.createElement('div');
      statusbar.className = 'editor-statusbar';

      app.append(toolbar, textarea, statusbar);
      container.appendChild(app);

      function makeBtn(text, primary = false) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `app-tool-btn${primary ? ' primary' : ''}`;
        b.textContent = text;
        return b;
      }

      function updateMeta() {
        const name = currentPath ? DevOS.vfs.basename(currentPath) : 'Untitled.txt';
        const marker = dirty ? ' •' : '';
        ctx.setTitle(`Text Editor — ${name}${marker}`);
        fileLabel.textContent = currentPath || '(unsaved buffer)';

        const text = textarea.value;
        const beforeCursor = text.slice(0, textarea.selectionStart);
        const lines = beforeCursor.split('\n');
        const ln = lines.length;
        const col = lines[lines.length - 1].length + 1;
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        statusbar.innerHTML = `<span>Ln ${ln}, Col ${col}</span><span>${words} words · ${text.length} chars</span>`;
      }

      function loadFile(path) {
        try {
          const resolved = DevOS.vfs.resolve(path);
          const content = DevOS.vfs.readFile(resolved);
          currentPath = resolved;
          savedContent = content;
          textarea.value = content;
          dirty = false;
          updateMeta();
        } catch (err) {
          DevOS.notify('Open Failed', err.message, 'error');
        }
      }

      async function saveFile(forcePrompt = false) {
        let targetPath = currentPath;
        if (!targetPath || forcePrompt) {
          const defaultPath = targetPath || '/home/dev/Documents/untitled.txt';
          const inputPath = await DevOS.dialog.prompt(
            'Save File to VFS',
            defaultPath,
            'Enter full virtual path (e.g. /home/dev/Documents/note.txt)'
          );
          if (!inputPath || !inputPath.trim()) return false;
          targetPath = DevOS.vfs.resolve(inputPath.trim());
        }

        try {
          DevOS.vfs.writeFile(targetPath, textarea.value);
          currentPath = targetPath;
          savedContent = textarea.value;
          dirty = false;
          updateMeta();
          DevOS.notify('Saved', `Saved ${DevOS.vfs.basename(targetPath)}`, 'success');
          return true;
        } catch (err) {
          DevOS.notify('Save Failed', err.message, 'error');
          return false;
        }
      }

      newBtn.addEventListener('click', () => {
        currentPath = null;
        savedContent = '';
        textarea.value = '';
        dirty = false;
        updateMeta();
      });

      openBtn.addEventListener('click', async () => {
        const path = await DevOS.dialog.prompt(
          'Open File from VFS',
          currentPath || '/home/dev/Documents/notes.txt'
        );
        if (path && path.trim()) {
          loadFile(path.trim());
        }
      });

      saveBtn.addEventListener('click', () => saveFile(false));
      saveAsBtn.addEventListener('click', () => saveFile(true));

      fontBtn.addEventListener('click', () => {
        useSans = !useSans;
        textarea.classList.toggle('sans', useSans);
        fontBtn.textContent = useSans ? 'Font: Sans' : 'Font: Mono';
      });

      textarea.addEventListener('input', () => {
        dirty = textarea.value !== savedContent;
        updateMeta();
      });

      textarea.addEventListener('click', updateMeta);
      textarea.addEventListener('keyup', updateMeta);

      textarea.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          saveFile(false);
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          textarea.value = `${textarea.value.slice(0, start)}  ${textarea.value.slice(end)}`;
          textarea.selectionStart = textarea.selectionEnd = start + 2;
          dirty = textarea.value !== savedContent;
          updateMeta();
        }
      });

      if (ctx.params && ctx.params.path) {
        loadFile(ctx.params.path);
      } else {
        updateMeta();
      }
    },
  });
})(window);
