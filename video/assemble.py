import json, os, subprocess, sys

META = json.load(open("/tmp/voice/meta.json"))
SCRIPT = json.load(open("/downloads/nemo/video/script.json"))
GAP = 0.9
W, H = 1080, 1920
FONT = "/downloads/nemo/app/assets/fonts/Quicksand-Bold.ttf"
OUT = "/downloads/nemo-video"

def run(cmd, quiet=True):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print("FAIL", " ".join(cmd)[:200]); print(r.stderr[-2000:]); sys.exit(1)
    return r

os.makedirs("/tmp/vid/work", exist_ok=True)

# 1. audio timeline: each segment padded to its slot with silence
silence = "/tmp/vid/work/silence.wav"
run(["ffmpeg","-y","-loglevel","error","-f","lavfi","-i","anullsrc=r=24000:cl=mono",
     "-t",str(GAP),"-c:a","pcm_s16le",silence])
parts = []
slots = []
for m in META:
    wav = f"/tmp/vid/work/{m['index']:02d}.wav"
    run(["ffmpeg","-y","-loglevel","error","-i",m["file"],"-ar","24000","-ac","1","-c:a","pcm_s16le",wav])
    parts.append(wav); parts.append(silence)
    slots.append(m["duration"] + GAP)
with open("/tmp/vid/work/list.txt","w") as f:
    for p in parts[:-1]:
        f.write(f"file '{p}'\n")
audio = "/tmp/vid/work/voice.wav"
run(["ffmpeg","-y","-loglevel","error","-f","concat","-safe","0","-i","/tmp/vid/work/list.txt","-c","copy",audio])
adur = float(run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",audio]).stdout.strip())
print("audio", round(adur,2))

# 2. trim part B to the first slot so the cold open lands on the dashboard
b_trim = slots[0]
run(["ffmpeg","-y","-loglevel","error","-ss","1.3","-i","/tmp/vid/part-B.webm","-t",str(b_trim),
     "-c:v","libx264","-preset","ultrafast","-crf","20","-pix_fmt","yuv420p","-an","/tmp/vid/work/b.mp4"])
run(["ffmpeg","-y","-loglevel","error","-i","/tmp/vid/part-A.webm",
     "-c:v","libx264","-preset","ultrafast","-crf","20","-pix_fmt","yuv420p","-an","/tmp/vid/work/a.mp4"])
with open("/tmp/vid/work/vlist.txt","w") as f:
    f.write("file '/tmp/vid/work/b.mp4'\nfile '/tmp/vid/work/a.mp4'\n")
run(["ffmpeg","-y","-loglevel","error","-f","concat","-safe","0","-i","/tmp/vid/work/vlist.txt",
     "-c","copy","/tmp/vid/work/full.mp4"])
vdur = float(run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0","/tmp/vid/work/full.mp4"]).stdout.strip())
print("video", round(vdur,2))

# 3. captions from the section slots
filters = []
t = 0.0
for i, m in enumerate(META):
    caption = SCRIPT["sections"][i]["caption"].replace(":", "\\:").replace("'", "\u2019")
    start = t + 0.15
    end = t + m["duration"] - 0.1
    filters.append(
        f"drawtext=fontfile={FONT}:text='{caption}':fontcolor=white:fontsize=40:"
        f"box=1:boxcolor=black@0.55:boxborderw=20:x=(w-text_w)/2:y=h-160:"
        f"enable='between(t,{start:.2f},{end:.2f})'"
    )
    t += slots[i]

APP_H = 1700
vf = (
    f"scale=-2:{APP_H}:flags=lanczos,"
    f"pad={W}:{H}:(ow-iw)/2:0:color=0x05080C,"
    + ",".join(filters)
)

cmd = ["ffmpeg","-y","-loglevel","error","-i","/tmp/vid/work/full.mp4","-i",audio,
       "-vf",vf,"-map","0:v:0","-map","1:a:0",
       "-c:v","libx264","-preset","veryfast","-crf","23","-pix_fmt","yuv420p",
       "-c:a","aac","-b:a","160k","-movflags","+faststart","-shortest",OUT+".mp4"]
run(cmd)
print("wrote", OUT+".mp4")
