use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    io::{self, BufRead, BufReader, Read, Write},
    path::Path,
    process::{Child, ChildStdin, Command, Stdio},
    sync::mpsc::{self, Receiver, RecvTimeoutError, TryRecvError},
    thread,
    time::{Duration, Instant},
};

#[cfg(windows)]
use std::{
    mem::{size_of, zeroed},
    os::windows::{
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
        process::CommandExt,
    },
};

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "kebab-case")]
enum Reply {
    DataReady,
    Ready {
        port: u16,
        #[serde(rename = "hostToken")]
        host_token: String,
    },
    StartupProgress,
    Stopped {
        status: String,
    },
    Error,
}

pub const LAN_PORT: u16 = 38473;

pub struct Ready {
    pub port: u16,
    pub host_token: String,
}

pub struct Service {
    child: Child,
    input: ChildStdin,
    replies: Receiver<io::Result<Reply>>,
    ready_received: bool,
    data_received: bool,
    #[cfg(windows)]
    _job: OwnedHandle,
}

fn failed(reason: &'static str) -> io::Error {
    io::Error::other(reason)
}

fn read_reply(reader: &mut impl BufRead) -> io::Result<Option<Reply>> {
    let mut bytes = Vec::new();
    reader.take(16_385).read_until(b'\n', &mut bytes)?;
    if bytes.is_empty() {
        return Ok(None);
    }
    if bytes.len() > 16_384 || !bytes.ends_with(b"\n") {
        return Err(failed("Invalid service frame boundary"));
    }
    serde_json::from_slice(&bytes)
        .map(Some)
        .map_err(|_| failed("Invalid service reply"))
}

#[cfg(windows)]
fn attach_job(child: &Child) -> io::Result<OwnedHandle> {
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };
    // A start frame is sent only after the child is in the kill-on-close job.
    unsafe {
        let raw = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if raw.is_null() {
            return Err(io::Error::last_os_error());
        }
        let job = OwnedHandle::from_raw_handle(raw);
        let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = zeroed();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        if SetInformationJobObject(
            raw,
            JobObjectExtendedLimitInformation,
            (&limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
            size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        ) == 0
            || AssignProcessToJobObject(raw, child.as_raw_handle()) == 0
        {
            return Err(io::Error::last_os_error());
        }
        Ok(job)
    }
}

impl Service {
    pub fn spawn(
        runtime: &Path,
        data: &Path,
        lan: bool,
        identity: Option<Value>,
    ) -> io::Result<Self> {
        let executable = runtime.join(if cfg!(windows) { "node.exe" } else { "node" });
        let server = runtime.join("server.cjs");
        if !executable.is_file() || !server.is_file() || !runtime.join("web/index.html").is_file() {
            return Err(failed(
                "Runtime is missing Node, service or management page",
            ));
        }
        let mut command = Command::new(executable);
        command
            .arg(server)
            .arg("--desktop-pipe")
            .arg("--desktop-data-ready")
            .current_dir(runtime)
            .env_remove("NODE_OPTIONS")
            .env_remove("NODE_PATH")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        // macOS supplies /var/folders/... via a system symlink. Give the
        // isolated preflight store the physical parent, keeping link checks intact.
        #[cfg(target_os = "macos")]
        {
            command.env("TMPDIR", std::env::temp_dir().canonicalize()?);
            for (name, _) in std::env::vars_os() {
                if name.to_string_lossy().starts_with("TABLEMAX_") {
                    command.env_remove(name);
                }
            }
        }
        #[cfg(windows)]
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        let mut child = command.spawn()?;
        #[cfg(windows)]
        let job = match attach_job(&child) {
            Ok(job) => job,
            Err(error) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(error);
            }
        };
        // Piped handles exist after a successful spawn with the above Stdio configuration.
        let input = child.stdin.take().expect("private input");
        let output = child.stdout.take().expect("private output");
        let (sender, replies) = mpsc::sync_channel(8);
        thread::spawn(move || {
            let mut reader = BufReader::new(output);
            loop {
                let message = match read_reply(&mut reader) {
                    Ok(Some(reply)) => Ok(reply),
                    Ok(None) => break,
                    Err(error) => {
                        let _ = sender.send(Err(error));
                        break;
                    }
                };
                if sender.send(message).is_err() {
                    break;
                }
            }
        });
        let mut service = Self {
            child,
            input,
            replies,
            ready_received: false,
            data_received: false,
            #[cfg(windows)]
            _job: job,
        };
        let mut config = json!({
                "host": if lan { "0.0.0.0" } else { "127.0.0.1" },
                "port": if lan { LAN_PORT } else { 0 },
                "dataDir": data,
                "webDir": runtime.join("web"),
                "gamesDir": data.join("games")
        });
        if let Some(value) = identity {
            config["dataIdentity"] = value;
        }
        service.send(json!({"type":"start","config":config}))?;
        Ok(service)
    }

    fn send(&mut self, message: Value) -> io::Result<()> {
        serde_json::to_writer(&mut self.input, &message)?;
        self.input.write_all(b"\n")?;
        self.input.flush()
    }

    pub fn ready(
        &mut self,
        stop: &Receiver<()>,
        launch: impl FnOnce() -> io::Result<()>,
    ) -> io::Result<Option<Ready>> {
        let result = wait_ready(&self.replies, stop, || {
            self.data_received = true;
            launch()
        })?;
        self.ready_received = result.is_some();
        Ok(result)
    }
}

fn wait_ready(
    replies: &Receiver<io::Result<Reply>>,
    stop: &Receiver<()>,
    launch: impl FnOnce() -> io::Result<()>,
) -> io::Result<Option<Ready>> {
    let mut pending = Some(launch);
    let deadline = Instant::now() + Duration::from_secs(90);
    while Instant::now() < deadline {
        match stop.try_recv() {
            Ok(()) | Err(TryRecvError::Disconnected) => return Ok(None),
            Err(TryRecvError::Empty) => {}
        }
        match replies.recv_timeout(Duration::from_millis(100)) {
            Ok(Ok(Reply::DataReady)) => {
                let open = pending
                    .take()
                    .ok_or_else(|| failed("Duplicate data readiness"))?;
                open()?;
            }
            Ok(Ok(Reply::Ready { port, host_token }))
                if pending.is_none()
                    && port > 0
                    && (32..=128).contains(&host_token.len())
                    && host_token.bytes().all(|byte| byte.is_ascii_hexdigit()) =>
            {
                return Ok(Some(Ready { port, host_token }));
            }
            Ok(Ok(Reply::StartupProgress)) | Err(RecvTimeoutError::Timeout) => {}
            Ok(Err(error)) => return Err(error),
            _ => return Err(failed("Service failed before readiness")),
        }
    }
    Err(failed("Service readiness timed out"))
}

// A single success frame is not enough. Wait for the pipe reader to finish
// and reject late or duplicate frames before checking the child's exit code.
fn wait_drained(
    replies: &Receiver<io::Result<Reply>>,
    mut validated: bool,
    started: bool,
    deadline: Instant,
) -> io::Result<()> {
    let mut drained = false;
    let mut ready = started;
    loop {
        let remaining = deadline.saturating_duration_since(Instant::now());
        if remaining.is_zero() {
            return Err(failed("Service shutdown timed out"));
        }
        match replies.recv_timeout(remaining) {
            Err(RecvTimeoutError::Disconnected) if drained => return Ok(()),
            Ok(Ok(Reply::Stopped { status })) if !drained && status == "drained" => drained = true,
            // Cancellation can overtake frames still in transit at startup.
            Ok(Ok(Reply::StartupProgress)) if !ready && !drained => {}
            Ok(Ok(Reply::DataReady)) if !validated && !drained => validated = true,
            Ok(Ok(Reply::Ready { port, host_token }))
                if !ready
                    && validated
                    && !drained
                    && port > 0
                    && (32..=128).contains(&host_token.len())
                    && host_token.bytes().all(|b| b.is_ascii_hexdigit()) =>
            {
                ready = true
            }
            _ => return Err(failed("Service did not confirm a unique drained shutdown")),
        }
    }
}

impl Service {
    #[cfg(target_os = "macos")]
    pub fn was_ready(&self) -> bool {
        self.ready_received
    }

    pub fn monitor(&mut self, stop: &Receiver<()>, deadline: Option<Instant>) -> io::Result<()> {
        loop {
            if deadline.is_some_and(|deadline| Instant::now() >= deadline) {
                return Err(failed("Management page timed out"));
            }
            match stop.recv_timeout(Duration::from_millis(100)) {
                Ok(()) | Err(RecvTimeoutError::Disconnected) => return Ok(()),
                Err(RecvTimeoutError::Timeout) => {}
            }
            if !matches!(self.replies.try_recv(), Err(TryRecvError::Empty)) {
                return Err(failed(
                    "Unexpected service frame or closed pipe after readiness",
                ));
            }
            if self.child.try_wait()?.is_some() {
                return Err(failed("Service exited unexpectedly"));
            }
        }
    }

    pub fn stop(&mut self) -> io::Result<()> {
        self.send(json!({ "type": "stop" }))?;
        let deadline = Instant::now() + Duration::from_secs(20);
        wait_drained(
            &self.replies,
            self.data_received,
            self.ready_received,
            deadline,
        )?;
        while Instant::now() < deadline {
            if let Some(status) = self.child.try_wait()? {
                return if status.success() {
                    Ok(())
                } else {
                    Err(failed("Service stopped with an error"))
                };
            }
            thread::sleep(Duration::from_millis(25));
        }
        Err(failed("Service did not exit after draining"))
    }
}

impl Drop for Service {
    fn drop(&mut self) {
        if !matches!(self.child.try_wait(), Ok(Some(_))) {
            let _ = self.child.kill();
            let _ = self.child.wait();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ready() -> Reply {
        Reply::Ready {
            port: 38473,
            host_token: "a".repeat(64),
        }
    }

    #[test]
    fn same_pipe_vectors_as_winforms_and_service() {
        let contract: Value = serde_json::from_str(include_str!(
            "../../../../tools/test/support/service-v1.json"
        ))
        .unwrap();
        assert_eq!(contract["version"], 1);
        for case in contract["cases"].as_array().unwrap() {
            let (sender, replies) = mpsc::channel();
            let (_quit, stop) = mpsc::channel();
            for name in ["start", "stop"] {
                for frame in case[name].as_array().unwrap() {
                    let line = format!("{}\n", contract["frames"][frame.as_str().unwrap()]);
                    sender
                        .send(Ok(read_reply(&mut line.as_bytes()).unwrap().unwrap()))
                        .unwrap();
                }
            }
            drop(sender);
            let started = matches!(wait_ready(&replies, &stop, || Ok(())), Ok(Some(_)));
            let confirmed = started
                && wait_drained(
                    &replies,
                    true,
                    true,
                    Instant::now() + Duration::from_secs(1),
                )
                .is_ok()
                && case["exit"] == 0;
            assert_eq!(confirmed, case["expected"] == "drained", "{}", case["mode"]);
        }
    }
    #[test]
    fn cancellation_keeps_the_negotiated_startup_order() {
        for (data_received, frames, ok) in [
            (false, vec![], true),
            (false, vec![Reply::DataReady, ready()], true),
            (false, vec![ready()], false),
            (true, vec![ready()], true),
            (true, vec![Reply::DataReady], false),
            (true, vec![ready(), ready()], false),
        ] {
            let (tx, rx) = mpsc::channel();
            for frame in frames {
                tx.send(Ok(frame)).unwrap();
            }
            tx.send(Ok(Reply::Stopped {
                status: "drained".to_string(),
            }))
            .unwrap();
            drop(tx);
            assert_eq!(
                wait_drained(
                    &rx,
                    data_received,
                    false,
                    Instant::now() + Duration::from_secs(1)
                )
                .is_ok(),
                ok
            );
        }
    }
    #[test]
    fn webview_requires_exactly_one_data_ready_before_ready() {
        for (frames, opened, valid) in [
            (vec![Reply::Error], 0, false),
            (vec![ready()], 0, false),
            (vec![Reply::DataReady, Reply::DataReady], 1, false),
            (
                vec![Reply::StartupProgress, Reply::DataReady, ready()],
                1,
                true,
            ),
        ] {
            let (sender, replies) = mpsc::channel();
            let (_stop, receiver) = mpsc::channel();
            for frame in frames {
                sender.send(Ok(frame)).unwrap();
            }
            drop(sender);
            let mut calls = 0;
            let result = wait_ready(&replies, &receiver, || {
                calls += 1;
                Ok(())
            });
            assert_eq!(matches!(result, Ok(Some(_))), valid);
            assert_eq!(calls, opened);
        }
    }
    #[test]
    fn cancel_before_validation_never_opens_window() {
        let (_tx, rx) = mpsc::channel();
        let (quit, stop) = mpsc::channel();
        quit.send(()).unwrap();
        assert!(wait_ready(&rx, &stop, || panic!()).unwrap().is_none());
    }
    #[test]
    fn reject_unterminated_and_oversized_frames() {
        for mut frame in [&b"{\"type\":\"data-ready\"}"[..], &[b' '; 16_385][..]] {
            assert!(read_reply(&mut frame).is_err());
        }
    }
}
