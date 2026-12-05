#!/usr/bin/env python3
"""Builds tiletopia-core (and optionally tiletopia-render) to wasm32-unknown-unknown
and emits a WebView-safe Base64/JS loader under web/wasm/ when wasm-pack is available.
"""
import base64
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CRATE_CORE = ROOT / "crates" / "tiletopia-core"
OUT_DIR = ROOT / "web" / "wasm"


def run(cmd, cwd=ROOT):
    print("+", " ".join(str(c) for c in cmd))
    subprocess.check_call(cmd, cwd=cwd)


def main():
    if not shutil.which("wasm-pack"):
        print("wasm-pack not found in PATH; install via 'cargo install wasm-pack'.", file=sys.stderr)
        sys.exit(1)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    run([
        "wasm-pack", "build", str(CRATE_CORE),
        "--target", "web",
        "--release",
        "--out-dir", str(OUT_DIR),
    ])

    wasm_file = OUT_DIR / "tiletopia_core_bg.wasm"
    if wasm_file.exists():
        if shutil.which("wasm-opt"):
            opt_file = OUT_DIR / "tiletopia_core_bg.opt.wasm"
            run(["wasm-opt", "-Oz", str(wasm_file), "-o", str(opt_file)])
            opt_file.replace(wasm_file)
        b64 = base64.b64encode(wasm_file.read_bytes()).decode("ascii")
        (OUT_DIR / "tiletopia_core.b64.js").write_text(
            f"// Auto-generated Base64 WASM payload for file:///android_asset/\nexport const WASM_BASE64 = '{b64}';\n",
            encoding="utf-8",
        )
        print(f"Built {wasm_file} ({wasm_file.stat().st_size} bytes) + tiletopia_core.b64.js")


if __name__ == "__main__":
    main()
