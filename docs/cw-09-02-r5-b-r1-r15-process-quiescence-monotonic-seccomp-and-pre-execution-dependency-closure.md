# CW-09-02-R5-B-R1-R15 Bootstrap Authority 可执行进程静止屏障、单调收紧 seccomp 与 exec 前依赖闭包订正（第十六轮）

状态：SIXTEENTH-ROUND PROCESS QUIESCENCE, MONOTONIC SECCOMP AND PRE-EXECUTION DEPENDENCY CLOSURE CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第十五轮动态依赖闭包加载前认证、FD5 独立只读 OFD 与 R14-LOCKDOWN 进程级静止屏障订正的后续设计订正，覆盖独立审查对第十五轮文档给出的问题，以及授权指令（t51u）列出的必须订正项：第十五轮选定的设计 II 以 `SIGSTOP` 停止其它 TID、再由主线程继续执行 Q3，在 Linux 上不可执行，因为 `SIGSTOP` 会产生进程级 group-stop，主线程同样停止，`SIGCONT` 又会恢复整个进程组（P0-01）；第十五轮在锁定成功后把已安装的 `F_STOP_SPAWN` 替换为较宽松过滤器、以便恢复 `clone`，违反 seccomp 只能单调收紧的规则（P0-02）；把 `/etc/ld.so.preload` 检查放在 Child official-start，时序过晚，动态加载器可能在程序入口前加载 preload 并运行 constructor（P0-03）；静态递归 `DT_NEEDED` 闭包不能约束已认证依赖的 constructor 再调用 `dlopen()` / `dlmopen()`（P0-04）；以及 `PR_SET_NO_NEW_PRIVS` 的逐线程语义（P1-01）、含 `/` 的 `DT_NEEDED`（P1-02）、未映射 TCB 依赖与 glibc 实际选中对象的绑定（P1-03）、Process Quiescence 与 Node.js 执行模型（P1-04）、Linux / glibc / 架构兼容性矩阵（P1-05）。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第十五轮、第十四轮、第十三轮、第十二轮、第十一轮、第十轮、第九轮、第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第十五轮文档仍是先前设计草稿；本文件对其进行订正，但并不因此获得批准地位。完成本文档不等于设计批准，也不等于实现授权，也不等于实现或 CI 验收，也不等于 Bootstrap Authority 已经安全，也不等于进程静止屏障、单调 seccomp、exec 前 preload 验证或 constructor 动态加载约束已经在运行时闭合。第十六轮文档完成后，必须重新进行独立设计审查。只有独立审查明确批准本修订，并且另行取得明确的实现授权，才允许进入实现阶段。在此之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建实现提交、不得推送 main、不得合并 PR #2、不得开始 CW-09-03。

撰写时间：2026-11-29 22:18 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新独立核对，不以第十五轮文本或记忆代替核查，也不假设第十五轮撰写时的 HEAD 仍是当前 HEAD。本轮**没有**为形成设计结论而新跑内核或 Node 探测；先前轮次作者在 Linux 6.12.113+ 与 Node v24.22.1 上的有限度探测，只可作为先前非官方作者探测引用，**不是**本轮测试通过，也不是支持范围内的实现验收，也不能代替第 8 节各测试设计在官方目标内核与 Node 版本上的确定性测试。

工作区 HEAD 与 PR #2 头提交均为 `b3a498fd261c89e5e886fff6b42333bd0113323d`（`cw-09-02-trusted-actor-binding`；其父提交为 `948ef61c5d197d3f7e454ae91d5ff238edb31cff`）。该头提交的说明为 `docs: add R5-B-R1-R14 dependency closure, FD5 OFD and lockdown barrier`，只新增第十五轮文档，没有改变运行时。运行时 / 实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `b3a498f` 的提交均为文档-only 提交，**不得被当作已经实现** Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化、进程级原生登记、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit 身份分离、共享原子 ABI 订正、原始写权限隔离、已加载映像证明链、Worker 锁定、预加载内容认证、无特权已映射身份核验、依赖闭包认证、FD 5 独立只读 OFD，或本轮所述的可执行静止屏障、单调 seccomp、exec 前 loader / preload 验证与 constructor 动态加载约束。PR #2 仍为 OPEN、非 draft、MERGEABLE（`mergeStateStatus=CLEAN`）、未合并；`reviewDecision` 为空，不得写成已批准；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。相对 `origin/main` 为 ahead 26、behind 0；相对基分支为 ahead 24、behind 0。本文件只存在于本地工作区，撰写时尚未提交、尚未推送，**不编造未来 SHA**，也不得把第十五轮文档继续写成“仅本地未提交”或把当前 HEAD 写成 `948ef61`。本轮不创建实现提交、不推送 main、不合并、不改 main。若随后经明确安排将本文件单独提交到现有未合并的 PR #2，以实际提交 SHA 与交付报告为准，不得把撰写时的未提交状态写成永久当前状态。CI / Workflow Runs 对本 PR 头与本分支的可核验状态见第 14 节，结论为：**未见到针对 PR #2 / `b3a498f` / 本分支的 Workflow Run，`gh pr checks 2` 报告 no checks，不得写成 CI 已通过；该项记为 UNVERIFIED（无本 PR 头检查结果）。** 不得借用历史 `main` 或 PR #1 的 CI。

本文件可以独立阅读，不要求审查者同时打开第十五轮全文。已锁定且本轮**不无故重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）——该设计约束不关闭当前源码级 P0；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意应用预加载入口由启动器在 exec 边界剥离（ADR-BA-08），本轮补充其不足：剥离环境变量不能代替 exec 前对 `/etc/ld.so.preload` 与 ELF interpreter 的对象级验证；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`；授权交集仍为 User ∩ Agent ∩ Tenant ∩ Resource Policy；默认拒绝，不得降级为调用方注入；`CLOCK_BOOTTIME` 仍是 Authority 时效时钟，互斥量等待仍使用 `CLOCK_MONOTONIC` 有界切片（ADR-BA-16、ADR-BA-21）；`AUTHORITY_INSTANCE_BOUND` 是一次性绑定 / 防重放标记，与事实 A 之后的提交观察不是同一件事（ADR-BA-28）；`COMMITTED_UNCONSUMED` 是终态（ADR-BA-20、ADR-BA-28）；互斥量 memfd 继续使用第九轮封印方案 A，不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`，最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`（ADR-BA-27）；元数据 memfd 继续独立使用 `F_SEAL_WRITE` 与 `F_SEAL_SEAL`；进程级唯一登记必须是启动器创建的未链接匿名 memfd，经固定继承 FD 交付，不得退回某一个 `.node` 的 C 静态存储，不得把固定 `/dev/shm` 路径或可被同 UID 抢注的名称当作信任根（ADR-BA-26，本轮对锁定后跨 `exec` 的只读观察 FD 作有限度生命周期说明，见第 1.7 节与 ADR-BA-64）；`F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不提供内容完整性；不得把可变 PTR memfd 或互斥量 memfd 的内容完整性建立在这些封印上。方案 L 与 P0-01-TM-13、W1–W6、唯一打包发布字 / 唯一 `claim_word` CAS、规范私有快照、进程绑定是任何协议（W1）PTR 写入的前提、Worker 边界为（1）+（2）而不是（3）、`FD_CLOEXEC` 不是 Worker 隔离、FD 4 PTR memfd 与三条 `SCM_RIGHTS` FD、`expected_module_content_sha256` 位于 384–415、232–255 仍为零，全部保持，除非本轮为执行设计 I 所必须的有限度身份迁移与跨 exec 只读 FD 残留作出明确 ADR 修订。ADR-BA-01 至 ADR-BA-54 的编号保持；本轮新增自 ADR-BA-55 起。FD 5 独立 `O_RDONLY` OFD 的八段程序保持第十五轮已接受顺序，本轮只补充其与新屏障的时序，见第 6 节。

---

## 0. 基线、范围与对第十五轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `b3a498f` 所包含的运行时 tip `42a387a` 源码。`b3a498f` 只新增第十五轮文档，没有改变运行时。第十三轮文档与 leftover r1-r1 仍只存在于本地工作区且未跟踪，本轮不把它们加入版本库。主要被核对象在本轮撰写时的行号如下，已同时对照 `origin/main`。

**PR head（`b3a498f`，运行时内容与 `42a387a` 相同）：**

- `src/auth/process-trust.ts`：`PROCESS_TRUST_MODE_ENV` 等环境键第 32–39 行；`captureEnvironmentClaim()` 第 154 行；模块求值时冻结 `frozenEnvironmentClaim`（`captureEnvironmentClaim(process.env)`）第 237 行；初始 `snapshot` 为 `mode: "non_production"`、`productionTrustEstablished: false`、`establishment: "unestablished"`，约第 239–244 行；`applyOfficialProductionTrustEstablishment()` 第 356–381 行，在 `productionRequested`（来自模块求值时冻结的环境声明）为真且非 mixed 时，把 `mode` 置为 `"production"`、`productionTrustEstablished: true`、`establishment: "established"`。模块求值本身并不把生产身份标为已建立，但冻结声明来自加载前 / 模块求值时的 `process.env`，而公开路径可以把该声明转变为生产身份。
- `src/auth/production-bootstrap.ts`：导入 `applyOfficialProductionTrustEstablishment` 第 30 行；`createRealProductionPrincipalProvider()` 第 330–335 行，以 `required_service_missing` 失败关闭并声明官方 OpenBot Trusted Principal Provider「is not configured」；`createRealProductionDelegationStore()` 第 337–342 行，同样失败关闭并声明官方 durable Delegation Store「is not configured」；公开 `bootstrapProductionTrustedRuntime()` 第 431–436 行直接调用 `applyOfficialProductionTrustEstablishment()`。
- `src/index.ts`：第 479–488 行从 `./auth/production-bootstrap.js` 公开导出 `bootstrapProductionTrustedRuntime` 以及若干审计辅助函数。`package.json` 的 `exports["."]` 指向 `./dist/index.js`，因此该公开 API 仍是包根导出的一部分。`applyOfficialProductionTrustEstablishment` 本身不是 `src/index.ts` 的直接导出，但可被公开 `bootstrapProductionTrustedRuntime()` 触发。

**`origin/main`（`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`）：**

- `src/auth/production-bootstrap.ts` 与 `src/auth/process-trust.ts` **不存在**（`git cat-file -e origin/main:<path>` 返回 path exists on disk, but not in `origin/main`）。`origin/main` 的 `src/auth/` 树为空。
- `src/index.ts` 存在，但不导出 `bootstrapProductionTrustedRuntime`、`process-trust` 或 `production-bootstrap`。main 上的 `bootstrap` 导出指向 `./runtime/bootstrap.js` 的 `createCogniWeaveRuntime`，与本 P0 不是同一条路径。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把生产信任标记置为已建立，并且该路径仍以进程启动时冻结的环境声明为输入。**环境变量不得建立生产身份。冻结环境声明不等于可信身份。** 这是既有源码级 P0 缺口，不是本轮已经闭合的性质，也不是第十五轮或更早文档已经在树中修好的实现。第十六轮文档不能修复该缺口。必须在设计获批且另行取得实现授权之后，单独实施和复审。真实 OpenBot Trusted Principal Provider 与 Durable Delegation Store 集成仍未得到证明，必须继续硬失败，不得用默认值绕过，见第 0.5 节。当前树中亦不存在官方启动器、单线程官方跳板、静态 Supervisor stub、Child 侧 N-API、互斥量 memfd、PTR memfd、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit、pinned / 封印映像 FD、R14-LOCKDOWN、依赖闭包暂存、FD 5 独立只读 OFD、TCB `LD_AUDIT` 围栏或本轮所述静止屏障的实现。工作区中没有 `binding.gyp`、没有 `native/` 实现目录、也没有 `*.node` 产物。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增或修改 C / C++ / N-API 原生实现，不修改第十五轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建实现提交，不推送 main，不合并，不开始 CW-09-03，不声称实现或 CI 验收，不声称 Bootstrap Authority 已经安全，不声称进程静止、单调 seccomp、exec 前 preload 或 constructor 加载约束已经在运行时闭合，不创建或修改 GitHub Issue，不提交 PR Review 或评论。本设计文件只有在得到明确上传安排时，才可以单独提交到现有未合并的 PR #2；撰写时不编造其未来 SHA，也不得把撰写时的未提交状态写成永久当前状态。本轮未运行本设计所述的任何确定性测试，也不得把测试设计写成已经通过的结果。

### 0.3 对第十五轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回、收紧或补足的第十五轮主张。未列入的第十五轮可实现订正——包括路径（A）闭包对象级认证与只读暂存绑定、SONAME 不是真实性凭证、FD 5 八段独立只读 OFD 程序、方案 L 与 P0-01-TM-13、W1–W6、方案 B 线性化、封印方案 A、唯一 `claim_word`、规范私有快照、进程绑定强制写权限、Worker 边界（1）+（2）、`FD_CLOEXEC` 不是 Worker 隔离、384–415 摘要、232–255 仍为零——全部保持，除非下表或对应 ADR 有限度修订明确改写其中与静止屏障、seccomp、exec 前验证或 constructor 加载有关的句子。本轮不把第十五轮已经诚实保留的残留写成已经消失，也不重开审查已要求保留的协议决定。

| 第十五轮位置 | 第十五轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §3.2 选定设计 II；§3.4 Q2 向其它 TID 发送 `SIGSTOP` 并等待 `State:T`，再由官方主线程执行 Q3；§3.5 再 `SIGCONT` 其余 TID | 其余 TID 被 `SIGSTOP` 停止后，官方主线程仍可继续扫描、`munmap` 与 `close`；`SIGCONT` 只恢复被停止的兄弟线程 | **彻底删除该机制及任何等价假设。** `SIGSTOP` 在 Linux 上产生进程级 group-stop，官方主线程同样无法继续执行 Q3；`SIGCONT` 恢复整个进程组，不能把“主线程继续、兄弟仍停”作为可执行不变量。不得把“主线程扫描 `/proc/self/task` 后逐一发送信号”当作已经建立原子屏障。本轮改为选定设计 I：最后官方 PTR 写入与 R14-LOCKDOWN 在 `exec node` 之前的单线程已认证跳板中完成。这是有限度的官方写入点 / 官方启动路径身份迁移，必须用 ADR-BA-55 / ADR-BA-64 明确记录，不得静默替换 official-start、FD 4 编号约定或三条 `SCM_RIGHTS` FD | §1，ADR-BA-55、ADR-BA-56、ADR-BA-64；对 ADR-BA-48 / 54 的有限度修订；BAR-* 重写；STOP-* 反例 |
| §3.4 Q1 以 `SECCOMP_FILTER_FLAG_TSYNC` 安装拒绝 `clone` / `fork` 的 `F_STOP_SPAWN`；§3.5 第 3 步在锁定成功后“把 `F_STOP_SPAWN` 替换为较宽松的过滤器”，以便允许 `clone` / `open` / `mmap` | 先禁止创建新线程，锁定后再恢复线程创建；TSYNC 被写成与 `PR_SET_NO_NEW_PRIVS` 一起构成进程级同步 | **撤回一切“以更宽松过滤器替换已安装过滤器”或“先 DENY `clone`、随后再恢复”的描述。** 已安装 seccomp filter 不可移除；后续 filter 只能叠加限制；新 filter 的 ALLOW 不能覆盖旧 filter 的 DENY。若 Node 进程随后需要合法创建线程，则任何会被 Node 继承的过滤器都**不得** DENY `clone` / `clone3`。线程创建门禁因此不能再靠“在 Node 内先禁 `clone` 再放回”。`TSYNC` 只同步 seccomp 过滤器，不同步 `PR_SET_NO_NEW_PRIVS` | §2，ADR-BA-57；SEC-* |
| §1.4、§1.8 第 7 步：Child 在 official-start、任何 `dlopen` 之前复检 `/etc/ld.so.preload` 与危险 `LD_*` | 把 preload / loader 环境的有效检查放在已经 `exec` 的 Child 官方入口 | **撤回“Child official-start 复检构成 preload 信任的首次建立”。** 动态加载器可在程序入口前加载 `/etc/ld.so.preload` 并运行 constructor。必须在 exec 之前建立验证边界，并证明 Trusted Launcher 自身在验证之前没有先加载不可信 preload。不得只写“由运维保证”。选定机制是：静态链接的 Supervisor stub（不经过动态加载器）对 launcher / Child 的 ELF、PT_INTERP、preload、环境与挂载做对象级认证，并把已认证 inode bind 到只读私有树后再 `exec` | §3，ADR-BA-58；PRE-* |
| §1.6–§1.8 以静态递归 `DT_NEEDED` 闭包、只读暂存与加载后 inode 复核作为构造器执行前认证 | 闭包认证在官方 `dlopen` 之前完成，即可约束随后实际执行的对象集合 | **撤回“静态 `DT_NEEDED` 闭包已经约束 constructor 触发的 `dlopen` / `dlmopen`”。** 必须选择完整策略。本轮选定方案 B：在任何非 TCB constructor 执行前，预认证完整可加载对象集合，并以 Supervisor 安装的 TCB audit 模块在加载器选中对象时把实际对象绑定到已认证 FD。`dlopen` 返回后的 `/proc/self/maps` 检查不得作为 constructor 执行前认证的替代。若目标 glibc / Node 不能证明该围栏在 constructor 之前有效，或完整集合无法闭合，本项必须改标 UNRESOLVED，不得声称完整认证 | §4，ADR-BA-59；DL-* |
| §3.4 把 `prctl(PR_SET_NO_NEW_PRIVS, 1)` 写在官方主线程上，并与 TSYNC 并列，未写明 per-thread 语义 | 可被读成 NNP 会随 TSYNC 自动变成进程级属性 | **明确 NNP 是 per-thread，不随 seccomp TSYNC 传播。** 本轮选定：在跳板唯一线程上设置并验证 NNP，再 `exec`；`clone` / `fork` / `exec` 的继承语义用于覆盖随后的 Node 线程；官方入口后复验初始线程；任一层失败则失败关闭 | §5.1，ADR-BA-60；NNP-* |
| §1.3–§1.6 未单独处理含 `/` 的 `DT_NEEDED` | 可被读成按普通 SONAME 搜索规则解析 | **默认拒绝含 `/` 的 `DT_NEEDED`。** Linux 动态加载器可将其视为路径名直接加载。本轮不启用例外路径 | §5.2，ADR-BA-61；DEP-SLASH-* |
| §1.5、§1.7 以受信目录、已打开 FD 的 inode / 摘要和暂存绑定作为解析证明，对 `ld.so.cache` / hwcaps / 动态 token 的约束不够完整 | “路径相同”或“暂存目录是唯一搜索位置”可能被当成与 glibc 实际选中对象等同 | **补充真实解析绑定。** 预先认证的对象 FD 必须与 glibc 实际选中的对象为同一 inode / device。必须分析 cache、hwcaps、默认搜索目录、RPATH/RUNPATH、`$ORIGIN` / `$LIB` / `$PLATFORM`、loader 环境、命名空间与挂载变化。路径字符串相同不是对象身份。无法约束则拒绝该依赖或把闭包标为 UNRESOLVED | §5.3，ADR-BA-62；DEP-BIND-* |

第十五轮对第十四轮的订正，除上表直接修订或澄清者外全部保留。更早轮次的锁定约束，除上表与第 1、5、6、10 节必需的增补外全部保留。

### 0.4 目标架构一致性（仅记录本轮差额）

第十五轮四处追加修正中，被本轮保留的部分继续保持：路径（A）的闭包对象级认证；官方 `dlopen` 只允许指向只读暂存官方路径；FD 5 的 `O_RDONLY` 必须来自独立 OFD；R14-LOCKDOWN 的扫描必须以可证明屏障为前提。本轮只作下列追加修正：

1. 删除设计 II 的 `SIGSTOP` / `SIGCONT` 屏障。选定设计 I：最后官方 PTR 写入与 R14-LOCKDOWN 在单线程已认证跳板中、于 `exec node` 之前完成。官方启动路径身份与 official-start 模块身份仍然在 `exec node dist/official-start.js` 及 Canonical 模块加载处成立，但不再作为最后 W1 PTR 写入的前置门禁；official-start 只复验锁定已经成立，并且不得再做官方 PTR 写入。
2. seccomp 只允许单调收紧。任何会被 Node 继承的过滤器不得 DENY 随后仍需要的 `clone` / `clone3`。可写能力的撤销证明靠跳板锁定后的对象状态以及跨 exec 幸存的只读 OFD，而不是靠“先禁线程再放回”。
3. `/etc/ld.so.preload`、ELF interpreter 与 loader 环境的信任必须在 exec 之前由不经过动态加载器的 Supervisor stub 建立。
4. 静态 `DT_NEEDED` 闭包必须补上完整可加载集合与 constructor 触发加载的绑定围栏。
5. 因 `exec` 会拆除已有 VMA，跳板中建立的 `M_ro` 不能作为 Node 侧观察映射幸存。锁定后必须留下且仅留下指向 PTR inode 的独立 `O_RDONLY` OFD，并且该 FD 不得设置 `FD_CLOEXEC`，供 official-start 复验；这是对 ADR-BA-26 生命周期的有限度说明，不是把登记源改回路径文件。

### 0.5 OpenBot 与 Knowledge SDK 证据范围（UNVERIFIED 集成）

本轮**不**把任何 OpenBot 工作副本 HEAD 或当前远处 `origin/main` 当作已锁定基线。先前锁定的 OpenBot main 对象为 `d20d7f7cd45199da0b68d9623336d4e69c999223`（`Merge pull request #354 from flykingvip-cloud/docs/align-release-record-seq-165`，提交时间 2026-11-27T20:51:21+08:00）。本轮在工作区内没有任何 clone 的 `origin/main` 仍指向该 SHA，也没有将该对象 checkout 为当前 HEAD；本轮未对外部远程执行 fetch。对该对象的检查只通过已包含该对象的本地对象库（例如 `/workspace/openbot-vp-pr348-closeout` 的对象存储，其自身 `origin/main` 为 `8c232d16938fe0288b7588e701535f55dfeee729`，**不得**当作锁定 main）进行。

在锁定对象 `d20d7f7` 上可见：设计契约与测试中的 `TrustedPrincipal` / `issueTrustedPrincipal`（主要位于 `docs/design/contracts/`）；诊断域的 `DelegationStore`、`createMemoryDelegationStore`、`createFileDelegationStore`（`src/diagnosis/delegation.ts`、`src/diagnosis/delegation-file-store.ts`，以及 evolution-control 对文件存储的引用）。**未见**可作为 CogniWeave Trusted Runtime 生产集成证据的 OpenBot Trusted Principal Provider 实现，也未见 Durable Delegation Store、delegation record 的生产再验证、Principal / Actor / Caller / Subject 与 CogniWeave 官方启动路径的真实绑定实现。设计文档、接口草图、诊断内存 / 文件存储与 mock 测试不得被写成生产集成已完成。CogniWeave PR head 上 `createRealProductionPrincipalProvider()` 与 `createRealProductionDelegationStore()` 仍为硬编码缺失并失败关闭。该项标记为 **UNVERIFIED**，P0-SOURCE-02 保持 OPEN。本轮不实现这些组件。

先前锁定的 Knowledge SDK `origin/main` 为 `b953c9922cc1096e0e88455dab6746c01a9d27f9`。该对象在本地 knowledge-sdk 仓库中仍可读取，但该仓库当前 `origin/main` 已前移至 `e84809a373e6c025db198978de4e052342a00796`，工作区 HEAD 为 `4bed2a1c86153035314815165f29d26a078fab50`。本轮不把当前 `origin/main` 或工作区 HEAD 替换为锁定基线，也不把 Knowledge SDK 当作 OpenBot 生产集成证据。

### 0.6 威胁模型与 TCB（本轮差额）

第十五轮及更早轮次的威胁模型保持，包括方案 L / TM-13：在未缩小模型下，同 UID 攻击者可尝试 `pidfd_getfd(2)`、`/proc/<pid>/fd`、`process_vm_writev(2)` 与 ptrace 残差。本轮**不**把无特权 user namespace 写成建立暂存挂载或 loader 绑定树的默认已批准手段，以免悄悄削弱 TM-13。本轮也不把“运维保证镜像不可变”写成已经完成的启动前证明。

本轮对 TCB 的有限度扩充（必须与官方构建一同认证，不得由应用配置追加）：

- 静态链接 Supervisor stub（不经动态加载器）。
- 单线程官方跳板二进制（若与 Supervisor 不是同一二进制，则必须具有与路径（A）同等的认证）。
- Supervisor 安装的 TCB audit 模块（若采用第 4 节围栏；其自身 constructor 在目标进程非 TCB constructor 之前运行，故必须先被 Supervisor 认证）。
- 部署钉死的 TCB 对象清单、完整可加载集合清单，以及（若使用）可度量的根文件系统身份（例如 dm-verity 根哈希）。这些清单位于构建 / 部署信任根，不位于应用可写位置。

事实 B 仍不可证明。可变 PTR / 互斥量 memfd 仍无内容完整性封印。锁定前 W5 外泄仍不能被本轮屏障收回。

---

## 1. P0-01 重新设计可执行的 Process Quiescence Barrier

### 1.1 必须撤回的机制

第十五轮 §3.4 Q2 / §3.5 所选定的设计 II 不可执行，必须整段删除，包括：

- 官方主线程向其它 TID 发送 `SIGSTOP`，并期望自身继续运行；
- 以 `/proc/<tid>/status` 的 `State:T` 作为“只有兄弟停止、主线程仍可进入 Q3”的完成条件；
- Q3 成功后再对其余 TID 发送 `SIGCONT`；
- 任何“扫描 `/proc/self/task` 后逐一发送停止信号即已建立原子屏障”的等价表述。

Linux 上 `SIGSTOP` 是不可捕获、不可忽略的作业控制停止，作用于整个进程 / 线程组（group-stop）。被停止的进程中，包括发送者在内的用户态线程都不能继续执行；随后的 `SIGCONT` 恢复整个组，而不能把“Q3 执行者可运行、其它 TID 仍停”保持为内核不变量。因此该设计在目标威胁模型下不仅未证明，而且与内核语义直接矛盾。本轮把它视为反例，而不是可修补的参数错误。相应测试见 STOP-01。

JavaScript 锁、普通 mutex、“Node 是单线程的”、以及“此时不得存在未授信 Worker”的前提，仍不是进程级静止证明。Worker 边界保持（1）+（2），不选择（3）。`FD_CLOEXEC` 仍不是 Worker 隔离。

### 1.2 候选方案评估与选定

审查要求评估可执行方案；若用户态机制在既定威胁模型下无法证明，必须缩小威胁模型、要求独立进程 / UID 隔离，或把本项标为 OPEN / UNRESOLVED，不得声称已解决。

**方案 A（外部 tracer / supervisor，对应 t51u 选项 A）。** 独立进程使用 `PTRACE_SEIZE` + `PTRACE_INTERRUPT` 对目标 TID 做 per-thread 停止，这**不是** group-stop，因此在机制上比 `SIGSTOP` 可执行。Q3 的唯一执行者可以是 tracer 向其中一个已附加线程注入系统调用，或短暂 `PTRACE_CONT` 一个指定目标线程执行 Q3、同时兄弟保持 ptrace-stop。`PTRACE_O_TRACECLONE` 可用于收紧附加窗口中新线程的竞赛。但本方案不能作为本轮主设计，理由如下：（1）Q3 的 `munmap` / `close` 必须在目标地址空间内发生，外部进程没有标准的“远程 munmap / close”原语；注入或放行一个目标线程会使执行路径复杂且难以对 Node TCB 给出审计过的 Q3 函数；（2）Yama `ptrace_scope`、dumpable 窗口、以及同 UID `pidfd_getfd` / 原始写残差仍然存在。若 tracer 与目标同 UID，这并不缩小 TM-13；若改用独立 UID，则是明确的威胁模型缩小 / 部署隔离要求，必须另案批准，不能在本轮写成默认已关闭；（3）若最后官方 PTR 写入仍发生在已经多线程的 Node 内，则写入阶段本身仍有并发修改者，tracer 必须从写入开始就在场；（4）P0-02 禁止“先 DENY `clone` 再恢复”，因此不能靠 Node 内 seccomp 来关闭附加窗口。方案 A 保留为未选定的备选，只有在审查拒绝设计 I 的身份迁移、并且批准独立 UID tracer 的威胁模型缩小之后，才允许再评估。不得把它写成已经选定。

**方案 B / 设计 I（单线程已认证跳板，在 `exec node` 之前完成最后官方 PTR 写入与 R14-LOCKDOWN）。** 这是本轮选定方案。跳板是专用的官方二进制（或与静态 Supervisor 合为一体的单线程阶段），不链接 libuv，不启动 Node，不创建 Worker，也不在锁定完成前调用 `clone` / `pthread_create`。唯一执行者就是该进程中唯一的 TID。Q3 在该线程上直接执行。`exec node` 只发生在锁定成功之后。Node 随后可以创建线程，因为可写 PTR FD 与可写 VMA 已经不存在；任何会被 Node 继承的 seccomp 过滤器都不 DENY `clone`。

设计 I 与已锁定协议身份的关系必须正面处理，而不是回避。第十五轮拒绝设计 I，是因为它会重开官方启动路径身份与官方模块身份，除非另案迁移。本轮**正式做一次有限度迁移**，新增 ADR-BA-55，而不是静默改写 official-start：

| 身份 | 迁移后的成立点 | 迁移后不再承担的职责 |
|---|---|---|
| 进程绑定、指定映像身份、路径（A）映像摘要 | 在跳板对官方快照 / 闭包认证之后、第一次 W1 PTR 写入之前成立，保持“进程绑定是任何 W1 写入的前提” | 不改绑定头字段布局 |
| 官方发布 / 锁定身份（最后官方 PTR 写入、认领 CAS、授权失败投毒、R14-LOCKDOWN） | 单线程已认证跳板，`exec node` 之前 | 不再位于 Node Child 的 official-start 同步加载返回之后 |
| 官方模块身份、官方启动路径身份 | 仍在 `exec node dist/official-start.js` 以及 Canonical 模块加载处成立 | 不再作为最后 W1 PTR 写入或 R14-LOCKDOWN 的前置门禁；只作为生产观察 / attach-or-refuse / 复验锁定已成立的门禁 |
| FD 4 作为写入期登记 FD、三条 `SCM_RIGHTS` FD、FD 5 独立只读 OFD | 编号与交付方式保持；生命周期见 §1.7 | 不静默改编号，不把登记源改回路径文件 |

若审查拒绝该有限度迁移，P0-01 必须改标为 UNRESOLVED，不得退回 `SIGSTOP` 设计 II，也不得在未批准独立 UID 隔离的情况下把方案 A 写成已关闭。

**方案 C。** 若设计 I 的身份迁移不被接受，且方案 A 在未缩小的同 UID 模型下不能证明，则本项保持 UNRESOLVED，并要求独立进程 / UID 隔离或明确缩小威胁模型。本轮不把方案 C 写成已经选定。

### 1.3 唯一执行者、可运行性与 TID 枚举

- **唯一执行者（Q3 executor）：** 跳板进程中的唯一种子线程。其 TID 等于 `getpid()`，并且在进入 Q3 之前、Q3 之中与 Q3 双扫描结束之前，`/proc/self/task` 必须恰好包含这一个目录项。
- **执行者如何保持运行：** 跳板不向自身或自身线程组发送 `SIGSTOP` / `SIGTSTP`，不 ptrace-stop 自己，也不进入 `pause` 等待外部继续。它以普通用户态顺序执行 Q3。这是删除设计 II 的直接后果。
- **如何识别全部相关 TID：** 打开 `/proc/self/task`，枚举数值目录名。集合必须等于 `{gettid()}`。出现任何额外 TID、枚举失败、或枚举过程中集合变化：失败关闭，不得进入 Q3，不得 `exec node`。
- **如何阻止其它 TID 在扫描期间创建、运行或重新进入可写路径：** 不是靠 DENY `clone` 的 seccomp（该过滤器会被 Node 继承）。证明依赖合取：（1）跳板二进制在锁定完成前的控制流不调用 `clone` / `clone3` / `fork` / `vfork` / `pthread_create`；（2）进入 Q3 前后双检 `/proc/self/task` 只有一个 TID；（3）跳板不安装会在信号处理中创建线程的 handler；在进入 Q3 前对非同步致命信号采用经审查的阻塞 / 忽略策略，同步信号（`SIGSEGV` / `SIGBUS` / `SIGILL` / `SIGFPE` / `SIGSYS`）导致失败关闭；（4）此时尚不存在 Node Worker、libuv 线程池、V8 辅助线程或 native addon 线程。外部同 UID 向该进程注入线程或使用 `pidfd_getfd` 属于 TM-13 残差，本屏障不声称在未缩小模型下关闭它。
- **并发退出、线程创建、线程退出与 TID 重用：** 在单线程跳板中，若突然出现第二个 TID，无论来源，都视为屏障失败。TID 重用不会在“始终只有一个 TID 且该 TID 等于 pid”的条件下把外来线程伪装成执行者；一旦出现第二个 TID 即失败关闭。不得使用 `sleep` 或随机调度等待来“希望”竞赛消失。
- **信号、异步回调、native addon、Node Worker、fork 与 exec：** 跳板不是 Node 进程，不加载官方 `.node`，因此不存在 addon / Worker / V8 / libuv。跳板在锁定成功前禁止 `fork` 而不 `exec`。唯一允许的 `exec` 是锁定成功之后、对已经认证的 Node 二进制与官方启动脚本执行 `execveat`（或经审查的等价）。该 `exec` 会拆除跳板地址空间中的 `M_ro`，故必须依靠第 1.7 节的幸存只读 OFD。
- **可修改 PTR FD、mapping、binding header 或 claim word 的执行主体：** 在跳板 Q3 临界区内，进程内用户态执行主体只有唯一执行者。内核工作队列与 `io_uring`：跳板不得创建 `io_uring`；若发现存在，失败关闭。外部特权跟踪器与同 UID 残差保持 TM-13 / 方案 L，不得写成已关闭。
- **屏障建立与 Q3 扫描、unmap、FD close 之间的竞态：** 因为不存在第二个进程内 TID，不存在“停止兄弟线程与主线程扫描”之间的并行窗口。完成条件是：Q3 前任务枚举、Q3 双扫描 FD / VMA、Q3 后再次任务枚举，三次观察都只有一个 TID，并且 FD / VMA 双扫描稳定。任一不一致：失败关闭。
- **建立失败、中途退出、超时与部分清理：** 一律失败关闭。不得 `exec node`，不得发送被接受的 HELLO，不得建立 Production Identity，不得 SQL / Store / migration / journal recovery / `listen`。部分 `munmap` / `close` 之后失败，也不得进入生产；不得为了“封口”而在未满足投毒授权条件时投毒。超时（例如 `/proc` 枚举或 `fstat` 无法完成）同样失败关闭。跳板应以 `_exit` 或等价方式终止，并保证未链接 memfd 在最后关闭后被释放，以免留下可被同 UID 猜测的残留对象；这不能关闭事实 B。

### 1.4 状态机

状态名称只用于跳板锁定协议，不新增发布字，不新增认领互斥量，也不新增绑定头字段。

| 状态 | 含义 | 允许的官方 PTR 写入 | 下一合法迁移 |
|---|---|---|---|
| T0 `SUPERVISOR_PREP` | 静态 Supervisor 完成 exec 前验证并 `exec` 跳板（或进入合一体的跳板阶段） | 否 | T1 或 FAIL |
| T1 `TRAMPOLINE_SINGLE` | 跳板已运行，已证明唯一 TID，已安装单调过滤器（不 DENY `clone`），已设置 NNP | 否，直到进程绑定与迁移后的发布身份成立 | T2 或 FAIL |
| T2 `OFFICIAL_WRITES` | 进程绑定、映像认证、FD 5 程序、闭包暂存均已成功；唯一线程执行最后官方 PTR 写入 / 认领 / 授权投毒 | 是，仅唯一线程，仅 W1 | T3 或 FAIL |
| T3 `QUIESCENCE_HELD` | 再次确认唯一 TID，准备进入 Q3 | 否 | T4 或 FAIL |
| T4 `Q3_CRITICAL` | 记录 inode，建立临时只读 OFD 与 `M_ro`，`munmap` 可写 VMA，关闭全部可写 PTR FD 与临时只读 FD 以外的匹配 FD，安装跨 exec 幸存的独立只读 OFD，双扫描稳定 | 否 | T5 或 FAIL |
| T5 `LOCKED_PRE_EXEC` | 锁定完成标志已设置；可写能力已撤销；FD 5 与 PTR 只读观察 FD 清除 `FD_CLOEXEC` | 否 | T6 或 FAIL |
| T6 `NODE_ATTACH` | `exec node` 成功；official-start 复验 FD 5、PTR 只读 FD、NNP、过滤器与锁定后对象状态；不得 W1 写入 | 否 | 生产观察路径，或 FAIL |
| FAIL `FAILED_CLOSED` | 任一前置失败、超时、额外 TID、双扫描不稳定、复验失败 | 否 | 终止；不得进入生产 |

`FAILED_CLOSED` 是吸收态。不得从 FAIL 迁回 T2–T6。不得在 T6 之后恢复 W1 写入。若 T6 之后需要新的官方 PTR 写入，必须另案。

### 1.5 时序图

```mermaid
sequenceDiagram
    participant S as Supervisor stub (static)
    participant T as Trampoline (single TID)
    participant N as Node official-start
    S->>S: 认证 launcher/跳板 ELF、PT_INTERP、preload、环境<br/>只读 bind 已认证 inode
    S->>T: execveat(已认证 FD)
    T->>T: 证明 /proc/self/task 仅一个 TID<br/>PR_SET_NO_NEW_PRIVS<br/>安装 F1（不 DENY clone）
    T->>T: FD5 八段程序、闭包认证与只读暂存
    T->>T: 进程绑定后最后 W1 写入 / 认领 / 授权投毒
    T->>T: 再确认唯一 TID（QUIESCENCE_HELD）
    T->>T: Q3 扫描、munmap、关闭可写 FD<br/>安装跨 exec 幸存的 PTR O_RDONLY OFD
    T->>T: 双扫描稳定；任务表仍为单 TID
    T->>N: execveat(已认证 node FD) 继承 FD5 与 PTR 只读 FD
    Note over N: exec 拆除跳板 VMA，M_ro 不幸存
    N->>N: 复验 FD5、PTR 只读 OFD、NNP、锁定状态
    N->>N: 允许随后 clone（从未被 DENY）<br/>不得再获得 PTR 可写能力
```

### 1.6 失败转换表

| 观察 | 转换 | 必须断言的失败关闭后果 |
|---|---|---|
| Supervisor 无法认证 preload / interpreter / 跳板 ELF，或无法建立只读绑定树 | T0 → FAIL | 不 `exec` 跳板或 Node；无 HELLO；无 Production Identity；无 SQL / Store / migration / journal recovery / `listen` |
| 跳板启动后 `/proc/self/task` 多于一个 TID | T1 → FAIL | 同上；不进入官方写入 |
| `PR_SET_NO_NEW_PRIVS` 失败或复验失败 | T1 → FAIL | 同上 |
| 安装过滤器失败，或过滤器会 DENY Node 随后需要的 `clone` | T1 → FAIL | 不得“先安装 DENY clone 再打算替换” |
| FD 5 八段程序或闭包绑定失败 | T1 → FAIL | 不进行 W1 写入 |
| 进程绑定或官方写入 / 认领失败 | T2 → FAIL | 未满足投毒授权则不投毒 |
| Q3 前任务表变化、FD 4 缺失或 inode 不符、无法建立独立只读 OFD、双扫描不稳定、仍存在可写 FD / 可写 VMA | T3/T4 → FAIL | 不 `exec node` |
| 中途线程出现、超时、`io_uring` 存在、部分清理后状态不完整 | 任一 → FAIL | 不继续生产路径 |
| `exec` 后 FD 5 或 PTR 只读 OFD 复验失败、出现可写别名、NNP 缺失 | T6 → FAIL | 不建立 Production Identity |
| 审查拒绝身份迁移且无经批准的替代屏障 | 设计层 → UNRESOLVED | 不得退回 SIGSTOP |

### 1.7 跨 exec 幸存的 PTR 只读 OFD（对 ADR-BA-26 的有限度生命周期说明）

Q3 在跳板地址空间建立的 `M_ro` **不能**在 `exec node` 之后幸存，因为 `exec` 会替换整个地址空间。若在 exec 前关闭 PTR inode 的全部 FD，未链接 memfd 将随最后一次关闭而释放，Node 将无法再观察登记对象。因此设计 I 必须保留且仅保留一个指向同一 PTR inode 的独立 `O_RDONLY` OFD 跨 exec：

1. 在 Q3 中，对 PTR memfd 按与 FD 5 相同的原则执行独立 `open("/proc/self/fd/<tmp>", O_RDONLY | O_CLOEXEC)`，校验 `F_GETFL & O_ACCMODE == O_RDONLY` 以及 device / inode / 既有封印。
2. 关闭全部可写 OFD 与全部可写别名，`munmap` 全部可写 VMA。
3. 将该只读 OFD 安装到经 ADR 写明的固定继承编号（不得与仍需继承的 FD 5、控制通道 FD 冲突；不得把锁定后仍占用的编号 4 重新解释为可写登记 FD）。清除该观察 FD 的 `FD_CLOEXEC`，否则 `exec` 会丢弃它。
4. official-start 复验：访问模式、inode / device、无其它匹配可写 FD、对该映射 `mprotect(PROT_WRITE)` 失败。失败则失败关闭。

这不是把登记源改回可被同 UID 抢注的路径名，也不是恢复 W1 写权限。FD 4 作为写入期登记 FD 的约定保持到 Q3 关闭可写别名之时；锁定之后不得再按“可写 FD 4”打开。

### 1.8 本项结论

P0-01 在设计上为 **CONDITIONALLY CLOSED**，带具名残留：必须接受 ADR-BA-55 的有限度身份迁移；跳板 / Supervisor 必须得到与路径（A）同等的认证；跨 exec 只读 OFD 必须按 §1.7 实现；TM-13 同 UID 残差、事实 B、锁定前 W5 外泄、post-exec dumpable 窗口均未因本屏障而关闭。实现阶段必须用 BAR-* / STOP-* 在目标内核上证明单线程不变量与失败关闭，本轮未运行这些测试。若身份迁移被拒绝，或目标环境无法提供单线程跳板认证，本项必须改标 UNRESOLVED，不得退回设计 II。

---

## 2. P0-02 Seccomp 只能单调收紧

### 2.1 必须撤回的主张

删除第十五轮 §3.5 第 3 步及任何等价表述，包括：锁定成功后“把 `F_STOP_SPAWN` 替换为较宽松的过滤器”；“先拒绝 `clone`，随后再允许 `clone`”；把过滤器同步写成 `PR_SET_NO_NEW_PRIVS` 同步；以及假设 seccomp 能自动解决已有线程的 FD、mapping 或执行状态问题。

必须遵守：

- 已安装的 seccomp filter 不可移除。
- 后续 filter 只能叠加限制。
- 新 filter 的 ALLOW 不能覆盖旧 filter 的 DENY。
- `SECCOMP_FILTER_FLAG_TSYNC` 的范围是：把**调用线程当前的过滤器**同步到同一线程组中的其它现有线程；失败则返回错误，且不得假设部分线程已经同步。TSYNC 失败必须失败关闭。跳板在安装过滤器时应当仍是单线程；若发现其它 TID，不得依赖 TSYNC 去“补救”一个本不应存在的线程，而应失败关闭。
- seccomp 过滤器同步不等于同步 `PR_SET_NO_NEW_PRIVS`。
- seccomp 不以 inode 为作用域，不能表达“允许 `open`，但不得打开 PTR inode 的可写别名”。可写能力撤销仍靠对象状态与只读 OFD，而不是靠永久的 inode 级 seccomp 规则。

### 2.2 线程创建门禁的重新设计

1. **何时阻止创建新线程：** 在跳板锁定完成并 `exec node` 之前，阻止来自**跳板控制流本身**的线程创建（源码与证明：不调用创建线程的原语，并双检任务表）。这不是对将被 Node 继承的过滤器写入 DENY `clone`。
2. **如何保证阻止生效前不存在未纳入屏障的线程：** 进入官方写入与 Q3 前后，`/proc/self/task` 恰好一个 TID。出现额外 TID：失败关闭。
3. **TSYNC 失败或部分同步：** 视为失败关闭。单线程安装时不应需要 TSYNC；若实现仍设置 TSYNC，失败不得继续。不得在多线程 Node 上先 DENY `clone` 再指望 TSYNC 修补。
4. **如何在不放宽过滤器的情况下完成最终锁定：** 跳板与 Node 继承的过滤器在第一层就不 DENY `clone` / `clone3` / `mmap` / `open` / `futex` 等 Node 后续需要的调用。最终锁定靠 Q3 撤销可写 FD / VMA，以及后续只能**追加 DENY** 的过滤器（例如在 official-start 复验成功后追加 DENY `execve` / `execveat`、`ptrace`、`pidfd_getfd`、`process_vm_writev`、`mount`、`unshare`、`io_uring_*`，若这些尚未被 DENY）。
5. **Node.js 与 native addon 对线程创建的实际需求：** `exec node` 之后，即使应用尚未创建 Worker，通常也会出现 libuv 线程池、V8 辅助线程，以及随后可能的官方或未授信 addon 线程。因此 Node 进程必须能够 `clone`。本设计允许这些线程存在的前提是：它们诞生时已经无法获得 PTR 可写能力。未授信 Worker 仍受边界（1）+（2）约束。锁定失败的进程不得“为了让 Node 活下去”而继续生产路径。

若任何修订稿再次出现“先禁止 `clone`，后续再恢复”，本项视为未解决。

### 2.3 分阶段 syscall / action 矩阵与不可逆转换

下列矩阵是设计约束，不是已经实现的 BPF 程序，也不是对未在目标内核验证的辅助调用的完整穷尽。实现阶段必须在目标 arch 上生成精确的 syscall 号表，并把未列出但能复制 / 外泄 FD 或改变挂载 / 凭证的入口纳入同一失败关闭审查。符号名称以 Linux 常规 syscall 名为准。`KILL` 表示 `SECCOMP_RET_KILL_PROCESS`（或经审查的等价失败关闭）；不得用仅仅记录日志的返回值代替。

| 阶段 | 过滤器 | `clone` / `clone3` / `fork` / `vfork` | `execve` / `execveat` | `ptrace` / `pidfd_getfd` / `process_vm_writev` | `mount` / `unshare` / `setns` / `pivot_root` | `io_uring_setup` / `enter` / `register` | `open` / `openat` / `mmap` / `munmap` / `close` / `futex` / `prctl` |
|---|---|---|---|---|---|---|---|
| F0 Supervisor（静态，通常无过滤器或仅有更早的不可逆收紧） | 可选 | 若 Supervisor 自己需要 `clone` 则不得 DENY；本设计预期 Supervisor 也单线程 | 允许对已认证 FD 的 `execveat` | DENY / KILL | 仅在建立只读绑定树期间允许；完成后必须由后续过滤器 DENY | DENY / KILL | ALLOW |
| F1 跳板起始（T1，设置 NNP 之后） | 第一层将被 Node 继承的过滤器 | **ALLOW**（跳板代码仍不得调用） | ALLOW，仅用于随后对已认证 Node 的一次 exec | DENY / KILL | 若暂存挂载尚未完成，可暂 ALLOW；完成后必须追加 DENY。无特权 userns 不是默认批准手段 | DENY / KILL | ALLOW |
| F2 暂存与锁定完成后、`exec node` 前（T5） | 在 F1 上追加，不得放宽 | 仍为 ALLOW | 仍为 ALLOW（即将 exec Node） | 保持 DENY | 追加 DENY（绑定树已只读） | 保持 DENY | ALLOW |
| F3 official-start 复验成功后（T6，可选但推荐） | 在 F2 上追加，不得放宽 | 仍为 ALLOW | 追加 DENY（永久禁止后续 exec） | 保持 DENY | 保持 DENY | 保持 DENY | ALLOW |

不可逆转换：F0→F1→F2→F3。不得从 Fn 回到更早阶段，不得卸载过滤器，不得在新过滤器中 ALLOW 已被先前过滤器 DENY 的调用。NNP 一旦设置不得清除，并应在 F1 之前或同时设置，以便过滤器在 `exec` 后仍然有效。

### 2.4 本项结论

P0-02 在设计上为 **CLOSED — DESIGN ONLY**。删除了先禁后放的 `clone` 路径，并把最后官方写入与锁定前移到单线程跳板，从而使 Node 继承的过滤器不必 DENY `clone`。实现阶段必须用 SEC-* 证明过滤器只能叠加收紧，以及 TSYNC 失败路径。本轮未运行测试。本项关闭并不意味着已有线程的 FD / VMA 状态被 seccomp 自动修好，也不意味着 TM-13 已关闭。

---

## 3. P0-03 `/etc/ld.so.preload` 必须在 exec 前建立信任

### 3.1 第十五轮时序缺陷

第十五轮把 `/etc/ld.so.preload` 与危险 `LD_*` 的复检放在已经 `exec` 的 Child official-start。该时序过晚。对于动态链接的 launcher 或 Node，内核会按 ELF `PT_INTERP` 加载解释器；解释器在把控制交给程序入口之前，就可能读取 `/etc/ld.so.preload`、加载其中对象并运行 constructor。因此“入口处再检查”不能证明不可信 preload constructor 尚未执行。启动器剥离 `LD_PRELOAD` 等环境变量（ADR-BA-08）仍然必要，但不能取消 `/etc/ld.so.preload`，也不能保证 launcher 在验证之前没有先加载不可信 preload。

### 3.2 选定机制：静态 Supervisor stub + 已认证 inode 的只读绑定树

必须有一个**不经过动态加载器**的执行主体来做 exec 前验证。本轮选定静态链接的 Supervisor stub 作为该主体（可以与跳板合为同一静态二进制的两个阶段，但验证阶段必须在任何动态链接映像 `exec` 之前完成）。静态链接使 `/etc/ld.so.preload` 无法在 Supervisor 内运行 constructor。不得把“运维保证主机 preload 为空或镜像不可变”单独写成证明。

若部署使用可度量的不可变根（例如 dm-verity），Supervisor 必须把根哈希或等价度量与构建嵌入 / 硬件根期望值比较，比较失败则失败关闭。不可度量的“只读镜像”不是启动前证明。无特权 user namespace 不是建立绑定树的默认已批准手段；若 `unshare` / bind / `remount,ro` 在不削弱 TM-13 的前提下不可用，失败关闭，不得退回路径上的 TOCTOU 检查。

### 3.3 验证边界与对象身份

Supervisor 在 `exec` 跳板或 launcher 之前，必须对下列对象完成打开、认证与绑定。打开使用 `O_RDONLY | O_CLOEXEC | O_NOFOLLOW`（或经审查的 `openat` 逐分量等价），身份以已打开 FD 的 `st_dev` / `st_ino` / 所有权 / 模式 / 未截断 SHA-256 以及所在挂载的只读性为准，而不是以路径字符串为准。

覆盖范围：

- Bootstrap Authority Child 将要 `exec` 的目标程序（Node 二进制与官方启动脚本 / 官方映像，按既有路径（A））。
- Trusted Launcher / 跳板自身（若该映像是动态链接的；若跳板已与 Supervisor 同为静态二进制，则本项对跳板自身不适用，仍适用于随后的动态映像）。
- 上述每一个动态映像的 ELF interpreter（`PT_INTERP` 所指对象）。
- 两者在即将 exec 进入的命名空间中将看到的 `/etc/ld.so.preload`（以及文档化的等价预加载文件）。
- 所有可能改变 loader 行为的环境变量，包括但不限于第十五轮 §1.4 的 `LD_*` 以及 `NODE_OPTIONS` / `--import` / `--require` / `--experimental-loader`；危险入口必须剥离或拒绝。
- launcher exec 路径与目标程序 exec 路径：优先 `execveat(已认证 FD, "", AT_EMPTY_PATH)`，不得在验证后重新按可写路径字符串打开。
- preload 文件的路径起点、inode、device、owner、mode、所在挂载与内容身份。文件缺失或为空可以通过，但必须证明即将 exec 的命名空间里看到的就是这个已认证的空 / 缺失状态，而不是随后被替换的文件。非空则其中每一项都必须是已认证 TCB 对象。
- 验证与 exec 之间的 TOCTOU：内核在 `exec` 动态链接二进制时仍可能按 `PT_INTERP` 路径打开解释器。因此不得只比较路径。选定缓解是：在私有挂载命名空间中，把已认证的 interpreter、preload、必需的 loader 对象和目标 ELF bind 到新树中的约定路径，`remount,ro` 后进入该树再 `exec`。bind 引用的是已认证 inode；替换原命名空间中的路径名不应改变该 bind。若不能建立该只读树，失败关闭。
- 文件替换、软链接替换、bind mount 与 mount namespace 变化：身份钉在 inode / device / 内容上；跳出受信集合的符号链接失败关闭；exec 之后若 Child 观察到的 inode 与 Supervisor 记录不一致，失败关闭。

### 3.4 如何保证 launcher 在验证之前没有先加载不可信 preload

保证不是靠 launcher 先运行再自检，而是靠：

1. 进程树上，第一个进入本协议的用户态主体是静态 Supervisor，它不受 `/etc/ld.so.preload` 影响；
2. 动态链接的 launcher 或 Node 只有在 Supervisor 完成 §3.3 之后、在只读已认证树中被 `exec`；
3. 因此 launcher 的动态加载器第一次运行时，它所打开的 interpreter 与 preload 已经是已认证 inode。

若 Supervisor 本身被动态链接，或 Supervisor 在验证前就 `exec` 了动态 launcher，本项未闭合。若生产部署不能提供静态 Supervisor（或经度量的等价根与init），本项必须改标 UNRESOLVED，不得用运维声明替代。

### 3.5 fail-closed 与结论

失败关闭至少包括：无法提供静态 Supervisor 或可度量根证明；preload / interpreter / 目标 ELF 认证失败；无法建立只读绑定树；危险环境变量残留；验证与 exec 之间 inode 变化；Child 复验不一致。Child official-start 仍应复验，但那只是二次核对，不是首次建立。

P0-03 在设计上为 **CONDITIONALLY CLOSED**，带具名残留：依赖静态 Supervisor（或可度量不可变根）以及有特权或经批准隔离的挂载操作；无特权 userns 不是默认批准手段；本轮未在目标发行版上验证 loader 在该绑定树中的行为。实现阶段必须用 PRE-* 证明。无法提供这些前提时，本项为 UNRESOLVED。

---

## 4. P0-04 约束 constructor 触发的 dlopen() 与递归运行时加载

### 4.1 缺陷与策略选择

静态递归 `DT_NEEDED` 闭包不能约束一个已经认证的依赖在其 constructor 中再调用 `dlopen()`、`dlmopen()`，或通过 audit / IFUNC / loader 扩展引入新对象。`dlopen` 返回后的 `/proc/self/maps` 检查发生在目标对象 constructor 之后，不能作为执行前认证。

方案 A（禁止非授权动态加载）若在官方 `dlopen` 之前以 DENY `open` / `mmap` 实现，将与 Node 自身后续运行不兼容；若只在用户态约定“constructor 不得 dlopen”，则不是内核 / 加载器强制。方案 A 单独不能在目标 Node / glibc 上作为完整证明。

本轮选定**方案 B：完整预认证可加载对象集合**，并以 Supervisor 安装的 **TCB audit 模块**作为加载器选中对象时的绑定围栏。方案 A 的“禁止集合外对象”是该围栏的失败关闭语义，而不是靠事后再放宽的 seccomp 替换。只读暂存挂载保持第十五轮机制：SONAME 不是对象真实性；官方 `dlopen` 绑定暂存官方路径，而不是单独的 memfd 路径；独特非 TCB `DT_NEEDED` 若无已认证暂存副本则失败关闭；若 `unshare` / tmpfs / `remount,ro` / 复哈希不可用则失败关闭；无特权 userns 不是默认批准手段。

### 4.2 完整可加载集合

完整集合必须在官方构建中声明并由同一构建 / 部署信任根认证，至少包括：

1. 官方 `.node`（路径（A）快照，FD 5 内容）。
2. 其静态递归 `DT_NEEDED` 闭包中每一个对象（系统 TCB 或独特非 TCB），按第 5.2 节拒绝含 `/` 的 `DT_NEEDED`。
3. 构建时显式列出的、官方 constructor 或官方运行时允许再加载的全部对象（可以为空）。为空意味着官方 constructor 与官方运行时不得再加载新对象。
4. 若采用 TCB audit 模块，该模块自身及其 `DT_NEEDED` 必须列入集合，并由 Supervisor 在动态 exec 之前认证。

下列对象**不得**因为“运行时可能用到”而被暗含进集合：任意绝对路径 `dlopen`、应用可写目录中的对象、未列入清单的 NSS / locale / iconv 插件、未授信 addon。惰性 NSS / locale / iconv 若不在预认证集合内，必须通过部署把这些查找关闭或钉死到已认证对象；否则保持为具名残留，不得声称完整认证。Node 主映像及其在 official `dlopen` 之前已经映射的系统 TCB 对象，按第十五轮已映射 inode 比较处理，并受 P0-03 的 exec 前验证约束。

### 4.3 认证时序与绑定

1. Supervisor 完成 P0-03，使动态加载器首次运行时只看到已认证 interpreter / preload。
2. 跳板在任何非 TCB constructor 执行前（官方 `.node` 尚未 `dlopen`，跳板自身若为静态则无此类 constructor），按第十五轮 §1.3–1.7 对集合内对象做数据平面 ELF 解析、FD 认证、只读暂存与复哈希。此时不得 `dlopen` 非 TCB 对象。
3. TCB audit 模块由 Supervisor 在 exec 动态映像时安装（例如经已认证的 `LD_AUDIT` 或等价、且仅指向已认证暂存对象）。该模块属于 TCB，不是应用 ELF 中的 `DT_AUDIT`。应用闭包对象若仍带 `DT_AUDIT` / `DT_DEPAUDIT` / `DT_FILTER` / `DT_AUXILIARY`，继续失败关闭。
4. audit 钩子（实现必须在目标 glibc 上证明其在目标对象 constructor 与重定位完成前看到选中对象，典型候选为 `la_objsearch` / `la_objopen`）必须把加载器实际选中的路径 / FD 对应到已认证集合中的 `st_dev` / `st_ino` / 摘要。不匹配、绝对路径指向集合外、token 展开后指向集合外、`dlmopen` 进入未批准的新命名空间：拒绝加载并令整个启动失败关闭。
5. 跳板在锁定并 `exec node` 之后，official-start 才允许对**暂存官方路径**调用 `dlopen` / `process.dlopen`（建议 `RTLD_NOW`）。路径字符串必须来自代码常量与启动器约定位置，不得来自环境或 argv。
6. `dlopen` 返回后的 maps / inode / Build ID 复核保持为二次核对，**不得**写成 constructor 尚未运行的证明。

IFUNC resolver、audit hooks、以及 constructor 内部的再加载，都必须走同一选中对象绑定。未经验证的 `$ORIGIN` / `$LIB` / `$PLATFORM` 展开结果不是可信路径；展开后的对象必须仍是已认证 FD 对应的 inode。

### 4.4 兼容性与无法证明时的处理

若目标 glibc 不能证明 TCB audit 钩子在每一个随后加载对象的 constructor 之前运行，或 Node 在 official `dlopen` 之前 / 之中会加载完整集合之外的对象且无法关闭或预认证，则依赖闭包必须标为 **UNRESOLVED**，不得声称完整认证。不得以 maps 事后检查填补该缺口。本轮未在目标 glibc / Node 上运行证明，因此设计结论只能是有条件的。

### 4.5 本项结论

P0-04 在设计上为 **CONDITIONALLY CLOSED**，带具名残留：完整可加载集合的完备性（尤其惰性 NSS / locale / iconv 与 Node 运行时加载）尚未在目标环境证明；TCB audit 钩子相对于 constructor 的时序是实现门禁；无特权 userns 不是暂存挂载的默认手段。无法证明时必须改标 UNRESOLVED。本轮不声称完整认证已经在运行时成立。

---

## 5. P1-01 至 P1-05

### 5.1 P1-01 `PR_SET_NO_NEW_PRIVS` 的逐线程语义

`PR_SET_NO_NEW_PRIVS` 是 per-thread 属性，不会因为对 seccomp 使用 `SECCOMP_FILTER_FLAG_TSYNC` 就自动变成进程级传播。不得把 TSYNC 当成 NNP 同步机制。

本轮选定合取策略：

1. 在跳板唯一线程上调用 `prctl(PR_SET_NO_NEW_PRIVS, 1)` 并立即以 `PR_GET_NO_NEW_PRIVS`（或经审查的等价）验证为 1。失败则失败关闭。该位一旦设置不得清除。
2. 在该线程上 `exec node`。NNP 随执行 `exec` 的线程保留，从而使 Node 初始线程带有 NNP。
3. 之后由该线程 `clone` / `fork` 产生的线程与子进程按 Linux 继承语义获得 NNP。这是覆盖“所有相关线程”的证明依赖，必须在目标内核上用 NNP-* 测试，而不是写成已经验证的平台保证。
4. official-start 复验初始线程（以及测试中抽样的 libuv / Worker 线程）均带有 NNP。任一缺失：失败关闭。
5. 作为不可逆补充，F3 可追加 DENY `execve` / `execveat`，永久禁止后续 exec；这补充但不替代 NNP。该 DENY 只能追加，不得先 DENY 再为了 `exec node` 而放回——因此它只能发生在 `exec node` 之后。

设置顺序：NNP → F1（或不 DENY 未来所需调用的首层过滤器）→ 官方写入与 Q3 → `exec node` → 复验 NNP → 可选 F3。TID 枚举与竞赛按第 1 节单线程证明处理。设置失败、复验失败或发现无 NNP 的相关 TID：失败关闭。

P1-01 在设计上为 **CLOSED — DESIGN ONLY**。实现门禁是继承语义与逐线程复验，本轮 NOT RUN。

### 5.2 P1-02 含 slash 的 `DT_NEEDED`

默认策略为**拒绝**。Linux 动态加载器可能把含 `/` 的 `DT_NEEDED` 字符串当作路径名直接加载，而不是按普通库搜索路径解析。出现任一含 `/` 的 `DT_NEEDED`（相对或绝对，包括以 `$ORIGIN` / `$LIB` / `$PLATFORM` 形式嵌入斜杠的路径依赖）：失败关闭，不得加载官方映像，不得进入官方写入。

本轮不启用“确需支持”的例外。若未来需要支持，必须另提 ADR，定义路径绑定与完整认证，并处理 `$ORIGIN`、`$LIB`、`$PLATFORM`、相对与绝对路径、软链接、mount namespace、文件替换与 TOCTOU。未经验证的动态 token 展开结果不得视为可信路径。在该 ADR 批准之前，本项的例外路径不存在。

P1-02 在设计上为 **CLOSED — DESIGN ONLY**。

### 5.3 P1-03 未映射 TCB 依赖与 glibc 实际选中对象的绑定

预先认证的对象 FD 必须与 glibc 实际选中并映射的对象为同一对象，比较 `st_dev` / `st_ino`（以及已记录的摘要）。**路径字符串相同不是对象身份。** 加载后 maps 检查不是 constructor 前证明，只是二次核对。

必须纳入分析并在实现中约束或失败关闭的因素：

- `/etc/ld.so.cache`：cache 可能把 SONAME 解析到与清单不同的 inode（包括 hwcaps 变体）。不得信任 cache 路径字符串。约束方式：系统 TCB 必须与已经映射的 inode 比较；尚未映射的对象必须通过只读绑定树 / 暂存或经认证的、对加载器可见的唯一对象来强制选中已认证 inode。若 cache 仍能把搜索导向未认证对象，拒绝该依赖或把闭包标为 UNRESOLVED。
- glibc hwcaps 目录与优先级：必须在数据平面枚举目标平台上可能被选中的变体，对实际会被选中的那个对象认证，而不是只认证非 hwcaps 路径。
- 默认搜索目录：保持第十五轮受信目录集合，不得私自加入 `/usr/local` 或应用可写根。
- `RPATH` / `RUNPATH`：官方映像存在非空 `DT_RPATH` 或非法 `DT_RUNPATH` 仍失败关闭；允许的 `RUNPATH` 若存在，必须仅为暂存 `$ORIGIN` 且不能把搜索带出已认证集合。
- `$ORIGIN` / `$LIB` / `$PLATFORM` 及其它动态 token：未经验证的展开不是可信路径；展开结果必须落在已认证 inode 上，否则拒绝。
- loader 环境变量：P0-03 已要求在 exec 前剥离或拒绝。
- namespace 与 mount 变化：加载器看到的是绑定树中的只读 inode；Child 复验必须一致。
- 已加载对象与尚未映射对象：已映射 TCB 用 inode 比较；尚未映射对象必须证明随后选中的就是已认证 FD 对应 inode。
- 认证 FD 与最终映射之间的 inode / device 绑定失败：拒绝该依赖，不得加载。

若无法可靠约束 glibc 的实际解析结果，应拒绝该依赖，或将 dependency closure 标记为 UNRESOLVED，不得用“路径相同”通过。

P1-03 在设计上为 **CONDITIONALLY CLOSED**，带具名残留：目标发行版上 cache / hwcaps 的实际选择必须由 DEP-BIND-* 证明；无法证明则改标 UNRESOLVED。

### 5.4 P1-04 Process Quiescence 与 Node.js 执行模型

必须分开论证，不得把“没有未授信 Worker”写成“没有其它可修改 FD 表或 VMA 的执行主体”。

- **Node.js Worker threads：** 共享描述符表与地址空间。锁定前（跳板阶段）不得创建。锁定并 `exec` 之后允许按边界（1）+（2）创建，但它们不能再获得 PTR 可写能力。`isMainThread` 可被桩掉，不得作为唯一检查。
- **V8 isolates：** 同一进程内的 isolate 不是独立的 FD / VMA 主体，但可并发触发进入原生代码。跳板阶段不运行 V8。Node 阶段的隔离靠锁定后对象状态，而不是靠 isolate 边界。
- **libuv 线程池：** `exec node` 之后通常已经存在或即将存在，是 FD / VMA 的潜在并发修改者。因此本轮把 Q3 放在 Node 启动之前。锁定后这些线程可以运行，但不能再打开可写 PTR FD。
- **native addon 创建的线程：** 官方 addon 在跳板阶段尚未加载。锁定后若 addon 创建线程，适用与 Worker 相同的再获取失败条件。未授信 addon 不得投毒，也不得被写成 TCB。
- **异步信号处理：** 跳板在 Q3 前阻塞或失败关闭非同步信号。Node 阶段的信号处理线程 / 回调不得恢复 W1 写权限。
- **动态加载与初始化期间的并发执行：** 由 P0-03 / P0-04 约束。official `dlopen` 发生在锁定与 `exec` 之后时，并发修改 PTR 可写状态的路径应已不存在；若复验发现可写别名，失败关闭。

可测试的运行时约束与部署限制：生产启动路径必须使用本协议的 Supervisor + 跳板，不得直接调用动态链接的 `node` 进入生产身份；锁定前禁止 Worker 与无 `exec` 的 `fork`；锁定失败必须退出生产启动。本轮未运行这些测试。

P1-04 在设计上为 **CLOSED — DESIGN ONLY**，作为 P0-01 选定设计 I 的配套论证。它不关闭 TM-13，也不把 Node TCB 线程写成“不是执行主体”——只是把它们的诞生推迟到可写能力撤销之后。

### 5.5 P1-05 Linux / glibc / 架构兼容性矩阵

下列内容是**设计前提与失败关闭条件**，不是已经在目标环境验证的平台保证。本轮未做官方兼容性测试。CI 工作流在指向 `main` 的 push / pull_request 上使用 Node 22；先前非官方探测使用过 Linux 6.12.113+ 与 Node v24.22.1。二者都不是本轮验收，也不得把其中之一写成唯一已批准运行时。

| 前提 | 设计要求 | 缺失时 |
|---|---|---|
| 操作系统 | 仅 Linux。非 Linux 明确不支持 | 拒绝启动 |
| 内核最低版本 | 保持既有门禁：Linux 5.3 以下不支持（`pidfd` 等既有原语）。实现若依赖更晚的 syscall 号进行 DENY，仍可在较旧内核上对未知号实施过滤器，但不得把未验证的新原语写成 5.3 已保证可用 | 拒绝启动 |
| 必需配置 | `CONFIG_SECCOMP`、`CONFIG_SECCOMP_FILTER`、`CONFIG_PROC_FS`、memfd（`memfd_create` 与 seals）、所需的 mount / PID 命名空间能力。生产暂存 / preload 绑定树需要可证明的挂载操作，且无特权 userns 不是默认批准手段 | 缺失则失败关闭 |
| seccomp / NNP / TSYNC | 必须支持 seccomp 过滤器、`PR_SET_NO_NEW_PRIVS`、以及实现若使用时的 `SECCOMP_FILTER_FLAG_TSYNC`。本设计在跳板单线程安装过滤器，不以 TSYNC 作为单线程证明 | 不支持则失败关闭 |
| pidfd / procfs | 既有 Authority `pidfd` 观察与 `/proc/self/task`、`/proc/self/fd`、`/proc/self/maps` 必须可用且为同一 PID 命名空间 | 失败关闭 |
| memfd | 未链接匿名 memfd、FD 5 封印与独立 OFD 程序必须可用 | 失败关闭 |
| glibc | 最低 glibc 2.30+，且仅为 glibc。musl 及其它非 glibc 不支持。TCB audit 钩子时序必须在目标 glibc 上证明，否则 P0-04 改标 UNRESOLVED | 失败关闭或把相关 P0 改标未解决 |
| Node.js ABI 与 addon 加载 | ESM-only 生产身份；官方加载为 `process.dlopen` / `dlopen` 对暂存官方路径。具体 Node 主版本与 ABI 必须在实现授权时钉死，并在该版本上运行 BAR-* / DL-* / PRE-*。不得把 CI 的 Node 22 或探测用的 v24 写成已经批准 | 未钉死或验证失败则不得启用生产 |
| CPU 架构 | 仅 amd64 与 arm64 | 其它架构拒绝 |
| 编译器与 atomic ABI | 官方跳板 / 原生代码使用已定义的 C11 atomic ABI；精确匹配的 Build ID 与 `sizeof` 仍不是内部 mutex 布局的形式化证明；不得把 C11 外推到未经审查的方言 | 不匹配则官方模块身份不成立 |
| 其它平台 | 不同 PID 命名空间之间的 PTR 共享、未经门禁的构建配置、把跳板实现成已多线程的 Node 进程 | 明确不支持 |

P1-05 在设计上为 **CLOSED — DESIGN ONLY**（作为前提清单）。它不是目标环境已经验证的证明。

---

## 6. FD5 独立 O_RDONLY OFD 与新屏障的时序

FD 5 八段程序保持第十五轮已接受顺序，本轮不重开、不改步骤：

1. 创建临时 memfd；
2. 完成内容写入和 sealing；
3. 通过 `/proc/self/fd/<tempfd>` 以 `O_RDONLY | O_CLOEXEC` 重新 open，建立独立 OFD；
4. 验证 `F_GETFL & O_ACCMODE == O_RDONLY`；
5. 验证 device、inode 和 seals；
6. 安装为 FD 5；
7. 关闭原始可写 OFD 和所有可写 alias；
8. Child 再次验证 FD 5 的 access mode、inode / device 和 seals。

与新屏障的时序关系：

- 步骤 1–7 发生在跳板状态 T1，早于最后官方 PTR 写入（T2）与 Q3（T4）。FD 5 是映像快照，不是 PTR 登记对象；Q3 关闭的是 PTR 可写 FD，不是把 FD 5 关掉。
- 步骤 7 之后、`exec node` 之前，必须清除 FD 5 的 `FD_CLOEXEC`（或在安装为继承编号时不以 `O_CLOEXEC` 作为最终继承标志），否则 Child 看不到 FD 5。这与写入期使用 `O_CLOEXEC` 不矛盾：最终继承前显式调整，并再次执行步骤 4–5 的等价复验。
- 步骤 8 发生在 T6，即 `exec node` 之后、任何官方 `dlopen` 与任何生产观察之前。此时 Q3 已经完成。
- 本项仍是设计级接受，不代表 OFD-* 实现测试已经通过。本轮未运行 OFD-*。

---

## 7. 更新后的源码变更矩阵（仍只是设计）

本轮不修改任何运行时代码、测试、package exports 或构建产物。下表只记录若将来在独立审查批准本修订并另行取得实现授权之后，实现阶段需要触及的设计落点。它不是本轮已经做出的源码变更，也不是实现授权。

| 设计落点 | 预期位置（尚未存在或尚未改动） | 本轮实际源码变更 |
|---|---|---|
| 静态 Supervisor stub、单线程跳板、Q3、跨 exec 只读 PTR OFD | 新的官方 C 二进制 / 启动器，不在当前 TypeScript 树中 | 无 |
| 单调 seccomp 过滤器 F1–F3、NNP 设置与复验 | 同上 | 无 |
| exec 前 preload / interpreter 绑定树 | 同上 | 无 |
| TCB audit 模块与完整可加载集合 | 新的 TCB 对象与构建嵌入清单 | 无 |
| official-start 改为复验锁定、禁止 W1 写入 | 未来官方 JS / N-API 入口 | 无 |
| 公开 `bootstrapProductionTrustedRuntime()` 与环境声明建立路径 | `src/auth/production-bootstrap.ts`、`src/auth/process-trust.ts`、`src/index.ts` | **无。源码级 P0 保持开放** |
| OpenBot Trusted Principal Provider 与 Durable Delegation Store | OpenBot 集成，不在本仓库当前可证明实现中 | **无。P0-SOURCE-02 保持开放** |

当前 PR head 对 `origin/main` 的运行时差异以及文档-only 提交历史，不得被写成这些组件已经落地。

---

## 8. 修订后的确定性测试矩阵

测试设计不等于测试执行。下列全部为 **NOT RUN**。本轮未运行官方测试，也未运行非官方探测。每一失败路径都必须断言：无成功 HELLO，无 Production Identity，无 SQL 连接，无持久 Store，无 migration，无 journal recovery，无 `listen`。必须使用显式屏障与确定性交织，不得只靠 `sleep` 或随机调度。设计级、Linux 集成与目标部署验证按行标注。不得把这些条目写成已经通过。

### 8.1 STOP-*：`SIGSTOP` / `SIGCONT` 不可用作屏障（反例）

| ID | 级别 | 设计意图 |
|---|---|---|
| STOP-01 | Linux 集成 | 多线程进程中由一个 TID 向兄弟发送 `SIGSTOP` 后，发送者亦进入 group-stop，不能继续执行被当作 Q3 的探测步骤；`SIGCONT` 恢复整个线程组。该用例证明设计 II 不可执行，不是可选优化 |
| STOP-02 | 设计级 | 文档与实现不得再包含“主线程 SIGSTOP 其它 TID 后继续扫描”的控制流 |

### 8.2 BAR-*：单线程跳板静止与 Q3

| ID | 级别 | 设计意图 |
|---|---|---|
| BAR-01 | Linux 集成 | 跳板在 T2–T5 期间 `/proc/self/task` 恰好一个 TID；人为 `clone` 后必须失败关闭 |
| BAR-02 | Linux 集成 | 并发线程创建与退出、TID 重用场景下，一旦出现额外 TID 即失败关闭，且不 `exec node` |
| BAR-03 | Linux 集成 | Q3 中途失败、超时、部分 `munmap` / `close` 后不得进入生产 |
| BAR-04 | Linux 集成 | 双扫描发现 FD / VMA 不稳定则失败关闭 |
| BAR-05 | Linux 集成 | 锁定后（含 `exec node` 之后）再获取可写 PTR FD 或 `mprotect(PROT_WRITE)` 必须失败 |
| BAR-06 | 目标部署 | 在钉死的目标内核与 Node 上重复 BAR-01～05 |

修订后的 ISO-13～17 保持第十五轮“锁定扫描必须以屏障为前提”的意图，但屏障完成条件改为单线程跳板 + 任务表证明 + 跨 exec 只读 OFD 复验，而不是 `SIGSTOP` 至 `State:T`。

### 8.3 SEC-*：单调过滤器与 TSYNC

| ID | 级别 | 设计意图 |
|---|---|---|
| SEC-01 | Linux 集成 | 已安装过滤器不可移除；追加过滤器后，先前 DENY 的调用仍被拒绝，即使新过滤器对该调用写 ALLOW |
| SEC-02 | Linux 集成 | 不存在“先 DENY `clone` 再恢复”的实现路径；Node 阶段 `clone` 成功的前提是它从未被 DENY |
| SEC-03 | Linux 集成 | 在人为多线程条件下 TSYNC 失败则失败关闭，且不得开始 Q3 或 exec |
| SEC-04 | 设计级 | 过滤器同步测试不得被写成 NNP 已同步 |

### 8.4 NNP-*：逐线程 NNP

| ID | 级别 | 设计意图 |
|---|---|---|
| NNP-01 | Linux 集成 | 跳板设置后 `PR_GET_NO_NEW_PRIVS == 1` |
| NNP-02 | Linux 集成 | `exec node` 后初始线程仍为 1；随后 `clone` 的线程为 1 |
| NNP-03 | Linux 集成 | 人为制造一个缺失 NNP 的相关 TID（若能在测试夹具中插入）必须失败关闭；TSYNC 不得被用来“修补”NNP |

### 8.5 PRE-*：exec 前 loader / preload

| ID | 级别 | 设计意图 |
|---|---|---|
| PRE-01 | Linux 集成 | 在 Supervisor 验证与 `exec` 之间替换 `/etc/ld.so.preload`（文件替换、符号链接、bind mount）不得使动态进程加载未认证对象；应失败关闭或仍绑定已认证 inode |
| PRE-02 | Linux 集成 | launcher 自身若被直接动态 `exec` 而绕过 Supervisor，不得获得生产身份；证明不可信 preload constructor 可在入口前运行（反例），以及经 Supervisor 的路径不会加载该对象 |
| PRE-03 | 目标部署 | 可度量根哈希不匹配则拒绝启动 |

### 8.6 DL-* 与 DEP-*：constructor 加载、slash、解析绑定

| ID | 级别 | 设计意图 |
|---|---|---|
| DL-01 | Linux 集成 | constructor 触发的 `dlopen` 指向集合外对象：加载被拒绝，启动失败关闭，且该对象 constructor 不得被当作已认证执行 |
| DL-02 | Linux 集成 | constructor 触发的 `dlmopen` 默认失败关闭 |
| DL-03 | Linux 集成 | 绝对路径 `dlopen`、audit、token 展开指向集合外：失败关闭 |
| DEP-SLASH-01 | Linux 集成 | 含 `/` 的 `DT_NEEDED` 被拒绝 |
| DEP-TOK-01 | Linux 集成 | `$ORIGIN` / `$LIB` / `$PLATFORM` 展开到集合外被拒绝 |
| DEP-BIND-01 | Linux 集成 | `ld.so.cache` 与 hwcaps 解析若会选中与认证 FD 不同的 inode，必须失败关闭，不得因路径字符串相同而通过 |
| DEP-BIND-02 | Linux 集成 | 认证 FD 与加载器最终映射 inode / device 不一致：失败关闭 |
| DEP-BIND-03 | 设计级 | 不得把 post-load maps 检查写成 constructor 前证明 |

### 8.7 NODE-*：Worker / addon 并发

| ID | 级别 | 设计意图 |
|---|---|---|
| NODE-01 | Linux 集成 | `exec node` 之后 libuv / V8 / Worker / addon 线程可运行，但不能获得 PTR 可写能力 |
| NODE-02 | Linux 集成 | 锁定前若以测试夹具注入 Worker 或无 `exec` 的 `fork`，失败关闭 |
| NODE-03 | 设计级 | “无未授信 Worker”不得当作“无其它 FD / VMA 修改者”的证据 |

### 8.8 OFD-*：FD 5 独立只读 OFD（既有设计，仍 NOT RUN）

第十五轮 OFD-* 保持：独立 OFD、`F_GETFL` 访问模式、device / inode / seals、关闭可写别名、Child 复验，以及与 Q3 / `exec` 的时序（本轮 §6：先 1–7，后屏障与 exec，再步骤 8）。全部仍为 NOT RUN，不是已经通过。

### 8.9 启动器 / 跳板 / Child 异常退出与资源耗尽

保持第十五轮 §7.6 的意图：任一阶段异常退出、FD 耗尽、`/proc` 不可读、挂载失败，均失败关闭，并断言第 8 节开头的副作用禁令。NOT RUN。

---

## 9. 仍未解决的风险、部署前提与不支持的平台

第十五轮 §8 第 1–41 项及更早保留项，除被本轮明确修订者外全部保留。下列各项必须保持诚实，不得把它们写成已经消失。

1. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。**
2. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有足以使自己成为启动器 UID 的能力的攻击者，超出普通应用模型。**
3. **真实 OpenBot Trusted Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**（UNVERIFIED），当前 CogniWeave 源码中为硬编码缺失 / 必须硬失败。本轮不把它们换成可运行默认值。
4. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。可度量根哈希若被采用，也只是 P0-03 的可选前提，不是方案 C 已经实现。
5. **本协议绑定 Linux 同一 PID 命名空间与所列原语、指定 glibc 2.30+ 与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。不支持的平台明确包括：非 Linux；非 amd64 / 非 arm64；musl 及其它非 glibc；不同 PID 命名空间之间的 PTR 共享；Linux 5.3 以下；未经门禁的编译器 / 构建配置；把跳板实现成已多线程的 Node 进程。
6. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。**
7. **事实 B 不可证明。**
8. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。**
9. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在“先连接 Postgres 再因 Provider 缺失失败”的缺口，获批实现必须先关掉它。
10. **官方 Supervisor / 跳板与健壮互斥量的用户态发出方式是获批后的实现任务。**
11. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭。
12. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。**
13. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖 PTR memfd 与原子发布字真正落地。**
14. **封印方案 A 之下，互斥量 memfd 与 PTR memfd 都没有内容完整性封印。** 映像快照 memfd 的写封印不得被说成 PTR 也已被写封印。
15. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。**
16. **本文件与第十五轮至第七轮文件均未经独立审查批准，也未获得实现授权。** 当前运行时 tip `42a387a` 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。公开 `bootstrapProductionTrustedRuntime()` 仍可触发 `applyOfficialProductionTrustEstablishment()`；`process-trust.ts` 仍可基于模块加载前环境声明、经该公开路径建立 production trust。
17. **同 UID `pidfd_getfd(2)`（或 `/proc/<pid>/fd` 同类通道）以及同 UID ptrace 残差，在未缩小威胁模型下仍未整体闭合。** 方案 L / P0-01-TM-13 保持。设计 I 不声称关闭 TM-13。方案 A 的独立 UID tracer 亦未获批准为默认。
18. **精确匹配的配套 Build ID、glibc 版本字符串与 `sizeof` 仍不是内部 mutex 布局的形式化证明。**
19. **固定 FD 4 与固定 FD 5 都是与已锁定 FD 3 同类的实现约定。** 写入期 FD 4 在 Q3 被关闭；其后不得把占用该编号的其它 FD 重新解释为可写登记 FD。跨 exec 幸存的是独立只读观察 OFD。
20. **Worker 与主 isolate 的识别依赖 N-API 实例数据 / isolate cookie 在获批实现中被正确保存。** JS `isMainThread` 与 cmdline 可被伪造，不得作为唯一检查。
21. **`gettid() == getpid()` 只排除 Worker 线程，不能认证官方 addon。**
22. **post-exec dumpable 重置窗口保持。**
23. **无 `exec` 的 `fork` 不被 `FD_CLOEXEC` 覆盖；锁定前若已发生则不能收回。** 设计 I 把该禁令放在跳板阶段，但仍不能收回更早发生的 fork。
24. **锁定前 W5 外泄与句柄送出不能被本屏障收回。**
25. **就地改写残差保持。**
26. **继承的 FD 4 或 FD 5 在官方入口前被关闭或占用，属于失败关闭条件，不是相容性成功。**
27. **惰性 NSS / locale / iconv 等插件若不在预认证集合内，仍在预加载闭包之外。** 不得声称完整认证已经覆盖它们。
28. **无特权 userns 不是建立暂存挂载或 preload 绑定树的已批准默认手段**，以免悄悄削弱 TM-13。
29. **TCB audit 钩子相对于 constructor 的时序、以及完整可加载集合的完备性，尚未在目标 glibc / Node 上证明。** 无法证明则 P0-04 必须改标 UNRESOLVED。
30. **本轮引入的新残留：** 有限度官方写入点迁移若被审查拒绝，P0-01 回到 UNRESOLVED；`exec` 拆除 `M_ro`，必须依赖幸存只读 OFD，该 FD 若被设置 `FD_CLOEXEC` 或在入口前关闭则失败；静态 Supervisor 与挂载绑定树的部署前提缺失时 P0-03 回到 UNRESOLVED。

---

## 10. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01 至 ADR-BA-54 编号保持。本轮新增自 ADR-BA-55 起。下列有限度修订只改写与本轮必需的句子，不重开已接受的 FD 5 八段程序、方案 B 线性化、封印方案 A、Worker 边界或绑定头布局。

### ADR-BA-48 有限度修订：R14-LOCKDOWN 的扫描必须以可证明屏障为前提，但该屏障不得是 `SIGSTOP` group-stop

保持“扫描必须以屏障成功为前提”。撤回任何把 `SIGSTOP` / `SIGCONT` 或“主线程发信号后继续执行”写成该屏障的句子。屏障的可执行形式见 ADR-BA-55 与 ADR-BA-56。

### ADR-BA-54 有限度修订：R14-LOCKDOWN 必须在可证明的静止条件之后进入扫描临界区

保持失败关闭与双扫描要求。完成条件修订为：跳板进程 `/proc/self/task` 恰好一个 TID，且 FD / VMA 双扫描稳定；不是其余 TID 的 `State:T`。

### ADR-BA-08 有限度补充：环境剥离必要但不充分

启动器在 exec 边界剥离危险 `LD_*` 与应用预加载入口的要求保持。补充：这不能代替 exec 前对 `/etc/ld.so.preload` 与 `PT_INTERP` 的对象级验证，见 ADR-BA-58。

### ADR-BA-26 有限度生命周期说明

登记源仍是启动器创建的未链接匿名 memfd。补充：设计 I 下，写入期 FD 4 在 Q3 关闭；跨 `exec` 必须幸存一个指向同一 inode 的独立 `O_RDONLY` OFD，且不得带 `FD_CLOEXEC`。不得把锁定后的编号 4 重新解释为可写登记 FD。见 ADR-BA-64。

### ADR-BA-01、ADR-BA-06、ADR-BA-45、ADR-BA-46、ADR-BA-49、ADR-BA-50、ADR-BA-51、ADR-BA-52、ADR-BA-53

编号与既有决定保持。ADR-BA-01 的 attach-or-refuse 设计不关闭源码级 P0。ADR-BA-52 由 ADR-BA-59 补充 constructor 触发加载，不删除闭包对象级认证。ADR-BA-53 的 FD 5 程序不被本轮修改。

### ADR-BA-55 选定设计 I：最后官方 PTR 写入与 R14-LOCKDOWN 在单线程已认证跳板中、于 `exec node` 之前完成

正式记录有限度身份迁移：官方发布 / 锁定身份前移到跳板；官方模块身份与官方启动路径身份仍在 `exec node dist/official-start.js` 与 Canonical 模块加载处成立，但不再作为最后 W1 写入的前置门禁；official-start 只复验锁定并禁止再写入。不得静默替换 official-start 文件名约定、FD 编号约定或三条 `SCM_RIGHTS` FD。若本 ADR 被拒绝，P0-01 为 UNRESOLVED，不得退回设计 II。

### ADR-BA-56 `SIGSTOP` / `SIGCONT` 不是进程静止屏障

`SIGSTOP` 产生进程级 group-stop；`SIGCONT` 恢复整个进程组。禁止将该机制或等价作业控制停止用作 Q3 屏障。

### ADR-BA-57 seccomp 只能单调收紧

已安装过滤器不可移除；后续只能叠加限制；新过滤器的 ALLOW 不能覆盖旧过滤器的 DENY。任何会被 Node 继承的过滤器不得 DENY 随后仍需要的 `clone` / `clone3`。禁止先 DENY 后恢复。TSYNC 不同步 NNP。

### ADR-BA-58 exec 前 loader / preload 验证

静态 Supervisor stub（或可度量不可变根加上同等验证）必须在任何动态链接映像 exec 之前，认证 ELF、PT_INTERP、`/etc/ld.so.preload`、loader 环境，并把已认证 inode 放入只读绑定树。Child official-start 复检只是二次核对。无特权 userns 不是默认批准手段。运维保证不是证明。

### ADR-BA-59 完整可加载集合与 TCB audit 围栏

在方案 B 之上，必须在非 TCB constructor 执行前预认证完整可加载集合，并用 TCB audit 模块把加载器实际选中对象绑定到已认证 FD。事后 maps 检查不是 constructor 前证明。无法在目标 glibc / Node 上证明则把依赖闭包标为 UNRESOLVED，不得声称完整认证。应用 ELF 中的 `DT_AUDIT` 仍被拒绝。

### ADR-BA-60 `PR_SET_NO_NEW_PRIVS` 是 per-thread

在跳板唯一线程上设置并验证；经 `exec` / `clone` 继承；official-start 复验。不得把 seccomp TSYNC 当成 NNP 同步。失败则失败关闭。

### ADR-BA-61 含 `/` 的 `DT_NEEDED` 默认拒绝

在另提并批准的例外 ADR 之前，不存在被允许的含 slash 依赖路径。

### ADR-BA-62 认证 FD 必须绑定 glibc 实际选中的对象

必须分析 cache、hwcaps、默认搜索目录、RPATH/RUNPATH、动态 token、loader 环境、命名空间与挂载。路径相同不是对象身份。无法约束则拒绝该依赖或把闭包标为 UNRESOLVED。

### ADR-BA-63 兼容性前提缺失则拒绝启动

第 5.5 节矩阵是失败关闭条件，不是未经目标环境验证的平台保证。

### ADR-BA-64 跨 exec 幸存的 PTR 只读观察 OFD

因 `exec` 拆除 VMA，跳板 `M_ro` 不幸存。Q3 必须留下指向 PTR inode 的独立 `O_RDONLY` OFD 且清除 `FD_CLOEXEC`，供 official-start 复验。这不恢复写权限。

---

## 11. 本轮已解决问题、未解决问题与设计结论

### 11.1 逐项关闭表

结论只使用规定取值。证据指设计文本与撰写时核验，不是已经执行的测试，也不是生产验证。

| ID | 问题 | 设计修订位置 | 证据 | 测试状态 | 结论 |
|---|---|---|---|---|---|
| P0-01 | 可执行的 Process Quiescence Barrier；删除 SIGSTOP 设计 II | §1，ADR-BA-55/56/64，对 ADR-BA-48/54 的有限度修订 | 选定设计 I：单线程已认证跳板在 `exec node` 前完成最后写入与 Q3；给出状态机、时序图、失败表与跨 exec 只读 OFD；明确若身份迁移被拒绝则改标 UNRESOLVED；TM-13 未关闭 | 设计级 BAR-* / STOP-* 均为 NOT RUN | CONDITIONALLY CLOSED |
| P0-02 | seccomp 只能单调收紧；禁止先禁后放 `clone` | §2，ADR-BA-57 | 删除宽松替换；F1–F3 矩阵中 `clone` 从未被 DENY；线程门禁改由跳板单线程证明承担 | SEC-* NOT RUN | CLOSED — DESIGN ONLY |
| P0-03 | `/etc/ld.so.preload` 与 loader 信任必须在 exec 前建立 | §3，ADR-BA-58，对 ADR-BA-08 的补充 | 静态 Supervisor + 已认证 inode 只读绑定树；官方入口复检降为二次核对；运维保证不是证明 | PRE-* NOT RUN | CONDITIONALLY CLOSED |
| P0-04 | constructor 触发的 `dlopen` / `dlmopen` 与递归运行时加载 | §4，ADR-BA-59 | 选定方案 B + TCB audit 围栏；明确事后 maps 不是前认证；无法证明则 UNRESOLVED；不声称完整认证 | DL-* NOT RUN | CONDITIONALLY CLOSED |
| P1-01 | `PR_SET_NO_NEW_PRIVS` 逐线程语义 | §5.1，ADR-BA-60 | 跳板唯一线程设置并验证；继承语义；TSYNC 不是 NNP 同步 | NNP-* NOT RUN | CLOSED — DESIGN ONLY |
| P1-02 | 含 `/` 的 `DT_NEEDED` | §5.2，ADR-BA-61 | 默认拒绝，本轮无例外路径 | DEP-SLASH-* NOT RUN | CLOSED — DESIGN ONLY |
| P1-03 | 未映射 TCB 与 glibc 实际选中对象的绑定 | §5.3，ADR-BA-62 | 要求 inode / device 绑定并分析 cache / hwcaps / token；路径相同不是身份 | DEP-BIND-* NOT RUN | CONDITIONALLY CLOSED |
| P1-04 | Quiescence 与 Node 执行模型 | §5.4 | 将 libuv / V8 / Worker / addon 的诞生放在可写能力撤销之后；不把“无未授信 Worker”等同于无其它修改者 | NODE-* NOT RUN | CLOSED — DESIGN ONLY |
| P1-05 | Linux / glibc / 架构兼容性矩阵 | §5.5，ADR-BA-63 | 列出前提与缺失时拒绝条件；不写成已验证平台保证 | 兼容性测试 NOT RUN | CLOSED — DESIGN ONLY |
| P2-01 | 审计元数据必须与可核验仓库状态一致 | §0、§14 | 撰写时独立核对 PR #2 HEAD `b3a498f`、main `4d71354`、CI UNVERIFIED；不编造未来 SHA；不把“尚未提交”写成永久状态 | 不适用 | CLOSED — DESIGN ONLY |
| FD5 OFD | 独立 `O_RDONLY` OFD 八段程序 | §6 | 保持第十五轮程序，只补充与新屏障 / exec 的时序 | OFD-* NOT RUN | CLOSED — DESIGN ONLY（设计级接受，测试未过） |
| P0-SOURCE-01 | 公开 bootstrap 仍能建立 Production Trust | §0.1、§7、§9 第 16 项 | PR head 与 `42a387a`：`bootstrapProductionTrustedRuntime()` 第 431–436 行调用 `applyOfficialProductionTrustEstablishment()`；`process-trust.ts` 第 237、356–381 行；`src/index.ts` 第 481 行公开导出。`origin/main` 无这两份源文件。本轮无源码变更 | 未作为本轮实现测试 | OPEN |
| P0-SOURCE-02 | OpenBot 集成信任服务未证明 | §0.5、§7、§9 第 3 项 | 锁定对象 `d20d7f7` 上仅见设计契约与诊断域 DelegationStore；CogniWeave 第 330–342 行仍硬失败。工作区无当前 `origin/main` 指向该锁定 SHA。标记 UNVERIFIED | 未证明 | OPEN |

### 11.2 本轮仍未关闭、必须保持诚实的问题

源码级 P0-SOURCE-01 与 P0-SOURCE-02；事实 B；可变 PTR / 互斥量 memfd 无内容完整性封印；未缩小模型下的同 UID `pidfd_getfd` / ptrace；post-exec dumpable 窗口；锁定前无 `exec` 的 `fork`；锁定前 W5 外泄；Build ID 不是形式化布局证明；就地改写残差；继承 FD 在官方入口前被关闭或占用；可被伪造的 `isMainThread` / cmdline；惰性 NSS / locale / iconv；无特权 userns 不是默认批准手段；TCB audit 时序与完整可加载集合完备性未在目标环境证明；身份迁移或 Supervisor / 绑定树前提被拒绝时相关 P0 回到 UNRESOLVED。

### 11.3 协议状态机变化

跨进程方案 B 线性化、认领字、发布字与绑定头字段布局不重开。变化限于：（1）最后官方 PTR 写入与 R14-LOCKDOWN 前移到单线程跳板；（2）official-start 改为复验与禁止再写入；（3）seccomp 单调收紧且不 DENY 将被 Node 需要的 `clone`；（4）exec 前 Supervisor 验证与只读绑定树；（5）完整可加载集合与 TCB audit 围栏；（6）跨 exec 幸存的 PTR 只读 OFD。若审查拒绝 ADR-BA-55，必须按第 1.2 节回到 UNRESOLVED，不得拆东补西退回 SIGSTOP。

### 11.4 设计结论

只要任一 P0 未关闭，整体安全结论必须为 **NOT APPROVED**。本轮即使将 P0-01～P0-04 记为设计级有条件关闭或设计级关闭，**P0-SOURCE-01 与 P0-SOURCE-02 仍为 OPEN 的 P0**，因此整体结论为：

**NOT APPROVED**

这不是设计批准，不是实现授权，不是验收。PR MERGEABLE 不等于安全批准。空的 Workflow Runs 等于 CI UNVERIFIED。

---

## 12. 一致性审查摘记

| 主题 | 落点 |
|---|---|
| 删除 SIGSTOP 设计 II，选定设计 I 并做有限度身份迁移 | §1，ADR-BA-55/56 |
| 单调 seccomp 与不可恢复的 `clone` DENY | §2，ADR-BA-57 |
| exec 前 preload / interpreter | §3，ADR-BA-58 |
| constructor 触发加载 | §4，ADR-BA-59 |
| NNP、slash、真实解析、Node 模型、兼容性矩阵 | §5，ADR-BA-60～63 |
| FD 5 时序与跨 exec 只读 PTR OFD | §6，ADR-BA-64 |
| 源码不变，源码级 P0 保持 | §0.1、§7、§11.1 |
| 测试设计全部 NOT RUN | §8 |
| 审计元数据与撰写时仓库状态 | §0、§14 |
| 方案 L，P0-01-TM-13，W1–W6，方案 B，封印方案 A，唯一 `claim_word`，规范私有快照，Worker（1）+（2） | 保持 |
| ADR-BA-01～54 | 保持编号；本轮对 08 / 26 / 48 / 54 作有限度修订并新增 ADR-BA-55～64 |
| 源码级 P0（`42a387a` 环境驱动建立路径与公开 bootstrap；OpenBot 集成 UNVERIFIED） | 本轮不能修复 |

---

## 13. 本文不声称的事项

- 不声称本轮是设计批准、实现授权、安全批准、验收或允许进入 CW-09-03。
- 不声称已经修改运行时源码、已经实现 Supervisor / 跳板 / 过滤器 / audit 围栏，或已经通过任何测试。本轮测试设计全部为 NOT RUN。
- 不声称 PR MERGEABLE、基线 CLEAN 或历史 main / PR #1 CI 构成安全批准或本 PR 头 CI 已通过。本 PR 头 / 本分支 Workflow Runs 为空，CI 为 UNVERIFIED。
- 不声称 P0-SOURCE-01 或 P0-SOURCE-02 已关闭或减弱。
- 不声称原始 PTR 写权限已经整体闭合，或同 UID `pidfd_getfd(2)` / ptrace 在未缩小威胁模型下已经闭合。
- 不声称 `SIGSTOP` 屏障可被修补为可执行，或方案 A 的同 UID tracer 已经关闭 TM-13。
- 不声称已安装 seccomp 过滤器可以被更宽松的过滤器替换，或 Node 阶段的 `clone` 来自对先前 DENY 的恢复。
- 不声称 Child official-start 复检足以阻止 preload constructor 在入口前运行。
- 不声称静态 `DT_NEEDED` 闭包或事后 `/proc/self/maps` 检查已经完整认证 constructor 触发的加载。本轮不声称完整认证已在目标 glibc / Node 上得到证明。
- 不声称无特权 user namespace 已被批准为默认暂存 / 绑定树手段。
- 不声称事实 B、可变 PTR / 互斥量 memfd 内容完整性、锁定前 W5 外泄、Build ID 形式化布局证明、或可伪造的 `isMainThread` / cmdline 已经闭合。
- 不声称撰写时尚未提交的状态是永久当前状态；若随后经明确安排将本文件单独提交到现有未合并的 PR #2，以实际提交 SHA 与交付报告为准。
- 不声称 OpenBot 工作副本 HEAD 或当前远处 `origin/main` 等于已锁定对象 `d20d7f7`，或 Knowledge SDK 当前 `origin/main` 等于已锁定对象 `b953c992`。

---

## 14. GitHub 基线核验与结论

本轮撰写时重新独立核对的 GitHub / 工作区事实如下。撰写时本文件只存在于本地工作区，尚未提交或推送，也不编造未来 SHA。若随后经明确安排将本文件单独提交到现有未合并的 PR #2，以实际提交 SHA 与交付报告为准，不得把撰写时的未提交状态写成永久当前状态。不得推送 main，不得合并。本轮相对当前 HEAD 的文件变更在撰写时尚未发生提交；当前 HEAD 相对其父提交只包含第十五轮文档。

- 仓库：`https://github.com/flykingvip-cloud/cogniweave`
- PR #2：`https://github.com/flykingvip-cloud/cogniweave/pull/2`，状态为 OPEN、非 draft、MERGEABLE、`mergeStateStatus=CLEAN`、未合并；`reviewDecision` 为空，不得写成已批准
- 工作分支：`cw-09-02-trusted-actor-binding`，与 `origin/cw-09-02-trusted-actor-binding` 同为 `b3a498fd261c89e5e886fff6b42333bd0113323d`
- PR 头提交：`b3a498fd261c89e5e886fff6b42333bd0113323d`（第十五轮文档提交；父提交 `948ef61c5d197d3f7e454ae91d5ff238edb31cff`；说明 `docs: add R5-B-R1-R14 dependency closure, FD5 OFD and lockdown barrier`）
- 该头提交相对其父提交的变更：仅 `docs/cw-09-02-r5-b-r1-r14-dependency-closure-fd5-ofd-and-lockdown-barrier.md`（784 行插入）
- PR 基分支 `cw-09-01-canonical-scope-auth`：`8c758b9207289f7fd4338ffda004bbd44da03857`；相对基分支 ahead 24、behind 0
- `origin/main`：`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`；相对 `origin/main` ahead 26、behind 0
- 运行时 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`；其后直至 PR 头的提交均为文档-only
- 本文件对应 commit：无（撰写时尚未提交、尚未推送，不编造未来 SHA）
- 当前工作区相对 HEAD 的未跟踪残留仍包括 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 以及第十三轮本地文件 `docs/cw-09-02-r5-b-r1-r12-ptr-write-authority-and-launcher-isolation.md`；本轮不碰它们，也不把它们加入提交。第十五轮文档已跟踪于 HEAD，不再是未跟踪文件
- 当前树中没有 `binding.gyp`、没有 `native/` 实现目录、也没有 `*.node`
- CI / Workflow Runs：针对 PR #2 头 `b3a498f` / 本分支的 `gh run list` 与 `actions/runs?head_sha=b3a498f` 均为空，`gh pr checks 2` 报告 no checks，记为 UNVERIFIED。`ci.yml` 只在指向 `main` 的 push / pull_request 时触发。本轮未运行测试。不得借用历史 `main` 或 PR #1（`cw-09-01-canonical-scope-auth`）的成功 Run
- 第十五轮文档哈希未变：`48f4c502edc402f004f067c3b483c0eed32cc03ca6f979231baaec6351c2ae18`（784 行，119424 字节）
- 第十四轮文档哈希未变：`4164507956d5ca0f88bd8de059ee45f60cc96b649e72a204b405002ac7deb735`（702 行，114066 字节）
- 第十三轮文档哈希未变：`ae0acfc36676a354b8d2649e0639eeffbfcff9b2bb2517214dcca448d1b7ef4b`（684 行，104577 字节）
- 第十二轮文档哈希未变：`7a8564adb80587359c862866b596c61f0a48f87b890e4e6a56fd1606c6b0c723`（850 行，131950 字节）
- 第十一轮文档哈希未变：`7e377647499bee46832f2938af4e4411d0634a6ff18cc1f098ed308daae655c4`（1027 行，145651 字节）
- 第十轮文档哈希未变：`4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`（827 行，110720 字节）
- 第九轮文档哈希未变：`4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`（813 行，96925 字节）
- 第八轮文档哈希未变：`a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`（839 行，97317 字节）
- 第七轮文档哈希未变：`0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`（756 行，94242 字节）
- 第六轮文档哈希未变：`40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`（3015 行，370466 字节）
- OpenBot 锁定对象 `d20d7f7cd45199da0b68d9623336d4e69c999223` 已在本地对象库中读取，但工作区内没有任何 clone 的 `origin/main` 仍指向该 SHA；本轮未 fetch。对该对象的生产 Principal Provider / Durable Delegation Store 集成证据为 UNVERIFIED。Knowledge SDK 锁定对象 `b953c9922cc1096e0e88455dab6746c01a9d27f9` 仍可读，但不得用当前 `origin/main` `e84809a373e6c025db198978de4e052342a00796` 替换该锁定

本轮状态见文首标记。本轮完成仍然不是设计批准，也不是实现授权，也不是验收，也不是 Bootstrap Authority 已经安全，也不是允许合并或生产启用。下一步实现仍须在独立审查明确批准本修订之后，另行给出明确授权。本轮不允许进入实现、不允许开始 CW-09-03、不允许把本文件的完成当成下一轮实现授权。本轮只补齐设计证明，并等待新的独立设计审查。
