'use strict';

function yin(buffer, sampleRate, threshold, minHz, maxHz) {
  const bufLen   = buffer.length;
  const halfLen  = Math.floor(bufLen / 2);
  const minPeriod = Math.floor(sampleRate / maxHz);
  const maxPeriod = Math.floor(sampleRate / minHz);

  const diff = new Float32Array(halfLen);
  for (let tau = 0; tau < halfLen; tau++) {
    for (let i = 0; i < halfLen; i++) {
      const delta = buffer[i] - buffer[i + tau];
      diff[tau] += delta * delta;
    }
  }

  const cmnd = new Float32Array(halfLen);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau < halfLen; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = diff[tau] * tau / runningSum;
  }

  let tau = minPeriod;
  while (tau < maxPeriod) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 < maxPeriod && cmnd[tau + 1] < cmnd[tau]) tau++;
      break;
    }
    tau++;
  }

  if (tau === maxPeriod || cmnd[tau] >= threshold) return null;

  const x0 = tau > 0 ? tau - 1 : tau;
  const x2 = tau + 1 < halfLen ? tau + 1 : tau;
  let betterTau;
  if (x0 === tau) {
    betterTau = cmnd[tau] <= cmnd[x2] ? tau : x2;
  } else if (x2 === tau) {
    betterTau = cmnd[tau] <= cmnd[x0] ? tau : x0;
  } else {
    const s0 = cmnd[x0], s1 = cmnd[tau], s2 = cmnd[x2];
    betterTau = tau + (s2 - s0) / (2 * (2 * s1 - s2 - s0));
  }

  return sampleRate / betterTau;
}

class AudioEngine {
  constructor(constants) {
    this.C          = constants;
    this.audioCtx   = null;
    this.analyser   = null;
    this.sourceNode = null;
    this.stream     = null;
    this.buffer     = null;
    this.animFrame  = null;
    this.deviceId   = null;
    this.onPitch    = null;
    this.onLevel    = null;
    this.running    = false;
  }

  async getDevices() {
    const temp = await navigator.mediaDevices.getUserMedia({ audio: true });
    temp.getTracks().forEach(t => t.stop());
    const all = await navigator.mediaDevices.enumerateDevices();
    return all
      .filter(d => d.kind === 'audioinput')
      .map(d => ({ deviceId: d.deviceId, label: d.label || `Microphone (${d.deviceId.slice(0,8)})` }));
  }

  async start(deviceId = null) {
    if (this.running) await this.stop();
    this.deviceId = deviceId;
    const constraints = {
      audio: {
        deviceId:          deviceId ? { exact: deviceId } : undefined,
        echoCancellation:  false,
        noiseSuppression:  false,
        autoGainControl:   false,
        sampleRate:        this.C.SAMPLE_RATE,
      }
    };
    this.stream     = await navigator.mediaDevices.getUserMedia(constraints);
    this.audioCtx   = new AudioContext({ sampleRate: this.C.SAMPLE_RATE });
    this.analyser   = this.audioCtx.createAnalyser();
    this.analyser.fftSize = this.C.FFT_SIZE;
    this.analyser.smoothingTimeConstant = 0;
    this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);
    this.sourceNode.connect(this.analyser);
    this.buffer  = new Float32Array(this.C.FFT_SIZE);
    this.running = true;
    this._loop();
    window.pitchTrainer?.log('AudioEngine started — device: ' + (deviceId || 'default'));
  }

  async stop() {
    this.running = false;
    if (this.animFrame)  cancelAnimationFrame(this.animFrame);
    if (this.sourceNode) this.sourceNode.disconnect();
    if (this.stream)     this.stream.getTracks().forEach(t => t.stop());
    if (this.audioCtx)   await this.audioCtx.close();
    this.audioCtx = this.analyser = this.sourceNode = this.stream = null;
  }

  async switchDevice(deviceId) {
    await this.stop();
    await this.start(deviceId);
  }

  _loop() {
    if (!this.running) return;

    this.analyser.getFloatTimeDomainData(this.buffer);

    // VU meter
    if (this.onLevel) {
      let sum = 0;
      for (let i = 0; i < this.buffer.length; i++) sum += this.buffer[i] * this.buffer[i];
      this.onLevel(Math.sqrt(sum / this.buffer.length));
    }

    // YIN pitch detection
    const hz = yin(
      this.buffer,
      this.C.SAMPLE_RATE,
      this.C.YIN_THRESHOLD,
      this.C.MIN_PITCH_HZ,
      this.C.MAX_PITCH_HZ
    );

    if (this.onPitch) {
      this.onPitch({
        hz:        hz,
        // *** Use performance.now()/1000 so timestamp matches the graph clock ***
        timestamp: performance.now() / 1000,
      });
    }

    this.animFrame = requestAnimationFrame(() => this._loop());
  }
}

window.AudioEngine = AudioEngine;

