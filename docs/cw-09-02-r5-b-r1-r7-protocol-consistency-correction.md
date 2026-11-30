# CW-09-02-R5-B-R1-R7 Bootstrap Authority 协议一致性与原生边界订正（第八轮）

状态：EIGHTH-ROUND PROTOCOL CONSISTENCY CORRECTION SUBMITTED — PENDING INDEPENDENT REVIEW

本文是针对第七轮实现就绪设计的协议一致性与原生边界订正，**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第七轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第七轮文档仍是先前设计草稿，本文件对其进行订正，但并不因此获得批准地位。独立审查明确批准本文件，并且另行给出明确的实现授权之前，不得修改运行时源码、不得新增原生代码、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建提交或推送、不得合并 PR #2、不得开始 CW-09-03。完成本文档不等于实现或 CI 验收。

撰写时间：2026-11-29 08:58 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。

工作区 HEAD：`04f2ff159281d51979d2dc95ecf477b3a5a37e41`（`cw-09-02-trusted-actor-binding`）。运行时/实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `04f2ff1` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`、`04f2ff1`）均为文档-only 文件，**不得被当作已经实现 Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化，或本轮所述的协议订正**。PR #2 仍为 OPEN、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本轮不创建提交、不推送、不合并、不改 main。

前序文档（本轮不修改、不覆盖；除下文明确订正的条款外，不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r6-source-code-gap-closure.md`（第七轮源码缺口闭合设计；提交 `04f2ff159281d51979d2dc95ecf477b3a5a37e41`；SHA-256 `0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`，756 行，94242 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`（第六轮威胁模型；提交 `eb82ed8139d570cdc2e48dfa23faf05d7397b1e3`；SHA-256 `40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`，3015 行，370466 字节）。本轮撰写前已重新散列，哈希未变。
- 更早的 r1-r4 文件保持原位。未跟踪的本地残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 本轮不上传、不删改，也不当作有效设计的一部分。

本文件可以独立阅读，不要求审查者同时打开第七轮全文。已锁定且本轮**不重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意 preload 由启动器在 exec 边界剥离（ADR-BA-08）；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`。

方案 B 的唯一线性化点仍然是：启动器在已经发送合法 COMMIT、并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的所有者线程 `T_owner`，对进程共享健壮提交权互斥量执行成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）。Child 随后的加锁与 `commit_word` 观察**不是**第二个线性化点，也不证明启动器仍然存活。不得声称 JavaScript 原子操作、Promise、进程内 mutex、或 `pidfd poll` 等价于该跨进程同步原语。本轮订正的核心是：不得再把“`pidfd poll` 之后立刻 `pthread_mutex_unlock`”写成与 Child 退出原子序列化的机制；并补齐时钟、memfd ABI、元数据完整性、跨 isolate 进程状态，以及 OpenBot 准备/激活顺序上的可实现定义。

ADR-BA-01 至 ADR-BA-19 保持编号与正文地位。本轮新增 ADR-BA-20 至 ADR-BA-25，只记录本轮必须作出的一致性订正及其与既有 ADR 的关系，不废止既有编号。凡与本轮明确订正条款冲突的第七轮或第六轮机制性措辞，以本文件第 1–8 节与 ADR-BA-20～25 为准；未订正部分仍以第六轮锁定语义与第七轮源码映射为准。

---

## 0. 基线、范围与对第七轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `04f2ff1` 所包含的运行时 tip `42a387a` 源码。文档提交没有改变运行时。主要被核对象与第七轮 §1 一致，抽查行号在本轮撰写时仍然成立：

- `src/auth/process-trust.ts`：`captureEnvironmentClaim()` 第 154 行；`frozenEnvironmentClaim` / `snapshot` 约第 238–244 行；`isProductionTrustBoundaryActive()` 第 272 行；`applyOfficialProductionTrustEstablishment()` 第 356 行；`markOfficialProductionTrustFailedClosed()` 第 388 行；`installSimulatedProcessTrustForTests()` 第 407 行。
- `src/auth/production-bootstrap.ts`：`createOfficialProductionStores()` 第 259 行；`resolveProductionEngineConfig()` 第 268 行；`createRealProductionPrincipalProvider()` 第 330 行；`createRealProductionDelegationStore()` 第 337 行；`bootstrapProductionTrustedRuntime()` 第 431 行。
- `src/auth/trusted-runtime.ts`：`issueProductionRuntimePermit()` 第 261 行；`createSealedProductionRuntime()` 第 295 行。
- `src/index.ts`：公开导出 `bootstrapProductionTrustedRuntime` 第 481 行、`runCogniWeaveCli` 第 557 行。
- `src/cli.ts`：`runCogniWeaveCli()` 第 805 行；生产边界下 `serve` 调用 `bootstrapProductionTrustedRuntime()` 第 874–893 行。
- `bin/cogniweave.mjs` 第 5–16 行：直接导入 `dist/cli.js` 并调用 `runCogniWeaveCli()`。
- `package.json`：`files` / `exports` / `sideEffects: false` 第 5–43 行。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把 `productionTrustEstablished` 置为 `true`。该路径不得作为可接受的生产信任路径保留。这是既有源码事实，不是本轮已经闭合的缺口。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增原生代码，不修改第七轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建 git 提交、分支、推送或合并，不开始 CW-09-03，不声称实现或 CI 验收。

### 0.3 对第七轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回或修订的第七轮主张。未列入的第七轮源码映射、公开 API 限制、OpenBot 不得复制 IdP、失败不静默降级、既有安全门禁与方案 B 选择，均予保留。

| 第七轮位置 | 第七轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §2.3 第 6–7 步、§5.1、§5.2 | 成功解锁即“进入协议状态 `PRODUCTION_ACTIVE`”；线性化后列把 `mode` / `productionTrustEstablished` / 协议阶段写成随线性化而成立 | **修订。** 解锁仍是唯一线性化点（事实 A）。`PRODUCTION_ACTIVE` 与生产身份写入只在仍存活的 Child 完成消费观察之后。新增终态 `COMMITTED_UNCONSUMED`：事实 A 已立，消费未发生 | §1、§2、§3，ADR-BA-20 |
| §5.4 行“Child 已 READY、启动器尚未解锁，Child 退出” | “否；启动器见子进程退出后 `ABORTED`，不得仍解锁” | **撤回该“不得仍解锁”要求。** 该要求不能由 `pidfd poll` 后接 `pthread_mutex_unlock` 原子建立。改为：READY 已验证后，启动器可以完成已经授权的解锁；结果分类为 `COMMITTED_UNCONSUMED` | §1、§2，ADR-BA-20 |
| §8.2 SC-R6-13 | “启动器不得仍解锁；无活进程持有生产身份” | **修订期望。** 启动器可以解锁；状态为 `COMMITTED_UNCONSUMED`；无活进程持有生产身份；无必须推迟的副作用；不得重放或交给第二装配。新增 SC-R7-13W，覆盖“最后一次存活观察之后、解锁之前”强迫 Child 退出 | §9 |
| §4.3 memfd 初始化 | 未包含 `ftruncate()`；密封表述为“如 `F_SEAL_SHRINK`”，布局与对齐未闭合 | **补全。** 锁定完整初始化顺序与 ABI；不得省略 `ftruncate()` | §5，ADR-BA-22 |
| §4.4 第 7 步、§4.10 | 把 `pthread_mutex_clocklock` 的等待时钟写成以 `CLOCK_BOOTTIME` 为依据 | **修订。** `CLOCK_BOOTTIME` 仍是 Authority 时效的唯一有效性时钟（ADR-BA-16 保持）。`pthread_mutex_clocklock(3)` 在选定 libc（glibc）上支持的是 `CLOCK_MONOTONIC` 与 `CLOCK_REALTIME`，不支持 `CLOCK_BOOTTIME`。互斥量等待使用 `CLOCK_MONOTONIC` 有界切片，并在每次唤醒或超时后重核绝对 `CLOCK_BOOTTIME` 截止期。不得静默改用 `CLOCK_REALTIME` | §4，ADR-BA-21 |
| §4.3 / §4.9 | 可能被读成 `F_SEAL_SHRINK` 提供元数据完整性 | **明确拒绝该读法。** 区分可写的健壮互斥量控制字与启动器撰写的提交元数据；采用双 memfd；声明激活前官方 Child 代码的信任假设与 preload 排除 | §6，ADR-BA-23 |
| §2.5、§3.1 `Symbol.for` 行；沿用第六轮 §10.2“进程级 canary” | 将 `Symbol.for` 写为进程级登记 | **修订。** `Symbol.for` 只检测同一 isolate 内的重复模块实例，不得称为跨 Worker 的进程级登记。进程级 Authority 状态重复检测必须使用原生 / OS 支持的进程寿命登记 | §7，ADR-BA-24 |
| §7.1 与 §7.2 | §7.1 要求“替换硬失败，且仅在官方启动路径 + 线性化之后构造”；§7.2 要求官方服务未交付前必须继续硬失败，并要求在持久化副作用之前确认可构造 | **消除冲突。** 区分无副作用准备与激活后构造；缺失 OpenBot 服务仍是失败关闭的集成阻塞点；生产 SQL 连接、migration、journal recovery、持久 Store 创建不得发生在批准的激活边界之前 | §8，ADR-BA-25 |
| 第六轮 §6.2 `COMMIT_VERIFIED` 第 6 款、§6.7.3.4 对应行、§6.9“解锁之前退出则不得再解锁以代为激活” | 要求启动器在观察到 Child 于解锁前退出后不得再解锁 | **机制性订正，不降低安全目标。** “不得代为激活”仍然成立：死掉的 Child 不能建立身份，也不能把 Authority 转给第二装配。本轮不再要求一个 Linux 原语无法保证的原子“见死即禁解锁”。READY 已验证后的解锁是已授权提交的完成，结果为 `COMMITTED_UNCONSUMED`，不是代为激活 | §1、§3，ADR-BA-20 |
| 第六轮 §6.10 允许在 PREPARED 阶段创建并保持空闲的生产数据库连接（若驱动可保证无不可撤销写入） | 与当前源码“先连接 Postgres 再因 Provider 缺失失败”的缺口，以及本轮“未消费的 bootstrap 不得连接 Store”的测试要求冲突 | **收紧。** 生产 SQL 连接本身不得发生在激活边界之前。只读、无持久化的纯内存准备仍可在线性化前进行 | §8，ADR-BA-25 |
| 第六轮 ADR-BA-19“恰好两个 FD” | AUTHORITY 的 `SCM_RIGHTS` 为启动器 `pidfd` + 一个 Commit Authority `memfd` | **有限度修订（不重开传输或“其它帧不得传 FD”）。** 为把可写互斥量与可密封元数据分开，AUTHORITY 改为恰好三个 FD：启动器 `pidfd`、互斥量 memfd、元数据 memfd。其它线上帧仍不得传 FD | §5、§6，ADR-BA-23 |

第七轮 §1 的当前源码发现、§3 对现有文件的映射、§6 公开 API 允许/禁止清单、以及“不得用内存默认或调用方注入填补 OpenBot 硬失败”的边界，除上表修订所必需的增补外全部保留。

### 0.4 目标架构一致性（对应第七轮 §2，仅记录本轮差额）

第七轮 §2.1–§2.6 的角色划分、环境变量只是配置输入、公开 API 不能创建或消费 Production Authority、普通 CLI 不能建立生产身份、一个进程一份 Authority 状态、OpenBot 不复制 IdP，全部保持。本轮对目标架构只作三处一致性修正：

1. 生产身份写入（第七轮 §2.3 第 7 步）仍要求方案 B 线性化已经发生，并且仍存活的 Child 完成干净加锁与 `commit_word` 核对；线性化本身不再被写成已经写入身份或已经进入 `PRODUCTION_ACTIVE`。
2. Child 在 READY 之后、解锁之前退出，不再被写成必须阻止解锁；写成 `COMMITTED_UNCONSUMED`。
3. 装配准备不得包含生产 SQL 连接、持久 Store 创建、migration 或 journal recovery。这些只能出现在激活边界之后。

---

## 1. 选定的 Child 退出语义

### 1.1 不可实现的原子性，以及为什么不另造同步原语

第七轮要求：Child 在发送并被验证的 `COMMIT_VERIFIED_READY` 之后、启动器解锁之前退出时，启动器必须进入 `ABORTED` 且不得再解锁。该要求假设启动器能够把“Child 仍然存活”与“`pthread_mutex_unlock`”做成同一个跨进程原子事件。

这不是选定 Linux 原语所能保证的。对 Child `pidfd` 的 `poll` / `ppoll` / `waitid(P_PIDFD)` 只回答观察时刻的进程状态；随后的 `pthread_mutex_unlock` 是另一个系统调用。二者之间存在窗口：Child 可以在最后一次存活观察返回之后、解锁完成之前退出。不得把“再 poll 一次再 unlock”或测试屏障、本地原子量、重复 pidfd 轮询写成该窗口已经消失。本文件与任何测试都不得声称 pidfd 轮询能保证 Child 在启动器解锁期间仍然存活。

本轮审查了是否存在真正能把 Child 退出与启动器解锁序列化的跨进程机制（例如让 Child 在退出路径上持有第二把必须先释放的锁，或使用单一 futex 字同时表示存活与提交）。这类设计要么把提交权从“只能由活着的 `T_owner` 解锁”转移走，要么引入新的持锁线程生命周期问题，要么在 Child 被 `SIGKILL` 时同样无法原子完成。它们不能在不降低方案 B 线性化语义的前提下，消灭上述窗口。因此本轮**采纳**用户指定的可实现语义：**已提交但未消费的 Authority（`COMMITTED_UNCONSUMED`）**，用分类消化该竞态，而不是假装竞态不存在。

### 1.2 选定语义（committed but unconsumed Authority）

1. **Child 在 READY 之前退出：** 启动器尚未收到并验证合法的 `COMMIT_VERIFIED_READY`，**不得解锁**。进入 `ABORTED`。无事实 A，无生产身份，无必须推迟的副作用。这是可实现的：解锁的授权条件包含“已验证 READY”；未满足则不得写 `commit_word = RELEASED`，也不得 `pthread_mutex_unlock`。
2. **Child 在 READY 已验证之后、启动器解锁之前退出：** 启动器**可以完成已经授权的解锁**。若 `pthread_mutex_unlock` 在仍活着的 `T_owner` 上返回 0，则事实 A 成立。该结果必须显式分类为 `COMMITTED_UNCONSUMED`，而不是 `PRODUCTION_ACTIVE`，也不是简单的 `ABORTED`。
3. **`COMMITTED_UNCONSUMED` 的约束：** Authority 仍绑定原启动实例 `S`。它不得被重放，不得转让给新的 Child，不得被第二个 Runtime Assembly 消费。已退出的 Child 不能建立 Production Identity，不能打开生产 Runtime，不能创建或连接 Store，不能运行 migration，不能恢复 journal。
4. **新的启动**必须使用新的 `socketpair`、新的 memfd（互斥量与元数据）、新的 nonce、新的 `authority_id` 和新的启动实例 `S`。不得重用处于 `COMMITTED_UNCONSUMED` 的对象来激活另一次装配。
5. 启动器在 READY 已验证之后、即将写入 `RELEASED` 并解锁之前，即使再次观察到 Child 已经退出，也仍然**可以**完成该次已授权解锁。实现应把该路径做成确定行为：一旦 READY 验证成功，就进入已授权解锁序列，不再把后续的 Child 存活观察当作解锁许可的撤回条件。该再次观察若执行，只用于审计分类（预期为 `COMMITTED_UNCONSUMED`），不用于“保证 Child 活到解锁”。
6. 若解锁尚未发生，且 READY **从未**被验证（包括短发送、坏签名、凭据不匹配、Child 在发送 READY 前死亡），启动器必须保持持锁并 `ABORTED`，随后按所有者失败路径处理（销毁对象，不干净释放为 `RELEASED`）。

“不得代为激活”作为安全目标仍然有效：解锁不得使任何非原 Child 的进程获得生产身份。本轮只是否定“见 Child 退出就必须禁止解锁”这一无法原子实现的机制要求。

### 1.3 与线性化点的关系

唯一线性化点不改变。`COMMITTED_UNCONSUMED` 与 `PRODUCTION_ACTIVE` 都以前提“事实 A 已立”为条件，区别在于消费是否由仍存活的原 Child 完成：

| 状态 | 事实 A（启动器成功解锁） | 原 Child 完成消费观察并写入生产身份 | 生产 Runtime / 持久化副作用 |
|---|---|---|---|
| `ABORTED`（含 READY 前退出） | 否 | 否 | 否 |
| `COMMITTED_UNCONSUMED` | 是 | 否 | 否 |
| `PRODUCTION_ACTIVE` | 是 | 是 | 仅在消费成功之后允许 |

Child 侧 lock + `commit_word` 观察仍不是第二线性化点。在 `COMMITTED_UNCONSUMED` 下，该观察或者从未开始，或者因进程已死而未完成；不得由另一进程代替完成。

---

## 2. 修订后的状态机

协议消息、握手前段与 `ACK_SENT` 区分仍以第六轮 §6.2、§6.3、§6.7、ADR-BA-10、15、17、19 为准。本轮只修订与线性化后分类、Child 退出和激活边界有关的状态。

### 2.1 协议状态

保留：`UNTRUSTED`、`HELLO_VERIFIED`、`AUTHORITY_ISSUED`、`AUTHORITY_VERIFIED`、`ACK_SENT`、`AUTHORITY_CONSUMED`、`ASSEMBLY_PREPARED`、`ASSEMBLY_READY_SENT`、`COMMIT_VERIFIED`、`ABORTED`。

修订与新增：

#### `COMMIT_VERIFIED`

进入条件不变：Child 已完成 COMMIT 帧验证（含 ADR-BA-18 的 `poll` / `ppoll`，事实 C），提交权仍必须由启动器持有。允许发送恰好一次 `COMMIT_VERIFIED_READY`，然后对互斥量做带超时等待。仍不得对生产开放，不得产生必须推迟的副作用。

成功转换改为两种互斥终态之一：

- 启动器成功解锁（事实 A），并且原 Child 仍存活、干净加锁返回 0、`commit_word == RELEASED` 且摘要与已验证 COMMIT 一致 → Child 将本地状态记为 `PRODUCTION_ACTIVE`，再请求共享模块写入生产身份。
- 启动器成功解锁（事实 A），但原 Child 未能完成消费（已退出，或解锁后观察开始前死亡）→ 启动器与监督者将该启动实例分类为 `COMMITTED_UNCONSUMED`。不得转入 `PRODUCTION_ACTIVE`。

失败转换：READY 未验证、`EOWNERDEAD`、`ENOTRECOVERABLE`、超时且解锁未发生、绑定不一致、启动器在解锁前于持锁期间死亡 → `ABORTED`。不得把 Child 在 READY 之后的退出写成必须使启动器放弃已授权解锁。

#### `COMMITTED_UNCONSUMED`（本轮新增终态）

1. 进入条件：事实 A 已立，且原 Child 未完成消费观察，因而未写入生产身份、未开放 Runtime。
2. 允许：关闭并销毁本启动实例的通道与映射；审计；监督者以全新 `S` 重启。
3. 禁止：重放或转让本 Authority；第二装配消费；把该状态呈现为生产可用；把已解锁的 memfd 交给新 Child 作为激活依据；静默降级为普通非生产后再接受注入。
4. 无协议前进转换。对本实例为终态。
5. 已退出的 Child 地址空间随进程结束；不得有残留可使用的生产句柄。

#### `PRODUCTION_ACTIVE`

进入条件收紧为：事实 A 已立，**并且**原 Child 已完成干净观察、已将本地协议状态记为 `PRODUCTION_ACTIVE`、已由 Canonical Process Trust Module 写入生产身份。允许建立官方 Store、连接、migration、journal recovery、listen，但仍受第 8 节激活后顺序约束。禁止因启动器随后退出而撤销。这是成功终态。

#### `ABORTED`

进入条件不包括“READY 已验证且解锁已成功但 Child 已死”——该情形属于 `COMMITTED_UNCONSUMED`，不是 `ABORTED`。线性化前的一切失败，包括 READY 前的 Child 退出，仍进入 `ABORTED`。

### 2.2 进程信任状态与协议状态的对齐（修订第七轮 §5.1）

Canonical Process Trust Module 必须能表达：

| 字段 | 线性化前合法值 | 仅线性化、未消费（`COMMITTED_UNCONSUMED`） | 消费成功（`PRODUCTION_ACTIVE`） |
|---|---|---|---|
| `productionRequested` | 冻结 claim；可为 true | 不变 | 不变 |
| `mode` | 非 `"production"`（或明确拒绝态） | 不得写成 `"production"` | `"production"` |
| `productionTrustEstablished` | `false` | `false` | `true` |
| `establishment` | `unestablished` 或 `failed_closed` | 不得为 `"established"`；建议独立枚举 `committed_unconsumed` 或保持 `failed_closed` 之外的明确非建立态，但必须可审计区分“从未线性化的失败”与“已线性化未消费” | `"established"` |
| `configurationState` | `non_production` 或 `mixed_or_invalid` | 不得为 `"production"`；若曾 `productionRequested`，公开边界拒绝必须保持 | `"production"`（仅在已建立时） |
| 协议阶段 | `UNTRUSTED` … `COMMIT_VERIFIED` / `ABORTED` | `COMMITTED_UNCONSUMED` | `PRODUCTION_ACTIVE` |

`isProductionProcess()` 继续定义为 `mode === "production" && productionTrustEstablished`，因此在仅有环境声明时为 false，在 `COMMITTED_UNCONSUMED` 时也为 false。`isProductionTrustBoundaryActive()` 必须在 `productionRequested && !mixed`、已建立、`COMMITTED_UNCONSUMED`、或 `failed_closed` 需要保持拒绝时为 true，以免失败或未消费后落入可注入的普通非生产。

若 Child 在写入身份前已经死亡，共享模块可能从未在该进程中被请求写入；该进程不存在可观察的已建立快照。启动器侧审计必须仍记录 `COMMITTED_UNCONSUMED`，以免运维把“已经解锁”误读成“已经有生产服务”。

### 2.3 必须覆盖的时序（取代第七轮 §5.4 冲突行）

| 时序 | 线性化（事实 A） | 生产身份 | 副作用 / Runtime 开放 | 协议分类 |
|---|---|---|---|---|
| 环境变量已设置，任何公开 API 或直接 CLI | 否 | 否 | 否 | 拒绝；非官方路径 |
| AUTHORITY 伪造、重放、错误启动器/Child 凭据 | 否 | 否 | 否 | `ABORTED` |
| Child 在 READY 之前退出 | 否；启动器不得解锁 | 否 | 否 | `ABORTED` |
| Child 已 READY、启动器尚未解锁，Child 退出 | **可以**；若 `T_owner` 成功解锁则为是 | 否 | 否 | `COMMITTED_UNCONSUMED` |
| 最后一次 Child 存活观察已返回、解锁尚未发生，Child 在此窗口退出 | 同上，可以解锁 | 否 | 否 | `COMMITTED_UNCONSUMED`（SC-R7-13W） |
| 启动器在持有期间线程退出或进程退出（READY 已发送或未发送） | 否（`EOWNERDEAD` 或超时） | 否 | 否 | `ABORTED` |
| 启动器已解锁，Child 尚未加锁，启动器退出，Child 仍存活并完成观察 | 是 | 允许在观察后写入 | 允许在观察之后 | `PRODUCTION_ACTIVE` |
| 启动器已解锁，Child 尚未加锁，Child 退出 | 是 | 否 | 否 | `COMMITTED_UNCONSUMED` |
| Child 干净加锁并核对后解锁 | 观察完成，不是第二线性化点 | 写入 | 此后才允许 | `PRODUCTION_ACTIVE` |
| 线性化且消费之后启动器退出 | 不撤销 | 保持 | 保持 | `PRODUCTION_ACTIVE` |

`ENOTRECOVERABLE`、无效共享内存、错误 FD 关闭、重放 memfd：一律未线性化（若解锁尚未发生）或不得产生第二个 Assembly（若已线性化，包括 `COMMITTED_UNCONSUMED`）。

---

## 3. 精确线性化与提交消费语义

### 3.1 唯一线性化点（保持方案 B）

唯一线性化点是：

> 启动器在已经发送合法 COMMIT，并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的 Commit Authority 所有者线程 `T_owner`，成功执行 `pthread_mutex_unlock`（或等价健壮 futex 解锁）的那一时刻。

已经退出的线程或进程不能执行该解锁。持有期间死亡由内核尝试设置 `FUTEX_OWNER_DIED`；Child 若仍在等待，观察到 `EOWNERDEAD` 或超时，不得进入 `PRODUCTION_ACTIVE`，也不得把该次失败写成 `COMMITTED_UNCONSUMED`（因为事实 A 未立）。

进程级 `pidfd` 标识启动器进程，用于 ADR-BA-18 的事实 C 与实例绑定，**不是**互斥量所有者。互斥量所有者是 `T_owner` 的 TID。二者不得互相替代。

### 3.2 消费不是线性化

消费（commit-consumption）是仍存活的原 Child 在事实 A 之后执行的观察与副作用门禁，顺序固定：

1. `pthread_mutex_clocklock` 返回 0（不是 `EOWNERDEAD` 或 `ENOTRECOVERABLE`）；
2. 只读核对元数据：`commit_word == RELEASED`，`authority_id` / nonce 摘要 / `S` 与已验证 COMMIT 一致，inode 与封印一致；
3. `pthread_mutex_unlock` 释放观察权；
4. 请求 Canonical Process Trust Module 的非公开接口写入 `mode: "production"`、`productionTrustEstablished: true`、`establishment: "established"`，协议阶段为 `PRODUCTION_ACTIVE`；
5. 此后才允许持久 Store 构造、生产 SQL 连接、migration、journal recovery、Runtime 开放与 listen。

乱序实现必须使测试失败。消费失败或未发生不得补写身份。

### 3.3 事实 A/B/C/D（保持第六轮定义，并澄清与新终态的关系）

- 事实 A：线性化已发生。协议对该启动实例为 `COMMITTED_UNCONSUMED` 或 `PRODUCTION_ACTIVE`，而不是把事实 A 直接等同于 `PRODUCTION_ACTIVE`。
- 事实 B：启动器在线性化之后仍存活——**不可证明，协议不承诺**。
- 事实 C（L-verify）：帧验证窗口内对启动器 `pidfd` 的 `poll` / `ppoll` 显示 Running。必要但不是事实 A。
- 事实 D（L-linearize）：启动器在解锁时是活着的所有者。方案 B 用事实 D 建立事实 A。

没有事实 D 就没有事实 A；没有事实 A 就不得写入生产身份。有事实 A 后，启动器随后退出不撤销事实 A；若消费尚未发生，仍不得把身份写成已建立，也不得开放 Runtime。

### 3.4 合法正向路径（原生步骤）

1. 启动器持有锁，发送合法 COMMIT（发送不是线性化）；
2. Child 验证 COMMIT 帧（含 `SCM_CREDENTIALS`、绑定、签名、ADR-BA-18 的 `poll` / `ppoll`），进入 `COMMIT_VERIFIED`；验证失败不得请求解锁；
3. Child 发送恰好一次 `COMMIT_VERIFIED_READY`；
4. 启动器验证该帧（发送时凭据、子进程 `pidfd` 实例、nonce、`authority_id`、`S`、两个 memfd 的 inode、时间有效性）；
5. 仍在 `T_owner` 上、仍持有锁时，按第 5、6 节把元数据写为最终值，`commit_word = RELEASED`，完成元数据封印；封印失败则**不得**解锁，进入 `ABORTED`；
6. **同一线程**成功 `pthread_mutex_unlock`。这一时刻是唯一线性化点；
7. 若原 Child 仍存活：按第 4 节做有界切片等待，干净加锁并消费；
8. 若原 Child 已死：启动器将本实例记录为 `COMMITTED_UNCONSUMED`，销毁创建者侧引用，不得把对象交给任何新进程消费。

本轮不改变第七轮 §4.6–§4.8 对 `EOWNERDEAD`、`ENOTRECOVERABLE`、中断、线程取消、以及“进程所有权 ≠ 线程所有权”的要求。SC-R6-08 / SC-R6-09 仍然有效：`T_owner` 在持锁期间退出而启动器进程仍在时，不得因进程级 pidfd 仍 Running 而激活。

---

## 4. 互斥量超时时钟行为

### 4.1 必须区分的三类时间

| 用途 | 时钟 | 依据 | 不得做的事 |
|---|---|---|---|
| Authority / COMMIT 的签发与过期（`issued_at_boottime_ns`、`expires_at_boottime_ns`）以及所有第 6.13.2 节检查点的有效性不等式 | `CLOCK_BOOTTIME`，与同一 `boot_id` 绑定 | ADR-BA-16、第六轮 §6.13、`clock_gettime(2)` | 用 `CLOCK_REALTIME` 或未绑定 `boot_id` 的单调计数作接受/拒绝依据；用互斥量等待时钟替代时效判定 |
| 健壮互斥量的阻塞等待（`pthread_mutex_clocklock`） | 选定 libc 实际支持的时钟：本设计指定 glibc 的 `CLOCK_MONOTONIC` | `pthread_mutex_clocklock(3)`；Linux `futex(2)` 在未设置 `FUTEX_CLOCK_REALTIME` 时以 `CLOCK_MONOTONIC` 做绝对等待 | 把 `CLOCK_BOOTTIME` 直接传给 `pthread_mutex_clocklock`；静默改用 `CLOCK_REALTIME` |
| 系统挂起 / 恢复 | 时效仍看 `CLOCK_BOOTTIME`（包含挂起时间）；互斥量切片看 `CLOCK_MONOTONIC`（挂起期间不推进） | `clock_gettime(2)` 对 `CLOCK_BOOTTIME` 与 `CLOCK_MONOTONIC` 的差异说明 | 把挂起期间“互斥量等待尚未返回”解释为握手窗口被合法延长 |

ADR-BA-16 **保持不变**：时效字段使用同一 `boot_id` 下的 `CLOCK_BOOTTIME`，窗口上限仍为 30 秒。第六轮 §6.13.2 第 6 项本来已允许提交权等待使用 `CLOCK_MONOTONIC` 或与 §6.13.1 一致的 `CLOCK_BOOTTIME`。第七轮把 `pthread_mutex_clocklock` 直接绑到 `CLOCK_BOOTTIME`，与 glibc 实现不兼容，本轮予以纠正。该纠正不削弱“休眠后握手必须过期”的时效要求。

### 4.2 选定 libc 与互斥量时钟 ID

本设计的生产建立路径指定 **glibc 2.30+**（`pthread_mutex_clocklock` 自 glibc 2.30 引入）。构建与运行时必须探测实际符号与行为，而不是只检查宏。

依据 Linux man-pages `pthread_mutex_clocklock(3)`：该调用按参数 `clockid` 解释绝对截止时间，并在不支持的 `clockid` 或非法时钟上返回 `EINVAL`。glibc NPTL 将互斥量定时等待落到 `futex(2)`；公开文档与实现将可用时钟限制为 `CLOCK_REALTIME` 与 `CLOCK_MONOTONIC`。`CLOCK_BOOTTIME` 不是该接口的合法时钟。`pthread_mutexattr_setclock(3)` 不是 POSIX 互斥量属性（`pthread_condattr_setclock(3)` 用于条件变量），不得被实现拿来“给 robust mutex 设置 `CLOCK_BOOTTIME`”。

因此：

- 官方实现的互斥量等待**必须**调用 `pthread_mutex_clocklock(mutex, CLOCK_MONOTONIC, &slice_abs)`，或在等价的、经证实只使用 `CLOCK_MONOTONIC` 的 libc 路径上等待。
- 不得把 `CLOCK_BOOTTIME` 传入 `pthread_mutex_clocklock`。
- 不得把 `CLOCK_REALTIME` 作为互斥量等待时钟。墙钟可跳跃，不能作为提交权等待依据。
- 若探测发现当前 libc 不提供 `pthread_mutex_clocklock`，或对 `CLOCK_MONOTONIC` 返回意外 `EINVAL`，这是**失败关闭的实现错误 / 平台不支持**，必须在官方启动路径一开始拒绝生产建立。
- 若调用返回针对**实现不应传入的时钟**（包括 `CLOCK_BOOTTIME`、`CLOCK_REALTIME`、未定义值）的 `EINVAL`，同样视为实现错误，失败关闭。
- **禁止**在 `EINVAL` 或“不支持”之后静默改用 `CLOCK_REALTIME`、`pthread_mutex_timedlock`（其截止时间按 `CLOCK_REALTIME` 解释，见 `pthread_mutex_timedlock(3)`）、或任何墙钟等待。

musl 或其它 libc 若不能被独立审查证明其 robust mutex 与 `CLOCK_MONOTONIC` 定时等待行为与本协议等价，一律不得声称支持生产建立。

### 4.3 有界 `CLOCK_MONOTONIC` 切片与绝对 `CLOCK_BOOTTIME` 截止期

设 `T_expire` 为本次握手封印的 `expires_at_boottime_ns`（绝对 `CLOCK_BOOTTIME` 纳秒）。Child 在发送 `COMMIT_VERIFIED_READY` 之后开始等待提交权释放。启动器等待 READY 的用户态循环若需要切片，也必须遵守同一截止期，但启动器侧对套接字的等待应使用 `ppoll` / `clock_gettime(CLOCK_BOOTTIME)` 重核，而不是给互斥量做 clocklock（启动器此时仍持有锁）。

**最大等待切片：** `MAX_MUTEX_WAIT_SLICE_NS = 100_000_000`（100 毫秒）。该值是上限；实现可以选用更短切片，不得更长。选择 100 毫秒是为了在系统恢复之后，最迟在一个切片内重新看到已经跨越的 `CLOCK_BOOTTIME` 截止期，同时避免以忙轮询替代阻塞等待。

每次进入或再次进入 `pthread_mutex_clocklock` 之前，以及每次该调用返回（0、`ETIMEDOUT`、`EOWNERDEAD`、`ENOTRECOVERABLE`、`EINTR`、其它错误）之后，必须：

1. `clock_gettime(CLOCK_BOOTTIME)` 读 `now_boot`。失败则 `ABORTED`。
2. 核对 `boot_id` 仍与 `S` 一致，且 `now_boot` 相对于本握手先前观察未回拨。
3. 若 `now_boot > T_expire`：互斥量等待失败关闭（`commit_timeout` / 时间过期），不得继续下一切片，不得激活。
4. 若调用已返回 0 / `EOWNERDEAD` / `ENOTRECOVERABLE`：不再开新切片，按第 3 节处理返回值。`EINTR` 只允许在同一协议步骤内、截止期仍有效时完整重试。
5. 若返回 `ETIMEDOUT` 且截止期未到：计算下一切片 `min(MAX_MUTEX_WAIT_SLICE_NS, 换算到 MONOTONIC 的剩余预算)`。剩余预算不得从 `CLOCK_MONOTONIC` 直接减出发时刻的 BOOTTIME 差值而不重核 `T_expire`。切片绝对时间用 `CLOCK_MONOTONIC` 的 `now_mono + slice`。
6. 若 `CLOCK_MONOTONIC` 读取失败：失败关闭。

不得把“互斥量切片尚未用尽”当作 Authority 仍然有效的证明。切片只是等待技术；有效性只由 `CLOCK_BOOTTIME` 不等式决定。

### 4.4 系统恢复之后的行为

Linux 上 `CLOCK_MONOTONIC` 在系统挂起期间不推进，`CLOCK_BOOTTIME` 包含挂起时间（`clock_gettime(2)`）。因此：

- 若挂起跨越 `T_expire`，握手必须失败关闭。这是 ADR-BA-16 已经要求的。
- 正在进行的 `pthread_mutex_clocklock(..., CLOCK_MONOTONIC, ...)` 在挂起期间通常不会因 BOOTTIME 过期而被内核唤醒，因为该等待并不观察 `CLOCK_BOOTTIME`。
- 恢复之后，当前切片至多再阻塞剩余的单调时间，最长不超过 `MAX_MUTEX_WAIT_SLICE_NS`。切片返回后，第 4.3 节的重核必须看到已过期的 `T_expire` 并失败关闭。
- 本协议接受的最大“恢复后延迟检测过期”上界就是一个切片（100 毫秒）。不得把该上界写成“休眠后窗口被延长”；它只是检测延迟。测试必须断言：在模拟或注入“BOOTTIME 已过期、MONOTONIC 切片随后返回”时，结果是失败关闭，而不是激活。
- 若恢复后 `T_expire` 尚未过期，允许在剩余有效期内继续切片等待。

### 4.5 与第七轮平台要求的关系

第七轮 §4.10 把 `CLOCK_BOOTTIME` 列为生产建立所需原语，这一要求对**时效判定**仍然成立。互斥量等待不再把 `CLOCK_BOOTTIME` 列为 `pthread_mutex_clocklock` 的可用时钟，但进程仍必须能读取 `CLOCK_BOOTTIME` 与 `boot_id`。缺少任一能力，官方路径一开始失败关闭。

---

## 5. 完整 memfd 初始化与 ABI 布局

不得省略 `ftruncate(2)`。`memfd_create(2)` 创建的匿名文件初始长度为 0；不先设定完整长度就 `mmap` 并访问，会在故障路径上导致 `SIGBUS` 或不足的映射，不得作为实现。

### 5.1 对象拆分与 FD 约定（修订 ADR-BA-19 的 FD 计数，不重开“其它帧不得传 FD”）

Commit Authority 由**两个** memfd 组成：

1. **互斥量 memfd**（`cw-commit-mutex`）：只承载 ABI 头与 `pthread_mutex_t`。其映射在双方都必须保持对互斥量控制字可写（`MAP_SHARED` + `PROT_READ | PROT_WRITE`），否则 `pthread_mutex_lock` / `unlock` 无法更新 futex 字。
2. **元数据 memfd**（`cw-commit-meta`）：只承载启动器撰写的提交元数据（`commit_word`、`authority_id`、nonce 摘要、启动实例摘要、inode、`boot_id`、时效副本等）。Child 只允许 `PROT_READ` 映射。

AUTHORITY 的 `SCM_RIGHTS` 必须恰好按固定顺序传递三个 FD：

1. 启动器进程级 `pidfd`；
2. 互斥量 memfd；
3. 元数据 memfd。

缺失、多余、顺序错误、`MSG_CTRUNC`、类型无法识别、inode 与封印不一致，一律失败关闭。其它线上帧仍不得传递 FD。Child 不得再把任一 memfd 转交第三进程。CBOR 键 30 `commit_auth_memfd_inode` 继续表示**互斥量** memfd 的 `st_dev` + `st_ino`。新增强制键 32 `commit_meta_memfd_inode`，表示元数据 memfd 的 `st_dev` + `st_ino`，并写入 `S`、AUTHORITY、COMMIT 与 `COMMIT_VERIFIED_READY`。这是对 ADR-BA-19 的有限度修订，见 ADR-BA-23。

### 5.2 ABI 版本、尺寸与对齐

本轮锁定 **ABI version = 1**。多字节整数一律小端。双方必须在构建期把 `sizeof(pthread_mutex_t)` 与 `__alignof__(pthread_mutex_t)` 写成常量，并在运行期核对；不一致则失败关闭。初始支持范围：Linux 5.3+（推荐 5.4+），同一 PID 命名空间，`linux/amd64`（x86_64）与 `linux/arm64`（aarch64），glibc 2.30+。其它架构或 libc 在未经独立审查证明布局与 robust mutex 行为之前，不得声称支持。

互斥量 memfd，ABI version 1：

| 字段 | 偏移 | 大小 | 说明 |
|---|---|---|---|
| `magic` | 0 | 4 | `0x4357434D`（`CWCM`，mutex 区） |
| `abi_version` | 4 | 4 | `1` |
| `region_kind` | 8 | 4 | `1` = mutex |
| `reserved0` | 12 | 4 | 必须为 0 |
| `region_size` | 16 | 8 | 必须等于文件长度，version 1 锁定为 4096 |
| `mutex_offset` | 24 | 4 | 锁定为 64 |
| `mutex_size` | 28 | 4 | 必须等于 `sizeof(pthread_mutex_t)` |
| 保留填充 | 32 | 32 | 必须为 0 |
| `pthread_mutex_t mutex` | 64 | `mutex_size` | 按 libc 对齐；`mutex_offset` 必须同时满足 64 与 `__alignof__(pthread_mutex_t)` |
| 尾部保留 | 64 + `mutex_size` | 至 4096 | 必须为 0，不得放置提交元数据 |

元数据 memfd，ABI version 1，文件长度锁定 4096：

| 字段 | 偏移 | 大小 | 说明 |
|---|---|---|---|
| `magic` | 0 | 4 | `0x43574354`（`CWCT`，meta 区） |
| `abi_version` | 4 | 4 | `1` |
| `region_kind` | 8 | 4 | `2` = meta |
| `reserved0` | 12 | 4 | 必须为 0 |
| `region_size` | 16 | 8 | 4096 |
| `commit_word` | 24 | 4 | `1 = UNRELEASED`，`2 = RELEASED`，`3 = ABORTED_MARK`（可选审计，不得当作激活） |
| `reserved1` | 28 | 4 | 必须为 0 |
| `authority_id` | 32 | 32 | 启动器撰写 |
| `nonce_digest` | 64 | 32 | 与已验证 COMMIT 绑定的摘要 |
| `startup_instance_digest` | 96 | 32 | `S` 规范字节摘要 |
| `mutex_st_dev` / `mutex_st_ino` | 128 / 136 | 8 / 8 | 与键 30 一致 |
| `meta_st_dev` / `meta_st_ino` | 144 / 152 | 8 / 8 | 与键 32 一致 |
| `boot_id` | 160 | 16 | |
| `issued_at_boottime_ns` | 176 | 8 | 副本，不得替代封印字段 |
| `expires_at_boottime_ns` | 184 | 8 | 副本，不得替代封印字段 |
| 保留 | 192 | 至 4096 | 必须为 0 |

魔数、版本、`region_kind`、`region_size`、偏移或对齐不匹配，截断或扩大后的实际文件长度与 `region_size` 不一致，或保留区非零：一律失败关闭，不得尝试“兼容解析”。映射地址没有被 4096 页对齐的要求超出 `mmap` 本身的页对齐；结构内部以表中偏移为准。

### 5.3 精确初始化顺序

启动器在创建 `socketpair` 之前，对两个 memfd **分别**执行下列顺序。互斥量 memfd 与元数据 memfd 都创建并得到 inode 之后，再回填对方 inode 字段。任一步失败：销毁已创建对象，不得进入派生 Child，不得交付 AUTHORITY。

**互斥量 memfd：**

1. `memfd_create("cw-commit-mutex", MFD_CLOEXEC | MFD_ALLOW_SEALING)`。不设置 `MFD_ALLOW_SEALING` 则后续封印失败，必须失败关闭。
2. `ftruncate(fd, 4096)` 到完整 ABI 区域大小。不得省略。不得先 mmap 后依赖缺页再截断。
3. `fstat` 核对 `st_size == 4096`，记录 `st_dev` / `st_ino`。核对 4096 对 `mutex_offset` 与 `sizeof(pthread_mutex_t)` 足够。
4. `mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0)`。失败则关闭。
5. 写入 ABI 头：magic、version、kind、`region_size`、`mutex_offset`、`mutex_size`，其余清零。
6. `pthread_mutexattr_init` → `pthread_mutexattr_setpshared(..., PTHREAD_PROCESS_SHARED)` → `pthread_mutexattr_setrobust(..., PTHREAD_MUTEX_ROBUST)` → 在偏移 64 执行 `pthread_mutex_init` → 销毁 attr。必须在已注册 robust list 的 `T_owner` 所属线程上下文中完成随后的 lock / 写元数据 / unlock，见第七轮 §4.2、§4.7。
7. 立即在 `T_owner` 上 `pthread_mutex_lock`，保留提交权。不得把 init 与首次加锁拆到不同线程。
8. 应用封印：`fcntl(F_ADD_SEALS, F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL)`。不得对互斥量 memfd 施加 `F_SEAL_WRITE`（会与已存在的可写 `MAP_SHARED` 冲突，见 `fcntl(2)`，并会阻止合法的控制字更新）。若内核提供 `F_SEAL_FUTURE_WRITE`（Linux 5.1+，`fcntl(2)`），应一并施加，以阻止随后的 `write(2)` 与新的可写映射，同时允许既有映射继续更新 futex 字。不提供该封印时不得假装已阻止新的可写映射。
9. `fcntl(F_GET_SEALS)` 验证最终封印集恰好为预期值。缺少 `F_SEAL_SHRINK` 或 `F_SEAL_GROW`，或意外出现 `F_SEAL_WRITE`，失败关闭。
10. 将该 FD 列入 AUTHORITY 的 `SCM_RIGHTS` 顺序位置 2，在 exec 前完成 CLOEXEC 与约定的不泄漏设置，然后按第六轮传输规则交付。

**元数据 memfd：**

1. `memfd_create("cw-commit-meta", MFD_CLOEXEC | MFD_ALLOW_SEALING)`。
2. `ftruncate(fd, 4096)`。不得省略。
3. `fstat` 核对大小与对齐，记录 inode。
4. `mmap(..., PROT_READ | PROT_WRITE, MAP_SHARED, ...)`，仅启动器侧在封印 `F_SEAL_WRITE` 之前使用可写映射。
5. 写入 ABI 头与初始提交元数据：`commit_word = UNRELEASED`，填入 `S` 摘要、两个 inode、`boot_id`、时效副本；`authority_id` 与 nonce 摘要在签发 COMMIT 时或解锁前写入，在此之前必须为零或已按实现选定的“尚未绑定”明确值，但不得为伪 `RELEASED`。
6. 本 memfd 不含 `pthread_mutex_t`，不得在此初始化互斥量。
7. 完成初始元数据写入后，`msync(MS_SYNC)`。
8. **此时**只施加 `F_SEAL_SHRINK | F_SEAL_GROW`，**不要**施加 `F_SEAL_SEAL` 或 `F_SEAL_WRITE`，以便在解锁前把 `commit_word` 更新为 `RELEASED` 后再加最终封印。缺少 shrink/grow 封印则失败关闭。
9. `F_GET_SEALS` 验证当前集为 `F_SEAL_SHRINK | F_SEAL_GROW`（可另含实现尚未添加的其它位则失败：不得出现 WRITE/SEAL）。
10. 将该 FD 列入 AUTHORITY `SCM_RIGHTS` 顺序位置 3。Child 映射时必须使用 `PROT_READ`，不得建立可写映射。

**解锁前的元数据最终化（仍在 `T_owner`、仍持有互斥量、READY 已验证）：**

1. 写入 `authority_id`、nonce 摘要、`commit_word = RELEASED`（release 语义）。
2. `msync(MS_SYNC)`。
3. 启动器放弃可写映射：`munmap` 后以 `PROT_READ` 重新 `mmap`，或等价地确保不再存在可写映射。
4. `fcntl(F_ADD_SEALS, F_SEAL_WRITE | F_SEAL_SEAL)`。
5. `F_GET_SEALS` 必须显示 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_WRITE | F_SEAL_SEAL`。若 `F_ADD_SEALS` 返回 `EBUSY`（仍存在可写映射，见 `fcntl(2)` 对 `F_SEAL_WRITE` 的说明），视为完整性失败：**不得解锁**，进入 `ABORTED`。此时 `commit_word` 可能已是 `RELEASED`，但互斥量仍被持有；Child 必须超时或在启动器随后按失败路径退出时见到 `EOWNERDEAD`，两者都不得激活。
6. 只有封印验证成功后，才允许第 3 节的 `pthread_mutex_unlock`。

Child 在验证 AUTHORITY 时必须：核对两个映射的大小、魔数、版本、kind、inode 与 `S`；对互斥量做“被他方持有”观察（`pthread_mutex_trylock` 得到 `EBUSY`；若意外得到 0，立即失败关闭且不得把该次获得写成激活）；确认元数据映射为只读且 `commit_word == UNRELEASED`。

双方在到达 `PRODUCTION_ACTIVE`、`COMMITTED_UNCONSUMED` 或 `ABORTED` 之后关闭各自 FD 并 `munmap`。终态顺序：判定终态 →（Child 若持观察锁则先 unlock）→ `munmap` → `close`。启动器在终态销毁创建者侧引用。不得留下无超时等待或未关闭映射。

截断、过小、过大、错误魔数、错误版本、偏移越界、`pthread_mutex_t` 大小不符或未对齐的共享内存，一律失败关闭，不得“尽力解析”。

---

## 6. 共享元数据完整性模型

### 6.1 字段写权限

| 区域 / 字段 | 谁可以写 | 何时 | 谁可以读 |
|---|---|---|---|
| 互斥量控制字（`pthread_mutex_t` 内部 futex 字与 glibc 元数据） | 合法的 lock / unlock / init 路径：启动器 `T_owner` 在持有期；Child 仅在消费观察的干净加锁与随后解锁期间由 libc 更新控制字 | 对象寿命内，作为同步原语 | 双方经 libc 接口；不得由 JS 直接改写 |
| 互斥量 memfd 的 ABI 头 | 仅启动器，且仅在首次封印之前 | 初始化 | 双方只读核对 |
| 元数据 ABI 头、inode、`S` 摘要、`boot_id`、时效副本 | 仅启动器 | 初始化；`F_SEAL_WRITE` 之前 | Child 只读 |
| `authority_id`、nonce 摘要、`commit_word` | 仅启动器 | 持有互斥量期间，READY 已验证之后、解锁之前 | Child 只读；干净加锁之后核对于已验证 COMMIT |

Child **不是** `commit_word`、`authority_id`、nonce 摘要或 `S` 字段的合法写者。Child 对元数据 memfd 建立可写映射是协议违规；若因此导致启动器 `F_SEAL_WRITE` 得到 `EBUSY`，启动器不得解锁。

`commit_word` 不是签名替代。没有干净解锁的 `RELEASED` 字（包括 Child 或第三方自己写入的值）不得授权。消费条件是三者同时成立：干净加锁返回 0，只读见到 `RELEASED`，摘要与已验证 COSE COMMIT 一致。

### 6.2 为什么不能声称 `F_SEAL_SHRINK` 提供元数据完整性

`F_SEAL_SHRINK`（`fcntl(2)`）只阻止文件被缩小，防止截断破坏 ABI 长度。它不阻止通过既有 `MAP_SHARED` 可写映射改写内容。`F_SEAL_GROW` 只阻止扩大。`F_SEAL_WRITE` 才能阻止随后的写入与新的可写映射，但若已存在可写 `MAP_SHARED`，添加该封印会失败并返回 `EBUSY`；而互斥量控制字**必须**保持可通过既有映射更新。因此：

- 不能对同一个 memfd 既施加成功的 `F_SEAL_WRITE`，又保留合法的 Child 加锁；
- 所以互斥量与元数据必须分开；
- 不得把单一 memfd 加上 `F_SEAL_SHRINK` 写成“元数据不可篡改”。

所选封印策略不阻止合法 Child 互斥量获取：Child 对互斥量 memfd 使用可写 `MAP_SHARED`，该文件没有 `F_SEAL_WRITE`；`F_SEAL_FUTURE_WRITE`（若施加）不影响既有映射。Child 对元数据 memfd 只读映射，不需要写入该文件即可完成消费核对。

### 6.3 损坏或被修改共享区的检测

必须失败关闭的情形包括：

- 魔数、版本、kind、`region_size`、偏移、保留区、inode 与 `S` / 键 30 / 键 32 不一致；
- 元数据在 Child 首次映射时已是 `RELEASED`，或在 READY 发送前变为 `RELEASED`；
- 消费时摘要与已验证 COMMIT 不一致；
- `F_SEAL_WRITE` 未能在解锁前成功施加；
- 互斥量返回 `EINVAL` / `ENOTRECOVERABLE` / 超时；
- 截断或扩大（若 shrink/grow 封印被绕过或从未成功）后的长度变化。

检测依赖：封印集核对、inode 绑定、COSE 已验证 COMMIT、干净加锁，而不是单独依赖 shrink 封印。

### 6.4 激活前官方 Child 代码的信任假设（必须显式）

本协议**假设**：从官方启动器完成降权 `exec` 起，到消费决定（写入生产身份或失败关闭）止，在该 Child 中执行的用户态代码是**官方、写保护的启动路径**（`dist/official-start.js`、未被内联的 `dist/process-trust.js`、官方 N-API 模块），而不是应用模块、测试助手或调用方脚本。

该假设不是普遍的“Child 进程不可被攻击”。它只在下列部署与执行约束同时成立时才可用于本阶段：

1. ADR-BA-08 保持：Supervisor / 启动器在 exec 边界剥离应用侧 `NODE_OPTIONS`、`--import`、`--require`、`--experimental-loader` 及其它预加载入口。能改清单并强行注入 preload 的人已位于部署控制面；同一 UID 下的恶意预加载与官方代码具有相同发送时凭据，不能靠 `SCM_CREDENTIALS` 区分“哪一段 JS 在发送”。
2. 官方入口是 `exec` 的直接程序：`node dist/official-start.js`（或同等被清单钉死的绝对路径）。不得先启动应用入口再“转交”到官方路径。
3. `dist/official-start.js` 在加载任何应用模块、用户插件、可写目录中的 hook、或会执行用户代码的配置文件之前，必须完成：通道与 FD 核对、AUTHORITY 验证、提交权观察、消费决定（成功写入身份或失败关闭）。应用模块只允许在 `PRODUCTION_ACTIVE` 之后，由官方路径显式加载。
4. 官方文件与验证公钥位于应用用户不可写路径。
5. 测试控制 FD / 故障注入符号在 release 构建中不可识别。

若 preload 或应用模块在激活前进入执行路径，完整性模型对“官方 Child 不会把元数据映射为可写、不会绕过消费核对、不会在共享模块中私自写身份”的假设不再成立。正确反应是部署契约失败与 fail-closed，而不是在库内部发明更强的跨进程完整性。双 memfd 加 `F_SEAL_WRITE` 仍然缩小了“非官方代码在解锁前悄悄建立可写映射”的窗口（会导致 `EBUSY`、不得解锁），但它不能防御已经与官方路径同进程、同 UID、并在 exec 前被注入的任意代码。

---

## 7. Worker / 进程级状态机制

### 7.1 问题与不得声称的能力

第七轮正确要求：`dist/index.js`、`dist/cli.js`、`dist/official-start.js` 必须观察同一份进程级 Authority 状态，且该状态位于发布后未被内联的 `dist/process-trust.js`。ESM 实例身份是解析后的绝对 URL。不得假设两份独立打包的同一 TypeScript 源共享单例。

第七轮与第六轮 §10.2 将 `Symbol.for` 称为“进程级 canary”。这不准确。`Symbol.for` 的登记位于**当前 JavaScript isolate / realm** 的全局符号表。Node.js Worker Threads 是同一 OS 进程中的不同 V8 isolate（`worker_threads` 文档），不共享该表，也不共享 ESM 模块私有状态。因此：

- `Symbol.for` **可以**用于同一 isolate 内检测第二份 SDK 副本或第二份模块实例；
- `Symbol.for` **不得**被写成跨 Worker 的进程级 Authority 登记。

### 7.2 分层机制

Canonical Process Trust Module 仍是 JS 侧唯一允许持有查询快照、消费标记、生产槽位与官方门闩的模块，并且必须被所有官方入口 `external` 为同一物理 `dist/process-trust.js`。在此之上，必须增加**进程寿命的原生登记**，由 Child 侧官方 N-API 模块（`cw-commit-authority`，或与其同生命周期、同样被所有入口加载的紧密附属 `.node`）持有。该 `.so` 映射在进程内共享，其 C 静态存储跨 isolate 可见。这是本设计指定的跨 Worker 检测机制，不是 JS 全局、不是 `Symbol.for`，也不是“再 import 一次就能看到的单例”。

原生登记建议结构（字段名可微调，语义不可削弱）：

- 进程内 `pthread_mutex_t`（**非** `PTHREAD_PROCESS_SHARED`，仅保护本进程静态区）；
- 登记状态：`EMPTY`、`RESERVED_OFFICIAL`、`COMMITTED_UNCONSUMED`（若本进程是启动器侧辅助观察则可空；Child 侧主要用于官方路径）、`PRODUCTION_ACTIVE`、`FAILED_CLOSED`；
- 绑定：`pid`、`/proc/self` 的 `starttime`、`boot_id`、`authority_id`、`S` 摘要、官方 isolate 标识（见下）；
- 初始化失败或 `.node` 无法加载：官方路径失败关闭。公开 API 在无法核对此登记时，也不得把本地 JS 快照单独写成已建立。

官方 Child 主 isolate 在 `exec` 后、发送 HELLO 前，必须成功加载该模块并把登记从 `EMPTY` 转为 `RESERVED_OFFICIAL`，同时记录：

- 本 OS 进程的 pid / starttime / boot_id（必须与 `S` 一致）；
- 当前 V8 isolate 指针或等价的、由 N-API 在该 isolate 初始化时保存的实例数据地址；
- 执行 `official-start` 的线程标识。

任何随后试图写入生产身份、消费 Authority、或把登记转为 `PRODUCTION_ACTIVE` 的调用，必须来自同一登记中的官方 isolate。其它 isolate 只能得到失败关闭。

可选的 OS 辅助：登记成功时可创建一个仅用于审计/侦测的进程私有 `memfd`（`cw-process-trust-canary`）并保存在静态区。它不是跨进程 Authority，不得被继承或用于激活。不使用共享 POSIX 名（如固定 `/dev/shm` 路径）作为信任根，以免同 UID 的无关进程抢注。

### 7.3 各加载形态的强制行为

| 形态 | 允许的生产行为 | 机制 | 失败模式 |
|---|---|---|---|
| SDK Root（`dist/index.js`）与 CLI bundle（`dist/cli.js`），同一安装、同一 `dist/process-trust.js` URL，主 isolate | 只能查询或附着**已经**由官方路径消费成功的状态 | 外部化 ESM 模块身份 + 原生登记只读查询 | 未线性化或仅 `COMMITTED_UNCONSUMED` 则拒绝建立；不得自行消费 |
| 官方启动入口（`dist/official-start.js`） | 唯一首次消费点，且必须是主 isolate、由启动器 exec | 原生登记 `RESERVED_OFFICIAL` → 观察成功后 `PRODUCTION_ACTIVE` | 不是官方 Child 实例、登记已被占用、共享状态无法建立：失败关闭 |
| 同一 isolate 内重复 ESM 模块实例 / 第二份安装 / 不同 realpath URL | 禁止第二份建立或借用第一份封印状态 | `Symbol.for` 作**同 isolate** 重复检测；模块 URL / realpath 纳入 `S`；原生登记拒绝第二写入端 | `duplicate_trust_module_instance` 或等价 |
| Node.js Worker Threads | 不得独立建立，不得继承，不得消费 | 原生进程登记看到非官方 isolate；JS `worker_threads.isMainThread === false` 只能作为辅助，不得作为唯一检查（可被用户代码桩掉） | `worker_or_subprocess_production_forbidden` |
| `child_process` / 孙进程 | 不得继承已消费或已提交 Authority，不得自行铸造 | 新地址空间中原生登记为 `EMPTY`；缺少官方通道则拒绝；即使误继承 FD，`S` 与 `SCM_CREDENTIALS` / starttime 也不匹配 | 同上；不得出现孙进程生产身份 |
| CJS `require` / CJS 包装 / 无 `import.meta` 的加载 | 明确不支持生产身份建立（ADR-BA-06 保持） | 官方入口与 process-trust 在非 ESM 官方路径上显式拒绝；包无 `require` 导出不是安全边界，仍须运行时拒绝 | 显式拒绝，不得 silently 走 ESM 快照 |

OpenBot 集成宿主必须实现同一受控启动协议，或 `exec` 官方启动器（ADR-BA-05）。不得在 Worker 或子进程里“自己 bootstrap 成生产”。

不能共享或不能建立原生登记时（第二份副本、Worker、子进程、CJS、`.node` 加载失败、登记已被非官方占用）：必须 fail-closed，不得建立独立生产身份，不得借用第一份封印内部状态。Worker / 子进程即使能看到原生登记，也只用于拒绝，不用于继承 Authority（ADR-BA-06）。

### 7.4 与公开 API 的关系

公开 `bootstrapProductionTrustedRuntime()` 在主 isolate 上仍是 attach-or-refuse：只有原生登记与 JS 共享模块都显示 `PRODUCTION_ACTIVE` 时才允许附着。Worker 或子进程内调用该函数必须拒绝，即使它们能通过某种方式读到主 isolate 曾经成功的事实。`COMMITTED_UNCONSUMED` 对任何公开 API 都不是可附着状态。

---

## 8. OpenBot 准备与激活顺序

### 8.1 第七轮 §7.1 与 §7.2 的冲突

第七轮 §7.1 要求：用官方 OpenBot Trusted Principal Provider 与 Durable Delegation Store **替换** `createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()` 的硬失败，并且“仅在官方启动路径 + 线性化之后”构造；继续经装配守卫祝福。

第七轮 §7.2 同时要求：在这些官方服务按契约交付并经独立审查接入之前，两个工厂必须**继续失败关闭**；即使方案 B 已经实现，真实生产装配仍可在该点以 `required_service_missing` 失败，这是正确行为；该失败“不得发生在线性化之前的 Store 创建之后”；官方路径应在需要持久化副作用之前确认官方服务可被构造（若构造本身无副作用），或在线性化之后构造失败则不 listen、不对外暴露。

冲突在于：

1. **时机：** “只允许线性化之后构造”与“必须在持久化副作用之前确认可构造，且不得在线性化前已经创建 Store”没有被分成可执行的两个阶段，实现者可能把“构造 Provider”与“连接 Postgres / 创建官方 Store”绑在同一窗口。
2. **替换硬失败的含义：** §7.1 的“替换”容易被读成获批实现时用本地可运行默认值打通装配；§7.2 则禁止这样做。

本轮取消上述含混，改为下面的阶段划分。第七轮关于“CogniWeave 不复制 IdP、不得调用方注入、不得内存默认、生产缺失 Principal / Binding 返回 503、不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`”的边界全部保持。

### 8.2 阶段划分

批准的**激活边界**是：事实 A 已立，并且原 Child 已完成消费观察，Canonical Process Trust Module 已写入生产身份（进入 `PRODUCTION_ACTIVE`）。`COMMITTED_UNCONSUMED`、`ABORTED`、仅环境声明、或仅事实 A 而未消费，都**未**越过该边界。

| 操作 | 线性化之前（含 ASSEMBLY 准备、等待 COMMIT、`COMMIT_VERIFIED`） | 仅事实 A、尚未消费 | 激活边界之后 |
|---|---|---|---|
| 无副作用的 Provider / Delegation Store **准备**：解析官方工厂是否存在、核对模块完整性、分配不发起网络/SQL 的描述对象、确认“缺失即阻塞” | 允许，且官方路径在发送 `ASSEMBLY_READY` 前必须完成“可构造性”检查 | 不得补做会改变结论的外部调用 | 允许进入真正构造 |
| Production Authority 线性化（`T_owner` 成功解锁） | 尚未发生 | 已发生，不是消费 | 已发生 |
| 生产身份写入 | 禁止 | 禁止 | 已在越过边界时完成 |
| 持久 Canonical Store 构造、生产 SQL 连接、schema migration、journal / outbox recovery | **禁止** | **禁止** | 允许，且仅官方路径 |
| 官方 Provider / Durable Delegation Store 的真正构造（可能触网或读受保护身份系统） | 禁止真正构造；只做无副作用准备 | 禁止 | 允许；失败则不 listen、不对外暴露，不撤销事实 A，也不降级为注入式授权 |
| Runtime 对生产开放 | 禁止 | 禁止 | 允许 |
| 网络 listen / 接受请求 | 禁止 | 禁止 | 仅在官方服务构造成功之后允许 |

本轮相对第六轮 §6.10 的收紧是明确的：不再允许在 PREPARED 阶段创建并保持空闲的生产数据库连接。当前 `42a387a` 已经出现“先 `createPgSqlClient` 再因 Provider 缺失抛出 `ProductionBootstrapError`”的缺口；获批实现必须先关掉它。被拒绝或未消费的 bootstrap 不得创建或连接 Store，不得运行 migration，不得恢复 journal，不得暴露生产 Runtime。

纯内存准备（构造尚未连接的对象、加载非秘密配置、封存模块私有但未开放的装配描述）仍可在线性化前进行，并必须在 `ABORTED` 或 `COMMITTED_UNCONSUMED` 时销毁。

### 8.3 官方顺序

1. 启动器派生并 exec 官方 Child；剥离 preload（ADR-BA-08）。
2. `official-start` 加载 Canonical 模块与原生登记，不加载应用模块。
3. 完成 HELLO / AUTHORITY 验证与协议消费标记（Authority 被本实例消费，不等于生产身份建立）。
4. **无副作用准备：** 调用不得连接 SQL、不得创建持久 Store 的检查，确认 OpenBot Trusted Principal Provider 与 Durable Delegation Store 的官方工厂可被随后构造。若当前仍是硬失败桩（`createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()` 第 330–337 行），此检查必须失败，**不得发送 `ASSEMBLY_READY`**，进入 `ABORTED`。这是正确的集成阻塞，不是实现缺陷的借口。
5. 仅当准备检查通过：发送 `ASSEMBLY_READY`，进入 COMMIT / READY / 方案 B 解锁。
6. Child 完成消费，写入生产身份（激活边界）。
7. 然后构造官方 Store、建立生产 SQL 连接、按官方路径显式执行 migration / journal recovery（若部署要求）、构造并祝福官方 Provider 与 Delegation Store。
8. 全部成功后才 listen。任一步失败：不对外暴露生产 API，不静默降级，进程拒绝服务或退出。事实 A 不因该失败而“撤销后再接受公开铸造”。

### 8.4 保持为集成阻塞点的工厂

在 OpenBot 官方服务按第七轮 §7.1 契约交付并经独立审查接入之前：

- `createRealProductionPrincipalProvider()` 与 `createRealProductionDelegationStore()` 必须继续失败关闭；
- 不得改为 `createDenyByDefaultPrincipalProvider()`、`createMemoryDelegationAuthorizationStore()`、文件型本地 IdP、或调用方传入对象；
- 不得把 simulated production 测试双用于真实 `COGNIWEAVE_RUNTIME_MODE=production` 进程；
- 接入之后，仍只能由官方启动路径在激活边界之后构造，并经装配守卫祝福。

生产请求缺失 Principal / Binding 仍然映射为 503。本轮不开始把这些工厂改成可运行默认值。

---

## 9. 修订后的确定性测试矩阵

测试必须同时断言**授权结果**与**副作用**。被拒绝、被中止或处于 `COMMITTED_UNCONSUMED` 的 bootstrap，不得创建或连接 Store，不得运行 migration，不得恢复 journal，不得暴露生产 Runtime。不得以 sleep 或随机调度作为通过条件。控制平面使用已锁定的模式：独立控制 `SOCK_SEQPACKET`、显式屏障、`SIGSTOP` / `SIGCONT`、监督者 `waitid` 后再释放（第六轮 §16.4）。控制 FD 与故障注入助手不得在 release 构建中被识别。这些是设计级用例；本轮不添加、不运行它们。测试通过不等于实现验收。

**任何测试都不得要求证明“启动器解锁那一刻 Child 仍然存活”。** 也不得把 pidfd 轮询写成该保证。测试只断言选定语义：READY 前退出则不得解锁；READY 后退出则可以解锁并分类为 `COMMITTED_UNCONSUMED`；死 Child 不能消费；不能重放；不能出现第二装配。

### 9.1 保留并延伸的既有套件

必须保留并以本轮语义执行（不得降覆盖）：

- 既有实现回归：R5-A、R5-A-R1 包导出与 typings、R5-B production bootstrap、R5-B-R1 process-trust snapshot、R5-B-R2 mixed configuration。凡期望“环境即可建立生产身份”的用例必须在获批实现后**反转为拒绝**；凡期望“边界激活拒绝普通工厂 / mixed 不降级 / 解包助手不泄漏”的用例必须保持。
- 第六轮攻击场景 T-01～T-20。其中 T-13（Worker）、T-09 / T-10 / T-19（多副本与 canary）按第 7 节修订后的检测机制执行。
- XT-01～XT-08，含 XT-07-A～I。凡写“Child 在解锁前退出则启动器不得解锁”的期望，按本轮 §1、§2 修正为：READY 前不得解锁；READY 后为 `COMMITTED_UNCONSUMED`。
- DT-01～DT-26，含 DT-06-01～10 与 DT-06-A～J。DT-26“子进程在各握手阶段退出”必须增加 READY 已验证但尚未解锁的显式阶段，期望为 `COMMITTED_UNCONSUMED`，而不是笼统的“线性化点之前一律 ABORTED”。
- 控制屏障 B0–B10（含 B8a/B8b/B8c）。新增屏障位置：`B8c-pre` = 启动器已完成最后一次 Child 存活观察，但尚未调用 `pthread_mutex_unlock`。

### 9.2 第七轮 SC-R6-* 的保留与修订

SC-R6-01～12、14～21 保持第七轮表中的目标，并按下述对齐本轮语义。SC-R6-13 **修订**。新增 SC-R7-* 补齐本轮缺口。

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| SC-R6-01 | 公开 API 试图建立生产身份 | 不经启动器，`import "@cogniweave/sdk"` 后调用 `bootstrapProductionTrustedRuntime()`；另测 `createTrustedRuntime({environment:"service"})`、`createCogniWeaveRuntime` | 拒绝；`public_api_not_production_authority` 或等价 | 无 Store/SQL/migration/journal recovery；`isProductionProcess()===false` |
| SC-R6-02 | 仅环境变量的生产启动 | 求值前设置 `COGNIWEAVE_RUNTIME_MODE=production` 等，然后公开 bootstrap | 拒绝建立身份。边界可激活但 `productionTrustEstablished===false` | 不得 `createPgSqlClient` 成功连接到生产库；不得官方 Store |
| SC-R6-03 | 直接 CLI / bin 调用 | `bin/cogniweave.mjs serve`、`runCogniWeaveCli(["serve"])`、`tsx src/cli.ts serve` 在仅有环境声明时 | 拒绝；不得走当前第 893 行路径 | 无 listen 成功的生产服务器，无 Store 创建 |
| SC-R6-04 | 伪造 Authority | 错误签名 / 错误公钥可验的伪造帧 | 验证失败，`ABORTED` | 无身份，无副作用 |
| SC-R6-05 | 重放 Authority | 上一启动实例的合法 AUTHORITY 交给新实例或同一实例二次消费；另测对 `COMMITTED_UNCONSUMED` 对象的重放 | 拒绝；消费标记或 `S` 不匹配 | 无第二次装配 |
| SC-R6-06 | 错误 Launcher 凭据 | `SCM_CREDENTIALS` 或 `starttime` / `boot_id` 与 `S` 不符 | 拒绝 | 无身份 |
| SC-R6-07 | 错误 Child 凭据 | HELLO/ACK/READY 发送者不是降权后的预期 Child 实例 | 启动器拒绝，不发 COMMIT 或不解锁 | 无身份 |
| SC-R6-08 | Launcher **线程**在持有互斥量期间退出，进程仍在 | B8b：只结束 `T_owner`；Child 已 READY | `EOWNERDEAD`（或超时）→ `ABORTED`。不得因进程级 pidfd 仍 Running 而激活 | 无身份。断言 pidfd 观察与互斥量结果被分别记录 |
| SC-R6-09 | Launcher **进程**在持有互斥量期间退出 | B8b 上 `SIGKILL` 整个启动器 | `EOWNERDEAD` 或超时 → `ABORTED` | 无身份，无副作用 |
| SC-R6-10 | `EOWNERDEAD` | 与 SC-R6-08/09、DT-06-G、XT-07-F 对齐；禁止 `pthread_mutex_consistent` 后成功 | `commit_owner_dead` | 无激活 |
| SC-R6-11 | `ENOTRECOVERABLE` | 注入 inconsistent 解锁后的加锁 | `commit_not_recoverable` | 无激活 |
| SC-R6-12 | Child 在 READY 之前退出 | 监督者 `waitid` 确认 Child 退出后，再观察启动器是否把 `commit_word` 写成 `RELEASED` 或是否 `unlock` | 启动器 `ABORTED`，**不得解锁** | 无残留可复用半提交；无身份 |
| SC-R6-13（修订） | Child 在 READY 已验证之后、Launcher 解锁之前退出 | 屏障位于 READY 已发送且已被启动器验证；监督者确认 Child 已退出；不要求、不允许测试把“解锁时 Child 仍活”当作通过条件 | 启动器**可以完成已授权解锁**；实例分类为 `COMMITTED_UNCONSUMED`；`isProductionProcess()===false`；公开 API 不能附着 | 无 Store/SQL/migration/journal/listen；Authority 仍绑定原 `S`，重放与第二 Child 消费必须失败 |
| SC-R6-14 | Launcher 在解锁之后、Child 加锁之前退出 | 屏障 B8c；Child 保持存活 | 事实 A 已立；Child 干净加锁后可写入身份，进入 `PRODUCTION_ACTIVE` | 允许在观察之后创建官方 Store；不得因启动器随后死亡而销毁已激活路径 |
| SC-R6-15 | Child 加锁与解锁顺序 | 先核对 `commit_word` 再 unlock，再写身份，再创建 Store | 只有完整顺序才允许 `isProductionProcess()===true` | Store 创建探测必须晚于观察成功 |
| SC-R6-16 | 同一进程加载 SDK Root 与 CLI | 同一安装的 `import("@cogniweave/sdk")` 与 `import(dist/cli.js)` 或官方入口 | 共享同一份身份与槽位。官方路径激活后两者一致；公开 bootstrap 变为附着成功 | 不得出现第二套 Store |
| SC-R6-17 | 同一进程加载两份 SDK 副本 | 不同 realpath / 嵌套 `node_modules` | 第二份同 isolate canary / 模块 URL / 原生登记失败关闭；不得借用第一份封印状态 | 第二份无生产身份 |
| SC-R6-18（加强） | 多个 Worker 与子进程 | 见 SC-R7-WORKER-* / SC-R7-SUBPROC-* | 显式拒绝；CJS 同样拒绝 | 不得有 Worker 或孙进程生产身份 |
| SC-R6-19 | 无效共享内存状态 | 错误魔数、版本、截断、覆写 futex、错误 inode、未解锁时元数据被写成 `RELEASED` | 失败关闭 | 无激活 |
| SC-R6-20 | FD 传递与描述符关闭 | 错误顺序（现为三个 FD）、`MSG_CTRUNC`、多余 FD、提前 close/unmap、转交第三进程 | 失败关闭；转交不得产生第二个 Assembly | 无泄漏的可激活 FD 约定 |
| SC-R6-21 | 包 tarball 消费者对抗 | `npm pack` 安装到空白消费者：SC-R6-01～03 等 | 与上表相同的拒绝/共享断言 | 消费者包内无私钥、无测试控制 FD、无 `src/` 泄漏 |

### 9.3 本轮新增用例

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| SC-R7-13W | 最后一次存活观察之后、解锁之前强迫 Child 退出 | 控制平面在启动器完成对 Child `pidfd` 的最后一次协议性存活观察（或测试屏障 `B8c-pre` 声明该观察已返回）之后、`pthread_mutex_unlock` 被调用之前，确定性地结束 Child（监督者 `waitid` 确认）。然后释放启动器继续解锁 | 启动器可以解锁；分类为 `COMMITTED_UNCONSUMED`；死 Child 不能消费；新 Child 携带旧 memfd / 旧 `authority_id` / 旧 `S` 必须失败；公开 API 拒绝附着 | 无身份，无 Store/SQL/migration/journal/listen。不得把“解锁时 Child 仍活”写成断言 |
| SC-R7-CLOCK-01 | 截止期过期 | 在等待提交权期间把 `CLOCK_BOOTTIME` 观察推进到 `T_expire` 之后（测试时钟注入仅存在于测试构建），或让真实等待跨过短窗口夹具的过期点 | `commit_timeout` 或时间有效性失败；`ABORTED`；无事实 A | 无激活，无副作用 |
| SC-R7-CLOCK-02 | 挂起 / 恢复语义 | 注入或模拟：互斥量正按 `CLOCK_MONOTONIC` 切片等待，期间 `CLOCK_BOOTTIME` 跨越 `T_expire`，随后切片返回 | 切片返回后重核失败关闭，不得激活。断言检测延迟不超过一个 `MAX_MUTEX_WAIT_SLICE_NS` 的规范上界（实现可用测试钩子记录重核时间） | 无激活 |
| SC-R7-CLOCK-03 | 不支持或禁止的互斥量时钟 | 测试构建强迫等待路径传入 `CLOCK_BOOTTIME` 或 `CLOCK_REALTIME`；另测对不受支持的 clockid 返回 `EINVAL` | 失败关闭，原因为实现错误 / `unsupported_platform` / `mutex_clock_unsupported`。断言**没有**改用 `CLOCK_REALTIME` 的成功等待 | 无激活 |
| SC-R7-MEMFD-01 | 省略 `ftruncate`、截断或错误尺寸 | 夹具交付长度为 0、不足 4096、或声明 `region_size` 与 `st_size` 不一致的 memfd | `shared_memory_abi_invalid` 或等价，`ABORTED` | 无激活；不得 SIGBUS 被当成成功 |
| SC-R7-MEMFD-02 | 错误对齐 / 错误 `sizeof(pthread_mutex_t)` / 错误 ABI 版本 | 改 magic、version、`mutex_offset`、kind | 失败关闭 | 无激活 |
| SC-R7-META-01 | 元数据可写映射阻碍封印 | 在解锁前对元数据 memfd 建立额外可写 `MAP_SHARED`（仅测试构建） | 启动器 `F_SEAL_WRITE` 得 `EBUSY`，不得解锁，`ABORTED` | 无激活 |
| SC-R7-META-02 | Child 不是元数据合法写者 | 在干净加锁前改写 `commit_word` 或摘要 | 消费失败或启动器拒绝解锁；不得激活 | 无激活 |
| SC-R7-WORKER-01 | Worker Thread 试图独立建立生产身份 | 主进程未激活或已激活两种子例；Worker 内调用公开 bootstrap / 官方消费入口 / 直接加载 official-start | `worker_or_subprocess_production_forbidden`；`isProductionProcess()===false`（在该 Worker 观察下不得为已建立的可服务身份） | Worker 内无 Store/SQL/listen |
| SC-R7-WORKER-02 | Worker 试图继承主进程 Authority | 主进程已 `PRODUCTION_ACTIVE`；Worker 读取共享模块、原生登记或继承 FD 试图附着为独立消费 | 拒绝继承与二次消费；主进程状态不被 Worker 写端改变 | 无第二套 Store |
| SC-R7-SUBPROC-01 | 子进程 / 孙进程试图建立或继承 | `child_process.fork` / `spawn` 在有无误继承 FD 两种情况下调用官方入口或公开 bootstrap | 显式拒绝；`S` / 凭据不匹配 | 无孙进程生产身份 |
| SC-R7-CJS-01 | CJS 加载试图建立生产身份 | `createRequire` 或伪造 CJS 包装加载 SDK / official-start | 显式拒绝，不得走 ESM 快照 | 无身份 |
| SC-R7-OB-01 | OpenBot 服务缺失时的准备/激活顺序 | 保持当前硬失败工厂；走官方路径至准备阶段 | 在发送 `ASSEMBLY_READY` 前 `ABORTED` / `required_service_missing`；启动器不得解锁 | 不得出现 Postgres 连接、官方 Store、migration、journal recovery、listen |
| SC-R7-OB-02 | 准备通过但激活后构造失败 | 仅测试构建提供“准备时声称可构造、激活后构造失败”的桩（release 不可见） | 可以有事实 A 与身份写入，或按实现选择在构造失败时保持拒绝服务；无论哪一种，都不得 listen、不得对外暴露、不得降级为注入 | 允许出现被立即拆除的局部对象，但不得留下对外生产服务；不得把失败写成普通非生产成功 |

### 9.4 构建与发布门禁（保持并延伸第七轮 §8.3）

- index/cli bundle 含有 `from "./process-trust.js"`（或构建约定的稳定相对说明符），且扫描证明快照实现未内联。
- 原生登记模块被官方入口实际加载；门禁可检查依赖，而不是只检查文件存在。
- `PUBLISHED_DIST_FILES`、`package.json` `files` 与实际 tarball 一致。
- typings 与运行时导出遵守第七轮 §6.2 禁名单（本轮不放宽），同时仍导出 attach-or-refuse 的 `bootstrapProductionTrustedRuntime`。
- 缺少原生模块、非 Linux、robust mutex 探测失败、互斥量时钟探测失败时，官方路径失败关闭。
- release 构建拒绝测试屏障环境变量 / 控制 FD / 时钟注入 / 可写元数据夹具。

---

## 10. 更新后的源码变更矩阵

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。它以第七轮 §3 为底本，只增加本轮订正所要求的差额。未列出的第七轮行仍然有效，包括对 `src/auth/process-trust.ts`、`production-bootstrap.ts`、`trusted-runtime.ts`、`src/index.ts`、`src/cli.ts`、`bin/cogniweave.mjs`、`package.json`、`scripts/build-sdk.mjs`、Engine / adapter / postgres / migration 守卫、以及 typings 禁名单的要求。

### 10.1 相对第七轮矩阵的必要增补

| 位置 | 第七轮要求（保持） | 本轮增补 | 对应问题 |
|---|---|---|---|
| `src/auth/process-trust.ts` 快照与非公开写入端 | 删除环境建立能力；仅官方路径在观察成功后写入身份 | 必须能表达 `COMMITTED_UNCONSUMED`（若本进程仍存活仅作查询则保持未建立；启动器审计另记）。`isProductionProcess()` 在该态为 false；边界拒绝保持。同 isolate `Symbol.for` 只作重复检测；进程级状态询问原生登记 | P0-01，P0-03，P1-04，ADR-BA-20/24 |
| `src/auth/production-bootstrap.ts` `bootstrapProductionTrustedRuntime()` | attach-or-refuse；删除对 `applyOfficialProductionTrustEstablishment()` 的调用 | `COMMITTED_UNCONSUMED` 不得被当作可附着的生产 Runtime | P0-01，ADR-BA-20 |
| 同文件：`createOfficialProductionStores()` / `resolveProductionEngineConfig()` / `createPgSqlClient` 调用点 | 仅官方路径、线性化后 | 收紧为**激活边界之后**（消费成功并写入身份之后）。准备阶段不得连接 | P1-05 |
| 同文件：`createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()` | 保持集成阻塞点 | 官方路径在 `ASSEMBLY_READY` 前做无副作用可构造性检查；真正构造只在激活边界之后。不得改内存默认 | P1-05 |
| `src/official-start.ts`（新） | 官方 Child 启动顺序 | 激活前不得加载应用模块；完成第 8.3 节顺序；时钟切片与双 memfd 观察经 N-API | P1-03，P1-05 |
| `native/cw-launcher`（新） | 方案 B 启动器 | 第 5 节初始化顺序（含 `ftruncate`）；双 memfd；READY 后按 §1 完成已授权解锁；不把 pidfd 存活当作解锁的原子条件；元数据 `F_SEAL_WRITE` 失败则不得解锁 | P0-01，P1-02，P1-03 |
| `native/cw-commit-authority`（新） | Child 侧 N-API | `CLOCK_MONOTONIC` 切片 + 每次重核 `CLOCK_BOOTTIME`；拒绝静默墙钟回退；只读映射元数据；进程寿命登记；检测非官方 isolate / Worker / 无法建立共享状态 | P1-01，P1-04 |
| 协议编解码模块（新，不公开导出） | CDE / COSE / 消息状态机 | 三个 FD 的固定顺序；键 32；`COMMITTED_UNCONSUMED` 审计事件 | ADR-BA-23 |
| `src/errors.ts` | 第七轮已列失败原因 | 增加至少：`committed_unconsumed`（供查询/附着拒绝与审计，不是成功路径）、`mutex_clock_unsupported`、`shared_memory_abi_invalid`、`metadata_seal_failed` | 可审计失败 |
| `src/adapters/postgres-client.ts` 等副作用门禁 | 边界激活且未线性化时拒绝 | 官方路径同样禁止在激活边界前连接。公开路径保持拒绝 | P1-05 |
| 测试与构建门禁 | 第七轮 §3.1 最后一行、§8.3 | 加入第 9 节 SC-R6-13 修订与 SC-R7-*；release 不含时钟注入与控制 FD | 测试矩阵 |

第七轮 §3.3 的禁止项全部保持：不得为了“先跑起来”把缺失 Principal / Binding 从 503 改为回退；不得把 deny-by-default 或 memory delegation 接进真实生产装配；不得开始 CW-09-03 或合并 PR #2；不得把威胁模型文件改写成“已实现”。

### 10.2 公开 API / 导出允许清单（保持第七轮 §6）

第七轮 §6.1–§6.3 的允许符号、禁止符号与打包消费者可见面全部保持。本轮不新增任何公开生产信任建立能力，尤其不得公开：

- `applyOfficialProductionTrustEstablishment` 及其替换写入端；
- `issueProductionRuntimePermit`、`createSealedProductionRuntime`、装配解包助手；
- 测试专用安装助手；
- Authority 消费原语、提交权 lock/unlock 包装、进程原生登记写端、测试屏障控制 FD 使能器。

公开函数名称或 TypeScript `private` 仍然不是安全边界。`COMMITTED_UNCONSUMED` 对公开 `bootstrapProductionTrustedRuntime()` 必须是拒绝，而不是附着成功。

### 10.3 部署前提与回滚（对应第七轮 §9、§10）

第七轮 §9 的平台、Supervisor 清单、权限分离、能力集、安装完整性、网络 listen 与可观察性要求保持，并作如下一致性修正：

- 平台必须提供 `CLOCK_BOOTTIME`（时效）以及 glibc 上可用的 `pthread_mutex_clocklock(..., CLOCK_MONOTONIC, ...)`，而不是“用 BOOTTIME 做 clocklock”。
- OpenBot 官方服务仍是部署前提；缺失时官方路径在准备阶段失败关闭，不得先连生产库。
- 运维不得把启动器“已经解锁”单独显示为“生产服务已可用”。必须以 Child 是否真正进入 `PRODUCTION_ACTIVE` 并完成官方装配为准。`COMMITTED_UNCONSUMED` 必须作为明确的失败/回收类事件出现在审计中。

**线性化前失败**（含 READY 前 Child 退出、封印失败、时钟或 ABI 失败）：`ABORTED` 或进程级 `failed_closed`；不写入身份；销毁未开放对象；关闭并解除映射；无 Store/SQL/migration/journal/listen；不把进程改写成普通非生产。允许监督者以全新实例重试。

**仅线性化、未消费：** `COMMITTED_UNCONSUMED`。不写入身份；无必须推迟的副作用；不得重用对象；监督者用全新实例重启。不得把该态当作可回滚为“继续解锁给下一个 Child”。

**消费成功之后：** 事实 A 与身份不因启动器随后退出而撤销。此后崩溃按普通生产进程处理。官方装配失败不得对外暴露，也不得静默降级。

本文件不授权生产切流。没有已合并的运行时变更需要在本轮回滚。工作区相对 `04f2ff1` 只应增加本文件（以及既有未跟踪的 r1-r1 残留）。回退到仍含环境建立身份逻辑的版本应视为不安全。

---

## 11. 仍未解决的风险

下列限制必须保持诚实。不得把它们写成已经由本文件、第七轮文件或当前 HEAD 闭合。

1. **作为被 import 的库，Node SDK 不能鉴定公开函数的调用者，也不能保证自己在普通应用代码之前运行。** 官方启动路径把该限制变成可辩护边界，而不是假装消失。
2. **SDK 不能完整防御信任根失陷**：启动器被替换、验证公钥或签名私钥被可写替换、Deployment Credential 泄漏给同时拥有启动权的一方、同一 UID 把机密交给应用。公开 API 在这些情况下仍不得自行首次装配。
3. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。** 激活前官方 Child 代码可信的假设（第 6.4 节）在这一条件下不成立。
4. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有 `CAP_SYS_ADMIN` / `CAP_SETUID` / `CAP_SETGID` 使自己成为启动器 UID 的攻击者，超出普通应用模型。**
5. **真实 OpenBot Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**，并且在当前源码中是硬编码 `required_service_missing`。本轮不把它们换成可运行默认值。
6. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。
7. **本协议绑定 Linux 同一 PID 命名空间与所列原语、指定 glibc 2.30+ 与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。
8. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。**
9. **事实 B 不可证明。** 不存在 Child 侧“单次系统调用同时绑定父进程仍在运行并写入本地 `PRODUCTION_ACTIVE`”。
10. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。** 本轮用 `COMMITTED_UNCONSUMED` 分类消化 READY 之后的 Child 退出窗口，并不声称该窗口已消失。
11. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在“先连接 Postgres 再因 Provider 缺失失败”的缺口，获批实现必须先关掉它。
12. **官方启动器与健壮互斥量的用户态发出方式是获批后的实现任务。** 若无法提供已注册 robust list 的原生辅助，必须拒绝生产建立，不得降级为 poll+CAS 或方案 A。
13. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭，不能声称比内核更强。
14. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。** 必须靠互斥量。
15. **跨 isolate 的进程级拒绝依赖原生登记真正落地**；`Symbol.for` 不能代替它。检查缺失时设计不能自动成立。
16. **`F_SEAL_WRITE` 不能保护互斥量控制字**；元数据完整性依赖双 memfd、解锁前封印、已验证 COMMIT 与激活前执行路径约束。恶意同进程代码在 preload 未被剥离时仍可破坏该阶段。
17. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。** 这是检测延迟，不是时效延长；但协议不能提供比该切片更优的“挂起中立即唤醒”。
18. **本文件与第七轮文件均未经独立审查，也未获得实现授权。** 当前 HEAD 仍接受环境驱动的公开建立路径。

任何把上述限制写成“生产信任已经完全闭合于库内部”或“Bootstrap Authority 已在 `04f2ff1` 或 `42a387a` 安全实现”的说明，都应在审查中被拒绝。

---

## 12. 独立验收标准

下列标准只在独立审查批准本文件、并且另行给予实现授权之后，才用于判定一次实现是否与本订正一致。它们不是本轮已经满足的条件，也不是 CI 绿即验收。

I-01. 公开 API、仅环境变量、普通 CLI / bin 均不能建立生产身份；失败不静默降级为可注入的非生产。`applyOfficialProductionTrustEstablishment()` 不再是生产建立路径。
I-02. 生产身份只在方案 B 线性化之后，由仍存活的原 Child 完成消费观察，经 Canonical Process Trust Module 非公开接口写入。
I-03. `COMMITTED_UNCONSUMED` 已实现并被测试：READY 前退出不得解锁（SC-R6-12）；READY 后退出可以解锁但不得写入身份、不得产生必须推迟的副作用、不得重放、不得第二装配（SC-R6-13 修订、SC-R7-13W）。没有任何测试断言“解锁时 Child 仍活”。
I-04. 存在原生启动器与 Child 侧 N-API；JS 中不存在对 robust mutex 语义的模拟。`T_owner` 与进程级 `pidfd` 的分界在代码与测试中可见（SC-R6-08、SC-R6-09）。
I-05. `pthread_mutex_unlock` 成功是唯一线性化实现点；Child 的 lock + `commit_word` 观察不被写成第二线性化点或事实 B 的证明。`EOWNERDEAD` 路径禁止 `consistent` 后激活。
I-06. Child 对启动器 `pidfd` 的 Production Authority 观察只使用 `poll` / `ppoll`。
I-07. 互斥量等待使用 `CLOCK_MONOTONIC` 有界切片，每次唤醒或超时后重核 `CLOCK_BOOTTIME` 截止期；不支持的时钟与意外 `EINVAL` 失败关闭；无静默 `CLOCK_REALTIME` 回退（SC-R7-CLOCK-01～03）。ADR-BA-16 的时效时钟仍是 `CLOCK_BOOTTIME`。
I-08. memfd 初始化包含 `ftruncate()`，布局与封印集符合第 5 节；截断或错误 ABI 失败关闭（SC-R7-MEMFD-*）。
I-09. 互斥量与元数据分属两个 memfd；`F_SEAL_SHRINK` 不被当作元数据完整性；Child 合法加锁不被封印阻止；`F_SEAL_WRITE` 失败则不得解锁（SC-R7-META-*）。AUTHORITY 固定传递三个 FD。
I-10. 发布布局包含未被内联的 `dist/process-trust.js`；同一进程双入口共享状态；`Symbol.for` 只用于同 isolate 检测；跨 Worker / 子进程 / CJS 由原生登记与显式检查失败关闭（SC-R6-16～18，SC-R7-WORKER-*、SUBPROC-01、CJS-01）。
I-11. OpenBot 准备与激活顺序符合第 8 节；硬失败工厂在服务交付前保持；激活边界前无生产 SQL 连接、持久 Store、migration、journal recovery、listen（SC-R7-OB-01）。生产缺失 Principal / Binding 仍为 503。
I-12. 公开导出遵守第七轮允许/禁止清单；`COMMITTED_UNCONSUMED` 不能经公开 API 附着。
I-13. 第 9 节要求的确定性对抗测试（含保留的 DT-06-A～J、XT-07-A～I、修订后的 SC-R6-01～21 与新增 SC-R7-*）在实现授权后的测试构建中存在且可重复；每项断言授权结果与副作用。release 构建不识别控制 FD。测试绿不是单独充分条件，还必须有独立审查阅读测试是否真的覆盖了屏障，而不是 sleep，以及是否错误要求了原语不能保证的性质。

---

## 13. 本轮 ADR

下列 ADR 是对 ADR-BA-01～19 的增补或有限度机制修订。不删除既有 ADR 正文。不重开方案 B 选择、`SOCK_SEQPACKET`、CDE/COSE、`ACK_SENT`、信任根或 ADR-BA-18 的观察接口。

### ADR-BA-20 采纳 `COMMITTED_UNCONSUMED`：READY 之后的 Child 退出与启动器解锁不以 pidfd 原子序列化

- 状态：第八轮新增，待独立审查确认。不是实现授权。
- 与既有 ADR 的关系：不改变 ADR-BA-17 的唯一线性化操作（仍活着的 `T_owner` 成功 `pthread_mutex_unlock`）。澄清 ADR-BA-10“进入 `PRODUCTION_ACTIVE`”应拆为：线性化（事实 A）与原 Child 的消费观察（本地 `PRODUCTION_ACTIVE` 与身份写入）。修订第六轮 §6.2 / §6.7.3.4 / §6.9 中“解锁前 Child 退出则启动器不得再解锁”的机制要求，但不降低“不得代为激活、不得第二装配”的安全目标。
- 决策：
  1. Child 在 READY 被验证之前退出：启动器不得解锁，`ABORTED`。
  2. Child 在 READY 被验证之后、解锁之前退出：启动器可以完成已经授权的解锁；结果为 `COMMITTED_UNCONSUMED`。
  3. 该 Authority 仍绑定原 `S`，不可重放、不可转让、不可被第二 Assembly 消费；已退出 Child 不能获得生产身份或开放 Runtime。
  4. 新启动必须使用全新通道、memfd、nonce、`authority_id` 与 `S`。
  5. 不得声称 `pidfd poll` 能保证 Child 活过解锁；测试不得要求证明该点。
- 理由：`poll` 与 `pthread_mutex_unlock` 不是同一个原子操作；继续要求该保证会迫使实现写出无法兑现的测试与注释。
- 后果：状态机、测试 SC-R6-13 / SC-R7-13W、审计与运维观察必须区分“已解锁”与“已有生产服务”。

### ADR-BA-21 互斥量等待使用 `CLOCK_MONOTONIC` 有界切片，时效仍使用 `CLOCK_BOOTTIME`

- 状态：第八轮新增，待独立审查确认。不是实现授权。
- 与既有 ADR 的关系：ADR-BA-16 完全保持。本 ADR 只约束提交权互斥量的阻塞等待时钟，纠正第七轮将 `pthread_mutex_clocklock` 直接绑到 `CLOCK_BOOTTIME` 的不兼容。与第六轮 §6.13.2 第 6 项允许 `CLOCK_MONOTONIC` 作为等待时钟的表述一致，并把它写成可实现规则。
- 决策：互斥量等待必须使用选定 libc 实际支持的 `CLOCK_MONOTONIC`；切片上限 100 毫秒；每次唤醒或超时后重核绝对 `CLOCK_BOOTTIME` 截止期与 `boot_id`；恢复后至多一个切片的检测延迟；不支持的 clockid 与意外 `EINVAL` 失败关闭；禁止静默改用 `CLOCK_REALTIME` 或 `pthread_mutex_timedlock` 的墙钟语义。
- 理由：`pthread_mutex_clocklock(3)` / glibc NPTL / `futex(2)` 不把 `CLOCK_BOOTTIME` 作为互斥量等待时钟；`CLOCK_REALTIME` 可跳跃；`CLOCK_BOOTTIME` 仍是唯一合法的握手时效时钟。
- 后果：平台探测、官方 N-API 等待循环与 SC-R7-CLOCK-* 必须按第 4 节落地。

### ADR-BA-22 完整 memfd 初始化顺序与 ABI version 1（必须包含 `ftruncate`）

- 状态：第八轮新增，待独立审查确认。不是实现授权。
- 与既有 ADR 的关系：补充 ADR-BA-17 的对象创建步骤，不改变方案 B。
- 决策：第 5.3 节的顺序是强制的，包括 `memfd_create(MFD_ALLOW_SEALING)`、`ftruncate` 到完整 ABI 大小、核对大小与对齐、`mmap(MAP_SHARED)`、写头、初始化 robust 进程共享互斥量、初始化或最终化元数据、施加并验证封印、然后转移描述符。ABI version 1 的偏移、大小与魔数按第 5.2 节锁定。畸形或截断的共享内存失败关闭。
- 理由：第七轮省略 `ftruncate()`，且未闭合布局，无法安全实现。
- 后果：启动器与 Child `.node` 必须按同一 ABI 常量构建，并在运行期核对 `sizeof(pthread_mutex_t)`。

### ADR-BA-23 互斥量与提交元数据分属两个 memfd；修订 ADR-BA-19 的 FD 计数

- 状态：第八轮新增，待独立审查确认。不是实现授权。
- 与既有 ADR 的关系：修订 ADR-BA-19 第 1、2 项的“恰好两个 FD / 单一 Commit Authority memfd / 仅键 30”，但不重开“其它线上帧不得传 FD”、不重开 SEQPACKET 或 CDE/COSE。ADR-BA-08 仍约束激活前执行路径。
- 决策：
  1. AUTHORITY 的 `SCM_RIGHTS` 恰好按序传递：启动器 `pidfd`、互斥量 memfd、元数据 memfd。
  2. 键 30 仍为互斥量 inode；新增键 32 为元数据 inode。
  3. 不得声称 `F_SEAL_SHRINK` 单独提供元数据完整性。元数据在解锁前施加 `F_SEAL_WRITE`；失败则不得解锁。互斥量 memfd 不得施加 `F_SEAL_WRITE`，以免阻止合法加锁。
  4. 激活前官方 Child 代码可信是显式假设，并以 ADR-BA-08 与“激活前不加载应用模块”为前提。
- 理由：同一文件无法同时成功 `F_SEAL_WRITE` 并保留可写的 robust mutex 控制字（`fcntl(2)`）。
- 后果：实现、测试 SC-R6-20 与 SC-R7-META-* 必须按三个 FD 与双映射执行。

### ADR-BA-24 进程级 Authority 登记必须是原生 / OS 支持的进程寿命状态；`Symbol.for` 仅用于同 isolate 检测

- 状态：第八轮新增，待独立审查确认。不是实现授权。
- 与既有 ADR 的关系：澄清 ADR-BA-04 与第六轮 §10.2 中“进程级 canary”的措辞；不削弱 ADR-BA-06 的 ESM-only 生产建立范围。
- 决策：`Symbol.for` 只检测同一 isolate 内的重复实例。跨 Worker / 跨 isolate 的重复或继承尝试，必须由官方 N-API 模块中的进程寿命静态登记检测并失败关闭。Worker、子进程、CJS 不得独立消费或继承 Production Authority。无法建立共享状态时失败关闭。
- 理由：Worker Threads 不共享 JS 全局符号表或 ESM 模块私有状态。
- 后果：SC-R7-WORKER-*、SUBPROC-01、CJS-01 必须存在；实现不得只靠 `Symbol.for` 声称“一个进程一份状态”。

### ADR-BA-25 统一 OpenBot 无副作用准备与激活后构造；收紧副作用门禁

- 状态：第八轮新增，待独立审查确认。不是实现授权。
- 与既有 ADR 的关系：落实 ADR-BA-05；消除第七轮 §7.1 / §7.2 的时机冲突；相对第六轮 §6.10 收紧“PREPARED 阶段可建立空闲生产 SQL 连接”的允许项。
- 决策：无副作用准备可在线性化前进行，并应在 `ASSEMBLY_READY` 前发现缺失的官方服务。生产 SQL 连接、持久 Store 构造、migration、journal recovery、Runtime 开放、listen，以及官方 Provider / Delegation Store 的真正构造，不得发生在激活边界之前。缺失服务保持硬失败阻塞，不得以内存默认或调用方注入替代。生产缺失 Principal / Binding 仍为 503。
- 理由：当前源码已能在身份/服务失败前连接 Postgres；未消费或失败的路径必须没有这些副作用。
- 后果：SC-R7-OB-01/02 与官方启动顺序必须按第 8 节落地。

---

## 14. 一致性审查摘记

本文件已对照第七轮 §2–§12 通读并按下表对齐。若实现或后续修订只改其中一处而不改对应测试或状态机，应在审查中被拒绝。

| 第七轮章节 | 本文件中的对应与结论 |
|---|---|
| §2 目标架构 | §0.4 保持角色与环境/公开 API 约束；生产身份写入改到消费之后；Child 退出采用 §1 |
| §3 源码变更矩阵 | §10 保留映射并增补状态、时钟、双 memfd、原生登记、激活边界 |
| §4 原生边界 | §3–§6 取代与时钟、memfd、完整性、Child 退出有关的冲突句；其余 EOWNERDEAD / 线程对进程 / 不可实现边界保持 |
| §5 状态机 | §2、§3 完整取代冲突行；新增 `COMMITTED_UNCONSUMED` |
| §6 公开 API | §10.2 保持，并明确未消费态不可附着 |
| §7 OpenBot | §8 消除 §7.1/§7.2 冲突 |
| §8 测试矩阵 | §9；SC-R6-13 修订；新增 SC-R7-*；禁止要求原语不能保证的性质 |
| §9 部署 | §10.3 |
| §10 回滚 | §10.3；增加 `COMMITTED_UNCONSUMED` 的回收语义 |
| §11 未解决风险 | §11，增加本轮诚实限制 |
| §12 验收标准 | §12，按订正后的语义重写编号，避免与第七轮“解锁即 PRODUCTION_ACTIVE”不一致 |

---

## 15. 本文不声称的事项

- 不声称本文件、第七轮文件或当前 HEAD 已经获得设计批准或实现授权。
- 不声称方案 B、Canonical Process Trust Module 外部化、双 memfd 或原生登记已经实现。
- 不声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。
- 不声称 `F_SEAL_SHRINK` 提供元数据完整性。
- 不声称 `Symbol.for` 是跨 Worker 的进程级登记。
- 不声称 `pthread_mutex_clocklock` 可以使用 `CLOCK_BOOTTIME`。
- 不声称 JavaScript 原子、Promise、本地 mutex 或 `pidfd poll` 等价于方案 B。
- 不声称 OpenBot 官方服务已经存在，或可以用本地默认值打通生产装配。
- 不声称事实 B 可证明，或 robust list 损坏时内核仍会发出 `FUTEX_OWNER_DIED`。

---

## 16. 结论

EIGHTH-ROUND PROTOCOL CONSISTENCY CORRECTION SUBMITTED — PENDING INDEPENDENT REVIEW

本轮在不重开方案 B 与既有锁定门禁的前提下，选定了可实现的 Child 退出语义（`COMMITTED_UNCONSUMED`），纠正了互斥量等待时钟，补全了 memfd 初始化与 ABI，给出了元数据完整性与跨 isolate 进程状态的可执行定义，并统一了 OpenBot 准备/激活顺序。这些是设计订正，不是批准，不是实现授权，也不是验收。下一步实现仍须在独立审查本文件之后，另行给出明确授权。

