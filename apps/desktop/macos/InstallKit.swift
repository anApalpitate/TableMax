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

// Foundation may spell /private/tmp as /tmp. Compare physical POSIX paths
// without stripping the prefix or following user-provided directory links.
func physicalDirectory(_ url: URL) -> Bool {
  guard let name = realpath(url.path, nil) else { return false }
  defer { free(name) }
  return String(cString: name) == url.path
}

private func directory(_ url: URL, create: Bool = false) throws {
  if create, try item(url) == nil {
    try files.createDirectory(
      at: url, withIntermediateDirectories: false,
      attributes: [.posixPermissions: 0o700])
  }
  guard let info = try item(url), info.st_mode & S_IFMT == S_IFDIR,
    physicalDirectory(url)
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

private func fileLayout(_ root: URL) throws -> [String: Int64] {
  try directory(root)
  var result = [String: Int64]()
  func walk(_ path: URL, _ prefix: String) throws {
    for url in try files.contentsOfDirectory(at: path, includingPropertiesForKeys: nil) {
      let name = prefix + url.lastPathComponent
      guard let meta = try item(url), result[name] == nil else { throw InstallIssue("应用内容已变化。") }
      switch meta.st_mode & S_IFMT {
      case S_IFDIR:
        result[name] = -1
        try walk(url, name + "/")
      case S_IFREG where meta.st_nlink == 1: result[name] = meta.st_size
      default: throw InstallIssue("应用包含链接或未知内容，原件已保留。")
      }
    }
  }
  try walk(root, "")
  return result
}

private func isBackup(_ name: String) -> Bool {
  guard
    let range = name.range(of: #"^TableMax-\d+-[0-9A-F-]{36}\.app$"#, options: .regularExpression)
  else { return false }
  return range == name.startIndex..<name.endIndex
}

struct Edition: Equatable, Codable {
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
    let layout = try fileLayout(root)
    let found = Set(layout.compactMap { $0.value >= 0 ? $0.key : nil })
    let folders = Set(layout.compactMap { $0.value < 0 ? $0.key : nil })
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
        if isBackup(url.lastPathComponent) {
          saved.append(SavedEdition(path: url, edition: try Edition.inspect(url)))
        }
      }
    }
    return Installation(current: current, saved: saved)
  }

  private func withLease(_ operation: () throws -> Void) throws {
    _ = try checkedPath("Library/Application Support/org.tablemax.local", create: true)
    let fd = open(support.path, O_DIRECTORY | O_NOFOLLOW | O_RDONLY | O_CLOEXEC)
    guard fd >= 0 else { throw InstallIssue("无法打开应用数据目录。") }
    defer { close(fd) }
    guard flock(fd, LOCK_EX | LOCK_NB) == 0 else {
      throw InstallIssue("TableMax 正在运行或维护中。请先退出，再试一次。")
    }
    let pending = support.appendingPathComponent(".pending-save")
    if let record = try item(pending) {
      guard record.st_size == 65, record.st_mode & S_IFMT == S_IFREG, record.st_nlink == 1,
        let digest = String(data: try regular(pending), encoding: .utf8),
        digest.range(of: #"^[a-f0-9]{64}\n$"#, options: .regularExpression) != nil
      else {
        throw InstallIssue("保存标记不完整或已变化。请保留原程序，备份应用数据目录后检查存档。")
      }
      throw InstallIssue("上次退出尚未确认保存。请重新打开原版本，正常退出后再试。")
    }
    try operation()
  }

  // Written and published before moving user-visible files. Only one process
  // holds the support-directory lease. Every backup has an exact identity.
  private enum Intent: Codable {
    case install(new: Edition, prior: Edition?, archive: String, layout: [String: Int64])
    case uninstall(items: [String: Edition])
  }
  private var transaction: URL { support.appendingPathComponent("TableMax 维护中") }
  private var journal: URL { transaction.appendingPathComponent("transaction.json") }
  private var payload: URL { transaction.appendingPathComponent("TableMax.app") }

  private func prepare(_ intent: Intent) throws {
    let dir = support.appendingPathComponent(".preparing-" + UUID().uuidString)
    try files.createDirectory(
      at: dir, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
    let draft = dir.appendingPathComponent("transaction.json")
    do {
      try JSONEncoder().encode(intent).write(to: draft, options: .withoutOverwriting)
      let handle = try FileHandle(forWritingTo: draft)
      try handle.synchronize()
      try handle.close()
      try move(dir, transaction, swap: false)
    } catch {
      try? files.removeItem(at: draft)
      _ = rmdir(dir.path)
      throw error
    }
  }

  private func finish() throws {
    guard try files.contentsOfDirectory(atPath: transaction.path) == ["transaction.json"] else {
      throw InstallIssue("维护目录内有未登记的文件，已保留现场。")
    }
    let retired = support.appendingPathComponent(".finished-" + UUID().uuidString)
    try move(transaction, retired, swap: false)
    try files.removeItem(at: retired.appendingPathComponent("transaction.json"))
    guard rmdir(retired.path) == 0 else { throw InstallIssue("未能收起维护目录。") }
  }

  private func recover() throws {
    guard try item(transaction) != nil else { return }
    try directory(transaction)
    let contents = Set(try files.contentsOfDirectory(atPath: transaction.path))
    guard contents.contains("transaction.json") else {
      throw InstallIssue("维护目录没有有效的操作记录，请先检查目录。")
    }
    let plan = try JSONDecoder().decode(Intent.self, from: regular(journal))
    let pending = contents.subtracting(["transaction.json"])
    switch plan {
    case .install(let new, let prior, let archive, let layout):
      guard isBackup(archive), pending.isSubset(of: ["TableMax.app"]) else {
        throw InstallIssue("上次安装留下了未知内容，原件已保留。")
      }
      if pending.contains("TableMax.app") {
        let current = try state().current
        if current == new, let prior {
          // Power loss just after the swap. The staged item is the only
          // previous version. Publish it as a backup, never discard it.
          guard try Edition.inspect(payload) == prior else {
            throw InstallIssue("旧版本身份不符，已保留维护目录。")
          }
          try directory(versions)
          try move(payload, versions.appendingPathComponent(archive), swap: false)
        } else {
          guard current == prior else { throw InstallIssue("安装位置已变化，请先检查原程序。") }
          // Incomplete copies must be a subset of this exact image. Refuse
          // links and unknown paths. A different or unverified file is kept.
          let partial = try fileLayout(payload)
          for (name, size) in partial {
            guard let expected = layout[name], size == expected || (size >= 0 && size < expected)
            else {
              throw InstallIssue("临时副本中有其他文件，已保留现场。")
            }
          }
          if release == new {
            for (name, size) in partial where size >= 0 {
              let original = try regular(source.appendingPathComponent(name))
              guard original.starts(with: try regular(payload.appendingPathComponent(name))) else {
                throw InstallIssue("临时副本内容已变化，已保留现场。")
              }
            }
          } else {
            guard try Edition.inspect(payload) == new else {
              throw InstallIssue("请用上次的安装包重新打开，以检查中断的副本。")
            }
          }
          try files.removeItem(at: payload)
        }
      }
    case .uninstall(let items):
      guard items["TableMax.app"] != nil,
        items.keys.allSatisfy({ $0 == "TableMax.app" || isBackup($0) }),
        pending.isSubset(of: Set(items.keys))
      else {
        throw InstallIssue("卸载清单不完整，原文件已保留。")
      }
      try directory(applications)
      if items.count > 1 { try directory(versions) }
      // Check every destination before restoring the first item. A new
      // app at any destination is never overwritten by interrupted work.
      for (name, edition) in items {
        let original = name == "TableMax.app" ? destination : versions.appendingPathComponent(name)
        let location = pending.contains(name) ? transaction.appendingPathComponent(name) : original
        if pending.contains(name), try item(original) != nil { throw InstallIssue("恢复位置已被占用。") }
        guard try Edition.inspect(location) == edition else { throw InstallIssue("待恢复程序已变化。") }
      }
      for name in pending.sorted() {
        let original = name == "TableMax.app" ? destination : versions.appendingPathComponent(name)
        try move(transaction.appendingPathComponent(name), original, swap: false)
      }
    }
    try finish()
  }

  func recoverIfNeeded() throws {
    guard try checkedPath("Library/Application Support/org.tablemax.local", create: false),
      try item(transaction) != nil
    else { return }
    try withLease { try recover() }
  }

  private func exclusive(_ expected: Installation, _ operation: () throws -> Void) throws {
    try withLease {
      try recover()
      guard try state() == expected else {
        throw InstallIssue("已安装的内容发生变化，请重新打开安装器。")
      }
      guard try item(applications) == nil || files.isWritableFile(atPath: applications.path) else {
        throw InstallIssue("个人应用程序文件夹不可写，原程序和旧版本均已保留。")
      }
      do { try operation() } catch {
        try recover()
        throw error
      }
    }
  }

  private func move(_ from: URL, _ to: URL, swap: Bool) throws {
    guard renamex_np(from.path, to.path, UInt32(swap ? RENAME_SWAP : RENAME_EXCL)) == 0 else {
      throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO)
    }
  }

  private func requireWritableVersions() throws {
    try directory(versions)
    guard files.isWritableFile(atPath: versions.path) else {
      throw InstallIssue("旧版本文件夹不可写，原程序和旧版本均已保留。")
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
        try requireWritableVersions()
        try activate(existing.path, edition: release, replacing: expected.current)
        return
      }
      if expected.current != nil { try requireWritableVersions() }
      let archive = "TableMax-\(Int(Date().timeIntervalSince1970 * 1000))-\(UUID().uuidString).app"
      try prepare(
        .install(
          new: release, prior: expected.current, archive: archive, layout: fileLayout(source)))
      try files.copyItem(at: source, to: payload)
      try activate(payload, edition: release, replacing: expected.current)
      if let old = expected.current {
        do {
          try move(payload, versions.appendingPathComponent(archive), swap: false)
        } catch {
          // The archive location can become unavailable during the copy.
          // Recheck both identities and put the original back before cleanup.
          try activate(payload, edition: old, replacing: release)
          throw error
        }
      }
      try finish()
    }
  }

  func restore(_ backup: SavedEdition, state expected: Installation) throws {
    guard expected.saved.contains(backup) else { throw InstallIssue("请选择已核验的旧版本。") }
    try exclusive(expected) {
      try requireWritableVersions()
      _ = try checkedPath("Applications", create: true)
      try activate(backup.path, edition: backup.edition, replacing: expected.current)
    }
  }

  func uninstall(
    _ expected: Installation, includeSaved: Bool,
    recycle: (URL) throws -> Void = { try files.trashItem(at: $0, resultingItemURL: nil) }
  ) throws {
    try exclusive(expected) {
      guard let current = expected.current else { throw InstallIssue("未找到已安装的应用。") }
      let older = includeSaved ? expected.saved : []
      if !older.isEmpty { try requireWritableVersions() }
      var items = Dictionary(
        uniqueKeysWithValues: older.map { ($0.path.lastPathComponent, $0.edition) })
      items["TableMax.app"] = current
      try prepare(.uninstall(items: items))
      try move(destination, payload, swap: false)
      for backup in older {
        try move(
          backup.path, transaction.appendingPathComponent(backup.path.lastPathComponent),
          swap: false)
      }
      // One reversible operation for the entire set, after every move succeeds.
      try recycle(transaction)
      guard try item(transaction) == nil else { throw InstallIssue("未能将程序移到废纸篓。") }
    }
  }
}
