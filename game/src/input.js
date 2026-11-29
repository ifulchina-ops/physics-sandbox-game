// Tumbleworks input — mouse drag-and-throw, click to spawn, keyboard
// shortcuts, and the toolbar wiring. Coordinates are converted from
// CSS pixels to the canvas's internal 1280x720 space.

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // {tool(), spawn(tool,x,y), grab(x,y), drag(x,y), release(), erase(x,y), bomb(x,y), wind(x,y), spring(x1,y1,x2,y2), unlockAudio(), togglePause(), step(), clear(), preset(), setTool(t)}
    this.mouse = { x: 0, y: 0, down: false, inside: false };
    this.grabbed = null;      // particle index currently held, or null
    this.springAnchor = null; // {x,y} while drawing a spring
    this.dragStart = null;
    this.bind();
  }

  toGame(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  bind() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.hooks.unlockAudio();
      const p = this.toGame(e);
      this.mouse.down = true;
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.dragStart = { ...p };
      const tool = this.hooks.tool();
      if (tool === 'erase') { this.hooks.erase(p.x, p.y); return; }
      if (tool === 'bomb') { this.hooks.bomb(p.x, p.y); return; }
      if (tool === 'wind') { this.hooks.wind(p.x, p.y); return; }
      if (tool === 'spring') { this.springAnchor = { ...p }; return; }
      // Spawn tools: try to grab an existing body first (drag-and-throw);
      // a quick click with no movement spawns instead (decided on release).
      this.grabbed = this.hooks.grab(p.x, p.y);
    });

    c.addEventListener('pointermove', (e) => {
      const p = this.toGame(e);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.inside = true;
      if (this.mouse.down && this.grabbed !== null && this.grabbed !== undefined) {
        this.hooks.drag(p.x, p.y);
      }
    });

    c.addEventListener('pointerup', (e) => {
      const p = this.toGame(e);
      this.mouse.down = false;
      if (this.springAnchor) {
        const a = this.springAnchor;
        this.springAnchor = null;
        if (Math.hypot(p.x - a.x, p.y - a.y) > 30) this.hooks.spring(a.x, a.y, p.x, p.y);
        return;
      }
      if (this.grabbed !== null && this.grabbed !== undefined) {
        const moved = this.dragStart ? Math.hypot(p.x - this.dragStart.x, p.y - this.dragStart.y) : 0;
        this.hooks.release(moved);
        this.grabbed = null;
        // Plain click (no drag, nothing grabbed): spawn the active tool.
        if (moved < 6 && !this.hooks.hadGrab()) this.hooks.spawn(this.hooks.tool(), p.x, p.y);
        return;
      }
      const moved = this.dragStart ? Math.hypot(p.x - this.dragStart.x, p.y - this.dragStart.y) : 0;
      if (moved < 6) this.hooks.spawn(this.hooks.tool(), p.x, p.y);
    });

    c.addEventListener('pointerleave', () => { this.mouse.inside = false; });
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      const map = { b: 'ball', x: 'box', p: 'plank', t: 'triangle', s: 'spring', w: 'wind', e: 'bomb' };
      if (map[k]) { this.hooks.setTool(map[k]); return; }
      if (k === ' ') { e.preventDefault(); this.hooks.togglePause(); }
      if (k === 'c') this.hooks.clear();
      if (k === 'l') this.hooks.preset();
      if (k === '.') this.hooks.step();
      if (k === 'delete' || k === 'backspace') this.hooks.setTool('erase');
      if (k >= '1' && k <= '4') this.hooks.loadLevel(parseInt(k, 10));
    });
  }
}

// Toolbar buttons + sliders, bound to the same hooks.
export function bindToolbar(hooks) {
  const buttons = document.querySelectorAll('#toolbar .tool[data-tool]');
  const sync = () => {
    buttons.forEach((b) => b.classList.toggle('active', b.dataset.tool === hooks.tool()));
  };
  buttons.forEach((b) => b.addEventListener('click', () => {
    hooks.setTool(b.dataset.tool);
    hooks.unlockAudio();
    sync();
  }));
  hooks.onToolChange = sync;

  const gravity = document.getElementById('gravity');
  const gravityVal = document.getElementById('gravity-val');
  gravity.addEventListener('input', () => {
    const v = parseInt(gravity.value, 10) / 100;
    hooks.setGravity(v);
    gravityVal.textContent = `${v.toFixed(2).replace(/0$/, '')}×`;
  });
  const bounce = document.getElementById('bounce');
  const bounceVal = document.getElementById('bounce-val');
  bounce.addEventListener('input', () => {
    const v = parseInt(bounce.value, 10) / 100;
    hooks.setBounce(v);
    bounceVal.textContent = v.toFixed(2);
  });
  document.getElementById('btn-pause').addEventListener('click', () => hooks.togglePause());
  document.getElementById('btn-step').addEventListener('click', () => hooks.step());
  document.getElementById('btn-clear').addEventListener('click', () => hooks.clear());
  document.getElementById('btn-preset').addEventListener('click', () => hooks.preset());

  document.getElementById('mode-sandbox').addEventListener('click', () => hooks.setMode('sandbox'));
  document.getElementById('mode-demo').addEventListener('click', () => hooks.setMode('demo'));
  sync();
}
