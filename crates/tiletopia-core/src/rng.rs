//! Deterministic PRNG and string hash matching `src/engine/rng.js`.

/// Mulberry32 deterministic PRNG matching JS `rng(seed)`.
#[derive(Debug, Clone)]
pub struct Rng {
    state: u32,
}

impl Rng {
    pub fn new(seed: u32) -> Self {
        Self { state: seed }
    }

    /// Returns a float in `[0.0, 1.0)` matching JS `mulberry32`.
    #[inline]
    pub fn next_f64(&mut self) -> f64 {
        self.state = self.state.wrapping_add(0x6D2B79F5);
        let mut t = self.state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        let out = t ^ (t >> 14);
        (out as f64) / 4294967296.0
    }

    #[inline]
    pub fn next_usize(&mut self, max: usize) -> usize {
        if max == 0 {
            return 0;
        }
        (self.next_f64() * (max as f64)).floor() as usize
    }
}

/// Deterministic string hash matching JS `hash(s)`.
pub fn hash_str(s: &str) -> u32 {
    let mut h: i32 = 216613626;
    for b in s.encode_utf16() {
        h = (h ^ (b as i32)).wrapping_mul(16777619);
    }
    h as u32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_is_deterministic() {
        assert_eq!(hash_str("village"), hash_str("village"));
        assert_ne!(hash_str("village"), hash_str("desert"));
    }

    #[test]
    fn rng_stays_in_unit_interval() {
        let mut r = Rng::new(42);
        for _ in 0..1000 {
            let v = r.next_f64();
            assert!((0.0..1.0).contains(&v));
        }
    }
}
