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
