# 参考索引

[按任务找代码与验证](../README.md#开始开发) · [产品要求](../requirements.md) · [游戏规则与版次](../games/README.md) · [进行中](../tasks/README.md) · [实测](../reports/README.md)

本页按领域列出规范和现状。改规格时更新对应正文，命令只改[工具手册](../../tools/README.md)。存在不同说法时先核对[覆盖关系](../requirements.md#状态与覆盖关系)。

## 平台与架构

- [平台规格](phase-02-platform-spec.md)规定身份、座位、授权、提交、恢复、行动宽限和显示设置。
- [架构](architecture.md)说明代码与进程边界、依赖和封装。[架构优化](architecture-improvements.md)记录落地状态与剩余工作。
- [目录职责](project-structure.md)说明源码、资源、原始资料、缓存与产物的归属。
- [游戏接入](game-development.md)规定模块清单、SDK、网页契约、策略、恢复与接入验证。

## 用户偏好

| 用途                     | 正文                                                            | 选读范围                                                                                                                                |
| ------------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 界面设计、操作与声画审查 | [用户美术偏好](art-preferences.md#agent-使用入口)               | 通用 G、盒子 B、游戏专属条目。按钮和短提示查 [G03](art-preferences.md#g03-文字与层级)、[G05](art-preferences.md#g05-图标按钮与视觉居中) |
| 长文、游戏介绍与规则编辑 | [段落文字偏好](art-preferences/paragraph-writing.md#agent-选读) | 文风与结构 W01、W02，标注 W03，桌游说明 W04，游戏专属写法 W05                                                                           |
| 用户原话、改稿与历史依据 | [偏好来源](art-preferences-sources.md#按主题追溯)               | 按主题或 S、D 编号追溯。同一场景的变更查[覆盖关系](art-preferences.md#覆盖关系)                                                         |

维护偏好先查[正文分工](art-preferences.md#后续维护)。实现参数与验收结果分别查主题规格和[验收记录](acceptance.md)。

## 设计与体验

设计前先按[用户偏好](#用户偏好)选读，再查[通用视觉](visual-design.md)与对应场景。

- [盒子视觉](box-visual-design.md)覆盖大厅座位、游戏库、头像、连接、统一设置与即时反馈。
- [场景设计](scene-design.md)用于新游戏、3D 化和大改，先试方向，再比较管理与玩家两端操作。
- [界面复用](ui-composition.md)区分现有控件、平台装配与候选能力。[跨项目界面经验](game-ui-lessons.md)提供多分辨率构图、局部加载和双端复验案例。

## 游戏与人机

- [人机规格](bot-players.md)涵盖配置、授权输入、调度与恢复。各游戏的规则、策略与验证场景从[游戏索引](../games/README.md)进入。
- [本地人机训练](bot-training.md)说明纯逻辑计量、配对归因和强度判定。

## 开发环境

- [开发环境](development.md)提供固定工具链与常用入口，旧操作见[历史开发与验证](development.md#历史开发与验证)。
- [构建与运行](build-and-run.md)维护运行栈、配置与资源根、安装目录及[完整程序更新事务](build-and-run.md#windows-安装与整个程序更新)。
- [Windows 主力机与 Mac 辅助机](dual-machine-development.md)说明开工、并行分工、Git 同步与换机交接。[Apple Silicon 移交](apple-silicon.md)列出开发目录、权限和接收步骤。

## 验证与交付

- [按变更范围选检查](validation.md#按变更范围选择检查)确定验证范围、证据复用和失败预算。[源码视觉验证](source-visual-verification.md)说明如何取样、实测和留证。
- [安装验收](installation-validation.md)区分安装、更新和原 EXE 直接启动的证明条件。[发布流程](release.md)维护本地交付、签名、附件、源码与标签一致性及推广门禁。
- [当前验收](acceptance.md#当前源码与本地交付)分别列出工作区源码、本地已验收安装器、候选与公开发行。[历史证明与缺口](acceptance.md#历史证明与缺口)说明原件缺失、退役和备份边界。

Windows 使用预装全部正式游戏及玩法的完整安装器。新局按本机 EXE 核验过的映射开局，续局按原发行判断能否恢复。早期双版本 EXE、独立下载及导入流程只供追溯。

## 工程治理

- [文档维护](maintenance.md)规定正文归属、定向查询、更新、归档、提交及[来源变化复核](maintenance.md#来源身份与变化复核)。
- [Goal 提示词设计与复核](goal-prompts.md)包含官方用法核对、阶段范围、停止条件与示例。
- [工作区维护](workspace-maintenance.md)规定临时文件、容量触发与保护范围。[深度瘦身方法](deep-slimming-methodology.md)记录历史做法，[瘦身记录](project-slimming.md)记录实际结果。

## 开发正文分工

开发环境保留速查和旧锚点。构建机制、验证策略、工作区维护分别归上面的专题正文。命令与参数归[工具索引](../../tools/README.md)，各轮通过、失败和旧版本参数由[阶段报告](../reports/README.md)及[历史归档](../archive/README.md)保留。验收索引维护当前状态和证明入口，旧链接可访问不代表原件仍可用或已经重新通过。
