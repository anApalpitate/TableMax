use super::{Desktop, Request};
use block2::{DynBlock, RcBlock};
use objc2::{
    define_class, msg_send,
    rc::Retained,
    runtime::{AnyObject, NSObject, ProtocolObject},
    DeclaredClass, MainThreadOnly,
};
use objc2_foundation::{ns_string, MainThreadMarker, NSError, NSObjectProtocol, NSString, NSURL};
use objc2_web_kit::{
    WKContentWorld, WKScriptMessage, WKScriptMessageHandlerWithReply, WKUserContentController,
    WKWebView,
};
use std::{
    cell::RefCell,
    path::PathBuf,
    ptr,
    rc::Rc,
    sync::{
        atomic::{AtomicU16, Ordering},
        mpsc::Sender,
        Arc,
    },
};
use tauri::{Url, WebviewWindow};

type Reply = DynBlock<dyn Fn(*mut AnyObject, *mut NSString)>;

struct HandlerState {
    window: WebviewWindow,
    native_view: *const WKWebView,
    port: Arc<AtomicU16>,
    desktop: Rc<RefCell<Desktop>>,
}

define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[ivars = HandlerState]
    struct TableMaxDesktopMessageHandler;

    unsafe impl NSObjectProtocol for TableMaxDesktopMessageHandler {}

    unsafe impl WKScriptMessageHandlerWithReply for TableMaxDesktopMessageHandler {
        #[unsafe(method(userContentController:didReceiveScriptMessage:replyHandler:))]
        fn receive(
            this: &TableMaxDesktopMessageHandler,
            _controller: &WKUserContentController,
            message: &WKScriptMessage,
            reply: &Reply,
        ) {
            this.dispatch(message, reply);
        }
    }
);

fn address(url: &NSURL) -> Option<Url> {
    let address = url.absoluteString()?;
    Url::parse(&address.to_string()).ok()
}

fn reject(reply: &Reply, reason: &str) {
    let message = NSString::from_str(reason);
    reply.call((ptr::null_mut(), Retained::as_ptr(&message).cast_mut()));
}

impl TableMaxDesktopMessageHandler {
    fn dispatch(&self, message: &WKScriptMessage, reply: &Reply) {
        let state = self.ivars();
        let port = state.port.load(Ordering::Acquire);
        let frame = unsafe { message.frameInfo() };
        let Some(webview) = (unsafe { message.webView() }) else {
            return reject(reply, "桌面请求来源无效。");
        };
        if Retained::as_ptr(&webview) != state.native_view
            || !unsafe { frame.isMainFrame() }
            || !unsafe { frame.request().URL() }
                .and_then(|url| address(&url))
                .is_some_and(|url| crate::management_page(&url, port))
            || !unsafe { webview.URL() }
                .and_then(|url| address(&url))
                .is_some_and(|url| crate::management_page(&url, port))
        {
            return reject(reply, "桌面请求来源无效。");
        }

        let body = unsafe { message.body() };
        let Some(request) = body
            .downcast_ref::<NSString>()
            .and_then(|body| Request::parse(&body.to_string()))
        else {
            return reject(reply, "桌面请求参数无效。");
        };

        let native_reply = reply.copy();
        let window = state.window.clone();
        let desktop = Rc::clone(&state.desktop);
        let completion = RcBlock::new(move |result: *mut AnyObject, error: *mut NSError| {
            // WebKit supplies an Objective-C value valid for the duration of its completion.
            let url = unsafe { result.as_ref() }
                .and_then(|value| value.downcast_ref::<NSString>())
                .and_then(|value| Url::parse(&value.to_string()).ok());
            let Some(url) = url.filter(|url| error.is_null() && crate::management_page(url, port))
            else {
                return reject(&native_reply, "桌面请求来源无效。");
            };
            let Ok(mut desktop) = desktop.try_borrow_mut() else {
                return reject(&native_reply, "桌面设置暂不可用。");
            };
            match desktop.invoke(&window, &request, &url) {
                Ok(result) => {
                    let encoded = NSString::from_str(&result.to_string());
                    native_reply.call((
                        Retained::as_ptr(&encoded).cast_mut().cast(),
                        ptr::null_mut(),
                    ));
                }
                Err(reason) => reject(&native_reply, reason),
            }
        });
        // A pushState can outpace the native URL. Read the live top-level document
        // just before applying an operation, without returning its fragment.
        unsafe {
            webview.evaluateJavaScript_completionHandler(
                ns_string!("location.origin + location.pathname"),
                Some(&completion),
            );
        }
    }
}

pub fn attach(
    window: WebviewWindow,
    port: Arc<AtomicU16>,
    data: PathBuf,
    ready: Sender<std::io::Result<WebviewWindow>>,
) -> tauri::Result<()> {
    window.clone().with_webview(move |platform| {
        let register = || -> std::io::Result<()> {
            let main = MainThreadMarker::new()
                .ok_or_else(|| std::io::Error::other("WKWebView requires the main thread"))?;
            // Tauri passes a live WKWebView* to this callback on the main thread.
            let webview = unsafe { platform.inner().cast::<WKWebView>().as_ref() }
                .ok_or_else(|| std::io::Error::other("Missing WKWebView handle"))?;
            let handler = main
                .alloc::<TableMaxDesktopMessageHandler>()
                .set_ivars(HandlerState {
                    window: window.clone(),
                    native_view: ptr::from_ref(webview),
                    port,
                    desktop: Rc::new(RefCell::new(Desktop::new(data))),
                });
            let handler: Retained<TableMaxDesktopMessageHandler> =
                unsafe { msg_send![super(handler), init] };
            unsafe {
                webview
                    .configuration()
                    .userContentController()
                    .addScriptMessageHandlerWithReply_contentWorld_name(
                        ProtocolObject::from_ref(&*handler),
                        &WKContentWorld::pageWorld(main),
                        ns_string!("tablemaxDesktop"),
                    );
            }
            Ok(())
        };
        let _ = ready.send(register().map(|_| window));
    })
}
