# 单机预案重构验收

对应[确认需求](./requirement.md)与[技术方案](./proposal.md)。以下用例使用合成数据。最近真实申报时间、提醒锚点和规则确认状态分别核对。

## 自动化结果

在锁文件冻结安装的独立目录运行完整 Jest，51 个套件、252 项测试通过。确定性 QA、三语键检查、远程皮肤离线 QA 和 33 张真实运行截图通过。另在 America/New_York 时区运行日历测试，6 项通过。

## 可重复的检查

| 范围 | 场景与验证入口 |
| --- | --- |
| B1–B6、B14、B17 | 保存缺少指引或联系人的草稿，补齐至就绪；归档后仍保留事项指引并显示缺项。页面与领域测试见 [items](../../tests/pages/items/)、[helpers](../../tests/pages/helpers/)、[home](../../tests/pages/home/) 和 [readiness](../../tests/store/trust/readiness.test.ts)。 |
| B7–B13、B25、B29–B31 | 欢迎与申报共用事务。覆盖到期当天、连续漏报、提前申报、首次启用、暂停恢复、运行中改周期或只改阈值，以及跨月和夏令时。[启动分流](../../tests/app/index-route.test.tsx) · [日历计时](../../tests/store/trust/schedule.test.ts) |
| B15、B16 | 逐步演练，切换两名联系人并核对各自指引。修改预案后旧结果失效。[演练测试](../../tests/pages/trigger-state/rehearsal.test.tsx) |
| B18、B19 | 用真实 SQLite 引擎验证三组旧键搬迁，有序联系方式、归档与待修复关联，事务中断、重复启动及清理重试。损坏输入保留旧值；并发写入或替换失败可回滚。[仓储测试](../../tests/store/trust/repository.test.ts) |
| B20–B22、B26–B28、B32–B34 | 独立 Node 实现与 Expo Web AES-GCM 双向互解。覆盖随机外壳、错误口令、篡改、设备有／无申报、v1 规则待确认、v2 保持／暂停计时、过期预览与替换回滚。[备份协议](../../tests/store/trust/backup.test.ts) · [SQLite 恢复](../../tests/store/trust/backup-sqlite.test.ts) · [系统文件适配](../../tests/store/trust/backup-file.test.ts) |
| B35 | 统一向量含中文、首尾空格、嵌入 NUL 及非 BMP 字符。Jest 验证 V2 导入、导出均调用模块与兼容路径输出一致。[JS 桥接测试](../../tests/store/trust/backup-key-derivation.test.ts) · [导入及导出测试](../../tests/store/trust/backup-native-route.test.ts) · [平台模块](../../modules/backup-key-derivation/) |
| B23、B24 | Expo 55、React Native 0.83.6、TypeScript。Web 在隔离的本机 HTTP 环境运行实际 SQLite worker；每种语言采集 11 张真实页面图，并断言演练结果仅含当前联系人的指引。[截图脚本](../../scripts/capture_runtime_thumbs.js) |

```sh
pnpm check:qa
pnpm test --runInBand
TZ=America/New_York pnpm test tests/store/trust/schedule.test.ts --runInBand
pnpm check:qa:runtime
```

## 移动端实测

使用 iPhone 17 模拟器（iOS 26.3）和 Android 16 模拟器（API 36）。两端均在欢迎页完成首次正式申报，强制停止再启动后进入首页，数据库保留原申报时刻。Android 使用系统文件选择器导入旧版明文预案，经预览确认后还原两条事项和两名联系人，规则待确认且提醒暂停；手动确认并启用、暂停和恢复后核对了设备锚点。

Android 演练使用两名联系人和两条事项。分别选择联系人，仅显示其名下事项和处理指引。退出后能从预案打开本次结果；演练前后的 SQLite 修订号、提醒锚点和正式申报时间一致。

### 开发版备份耗时

iOS Expo Go 55.0.34 的首次导出使用空预案。点击确认后约 577 秒写出 493 字节的 v2 加密文件，约 592 秒首次观测到系统分享面板。此数据是 Intel 模拟器并行编译期间的整次导出，包含派生、加密、文件写入与观测延迟。

Android Expo Go 导出同参数的 v2 文件约 772–775 秒，内容为两条事项和两名联系人。iOS 模拟器上的系统 CommonCrypto 与 CryptoKit 测试程序可认证并解开这份原文件，约 0.52 秒，读取到两条事项和两名联系人。反向用 Android 模拟器上的系统 SecretKeyFactory 与 AES-GCM 解开 iOS Expo Go 的空预案文件，约 5.05 秒，读取到零条事项和零名联系人。

### 系统派生固定向量

使用相同的 600,000 次参数。并行构建时，iOS 26.3 模拟器的 Swift 优化测试程序测得约 2.2 秒；Android 16（API 36）模拟器中的 Kotlin 系统派生测得约 7.3 秒。Android 的 API 24、25 兼容分支在 API 36 模拟器上以指定参数运行，与固定向量相符，分别约 3.2 秒、2.9 秒。此处耗时覆盖派生函数。

### Android 发布构建

Android 16 模拟器的 Release 应用通过系统文件选择器从 v1 明文备份还原两条事项和两名联系人。使用应用内新口令派生导出，约 5.6 秒写出 v2 文件；iOS 模拟器的系统加密接口已解开这份发布包生成的文件。Android Release 从系统文件选择器选中 iOS Expo Go 的旧 v2 原文件，约 9.2 秒进入预览。预览时 SQLite 内容与操作前一致，确认替换后事项及联系人变为零，设备正式申报时间保持原值。

跨端重测覆盖 Android 原生 AES 封装要求 `fromCombined` 接收字节数组的情况。应用先解码外壳中的 Base64，再交给原生接口认证密文。

### 保留应用标识的覆盖升级

两端均使用本机测试发布包，应用标识为 `com.buddydeus.trustease`。从 Git 基线 `832d3440` 的构建号 1 安装新版构建号 2。Android 的两个测试 APK 签名摘要一致。

- Android 旧版通过界面正式申报、导入两条事项和两名联系人，再覆盖安装。新版保留旧 ID、两组关联和最近正式申报。原来的 3 天／2 次规则须重新确认，提醒暂停。升级后再次通过系统选择器恢复 iOS 的 v2 文件。
- iOS 旧版由界面写入正式申报，随后在该测试应用的 AsyncStorage 容器注入含归档及多值联系方式的样本。覆盖安装后首页识别原欢迎标记与申报，SQLite 保留事项、联系人、归档、关联及有序多值联系方式，原 3 天／2 次规则待确认，提醒暂停。

### 发布构建文件互导

iOS Release 在模拟器上从点击「加密并导出」到自动化首次看见系统分享界面约 3.9 秒，生成的文件含两条事项、两名联系人和归档样本。Android Release 通过系统文件选择器打开这份文件，约 6.8 秒进入预览。预览未写入，确认后保留归档和两组关联，同时保留本机正式申报时间。

反向用 Android Release 写出的两事项、两联系人文件在 iOS Release 导入，点击解锁后约 3.5 秒进入预览。本人确认后核对到两条事项、两名联系人、两组关联和 3 天／2 次规则，同时保留原 iOS 正式申报时间。两端耗时来自模拟器上的界面自动化观测。

iOS Release 另通过确认并启用、暂停、恢复以及完整演练。分别选择两名联系人时，只显示对应的指引。退出后可打开本次结果；数据库核对显示演练未增加修订号，正式申报保持原时间，提醒保持已开启。
