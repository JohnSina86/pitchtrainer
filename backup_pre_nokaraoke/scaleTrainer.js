'use strict';

class ScaleTrainer {
  constructor(noteUtils, constants) {
    this.U = noteUtils;
    this.C = constants;
    this.active = false;
    this.scale = [];
    this.index = 0;
    this.holdTimer = null;
    this.holdStart = null;
    this.holdMs = 1200;
    this.results = [];
    this.audioCtx = null;
    this.oscillator = null;
    this.gainNode = null;
    this.onNoteChange = null;
    this.onNoteHit = null;
    this.onComplete = null;
    this.onHoldProgress = null;
    this.onReset = null;
  }

  static getScaleDefinitions() {
    return {
      major: {
        label: 'Major',
        degrees: [
          { label: '1',  semitones: 0,  enabled: true },
          { label: '2',  semitones: 2,  enabled: true },
          { label: '3',  semitones: 4,  enabled: true },
          { label: '4',  semitones: 5,  enabled: true },
          { label: '5',  semitones: 7,  enabled: true },
          { label: '6',  semitones: 9,  enabled: true },
          { label: '7',  semitones: 11, enabled: true },
          { label: '8',  semitones: 12, enabled: true }
        ]
      },
      minor: {
        label: 'Minor',
        degrees: [
          { label: '1',  semitones: 0,  enabled: true },
          { label: '2',  semitones: 2,  enabled: true },
          { label: 'b3', semitones: 3,  enabled: true },
          { label: '4',  semitones: 5,  enabled: true },
          { label: '5',  semitones: 7,  enabled: true },
          { label: 'b6', semitones: 8,  enabled: true },
          { label: 'b7', semitones: 10, enabled: true },
          { label: '8',  semitones: 12, enabled: true }
        ]
      }
    };
  }

  buildScale(rootMidi, scaleType, direction, selectedSemitones) {
    const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    const defs = ScaleTrainer.getScaleDefinitions();
    const scaleDef = defs[scaleType] || defs.major;

    const allowed = selectedSemitones && selectedSemitones.length
      ? selectedSemitones
      : scaleDef.degrees.filter(d => d.enabled).map(d => d.semitones);

    let notes = allowed.map(semitones => {
      const midi = rootMidi + semitones;
      return {
        midi,
        semitones,
        name: NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1),
        hz: 440 * Math.pow(2, (midi - 69) / 12),
      };
    });

    notes.sort((a, b) => a.midi - b.midi);

    if (direction === 'down') notes = [...notes].reverse();
    if (direction === 'updown' && notes.length > 1) {
      notes = [...notes, ...[...notes].reverse().slice(1)];
    }

    return notes;
  }

  start(rootMidi, scaleType, direction, playRef, selectedSemitones) {
    this.scale = this.buildScale(rootMidi, scaleType, direction, selectedSemitones);
    this.index = 0;
    this.results = [];
    this.active = this.scale.length > 0;
    this.playRef = playRef;
    this.holdStart = null;
    clearTimeout(this.holdTimer);

    if (!this.active) return;

    if (playRef) this._initAudio();
    this._goToNote(0);
  }

  reset(rootMidi, scaleType, direction, playRef, selectedSemitones) {
    this.stop(false);
    this.start(rootMidi, scaleType, direction, playRef, selectedSemitones);
    if (this.onReset) this.onReset();
  }

  stop(closeAudio = true) {
    this.active = false;
    this.holdStart = null;
    clearTimeout(this.holdTimer);
    this._stopRef();
    if (closeAudio && this.audioCtx) {
      this.audioCtx.close();
      this.audioCtx = null;
    }
    if (this.onHoldProgress) this.onHoldProgress(0);
  }

  skip() {
    if (!this.active) return;
    this.results.push({ name: this.currentNote.name, hit: false, avgCents: null });
    this._advance();
  }

  processPitch(hz) {
    if (!this.active || !hz || hz <= 0) {
      this.holdStart = null;
      if (this.onHoldProgress) this.onHoldProgress(0);
      return;
    }

    const note = this.currentNote;
    const cents = 1200 * Math.log2(hz / note.hz);
    const abs = Math.abs(cents);

    if (abs <= this.C.CENTS_GOOD) {
      if (!this.holdStart) this.holdStart = Date.now();
      const elapsed = Date.now() - this.holdStart;
      const progress = Math.min(elapsed / this.holdMs, 1);
      if (this.onHoldProgress) this.onHoldProgress(progress);

      if (elapsed >= this.holdMs) {
        this.holdStart = null;
        const result = { name: note.name, hit: true, avgCents: cents };
        this.results.push(result);
        if (this.onNoteHit) this.onNoteHit(note, result);
        this._advance();
      }
    } else {
      this.holdStart = null;
      if (this.onHoldProgress) this.onHoldProgress(0);
    }
  }

  _goToNote(index) {
    this.index = index;
    this.holdStart = null;
    this.currentNote = this.scale[index];
    if (this.playRef) this._playRef(this.currentNote.hz);
    if (this.onNoteChange) this.onNoteChange(this.currentNote, index, this.scale.length);
  }

  _advance() {
    clearTimeout(this.holdTimer);
    if (this.index + 1 >= this.scale.length) {
      this.active = false;
      this._stopRef();
      if (this.onComplete) this.onComplete(this.results);
    } else {
      this.holdTimer = setTimeout(() => this._goToNote(this.index + 1), 350);
    }
  }

  _initAudio() {
    if (this.audioCtx) return;
    this.audioCtx = new AudioContext();
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.setValueAtTime(0, this.audioCtx.currentTime);
    this.gainNode.connect(this.audioCtx.destination);
  }

  _playRef(hz) {
    if (!this.audioCtx) return;
    if (this.oscillator) {
      try { this.oscillator.stop(); } catch(e) {}
      this.oscillator.disconnect();
    }
    this.oscillator = this.audioCtx.createOscillator();
    this.oscillator.type = 'sine';
    this.oscillator.frequency.setValueAtTime(hz, this.audioCtx.currentTime);
    this.oscillator.connect(this.gainNode);
    this.gainNode.gain.cancelScheduledValues(this.audioCtx.currentTime);
    this.gainNode.gain.setValueAtTime(0, this.audioCtx.currentTime);
    this.gainNode.gain.linearRampToValueAtTime(0.16, this.audioCtx.currentTime + 0.04);
    this.oscillator.start();
  }

  _stopRef() {
    if (!this.gainNode || !this.audioCtx) return;
    this.gainNode.gain.linearRampToValueAtTime(0, this.audioCtx.currentTime + 0.08);
    setTimeout(() => {
      if (this.oscillator) {
        try { this.oscillator.stop(); } catch(e) {}
      }
    }, 100);
  }
}

window.ScaleTrainer = ScaleTrainer;

