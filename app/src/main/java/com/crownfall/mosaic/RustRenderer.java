package com.crownfall.mosaic;

import android.view.Surface;

/**
 * Optional native Rust + wgpu (Vulkan) renderer bridge.
 * Gracefully reports unavailable when the native .so is not bundled yet.
 */
public final class RustRenderer {
    private static final boolean NATIVE_LOADED;

    static {
        boolean ok = false;
        try {
            System.loadLibrary("tiletopia_render");
            ok = true;
        } catch (UnsatisfiedLinkError ignored) {
            ok = false;
        }
        NATIVE_LOADED = ok;
    }

    private long handle;

    public static boolean isAvailable() {
        return NATIVE_LOADED;
    }

    public boolean init(Surface surface, int width, int height) {
        if (!NATIVE_LOADED || surface == null || width <= 0 || height <= 0) return false;
        handle = nativeInit(surface, width, height);
        return handle != 0L;
    }

    public void resize(int width, int height) {
        if (handle != 0L) nativeResize(handle, width, height);
    }

    public void setWorldJson(String worldJson) {
        if (handle != 0L && worldJson != null) nativeSetWorldJson(handle, worldJson);
    }

    public void render() {
        if (handle != 0L) nativeRender(handle);
    }

    public void destroy() {
        if (handle != 0L) {
            nativeDestroy(handle);
            handle = 0L;
        }
    }

    private static native long nativeInit(Surface surface, int width, int height);
    private static native void nativeResize(long handle, int width, int height);
    private static native void nativeSetWorldJson(long handle, String worldJson);
    private static native void nativeRender(long handle);
    private static native void nativeDestroy(long handle);
}
