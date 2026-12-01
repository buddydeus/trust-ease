# Trust Ease

Trust Ease 是一款在本机维护个人预案的移动应用。本人可以留下事项的处理指引和文件线索，为每条事项指定联系人，并按自己确认的周期报平安。演练展示联系人会看到的事项，全程在本机预览。

```text
首次开始设置 → 正式报平安 → 首页
首页 → 到期提醒、主动申报、待补事项
预案 → 事项与联系人 → 确认规则 → 查看准备状态 → 按联系人演练
我的 → 语言、皮肤、口令备份与恢复
```

业务数据保存在 Expo SQLite。首次升级会校验并搬迁旧版 AsyncStorage 数据。新备份使用口令加密，支持预览和恢复 v1 明文备份；最近一次真实申报留在当前设备。提醒须本人明确启用，范围限于 App 内。

iOS 与 Android 自有构建通过本地 Expo 模块调用系统口令派生。Expo Go 和 Web 使用兼容的 JavaScript 实现；两者生成的 v2 文件可互通。验证原生性能请使用 `pnpm build:ios` 或 `pnpm build:android` 生成含该模块的构建。

## 核心规格

当前项目需求、技术方案与设计需求集中维护在 [docs/spec](./docs/spec/)：

- [本期确认需求](./docs/TK-20261201-trust-ease-refactor/requirement.md) · [SQLite 与备份协议](./docs/TK-20261201-trust-ease-refactor/proposal.md) · [验收记录](./docs/TK-20261201-trust-ease-refactor/verification.md)
- [项目需求](./docs/spec/project-requirements.md)
- [项目技术方案](./docs/spec/technical-solution.md)
- [项目设计需求](./docs/spec/design-requirements.md)

## 安装与依赖锁定

本仓库使用 `pnpm@11.5.0`，并提交 `pnpm-lock.yaml` 作为跨电脑协作和
CI 风格验证的依赖锁定来源。

```bash
corepack pnpm install --frozen-lockfile
```

如果本机没有启用 Corepack，也可以使用全局安装的同版本 pnpm 执行相同命令。
本机如有 registry 要求，可用 `--config.registry` 临时覆盖。仓储测试使用 Node 内置 SQLite，请使用 Node 22.13 或以上版本。

## 常用命令

```bash
pnpm install
pnpm start
pnpm ios:sim
pnpm ios:sim:clear
pnpm test
pnpm check:type
pnpm check:local
pnpm check:qa
pnpm check:qa:runtime
pnpm check:qa:all
pnpm design
pnpm thumbs
pnpm skin:package -- check <skin-dir>
pnpm skin:package -- update <skin-dir>
pnpm skin:qa:remote
```

### `pnpm check:qa`

`pnpm check:qa` 是 single-device MVP 的确定性 QA gate，用于进入前端 QA 或换电脑继续
开发前的基线验证。它会按顺序运行类型检查、三语文案检查、核心 Jest 套件、远程皮肤
本地 fixture QA。任一子检查失败时，命令会以非零状态退出。

`pnpm check:qa:runtime` 单独运行真实运行时截图链路，也就是现有的 `pnpm thumbs`。该命令
必须继续使用 Expo Web 导出的真实 App bundle，不应退回到设计预览图。运行前端视觉 QA 前
应执行它；如果本地浏览器或 Expo Web 导出不可用，需要把失败作为环境问题记录，而不是绕过。

`pnpm check:qa:all` 会先运行确定性 QA gate，再运行 runtime 截图 QA。

前端 QA 发现的问题记录到 `.bugs/*.md`，每个报告应包含问题描述、复现路径、问题定位、
建议修复方式和验证方式。

## macOS / iOS 真机测试

后续如果从 Windows 切换到 macOS 并打 iOS 真机测试包，先读
[项目技术方案](./docs/spec/technical-solution.md) 中的 iOS 真机准备章节。

当前已补齐 iOS 构建前置配置：

- `app.json` 的 `ios.bundleIdentifier`
- `eas.json` 的 internal distribution 和 simulator build profile

iOS 模拟器验证需要本机 Xcode 已安装可用 iOS Simulator runtime；如果本地
`SDKROOT` 指向旧 SDK，运行 iOS 命令时先清理该环境变量。

运行 `pnpm ios:sim` 会执行 [scripts/start_ios_simulator_app.js](./scripts/start_ios_simulator_app.js)，
自动清理当前命令内的旧 `SDKROOT`、使用完整 Xcode developer directory、选择可用的
iPhone 模拟器、打开 Simulator，并以 `expo start --ios --localhost` 启动 App。

如果 Expo Go 或 Metro 出现缓存旧 bundle 的情况，运行：

```bash
pnpm ios:sim:clear
```

也可以指定模拟器：

```bash
pnpm ios:sim -- --device "iPhone 17"
IOS_SIMULATOR_UDID=<udid> pnpm ios:sim
```

### `pnpm design`

运行 `pnpm design` 会执行 [scripts/render_current_app_screens.py](./scripts/render_current_app_screens.py)，把当前界面的多语言 PNG 预览导出到项目根目录的 `designs/`。

这些图片是按当前页面语义手工绘制的脚本预览，不是 App 运行时的真实截图。

### `pnpm thumbs`

运行 `pnpm thumbs` 会执行 [scripts/capture_runtime_thumbs.js](./scripts/capture_runtime_thumbs.js)，先执行 Expo Web 真实导出，再用 Playwright Chromium 渲染导出的 App bundle，按真实路由与真实国际化配置逐页截图，并把 PNG 输出到项目根目录的 `thumbs/`。

截图服务在本机随机端口提供同源 worker 与 SQLite WASM。脚本等待数据库可用并核对路由和语言，使用独立浏览器数据确认规则、走完演练并检查联系人对应的指引。三语截图位于 `thumbs/<locale>/`。浏览器和 SQLite 启动失败会使验证失败。

### `pnpm skin:package`

运行 `pnpm skin:package -- check <skin-dir>` 会校验本地皮肤包的 manifest 资源
hash 和 canonical `packageHash`，不会写入文件。

运行 `pnpm skin:package -- update <skin-dir>` 会把当前资源 hash 和 canonical
`packageHash` 写回该目录下的 `manifest.json`。这个命令用于构建期 bundled skin
源或未来远程 skin QA fixture，不会写入 Expo `documentDirectory/skins/` 运行时目录。

### `pnpm skin:qa:remote`

运行 `pnpm skin:qa:remote` 会执行内部远程皮肤下载 QA harness。它使用本地临时目录生成
remote-style skin fixture，复用 `skin:package` 的 canonical hash 逻辑，并通过 remote
source adapter 与 downloader 验证 ready promotion 和可恢复失败。这个命令只用于开发/QA，
不会开启用户可见的皮肤商店，也不会把项目根 `skins/` 当作移动端运行时目录。

## 目录说明

- `src/app/`
  Expo Router 路由入口
- `src/pages/`
  具体页面与业务视图
- `src/components/`
  通用 UI 组件
- `src/constants/`
  UI tokens 与静态业务常量
- `src/i18n/`
  文案与语言切换
- `src/skin/`
  皮肤类型、版本兼容、运行时与本地存储
- `src/store/`
  全局 zustand 状态，以及 onboarding、reporting、preview 等运行时状态辅助模块
- `tests/`
  Jest 测试
- `scripts/`
  截图、预览、检查等项目脚本
- `docs/`
  核心规格文档
- `thumbs/`
  真实运行页面截图
- `designs/`
  设计预览图等可再生成视觉产物

## 皮肤运行时

当前皮肤系统遵循“本地受控组件 + 运行时清单编排”的原则：

- 页面结构仍由本地代码控制，不允许远程执行任意组件
- 皮肤决定布局模式、组件顺序、组件显隐和语义配色
- 功能版本取自 app semver 的 `major.minor`
- 只有完整下载并通过校验的皮肤包才允许切换

内置清单位于 [skins/skin-001/manifest.json](./skins/skin-001/manifest.json)。下载资源写入设备的 `documentDirectory/skins/`，经 staging、资源和整包哈希及兼容性验证后可用。启动时恢复已选的 ready 皮肤，失败则回退至最近可用的皮肤，最后使用内置皮肤。

业务仓储、迁移和备份测试见 [tests/store/trust](./tests/store/trust/)，皮肤运行时和离线下载 fixture 测试见 [tests/skin](./tests/skin/)。
