'use strict';

// ===== DATA LAYER =====
const DB = {
  getExercises() {
    return JSON.parse(localStorage.getItem('sn_exercises') || '[]');
  },
  saveExercises(list) {
    localStorage.setItem('sn_exercises', JSON.stringify(list));
  },
  getSessions() {
    return JSON.parse(localStorage.getItem('sn_sessions') || '[]');
  },
  saveSessions(list) {
    localStorage.setItem('sn_sessions', JSON.stringify(list));
  },
  addResult(exerciseId, value) {
    const sessions = this.getSessions();
    const today = new Date().toISOString().slice(0, 10);
    let entry = sessions.find(s => s.exerciseId === exerciseId && s.date === today);
    if (!entry) {
      entry = { exerciseId, date: today, results: [] };
      sessions.push(entry);
    }
    entry.results.push(value);
    this.saveSessions(sessions);
  },
  getResultsForExercise(exerciseId) {
    const sessions = this.getSessions();
    // Group by date → average per session
    const byDate = {};
    sessions.filter(s => s.exerciseId === exerciseId).forEach(s => {
      if (!byDate[s.date]) byDate[s.date] = [];
      byDate[s.date].push(...s.results);
    });
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        date,
        avg: vals.reduce((a, b) => a + b, 0) / vals.length,
        best: Math.max(...vals),
        count: vals.length
      }));
  },
  getTodayResults(exerciseId) {
    const today = new Date().toISOString().slice(0, 10);
    const sessions = this.getSessions();
    const entry = sessions.find(s => s.exerciseId === exerciseId && s.date === today);
    return entry ? entry.results : [];
  }
};

// ===== SNOOKER TABLE DRAWING =====
// 10ft table play area: 178.0 × 356.0 cm. Ball diameter: 52.5mm
// Ball radius as fraction of play-area width: 26.25mm / 1780mm = 0.01474
// Cushion width: ~38mm → 38/1780 = 0.02135 of play-area width
// Corner pocket radius: ~43mm → 0.02416 of play-area width
// Middle pocket radius: ~51mm → 0.02865 of play-area width
// cushion as fraction of total canvas width: cushion_mm / (1780 + 2*38) = 38/1856 ≈ 0.02048
const TABLE = {
  BALL_R_FRAC: 0.01474,   // ball radius / play-area width
  CUSHION_FRAC: 0.02048,  // cushion / canvas width
  POCKET_CORNER_FRAC: 0.02416, // corner pocket radius / pw
  POCKET_MIDDLE_FRAC: 0.02865, // middle pocket radius / pw

  SPOTS: [
    // Accurate WPBSA positions. yf = distance from top cushion / 356cm, xf = from left / 178cm
    { name: 'black',  xf: 0.5,      yf: 0.0910 },  // 32.385cm from top
    { name: 'pink',   xf: 0.5,      yf: 0.2500 },  // 89.0cm from top (midway top→blue)
    { name: 'blue',   xf: 0.5,      yf: 0.5000 },  // 178.0cm (centre)
    { name: 'brown',  xf: 0.5,      yf: 0.7931 },  // 282.34cm (baulk line)
    { name: 'green',  xf: 0.2503,   yf: 0.7931 },  // 44.45cm from left on baulk
    { name: 'yellow', xf: 0.7497,   yf: 0.7931 },  // 133.55cm from left on baulk
  ],

  // Pre-computed grid line fractions for each density level.
  // Generated from key positions: top=0, black=0.0910, pink=0.25, blue=0.5, baulk=0.7931, bottom=1.0
  // X keys: left=0, green=0.2503, centre=0.5, yellow=0.7497, right=1.0
  // Each density subdivides the segments between key lines equally.
  GRID_LINES: {
    // density 1 = spot lines only
    1: {
      y: [0.0910, 0.2500, 0.5000, 0.7931],
      x: [0.2503, 0.5000, 0.7497],
    },
    // density 2 = each segment split in 2
    2: {
      y: [0.0455, 0.0910, 0.1705, 0.2500, 0.3750, 0.5000, 0.6465, 0.7931, 0.8965],
      x: [0.1251, 0.2503, 0.3751, 0.5000, 0.6249, 0.7497, 0.8749],
    },
    // density 4 = each segment split in 4
    4: {
      y: [0.0228, 0.0455, 0.0683, 0.0910, 0.1307, 0.1705, 0.2102, 0.2500,
          0.3125, 0.3750, 0.4375, 0.5000, 0.5733, 0.6465, 0.7198, 0.7931,
          0.8448, 0.8965, 0.9483],
      x: [0.0626, 0.1251, 0.1877, 0.2503, 0.3126, 0.3751, 0.4375, 0.5000,
          0.5625, 0.6249, 0.6874, 0.7497, 0.8123, 0.8749, 0.9374],
    },
    // density 8 = each segment split in 8
    8: {
      y: [0.0114, 0.0227, 0.0341, 0.0455, 0.0569, 0.0682, 0.0796, 0.0910,
          0.1108, 0.1307, 0.1506, 0.1705, 0.1904, 0.2102, 0.2301, 0.2500,
          0.2812, 0.3125, 0.3438, 0.3750, 0.4062, 0.4375, 0.4688, 0.5000,
          0.5366, 0.5733, 0.6099, 0.6465, 0.6832, 0.7198, 0.7565, 0.7931,
          0.8190, 0.8448, 0.8707, 0.8965, 0.9224, 0.9483, 0.9741],
      x: [0.0312, 0.0624, 0.0936, 0.1249, 0.1561, 0.1873, 0.2185, 0.2497,
          0.2810, 0.3123, 0.3436, 0.3749, 0.4061, 0.4374, 0.4687, 0.5000,
          0.5313, 0.5626, 0.5939, 0.6251, 0.6564, 0.6877, 0.7190, 0.7503,
          0.7815, 0.8127, 0.8439, 0.8751, 0.9064, 0.9376, 0.9688],
    },
  },

  drawTable(ctx, w, h, balls, gridDensity, selectedIdx) {
    const cushion = Math.round(w * this.CUSHION_FRAC);
    const pw = w - cushion * 2;
    const ph = h - cushion * 2;
    const ballR = pw * this.BALL_R_FRAC;
    const pocketCornerR = pw * this.POCKET_CORNER_FRAC;
    const pocketMiddleR = pw * this.POCKET_MIDDLE_FRAC;

    // Outer frame (wood)
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(0, 0, w, h);

    // Cushion rails (darker felt)
    ctx.fillStyle = '#1e5c32';
    ctx.fillRect(cushion * 0.4, cushion * 0.4, w - cushion * 0.8, h - cushion * 0.8);

    // Felt
    ctx.fillStyle = '#2a7a46';
    ctx.fillRect(cushion, cushion, pw, ph);

    // Pockets — 4 corners + 2 middle pockets on the long rails (left & right sides)
    // Canvas is portrait: width=short side, height=long side
    // So long rails are left and right, short rails are top and bottom
    const pcx = cushion * 0.55; // corner pocket center offset from canvas edge
    const pocketPositions = [
      // Four corners
      { x: pcx,      y: pcx,          r: pocketCornerR },
      { x: w - pcx,  y: pcx,          r: pocketCornerR },
      { x: pcx,      y: h - pcx,      r: pocketCornerR },
      { x: w - pcx,  y: h - pcx,      r: pocketCornerR },
      // Two middle pockets on the long rails (left and right, at vertical midpoint)
      { x: cushion * 0.5,      y: h * 0.5,  r: pocketMiddleR },
      { x: w - cushion * 0.5,  y: h * 0.5,  r: pocketMiddleR },
    ];
    pocketPositions.forEach(({ x, y, r }) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0a0a';
      ctx.fill();
    });

    // Baulk line
    const baulkY = cushion + ph * 0.7931;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(0.5, w * 0.003);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(cushion, baulkY);
    ctx.lineTo(cushion + pw, baulkY);
    ctx.stroke();

    // D semi-circle — radius 292mm on 1780mm play width
    const dRadius = pw * (292 / 1780);
    ctx.beginPath();
    ctx.arc(cushion + pw * 0.5, baulkY, dRadius, Math.PI, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();

    // Spots
    const spotR = Math.max(1, ballR * 0.22);
    this.SPOTS.forEach(spot => {
      ctx.beginPath();
      ctx.arc(cushion + pw * spot.xf, cushion + ph * spot.yf, spotR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
    });

    // Grid — spot-aligned lines
    if (gridDensity && this.GRID_LINES[gridDensity]) {
      const lines = this.GRID_LINES[gridDensity];
      ctx.save();
      ctx.lineWidth = Math.max(0.5, w * 0.0018);
      ctx.setLineDash([Math.max(2, w * 0.007), Math.max(3, w * 0.011)]);

      lines.y.forEach(yf => {
        // Make spot lines slightly brighter
        const isSpot = [0.0910, 0.2500, 0.5000, 0.7931].some(s => Math.abs(s - yf) < 0.001);
        ctx.strokeStyle = isSpot ? 'rgba(255,255,200,0.30)' : 'rgba(255,255,255,0.14)';
        const gy = cushion + ph * yf;
        ctx.beginPath(); ctx.moveTo(cushion, gy); ctx.lineTo(cushion + pw, gy); ctx.stroke();
      });

      lines.x.forEach(xf => {
        const isSpot = [0.2503, 0.5000, 0.7497].some(s => Math.abs(s - xf) < 0.001);
        ctx.strokeStyle = isSpot ? 'rgba(255,255,200,0.30)' : 'rgba(255,255,255,0.14)';
        const gx = cushion + pw * xf;
        ctx.beginPath(); ctx.moveTo(gx, cushion); ctx.lineTo(gx, cushion + ph); ctx.stroke();
      });

      ctx.restore();
    }

    // Draw balls
    if (balls && balls.length) {
      const minR = w > 300 ? 8 : (w > 150 ? 5 : 3);
      const drawR = Math.max(minR, ballR);
      balls.forEach((ball, i) => {
        const bx = cushion + pw * ball.xf;
        const by = cushion + ph * ball.yf;
        // Selection ring
        if (i === selectedIdx) {
          ctx.beginPath();
          ctx.arc(bx, by, drawR + 4, 0, Math.PI * 2);
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([]);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx, by, drawR + 7, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,220,0,0.8)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        this._drawBall(ctx, bx, by, drawR, ball.color);
      });
    }
  },

  _drawBall(ctx, x, y, r, color) {
    const colorMap = {
      red:    '#e03030',
      yellow: '#f0d020',
      green:  '#2eaa4a',
      brown:  '#7b4a1e',
      blue:   '#1e6eb5',
      pink:   '#e88aaa',
      black:  '#222222',
      white:  '#f8f8f8',
    };
    const c = colorMap[color] || color;
    // Shadow
    ctx.beginPath();
    ctx.arc(x + r * 0.15, y + r * 0.15, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fill();
    // Ball
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
    // Highlight
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    // Border
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = Math.max(0.5, r * 0.1);
    ctx.stroke();
  },

  // Convert canvas coords → fractional play-area coords
  canvasToFrac(cx, cy, canvasW, canvasH) {
    const cushion = Math.round(canvasW * TABLE.CUSHION_FRAC);
    const pw = canvasW - cushion * 2;
    const ph = canvasH - cushion * 2;
    return {
      xf: Math.max(0, Math.min(1, (cx - cushion) / pw)),
      yf: Math.max(0, Math.min(1, (cy - cushion) / ph)),
    };
  }
};

// ===== TABLE EDITOR =====
class TableEditor {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.balls = [];
    this.selectedColor = null;
    this.dragging = null;
    this.selectedIdx = -1;   // for select mode
    this.mode = 'add';       // 'add' | 'select'
    this.gridDensity = 4; // default: high
    this._history = [];      // undo stack — each entry is a snapshot of balls[]
    this._init();
  }

  _saveHistory() {
    this._history.push(JSON.stringify(this.balls));
    if (this._history.length > 50) this._history.shift();
    this._updateUndoBtn();
  }

  _updateUndoBtn() {
    const btn = document.getElementById('btn-undo');
    if (btn) btn.disabled = this._history.length === 0;
  }

  undo() {
    if (!this._history.length) return;
    this.balls = JSON.parse(this._history.pop());
    this.selectedIdx = -1;
    this._updateUndoBtn();
    this._updateSelectedUI();
    this.render();
  }

  setMode(mode) {
    this.mode = mode;
    this.selectedIdx = -1;
    this._updateSelectedUI();
    this.render();
    // update cursor
    this.canvas.style.cursor = mode === 'select' ? 'pointer' : 'crosshair';
    document.getElementById('select-hint').style.display = mode === 'select' ? '' : 'none';
  }

  _updateSelectedUI() {
    const panel = document.getElementById('selected-ball-actions');
    const lbl = document.getElementById('selected-ball-label');
    if (!panel) return;
    if (this.selectedIdx >= 0 && this.selectedIdx < this.balls.length) {
      const colorNames = { red:'אדום', yellow:'צהוב', green:'ירוק', brown:'חום',
        blue:'כחול', pink:'ורוד', black:'שחור', white:'לבן' };
      panel.style.display = 'flex';
      lbl.textContent = 'נבחר: ' + (colorNames[this.balls[this.selectedIdx].color] || '');
    } else {
      panel.style.display = 'none';
    }
  }

  deleteSelected() {
    if (this.selectedIdx < 0) return;
    this._saveHistory();
    this.balls.splice(this.selectedIdx, 1);
    this.selectedIdx = -1;
    this._updateSelectedUI();
    this.render();
  }

  _init() {
    this.canvas.addEventListener('click', e => this._onClick(e));
    this.canvas.addEventListener('contextmenu', e => { e.preventDefault(); this._onRightClick(e); });
    this.canvas.addEventListener('mousedown', e => this._onMouseDown(e));
    this.canvas.addEventListener('mousemove', e => this._onMouseMove(e));
    this.canvas.addEventListener('mouseup', () => this._onMouseUp());
    this.canvas.addEventListener('touchstart', e => this._onTouchStart(e), { passive: false });
    this.canvas.addEventListener('touchmove', e => this._onTouchMove(e), { passive: false });
    this.canvas.addEventListener('touchend', e => this._onTouchEnd(e), { passive: false });
    this._updateUndoBtn();
    this.render();
  }

  _getPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const sx = (e.clientX - rect.left) * scaleX;
    const sy = (e.clientY - rect.top) * scaleY;
    return screenToTable(sx, sy);
  }

  _ballAtPos(x, y) {
    const cushion = Math.round(this.canvas.width * TABLE.CUSHION_FRAC);
    const pw = this.canvas.width - cushion * 2;
    const ph = this.canvas.height - cushion * 2;
    const ballR = Math.max(8, pw * TABLE.BALL_R_FRAC);
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const bx = cushion + pw * this.balls[i].xf;
      const by = cushion + ph * this.balls[i].yf;
      if (Math.hypot(x - bx, y - by) < ballR * 1.6) return i;
    }
    return -1;
  }

  _onClick(e) {
    if (this._didDrag) return; // suppress click after drag
    if (this.mode === 'add') {
      if (!this.selectedColor) return;
      const pos = this._getPos(e);
      const idx = this._ballAtPos(pos.x, pos.y);
      if (idx === -1) {
        this._saveHistory();
        const raw = TABLE.canvasToFrac(pos.x, pos.y, this.canvas.width, this.canvas.height);
        const frac = this._snap(raw.xf, raw.yf);
        this.balls.push({ color: this.selectedColor, xf: frac.xf, yf: frac.yf });
        this.render();
      }
    } else {
      // select mode: click on empty area → deselect
      const pos = this._getPos(e);
      const idx = this._ballAtPos(pos.x, pos.y);
      if (idx === -1) {
        this.selectedIdx = -1;
        this._updateSelectedUI();
        this.render();
      }
    }
  }

  _onRightClick(e) {
    const pos = this._getPos(e);
    const idx = this._ballAtPos(pos.x, pos.y);
    if (idx !== -1) {
      this._saveHistory();
      this.balls.splice(idx, 1);
      if (this.selectedIdx === idx) this.selectedIdx = -1;
      else if (this.selectedIdx > idx) this.selectedIdx--;
      this._updateSelectedUI();
      this.render();
    }
  }

  _onMouseDown(e) {
    this._didDrag = false;
    this._dragMoved = false;
    const pos = this._getPos(e);
    const idx = this._ballAtPos(pos.x, pos.y);
    if (idx !== -1) {
      if (this.mode === 'select') {
        this.selectedIdx = idx;
        this._updateSelectedUI();
        this.render();
      }
      this.dragging = idx;
      this._dragStartBalls = JSON.stringify(this.balls); // save for undo on drag
    }
  }

  _onMouseMove(e) {
    if (this.dragging === null) return;
    this._dragMoved = true;
    this._didDrag = true;
    const pos = this._getPos(e);
    const raw = TABLE.canvasToFrac(pos.x, pos.y, this.canvas.width, this.canvas.height);
    const frac = this._snap(raw.xf, raw.yf);
    this.balls[this.dragging].xf = frac.xf;
    this.balls[this.dragging].yf = frac.yf;
    this.render();
  }

  _onMouseUp() {
    if (this.dragging !== null && this._dragMoved) {
      // push pre-drag state to history
      this._history.push(this._dragStartBalls);
      if (this._history.length > 50) this._history.shift();
      this._updateUndoBtn();
    }
    this.dragging = null;
  }

  _onTouchStart(e) {
    e.preventDefault();
    this._didDrag = false;
    this._dragMoved = false;
    // Two-finger pinch/pan handled by gesture system — don't add/select balls
    if (e.touches.length > 1) { this.dragging = null; return; }
    const t = e.touches[0];
    const pos = this._getPos(t);
    const idx = this._ballAtPos(pos.x, pos.y);
    if (idx !== -1) {
      this.dragging = idx;
      this._dragStartBalls = JSON.stringify(this.balls);
      if (this.mode === 'select') {
        this.selectedIdx = idx;
        this._updateSelectedUI();
        this.render();
      }
    } else if (this.mode === 'add' && this.selectedColor) {
      this._saveHistory();
      const raw = TABLE.canvasToFrac(pos.x, pos.y, this.canvas.width, this.canvas.height);
      const frac = this._snap(raw.xf, raw.yf);
      this.balls.push({ color: this.selectedColor, xf: frac.xf, yf: frac.yf });
      this.render();
    } else if (this.mode === 'select' && idx === -1) {
      this.selectedIdx = -1;
      this._updateSelectedUI();
      this.render();
    }
  }

  _onTouchMove(e) {
    e.preventDefault();
    if (this.dragging === null) return;
    this._dragMoved = true;
    this._didDrag = true;
    const t = e.touches[0];
    const pos = this._getPos(t);
    const raw = TABLE.canvasToFrac(pos.x, pos.y, this.canvas.width, this.canvas.height);
    const frac = this._snap(raw.xf, raw.yf);
    this.balls[this.dragging].xf = frac.xf;
    this.balls[this.dragging].yf = frac.yf;
    this.render();
  }

  _onTouchEnd(e) {
    e.preventDefault();
    if (this.dragging !== null && this._dragMoved) {
      this._history.push(this._dragStartBalls);
      if (this._history.length > 50) this._history.shift();
      this._updateUndoBtn();
    }
    this.dragging = null;
  }

  _snap(xf, yf) {
    const lines = TABLE.GRID_LINES[this.gridDensity];
    if (!lines) return { xf, yf };
    const allX = [0, ...lines.x, 1];
    const allY = [0, ...lines.y, 1];
    const nearest = (val, arr) => arr.reduce((best, v) =>
      Math.abs(v - val) < Math.abs(best - val) ? v : best, arr[0]);
    return { xf: nearest(xf, allX), yf: nearest(yf, allY) };
  }

  render() {
    const { width: w, height: h } = this.canvas;
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.save();
    this.ctx.translate(vp.ox, vp.oy);
    this.ctx.scale(vp.scale, vp.scale);
    TABLE.drawTable(this.ctx, w, h, this.balls, this.gridDensity, this.selectedIdx);
    this.ctx.restore();
  }

  setGrid(density) { this.gridDensity = density; this.render(); }

  setBalls(balls) {
    this.balls = balls ? JSON.parse(JSON.stringify(balls)) : [];
    this._history = [];
    this.selectedIdx = -1;
    this._updateUndoBtn();
    this._updateSelectedUI();
    this.render();
  }

  getBalls() { return JSON.parse(JSON.stringify(this.balls)); }

  clear() {
    this._saveHistory();
    this.balls = [];
    this.selectedIdx = -1;
    this._updateSelectedUI();
    this.render();
  }

  setColor(color) { this.selectedColor = color; }
}

// ===== MINI TABLE RENDERER (for cards) =====
function renderMiniTable(canvas, balls, w, h) {
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  TABLE.drawTable(ctx, w, h, balls);
}

// ===== APP STATE =====
let editor = null;
let editingExerciseId = null;
let pendingDeleteId = null;
let pendingResultExerciseId = null;
let statsChart = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initEditor();
  initZoom();
  initBallPalette();
  initModals();
  initExerciseForm();
  initResultForm();
  initDeleteConfirm();
  initStatsSelect();
  initSettings();
  renderExercises();
  renderSession();
  updateSessionDate();
});

// ===== NAV =====
function initNav() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      navigateTo(tab.dataset.view);
    });
  });
}

// ===== ZOOM & PAN (canvas viewport) =====
// We implement pan+zoom directly on the canvas by maintaining a viewport transform.
// All coordinates passed to drawTable are in "table space" (0→canvasW, 0→canvasH).
// The viewport maps table space → screen space via scale + offset.

let vp = { scale: 1.0, ox: 0, oy: 0 }; // ox/oy = offset of table-space origin in screen pixels
const ZOOM_STEPS = [0.4, 0.5, 0.6, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0];

// Convert screen pixel (sx,sy inside canvas element) → table pixel (tx,ty)
function screenToTable(sx, sy) {
  return { x: (sx - vp.ox) / vp.scale, y: (sy - vp.oy) / vp.scale };
}

// Set zoom around a screen-space focal point (fx,fy)
function setZoom(newScale, fxScreen, fyScreen) {
  const canvas = document.getElementById('table-canvas');
  newScale = Math.max(ZOOM_STEPS[0], Math.min(ZOOM_STEPS[ZOOM_STEPS.length - 1], newScale));
  // Keep the focal point fixed in screen space
  if (fxScreen === undefined) { fxScreen = canvas.width / 2; fyScreen = canvas.height / 2; }
  const tx = (fxScreen - vp.ox) / vp.scale;
  const ty = (fyScreen - vp.oy) / vp.scale;
  vp.scale = newScale;
  vp.ox = fxScreen - tx * newScale;
  vp.oy = fyScreen - ty * newScale;
  clampPan();
  document.getElementById('zoom-label').textContent = Math.round(newScale * 100) + '%';
  document.getElementById('btn-zoom-in').disabled = newScale >= ZOOM_STEPS[ZOOM_STEPS.length - 1];
  document.getElementById('btn-zoom-out').disabled = newScale <= ZOOM_STEPS[0];
  if (editor) editor.render();
}

function clampPan() {
  const canvas = document.getElementById('table-canvas');
  // Allow a bit of over-pan (half canvas) so you can always reach corners
  const tw = canvas.width * vp.scale;
  const th = canvas.height * vp.scale;
  const cw = canvas.width;
  const ch = canvas.height;
  const margin = 60;
  vp.ox = Math.min(margin, Math.max(cw - tw - margin, vp.ox));
  vp.oy = Math.min(margin, Math.max(ch - th - margin, vp.oy));
}

function resetViewport() {
  const canvas = document.getElementById('table-canvas');
  vp.scale = 1.0;
  vp.ox = (canvas.width - canvas.width * vp.scale) / 2;
  vp.oy = 0;
  clampPan();
  document.getElementById('zoom-label').textContent = '100%';
  document.getElementById('btn-zoom-in').disabled = false;
  document.getElementById('btn-zoom-out').disabled = false;
  if (editor) editor.render();
}

// Center viewport on a table-fraction position (xf, yf)
function centerOnFrac(xf, yf) {
  const canvas = document.getElementById('table-canvas');
  const cushion = Math.round(canvas.width * TABLE.CUSHION_FRAC);
  const pw = canvas.width - cushion * 2;
  const ph = canvas.height - cushion * 2;
  const tx = cushion + pw * xf;
  const ty = cushion + ph * yf;
  // Center tx,ty in the canvas screen space
  vp.ox = canvas.width / 2 - tx * vp.scale;
  vp.oy = canvas.height / 2 - ty * vp.scale;
  clampPan();
  if (editor) editor.render();
}

function initZoom() {
  resetViewport();

  document.getElementById('btn-zoom-in').addEventListener('click', () => {
    const idx = ZOOM_STEPS.findIndex(z => z > vp.scale + 0.001);
    if (idx === -1) return;
    const newScale = ZOOM_STEPS[idx];
    // Focus on selected ball or last ball
    const focal = _getZoomFocal();
    const canvas = document.getElementById('table-canvas');
    const cushion = Math.round(canvas.width * TABLE.CUSHION_FRAC);
    const pw = canvas.width - cushion * 2;
    const ph = canvas.height - cushion * 2;
    // Convert ball table coords → screen coords before zoom
    const sx = vp.ox + (cushion + pw * focal.xf) * vp.scale;
    const sy = vp.oy + (cushion + ph * focal.yf) * vp.scale;
    setZoom(newScale, sx, sy);
  });

  document.getElementById('btn-zoom-out').addEventListener('click', () => {
    const rev = [...ZOOM_STEPS].reverse();
    const idx = rev.findIndex(z => z < vp.scale - 0.001);
    if (idx === -1) return;
    const newScale = rev[idx];
    const focal = _getZoomFocal();
    const canvas = document.getElementById('table-canvas');
    const cushion = Math.round(canvas.width * TABLE.CUSHION_FRAC);
    const pw = canvas.width - cushion * 2;
    const ph = canvas.height - cushion * 2;
    const sx = vp.ox + (cushion + pw * focal.xf) * vp.scale;
    const sy = vp.oy + (cushion + ph * focal.yf) * vp.scale;
    setZoom(newScale, sx, sy);
  });

  document.getElementById('btn-zoom-reset').addEventListener('click', () => resetViewport());

  // Pinch + pan on canvas
  _initCanvasGestures();
}

function _getZoomFocal() {
  if (!editor) return { xf: 0.5, yf: 0.5 };
  const balls = editor.balls;
  if (!balls.length) return { xf: 0.5, yf: 0.5 };
  // Use selected ball if any, else last ball added
  const idx = editor.selectedIdx >= 0 ? editor.selectedIdx : balls.length - 1;
  return { xf: balls[idx].xf, yf: balls[idx].yf };
}

function _initCanvasGestures() {
  const canvas = document.getElementById('table-canvas');

  // ── Mouse pan (middle button or when in select mode with no ball hit) ──
  let mousePanning = false;
  let mousePanStart = null;
  let vpAtPanStart = null;

  canvas.addEventListener('mousedown', e => {
    if (e.button === 1 || e.button === 2) { // middle or right for pan
      e.preventDefault();
      mousePanning = true;
      mousePanStart = { x: e.clientX, y: e.clientY };
      vpAtPanStart = { ...vp };
    }
  });
  canvas.addEventListener('mousemove', e => {
    if (!mousePanning) return;
    const dx = e.clientX - mousePanStart.x;
    const dy = e.clientY - mousePanStart.y;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    vp.ox = vpAtPanStart.ox + dx * scaleX;
    vp.oy = vpAtPanStart.oy + dy * scaleY;
    clampPan();
    editor && editor.render();
  });
  canvas.addEventListener('mouseup', e => { if (e.button === 1 || e.button === 2) mousePanning = false; });
  canvas.addEventListener('mouseleave', () => { mousePanning = false; });

  // Scroll wheel zoom
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const sx = (e.clientX - rect.left) * scaleX;
    const sy = (e.clientY - rect.top) * scaleY;
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom(vp.scale * factor, sx, sy);
  }, { passive: false });

  // ── Touch: pinch-to-zoom + one-finger pan ──
  let touches = {};
  let pinchStartDist = null;
  let pinchStartScale = null;
  let pinchMidScreen = null;
  let panStartTouch = null;
  let vpAtTouchStart = null;
  let panConfirmed = false;

  canvas.addEventListener('touchstart', e => {
    Array.from(e.touches).forEach(t => { touches[t.identifier] = { x: t.clientX, y: t.clientY }; });
    const ids = Object.keys(touches);
    if (ids.length === 2) {
      // start pinch
      panStartTouch = null; // cancel any pending pan
      const a = touches[ids[0]], b = touches[ids[1]];
      pinchStartDist = Math.hypot(b.x - a.x, b.y - a.y);
      pinchStartScale = vp.scale;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      pinchMidScreen = { x: (midX - rect.left) * scaleX, y: (midY - rect.top) * scaleY };
      vpAtTouchStart = { ...vp };
    } else if (ids.length === 1) {
      // Delay pan init — will be confirmed in touchmove only if no ball was grabbed
      panStartTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      vpAtTouchStart = { ...vp };
      panConfirmed = false;
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && pinchStartDist !== null) {
      e.preventDefault();
      const a = e.touches[0], b = e.touches[1];
      const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
      const newScale = Math.max(ZOOM_STEPS[0], Math.min(ZOOM_STEPS[ZOOM_STEPS.length-1], pinchStartScale * dist / pinchStartDist));
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const midX = ((a.clientX + b.clientX) / 2 - rect.left) * scaleX;
      const midY = ((a.clientY + b.clientY) / 2 - rect.top) * scaleY;
      const tx = (pinchMidScreen.x - vpAtTouchStart.ox) / vpAtTouchStart.scale;
      const ty = (pinchMidScreen.y - vpAtTouchStart.oy) / vpAtTouchStart.scale;
      vp.scale = newScale;
      vp.ox = pinchMidScreen.x - tx * newScale + (midX - pinchMidScreen.x);
      vp.oy = pinchMidScreen.y - ty * newScale + (midY - pinchMidScreen.y);
      clampPan();
      document.getElementById('zoom-label').textContent = Math.round(newScale * 100) + '%';
      editor && editor.render();
    } else if (e.touches.length === 1 && panStartTouch) {
      // If editor is dragging a ball — cancel pan completely
      if (editor && editor.dragging !== null) {
        panStartTouch = null;
        return;
      }
      // Pan only after a small movement threshold (avoids accidental pan on tap)
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const dx = (e.touches[0].clientX - panStartTouch.x) * scaleX;
      const dy = (e.touches[0].clientY - panStartTouch.y) * scaleY;
      const dist = Math.hypot(dx, dy);
      if (!panConfirmed && dist < 8) return; // wait for clear pan intention
      panConfirmed = true;
      e.preventDefault();
      vp.ox = vpAtTouchStart.ox + dx;
      vp.oy = vpAtTouchStart.oy + dy;
      clampPan();
      editor && editor.render();
    }
  }, { passive: false });

  canvas.addEventListener('touchend', e => {
    touches = {};
    pinchStartDist = null;
    panConfirmed = false;
    if (e.touches.length < 2) pinchStartDist = null;
    if (e.touches.length === 0) panStartTouch = null;
  }, { passive: true });
}

// ===== EDITOR =====
function initEditor() {
  editor = new TableEditor('table-canvas');
  _resizeCanvas();
  window.addEventListener('resize', _resizeCanvas);
}

function _resizeCanvas() {
  const wrap = document.getElementById('canvas-scroll-wrap');
  const canvas = document.getElementById('table-canvas');
  if (!wrap || !canvas) return;
  const rect = wrap.getBoundingClientRect();
  const w = Math.floor(rect.width);
  const h = Math.floor(rect.height);
  if (w < 10 || h < 10) return;
  // Keep 1:2 ratio (snooker table), fit inside wrap
  const tableRatio = 0.5; // width/height
  let cw, ch;
  if (w / h < tableRatio) { cw = w; ch = Math.round(w / tableRatio); }
  else { ch = h; cw = Math.round(h * tableRatio); }
  canvas.width = cw;
  canvas.height = ch;
  if (editor) editor.render();
}

function initBallPalette() {
  document.querySelectorAll('.ball-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ball-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      editor.setColor(btn.dataset.color);
    });
  });
  document.getElementById('btn-clear-balls').addEventListener('click', () => { editor.clear(); });

  // Tool mode buttons
  document.getElementById('btn-tool-add').addEventListener('click', () => {
    editor.setMode('add');
    document.getElementById('btn-tool-add').classList.add('active');
    document.getElementById('btn-tool-select').classList.remove('active');
  });
  document.getElementById('btn-tool-select').addEventListener('click', () => {
    editor.setMode('select');
    document.getElementById('btn-tool-select').classList.add('active');
    document.getElementById('btn-tool-add').classList.remove('active');
  });

  // Undo
  document.getElementById('btn-undo').addEventListener('click', () => { editor.undo(); });

  // Delete selected
  document.getElementById('btn-delete-selected').addEventListener('click', () => { editor.deleteSelected(); });
  document.getElementById('btn-deselect').addEventListener('click', () => {
    editor.selectedIdx = -1;
    editor._updateSelectedUI();
    editor.render();
  });

  // Grid density buttons
  document.querySelectorAll('.grid-density-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.grid-density-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      editor.setGrid(parseInt(btn.dataset.cells, 10));
    });
  });
  const defaultBtn = document.querySelector('.grid-density-btn[data-cells="4"]');
  if (defaultBtn) {
    document.querySelectorAll('.grid-density-btn').forEach(b => b.classList.remove('active'));
    defaultBtn.classList.add('active');
  }
}

// ===== MODALS =====
function openModal(id) {
  const el = document.getElementById(id);
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
}
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

function initModals() {
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });
}

// ===== EXERCISE FORM =====
function initExerciseForm() {
  document.getElementById('btn-new-exercise').addEventListener('click', () => {
    openNewExerciseModal();
  });

  document.getElementById('btn-save-exercise').addEventListener('click', () => {
    saveExercise();
  });
}

function openNewExerciseModal(exercise) {
  editingExerciseId = exercise ? exercise.id : null;
  document.getElementById('modal-exercise-title').textContent = exercise ? 'ערוך תרגיל' : 'תרגיל חדש';
  document.getElementById('exercise-name').value = exercise ? exercise.name : '';
  const mtype = exercise ? exercise.measureType : 'points';
  document.querySelector(`input[name="measure-type"][value="${mtype}"]`).checked = true;
  editor.setBalls(exercise ? exercise.balls : []);
  document.querySelectorAll('.ball-btn').forEach(b => b.classList.remove('selected'));
  editor.setColor(null);
  openModal('modal-exercise');
}

function saveExercise() {
  const name = document.getElementById('exercise-name').value.trim();
  if (!name) { alert('נא להכניס שם לתרגיל'); return; }
  const measureType = document.querySelector('input[name="measure-type"]:checked').value;
  const balls = editor.getBalls();
  const exercises = DB.getExercises();

  if (editingExerciseId) {
    const ex = exercises.find(e => e.id === editingExerciseId);
    if (ex) { ex.name = name; ex.measureType = measureType; ex.balls = balls; }
  } else {
    exercises.push({ id: Date.now().toString(), name, measureType, balls });
  }
  DB.saveExercises(exercises);
  closeModal('modal-exercise');
  renderExercises();
  renderSession();
  updateStatsSelect();
}

// ===== DRAG-TO-REORDER =====

// ── Placeholder (green line) ──
let _placeholder = null;
let _insertBeforeId = null;

function _ensurePlaceholder() {
  if (_placeholder) return;
  _placeholder = document.createElement('div');
  _placeholder.className = 'drag-placeholder';
  _placeholder.style.cssText = [
    'height:4px',
    'background:var(--felt)',
    'border-radius:2px',
    'margin:2px 8px',
    'box-shadow:0 0 8px rgba(26,107,58,0.8)',
    'pointer-events:none',
  ].join(';');
}

function updatePlaceholder(clientY, dragEl) {
  _ensurePlaceholder();
  const list = dragEl.parentElement;
  if (!list) return;

  // All rows except the dragging element itself and any existing placeholder
  const rows = Array.from(list.children).filter(c => c !== _placeholder && c !== dragEl);

  let insertBefore = null;
  for (const row of rows) {
    const rect = row.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      insertBefore = row;
      break;
    }
  }

  if (insertBefore) {
    if (_placeholder.nextSibling !== insertBefore) {
      list.insertBefore(_placeholder, insertBefore);
    }
    _insertBeforeId = insertBefore.dataset.exerciseId || null;
  } else {
    if (list.lastChild !== _placeholder) {
      list.appendChild(_placeholder);
    }
    _insertBeforeId = null;
  }
}

function removePlaceholder() {
  if (_placeholder && _placeholder.parentElement) {
    _placeholder.parentElement.removeChild(_placeholder);
  }
  _placeholder = null;
  _insertBeforeId = null;
}

function commitDrop(fromId) {
  const insertBeforeId = _insertBeforeId;
  removePlaceholder();

  const exercises = DB.getExercises();
  const fromIdx = exercises.findIndex(e => e.id === fromId);
  if (fromIdx === -1) return;

  const [moved] = exercises.splice(fromIdx, 1);

  if (insertBeforeId) {
    const newToIdx = exercises.findIndex(e => e.id === insertBeforeId);
    exercises.splice(newToIdx !== -1 ? newToIdx : exercises.length, 0, moved);
  } else {
    exercises.push(moved);
  }

  DB.saveExercises(exercises);
  renderExercises();
  renderSession();
}

// ── Per-element drag init ──
function initDrag(el, exerciseId) {

  // ── Mouse drag ──
  let mouseIsDragging = false;
  let mouseDragStarted = false;

  el.addEventListener('mousedown', e => {
    // Only drag handle or the row itself, not buttons/inputs
    if (e.target.closest('.row-action-btn, .session-add-btn, .expand-btn, button, input, label')) return;
    if (e.button !== 0) return;
    mouseDragStarted = false;
    mouseIsDragging = false;

    const startX = e.clientX, startY = e.clientY;

    function onMouseMove(e) {
      if (!mouseDragStarted) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
        mouseDragStarted = true;
        mouseIsDragging = true;
        el.classList.add('dragging');
      }
      if (mouseIsDragging) {
        updatePlaceholder(e.clientY, el);
      }
    }

    function onMouseUp() {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      if (mouseIsDragging) {
        el.classList.remove('dragging');
        commitDrop(exerciseId);
      } else {
        removePlaceholder();
      }
      mouseIsDragging = false;
      mouseDragStarted = false;
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  });

  // ── Touch drag (long-press to start) ──
  el.addEventListener('touchstart', e => {
    if (e.target.closest('.row-action-btn, .session-add-btn, .expand-btn, button, input, label')) return;
    if (e.touches.length > 1) return;

    const t = e.touches[0];
    let activeTouchId = t.identifier;
    let isDragging = false;
    let currentClientY = t.clientY;
    const sx = t.clientX, sy = t.clientY;
    let longPressTimer = null;
    let rafId = null;

    function dragRaf() {
      if (!isDragging) return;
      updatePlaceholder(currentClientY, el);
      rafId = requestAnimationFrame(dragRaf);
    }

    longPressTimer = setTimeout(() => {
      isDragging = true;
      el.classList.add('dragging');
      navigator.vibrate && navigator.vibrate(40);
      updatePlaceholder(currentClientY, el);
      rafId = requestAnimationFrame(dragRaf);
    }, 400);

    function tmove(e) {
      const touch = Array.from(e.touches).find(x => x.identifier === activeTouchId);
      if (!touch) return;
      currentClientY = touch.clientY;
      if (!isDragging) {
        if (Math.hypot(touch.clientX - sx, touch.clientY - sy) > 8) {
          clearTimeout(longPressTimer);
          longPressTimer = null;
        }
      } else if (e.cancelable) {
        e.preventDefault();
      }
    }

    function tend() {
      clearTimeout(longPressTimer);
      longPressTimer = null;
      cancelAnimationFrame(rafId);
      rafId = null;
      el.classList.remove('dragging');
      document.removeEventListener('touchmove', tmove, { capture: true });
      document.removeEventListener('touchend', tend);
      document.removeEventListener('touchcancel', tend);
      if (isDragging && _placeholder && _placeholder.parentElement) {
        commitDrop(exerciseId);
      } else {
        removePlaceholder();
      }
      isDragging = false;
    }

    document.addEventListener('touchmove', tmove, { passive: false, capture: true });
    document.addEventListener('touchend', tend, { once: true });
    document.addEventListener('touchcancel', tend, { once: true });
  }, { passive: true });
}

// ===== EXERCISES VIEW =====
function renderExercises() {
  const exercises = DB.getExercises();
  const list = document.getElementById('exercises-list');
  const empty = document.getElementById('exercises-empty');
  list.innerHTML = '';

  if (!exercises.length) {
    list.style.display = 'none';
    empty.style.display = '';
    return;
  }
  list.style.display = '';
  empty.style.display = 'none';

  exercises.forEach(ex => {
    const row = document.createElement('div');
    row.className = 'exercise-row';
    row.dataset.exerciseId = ex.id;

    // ── Header (always visible) ──
    const header = document.createElement('div');
    header.className = 'exercise-row-header';
    header.innerHTML = `
      <div class="exercise-row-header-top">
        <span class="drag-handle">⠿</span>
        <span class="exercise-row-name">${ex.name}</span>
        <button class="expand-btn" data-id="${ex.id}" title="הצג ציור">▼</button>
      </div>
      <div class="exercise-row-bottom">
        <div class="exercise-row-actions">
          <button class="row-action-btn" data-action="view" data-id="${ex.id}">צפה</button>
          <button class="row-action-btn" data-action="edit" data-id="${ex.id}">ערוך</button>
          <button class="row-action-btn delete" data-action="delete" data-id="${ex.id}">מחק</button>
        </div>
        <span class="exercise-row-type">${ex.measureType === 'points' ? 'נקודות' : 'כדורים'}</span>
      </div>
    `;

    // ── Expandable diagram ──
    const diagramDiv = document.createElement('div');
    diagramDiv.className = 'exercise-row-diagram';
    const miniCanvas = document.createElement('canvas');
    diagramDiv.appendChild(miniCanvas);

    row.appendChild(header);
    row.appendChild(diagramDiv);
    list.appendChild(row);

    // Expand/collapse
    const expandBtn = header.querySelector('.expand-btn');
    const typeBadge = header.querySelector('.exercise-row-type');
    expandBtn.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = diagramDiv.classList.toggle('open');
      expandBtn.classList.toggle('open', isOpen);
      typeBadge.style.display = isOpen ? 'inline-block' : 'none';
      if (isOpen) renderMiniTable(miniCanvas, ex.balls, 72, 144);
    });

    // Action buttons
    header.querySelectorAll('.row-action-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        if (btn.dataset.action === 'view')   viewExercise(btn.dataset.id);
        if (btn.dataset.action === 'edit')   editExercise(btn.dataset.id);
        if (btn.dataset.action === 'delete') confirmDelete(btn.dataset.id);
      });
    });

    // Drag
    initDrag(row, ex.id);
  });
}

function viewExercise(id) {
  const ex = DB.getExercises().find(e => e.id === id);
  if (!ex) return;
  document.getElementById('view-exercise-name').textContent = ex.name;
  const canvas = document.getElementById('view-exercise-canvas');
  renderMiniTable(canvas, ex.balls, 220, 440);
  openModal('modal-view-exercise');
}

function editExercise(id) {
  const ex = DB.getExercises().find(e => e.id === id);
  if (ex) openNewExerciseModal(ex);
}

function confirmDelete(id) {
  const ex = DB.getExercises().find(e => e.id === id);
  if (!ex) return;
  pendingDeleteId = id;
  document.getElementById('confirm-msg').textContent = `האם למחוק את "${ex.name}"? כל הנתונים יאבדו.`;
  openModal('modal-confirm');
}

function initDeleteConfirm() {
  document.getElementById('btn-confirm-delete').addEventListener('click', () => {
    if (!pendingDeleteId) return;
    let exercises = DB.getExercises().filter(e => e.id !== pendingDeleteId);
    DB.saveExercises(exercises);
    let sessions = DB.getSessions().filter(s => s.exerciseId !== pendingDeleteId);
    DB.saveSessions(sessions);
    pendingDeleteId = null;
    closeModal('modal-confirm');
    renderExercises();
    renderSession();
    updateStatsSelect();
  });
}

// ===== SESSION VIEW =====
function updateSessionDate() {
  const d = new Date();
  const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById('session-date').textContent = d.toLocaleDateString('he-IL', opts);
}

function renderSession() {
  const exercises = DB.getExercises();
  const list = document.getElementById('session-exercises');
  const empty = document.getElementById('session-empty');
  list.innerHTML = '';

  if (!exercises.length) {
    list.style.display = 'none';
    empty.style.display = '';
    return;
  }
  list.style.display = '';
  empty.style.display = 'none';

  exercises.forEach(ex => {
    const results = DB.getTodayResults(ex.id);
    const allData = DB.getResultsForExercise(ex.id);
    const best = allData.length ? Math.max(...allData.map(d => d.best)) : null;

    const item = document.createElement('div');
    item.className = 'session-item';
    item.dataset.exerciseId = ex.id;

    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.textContent = '⠿';

    const diagramDiv = document.createElement('div');
    diagramDiv.className = 'session-item-diagram';
    const miniCanvas = document.createElement('canvas');
    renderMiniTable(miniCanvas, ex.balls, 60, 120);
    diagramDiv.appendChild(miniCanvas);
    diagramDiv.title = 'לחץ לצפייה מוגדלת';
    diagramDiv.addEventListener('click', () => viewExercise(ex.id));

    const info = document.createElement('div');
    info.className = 'session-item-info';
    const label = ex.measureType === 'points' ? 'נקודות' : 'כדורים ברצף';
    const bestStr = best !== null ? `שיא: ${best} ${label}` : '';
    info.innerHTML = `
      <div class="session-item-name">${ex.name}</div>
      <div class="session-item-type">${label}</div>
      ${bestStr ? `<div class="session-item-best">🏆 ${bestStr}</div>` : ''}
    `;

    const resultsDiv = document.createElement('div');
    resultsDiv.className = 'session-results';
    results.forEach(r => {
      const chip = document.createElement('span');
      chip.className = 'result-chip';
      chip.textContent = r;
      resultsDiv.appendChild(chip);
    });
    info.appendChild(resultsDiv);

    const addBtn = document.createElement('button');
    addBtn.className = 'session-add-btn';
    addBtn.textContent = '+ הוסף';
    addBtn.addEventListener('click', () => openResultModal(ex.id));

    item.appendChild(handle);
    item.appendChild(diagramDiv);
    item.appendChild(info);
    item.appendChild(addBtn);
    list.appendChild(item);

    initDrag(item, ex.id);
  });
}

// ===== RESULT MODAL =====
function initResultForm() {
  document.getElementById('btn-save-result').addEventListener('click', () => {
    const val = parseInt(document.getElementById('result-value').value, 10);
    if (isNaN(val) || val < 0) { alert('נא להכניס מספר תקין'); return; }
    DB.addResult(pendingResultExerciseId, val);
    closeModal('modal-result');
    renderSession();
  });
}

function openResultModal(exerciseId) {
  pendingResultExerciseId = exerciseId;
  const ex = DB.getExercises().find(e => e.id === exerciseId);
  document.getElementById('result-exercise-name').textContent = ex.name;
  const label = ex.measureType === 'points' ? 'כמה נקודות צברת?' : 'כמה כדורים ברצף?';
  document.getElementById('result-label').textContent = label;
  document.getElementById('result-value').value = '';
  openModal('modal-result');
  setTimeout(() => document.getElementById('result-value').focus(), 100);
}

// ===== STATS =====
function initStatsSelect() {
  updateStatsSelect();
  document.getElementById('stats-exercise-select').addEventListener('change', renderStats);
}

function updateStatsSelect() {
  const sel = document.getElementById('stats-exercise-select');
  const cur = sel.value;
  const exercises = DB.getExercises();
  sel.innerHTML = '<option value="">-- בחר תרגיל --</option>';
  exercises.forEach(ex => {
    const opt = document.createElement('option');
    opt.value = ex.id;
    opt.textContent = ex.name;
    sel.appendChild(opt);
  });
  if (cur) sel.value = cur;
}

function renderStats() {
  const exerciseId = document.getElementById('stats-exercise-select').value;
  const content = document.getElementById('stats-content');
  const empty = document.getElementById('stats-empty');

  if (!exerciseId) { content.style.display = 'none'; empty.style.display = 'none'; return; }

  const data = DB.getResultsForExercise(exerciseId);
  const ex = DB.getExercises().find(e => e.id === exerciseId);

  if (!data.length) {
    content.style.display = 'none';
    empty.style.display = '';
    return;
  }

  content.style.display = '';
  empty.style.display = 'none';

  const allBests = data.map(d => d.best);
  const allAvgs = data.map(d => d.avg);
  const globalBest = Math.max(...allBests);
  const globalAvg = allAvgs.reduce((a, b) => a + b, 0) / allAvgs.length;
  const totalSessions = data.length;
  const label = ex.measureType === 'points' ? 'נקודות' : 'כדורים';

  document.getElementById('stats-cards').innerHTML = `
    <div class="stat-card best">
      <div class="stat-card-label">שיא אישי</div>
      <div class="stat-card-value">${globalBest}</div>
      <div class="stat-card-unit">${label}</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-label">ממוצע כולל</div>
      <div class="stat-card-value">${globalAvg.toFixed(1)}</div>
      <div class="stat-card-unit">${label}</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-label">אימונים</div>
      <div class="stat-card-value">${totalSessions}</div>
      <div class="stat-card-unit">פעמים</div>
    </div>
  `;

  // Chart
  const labels = data.map(d => {
    const [y, m, day] = d.date.split('-');
    return `${day}/${m}`;
  });
  const avgs = data.map(d => parseFloat(d.avg.toFixed(1)));

  if (statsChart) statsChart.destroy();
  const ctx = document.getElementById('stats-chart').getContext('2d');
  statsChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: `ממוצע ${label} לאימון`,
        data: avgs,
        borderColor: '#1a6b3a',
        backgroundColor: 'rgba(26,107,58,0.1)',
        borderWidth: 2.5,
        pointBackgroundColor: '#1a6b3a',
        pointRadius: 5,
        fill: true,
        tension: 0.3,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { font: { family: 'Oswald', size: 13 }, color: '#444' } }
      },
      scales: {
        x: {
          ticks: { font: { family: 'Oswald', size: 11 }, color: '#666' },
          grid: { color: 'rgba(0,0,0,0.05)' }
        },
        y: {
          beginAtZero: true,
          ticks: { font: { family: 'Oswald', size: 11 }, color: '#666' },
          grid: { color: 'rgba(0,0,0,0.07)' }
        }
      }
    }
  });
  // History toggle
  const histEl = document.getElementById('stats-history');
  const toggleBtn = document.getElementById('btn-toggle-history');
  histEl.style.display = 'none';
  toggleBtn.textContent = 'הצג ▼';
  toggleBtn.onclick = () => {
    const open = histEl.style.display !== 'none';
    histEl.style.display = open ? 'none' : '';
    toggleBtn.textContent = open ? 'הצג ▼' : 'הסתר ▲';
  };

  // Build history grouped by date
  const sessions = DB.getSessions().filter(s => s.exerciseId === exerciseId)
    .sort((a, b) => b.date.localeCompare(a.date)); // newest first

  histEl.innerHTML = '';
  if (!sessions.length) {
    histEl.innerHTML = '<p style="color:var(--text-muted);font-size:13px;padding:8px 0">אין נתונים</p>';
  } else {
    sessions.forEach(s => {
      const [y, m, day] = s.date.split('-');
      const dateStr = `${day}/${m}/${y}`;
      const best = Math.max(...s.results);
      const avg = (s.results.reduce((a, b) => a + b, 0) / s.results.length).toFixed(1);

      const group = document.createElement('div');
      group.className = 'history-date-group';

      const dateLabel = document.createElement('div');
      dateLabel.className = 'history-date-label';
      dateLabel.textContent = dateStr;
      group.appendChild(dateLabel);

      const chips = document.createElement('div');
      chips.className = 'history-chips';
      s.results.forEach(r => {
        const chip = document.createElement('span');
        chip.className = 'history-chip' + (r === best ? ' best-chip' : '');
        chip.textContent = r;
        chips.appendChild(chip);
      });
      group.appendChild(chips);

      const summary = document.createElement('div');
      summary.className = 'history-summary';
      summary.textContent = `${s.results.length} תוצאות · ממוצע ${avg} · מקסימום ${best}`;
      group.appendChild(summary);

      histEl.appendChild(group);
    });
  }
}

// ===== SETTINGS / EXPORT / IMPORT =====
function initSettings() {
  document.getElementById('btn-settings-back').addEventListener('click', () => navigateBack());

  // Share/copy buttons inside export modal
  document.getElementById('btn-export-share').addEventListener('click', () => {
    const text = document.getElementById('export-textarea').value;
    const filename = document.getElementById('export-modal-title').dataset.filename || 'export.json';
    // Remove previous share options panel if any
    const old = document.getElementById('share-options-panel');
    if (old) old.remove();
    shareOrDownload(text, filename);
  });
  document.getElementById('btn-export-copy').addEventListener('click', () => {
    const ta = document.getElementById('export-textarea');
    ta.select();
    try {
      document.execCommand('copy');
      showImportResult('הועתק ללוח!', 'success');
    } catch(e) {
      navigator.clipboard && navigator.clipboard.writeText(ta.value)
        .then(() => showImportResult('הועתק ללוח!', 'success'))
        .catch(() => showImportResult('בחר את הטקסט והעתק ידנית', 'error'));
    }
  });

  // ── ייצוא תרגילים לשיתוף ──
  document.getElementById('btn-export-exercises').addEventListener('click', () => {
    const exercises = DB.getExercises();
    if (!exercises.length) { showImportResult('אין תרגילים לייצא', 'error'); return; }
    const payload = { type: 'snooker-exercises', version: 1, exercises };
    openExportModal('ייצוא תרגילים', `snooker-exercises-${today()}.json`,
      `${exercises.length} תרגילים, ללא תוצאות אישיות`, payload);
  });

  // ── ייבוא תרגילים (מיזוג) ──
  document.getElementById('input-import-exercises').addEventListener('change', e => {
    readJSONFile(e.target.files[0], data => {
      if (data.type !== 'snooker-exercises' && data.type !== 'snooker-backup') {
        showImportResult('קובץ לא תקין', 'error'); return;
      }
      const incoming = data.exercises || [];
      if (!incoming.length) { showImportResult('הקובץ ריק', 'error'); return; }
      const existing = DB.getExercises();
      const existingIds = new Set(existing.map(ex => ex.id));
      const existingNames = new Set(existing.map(ex => ex.name.toLowerCase()));
      const toAdd = incoming.filter(ex => !existingIds.has(ex.id)).map(ex => {
        if (existingNames.has(ex.name.toLowerCase()))
          return { ...ex, id: Date.now().toString() + Math.random().toString(36).slice(2), name: ex.name + ' (מיובא)' };
        return ex;
      });
      DB.saveExercises([...existing, ...toAdd]);
      renderExercises(); renderSession(); updateStatsSelect();
      showImportResult(`יובאו ${toAdd.length} תרגילים חדשים מתוך ${incoming.length}`, 'success');
      e.target.value = '';
    });
  });

  // ── ייצוא גיבוי מלא ──
  document.getElementById('btn-export-backup').addEventListener('click', () => {
    const payload = {
      type: 'snooker-backup', version: 1,
      exportedAt: new Date().toISOString(),
      exercises: DB.getExercises(),
      sessions: DB.getSessions(),
    };
    const ex = payload.exercises.length, s = payload.sessions.length;
    openExportModal('גיבוי מלא', `snooker-backup-${today()}.json`,
      `${ex} תרגילים + ${s} אימונים`, payload);
  });

  // ── ייבוא גיבוי (שכתוב) ──
  document.getElementById('input-import-backup').addEventListener('change', e => {
    readJSONFile(e.target.files[0], data => {
      if (data.type !== 'snooker-backup') {
        showImportResult('קובץ לא תקין', 'error'); return;
      }
      if (!confirm('האם לשחזר גיבוי? כל הנתונים הקיימים יימחקו!')) return;
      DB.saveExercises(data.exercises || []);
      DB.saveSessions(data.sessions || []);
      renderExercises(); renderSession(); updateStatsSelect();
      showImportResult(`גיבוי שוחזר: ${(data.exercises||[]).length} תרגילים`, 'success');
      e.target.value = '';
    });
  });
}

function openExportModal(title, filename, desc, payload) {
  const json = JSON.stringify(payload, null, 2);
  const titleEl = document.getElementById('export-modal-title');
  titleEl.textContent = title;
  titleEl.dataset.filename = filename;
  document.getElementById('export-modal-desc').textContent = desc;
  document.getElementById('export-textarea').value = json;
  openModal('modal-export');
}

async function shareOrDownload(text, filename) {
  // ── Capacitor (Android APK) ── save file then share it
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
    try {
      const { Filesystem, Share } = window.Capacitor.Plugins;
      await Filesystem.writeFile({
        path: filename,
        data: text,
        directory: 'CACHE',
        encoding: 'utf8',
      });
      const { uri } = await Filesystem.getUri({
        path: filename,
        directory: 'CACHE',
      });
      await Share.share({
        title: filename,
        url: uri,
        dialogTitle: 'שתף קובץ',
      });
      return;
    } catch(e) {
      console.error('Capacitor share failed:', e);
      // fall through
    }
  }

  // ── Web Share API with file (Chrome Android / iOS Safari) ──
  const file = new File([text], filename, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch(e) {
      if (e.name === 'AbortError') return;
    }
  }

  // ── Web Share API text only ──
  if (navigator.share) {
    try {
      await navigator.share({ title: filename, text });
      return;
    } catch(e) {
      if (e.name === 'AbortError') return;
    }
  }

  // ── Desktop: download file ──
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function readJSONFile(file, callback) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      callback(data);
    } catch {
      showImportResult('שגיאה בקריאת הקובץ — ודא שזה קובץ JSON תקין', 'error');
    }
  };
  reader.readAsText(file);
}

function showImportResult(msg, type) {
  const el = document.getElementById('import-result');
  el.textContent = msg;
  el.className = 'import-result ' + type;
  el.style.display = '';
  setTimeout(() => { el.style.display = 'none'; }, 5000);
}

// ── Navigation history stack ──
const viewStack = ['exercises'];

function goToView(viewName) {
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const tab = document.querySelector(`.nav-tab[data-view="${viewName}"]`);
  if (tab) tab.classList.add('active');
  const view = document.getElementById('view-' + viewName);
  if (view) view.classList.add('active');
  if (viewName === 'stats') renderStats();
}

function navigateTo(viewName) {
  const current = viewStack[viewStack.length - 1];
  if (current !== viewName) viewStack.push(viewName);
  goToView(viewName);
}

function navigateBack() {
  // First: close any open modal
  const openModal = document.querySelector('.modal-overlay[style*="flex"]');
  if (openModal) { closeModal(openModal.id); return; }
  // Then: go back in view stack
  if (viewStack.length > 1) {
    viewStack.pop();
    goToView(viewStack[viewStack.length - 1]);
  } else {
    // Already at root — exit app if in Capacitor
    try { window.Capacitor && window.Capacitor.Plugins.App.exitApp(); } catch(e) {}
  }
}

// ── Android hardware back button ──
document.addEventListener('ionBackButton', e => {
  e.detail.register(10, () => navigateBack());
});

if (window.Capacitor) {
  document.addEventListener('DOMContentLoaded', () => {
    try {
      window.Capacitor.Plugins.App.addListener('backButton', () => navigateBack());
    } catch(e) {}
  });
}


if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
