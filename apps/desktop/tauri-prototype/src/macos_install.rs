//! The local DMG installer and every installed host serialize on the same
//! directory inode. Leaving the pending marker blocks replacement after a crash.
use super::invalid;
use std::{
    env, fs,
    io::{self, Write},
    os::unix::fs::{DirBuilderExt, MetadataExt},
    path::{Path, PathBuf},
};

pub const INSTALLED: bool = option_env!("TABLEMAX_LOCAL_EDITION").is_some();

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
            let mut file = fs::File::create_new(&self.marker)?;
            file.write_all(self.receipt.as_bytes())?;
            file.sync_all()?;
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
