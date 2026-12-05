// Web & Android WebView (file://) WASM loader for tiletopia-core.

export function decodeBase64Bytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Loads tiletopia-core WASM module from a relative URL or inline Base64 payload.
 * Returns null cleanly when the WASM artifact is not bundled yet.
 */
export async function loadTiletopiaWasm({ glueUrl = './wasm/tiletopia_core.js', wasmUrl = './wasm/tiletopia_core_bg.wasm', base64Payload = null } = {}) {
  if (typeof WebAssembly !== 'object') return null;
  try {
    const glue = await import(glueUrl);
    if (base64Payload) {
      const bytes = decodeBase64Bytes(base64Payload);
      await glue.default(bytes);
    } else {
      await glue.default(wasmUrl);
    }
    return glue;
  } catch {
    return null;
  }
}
