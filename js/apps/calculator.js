(function (global) {
  'use strict';

  const DevOS = (global.DevOS = global.DevOS || {});

  /**
   * Safe recursive-descent arithmetic parser (avoids eval/Function).
   */
  function evaluateExpression(expr) {
    const tokens = [];
    let i = 0;
    const clean = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');

    while (i < clean.length) {
      const ch = clean[i];
      if (/[0-9.]/.test(ch)) {
        let num = '';
        let dots = 0;
        while (i < clean.length && /[0-9.]/.test(clean[i])) {
          if (clean[i] === '.') dots += 1;
          if (dots > 1) throw new Error('Invalid number');
          num += clean[i];
          i += 1;
        }
        tokens.push({ type: 'num', value: parseFloat(num) });
      } else if ('+-*/%()'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i += 1;
      } else {
        throw new Error(`Unexpected character "${ch}"`);
      }
    }

    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];

    function parseExpr() {
      let left = parseTerm();
      while (peek() && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (peek() && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
        const op = consume().value;
        const right = parseUnary();
        if ((op === '/' || op === '%') && right === 0) {
          throw new Error('Cannot divide by zero');
        }
        if (op === '*') left *= right;
        else if (op === '/') left /= right;
        else left %= right;
      }
      return left;
    }

    function parseUnary() {
      if (peek() && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error('Incomplete expression');
      if (tok.type === 'num') {
        consume();
        return tok.value;
      }
      if (tok.value === '(') {
        consume();
        const val = parseExpr();
        if (!peek() || peek().value !== ')') throw new Error('Missing )');
        consume();
        return val;
      }
      throw new Error('Syntax error');
    }

    if (tokens.length === 0) return 0;
    const result = parseExpr();
    if (pos < tokens.length) throw new Error('Unexpected trailing input');
    if (!Number.isFinite(result)) throw new Error('Result out of range');
    return Number(result.toPrecision(12));
  }

  const KEYS = [
    { label: 'C', action: 'clear', cls: 'clear' },
    { label: '(', value: '(', cls: 'op' },
    { label: ')', value: ')', cls: 'op' },
    { label: '÷', value: '÷', cls: 'op' },
    { label: '7', value: '7' },
    { label: '8', value: '8' },
    { label: '9', value: '9' },
    { label: '×', value: '×', cls: 'op' },
    { label: '4', value: '4' },
    { label: '5', value: '5' },
    { label: '6', value: '6' },
    { label: '-', value: '-', cls: 'op' },
    { label: '1', value: '1' },
    { label: '2', value: '2' },
    { label: '3', value: '3' },
    { label: '+', value: '+', cls: 'op' },
    { label: '⌫', action: 'backspace', cls: 'op' },
    { label: '0', value: '0' },
    { label: '.', value: '.' },
    { label: '=', action: 'eval', cls: 'eq' },
  ];

  DevOS.apps.register({
    id: 'calculator',
    name: 'Calculator',
    icon: '🧮',
    description: 'Arithmetic calculator with expression history',
    category: 'Utilities',
    defaultWidth: 340,
    defaultHeight: 470,
    minWidth: 300,
    minHeight: 400,
    mount(container, ctx) {
      let expr = '';
      let displayVal = '0';
      const history = [];

      const app = document.createElement('div');
      app.className = 'calc-app';
      app.tabIndex = 0;

      const display = document.createElement('div');
      display.className = 'calc-display';

      const exprEl = document.createElement('div');
      exprEl.className = 'calc-expression';

      const resultEl = document.createElement('div');
      resultEl.className = 'calc-result';
      resultEl.textContent = '0';

      display.append(exprEl, resultEl);

      const grid = document.createElement('div');
      grid.className = 'calc-grid';

      const historyEl = document.createElement('div');
      historyEl.className = 'calc-history';

      function render() {
        exprEl.textContent = expr || ' ';
        resultEl.textContent = displayVal;
        historyEl.innerHTML = '';
        history.slice(0, 6).forEach((item) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'calc-history-item';
          btn.textContent = `${item.expr} = ${item.res}`;
          btn.addEventListener('click', () => {
            expr = String(item.res);
            displayVal = String(item.res);
            render();
          });
          historyEl.appendChild(btn);
        });
      }

      function appendChar(ch) {
        expr += ch;
        displayVal = expr;
        render();
      }

      function backspace() {
        expr = expr.slice(0, -1);
        displayVal = expr || '0';
        render();
      }

      function clearAll() {
        expr = '';
        displayVal = '0';
        render();
      }

      function compute() {
        if (!expr.trim()) return;
        try {
          const res = evaluateExpression(expr);
          history.unshift({ expr, res });
          displayVal = String(res);
          expr = String(res);
          render();
        } catch (err) {
          displayVal = err.message;
          render();
        }
      }

      KEYS.forEach((key) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `calc-btn${key.cls ? ` ${key.cls}` : ''}`;
        btn.textContent = key.label;
        btn.addEventListener('click', () => {
          if (key.action === 'clear') clearAll();
          else if (key.action === 'backspace') backspace();
          else if (key.action === 'eval') compute();
          else appendChar(key.value);
          app.focus();
        });
        grid.appendChild(btn);
      });

      app.addEventListener('keydown', (e) => {
        if (DevOS.wm.getActiveWindowId() !== ctx.windowId) return;
        if (/^[0-9.+\-*/()%]$/.test(e.key)) {
          e.preventDefault();
          appendChar(e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key);
        } else if (e.key === 'Enter' || e.key === '=') {
          e.preventDefault();
          compute();
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          backspace();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          clearAll();
        }
      });

      app.append(display, grid, historyEl);
      container.appendChild(app);
      render();
    },
  });
})(window);
