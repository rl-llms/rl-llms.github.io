#!/usr/bin/env python3
"""Generate pen-and-wash illustrations with Gemini image generation ("Nano Banana").

Usage (from the site folder):
    export GEMINI_API_KEY=your-key
    python3 tools/generate_images.py            # all missing images
    python3 tools/generate_images.py 12-grpo    # just one

Reads img/prompts.json, writes img/<slug>.png and updates img/manifest.js.
Pages show a generated image in place of the built-in SVG whenever it is listed in the manifest.
Uses only the Python standard library.
"""
import base64, json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "..", "img")
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-nano-banana-3")
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"


def generate(prompt, key):
    body = {"model": MODEL, "input": [{"type": "text", "text": prompt}],
            "response_format": {"type": "image", "aspect_ratio": "16:9", "image_size": "1K", "mime_type": "image/png"}}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), method="POST", headers={
        "x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20"})
    with urllib.request.urlopen(req, timeout=300) as r:
        data = json.load(r)
    for step in data.get("steps", []):
        if step.get("type") == "model_output":
            for part in step.get("content", []):
                if part.get("type") == "image" and part.get("data"):
                    return base64.b64decode(part["data"])
    raise RuntimeError("no image in response: " + json.dumps(data)[:400])


def generate_openrouter(prompt, key):
    """Same model through OpenRouter, used when only OPENROUTER_API_KEY is set."""
    body = {"model": os.environ.get("OPENROUTER_IMAGE_MODEL", "google/" + MODEL),
            "messages": [{"role": "user", "content": prompt}],
            "modalities": ["image", "text"], "image_config": {"aspect_ratio": "16:9"}}
    req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=json.dumps(body).encode(),
                                 method="POST", headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        data = json.load(r)
    for choice in data.get("choices", []):
        for img in choice.get("message", {}).get("images", []):
            url = img.get("image_url", {}).get("url", "")
            if url.startswith("data:"):
                return base64.b64decode(url.split(",", 1)[1])
    raise RuntimeError("no image in response: " + json.dumps(data)[:400])


def main():
    global generate
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        key = os.environ.get("OPENROUTER_API_KEY")
        generate = generate_openrouter
    if not key:
        sys.exit("Set GEMINI_API_KEY (or OPENROUTER_API_KEY) first.")
    prompts = json.load(open(os.path.join(IMG, "prompts.json"), encoding="utf8"))
    wanted = sys.argv[1:] or list(prompts)
    for slug in wanted:
        out = os.path.join(IMG, slug + ".png")
        if os.path.exists(out) and not sys.argv[1:]:
            continue
        print("generating", slug, "...", flush=True)
        try:
            data = generate(prompts[slug], key)  # fetch first so a failure leaves no empty file
            open(out, "wb").write(data)
        except Exception as e:  # keep going; the page falls back to its SVG
            print("  failed:", e)
    have = sorted(s for s in prompts if os.path.isfile(os.path.join(IMG, s + ".png")) and os.path.getsize(os.path.join(IMG, s + ".png")))
    open(os.path.join(IMG, "manifest.js"), "w").write("window.RL_IMGS = " + json.dumps(have) + ";\n")
    print(len(have), "of", len(prompts), "images present; manifest updated.")


if __name__ == "__main__":
    main()
