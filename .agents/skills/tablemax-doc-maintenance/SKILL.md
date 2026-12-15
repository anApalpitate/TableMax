---
name: tablemax-doc-maintenance
description: 整合 TableMax 文档、复核来源冲突、迁移归档或只读预演。普通问答、单次读取和指定单条命令不触发。
---

# TableMax 文档维护

从仓库根目录定位唯一正文。**只读预演**给出章节、改法、受影响链接及验证方案，不编辑、不写报告、不顺带运行审计。实际修改先看任务 diff，保留他人改动。

- 已知章节直读，否则用[定向查询](../../../docs/README.md#定向查询)。按[工具说明](../../../tools/maintenance/README.md#定向markdown读取与迁移审计)用 `find-doc.mjs` 定位、`read-doc.mjs` 读取，默认 8 KiB。核对 SHA，MORE 用原 v1 游标，版本或范围改变就重新定位。缺前提和例外时补读，仅追溯历史时用 `--history`。入口异常先核实副作用，可用等效 Node 入口或只读 UTF-8 文件，无需修包管理器。
- 按[维护规则](../../../docs/reference/maintenance.md)区分需求、实现、研究、待验和历史。判断新增、替换、冲突或重复，按需修正文与引用。有实际使用方才加 YAML。
- [来源变化](../../../docs/reference/maintenance.md#来源身份与变化复核)只复核关联结论，保留原件身份、版本、定位、缺失或未核实项、冲突双方及采用理由。区分官方原文、摘要和项目解释。[迁移](../../../docs/reference/maintenance.md#小批迁移与闭合)分批保存原 SHA 与去向，核对前提、例外、旧锚点、索引和出入链。

已获授权的修改用项目 Prettier、diff 和[文档审计](../../../tools/maintenance/README.md#文档格式与审计)验收。增量检查绑定本任务 version 1 路径与 SHA 清单，实际迁移附对照。需要选范围时配合 `tablemax-scoped-validation`。报告改动、依据、结果及新旧缺口。不授予启动产品、安装、发布或清理权限。
