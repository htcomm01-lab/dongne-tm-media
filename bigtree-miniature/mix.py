"""Score, foley and mix for "창원 빅트리, 미니어처로 보는 하루" → out/mix.wav (48 kHz stereo, 30 s).
Everything is synthesised here (numpy); foley helpers come from the library's core/audio/sfx.py.
Run with the library's Python:  LIB=<library> "$LIB/.venv/bin/python" mix.py
Grid: 120 bpm, bar = 2 s, eighth = 0.25 s. Cuts at 6, 14, 20, 26; real time (silence) from 22."""
import os, sys
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB') or os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(LIB, 'core', 'audio'))
import sfx
from sfx import SR, add, t_, env_exp, noise, bp, lp, hp, norm

DUR = 30.0
N = int(DUR * SR)
music = np.zeros((N, 2), np.float32)   # gets the tape-stop
world = np.zeros((N, 2), np.float32)   # ambience and foley
rng = np.random.default_rng(11)
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)


def marimba(m, v=1.0, d=1.1):
    f, tt = hz(m), t_(d)
    x = np.sin(2 * np.pi * f * tt) * env_exp(d, .28) + .32 * np.sin(2 * np.pi * 4 * f * tt) * env_exp(d, .07) + .1 * np.sin(2 * np.pi * 9.9 * f * tt) * env_exp(d, .025)
    x += hp(noise(d), 1500) * env_exp(d, .003) * .25
    return (x * v * .5).astype(np.float32)


def glock(m, v=1.0, d=2.2):
    f, tt = hz(m), t_(d)
    x = np.sin(2 * np.pi * f * tt) * env_exp(d, .7) + .45 * np.sin(2 * np.pi * 2.76 * f * tt) * env_exp(d, .35) + .2 * np.sin(2 * np.pi * 5.4 * f * tt) * env_exp(d, .15)
    return (x * v * .32).astype(np.float32)


def vibe(m, v=1.0, d=1.6):
    f, tt = hz(m), t_(d)
    x = (np.sin(2 * np.pi * f * tt) + .25 * np.sin(2 * np.pi * 4 * f * tt) * env_exp(d, .3)) * env_exp(d, .6) * (1 + .25 * np.sin(2 * np.pi * 5.5 * tt))
    a = np.minimum(1, tt / .012)
    return (x * a * v * .3).astype(np.float32)


def musicbox(m, v=1.0, d=1.4):
    f, tt = hz(m), t_(d)
    x = np.sin(2 * np.pi * f * tt) * env_exp(d, .4) + .35 * np.sin(2 * np.pi * 3.01 * f * tt) * env_exp(d, .16) + .15 * np.sin(2 * np.pi * 6.2 * f * tt) * env_exp(d, .06)
    x += hp(noise(d), 4000) * env_exp(d, .0015) * .2
    return (x * v * .3).astype(np.float32)


def woodblock(v=1.0):
    d = .09; tt = t_(d)
    return (norm(np.sin(2 * np.pi * 1150 * tt) * env_exp(d, .012) + bp(noise(d), 900, 2400) * env_exp(d, .004) * .6) * v * .35).astype(np.float32)


def chirp(v=1.0, f0=3200, f1=4600, d=.09):
    tt = t_(d); f = f0 + (f1 - f0) * (tt / d) ** .6
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) ** 2 * v * .2).astype(np.float32)


# ---- score: D major pentatonic (D E F# A B) ----
E8 = 0.25
PAT = [62, 69, 64, 71, 66, 69, 76, 71]            # the ostinato, eight eighths
PAT2 = [62, 71, 66, 74, 69, 71, 78, 74]           # bars 6-7 and 9-10 lift it
BASS = {0: 50, 1: 50, 2: 47, 3: 50, 4: 50, 5: 47, 6: 45, 7: 50, 8: 47, 9: 45, 10: 50}

for bar in range(11):                              # bars 1-11 = 0..22 s
    t0 = bar * 2.0
    pat = PAT2 if bar in (5, 6, 8, 9) else PAT
    for i, m in enumerate(pat):
        t = t0 + i * E8
        if 5.5 <= t < 6.0: continue                # the half-beat rest before the first cut
        if bar == 10: m += 12 if i >= 4 else 0     # the phrase climbs with the dive
        v = (.55 + .25 * (i % 4 == 0)) * (1 if bar >= 1 else .5 + .1 * i)
        add(music, marimba(m, v), t, 1.0, -.35)
        if bar >= 3:                               # second marimba in canon, one eighth late, other side
            if not (5.5 <= t + E8 < 6.0): add(music, marimba(m + (12 if bar >= 7 else 0), v * .6), t + E8, 1.0, .45)
        if bar == 10 and i % 2 == 0: add(music, marimba(m + 12, .35), t + E8 / 2, 1.0, .1)   # sixteenths as the dive speeds up
    add(music, marimba(BASS[bar], .9, 1.8), t0, 1.0, 0)
    if 3 <= bar <= 9:
        for q in range(4): add(music, woodblock(.5 if q else .8), t0 + q * .5 + (.25 if bar >= 7 else 0), 1.0, .2)
    if 7 <= bar <= 9:                              # vibraphone pulse chords under the racing hours
        chord = [[62, 66, 69], [59, 64, 69], [57, 62, 66]][bar - 7]
        for i in range(8):
            for m in chord: add(music, vibe(m, .22 + .05 * (bar - 7), .5), t0 + i * E8, 1.0, 0)

add(music, glock(81, .9), 1.0, 1.0, .2); add(music, glock(86, .6), 1.5, 1.0, -.2)             # the title sign
for k, t in enumerate([15.25, 16.75, 18.25, 19.75]): add(music, glock(78 + [0, 3, 5, 8][k], .75), t, 1.0, [-.4, .4, -.2, .2][k])   # the hours

# tape-stop: the music slows to a halt between 21.55 and 22.0, then silence
a, b = int(21.55 * SR), int(22.0 * SR)
u = np.linspace(0, 1, b - a); src = a + np.cumsum(1 - u ** 1.5)          # read position slows from 1× to 0
for ch in range(2): music[a:b, ch] = np.interp(src, np.arange(N), music[:, ch]) * (1 - u ** 3)
music[b:] = 0

# music box and last chord, bars 14-15
THEME = [74, 78, 81, 83, 81, 78, 76, 74]
for i, m in enumerate(THEME): add(music, musicbox(m + 12, .8), 26.0 + i * E8, 1.0, (-.3, .3)[i % 2])
for m, v in [(50, .8), (62, .7), (69, .6), (78, .6)]: add(music, vibe(m, v, 2.4), 28.0, 1.0, 0)
add(music, glock(86, .8, 2.4), 28.0, 1.0, .1); add(music, musicbox(90, .6, 1.6), 28.5, 1.0, -.2)
add(music, glock(81, .7), 24.0, 1.0, 0)                                  # the one note in the silence

# ---- world: ambience and foley ----
def bed(t0, t1, x, gain, fade=.4):
    n = int((t1 - t0) * SR); x = x[:n]; e = np.minimum(1, np.minimum(np.arange(n), n - np.arange(n)) / (fade * SR))
    add(world, (x * e).astype(np.float32), t0, gain, 0)

# the sped-up world: a faint hiss, gated at 8 Hz like the stepped frames
for t0, t1 in [(0, 20), (26, 30)]:
    d = t1 - t0; h = hp(noise(d), 5000) * (.55 + .45 * (np.sin(2 * np.pi * 8 * t_(d)) > 0)); bed(t0, t1, h, .012 if t0 == 0 else .008)
bed(14, 20, hp(noise(6), 3000) * np.linspace(.2, 1, 6 * SR) , .012)        # rising while the hours race
# real time on the roof: wind, distant city, birds
wind = bp(noise(4.6), 180, 900) * (.6 + .4 * np.sin(2 * np.pi * .23 * t_(4.6) + 1)); bed(21.6, 26.2, norm(wind), .06, .7)
bed(21.8, 26.2, sfx.brown(4.4), .05, .8)
for t, f0, f1, p in [(22.95, 3200, 4600, -.5), (23.07, 3600, 4800, -.5), (23.2, 3300, 4500, -.45), (24.65, 4000, 5200, .5), (24.78, 4200, 5200, .5), (25.3, 3000, 4300, -.2)]:
    add(world, chirp(.7, f0, f1), t, 1.0, p)
for t in [22.25, 22.7, 23.15]: add(world, sfx.step(.25), t, 1.0, -.15); add(world, sfx.thump(.12, 110), t, 1.0, -.15)   # the last steps to the railing
add(world, (sfx.ding(.12)[: int(.5 * SR)] * env_exp(.5, .12)).astype(np.float32), 23.5, 1.0, -.1)                          # a hand on the rail
bed(20.0, 22.0, sfx.whoosh(2.0, 1.0), .16, .3)                             # the dive
for t in [1.0, 7.0, 14.5, 26.4]: add(world, sfx.click(.8, .5), t, .5, 0)   # sign panels
add(world, sfx.click(.7, .25), 22.5, .4, 0)
add(world, sfx.thump(.5, 80), 13.4, .5, .1)                               # the door
for t in 26.2 + rng.random(14) * 1.6: add(world, sfx.click(1.5 + rng.random(), .18), float(t), .35, float(rng.uniform(-.7, .7)))   # windows coming on
for k in range(48): add(world, sfx.click(2.2, .1), 14 + k / 8, .25, .5)   # the clock ticking through the hours

# ---- narration: five lines (vo/*.wav, Supertonic TTS), music and world ducked under them ----
VO = [('n1', 0.7), ('n2', 7.2), ('n3', 14.5), ('n4', 22.4), ('n5', 26.7)]
voice = np.zeros(N, np.float32); gate = np.zeros(N, np.float32)
for name, t0 in VO:
    x, sr = sf.read(os.path.join(HERE, 'vo', name + '_s0.wav'), dtype='float32')
    n = int(len(x) * SR / sr); x = np.interp(np.arange(n) * sr / SR, np.arange(len(x)), x).astype(np.float32)
    x = hp(x, 90); x = x / (np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) + 1e-9) * .16      # same loudness per line
    x = np.tanh(x * 1.6) / 1.6                                                           # soft-knee the peaks
    i = int(t0 * SR); voice[i:i + n] += x[: N - i]; gate[max(0, i - int(.15 * SR)): i + n + int(.25 * SR)] = 1
k = int(.25 * SR); gate = np.convolve(gate, np.hanning(k) / np.hanning(k).sum(), 'same')
duck = (1 - .6 * gate)[:, None]                                                          # about -8 dB under the voice
mix = (music * .9 + world) * duck + voice[:, None] * 1.5
for ch in range(2): mix[:, ch] = sfx.limit(mix[:, ch], .8)
mix[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR))[:, None]
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix, SR, subtype='PCM_16')
print('mix.wav', round(float(np.abs(mix).max()), 3), 'peak')
