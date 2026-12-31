//! The local DMG installer and every installed host serialize on the same
//! directory inode. Leaving the pending marker blocks replacement after a crash.
use super::invalid;
use std::{
    env,
    ffi::CString,
    fs,
    io::{self, Write},
    os::unix::{
        ffi::OsStrExt,
        fs::{DirBuilderExt, MetadataExt, OpenOptionsExt},
    },
    path::{Path, PathBuf},
};

pub const INSTALLED: bool = option_env!("TABLEMAX_LOCAL_EDITION").is_some();

// A write error must never publish an empty or partial save barrier. A crash
// before the exchange can leave only a staging name, not a false receipt.
fn publish_new(
    path: &Path,
    staging: &Path,
    write: impl FnOnce(&mut fs::File) -> io::Result<()>,
) -> io::Result<()> {
    let suffix = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|_| invalid("Invalid system time"))?
        .as_nanos();
    let temp = staging.join(format!(".tablemax-writing-{}-{suffix}", std::process::id()));
    let from = CString::new(temp.as_os_str().as_bytes())?;
    let to = CString::new(path.as_os_str().as_bytes())?;
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(&temp)?;
    let result = (|| {
        write(&mut file)?;
        file.sync_all()?;
        // Both strings are live NUL-terminated paths on the same volume.
        // RENAME_EXCL rejects a destination that appeared during the write.
        if unsafe { libc::renamex_np(from.as_ptr(), to.as_ptr(), libc::RENAME_EXCL) } != 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    })();
    if result.is_err() {
        if let (Ok(entry), Ok(owned)) = (fs::symlink_metadata(&temp), file.metadata()) {
            if entry.dev() == owned.dev() && entry.ino() == owned.ino() {
                let _ = fs::remove_file(&temp);
            }
        }
    }
    result
}

fn marker_parent(path: &Path) -> io::Result<&Path> {
    path.parent()
        .ok_or_else(|| invalid("Missing marker directory"))
}

fn profile_staging(data: &Path, bundled: bool) -> io::Result<&Path> {
    // A first launch requires a completely empty profile. A killed writer
    // must leave any draft outside it. Only bundled apps own the verified
    // parent created by profile(). Never write above an explicit --data-dir.
    if bundled {
        marker_parent(data)
    } else {
        Ok(data)
    }
}

pub fn write_profile_marker(path: &Path, contents: &[u8]) -> io::Result<()> {
    let data = marker_parent(path)?;
    let staging = profile_staging(data, option_env!("TABLEMAX_BUNDLED_RECEIPT").is_some())?;
    publish_new(path, staging, |file| file.write_all(contents))
}

// Check the parent before creating each child. In particular, do not follow a
// user-created link and only discover the redirection after writing through it.
fn child(parent: &Path, name: &str) -> io::Result<PathBuf> {
    let path = parent.join(name);
    match fs::DirBuilder::new().mode(0o700).create(&path) {
        Ok(()) => (),
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => (),
        Err(error) => return Err(error),
    }
    if !fs::symlink_metadata(&path)?.is_dir() || path.canonicalize()? != path {
        return Err(invalid("Linked application directory"));
    }
    Ok(path)
}

fn support(home: &Path, installed: bool) -> io::Result<PathBuf> {
    if !home.is_absolute() || home.canonicalize()? != home || !home.is_dir() {
        return Err(invalid("Expected a physical user home"));
    }
    let library = child(home, "Library")?;
    let support = child(&library, "Application Support")?;
    if installed {
        child(&support, "org.tablemax.local")
    } else {
        child(&support, "org.tablemax.development")
    }
}

fn root() -> io::Result<PathBuf> {
    let home = env::home_dir().ok_or(invalid("Missing user home"))?;
    support(&home, INSTALLED)
}

pub fn profile(digest: &str) -> io::Result<PathBuf> {
    let base = root()?;
    if INSTALLED {
        child(&child(&base, "Profiles")?, digest)
    } else {
        child(&base, digest)
    }
}

pub struct Session {
    lease: fs::File,
    marker: PathBuf,
    receipt: String,
}

impl Session {
    pub fn acquire() -> io::Result<Option<Self>> {
        if !INSTALLED {
            return Ok(None);
        }
        let digest = option_env!("TABLEMAX_BUNDLED_RECEIPT")
            .ok_or(invalid("Missing local build identity"))?;
        Self::claim(&root()?, digest).map(Some)
    }

    fn claim(base: &Path, digest: &str) -> io::Result<Self> {
        let lease = fs::File::open(base)?;
        lease
            .try_lock()
            .map_err(|_| invalid("Close TableMax or its installer first"))?;
        let session = Self {
            lease,
            marker: base.join(".pending-save"),
            receipt: format!("{digest}\n"),
        };
        session.pending()?;
        Ok(session)
    }

    fn pending(&self) -> io::Result<bool> {
        match fs::symlink_metadata(&self.marker) {
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
            Ok(meta)
                if meta.is_file()
                    && meta.nlink() == 1
                    && meta.len() == self.receipt.len() as u64
                    && fs::read_to_string(&self.marker)? == self.receipt =>
            {
                Ok(true)
            }
            Err(error) => Err(error),
            _ => Err(invalid("Reopen the previous build to finish saving")),
        }
    }

    pub fn begin(&self) -> io::Result<()> {
        if !self.pending()? {
            publish_new(&self.marker, marker_parent(&self.marker)?, |file| {
                file.write_all(self.receipt.as_bytes())
            })?;
            self.lease.sync_all()?;
        }
        Ok(())
    }

    // Only called after the service confirms one drain and exits successfully.
    pub fn drained(&self) -> io::Result<()> {
        if !self.pending()? {
            return Err(invalid("Missing save marker"));
        }
        fs::remove_file(&self.marker)?;
        self.lease.sync_all()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::symlink;

    #[test]
    fn interrupted_first_launch_keeps_managed_profile_empty_and_explicit_paths_scoped() {
        let root = env::temp_dir()
            .canonicalize()
            .unwrap()
            .join(format!("tablemax-first-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let data = child(&root, "new profile").unwrap();
        let marker = data.join(".tablemax-tauri-prototype");
        let staging = profile_staging(&data, true).unwrap();
        assert_eq!(staging, root);
        assert_eq!(profile_staging(&data, false).unwrap(), data);
        assert!(publish_new(&marker, staging, |file| {
            file.write_all(b"Tabl")?;
            assert_eq!(fs::read_dir(&data)?.count(), 0);
            Err(io::Error::from_raw_os_error(libc::ENOSPC))
        })
        .is_err());
        // An unclean exit can leave a draft behind. It is never adopted,
        // replaced, or removed while publishing the new complete marker.
        let orphan = root.join(".tablemax-writing-1-1");
        fs::write(&orphan, b"Tabl").unwrap();
        assert_eq!(fs::read_dir(&data).unwrap().count(), 0);
        publish_new(&marker, staging, |file| file.write_all(b"TableMax")).unwrap();
        assert_eq!(fs::read(&marker).unwrap(), b"TableMax");
        assert_eq!(fs::read(&orphan).unwrap(), b"Tabl");
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn interrupted_pending_write_cannot_block_the_next_launch_or_replace_another_marker() {
        let base = env::temp_dir().join(format!("tablemax-atomic-{}", std::process::id()));
        fs::create_dir(&base).unwrap();
        let session = Session::claim(&base, "same").unwrap();
        let failure = publish_new(&session.marker, &base, |out| {
            out.write_all(b"sa")?;
            Err(io::Error::from_raw_os_error(libc::ENOSPC))
        })
        .unwrap_err();
        assert_eq!(failure.raw_os_error(), Some(libc::ENOSPC));
        assert_eq!(fs::read_dir(&base).unwrap().count(), 0);
        drop(session);
        let session = Session::claim(&base, "same").unwrap();
        session.begin().unwrap();
        assert!(publish_new(&session.marker, &base, |out| out.write_all(b"different")).is_err());
        assert_eq!(fs::read_to_string(&session.marker).unwrap(), "same\n");
        session.drained().unwrap();
        assert_eq!(fs::read_dir(&base).unwrap().count(), 0);
        fs::remove_dir(base).unwrap();
    }

    #[test]
    fn decline_linked_profile_parents_before_writing_any_children() {
        let home = env::temp_dir()
            .canonicalize()
            .unwrap()
            .join(format!("tablemax-home-{}", std::process::id()));
        fs::create_dir(&home).unwrap();
        let other = child(&home, "old files").unwrap();
        symlink(&other, home.join("Library")).unwrap();
        assert!(support(&home, true).is_err());
        assert_eq!(fs::read_dir(&other).unwrap().count(), 0);
        fs::remove_file(home.join("Library")).unwrap();
        assert_ne!(
            support(&home, true).unwrap(),
            support(&home, false).unwrap()
        );
        fs::remove_dir_all(home).unwrap();
    }

    #[test]
    fn only_a_clean_exit_of_the_same_build_releases_the_update_barrier() {
        let base = env::temp_dir().join(format!("tablemax-pending-{}", std::process::id()));
        fs::create_dir(&base).unwrap();
        let session = Session::claim(&base, "first").unwrap();
        assert!(Session::claim(&base, "first").is_err());
        session.begin().unwrap();
        drop(session);
        assert!(Session::claim(&base, "other").is_err());
        let resume = Session::claim(&base, "first").unwrap();
        resume.begin().unwrap();
        resume.drained().unwrap();
        assert!(resume.drained().is_err());
        drop(resume);
        let next = Session::claim(&base, "other").unwrap();
        next.begin().unwrap();
        let original = base.join("original");
        fs::rename(&next.marker, &original).unwrap();
        symlink(&original, &next.marker).unwrap();
        assert!(next.drained().is_err());
        assert_eq!(fs::read_to_string(original).unwrap(), "other\n");
        fs::remove_dir_all(base).unwrap();
    }
}
