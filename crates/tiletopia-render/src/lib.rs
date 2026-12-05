//! TileTopia wgpu 2.5D renderer crate (Vulkan on Android, WebGPU/WebGL2 on Web).

pub mod camera;
pub mod renderer;
pub mod scene;

pub use camera::Camera25D;
pub use renderer::TileTopiaRenderer;

#[cfg(target_arch = "wasm32")]
mod wasm_bridge {
    use super::TileTopiaRenderer;
    use tiletopia_core::world::WorldMap;
    use wasm_bindgen::prelude::*;
    use web_sys::HtmlCanvasElement;

    #[wasm_bindgen]
    pub struct WasmWorldRenderer {
        inner: TileTopiaRenderer,
    }

    #[wasm_bindgen]
    impl WasmWorldRenderer {
        #[wasm_bindgen(constructor)]
        pub async fn create(canvas: HtmlCanvasElement) -> Result<WasmWorldRenderer, JsValue> {
            console_error_panic_hook::set_once();
            let width = canvas.width().max(1);
            let height = canvas.height().max(1);
            let instance = wgpu::Instance::default();
            let surface = instance
                .create_surface(wgpu::SurfaceTarget::Canvas(canvas))
                .map_err(|e| JsValue::from_str(&format!("create_surface failed: {e}")))?;
            let inner = TileTopiaRenderer::from_surface(&instance, surface, width, height)
                .await
                .map_err(|e| JsValue::from_str(&e))?;
            Ok(Self { inner })
        }

        pub fn resize(&mut self, width: u32, height: u32) {
            self.inner.resize(width, height);
        }

        pub fn pan(&mut self, dx: f32, dy: f32) {
            self.inner.camera.pan(dx, dy);
        }

        pub fn set_zoom(&mut self, zoom: f32) {
            self.inner.camera.set_zoom(zoom);
        }

        pub fn set_world_json(&mut self, world_json: &str) -> Result<(), JsValue> {
            let world: WorldMap = serde_json::from_str(world_json)
                .map_err(|e| JsValue::from_str(&format!("invalid world JSON: {e}")))?;
            self.inner.set_world(&world);
            Ok(())
        }

        pub fn render(&mut self) -> Result<(), JsValue> {
            self.inner
                .render()
                .map_err(|e| JsValue::from_str(&format!("render failed: {e:?}")))
        }
    }
}

#[cfg(target_os = "android")]
mod android_jni {
    use super::TileTopiaRenderer;
    use jni::objects::{JClass, JObject, JString};
    use jni::sys::{jint, jlong};
    use jni::JNIEnv;
    use ndk::native_window::NativeWindow;
    use raw_window_handle::{
        AndroidDisplayHandle, AndroidNdkWindowHandle, DisplayHandle, HasDisplayHandle,
        HasWindowHandle, RawDisplayHandle, RawWindowHandle, WindowHandle,
    };
    use std::ptr::NonNull;
    use tiletopia_core::world::WorldMap;

    struct AndroidSurfaceTarget {
        window: NativeWindow,
    }

    impl HasWindowHandle for AndroidSurfaceTarget {
        fn window_handle(&self) -> Result<WindowHandle<'_>, raw_window_handle::HandleError> {
            let ptr = NonNull::new(self.window.ptr().as_ptr() as *mut std::ffi::c_void)
                .ok_or(raw_window_handle::HandleError::Unavailable)?;
            let handle = AndroidNdkWindowHandle::new(ptr);
            Ok(unsafe { WindowHandle::borrow_raw(RawWindowHandle::AndroidNdk(handle)) })
        }
    }

    impl HasDisplayHandle for AndroidSurfaceTarget {
        fn display_handle(&self) -> Result<DisplayHandle<'_>, raw_window_handle::HandleError> {
            Ok(unsafe { DisplayHandle::borrow_raw(RawDisplayHandle::Android(AndroidDisplayHandle::new())) })
        }
    }

    #[no_mangle]
    pub unsafe extern "system" fn Java_com_crownfall_mosaic_RustRenderer_nativeInit(
        env: JNIEnv,
        _class: JClass,
        surface: JObject,
        width: jint,
        height: jint,
    ) -> jlong {
        let Some(window) = NativeWindow::from_surface(env.get_raw(), surface.as_raw()) else {
            return 0;
        };
        let target = Box::new(AndroidSurfaceTarget { window });
        let instance = wgpu::Instance::new(&wgpu::InstanceDescriptor {
            backends: wgpu::Backends::VULKAN | wgpu::Backends::GL,
            ..Default::default()
        });
        let surface_res = instance.create_surface(wgpu::SurfaceTarget::Window(target));
        let Ok(wgpu_surface) = surface_res else {
            return 0;
        };
        match pollster::block_on(TileTopiaRenderer::from_surface(
            &instance,
            wgpu_surface,
            width.max(1) as u32,
            height.max(1) as u32,
        )) {
            Ok(renderer) => Box::into_raw(Box::new(renderer)) as jlong,
            Err(_) => 0,
        }
    }

    #[no_mangle]
    pub unsafe extern "system" fn Java_com_crownfall_mosaic_RustRenderer_nativeResize(
        _env: JNIEnv,
        _class: JClass,
        handle: jlong,
        width: jint,
        height: jint,
    ) {
        if handle == 0 {
            return;
        }
        let renderer = &mut *(handle as *mut TileTopiaRenderer);
        renderer.resize(width.max(1) as u32, height.max(1) as u32);
    }

    #[no_mangle]
    pub unsafe extern "system" fn Java_com_crownfall_mosaic_RustRenderer_nativeSetWorldJson(
        mut env: JNIEnv,
        _class: JClass,
        handle: jlong,
        world_json: JString,
    ) {
        if handle == 0 {
            return;
        }
        let Ok(json) = env.get_string(&world_json) else {
            return;
        };
        if let Ok(world) = serde_json::from_str::<WorldMap>(&json.to_string_lossy()) {
            let renderer = &mut *(handle as *mut TileTopiaRenderer);
            renderer.set_world(&world);
        }
    }

    #[no_mangle]
    pub unsafe extern "system" fn Java_com_crownfall_mosaic_RustRenderer_nativeRender(
        _env: JNIEnv,
        _class: JClass,
        handle: jlong,
    ) {
        if handle == 0 {
            return;
        }
        let renderer = &mut *(handle as *mut TileTopiaRenderer);
        let _ = renderer.render();
    }

    #[no_mangle]
    pub unsafe extern "system" fn Java_com_crownfall_mosaic_RustRenderer_nativeDestroy(
        _env: JNIEnv,
        _class: JClass,
        handle: jlong,
    ) {
        if handle != 0 {
            drop(Box::from_raw(handle as *mut TileTopiaRenderer));
        }
    }
}
