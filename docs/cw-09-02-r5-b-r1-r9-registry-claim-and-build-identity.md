# CW-09-02-R5-B-R1-R9 Bootstrap Authority 登记认领与配套构建身份订正（第十轮）

状态：TENTH-ROUND REGISTRY CLAIM AND BUILD IDENTITY CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第九轮原生互斥量映射与进程信任状态订正的后续协议一致性订正，覆盖 Process Trust Registry 的唯一认领原语、官方模块身份、配套构建身份、Prepare / Activate 的模块文件 TOCTOU，以及 PTR 可变字段的写入权限。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第九轮、第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第九轮文档仍是先前设计草稿，本文件对其进行订正，但并不因此获得批准地位。独立审查明确批准本文件，并且另行给出明确的实现授权之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建提交或推送、不得合并 PR #2、不得开始 CW-09-03。完成本文档不等于实现或 CI 验收。

撰写时间：2026-11-29 12:25 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。

工作区 HEAD：`4824fc00f7a0c86c7eb47236c33280c8d2622480`（`cw-09-02-trusted-actor-binding`；其父提交为 `96f568b8caa32ed304dcb990406175ac7043ab73`）。运行时/实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `4824fc0` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`、`04f2ff1`、`96f568b`、`4824fc0`）均为文档-only 文件，**不得被当作已经实现 Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化、进程级原生登记、原子认领、配套 Build ID，或本轮所述的 TOCTOU 订正**。PR #2 仍为 OPEN、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本轮不创建提交、不推送、不合并、不改 main。

前序文档（本轮不修改、不覆盖；除下文明确订正的条款外，不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r8-native-mutex-mapping-and-state-correction.md`（第九轮原生互斥量映射与进程信任状态订正；提交 `4824fc00f7a0c86c7eb47236c33280c8d2622480`；SHA-256 `4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`，813 行，96925 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r7-protocol-consistency-correction.md`（第八轮协议一致性订正；提交 `96f568b8caa32ed304dcb990406175ac7043ab73`；SHA-256 `a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`，839 行，97317 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r6-source-code-gap-closure.md`（第七轮源码缺口闭合设计；提交 `04f2ff159281d51979d2dc95ecf477b3a5a37e41`；SHA-256 `0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`，756 行，94242 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`（第六轮威胁模型；提交 `eb82ed8139d570cdc2e48dfa23faf05d7397b1e3`；SHA-256 `40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`，3015 行，370466 字节）。本轮撰写前已重新散列，哈希未变。
- 更早的 r1-r4 文件保持原位。未跟踪的本地残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 本轮不上传、不删改，也不当作有效设计的一部分。

本文件可以独立阅读，不要求审查者同时打开第九轮全文。已锁定且本轮**不重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）——唯一线性化点仍是启动器在已经发送合法 COMMIT、并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的所有者线程 `T_owner`，对进程共享健壮提交权互斥量执行成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）；不得退回 poll+CAS 或 ADR-BA-17 已拒绝的线性化方案 A；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意 preload 由启动器在 exec 边界剥离（ADR-BA-08）；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`；授权交集仍为 User ∩ Agent ∩ Tenant ∩ Resource Policy；默认拒绝，不得降级为调用方注入；`CLOCK_BOOTTIME` 仍是 Authority 时效时钟，互斥量等待仍使用 `CLOCK_MONOTONIC` 有界切片（ADR-BA-16、ADR-BA-21）；`AUTHORITY_INSTANCE_BOUND` 是一次性绑定 / 防重放标记，与事实 A 之后的提交观察不是同一件事（ADR-BA-28）；`COMMITTED_UNCONSUMED` 是终态，定义为事实 A 已成立、但原 Child 没有成功完成生产身份建立，不限于观察前退出，不可重放、不可转让（ADR-BA-20、ADR-BA-28）；互斥量 memfd 继续使用第九轮封印方案 A，不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`，最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`（ADR-BA-27）；元数据 memfd 继续独立使用 `F_SEAL_WRITE` 与 `F_SEAL_SEAL`；进程级唯一登记必须是启动器创建的未链接匿名 memfd，经固定继承 FD 4 交付，不得退回某一个 `.node` 的 C 静态存储，不得把固定 `/dev/shm` 路径或可被同 UID 抢注的名称当作信任根（ADR-BA-26）；`F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不提供内容完整性；不得把可变 PTR memfd 描述为不可篡改或具有内容完整性；环境变量不得建立生产身份；不得扩大 Linux、架构或 glibc 支持范围；musl 及其它 libc 不得被声称支持。不得声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。

本轮订正的核心是：把第九轮 §2.3 中“健壮互斥量或等价 CAS”这一开放二选一表述替换为唯一、可实现的认领原语；补齐官方主线程、官方主 isolate 与官方 addon 的识别，以及 `dist/official-start.js` 的原生加载顺序；把固定 `0x43574D31` 明确降为协议版本标识，并引入由同一官方构建流程生成的配套 Build ID；用“已经加载的模块对象 + 不可变配置快照”闭合 Prepare / Activate 的模块文件 TOCTOU，而不是只用 realpath 加两次内容哈希；并逐字段锁定 PTR 的写入权限，划清认领区与方案 B 提交权互斥量区的 ABI 边界。

ADR-BA-01 至 ADR-BA-30 保持编号与正文地位。本轮新增 ADR-BA-31 至 ADR-BA-34，只记录本轮必须作出的一致性订正及其与既有 ADR 的关系，不废止既有编号。凡须修订旧 ADR 的条款，均在第 10 节列出原条款、冲突、修订原因与影响，不得静默覆盖。凡与本轮明确订正条款冲突的第九轮、第八轮、第七轮或第六轮机制性措辞，以本文件第 1–4 节与 ADR-BA-31～34 为准；未订正部分仍以第六轮锁定语义、第七轮源码映射、第八轮已采纳的可实现订正，以及第九轮封印方案 A、状态机与 Prepare / Activate 副作用门禁为准。


---

## 0. 基线、范围与对第九轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `4824fc0` 所包含的运行时 tip `42a387a` 源码。`4824fc0` 只新增第九轮文档，没有改变运行时。主要被核对象与第九轮 §0.1 / 第八轮 §0.1 / 第七轮 §1 一致，抽查行号在本轮撰写时仍然成立：

- `src/auth/process-trust.ts`：`captureEnvironmentClaim()` 第 154 行；`frozenEnvironmentClaim` / `snapshot` 约第 237–239 行；`applyOfficialProductionTrustEstablishment()` 第 356 行。
- `src/auth/production-bootstrap.ts`：`createRealProductionPrincipalProvider()` 第 330 行；`bootstrapProductionTrustedRuntime()` 第 431 行，并于第 436 行调用 `applyOfficialProductionTrustEstablishment()`。
- `src/index.ts`：公开导出 `bootstrapProductionTrustedRuntime` 第 481 行。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把生产信任标记置为已建立，并且该路径仍以进程启动时冻结的环境声明为输入。**环境变量不得建立生产身份。** 这是既有源码级 P0 缺口，不是本轮已经闭合的性质，也不是第九轮或更早文档已经在树中修好的实现。必须在后续获得单独实现授权的阶段修复，并接受独立审查。当前树中亦不存在官方启动器、Child 侧 N-API、互斥量 memfd、PTR memfd、原子认领或配套 Build ID 实现。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增或修改 C / C++ / N-API 原生实现，不修改第九轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建 git 提交、分支、推送或合并，不开始 CW-09-03，不声称实现或 CI 验收。

### 0.3 对第九轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回或修订的第九轮主张。未列入的第九轮可实现订正——包括封印方案 A 与 Child 可写映射生命周期，未链接 PTR memfd 经固定 FD 4 交付，`AUTHORITY_INSTANCE_BOUND` 与提交观察的拆分，`COMMITTED_UNCONSUMED` 作为“事实 A 已立但原 Child 未成功完成生产身份建立”的终态，方案 B 唯一线性化点，Prepare 无副作用 / Activate 仅在生产身份写入之后执行的门禁方向，以及“仅 `sizeof` 与 alignment 不足以推断 mutex ABI 兼容”——均予保留，并按本表作必要的精确化。

| 第九轮位置 | 第九轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §2.3 第 4 步、§2.4 并发加载行、§7.3 REG-04、ADR-BA-26 | 登记区使用“进程共享、健壮的登记互斥量（位于该 memfd 内，独立于提交权互斥量）或等价的、经审查的原子比较交换” | **撤回开放的二选一表述。** 选定唯一认领原语：位于 PTR 认领区、与方案 B 提交权互斥量 ABI 分离的 32 位原子认领字，使用 C11 / GCC 显式内存序的 `compare_exchange`。不采用登记用 `pthread_mutex_t`，也不允许“互斥量或 CAS”并列 | §1，ADR-BA-31 |
| §2.3 第 5 步、§2.4 | 以“当前代码路径是官方 `dist/official-start.js` 主 isolate；N-API 能证明当前不是 Worker 附属 isolate”作为认领条件，并以 `gettid()` / 线程标识作辅助，但未把官方 addon 身份写成可检查的定义，也未锁定官方入口的原生加载顺序 | **补齐官方身份与加载顺序。** `gettid() == getpid()` 只可作为 Worker 排除条件，不得单独作为官方模块身份认证。官方主线程、官方主 isolate 与官方 addon 必须同时满足第 1.6 节。`official-start` 必须在加载任何应用模块或非官方 addon 之前完成官方登记 | §1.6–§1.8，ADR-BA-31 |
| §2.3 末段 | C 静态变量只可用作单个 `.node` 实例内的缓存（例如“本映像已经映射了 FD 4”），但未区分“本 addon 已由本地缓存认领”与“另一个 addon 已经占用 PTR” | **强制区分这两种情形。** 第二份 addon 不得把同一个 PID、线程或 isolate cookie 当成自己已经认领的证据。本地缓存只有在 PTR 中的模块身份与本映像一致时，才可视为幂等重入 | §1.9，ADR-BA-31 |
| §5.2 `mutex_abi_tag`、ADR-BA-30、SC-R8-ABI-01 | 把固定常量 `0x43574D31`（`CWM1`）写成“官方配套构建常量”，并规定启动器与 Child N-API 必须由同一审查过的配套构建写入该常量 | **修订。** 该 4 字节常量只能标识协议 / ABI 版本，不能证明两份二进制来自同一次配套构建。引入由同一官方构建流程生成并分别嵌入启动器与 Child N-API 的 32 字节配套 Build ID。为容纳该字段，将尚未落地的 ABI version 1 互斥量头中 `mutex_offset` 从 64 调整为 128。启动器与 Child 的 Build ID 不完全匹配时，必须在任何提交观察之前、并在官方认领成功之前失败关闭 | §2，ADR-BA-32 |
| §4.1、§4.3、ADR-BA-29 | Prepare 句柄绑定已解析官方模块的 realpath 与内容摘要，Activate 重新核对这些摘要未变 | **不足，予以修订。** 不得只用 realpath 加两次内容哈希检查宣称 TOCTOU 已闭合。选定机制：`official-start` 在应用模块之前一次性加载官方原生模块；Prepare 与 Activate 操作已经加载的模块对象和一份冻结配置快照，不得把可变磁盘路径作为第二真源重新打开。配置摘要必须绑定该不可变快照，不得在两阶段之间重新读取可变环境变量 | §3，ADR-BA-33 |
| §2.2–§2.5、§5.2 对登记 memfd 的概述 | 要求登记 memfd 包含绑定字段、登记状态与 isolate cookie，但未逐字段给出写入权限，也未把认领区与提交权互斥量区的 ABI 边界写成禁止共享未经定义的锁或状态 | **补齐字段表与失败状态。** 启动器写入、Child 写入、只读与单次状态转换字段必须按第 4 节执行。认领区不得与方案 B 提交权互斥量共享锁或状态字 | §4，ADR-BA-34 |

第九轮对第八轮的订正，除上表直接修订者外全部保留。第八轮对第七轮的订正、第七轮 §1 的当前源码发现、§3 对现有文件的映射、§6 公开 API 允许/禁止清单，以及“不得用内存默认或调用方注入填补 OpenBot 硬失败”的边界，除上表与第 3、6 节必需的增补外全部保留。

### 0.4 目标架构一致性（对应第九轮 §0.4，仅记录本轮差额）

第九轮对第八轮目标架构的四处一致性修正全部保持：互斥量 memfd 不得施加 `F_SEAL_FUTURE_WRITE` 或 `F_SEAL_WRITE`；进程级唯一登记不得建立在某一个 `.node` 的 C 静态存储上；协议状态使用 `AUTHORITY_INSTANCE_BOUND`；`COMMITTED_UNCONSUMED` 覆盖事实 A 之后、生产身份建立成功之前的全部失败与中断；OpenBot 官方依赖必须通过绑定的 Prepare 句柄进入 Activate。本轮只作四处追加修正：

1. PTR 认领必须使用唯一的原子认领字，不得再写“健壮互斥量或等价 CAS”。
2. 官方模块身份不得仅由 `gettid() == getpid()` 或“看起来在主 isolate”构成；官方登记必须在应用模块与非官方 addon 获得任何 Authority 写入能力之前完成。
3. 配套兼容性以配对 Build ID 为准，固定协议 tag 与相等的 `sizeof` / alignment 都不是充分证明。
4. Prepare / Activate 以已经加载的模块对象和冻结配置快照为真源，而不是路径上的两次哈希。

---

## 1. P1-01 锁定 Process Trust Registry 的唯一认领协议

### 1.1 第九轮开放表述的问题

第九轮正确地否定了把某一个 `.node` 的 C 静态存储写成进程级唯一登记，并选定由受信任启动器创建未链接 PTR memfd、经固定继承 FD 4 交付。这一机制选择保持，本轮不退回 C 静态存储，也不引入固定 `/dev/shm` 路径或可被同 UID 抢注的 POSIX 名。

第九轮 §2.3 第 4 步却留下了开放表述：登记区使用“进程共享、健壮的登记互斥量……或等价的、经审查的原子比较交换”。该二选一不得进入实现。它会把认领的初始化者、ABI、内存序、唯一胜者判定和 owner-death 处理全部推迟到实现阶段，并使认领区是否与方案 B 提交权互斥量共享某种未经定义的锁变得无法审查。

本轮**选定唯一认领原语**，并给出可在选定 Linux / glibc 路径上实现的完整定义。

### 1.2 选定的唯一认领原语：32 位原子认领字

**选定：** PTR 认领区使用一个位于固定偏移、4 字节对齐的 `_Atomic uint32_t`（或 GCC / Clang `__atomic` 等价物）作为**唯一**认领原语。并发认领通过 `atomic_compare_exchange_strong` 判定唯一胜者。内存序在第 1.4 节给出。

**明确不采用：** 在 PTR memfd 内再放一个 `pthread_mutex_t`（即使标注为“与提交权互斥量独立”）作为认领锁。理由如下，这些理由同时构成可实现性论证：

1. **避免把认领路径耦合到 `pthread_mutex_t` 布局。** 若由启动器在 `exec` 之前对 PTR 内的互斥量做 `pthread_mutex_init`，则 Child 在完成配套 Build ID 核对之前，就必须用自己的 libc 去操作启动器初始化的 `pthread_mutex_t`。这恰好是第九轮 §5.1 与本轮第 2 节要避免的跨二进制 mutex ABI 依赖。认领发生在 AUTHORITY 交付与提交观察之前，不能把“先通过互斥量 ABI 核对”当作认领的前提。
2. **Child 侧初始化无法安全并发。** 若改由第一个 addon 调用 `pthread_mutex_init`，两个副本并发 `dlopen` 时，对同一块未初始化内存并发 `pthread_mutex_init` 本身不是已定义的认领原语，仍需要一个更底层的原子字来保护初始化。那样将重新引入两种原语。
3. **owner-death 在认领路径上应当失败关闭，而不是恢复后改由另一份 addon 继续成为官方写端。** 健壮互斥量的 `EOWNERDEAD` 语义允许等待者接手并宣告一致性，这与“第二份 addon 不得成为官方登记持有者”冲突。原子认领字可以把“认领中途死亡”直接定义为畸形 / 超时失败关闭，不允许窃取。
4. **与方案 B 提交权互斥量的 ABI 边界清晰。** 提交权互斥量只存在于互斥量 memfd（经 AUTHORITY 的 `SCM_RIGHTS` 交付）。PTR memfd 内不得出现 `pthread_mutex_t`，不得复用提交权锁字，不得把认领状态编码进提交权互斥量。两边不得共享未经定义的锁或状态。

该原语在本设计选定的 `linux/amd64` 与 `linux/arm64` 上可实现：二者均为小端，对自然对齐的 32 位字提供单指令或 LL/SC 的原子比较交换（x86-64 的 `CMPXCHG`，AArch64 的 `LDAXR` / `STLXR` 或 `CAS`）。C11 `atomic_compare_exchange_strong`（ISO/IEC 9899:2011 §7.17.7.4）以及 GCC `__atomic_compare_exchange_n` 在这两个架构上对该宽度有明确映射。本文件不把其它架构或 musl 上的等价性写成已经证明。

认领字的合法取值仅限下列常量，其它任何值一律视为畸形状态并失败关闭：

| 值 | 名称 | 含义 |
|---|---|---|
| `0` | `CLAIM_UNCLAIMED` | 启动器在允许 `exec` 之前写入的初值；尚无 addon 认领 |
| `1` | `CLAIM_IN_PROGRESS` | 唯一胜者已 CAS 成功，正在写入认领方身份字段 |
| `2` | `CLAIM_OFFICIAL` | 官方主 isolate 已成功完成本进程唯一官方认领 |
| `3` | `CLAIM_FAILED_CLOSED` | 认领路径已被失败关闭；此后任何认领尝试都必须拒绝 |

### 1.3 共享内存 ABI、对齐与初始化顺序

PTR memfd 仍为启动器创建的未链接匿名 memfd，大小恰好 4096，固定继承为 Child 的 FD 4，施加与第九轮相同的封印：`F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`，不得施加 `F_SEAL_WRITE`、`F_SEAL_FUTURE_WRITE` 或 `F_SEAL_EXEC`。`memfd_create` 的名字仍只是调试标签，不是信任根，也不是查找键。该对象不得链接到 `/dev/shm` 或任何文件系统路径。AUTHORITY 的 `SCM_RIGHTS` 仍恰好三个 FD；键 33 仍写入该 memfd 的 `st_dev` + `st_ino`。

本轮锁定下列布局（ABI version 1，此前第九轮只给出建议魔数与字段清单，未锁定偏移；这是对尚未落地布局的明确冻结，不是把已实现 ABI 升版）。所有多字节整数均为小端。认领字必须 4 字节对齐。

**0–255：启动器写入的绑定头（Child 在 `exec` 之后只读）：**

| 字段 | 偏移 | 大小 | 写入者 | 说明 |
|---|---|---|---|---|
| `magic` | 0 | 4 | 启动器 | `0x43575247`（`CWRG`） |
| `abi_version` | 4 | 4 | 启动器 | `1` |
| `region_kind` | 8 | 4 | 启动器 | `3` = PTR（`1` = 互斥量 memfd，`2` = 元数据 memfd） |
| `reserved0` | 12 | 4 | 启动器 | 必须为 0 |
| `region_size` | 16 | 8 | 启动器 | 4096 |
| `claim_word_offset` | 24 | 4 | 启动器 | 必须为 256 |
| `arch_id` | 28 | 4 | 启动器 | 与互斥量头相同：`1` = `linux/amd64`，`2` = `linux/arm64` |
| `glibc_major` | 32 | 2 | 启动器 | 启动器运行时 glibc 主版本 |
| `glibc_minor` | 34 | 2 | 启动器 | 启动器运行时 glibc 次版本 |
| `reserved1` | 36 | 12 | 启动器 | 必须为 0 |
| `paired_build_id` | 48 | 32 | 启动器 | 启动器嵌入的配套 Build ID，见第 2 节 |
| `expected_pid` | 80 | 4 | 启动器（`fork` 后、`exec` 前） | Child 的 PID |
| `reserved2` | 84 | 4 | 启动器 | 必须为 0 |
| `expected_starttime` | 88 | 8 | 启动器（`fork` 后、`exec` 前） | `/proc/<child>/stat` 的 `starttime` |
| `boot_id` | 96 | 16 | 启动器 | `/proc/sys/kernel/random/boot_id` 的 16 字节 UUID 表示 |
| `bind_state` | 112 | 4 | 启动器 | `0` = `REG_BIND_EMPTY`（`fork` 前），`1` = `REG_BIND_RESERVED_FOR_PID`（允许 `exec` 之前必须为此值） |
| `reserved3` | 116 | 12 | 启动器 | 必须为 0 |
| `registry_nonce` | 128 | 32 | 启动器（`fork` 后、`exec` 前） | 高熵 nonce |
| 头保留 | 160 | 96 | 启动器 | 必须为 0 |

**256–383：认领区（仅唯一 CAS 胜者在 `CLAIM_IN_PROGRESS` 期间写入身份字段）：**

| 字段 | 偏移 | 大小 | 写入者 | 说明 |
|---|---|---|---|---|
| `claim_word` | 256 | 4 | 启动器初值为 `CLAIM_UNCLAIMED`；此后仅经原子 CAS / 释放存储转换 | `_Atomic uint32_t`，4 字节对齐 |
| `reserved_claim0` | 260 | 4 | 必须保持 0 | 填充到 8 字节对齐 |
| `claimer_pid` | 264 | 4 | 唯一胜者在 `CLAIM_IN_PROGRESS` 期间 | 必须等于 `expected_pid` 与 `getpid()` |
| `claimer_tid` | 268 | 4 | 唯一胜者在 `CLAIM_IN_PROGRESS` 期间 | `gettid()`，必须等于 `getpid()`（主线程排除条件之一） |
| `isolate_cookie` | 272 | 8 | 唯一胜者在 `CLAIM_IN_PROGRESS` 期间 | 官方主 isolate 的 N-API 实例数据地址或等价 cookie |
| `module_st_dev` | 280 | 8 | 唯一胜者在 `CLAIM_IN_PROGRESS` 期间 | **本已加载** `.node` 映像的 `st_dev`，不得用事后重新打开的路径替换 |
| `module_st_ino` | 288 | 8 | 唯一胜者在 `CLAIM_IN_PROGRESS` 期间 | **本已加载** `.node` 映像的 `st_ino` |
| `module_instance_token` | 296 | 8 | 唯一胜者在 `CLAIM_IN_PROGRESS` 期间 | 仅存在于本共享对象实例的令牌（例如本映像 C 静态变量的地址，或本实例生成并写入本映像静态区的随机值） |
| `claim_mono_ns` | 304 | 8 | 唯一胜者在 `CLAIM_IN_PROGRESS` 期间 | 认领时 `CLOCK_MONOTONIC` 时间戳，仅用于审计，不是时效时钟 |
| 认领保留 | 312 | 72 | 必须保持 0 | |

**384–511：官方登记生命周期区（仅 `CLAIM_OFFICIAL` 的官方持有者作单次状态转换）：**

| 字段 | 偏移 | 大小 | 写入者 | 说明 |
|---|---|---|---|---|
| `lifecycle_word` | 384 | 4 | 官方持有者，单次转换 | `0` = `REG_LIFE_NONE`（启动器初值）；`1` = `REG_LIFE_RESERVED_OFFICIAL`（与 `CLAIM_OFFICIAL` 同时发布）；`2` = `REG_LIFE_PRODUCTION_ACTIVE`；`3` = `REG_LIFE_COMMITTED_UNCONSUMED`；`4` = `REG_LIFE_FAILED_CLOSED` |
| 生命周期保留 | 388 | 124 | 必须保持 0 | |

**512–4095：** 必须保持全零。任何非零视为状态损坏，失败关闭。

**强制初始化顺序：**

1. **启动器，在 `fork` 之前。** `memfd_create("cw-process-trust-registry", MFD_CLOEXEC | MFD_ALLOW_SEALING)`；`ftruncate(fd, 4096)`，不得省略；`fstat` 核对 `st_size == 4096` 并记录 `st_dev` / `st_ino`（供键 33 与 `S`）；`mmap(..., PROT_READ | PROT_WRITE, MAP_SHARED, ...)`；清零后写入魔数、ABI、`region_kind`、`region_size`、`claim_word_offset`、`arch_id`、glibc 版本、配套 Build ID；`claim_word` 置为 `CLAIM_UNCLAIMED`；`bind_state` 置为 `REG_BIND_EMPTY`；`lifecycle_word` 置为 `REG_LIFE_NONE`。然后 `msync(MS_SYNC)`。依据 `msync(2)`，`MS_SYNC` 要求把已修改的共享页同步写回底层对象；这是启动器向随后 `exec` 之后重新 `mmap` 的 Child 发布头字段的显式屏障，不得以 sleep 代替。
2. **启动器，在 `fork` 之后、允许 Child `exec` 之前。** 读取 Child PID、`/proc/<child>/stat` 的 `starttime` 与 `boot_id`，写入 `expected_pid` / `expected_starttime` / `boot_id` / `registry_nonce`。随后以释放语义把 `bind_state` 存为 `REG_BIND_RESERVED_FOR_PID`，再 `msync(MS_SYNC)`。然后 `fcntl(F_ADD_SEALS, F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL)`，`F_GET_SEALS` 必须恰好等于该集合。把该 FD 放到 Child 的固定编号 `4`，并仅清除 Child 端该 FD 的 `FD_CLOEXEC`。必须用显式控制平面屏障（例如管道关闭）允许 `exec`，不得以 sleep 等待。此时 `claim_word` 仍必须为 `CLAIM_UNCLAIMED`。
3. **Child 侧任何原生模块在本进程内加载时，必须首先**（在获得任何 Authority 写入能力之前）以 FD 4 为源：`fstat` 确认是 memfd、长度为 4096；`F_GET_SEALS` 恰好符合上表；建立 `MAP_SHARED` + `PROT_READ | PROT_WRITE` 映射（封印方案与互斥量 memfd 相同，此后新建可写映射是允许的）；按获取语义读取头字段。缺失、类型错误、魔数错误、`abi_version` 错误、`region_kind` 不是 3、`bind_state` 不是 `REG_BIND_RESERVED_FOR_PID`、封印集错误、保留区非零、`claim_word_offset` 不是 256、pid / starttime / boot_id 与 `/proc/self` 不一致、配套 Build ID 与本映像嵌入值不完全匹配：该模块不得进入认领 CAS，更不得进入任何 Authority 写入路径。官方启动路径必须失败关闭。
4. 通过第 3 步与第 1.6 节官方身份检查之后，才允许对 `claim_word` 执行第 1.4 节的 CAS。未通过官方身份检查的模块**不得**执行 CAS，也不得把失败写成“本模块已认领”。
5. 只有官方身份检查通过、并且 CAS 从 `CLAIM_UNCLAIMED` 成功进入 `CLAIM_IN_PROGRESS` 的那一个模块实例，才可以写入认领区身份字段，再以释放语义把 `claim_word` 转为 `CLAIM_OFFICIAL`，同时把 `lifecycle_word` 转为 `REG_LIFE_RESERVED_OFFICIAL`。
6. 官方路径在发送 HELLO 之前必须已经达到 `CLAIM_OFFICIAL` / `REG_LIFE_RESERVED_OFFICIAL`。否则不得发送 HELLO。

C 静态变量只可用作**单个 `.node` 实例内的本地缓存**，源永远是 FD 4 上的那一份 memfd。缓存的合法用法见第 1.9 节。

### 1.4 原子状态转换与内存序

本小节的内存序名称采用 C11 `<stdatomic.h>`（ISO/IEC 9899:2011 §7.17.3）。实现可使用等价的 GCC `__atomic_*` 内建，但必须保持下列序，不得改用无序的普通加载 / 存储作为认领字的更新。

启动器在步骤 1–2 对绑定头的发布：先完成全部只读字段的普通写入（这些位置在 `exec` 之后不再被启动器修改），再对 `bind_state` 做 `memory_order_release` 存储，再 `msync(MS_SYNC)`，再施加 shrink/grow/seal，再允许 `exec`。Child 重新 `mmap` 之后，必须先对 `bind_state` 做 `memory_order_acquire` 加载；仅当值为 `REG_BIND_RESERVED_FOR_PID` 时，才可信任此前由启动器写入的绑定字段。`fork` 与随后对同一 memfd 的 `MAP_SHARED` 映射提供对象内容的可见性；`msync` 与 acquire/release 是本协议要求的显式配对，不得省略。

认领 CAS（唯一胜者判定）：

```c
uint32_t expected = CLAIM_UNCLAIMED; /* 0 */
bool won = atomic_compare_exchange_strong_explicit(
    &claim_word,
    &expected,
    CLAIM_IN_PROGRESS,          /* 1 */
    memory_order_acq_rel,
    memory_order_acquire);
```

- 成功：本线程是本进程唯一胜者。`acq_rel` 使此前对本模块身份与 PTR 头的读取先于随后对认领区字段的写入，并使这些写入对随后观察到 `CLAIM_OFFICIAL` 的读者可见。
- 失败：本线程不是胜者。`expected` 为失败时读到的当前值（acquire）。随后必须按第 1.5 节与第 1.9 节分类，不得重试把他人的 `CLAIM_IN_PROGRESS` 或 `CLAIM_OFFICIAL` 覆盖为自己的认领。

胜者在 `CLAIM_IN_PROGRESS` 期间用普通存储写入 `claimer_pid` / `claimer_tid` / `isolate_cookie` / `module_st_dev` / `module_st_ino` / `module_instance_token` / `claim_mono_ns`，这些字段在进入 `CLAIM_IN_PROGRESS` 之前必须为 0。写完后执行：

```c
uint32_t expected = CLAIM_IN_PROGRESS;
bool published = atomic_compare_exchange_strong_explicit(
    &claim_word,
    &expected,
    CLAIM_OFFICIAL,             /* 2 */
    memory_order_release,
    memory_order_acquire);
```

若该第二次 CAS 失败（`claim_word` 已不是 `CLAIM_IN_PROGRESS`），视为状态损坏，官方路径失败关闭，不得把部分写入当成已认领。成功时，胜者再以释放语义把 `lifecycle_word` 从 `REG_LIFE_NONE` 转为 `REG_LIFE_RESERVED_OFFICIAL`（若该字不是 `REG_LIFE_NONE`，同样视为损坏）。

官方路径在 Build ID 或官方身份检查失败、并且 `claim_word` 仍为 `CLAIM_UNCLAIMED` 时，允许**一次** CAS：`CLAIM_UNCLAIMED → CLAIM_FAILED_CLOSED`（`acq_rel`），以阻止后续模块在官方启动已经失败之后再尝试成为写端。非官方模块不得执行这一“投毒”CAS。

读者（包括本地缓存核对与公开 API 查询）必须对 `claim_word` 使用 `memory_order_acquire` 加载；仅当值为 `CLAIM_OFFICIAL` 时，才可信任认领区身份字段。观察到 `CLAIM_IN_PROGRESS` 不得视为认领成功。

`lifecycle_word` 的后续单次转换（`REG_LIFE_RESERVED_OFFICIAL → REG_LIFE_PRODUCTION_ACTIVE` 或 `REG_LIFE_COMMITTED_UNCONSUMED`，或在官方认领后的致命错误中转为 `REG_LIFE_FAILED_CLOSED`）必须由官方持有者使用 CAS 或释放存储完成，读者使用获取加载。禁止回退转换，禁止从 `REG_LIFE_NONE` 直接进入 `REG_LIFE_PRODUCTION_ACTIVE`。

### 1.5 并发唯一胜者、owner-death、中断、畸形状态与超时

**并发认领的唯一胜者：** 在同一时刻，至多一个线程的第一次 CAS（`CLAIM_UNCLAIMED → CLAIM_IN_PROGRESS`）能够成功。该线程是唯一胜者。所有失败者必须立即进入第 1.9 节的分类，不得自旋重试 CAS 以图覆盖。测试必须用显式屏障同时释放两个加载端，而不是 sleep 或随机调度。

**owner-death：** 若胜者在 `CLAIM_IN_PROGRESS` 期间线程或进程死亡，或在第二次 CAS 之前被取消映射，其它模块**不得**把 `claim_word` 从 `CLAIM_IN_PROGRESS` 改为自己的认领，也不得把它“恢复”为 `CLAIM_UNCLAIMED`。等待者至多用 `CLOCK_MONOTONIC` 有界切片观察该字是否变为 `CLAIM_OFFICIAL` 或 `CLAIM_FAILED_CLOSED`；超时后本地失败关闭。即使可以通过 `/proc/self/task` 证明原 `claimer_tid` 已不存在，这仍然只是失败关闭的额外证据，**不是**窃取认领的许可。官方启动路径必须因此失败，不得出现第二官方写端。

**初始化中断：** 若启动器在写完魔数之前、在 `bind_state` 转为 `REG_BIND_RESERVED_FOR_PID` 之前、或在 `msync` / 封印完成之前失败，Child 不得尝试修复头字段。观察到不完整或不可信的头，一律失败关闭，且不得 CAS。

**部分写入：** 读者只在对应状态字以获取语义呈现已发布值时，才信任该阶段的字段。`CLAIM_IN_PROGRESS` 下的身份字段对非胜者不可作为成功依据。`lifecycle_word` 与 `claim_word` 不一致（例如 `CLAIM_UNCLAIMED` 却已是 `REG_LIFE_PRODUCTION_ACTIVE`，或 `CLAIM_OFFICIAL` 却仍是 `REG_LIFE_NONE` 且发布窗口已过）视为损坏。

**畸形状态：** 包括但不限于：非法 `claim_word` 或 `lifecycle_word` 取值、保留区非零、`claim_word_offset` 不是 256、认领区在 `CLAIM_UNCLAIMED` 时身份字段非零、`CLAIM_OFFICIAL` 时身份字段全零、`module_instance_token` 为 0。一律失败关闭，不得尝试纠正后继续。

**超时：** 对 `CLAIM_IN_PROGRESS` 的观察使用 `CLOCK_MONOTONIC` 有界切片，总等待上限必须是编译期常量（建议不超过数秒，具体值在获批实现时锁定，但必须有限且不得来自可变环境变量）。超时不得延长 Authority 的 `CLOCK_BOOTTIME` 时效。等待者超时后只做本地失败关闭，**不得**擅自把认领字改为 `CLAIM_FAILED_CLOSED`（以免与仍存活、即将发布 `CLAIM_OFFICIAL` 的胜者竞态）。若超时发生在官方 `official-start` 自己的认领上，官方路径失败关闭。

### 1.6 官方主线程、官方主 isolate 与官方 addon 的识别

三者必须**同时**成立，缺一不可。通过其中任何一项都不得单独视为官方模块认证。

**官方主线程（必要但不充分）：**

- `gettid() == getpid()` 成立。依据 `gettid(2)` / `getpid(2)`，在 Linux 上线程组首线程的 TID 等于 TGID / PID。Worker 线程的 TID 不等于主进程 PID，因此该比较可用作 **Worker 排除条件**。
- **不得**单独作为官方模块身份认证。普通应用代码也可以在主线程上加载一份 `.node`；`fork` 之后的新进程主线程同样满足 `gettid() == getpid()`，但会被 `expected_pid` / `starttime` 拒绝。
- 执行认领的必须是该主线程本身，不得把工作排到线程池后再 CAS。

**官方主 isolate（必要但不充分）：**

- 必须是 `exec node dist/official-start.js` 之后 Node 创建的进程主 isolate，而不是 `worker_threads` 创建的附属 isolate。
- 识别依据是 N-API 在该 isolate 首次初始化官方 addon 时保存的实例数据指针或等价 cookie，由官方 addon 写入 PTR 的 `isolate_cookie`，并在后续写端检查中核对。
- `worker_threads.isMainThread === true` 以及任何纯 JS 标志只许作为辅助，**不得**作为唯一或决定性检查；用户代码可以桩掉 JS 属性。

**官方 addon（必要但不充分）：**

- 必须是由同一官方构建流程产出、嵌入了与启动器完全相同的配套 Build ID 的那一份 Child N-API 映像。
- 必须是 `official-start` 按第 1.7 节 pinned 说明符**第一次**加载的官方原生模块，而不是稍后由应用或嵌套 `node_modules` 解析到的另一份副本。
- 认领时写入的 `module_st_dev` / `module_st_ino` 必须来自**已经加载的**该映像（对已映射对象或持有的加载 FD 做 `fstat`），不得来自事后对可变路径的重新打开。
- `module_instance_token` 必须绑定本共享对象实例。另一份复制 `.node` 即使在同一线程、同一 isolate 中加载，也有不同的 inode 与不同的实例令牌。

此外，当前进程的 `getpid()`、`/proc/self` 的 `starttime` 与 `boot_id` 必须与启动器写入的绑定头一致。这证明“本进程是启动器派生并绑定的那一个 Child”，仍然**不是**官方 addon 认证本身：一个被错误加载的副本也会看到同一份绑定头。

非官方父进程可以把任意 memfd 放到 FD 4 上，但无法签发与官方 `S`、键 33 一致的合法 AUTHORITY。公开 API 与官方握手仍须失败关闭。PTR 是本官方进程内的唯一性与互斥机制，不是跨进程的 Authority 来源。信任根仍然是 OS / 部署权限下的官方启动器（ADR-BA-02）。

### 1.7 官方 `dist/official-start.js` 的原生加载顺序

官方启动路径保持：启动器在完成降权与 FD 表清理之后，对官方入口执行 `exec`，直接程序为 `node dist/official-start.js`（或同等被清单钉死的绝对路径）。不得先启动应用入口再“转交”。

`official-start` 的**首次求值**必须遵守下列顺序。任一步被调换，即视为实现违反，测试必须失败。

1. 不得在官方原生模块加载完成之前：创建 Worker、注册用户 hook、动态 `import()` 应用入口、加载非官方 addon，或执行任何会让应用代码先于官方登记运行的动作。ADR-BA-08 已要求启动器在 exec 边界剥离恶意 preload；若剥离失败，属于信任根 / 部署契约失败，官方路径必须能发现 FD 4 异常或登记失败并关闭。
2. 立即从**构建期钉死**的说明符加载官方 Child N-API。该说明符必须相对于官方 `dist`（例如由 `import.meta.url` 解析出的、与 `official-start.js` 同目录的 pinned `.node` 绝对路径，或构建时写入的绝对路径）。路径只用于**第一次**定位文件；一旦加载成功，模块身份转为已加载对象的 inode / 持有 FD，见第 3 节。
3. 在该次 `dlopen` / N-API 注册期间，官方 addon 的 C 初始化必须在返回 JS 之前完成第 1.3 节步骤 3–5：映射 FD 4、核对绑定头与配套 Build ID、完成官方身份检查、执行 CAS 并发布 `CLAIM_OFFICIAL`。这一步发生在 `official-start` 继续求值、发送 HELLO、以及任何应用模块获得执行机会之前。
4. 仅当 `claim_word == CLAIM_OFFICIAL` 且 `lifecycle_word == REG_LIFE_RESERVED_OFFICIAL`，并且 PTR 中的模块身份与本官方 addon 一致时，`official-start` 才可以打开协议 FD 3 并发送 HELLO。
5. Canonical Process Trust 的官方 JS 模块可以在官方认领成功之后、发送 HELLO 前后加载，但仍不得加载应用模块。Prepare 只加载或引用官方 Provider / Durable Delegation Store 的官方 pinned 模块，见第 3 节。
6. 应用模块与非官方 addon 必须在官方认领完成之前不得被加载。更严格的要求是：它们在 `PRODUCTION_ACTIVE` 之前不得被 `official-start` 导入，以免 Prepare 或握手被应用代码插入。若因实现错误而在认领之后、身份写入之前被加载，它们仍不得获得任何 Authority 写入能力；第二份 addon 必须按第 1.8 节失败关闭。

所谓“Authority 写入能力”包括：把登记转为生产已建立、请求 Canonical 模块写入生产身份、发送会推进官方握手的成功帧（HELLO 及之后的官方发送）所必需的原生写端。第二份副本甚至不应能作为官方 HELLO 的合法发送方。

### 1.8 各加载形态的精确拒绝规则

| 形态 | 允许的生产行为 | 精确拒绝规则 | 失败模式 |
|---|---|---|---|
| 官方启动入口，官方主线程，官方主 isolate，官方 addon，由启动器 exec | 唯一首次认领、随后唯一提交观察与身份写入点 | 必须通过第 1.3–1.7 节全部检查并 CAS 成功 | FD 4 缺失或不是本启动器对象、pid 不匹配、Build ID 不匹配、登记已被其它模块占用：失败关闭 |
| 同一官方 addon 映像在同一官方主 isolate 内被再次进入（模块缓存命中或 init 重入） | 不允许第二次 CAS；若且仅若第 1.9 节“本 addon 已由本地缓存认领”成立，允许幂等继续作为已有官方持有者 | 不得把重入当成新的认领成功 | 身份字段不一致则失败关闭 |
| 同一 `.node` 映像被多个 Worker isolate 加载 | 不得独立建立，不得继承，不得二次消费，不得 CAS | `gettid() == getpid()` 失败，或 isolate cookie 不是官方主 isolate。即使 C 静态区与主 isolate 共享，也必须查阅 FD 4。JS `isMainThread` 不是唯一检查 | `worker_or_subprocess_production_forbidden` |
| Worker 先于官方主 isolate 尝试认领 | 不得 CAS，不得阻塞官方随后的合法认领（因为 Worker 未通过官方身份检查，根本不应执行 CAS） | 若测试夹具强行跳过身份检查，属于实现缺陷 | Worker 失败关闭；不得留下 `CLAIM_IN_PROGRESS` |
| Worker 晚于官方主 isolate 尝试认领 | 可见同一 FD 4，但不得成为写端 | 即使 PID 相同，模块身份或 isolate cookie 核对按第 1.9 节失败 | 同上；主进程已 `PRODUCTION_ACTIVE` 时，Worker 内公开 API 仍必须拒绝 |
| 同一进程、同一官方主 isolate 加载两份不同 realpath 的 `.node` 副本 | 禁止第二份建立或借用第一份状态 | 两份都看到同一 FD 4。第二份即使 PID、TID、isolate cookie 与第一份相同，也因 `module_st_dev` / `module_st_ino` / `module_instance_token` 不同而被判定为“另一 addon 已占用 PTR” | `duplicate_native_module` |
| 嵌套 `node_modules` 中的重复 SDK / addon、复制文件 | 同上 | 与不同 realpath 相同。硬链接若落到同一 inode 且动态链接器映射为同一共享对象实例，则属于“同一映像重入”，走第 1.9 节本地缓存路径，而不是第二份登记 | 复制文件：`duplicate_native_module`；同一映像重入：按第 1.9 节 |
| 两份 addon 同时竞争 PTR | 只能有一个 CAS 成功 | 显式屏障同时释放；失败者按第 1.9 节分类为“另一 addon 已占用”，不得进入 HELLO 成功路径 | 失败者失败关闭，且无第二写端 |
| SDK Root / CLI bundle 主 isolate，同一官方进程，生命周期已是 `REG_LIFE_PRODUCTION_ACTIVE` | 只能查询或附着已经由官方路径成功建立的状态 | 不得自行 CAS，不得自行提交观察 | `COMMITTED_UNCONSUMED`、未建立或 `REG_LIFE_FAILED_CLOSED` 时拒绝 |
| `child_process` / 孙进程 | 不得建立或继承生产身份 | 新进程有新的 pid；即便误继承 FD 4，`expected_pid` / `starttime` 也不匹配；`S` 与 `SCM_CREDENTIALS` 亦不匹配。官方 Child 在进入稳定运行后应对 FD 4 设置 `FD_CLOEXEC`，以减少随后 `exec` 的泄漏，但这不是对 `fork` 而无 `exec` 的完整防御，pid 核对才是 | 显式拒绝；不得出现孙进程生产身份 |
| CJS `require` / CJS 包装 | 明确不支持生产身份建立（ADR-BA-06） | 官方入口与登记认领在非 ESM 官方路径上显式拒绝 | 显式拒绝，不得 silently 走 ESM 快照 |
| 原生模块加载失败、FD 4 无法映射、头核对失败、CAS 前官方身份失败 | 无生产建立 | 官方路径一开始失败关闭。公开 API 在无法核对此登记时，不得把本地 JS 快照单独写成已建立 | `native_registry_unavailable` 或 `paired_build_id_mismatch` 或等价 |

Worker 与主 isolate 共享同一 OS 进程、同一 PID、同一 FD 表，因此**能够**看到同一份登记。这不是继承 Production Authority 的许可。

### 1.9 “本 addon 已由本地缓存认领”与“另一 addon 已经占用 PTR”

必须区分下列两种情形。测试必须分别断言，不得合并成一个“已经认领”通过条件。

**情形 A：当前 addon 已经由本地缓存认领。** 仅当下列条件同时成立时，才允许把一次重入当作“我已经是官方持有者”，并且**不得**再次执行 `CLAIM_UNCLAIMED → CLAIM_IN_PROGRESS` 的 CAS：

1. 本共享对象实例的 C 静态本地缓存标明“本实例已成功认领”，并保存了当时写入 PTR 的 `module_instance_token`；
2. 对 `claim_word` 的获取加载为 `CLAIM_OFFICIAL`；
3. PTR 中的 `module_st_dev` / `module_st_ino` / `module_instance_token` / `isolate_cookie` / `claimer_tid` 与**本实例**在首次认领时记录的值完全一致。

这只覆盖同一已加载共享对象实例的重入（例如同一 isolate 再次调用官方入口，或动态链接器把同一 inode 的硬链接视为同一映射）。它不是第二份登记。

**情形 B：另一个 addon 已经占用 PTR。** 若 `claim_word` 为 `CLAIM_IN_PROGRESS`、`CLAIM_OFFICIAL` 或 `CLAIM_FAILED_CLOSED`，并且第 A 项的模块身份核对**不**成立，则当前模块必须失败关闭。尤其是：

- 不得因为 `claimer_pid == getpid()` 就认为“这是我自己的认领”；
- 不得因为 `claimer_tid == gettid()` 就认为“这是我自己的认领”；
- 不得因为 `isolate_cookie` 等于当前 isolate cookie 就认为“这是我自己的认领”。

同一官方主 isolate、同一主线程加载的第二份 `.node` 副本，会与第一份共享 PID、TID 与 isolate cookie，这正是必须用 `module_st_dev` / `module_st_ino` / `module_instance_token` 区分的理由。第二份 addon 把这些进程级或 isolate 级标识当成自己已经认领的证据，属于协议违规，测试必须失败。

本地缓存与 PTR 不一致（例如缓存声称已认领，但 PTR 不是 `CLAIM_OFFICIAL`，或 token 不匹配）视为损坏，失败关闭，不得尝试重新 CAS 覆盖。

第九轮 §7.2 把可选的进程私有 canary memfd 排除在登记机制之外的决定保持：若实现仍创建仅用于审计的私有 memfd，它不得替代 FD 4，不得被继承，不得用于激活，也不得当作认领原语。

---

## 2. P1-02 将固定 ABI tag 改为配套构建身份

### 2.1 固定 `0x43574D31` 的不足

第九轮 §5.2 在互斥量 ABI 头偏移 44 放入 4 字节 `mutex_abi_tag`，并锁定为 `0x43574D31`（`CWM1`），声称“启动器与 Child N-API 必须由同一审查过的配套构建写入该常量”。该常数作为**协议 / ABI 版本标签**是有意义的：它标明“这是本文件所述 version 1 互斥量协议”。它**不能**证明两份二进制来自同一次配套构建。

任何独立构建，只要实现者写入同一个公开常量，就可以得到相同的 tag。即使架构、glibc 版本字符串、`sizeof(pthread_mutex_t)` 与 alignment 全部相同，两份二进制仍可能来自不同的编译选项、不同的头文件快照、不同的发行版补丁或不同的原生布局修订。相等的大小、对齐、协议魔数或固定 tag，都不得被写成内部 mutex ABI 已经兼容的证明。第九轮 §8 第 20 项已经承认精确相等的 glibc 版本字符串与 `mutex_abi_tag` 仍不是形式化布局证明；本轮把“固定 tag 不能充当配套构建身份”从风险列表提升为必须修订的设计缺陷。

### 2.2 配套 Build ID 的生成与嵌入

**选定：** 由同一官方构建流程生成一份**构建清单摘要**，取其 SHA-256（32 字节）作为 `paired_build_id`，并分别**嵌入**官方启动器与 Child N-API。两份二进制必须携带完全相同的 32 字节值。该值不是手工填写的公开协议常量，而是一次配套构建的输出。

推荐实现（获批实现阶段方可落地，本轮不添加构建脚本）：构建流程先写下一份规范编码的构建清单（见第 2.3 节），计算 SHA-256，生成双方共同包含的 `cw_paired_build_id.inc`（或等价目标文件），再编译启动器与 `.node`。重新构建，只要清单输入有任何不同，就必须得到不同的 Build ID。不得把 `0x43574D31` 留作“配套证明”，也不得从可变环境变量读取 Build ID。

`mutex_abi_tag = 0x43574D31` **保留**为协议版本标签，仅用于声明“这是 version 1 互斥量协议”。它不再承担配套证明。Child 仍应核对它等于编译期协议常量，但这只是协议版本检查的一步，不是配对证明。

为在尚未落地的 ABI version 1 头中容纳 32 字节 Build ID，本轮修订第九轮 §5.2 的互斥量头布局：`mutex_offset` 从 64 **调整为 128**。这与第九轮把“全零保留区”改为构建标识字段属于同一类修订——该 ABI 从未实现，必须按本表而不是按第九轮偏移编码。魔数、`abi_version = 1`、`region_kind`、`region_size = 4096` 保持不变。

互斥量 memfd，ABI version 1（本轮修订后的头字段）：

| 字段 | 偏移 | 大小 | 说明 |
|---|---|---|---|
| `magic` | 0 | 4 | `0x4357434D`（`CWCM`） |
| `abi_version` | 4 | 4 | `1` |
| `region_kind` | 8 | 4 | `1` = mutex |
| `reserved0` | 12 | 4 | 必须为 0 |
| `region_size` | 16 | 8 | 4096 |
| `mutex_offset` | 24 | 4 | **128**（本轮修订；不再是 64） |
| `mutex_size` | 28 | 4 | 必须等于启动器侧 `sizeof(pthread_mutex_t)` |
| `arch_id` | 32 | 4 | `1` = `linux/amd64`，`2` = `linux/arm64` |
| `glibc_major` | 36 | 2 | 启动器运行时 glibc 主版本 |
| `glibc_minor` | 38 | 2 | 启动器运行时 glibc 次版本 |
| `mutex_alignof` | 40 | 4 | 启动器侧 `__alignof__(pthread_mutex_t)` |
| `mutex_abi_tag` | 44 | 4 | 协议版本标签，version 1 锁定为 `0x43574D31`（`CWM1`）。**只标识协议版本，不证明配套构建** |
| `paired_build_id` | 48 | 32 | 启动器嵌入的配套 Build ID |
| `reserved1` | 80 | 48 | 必须为 0 |
| `pthread_mutex_t mutex` | 128 | `mutex_size` | 按 libc 对齐；128 可被 8 与 16 整除 |
| 尾部保留 | 128 + `mutex_size` | 至 4096 | 必须为 0，不得放置提交元数据，也不得放置 PTR 认领字 |

元数据 memfd 布局保持第八轮 §5.2 / 第九轮的决定，不因本修订而改变。PTR memfd 按第 1.3 节在偏移 48 写入同一份 `paired_build_id`，供官方 addon 在认领之前核对。

### 2.3 构建清单必须覆盖的输入

清单必须是规范、确定的字节序列（建议使用 RFC 8949 CDE，或构建系统锁定的等价规范编码）。至少覆盖下列构建输入；遗漏任一项，不得声称两份二进制已经配对：

1. 目标架构与 ABI 三元组（`linux/amd64` 或 `linux/arm64`，含是否有特殊 ABI 变体；本设计不引入其它架构）；
2. 编译选项的完整规范形式（优化级别、语言标准、`-fPIC`、栈保护、`-D` 定义、影响结构体布局或枚举宽度的选项）；
3. libc 目标：glibc 的目标版本、发行版标识、以及构建机用于编译的 glibc 开发头版本；
4. 工具链身份（编译器标识与版本、汇编器 / 链接器版本中会影响布局或重定位的部分）；
5. 影响 `pthread_mutex_t`、N-API 与本协议布局的头文件摘要（至少包括构建所用的 `pthread.h` / `bits/pthreadtypes.h` 或发行版等价物、以及官方钉死的 `node_api.h`）；
6. 原生 ABI 配置：本文件冻结的互斥量 / 元数据 / PTR 偏移、魔数、`abi_version`、`mutex_abi_tag` 协议常量、键 30 / 32 / 33、FD 编号 3 与 4；
7. 同时参与本次配套构建的启动器与 Child N-API 源文件摘要（或它们所在的已审查提交散列，外加实际被编译的源文件列表与内容摘要）；
8. 嵌入双方的协议常量集合本身（避免“只散列源文件、却把不同的生成常量链入一方”）。

清单**不**需要、也不得把 Deployment Credential、签名私钥或生产配置密钥纳入 Build ID。Build ID 证明的是“这两份原生二进制由同一次官方构建配对产出”，不是部署身份。

### 2.4 验证顺序

第九轮 §5.2 的验证顺序保持并扩展。Child 必须在任何提交观察、`pthread_mutex_clocklock`、或把 trylock 的成功当成合法持有之前全部完成互斥量头核对；并且必须在官方认领 CAS 成功之前完成 PTR 头中的配套 Build ID 核对。任一步失败则失败关闭。

**A. PTR 映射之后、认领 CAS 之前（官方 addon C 初始化）：**

1. 第 1.3 节步骤 3 的全部结构、封印、pid / starttime / boot_id 核对。
2. PTR 头中 `arch_id`、glibc 主次版本与本映像编译期 / 运行时值精确相等（运行时查询规则与第九轮 §5.2 第 7 步相同：`gnu_get_libc_version()` 或等价、经审查的 glibc 查询，必须与 `__GLIBC__` / `__GLIBC_MINOR__` 及头字段精确相等；不得接受“主版本相同、次版本更新即可”；不得在 musl 或无法查询时声称兼容）。
3. PTR 头中 32 字节 `paired_build_id` 与本官方 addon 编译期嵌入值**逐字节完全相等**。不相等：不得 CAS 为 `CLAIM_OFFICIAL`；官方路径按第 1.4 节允许把仍为 `CLAIM_UNCLAIMED` 的认领字一次 CAS 为 `CLAIM_FAILED_CLOSED`，然后失败关闭。

**B. 收到 AUTHORITY 并映射互斥量 memfd 之后、任何提交观察之前：**

1. `fstat` 文件长度恰好为 4096，且与 `region_size` 一致。
2. `magic`、`abi_version == 1`、`region_kind == 1`、`reserved0 == 0`、`reserved1` 全零。
3. `mutex_offset == 128`，且 128 能被 Child 侧 `__alignof__(pthread_mutex_t)` 整除。
4. `mutex_size` 等于 Child 侧 `sizeof(pthread_mutex_t)`。
5. `mutex_alignof` 等于 Child 侧 `__alignof__(pthread_mutex_t)`。大小与对齐都通过，仍不得在此处结束核对。
6. `arch_id` 等于本进程官方编译期常量，且与本二进制声明的架构一致。
7. 运行时 glibc 主、次版本与编译期宏及头中字段精确相等（同第九轮规则）。
8. `mutex_abi_tag` 等于 Child N-API 编译期协议常量 `0x43574D31`。这只证明协议版本声明一致。
9. 32 字节 `paired_build_id` 与本 Child N-API 嵌入值逐字节完全相等，并与此前在 PTR 头中已经核过的值相同。任一不相等：`paired_build_id_mismatch`，在 `pthread_mutex_clocklock` 之前失败关闭。
10. 封印集恰好符合第九轮第 1.3 节（封印方案 A）。inode 与键 30、`S` 一致。
11. 然后才允许“被他方持有”的 `trylock` 观察，以及之后的提交观察等待。

启动器必须在写互斥量头与 PTR 头时填入它自己嵌入的同一份 `paired_build_id`，以及它自己的运行时 glibc 版本与架构；启动器二进制本身也必须满足“编译期与运行时 glibc 版本一致”。官方启动器与 Child N-API 必须作为同一套构建产物发布。即使架构、glibc 版本、`sizeof` 与 alignment 全部相同，只要配套 Build ID 不同，也必须拒绝。

精确匹配的配套 Build ID 仍然不是内部 mutex 布局的形式化证明（构建清单可能遗漏某种私有补丁，或工具链在清单未覆盖的方面产生差异）。它只是比固定协议 tag 加单独 `sizeof` 更强的实用配对核对。不匹配必须失败关闭；匹配不得被写成“ABI 已形式化验证”。

### 2.5 不扩大平台范围

初始支持范围保持第九轮 / 第八轮：Linux 5.3+（推荐 5.4+），同一 PID 命名空间，`linux/amd64` 与 `linux/arm64`，glibc 2.30+。musl 或其它 libc，若不能被独立审查证明其 robust mutex、`pthread_mutex_clocklock(..., CLOCK_MONOTONIC, ...)`、以及本轮原子认领字语义与本协议等价，一律不得声称支持生产建立。不得未经审查把支持范围扩大到其它 Linux 架构、其它 libc 或其它内核系列。

---

## 3. P1-03 消除 Prepare / Activate 的模块文件 TOCTOU

### 3.1 第九轮绑定的保留与缺口

第九轮 Prepare 句柄必须继续绑定：本启动实例 `S`、`authority_id`、官方 isolate cookie、登记 memfd inode（键 33）、模块身份，以及配置摘要。Activate 仍只能在事实 A 已立、原 Child 已完成提交观察、Canonical Process Trust Module 已成功写入生产身份之后执行。硬失败桩、不得调用方注入、不得内存默认、缺少官方服务必须在 `ASSEMBLY_READY` 之前失败关闭，全部保持。

第九轮把模块身份写成“已解析官方模块的 realpath 与内容摘要”，并要求 Activate 重新核对这些值未变。这**不能**宣称 TOCTOU 已闭合。在两次打开或两次散列之间，路径上的目录项可以被替换；即使两次散列偶然读到同一内容，也无法证明 Activate 实际加载或实际使用的是 Prepare 校验过的那一个已加载对象。不得只用 realpath 加两次内容哈希检查宣称该窗口已经关闭。

### 3.2 选定机制：已经加载的模块对象与持有的文件身份

**选定**下列机制，除非后续独立审查接受并证明更强的替代方案。本轮不采用“仅只读部署挂载”或“仅不可变制品”作为库内部的唯一闭合手段——它们是推荐的部署补充，但不能替代进程内已经加载对象的同一性。

1. `official-start` 按第 1.7 节在应用模块之前，把官方 Child N-API **加载一次**。Prepare 与 Activate **必须**操作这个已经加载的模块对象，不得把可变磁盘路径当作第二真源重新 `dlopen` 或重新打开后取代码。
2. 第一次加载时，实现必须持有该已加载对象的文件身份：对已经映射的 inode 或加载时取得并一直持有的 FD（建议 `O_PATH` 或只读 FD，随后只用 `fstat`，不再用该路径做第二次内容读取）记录 `st_dev` / `st_ino`。该身份写入 PTR 认领区，并写入 Prepare 句柄。
3. 官方 Provider 与 Durable Delegation Store 的官方 JS / 原生模块同样必须在 Prepare 期间（或更早）从官方 pinned 说明符**加载一次**。Prepare 句柄持有已经求值的模块命名空间对象引用（或等价的已加载实例标识），而不是一条等待再次解析的路径。
4. Activate 构造官方服务时，必须使用句柄中持有的那些已经加载的对象引用。禁止“再按路径 load 一次”。
5. 作为失败关闭的部署一致性检查，Activate 可以（且测试 TOCTOU-01 要求实现必须）对官方 pinned 路径再做一次 `O_PATH` / `fstat`：**仅比较**当前目录项的 `st_dev` / `st_ino` 是否仍等于持有的已加载对象身份。若路径已被替换为不同 inode，Activate 必须拒绝，即使它本来就不会从该路径重新加载。这不是第二次内容哈希，也不是新的真源；这是“部署制品在 Prepare 之后被替换则失败关闭”。
6. 同一 inode 被原地改写（目录项不变，内容被 `pwrite`）是残留风险：已经 `MAP_PRIVATE` 加载的映像通常仍保持加载时的页面，但本设计不把“同 inode 原地改写已被库内部闭合”写成已证明性质。推荐部署把官方 `dist` 放在只读挂载或不可变制品（镜像摘要、只读层）上，作为权限分离补充。这一补充不能单独替代第 1–5 步。

### 3.3 不可变配置快照

配置摘要必须绑定一份**不可变配置快照**，而不是绑定“将来再读一次环境变量或配置文件会得到的值”。

- Prepare 在成功封印句柄之前，把本启动实例允许使用的配置输入**读取一次**，写入进程内不可变缓冲区（例如只读 `ArrayBuffer` 或深度冻结且此后不再接受赋值的纯数据对象），并计算规范摘要。摘要写入句柄；快照本身由句柄持有。
- 快照不得包含密钥明文；密钥材料继续走既有封印密钥路径，不得因本段而被复制进可打印摘要。
- Activate 只使用句柄持有的那一份快照。**禁止**在 Prepare 与 Activate 之间重新读取可变 `process.env`、可变配置文件或其它可变来源作为配置真源。
- 若句柄内的快照对象被替换，或快照字节的摘要与句柄封印的摘要不一致，Activate 必须拒绝。
- 环境变量仍不得建立生产身份。即使快照中含有非信任类运行参数，它们也不能替代官方握手、方案 B 与 Canonical 写入。

### 3.4 Activate 核对（在构造任何有副作用对象之前）

Activate 必须接受且只接受本官方 Child、本官方 isolate 持有的那一份 Prepare 句柄，并在构造任何有副作用对象之前重新核对：

- 句柄封印完整，未被替换；
- `S`、`authority_id`、isolate cookie、键 33 与当前登记一致；
- 句柄持有的已加载模块对象仍是当前官方 isolate 中的那些对象（引用或已加载实例标识一致），其持有文件身份与 PTR 认领区一致；
- 若执行 pinned 路径的 inode 比较，当前目录项必须仍指向同一 inode；任何失配都必须拒绝；
- 配置快照仍是句柄持有的那一份，摘要一致，未被替换；
- 进程信任状态已经是 `PRODUCTION_ACTIVE`。

任一核对失败：Activate 拒绝，不得连接 SQL，不得创建持久 Store，不得执行 migration，不得恢复 journal / outbox，不得 listen，不得改用另一份句柄、调用方传入对象或临时默认实现。不得提供“重新 Prepare 后再 Activate”的生产捷径来绕过一次已经失败或已经绑定的启动实例；新的尝试必须是全新的启动实例 `S`。

### 3.5 官方顺序（取代并精确化第九轮 §4.4）

1. 启动器派生并 exec 官方 Child；剥离 preload（ADR-BA-08）；交付协议 FD 3 与登记 FD 4。
2. `official-start` 按第 1.7 节**先**加载官方 N-API，完成原子认领（`CLAIM_OFFICIAL`），不加载应用模块。
3. 完成 HELLO / AUTHORITY 验证，进入 `AUTHORITY_INSTANCE_BOUND`（一次性实例绑定，不等于生产身份建立）。互斥量头中的配套 Build ID 必须在进入提交观察之前按第 2.4 节 B 核对。
4. **Prepare：** 无副作用检查官方 Provider 与 Delegation Store；一次性加载官方 pinned 依赖并持有已加载对象与冻结配置快照；成功则封印句柄并进入 `ASSEMBLY_PREPARED`。若仍是硬失败桩或依赖缺失，**不得发送 `ASSEMBLY_READY`**，`ABORTED`。
5. 仅当 Prepare 通过：发送 `ASSEMBLY_READY`，进入 COMMIT / READY / 方案 B 解锁。
6. 原 Child 完成提交观察，Canonical 模块写入生产身份（激活边界，`PRODUCTION_ACTIVE` / `REG_LIFE_PRODUCTION_ACTIVE`）。
7. **Activate：** 按第 3.4 节核对 Prepare 句柄与已加载对象之后，才允许构造官方 Store、建立生产 SQL 连接、按官方路径显式执行 migration / journal recovery（若部署要求）、构造并祝福官方 Provider 与 Delegation Store。构造时使用已加载对象与冻结快照，不得按可变路径重新加载，不得重新读取环境变量。
8. 全部成功后才 listen。

`COMMITTED_UNCONSUMED`、`ABORTED`、仅环境声明、仅 `AUTHORITY_INSTANCE_BOUND`、仅 `ASSEMBLY_PREPARED`、或仅事实 A 而未完成身份写入，都**未**授权 Activate。

---

## 4. P1-04 PTR 可变字段的写入权限与失败状态

### 4.1 与方案 B 提交权互斥量区的 ABI 边界

必须存在两条完全分离的共享内存对象：

| 对象 | 交付方式 | 内部同步原语 | 作用 |
|---|---|---|---|
| PTR memfd | 启动器创建，Child 固定继承 FD 4 | 第 1 节的 32 位原子认领字与 `lifecycle_word` | 本官方进程内的唯一登记与官方写端互斥 |
| 互斥量 memfd | AUTHORITY 的 `SCM_RIGHTS` 第二个 FD | 方案 B 的进程共享健壮 `pthread_mutex_t` | 跨进程提交权与唯一线性化 |
| 元数据 memfd | AUTHORITY 的 `SCM_RIGHTS` 第三个 FD | 无锁；最终 `F_SEAL_WRITE` | 已发布 COMMIT 元数据，Child 只读 |

三条对象不得共享锁字、认领字、`commit_word` 或生命周期字。PTR 内不得出现 `pthread_mutex_t`。互斥量 memfd 内不得出现 `claim_word`。实现不得把“先锁提交权互斥量再认领 PTR”或“先锁登记互斥量再解锁提交权”写成协议步骤。第九轮互斥量可写映射生命周期（§1.5）与封印方案 A 保持不变。

### 4.2 逐字段写入权限

下表覆盖第 1.3 节全部字段。未列出的保留字节必须保持启动器写入的零，任何一方事后改写视为损坏。

| 字段 | 类别 | 谁可写入 | 何时 | 之后 |
|---|---|---|---|---|
| `magic`、`abi_version`、`region_kind`、`region_size`、`claim_word_offset`、`arch_id`、`glibc_*`、`paired_build_id`、保留槽 | 启动器写入，随后只读 | 仅启动器 | `fork` 前的初始化 | Child 不得写 |
| `expected_pid`、`expected_starttime`、`boot_id`、`registry_nonce` | 启动器写入，随后只读 | 仅启动器 | `fork` 后、允许 `exec` 前 | Child 不得写 |
| `bind_state` | 启动器单次转换，随后只读 | 仅启动器 | `REG_BIND_EMPTY → REG_BIND_RESERVED_FOR_PID`，在写入绑定字段之后、`msync` 与封印之前 | Child 不得写，不得回退 |
| `claim_word` | 单次状态转换 | 启动器只许把初值写成 `CLAIM_UNCLAIMED`。此后仅 Child 经第 1.4 节原子 CAS 转换 | `UNCLAIMED → IN_PROGRESS`（唯一胜者）；`IN_PROGRESS → OFFICIAL`（同一胜者）；官方路径在身份失败时可将仍为 `UNCLAIMED` 的值一次转为 `FAILED_CLOSED` | 禁止其它转换，禁止非胜者写入 |
| `claimer_pid` / `tid` / `isolate_cookie` / `module_st_*` / `module_instance_token` / `claim_mono_ns` | Child 写入，随后只读 | 仅唯一胜者 | 仅在 `CLAIM_IN_PROGRESS` 期间，且此前必须为 0 | 发布 `CLAIM_OFFICIAL` 后不得改写 |
| `lifecycle_word` | 单次状态转换 | 启动器只许写初值 `REG_LIFE_NONE`。此后仅 `CLAIM_OFFICIAL` 的官方持有者 | `NONE → RESERVED_OFFICIAL`（与 `CLAIM_OFFICIAL` 一同发布）；随后只许转到 `PRODUCTION_ACTIVE`、`COMMITTED_UNCONSUMED` 或 `FAILED_CLOSED` | 禁止回退；禁止非持有者写入；禁止从 `NONE` 直接进入 `PRODUCTION_ACTIVE` |
| 512 之后的保留区 | 只读零 | 无人 | 启动器清零 | 任何非零即损坏 |

启动器在允许 `exec` 并施加 `F_SEAL_SEAL` 之后，不得再修改绑定头。Child 不得修改绑定头。同 UID 经 `pidfd_getfd(2)` 取得该 FD 的写入者不属于合法写者；见第 4.4 节。

### 4.3 失败关闭处理

| 情形 | 处理 |
|---|---|
| 启动器初始化中断（未写完头、未 `msync`、未封印、`bind_state` 仍为 `EMPTY`） | Child 不得修复；官方路径失败关闭；不得 CAS；不得发送 HELLO |
| 认领区部分写入（停留在 `CLAIM_IN_PROGRESS`，或第二次 CAS 失败） | 非胜者不得窃取；超时后本地失败关闭；官方路径失败关闭；不得记为 `PRODUCTION_ACTIVE` |
| 胜者线程或进程在 `CLAIM_IN_PROGRESS` 期间死亡 | 与上相同；不得把 tid 死亡当作改由另一 addon 认领的许可 |
| 官方认领成功后、事实 A 之前异常退出或状态损坏 | `ABORTED`；`lifecycle_word` 若仍可写可由官方持有者转为 `REG_LIFE_FAILED_CLOSED`，但这不是必须成功的步骤；启动器不得解锁 |
| 事实 A 已立但原 Child 未成功完成生产身份建立 | `COMMITTED_UNCONSUMED` / `REG_LIFE_COMMITTED_UNCONSUMED`（若进程仍存活）或由启动器审计记录（若 Child 已死）。不得记为 `REG_LIFE_PRODUCTION_ACTIVE` |
| 头或保留区损坏、非法枚举、字段与状态字不一致 | 失败关闭；不得纠正后继续；不得 Activate；无副作用 |
| 原生模块加载失败、FD 4 不可用 | 与第九轮 §2.5 相同：官方路径一开始失败关闭；公开 API 在无法核对登记时必须拒绝 |

进程退出时，未链接 memfd 随最后一项 FD 关闭而被内核回收。没有需要手动 unlink 的 `/dev/shm` 路径。启动器侧应在终态关闭创建者引用。登记 memfd 不是跨进程 Authority，不得被用于激活另一个进程，不得作为第二装配的输入。

### 4.4 封印不提供内容完整性；`pidfd_getfd` 残留风险

必须继续诚实声明，并适用于 PTR memfd 与互斥量 memfd：

- `F_SEAL_SHRINK` 只阻止文件被缩小（`F_ADD_SEALS(2const)`）。它不阻止经可写 `MAP_SHARED` 映射改写内容。
- `F_SEAL_GROW` 只阻止文件被扩大。同样不提供内容完整性。
- `F_SEAL_SEAL` 只锁定封印集本身，不锁定文件内容。
- 因此，**不得声称 shrink / grow / seal 为 PTR 头、认领字、生命周期字或互斥量控制字提供了内容完整性**。**不得把可变 PTR memfd 描述为不可篡改或具有内容完整性。**

任何持有 FD 4 并能建立可写映射的同进程代码，原则上都能改写 PTR。本设计对此给出的不是“文件已不可篡改”，而是：FD 4 只由官方启动器交付；激活前执行路径受 ADR-BA-08 与官方加载顺序约束；Child 在认领与使用前必须核对头、封印集与 Build ID——这是检测，不是对并发同进程写者的阻止。

同 UID 经由 `pidfd_getfd(2)`（或具备等价凭据的 FD 盗取）把 PTR、互斥量或元数据 FD 复制到另一进程，仍是诚实的残留风险，不是已经闭合的性质。被盗的对象不能合法构成第二装配（绑定仍在原 `S`），但可能用于破坏同步或登记。这是部署与权限分离问题。

---

## 5. 状态机保持（本轮不重开）

第九轮第 3 节的完整协议状态定义、转换图与 `COMMITTED_UNCONSUMED` 终态定义全部保持。本轮不修改进入条件，不重开方案 B，不把提交观察写成第二线性化点。为使本文件独立可读，仅重申必须继续成立的要点：

- `AUTHORITY_INSTANCE_BOUND` 是一次性 Authority 绑定 / 防重放标记，不是事实 A，不是生产身份。
- 提交观察是事实 A 之后由原 Child 执行的：干净 `pthread_mutex_clocklock` 返回 0 → 只读核对元数据 → 释放观察锁 → Canonical Process Trust Module 写入生产身份。不得再称作“Authority 消费”。
- 唯一线性化点仍是方案 B：仍活着的 `T_owner` 在已发送合法 COMMIT、并已验证 `COMMIT_VERIFIED_READY` 之后，成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）。
- `COMMITTED_UNCONSUMED` 是且仅是：事实 A 已经成立，但原 Child 没有成功完成生产身份建立。它是终态，不限于观察前退出，也包括观察失败或超时、仍存活但报告失败、观察成功后身份写入前退出或崩溃、以及 Canonical 模块拒绝写入。不得记为 `PRODUCTION_ACTIVE`。不得产生第二 Child 消费、第二 Assembly、Authority 转让或重放。事实 A 已立但未达到 `PRODUCTION_ACTIVE` 时，任何公开 API 一律拒绝。
- 若事实 A 未立，失败仍是 `ABORTED`。READY 前 Child 退出，启动器不得解锁。

本轮仅要求登记生命周期字与上述协议状态对齐：`PRODUCTION_ACTIVE` 对应 `REG_LIFE_PRODUCTION_ACTIVE`；`COMMITTED_UNCONSUMED` 对应 `REG_LIFE_COMMITTED_UNCONSUMED`（进程仍存活时）；不得出现协议状态与 `lifecycle_word` 互相矛盾却对外宣称成功的实现。

第九轮 §3.3 转换图与 §3.5 时序表保持有效，本文件不重复绘制。若实现只改认领原语而不保持该状态机，应在审查中被拒绝。

---

## 6. 更新后的源码变更矩阵（仍只是设计）

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。它以第九轮 §6 / 第八轮 §10 / 第七轮 §3 为底本，只增加本轮订正所要求的差额。未列出的先前行仍然有效。

| 位置 | 第九轮要求（保持） | 本轮增补 | 对应问题 |
|---|---|---|---|
| `native/cw-launcher`（新） | 封印方案 A；创建未链接 PTR memfd 并放到 FD 4；写 `expected_pid` 后再允许 exec；键 33 | 按第 1.3 节写锁定偏移的 PTR 头，`claim_word` 初值为 `CLAIM_UNCLAIMED`，`msync` 后再允许 exec；在互斥量头与 PTR 头写入同一份 32 字节配套 Build ID；`mutex_offset = 128` | P1-01，P1-02，P1-04 |
| `native/cw-commit-authority`（新） | 收到 FD 后对互斥量建立可写 `MAP_SHARED`；以 FD 4 为进程级源 | 使用第 1.4 节原子认领字，不得在 PTR 内放置 `pthread_mutex_t`；官方身份检查后再 CAS；区分第 1.9 节两种“已认领”；在认领前与提交观察前核对配套 Build ID；持有已加载映像的文件身份 | P1-01，P1-02，P1-03 |
| `src/official-start.ts`（新） | 尽早核验 FD 3 与 FD 4；先登记再 HELLO | 按第 1.7 节在任何应用模块或非官方 addon 之前同步加载官方 N-API 并完成认领；Prepare / Activate 使用已加载对象与冻结配置快照 | P1-01，P1-03 |
| `src/auth/production-bootstrap.ts` | Prepare 句柄与 Activate 绑定；硬失败桩保持 | 句柄绑定已加载对象身份与不可变配置快照，而不是路径加两次哈希；Activate 不得重新读取 `process.env` | P1-03 |
| `src/auth/process-trust.ts` | 身份写入失败不得留下 `established`；公开查询拒绝 `COMMITTED_UNCONSUMED` | 继续不得把冻结环境声明写成生产建立；该源码级 P0 必须在获批实现中单独拆除 | 既有源码缺口 |
| 协议编解码模块（新，不公开导出） | 键 33；`AUTHORITY_INSTANCE_BOUND` | 审计区分认领成功、另一 addon 占用、Build ID 不匹配、Prepare 对象失配 | P1-01，P1-02，P1-03 |
| 构建系统（获批后） | 配套构建写入同一协议 tag | 生成构建清单与 32 字节 `paired_build_id`，同时嵌入启动器与 `.node`；release 不得用手写固定 tag 冒充配对 | P1-02 |
| `src/errors.ts` | 第九轮已列错误码 | 至少再增加：`ptr_claim_primitive_failed`、`ptr_state_corrupt`、`ptr_claim_in_progress_timeout`、`ptr_occupied_by_other_addon`、`paired_build_id_mismatch`、`prepare_module_object_mismatch`、`prepare_config_snapshot_mismatch` | 可审计失败 |
| 测试与构建门禁 | MM-*、REG-*、CONS-*、SC-R8-* | 加入第 7 节 CLAIM-*、BID-*、TOCTOU-*、PTRF-*；修订 REG-04 与 SC-R8-ABI-01 / PREP-01 的期望 | 测试矩阵 |

第七轮 §3.3、第八轮与第九轮的禁止项全部保持：不得为了“先跑起来”把缺失 Principal / Binding 从 503 改为回退；不得把 deny-by-default 或 memory delegation 接进真实生产装配；不得开始 CW-09-03 或合并 PR #2；不得把设计文件改写成“已实现”。

公开 API / 导出允许清单保持第九轮 §6 引用的第八轮 §10.2 与第七轮 §6。本轮不新增任何公开生产信任建立能力，尤其不得公开认领写端、Prepare 句柄构造器、提交观察原语、测试封印夹具或 Build ID 覆盖接口。`COMMITTED_UNCONSUMED` 以及任何“事实 A 已立但未 `PRODUCTION_ACTIVE`”的状态，对公开 `bootstrapProductionTrustedRuntime()` 必须是拒绝。

部署与回滚保持第九轮 §6 的补充：运维必须能区分 `AUTHORITY_INSTANCE_BOUND`、事实 A、`COMMITTED_UNCONSUMED` 与 `PRODUCTION_ACTIVE`；并能区分“本 addon 已认领”与“另一 addon 占用 PTR”，以及 Build ID 不匹配。不得把“已经绑定 Authority”或“已经解锁”显示为“生产服务已可用”。本文件不授权生产切流。工作区相对 `4824fc0` 只应增加本文件（以及既有未跟踪的 r1-r1 残留）。

---

## 7. 修订后的确定性测试矩阵

测试必须同时断言**授权结果**与**副作用**。被拒绝、被中止或处于 `COMMITTED_UNCONSUMED` 的 bootstrap，不得创建或连接 Store，不得运行 migration，不得恢复 journal，不得暴露生产 Runtime。不得以 sleep 或随机调度作为通过条件。控制平面使用已锁定的模式：独立控制 `SOCK_SEQPACKET`、显式屏障、`SIGSTOP` / `SIGCONT`、监督者 `waitid` 后再释放（第六轮 §16.4）。控制 FD 与故障注入助手不得在 release 构建中被识别。这些是设计级用例；本轮不添加、不运行它们。测试通过不等于实现验收。

**任何测试都不得要求证明“启动器解锁那一刻 Child 仍然存活”。** 也不得把 pidfd 轮询写成该保证。测试只断言选定语义。每一项都必须断言选定协议语义，不得要求选定 Linux 原语不能保证的性质。任何测试都不得要求证明 shrink/grow/seal 提供了内容完整性，或证明同 UID 无法 `pidfd_getfd(2)`。

### 7.1 保留并按本轮语义修订的既有套件

必须保留并以本轮语义执行（不得降覆盖）：

- 既有实现回归与第六轮 T-01～T-20、XT-01～XT-08（含 XT-07-A～I）、DT-01～DT-26（含 DT-06-01～10 与 DT-06-A～J）、屏障 B0–B10（含 `B8c-pre`）。凡涉及互斥量封印的期望，继续按第九轮第 1.3 节最终封印集：互斥量 memfd 不得被断言为拥有 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`。
- 第八轮 SC-R6-01～12、14～21 保持；SC-R6-13 及其 SC-R7-13W 保持“可以解锁且为 `COMMITTED_UNCONSUMED`”的期望，并延伸到 CONS-* 所覆盖的观察后失败。
- SC-R6-17 / SC-R6-18 / SC-R7-WORKER-* / SUBPROC-01 / CJS-01 必须改按第 1 节的 FD 4 原子认领机制执行，而不是只检查某一个 `.node` 的 C 静态变量、`Symbol.for`，或“健壮登记互斥量”。
- SC-R7-CLOCK-*、SC-R7-MEMFD-*、SC-R7-META-*、SC-R7-OB-01/02、MM-01～06、CONS-01～06 保持。MM-03 / MM-06 对登记 memfd 的封印期望保持 shrink/grow/seal。
- REG-01～06 保持覆盖目标，但机制期望改为原子认领字。REG-04 必须改为：用显式屏障同时释放两个加载端，恰好一个 `CLAIM_UNCLAIMED → CLAIM_IN_PROGRESS` 的 CAS 成功并最终发布 `CLAIM_OFFICIAL`；另一个按第 1.9 节情形 B 失败关闭。不得再写“登记互斥量 / 原子认领”并列。
- SC-R8-ABI-01 修订为：在架构 / glibc / `sizeof` / alignment 已匹配的前提下，若 `mutex_abi_tag` 或 `arch_id` 或 glibc 字段不匹配，仍须在 `pthread_mutex_clocklock` 之前失败关闭。配套 Build ID 不匹配的专门用例改由 BID-01 承担，避免把协议 tag 与配对身份混为一项。
- SC-R8-PREP-01 中“替换官方模块路径或配置摘要”的笼统期望，分别由 TOCTOU-01 与 TOCTOU-02 精确化；SC-R8-PREP-02（硬失败桩）保持。
- 构建与发布门禁保持第九轮 §7.1 的方向，并改为：原生登记模块实际使用 FD 4 与原子认领字；配套构建嵌入同一 32 字节 `paired_build_id`，而不是只写入固定 `0x43574D31`。

### 7.2 本轮新增：认领原语与官方身份（CLAIM-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| CLAIM-01 | 同一官方主 isolate 加载两份不同 realpath 的 `.node` | 官方 addon 已 `CLAIM_OFFICIAL`；用显式屏障在同一主线程加载第二份不同 inode 的副本并尝试认领或官方写端 | 第二份按第 1.9 节情形 B 失败，`ptr_occupied_by_other_addon` 或 `duplicate_native_module`；不得把相同 PID / TID / isolate cookie 当成自己已认领 | 第二份无 HELLO 成功路径，无身份写入 |
| CLAIM-02 | 嵌套 `node_modules` 中的重复 SDK / addon | 安装布局为嵌套副本，其余同 CLAIM-01 | 同上 | 同上 |
| CLAIM-03 | 复制文件得到的第二份 `.node` | 复制后得到不同 inode，再加载 | 同上。若测试误用硬链接且动态链接器视为同一映像，则必须改走 CLAIM-09，不得把该例外算作 CLAIM-03 通过 | 同上 |
| CLAIM-04 | 两份 addon 同时竞争 PTR | 显式屏障同时释放两个加载端（不是 sleep） | 恰好一个 CAS 成为胜者并发布 `CLAIM_OFFICIAL`；另一个为情形 B，失败关闭 | 无第二写端；失败者无副作用 |
| CLAIM-05 | Worker 先于官方主 isolate 尝试认领 | 在非官方夹具或故障注入下，让 Worker 在主 isolate 认领之前加载 addon；官方 `official-start` 顺序测试则必须证明 Worker 尚未被创建 | Worker 不得 CAS 成功；不得留下 `CLAIM_IN_PROGRESS`；随后官方主 isolate 的合法认领仍可在 `CLAIM_UNCLAIMED` 上进行，或若夹具已损坏状态则官方失败关闭 | Worker 内无 Store/SQL/listen |
| CLAIM-06 | Worker 晚于官方主 isolate 尝试认领 | 官方已 `CLAIM_OFFICIAL` 或已 `PRODUCTION_ACTIVE`；Worker 内调用公开 bootstrap / 认领 / 官方消费入口 | Worker 失败关闭；不得改变 PTR 中的模块身份 | Worker 内无副作用 |
| CLAIM-07 | PTR 初始化中断 | 在启动器写完魔数之前、或 `bind_state` 仍为 `EMPTY`、或省略 `msync` / 封印时用屏障释放 Child | Child 失败关闭，不得 CAS，不得发送 HELLO | 无生产路径，无副作用 |
| CLAIM-08 | PTR 畸形状态 | 分别注入：非法 `claim_word`、保留区非零、`CLAIM_UNCLAIMED` 但身份字段非零、`lifecycle_word` 与 `claim_word` 不一致 | `ptr_state_corrupt` 或等价，失败关闭 | 无激活 |
| CLAIM-09 | 情形 A：本 addon 已由本地缓存认领 | 同一已加载官方映像在同一官方主 isolate 重入官方入口 | 不得第二次 CAS；核对 token 与 inode 一致后允许幂等继续；不得被判为失败占用 | 不改变已有官方持有者，无第二身份 |
| CLAIM-10 | 第二份 addon 不得把相同 PID / 线程 / isolate cookie 当作自己已认领 | 与 CLAIM-01 配套，显式断言失败者的本地缓存不得因 pid/tid/cookie 相同而走情形 A | 必须走情形 B | 同 CLAIM-01 |

### 7.3 本轮新增：配套 Build ID（BID-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| BID-01 | 架构、glibc 版本、`sizeof(pthread_mutex_t)` 与 alignment 全部相同，但配套 Build ID 不同 | 测试构建产出一份仅 Build ID 不同的启动器或 Child N-API（release 不可见）；在认领前与提交观察前取样 | 必须拒绝，`paired_build_id_mismatch`；不得发布 `CLAIM_OFFICIAL` 成功路径，不得进入提交观察成功路径 | 无 SQL / Store / migration / journal / listen |
| BID-02 | 配套 Build ID 与协议 tag、架构、glibc、`sizeof`、alignment 均匹配 | 合法正向路径 | 允许继续后续核对；匹配不得被测试写成“已形式化证明布局兼容”，只需断言未因 Build ID 被拒绝 | 副作用仍只在身份写入之后 |
| BID-03 | `mutex_abi_tag` 匹配但 `paired_build_id` 不匹配 | 与 BID-01 同类，专门断言协议 tag 通过不足以放行 | 与 BID-01 相同，必须拒绝 | 同 BID-01 |

### 7.4 本轮新增：Prepare / Activate TOCTOU（TOCTOU-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| TOCTOU-01 | Prepare 成功之后、Activate 使用模块之前，替换官方模块文件（pinned 路径指向新的 inode） | 显式屏障位于 Prepare 句柄已封印之后、Activate 开始核对之前；替换文件；再释放 Activate | Activate 必须拒绝，`prepare_module_object_mismatch` 或等价；即使实现持有已加载对象，只要 pinned 路径 inode 已改变，也必须失败关闭 | **不得**连接 SQL，不得创建持久 Store，不得 listen，不得 migration / journal recovery |
| TOCTOU-02 | Prepare 之后替换句柄内的配置快照，或使快照摘要与封印摘要不一致 | 测试夹具替换快照对象或篡改字节（release 不可见） | Activate 拒绝，`prepare_config_snapshot_mismatch` | 同上，无副作用 |
| TOCTOU-03 | Prepare 之后变更 `process.env` 或可变配置文件，但句柄快照保持完好 | 变更环境或文件后进入 Activate | Activate 必须仍只使用原冻结快照，不得把新的环境值当作配置真源；若实现重新读取环境，测试必须失败 | 不得因新环境而连接不同的 SQL / Store；无额外副作用 |
| TOCTOU-04 | Activate 试图按可变路径第二次加载官方模块 | 夹具或负向实现探测：Activate 不得 `dlopen` / 重新求值 pinned 路径上的新文件 | 必须拒绝或根本不存在该代码路径；不得把替换后的文件当作官方服务实现 | 无副作用 |

### 7.5 本轮新增：PTR 字段与损坏状态（PTRF-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| PTRF-01 | 非法定写者改写只读绑定头或保留区 | 夹具在 Child 侧尝试写 `expected_pid` / `paired_build_id` / 尾部保留 | 失败关闭，`ptr_state_corrupt` | 无激活 |
| PTRF-02 | 胜者在 `CLAIM_IN_PROGRESS` 期间被注入死亡或取消映射 | 屏障位于第一次 CAS 成功之后、第二次 CAS 之前；结束该线程或进程 | 其它模块不得窃取认领；官方路径失败关闭；不得 `PRODUCTION_ACTIVE` | 无副作用 |
| PTRF-03 | 部分写入或 `lifecycle_word` 与 `claim_word` 不一致 | 注入第 1.5 节所列损坏形态 | 失败关闭 | 无副作用 |
| PTRF-04 | Activate 之前的全部失败路径（CLAIM-* 失败、BID-* 失败、TOCTOU-* 拒绝、PTRF-01～03、Prepare 失败、CONS-*、SC-R8-PREP-02） | 对每一条路径做副作用探测 | 探测点必须为零次成功 SQL 连接、持久 Store 创建、migration、journal recovery 或 listen | 无必须推迟的副作用 |

PTRF-04 与 CONS-06 一起覆盖“Activate 之前的全部失败路径均无上述副作用”。

### 7.6 既有 MM / REG / CONS / SC-R8 编号

MM-01～06、REG-01～06、CONS-01～06、SC-R8-ABI-01、SC-R8-PREP-02 继续有效，并按第 7.1 节修订期望。SC-R8-PREP-01 的覆盖由 TOCTOU-01 / TOCTOU-02 承担，保留该编号作为指向这两项的别名，以免旧审查清单悬空。

---

## 8. 仍未解决的风险

下列限制必须保持诚实。不得把它们写成已经由本文件、第九轮文件或当前 HEAD 闭合。第九轮 §8 第 1–22 项全部保持，并作如下增补与精确化。此处重编号是为了本文件独立可读；并不废止第九轮清单。

1. **作为被 import 的库，Node SDK 不能鉴定公开函数的调用者，也不能保证自己在普通应用代码之前运行。** 官方启动路径把该限制变成可辩护边界，而不是假装消失。
2. **SDK 不能完整防御信任根失陷**（启动器被替换、验证公钥或签名私钥被可写替换、Deployment Credential 泄漏、同一 UID 把机密交给应用）。公开 API 在这些情况下仍不得自行首次装配。
3. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。** 激活前官方 Child 代码可信的假设在这一条件下不成立。
4. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有足以使自己成为启动器 UID 的能力的攻击者，超出普通应用模型。**
5. **真实 OpenBot Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**，并且在当前源码中是硬编码 `required_service_missing`。本轮不把它们换成可运行默认值。
6. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。
7. **本协议绑定 Linux 同一 PID 命名空间与所列原语、指定 glibc 2.30+ 与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。
8. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。**
9. **事实 B 不可证明。**
10. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。** `COMMITTED_UNCONSUMED` 分类消化该窗口，并不声称该窗口已消失。
11. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在“先连接 Postgres 再因 Provider 缺失失败”的缺口，获批实现必须先关掉它。
12. **官方启动器与健壮互斥量的用户态发出方式是获批后的实现任务。** 若无法提供已注册 robust list 的原生辅助，必须拒绝生产建立，不得降级为 poll+CAS 或 ADR-BA-17 已拒绝的线性化方案 A。
13. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭。
14. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。** 必须靠提交权互斥量。
15. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖 PTR memfd（FD 4）与本轮原子认领真正落地**；某一个 `.node` 的 C 静态变量或 `Symbol.for` 不能代替它。检查缺失时设计不能自动成立。
16. **封印方案 A 之下，互斥量 memfd 与 PTR memfd 都没有内容完整性封印。** `F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不保护内容。同进程恶意代码、或激活前路径被插入的代码，可以改写互斥量头、认领字或登记槽。不得把可变 PTR memfd 写成不可篡改。元数据完整性仍依赖独立 memfd 上的 `F_SEAL_WRITE`、已验证 COMMIT 与激活前执行路径约束。
17. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。** 这是检测延迟，不是时效延长。
18. **本文件与第九轮、第八轮、第七轮文件均未经独立审查，也未获得实现授权。** 当前 HEAD 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。
19. **同 UID 的 `pidfd_getfd(2)`（或具备等价凭据的 FD 盗取）可以把互斥量、元数据或登记 FD 复制到另一进程。** 本设计不把“同 UID 不能盗 FD”写成已经闭合的性质。
20. **精确匹配的配套 Build ID、glibc 版本字符串与 `sizeof` 仍不是内部 mutex 布局的形式化证明。** 构建清单可能遗漏未列入的工具链行为或发行版私有补丁。不匹配必须失败关闭；匹配不得被写成“ABI 已形式化验证”。
21. **固定 FD 4 是与已锁定 FD 3 同类的实现约定。** 若未来 Node / libuv 或部署环境在官方 `exec` 之后、官方入口运行之前关闭或占用继承 FD，属于相容性失败，必须被官方启动路径立即发现并失败关闭，不得静默改用环境变量或 `/dev/shm` 名作为替代信任根。
22. **Worker 与主 isolate 的识别依赖 N-API 实例数据 / isolate cookie 在获批实现中被正确保存。** 若实现只检查可被用户代码桩掉的 JS `isMainThread`，则 REG-01 / CLAIM-05 / CLAIM-06 不能算通过。
23. **`gettid() == getpid()` 只排除 Worker 线程，不能认证官方 addon。** 若实现把它当成充分条件，官方身份模型即告失败。
24. **同一 inode 被原地改写、或加载后 pinned 路径被替换但实现未执行第 3.2 节第 5 步比较，是残留的部署 / 实现风险。** 已经加载的 `MAP_PRIVATE` 映像通常不随之变成新内容，但本设计不把该性质写成已证明的安全闭合。
25. **原子认领字不提供 owner-death 后的锁恢复。** 这是有意选择。`CLAIM_IN_PROGRESS` 期间的死亡只能失败关闭；若官方胜者在发布前死亡，本进程不能再合法出现官方写端。
26. **构建清单的完整性取决于获批后的构建系统实现。** 设计不能在构建脚本被绕过、或有人手工改写嵌入常量时自动成立。发布门禁必须核对双方嵌入值一致，且来自该次清单摘要。

任何把上述限制写成“生产信任已经完全闭合于库内部”或“Bootstrap Authority 已在 `4824fc0`、`96f568b` 或 `42a387a` 安全实现”的说明，都应在审查中被拒绝。

---

## 9. 独立验收标准

下列标准只在独立审查批准本文件、并且另行给予实现授权之后，才用于判定一次实现是否与本订正一致。它们不是本轮已经满足的条件，也不是 CI 绿即验收。

I-01. 公开 API、仅环境变量、普通 CLI / bin 均不能建立生产身份；失败不静默降级为可注入的非生产。`applyOfficialProductionTrustEstablishment()` 不再是生产建立路径。当前源码中基于冻结环境声明的公开建立路径必须已被拆除并经过单独审查。事实 A 已立但未达到 `PRODUCTION_ACTIVE` 时，任何公开 API 一律拒绝。
I-02. 生产身份只在方案 B 线性化之后，由仍存活的原 Child 完成提交观察，经 Canonical Process Trust Module 非公开接口写入。
I-03. `COMMITTED_UNCONSUMED` 已按第九轮第 3.4 节实现并被测试：它覆盖观察前退出、观察失败或超时、仍存活但报告失败、观察成功后身份写入前退出、以及 Canonical 模块拒绝写入。READY 前退出不得解锁。没有任何测试断言“解锁时 Child 仍活”。无第二 Child 消费，无第二 Assembly，无重放。
I-04. 存在原生启动器与 Child 侧 N-API；JS 中不存在对 robust mutex 语义的模拟。`T_owner` 与进程级 `pidfd` 的分界在代码与测试中可见。
I-05. `pthread_mutex_unlock` 成功是唯一线性化实现点；提交观察不被写成第二线性化点或事实 B 的证明。不得退回 poll+CAS。
I-06. Child 对启动器 `pidfd` 的 Production Authority 观察只使用 `poll` / `ppoll`。
I-07. 互斥量等待使用 `CLOCK_MONOTONIC` 有界切片，每次唤醒或超时后重核 `CLOCK_BOOTTIME` 截止期；无静默 `CLOCK_REALTIME` 回退。
I-08. memfd 初始化包含 `ftruncate()`；互斥量 memfd 的最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`，不得有 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`；Child 在收到 FD 后能够建立可写 `MAP_SHARED` 映射；元数据最终 `F_SEAL_WRITE` 仍成功且不阻止只读映射（MM-01～06）。
I-09. 互斥量与元数据分属两个 memfd；AUTHORITY 固定传递三个 FD；键 32 与键 33 均存在。`F_SEAL_SHRINK` / `GROW` / `SEAL` 不被当作内容完整性。可变 PTR memfd 不被描述为不可篡改。
I-10. 进程级唯一登记以启动器交付的未链接 PTR memfd（FD 4）为源，使用第 1 节的原子认领字，而不是某一个 `.node` 的 C 静态存储，也不是 PTR 内的 `pthread_mutex_t`。CLAIM-01～10 与 REG-01～06 必须通过。第 1.9 节两种情形被分别测试。`Symbol.for` 只用于同 isolate 检测。
I-11. 协议状态使用 `AUTHORITY_INSTANCE_BOUND`，不再把事实 A 之后的提交观察称作 “Authority 消费”。
I-12. OpenBot Prepare / Activate 符合第九轮第 4 节与本文件第 3 节；句柄绑定已加载模块对象与不可变配置快照；TOCTOU-01～04 必须通过；硬失败工厂在服务交付前保持；激活边界前无生产 SQL、持久 Store、migration、journal recovery、listen。生产缺失 Principal / Binding 仍为 503。
I-13. 启动器与 Child N-API 在官方认领成功之前以及提交观察之前完成配套 Build ID 核对；架构、glibc 版本、`sizeof` / alignment 与协议 tag 仍须核对，但仅这些相同不得视为通过；Build ID 不匹配必须失败关闭（BID-01、BID-03）。平台范围未被擅自扩大。
I-14. PTR 字段写入权限符合第 4 节；认领区与提交权互斥量区不共享锁或状态；PTRF-01～04 必须通过。
I-15. 第 7 节要求的确定性对抗测试（含保留的既有套件与新增 CLAIM-*、BID-*、TOCTOU-*、PTRF-*）在实现授权后的测试构建中存在且可重复；每项断言授权结果与副作用。release 构建不识别控制 FD。测试绿不是单独充分条件，还必须有独立审查阅读测试是否真的覆盖了屏障，而不是 sleep，以及是否错误要求了原语不能保证的性质。

---

## 10. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01 至 ADR-BA-30 保持编号与正文地位。下列 ADR 是增补或有限度机制修订。不删除既有 ADR 正文。不重开方案 B 选择、封印方案 A、`SOCK_SEQPACKET`、CDE/COSE、`ACK_SENT`、信任根、ADR-BA-18 的观察接口，或第九轮对 `AUTHORITY_INSTANCE_BOUND` / `COMMITTED_UNCONSUMED` 的定义。

凡修订旧 ADR，下列各条均列出原条款、冲突、修订原因与影响。

### ADR-BA-31 PTR 认领必须使用唯一的原子认领字，并具备可检查的官方模块身份

- 状态：第十轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-26 决策第 2 项“所有官方与非官方原生模块必须通过该 FD 认领或拒绝”，以及第九轮 §2.3 第 4 步“使用进程共享、健壮的登记互斥量……或等价的、经审查的原子比较交换”。第九轮 §2.4 未强制区分“本 addon 已由本地缓存认领”与“另一 addon 已占用 PTR”，也未把 `gettid() == getpid()` 限定为仅 Worker 排除条件。
- 冲突：开放的二选一会把初始化者、内存序、唯一胜者与 owner-death 处理推迟到实现阶段；若采用 PTR 内的 `pthread_mutex_t`，认领路径将在配套 Build ID 核对之前依赖 mutex ABI；健壮互斥量的 `EOWNERDEAD` 恢复语义与“不得由另一 addon 接手官方写端”冲突；同一主 isolate 中的第二份 `.node` 与第一份共享 PID / TID / isolate cookie。
- 修订原因：用户指令禁止再使用“健壮互斥量或等价 CAS”这种二选一表述，要求选择唯一认领原语，并要求官方身份不得仅由 `gettid() == getpid()` 构成，且必须区分两种“已认领”。
- 决策：
  1. 唯一认领原语是第 1.3–1.4 节锁定的 32 位原子认领字，使用 C11 / GCC 显式内存序的 `compare_exchange`。PTR 内不得放置 `pthread_mutex_t`，不得与方案 B 提交权互斥量共享锁或状态。
  2. 启动器在 `exec` 前把 `claim_word` 初始化为 `CLAIM_UNCLAIMED` 并 `msync`；Child 在官方身份检查通过后才允许 CAS。
  3. 并发下唯一胜者是第一次 CAS 成功的那个模块实例；失败者不得覆盖。`CLAIM_IN_PROGRESS` 期间的 owner-death、超时、畸形状态一律失败关闭，不允许窃取。
  4. 官方主线程、官方主 isolate、官方 addon 必须按第 1.6 节同时成立。`gettid() == getpid()` 只是 Worker 排除条件。
  5. `official-start` 必须按第 1.7 节在应用模块与非官方 addon 获得任何 Authority 写入能力之前完成官方登记。
  6. 第 1.8 节拒绝规则与第 1.9 节两种“已认领”情形是强制的。第二份 addon 不得把同一 PID、线程或 isolate cookie 当成自己已经认领的证据。
  7. 未链接 PTR memfd、固定 FD 4、键 33、不得使用 `/dev/shm` 名作为信任根，保持 ADR-BA-26 其余决策。
- 影响：第九轮 §2.3–§2.5 中凡写“互斥量或 CAS”或未区分两种已认领情形的句子，以本 ADR 与本文件第 1 节为准。ADR-BA-26 的目标保持，认领原语与官方身份被本 ADR 锁定。测试改为 CLAIM-01～10，并修订 REG-04。

### ADR-BA-32 配套构建身份必须是构建清单摘要，固定协议 tag 不能充当配对证明

- 状态：第十轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-30 决策“第 5.2 节字段与验证顺序是强制的”，其中第九轮 §5.2 规定 `mutex_abi_tag` 为官方配套构建常量 `0x43574D31`，且 `mutex_offset = 64`。SC-R8-ABI-01 把 tag 不匹配与 glibc / 架构不匹配写在同一项。
- 冲突：固定 4 字节常量只能标识协议版本，不能证明启动器与 Child N-API 来自同一次配套构建；相等的架构、glibc 版本、`sizeof` 与 alignment 加上该常量，仍不能证明内部 mutex 布局兼容。
- 修订原因：用户指令要求评估该固定 tag 的不足，并设计由同一构建流程生成、分别嵌入双方的配套 Build ID；不匹配必须在任何提交观察前失败关闭。
- 决策：
  1. `mutex_abi_tag = 0x43574D31` 仅作为 version 1 协议标签保留，不再承担配套证明。
  2. 同一官方构建流程必须生成第 2.3 节构建清单的 SHA-256，作为 32 字节 `paired_build_id`，同时嵌入官方启动器与 Child N-API。
  3. 该值必须写入 PTR 头与互斥量头。Child 必须在认领 CAS 成功之前以及任何提交观察之前逐字节核对。不完全匹配一律失败关闭。
  4. 为容纳该字段，尚未落地的 ABI version 1 互斥量头将 `mutex_offset` 调整为 128。实现必须按本文件第 2.2 节编码，而不是按第九轮偏移 64。
  5. 即使架构、glibc 版本、`sizeof` 与 alignment 相同，Build ID 不同也必须拒绝（BID-01）。匹配仍不是形式化布局证明。
  6. 不得未经审查扩大平台范围；musl 及其它 libc 不得被声称支持。
- 影响：第九轮 §5.2 的头布局与 ADR-BA-30 中把固定 tag 当作配套构建常量的句子，以本 ADR 与本文件第 2 节为准。ADR-BA-30 关于“仅 `sizeof` 与对齐不充分”、精确版本匹配与不扩大平台范围的其余决策保持。测试增加 BID-01～03。

### ADR-BA-33 Prepare / Activate 必须以已加载模块对象和冻结配置快照为真源

- 状态：第十轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-29 决策“第 4 节的禁止项、激活条件、Prepare 句柄字段与重新核对规则是强制的”，其中第九轮 §4.1 / §4.3 把模块身份规定为 realpath 与内容摘要，并要求 Activate 重新核对这些摘要未变。
- 冲突：realpath 加两次内容哈希不能闭合两次打开之间的文件替换窗口，也不能证明 Activate 实际使用的对象就是 Prepare 校验过的对象。配置若在两阶段之间重新读取可变环境变量，摘要绑定即被架空。
- 修订原因：用户指令禁止只用 realpath 和两次内容哈希宣称 TOCTOU 已闭合，要求选择并论证可信机制，并要求配置摘要绑定不可变快照。
- 决策：第 3 节是强制的。`official-start` 一次性加载官方原生模块；Prepare 与 Activate 操作已经加载的模块对象，以及 Prepare 时写入并封印的不可变配置快照。不得把可变路径作为第二真源重新打开，不得在两阶段之间重新读取可变环境变量。Activate 必须在 pinned 路径 inode 与持有的已加载身份失配、或快照被替换时拒绝，且不得连接 SQL、创建持久 Store 或 listen。只读部署挂载或不可变制品是推荐补充，不是库内部的唯一闭合手段。
- 影响：第九轮 §4.1 / §4.3 中以 realpath 与内容摘要为模块同一性依据的句子，以本 ADR 与本文件第 3 节为准。ADR-BA-29 的副作用门禁、激活条件与硬失败桩保持。测试增加 TOCTOU-01～04。

### ADR-BA-34 PTR 字段写入权限、认领区与提交权区的 ABI 边界，以及损坏状态的失败关闭

- 状态：第十轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-26 给出了 PTR memfd 的存在与交付方式，第九轮 §5.2 只要求登记 memfd 包含绑定字段、状态与 isolate cookie，未逐字段给出写入权限，也未写明与提交权互斥量区的 ABI 边界。
- 冲突：若实现把登记锁与提交权锁放在同一未经定义的区域，或允许 Child 改写启动器绑定字段，第九轮的唯一登记目标无法被审查。
- 修订原因：用户指令要求逐字段列出写入权限，划清认领区与提交权互斥量区的 ABI 边界，并明确初始化中断、部分写入、owner-death、异常退出和状态损坏的失败关闭处理。
- 决策：第 4 节字段表与失败关闭表是强制的。三条 memfd 不得共享锁或状态字。保持第九轮声明：`F_SEAL_SHRINK` / `GROW` / `SEAL` 不提供内容完整性；不得把可变 PTR memfd 描述为不可篡改。`pidfd_getfd(2)` 盗取仍是残留风险。
- 影响：第九轮未冻结的登记 memfd 偏移以本文件第 1.3 节为准。测试增加 PTRF-01～04。ADR-BA-26、ADR-BA-27 的交付方式与封印集保持。

---

## 11. 本轮已解决问题、未解决问题与设计结论

### 11.1 本轮已关闭的设计问题

1. **P1-01 认领原语开放。** 已选定唯一原语：PTR 认领区的 32 位原子认领字与显式内存序 CAS。已定义初始化者与时点、ABI 与对齐、唯一胜者、owner-death / 中断 / 畸形 / 超时的失败关闭。不再允许“健壮互斥量或等价 CAS”。
2. **P1-01 官方身份不完整。** 已定义官方主线程、官方主 isolate 与官方 addon 必须同时成立；`gettid() == getpid()` 仅作 Worker 排除；已锁定 `official-start` 的原生加载顺序。
3. **P1-01 两种“已认领”混淆。** 已强制区分“本 addon 已由本地缓存认领”与“另一 addon 已占用 PTR”；第二份 addon 不得把同一 PID / 线程 / isolate cookie 当作自己已认领的证据。
4. **P1-02 固定 tag 被当作配套证明。** 已把 `0x43574D31` 降为协议版本标签，引入 32 字节配套 Build ID，覆盖构建清单输入，并规定不匹配必须在认领成功之前与提交观察之前失败关闭。
5. **P1-03 Prepare / Activate 模块文件 TOCTOU。** 已选定“已加载对象 + 持有文件身份 + 冻结配置快照”为真源，禁止以 realpath 加两次哈希宣称闭合，禁止两阶段之间重读可变环境变量。
6. **P1-04 PTR 写入权限与损坏状态未锁定。** 已逐字段给出写入者与单次转换规则，划清与方案 B 提交权互斥量区的 ABI 边界，并保持封印不提供内容完整性、`pidfd_getfd` 盗取仍为残留风险的诚实声明。

### 11.2 本轮仍未关闭、必须保持诚实的问题

1. 当前运行时 tip `42a387a` 中，公开 `bootstrapProductionTrustedRuntime()` 仍可经 `applyOfficialProductionTrustEstablishment()` 根据冻结环境声明建立生产信任标记。这是源码级 P0，必须在获批实现阶段单独修复并接受独立审查。本轮设计文档不能也不声称已经修复源码。
2. 本文件与前序设计文件均未经独立审查，也未获得实现授权或验收。PR #2 仍为 OPEN、未合并。
3. 真实 OpenBot Principal Provider 与 Durable Delegation Store 仍缺失，硬失败桩必须保持。
4. 事实 B 不可证明；`pidfd poll` 与 `pthread_mutex_unlock` 不是原子序列化。
5. 可变 PTR / 互斥量 memfd 在封印方案 A 下没有内容完整性；同 UID `pidfd_getfd(2)` 盗 FD 未闭合。
6. 配套 Build ID 匹配不是 mutex 布局的形式化证明；构建清单与发布门禁本身是获批后的实现任务。
7. 同一 inode 原地改写、官方 `exec` 之后继承 FD 被占用、以及只检查可被桩掉的 JS `isMainThread`，仍是残留风险。
8. 方案 C 仍未实现；其它平台与 musl 仍不在支持范围。

### 11.3 设计结论

在不重开方案 B、封印方案 A、`COMMITTED_UNCONSUMED` 终态与未链接 PTR memfd 的前提下，本轮把第九轮留下的开放认领表述收束为唯一的原子认领字，把官方模块身份与 `official-start` 加载顺序写成可检查规则，把配套兼容性从固定协议 tag 提升为构建清单摘要，把 Prepare / Activate 的真源从路径哈希改为已加载对象与冻结快照，并把 PTR 字段权限与损坏处理写成失败关闭表。这些是设计订正，不是批准，不是实现授权，也不是验收。

---

## 12. 一致性审查摘记

本文件已对照第九轮 §0–§13 通读并按下表对齐。若实现或后续修订只改其中一处而不改对应测试或状态机，应在审查中被拒绝。

| 第九轮位置 | 本轮对应 |
|---|---|
| §2.3 第 4 步“互斥量或 CAS”、ADR-BA-26 | §1.2–§1.5，ADR-BA-31 |
| §2.3–§2.4 官方身份与加载顺序 | §1.6–§1.8 |
| §2.3 末段本地缓存 | §1.9 |
| §5.2 `mutex_abi_tag`、ADR-BA-30 | §2，ADR-BA-32 |
| §4.1 / §4.3 realpath 与内容摘要、ADR-BA-29 | §3，ADR-BA-33 |
| §2 / §5.2 登记字段概述 | §4，ADR-BA-34 |
| §3 状态机与 `COMMITTED_UNCONSUMED` | §5，保持第九轮定义 |
| §1 封印方案 A 与映射生命周期 | 保持；本文件不重开 |
| §6 源码变更矩阵 | §6 |
| §7 测试矩阵 | §7，保留 MM / REG / CONS / SC-R8 并新增 CLAIM / BID / TOCTOU / PTRF |
| §8 未解决风险 | §8，增加官方身份、Build ID、TOCTOU 残留与认领不恢复 |
| §9 验收标准 | §9 |
| §10 ADR-BA-26～30 | 保持编号；由 ADR-BA-31～34 作有限度修订 |

---

## 13. 本文不声称的事项

- 不声称本文件、第九轮文件或当前 HEAD 已经获得设计批准或实现授权。
- 不声称方案 B、Canonical Process Trust Module 外部化、双 memfd、封印方案 A、原子认领、配套 Build ID 或已加载对象绑定已经实现。
- 不声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。
- 不声称 `F_SEAL_SHRINK`、`F_SEAL_GROW` 或 `F_SEAL_SEAL` 提供互斥量或 PTR 内容完整性。
- 不声称可变 PTR memfd 不可篡改。
- 不声称某一个 `.node` 的 C 静态变量是进程级唯一登记。
- 不声称 `Symbol.for` 是跨 Worker 的进程级登记。
- 不声称 `gettid() == getpid()` 足以认证官方模块身份。
- 不声称固定协议 tag `0x43574D31` 或相等的 `sizeof(pthread_mutex_t)` 已经证明两份二进制配套或 mutex 布局兼容。
- 不声称配套 Build ID 匹配是形式化的 ABI 证明。
- 不声称仅 realpath 加两次内容哈希已经闭合 Prepare / Activate TOCTOU。
- 不声称同 UID 无法 `pidfd_getfd(2)`。
- 不声称 `pthread_mutex_clocklock` 可以使用 `CLOCK_BOOTTIME`。
- 不声称 JavaScript 原子、Promise、本地 mutex 或 `pidfd poll` 等价于方案 B。
- 不声称 OpenBot 官方服务已经存在，或可以用本地默认值打通生产装配。
- 不声称事实 B 可证明，或 robust list 损坏时内核仍会发出 `FUTEX_OWNER_DIED`。
- 不声称当前源码树已经关闭环境驱动的公开建立路径。
- 不声称 CI 已通过，或 Authority 已经在仓库中实现。

---

## 14. GitHub 基线核验与结论

本轮撰写时重新核对的 GitHub / 工作区事实如下。本轮**没有**创建新的 git 提交，也没有推送。

- 仓库：`https://github.com/flykingvip-cloud/cogniweave`
- PR #2：`https://github.com/flykingvip-cloud/cogniweave/pull/2`，状态仍为 OPEN、未合并
- 工作分支：`cw-09-02-trusted-actor-binding`
- PR 头 / 工作区 HEAD：`4824fc00f7a0c86c7eb47236c33280c8d2622480`
- 该提交的父提交：`96f568b8caa32ed304dcb990406175ac7043ab73`
- PR 基分支 `cw-09-01-canonical-scope-auth`：`8c758b9207289f7fd4338ffda004bbd44da03857`
- `origin/main`：`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`
- 运行时 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`；其后直至 HEAD 的提交均为文档-only
- 第九轮文档哈希未变：`4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`
- 第八轮文档哈希未变：`a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`
- 第七轮文档哈希未变：`0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`
- 第六轮文档哈希未变：`40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`

本轮状态见文首标记：第十轮登记认领与配套构建身份订正已提交，待独立审查。本轮完成仍然不是设计批准，也不是实现授权，也不是验收。下一步实现仍须在独立审查本文件之后，另行给出明确授权。
