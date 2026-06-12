'use strict';

module.exports = {
  // Audio
  SAMPLE_RATE:        44100,
  FFT_SIZE:           2048,       // ~46ms latency, ~21Hz bin resolution
  HOP_SIZE:           512,        // How often YIN runs (every ~11ms)

  // YIN pitch detection
  YIN_THRESHOLD:      0.15,       // Lower = stricter, 0.10–0.20 is practical range
  MIN_PITCH_HZ:       60,         // ~B1, lowest singable note
  MAX_PITCH_HZ:       1400,       // ~F6, highest singable note

  // Scoring
  CENTS_PERFECT:      15,         // ±15 cents = perfect (gold)
  CENTS_GOOD:         50,         // ±50 cents = good (green)
  CENTS_OK:           100,        // ±100 cents = in range (yellow)
                                  // beyond = miss (red)

  // Graph display
  GRAPH_WINDOW_SEC:   5,          // How many seconds visible on the time axis
  GRAPH_FPS:          60,         // Canvas render target

  // MIDI note range shown on graph Y-axis
  GRAPH_MIDI_MIN:     36,         // C2
  GRAPH_MIDI_MAX:     84,         // C6
};
