'use strict';

class PitchGraph {
  constructor(canvas, constants) {
    this.canvas  = canvas;
    this.ctx     = canvas.getContext('2d');
    this.C       = constants;

    // Pitch history: array of { hz, timestamp }
    this.history = [];

    // Target note (optional): { hz, name } — draws the green band
    this.target  = null;

    // Display window
    this.windowSec = this.C.GRAPH_WINDOW_SEC || 5;

    // MIDI range for Y axis
    this.midiMin = this.C.GRAPH_MIDI_MIN || 36;  // C2
    this.midiMax = this.C.GRAPH_MIDI_MAX || 84;  // C6

    this.animFrame = null;
    this.running   = false;

    // Resize observer — canvas fills its container
    this._ro = new ResizeObserver(() => this._resize());
    this._ro.observe(canvas.parentElement);
    this._resize();
  }

  // ── Coordinate helpers ─────────────────────────────────────────────────────

  // Hz → Y pixel (logarithmic scale)
  _hzToY(hz) {
    const midi    = 69 + 12 * Math.log2(hz / 440);
    const frac    = (midi - this.midiMin) / (this.midiMax - this.midiMin);
    return this.canvas.height * (1 - frac);
  }

  // MIDI note → Y pixel
  _midiToY(midi) {
    const frac = (midi - this.midiMin) / (this.midiMax - this.midiMin);
    return this.canvas.height * (1 - frac);
  }

  // Timestamp → X pixel (right-anchored scrolling)
  _timeToX(ts, now) {
    const age  = now - ts;
    const frac = 1 - age / this.windowSec;
    return frac * this.canvas.width;
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  setTarget(hz, name) {
    this.target = hz ? { hz, name } : null;
  }

  clearTarget() {
    this.target = null;
  }

  pushPitch(hz, timestamp) {
    this.history.push({ hz, timestamp });
    // Trim old entries outside the window
    const cutoff = timestamp - this.windowSec - 0.5;
    while (this.history.length > 0 && this.history[0].timestamp < cutoff) {
      this.history.shift();
    }
  }

  start() {
    this.running = true;
    this._loop();
  }

  stop() {
    this.running = false;
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  _loop() {
    if (!this.running) return;
    this._draw();
    this.animFrame = requestAnimationFrame(() => this._loop());
  }

  _draw() {
    const { ctx, canvas } = this;
    const W = canvas.width;
    const H = canvas.height;
    const now = performance.now() / 1000;

    // Background
    ctx.fillStyle = '#171614';
    ctx.fillRect(0, 0, W, H);

    // ── Grid lines (one per semitone, labelled at C and A notes) ────────────
    ctx.lineWidth = 1;
    for (let midi = this.midiMin; midi <= this.midiMax; midi++) {
      const y        = this._midiToY(midi);
      const noteIdx  = midi % 12;
      const isC      = noteIdx === 0;
      const isBlack  = [1,3,6,8,10].includes(noteIdx);

      ctx.strokeStyle = isC ? '#393836' : '#232220';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();

      // Labels at C notes and A4
      if (isC || midi === 69) {
        const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
        const name = NOTE_NAMES[noteIdx] + (Math.floor(midi / 12) - 1);
        ctx.fillStyle   = isC ? '#5a5957' : '#4f98a3';
        ctx.font        = '11px system-ui';
        ctx.textAlign   = 'left';
        ctx.fillText(name, 4, y - 3);
      }
    }

    // ── Time grid (vertical lines every 1 second) ────────────────────────────
    ctx.strokeStyle = '#232220';
    ctx.lineWidth   = 1;
    for (let s = 0; s <= this.windowSec; s++) {
      const x = W * (1 - s / this.windowSec);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
      if (s > 0) {
        ctx.fillStyle = '#5a5957';
        ctx.font      = '10px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(`-${s}s`, x, H - 4);
      }
    }

    // ── Target note band ─────────────────────────────────────────────────────
    if (this.target) {
      const targetMidi = 69 + 12 * Math.log2(this.target.hz / 440);

      // Perfect band (±15 cents)
      const yPerfTop = this._midiToY(targetMidi + 0.15);
      const yPerfBot = this._midiToY(targetMidi - 0.15);
      ctx.fillStyle  = 'rgba(79, 152, 163, 0.25)';
      ctx.fillRect(0, yPerfTop, W, yPerfBot - yPerfTop);

      // Good band (±50 cents)
      const yGoodTop = this._midiToY(targetMidi + 0.5);
      const yGoodBot = this._midiToY(targetMidi - 0.5);
      ctx.fillStyle  = 'rgba(79, 152, 163, 0.10)';
      ctx.fillRect(0, yGoodTop, W, yGoodBot - yGoodTop);

      // Target centre line
      const yCenter  = this._midiToY(targetMidi);
      ctx.strokeStyle = '#4f98a3';
      ctx.lineWidth   = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, yCenter);
      ctx.lineTo(W, yCenter);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target label (right side)
      ctx.fillStyle = '#4f98a3';
      ctx.font      = 'bold 12px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText(this.target.name, W - 8, yCenter - 5);
    }

    // ── Pitch history line ───────────────────────────────────────────────────
    if (this.history.length < 2) return;

    ctx.lineWidth   = 2.5;
    ctx.lineJoin    = 'round';
    ctx.lineCap     = 'round';

    let inSegment = false;

    for (let i = 0; i < this.history.length; i++) {
      const point = this.history[i];
      if (!point.hz || point.hz <= 0) { inSegment = false; ctx.stroke(); continue; }

      const x     = this._timeToX(point.timestamp, now);
      const y     = this._hzToY(point.hz);
      const age   = now - point.timestamp;
      const alpha = Math.max(0.15, 1 - age / this.windowSec);

      // Colour based on accuracy vs target
      let colour = `rgba(79, 152, 163, ${alpha})`;
      if (this.target) {
        const cents = 1200 * Math.log2(point.hz / this.target.hz);
        const abs   = Math.abs(cents);
        if (abs <= 15)  colour = `rgba(109, 170, 69,  ${alpha})`;  // perfect - green
        else if (abs <= 50)  colour = `rgba(232, 175, 52,  ${alpha})`;  // good - gold
        else if (abs <= 100) colour = `rgba(253, 171, 67,  ${alpha})`;  // ok - orange
        else                 colour = `rgba(161,  44, 123, ${alpha})`;  // miss - red
      }

      ctx.strokeStyle = colour;

      if (!inSegment) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        inSegment = true;
      } else {
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
      }
    }
    if (inSegment) ctx.stroke();

    // ── Live pitch dot (rightmost point) ─────────────────────────────────────
    const last = [...this.history].reverse().find(p => p.hz > 0);
    if (last) {
      const x = this._timeToX(last.timestamp, now);
      const y = this._hzToY(last.hz);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  _resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    this.canvas.width  = parent.clientWidth;
    this.canvas.height = parent.clientHeight;
  }
}

window.PitchGraph = PitchGraph;

