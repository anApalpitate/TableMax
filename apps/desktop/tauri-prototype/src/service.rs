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

pub struct Ready {
    pub port: u16,
    pub host_token: String,
}

pub struct Service {
    child: Child,
    input: ChildStdin,
    replies: Receiver<io::Result<Reply>>,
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
    pub fn spawn(runtime: &Path, data: &Path, lan: bool) -> io::Result<Self> {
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
            .current_dir(runtime)
            .env_remove("NODE_OPTIONS")
            .env_remove("NODE_PATH")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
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
            #[cfg(windows)]
            _job: job,
        };
        service.send(json!({
            "type": "start",
            "config": {
                "host": if lan { "0.0.0.0" } else { "127.0.0.1" },
                "port": if lan { 38473 } else { 0 },
                "dataDir": data,
                "webDir": runtime.join("web"),
                "gamesDir": data.join("games")
            }
        }))?;
        Ok(service)
    }

    fn send(&mut self, message: Value) -> io::Result<()> {
        serde_json::to_writer(&mut self.input, &message)?;
        self.input.write_all(b"\n")?;
        self.input.flush()
    }

    pub fn ready(&self, stop: &Receiver<()>) -> io::Result<Option<Ready>> {
        let deadline = Instant::now() + Duration::from_secs(90);
        while Instant::now() < deadline {
            match stop.try_recv() {
                Ok(()) | Err(TryRecvError::Disconnected) => return Ok(None),
                Err(TryRecvError::Empty) => {}
            }
            match self.replies.recv_timeout(Duration::from_millis(100)) {
                Ok(Ok(Reply::Ready { port, host_token }))
                    if port > 0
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

    pub fn monitor(&mut self, stop: &Receiver<()>, deadline: Option<Instant>) -> io::Result<()> {
        loop {
            if deadline.is_some_and(|deadline| Instant::now() >= deadline) {
                return Ok(());
            }
            match stop.recv_timeout(Duration::from_millis(100)) {
                Ok(()) | Err(RecvTimeoutError::Disconnected) => return Ok(()),
                Err(RecvTimeoutError::Timeout) => {}
            }
            if self.child.try_wait()?.is_some() {
                return Err(failed("Service exited unexpectedly"));
            }
        }
    }

    pub fn stop(&mut self) -> io::Result<()> {
        self.send(json!({ "type": "stop" }))?;
        let deadline = Instant::now() + Duration::from_secs(20);
        loop {
            let reply = self
                .replies
                .recv_timeout(deadline.saturating_duration_since(Instant::now()));
            match reply {
                Ok(Ok(Reply::Stopped { status })) if status == "drained" => break,
                Ok(Ok(Reply::StartupProgress | Reply::Ready { .. })) => continue,
                _ => return Err(failed("Service did not confirm a drained shutdown")),
            }
        }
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
