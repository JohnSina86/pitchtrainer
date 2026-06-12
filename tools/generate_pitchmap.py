import json
import math
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import librosa
import librosa.decompose
import librosa.util
import numpy as np
import soundfile as sf
from scipy.ndimage import median_filter

def run(cmd):
    subprocess.run(cmd, check=True)

def convert_to_wav(input_file: Path, wav_file: Path):
    ffmpeg_bin = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg_bin, "-y",
        "-i", str(input_file),
        "-vn",
        "-acodec", "pcm_s16le",
        "-ar", "44100",
        "-ac", "1",
        str(wav_file)
    ]
    run(cmd)

def extract_vocalish_foreground(wav_input: Path, wav_output: Path):
    y, sr = librosa.load(wav_input, sr=None, mono=True)

    S_full, phase = librosa.magphase(librosa.stft(y))
    S_filter = librosa.decompose.nn_filter(
        S_full,
        aggregate=np.median,
        metric='cosine',
        width=int(librosa.time_to_frames(2, sr=sr))
    )

    S_filter = np.minimum(S_full, S_filter)

    margin_i, margin_v = 2, 10
    power = 2

    mask_i = librosa.util.softmask(
        S_filter,
        margin_i * (S_full - S_filter),
        power=power
    )

    mask_v = librosa.util.softmask(
        S_full - S_filter,
        margin_v * S_filter,
        power=power
    )

    S_foreground = mask_v * S_full
    y_foreground = librosa.istft(S_foreground * phase)

    sf.write(wav_output, y_foreground, sr)

def hz_to_midi_safe(hz):
    if hz is None or np.isnan(hz) or hz <= 0:
        return None
    return 69 + 12 * math.log2(hz / 440.0)

def midi_to_hz_safe(midi):
    if midi is None or np.isnan(midi):
        return None
    return 440.0 * (2 ** ((midi - 69) / 12))

def smooth_f0(f0_hz, voiced_flag):
    midi = np.array([
        hz_to_midi_safe(x) if v and x is not None and not np.isnan(x) else np.nan
        for x, v in zip(f0_hz, voiced_flag)
    ], dtype=float)

    if np.all(np.isnan(midi)):
        return np.array([np.nan] * len(f0_hz), dtype=float)

    valid = ~np.isnan(midi)
    idx = np.arange(len(midi))
    midi_interp = midi.copy()
    midi_interp[~valid] = np.interp(idx[~valid], idx[valid], midi[valid])

    midi_smooth = median_filter(midi_interp, size=7)

    out = []
    for i, v in enumerate(voiced_flag):
        if not v:
            out.append(np.nan)
        else:
            out.append(midi_to_hz_safe(midi_smooth[i]))
    return np.array(out, dtype=float)

def build_points(f0_hz, voiced_flag, sr, hop_length):
    points = []
    frame_times = librosa.times_like(f0_hz, sr=sr, hop_length=hop_length)
    for t, hz, voiced in zip(frame_times, f0_hz, voiced_flag):
        hz_val = None
        if voiced and hz is not None and not np.isnan(hz) and hz > 0:
            hz_val = round(float(hz), 2)
        points.append({
            "t": round(float(t), 3),
            "hz": hz_val,
            "voiced": bool(voiced and hz_val is not None)
        })
    return points

def main():
    if len(sys.argv) < 2:
        print("Usage: python tools/generate_pitchmap.py <audiofile> [output_json]")
        sys.exit(1)

    input_file = Path(sys.argv[1]).resolve()
    if not input_file.exists():
        print(f"Input file not found: {input_file}")
        sys.exit(1)

    output_json = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else input_file.with_suffix(".pitchmap.json")
    work_dir = input_file.parent / "_pitchmap_work"
    work_dir.mkdir(exist_ok=True)

    wav_input = work_dir / (input_file.stem + ".preprocessed.wav")
    vocalish_wav = work_dir / (input_file.stem + ".vocalish.wav")

    print("[1/4] Converting input to WAV...")
    convert_to_wav(input_file, wav_input)

    print("[2/4] Extracting vocal-like foreground...")
    extract_vocalish_foreground(wav_input, vocalish_wav)

    print("[3/4] Estimating pitch with pYIN...")
    y, sr = librosa.load(vocalish_wav, sr=None, mono=True)
    hop_length = 512

    f0, voiced_flag, voiced_prob = librosa.pyin(
        y,
        fmin=librosa.note_to_hz("C2"),
        fmax=librosa.note_to_hz("C7"),
        sr=sr,
        hop_length=hop_length
    )

    print("[4/4] Smoothing and writing JSON...")
    f0_smooth = smooth_f0(f0, voiced_flag)
    points = build_points(f0_smooth, voiced_flag, sr, hop_length)

    payload = {
        "source": str(input_file),
        "preprocessedInput": str(wav_input),
        "generatedFrom": str(vocalish_wav),
        "method": "librosa_foreground_plus_pyin",
        "frameHopSec": round(hop_length / sr, 6),
        "points": points
    }

    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"Done: {output_json}")

if __name__ == "__main__":
    main()
