//! TileTopia deterministic core crate (WASM + native).

pub mod grid;
pub mod rng;
pub mod rts;
pub mod world;

use wasm_bindgen::prelude::*;
use world::{
    can_place_on_terrain as core_can_place,
    generate_world as core_generate_world,
    terrain_score_bonus as core_terrain_bonus,
    world_size_for_deck as core_world_size,
    TerrainKind,
};

#[wasm_bindgen]
pub fn core_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[wasm_bindgen]
pub fn world_size_for_deck(deck_len: usize) -> i32 {
    core_world_size(deck_len)
}

#[wasm_bindgen]
pub fn generate_world_json(biome_id: &str, deck_len: usize, seed: u32) -> String {
    let map = core_generate_world(biome_id, deck_len, seed);
    serde_json::to_string(&map).unwrap_or_else(|_| "{}".to_string())
}

#[wasm_bindgen]
pub fn can_place_on_terrain(tile_type: &str, terrain: &str) -> bool {
    core_can_place(tile_type, TerrainKind::from_str_lossy(terrain))
}

#[wasm_bindgen]
pub fn terrain_score_bonus(tile_type: &str, terrain: &str) -> i32 {
    core_terrain_bonus(tile_type, TerrainKind::from_str_lossy(terrain))
}

#[wasm_bindgen]
pub fn compute_supplied_ids_json(buildings_json: &str, owner: u8) -> String {
    let Ok(list) = serde_json::from_str::<Vec<rts::RtsBuilding>>(buildings_json) else {
        return "[]".to_string();
    };
    let ids: Vec<u32> = rts::compute_supplied_building_ids(&list, owner).into_iter().collect();
    serde_json::to_string(&ids).unwrap_or_else(|_| "[]".to_string())
}
