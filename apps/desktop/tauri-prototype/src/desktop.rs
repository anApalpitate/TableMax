use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::VecDeque,
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
};
use tauri::{Url, WebviewWindow};

#[cfg(windows)]
mod webview2;
#[cfg(windows)]
pub use webview2::{attach, keep_hidden};
#[cfg(target_os = "macos")]
mod wkwebview;
#[cfg(target_os = "macos")]
pub use wkwebview::attach;

pub const SCRIPT: &str = include_str!("bridge.js");
const CHANNEL: &str = "tablemax-prototype";

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
enum Resolution {
    #[default]
    #[serde(rename = "auto")]
    Auto,
    #[serde(rename = "1280x720")]
    Hd,
    #[serde(rename = "1920x1080")]
    FullHd,
    #[serde(rename = "2560x1440")]
    Qhd,
    #[serde(rename = "3840x2160")]
    Uhd,
}
impl Resolution {
    fn pixels(self) -> Option<(f64, f64)> {
        match self {
            Self::Auto => None,
            Self::Hd => Some((1280., 720.)),
            Self::FullHd => Some((1920., 1080.)),
            Self::Qhd => Some((2560., 1440.)),
            Self::Uhd => Some((3840., 2160.)),
        }
    }
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Preferences {
    resolution: Resolution,
    interface_scale: u16,
}
impl Default for Preferences {
    fn default() -> Self {
        Self {
            resolution: Resolution::Auto,
            interface_scale: 100,
        }
    }
}
impl Preferences {
    fn valid(self) -> bool {
        matches!(self.interface_scale, 100 | 125 | 150)
    }
}

#[derive(Deserialize, Serialize)]
struct Settings {
    version: u8,
    host: Preferences,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Request {
    channel: String,
    id: u32,
    method: String,
    params: Vec<Value>,
}

impl Request {
    fn parse(body: &str) -> Option<Self> {
        if body.len() > 8192 {
            return None;
        }
        let request: Self = serde_json::from_str(body).ok()?;
        (request.channel == CHANNEL && request.id != 0).then_some(request)
    }
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Mode {
    Windowed,
    Borderless,
    Fullscreen,
}

#[derive(Default)]
struct Audio {
    connected: bool,
    played: VecDeque<String>,
}
impl Audio {
    fn claim(&mut self, key: &str) -> bool {
        if !self.connected || self.played.iter().any(|played| played == key) {
            return false;
        }
        if self.played.len() == 256 {
            self.played.pop_front();
        }
        self.played.push_back(key.into());
        true
    }
}

struct Desktop {
    path: PathBuf,
    prefs: Preferences,
    zoom: f64,
    fullscreen_return: Mode,
    audio: Audio,
    interactions: Audio,
}

impl Desktop {
    fn new(data: PathBuf) -> Self {
        let path = data.join("display-settings.json");
        let prefs = fs::read(&path)
            .ok()
            .and_then(|bytes| serde_json::from_slice::<Settings>(&bytes).ok())
            .filter(|settings| matches!(settings.version, 1 | 2) && settings.host.valid())
            .map(|settings| settings.host)
            .unwrap_or_default();
        Self {
            path,
            prefs,
            zoom: 1.,
            fullscreen_return: Mode::Windowed,
            audio: Audio::default(),
            interactions: Audio::default(),
        }
    }

    fn save(&mut self, prefs: Preferences) -> std::io::Result<()> {
        let temp = self
            .path
            .with_extension(format!("{}.tmp", std::process::id()));
        let bytes = serde_json::to_vec(&Settings {
            version: 2,
            host: prefs,
        })?;
        let mut file = OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&temp)?;
        let wrote = file.write_all(&bytes).and_then(|_| file.sync_all());
        drop(file);
        if let Err(error) = wrote.and_then(|_| fs::rename(&temp, &self.path)) {
            let _ = fs::remove_file(temp);
            return Err(error);
        }
        self.prefs = prefs;
        Ok(())
    }

    fn display(&mut self, window: &WebviewWindow) -> tauri::Result<Value> {
        let ratio = window.scale_factor()?;
        let viewport = window.inner_size()?.to_logical::<f64>(ratio);
        let screen = window
            .current_monitor()?
            .map(|monitor| monitor.size().to_logical::<f64>(monitor.scale_factor()))
            .unwrap_or(viewport);
        let (target_width, target_height) = self
            .prefs
            .resolution
            .pixels()
            .map(|(width, height)| (width / ratio, height / ratio))
            .unwrap_or((viewport.width, viewport.height));
        let requested = (target_width / 1920.).min(target_height / 1080.).max(1.)
            * f64::from(self.prefs.interface_scale)
            / 100.;
        let limit = (viewport.width / 1100.).min(viewport.height / 720.).max(1.);
        let zoom = requested.min(limit).min(3.);
        if (self.zoom - zoom).abs() > 1e-9 {
            window.set_zoom(zoom)?;
            self.zoom = zoom;
        }
        Ok(json!({
            "preferences": self.prefs,
            "viewport": { "width": viewport.width, "height": viewport.height },
            "screen": { "width": screen.width, "height": screen.height, "scaleFactor": ratio },
            "zoomFactor": zoom,
            "limited": zoom + 1e-9 < requested
        }))
    }

    fn window(window: &WebviewWindow) -> tauri::Result<Value> {
        let fullscreen = window.is_fullscreen()?;
        let mode = if fullscreen {
            Mode::Fullscreen
        } else if window.is_decorated()? {
            Mode::Windowed
        } else {
            Mode::Borderless
        };
        Ok(json!({"fullscreen": fullscreen, "mode": mode}))
    }

    fn set_mode(&mut self, window: &WebviewWindow, mode: Mode) -> tauri::Result<Value> {
        let fullscreen = window.is_fullscreen()?;
        match mode {
            Mode::Fullscreen if !fullscreen => {
                self.fullscreen_return = if window.is_decorated()? {
                    Mode::Windowed
                } else {
                    Mode::Borderless
                };
                window.set_fullscreen(true)?;
            }
            Mode::Fullscreen => {}
            mode => {
                if fullscreen {
                    window.set_fullscreen(false)?;
                }
                window.set_decorations(matches!(mode, Mode::Windowed))?;
            }
        }
        self.display(window)?;
        Self::window(window)
    }

    fn invoke(
        &mut self,
        window: &WebviewWindow,
        request: &Request,
        current: &Url,
    ) -> Result<Value, &'static str> {
        let native_error = |_| "桌面设置暂不可用。";
        match (request.method.as_str(), request.params.as_slice()) {
            ("display.read", []) => self.display(window).map_err(native_error),
            ("display.update", [value]) => {
                let prefs = serde_json::from_value::<Preferences>(value.clone())
                    .ok()
                    .filter(|prefs| prefs.valid())
                    .ok_or("显示设置无效。")?;
                self.save(prefs).map_err(|_| "显示设置未保存。")?;
                self.display(window).map_err(native_error)
            }
            ("window.read", []) => Self::window(window).map_err(native_error),
            ("window.setMode", [value]) => {
                let mode = serde_json::from_value(value.clone()).map_err(|_| "显示模式无效。")?;
                self.set_mode(window, mode).map_err(native_error)
            }
            ("window.setFullscreen", [Value::Bool(fullscreen)]) => {
                if !fullscreen && !window.is_fullscreen().map_err(native_error)? {
                    return Self::window(window).map_err(native_error);
                }
                self.set_mode(
                    window,
                    if *fullscreen {
                        Mode::Fullscreen
                    } else {
                        self.fullscreen_return
                    },
                )
                .map_err(native_error)
            }
            ("audio.connect", []) if current.path() == "/host/game" => {
                self.audio.connected = true;
                Ok(json!(true))
            }
            ("audio.disconnect", []) => {
                self.audio.connected = false;
                Ok(Value::Null)
            }
            ("audio.claim", [Value::String(key)])
                if current.path() == "/host/game" && valid_audio_key(key) =>
            {
                Ok(json!(self.audio.claim(key)))
            }
            ("interaction-audio.connect", []) => {
                self.interactions.connected = true;
                Ok(json!(true))
            }
            ("interaction-audio.disconnect", []) => {
                self.interactions.connected = false;
                Ok(Value::Null)
            }
            ("interaction-audio.claim", [Value::String(key)]) if valid_audio_key(key) => {
                Ok(json!(self.interactions.claim(key)))
            }
            _ => Err("桌面命令或参数无效。"),
        }
    }
}

fn valid_audio_key(key: &str) -> bool {
    !key.is_empty() && key.encode_utf16().count() <= 240
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_transport_accepts_only_bounded_tagged_requests() {
        let valid =
            r#"{"channel":"tablemax-prototype","id":1,"method":"display.read","params":[]}"#;
        assert!(Request::parse(valid).is_some());
        assert!(Request::parse(&valid.replace("tablemax-prototype", "ipc")).is_none());
        assert!(Request::parse(&valid.replace("\"id\":1", "\"id\":0")).is_none());
        assert!(Request::parse(&format!("{valid}{}", " ".repeat(8192))).is_none());
    }
}
