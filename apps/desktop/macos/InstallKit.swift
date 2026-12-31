// Local Apple Silicon installation only. A valid ad-hoc signature checks the
// package contents but does not establish a publisher or authorize a download.
import CryptoKit
import Darwin
import Foundation
import Security

struct InstallIssue: LocalizedError {
  let message: String
  init(_ message: String) { self.message = message }
  var errorDescription: String? { message }
}

private var files: FileManager { FileManager.default }

private func item(_ url: URL) throws -> stat? {
  var metadata = stat()
  if lstat(url.path, &metadata) == 0 { return metadata }
  if errno == ENOENT { return nil }
  throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO)
}

private func directory(_ url: URL, create: Bool = false) throws {
  if create, try item(url) == nil {
    try files.createDirectory(
      at: url, withIntermediateDirectories: false,
      attributes: [.posixPermissions: 0o700])
  }
  guard let info = try item(url), info.st_mode & S_IFMT == S_IFDIR,
    url.resolvingSymlinksInPath().path == url.path
  else {
    throw InstallIssue("目录不可用或含有链接。请检查 “\(url.lastPathComponent)”。")
  }
}

private func regular(_ url: URL) throws -> Data {
  guard let info = try item(url), info.st_mode & S_IFMT == S_IFREG,
    info.st_nlink == 1
  else {
    throw InstallIssue("文件缺失、被链接或类型异常。请重新取得完整安装包。")
  }
  return try Data(contentsOf: url, options: .mappedIfSafe)
}

private func sha256(_ data: Data) -> String {
  SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
}

struct Edition: Equatable {
  let version: String
  let runtime: String
  let executable: String
  var label: String { "\(version) · \(executable.prefix(8))" }

  func canReplace(_ current: Edition) -> Bool {
    self != current && version.compare(current.version, options: .numeric) != .orderedAscending
  }

  private struct Receipt: Decodable {
    struct Member: Decodable {
      let path: String
      let bytes: Int
      let sha256: String
    }
    let schemaVersion: Int
    let mode: String
    let target: String
    let buildVersion: String
    let variants: [String]
    let files: [Member]
  }

  static func checkSignature(_ root: URL) throws {
    var code: SecStaticCode?
    let flags = SecCSFlags(rawValue: kSecCSStrictValidate | kSecCSCheckNestedCode)
    guard SecStaticCodeCreateWithPath(root as CFURL, [], &code) == errSecSuccess,
      let code, SecStaticCodeCheckValidity(code, flags, nil) == errSecSuccess
    else {
      throw InstallIssue("应用签名校验失败。已停止操作，请保留原应用并检查安装包。")
    }
  }

  static func inspect(_ root: URL) throws -> Edition {
    try directory(root)
    var found = Set<String>()
    var folders = Set<String>()
    func walk(_ path: URL, _ prefix: String) throws {
      for url in try files.contentsOfDirectory(at: path, includingPropertiesForKeys: nil) {
        let name = prefix + url.lastPathComponent
        guard let meta = try item(url) else { throw InstallIssue("应用内容已变化。") }
        switch meta.st_mode & S_IFMT {
        case S_IFDIR:
          folders.insert(name)
          try walk(url, name + "/")
        case S_IFREG where meta.st_nlink == 1:
          guard found.insert(name).inserted else { throw InstallIssue("文件名重复。") }
        default: throw InstallIssue("应用包含链接或未知内容，原件已保留。")
        }
      }
    }
    try walk(root, "")
    let contents = root.appendingPathComponent("Contents")
    let binary = contents.appendingPathComponent("MacOS/TableMax")
    let folder = contents.appendingPathComponent("Resources/runtime")
    let manifest = try regular(folder.appendingPathComponent("runtime-manifest.json"))
    let digest = sha256(manifest)
    let info =
      try PropertyListSerialization.propertyList(
        from: regular(contents.appendingPathComponent("Info.plist")), format: nil
      ) as? [String: Any]
    guard info?["CFBundleIdentifier"] as? String == "org.tablemax.local",
      info?["CFBundleExecutable"] as? String == "TableMax",
      info?["TableMaxInstallFormat"] as? Int == 1,
      info?["TableMaxRuntimeSHA256"] as? String == digest,
      let version = info?["TableMaxBuildVersion"] as? String,
      version.range(of: #"^1\.[0-9]+\.[0-9]+\.[0-9]+$"#, options: .regularExpression) != nil,
      files.isExecutableFile(atPath: binary.path),
      files.isExecutableFile(atPath: folder.appendingPathComponent("node").path)
    else {
      throw InstallIssue("无法确认这个应用属于 TableMax 本地版，原文件未被替换。")
    }
    let receipt = try JSONDecoder().decode(Receipt.self, from: manifest)
    guard receipt.schemaVersion == 2, receipt.buildVersion == version,
      receipt.mode == "development", receipt.target == "darwin-arm64",
      receipt.variants.count == 8, Set(receipt.variants).count == 8
    else {
      throw InstallIssue("此安装包与本机版不匹配，或游戏不完整。")
    }
    var expected: Set<String> = [
      "Contents/Info.plist", "Contents/MacOS/TableMax", "Contents/Resources/TableMax.icns",
      "Contents/_CodeSignature/CodeResources", "Contents/Resources/runtime/runtime-manifest.json",
    ]
    for f in receipt.files {
      let path = "Contents/Resources/runtime/" + f.path
      guard found.contains(path), expected.insert(path).inserted else {
        throw InstallIssue("运行清单与应用内容不一致。")
      }
      let bytes = try regular(root.appendingPathComponent(path))
      guard bytes.count == f.bytes, sha256(bytes) == f.sha256 else {
        throw InstallIssue("运行文件损坏。请重新取得完整安装包。")
      }
    }
    var parents = Set<String>()
    for name in expected {
      var parent = (name as NSString).deletingLastPathComponent
      while !parent.isEmpty {
        parents.insert(parent)
        parent = (parent as NSString).deletingLastPathComponent
      }
    }
    guard expected == found, folders == parents else {
      throw InstallIssue("应用内有陌生文件或缺失内容。为保护原件，已停止操作。")
    }
    try checkSignature(root)
    let host = try regular(binary)
    guard host.starts(with: [0xcf, 0xfa, 0xed, 0xfe, 0x0c, 0, 0, 1]) else {
      throw InstallIssue("需要 Apple 芯片的原生应用。")
    }
    return Edition(version: version, runtime: digest, executable: sha256(host))
  }
}

struct SavedEdition: Equatable {
  let path: URL
  let edition: Edition
}

struct Installation: Equatable {
  let current: Edition?
  let saved: [SavedEdition]
}

struct InstallKit {
  let home: URL
  let source: URL
  let release: Edition
  var applications: URL { home.appendingPathComponent("Applications") }
  var destination: URL { applications.appendingPathComponent("TableMax.app") }
  var support: URL { home.appendingPathComponent("Library/Application Support/org.tablemax.local") }
  var versions: URL { support.appendingPathComponent("Versions") }

  init(home: URL, source: URL) throws {
    self.home = home
    self.source = source
    self.release = try Edition.inspect(source)
  }

  private func checkedPath(_ path: String, create: Bool) throws -> Bool {
    try directory(home)
    var cur = home
    for name in path.split(separator: "/") {
      cur = cur.appendingPathComponent(String(name))
      if !create, try item(cur) == nil { return false }
      try directory(cur, create: create)
    }
    return true
  }

  func state() throws -> Installation {
    var current: Edition?
    if try checkedPath("Applications", create: false), try item(destination) != nil {
      current = try Edition.inspect(destination)
    }
    var saved: [SavedEdition] = []
    if try checkedPath("Library/Application Support/org.tablemax.local/Versions", create: false) {
      for url in try files.contentsOfDirectory(at: versions, includingPropertiesForKeys: nil)
        .sorted(by: { $0.lastPathComponent > $1.lastPathComponent })
      {
        if url.lastPathComponent.range(
          of: #"^TableMax-\d+-[0-9A-F-]{36}\.app$"#, options: .regularExpression) != nil
        {
          saved.append(SavedEdition(path: url, edition: try Edition.inspect(url)))
        }
      }
    }
    return Installation(current: current, saved: saved)
  }

  private func exclusive(_ expected: Installation, _ operation: () throws -> Void) throws {
    _ = try checkedPath("Library/Application Support/org.tablemax.local", create: true)
    let fd = open(support.path, O_DIRECTORY | O_NOFOLLOW | O_RDONLY | O_CLOEXEC)
    guard fd >= 0 else { throw InstallIssue("无法打开应用数据目录。") }
    defer { close(fd) }
    guard flock(fd, LOCK_EX | LOCK_NB) == 0 else {
      throw InstallIssue("TableMax 正在运行或维护中。请先退出，再试一次。")
    }
    guard try item(support.appendingPathComponent(".pending-save")) == nil else {
      throw InstallIssue("上次退出尚未确认保存。请重新打开原版本，正常退出后再试。")
    }
    guard try state() == expected else {
      throw InstallIssue("已安装的内容发生变化，请重新打开安装器。")
    }
    try operation()
  }

  private func move(_ from: URL, _ to: URL, swap: Bool) throws {
    guard renamex_np(from.path, to.path, UInt32(swap ? RENAME_SWAP : RENAME_EXCL)) == 0 else {
      throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO)
    }
  }

  private func activate(_ incoming: URL, edition: Edition, replacing old: Edition?) throws {
    guard try Edition.inspect(incoming) == edition else {
      throw InstallIssue("待安装的应用已被替换。")
    }
    if let old, try Edition.inspect(destination) != old {
      throw InstallIssue("当前应用已变化，取消替换。")
    }
    try move(incoming, destination, swap: old != nil)
    do {
      guard try Edition.inspect(destination) == edition else { throw InstallIssue("安装后检查失败。") }
      if let old, try Edition.inspect(incoming) != old { throw InstallIssue("旧版检查失败。") }
    } catch {
      // The previous bundle remains intact until the exchange is verified.
      try move(destination, incoming, swap: old != nil)
      throw error
    }
  }

  func install(_ expected: Installation) throws {
    try exclusive(expected) {
      if let current = expected.current {
        guard release.version.compare(current.version, options: .numeric) != .orderedAscending
        else {
          throw InstallIssue("本机版本较新。请从保留的旧版本中选择恢复。")
        }
        if release == current { return }
      }
      _ = try checkedPath("Applications", create: true)
      try directory(versions, create: true)
      if let existing = expected.saved.first(where: { $0.edition == release }) {
        try activate(existing.path, edition: release, replacing: expected.current)
        return
      }
      // Never expose a partially copied bundle as a restorable version.
      let uuid = UUID().uuidString
      let scratch = versions.appendingPathComponent(".incoming-" + uuid)
      try files.createDirectory(
        at: scratch, withIntermediateDirectories: false,
        attributes: [.posixPermissions: 0o700])
      defer { try? files.removeItem(at: scratch) }
      let partial = scratch.appendingPathComponent("TableMax.app")
      try files.copyItem(at: source, to: partial)
      guard try Edition.inspect(partial) == release else {
        throw InstallIssue("复制后的程序与安装包不一致。")
      }
      let stage = versions.appendingPathComponent(
        "TableMax-\(Int(Date().timeIntervalSince1970 * 1000))-\(uuid).app")
      try move(partial, stage, swap: false)
      try activate(stage, edition: release, replacing: expected.current)
    }
  }

  func restore(_ backup: SavedEdition, state expected: Installation) throws {
    guard expected.saved.contains(backup) else { throw InstallIssue("请选择已核验的旧版本。") }
    try exclusive(expected) {
      _ = try checkedPath("Applications", create: true)
      try activate(backup.path, edition: backup.edition, replacing: expected.current)
    }
  }

  func uninstall(
    _ expected: Installation, includeSaved: Bool,
    recycle: (URL) throws -> Void = { try files.trashItem(at: $0, resultingItemURL: nil) }
  ) throws {
    try exclusive(expected) {
      if includeSaved {
        for previous in expected.saved { try recycle(previous.path) }
      }
      if expected.current != nil { try recycle(destination) }
    }
  }
}
