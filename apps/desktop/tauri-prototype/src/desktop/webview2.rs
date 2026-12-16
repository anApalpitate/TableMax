use super::{Desktop, Request, CHANNEL};
use serde_json::json;
use std::{
    cell::RefCell,
    path::PathBuf,
    rc::Rc,
    sync::{
        atomic::{AtomicU16, Ordering},
        mpsc::Sender,
        Arc,
    },
};
use tauri::{Url, WebviewWindow};
use webview2_com::{
    CoTaskMemPWSTR, ExecuteScriptCompletedHandler,
    Microsoft::Web::WebView2::Win32::ICoreWebView2_8, WebMessageReceivedEventHandler,
};
use windows_core::{Interface, HSTRING, PWSTR};
use windows_sys::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    UI::{
        Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
        WindowsAndMessaging::{
            SWP_HIDEWINDOW, SWP_NOACTIVATE, SWP_SHOWWINDOW, WINDOWPOS, WM_NCDESTROY,
            WM_WINDOWPOSCHANGING,
        },
    },
};

const HIDDEN_SUBCLASS: usize = 1;

pub fn keep_hidden(window: &WebviewWindow) -> tauri::Result<()> {
    let hwnd = window.hwnd()?.0;
    if unsafe { SetWindowSubclass(hwnd, Some(preserve_hidden), HIDDEN_SUBCLASS, 0) } == 0 {
        return Err(std::io::Error::last_os_error().into());
    }
    Ok(())
}

unsafe extern "system" fn preserve_hidden(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    id: usize,
    _: usize,
) -> LRESULT {
    if message == WM_WINDOWPOSCHANGING {
        // SetWindowPlacement during fullscreen restoration can show and
        // activate a hidden window without updating Tao's visibility state.
        if let Some(position) = (lparam as *mut WINDOWPOS).as_mut() {
            position.flags = (position.flags & !SWP_SHOWWINDOW) | SWP_HIDEWINDOW | SWP_NOACTIVATE;
        }
    } else if message == WM_NCDESTROY {
        RemoveWindowSubclass(hwnd, Some(preserve_hidden), id);
    }
    DefSubclassProc(hwnd, message, wparam, lparam)
}

pub fn attach(
    window: WebviewWindow,
    port: Arc<AtomicU16>,
    data: PathBuf,
    ready: Sender<std::io::Result<WebviewWindow>>,
    hidden: bool,
) -> tauri::Result<()> {
    window.clone().with_webview(move |platform| {
        // The bootstrap document contains only text. Verify native muting
        // before allowing the worker to navigate to the management page.
        if hidden {
            let controller = platform.controller();
            let muted = unsafe {
                controller.CoreWebView2().and_then(|core| {
                    let audio = core.cast::<ICoreWebView2_8>()?;
                    audio.SetIsMuted(true)?;
                    let mut actual = Default::default();
                    audio.IsMuted(&mut actual)?;
                    Ok(actual.as_bool())
                })
            };
            if !matches!(muted, Ok(true)) {
                let _ = ready.send(Err(std::io::Error::other("Hidden WebView2 mute not confirmed")));
                return;
            }
            println!("controller-muted=true");
            let mut visible = Default::default();
            if unsafe { controller.IsVisible(&mut visible) }.is_ok() {
                println!("controller-visible={}", visible.as_bool());
            }
        }
        let view = window.clone();
        let state = Rc::new(RefCell::new(Desktop::new(data)));
        let registration = unsafe {
            platform.controller().CoreWebView2().and_then(|core| {
                let mut token = 0;
                core.add_WebMessageReceived(
                    &WebMessageReceivedEventHandler::create(Box::new(move |sender, args| {
                        let (Some(core), Some(args)) = (sender, args) else {
                            return Ok(());
                        };
                        let allowed_port = port.load(Ordering::Acquire);
                        let mut source = PWSTR::null();
                        let mut current = PWSTR::null();
                        args.Source(&mut source)?;
                        let source = CoTaskMemPWSTR::from(source);
                        core.Source(&mut current)?;
                        let current = CoTaskMemPWSTR::from(current);
                        let (Ok(source), Ok(current)) = (
                            Url::parse(&source.to_string()),
                            Url::parse(&current.to_string()),
                        ) else {
                            return Ok(());
                        };
                        if !crate::management_page(&source, allowed_port)
                            || !crate::management_page(&current, allowed_port)
                        {
                            return Ok(());
                        }
                        let mut body = PWSTR::null();
                        if args.TryGetWebMessageAsString(&mut body).is_err() {
                            return Ok(());
                        }
                        let body = CoTaskMemPWSTR::from(body).to_string();
                        let Some(request) = Request::parse(&body) else {
                            return Ok(());
                        };
                        // Native URLs can lag a same-document History API change.
                        // ExecuteScript runs in the live top-level document.
                        let response = core.clone();
                        let view = view.clone();
                        let state = Rc::clone(&state);
                        core.ExecuteScript(
                            &HSTRING::from("location.origin + location.pathname"),
                            &ExecuteScriptCompletedHandler::create(Box::new(move |status, value| {
                                status?;
                                let Ok(url) = serde_json::from_str::<Url>(&value) else {
                                    return Ok(());
                                };
                                if !crate::management_page(&url, allowed_port) {
                                    return Ok(());
                                }
                                let Ok(mut state) = state.try_borrow_mut() else {
                                    return Ok(());
                                };
                                let reply = match state.invoke(&view, &request, &url) {
                                    Ok(result) => json!({"channel": CHANNEL, "id": request.id, "result": result}),
                                    Err(error) => json!({"channel": CHANNEL, "id": request.id, "error": error}),
                                };
                                response.PostWebMessageAsJson(&HSTRING::from(reply.to_string()))
                            })),
                        )
                    })),
                    &mut token,
                )
            })
        };
        let _ = ready.send(
            registration
                .map(|_| window)
                .map_err(|_| std::io::Error::other("Could not register the WebView2 bridge")),
        );
    })
}
