# DevOS — Browser-Based Desktop OS

A browser-based desktop operating system interface built from scratch with **pure Vanilla JavaScript, HTML5, and CSS3** — zero frameworks, zero build steps, and zero external libraries.

## Features

- **Windowed Desktop Environment (`js/core/windowManager.js`)**
  - Open, close, minimize, maximize/restore, and cascade windows
  - Smooth titlebar dragging (with viewport clamping) and 8-direction border/corner resizing
  - Dynamic focus management and `z-index` stacking order normalization
- **Desktop & Taskbar Shell (`js/core/desktop.js`, `js/core/taskbar.js`)**
  - Desktop shortcuts synced with `/home/dev/Desktop` in the Virtual File System
  - Custom right-click context menus, glassmorphic OS modal dialogs, and toast notifications
  - Searchable Start Menu, running-window taskbar pills, live tray clock, and Minimize All toggle
- **Persistent Virtual File System (`js/core/vfs.js`)**
  - Directory tree persisted in `localStorage` (`devos_vfs_v1`)
  - Path resolution (`~`, `.`, `..`), file/folder CRUD, and live reactive sync across apps via `DevOS.events`
- **Built-in Core Suite (`js/apps/`)**
  - **Terminal**: Interactive shell (`help`, `ls`, `cd`, `pwd`, `cat`, `touch`, `mkdir`, `rm`, `echo >`, `open`, `theme`, `neofetch`), command history (`↑`/`↓`), and `Tab` autocomplete
  - **File Explorer**: Sidebar quick-access places, Back/Forward/Up navigation, grid & list views, create/rename/delete
  - **Text Editor**: Open/edit/save files to VFS, `Ctrl+S` shortcut, line/column/word stats, Mono/Sans font toggle
  - **Calculator**: Safe recursive-descent arithmetic parser (no `eval()`), keyboard input, and clickable history
  - **Settings**: Dark/Light theme switcher, 6 CSS gradient wallpapers, live VFS stats, and VFS reset

## Project Structure

```text
DevOS/
├── index.html
├── README.md
├── css/
│   ├── tokens.css
│   ├── desktop.css
│   ├── windows.css
│   └── apps.css
└── js/
    ├── main.js
    ├── core/
    │   ├── eventBus.js
    │   ├── vfs.js
    │   ├── notifications.js
    │   ├── appRegistry.js
    │   ├── windowManager.js
    │   ├── desktop.js
    │   └── taskbar.js
    └── apps/
        ├── terminal.js
        ├── fileExplorer.js
        ├── textEditor.js
        ├── calculator.js
        └── settings.js
```

## Running Locally

Open `index.html` directly in any modern browser, or serve the folder over HTTP:

```bash
python -m http.server 8080
```
