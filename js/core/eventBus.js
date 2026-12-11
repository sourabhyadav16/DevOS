(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  /**
   * Lightweight pub/sub event bus for decoupled OS module communication.
   */
  function createEventBus() {
    const listeners = new Map();

    function on(event, handler) {
      if (typeof handler !== 'function') return () => {};
      if (!listeners.has(event)) {
        listeners.set(event, new Set());
      }
      listeners.get(event).add(handler);
      return () => off(event, handler);
    }

    function off(event, handler) {
      const set = listeners.get(event);
      if (!set) return;
      set.delete(handler);
      if (set.size === 0) {
        listeners.delete(event);
      }
    }

    function emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      // Snapshot listeners so handlers can safely unsubscribe during emit.
      Array.from(set).forEach((handler) => {
        try {
          handler(payload);
        } catch (err) {
          console.error(`[DevOS.events] Error in "${event}" listener:`, err);
        }
      });
    }

    return { on, off, emit };
  }

  DevOS.events = createEventBus();
})(window);
