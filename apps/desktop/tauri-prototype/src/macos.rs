//! Finder entry for locally assembled Apple Silicon development builds.
use super::{invalid, isolate_data, runtime, OnlineAction, Options};
use std::{env, fs, io, os::unix::fs::MetadataExt, path::Path};

// Check the two bindings before touching a profile, including when starting
// an older signed service. Current source A keeps the loopback address held
// inside the actual service for the entire lifetime of an explicit LAN run.
pub fn check_lan(port: u16) -> io::Result<()> {
    for address in ["127.0.0.1", "0.0.0.0"] {
        std::net::TcpListener::bind((address, port))
            .map_err(|_| invalid("TableMax LAN port is unavailable"))?;
    }
    Ok(())
}

fn bundle_runtime() -> io::Result<std::path::PathBuf> {
    let exe = env::current_exe()?;
    let contents = exe
        .parent()
        .and_then(Path::parent)
        .ok_or(invalid("Missing app bundle"))?;
    let runtime = contents.join("Resources/runtime");
    if runtime.canonicalize()? != runtime {
        return Err(invalid("Linked app runtime"));
    }
    Ok(runtime)
}

// The packager checks the copied executable's embedded identity, not just
// Info.plist. This path never creates a data directory or opens a socket.
pub fn inspect_installed() -> io::Result<()> {
    let digest = option_env!("TABLEMAX_BUNDLED_RECEIPT").ok_or(invalid("Missing receipt"))?;
    runtime::verify(&bundle_runtime()?, digest)?;
    println!("installed-runtime={digest}");
    Ok(())
}

fn bundle_lan(installed: bool, args: &[std::ffi::OsString]) -> io::Result<bool> {
    match args {
        // Finder and the installer's normal Open action pass no arguments.
        [] => Ok(installed),
        [arg] if arg == "--lan" => Ok(true),
        [arg] if installed && arg == "--local" => Ok(false),
        _ => Err(invalid("Invalid TableMax network mode")),
    }
}

pub fn bundled(digest: &str) -> io::Result<Options> {
    let lan = bundle_lan(
        super::macos_install::INSTALLED,
        &env::args_os().skip(1).collect::<Vec<_>>(),
    )?;
    if lan {
        check_lan(super::service::LAN_PORT)?;
    }
    let runtime = bundle_runtime()?;
    // The receipt is bound at compile time, never inferred from the payload.
    let identity = runtime::verify(&runtime, digest)?;
    let data = super::macos_install::profile(digest)?;
    Ok(Options {
        runtime: runtime.clone(),
        data: isolate_data(&data, &runtime, false)?,
        identity: Some(identity),
        stop_on_eof: false,
        lan,
        hidden: false,
        online_action: OnlineAction::KeepOpen,
    })
}

pub fn lock(data: &Path) -> io::Result<fs::File> {
    let path = data.join(".tablemax-tauri-prototype");
    let expected = fs::symlink_metadata(&path)?;
    if !expected.is_file() || expected.nlink() != 1 {
        return Err(invalid("Invalid data lock"));
    }
    let marker = fs::OpenOptions::new().read(true).write(true).open(path)?;
    let actual = marker.metadata()?;
    if actual.dev() != expected.dev() || actual.ino() != expected.ino() || actual.nlink() != 1 {
        return Err(invalid("Data lock changed"));
    }
    marker
        .try_lock()
        .map_err(|_| invalid("TableMax data directory unavailable or already in use"))?;
    Ok(marker)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn finder_allows_phone_join_only_for_the_installed_edition_by_default() {
        assert!(bundle_lan(true, &[]).unwrap());
        assert!(!bundle_lan(false, &[]).unwrap());
        assert!(!bundle_lan(true, &["--local".into()]).unwrap());
        assert!(bundle_lan(false, &["--local".into()]).is_err());
        for installed in [true, false] {
            assert!(bundle_lan(installed, &["--lan".into()]).unwrap());
            assert!(bundle_lan(installed, &["--lan".into(), "--local".into()]).is_err());
            assert!(bundle_lan(installed, &["--unknown".into()]).is_err());
        }
    }

    #[test]
    fn lan_rejects_the_occupied_management_origin_without_closing_its_owner() {
        let local = std::net::TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let address = local.local_addr().unwrap();
        assert!(check_lan(address.port()).is_err());
        assert_eq!(local.local_addr().unwrap(), address);
    }

    #[test]
    fn same_profile_excludes_a_second_host_until_exit() {
        let data = env::temp_dir().join(format!("tablemax-lock-{}", std::process::id()));
        fs::create_dir(&data).unwrap();
        let marker = data.join(".tablemax-tauri-prototype");
        fs::File::create(&marker).unwrap();
        let first = lock(&data).unwrap();
        assert!(lock(&data).is_err());
        drop(first);
        drop(lock(&data).unwrap());
        fs::remove_file(marker).unwrap();
        fs::remove_dir(data).unwrap();
    }
}

// AppKit's predefined Quit invokes terminate: directly. Route both the
// accelerator and the menu through the service's existing shutdown barrier.
pub fn menu(app: &tauri::AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem as Native, Submenu};
    let menu = Menu::default(app)?;
    let quit = MenuItem::with_id(app, "tablemax-quit", "退出 TableMax", true, Some("Cmd+Q"))?;
    let application = Submenu::with_items(
        app,
        "TableMax",
        true,
        &[
            &Native::about(app, None, None)?,
            &Native::separator(app)?,
            &Native::services(app, None)?,
            &Native::separator(app)?,
            &Native::hide(app, None)?,
            &Native::hide_others(app, None)?,
            &Native::show_all(app, None)?,
            &Native::separator(app)?,
            &quit,
        ],
    )?;
    menu.remove_at(0)?;
    menu.insert(&application, 0)?;
    Ok(menu)
}
