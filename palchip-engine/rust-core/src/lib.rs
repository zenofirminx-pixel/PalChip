//! PAL CHIP Rust integrity primitive, called by the C++ storage engine over a C ABI.

/// Stable FNV-1a 64-bit checksum used to detect accidental archive corruption.
/// This is an integrity checksum, not a cryptographic authentication mechanism.
#[no_mangle]
pub extern "C" fn palchip_rust_checksum(data: *const u8, len: usize) -> u64 {
    if data.is_null() && len != 0 { return 0; }
    let bytes: &[u8] = if len == 0 { &[] } else {
        // The C++ caller guarantees that `data` points to `len` readable bytes.
        unsafe { std::slice::from_raw_parts(data, len) }
    };
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in bytes { hash ^= *byte as u64; hash = hash.wrapping_mul(0x100000001b3); }
    hash
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn empty_input_has_known_hash() { assert_eq!(palchip_rust_checksum(std::ptr::null(), 0), 0xcbf29ce484222325); }
    #[test] fn content_changes_checksum() { let a=b"pal chip"; let b=b"pal chips"; assert_ne!(palchip_rust_checksum(a.as_ptr(),a.len()),palchip_rust_checksum(b.as_ptr(),b.len())); }
}

/// Continues an FNV-1a checksum. `state` must be the previous return value,
/// or the FNV offset basis for the first chunk.
#[no_mangle]
pub extern "C" fn palchip_rust_checksum_update(state: u64, data: *const u8, len: usize) -> u64 {
    if data.is_null() && len != 0 { return state; }
    let bytes: &[u8] = if len == 0 { &[] } else { unsafe { std::slice::from_raw_parts(data, len) } };
    let mut hash = state;
    for byte in bytes { hash ^= *byte as u64; hash = hash.wrapping_mul(0x100000001b3); }
    hash
}
