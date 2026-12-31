//! Finder entry for locally assembled Apple Silicon development builds.
use super::{invalid, isolate_data, runtime, OnlineAction, Options};
use std::{env, fs, io, os::unix::fs::DirBuilderExt, path::Path};

pub fn bundled(digest: &str) -> io::Result<Options> {
    let lan = match env::args_os().skip(1).collect::<Vec<_>>().as_slice() {
        [] => false,
        [arg] if arg == "--lan" => true,
        _ => return Err(invalid("This build accepts only an optional --lan")),
    };
    let exe = env::current_exe()?;
    let contents = exe
        .parent()
        .and_then(Path::parent)
        .ok_or(invalid("Missing app bundle"))?;
    let runtime = contents.join("Resources/runtime");
    if runtime.canonicalize()? != runtime {
        return Err(invalid("Linked app runtime"));
    }
    // The receipt is bound at compile time, never inferred from the payload.
    let identity = runtime::verify(&runtime, digest)?;
    let home = env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or(invalid("Missing user home"))?;
    let data = home
        .join("Library/Application Support/org.tablemax.development")
        .join(digest);
    fs::DirBuilder::new()
        .recursive(true)
        .mode(0o700)
        .create(&data)?;
    if data.canonicalize()? != data {
        return Err(invalid("Linked application data"));
    }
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
    let marker = fs::OpenOptions::new()
        .read(true)
        .write(true)
        .open(data.join(".tablemax-tauri-prototype"))?;
    marker
        .try_lock()
        .map_err(|_| invalid("TableMax data directory unavailable or already in use"))?;
    Ok(marker)
}

#[cfg(test)]
mod tests {
    use super::*;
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
