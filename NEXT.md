# Where this stands (17 Dec 14:35)

Done: app (Expo SDK 58), Node API + SQLite, tools + router, CSV parser, web build served by the API on :4000.
Video pipeline: /downloads/nemo/video/{script.json,tts.py,record.py,assemble.py}.
Voice audio cached in /tmp/voice/*.mp3 + meta.json (18 sections, 199.5s speech).

## Next run, in order
1. `curl -X POST localhost:4000/api/reset`
   `cd /downloads/nemo/video && xvfb-run -a python3 record.py B`   # cold open, must run BEFORE A so it shows the untouched month
2. `curl -X POST localhost:4000/api/reset`
   `xvfb-run -a python3 record.py A`                              # ~205s, detached
3. `python3 assemble.py` -> /downloads/nemo-video.mp4             # captions now in a bottom band
4. Check 5-6 frames (ffmpeg -ss N -frames:v 1) for sync + caption placement.
5. APK: vault create expo.dev login -> expo.dev signup (email dhruvsinghal166@gmail.com, code from gmail) ->
   access token -> EXPO_TOKEN=... npx eas-cli init + build -p android --profile preview (APK).
6. Public repo link (GitHub dhruv3140) if time allows.

## Known
- Chrome on Linux refuses SpeechRecognition (not-allowed) -> video shows the honest failed state + "Type it instead".
- Server + pulseaudio are running detached; server log /tmp/server.log.
