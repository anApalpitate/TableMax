//! Dock Quit and normal system termination go through AppKit, outside the
//! window and menu handlers. Defer that request while the private pipe drains.
use crate::invalid;
use dispatch2::DispatchQueue;
use objc2::{
    define_class, msg_send,
    rc::Retained,
    runtime::{AnyObject, NSObject, ProtocolObject, Sel},
    DefinedClass, MainThreadMarker, MainThreadOnly,
};
use objc2_app_kit::{NSApplication, NSApplicationDelegate, NSApplicationTerminateReply as Reply};
use objc2_foundation::NSObjectProtocol;
use std::{
    cell::{Cell, OnceCell},
    io,
    sync::mpsc::SyncSender,
};

struct State {
    original: Retained<ProtocolObject<dyn NSApplicationDelegate>>,
    stop: SyncSender<()>,
    waiting: Cell<bool>,
    finished: Cell<bool>,
}

define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[ivars = State]
    struct TableMaxApplicationDelegate;

    unsafe impl NSObjectProtocol for TableMaxApplicationDelegate {
        #[unsafe(method(respondsToSelector:))]
        fn responds(&self, selector: Sel) -> bool {
            let own: bool = unsafe { msg_send![super(self), respondsToSelector: selector] };
            own || self.ivars().original.respondsToSelector(selector)
        }
    }

    impl TableMaxApplicationDelegate {
        // Keep every other callback on Tao's own retained delegate. NSApp
        // holds its delegate weakly, the main-thread cell retains this proxy.
        #[unsafe(method(forwardingTargetForSelector:))]
        fn forward(&self, _selector: Sel) -> *mut AnyObject {
            Retained::as_ptr(&self.ivars().original).cast_mut().cast()
        }
    }

    unsafe impl NSApplicationDelegate for TableMaxApplicationDelegate {
        #[unsafe(method(applicationShouldTerminate:))]
        fn should_terminate(&self, _app: &NSApplication) -> Reply {
            let state = self.ivars();
            if state.finished.get() { return Reply::TerminateNow; }
            if !state.waiting.replace(true) {
                let _ = state.stop.try_send(());
            }
            Reply::TerminateLater
        }
    }
);

thread_local! {
    static DELEGATE: OnceCell<Retained<TableMaxApplicationDelegate>> = const { OnceCell::new() };
}

pub fn attach(stop: SyncSender<()>) -> io::Result<()> {
    let mtm = MainThreadMarker::new().ok_or(invalid("Application setup off main thread"))?;
    let app = NSApplication::sharedApplication(mtm);
    let original = app
        .delegate()
        .ok_or(invalid("Missing application delegate"))?;
    let proxy = TableMaxApplicationDelegate::alloc(mtm).set_ivars(State {
        original,
        stop,
        waiting: Cell::new(false),
        finished: Cell::new(false),
    });
    let proxy: Retained<TableMaxApplicationDelegate> = unsafe { msg_send![super(proxy), init] };
    DELEGATE.with(|slot| {
        slot.set(proxy)
            .map_err(|_| invalid("Duplicate application delegate"))?;
        app.setDelegate(Some(ProtocolObject::from_ref(&**slot.get().unwrap())));
        Ok(())
    })
}

pub fn finish(handle: tauri::AppHandle, code: i32) {
    // An AppKit deferred quit uses a modal run loop. Dispatch on the native
    // main queue, which can reply even when Tao is not dispatching app events.
    DispatchQueue::main().exec_async(move || {
        DELEGATE.with(|slot| {
            if let Some(proxy) = slot.get() {
                let state = proxy.ivars();
                state.finished.set(true);
                if state.waiting.replace(false) {
                    let app = NSApplication::sharedApplication(proxy.mtm());
                    app.replyToApplicationShouldTerminate(code == 0);
                }
            }
        });
        handle.exit(code);
    });
}
