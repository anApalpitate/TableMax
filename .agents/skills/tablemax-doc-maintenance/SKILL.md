---
name: tablemax-doc-maintenance
description: 整合 TableMax 规则与索引、核对来源冲突、迁移归档或预演文档变更。普通问答、单次读取和指定命令跳过。
---

# TableMax 文档维护

定位唯一正文。只读预演交付章节、改法、受影响链接及验证方案，停在写入和审计之前。实际修改先看任务 diff，保留并行改动。

- 已知章节用 `node tools/maintenance/read-doc.mjs <路径> --heading="<标题>"`。只有线索用 `node tools/maintenance/find-doc.mjs "<线索>" --path=<范围> --read --compact`。并列时选标题行并绑定原 SHA。默认 8 KiB（`--max-bytes`），MORE 用原 v1 游标，版本变化重新定位。补读必要前提和例外，追溯才加 `--history`。[参数与回退](../../../tools/maintenance/README.md#定向markdown读取与迁移审计)
- 区分需求、实现、待验与历史。[来源复核](../../../docs/reference/maintenance.md#来源身份与变化复核)保留原件身份、位置、冲突和取舍，分清原文、摘要与项目解释。[迁移](../../../docs/reference/maintenance.md#小批迁移与闭合)保存原 SHA 与去向，闭合锚点、索引和出入链。
- 改后用项目 Prettier 的 `--check --ignore-path .gitignore` 指定修改页，检查 diff 和 `node tools/maintenance/audit-efficiency-docs.mjs --file=<文件.md>`，多文件重复 `--file`。删除改用版本 1 `--changes` 清单，迁移另附对照。[审计范围](../../../tools/maintenance/README.md#文档审计的增量模式)按实际检查报告新旧缺口。混合改动配合 `tablemax-scoped-validation`，不启动额外产品或系统操作。
