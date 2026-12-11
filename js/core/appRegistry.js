(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});
  const registry = new Map();

  /**
   * Central registry for modular DevOS applications.
   */
  function register(manifest) {
    if (!manifest || !manifest.id || typeof manifest.mount !== 'function') {
      throw new Error('App manifest must define an id and a mount(container, ctx) function');
    }
    registry.set(manifest.id, {
      defaultWidth: 680,
      defaultHeight: 460,
      minWidth: 320,
      minHeight: 220,
      singleton: false,
      pinnedDesktop: true,
      category: 'Utilities',
      ...manifest,
    });
  }

  function get(id) {
    return registry.get(id) || null;
  }

  function getAll() {
    return Array.from(registry.values());
  }

  function launch(id, params = {}) {
    const manifest = registry.get(id);
    if (!manifest) {
      DevOS.notify('App Not Found', `No application registered with id "${id}".`, 'error');
      return null;
    }
    return DevOS.wm.openApp(manifest, params);
  }

  DevOS.apps = {
    register,
    get,
    getAll,
    launch,
  };
})(window);
