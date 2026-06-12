'use strict';

const C = {
  SAMPLE_RATE: 44100, FFT_SIZE: 2048, YIN_THRESHOLD: 0.15,
  MIN_PITCH_HZ: 60,   MAX_PITCH_HZ: 1400,
  GRAPH_WINDOW_SEC: 5, GRAPH_FPS: 60,
  GRAPH_MIDI_MIN: 36,  GRAPH_MIDI_MAX: 84,
  CENTS_PERFECT: 15,   CENTS_GOOD: 50, CENTS_OK: 100,
};

const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const midiToHz   = m => 440 * Math.pow(2, (m - 69) / 12);
const hzToMidi   = f => f > 0 ? 69 + 12 * Math.log2(f / 440) : null;
const midiToName = m => NOTE_NAMES[Math.round(m) % 12] + (Math.floor(Math.round(m) / 12) - 1);

const $ = id => document.getElementById(id);

const deviceSelect    = $('deviceSelect');
const startBtn        = $('startBtn');
const vuBar           = $('vuBar');
const statNote        = $('statNote');
const statHz          = $('statHz');
const statAccuracy    = $('statAccuracy');
const status          = $('status');
const targetNote      = $('targetNote');
const targetOctave    = $('targetOctave');
const targetDisplay   = $('targetDisplay');
const targetHzDisplay = $('targetHzDisplay');
const targetSection   = $('targetSection');
const canvas          = $('pitchCanvas');
const idleOverlay     = $('idleOverlay');
const pitchOverlay    = $('pitchOverlay');
const overlayNote     = $('overlayNote');
const overlayHz       = $('overlayHz');
const guidanceBlock   = $('guidanceBlock');
const guidanceArrow   = $('guidanceArrow');
const guidanceText    = $('guidanceText');
const centsMeter      = $('centsMeter');
const centsFill       = $('centsFill');
const centsValue      = $('centsValue');

const scalePanel      = $('scalePanel');
const scaleCloseBtn   = $('scaleCloseBtn');
const scaleStartBtn   = $('scaleStartBtn');
const scaleSkipBtn    = $('scaleSkipBtn');
const scaleResetBtn   = $('scaleResetBtn');
const scaleRetryBtn   = $('scaleRetryBtn');
const scaleNoteBig    = $('scaleNoteBig');
const scaleNoteHz     = $('scaleNoteHz');
const holdRingFill    = $('holdRingFill');
const holdRingLabel   = $('holdRingLabel');
const noteStrip       = $('noteStrip');
const scaleResults    = $('scaleResults');
const scaleActive     = $('scaleActive');
const scaleScore      = $('scaleScore');
const scaleScoreSub   = $('scaleScoreSub');
const resultsGrid     = $('resultsGrid');
const scaleRoot       = $('scaleRoot');
const scaleOctave     = $('scaleOctave');
const scaleType       = $('scaleType');
const scaleDirection  = $('scaleDirection');
const scalePlayRef    = $('scalePlayRef');
const degreeChecks    = $('degreeChecks');
const degreeSelectAllBtn = $('degreeSelectAllBtn');
const degreeCoreBtn      = $('degreeCoreBtn');
const degreeClearBtn     = $('degreeClearBtn');

$('btnMin').addEventListener('click',   () => window.pitchTrainer?.minimize());
$('btnMax').addEventListener('click',   () => window.pitchTrainer?.maximize());
$('btnClose').addEventListener('click', () => window.pitchTrainer?.close());

const engine  = new AudioEngine(C);
const graph   = new PitchGraph(canvas, C);
const trainer = new ScaleTrainer(null, C);
const disabled-karaoke = new disabled-karaokeMode();
graph.start();

NOTE_NAMES.forEach((name, i) => {
  const opt1 = document.createElement('option');
  opt1.value = i; opt1.textContent = name;
  targetNote.appendChild(opt1);

  const opt2 = document.createElement('option');
  opt2.value = i; opt2.textContent = name;
  scaleRoot.appendChild(opt2);
});

function getScaleDefs() {
  return ScaleTrainer.getScaleDefinitions();
}

function getScaleRootMidi() {
  return (parseInt(scaleOctave.value, 10) + 1) * 12 + parseInt(scaleRoot.value, 10);
}

function getCurrentScaleDef() {
  const defs = getScaleDefs();
  return defs[scaleType.value] || defs.major;
}

function renderDegreeChecks() {
  const def = getCurrentScaleDef();
  const rootIdx = parseInt(scaleRoot.value, 10);

  degreeChecks.innerHTML = '';
  def.degrees.forEach((deg, i) => {
    const noteName = NOTE_NAMES[(rootIdx + deg.semitones) % 12];
    const label = document.createElement('label');
    label.className = 'degree-pill';
    label.innerHTML =
      '<input type="checkbox" class="degree-check" data-semitones="' + deg.semitones + '" ' + (deg.enabled ? 'checked' : '') + '>' +
      '<span>' + deg.label + '</span>' +
      '<span class="degree-note">' + noteName + '</span>';
    degreeChecks.appendChild(label);
  });

  degreeChecks.querySelectorAll('.degree-check').forEach(cb => {
    cb.addEventListener('change', () => {
      resetScaleUiOnly();
      updateScalePreviewStrip();
    });
  });
}

function getSelectedSemitones() {
  return [...document.querySelectorAll('.degree-check:checked')]
    .map(cb => parseInt(cb.dataset.semitones, 10))
    .sort((a, b) => a - b);
}

function updateScalePreviewStrip() {
  const rootMidi = getScaleRootMidi();
  const selectedSemitones = getSelectedSemitones();
  const preview = trainer.buildScale(rootMidi, scaleType.value, scaleDirection.value, selectedSemitones);

  noteStrip.innerHTML = '';
  preview.forEach(note => {
    const pip = document.createElement('div');
    pip.className = 'note-pip';
    pip.textContent = note.name;
    noteStrip.appendChild(pip);
  });

  if (!preview.length) {
    noteStrip.innerHTML = '<div style="font-size:12px;color:var(--text-muted)">Select at least one note.</div>';
  }
}

function selectDegrees(mode) {
  const checks = [...document.querySelectorAll('.degree-check')];
  checks.forEach(cb => cb.checked = false);

  if (mode === 'all') {
    checks.forEach(cb => cb.checked = true);
  } else if (mode === 'core') {
    const core = new Set([0, 4, 7, 12, 3, 8, 10]);
    checks.forEach(cb => {
      const s = parseInt(cb.dataset.semitones, 10);
      if (scaleType.value === 'major') cb.checked = [0,4,7,12].includes(s);
      if (scaleType.value === 'minor') cb.checked = [0,3,7,12].includes(s);
    });
  }

  resetScaleUiOnly();
  updateScalePreviewStrip();
}

function resetScaleUiOnly() {
  scaleRunning = false;
  trainer.stop();
  graph.clearTarget();
  if (scaleNoteBig) scaleNoteBig.textContent = '—';
  if (scaleNoteHz) scaleNoteHz.textContent = 'Adjust settings, then press Start Scale';
  if (holdRingFill) holdRingFill.style.strokeDashoffset = 220;
  if (holdRingLabel) holdRingLabel.textContent = 'Hold';
  if (scaleResults) scaleResults.classList.remove('visible');
  if (scaleActive) scaleActive.style.display = 'flex';
  if (scaleStartBtn) scaleStartBtn.style.display = 'inline-flex';
  if (scaleSkipBtn) scaleSkipBtn.style.display = 'none';
  if (scaleResetBtn) scaleResetBtn.style.display = 'none';
  if (scaleRetryBtn) scaleRetryBtn.style.display = 'none';
}

function updateTarget() {
  const idx = targetNote.value;
  if (idx === '') {
    graph.clearTarget();
    targetDisplay.textContent   = '—';
    targetDisplay.className     = 'target-note-display';
    targetHzDisplay.textContent = 'No target set';
    return;
  }
  const octave = parseInt(targetOctave.value, 10);
  const midi   = (octave + 1) * 12 + parseInt(idx, 10);
  const hz     = midiToHz(midi);
  const name   = NOTE_NAMES[parseInt(idx,10)] + octave;
  graph.setTarget(hz, name);
  targetDisplay.textContent   = name;
  targetDisplay.className     = 'target-note-display set';
  targetHzDisplay.textContent = hz.toFixed(1) + ' Hz';
}
targetNote.addEventListener('change', updateTarget);
targetOctave.addEventListener('change', updateTarget);

let currentMode = 'free';
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentMode = btn.dataset.mode;

    if (currentMode === 'free') {
      targetSection.style.display = 'none';
      if (scalePanel) scalePanel.classList.remove('visible');
      if (disabled-karaokePanel) disabled-karaokePanel.style.display = 'none';
      resetScaleUiOnly();
      graph.clearTarget();
      targetDisplay.textContent   = '—';
      targetDisplay.className     = 'target-note-display';
      targetHzDisplay.textContent = 'No target set';
    } else if (currentMode === 'scale') {
      targetSection.style.display = 'none';
      if (scalePanel) scalePanel.classList.add('visible');
      if (disabled-karaokePanel) disabled-karaokePanel.style.display = 'none';
      resetScaleUiOnly();
      renderDegreeChecks();
      updateScalePreviewStrip();
    } else if (currentMode === 'disabled-karaoke') {
      targetSection.style.display = 'none';
      if (scalePanel) scalePanel.classList.remove('visible');
      if (disabled-karaokePanel) disabled-karaokePanel.style.display = 'flex';
      resetScaleUiOnly();
    } else {
      targetSection.style.display = 'block';
      if (scalePanel) scalePanel.classList.remove('visible');
      if (disabled-karaokePanel) disabled-karaokePanel.style.display = 'none';
      resetScaleUiOnly();
    }
  });
});

let scaleRunning = false;
let pips = [];

function buildPips(scale) {
  noteStrip.innerHTML = '';
  pips = [];
  scale.forEach(note => {
    const pip = document.createElement('div');
    pip.className = 'note-pip';
    pip.textContent = note.name;
    noteStrip.appendChild(pip);
    pips.push(pip);
  });
}

trainer.onNoteChange = (note, index, total) => {
  scaleNoteBig.textContent = note.name;
  scaleNoteHz.textContent = note.hz.toFixed(1) + ' Hz — Note ' + (index + 1) + ' of ' + total;
  scaleNoteBig.className = 'scale-note-big';
  holdRingFill.style.strokeDashoffset = 220;
  holdRingLabel.textContent = 'Hold';
  graph.setTarget(note.hz, note.name);
  pips.forEach((p, i) => {
    p.classList.remove('active');
    if (i === index) p.classList.add('active');
  });
};

trainer.onHoldProgress = (progress) => {
  const offset = 220 - (220 * progress);
  holdRingFill.style.strokeDashoffset = offset;
  holdRingLabel.textContent = progress > 0 ? Math.ceil((1 - progress) * (trainer.holdMs / 1000) * 10) / 10 + 's' : 'Hold';
};

trainer.onNoteHit = () => {
  scaleNoteBig.className = 'scale-note-big hit';
  const activePip = pips[trainer.index];
  if (activePip) {
    activePip.classList.remove('active');
    activePip.classList.add('hit');
  }
};

trainer.onComplete = (results) => {
  scaleRunning = false;
  scaleStartBtn.style.display = 'none';
  scaleSkipBtn.style.display = 'none';
  scaleResetBtn.style.display = 'inline-flex';
  scaleRetryBtn.style.display = 'inline-flex';
  scaleActive.style.display = 'none';
  scaleResults.classList.add('visible');
  graph.clearTarget();

  const hits = results.filter(r => r.hit).length;
  scaleScore.textContent = hits + '/' + results.length;
  scaleScoreSub.textContent = 'notes hit — ' + Math.round((hits / results.length) * 100) + '% accuracy';

  resultsGrid.innerHTML = '';
  results.forEach(r => {
    const cell = document.createElement('div');
    cell.className = 'result-cell ' + (r.hit ? 'hit' : 'missed');
    cell.innerHTML = '<div class="r-note">' + r.name + '</div><div class="r-status ' + (r.hit ? 'hit' : 'missed') + '">' + (r.hit ? '✓ Hit' : '✗ Miss') + '</div>';
    resultsGrid.appendChild(cell);
  });
};

function startScaleSession() {
  if (!running) {
    status.textContent = 'Start listening first!';
    return;
  }

  const selectedSemitones = getSelectedSemitones();
  if (!selectedSemitones.length) {
    status.textContent = 'Select at least one note in the scale.';
    return;
  }

  const rootMidi = getScaleRootMidi();
  scaleResults.classList.remove('visible');
  scaleActive.style.display = 'flex';
  scaleStartBtn.style.display = 'none';
  scaleSkipBtn.style.display = 'inline-flex';
  scaleResetBtn.style.display = 'inline-flex';
  scaleRetryBtn.style.display = 'none';
  scaleRunning = true;

  trainer.start(rootMidi, scaleType.value, scaleDirection.value, scalePlayRef.checked, selectedSemitones);
  buildPips(trainer.scale);
}

if (scaleStartBtn) scaleStartBtn.addEventListener('click', startScaleSession);

if (scaleSkipBtn) scaleSkipBtn.addEventListener('click', () => {
  if (scaleRunning) trainer.skip();
});

if (scaleResetBtn) scaleResetBtn.addEventListener('click', () => {
  resetScaleUiOnly();
  updateScalePreviewStrip();
  startScaleSession();
});

if (scaleRetryBtn) scaleRetryBtn.addEventListener('click', () => {
  resetScaleUiOnly();
  updateScalePreviewStrip();
});

if (scaleCloseBtn) scaleCloseBtn.addEventListener('click', () => {
  resetScaleUiOnly();
  if (scalePanel) scalePanel.classList.remove('visible');
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  const freeBtn = document.querySelector('[data-mode="free"]');
  if (freeBtn) freeBtn.classList.add('active');
  currentMode = 'free';
  if (targetSection) targetSection.style.display = 'none';
});

[scaleRoot, scaleOctave, scaleType, scaleDirection, scalePlayRef].forEach(el => {
  if (el) {
    el.addEventListener('change', () => {
      resetScaleUiOnly();
      renderDegreeChecks();
      updateScalePreviewStrip();
      status.textContent = 'Scale settings updated';
    });
  }
});

if (degreeSelectAllBtn) degreeSelectAllBtn.addEventListener('click', () => selectDegrees('all'));
if (degreeCoreBtn) degreeCoreBtn.addEventListener('click', () => selectDegrees('core'));
if (degreeClearBtn) degreeClearBtn.addEventListener('click', () => selectDegrees('clear'));

function updateGuidance(hz) {
  if (!hz || hz <= 0) { setGuidance('idle-state', '•', 'Sing or hum something…', false); return; }
  if (!graph.target)  { setGuidance('idle-state', '♪', currentMode === 'scale' ? 'Follow the selected scale notes' : 'Free practice — pick a target note', false); return; }

  const cents = 1200 * Math.log2(hz / graph.target.hz);
  const absCents = Math.abs(cents);
  const absSemi = absCents / 100;

  if (absCents <= C.CENTS_PERFECT) {
    setGuidance('on-target', '✓', 'Perfect — hold it there!', false);
    statAccuracy.textContent = 'Perfect'; statAccuracy.className = 'accuracy-pill perfect';
  } else if (absCents <= C.CENTS_GOOD) {
    setGuidance(cents > 0 ? 'go-lower' : 'go-higher', cents > 0 ? '↓' : '↑', cents > 0 ? 'Slightly sharp — come down a touch' : 'Slightly flat — go up a touch', true, cents);
    statAccuracy.textContent = 'Good'; statAccuracy.className = 'accuracy-pill good';
  } else if (absCents <= C.CENTS_OK) {
    setGuidance(cents > 0 ? 'go-lower' : 'go-higher', cents > 0 ? '↓' : '↑', cents > 0 ? 'A bit sharp — lower your pitch' : 'A bit flat — raise your pitch', true, cents);
    statAccuracy.textContent = 'Close'; statAccuracy.className = 'accuracy-pill ok';
  } else if (absSemi < 3) {
    const semi = Math.round(absSemi);
    setGuidance(cents > 0 ? 'far-lower' : 'far-higher', cents > 0 ? '⬇' : '⬆', cents > 0 ? 'Too sharp — ' + semi + ' semitone' + (semi>1?'s':'') + ' lower' : 'Too flat — ' + semi + ' semitone' + (semi>1?'s':'') + ' higher', false);
    statAccuracy.textContent = 'Miss'; statAccuracy.className = 'accuracy-pill miss';
  } else {
    setGuidance(cents > 0 ? 'far-lower' : 'far-higher', cents > 0 ? '⬇⬇' : '⬆⬆', cents > 0 ? 'Way too high — sing much lower' : 'Way too low — sing much higher', false);
    statAccuracy.textContent = 'Miss'; statAccuracy.className = 'accuracy-pill miss';
  }
}

function setGuidance(state, arrow, text, showMeter, cents) {
  guidanceBlock.className = 'guidance-block ' + state;
  guidanceArrow.textContent = arrow;
  guidanceText.textContent = text;
  centsMeter.style.display = showMeter ? 'flex' : 'none';
  if (showMeter && cents !== undefined) {
    const clamped = Math.max(-50, Math.min(50, cents));
    const pct = ((clamped + 50) / 100) * 100;
    centsFill.style.left = (cents > 0 ? 50 : pct) + '%';
    centsFill.style.width = Math.abs(pct - 50) + '%';
    centsFill.style.background = Math.abs(cents) <= C.CENTS_PERFECT ? 'var(--perfect)' : Math.abs(cents) <= C.CENTS_GOOD ? 'var(--good)' : 'var(--ok)';
    centsValue.textContent = (cents >= 0 ? '+' : '') + cents.toFixed(0) + ' ¢';
  }
}

engine.onLevel = rms => { vuBar.style.width = Math.min(rms * 500, 100) + '%'; };

let lastPitchTime = 0;
engine.onPitch = ({ hz, timestamp }) => {
  graph.pushPitch(hz, timestamp);
  if (scaleRunning) trainer.processPitch(hz);

  if (hz && hz > 0) {
    lastPitchTime = Date.now();
    const midi = hzToMidi(hz);
    const name = midiToName(midi);
    statNote.textContent = name;
    statHz.textContent = hz.toFixed(1) + ' Hz';
    overlayNote.textContent = name;
    overlayHz.textContent = hz.toFixed(1) + ' Hz';
    pitchOverlay.classList.remove('hidden');
    updateGuidance(hz);
  } else {
    if (Date.now() - lastPitchTime > 300) {
      pitchOverlay.classList.add('hidden');
      if (running) setGuidance('idle-state', '•', 'Sing or hum something…', false);
    }
  }
};

let running = false;
startBtn.addEventListener('click', async () => {
  if (!running) {
    startBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg> Stop';
    startBtn.className = 'start-btn running';
    status.textContent = 'Starting…';
    idleOverlay.classList.add('hidden');
    setGuidance('idle-state', '•', 'Sing or hum something…', false);
    try {
      await engine.start(deviceSelect.value || null);
      running = true;
      status.textContent = 'Listening — sing something!';
    } catch (e) {
      status.textContent = 'Error: ' + e.message;
      startBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Start Listening';
      startBtn.className = 'start-btn idle';
      idleOverlay.classList.remove('hidden');
    }
  } else {
    resetScaleUiOnly();
    await engine.stop();
    running = false;
    startBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Start Listening';
    startBtn.className = 'start-btn idle';
    vuBar.style.width = '0%';
    statNote.textContent = statHz.textContent = '—';
    statAccuracy.textContent = 'Idle'; statAccuracy.className = 'accuracy-pill idle';
    pitchOverlay.classList.add('hidden');
    idleOverlay.classList.remove('hidden');
    setGuidance('idle-state', '•', 'Start to begin', false);
    status.textContent = 'Select a device and press Start';
  }
});

deviceSelect.addEventListener('change', async () => {
  if (running) await engine.switchDevice(deviceSelect.value);
});

async function loadDevices() {
  try {
    const devices = await engine.getDevices();
    deviceSelect.innerHTML = '';
    devices.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.deviceId; opt.textContent = d.label;
      deviceSelect.appendChild(opt);
    });
    status.textContent = devices.length + ' device(s) found — press Start';
  } catch (e) {
    status.textContent = 'Could not access microphone';
  }
}

renderDegreeChecks();
updateScalePreviewStrip();
loadDevices();

function formatTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

disabled-karaoke.onLoaded = ({ name, duration }) => {
  if (disabled-karaokeSongInfo) disabled-karaokeSongInfo.textContent = name;
  if (disabled-karaokeTimeInfo) disabled-karaokeTimeInfo.textContent = '00:00 / ' + formatTime(duration) + ' — no pitch map loaded';
  status.textContent = 'Song loaded';
};

disabled-karaoke.onStopped = () => {
  if (disabled-karaokeTimeInfo) {
    disabled-karaokeTimeInfo.textContent = '00:00 / ' + formatTime(disabled-karaoke.getDuration()) + (disabled-karaoke.disabled-pitchmap ? ' — pitch map loaded' : ' — no pitch map loaded');
  }
};

disabled-karaoke.onTimeUpdate = (t, duration) => {
  const targetHz = disabled-karaoke.getCurrentTargetHz();
  if (targetHz) {
    graph.setTarget(targetHz, targetHz.toFixed(1) + ' Hz');
  } else if (currentMode === 'disabled-karaoke') {
    graph.clearTarget();
  }

  if (disabled-karaokeTimeInfo) {
    disabled-karaokeTimeInfo.textContent =
      formatTime(t) + ' / ' + formatTime(duration) +
      (disabled-karaoke.disabled-pitchmap ? ' — pitch map loaded' : ' — no pitch map loaded');
  }
};

async function loadSongFileViaPicker() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.mp3,.wav,.m4a,.flac,.ogg,.aac';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      await disabled-karaoke.loadSongFromFile(file);
    } catch (e) {
      status.textContent = 'Error loading song: ' + e.message;
    }
  };
  input.click();
}

async function loaddisabled-pitchmapViaPicker() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const map = JSON.parse(text);
      if (!map.points || !Array.isArray(map.points)) throw new Error('Invalid pitch map');
      map.points.sort((a, b) => a.t - b.t);
      disabled-karaoke.setdisabled-pitchmap(map);
      if (disabled-karaokeTimeInfo) {
        disabled-karaokeTimeInfo.textContent =
          formatTime(disabled-karaoke.getCurrentTime()) + ' / ' + formatTime(disabled-karaoke.getDuration()) + ' — pitch map loaded';
      }
      status.textContent = 'Pitch map loaded';
    } catch (e) {
      status.textContent = 'Error loading pitch map: ' + e.message;
    }
  };
  input.click();
}

if (disabled-karaokeLoadSongBtn) disabled-karaokeLoadSongBtn.addEventListener('click', loadSongFileViaPicker);
if (disabled-karaokeLoadMapBtn) disabled-karaokeLoadMapBtn.addEventListener('click', loaddisabled-pitchmapViaPicker);
if (disabled-karaokePlayBtn) disabled-karaokePlayBtn.addEventListener('click', () => disabled-karaoke.play());
if (disabled-karaokePauseBtn) disabled-karaokePauseBtn.addEventListener('click', () => disabled-karaoke.pause());
if (disabled-karaokeStopBtn) disabled-karaokeStopBtn.addEventListener('click', () => disabled-karaoke.stop());
if (disabled-karaokeVocalMode) disabled-karaokeVocalMode.addEventListener('change', () => disabled-karaoke.setVocalMode(disabled-karaokeVocalMode.value));

if (disabled-karaokeCloseBtn) disabled-karaokeCloseBtn.addEventListener('click', () => {
  disabled-karaoke.stop();
  if (disabled-karaokePanel) disabled-karaokePanel.style.display = 'none';
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  const freeBtn = document.querySelector('[data-mode="free"]');
  if (freeBtn) freeBtn.classList.add('active');
  currentMode = 'free';
});



