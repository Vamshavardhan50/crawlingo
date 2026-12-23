fn main() {
    // Cargo builds the cdylib alongside the rlib even for CLI-only users.
    // Without the Python entry point MinGW auto-exports the entire dependency
    // graph, exceeding the Windows limit of 65,535 exports in debug builds.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
        && std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("gnu")
        && std::env::var_os("CARGO_FEATURE_PYTHON").is_none()
    {
        println!("cargo:rustc-link-arg-cdylib=-Wl,--exclude-all-symbols");
    }
}
