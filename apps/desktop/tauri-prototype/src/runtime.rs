//! The digest comes from the build/transfer receipt, never from the directory
//! being measured. The Node service independently checks game signatures.
use crate::invalid;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{collections::HashMap, fs, io, path::Path};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Manifest {
    schema_version: u32,
    target: String,
    mode: String,
    build_version: String,
    files: Vec<Member>,
}

#[derive(Deserialize)]
struct Member {
    path: String,
    bytes: u64,
    sha256: String,
}

fn check_members(
    dir: &Path,
    prefix: &str,
    expected: &mut HashMap<String, Member>,
) -> io::Result<()> {
    for item in fs::read_dir(dir)? {
        let item = item?;
        let name = item
            .file_name()
            .into_string()
            .map_err(|_| invalid("Invalid runtime filename"))?;
        let key = format!("{prefix}{name}");
        let kind = item.file_type()?;
        if kind.is_dir() {
            let child_prefix = format!("{key}/");
            if !expected.keys().any(|name| name.starts_with(&child_prefix)) {
                return Err(invalid("Unexpected runtime directory"));
            }
            check_members(&item.path(), &child_prefix, expected)?;
        } else if !kind.is_file() {
            return Err(invalid("Linked or special runtime member"));
        } else if key != "runtime-manifest.json" {
            #[cfg(target_os = "macos")]
            {
                use std::os::unix::fs::MetadataExt;
                let metadata = item.metadata()?;
                if metadata.nlink() != 1 || (key == "node" && metadata.mode() & 0o111 == 0) {
                    return Err(invalid("Linked runtime file or non-executable Node"));
                }
            }
            let member = expected
                .remove(&key)
                .ok_or(invalid("Unexpected runtime member"))?;
            let mut file = fs::File::open(item.path())?;
            let mut hash = Sha256::new();
            if io::copy(&mut file, &mut hash)? != member.bytes
                || format!("{:x}", hash.finalize()) != member.sha256
            {
                return Err(invalid("Damaged runtime member"));
            }
        }
    }
    Ok(())
}

pub fn verify(dir: &Path, digest: &str) -> io::Result<serde_json::Value> {
    let proof = dir.join("runtime-manifest.json");
    if !fs::symlink_metadata(&proof)?.is_file() {
        return Err(invalid("Expected an ordinary runtime manifest"));
    }
    #[cfg(target_os = "macos")]
    if std::os::unix::fs::MetadataExt::nlink(&fs::symlink_metadata(&proof)?) != 1 {
        return Err(invalid("Linked runtime manifest"));
    }
    let raw = fs::read(proof)?;
    if format!("{:x}", Sha256::digest(&raw)) != digest {
        return Err(invalid("Runtime receipt does not match"));
    }
    let manifest: Manifest = serde_json::from_slice(&raw)?;
    if manifest.target != "darwin-arm64" || manifest.schema_version != 2 {
        return Err(invalid("Expected an Apple Silicon runtime"));
    }
    let mut expected = HashMap::new();
    for member in manifest.files {
        if expected.insert(member.path.clone(), member).is_some() {
            return Err(invalid("Duplicate runtime member"));
        }
    }
    let dev = expected.contains_key(".tablemax-development.json");
    let games = expected.contains_key("modules.json");
    let signed = expected
        .keys()
        .any(|key| key.starts_with("preinstalled-games/"));
    match manifest.mode.as_str() {
        "development" if dev && games && !signed => (),
        "signed" if !dev && !games && signed => (),
        _ => return Err(invalid("Mixed runtime modes")),
    }
    if ![
        "node",
        "server.cjs",
        "server.cjs.br",
        "bot-worker.cjs",
        "web/index.html",
        "Node-LICENSE.txt",
    ]
    .iter()
    .all(|name| expected.contains_key(*name))
    {
        return Err(invalid("Incomplete desktop runtime"));
    }
    check_members(dir, "", &mut expected)?;
    if !expected.is_empty() {
        return Err(invalid("Missing runtime members"));
    }
    Ok(serde_json::json!({"buildVersion":manifest.build_version,"buildSha256":digest}))
}

#[cfg(all(target_os = "macos", debug_assertions))]
pub fn probe_media(dir: &Path) -> io::Result<Vec<String>> {
    let manifest: Manifest = serde_json::from_slice(&fs::read(dir.join("runtime-manifest.json"))?)?;
    let paths: Vec<_> = manifest
        .files
        .iter()
        .filter_map(|member| {
            let name = member.path.strip_prefix("web/")?;
            (name.ends_with(".mp3") || name.ends_with(".flac")).then(|| format!("/{name}"))
        })
        .collect();
    if paths.is_empty() {
        return Err(invalid("Missing desktop audio samples"));
    }
    Ok(paths)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn verifies_transfer_receipt_and_rejects_extra_files() {
        let dir = std::env::temp_dir().join(format!("tablemax-mac-check-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        fs::create_dir(dir.join("web")).unwrap();
        let mut files = Vec::new();
        for name in [
            "node",
            "server.cjs",
            "server.cjs.br",
            "bot-worker.cjs",
            "web/index.html",
            "Node-LICENSE.txt",
            "modules.json",
            ".tablemax-development.json",
        ] {
            fs::write(dir.join(name), b"x").unwrap();
            files.push(serde_json::json!({"path":name,"bytes":1,"sha256":format!("{:x}",Sha256::digest(b"x"))}));
        }
        let raw=serde_json::to_vec(&serde_json::json!({"schemaVersion":2,"mode":"development","buildVersion":"1.0.9.4","target":"darwin-arm64","files":files})).unwrap();
        let digest = format!("{:x}", Sha256::digest(&raw));
        fs::write(dir.join("runtime-manifest.json"), raw).unwrap();
        #[cfg(target_os = "macos")]
        {
            use std::os::unix::fs::PermissionsExt;
            let node = dir.join("node");
            fs::set_permissions(&node, fs::Permissions::from_mode(0o600)).unwrap();
            assert!(verify(&dir, &digest).is_err());
            fs::set_permissions(&node, fs::Permissions::from_mode(0o700)).unwrap();
            let linked = dir.with_extension("link");
            fs::hard_link(&node, &linked).unwrap();
            assert!(verify(&dir, &digest).is_err());
            fs::remove_file(linked).unwrap();
        }
        assert!(verify(&dir, "bad").is_err());
        assert!(verify(&dir, &digest).is_ok());
        fs::create_dir(dir.join("empty")).unwrap();
        assert!(verify(&dir, &digest).is_err());
        fs::remove_dir(dir.join("empty")).unwrap();
        fs::write(dir.join("unknown"), b"x").unwrap();
        assert!(verify(&dir, &digest).is_err());
        fs::remove_file(dir.join("unknown")).unwrap();
        fs::write(dir.join("node"), b"y").unwrap();
        assert!(verify(&dir, &digest).is_err());
        fs::remove_dir_all(dir).unwrap();
    }
}
