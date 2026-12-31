import Darwin
// Compiled separately from the installer. Only the task's new fixture home
// and its own recycling directory are used. Never launch a supplied payload.
import Foundation

private func check(_ condition: @autoclosure () throws -> Bool, _ label: String) throws {
  guard try condition() else { throw InstallIssue("检查失败 " + label) }
}

private func denied(_ label: String, _ attempt: () throws -> Void) throws {
  do { try attempt() } catch { return }
  throw InstallIssue("未阻止 " + label)
}

@main enum CheckInstallation {
  static func main() {
    do {
      let args = CommandLine.arguments
      guard (3...4).contains(args.count) else { throw InstallIssue("需要测试目录和已挂载的应用。") }
      let base = URL(fileURLWithPath: args[1], isDirectory: true)
      let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        .appendingPathComponent("tmp/mac-").path
      guard base.path.hasPrefix(root), physicalDirectory(base) else {
        throw InstallIssue("仅在 Mac 任务内进行安装检查。")
      }
      let fm = FileManager.default
      let home = base.appendingPathComponent("安装 验证-" + UUID().uuidString)
      try fm.createDirectory(at: home, withIntermediateDirectories: false)
      defer { try? fm.removeItem(at: home) }
      let kit = try InstallKit(home: home, source: URL(fileURLWithPath: args[2]))
      let initial = try kit.state()
      let unrelated = home.appendingPathComponent("保留文件")
      let bytes = Data("fixture".utf8)
      try bytes.write(to: unrelated)
      try fm.createSymbolicLink(at: kit.applications, withDestinationURL: home)
      try denied("链接重定向") { try kit.install(initial) }
      try fm.removeItem(at: kit.applications)
      try fm.createDirectory(at: kit.applications, withIntermediateDirectories: false)
      try bytes.write(to: kit.destination)
      try denied("同名文件") { try kit.install(initial) }
      try check(Data(contentsOf: kit.destination) == bytes, "同名文件保全")
      try fm.removeItem(at: kit.destination)
      // Restrict only this disposable account's empty Applications folder.
      if geteuid() != 0 {
        try check(chmod(kit.applications.path, 0o500) == 0, "只读测试目录")
        defer { _ = chmod(kit.applications.path, 0o700) }
        try denied("安装到只读应用目录") { try kit.install(initial) }
        try check(kit.state() == initial, "失败的新装不能生成旧版本")
      }
      try kit.install(initial)
      let installed = try kit.state()
      try check(installed.current == kit.release && installed.saved.isEmpty, "完整安装")
      try denied("旧预览") { try kit.install(initial) }
      try kit.install(installed)
      try check(kit.state() == installed, "重复安装")
      let settings = kit.support.appendingPathComponent("保留的局")
      try bytes.write(to: settings)
      let pending = kit.support.appendingPathComponent(".pending-save")
      try Data().write(to: pending)
      try denied("损坏的保存标记") { try kit.install(installed) }
      try check(Data(contentsOf: pending).isEmpty, "保留损坏标记")
      let receipt = Data((kit.release.runtime + "\n").utf8)
      try receipt.write(to: pending)
      try denied("未排空更新") { try kit.install(installed) }
      try denied("未排空卸载") { try kit.uninstall(installed, includeSaved: true, recycle: { _ in }) }
      try check(Data(contentsOf: pending) == receipt, "保留未排空标记")
      try fm.removeItem(at: pending)
      let lock = open(kit.support.path, O_RDONLY | O_DIRECTORY)
      try check(lock >= 0 && flock(lock, LOCK_EX | LOCK_NB) == 0, "运行锁")
      try denied("运行中安装") { try kit.install(installed) }
      close(lock)
      let extra = kit.destination.appendingPathComponent("unknown")
      try bytes.write(to: extra)
      try denied("应用内陌生文件") { try kit.install(installed) }
      try check(Data(contentsOf: extra) == bytes, "陌生文件保全")
      try fm.removeItem(at: extra)
      if args.count == 4 {
        let other = try InstallKit(home: home, source: URL(fileURLWithPath: args[3]))
        try check(other.release.runtime != kit.release.runtime, "不同构建场景")
        if geteuid() != 0 {
          let before = try fm.contentsOfDirectory(atPath: kit.support.path).sorted()
          try check(chmod(kit.versions.path, 0o500) == 0, "只读旧版本目录")
          defer { _ = chmod(kit.versions.path, 0o700) }
          try denied("更新时无法保留旧版") { try other.install(installed) }
          try check(kit.state() == installed, "无法保留旧版时不能先切换程序")
          try check(
            fm.contentsOfDirectory(atPath: kit.support.path).sorted() == before, "失败的更新不得遗留副本")
        }
        try other.install(installed)
        let changed = try other.state()
        try check(
          changed.current == other.release && changed.saved.map(\.edition) == [kit.release], "替换及保留"
        )
        if geteuid() != 0 {
          try check(chmod(kit.versions.path, 0o500) == 0, "只读旧版本目录")
          defer { _ = chmod(kit.versions.path, 0o700) }
          try denied("从只读旧版本目录恢复") { try other.restore(changed.saved[0], state: changed) }
          try denied("同时卸载只读旧版本") { try other.uninstall(changed, includeSaved: true) { _ in } }
          try check(kit.state() == changed, "保留完整的安装和旧版本")
        }
        try other.restore(changed.saved[0], state: changed)
        let rolled = try kit.state()
        try check(
          rolled.current == kit.release && rolled.saved.map(\.edition) == [other.release], "旧版恢复")
        print("different-runtime-update-and-restore=passed")
      }
      let priorState = try kit.state()
      if geteuid() != 0 {
        try check(chmod(kit.applications.path, 0o500) == 0, "只读测试目录")
        defer { _ = chmod(kit.applications.path, 0o700) }
        var attempted = false
        try denied("从只读目录卸载") {
          try kit.uninstall(priorState, includeSaved: true) { _ in attempted = true }
        }
        try check(!attempted, "只读目录禁止移走备份")
        try check(kit.state() == priorState, "只读卸载不得移走旧版本")
      }
      var removalAttempted = false
      try denied("废纸篓故障") {
        try kit.uninstall(priorState, includeSaved: true) { _ in
          removalAttempted = true
          throw InstallIssue("模拟移除失败")
        }
      }
      try check(removalAttempted, "移除前未能完成全部暂存")
      try check(kit.state() == priorState, "取消卸载恢复全部应用")
      var recycled = 0
      let before = try kit.state()
      try kit.uninstall(before, includeSaved: true) { app in
        let quarantine = home.appendingPathComponent("recycled")
        let children = try fm.contentsOfDirectory(atPath: app.path)
        try check(children.filter { $0.hasSuffix(".app") }.count == 1 + before.saved.count, "整组移走")
        try fm.moveItem(at: app, to: quarantine)
        recycled += 1
      }
      try check(kit.state() == initial && recycled == 1, "卸载")
      try kit.install(initial)
      try check(kit.state() == installed, "重新安装")
      try check(Data(contentsOf: settings) == bytes, "存档保全")
      try check(Data(contentsOf: unrelated) == bytes, "无关文件保全")
      print("isolated-install-check=passed")
    } catch {
      print(error.localizedDescription)
      exit(1)
    }
  }
}
