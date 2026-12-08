#!/bin/sh
# Rebuild the film: LIB=<path to the lemo-opuscar library> sh build.sh
# Needs the library's core packages (sh plugin/skills/lemo-opuscar/scripts/setup.sh deps). On a machine without a GPU: LEMO_ANGLE=swiftshader.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
[ -n "$LIB" ] && [ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the lemo-opuscar library folder"; exit 1; }
export LIB
NAME=changwon-bigtree-miniature
cd "$LIB"
"$LIB/.venv/bin/python" "$HERE/mix.py"                                   # score + foley -> out/mix.wav
"$LIB/.venv/bin/python" core/render/srt.py "$HERE/cues.json" "$HERE/subtitles_ko.srt"
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --size 1080x1920 --out "$HERE/out/video.mp4"
# Master: two-pass loudnorm to -14 LUFS. The library's mux.sh needs ffmpeg 7+; this does the same job on ffmpeg 6.
M=$(ffmpeg -hide_banner -i "$HERE/out/mix.wav" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | tr -d '\n ' | sed 's/.*{\(.*\)}.*/\1/')
g() { echo "$M" | sed "s/.*\"$1\":\"\([-0-9.a-z]*\)\".*/\1/"; }
ffmpeg -y -loglevel error -i "$HERE/out/video.mp4" -i "$HERE/out/mix.wav" \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -r 24 -c:a aac -b:a 192k -ar 48000 -t 30 -movflags +faststart "$HERE/$NAME.mp4"
node core/render/still.mjs "$HERE" 17 --size 1080x1920 --q nohud --prefix poster_ --out "$HERE/out"
cp "$HERE/out/poster_17.jpg" "$HERE/poster.jpg"
echo "done: $HERE/$NAME.mp4"
