# 节点树提取器 schema-extractor

## 介绍

Cocos Creator 项目的构建期工具，用 Bun + TypeScript 编写。扫描资源目录中的
预制体（`.prefab`），解析其节点树与组件结构，自动为每个预制体生成强类型的
Schema 代码，供运行时按节点路径安全地获取组件，避免硬编码字符串路径。

## 职责

- 递归扫描 `ROOT` 下的所有 `.prefab`（跳过 `EXCLUDES` 目录）。
- 解析扁平化序列化数据（`__id__` 引用），重建节点/组件树。
- 展开嵌套预制体引用（`^uuid` 占位 → 真实子树合并）。
- 按节点路径生成 `XxxSchema` 接口与 `XXX_SCHEMA` 常量，写入输出目录。

## 工作流程

```
walk(ROOT) → loadToParse → parse → merge → schema / generateScheme
```

| 阶段 | 函数 | 说明 |
| --- | --- | --- |
| 遍历 | `walk` | 递归遍历 `ROOT`，对每个 `.prefab` 调用 `loadToParse` |
| 加载 | `loadToParse` | 读取 `.prefab` 与同名 `.meta`，JSON 解析后调用 `parse` |
| 解析 | `parse` | 栈式「进入/退出」扫描，按类型重建树，结果存入 `__CACHE__`（uuid → NodeTree）；嵌套预制体记入 `__TODO__` |
| 合并 | `merge` | 用 `__CACHE__` 中对应 uuid 的子树展开 `__TODO__` 里的占位节点 |
| 生成 | `schema` / `generateScheme` | 跳过 `EXCLUDES`，按节点路径生成接口与常量并写入文件 |

## 解析规则

- 通过字段形态区分节点与组件：
  - `cc.Node` → 节点进入；`cc.PrefabInfo` → 节点退出。
  - 含 `node` / `__prefab` / `_enabled` → 组件进入；`cc.CompPrefabInfo` → 组件退出。
- 嵌套预制体节点先以 `$uuid$` 占位，退出时替换为 `^<uuid>` 并标记待合并。
- `merge` 阶段将 `^uuid` 占位替换为对应预制体子树，实现嵌套展开。

## 命名约定

- 节点名以 `,` 分隔组件别名，例如 `xxx,btn,txt`。
- 生成成员名：`-` → `_`，再按 `_` 分段转大驼峰。
- 无组件时生成纯 `Node` 字段，命名为 `nXxx`。
- 文件名（去扩展名）同样转大驼峰作为接口名 `XxxSchema` / 常量 `XXX_SCHEMA`。

## 组件别名映射（MAPPINGS）

短别名映射到 Cocos 真实类，未匹配时输出 `组件未匹配` 警告。

| 别名 | 类型 | 别名 | 类型 |
| --- | --- | --- | --- |
| txt | cc.Label | img | cc.Sprite |
| uit | cc.UITransform | wid | cc.Widget |
| btn | cc.Button | scv | cc.ScrollView |
| scb | cc.ScrollBar | pgv | cc.PageView |
| rtxt | cc.RichText | skel | sp.Skeleton |
| dgb | dragonBones.ArmatureDisplay | audio | cc.AudioSource |
| video | cc.VideoPlayer | web | cc.WebView |
| ani | cc.Animation | partcle | cc.ParticleSystem2D |
| mask | cc.Mask | tdm | cc.TiledMap |
| gps | cc.Graphics | cvs | cc.Canvas |
| cam | cc.Camera | edit | cc.EditBox |
| layout | cc.Layout | bar | cc.ProgressBar |
| slider | cc.Slider | tog | cc.Toggle |
| togc | cc.ToggleContainer | | |

## 配置（cfg.ts）

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `ROOT` | `../../assets/` | 项目资源目录 |
| `EXCLUDES` | `['res/resources']` | 不解析的预制体目录 |
| `SCHEMA` | `src/schema` | Schema 输出目录（相对 `ROOT`） |
| `MAPPINGS` | 见上表 | 组件别名映射 |
| `TEMPLATE` | — | 生成文件的许可证头注释 |

## 生成产物示例

```ts
// 文件头为 TEMPLATE 许可证注释
import { Node, Label } from 'cc';

export interface XxxSchema {
  btnClose: Button;
  txtTitle: Label;
}
export const XXX_SCHEMA = {
  btnClose: ['path/to', Button],
  txtTitle: ['path/to', Label],
};
```

## 类型定义（typings.ts）

- 序列化字段：`PrefabField`、`NodeEnterField`、`NodeExitField`、
  `CompEnterField`、`CompExitField`、`OtherField`、`DataField`。
- 中间结构：`NodeBlock`、`CompBlock`、`NodeItem`、`NodeTree`。
- 元数据：`PrefabMetaData`（含 `uuid`、`userData.syncNodeName` 等）。

## 运行

```bash
bun index.ts
```