# CW-09-02-R5-B-R1-R8 Bootstrap Authority 原生互斥量映射与进程信任状态订正（第九轮）

状态：NINTH-ROUND NATIVE MUTEX MAPPING AND STATE CORRECTION SUBMITTED — PENDING INDEPENDENT REVIEW

本文是针对第八轮协议一致性订正的后续原生互斥量映射、进程级登记与状态命名订正，**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第八轮文档仍是先前设计草稿，本文件对其进行订正，但并不因此获得批准地位。独立审查明确批准本文件，并且另行给出明确的实现授权之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建提交或推送、不得合并 PR #2、不得开始 CW-09-03。完成本文档不等于实现或 CI 验收。

撰写时间：2026-11-29 11:34 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。

工作区 HEAD：`96f568b8caa32ed304dcb990406175ac7043ab73`（`cw-09-02-trusted-actor-binding`；其父提交为 `04f2ff159281d51979d2dc95ecf477b3a5a37e41`）。运行时/实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `96f568b` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`、`04f2ff1`、`96f568b`）均为文档-only 文件，**不得被当作已经实现 Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化、进程级原生登记，或本轮所述的映射与状态订正**。PR #2 仍为 OPEN、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本轮不创建提交、不推送、不合并、不改 main。

前序文档（本轮不修改、不覆盖；除下文明确订正的条款外，不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r7-protocol-consistency-correction.md`（第八轮协议一致性订正；提交 `96f568b8caa32ed304dcb990406175ac7043ab73`；SHA-256 `a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`，839 行，97317 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r6-source-code-gap-closure.md`（第七轮源码缺口闭合设计；提交 `04f2ff159281d51979d2dc95ecf477b3a5a37e41`；SHA-256 `0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`，756 行，94242 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`（第六轮威胁模型；提交 `eb82ed8139d570cdc2e48dfa23faf05d7397b1e3`；SHA-256 `40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`，3015 行，370466 字节）。本轮撰写前已重新散列，哈希未变。
- 更早的 r1-r4 文件保持原位。未跟踪的本地残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 本轮不上传、不删改，也不当作有效设计的一部分。

本文件可以独立阅读，不要求审查者同时打开第八轮全文。已锁定且本轮**不重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）——唯一线性化点仍是启动器在已经发送合法 COMMIT、并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的所有者线程 `T_owner`，对进程共享健壮提交权互斥量执行成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意 preload 由启动器在 exec 边界剥离（ADR-BA-08）；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`；授权交集仍为 User ∩ Agent ∩ Tenant ∩ Resource Policy；默认拒绝，不得降级为调用方注入；`CLOCK_BOOTTIME` 仍是 Authority 时效时钟，互斥量等待仍使用 `CLOCK_MONOTONIC` 有界切片（ADR-BA-16、ADR-BA-21）；`COMMITTED_UNCONSUMED` 不可重放、不可转让（ADR-BA-20，本轮只把它的进入条件写精确，不改变该终态的禁止项）。不得声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。

本轮订正的核心是：消除第八轮把“Child 在收到 FD 之后新建可写映射”与“交付前对互斥量 memfd 施加 `F_SEAL_FUTURE_WRITE`”同时写进同一设计所造成的不可实现冲突；把进程级唯一登记从“某一个 `.node` 映像的 C 静态存储”提升为不依赖单一共享对象实例的 OS 对象；把 `AUTHORITY_CONSUMED` 与事实 A 之后的提交观察 / 生产身份建立从名称上拆开；把 `COMMITTED_UNCONSUMED` 精确写成“事实 A 已立，但原 Child 没有成功完成生产身份建立”的终态；并收紧 OpenBot Prepare / Activate 契约与互斥量 ABI 核对。

ADR-BA-01 至 ADR-BA-25 保持编号与正文地位。本轮新增 ADR-BA-26 至 ADR-BA-30，只记录本轮必须作出的一致性订正及其与既有 ADR 的关系，不废止既有编号。凡须修订旧 ADR 的条款，均在第 10 节列出原条款、冲突、修订原因与影响，不得静默覆盖。凡与本轮明确订正条款冲突的第八轮、第七轮或第六轮机制性措辞，以本文件第 1–5 节与 ADR-BA-26～30 为准；未订正部分仍以第六轮锁定语义、第七轮源码映射与第八轮已采纳的可实现订正为准。

为避免与 ADR-BA-17 已拒绝的线性化“方案 A”（poll+CAS 或非方案 B 的提交路径）混淆，本文件凡提到本轮互斥量封印选择时，一律写作**封印方案 A** 或**互斥量 memfd 封印方案 A**。

---

## 0. 基线、范围与对第八轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `96f568b` 所包含的运行时 tip `42a387a` 源码。`96f568b` 只新增第八轮文档，没有改变运行时。主要被核对象与第八轮 §0.1 / 第七轮 §1 一致，抽查行号在本轮撰写时仍然成立：

- `src/auth/process-trust.ts`：`captureEnvironmentClaim()` 第 154 行；`frozenEnvironmentClaim` / `snapshot` 约第 238–244 行；`isProductionTrustBoundaryActive()` 第 272 行；`applyOfficialProductionTrustEstablishment()` 第 356 行；`markOfficialProductionTrustFailedClosed()` 第 388 行；`installSimulatedProcessTrustForTests()` 第 407 行。
- `src/auth/production-bootstrap.ts`：`createOfficialProductionStores()` 第 259 行；`resolveProductionEngineConfig()` 第 268 行；`createRealProductionPrincipalProvider()` 第 330 行；`createRealProductionDelegationStore()` 第 337 行；`bootstrapProductionTrustedRuntime()` 第 431 行。
- `src/auth/trusted-runtime.ts`：`issueProductionRuntimePermit()` 第 261 行；`createSealedProductionRuntime()` 第 295 行。
- `src/index.ts`：公开导出 `bootstrapProductionTrustedRuntime` 第 481 行、`runCogniWeaveCli` 第 557 行。
- `src/cli.ts`：`runCogniWeaveCli()` 第 805 行；生产边界下 `serve` 调用 `bootstrapProductionTrustedRuntime()` 第 874–893 行。
- `bin/cogniweave.mjs` 第 5–16 行：直接导入 `dist/cli.js` 并调用 `runCogniWeaveCli()`。
- `package.json`：`files` / `exports` / `sideEffects: false` 第 5–43 行。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把 `productionTrustEstablished` 置为 `true`。该路径不得作为可接受的生产信任路径保留。这是既有源码事实，不是本轮已经闭合的缺口。当前树中亦不存在官方启动器、Child 侧 N-API、互斥量 memfd 或进程级登记实现。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增或修改 C / C++ / N-API 原生实现，不修改第八轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建 git 提交、分支、推送或合并，不开始 CW-09-03，不声称实现或 CI 验收。

### 0.3 对第八轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回或修订的第八轮主张。未列入的第八轮可实现订正——包括 `COMMITTED_UNCONSUMED` 作为不可重放、不可转让终态的安全目标，方案 B 唯一线性化点，READY 前不得解锁、READY 后可以完成已授权解锁，`CLOCK_MONOTONIC` 切片与 `CLOCK_BOOTTIME` 时效分工，双 memfd 与 `ftruncate()`，元数据 `F_SEAL_WRITE`，`Symbol.for` 不得称为跨 Worker 进程级登记，以及 OpenBot 准备/激活的副作用门禁方向——均予保留，并按本表作必要的精确化。

| 第八轮位置 | 第八轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §5.1、§5.3 互斥量 memfd 第 8–9 步 | Child 必须将互斥量 memfd 映射为 `MAP_SHARED` + `PROT_READ \| PROT_WRITE`；同时又要求启动器在 FD 交付前，若内核提供 `F_SEAL_FUTURE_WRITE` 则应一并施加，以“阻止随后的 `write(2)` 与新的可写映射，同时允许既有映射继续更新 futex 字” | **撤回“对互斥量 memfd 施加 `F_SEAL_FUTURE_WRITE`”的要求。** 选定互斥量 memfd 封印方案 A：不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`；保留 `F_SEAL_SHRINK`、`F_SEAL_GROW`、`F_SEAL_SEAL`。Child 在经 `SCM_RIGHTS` 收到 FD 之后才建立映射，该映射不是封印前的既有映射 | §1，ADR-BA-27 |
| §6.2 末句 | “`F_SEAL_FUTURE_WRITE`（若施加）不影响既有映射” | **修订。** 该句只对封印之前已经建立的可写映射成立。官方路径是 `exec node dist/official-start.js` 之后，Child 才 `mmap`；`execve(2)` 会用新程序替换原地址空间，普通进程虚拟地址映射不能跨越该 exec 边界。因此不能把启动器侧既有映射当成 Child 侧可用映射 | §1.2 |
| §5.3 第 9 步、SC-R7-MEMFD-* 的封印期望 | 互斥量 memfd 的 `F_GET_SEALS` 最终集可包含 `F_SEAL_FUTURE_WRITE` | **修订期望。** 互斥量 memfd 的最终封印集必须恰好为 `F_SEAL_SHRINK \| F_SEAL_GROW \| F_SEAL_SEAL`。出现 `F_SEAL_WRITE`、`F_SEAL_FUTURE_WRITE` 或 `F_SEAL_EXEC` 一律失败关闭 | §1.3、§7，ADR-BA-27 |
| §7.2–§7.4、ADR-BA-24 | 把官方 N-API 模块（某一个已加载 `.so` / `.node`）中的 C 静态存储写成“进程寿命的原生登记”和“指定的跨 Worker 检测机制” | **修订。** C 静态变量只能证明同一个已加载共享对象实例内的共享状态，不能直接推导为整个 OS 进程唯一登记。改为：由受信任启动器创建未链接的匿名 memfd，经固定继承 FD 交付，作为进程级登记的唯一源；第二份 `.node` 副本必须在获得任何 Authority 写入能力之前失败关闭 | §2，ADR-BA-26 |
| §2.1 保留状态名 `AUTHORITY_CONSUMED`；§8.3 第 3 步称“协议消费标记” | 继续使用第六轮名称 `AUTHORITY_CONSUMED` 表示本实例一次性 Authority 绑定，同时用“消费”称呼事实 A 之后的提交观察 | **更名并拆分。** 一次性 Authority 绑定 / 防重放标记的协议状态改称 `AUTHORITY_INSTANCE_BOUND`（第六轮与第八轮的 `AUTHORITY_CONSUMED` 应读作此名）。事实 A 之后由原 Child 执行的观察与身份写入改称**提交观察**（commit observation），不得再叫“Authority 消费”。`COMMITTED_UNCONSUMED` 中的“未消费”仅指“生产身份建立未成功完成” | §3，ADR-BA-28 |
| §1.2、§2.1、§2.3 对 `COMMITTED_UNCONSUMED` 的举例 | 主要写成“READY 后、解锁前 Child 退出”或“解锁后、加锁前 Child 退出”；对“干净观察成功之后、身份写入之前崩溃或被拒绝”着墨不足 | **精确化，不缩小安全目标。** `COMMITTED_UNCONSUMED` 定义为：事实 A 已成立，但原 Child 没有成功完成生产身份建立。它是终态，不限于“观察前退出”，也包括观察失败、超时、仍存活但报告失败、以及观察成功后身份写入前失败 | §3.4，ADR-BA-28 |
| §8、ADR-BA-25 | 区分了无副作用准备与激活后构造，但未给出 Prepare 结果与 Activate 之间的绑定对象，也未把“缺少官方服务必须在 `ASSEMBLY_READY` 之前失败”写成两阶段接口 | **收紧为明确的 Prepare / Activate 契约。** Prepare 只做无副作用准备；Activate 只在事实 A、原 Child 提交观察完成、Canonical Process Trust Module 已写入生产身份之后执行。Prepare 结果必须封印并绑定到 Activate，防止两阶段之间替换配置或依赖 | §4，ADR-BA-29 |
| §5.2、ADR-BA-22 后果 | 双方必须在构建期把 `sizeof(pthread_mutex_t)` 与 `__alignof__(pthread_mutex_t)` 写成常量，并在运行期核对 | **补充，不降低原核对。** 仅核对大小与对齐不足以推断内部 mutex ABI 兼容。必须增加架构、glibc ABI 与构建标识核对；任一不匹配必须在 Child 提交观察（消费互斥量）之前失败关闭。不得未经审查扩大 Linux、架构或 libc 支持范围 | §5，ADR-BA-30 |

第八轮对第七轮的订正，除上表直接修订者外全部保留。第七轮 §1 的当前源码发现、§3 对现有文件的映射、§6 公开 API 允许/禁止清单，以及“不得用内存默认或调用方注入填补 OpenBot 硬失败”的边界，除上表与第 4、6 节必需的增补外全部保留。

### 0.4 目标架构一致性（对应第八轮 §0.4，仅记录本轮差额）

第八轮对第七轮目标架构的三处修正全部保持：生产身份写入发生在线性化之后且由仍存活的原 Child 完成提交观察；READY 之后、解锁之前的 Child 退出不阻止已授权解锁，结果为 `COMMITTED_UNCONSUMED`；装配准备不得包含生产 SQL 连接、持久 Store、migration 或 journal recovery。本轮只作四处一致性修正：

1. 互斥量 memfd 不再施加 `F_SEAL_FUTURE_WRITE` 或 `F_SEAL_WRITE`。Child 在收到 FD 后必须能够成功建立可写 `MAP_SHARED` 映射。
2. 进程级唯一登记不得建立在某一个 `.node` 映像的 C 静态存储上。
3. 协议状态名称不再使用易与提交观察混淆的 `AUTHORITY_CONSUMED`；`COMMITTED_UNCONSUMED` 覆盖事实 A 之后、生产身份建立成功之前的全部失败与中断。
4. OpenBot 官方依赖必须通过绑定的 Prepare 句柄进入 Activate，不得在两阶段之间被替换。

---

## 1. P0-01 选定的互斥量 memfd 封印方案（封印方案 A）

### 1.1 第八轮冲突的精确表述

第八轮 §5.1 要求 Child 将互斥量 memfd 映射为：

- `MAP_SHARED`
- `PROT_READ | PROT_WRITE`

否则 `pthread_mutex_lock` / `unlock` 无法更新 futex 字。这一要求在本轮保持。

第八轮 §5.3 互斥量 memfd 第 8 步又要求：启动器在初始化并首次加锁之后、将该 FD 列入 AUTHORITY 的 `SCM_RIGHTS` 之前，若内核提供 `F_SEAL_FUTURE_WRITE`（Linux 5.1+），应一并施加，以便“阻止随后的 `write(2)` 与新的可写映射，同时允许既有映射继续更新 futex 字”。

这两项不能同时成立。依据 Linux man-pages `F_ADD_SEALS(2const)` / `F_GET_SEALS(2const)`（man-pages 6.19 对 `fcntl(2)` 封印操作的现行说明）：

> **`F_SEAL_FUTURE_WRITE` (since Linux 5.1).** The effect of this seal is similar to `F_SEAL_WRITE`, but the contents of the file can still be modified via shared writable mappings that were created prior to the seal being set. Any attempt to create a new writable mapping on the file via `mmap(2)` will fail with `EPERM`. Likewise, an attempt to write to the file via `write(2)` will fail with `EPERM`.

同一页面对 `F_SEAL_WRITE` 的说明同样确认：设置该封印之后，试图经 `mmap(2)` 创建新的共享可写映射会失败并返回 `EPERM`；若在施加 `F_SEAL_WRITE` 时已经存在可写共享映射，则 `F_ADD_SEALS` 失败并返回 `EBUSY`。

官方 Child 通过 AUTHORITY 帧的 `SCM_RIGHTS` 收到互斥量 FD 时，启动器已经完成初始化与（第八轮所要求的）封印，Child 此时**尚未**在本地址空间建立映射。Child 随后执行的 `mmap(..., PROT_READ | PROT_WRITE, MAP_SHARED, ...)` 是封印之后的**新**可写映射，不是“封印之前已经建立、可以继续更新 futex 字”的既有映射。若互斥量 memfd 带有 `F_SEAL_FUTURE_WRITE`（或 `F_SEAL_WRITE`），该 `mmap` 必须得到 `EPERM`。不得假设 Child“已经拥有封印前创建的可写映射”。

### 1.2 为什么不采纳映射生命周期方案 B

用户指令允许的另一种选择（映射生命周期方案 B）要求同时证明：

1. Child 所需的可写映射在施加 `F_SEAL_FUTURE_WRITE` 之前已经建立；
2. 该映射能够跨越官方启动器的 exec 边界；
3. 与 `node dist/official-start.js` 的启动方式完全相容；
4. 不依赖 exec 后仍然存在的普通进程虚拟地址映射；
5. 给出具体的 FD、`mmap`、fork、exec 顺序与失败处理。

官方启动路径（第六轮 §6.4、第八轮 §6.4）锁定为：启动器在完成降权与 FD 表清理之后，对官方入口执行 `exec`，直接程序为 `node dist/official-start.js`（或同等被清单钉死的绝对路径）。不得先启动应用入口再“转交”。

依据 `execve(2)`：成功的 `execve()` 用新程序替换当前进程，调用进程的 text、已初始化数据、未初始化数据（bss）与栈按新加载程序重新建立，堆与普通用户态内存映射也随之被新地址空间取代。未被设置 `FD_CLOEXEC` 的文件描述符可以保留；**普通 `mmap` 建立的进程虚拟地址映射不能保留**。不存在一种与“`exec node dist/official-start.js`”相容、且不依赖 exec 后仍然有效的普通进程 VMA 的方法，能把启动器在封印前建立的可写映射交给 exec 之后的 Node / N-API 代码继续作为同一映射使用。不得把“启动器预先映射”或“提前映射”写成已经跨越 exec。

因此，映射生命周期方案 B 在当前架构下无法被证明。本轮**不采纳**方案 B，**选定互斥量 memfd 封印方案 A**。

若未来有人建议在 exec 之前由某个残留辅助进程代为映射、或使用非普通 VMA 的特殊保留映射，必须另行提供可独立验证的证明，并重新审查与官方 `node` 入口的相容性。在此之前，不得把方案 B 当作可实现路径。

### 1.3 封印方案 A 的决策与最终封印集

1. 互斥量 memfd **不得**施加 `F_SEAL_WRITE`，也 **不得**施加 `F_SEAL_FUTURE_WRITE`。
2. 互斥量 memfd **必须**施加并保持 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`。`F_SEAL_SEAL` 防止此后再追加（包括误追加）`F_SEAL_WRITE` / `F_SEAL_FUTURE_WRITE` / `F_SEAL_EXEC`。
3. Child 在经 `SCM_RIGHTS` 收到该 FD 之后，必须能够成功创建 `MAP_SHARED` + `PROT_READ | PROT_WRITE` 映射，并在合法提交观察路径上完成 `pthread_mutex_clocklock` / `pthread_mutex_unlock`。
4. 元数据 memfd 继续独立使用第八轮规则：初始化后仅有 `F_SEAL_SHRINK | F_SEAL_GROW`；解锁前启动器放弃可写映射并成功施加 `F_SEAL_WRITE | F_SEAL_SEAL`；Child 只允许 `PROT_READ` 映射。`F_SEAL_WRITE` 得到 `EBUSY` 则不得解锁，进入 `ABORTED`。
5. 不得对互斥量 memfd 或登记 memfd 施加 `F_SEAL_EXEC`。`F_ADD_SEALS(2const)` 写明：添加 `F_SEAL_EXEC` 会隐式添加 `F_SEAL_GROW`、`F_SEAL_SHRINK`、`F_SEAL_WRITE` 与 `F_SEAL_FUTURE_WRITE`，这与封印方案 A 直接冲突。

**`F_GET_SEALS` 期望值（必须恰好相等，多一位或少一位均失败关闭）：**

| 对象 | 阶段 | 期望封印集 |
|---|---|---|
| 互斥量 memfd | 初始化完成、首次加锁之后，直至对象销毁 | `F_SEAL_SHRINK \| F_SEAL_GROW \| F_SEAL_SEAL` |
| 元数据 memfd | 初始写入之后、最终化之前 | `F_SEAL_SHRINK \| F_SEAL_GROW` |
| 元数据 memfd | 解锁前最终化成功之后 | `F_SEAL_SHRINK \| F_SEAL_GROW \| F_SEAL_WRITE \| F_SEAL_SEAL` |
| 进程信任登记 memfd（第 2 节） | 启动器写完不可变头并允许 Child exec 之后 | `F_SEAL_SHRINK \| F_SEAL_GROW \| F_SEAL_SEAL`（不得有 WRITE / FUTURE_WRITE / EXEC） |

错误封印、缺少封印、额外封印（包括在互斥量 memfd 上看到 `F_SEAL_FUTURE_WRITE`）一律失败关闭，不得“尽力兼容”。

这是对 ADR-BA-23 决策第 3 项与第八轮 §5.3 第 8 步的有限度修订，见 ADR-BA-27。不重开双 memfd、三 FD 顺序、键 30 / 键 32，以及“其它线上帧不得传 FD”。

### 1.4 互斥量头部完整性的信任假设与边界

必须诚实声明：

- `F_SEAL_SHRINK` 只阻止文件被缩小（`F_ADD_SEALS(2const)`）。它不阻止经已有或新的可写 `MAP_SHARED` 映射改写内容。
- `F_SEAL_GROW` 只阻止文件被扩大。同样不提供内容完整性。
- `F_SEAL_SEAL` 只锁定封印集本身，不锁定文件内容。
- 因此，**不得声称 shrink / grow / seal 为互斥量 ABI 头或 `pthread_mutex_t` 控制字提供了内容完整性**。

互斥量 memfd 在封印方案 A 下，任何持有该 FD 并能建立可写映射的同进程代码，原则上都能改写 ABI 头或破坏互斥量控制字。本设计对此给出的不是“文件已不可篡改”，而是以下边界：

1. 互斥量 FD 只通过 AUTHORITY 的 `SCM_RIGHTS` 交给官方 Child，Child 不得再转交第三进程（第八轮 §5.1 保持）。
2. 激活前执行路径仍受 ADR-BA-08 与第八轮 §6.4 约束：从官方 `exec` 到提交观察决定为止，用户态代码必须是官方、写保护的启动路径。
3. Child 在使用互斥量之前必须核对 ABI 头、构建标识、inode 与封印集；截断、扩大、错误魔数或构建标识不匹配失败关闭。这是**检测**，不是对并发同进程写者的阻止。
4. 提交元数据（`commit_word`、`authority_id`、nonce 摘要、`S` 摘要）仍在**已经** `F_SEAL_WRITE` 的元数据 memfd 上，Child 只读映射。互斥量区被破坏不得被当成元数据已被合法改写；消费条件仍是：干净加锁返回 0，只读见到 `RELEASED`，摘要与已验证 COSE COMMIT 一致。
5. 同 UID 经由 `pidfd_getfd(2)` 等方式盗取 FD，或激活前官方路径被 preload 插入，属于信任根或部署契约失败，不在库内部被“封印”解决。见第 8 节。

启动器在解锁前对元数据施加 `F_SEAL_WRITE` 的完整性模型，与第八轮 §6 一致，本轮不削弱。

### 1.5 Child 可写映射的完整生命周期

下列顺序是强制的。任一步失败：销毁已创建对象，不得交付 AUTHORITY（若尚未交付），不得解锁，进入 `ABORTED` 或根本不派生 Child。

**A. 启动器，在创建 `socketpair` 之前（与第八轮 §5.3 相同的大顺序，封印集按方案 A 修订）：**

1. `memfd_create("cw-commit-mutex", MFD_CLOEXEC | MFD_ALLOW_SEALING)`。未设 `MFD_ALLOW_SEALING` 则后续封印失败，必须失败关闭。`memfd_create` 的名字只是 `/proc/<pid>/fd` 调试标签，不是查找键，不得链接进任何文件系统命名空间。
2. `ftruncate(fd, 4096)` 到完整 ABI 区域大小。不得省略。不得先 `mmap` 再依赖缺页后截断。
3. `fstat` 核对 `st_size == 4096`，记录 `st_dev` / `st_ino`。
4. `mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0)`。失败则关闭。
5. 写入 ABI 头（含第 5 节补充的架构 / glibc / 构建标识字段），其余清零。
6. 在已注册 robust list 的 `T_owner` 线程上下文中：`pthread_mutexattr_init` → `setpshared(PTHREAD_PROCESS_SHARED)` → `setrobust(PTHREAD_MUTEX_ROBUST)` → 在偏移 64 执行 `pthread_mutex_init` → 销毁 attr。
7. 立即在同一 `T_owner` 上 `pthread_mutex_lock`，保留提交权。不得把 init 与首次加锁拆到不同线程。
8. `fcntl(F_ADD_SEALS, F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL)`。**不得**加入 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`。
9. `fcntl(F_GET_SEALS)` 必须恰好等于 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`。否则失败关闭。
10. 按第八轮顺序并行完成元数据 memfd 的创建、`ftruncate`、初始写入、`F_SEAL_SHRINK | F_SEAL_GROW`（此时不要 `F_SEAL_WRITE` / `F_SEAL_SEAL`）。
11. 两个 memfd 的 inode 互相回填，并写入启动实例 `S`。随后创建通道、清理 Child FD 表、派生 Child。

**B. 派生与 exec：**

12. 启动器 `fork`（或等价）后，仅清除 Child 端协议 FD（固定编号 `3`，第六轮锁定）以及第 2 节登记 FD（固定编号 `4`）的 `FD_CLOEXEC`，使其能在 `exec` 后仍可用。互斥量 memfd、元数据 memfd 与启动器 `pidfd` 必须对 Child **保持** `FD_CLOEXEC`，只通过 AUTHORITY 的 `SCM_RIGHTS` 按固定顺序显式传递：启动器 `pidfd`、互斥量 memfd、元数据 memfd。不得在 exec 前把互斥量 FD 留给 Child 的 FD 表。
13. `exec` 官方入口 `node dist/official-start.js`。启动器侧既有的互斥量可写映射保留在**启动器**地址空间，供 `T_owner` 继续持锁与随后解锁；它不会出现在 Child 的新地址空间。

**C. Child，收到 AUTHORITY 之后（不得更早映射这两个 memfd，因为它们尚未被交付）：**

14. 验证 AUTHORITY 帧（签名、CDE、凭据、`S`、时效、三个 FD 的顺序与类型、键 30 / 键 32 / 本轮键 33 的 inode）。失败则不映射、不发送 ACK 以外的成功路径，`ABORTED`。
15. 对互斥量 memfd：`mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_SHARED, mutex_fd, 0)`。成功是本路径的前置条件。若得到 `EPERM`，视为封印集或实现错误，失败关闭，不得被误判为“已经可以观察提交权”。
16. 核对互斥量 ABI 头、文件长度、封印集、构建标识（第 5 节）与 inode。此时必须观察到互斥量已被他方持有（`pthread_mutex_trylock` 得到 `EBUSY`；若意外得到 0，立即失败关闭且不得把该次获得写成激活）。
17. 对元数据 memfd：只建立 `PROT_READ` 的 `MAP_SHARED` 映射。核对其封印集在此阶段为 `F_SEAL_SHRINK | F_SEAL_GROW`（尚未最终 `F_SEAL_WRITE`），`commit_word == UNRELEASED`。Child 建立可写元数据映射是协议违规。

**D. 解锁前最终化与线性化（仍在启动器 `T_owner`，仍持有锁，READY 已验证）：**

18. 写入元数据最终值，`commit_word = RELEASED`（release 语义），`msync(MS_SYNC)`，启动器放弃元数据可写映射，施加 `F_SEAL_WRITE | F_SEAL_SEAL` 并核对最终封印集。失败则不得解锁，`ABORTED`。
19. **同一线程**成功 `pthread_mutex_unlock`。这一时刻仍是唯一线性化点（事实 A）。启动器侧互斥量映射在终态处理前仍可保持，但启动器在解锁后不得再把该对象交给任何新进程。

**E. 提交观察（仅原 Child，且仅在事实 A 之后）：**

20. Child 按 ADR-BA-21 做 `CLOCK_MONOTONIC` 有界切片的 `pthread_mutex_clocklock`，每次返回后重核 `CLOCK_BOOTTIME` 截止期。
21. 干净加锁返回 0 后，只读核对元数据（此时元数据必须已是 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_WRITE | F_SEAL_SEAL`），再 `pthread_mutex_unlock` 释放观察锁，再请求 Canonical Process Trust Module 写入生产身份。

**F. 解除映射与关闭：**

22. 双方在到达 `PRODUCTION_ACTIVE`、`COMMITTED_UNCONSUMED` 或 `ABORTED` 之后关闭各自与提交权相关的 FD 并 `munmap`。终态顺序：判定终态 →（Child 若持观察锁则先 unlock）→ `munmap` → `close`。启动器销毁创建者侧引用。不得留下无超时等待或未关闭映射。进程退出时，内核回收残留映射与 FD；互斥量 / 元数据 memfd 因从未链接到文件系统，随最后一项引用消失。

### 1.6 本段的失败关闭情形（摘录）

- 省略 `ftruncate`、长度不为 4096、`region_size` 与 `st_size` 不一致；
- 互斥量 memfd 的 `F_GET_SEALS` 不是恰好 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`；
- 元数据最终封印失败或为 `EBUSY`；
- Child 对互斥量 memfd 的可写 `mmap` 失败（包括因错误地施加了 `F_SEAL_FUTURE_WRITE` 而得到 `EPERM`）；
- Child 对元数据 memfd 建立可写映射；
- ABI / 构建标识不匹配（第 5 节），且发生在任何 `pthread_mutex_clocklock` 提交观察之前；
- FD 顺序错误、`MSG_CTRUNC`、转交第三进程。

---

## 2. P1-01 进程级原生唯一登记

### 2.1 第八轮机制的不足

第八轮 §7.2 正确地否定了把 `Symbol.for` 写成跨 Worker 进程级登记，并要求增加“进程寿命的原生登记”。但其指定机制是：由 Child 侧某一个官方 N-API 模块持有 C 静态存储，并声称“该 `.so` 映射在进程内共享，其 C 静态存储跨 isolate 可见”。

这一推导不成立。C 静态变量与 `.so` 的数据段只属于**同一个已加载共享对象实例**。下列情况并不共享那一份静态存储，却仍然发生在同一个 OS 进程内：

1. 同一个 `.node` 映像被多个 Worker isolate 加载——若动态链接器把它视为同一 inode 上的同一映射，静态存储可以共享；这是第八轮假设成立的那一种。
2. 同一进程从**不同 realpath** 加载两份 `.node` 文件——通常得到两个独立的共享对象实例，各有一份 C 静态存储。
3. 嵌套 `node_modules` 中的重复 SDK / addon 安装——与 (2) 同类。
4. 同一 `.node` 文件的不同路径、硬链接或**复制版本**——硬链接可能落到同一 inode（因而可能共享），复制版本不会。不得把“可能是同一 inode”写成“一定是进程唯一”。
5. Worker 加载另一份原生模块后尝试独立登记——若该模块是另一份副本，它看不到第一份的 C 静态变量。

因此，C 静态变量不得直接推导为整个 OS 进程的唯一登记。ADR-BA-24 的目标（跨 isolate 拒绝第二写入端、Worker / 子进程 / CJS 不得独立消费或继承）保持，但其机制必须替换，见 ADR-BA-26。

也不得把“证明所有官方入口只能加载同一个物理原生模块实例”选为唯一机制，除非能够同时证明：嵌套安装、不同 realpath、复制文件、Worker 另载一份 addon 都会在获得任何 Authority 写入能力之前失败。当前 Node 模块解析与 `dlopen` 行为不能给出这一证明。本轮选择机制 2：设计一份**不依赖某一个 `.node` 映像静态存储**的进程级唯一登记。

### 2.2 选定机制：启动器创建的未链接 memfd，经固定继承 FD 交付

**进程信任登记（Process Trust Registry，PTR）** 是一个由受信任官方启动器在 `fork` / `exec` 之前创建的匿名 memfd：

- `memfd_create("cw-process-trust-registry", MFD_CLOEXEC | MFD_ALLOW_SEALING)`，随后 `ftruncate` 到 4096，写入 ABI 头与启动器已知的 Child 进程绑定，施加 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`（不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`，因为登记槽必须可被官方主 isolate 更新）。
- 该 memfd **不得**链接到 `/dev/shm` 或任何其它文件系统路径，不得使用可被同 UID 抢注的 POSIX 共享名作为查找或创建依据。
- `memfd_create` 的名字只是调试标签，不是信任根，也不是查找键。
- 启动器在清理 Child FD 表之后，把该 FD 放到**代码常量规定的固定编号 `4`**，并仅清除该 FD 在 Child 端的 `FD_CLOEXEC`，使其跨越 `exec node dist/official-start.js`。编号 `4` 与已锁定的协议 FD 编号 `3` 一样，是实现约定，**不得**由 `process.env` 或 argv 选择。
- AUTHORITY 的 `SCM_RIGHTS` 仍恰好三个 FD（pidfd、互斥量、元数据），不把登记 FD 再传一次。本轮新增强制 CBOR 键 33 `process_trust_registry_memfd_inode`，表示该登记 memfd 的 `st_dev` + `st_ino`，并写入 `S`、AUTHORITY、COMMIT 与 `COMMIT_VERIFIED_READY`。这是对 ADR-BA-19 / ADR-BA-23 的有限度字段增补，不重开“其它线上帧不得传 FD”，也不改变三 FD 顺序。

**为什么这不是把一个名字当作信任根：**

信任根仍然是 OS / 部署权限下的官方启动器（ADR-BA-02）。登记对象的身份是该未链接 memfd 的 inode，以及启动器在派生后、exec 前写入的 `expected_pid` / `expected_starttime` / `boot_id` / `registry_nonce`。同 UID 的无关进程不能通过抢注 `/dev/shm` 上的固定路径来成为“先到的登记”。一个非官方父进程当然可以把任意 memfd 放到自己子进程的 FD 4 上，但这不会签发合法 AUTHORITY，也不会让键 33 与官方 `S` 一致；公开 API 与官方握手仍须失败关闭。登记是**本官方进程内的唯一性与互斥机制**，不是跨进程的 Authority 来源。

### 2.3 唯一性标识与初始化竞争

唯一性标识由下列各项共同构成，缺一不可：

- 登记 memfd 的 `st_dev` + `st_ino`（键 33，并写入 `S`）；
- 启动器在 Child `exec` 之前写入的 `expected_pid`、`/proc/<child>/stat` 的 `starttime`、`boot_id`、高熵 `registry_nonce`；
- 官方主 isolate 随后写入的 isolate 实例数据地址（或 N-API 在该 isolate 初始化时保存的等价 cookie）与执行 `official-start` 的线程标识。

**强制初始化顺序：**

1. 启动器创建并初始化登记 memfd，状态为 `REG_EMPTY`，头字段清零。
2. `fork` 之后、允许 Child `exec` 之前，启动器把状态转为 `REG_RESERVED_FOR_PID`，写入 `expected_pid` / `expected_starttime` / `boot_id` / `registry_nonce`，`msync`，施加 shrink/grow/seal 封印并核对封印集。然后才允许 Child 继续 `exec`。必须用显式屏障（例如管道关闭或已经锁定的控制平面），不得以 sleep 等待。
3. 任何官方或非官方原生模块在本进程内加载时，必须**首先**以只读方式核对 FD 4：存在、是 memfd、大小与魔数正确、封印集正确。然后以可写 `MAP_SHARED` 映射之（封印方案与互斥量 memfd 相同，故此后新建可写映射是允许的）。缺失、类型错误、魔数错误、封印集错误：该模块不得进入任何 Authority 写入路径，官方启动路径失败关闭。
4. 登记区使用进程共享、健壮的登记互斥量（位于该 memfd 内，独立于提交权互斥量）或等价的、经审查的原子比较交换，把“认领官方登记”做成互斥临界区。并发加载两份原生模块时，只有一个认领成功。
5. 只有同时满足下列条件才允许从 `REG_RESERVED_FOR_PID` 转为 `REG_RESERVED_OFFICIAL`：当前 `getpid()` 与 `/proc/self` 的 `starttime` / `boot_id` 与头字段一致；当前代码路径是官方 `dist/official-start.js` 主 isolate；N-API 能证明当前不是 Worker 附属 isolate。成功时记录 isolate cookie 与线程标识。
6. 任何第二份认领、非官方路径、Worker、pid/starttime 不匹配、或试图在 `REG_RESERVED_OFFICIAL` 之后再写一条并行官方登记的尝试，必须在获得任何 Authority 写入能力之前失败关闭。所谓“Authority 写入能力”包括：把登记转为生产已建立、请求 Canonical 模块写入生产身份、发送会推进官方握手的成功帧（HELLO 及之后的官方发送）所必需的原生写端。第二份副本甚至不应能作为官方 HELLO 的合法发送方。

C 静态变量只可用作**单个 `.node` 实例内的缓存**（例如“本映像已经映射了 FD 4”），不得当作进程级源。源永远是 FD 4 上的那一份 memfd。

### 2.4 各加载形态的强制行为

| 形态 | 允许的生产行为 | 机制 | 失败模式 |
|---|---|---|---|
| 官方启动入口，主 isolate，由启动器 exec | 唯一首次提交观察与身份写入点 | FD 4 上 `REG_RESERVED_FOR_PID` → `REG_RESERVED_OFFICIAL` → 观察成功后 `REG_PRODUCTION_ACTIVE` | FD 4 缺失或不是本启动器对象、pid 不匹配、登记已被占用：失败关闭 |
| 同一 `.node` 映像被多个 Worker isolate 加载（共享或不共享该映像的静态区） | 不得独立建立，不得继承，不得二次消费 | 即使 C 静态区共享，也必须查阅 FD 4：官方 isolate cookie 不匹配则拒绝写端。`worker_threads.isMainThread === false` 只作辅助，不得作为唯一检查（可被用户代码桩掉） | `worker_or_subprocess_production_forbidden` |
| 同一进程加载两份不同 realpath 的 `.node` 副本、嵌套 `node_modules`、复制文件 | 禁止第二份建立或借用第一份状态 | 两份都只能看到同一 FD 4；第二份在登记临界区失败。硬链接若落到同一 inode，仍然通过 FD 4 而不是靠“同一映像”来互斥 | `duplicate_native_module` 或等价 |
| 并发加载两份原生模块 | 只能有一个登记成功 | 登记互斥量 / 原子认领 | 失败者失败关闭，且不得进入 HELLO 成功路径 |
| SDK Root / CLI bundle 主 isolate，同一官方进程，登记已是 `REG_PRODUCTION_ACTIVE` | 只能查询或附着已经由官方路径成功建立的状态 | 只读查询 FD 4 与 Canonical 模块 | `COMMITTED_UNCONSUMED`、未建立或 `REG_FAILED_CLOSED` 时拒绝；不得自行提交观察 |
| `child_process` / 孙进程 | 不得建立或继承生产身份 | 新进程有新的 pid；即便误继承 FD 4，`expected_pid` / `starttime` 也不匹配；`S` 与 `SCM_CREDENTIALS` 亦不匹配。官方 Child 在进入稳定运行后应对 FD 4 设置 `FD_CLOEXEC`，以减少随后 `exec` 的泄漏，但这不是对 `fork` 而无 `exec` 的完整防御，pid 核对才是 | 显式拒绝；不得出现孙进程生产身份 |
| CJS `require` / CJS 包装 | 明确不支持生产身份建立（ADR-BA-06） | 官方入口与登记认领在非 ESM 官方路径上显式拒绝 | 显式拒绝，不得 silently 走 ESM 快照 |
| 原生模块加载失败、FD 4 无法映射、登记互斥量初始化失败 | 无生产建立 | 官方路径一开始失败关闭。公开 API 在无法核对此登记时，不得把本地 JS 快照单独写成已建立 | `native_registry_unavailable` |

Worker 与主 isolate 共享同一 OS 进程、同一 PID、同一 FD 表，因此**能够**看到同一份登记。这不是继承 Production Authority 的许可。登记把官方 isolate cookie 记为唯一写端；Worker 只能得到失败关闭。主进程已 `PRODUCTION_ACTIVE` 时，Worker 内的公开 `bootstrapProductionTrustedRuntime()` 仍必须拒绝，不得附着为独立消费，也不得把 Worker 写成另一个生产身份持有者。

### 2.5 失败关闭、进程退出与清理

- 官方路径在发送 HELLO 之前必须已经成功加载原生模块并把登记转为 `REG_RESERVED_OFFICIAL`。否则不得发送 HELLO。
- 原生模块缺失、初始化失败、FD 4 不可用：官方路径失败关闭；公开 API attach-or-refuse 在无法核对登记时必须拒绝。
- 登记状态在事实 A 之后若原 Child 未能完成生产身份建立，必须记为 `REG_COMMITTED_UNCONSUMED`（若该进程仍存活）或由启动器审计记录（若 Child 已死、其地址空间已消失）。不得记为 `REG_PRODUCTION_ACTIVE`。
- 进程退出时，未链接 memfd 随最后一项 FD 关闭而被内核回收。没有需要手动 unlink 的 `/dev/shm` 路径。启动器侧应在终态关闭创建者引用。
- 登记 memfd 不是跨进程 Authority，不得被用于激活另一个进程，不得作为第二装配的输入。

第八轮 §7.2 把“可选的进程私有 canary memfd 保存在 C 静态区”当作辅助。本轮不再把该可选对象当作登记机制的一部分；若实现仍创建仅用于审计的私有 memfd，它不得替代 FD 4，不得被继承，不得用于激活。

---

## 3. P1-02 统一状态机与命名

### 3.1 必须拆开的两套“消费”

第六轮 §6.2 将 `AUTHORITY_CONSUMED` 定义为：“本启动实例上的 Authority 已一次性消费成功”，其位置在 `ACK_SENT` 之后、`ASSEMBLY_PREPARED` 之前。它只证明本次签发的 Authority 已经绑定到本官方 Child 启动实例，不得再次被本实例或其它实例消费（防重放）。它**不是**事实 A，**不是**生产身份建立，也**不得**开放 Runtime。

第八轮保留了该状态名，同时又把事实 A 之后原 Child 对提交权互斥量的干净加锁、元数据核对、解锁与身份写入称为“消费（commit-consumption）”。于是同一份设计里出现了两种“消费”，并且正常正向路径会先进入 `AUTHORITY_CONSUMED`，若之后事实 A 成立但身份写入未完成，又进入 `COMMITTED_UNCONSUMED`。名称互相打架，审查者无法判断“未消费”指的是 Authority 绑定还是生产身份建立。

本轮规定：

| 名称 | 它是什么 | 它不是什么 | 典型时机 |
|---|---|---|---|
| `AUTHORITY_VERIFIED` | AUTHORITY 帧验证成功 | 不是绑定完成，不是事实 A | 验签、凭据、`S`、时效、三 FD 与 inode 均通过之后 |
| `AUTHORITY_INSTANCE_BOUND` | 本启动实例对已验证 Authority 的一次性绑定 / 防重放标记。第六轮与第八轮的 `AUTHORITY_CONSUMED` **应读作此名** | 不是事实 A，不是提交观察，不是生产身份，不是可附着状态 | `ACK_SENT` 之后，进入装配准备之前 |
| 提交观察（commit observation） | 事实 A 之后，原 Child 执行的固定顺序：干净 `pthread_mutex_clocklock` 返回 0 → 只读核对元数据 → `pthread_mutex_unlock` 释放观察锁 → 请求 Canonical Process Trust Module 写入生产身份 | 不是第二线性化点，不是事实 B 的证明，不得再称作“Authority 消费” | 启动器成功解锁之后 |
| `COMMITTED_UNCONSUMED` | **事实 A 已成立，但原 Child 没有成功完成生产身份建立** 的协议终态。此处“未消费”仅指提交观察 / 身份建立未成功完成，即使 `AUTHORITY_INSTANCE_BOUND` 早已成立 | 不是 `ABORTED`（事实 A 未立），不是 `PRODUCTION_ACTIVE`，不是可附着状态，不是“仅观察前退出”的别名 | 见 §3.4 |
| `PRODUCTION_ACTIVE` | 事实 A 已立，并且原 Child 已完成提交观察，Canonical Process Trust Module 已成功写入生产身份 | 不得仅因解锁成功而进入 | 身份写入成功之后 |

实现、测试、审计日志与错误码必须使用上表名称。若源码注释或文档需要引用第六轮原文，必须同时写出 `AUTHORITY_INSTANCE_BOUND`。不得再单独使用未加限定的“消费”一词同时指代这两件事。

`AUTHORITY_INSTANCE_BOUND` 是一次性 Authority 绑定 / 防重放标记，与事实 A 之后的提交观察**不是**同一件事。二者必须使用不同且不易混淆的名称。

### 3.2 完整协议状态定义

协议消息、握手前段与 `ACK_SENT` 区分仍以第六轮 §6.2、§6.3、§6.7、ADR-BA-10、15、17、19 以及第八轮对 `COMMIT_VERIFIED` / `ABORTED` 的可实现修订为准。本轮给出必须区分的十个节点，并给出完整转换。

保留且本轮不改进入条件的前段状态：`UNTRUSTED`、`HELLO_VERIFIED`、`AUTHORITY_ISSUED`、`ACK_SENT`、`ASSEMBLY_READY_SENT`。

#### `AUTHORITY_VERIFIED`

进入条件：子进程已完成 AUTHORITY 的全部验证（含三 FD、键 30 / 32 / 33、封印集与构建标识中可在此阶段核对的项），但尚未发送 ACK，也尚未完成本实例绑定。允许发送 ACK。禁止：把本状态当作已绑定、已准备或已激活；发送 `ASSEMBLY_READY`；对生产开放。成功转换：成功 `sendmsg(ACK)` 后进入 `ACK_SENT`。失败或任一方在此退出：`ABORTED`。

#### `AUTHORITY_INSTANCE_BOUND`（取代作为协议状态名的 `AUTHORITY_CONSUMED`）

进入条件：在 `ACK_SENT` 之后，官方主 isolate 在模块私有临界区与进程级登记（第 2 节）中，把本次 `authority_id` 与启动实例 `S` 一次性绑定到本进程本官方 isolate。允许按第 4 节做无副作用 Prepare。禁止：再次绑定同一 Authority；对生产开放；任何必须推迟的副作用；把绑定成功当作激活或事实 A。成功转换：Prepare 成功，进入 `ASSEMBLY_PREPARED`。失败：`ABORTED`，销毁已部分准备的纯内存对象。进程退出：双方 `ABORTED`；绑定标记不得被另一进程继承或重放。

#### `ASSEMBLY_PREPARED`

进入条件：Prepare 已成功构造并封印 Prepare 句柄（第 4 节），官方 Provider 与 Durable Delegation Store 的可构造性检查已通过，且尚未对生产开放。允许发送 `ASSEMBLY_READY`。禁止：连接生产 SQL、创建持久 Store、migration、journal / outbox recovery、触发性外部身份操作、listen。成功转换：成功 `sendmsg(ASSEMBLY_READY)` 后进入 `ASSEMBLY_READY_SENT`。缺少官方服务不得进入本状态，更不得发送 `ASSEMBLY_READY`。失败：`ABORTED`。

#### `COMMIT_VERIFIED`

进入条件保持第八轮：Child 已完成 COMMIT 帧验证（含 ADR-BA-18 的 `poll` / `ppoll`，事实 C），提交权仍由启动器持有。允许发送恰好一次 `COMMIT_VERIFIED_READY`，然后对互斥量做带超时等待。仍不得对生产开放。

成功转换改为两种互斥终态之一，中间可以有仅用于实现与审计的瞬时观察步骤，但它们不是可附着的公开状态：

- 启动器成功解锁（事实 A），并且原 Child 完成第 3.3 节全部提交观察步骤、Canonical Process Trust Module 成功写入生产身份 → `PRODUCTION_ACTIVE`。
- 启动器成功解锁（事实 A），但原 Child 没有成功完成生产身份建立 → `COMMITTED_UNCONSUMED`。

失败转换（事实 A **未**发生）：READY 未验证、`EOWNERDEAD`、`ENOTRECOVERABLE`、超时且解锁未发生、绑定不一致、启动器在解锁前于持锁期间死亡、READY 前 Child 退出 → `ABORTED`。不得把 Child 在 READY 之后的退出写成必须使启动器放弃已授权解锁。

#### 提交观察步骤（不是独立协议状态，但是必须区分的节点）

这些步骤只在事实 A 之后由**原 Child** 执行。乱序实现必须使测试失败。任一步失败或未发生，不得写入生产身份，实例分类为 `COMMITTED_UNCONSUMED`。

1. `pthread_mutex_clocklock` 返回 0（不是 `EOWNERDEAD` 或 `ENOTRECOVERABLE`）——干净加锁。
2. 只读核对元数据：`commit_word == RELEASED`，`authority_id` / nonce 摘要 / `S` 与已验证 COMMIT 一致，inode 与封印一致。
3. `pthread_mutex_unlock` 释放观察锁。
4. 请求 Canonical Process Trust Module 的非公开接口写入 `mode: "production"`、`productionTrustEstablished: true`、`establishment: "established"`，协议阶段为 `PRODUCTION_ACTIVE`。该写入必须成功返回。
5. 这之后才允许 Activate（第 4 节）与 listen。

#### `COMMITTED_UNCONSUMED`（终态，定义精确化）

见 §3.4。无协议前进转换。对本实例为终态。

#### `PRODUCTION_ACTIVE`（成功终态）

进入条件：事实 A 已立，**并且**原 Child 已完成干净观察、已释放观察锁、已由 Canonical Process Trust Module **成功**写入生产身份。允许按第 4 节 Activate，全部成功后才 listen。禁止因启动器随后退出而撤销。禁止再次接受 COMMIT、再次提交观察、或把 Authority 转让给另一进程。

#### `ABORTED`（失败终态，事实 A 未立）

进入条件不包括“事实 A 已立但生产身份未建立”——该情形属于 `COMMITTED_UNCONSUMED`。线性化前的一切失败，包括 READY 前的 Child 退出、Prepare 失败、官方服务缺失而未能发送 `ASSEMBLY_READY`，仍进入 `ABORTED`。

进程信任字段对齐保持第八轮 §2.2：`isProductionProcess()` 在 `COMMITTED_UNCONSUMED` 时为 false；`isProductionTrustBoundaryActive()` 必须保持拒绝，以免落入可注入的普通非生产。登记状态在该终态为 `REG_COMMITTED_UNCONSUMED` 或进程已消失。建议的 `establishment` 枚举仍须可审计地区分“从未线性化的失败”与“已线性化但未建立身份”。

### 3.3 转换图

```mermaid
stateDiagram-v2
    [*] --> UNTRUSTED
    UNTRUSTED --> HELLO_VERIFIED: HELLO 验证成功
    UNTRUSTED --> ABORTED: 失败
    HELLO_VERIFIED --> AUTHORITY_ISSUED: 签发 AUTHORITY
    HELLO_VERIFIED --> ABORTED: 失败
    AUTHORITY_ISSUED --> AUTHORITY_VERIFIED: AUTHORITY 帧验证成功
    AUTHORITY_ISSUED --> ABORTED: 失败
    AUTHORITY_VERIFIED --> ACK_SENT: 成功发送 ACK
    AUTHORITY_VERIFIED --> ABORTED: 失败
    ACK_SENT --> AUTHORITY_INSTANCE_BOUND: 一次性实例绑定（防重放）
    ACK_SENT --> ABORTED: 绑定失败
    AUTHORITY_INSTANCE_BOUND --> ASSEMBLY_PREPARED: Prepare 成功
    AUTHORITY_INSTANCE_BOUND --> ABORTED: Prepare 失败或官方服务缺失
    ASSEMBLY_PREPARED --> ASSEMBLY_READY_SENT: 发送 ASSEMBLY_READY
    ASSEMBLY_PREPARED --> ABORTED: 失败
    ASSEMBLY_READY_SENT --> COMMIT_VERIFIED: COMMIT 帧验证成功
    ASSEMBLY_READY_SENT --> ABORTED: 失败
    COMMIT_VERIFIED --> ABORTED: 事实 A 未立（READY 前退出、EOWNERDEAD、解锁前失败）
    COMMIT_VERIFIED --> PRODUCTION_ACTIVE: 事实 A 已立且原 Child 成功完成生产身份建立
    COMMIT_VERIFIED --> COMMITTED_UNCONSUMED: 事实 A 已立但原 Child 未成功完成生产身份建立
    PRODUCTION_ACTIVE --> [*]
    COMMITTED_UNCONSUMED --> [*]
    ABORTED --> [*]
```

图中从 `COMMIT_VERIFIED` 到两个成功/失败终态的边，中间唯一的线性化点仍是方案 B：仍活着的 `T_owner` 成功 `pthread_mutex_unlock`。提交观察各步是原 Child 在该点之后的本地动作，不是第二线性化点，也不画成可被公开 API 观察的独立成功态。不得把“事实 A 已立但身份尚未写入”暴露为可附着状态。

唯一线性化点的文字定义保持第八轮 §3.1，一字不改其操作含义。不得声称 `pidfd poll` 加上解锁能原子序列化 Child 退出与启动器解锁。

### 3.4 `COMMITTED_UNCONSUMED` 的终态定义

**定义：** `COMMITTED_UNCONSUMED` 是且仅是这样一种协议分类：**事实 A 已经成立，但原 Child 没有成功完成生产身份建立。**

该定义**不**局限于“Child 在观察前退出”。下列情形只要事实 A 已立、生产身份未成功写入，一律进入（或被启动器 / 监督者分类为）本终态：

1. Child 在 READY 已验证之后、启动器解锁之前退出，且 `T_owner` 随后成功解锁（第八轮已覆盖）。
2. 启动器已解锁，Child 在开始干净加锁之前退出或无法再运行。
3. Child 开始等待或加锁，但观察失败或超时（截止期过期、元数据不一致、意外返回值），即使 Child 进程此时仍存活并明确报告提交观察失败。
4. Child 干净加锁并核对元数据成功，已释放或尚未释放观察锁，但在 Canonical Process Trust Module 写入生产身份之前崩溃或被杀死。
5. Child 干净观察成功，但 Canonical Process Trust Module 拒绝写入生产身份（登记不匹配、非官方 isolate、模块完整性失败等）。

以上每一项都必须同时满足：

- 不得记为 `PRODUCTION_ACTIVE`，`isProductionProcess()` 为 false；
- 不得产生第二 Child 消费或第二 Assembly；Authority 仍绑定原启动实例 `S`，不可重放，不可转让；
- 任何公开 API（包括 `bootstrapProductionTrustedRuntime()`）必须拒绝附着；
- 不得创建或连接 Store，不得连接生产 SQL，不得执行 migration，不得恢复 journal / outbox，不得 listen；
- 新的启动必须使用新的 `socketpair`、新的互斥量与元数据 memfd、新的登记 memfd、新的 nonce、新的 `authority_id` 与新的 `S`；
- 无协议前进转换。对本实例为终态。已退出 Child 的地址空间随进程结束，不得留下可使用的生产句柄。

**事实 A 已成立但尚未达到 `PRODUCTION_ACTIVE` 时，任何公开 API 一律拒绝。** 这包括提交观察进行中的瞬时窗口。不存在“先附着、等身份写完”的路径。

不存在任何第二次 Assembly 路径，也不存在任何 Authority 转让路径。死掉的或报告失败的原 Child 不能把提交观察权交给另一个进程或同一个进程中的另一个 isolate。

若事实 A **未**立，上述失败不得被写成 `COMMITTED_UNCONSUMED`，而仍是 `ABORTED`。

### 3.5 必须覆盖的时序（在第八轮 §2.3 上增补）

| 时序 | 事实 A | 生产身份 | 副作用 / Runtime 开放 | 协议分类 |
|---|---|---|---|---|
| 环境变量已设置，任何公开 API 或直接 CLI | 否 | 否 | 否 | 拒绝；非官方路径 |
| AUTHORITY 伪造、重放、错误凭据 | 否 | 否 | 否 | `ABORTED` |
| Child 在 READY 之前退出 | 否；启动器不得解锁 | 否 | 否 | `ABORTED` |
| Child 已 READY、启动器尚未解锁，Child 退出 | 可以；若 `T_owner` 成功解锁则为是 | 否 | 否 | `COMMITTED_UNCONSUMED` |
| 最后一次 Child 存活观察已返回、解锁尚未发生，Child 在此窗口退出 | 同上 | 否 | 否 | `COMMITTED_UNCONSUMED`（SC-R7-13W） |
| 启动器在持有期间线程或进程退出 | 否 | 否 | 否 | `ABORTED` |
| 启动器已解锁，Child 尚未加锁，启动器退出，Child 仍存活并完成观察与身份写入 | 是 | 是 | 仅在身份写入之后 | `PRODUCTION_ACTIVE` |
| 启动器已解锁，Child 尚未加锁，Child 退出 | 是 | 否 | 否 | `COMMITTED_UNCONSUMED` |
| 事实 A 已立，Child 观察失败或超时，Child 仍存活并报告失败 | 是 | 否 | 否 | `COMMITTED_UNCONSUMED` |
| 事实 A 已立，干净观察成功，身份写入前退出 | 是 | 否 | 否 | `COMMITTED_UNCONSUMED` |
| 事实 A 已立，干净观察成功，Canonical 模块拒绝写入身份 | 是 | 否 | 否 | `COMMITTED_UNCONSUMED` |
| 干净观察成功且身份写入成功 | 是 | 是 | 此后才允许 Activate / listen | `PRODUCTION_ACTIVE` |
| 线性化且身份写入之后启动器退出 | 不撤销 | 保持 | 保持 | `PRODUCTION_ACTIVE` |

`ENOTRECOVERABLE`、无效共享内存、错误 FD 关闭、重放 memfd：一律未线性化（若解锁尚未发生）或不得产生第二个 Assembly（若已线性化，包括 `COMMITTED_UNCONSUMED`）。

---

## 4. P1-03 OpenBot Prepare / Activate 契约

本轮收紧 ADR-BA-25，为 OpenBot Principal Provider 与 Durable Delegation Store 给出明确的两阶段接口。第七轮关于“CogniWeave 不复制 IdP、不得调用方注入、不得内存默认、生产缺失 Principal / Binding 返回 503、不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`”的边界全部保持。当前 `createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()` 的 `required_service_missing` 硬失败桩继续保持，不得用内存默认值、deny-by-default 替代品或调用方对象打通生产装配。

### 4.1 Prepare 阶段

Prepare 只允许：无副作用的依赖解析、配置校验、模块完整性核对，以及纯内存准备。

明确禁止（在发送 `ASSEMBLY_READY` 之前，以及在整个事实 A 之前、提交观察成功之前）：

- 连接生产 SQL；
- 创建持久 Store；
- 执行 migration；
- 恢复 journal / outbox；
- 对外部身份服务发起有副作用的操作（包括会创建会话、注册客户端、写入远程状态或消耗一次性凭证的调用）；
- 真正构造可能触网或打开受保护身份系统的官方 Provider / Durable Delegation Store 实例。

缺少官方 Provider 或 Durable Delegation Store（含当前硬失败桩仍在、官方模块无法解析或完整性核对失败）时，必须在 `ASSEMBLY_READY` 之前失败关闭：不得进入 `ASSEMBLY_PREPARED`，不得发送 `ASSEMBLY_READY`，启动器不得解锁，结果为 `ABORTED`。这是正确的集成阻塞，不是实现缺陷的借口。

Prepare 的成功产物是一个进程私有的、不可变的 **Prepare 句柄**（名称可微调，语义不可削弱）。句柄至少绑定：

- 本启动实例 `S`、`authority_id`、官方 isolate cookie、登记 memfd inode（键 33）；
- 已解析官方模块的 realpath 与内容摘要（Provider、Delegation Store、以及官方启动路径声明的其它必选依赖）；
- 已校验配置的规范摘要（不得包含密钥明文）；
- “可构造性”结论本身（通过 / 缺失原因）；
- 句柄自身的封印摘要。

句柄不得包含活动 SQL 连接、打开的持久 Store、已 listen 的套接字或可被调用方替换的可变槽位。`ABORTED` 或 `COMMITTED_UNCONSUMED` 时必须销毁句柄。

### 4.2 Activate 阶段

Activate 只能在下列条件**同时**成立之后执行：

1. 事实 A 已成立；
2. 原 Child 已完成提交观察（干净加锁、元数据核对、释放观察锁）；
3. Canonical Process Trust Module 已成功写入生产身份，协议状态为 `PRODUCTION_ACTIVE`。

只有这时才允许：构造真实官方服务、连接生产数据库、创建持久 Store、执行部署批准的 migration / recovery。全部成功后才允许 listen。任一步失败：不得对外暴露生产 API，不得静默降级，不得接受调用方注入，进程拒绝服务或退出。事实 A 与已写入的生产身份不因 Activate 失败而“撤销后再接受公开铸造”，但失败路径也不得 listen。

`COMMITTED_UNCONSUMED`、`ABORTED`、仅环境声明、仅 `AUTHORITY_INSTANCE_BOUND`、仅 `ASSEMBLY_PREPARED`、或仅事实 A 而未完成身份写入，都**未**授权 Activate。

### 4.3 Prepare 结果与 Activate 的绑定

Activate 必须接受且只接受本官方 Child、本官方 isolate 持有的那一份 Prepare 句柄，并在构造任何有副作用对象之前重新核对：

- 句柄封印完整，未被替换；
- `S`、`authority_id`、isolate cookie、键 33 与当前登记一致；
- 官方模块 realpath 与内容摘要未变；
- 配置摘要未变；
- 进程信任状态已经是 `PRODUCTION_ACTIVE`。

任一核对失败：Activate 拒绝，不得连接 SQL，不得 listen，不得改用另一份句柄、调用方传入对象或临时默认实现。Prepare 与 Activate 之间若配置或依赖被替换，必须被该绑定发现并失败关闭。不得提供“重新 Prepare 后再 Activate”的生产捷径来绕过一次已经失败或已经绑定的启动实例；新的尝试必须是全新的启动实例 `S`。

### 4.4 官方顺序（取代并精确化第八轮 §8.3）

1. 启动器派生并 exec 官方 Child；剥离 preload（ADR-BA-08）；交付协议 FD 3 与登记 FD 4。
2. `official-start` 加载 Canonical 模块与原生登记，把登记转为 `REG_RESERVED_OFFICIAL`，不加载应用模块。
3. 完成 HELLO / AUTHORITY 验证，进入 `AUTHORITY_INSTANCE_BOUND`（一次性实例绑定，不等于生产身份建立）。
4. **Prepare：** 无副作用检查官方 Provider 与 Delegation Store；成功则封印句柄并进入 `ASSEMBLY_PREPARED`。若仍是硬失败桩或依赖缺失，**不得发送 `ASSEMBLY_READY`**，`ABORTED`。
5. 仅当 Prepare 通过：发送 `ASSEMBLY_READY`，进入 COMMIT / READY / 方案 B 解锁。
6. 原 Child 完成提交观察，Canonical 模块写入生产身份（激活边界，`PRODUCTION_ACTIVE`）。
7. **Activate：** 核对 Prepare 句柄后，构造官方 Store、建立生产 SQL 连接、按官方路径显式执行 migration / journal recovery（若部署要求）、构造并祝福官方 Provider 与 Delegation Store。
8. 全部成功后才 listen。

测试用例 SC-R7-OB-01 / OB-02 与本轮 OB-R8-* 必须按此顺序断言副作用探测点。

---

## 5. P1-04 Mutex ABI 与运行环境兼容性

### 5.1 为什么仅检查 `sizeof` 与 alignment 不充分

第八轮 ABI version 1 要求双方在构建期记录 `sizeof(pthread_mutex_t)` 与 `__alignof__(pthread_mutex_t)`，并在运行期核对。该核对必须保留，但**不充分**。不得通过“同样大小”或“同样对齐”推断内部 mutex ABI 一定兼容。

原因至少包括：`pthread_mutex_t` 是 libc 的不透明对象，其内部锁字偏移、robust 链表字段、`pshared` / `robust` 标志的表示，都属于选定 libc 的私有布局；同一 `sizeof` 在不同 glibc 版本、不同发行版补丁或不同架构 ABI 变体上，不构成布局相同的证明。启动器在一份 libc 上 `pthread_mutex_init` 的对象，若被另一份不兼容 libc 上的 Child N-API 执行 `pthread_mutex_clocklock`，属于未定义的跨 ABI 使用，必须在观察开始之前失败关闭。

### 5.2 ABI version 1 的字段修订与验证顺序

本轮**不**把 ABI 主版本升到 2（该 ABI 从未实现，仍为 version 1），但修订第八轮 §5.2 中互斥量 memfd 偏移 32 起、原先“必须为 0”的 32 字节保留区，改为强制构建标识。魔数、`abi_version = 1`、`region_kind`、`region_size = 4096`、`mutex_offset = 64` 保持不变。这是对尚未落地的 version 1 布局的明确修订，必须在实现中按本表而不是按“全零保留区”编码。

互斥量 memfd，ABI version 1（本轮修订后的头字段）：

| 字段 | 偏移 | 大小 | 说明 |
|---|---|---|---|
| `magic` | 0 | 4 | `0x4357434D`（`CWCM`） |
| `abi_version` | 4 | 4 | `1` |
| `region_kind` | 8 | 4 | `1` = mutex |
| `reserved0` | 12 | 4 | 必须为 0 |
| `region_size` | 16 | 8 | 4096 |
| `mutex_offset` | 24 | 4 | 64 |
| `mutex_size` | 28 | 4 | 必须等于启动器侧 `sizeof(pthread_mutex_t)` |
| `arch_id` | 32 | 4 | `1` = `linux/amd64`（x86_64），`2` = `linux/arm64`（aarch64） |
| `glibc_major` | 36 | 2 | 启动器写入其运行时 glibc 主版本 |
| `glibc_minor` | 38 | 2 | 启动器写入其运行时 glibc 次版本 |
| `mutex_alignof` | 40 | 4 | 启动器侧 `__alignof__(pthread_mutex_t)` |
| `mutex_abi_tag` | 44 | 4 | 官方配套构建常量，version 1 锁定为 `0x43574D31`（`CWM1`）。启动器与 Child N-API 必须由同一审查过的配套构建写入该常量 |
| `reserved1` | 48 | 16 | 必须为 0 |
| `pthread_mutex_t mutex` | 64 | `mutex_size` | 按 libc 对齐 |
| 尾部保留 | 64 + `mutex_size` | 至 4096 | 必须为 0，不得放置提交元数据 |

元数据 memfd 布局保持第八轮 §5.2，不因本修订而改变。登记 memfd 使用独立魔数（建议 `0x43575247`，`CWRG`），不得与互斥量或元数据魔数混淆；其详细偏移可在获批实现时按同一风格锁定，但必须包含 `expected_pid`、`expected_starttime`、`boot_id`、`registry_nonce`、登记状态与官方 isolate cookie，并在 Child 认领之前由启动器写好不可变绑定字段。

**验证顺序（Child 必须在任何提交观察、`pthread_mutex_clocklock`、或把 trylock 的成功当成合法持有之前全部完成；任一步失败则失败关闭）：**

1. `fstat` 文件长度恰好为 4096，且与 `region_size` 一致。
2. `magic`、`abi_version == 1`、`region_kind == 1`、`reserved0 == 0`、`reserved1` 全零。
3. `mutex_offset == 64`，且 64 能被 Child 侧 `__alignof__(pthread_mutex_t)` 整除。
4. `mutex_size` 等于 Child 侧 `sizeof(pthread_mutex_t)`。
5. `mutex_alignof` 等于 Child 侧 `__alignof__(pthread_mutex_t)`。大小与对齐都通过，仍不得在此处结束核对。
6. `arch_id` 等于本进程官方编译期常量，且与本二进制声明的架构一致。
7. Child 侧运行时 `gnu_get_libc_version()`（或等价、经审查的 glibc 版本查询）解析出的主、次版本，必须与编译期 `__GLIBC__` / `__GLIBC_MINOR__` 一致，并与头中 `glibc_major` / `glibc_minor` **精确相等**。不得接受“主版本相同、次版本更新即可”。不得在 musl、其它 libc 或无法查询版本时声称兼容。
8. `mutex_abi_tag` 等于 Child N-API 编译期常量 `0x43574D31`。标签不一致说明启动器与 addon 不是配套构建。
9. 封印集恰好符合第 1.3 节。inode 与键 30、`S` 一致。
10. 然后才允许“被他方持有”的 `trylock` 观察，以及之后的提交观察等待。

启动器必须在写头时填入它自己的运行时 glibc 版本、架构与 tag，并且启动器二进制本身也必须满足“编译期与运行时 glibc 版本一致”。官方启动器与 Child N-API 必须作为同一套构建产物发布；不得把不同 glibc 目标或不同架构的启动器与 `.node` 组合用于生产建立。

ABI 不匹配必须在 Child 提交观察之前失败关闭，不得“先加锁再发现不兼容”。

### 5.3 不扩大平台范围

初始支持范围保持第八轮：Linux 5.3+（推荐 5.4+），同一 PID 命名空间，`linux/amd64` 与 `linux/arm64`，glibc 2.30+。musl 或其它 libc，若不能被独立审查证明其 robust mutex、`pthread_mutex_clocklock(..., CLOCK_MONOTONIC, ...)` 与本协议等价，一律不得声称支持生产建立。不得未经审查把支持范围扩大到其它 Linux 架构、其它 libc 或其它内核系列。

---

## 6. 更新后的源码变更矩阵（仍只是设计）

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。它以第八轮 §10 / 第七轮 §3 为底本，只增加本轮订正所要求的差额。未列出的先前行仍然有效。

| 位置 | 第八轮要求（保持） | 本轮增补 | 对应问题 |
|---|---|---|---|
| `native/cw-launcher`（新） | 第 5 节初始化顺序（含 `ftruncate`）；双 memfd；READY 后按已授权解锁完成事实 A | 互斥量 memfd 只施加 shrink/grow/seal，不得施加 WRITE / FUTURE_WRITE；创建未链接登记 memfd 并放到 FD 4；写 `expected_pid` 后再允许 exec；AUTHORITY 增加键 33；写入构建标识字段 | P0-01，P1-01，P1-04 |
| `native/cw-commit-authority`（新） | `CLOCK_MONOTONIC` 切片；只读映射元数据；拒绝非官方 isolate | 收到 FD 后对互斥量建立可写 `MAP_SHARED`；按第 5.2 节顺序核对构建标识，失败则在 clocklock 之前关闭；以 FD 4 登记 memfd 为进程级源，而不是本映像 C 静态区；拒绝第二份 `.node` 副本、Worker 写端、子进程与 CJS | P0-01，P1-01，P1-04 |
| `src/auth/process-trust.ts` | 表达 `COMMITTED_UNCONSUMED`；`isProductionProcess()` 在该态为 false | 身份写入失败或写入前崩溃不得留下 `established`；公开查询不得把提交观察进行中写成可附着；不再使用 `AUTHORITY_CONSUMED` 作为对外状态名 | P1-02 |
| `src/auth/production-bootstrap.ts` | attach-or-refuse；激活边界前不得连接 | 实现 Prepare 句柄与 Activate 绑定；硬失败桩保持；`COMMITTED_UNCONSUMED` 与事实 A 但未 `PRODUCTION_ACTIVE` 一律拒绝公开附着 | P1-02，P1-03 |
| `src/official-start.ts`（新） | 激活前不加载应用模块 | 尽早核验 FD 3 与 FD 4；先登记再 HELLO；按第 4.4 节 Prepare → 握手 → 提交观察 → Activate | P1-01，P1-03 |
| 协议编解码模块（新，不公开导出） | 三个 FD；键 32 | 新增键 33；状态枚举使用 `AUTHORITY_INSTANCE_BOUND`；审计区分绑定成功、事实 A、提交观察失败与身份写入失败 | P1-01，P1-02 |
| `src/errors.ts` | `committed_unconsumed`、`mutex_clock_unsupported`、`shared_memory_abi_invalid`、`metadata_seal_failed` | 至少再增加：`mutex_seal_set_invalid`、`mutex_mapping_eperm`、`mutex_abi_identity_mismatch`、`native_registry_unavailable`、`duplicate_native_module`、`prepare_handle_mismatch`、`authority_instance_bind_failed` | 可审计失败 |
| 测试与构建门禁 | SC-R6-13 修订与 SC-R7-* | 加入第 7 节 MM-*、REG-*、CONS-*；release 不含错误封印夹具与登记夹具 | 测试矩阵 |

第七轮 §3.3 与第八轮的禁止项全部保持：不得为了“先跑起来”把缺失 Principal / Binding 从 503 改为回退；不得把 deny-by-default 或 memory delegation 接进真实生产装配；不得开始 CW-09-03 或合并 PR #2；不得把设计文件改写成“已实现”。

公开 API / 导出允许清单保持第八轮 §10.2 与第七轮 §6。本轮不新增任何公开生产信任建立能力，尤其不得公开登记写端、Prepare 句柄构造器、提交观察原语或测试封印夹具。`COMMITTED_UNCONSUMED` 以及任何“事实 A 已立但未 `PRODUCTION_ACTIVE`”的状态，对公开 `bootstrapProductionTrustedRuntime()` 必须是拒绝。

部署与回滚保持第八轮 §10.3，并补充：运维必须能区分 `AUTHORITY_INSTANCE_BOUND`、事实 A、`COMMITTED_UNCONSUMED` 与 `PRODUCTION_ACTIVE`；不得把“已经绑定 Authority”或“已经解锁”显示为“生产服务已可用”。本文件不授权生产切流。工作区相对 `96f568b` 只应增加本文件（以及既有未跟踪的 r1-r1 残留）。

---

## 7. 修订后的确定性测试矩阵

测试必须同时断言**授权结果**与**副作用**。被拒绝、被中止或处于 `COMMITTED_UNCONSUMED` 的 bootstrap，不得创建或连接 Store，不得运行 migration，不得恢复 journal，不得暴露生产 Runtime。不得以 sleep 或随机调度作为通过条件。控制平面使用已锁定的模式：独立控制 `SOCK_SEQPACKET`、显式屏障、`SIGSTOP` / `SIGCONT`、监督者 `waitid` 后再释放（第六轮 §16.4）。控制 FD 与故障注入助手不得在 release 构建中被识别。这些是设计级用例；本轮不添加、不运行它们。测试通过不等于实现验收。

**任何测试都不得要求证明“启动器解锁那一刻 Child 仍然存活”。** 也不得把 pidfd 轮询写成该保证。测试只断言选定语义。每一项都必须断言选定协议语义，不得要求选定 Linux 原语不能保证的性质。

### 7.1 保留并按本轮语义修订的既有套件

必须保留并以本轮语义执行（不得降覆盖）：

- 既有实现回归与第六轮 T-01～T-20、XT-01～XT-08（含 XT-07-A～I）、DT-01～DT-26（含 DT-06-01～10 与 DT-06-A～J）、屏障 B0–B10（含 `B8c-pre`）。XT-07 与 DT-06 中凡涉及互斥量封印的期望，按第 1.3 节最终封印集修订：互斥量 memfd 不得再被断言为拥有 `F_SEAL_FUTURE_WRITE`。
- 第八轮 SC-R6-01～12、14～21 保持；SC-R6-13 及其 SC-R7-13W 保持“可以解锁且为 `COMMITTED_UNCONSUMED`”的期望，并延伸到第 7.4 节 CONS-* 所覆盖的观察后失败。
- SC-R6-17 / SC-R6-18 / SC-R7-WORKER-* / SUBPROC-01 / CJS-01 必须改按第 2 节的 FD 4 登记机制执行，而不是只检查某一个 `.node` 的 C 静态变量或 `Symbol.for`。
- SC-R7-CLOCK-*、SC-R7-MEMFD-*、SC-R7-META-*、SC-R7-OB-01/02 保持；SC-R7-MEMFD-02 增加构建标识不匹配用例，见下。
- 构建与发布门禁保持第八轮 §9.4，并增加：原生登记模块实际使用 FD 4；配套构建写入同一 `mutex_abi_tag`。

### 7.2 Mutex Mapping（本轮新增）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| MM-01 | 按封印方案 A 创建互斥量 memfd，Child 在收到 FD 后成功创建可写 `MAP_SHARED` 映射 | 启动器按第 1.5 节初始化并交付；监督者屏障位于 AUTHORITY 已验证、Child 即将 `mmap`；断言映射成功且随后可进入合法等待 | 映射成功不是激活；只有完整提交观察与身份写入才进入 `PRODUCTION_ACTIVE` | 无提前 Store/SQL |
| MM-02 | 若夹具仍施加 `F_SEAL_FUTURE_WRITE`，Child `mmap` 必须得到预期失败 | 仅测试构建在交付前对互斥量 memfd 额外施加 `F_SEAL_FUTURE_WRITE`；Child 执行可写 `mmap` | 必须得到 `EPERM`（或等价映射失败），路径分类为失败关闭，**不得被误判为成功**。该夹具不是生产路径 | 无激活，无副作用 |
| MM-03 | 两个 memfd 的封印集完全符合最终设计 | `F_GET_SEALS` 在第 1.3 节各阶段取样（显式屏障，不是 sleep） | 互斥量恰好 shrink/grow/seal；元数据最终化后恰好 shrink/grow/write/seal；任一阶段多一位或少一位失败关闭 | 无激活（若封印错误） |
| MM-04 | Child 能正常完成 `pthread_mutex_clocklock` / `unlock` | 合法正向路径，构建标识匹配，封印方案 A | 干净加锁返回 0，释放观察锁，随后可写身份 | 副作用只在身份写入之后 |
| MM-05 | 元数据 `F_SEAL_WRITE` 仍能成功施加，且不阻止 Child 的只读映射 | 启动器在解锁前按第八轮顺序最终化；Child 只读 `mmap` 元数据 | 最终化成功才允许解锁；Child 只读映射成功并能读到 `RELEASED` | 无 Child 写元数据 |
| MM-06 | 错误封印、缺少封印、额外封印均按明确策略失败关闭 | 分别覆盖：互斥量缺少 shrink 或出现 WRITE/FUTURE_WRITE/EXEC；元数据最终化缺少 WRITE；登记 memfd 出现 WRITE 或缺少 SEAL | `mutex_seal_set_invalid` 或等价，`ABORTED` 或不得进入观察 | 无激活 |

### 7.3 Process Registry（本轮新增）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| REG-01 | 同一原生模块在多个 Worker isolate 中只允许官方主 isolate 建立 Authority | 官方主 isolate 已 `REG_RESERVED_OFFICIAL` 或已 `PRODUCTION_ACTIVE`；Worker 内调用公开 bootstrap / 官方消费入口 / 独立登记 | Worker 失败关闭；主 isolate 状态不被 Worker 写端改变 | Worker 内无 Store/SQL/listen |
| REG-02 | 同一进程加载两份不同 realpath 的 `.node` 副本，第二份必须失败关闭 | 在获得任何 Authority 写入能力之前加载第二份副本；两份都看到 FD 4 | 第二份 `duplicate_native_module` 或等价；不得发送第二份官方 HELLO，不得写身份 | 第二份无生产身份 |
| REG-03 | 嵌套 `node_modules` 中的重复 SDK / addon 不得建立第二份状态 | 与 REG-02 同类，安装布局为嵌套副本 | 同上 | 同上 |
| REG-04 | 并发加载两份原生模块时只能有一个登记成功 | 用显式屏障同时释放两个加载端，而不是 sleep | 恰好一个进入 `REG_RESERVED_OFFICIAL`；另一个失败关闭 | 无第二写端 |
| REG-05 | 子进程、孙进程与 CJS 均不得建立或继承生产身份 | `child_process.fork` / `spawn` 在有无误继承 FD 4 两种情况下调用；另测 CJS 包装 | 显式拒绝；pid / `S` / 凭据不匹配；CJS 不得走 ESM 快照 | 无孙进程生产身份 |
| REG-06 | 原生登记缺失或初始化失败时必须失败关闭 | FD 4 关闭、非 memfd、错误魔数、`.node` 加载失败、登记互斥量 init 失败 | 官方路径一开始失败；公开 API 拒绝附着；`native_registry_unavailable` | 无 HELLO 成功后的生产路径，无副作用 |

### 7.4 Post-Linearization Failure（本轮新增）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| CONS-01 | 事实 A 成立，Child 干净观察成功，随后在身份写入前退出 | 屏障位于观察锁已释放（或已核对元数据成功）之后、Canonical 写入返回之前；监督者结束 Child 并 `waitid` | `COMMITTED_UNCONSUMED`；`isProductionProcess()===false`；公开 API 拒绝 | 无 Store/SQL/migration/journal/listen |
| CONS-02 | 事实 A 成立，Child 干净观察成功，但 Canonical Process Trust Module 拒绝写入身份 | 测试构建注入登记不匹配或写入拒绝（release 不可见） | 同上，`COMMITTED_UNCONSUMED`，不得记为 `PRODUCTION_ACTIVE` | 同上 |
| CONS-03 | 事实 A 成立，Child 观察失败或超时 | 注入元数据不一致，或把 `CLOCK_BOOTTIME` 推过截止期后切片返回；另测 Child 仍存活并明确报告失败 | `COMMITTED_UNCONSUMED`，不是 `ABORTED`，也不是 `PRODUCTION_ACTIVE` | 同上 |
| CONS-04 | 上述情况均不得被错误记录为 `PRODUCTION_ACTIVE` | 对 CONS-01～03 的审计、登记状态、JS 快照与 `isProductionProcess()` 做联合断言 | 无已建立快照 | 无对外生产服务 |
| CONS-05 | 上述情况不得产生第二 Child 消费或第二 Assembly | 向新 Child 交付旧 memfd / 旧 `authority_id` / 旧 `S` / 旧登记对象 | 全部拒绝；无转让路径 | 无第二套 Store |
| CONS-06 | 所有失败路径不得产生 Store / SQL / migration / journal / listen 副作用 | 对 CONS-01～03、SC-R6-13、SC-R7-13W、Prepare 失败与 Activate 前崩溃做副作用探测 | 探测点必须为零次成功连接 / 迁移 / listen | 无必须推迟的副作用 |

CONS-01～06 同时也覆盖“事实 A 已立但未达到 `PRODUCTION_ACTIVE` 时任何公开 API 一律拒绝”。

### 7.5 对本轮其它新增核对的补充用例

| ID | 场景 | 期望 |
|---|---|---|
| SC-R8-ABI-01 | 启动器与 Child 的 `sizeof` / alignment 相同，但 `glibc_major` / `minor` 或 `mutex_abi_tag` 或 `arch_id` 不匹配 | 在 `pthread_mutex_clocklock` 之前失败关闭，`mutex_abi_identity_mismatch`；不得进入提交观察成功路径 |
| SC-R8-PREP-01 | Prepare 与 Activate 之间替换官方模块路径或配置摘要 | Activate 拒绝，`prepare_handle_mismatch`；无 SQL，无 listen |
| SC-R8-PREP-02 | 硬失败桩仍在时走官方路径 | 在 `ASSEMBLY_READY` 之前 `ABORTED` / `required_service_missing`；启动器不得解锁；无 Postgres 连接 |

---

## 8. 仍未解决的风险

下列限制必须保持诚实。不得把它们写成已经由本文件、第八轮文件或当前 HEAD 闭合。第八轮 §11 第 1–18 项全部保持，并作如下增补与精确化。此处重编号是为了本文件独立可读；并不废止第八轮清单。

1. **作为被 import 的库，Node SDK 不能鉴定公开函数的调用者，也不能保证自己在普通应用代码之前运行。** 官方启动路径把该限制变成可辩护边界，而不是假装消失。
2. **SDK 不能完整防御信任根失陷**（启动器被替换、验证公钥或签名私钥被可写替换、Deployment Credential 泄漏、同一 UID 把机密交给应用）。公开 API 在这些情况下仍不得自行首次装配。
3. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。** 激活前官方 Child 代码可信的假设在这一条件下不成立。
4. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有足以使自己成为启动器 UID 的能力的攻击者，超出普通应用模型。**
5. **真实 OpenBot Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**，并且在当前源码中是硬编码 `required_service_missing`。本轮不把它们换成可运行默认值。
6. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。此处“方案 C”不是本轮封印选择。
7. **本协议绑定 Linux 同一 PID 命名空间与所列原语、指定 glibc 2.30+ 与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。
8. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。**
9. **事实 B 不可证明。**
10. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。** `COMMITTED_UNCONSUMED` 分类消化该窗口，并不声称该窗口已消失。
11. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在“先连接 Postgres 再因 Provider 缺失失败”的缺口，获批实现必须先关掉它。
12. **官方启动器与健壮互斥量的用户态发出方式是获批后的实现任务。** 若无法提供已注册 robust list 的原生辅助，必须拒绝生产建立，不得降级为 poll+CAS 或 ADR-BA-17 已拒绝的线性化方案 A。
13. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭。
14. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。** 必须靠互斥量。
15. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖登记 memfd（FD 4）真正落地**；某一个 `.node` 的 C 静态变量或 `Symbol.for` 不能代替它。检查缺失时设计不能自动成立。
16. **封印方案 A 之下，互斥量 memfd 与登记 memfd 都没有内容完整性封印。** `F_SEAL_SHRINK` / `F_SEAL_GROW` 不保护内容。同进程恶意代码、或激活前路径被插入的代码，可以改写互斥量头或登记槽。元数据完整性仍依赖独立 memfd 上的 `F_SEAL_WRITE`、已验证 COMMIT 与激活前执行路径约束。
17. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。** 这是检测延迟，不是时效延长。
18. **本文件与第八轮、第七轮文件均未经独立审查，也未获得实现授权。** 当前 HEAD 仍接受环境驱动的公开建立路径。
19. **同 UID 的 `pidfd_getfd(2)`（或具备等价凭据的 FD 盗取）可以把互斥量、元数据或登记 FD 复制到另一进程。** 本设计不把“同 UID 不能盗 FD”写成已经闭合的性质。被盗的对象不能合法构成第二装配（绑定仍在原 `S`），但可能用于破坏同步或登记。这是部署与权限分离问题。
20. **精确相等的 glibc 版本字符串与 `mutex_abi_tag` 仍不是内部 mutex 布局的形式化证明**（例如发行版对同一版本字符串的私有补丁）。它只是比单独 `sizeof` 更强的实用核对；不匹配必须失败关闭，匹配不得被写成“ABI 已形式化验证”。
21. **固定 FD 4 是与已锁定 FD 3 同类的实现约定。** 若未来 Node / libuv 或部署环境在官方 `exec` 之后、官方入口运行之前关闭或占用继承 FD，属于相容性失败，必须被官方启动路径立即发现并失败关闭，不得静默改用环境变量或 `/dev/shm` 名作为替代信任根。
22. **Worker 与主 isolate 的识别依赖 N-API 实例数据 / isolate cookie 在获批实现中被正确保存。** 若实现只检查可被用户代码桩掉的 JS `isMainThread`，则 REG-01 不能算通过。

任何把上述限制写成“生产信任已经完全闭合于库内部”或“Bootstrap Authority 已在 `96f568b`、`04f2ff1` 或 `42a387a` 安全实现”的说明，都应在审查中被拒绝。

---

## 9. 独立验收标准

下列标准只在独立审查批准本文件、并且另行给予实现授权之后，才用于判定一次实现是否与本订正一致。它们不是本轮已经满足的条件，也不是 CI 绿即验收。

I-01. 公开 API、仅环境变量、普通 CLI / bin 均不能建立生产身份；失败不静默降级为可注入的非生产。`applyOfficialProductionTrustEstablishment()` 不再是生产建立路径。事实 A 已立但未达到 `PRODUCTION_ACTIVE` 时，任何公开 API 一律拒绝。
I-02. 生产身份只在方案 B 线性化之后，由仍存活的原 Child 完成提交观察，经 Canonical Process Trust Module 非公开接口写入。
I-03. `COMMITTED_UNCONSUMED` 已按第 3.4 节实现并被测试：它覆盖观察前退出、观察失败或超时、仍存活但报告失败、观察成功后身份写入前退出、以及 Canonical 模块拒绝写入。READY 前退出不得解锁。没有任何测试断言“解锁时 Child 仍活”。无第二 Child 消费，无第二 Assembly，无重放。
I-04. 存在原生启动器与 Child 侧 N-API；JS 中不存在对 robust mutex 语义的模拟。`T_owner` 与进程级 `pidfd` 的分界在代码与测试中可见。
I-05. `pthread_mutex_unlock` 成功是唯一线性化实现点；提交观察不被写成第二线性化点或事实 B 的证明。
I-06. Child 对启动器 `pidfd` 的 Production Authority 观察只使用 `poll` / `ppoll`。
I-07. 互斥量等待使用 `CLOCK_MONOTONIC` 有界切片，每次唤醒或超时后重核 `CLOCK_BOOTTIME` 截止期；无静默 `CLOCK_REALTIME` 回退。
I-08. memfd 初始化包含 `ftruncate()`；互斥量 memfd 的最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`，不得有 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`；Child 在收到 FD 后能够建立可写 `MAP_SHARED` 映射；元数据最终 `F_SEAL_WRITE` 仍成功且不阻止只读映射（MM-01～06）。
I-09. 互斥量与元数据分属两个 memfd；AUTHORITY 固定传递三个 FD；键 32 与键 33 均存在。`F_SEAL_SHRINK` 不被当作内容完整性。
I-10. 进程级唯一登记以启动器交付的未链接登记 memfd（FD 4）为源，而不是某一个 `.node` 的 C 静态存储。REG-01～06 必须通过。`Symbol.for` 只用于同 isolate 检测。
I-11. 协议状态使用 `AUTHORITY_INSTANCE_BOUND`，不再把事实 A 之后的提交观察称作 “Authority 消费”。
I-12. OpenBot Prepare / Activate 符合第 4 节；Prepare 句柄与 Activate 绑定；硬失败工厂在服务交付前保持；激活边界前无生产 SQL、持久 Store、migration、journal recovery、listen。生产缺失 Principal / Binding 仍为 503。
I-13. 启动器与 Child N-API 在提交观察前完成架构、glibc 版本、`sizeof` / alignment 与 `mutex_abi_tag` 核对；仅大小相同不得视为通过；不匹配失败关闭（SC-R8-ABI-01）。平台范围未被擅自扩大。
I-14. 第 7 节要求的确定性对抗测试（含保留的既有套件与新增 MM-*、REG-*、CONS-*、SC-R8-*）在实现授权后的测试构建中存在且可重复；每项断言授权结果与副作用。release 构建不识别控制 FD。测试绿不是单独充分条件，还必须有独立审查阅读测试是否真的覆盖了屏障，而不是 sleep，以及是否错误要求了原语不能保证的性质。

---

## 10. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01 至 ADR-BA-25 保持编号与正文地位。下列 ADR 是增补或有限度机制修订。不删除既有 ADR 正文。不重开方案 B 选择、`SOCK_SEQPACKET`、CDE/COSE、`ACK_SENT`、信任根或 ADR-BA-18 的观察接口。

凡修订旧 ADR，下列各条均列出原条款、冲突、修订原因与影响。

### ADR-BA-26 进程级唯一登记必须是启动器交付的未链接 memfd，而不是某一个 `.node` 的 C 静态存储

- 状态：第九轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-24 决策“跨 Worker / 跨 isolate 的重复或继承尝试，必须由官方 N-API 模块中的进程寿命静态登记检测并失败关闭”。第八轮 §7.2 把“该 `.so` 的 C 静态存储跨 isolate 可见”指定为机制。
- 冲突：C 静态存储只属于一个已加载共享对象实例，不能覆盖不同 realpath、嵌套安装、复制文件或 Worker 另载一份 addon。
- 修订原因：用户指令要求真正的进程级唯一登记，且不得把固定 `/dev/shm` 路径或可被同 UID 抢注的名称当作信任根。
- 决策：
  1. 登记对象由官方启动器创建为未链接 memfd，经固定继承 FD 编号 `4` 交付；名字不是信任根。
  2. 所有官方与非官方原生模块必须通过该 FD 认领或拒绝；第二份副本在获得任何 Authority 写入能力之前失败关闭。
  3. Worker 可见同一 FD 表，但不得成为写端，不得独立消费或继承 Production Authority。
  4. 子进程 / 孙进程因 pid / starttime / `S` 不匹配而失败关闭。CJS 显式拒绝。
  5. 原生加载或登记初始化失败必须失败关闭。
  6. 新增键 33 把登记 inode 写入 `S` 与相关帧。AUTHORITY 仍恰好三个 SCM_RIGHTS FD。
- 影响：ADR-BA-24 的目标保持，机制被本 ADR 替换。第八轮 §7.2–§7.4 中凡把 C 静态区写成进程级源的句子，以本 ADR 与本文件第 2 节为准。测试改为 REG-01～06。
- 与既有 ADR 的关系：不削弱 ADR-BA-06；澄清 ADR-BA-04 与第六轮 §10.2 的 canary 措辞，比 ADR-BA-24 更进一步。

### ADR-BA-27 互斥量 memfd 采用封印方案 A：不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`

- 状态：第九轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第八轮 §5.3 第 8 步“若内核提供 `F_SEAL_FUTURE_WRITE`，应一并施加”；§6.2 “`F_SEAL_FUTURE_WRITE`（若施加）不影响既有映射”。ADR-BA-23 决策第 3 项已禁止互斥量 memfd 上的 `F_SEAL_WRITE`，但没有禁止 `F_SEAL_FUTURE_WRITE`，并与上述 §5.3 步骤一并被执行者读取。
- 冲突：`F_ADD_SEALS(2const)` 写明，`F_SEAL_FUTURE_WRITE` 使封印之后新建的可写 `mmap` 返回 `EPERM`。Child 在 `SCM_RIGHTS` 收到 FD 后才映射，该映射不是封印前既有映射。`execve(2)` 不保留普通 VMA，映射生命周期方案 B 无法与 `node dist/official-start.js` 相容。
- 修订原因：消除不可实现的同时要求，使 Child 能够完成合法的 `pthread_mutex_clocklock` / `unlock`。
- 决策：互斥量 memfd 最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`。元数据 memfd 规则保持 ADR-BA-23。不得声称 shrink/grow 提供内容完整性。不采纳映射生命周期方案 B。
- 影响：实现、`F_GET_SEALS` 期望值、错误处理与 MM-01～06 必须按第 1 节落地。ADR-BA-23 关于双 memfd、三 FD、键 32、元数据 `F_SEAL_WRITE` 的其余决策保持。

### ADR-BA-28 拆分 `AUTHORITY_INSTANCE_BOUND` 与提交观察，并精确化 `COMMITTED_UNCONSUMED` 为终态

- 状态：第九轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第六轮 §6.2 状态名 `AUTHORITY_CONSUMED`（一次性 Authority 消费）；第八轮 §2.1 保留该名称，同时用“消费”称呼事实 A 之后的观察。第八轮 §1.2 / §2.3 对 `COMMITTED_UNCONSUMED` 的举例偏重“观察前退出”。ADR-BA-20 已采纳该终态及其不可重放、不可转让约束。
- 冲突：同一词指代握手中段的防重放绑定与线性化后的身份建立，导致 `AUTHORITY_CONSUMED` 之后仍可能进入 `COMMITTED_UNCONSUMED`，名称互相矛盾；若把终态只写成“观察前退出”，会漏掉观察失败、身份写入前崩溃与 Canonical 拒绝写入。
- 修订原因：用户指令要求唯一、完整的状态定义，以及“事实 A 已立但原 Child 没有成功完成生产身份建立”的精确终态。
- 决策：
  1. 协议状态更名为 `AUTHORITY_INSTANCE_BOUND`；旧名应读作此名。它只是一次性绑定 / 防重放标记。
  2. 事实 A 之后的步骤称为提交观察，不得再称 “Authority 消费”。
  3. `COMMITTED_UNCONSUMED` 定义为：事实 A 已成立，但原 Child 没有成功完成生产身份建立。它是终态，覆盖第 3.4 节全部情形，不限于观察前退出。
  4. 事实 A 已立但未达到 `PRODUCTION_ACTIVE` 时，任何公开 API 一律拒绝。不存在第二 Assembly 或 Authority 转让路径。
  5. 不改变 ADR-BA-17 / ADR-BA-20 的唯一线性化点，不声称 pidfd 与 unlock 原子序列化。
- 影响：状态机、审计、错误码与 CONS-01～06 必须按第 3 节落地。ADR-BA-20 的安全目标保持，进入条件按本 ADR 写全。

### ADR-BA-29 OpenBot Prepare / Activate 两阶段契约与句柄绑定

- 状态：第九轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-25 已区分无副作用准备与激活后构造，但未定义绑定对象，也未把“缺少官方服务必须在 `ASSEMBLY_READY` 之前失败”写成接口契约。
- 冲突：实现者仍可能在 Prepare 与 Activate 之间替换配置或依赖，或把可构造性检查放到已经发送 `ASSEMBLY_READY` 之后。
- 修订原因：用户指令要求明确的两阶段接口，以及 Prepare 结果与 Activate 的绑定关系。
- 决策：第 4 节的禁止项、激活条件、Prepare 句柄字段与重新核对规则是强制的。硬失败桩保持。不得以内存默认、deny-by-default 或调用方注入打通生产装配。
- 影响：官方启动顺序、SC-R7-OB-*、SC-R8-PREP-* 必须按第 4 节落地。ADR-BA-25 的副作用门禁方向保持并被本 ADR 收紧。

### ADR-BA-30 互斥量 ABI 核对必须包含架构、glibc 与构建标识；仅 `sizeof` 与对齐不充分

- 状态：第九轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-22 后果“启动器与 Child `.node` 必须按同一 ABI 常量构建，并在运行期核对 `sizeof(pthread_mutex_t)`”。第八轮 §5.2 同时要求核对 alignment，但没有要求 libc / 构建标识。
- 冲突：同样大小或同样对齐不能证明 `pthread_mutex_t` 内部布局兼容。
- 修订原因：用户指令明确禁止通过“同样大小”推断内部 mutex ABI 一定兼容，并要求不匹配在 Child 提交观察之前失败关闭。
- 决策：第 5.2 节字段与验证顺序是强制的。ABI 主版本保持 1，但保留区改为构建标识。精确版本匹配仍不是形式化布局证明，但不匹配必须失败关闭。不得未经审查扩大平台范围；musl 及其它 libc 不得被声称支持。
- 影响：SC-R8-ABI-01 必须存在。ADR-BA-22 的 `ftruncate`、初始化顺序与畸形共享内存失败关闭保持。

---

## 11. 一致性审查摘记

本文件已对照第八轮 §0–§16 通读并按下表对齐。若实现或后续修订只改其中一处而不改对应测试或状态机，应在审查中被拒绝。

| 第八轮位置 | 本轮对应 |
|---|---|
| §5.1 / §5.3 互斥量封印与映射 | §1 封印方案 A 与完整生命周期 |
| §6.2 对 `F_SEAL_FUTURE_WRITE` 既有映射的表述 | §1.2、§1.4 |
| §7.2–§7.4、ADR-BA-24 进程级登记 | §2、ADR-BA-26 |
| §2 状态机、`AUTHORITY_CONSUMED`、`COMMITTED_UNCONSUMED` | §3、ADR-BA-28 |
| §8、ADR-BA-25 OpenBot 顺序 | §4、ADR-BA-29 |
| §5.2、ADR-BA-22 ABI 核对 | §5、ADR-BA-30 |
| §9 测试矩阵 | §7，保留 SC-R6 / SC-R7 并新增 MM / REG / CONS / SC-R8 |
| §10 源码变更矩阵 | §6 |
| §11 未解决风险 | §8，增加封印方案 A、FD 盗取、glibc 核对限制、FD 4 相容性 |
| §12 验收标准 | §9 |

---

## 12. 本文不声称的事项

- 不声称本文件、第八轮文件或当前 HEAD 已经获得设计批准或实现授权。
- 不声称方案 B、Canonical Process Trust Module 外部化、双 memfd、封印方案 A 或进程级登记已经实现。
- 不声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。
- 不声称 `F_SEAL_SHRINK`、`F_SEAL_GROW` 或 `F_SEAL_SEAL` 提供互斥量或登记内容完整性。
- 不声称某一个 `.node` 的 C 静态变量是进程级唯一登记。
- 不声称 `Symbol.for` 是跨 Worker 的进程级登记。
- 不声称映射生命周期方案 B 已被证明可与 `exec node dist/official-start.js` 相容。
- 不声称 `pthread_mutex_clocklock` 可以使用 `CLOCK_BOOTTIME`。
- 不声称相等的 `sizeof(pthread_mutex_t)` 或相等的 glibc 版本字符串已经形式化证明 mutex 布局兼容。
- 不声称 JavaScript 原子、Promise、本地 mutex 或 `pidfd poll` 等价于方案 B。
- 不声称 OpenBot 官方服务已经存在，或可以用本地默认值打通生产装配。
- 不声称事实 B 可证明，或 robust list 损坏时内核仍会发出 `FUTEX_OWNER_DIED`。
- 不声称 CI 已通过，或 Authority 已经在仓库中实现。

---

## 13. 结论

本轮状态见文首标记：第九轮原生互斥量映射与进程信任状态订正已提交，待独立审查。本轮完成仍然不是设计批准，也不是实现授权，也不是验收。

本轮在不重开方案 B 与既有锁定门禁的前提下，选定了可实现的互斥量 memfd 封印方案 A，给出了 Child 可写映射的完整生命周期，把进程级唯一登记建立在启动器交付的未链接 memfd 上，拆分了 `AUTHORITY_INSTANCE_BOUND` 与提交观察的命名，把 `COMMITTED_UNCONSUMED` 精确写成“事实 A 已立但原 Child 没有成功完成生产身份建立”的终态，收紧了 OpenBot Prepare / Activate 契约，并补充了互斥量 ABI 构建标识核对。这些是设计订正，不是批准，不是实现授权，也不是验收。下一步实现仍须在独立审查本文件之后，另行给出明确授权。
