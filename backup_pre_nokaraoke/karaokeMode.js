'use strict';

class disabled-karaokeMode {
  constructor() {
    this.audioCtx = null;
    this.audio = null;
    this.trackNode = null;
    this.outputGain = null;
    this.vocalMode = 'original';
    this.disabled-pitchmap = null;
    this.onTimeUpdate = null;
    this.onLoaded = null;
    this.onStopped = null;
  }

  async initAudio() {
    if (this.audioCtx) return;
    this.audioCtx = new AudioContext();
    this.outputGain = this.audioCtx.createGain();
    this.outputGain.connect(this.audioCtx.destination);
  }

  async loadSongFromFile(file) {
    await this.initAudio();

    if (this.audio) {
      this.stop();
      this.audio.src = '';
      this.audio = null;
    }

    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.src = url;
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';

    await new Promise((resolve, reject) => {
      audio.onloadedmetadata = () => resolve();
      audio.onerror = () => reject(new Error('Failed to load audio file'));
    });

    this.audio = audio;
    this.trackNode = this.audioCtx.createMediaElementSource(audio);
    this.rebuildAudioChain();

    audio.addEventListener('timeupdate', () => {
      if (this.onTimeUpdate) this.onTimeUpdate(audio.currentTime, audio.duration || 0);
    });

    audio.addEventListener('ended', () => {
      if (this.onStopped) this.onStopped();
    });

    if (this.onLoaded) {
      this.onLoaded({
        name: file.name,
        duration: audio.duration || 0
      });
    }
  }

  setdisabled-pitchmap(map) {
    this.disabled-pitchmap = map;
  }

  getCurrentTargetHz() {
    if (!this.audio || !this.disabled-pitchmap || !Array.isArray(this.disabled-pitchmap.points)) return null;
    const t = this.audio.currentTime;
    let last = null;

    for (const p of this.disabled-pitchmap.points) {
      if (p.t <= t) last = p;
      else break;
    }

    return last ? last.hz : null;
  }

  getCurrentTime() {
    return this.audio ? this.audio.currentTime : 0;
  }

  getDuration() {
    return this.audio ? (this.audio.duration || 0) : 0;
  }

  play() {
    if (!this.audio) return;
    if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
    this.audio.play();
  }

  pause() {
    if (!this.audio) return;
    this.audio.pause();
  }

  stop() {
    if (!this.audio) return;
    this.audio.pause();
    this.audio.currentTime = 0;
    if (this.onStopped) this.onStopped();
  }

  seek(timeSec) {
    if (!this.audio) return;
    this.audio.currentTime = Math.max(0, Math.min(timeSec, this.getDuration()));
  }

  setVocalMode(mode) {
    this.vocalMode = mode;
    this.rebuildAudioChain();
  }

  rebuildAudioChain() {
    if (!this.trackNode || !this.outputGain || !this.audioCtx) return;

    try { this.trackNode.disconnect(); } catch(e) {}
    this.outputGain.gain.value = 1;

    if (this.vocalMode === 'mute') {
      this.trackNode.connect(this.outputGain);
      this.outputGain.gain.value = 0;
      return;
    }

    if (this.vocalMode === 'original') {
      this.trackNode.connect(this.outputGain);
      return;
    }

    if (this.vocalMode === 'reduced') {
      const splitter = this.audioCtx.createChannelSplitter(2);
      const merger = this.audioCtx.createChannelMerger(2);
      const leftGain = this.audioCtx.createGain();
      const rightGain = this.audioCtx.createGain();
      const highpass = this.audioCtx.createBiquadFilter();
      const lowpass = this.audioCtx.createBiquadFilter();

      highpass.type = 'highpass';
      highpass.frequency.value = 180;

      lowpass.type = 'lowpass';
      lowpass.frequency.value = 8000;

      leftGain.gain.value = 1;
      rightGain.gain.value = -1;

      this.trackNode.connect(splitter);
      splitter.connect(leftGain, 0);
      splitter.connect(rightGain, 1);

      leftGain.connect(highpass);
      rightGain.connect(highpass);
      highpass.connect(lowpass);

      lowpass.connect(merger, 0, 0);
      lowpass.connect(merger, 0, 1);
      merger.connect(this.outputGain);
      return;
    }

    this.trackNode.connect(this.outputGain);
  }
}

window.disabled-karaokeMode = disabled-karaokeMode;

