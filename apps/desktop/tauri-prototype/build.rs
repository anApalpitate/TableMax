fn main() {
    // GNU windres cannot open an absolute icon path containing e.g. CJK
    // characters. Keep the tracked input canonical, and stage only those bytes
    // next to the generated .rc. This is specific to the Windows comparison.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
        && std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("gnu")
    {
        let source = "../../../assets/platform/app-icon.ico";
        println!("cargo:rerun-if-changed={source}");
        let out = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
        assert!(
            out.as_os_str().is_ascii(),
            "Set --target-dir to an ASCII path for GNU windres"
        );
        let icon = out.join("app-icon.ico");
        std::fs::copy(source, &icon).expect("stage the Windows application icon");
        let windows = tauri_build::WindowsAttributes::new().window_icon_path(icon);
        tauri_build::try_build(tauri_build::Attributes::new().windows_attributes(windows))
            .expect("build Windows resources");
    } else {
        tauri_build::build();
    }
}
