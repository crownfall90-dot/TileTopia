//! Real-time 1v1 "Living Arteries" (Живые Артерии) RTS simulation primitives in Rust.
//! Computes deterministic road supply-graph connectivity, building terrain rules,
//! and Age I-III stats shared between WASM and native builds.

use std::cmp::Ordering;
use std::collections::{BinaryHeap, HashMap, HashSet, VecDeque};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RtsTerrain {
    Grass,
    Forest,
    Mountain,
    Water,
    Sand,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BuildingKind {
    Citadel,
    Road,
    Bridge,
    LumberMill,
    Mine,
    Farm,
    Barracks,
    Wall,
    Tower,
    Mortar,
    Tesla,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RtsBuilding {
    pub id: u32,
    pub owner: u8,
    pub kind: BuildingKind,
    pub age: u8,
    pub x: i32,
    pub y: i32,
    pub hp: i32,
    pub max_hp: i32,
    pub supplied: bool,
}

/// Checks whether a building can be constructed on the given terrain cell,
/// and whether nearby resource terrain satisfies extractor requirements.
pub fn can_construct_building(
    kind: BuildingKind,
    cell_terrain: RtsTerrain,
    has_adjacent_forest: bool,
    has_adjacent_mountain: bool,
) -> bool {
    match kind {
        BuildingKind::Bridge => cell_terrain == RtsTerrain::Water,
        BuildingKind::Road => matches!(cell_terrain, RtsTerrain::Grass | RtsTerrain::Sand),
        BuildingKind::LumberMill => {
            matches!(cell_terrain, RtsTerrain::Grass | RtsTerrain::Sand) && has_adjacent_forest
        }
        BuildingKind::Mine => {
            matches!(cell_terrain, RtsTerrain::Grass | RtsTerrain::Sand) && has_adjacent_mountain
        }
        BuildingKind::Citadel
        | BuildingKind::Farm
        | BuildingKind::Barracks
        | BuildingKind::Wall
        | BuildingKind::Tower
        | BuildingKind::Mortar
        | BuildingKind::Tesla => matches!(cell_terrain, RtsTerrain::Grass | RtsTerrain::Sand),
    }
}

/// Computes which buildings of `owner` have an unbroken supply artery (Road/Bridge/Citadel chain)
/// connected to `owner`'s Citadel using 4-neighbor BFS.
pub fn compute_supplied_building_ids(buildings: &[RtsBuilding], owner: u8) -> HashSet<u32> {
    let mut supplied = HashSet::new();
    let mut road_cells: HashSet<(i32, i32)> = HashSet::new();
    let mut queue: VecDeque<(i32, i32)> = VecDeque::new();
    let mut visited_cells: HashSet<(i32, i32)> = HashSet::new();

    for b in buildings {
        if b.owner != owner || b.hp <= 0 {
            continue;
        }
        match b.kind {
            BuildingKind::Citadel => {
                supplied.insert(b.id);
                queue.push_back((b.x, b.y));
                visited_cells.insert((b.x, b.y));
            }
            BuildingKind::Road | BuildingKind::Bridge => {
                road_cells.insert((b.x, b.y));
            }
            _ => {}
        }
    }

    const DIRS: [(i32, i32); 4] = [(0, -1), (1, 0), (0, 1), (-1, 0)];
    while let Some((cx, cy)) = queue.pop_front() {
        for (dx, dy) in DIRS {
            let nx = cx + dx;
            let ny = cy + dy;
            if road_cells.contains(&(nx, ny)) && visited_cells.insert((nx, ny)) {
                queue.push_back((nx, ny));
            }
        }
    }

    // Any surviving building of `owner` on or 4-adjacent to a connected Citadel/Road/Bridge is supplied!
    for b in buildings {
        if b.owner != owner || b.hp <= 0 {
            continue;
        }
        if visited_cells.contains(&(b.x, b.y)) {
            supplied.insert(b.id);
            continue;
        }
        for (dx, dy) in DIRS {
            if visited_cells.contains(&(b.x + dx, b.y + dy)) {
                supplied.insert(b.id);
                break;
            }
        }
    }

    supplied
}

/// Effective tower fire-rate / damage multiplier depending on supply-line connection and Age.
pub fn defense_power_multiplier(supplied: bool, age: u8) -> f32 {
    let age_mult = match age {
        1 => 1.0,
        2 => 1.35,
        _ => 1.75,
    };
    if supplied {
        age_mult
    } else {
        age_mult * 0.35
    }
}

#[derive(Copy, Clone, Eq, PartialEq)]
struct AStarNode {
    f_score: i32,
    pos: (i32, i32),
}

impl Ord for AStarNode {
    fn cmp(&self, other: &Self) -> Ordering {
        other
            .f_score
            .cmp(&self.f_score)
            .then_with(|| self.pos.cmp(&other.pos))
    }
}

impl PartialOrd for AStarNode {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

/// Deterministic 4-connected Manhattan A* shortest path on the RTS grid.
pub fn shortest_path_a_star<F>(
    width: i32,
    height: i32,
    is_passable: F,
    start: (i32, i32),
    goal: (i32, i32),
) -> Option<Vec<(i32, i32)>>
where
    F: Fn(i32, i32) -> bool,
{
    if start == goal {
        return Some(vec![start]);
    }
    let mut open = BinaryHeap::new();
    let mut came_from: HashMap<(i32, i32), (i32, i32)> = HashMap::new();
    let mut g_score: HashMap<(i32, i32), i32> = HashMap::new();

    g_score.insert(start, 0);
    open.push(AStarNode {
        f_score: (goal.0 - start.0).abs() + (goal.1 - start.1).abs(),
        pos: start,
    });

    const DIRS: [(i32, i32); 4] = [(0, -1), (1, 0), (0, 1), (-1, 0)];
    while let Some(AStarNode { pos: cur, .. }) = open.pop() {
        if cur == goal {
            let mut path = vec![cur];
            let mut p = cur;
            while let Some(&prev) = came_from.get(&p) {
                path.push(prev);
                p = prev;
            }
            path.reverse();
            return Some(path);
        }
        let cur_g = *g_score.get(&cur).unwrap_or(&i32::MAX);
        for (dx, dy) in DIRS {
            let nx = cur.0 + dx;
            let ny = cur.1 + dy;
            if nx < 0 || ny < 0 || nx >= width || ny >= height {
                continue;
            }
            if (nx, ny) != goal && !is_passable(nx, ny) {
                continue;
            }
            let tentative_g = cur_g + 1;
            if tentative_g < *g_score.get(&(nx, ny)).unwrap_or(&i32::MAX) {
                came_from.insert((nx, ny), cur);
                g_score.insert((nx, ny), tentative_g);
                let h = (goal.0 - nx).abs() + (goal.1 - ny).abs();
                open.push(AStarNode {
                    f_score: tentative_g + h,
                    pos: (nx, ny),
                });
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn supply_artery_connects_and_severs_cleanly() {
        let mut buildings = vec![
            RtsBuilding {
                id: 1,
                owner: 0,
                kind: BuildingKind::Citadel,
                age: 1,
                x: 2,
                y: 2,
                hp: 1000,
                max_hp: 1000,
                supplied: true,
            },
            RtsBuilding {
                id: 2,
                owner: 0,
                kind: BuildingKind::Road,
                age: 1,
                x: 3,
                y: 2,
                hp: 120,
                max_hp: 120,
                supplied: false,
            },
            RtsBuilding {
                id: 3,
                owner: 0,
                kind: BuildingKind::Bridge,
                age: 1,
                x: 4,
                y: 2,
                hp: 180,
                max_hp: 180,
                supplied: false,
            },
            RtsBuilding {
                id: 4,
                owner: 0,
                kind: BuildingKind::Tower,
                age: 2,
                x: 5,
                y: 2,
                hp: 400,
                max_hp: 400,
                supplied: false,
            },
        ];

        let connected = compute_supplied_building_ids(&buildings, 0);
        assert!(connected.contains(&4), "Tower should be supplied via road+bridge");

        // Saboteur destroys the bridge (id=3)
        buildings[2].hp = 0;
        let severed = compute_supplied_building_ids(&buildings, 0);
        assert!(!severed.contains(&4), "Tower loses supply when bridge is destroyed");
        assert!(defense_power_multiplier(false, 2) < defense_power_multiplier(true, 2));
    }

    #[test]
    fn extractor_terrain_constraints() {
        assert!(can_construct_building(BuildingKind::Bridge, RtsTerrain::Water, false, false));
        assert!(!can_construct_building(BuildingKind::Bridge, RtsTerrain::Grass, false, false));
        assert!(can_construct_building(BuildingKind::Mine, RtsTerrain::Grass, false, true));
        assert!(!can_construct_building(BuildingKind::Mine, RtsTerrain::Grass, false, false));
    }

    #[test]
    fn a_star_routes_around_river_via_bridge() {
        // 5x3 grid with river at x=2 except bridge at (2, 2)
        let path = shortest_path_a_star(
            5,
            3,
            |x, y| x != 2 || y == 2,
            (0, 0),
            (4, 0),
        )
        .expect("bridge route exists");
        assert!(path.contains(&(2, 2)));
        assert_eq!(path.first(), Some(&(0, 0)));
        assert_eq!(path.last(), Some(&(4, 0)));
    }
}
