//! Runs only on the Tauri main thread after the service data gate.
#[cfg(any(windows, target_os = "macos"))]
use super::desktop;
use super::{
    bootstrap_page, management_page, OnlineAction, BRIDGE_RESULT, HIDDEN_MEASUREMENT, ONLINE_TITLE,
};
#[cfg(windows)]
use super::{test_cdp_port, WINDOWS_STARTUP};
use std::{
    io,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicU16, Ordering},
        mpsc, Arc,
    },
    time::Instant,
};
#[cfg(windows)]
use tauri::Url;
use tauri::{
    webview::{NewWindowResponse, PageLoadEvent},
    WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

pub(super) struct ManagementWindow {
    pub app: tauri::AppHandle,
    pub service_port: Arc<AtomicU16>,
    pub data: PathBuf,
    pub hidden: bool,
    pub online_action: OnlineAction,
    pub start: Instant,
    pub bridge_script: String,
    pub bridge_passed: Arc<AtomicBool>,
    pub can_exit: Arc<AtomicBool>,
    pub stop: mpsc::SyncSender<()>,
    pub created: mpsc::Sender<io::Result<tauri::WebviewWindow>>,
}
impl ManagementWindow {
    pub fn open(self) -> Result<(), Box<dyn std::error::Error>> {
        let Self {
            app: window_app,
            service_port,
            data,
            hidden,
            online_action,
            start,
            bridge_script,
            bridge_passed,
            can_exit: can_exit_on_close,
            stop: stop_on_close,
            created: window_created,
        } = self;
        let stop_after_load = stop_on_close.clone();
        let port_for_navigation = Arc::clone(&service_port);
        let port_for_load = Arc::clone(&service_port);
        let port_for_ready = Arc::clone(&service_port);
        let loaded = AtomicBool::new(false);
        let online = AtomicBool::new(false);
        #[cfg(windows)]
        let cdp = test_cdp_port(hidden)?;
        #[cfg(not(windows))]
        let cdp: Option<u16> = None;
        let (width, height) = if cdp.is_some() {
            (1440., 960.)
        } else {
            (1080., 800.)
        };
        // Start WebView2 without a provisional HTTP origin. Only the
        // exact blank document gets the startup text, never a subframe.
        #[cfg(windows)]
        let initial = WebviewUrl::External(Url::parse("about:blank")?);
        #[cfg(not(windows))]
        let initial = WebviewUrl::App("index.html".into());
        let builder = WebviewWindowBuilder::new(&window_app, "management", initial)
            .title(
                if cfg!(target_os = "macos") && option_env!("TABLEMAX_LOCAL_EDITION").is_some() {
                    "TableMax"
                } else if cfg!(target_os = "macos") {
                    "TableMax Dev"
                } else {
                    "TableMax 原型"
                },
            )
            .inner_size(width, height)
            .visible(!hidden)
            .focused(!hidden)
            .on_navigation(move |url| {
                let port = port_for_navigation.load(Ordering::Acquire);
                management_page(url, port) || (port == 0 && bootstrap_page(url))
            })
            .on_new_window(|_, _| NewWindowResponse::Deny)
            .on_page_load(move |_view, payload| {
                if matches!(payload.event(), PageLoadEvent::Finished)
                    && management_page(payload.url(), port_for_load.load(Ordering::Acquire))
                    && !loaded.swap(true, Ordering::AcqRel)
                {
                    println!("webview-loaded-ms={}", start.elapsed().as_millis());
                    #[cfg(target_os = "macos")]
                    if hidden {
                        let _ = _view.eval_with_callback(
                            "document.visibilityState === 'visible'",
                            |value| {
                                println!("webview-visible={}", value == "true");
                            },
                        );
                    }
                }
            })
            .on_document_title_changed(move |view, title| {
                if !view
                    .url()
                    .is_ok_and(|url| management_page(&url, port_for_ready.load(Ordering::Acquire)))
                {
                    return;
                }
                if title == ONLINE_TITLE && !online.swap(true, Ordering::AcqRel) {
                    println!("management-online-ms={}", start.elapsed().as_millis());
                    if online_action == OnlineAction::Exit {
                        let _ = stop_after_load.try_send(());
                    } else if online_action.verifies() && view.eval(&bridge_script).is_err() {
                        eprintln!("bridge-probe=dispatch-failed");
                        let _ = stop_after_load.try_send(());
                    }
                } else if online_action.verifies() && online.load(Ordering::Acquire) {
                    match title.strip_prefix(BRIDGE_RESULT) {
                        Some(result)
                            if online_action == OnlineAction::VerifyTable
                                && result.strip_prefix("table-").is_some_and(|id| {
                                    !id.is_empty()
                                        && id.len() <= 63
                                        && id.bytes().all(|b| b.is_ascii_lowercase() || b == b'-')
                                }) =>
                        {
                            bridge_passed.store(true, Ordering::Release);
                            println!("table-probe={}", &result[6..]);
                            let _ = stop_after_load.try_send(());
                        }
                        Some("passed") if online_action.bridge() => {
                            bridge_passed.store(true, Ordering::Release);
                            println!("bridge-probe=passed");
                            let _ = stop_after_load.try_send(());
                        }
                        Some(
                            "display" | "window" | "audio" | "frame" | "route" | "decode"
                            | "invitation" | "graphics" | "scene",
                        ) => {
                            println!("bridge-probe={}", &title[BRIDGE_RESULT.len()..]);
                            let _ = stop_after_load.try_send(());
                        }
                        Some(issue)
                            if issue.split_once('-').is_some_and(|(kind, index)| {
                                matches!(kind, "decode" | "fetch") && index.parse::<u16>().is_ok()
                            }) =>
                        {
                            println!("bridge-probe={issue}");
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
        #[cfg(target_os = "macos")]
        if hidden {
            // An ordered-out WKWebView suspends foreground room sync and
            // rendering. Order the test window without focus or mouse input.
            use objc2::{msg_send, runtime::AnyObject};
            let native = window.ns_window()?.cast::<AnyObject>();
            unsafe {
                let _: () = msg_send![native, setIgnoresMouseEvents: true];
                let _: () = msg_send![native, setAlphaValue: 0.001_f64];
                let _: () = msg_send![native, orderFront: std::ptr::null::<AnyObject>()];
                let ignores: bool = msg_send![native, ignoresMouseEvents];
                let key: bool = msg_send![native, isKeyWindow];
                println!("native-ignores-mouse={ignores}");
                println!("native-key-window={key}");
                if !ignores || key {
                    return Err(super::invalid("Test window may intercept input").into());
                }
            }
        }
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
    }
}
