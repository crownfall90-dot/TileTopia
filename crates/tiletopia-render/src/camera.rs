//! 2.5D isometric/orthographic camera with pan, zoom, and projection matrix.

use bytemuck::{Pod, Zeroable};
use glam::{Mat4, Vec2, Vec3};

#[repr(C)]
#[derive(Debug, Clone, Copy, Pod, Zeroable)]
pub struct CameraUniform {
    pub view_proj: [[f32; 4]; 4],
}

#[derive(Debug, Clone)]
pub struct Camera25D {
    pub center: Vec2,
    pub zoom: f32,
    pub viewport_w: f32,
    pub viewport_h: f32,
}

impl Camera25D {
    pub fn new(viewport_w: f32, viewport_h: f32) -> Self {
        Self {
            center: Vec2::ZERO,
            zoom: 1.0,
            viewport_w: viewport_w.max(1.0),
            viewport_h: viewport_h.max(1.0),
        }
    }

    pub fn resize(&mut self, w: u32, h: u32) {
        self.viewport_w = (w.max(1)) as f32;
        self.viewport_h = (h.max(1)) as f32;
    }

    pub fn pan(&mut self, dx: f32, dy: f32) {
        self.center.x += dx / self.zoom;
        self.center.y += dy / self.zoom;
    }

    pub fn set_zoom(&mut self, zoom: f32) {
        self.zoom = zoom.clamp(0.35, 3.25);
    }

    /// Projects grid `(gx, gy)` to 2.5D isometric screen-space coordinates.
    pub fn grid_to_iso(gx: f32, gy: f32) -> Vec2 {
        let tile_w = 1.0_f32;
        let tile_h = 0.54_f32; // Clash-style ~30deg isometric squash
        Vec2::new(
            (gx - gy) * (tile_w * 0.5),
            (gx + gy) * (tile_h * 0.5),
        )
    }

    pub fn view_proj_matrix(&self) -> Mat4 {
        let aspect = self.viewport_w / self.viewport_h;
        let half_h = 5.5 / self.zoom;
        let half_w = half_h * aspect;
        let proj = Mat4::orthographic_rh(
            -half_w,
            half_w,
            half_h, // Y-down in 2D/2.5D screen coordinates
            -half_h,
            -10.0,
            10.0,
        );
        let view = Mat4::from_translation(Vec3::new(-self.center.x, -self.center.y, 0.0));
        proj * view
    }

    pub fn uniform(&self) -> CameraUniform {
        CameraUniform {
            view_proj: self.view_proj_matrix().to_cols_array_2d(),
        }
    }
}
