//! Procedural living-world terrain generation, placement rules, and 2.5D object descriptors.
//! Mirrors `src/engine/world.js` so Rust/WASM and JS produce identical world rules.

use std::collections::{HashMap, HashSet};
use serde::{Deserialize, Serialize};
use crate::rng::{hash_str, Rng};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TerrainKind {
    Meadow,
    Forest,
    Water,
    Mountain,
    Swamp,
    Sand,
}

impl TerrainKind {
    pub fn as_str(self) -> &'static str {
        match self {
            TerrainKind::Meadow => "meadow",
            TerrainKind::Forest => "forest",
            TerrainKind::Water => "water",
            TerrainKind::Mountain => "mountain",
            TerrainKind::Swamp => "swamp",
            TerrainKind::Sand => "sand",
        }
    }

    pub fn from_str_lossy(s: &str) -> Self {
        match s.trim().to_ascii_lowercase().as_str() {
            "forest" => TerrainKind::Forest,
            "water" => TerrainKind::Water,
            "mountain" => TerrainKind::Mountain,
            "swamp" => TerrainKind::Swamp,
            "sand" => TerrainKind::Sand,
            _ => TerrainKind::Meadow,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BiomeId {
    Village,
    City,
    Siberia,
    Jungle,
    Desert,
}

impl BiomeId {
    pub fn from_str_lossy(s: &str) -> Self {
        match s.trim().to_ascii_lowercase().as_str() {
            "city" => BiomeId::City,
            "siberia" => BiomeId::Siberia,
            "jungle" => BiomeId::Jungle,
            "desert" => BiomeId::Desert,
            _ => BiomeId::Village,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            BiomeId::Village => "village",
            BiomeId::City => "city",
            BiomeId::Siberia => "siberia",
            BiomeId::Jungle => "jungle",
            BiomeId::Desert => "desert",
        }
    }

    pub fn default_terrain(self) -> TerrainKind {
        match self {
            BiomeId::Village | BiomeId::City => TerrainKind::Meadow,
            BiomeId::Siberia => TerrainKind::Forest,
            BiomeId::Jungle => TerrainKind::Swamp,
            BiomeId::Desert => TerrainKind::Sand,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ObjectKind {
    Road,
    MeadowPlot,
    Mine,
    VillageHouse,
    RiverSegment,
    Bridge,
    Tower,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlacedObject {
    pub kind: ObjectKind,
    pub x: i32,
    pub y: i32,
    pub elevation: f32,
    pub variant: u8,
    pub owner: i8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorldCell {
    pub terrain: TerrainKind,
    pub height: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorldMap {
    pub size: i32,
    pub half: i32,
    pub biome: BiomeId,
    pub seed: u32,
    pub cells: HashMap<String, WorldCell>,
    pub objects: Vec<PlacedObject>,
}

/// Maps deck card count to square grid width (7 / 9 / 13) matching `worldSizeForDeck`.
pub fn world_size_for_deck(deck_len: usize) -> i32 {
    if deck_len <= 35 {
        7
    } else if deck_len <= 65 {
        9
    } else {
        13
    }
}

/// Returns whether a tile/object type can be placed on the given terrain.
/// Mirrors `canPlaceOnTerrain(tileType, terrain)` in `src/engine/world.js`.
pub fn can_place_on_terrain(tile_type: &str, terrain: TerrainKind) -> bool {
    match terrain {
        TerrainKind::Mountain => matches!(tile_type, "mountain" | "castle" | "tower" | "mine"),
        TerrainKind::Water => matches!(tile_type, "water" | "bridge" | "river" | "coast"),
        TerrainKind::Swamp => !matches!(tile_type, "castle" | "market"),
        TerrainKind::Meadow | TerrainKind::Forest | TerrainKind::Sand => true,
    }
}

/// Returns terrain synergy bonus points matching `terrainScoreBonus(tileType, terrain)`.
pub fn terrain_score_bonus(tile_type: &str, terrain: TerrainKind) -> i32 {
    match (tile_type, terrain) {
        ("forest" | "hunter" | "wood", TerrainKind::Forest) => 2,
        ("water" | "bridge" | "river" | "coast", TerrainKind::Water) => 2,
        ("farm" | "village" | "meadow", TerrainKind::Meadow) => 2,
        ("mountain" | "castle" | "tower" | "mine", TerrainKind::Mountain) => 2,
        ("oasis" | "caravan" | "market", TerrainKind::Sand) => 2,
        ("temple" | "shrine" | "swamp", TerrainKind::Swamp) => 2,
        _ => 0,
    }
}

fn terrain_height(t: TerrainKind) -> f32 {
    match t {
        TerrainKind::Water => -0.25,
        TerrainKind::Swamp => -0.08,
        TerrainKind::Meadow => 0.0,
        TerrainKind::Sand => 0.02,
        TerrainKind::Forest => 0.14,
        TerrainKind::Mountain => 0.55,
    }
}

/// Generates an empty, detailed procedural world map ready for 2.5D object placement.
/// Mirrors `generateWorld(biomeId, deckLen, seed)` in `src/engine/world.js`.
pub fn generate_world(biome_id: &str, deck_len: usize, seed: u32) -> WorldMap {
    let biome = BiomeId::from_str_lossy(biome_id);
    let size = world_size_for_deck(deck_len);
    let half = size / 2;
    let combined_seed = seed ^ hash_str(biome.as_str());
    let mut r = Rng::new(combined_seed);

    let mut cells: HashMap<String, WorldCell> = HashMap::with_capacity((size * size) as usize);
    let default_t = biome.default_terrain();

    for y in -half..=half {
        for x in -half..=half {
            cells.insert(
                format!("{x},{y}"),
                WorldCell {
                    terrain: default_t,
                    height: terrain_height(default_t),
                },
            );
        }
    }

    // Center tile stays buildable (meadow or sand in desert)
    let center_t = if biome == BiomeId::Desert {
        TerrainKind::Sand
    } else {
        TerrainKind::Meadow
    };
    cells.insert(
        "0,0".to_string(),
        WorldCell {
            terrain: center_t,
            height: terrain_height(center_t),
        },
    );

    // River / canal generation
    let mut river_coords: HashSet<(i32, i32)> = HashSet::new();
    let horizontal_river = r.next_f64() < 0.5;
    let mut pos: i32 = if r.next_f64() < 0.5 { 1 } else { -1 } * (1 + r.next_usize(half.max(1) as usize) as i32).min(half);

    for step in -half..=half {
        let (rx, ry) = if horizontal_river { (step, pos) } else { (pos, step) };
        if (rx, ry) != (0, 0) {
            river_coords.insert((rx, ry));
            if let Some(cell) = cells.get_mut(&format!("{rx},{ry}")) {
                cell.terrain = TerrainKind::Water;
                cell.height = terrain_height(TerrainKind::Water);
            }
        }
        let drift = r.next_f64();
        if drift < 0.28 && pos < half {
            pos += 1;
        } else if drift > 0.72 && pos > -half {
            pos -= 1;
        }
    }

    // Scatter biome features (mountains, forests, swamps, meadows) leaving most cells open for placement
    for y in -half..=half {
        for x in -half..=half {
            if (x, y) == (0, 0) || river_coords.contains(&(x, y)) {
                continue;
            }
            let roll = r.next_f64();
            let chosen = match biome {
                BiomeId::Village => {
                    if roll < 0.08 {
                        TerrainKind::Mountain
                    } else if roll < 0.28 {
                        TerrainKind::Forest
                    } else {
                        TerrainKind::Meadow
                    }
                }
                BiomeId::City => {
                    if roll < 0.07 {
                        TerrainKind::Mountain
                    } else if roll < 0.18 {
                        TerrainKind::Forest
                    } else {
                        TerrainKind::Meadow
                    }
                }
                BiomeId::Siberia => {
                    if roll < 0.15 {
                        TerrainKind::Mountain
                    } else if roll < 0.62 {
                        TerrainKind::Forest
                    } else {
                        TerrainKind::Meadow
                    }
                }
                BiomeId::Jungle => {
                    if roll < 0.10 {
                        TerrainKind::Mountain
                    } else if roll < 0.42 {
                        TerrainKind::Forest
                    } else if roll < 0.68 {
                        TerrainKind::Swamp
                    } else {
                        TerrainKind::Meadow
                    }
                }
                BiomeId::Desert => {
                    if roll < 0.12 {
                        TerrainKind::Mountain
                    } else if roll < 0.18 {
                        TerrainKind::Meadow
                    } else {
                        TerrainKind::Sand
                    }
                }
            };
            cells.insert(
                format!("{x},{y}"),
                WorldCell {
                    terrain: chosen,
                    height: terrain_height(chosen),
                },
            );
        }
    }

    WorldMap {
        size,
        half,
        biome,
        seed: combined_seed,
        cells,
        objects: Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn world_size_matches_js_tiers() {
        assert_eq!(world_size_for_deck(12), 7);
        assert_eq!(world_size_for_deck(35), 7);
        assert_eq!(world_size_for_deck(50), 9);
        assert_eq!(world_size_for_deck(72), 13);
    }

    #[test]
    fn generate_world_keeps_center_buildable() {
        for biome in ["village", "city", "siberia", "jungle", "desert"] {
            let w = generate_world(biome, 50, 12345);
            assert_eq!(w.size, 9);
            assert_eq!(w.cells.len(), 81);
            let center = w.cells.get("0,0").expect("center cell");
            assert_ne!(center.terrain, TerrainKind::Water);
            assert_ne!(center.terrain, TerrainKind::Mountain);
            assert!(w.objects.is_empty());
        }
    }

    #[test]
    fn placement_and_bonus_rules_hold() {
        assert!(!can_place_on_terrain("road", TerrainKind::Mountain));
        assert!(can_place_on_terrain("mine", TerrainKind::Mountain));
        assert!(can_place_on_terrain("bridge", TerrainKind::Water));
        assert!(!can_place_on_terrain("village", TerrainKind::Water));
        assert_eq!(terrain_score_bonus("forest", TerrainKind::Forest), 2);
        assert_eq!(terrain_score_bonus("road", TerrainKind::Meadow), 0);
    }
}
