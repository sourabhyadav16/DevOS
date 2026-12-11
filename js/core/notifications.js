(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  /**
   * Displays non-blocking OS toast notifications in the bottom-right stack.
   */
  function notify(title, message = '', type = 'info', duration = 3400) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = {
      info: 'ℹ',
      success: '✓',
      warning: '⚠',
      error: '✕',
    };

    const toast = createEl('div', `toast toast-${type}`);
    toast.setAttribute('role', 'status');

    const icon = createEl('span', 'toast-icon', icons[type] || icons.info);
    const body = createEl('div', 'toast-body');
    const titleEl = createEl('div', 'toast-title', title);
    body.appendChild(titleEl);
    if (message) {
      body.appendChild(createEl('div', 'toast-msg', message));
    }

    const closeBtn = createEl('button', 'toast-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');

    toast.append(icon, body, closeBtn);
    container.appendChild(toast);

    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      toast.classList.add('toast-leaving');
      setTimeout(() => toast.remove(), 200);
    };

    closeBtn.addEventListener('click', dismiss);
    if (duration > 0) {
      setTimeout(dismiss, duration);
    }
  }

  /**
   * Custom glassmorphic OS modal dialogs (replaces native browser prompt/confirm).
   */
  function openModal({ title, message = '', defaultValue = '', mode = 'confirm', confirmLabel = 'OK', danger = false }) {
    return new Promise((resolve) => {
      const overlay = createEl('div', 'os-modal-overlay');
      const dialog = createEl('div', 'os-modal');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');

      const header = createEl('div', 'os-modal-title', title);
      dialog.appendChild(header);

      if (message) {
        dialog.appendChild(createEl('p', 'os-modal-message', message));
      }

      let input = null;
      if (mode === 'prompt') {
        input = createEl('input', 'os-modal-input');
        input.type = 'text';
        input.value = defaultValue;
        dialog.appendChild(input);
      }

      const actions = createEl('div', 'os-modal-actions');
      const cancelBtn = createEl('button', 'os-btn os-btn-secondary', 'Cancel');
      cancelBtn.type = 'button';

      const confirmBtn = createEl(
        'button',
        `os-btn ${danger ? 'os-btn-danger' : 'os-btn-primary'}`,
        confirmLabel
      );
      confirmBtn.type = 'button';

      actions.append(cancelBtn, confirmBtn);
      dialog.appendChild(actions);
      overlay.appendChild(dialog);
      document.body.appendChild(overlay);

      function cleanup(result) {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(result);
      }

      function submit() {
        cleanup(mode === 'prompt' ? input.value : true);
      }

      function cancel() {
        cleanup(mode === 'prompt' ? null : false);
      }

      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          cancel();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      }

      cancelBtn.addEventListener('click', cancel);
      confirmBtn.addEventListener('click', submit);
      overlay.addEventListener('mousedown', (e) => {
        if (e.target === overlay) cancel();
      });
      document.addEventListener('keydown', onKey);

      if (input) {
        input.focus();
        input.select();
      } else {
        confirmBtn.focus();
      }
    });
  }

  DevOS.notify = notify;
  DevOS.dialog = {
    prompt(title, defaultValue = '', message = '') {
      return openModal({ title, message, defaultValue, mode: 'prompt', confirmLabel: 'Confirm' });
    },
    confirm(title, message = '', options = {}) {
      return openModal({
        title,
        message,
        mode: 'confirm',
        confirmLabel: options.confirmLabel || 'Confirm',
        danger: Boolean(options.danger),
      });
    },
  };
})(window);
