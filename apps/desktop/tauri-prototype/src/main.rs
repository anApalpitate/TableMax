#[cfg(any(windows, target_os = "macos"))]
mod desktop;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "macos")]
mod macos_install;
#[cfg(target_os = "macos")]
mod macos_quit;
mod runtime;
mod service;
mod window;

use service::Service;
use std::{
    env, fs, io,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU16, Ordering},
        mpsc, Arc,
    },
    thread,
    time::{Duration, Instant},
};
use tauri::{RunEvent, Url};

const ONLINE_TITLE: &str = "TableMax prototype online";
const BRIDGE_RESULT: &str = "TableMax prototype bridge:";
const BRIDGE_PROBE: &str = include_str!("verify-bridge.js");
#[cfg(windows)]
const WINDOWS_STARTUP: &str = r#"
  (() => {
    if (window !== window.top || location.href !== 'about:blank' || !document.body) return false;
    document.documentElement.lang = 'zh-CN';
    const main = document.createElement('main');
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = '正在启动 TableMax 服务…';
    main.append(message);
    document.body.replaceChildren(main);
    document.title = 'TableMax';
    return message.isConnected && !window.tablemaxDisplay;
  })()
"#;
const HIDDEN_MEASUREMENT: &str = r#"
  if (window === window.top && location.hostname === '127.0.0.1' && location.pathname === '/host') {
    localStorage.setItem('tablemax-sound-muted', 'true');
    const report = () => {
      if (!document.querySelector('.connection.online')) return;
      observer.disconnect();
      document.title = 'TableMax prototype online';
    };
    const observer = new MutationObserver(report);
    observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    report();
  }
"#;

struct Options {
    identity: Option<serde_json::Value>,
    stop_on_eof: bool,
    runtime: PathBuf,
    data: PathBuf,
    lan: bool,
    hidden: bool,
    online_action: OnlineAction,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum OnlineAction {
    KeepOpen,
    Exit,
    VerifyBridge,
    VerifyInvitation,
    VerifyTable,
}
impl OnlineAction {
    fn verifies(self) -> bool {
        self.bridge() || self == Self::VerifyTable
    }
    fn bridge(self) -> bool {
        matches!(self, Self::VerifyBridge | Self::VerifyInvitation)
    }
}

fn invalid(reason: &'static str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, reason)
}

fn options() -> io::Result<Options> {
    #[cfg(target_os = "macos")]
    if let Some(digest) = option_env!("TABLEMAX_BUNDLED_RECEIPT") {
        return macos::bundled(digest);
    }
    let mut args = env::args_os().skip(1);
    let (mut runtime, mut data) = (None, None);
    let mut digest = None;
    let mut stop_on_eof = false;
    let (mut lan, mut hidden) = (false, false);
    let mut online_action = OnlineAction::KeepOpen;
    while let Some(argument) = args.next() {
        match argument.to_str() {
            Some("--runtime") if runtime.is_none() => runtime = args.next().map(PathBuf::from),
            Some("--data-dir") if data.is_none() => data = args.next().map(PathBuf::from),
            Some("--lan") if !lan => lan = true,
            Some("--stop-on-eof") if !stop_on_eof => stop_on_eof = true,
            Some("--runtime-sha256") if digest.is_none() => {
                digest = Some(
                    args.next()
                        .and_then(|arg| arg.into_string().ok())
                        .ok_or(invalid("Missing runtime receipt"))?,
                );
            }
            Some("--hidden") if !hidden => hidden = true,
            Some("--exit-after-online") if online_action == OnlineAction::KeepOpen => {
                online_action = OnlineAction::Exit;
            }
            #[cfg(all(target_os = "macos", debug_assertions))]
            Some("--verify-table") if online_action == OnlineAction::KeepOpen => {
                online_action = OnlineAction::VerifyTable;
            }
            Some("--verify-bridge")
                if cfg!(debug_assertions) && online_action == OnlineAction::KeepOpen =>
            {
                online_action = OnlineAction::VerifyBridge;
            }
            Some("--verify-invitation")
                if cfg!(debug_assertions) && online_action == OnlineAction::KeepOpen =>
            {
                online_action = OnlineAction::VerifyInvitation;
            }
            _ => return Err(invalid("Unknown or repeated Tauri prototype argument")),
        }
    }
    let runtime = runtime.ok_or(invalid("--runtime requires a staged runtime directory"))?;
    let data = data.ok_or(invalid(
        "--data-dir requires an isolated prototype directory",
    ))?;
    if lan && hidden {
        return Err(invalid("Hidden measurements use loopback only"));
    }
    #[cfg(target_os = "macos")]
    if lan {
        macos::check_lan(service::LAN_PORT)?;
    }
    if online_action != OnlineAction::KeepOpen && !hidden {
        return Err(invalid("Automated prototype checks require --hidden"));
    }
    let physical = fs::canonicalize(&runtime)?;
    #[cfg(target_os = "macos")]
    if physical != std::path::absolute(&runtime)? {
        return Err(invalid("Linked runtime directory"));
    }
    let runtime = physical;
    if !runtime.is_dir() {
        return Err(invalid("Runtime must be a directory"));
    }
    let identity = match digest {
        Some(value) => Some(runtime::verify(&runtime, &value)?),
        None if cfg!(target_os = "macos") => {
            return Err(invalid(
                "Expected --runtime-sha256 from the Mac staging command",
            ))
        }
        None => None,
    };
    if online_action == OnlineAction::VerifyTable && !data.join("room.sqlite").is_file() {
        return Err(invalid("Expected a prepared table"));
    }
    let data = isolate_data(&data, &runtime, online_action.bridge())?;
    Ok(Options {
        identity,
        stop_on_eof,
        runtime,
        data,
        lan,
        hidden,
        online_action,
    })
}

fn isolate_data(path: &Path, runtime: &Path, require_empty: bool) -> io::Result<PathBuf> {
    let data = fs::canonicalize(path)?;
    #[cfg(target_os = "macos")]
    if data != std::path::absolute(path)? {
        return Err(invalid("Linked data directory"));
    }
    if data.starts_with(runtime) || runtime.starts_with(&data) {
        return Err(invalid(
            "Runtime and prototype data directories must be separate",
        ));
    }
    if require_empty && fs::read_dir(&data)?.next().is_some() {
        return Err(invalid(
            "Bridge verification requires an empty data directory",
        ));
    }
    let marker = data.join(".tablemax-tauri-prototype");
    const PURPOSE: &str = "TableMax Tauri prototype data v1\n";
    if !marker.exists() {
        if fs::read_dir(&data)?.next().is_some() {
            return Err(invalid(
                "Use a new directory or an existing prototype data directory",
            ));
        }
        #[cfg(target_os = "macos")]
        macos_install::write_profile_marker(&marker, PURPOSE.as_bytes())?;
        #[cfg(not(target_os = "macos"))]
        {
            use std::io::Write;
            fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&marker)?
                .write_all(PURPOSE.as_bytes())?;
        }
    }
    if fs::symlink_metadata(&marker)?.is_symlink() || fs::read_to_string(marker)? != PURPOSE {
        return Err(invalid("Invalid prototype data directory marker"));
    }
    Ok(data)
}

fn management_page(url: &Url, port: u16) -> bool {
    port != 0
        && url.scheme() == "http"
        && url.host_str() == Some("127.0.0.1")
        && url.port() == Some(port)
        && url.username().is_empty()
        && url.password().is_none()
        && matches!(url.path(), "/host" | "/host/game")
}

#[cfg(windows)]
fn bootstrap_page(url: &Url) -> bool {
    url.as_str() == "about:blank"
}

#[cfg(not(windows))]
fn bootstrap_page(url: &Url) -> bool {
    matches!(
        (url.scheme(), url.host_str()),
        ("tauri", Some("localhost")) | ("http", Some("tauri.localhost"))
    ) && matches!(url.path(), "/" | "/index.html")
        && url.username().is_empty()
        && url.password().is_none()
        && url.query().is_none()
        && url.fragment().is_none()
}

#[cfg(windows)]
fn test_cdp_port(hidden: bool) -> io::Result<Option<u16>> {
    cfg!(debug_assertions)
        .then(|| env::var_os("TABLEMAX_TAURI_TEST_CDP_PORT"))
        .flatten()
        .map(|port| {
            port.to_str()
                .and_then(|port| port.parse::<u16>().ok())
                .filter(|port| hidden && *port > 1023)
                .ok_or(invalid(
                    "Invalid WebView2 test port for a hidden debug window",
                ))
        })
        .transpose()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(windows)]
    #[test]
    fn only_the_empty_document_can_bootstrap_and_it_has_no_management_access() {
        let blank = Url::parse("about:blank").unwrap();
        assert!(bootstrap_page(&blank));
        assert!(!management_page(&blank, 38473));
        for address in [
            "about:blank#host=example",
            "about:blank?next=host",
            "about:srcdoc",
            "http://tauri.localhost/",
            "http://127.0.0.1:38473/host",
        ] {
            assert!(!bootstrap_page(&Url::parse(address).unwrap()));
        }
    }

    #[test]
    fn navigation_is_limited_to_the_current_loopback_management_routes() {
        for allowed in [
            "http://127.0.0.1:38473/host",
            "http://127.0.0.1:38473/host/game",
        ] {
            assert!(management_page(&Url::parse(allowed).unwrap(), 38473));
        }
        for denied in [
            "http://127.0.0.1:38474/host",
            "http://localhost:38473/host",
            "http://127.0.0.1:38473/player",
            "http://user@127.0.0.1:38473/host",
            "https://127.0.0.1:38473/host",
            "http://127.0.0.1:38473/host/unrecognized",
        ] {
            assert!(!management_page(&Url::parse(denied).unwrap(), 38473));
        }
        assert!(!management_page(
            &Url::parse("http://127.0.0.1:38473/host").unwrap(),
            0
        ));
    }
}

fn main() {
    #[cfg(target_os = "macos")]
    if macos_install::INSTALLED && env::args_os().skip(1).eq(["--verify-bundle"]) {
        macos::inspect_installed().unwrap_or_else(|error| {
            eprintln!("TableMax: {error}");
            std::process::exit(2);
        });
        return;
    }
    #[cfg(target_os = "macos")]
    let install = macos_install::Session::acquire().unwrap_or_else(|error| {
        eprintln!("TableMax: {error}");
        std::process::exit(2);
    });
    let options = match options() {
        Ok(options) => options,
        Err(error) => {
            eprintln!("TableMax prototype: {error}");
            std::process::exit(2);
        }
    };
    #[cfg(target_os = "macos")]
    let _profile_lock = macos::lock(&options.data).unwrap_or_else(|error| {
        eprintln!("TableMax: {error}");
        std::process::exit(2);
    });
    let start = Instant::now();
    let service_port = Arc::new(AtomicU16::new(0));
    let can_exit = Arc::new(AtomicBool::new(false));
    let bridge_passed = Arc::new(AtomicBool::new(false));
    let (stop, receive_stop) = mpsc::sync_channel(1);
    if options.stop_on_eof {
        let launcher = stop.clone();
        thread::spawn(move || {
            let mut byte = [0; 1];
            let _ = io::Read::read(&mut io::stdin(), &mut byte);
            let _ = launcher.try_send(());
        });
    }
    let stop_on_close = stop.clone();
    let can_exit_on_close = Arc::clone(&can_exit);
    let can_exit_from_worker = Arc::clone(&can_exit);
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = {
        let quit = stop.clone();
        builder
            .activate_ignoring_other_apps(!options.hidden)
            .menu(macos::menu)
            .on_menu_event(move |_, event| {
                if event.id() == "tablemax-quit" {
                    let _ = quit.try_send(());
                }
            })
    };
    let app = builder
        .setup(move |app| {
            #[cfg(target_os = "macos")]
            macos_quit::attach(stop_on_close.clone())?;
            let (window_created, receive_window) =
                mpsc::channel::<io::Result<tauri::WebviewWindow>>();
            let handle = app.handle().clone();
            let Options {
                identity,
                stop_on_eof: _,
                runtime,
                data,
                lan,
                hidden,
                online_action,
            } = options;
            let service_data = data.clone();
            let port_for_worker = Arc::clone(&service_port);
            let bridge_result = Arc::clone(&bridge_passed);
            let bridge_script = format!(
                "((verifyInvitation)=>{{ {BRIDGE_PROBE} }})({})",
                online_action == OnlineAction::VerifyInvitation
            );
            #[cfg(all(target_os = "macos", debug_assertions))]
            let bridge_script = if online_action.bridge() {
                let files = runtime::probe_media(&runtime)?;
                println!("media-probe-files={}", files.len());
                format!(
                    "((mediaFiles) => {{ {bridge_script} }})({})",
                    serde_json::to_string(&files)?
                )
            } else if online_action == OnlineAction::VerifyTable {
                include_str!("../../../../tools/test/desktop/verify-wk-table.js").to_owned()
            } else {
                bridge_script
            };
            let window = window::ManagementWindow {
                bridge_script,
                app: handle.clone(),
                service_port,
                data,
                hidden,
                online_action,
                start,
                bridge_passed,
                can_exit: can_exit_on_close,
                stop: stop_on_close,
                created: window_created,
            };
            thread::spawn(move || {
                let result: io::Result<()> = (|| {
                    let service_start = Instant::now();
                    let mut service = Service::spawn(&runtime, &service_data, lan, identity)?;
                    // Never initialize a persistent profile on a rejected data root.
                    // The main loop remains responsive to quit during validation.
                    let launch = || {
                        handle
                            .run_on_main_thread(move || {
                                if window.open().is_err() {
                                    eprintln!("Management window initialization failed");
                                }
                            })
                            .map_err(|_| invalid("Window dispatcher unavailable"))
                    };
                    if let Some(ready) = service.ready(&receive_stop, launch)? {
                        #[cfg(target_os = "macos")]
                        if let Some(session) = &install {
                            if let Err(error) = session.begin() {
                                service.stop()?;
                                return Err(error);
                            }
                        }
                        println!(
                            "service-ready-ms={} port={}",
                            service_start.elapsed().as_millis(),
                            ready.port
                        );
                        let deadline = Instant::now() + Duration::from_secs(30);
                        let opened = loop {
                            if !matches!(receive_stop.try_recv(), Err(mpsc::TryRecvError::Empty)) {
                                break None;
                            }
                            match receive_window.recv_timeout(Duration::from_millis(100)) {
                                Ok(Ok(window)) => break Some(window),
                                Err(mpsc::RecvTimeoutError::Timeout)
                                    if Instant::now() < deadline =>
                                {
                                    continue
                                }
                                other => {
                                    service.stop()?;
                                    return Err(match other {
                                        Ok(Err(error)) => error,
                                        _ => invalid("Management window unavailable"),
                                    });
                                }
                            }
                        };
                        if let Some(window) = opened {
                            port_for_worker.store(ready.port, Ordering::Release);
                            let mut url =
                                Url::parse(&format!("http://127.0.0.1:{}/host", ready.port))
                                    .map_err(|_| invalid("Invalid management route"))?;
                            url.set_fragment(Some(&format!("host={}", ready.host_token)));
                            if window.navigate(url).is_err() {
                                service.stop()?;
                                return Err(invalid("Management window navigation failed"));
                            }
                            let deadline = match online_action {
                                OnlineAction::KeepOpen => None,
                                OnlineAction::VerifyTable => {
                                    Some(Instant::now() + Duration::from_secs(80))
                                }
                                _ => Some(Instant::now() + Duration::from_secs(30)),
                            };
                            if let Err(error) = service.monitor(&receive_stop, deadline) {
                                service.stop()?;
                                return Err(error);
                            }
                        }
                    }
                    service.stop()?;
                    #[cfg(target_os = "macos")]
                    if let Some(session) = &install {
                        if service.was_ready() {
                            session.drained()?;
                        }
                    }
                    println!("service-stopped=drained");
                    if hidden {
                        println!("service-drained-ms={}", start.elapsed().as_millis());
                    }
                    if online_action.verifies() && !bridge_result.load(Ordering::Acquire) {
                        return Err(invalid("Bridge verification failed or timed out"));
                    }
                    Ok(())
                })();
                let code = match result {
                    Ok(()) => 0,
                    Err(error) => {
                        eprintln!("TableMax prototype: {error}");
                        1
                    }
                };
                can_exit_from_worker.store(true, Ordering::Release);
                if hidden {
                    println!("exit-requested-ms={}", start.elapsed().as_millis());
                }
                #[cfg(target_os = "macos")]
                macos_quit::finish(handle, code);
                #[cfg(not(target_os = "macos"))]
                handle.exit(code);
            });
            Ok(())
        })
        .build(tauri::generate_context!());
    match app {
        Ok(app) => app.run(move |_, event| {
            if let RunEvent::ExitRequested { api, .. } = event {
                if !can_exit.load(Ordering::Acquire) {
                    api.prevent_exit();
                    let _ = stop.try_send(());
                }
            }
        }),
        Err(error) => {
            eprintln!("Tauri failed to initialize: {error}");
            std::process::exit(1);
        }
    }
}
