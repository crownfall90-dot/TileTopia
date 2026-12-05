//! Scene builder converting `WorldMap` + placed 2.5D objects into GPU instances.

use bytemuck::{Pod, Zeroable};
use tiletopia_core::world::{ObjectKind, TerrainKind, WorldMap};
use crate::camera::Camera25D;

#[repr(C)]
#[derive(Debug, Clone, Copy, Pod, Zeroable)]
pub struct QuadVertex {
    pub pos: [f32; 2],
}

pub const QUAD_VERTICES: &[QuadVertex] = &[
    QuadVertex { pos: [-0.5, -0.5] },
    QuadVertex { pos: [0.5, -0.5] },
    QuadVertex { pos: [0.5, 0.5] },
    QuadVertex { pos: [-0.5, -0.5] },
    QuadVertex { pos: [0.5, 0.5] },
    QuadVertex { pos: [-0.5, 0.5] },
];

#[repr(C)]
#[derive(Debug, Clone, Copy, Pod, Zeroable)]
pub struct InstanceData {
    pub world_pos: [f32; 3],
    pub size: [f32; 2],
    pub color: [f32; 4],
    pub kind: f32,
    pub uv_rect: [f32; 4],
}

fn terrain_color(t: TerrainKind) -> [f32; 4] {
    match t {
        TerrainKind::Meadow => [0.43, 0.72, 0.34, 1.0],
        TerrainKind::Forest => [0.22, 0.50, 0.25, 1.0],
        TerrainKind::Water => [0.16, 0.52, 0.78, 1.0],
        TerrainKind::Mountain => [0.50, 0.52, 0.57, 1.0],
        TerrainKind::Swamp => [0.27, 0.42, 0.31, 1.0],
        TerrainKind::Sand => [0.85, 0.75, 0.49, 1.0],
    }
}

fn object_color(k: ObjectKind) -> [f32; 4] {
    match k {
        ObjectKind::Road => [0.69, 0.61, 0.47, 1.0],
        ObjectKind::MeadowPlot => [0.51, 0.79, 0.38, 1.0],
        ObjectKind::Mine => [0.39, 0.43, 0.50, 1.0],
        ObjectKind::VillageHouse => [0.83, 0.44, 0.29, 1.0],
        ObjectKind::RiverSegment => [0.20, 0.62, 0.88, 1.0],
        ObjectKind::Bridge => [0.59, 0.42, 0.24, 1.0],
        ObjectKind::Tower => [0.76, 0.72, 0.66, 1.0],
    }
}

/// Builds ground terrain instances followed by Y-sorted 2.5D object shadows and bodies.
pub fn build_scene_instances(world: &WorldMap) -> Vec<InstanceData> {
    let mut ground = Vec::with_capacity(world.cells.len());
    for y in -world.half..=world.half {
        for x in -world.half..=world.half {
            let key = format!("{x},{y}");
            if let Some(cell) = world.cells.get(&key) {
                let iso = Camera25D::grid_to_iso(x as f32, y as f32);
                ground.push(InstanceData {
                    world_pos: [iso.x, iso.y, cell.height * 0.18],
                    size: [0.96, 0.52],
                    color: terrain_color(cell.terrain),
                    kind: 0.0,
                    uv_rect: [0.0, 0.0, 1.0, 1.0],
                });
            }
        }
    }

    // Y-sort objects by (x + y) depth so closer objects render over farther ones
    let mut sorted_objects = world.objects.clone();
    sorted_objects.sort_by_key(|o| (o.x + o.y, o.y));

    for obj in sorted_objects {
        let iso = Camera25D::grid_to_iso(obj.x as f32, obj.y as f32);
        // Contact shadow
        ground.push(InstanceData {
            world_pos: [iso.x, iso.y + 0.04, 0.0],
            size: [0.68, 0.34],
            color: [0.05, 0.08, 0.10, 0.36],
            kind: 1.0,
            uv_rect: [0.0, 0.0, 1.0, 1.0],
        });
        // 2.5D object body
        ground.push(InstanceData {
            world_pos: [iso.x, iso.y - 0.18, obj.elevation * 0.2],
            size: [0.56, 0.62],
            color: object_color(obj.kind),
            kind: 2.0,
            uv_rect: [0.0, 0.0, 1.0, 1.0],
        });
    }

    ground
}

#[cfg(test)]
mod tests {
    use super::*;
    use tiletopia_core::world::{generate_world, PlacedObject};

    #[test]
    fn scene_builds_ground_plus_sorted_objects() {
        let mut w = generate_world("village", 18, 99);
        w.objects.push(PlacedObject {
            kind: ObjectKind::VillageHouse,
            x: 1,
            y: 1,
            elevation: 0.0,
            variant: 0,
            owner: 0,
        });
        let instances = build_scene_instances(&w);
        assert_eq!(instances.len(), 49 + 2); // 7x7 cells + 1 shadow + 1 body
    }
}
