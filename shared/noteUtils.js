'use strict';

const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

const SCALES = {
  major:       [0,2,4,5,7,9,11],
  minor:       [0,2,3,5,7,8,10],
  pentatonic:  [0,2,4,7,9],
  blues:       [0,3,5,6,7,10],
  chromatic:   [0,1,2,3,4,5,6,7,8,9,10,11],
};

// MIDI note 69 = A4 = 440 Hz
function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function hzToMidi(hz) {
  if (hz <= 0) return null;
  return 69 + 12 * Math.log2(hz / 440);
}

function hzToMidiRounded(hz) {
  const m = hzToMidi(hz);
  return m !== null ? Math.round(m) : null;
}

// Returns cents deviation: positive = sharp, negative = flat
function hzToCents(hz, targetHz) {
  if (hz <= 0 || targetHz <= 0) return null;
  return 1200 * Math.log2(hz / targetHz);
}

// 'C4' -> 60, 'A4' -> 69, 'F#3' -> 54
function noteNameToMidi(name) {
  const match = name.match(/^([A-Ga-g]#?)(-?\d+)$/);
  if (!match) return null;
  const noteIndex = NOTE_NAMES.indexOf(match[1].toUpperCase());
  if (noteIndex === -1) return null;
  const octave = parseInt(match[2], 10);
  return (octave + 1) * 12 + noteIndex;
}

// 60 -> 'C4', 69 -> 'A4'
function midiToNoteName(midi) {
  const note   = NOTE_NAMES[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

// Returns array of MIDI note numbers for a scale starting at rootMidi
// e.g. getScaleNotes(60, 'major') -> [60,62,64,65,67,69,71]
function getScaleNotes(rootMidi, scaleType) {
  const intervals = SCALES[scaleType] || SCALES.major;
  return intervals.map(i => rootMidi + i);
}

// Accuracy string for UI display
function centsToAccuracy(cents, thresholds) {
  const abs = Math.abs(cents);
  if (abs <= thresholds.perfect) return 'perfect';
  if (abs <= thresholds.good)    return 'good';
  if (abs <= thresholds.ok)      return 'ok';
  return 'miss';
}

module.exports = {
  midiToHz,
  hzToMidi,
  hzToMidiRounded,
  hzToCents,
  noteNameToMidi,
  midiToNoteName,
  getScaleNotes,
  centsToAccuracy,
  NOTE_NAMES,
  SCALES,
};
