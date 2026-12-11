(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  function applySavedPreferences() {
    try {
      const savedTheme = global.localStorage.getItem('devos_theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        document.documentElement.setAttribute('data-theme', savedTheme);
      }
      const savedWallpaper = global.localStorage.getItem('devos_wallpaper');
      if (savedWallpaper) {
        document.documentElement.setAttribute('data-wallpaper', savedWallpaper);
      }
    } catch (_) {}
  }

  function boot() {
    applySavedPreferences();
    DevOS.desktop.init();
    DevOS.taskbar.init();
    DevOS.notify(
      'DevOS Ready',
      'Double-click a desktop icon or open DevOS Start to launch apps.',
      'info',
      4000
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
