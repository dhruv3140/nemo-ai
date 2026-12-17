import asyncio, json, os, sys, time, glob, subprocess
from playwright.async_api import async_playwright

BASE = "http://localhost:4000"
META = {m["id"]: m for m in json.load(open("/tmp/voice/meta.json"))}
ORDER = [m["id"] for m in json.load(open("/tmp/voice/meta.json"))]
GAP = 0.9
OUTDIR = "/tmp/vid"
os.makedirs(OUTDIR, exist_ok=True)

PART_B = ["open"]
PART_A = [s for s in ORDER if s not in PART_B]


def dur_of(sid):
    return META[sid]["duration"] + GAP


async def main(part):
    sections = PART_B if part == "B" else PART_A
    async with async_playwright() as p:
        b = await p.chromium.launch(
            channel="chrome", headless=False,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars",
                  "--force-color-profile=srgb", "--disable-lcd-text",
                  "--autoplay-policy=no-user-gesture-required"],
        )
        ctx = await b.new_context(
            viewport={"width": 780, "height": 1688}, device_scale_factor=1,
            is_mobile=True, has_touch=True,
            record_video_dir=OUTDIR,
            record_video_size={"width": 780, "height": 1688},
            permissions=["microphone"],
        )
        page = await ctx.new_page()
        page.on("console", lambda m: None)
        clock = {"t0": time.monotonic(), "planned": 0.0}

        async def hold(sid):
            # Absolute timeline: every section ends at its planned offset, so a
            # slow action is absorbed by the next short section instead of
            # pushing the whole recording behind the voiceover.
            clock["planned"] += dur_of(sid)
            target = clock["t0"] + clock["planned"]
            now = time.monotonic()
            if now < target:
                await page.wait_for_timeout(int((target - now) * 1000))

        async def tap(text, exact=True, timeout=8000):
            await page.get_by_text(text, exact=exact).first.click(timeout=timeout)

        async def wait(ms):
            await page.wait_for_timeout(ms)

        async def slow_scroll(dy, steps=8, delay=90):
            for _ in range(steps):
                await page.mouse.wheel(0, dy / steps)
                await wait(delay)

        await page.goto(BASE, wait_until="networkidle")

        if part == "B":
            await page.get_by_text("Safe to spend").first.wait_for(timeout=20000)
            await wait(1200)
            await slow_scroll(260, 10, 120)
            await slow_scroll(-260, 10, 120)
            await hold("open")
        else:
            # splash -> welcome
            await page.get_by_text("Get started", exact=True).first.wait_for(timeout=20000)
            await wait(500)
            await tap("Get started")
            await hold("welcome")

            # step 1: name
            await page.locator("input").first.click()
            await page.locator("input").first.type("Dhruv", delay=110)
            await wait(300)
            await tap("Continue")
            await hold("onboarding1")

            # step 2: income question, then the mic
            await hold("onboarding2")

            await page.locator("[data-testid=mic-button]").first.click()
            await wait(2600)
            await page.locator("input").first.click()
            await page.locator("input").first.type("60000", delay=130)
            await wait(500)
            await hold("voice")

            await tap("Continue")
            for label in ["Rent · ₹4,500", "Bills & EMI · ₹3,000", "Food · ₹7,000",
                          "Transport · ₹3,000", "Shopping · ₹4,000"]:
                try:
                    await tap(label)
                except Exception:
                    pass
                await wait(260)
            await slow_scroll(240, 8, 100)
            await hold("onboarding3")

            await slow_scroll(-240, 6, 60)
            await tap("Continue")
            await page.locator("input").first.click()
            await page.locator("input").first.type("24000", delay=110)
            await wait(400)
            await page.locator("input").nth(1).click()
            await page.locator("input").nth(1).type("60000", delay=110)
            await wait(600)
            await hold("onboarding4")

            await tap("Continue")
            await wait(500)
            await hold("review")

            await tap("Build my dashboard")
            await page.get_by_text("Safe to spend").first.wait_for(timeout=15000)
            await wait(900)
            await hold("dashboard")

            await slow_scroll(300, 10, 110)
            await wait(600)
            await hold("donut")

            # chat
            await slow_scroll(-400, 6, 60)
            await tap("Nemo")
            await wait(800)
            await page.locator("[data-testid=chat-input]").fill("Where did my money go?")
            await page.locator("[data-testid=send-button]").click()
            await wait(1400)
            await hold("chat1")

            await page.locator("[data-testid=chat-input]").fill("set my savings goal to one lakh")
            await page.locator("[data-testid=send-button]").click()
            await wait(1500)
            await hold("chat2")

            await page.locator("[data-testid=chat-input]").fill("can I afford a 15,000 phone?")
            await page.locator("[data-testid=send-button]").click()
            await wait(1600)
            await hold("chat3")

            # budget
            await tap("Budget")
            await wait(900)
            slider = page.locator("[data-testid=budget-slider-cat-food]").first
            box = await slider.bounding_box()
            if box:
                y = box["y"] + box["height"] / 2
                await page.mouse.move(box["x"] + box["width"] * 0.7, y)
                await page.mouse.down()
                for f in (0.8, 0.9, 0.95):
                    await page.mouse.move(box["x"] + box["width"] * f, y)
                    await wait(160)
                await page.mouse.up()
                await wait(900)
                await page.mouse.move(box["x"] + box["width"] * 0.95, y)
                await page.mouse.down()
                for f in (0.8, 0.7, 0.6):
                    await page.mouse.move(box["x"] + box["width"] * f, y)
                    await wait(160)
                await page.mouse.up()
                await wait(900)
            await hold("budget")

            # goal
            await tap("Home")
            await wait(700)
            await page.get_by_text("Emergency fund", exact=True).first.click()
            await wait(900)
            await hold("goal")
            await tap("Add to goal")
            await wait(700)
            await page.locator("input").last.fill("5000")
            await wait(500)
            await page.get_by_text("Add ₹5,000", exact=False).first.click()
            await wait(1400)
            await tap("Back")
            await wait(600)

            # statement
            await tap("Settings")
            await wait(700)
            await tap("Import a statement")
            await wait(900)
            await tap("Use a sample statement")
            await wait(1600)
            await hold("statement")
            await page.get_by_text("Add 15 transactions", exact=False).first.click()
            await wait(1600)

            # tech: back on home
            await tap("Home")
            await wait(900)
            await hold("tech")

            # close on the character
            await tap("Nemo")
            await wait(800)
            await hold("close")

        await wait(400)
        path = await page.video.path()
        await ctx.close()
        await b.close()
        dest = f"{OUTDIR}/part-{part}.webm"
        if os.path.exists(dest):
            os.remove(dest)
        os.rename(path, dest)
        print("saved", dest)


asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "A"))
