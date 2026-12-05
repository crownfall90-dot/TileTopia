//! Coordinate systems (Square x,y and Hex axial q,r) for TileTopia.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct Coord {
    pub x: i32,
    pub y: i32,
}

impl Coord {
    pub const fn new(x: i32, y: i32) -> Self {
        Self { x, y }
    }

    pub fn key(self) -> String {
        format!("{},{}", self.x, self.y)
    }

    /// 4-connected square neighbors (N, E, S, W).
    pub const fn square_neighbors(self) -> [Coord; 4] {
        [
            Coord::new(self.x, self.y - 1),
            Coord::new(self.x + 1, self.y),
            Coord::new(self.x, self.y + 1),
            Coord::new(self.x - 1, self.y),
        ]
    }

    /// 6-connected axial hex neighbors.
    pub const fn hex_neighbors(self) -> [Coord; 6] {
        [
            Coord::new(self.x + 1, self.y),
            Coord::new(self.x + 1, self.y - 1),
            Coord::new(self.x, self.y - 1),
            Coord::new(self.x - 1, self.y),
            Coord::new(self.x - 1, self.y + 1),
            Coord::new(self.x, self.y + 1),
        ]
    }
}
