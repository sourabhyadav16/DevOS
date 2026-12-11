(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  function tokenize(input) {
    const tokens = [];
    let current = '';
    let quote = null;

    for (let i = 0; i < input.length; i += 1) {
      const ch = input[i];
      if (quote) {
        if (ch === quote) {
          quote = null;
        } else {
          current += ch;
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (/\s/.test(ch)) {
        if (current) {
          tokens.push(current);
          current = '';
        }
      } else {
        current += ch;
      }
    }
    if (current) tokens.push(current);
    return tokens;
  }

  function formatPromptPath(absPath) {
    if (absPath === DevOS.vfs.HOME_DIR) return '~';
    if (absPath.startsWith(`${DevOS.vfs.HOME_DIR}/`)) {
      return `~/${absPath.slice(DevOS.vfs.HOME_DIR.length + 1)}`;
    }
    return absPath;
  }

  const COMMAND_NAMES = [
    'help',
    'clear',
    'pwd',
    'ls',
    'cd',
    'cat',
    'touch',
    'mkdir',
    'rm',
    'echo',
    'open',
    'whoami',
    'uname',
    'date',
    'history',
    'theme',
    'neofetch',
  ];

  DevOS.apps.register({
    id: 'terminal',
    name: 'Terminal',
    icon: '>_',
    description: 'Command-line shell connected to DevOS VFS',
    category: 'System',
    defaultWidth: 680,
    defaultHeight: 430,
    minWidth: 400,
    minHeight: 260,
    mount(container, ctx) {
      let cwd =
        ctx.params && ctx.params.cwd && DevOS.vfs.exists(ctx.params.cwd)
          ? DevOS.vfs.resolve(ctx.params.cwd)
          : DevOS.vfs.HOME_DIR;

      const history = [];
      let historyIdx = -1;

      const root = document.createElement('div');
      root.className = 'term-app';

      const output = document.createElement('div');
      output.className = 'term-output';

      const inputRow = document.createElement('div');
      inputRow.className = 'term-input-row';

      const promptSpan = document.createElement('span');
      promptSpan.className = 'term-prompt';

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'term-input';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', 'Terminal command input');

      inputRow.append(promptSpan, input);
      root.append(output, inputRow);
      container.appendChild(root);

      function updatePrompt() {
        const shortPath = formatPromptPath(cwd);
        promptSpan.innerHTML = `dev@devos:<span class="term-prompt-path">${shortPath}</span>$`;
        ctx.setTitle(`Terminal — ${shortPath}`);
      }

      function print(text = '', cls = '') {
        const line = document.createElement('div');
        line.className = `term-line${cls ? ` ${cls}` : ''}`;
        line.textContent = text;
        output.appendChild(line);
        root.scrollTop = root.scrollHeight;
      }

      function printCommandEcho(cmdText) {
        const line = document.createElement('div');
        line.className = 'term-line';
        const shortPath = formatPromptPath(cwd);
        line.innerHTML = `<span class="term-prompt">dev@devos:<span class="term-prompt-path">${shortPath}</span>$</span> `;
        line.appendChild(document.createTextNode(cmdText));
        output.appendChild(line);
      }

      function runCommand(raw) {
        const trimmed = raw.trim();
        printCommandEcho(trimmed);
        if (!trimmed) return;

        history.push(trimmed);
        historyIdx = history.length;

        const tokens = tokenize(trimmed);
        const cmd = tokens[0];
        const args = tokens.slice(1);

        try {
          switch (cmd) {
            case 'help':
              print('Available DevOS Shell Commands:', 'accent');
              print('  ls [path]             List directory contents');
              print('  cd [path]             Change working directory');
              print('  pwd                   Print working directory');
              print('  cat <file>            Display file contents');
              print('  touch <file>          Create empty file');
              print('  mkdir <dir>           Create directory');
              print('  rm [-r] <path>        Remove file or directory');
              print('  echo <text> [> file]  Print text or write to file');
              print('  open <app|file>       Launch an app or open a file');
              print('  theme <dark|light>    Switch OS theme');
              print('  neofetch              Show DevOS system info');
              print('  whoami | uname | date | history | clear');
              break;

            case 'clear':
              output.innerHTML = '';
              break;

            case 'pwd':
              print(cwd);
              break;

            case 'whoami':
              print('dev');
              break;

            case 'date':
              print(new Date().toString());
              break;

            case 'uname':
              print(
                args.includes('-a')
                  ? 'DevOS 1.0.0 browser-x86_64 VanillaJS/HTML5/CSS3'
                  : 'DevOS'
              );
              break;

            case 'history':
              history.forEach((entry, idx) => {
                print(`  ${String(idx + 1).padStart(3, ' ')}  ${entry}`, 'muted');
              });
              break;

            case 'ls': {
              const target = args.find((a) => !a.startsWith('-')) || cwd;
              const entries = DevOS.vfs.readdir(target, cwd);
              if (entries.length === 0) {
                print('(empty directory)', 'muted');
              } else {
                entries.forEach((entry) => {
                  const tag = entry.type === 'dir' ? `${entry.name}/` : entry.name;
                  print(`  ${tag}`, entry.type === 'dir' ? 'accent' : '');
                });
              }
              break;
            }

            case 'cd': {
              const target = args[0] || DevOS.vfs.HOME_DIR;
              const resolved = DevOS.vfs.resolve(target, cwd);
              const info = DevOS.vfs.stat(resolved);
              if (!info) throw new Error(`cd: ${target}: No such file or directory`);
              if (info.type !== 'dir') throw new Error(`cd: ${target}: Not a directory`);
              cwd = resolved;
              updatePrompt();
              break;
            }

            case 'cat': {
              if (!args[0]) throw new Error('cat: missing file operand');
              const content = DevOS.vfs.readFile(args[0], cwd);
              content.split('\n').forEach((line) => print(line));
              break;
            }

            case 'touch': {
              if (!args[0]) throw new Error('touch: missing file operand');
              const abs = DevOS.vfs.resolve(args[0], cwd);
              if (!DevOS.vfs.exists(abs)) {
                DevOS.vfs.writeFile(abs, '');
              }
              break;
            }

            case 'mkdir': {
              if (!args[0]) throw new Error('mkdir: missing operand');
              const recursive = args.includes('-p');
              const target = args.find((a) => !a.startsWith('-'));
              if (!target) throw new Error('mkdir: missing directory name');
              DevOS.vfs.mkdir(target, { recursive }, cwd);
              break;
            }

            case 'rm': {
              const recursive = args.includes('-r') || args.includes('-rf');
              const target = args.find((a) => !a.startsWith('-'));
              if (!target) throw new Error('rm: missing operand');
              DevOS.vfs.rm(target, { recursive }, cwd);
              break;
            }

            case 'echo': {
              const redirIdx = args.indexOf('>');
              if (redirIdx !== -1) {
                const text = args.slice(0, redirIdx).join(' ');
                const file = args[redirIdx + 1];
                if (!file) throw new Error('echo: missing target file after >');
                DevOS.vfs.writeFile(file, text, cwd);
              } else {
                print(args.join(' '));
              }
              break;
            }

            case 'open': {
              if (!args[0]) throw new Error('open: specify an app id or file path');
              const app = DevOS.apps.get(args[0]);
              if (app) {
                DevOS.apps.launch(app.id);
                print(`Launched ${app.name}`, 'success');
              } else {
                const abs = DevOS.vfs.resolve(args[0], cwd);
                const info = DevOS.vfs.stat(abs);
                if (!info) throw new Error(`open: "${args[0]}" not found`);
                if (info.type === 'dir') {
                  DevOS.apps.launch('explorer', { path: abs });
                } else {
                  DevOS.apps.launch('editor', { path: abs });
                }
                print(`Opened ${abs}`, 'success');
              }
              break;
            }

            case 'theme': {
              const next = args[0];
              if (next !== 'dark' && next !== 'light') {
                throw new Error('Usage: theme <dark|light>');
              }
              document.documentElement.setAttribute('data-theme', next);
              try {
                global.localStorage.setItem('devos_theme', next);
              } catch (_) {}
              DevOS.events.emit('theme:changed', next);
              print(`Theme switched to ${next}`, 'success');
              break;
            }

            case 'neofetch': {
              const stats = DevOS.vfs.getStats();
              const theme = document.documentElement.getAttribute('data-theme') || 'dark';
              const wp = document.documentElement.getAttribute('data-wallpaper') || 'aurora';
              print('   ____             ___  ____  ', 'accent');
              print('  |  _ \\  _____   _/ _ \\/ ___| ', 'accent');
              print('  | | | |/ _ \\ \\ / / | | \\___ \\ ', 'accent');
              print('  | |_| |  __/\\ V /| |_| |___) |', 'accent');
              print('  |____/ \\___| \\_/  \\___/|____/ ', 'accent');
              print(`  OS:         DevOS 1.0 (Vanilla JS / DOM)`, 'muted');
              print(`  Host:       ${navigator.platform || 'Browser Runtime'}`, 'muted');
              print(`  Theme:      ${theme} (${wp})`, 'muted');
              print(`  Open Win:   ${DevOS.wm.getOpenWindows().length}`, 'muted');
              print(`  VFS Usage:  ${stats.fileCount} files, ${stats.dirCount} dirs (${stats.totalBytes} B)`, 'muted');
              break;
            }

            default:
              print(`${cmd}: command not found. Type "help" for available commands.`, 'error');
          }
        } catch (err) {
          print(err.message, 'error');
        }
        root.scrollTop = root.scrollHeight;
      }

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const val = input.value;
          input.value = '';
          runCommand(val);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (history.length > 0 && historyIdx > 0) {
            historyIdx -= 1;
            input.value = history[historyIdx];
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (historyIdx < history.length - 1) {
            historyIdx += 1;
            input.value = history[historyIdx];
          } else {
            historyIdx = history.length;
            input.value = '';
          }
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const val = input.value;
          const parts = val.split(/\s+/);
          if (parts.length === 1) {
            const match = COMMAND_NAMES.find((c) => c.startsWith(parts[0]));
            if (match) input.value = `${match} `;
          } else {
            const partial = parts[parts.length - 1];
            try {
              const entries = DevOS.vfs.readdir(cwd);
              const match = entries.find((entry) => entry.name.startsWith(partial));
              if (match) {
                parts[parts.length - 1] = match.name;
                input.value = parts.join(' ');
              }
            } catch (_) {}
          }
        }
      });

      root.addEventListener('click', () => {
        if (!global.getSelection().toString()) {
          input.focus();
        }
      });

      updatePrompt();
      print('DevOS Terminal v1.0 — Type "help" to list commands or "neofetch".', 'muted');
      setTimeout(() => input.focus(), 20);
    },
  });
})(window);
