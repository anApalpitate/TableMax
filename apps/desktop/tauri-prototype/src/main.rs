#[cfg(any(windows, target_os = "macos"))]
mod desktop;
mod service;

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
use tauri::{
    webview::{NewWindowResponse, PageLoadEvent},
    RunEvent, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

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
}

fn invalid(reason: &'static str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, reason)
}

fn options() -> io::Result<Options> {
    let mut args = env::args_os().skip(1);
    let (mut runtime, mut data) = (None, None);
    let (mut lan, mut hidden) = (false, false);
    let mut online_action = OnlineAction::KeepOpen;
    while let Some(argument) = args.next() {
        match argument.to_str() {
            Some("--runtime") if runtime.is_none() => runtime = args.next().map(PathBuf::from),
            Some("--data-dir") if data.is_none() => data = args.next().map(PathBuf::from),
            Some("--lan") if !lan => lan = true,
            Some("--hidden") if !hidden => hidden = true,
            Some("--exit-after-online") if online_action == OnlineAction::KeepOpen => {
                online_action = OnlineAction::Exit;
            }
            Some("--verify-bridge")
                if cfg!(debug_assertions) && online_action == OnlineAction::KeepOpen =>
            {
                online_action = OnlineAction::VerifyBridge;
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
    if online_action != OnlineAction::KeepOpen && !hidden {
        return Err(invalid("Automated prototype checks require --hidden"));
    }
    let runtime = fs::canonicalize(runtime)?;
    if !runtime.is_dir() {
        return Err(invalid("Runtime must be a directory"));
    }
    let data = isolate_data(&data, &runtime, online_action == OnlineAction::VerifyBridge)?;
    Ok(Options {
        runtime,
        data,
        lan,
        hidden,
        online_action,
    })
}

fn isolate_data(path: &Path, runtime: &Path, require_empty: bool) -> io::Result<PathBuf> {
    let data = fs::canonicalize(path)?;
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
        use std::io::Write;
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&marker)?
            .write_all(PURPOSE.as_bytes())?;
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
    let options = match options() {
        Ok(options) => options,
        Err(error) => {
            eprintln!("TableMax prototype: {error}");
            std::process::exit(2);
        }
    };
    let start = Instant::now();
    let service_port = Arc::new(AtomicU16::new(0));
    let can_exit = Arc::new(AtomicBool::new(false));
    let bridge_passed = Arc::new(AtomicBool::new(false));
    let (stop, receive_stop) = mpsc::sync_channel(1);
    let stop_on_close = stop.clone();
    let stop_after_load = stop.clone();
    let can_exit_on_close = Arc::clone(&can_exit);
    let can_exit_from_worker = Arc::clone(&can_exit);
    let app = tauri::Builder::default()
        .setup(move |app| {
            let (window_created, receive_window) =
                mpsc::channel::<io::Result<tauri::WebviewWindow>>();
            let handle = app.handle().clone();
            let Options {
                runtime,
                data,
                lan,
                hidden,
                online_action,
            } = options;
            let service_data = data.clone();
            let port_for_worker = Arc::clone(&service_port);
            let bridge_result = Arc::clone(&bridge_passed);
            let window_app = handle.clone();
            let open_window = move || -> Result<(), Box<dyn std::error::Error>> {
            let port_for_navigation = Arc::clone(&service_port);
            let port_for_load = Arc::clone(&service_port);
            let port_for_ready = Arc::clone(&service_port);
            let loaded = AtomicBool::new(false);
            let online = AtomicBool::new(false);
            #[cfg(windows)]
            let cdp = test_cdp_port(hidden)?;
            #[cfg(not(windows))]
            let cdp: Option<u16> = None;
            let (width, height) = if cdp.is_some() { (1440., 960.) } else { (1080., 800.) };
            // Start WebView2 without a provisional HTTP origin. Only the
            // exact blank document gets the startup text, never a subframe.
            #[cfg(windows)]
            let initial = WebviewUrl::External(Url::parse("about:blank")?);
            #[cfg(not(windows))]
            let initial = WebviewUrl::App("index.html".into());
            let builder =
                WebviewWindowBuilder::new(&window_app, "management", initial)
                    .title("TableMax 原型")
                    .inner_size(width, height)
                    .visible(!hidden)
                    .focused(!hidden)
                    .on_navigation(move |url| {
                        let port = port_for_navigation.load(Ordering::Acquire);
                        management_page(url, port) || (port == 0 && bootstrap_page(url))
                    })
                    .on_new_window(|_, _| NewWindowResponse::Deny)
                    .on_page_load(move |_, payload| {
                        if matches!(payload.event(), PageLoadEvent::Finished)
                            && management_page(payload.url(), port_for_load.load(Ordering::Acquire))
                            && !loaded.swap(true, Ordering::AcqRel)
                        {
                            println!("webview-loaded-ms={}", start.elapsed().as_millis());
                        }
                    })
                    .on_document_title_changed(move |view, title| {
                        if !view.url().is_ok_and(|url| {
                            management_page(&url, port_for_ready.load(Ordering::Acquire))
                        }) {
                            return;
                        }
                        if title == ONLINE_TITLE && !online.swap(true, Ordering::AcqRel) {
                            println!("management-online-ms={}", start.elapsed().as_millis());
                            if online_action == OnlineAction::Exit {
                                let _ = stop_after_load.try_send(());
                            } else if online_action == OnlineAction::VerifyBridge
                                && view.eval(BRIDGE_PROBE).is_err()
                            {
                                eprintln!("bridge-probe=dispatch-failed");
                                let _ = stop_after_load.try_send(());
                            }
                        } else if online_action == OnlineAction::VerifyBridge
                            && online.load(Ordering::Acquire)
                        {
                            match title.strip_prefix(BRIDGE_RESULT) {
                                Some("passed") => {
                                    bridge_passed.store(true, Ordering::Release);
                                    println!("bridge-probe=passed");
                                    let _ = stop_after_load.try_send(());
                                }
                                Some("display" | "window" | "audio" | "frame" | "route") => {
                                    println!("bridge-probe={}", &title[BRIDGE_RESULT.len()..]);
                                    let _ = stop_after_load.try_send(());
                                }
                                _ => {}
                            }
                        }
                    });
            let builder = if hidden {
                builder.initialization_script(HIDDEN_MEASUREMENT)
            } else {
                builder
            };
            #[cfg(any(windows, target_os = "macos"))]
            let builder = builder.initialization_script(desktop::SCRIPT);
            #[cfg(windows)]
            let builder = {
                if hidden {
                    let args = cdp.map_or_else(|| "--mute-audio".to_string(), |port| format!(
                        "--mute-audio --remote-debugging-address=127.0.0.1 --remote-debugging-port={port}"
                    ));
                    builder.additional_browser_args(&args)
                } else {
                    builder
                }
            };
            #[cfg(windows)]
            let builder = builder.data_directory(data.join("webview"));
            #[cfg(target_os = "macos")]
            let builder = builder.incognito(true);
            let window = builder.build()?;
            // WebView2 can already have a blank document before load
            // handlers are attached. Don't wait for a navigation event or
            // for the status callback before starting the management page.
            #[cfg(windows)]
            window.eval_with_callback(WINDOWS_STARTUP, move |result| {
                if hidden && result == "true" {
                    println!("bootstrap-status-ms={}", start.elapsed().as_millis());
                }
            })?;
            #[cfg(windows)]
            if hidden {
                desktop::keep_hidden(&window)?;
            }
            println!("window-created-ms={}", start.elapsed().as_millis());
            window.on_window_event(move |event| {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    if !can_exit_on_close.load(Ordering::Acquire) {
                        api.prevent_close();
                        if hidden {
                            println!("close-requested-ms={}", start.elapsed().as_millis());
                        }
                        let _ = stop_on_close.try_send(());
                    }
                }
            });

            #[cfg(windows)]
            desktop::attach(window, service_port, data, window_created, hidden)?;
            #[cfg(target_os = "macos")]
            desktop::attach(window, service_port, data, window_created)?;
            #[cfg(not(any(windows, target_os = "macos")))]
            let _ = window_created.send(Ok(window));
                Ok(())
            };
            thread::spawn(move || {
                let result: io::Result<()> = (|| {
                    let service_start = Instant::now();
                    let mut service = Service::spawn(&runtime, &service_data, lan)?;
                    // Never initialize a persistent profile on a rejected data root.
                    // The main loop remains responsive to quit during validation.
                    let launch = || {
                        handle.run_on_main_thread(move || {
                            if open_window().is_err() {
                                eprintln!("Management window initialization failed");
                            }
                        }).map_err(|_| invalid("Window dispatcher unavailable"))
                    };
                    if let Some(ready) = service.ready(&receive_stop, launch)? {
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
                                Err(mpsc::RecvTimeoutError::Timeout) if Instant::now() < deadline => continue,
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
                            let deadline = (online_action != OnlineAction::KeepOpen)
                                .then(|| Instant::now() + Duration::from_secs(30));
                            if let Err(error) = service.monitor(&receive_stop, deadline) {
                                service.stop()?;
                                return Err(error);
                            }
                        }
                    }
                    service.stop()?;
                    println!("service-stopped=drained");
                    if hidden {
                        println!("service-drained-ms={}", start.elapsed().as_millis());
                    }
                    if online_action == OnlineAction::VerifyBridge
                        && !bridge_result.load(Ordering::Acquire)
                    {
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
