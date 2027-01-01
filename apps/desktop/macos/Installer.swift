import AppKit
import Foundation

// A local installer is deliberately separate from the web view. Only native
// buttons can request filesystem changes. No URL scheme or silent CLI exists.
@main @MainActor
enum Installer {
  static func main() {
    let app = NSApplication.shared
    app.setActivationPolicy(.regular)
    if #available(macOS 14, *) { app.activate() } else { app.activate(ignoringOtherApps: true) }
    let bundle = Bundle.main.bundleURL
    do {
      try Edition.checkSignature(bundle)
      let kit = try InstallKit(
        home: FileManager.default.homeDirectoryForCurrentUser,
        source: bundle.appendingPathComponent("Contents/Helpers/TableMax.app"))
      try kit.recoverIfNeeded()
      try manage(kit)
    } catch {
      warning(error)
    }
  }

  static func alert(_ title: String, _ content: String, _ actions: [String]) -> NSAlert {
    let panel = NSAlert()
    panel.messageText = title
    panel.informativeText = content
    for title in actions { panel.addButton(withTitle: title) }
    if actions.count > 1 { panel.buttons.last?.keyEquivalent = "\u{1b}" }
    return panel
  }

  private static func warning(_ error: Error) {
    let panel = alert("未能完成操作", error.localizedDescription, ["好"])
    panel.alertStyle = .warning
    panel.runModal()
  }

  private static func launch(_ kit: InstallKit, networkOverride: String? = nil) throws {
    guard let current = try kit.state().current else { throw InstallIssue("请先安装 TableMax。") }
    let config = NSWorkspace.OpenConfiguration()
    if let networkOverride {
      if networkOverride == "--local" && current != kit.release {
        throw InstallIssue("安装版本已变化，请重新打开安装器。")
      }
      config.arguments = [networkOverride]
      guard
        NSRunningApplication.runningApplications(withBundleIdentifier: "org.tablemax.local").isEmpty
      else {
        throw InstallIssue("请先退出正在运行的 TableMax，再切换连接方式。")
      }
    }
    var completed = false
    var failure: Error?
    NSWorkspace.shared.openApplication(at: kit.destination, configuration: config) { _, error in
      DispatchQueue.main.async {
        failure = error
        completed = true
      }
    }
    let deadline = Date(timeIntervalSinceNow: 30)
    while !completed, Date() < deadline {
      RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.05))
    }
    if let failure { throw failure }
    if !completed { throw InstallIssue("打开用时较长，请在应用程序文件夹中确认。") }
  }

  static func overview(_ state: Installation, _ release: Edition) -> NSAlert {
    guard let current = state.current else {
      return alert(
        "安装 TableMax",
        """
        本地版 \(release.version)  ·  Apple 芯片
        包含全部八款游戏。启动后，同一局域网的手机可扫码加入。
        请在可信网络使用。仅本机游玩可在安装后选择“维护”。

        安装到个人目录 ~/Applications，保留已有存档。
        """, ["安装并打开", "仅安装", "取消"])
    }
    if release.canReplace(current) {
      let same = release.runtime == current.runtime
      let note =
        same
        ? "更新后沿用当前存档。"
        : "新旧存档分开保存。要继续原来的对局，请在“维护”中恢复旧版。"
      return alert(
        "更新 TableMax",
        """
        当前版本　\(current.label)
        安装版本　\(release.label)

        请先退出游戏。原程序会保留。更新后默认允许局域网扫码加入。
        \(note)
        """, ["更新", "维护…", "取消"])
    }
    let message = current == release ? "当前版本" : "本机版本较新"
    return alert(
      "TableMax 已安装",
      """
      \(message)　\(current.label)

      \(current == release ? "打开后，同一局域网的手机可扫码加入。仅本机游玩请选择“维护”。" : "选择“维护”可以恢复旧版、查看存档或卸载应用。")
      """, ["打开 TableMax", "维护…", "关闭"])
  }

  private static func manage(_ kit: InstallKit) throws {
    while true {
      let state = try kit.state()
      let panel = overview(state, kit.release)
      let response = panel.runModal()
      guard response == .alertFirstButtonReturn || response == .alertSecondButtonReturn else {
        return
      }
      do {
        if state.current != nil && response == .alertSecondButtonReturn {
          if try maintenance(kit, state) { return }
        } else if let current = state.current, !kit.release.canReplace(current) {
          try launch(kit)
          return
        } else {
          try kit.install(state)
          if state.current == nil, response == .alertFirstButtonReturn {
            try launch(kit)
            return
          }
          let done = alert(
            state.current == nil ? "安装完成" : "更新完成",
            "可以从个人应用程序文件夹打开 TableMax。现在可以推出安装磁盘。",
            ["打开 TableMax", "完成"])
          if done.runModal() == .alertFirstButtonReturn { try launch(kit) }
          return
        }
      } catch { warning(error) }
    }
  }

  private static func maintenance(_ kit: InstallKit, _ state: Installation) throws -> Bool {
    let panel = alert("维护 TableMax", "请选择要执行的操作。", ["继续", "返回"])
    let choices = NSPopUpButton(frame: NSRect(x: 0, y: 0, width: 320, height: 30))
    // Older builds require an explicit LAN launch and cannot parse --local.
    let localOnly = state.current == kit.release
    choices.addItems(withTitles: ["显示数据目录", localOnly ? "仅在本机打开" : "以局域网模式打开", "卸载 TableMax…"])
    for (index, saved) in state.saved.enumerated() {
      choices.addItem(withTitle: "恢复旧版 \(index + 1)　\(saved.edition.label)")
    }
    choices.setAccessibilityLabel("维护操作")
    panel.accessoryView = choices
    guard panel.runModal() == .alertFirstButtonReturn else { return false }
    switch choices.indexOfSelectedItem {
    case 0:
      guard NSWorkspace.shared.open(kit.support) else { throw InstallIssue("无法打开数据目录。") }
    case 1:
      if localOnly {
        try launch(kit, networkOverride: "--local")
        return true
      }
      let confirm = alert(
        "允许局域网玩家加入？", "本次启动将监听本机网络端口 38473。请只在受信任的网络中使用。", ["局域网打开", "取消"])
      if confirm.runModal() == .alertFirstButtonReturn {
        try launch(kit, networkOverride: "--lan")
        return true
      }
    case 2:
      let remove = alert("将 TableMax 移到废纸篓？", "全部对局和设置都会保留。重新安装相同构建后可以继续使用。", ["取消", "移到废纸篓"])
      remove.buttons[1].keyEquivalent = ""
      remove.buttons[1].hasDestructiveAction = true
      let old = NSButton(
        checkboxWithTitle: "同时移除保留的 \(state.saved.count) 个旧版程序", target: nil, action: nil)
      old.sizeToFit()
      if !state.saved.isEmpty { remove.accessoryView = old }
      if remove.runModal() == .alertSecondButtonReturn {
        try kit.uninstall(state, includeSaved: old.state == .on)
        alert("已卸载 TableMax", "本机存档和配置已保留。", ["完成"]).runModal()
        return true
      }
    case 3...:
      let previous = state.saved[choices.indexOfSelectedItem - 3]
      let restore = alert(
        "恢复 \(previous.edition.label)？", "恢复后将使用旧版对应的存档。当前程序和对局都会保留。", ["恢复旧版", "取消"])
      if restore.runModal() == .alertFirstButtonReturn {
        try kit.restore(previous, state: state)
        alert("旧版已恢复", "请从个人应用程序文件夹打开 TableMax。", ["完成"]).runModal()
        return true
      }
    default: break
    }
    return false
  }
}
