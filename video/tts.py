import json, os, subprocess, asyncio, sys
import edge_tts

SCRIPT = json.load(open(os.path.join(os.path.dirname(__file__), "script.json")))
OUT = "/tmp/voice"
os.makedirs(OUT, exist_ok=True)

def dur(path):
    r = subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",path],
                       capture_output=True, text=True)
    return float(r.stdout.strip() or 0)

async def synth(text, path, voice, rate):
    comm = edge_tts.Communicate(text, voice, rate=rate)
    await comm.save(path)

async def main():
    meta = []
    for i, sec in enumerate(SCRIPT["sections"]):
        path = f"{OUT}/{i:02d}-{sec['id']}.mp3"
        await synth(sec["say"], path, SCRIPT["voice"], SCRIPT["rate"])
        d = dur(path)
        meta.append({"index": i, "id": sec["id"], "caption": sec["caption"], "say": sec["say"],
                     "file": path, "duration": d})
        print(f"{i:02d} {sec['id']:14s} {d:6.2f}s")
    json.dump(meta, open(f"{OUT}/meta.json","w"), indent=1)
    print("total speech:", round(sum(m['duration'] for m in meta),2), "s")

asyncio.run(main())
