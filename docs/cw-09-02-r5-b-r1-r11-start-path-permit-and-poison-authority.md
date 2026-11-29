# CW-09-02-R5-B-R1-R11 Bootstrap Authority Start-Path Permit 身份绑定、失败投毒写权限与共享原子 ABI 订正（第十二轮）

状态：TWELFTH-ROUND START-PATH PERMIT AND POISON AUTHORITY CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第十一轮认领发布顺序、失败投毒语义与快照 ABI 订正的后续设计订正，覆盖失败投毒的执行进程绑定、start-path permit 的身份绑定与一次性消费、`PUB_IN_PROGRESS` 并发读者的可观察语义，以及共享映射上 `_Atomic uint32_t` 的初始化与进程共享 ABI 契约。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第十一轮、第十轮、第九轮、第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第十一轮文档仍是先前设计草稿，本文件对其进行订正，但并不因此获得批准地位。完成本文档不等于设计批准，也不等于实现授权，也不等于实现或 CI 验收。第十二轮文档完成后，必须重新进行独立设计审查。只有独立审查明确批准本修订，并且另行取得明确的实现授权，才允许进入实现阶段。在此之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建提交或推送、不得合并 PR #2、不得开始 CW-09-03。

撰写时间：2026-11-29 15:00 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。

工作区 HEAD：`dee70aa24aaaa804d7f1f35e338ecc345a7da51f`（`cw-09-02-trusted-actor-binding`；其父提交为 `2c97f17d1e814661e1ff56a30bd0ef1750e51370`）。运行时/实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `dee70aa` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`、`04f2ff1`、`96f568b`、`4824fc0`、`2c97f17`、`dee70aa`）均为文档-only 文件，**不得被当作已经实现 Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化、进程级原生登记、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit 身份分离，或本轮所述的共享原子 ABI 订正**。PR #2 仍为 OPEN、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本文件只存在于本地工作区，**本轮不创建提交、不推送、不合并、不改 main**。

前序文档（本轮不修改、不覆盖、不删除；除下文明确订正的条款外，不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r10-claim-publication-and-snapshot-abi.md`（第十一轮认领发布顺序、失败投毒语义与快照 ABI 订正；提交 `dee70aa24aaaa804d7f1f35e338ecc345a7da51f`；SHA-256 `7e377647499bee46832f2938af4e4411d0634a6ff18cc1f098ed308daae655c4`，1027 行，145651 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r9-registry-claim-and-build-identity.md`（第十轮登记认领与配套构建身份订正；提交 `2c97f17d1e814661e1ff56a30bd0ef1750e51370`；SHA-256 `4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`，827 行，110720 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r8-native-mutex-mapping-and-state-correction.md`（第九轮原生互斥量映射与进程信任状态订正；提交 `4824fc00f7a0c86c7eb47236c33280c8d2622480`；SHA-256 `4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`，813 行，96925 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r7-protocol-consistency-correction.md`（第八轮协议一致性订正；提交 `96f568b8caa32ed304dcb990406175ac7043ab73`；SHA-256 `a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`，839 行，97317 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r6-source-code-gap-closure.md`（第七轮源码缺口闭合设计；提交 `04f2ff159281d51979d2dc95ecf477b3a5a37e41`；SHA-256 `0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`，756 行，94242 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`（第六轮威胁模型；提交 `eb82ed8139d570cdc2e48dfa23faf05d7397b1e3`；SHA-256 `40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`，3015 行，370466 字节）。本轮撰写前已重新散列，哈希未变。
- 更早的 r1-r4 文件保持原位。未跟踪的本地残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 本轮不上传、不删改，也不当作有效设计的一部分。

本文件可以独立阅读，不要求审查者同时打开第十一轮全文。已锁定且本轮**不重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）——唯一线性化点仍是启动器在已经发送合法 COMMIT、并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的所有者线程 `T_owner`，对进程共享健壮提交权互斥量执行成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）；不得退回 poll+CAS 或 ADR-BA-17 已拒绝的线性化方案 A；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意 preload 由启动器在 exec 边界剥离（ADR-BA-08）；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`；授权交集仍为 User ∩ Agent ∩ Tenant ∩ Resource Policy；默认拒绝，不得降级为调用方注入；`CLOCK_BOOTTIME` 仍是 Authority 时效时钟，互斥量等待仍使用 `CLOCK_MONOTONIC` 有界切片（ADR-BA-16、ADR-BA-21）；`AUTHORITY_INSTANCE_BOUND` 是一次性绑定 / 防重放标记，与事实 A 之后的提交观察不是同一件事（ADR-BA-28）；`COMMITTED_UNCONSUMED` 是终态，定义为事实 A 已成立、但原 Child 没有成功完成生产身份建立，不限于观察前退出，不可重放、不可转让（ADR-BA-20、ADR-BA-28）；互斥量 memfd 继续使用第九轮封印方案 A，不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`，最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`（ADR-BA-27）；元数据 memfd 继续独立使用 `F_SEAL_WRITE` 与 `F_SEAL_SEAL`；进程级唯一登记必须是启动器创建的未链接匿名 memfd，经固定继承 FD 4 交付，不得退回某一个 `.node` 的 C 静态存储，不得把固定 `/dev/shm` 路径或可被同 UID 抢注的名称当作信任根（ADR-BA-26）；`F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不提供内容完整性；不得把可变 PTR memfd 描述为不可篡改或具有内容完整性；环境变量不得建立生产身份；不得扩大 Linux、架构或 glibc 支持范围；musl 及其它 libc 不得被声称支持。不得声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。第十轮与第十一轮已经锁定、本轮**继续保持**的约束还包括：PTR 认领必须使用唯一的 32 位原子认领 / 发布字（`_Atomic uint32_t` 与 C11 / GCC `atomic_compare_exchange_strong`），按 `PUB_PACK` 打包认领视图与生命周期视图，不得退回登记用 `pthread_mutex_t`，也不得引入并列的第二认领原语或第二共享生命周期发布字；官方认领的最终发布点仍是一次 CAS `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED`；正常认领 CAS 与失败投毒 CAS 保持分离；投毒成功后不可恢复、不可重新认领；非官方 addon 永远不得执行失败投毒；官方主线程、官方主 isolate 与官方 addon 必须同时成立，`gettid() == getpid()` 只作 Worker 排除；固定 `0x43574D31` 仅保留为协议版本标签，配套证明是同一构建清单的 SHA-256 Build ID；Build ID 匹配不是形式化 ABI 证明；Prepare / Activate 必须以已经加载的官方模块对象为模块真源，并以规范私有快照为配置真源——私有闭包中的 CDE 字节副本、私有 SHA-256 摘要与 Activate 前复核，不得导出 backing memory，不得把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 单独当成底层字节不可变；目标架构上的官方认领字必须经编译期与发布门禁证明为 lock-free，禁止静默回退到带隐藏锁的 libatomic。

本轮订正的核心是：撤回第十一轮 §2.4.1 中“PID / starttime / boot_id 不匹配但定位字段完好时仍允许失败投毒”的规则，把原始启动器绑定 Child 的进程身份（当前 PID、starttime、boot_id 必须与绑定头一致）收束为任何 PTR 状态写入——包括正常认领 CAS、失败投毒 CAS、胜者自关闭 CAS、身份字段写入与任何其它发布字或认领区写入——的强制前提；重新定义 start-path permit，使官方模块身份、官方启动路径身份、原始 Child 进程身份、permit 的一次性消费、正常认领资格、失败投毒资格与 Production Authority 建立资格彼此不得替代，并把一次性消费收束为对既有唯一 `claim_word` 的成功 CAS，而不是“permit 非零”“本地 C 静态布尔值”或“cmdline 看起来正确”；把 `PUB_IN_PROGRESS` 的 official-start 单次验证与其它并发读者的有界等待拆开，禁止并发读者依赖没有定义同步来源的“官方初始化是否已经返回”标志；并在不改变唯一 `_Atomic uint32_t` 方案的前提下，补足启动器对共享映射中原子对象的正式初始化、可见性契约与跨执行上下文测试，同时明确：不得把 ISO C11 对线程原子的描述扩大为对任意进程共享场景的无条件保证。

ADR-BA-01 至 ADR-BA-38 保持编号与已锁定约束。本轮新增 ADR-BA-39 至 ADR-BA-42，只记录本轮必须作出的一致性订正及其与既有 ADR 的关系，不废止既有编号。凡须对 ADR-BA-31、ADR-BA-35、ADR-BA-36、ADR-BA-37 作有限度修订的条款，均在第 10 节列出原条款、冲突、修订原因与影响，不得静默覆盖。凡与本轮明确订正条款冲突的第十一轮、第十轮、第九轮、第八轮、第七轮或第六轮机制性措辞，以本文件第 1–4 节与 ADR-BA-39～42 以及第 10 节的有限度修订为准；未订正部分仍以第六轮锁定语义、第七轮源码映射、第八轮已采纳的可实现订正、第九轮封印方案 A、状态机与 Prepare / Activate 副作用门禁，第十轮唯一原子认领原语、官方身份、配套 Build ID、已加载模块对象真源与 PTR 字段权限，以及第十一轮单一原子发布对象、失败投毒与正常认领分离、非官方 addon 禁止投毒、lock-free 门禁与规范私有快照为准。

---

## 0. 基线、范围与对第十一轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `dee70aa` 所包含的运行时 tip `42a387a` 源码。`dee70aa` 只新增第十一轮文档，没有改变运行时。主要被核对象与第十一轮 §0.1 / 第十轮 §0.1 / 第九轮 §0.1 / 第八轮 §0.1 / 第七轮 §1 一致，抽查行号在本轮撰写时仍然成立：

- `src/auth/process-trust.ts`：`captureEnvironmentClaim()` 第 154 行；`frozenEnvironmentClaim` / `snapshot` 约第 237–239 行；`applyOfficialProductionTrustEstablishment()` 第 356 行。
- `src/auth/production-bootstrap.ts`：`createRealProductionPrincipalProvider()` 第 330 行；`bootstrapProductionTrustedRuntime()` 第 431 行，并于第 436 行调用 `applyOfficialProductionTrustEstablishment()`。
- `src/index.ts`：公开导出 `bootstrapProductionTrustedRuntime` 第 481 行。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把生产信任标记置为已建立，并且该路径仍以进程启动时冻结的环境声明为输入。**环境变量不得建立生产身份。** 这是既有源码级 P0 缺口，不是本轮已经闭合的性质，也不是第十一轮或更早文档已经在树中修好的实现。必须在后续获得单独实现授权的阶段修复，并接受独立审查。当前树中亦不存在官方启动器、Child 侧 N-API、互斥量 memfd、PTR memfd、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限或 start-path permit 实现。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增或修改 C / C++ / N-API 原生实现，不修改第十一轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建 git 提交、分支、推送或合并，不开始 CW-09-03，不声称实现或 CI 验收，不创建或修改 GitHub Issue，不提交 PR Review 或评论。本文件不得被提交或推送，除非另有明确安排。

### 0.3 对第十一轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回或修订的第十一轮主张。未列入的第十一轮可实现订正——包括唯一 `_Atomic uint32_t` 发布字与 `PUB_PACK` 打包、最终发布点 `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED`、正常认领 CAS 与失败投毒 CAS 分离、投毒成功后不可恢复、非官方 addon 永远不得投毒、目标架构 lock-free 门禁、规范私有快照，以及第十轮官方主线程 / 主 isolate / 官方 addon 同时成立、`gettid() == getpid()` 仅作 Worker 排除、配套 Build ID 为构建清单 SHA-256、固定 `0x43574D31` 只作协议标签、Prepare / Activate 以已加载模块对象为模块真源、PTR 字段写入权限与三条 memfd 的 ABI 边界，以及第九轮封印方案 A、未链接 PTR memfd 经固定 FD 4 交付、`AUTHORITY_INSTANCE_BOUND` 与提交观察的拆分、`COMMITTED_UNCONSUMED` 作为“事实 A 已立但原 Child 未成功完成生产身份建立”的终态、方案 B 唯一线性化点——均予保留，并按本表作必要的精确化。

| 第十一轮位置 | 第十一轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §2.4.1，以及 §2.4 表对“定位字段完好”的引用、§1.3 步骤 3 末句、§2.2 投毒前提、§2.6 审计原因分类中的“绑定身份不匹配”、ADR-BA-36 | pid / starttime / `boot_id` 不匹配属于“不是本启动器绑定的 Child”，官方路径必须失败关闭；**若定位字段完好，允许投毒**，以免同一错误进程中的另一份模块再去认领 | **撤回“绑定失败仍可投毒”。** 当前进程 PID 必须等于 `expected_pid`，当前进程 starttime 必须等于 `expected_starttime`，当前进程 `boot_id` 必须等于启动器绑定头中的 `boot_id`。任一条件失败，必须禁止正常认领 CAS、禁止失败投毒 CAS，并禁止任何其它 PTR 状态写入。不得把 PID 不匹配解释为“官方启动失败，因此允许投毒”。Build ID / 架构 / glibc 不匹配只有在原始启动器绑定 Child 已经得到验证、且其余投毒授权条件成立时才允许考虑投毒。对经 `pidfd_getfd(2)` 复制 FD 4 的另一进程，协议合规路径因进程绑定失败而不得修改原 Child 的发布字；不得声称同 UID `pidfd_getfd(2)` 的原始写入风险已经整体闭合 | §1，ADR-BA-39；对 ADR-BA-36 的有限度修订 |
| §2.3，以及 §1.7“官方 addon”、§2.2 执行者行、ADR-BA-31 / ADR-BA-36 中以 start-path permit 识别官方路径的句子 | 以“执行中的代码是官方 Child N-API 映像中的官方初始化例程（即使 Build ID 不一致，它仍然是官方代码）”、`/proc/self/cmdline`、主线程、首次 C 初始化、以及 `start_path_permit` 非全零并绑定本地 C 静态已消费标志，作为失败投毒授权的合取条件 | **重新定义并拆分身份与资格。** 上述条件不得全部等同于不可伪造的官方模块身份凭证。“permit 非零”“本地 C 静态布尔值”或“cmdline 看起来正确”都不得单独写成官方身份认证。官方模块身份、官方启动路径身份、原始 Child 进程身份、start-path permit 的一次性消费、正常认领资格、失败投毒资格、Production Authority 建立资格必须区分，不得互相替代。Build ID 不匹配时不得再宣称该映像仍是“官方模块”。一次性消费必须是对既有唯一 `claim_word` 的成功 CAS（正常认领或投毒，期望值均为 `PUB_UNCLAIMED`），不得引入第二个共享认领字、第二个认领互斥量或与方案 B 冲突的线性化点。现有 Linux 原语无法可靠证明的身份事实必须明确标为未解决 | §2，ADR-BA-40 |
| §1.5 中间态表将 `PUB_IN_PROGRESS` 按“官方 addon 的 C 初始化尚未返回 / 已经返回”分类，以及读者规则第 3 项要求并发读者在“初始化尚未返回”时等待 | 把“官方初始化是否已经返回”当作并发读者可观察的分类条件 | **拆开 official-start 与其它并发读者。** official-start 以自己发起的同步 addon 加载返回为同步来源，返回后只做一次获取加载、不得等待。其它并发读者只能观察发布字以及任何已经定义且已同步的协议信号，不得被要求依赖没有定义同步来源的“官方初始化是否已经返回”标志。并发读者对 `PUB_IN_PROGRESS` 使用编译期有界等待；超时后只做本地失败关闭，不得修改共享发布字。不得新增共享生命周期字来解决观察问题 | §3，ADR-BA-41；对 ADR-BA-35 的有限度修订 |
| §3，以及 §1.3 步骤 1 中“`claim_word` 置为 `PUB_UNCLAIMED`”、ADR-BA-37 | 正确锁定了 `sizeof` / 对齐 / `atomic_is_lock_free()` / 编译期拒绝 / 禁止 libatomic 隐藏锁与生成代码门禁，但未给出启动器对共享映射中原子对象的正式初始化方式，也未把 fork / exec / 重新 mmap / Child 读取 / CAS 之间的可见性写成完整 ABI 契约；测试仍偏重单进程线程与构建期检查 | **补足共享原子 ABI 契约。** 启动器必须在 `fork` 之前对 `claim_word` 做正式原子对象初始化；Child 重新 `mmap` 之后不得再次 `atomic_init`。必须写明布局、宽度、对齐、初始化与可见性。生成代码门禁与跨执行上下文测试必须覆盖真实 `MAP_SHARED` 映射，而不只是单进程线程测试。不得把 ISO C11 对线程原子的描述扩大为对任意进程共享场景的无条件保证；必须明确本协议依赖的 Linux / 编译器 / 架构实现契约 | §4，ADR-BA-42；对 ADR-BA-37 的有限度修订 |
| §1.3 布局 192–255 仍为头保留零 | 160–191 已分配给 `start_path_permit`，192–255 保持保留零 | **在尚未落地的 ABI version 1 中，把 192–207 分配给启动器写入的指定映像身份字段**（`expected_module_st_dev`、`expected_module_st_ino`），208–255 仍为保留零。这不是第二认领原语，只用于把“本启动指定的官方 Child N-API 文件”从“Build ID 配对”和“cmdline 外观”中分离出来 | §2.3，§1 对布局的有限度修订 |

第十一轮对第十轮的订正，除上表直接修订者外全部保留。第十轮对第九轮的订正、第九轮对第八轮的订正、第八轮对第七轮的订正、第七轮 §1 的当前源码发现、§3 对现有文件的映射、§6 公开 API 允许/禁止清单，以及“不得用内存默认或调用方注入填补 OpenBot 硬失败”的边界，除上表与第 5、6 节必需的增补外全部保留。

### 0.4 目标架构一致性（对应第十一轮 §0.4，仅记录本轮差额）

第十一轮对第十轮目标架构的四处追加修正全部保持：官方认领的最终发布必须通过单一原子发布对象完成；失败投毒 CAS 与正常认领 CAS 分离，且非官方 addon 永远不得投毒；目标架构上的 32 位认领字必须在官方构建中被证明为 lock-free；配置快照必须是规范私有快照。第十轮对第九轮、第九轮对第八轮的一致性修正同样全部保持。本轮只作四处追加修正：

1. 任何 PTR 状态写入都必须先验证原始启动器绑定 Child 的进程身份。PID / starttime / `boot_id` 任一不匹配，不得认领、不得投毒、不得写入发布字或认领区。
2. start-path permit 的一次性消费是对唯一 `claim_word` 从 `PUB_UNCLAIMED` 出发的成功 CAS。官方模块身份不得在 Build ID 不匹配时被宣称成立。七类身份 / 资格不得互相替代。
3. 并发读者观察 `PUB_IN_PROGRESS` 时，只依据发布字与已定义的同步信号做有界等待；超时后本地失败关闭且不得修改该字。official-start 以自己的同步加载返回为同步来源，只做一次获取加载。
4. 启动器必须对共享映射中的 `claim_word` 做正式原子初始化；跨进程可见性依赖本文件写明的 Linux / 编译器 / 架构实现契约，而不是把 ISO C11 线程原子条款无条件外推。

---

## 1. P0-01 收紧失败投毒的执行进程绑定

### 1.1 第十一轮 §2.4.1 的问题

第十一轮 §2.4.1 在正确要求“pid / starttime / `boot_id` 不匹配属于不是本启动器绑定的 Child，官方路径必须失败关闭”之后，又写：若定位字段完好，允许投毒，以免同一错误进程中的另一份模块再去认领。该例外把进程绑定失败解释成了一种“官方启动失败”，并赋予此时仍可执行失败投毒 CAS 的写权限。

这一例外必须撤回，理由如下：

1. 失败投毒 CAS 是对共享发布字的状态写入。若执行进程不是原始启动器绑定的 Child，这次写入改写的是**原 Child 的** PTR，而不是“本错误进程自己的”登记。
2. 同 UID 下，另一进程可以通过 `pidfd_getfd(2)` 复制 FD 4 并建立可写 `MAP_SHARED` 映射。若协议仍允许“定位字段完好即可投毒”，则一份在错误进程中运行、但声称持有 start-path permit 的路径，可能按协议把原 Child 的 `claim_word` 改为 `PUB_FAILED_CLOSED`。即便于该路径并非官方代码，第十一轮把“绑定失败 + 定位完好”写成允许投毒，也会把错误进程的写权限正当化。
3. “以免同一错误进程中的另一份模块再去认领”不能成为向原 Child 的共享字写入的理由。错误进程本来就不是绑定 Child；它既不应认领，也不应投毒。
4. 不得把 PID 不匹配解释为“官方启动失败，因此允许投毒”。官方启动失败只在**已经验证当前进程就是原始绑定 Child** 之后，才可能进入第 1.5 节的投毒授权集合。

本轮锁定：进程绑定是写权限的前提，不是投毒的替代理由。

### 1.2 强制进程绑定条件

任何协议合规路径在对 PTR 做正常认领 CAS、失败投毒 CAS、胜者发布前自关闭 CAS、官方持有者后续转换、认领区身份字段写入，或任何其它 PTR 状态写入之前，必须先完成下列核对。缺一不可。任一失败，必须立即本地失败关闭，并且：

- 禁止正常认领 CAS；
- 禁止失败投毒 CAS；
- 禁止胜者自关闭 CAS 与任何后续转换；
- 禁止写入 `claimer_pid` 等认领区身份字段；
- 禁止写入绑定头、保留区或发布字的任何其它字段。

强制条件：

1. **当前进程 PID 必须与 `expected_pid` 一致。** `expected_pid` 由启动器在 `fork` 之后、允许 `exec` 之前写入绑定头偏移 80。比较对象是 `getpid()` 的返回值（本 PID 命名空间中的 TGID）。
2. **当前进程 starttime 必须与 `expected_starttime` 一致。** `expected_starttime` 由启动器在同一窗口从 `/proc/<child>/stat` 写入偏移 88。比较对象是当前进程 `/proc/self/stat` 的 `starttime` 字段，必须按同一解析规则逐字段相等。
3. **当前进程 `boot_id` 必须与启动器绑定头中的 `boot_id` 一致。** `boot_id` 由启动器写入偏移 96，来源为 `/proc/sys/kernel/random/boot_id` 的 16 字节 UUID 表示。比较对象是当前进程读到的同一文件的 16 字节表示，必须逐字节相等。

这三项必须在对 `bind_state` 的 `memory_order_acquire` 加载已经得到 `REG_BIND_RESERVED_FOR_PID`、并且第 1.4 节所述定位字段完好之后进行。`bind_state` 不是 `REG_BIND_RESERVED_FOR_PID`，或定位字段不可信时，同样禁止任何 PTR 状态写入；不得“先投毒再判断绑定”。

PID 单独相等不是充分条件。PID 在同一启动周期内可能被复用；`expected_starttime` 与 `boot_id` 用于排除“另一个进程重用了该 PID”以及“另一次启动的 boot”。三项同时成立，才证明：**当前进程是本启动器在本次启动实例 `S` 中派生并写入绑定头的那一个原始 Child**。这是**原始 Child 进程身份**，不是官方模块身份，不是 Production Authority，也不是 start-path permit 本身。

### 1.3 对经 `pidfd_getfd(2)` 复制 FD 4 的另一进程

若另一进程通过 `pidfd_getfd(2)`（或具备等价凭据的 FD 盗取）获得原 Child 的 FD 4，并建立 `MAP_SHARED` 映射：

1. 该进程的 `getpid()` 不等于绑定头中的 `expected_pid`，或其 `/proc/self/stat` 的 `starttime` 不等于 `expected_starttime`，或（在跨启动的假设下）`boot_id` 不相等。因此第 1.2 节绑定条件失败。
2. 任何**协议合规**的认领 CAS、失败投毒 CAS 或其它 PTR 状态写入都必须被拒绝。测试 BIND-05 必须用显式步骤构造该复制，并断言协议路径失败、共享发布字不被该协议路径修改，且无 HELLO / 生产身份 / SQL / Store / migration / journal / listen 副作用。
3. **不得把上述第 2 项写成：另一进程不可能改写该 memfd。** 封印方案 A 下 PTR memfd 没有 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`。同 UID 的恶意对等进程在已经持有可写映射时，仍可对偏移 256 做普通存储或非协议 CAS。这与第 8 节第 16、19 项是同一类残留：**同 UID `pidfd_getfd(2)` 风险未整体闭合**；本轮只闭合“协议把绑定失败当成投毒许可”这一设计错误，不声称已解决原始写入能力。

若某一更强的性质——例如“任何同 UID 对等进程都无法改写原 Child 的发布字”——在现有 Linux 原语与既定封印方案 A 下无法证明，必须保持为未解决，不得用“进程绑定已经强制”这类命名掩盖。

### 1.4 定位字段完好（保持并精确化）

**定位字段完好** 仍指同时成立：FD 4 是长度为 4096 的 memfd；封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`；`magic`、`abi_version == 1`、`region_kind == 3`、`claim_word_offset == 256`、`region_size == 4096`；384–511 与 512–4095 及头保留区符合本文件（本轮对 192–207 的分配见第 2.3 节；208–255 仍须为零）；`bind_state` 的获取加载为 `REG_BIND_RESERVED_FOR_PID`。

定位字段不可信时：禁止正常认领 CAS，禁止失败投毒 CAS，禁止任何其它 PTR 状态写入。不得向一个不可信偏移执行 CAS。本项与第 1.2 节是合取关系：定位完好不能豁免进程绑定；进程绑定成立也不能在头已损坏时向猜测偏移写入。

### 1.5 失败投毒的精确授权条件、禁止条件、竞争表与终态

失败投毒 CAS 的操作数保持第十一轮：期望值 `PUB_UNCLAIMED`，目标值 `PUB_FAILED_CLOSED`，内存序成功 `acq_rel` / 失败 `acquire`。它仍不是正常认领 CAS 的参数化形式。非官方 addon 永远不得执行该 CAS。

**授权条件（必须全部成立，才允许执行一次失败投毒 CAS）：**

1. 定位字段完好（第 1.4 节）。
2. 原始 Child 进程身份成立（第 1.2 节）：当前 PID、starttime、`boot_id` 均与绑定头一致。这是本轮新增的、不可豁免的写权限前提。
3. 官方启动路径身份成立（第 2.4 节），且本次执行是 official-start 发起的、该指定映像的首次 C 初始化，位于官方主线程与官方主 isolate。
4. 指定映像身份成立（第 2.3 节）：已经加载的 `.node` 的 `st_dev` / `st_ino` 与启动器写入的 `expected_module_st_dev` / `expected_module_st_ino` 一致。这只证明“加载的是本启动指定的那一个文件”，**在配套 Build ID 不匹配时，不得被写成官方模块身份已经成立**。
5. 发布字当前为 `PUB_UNCLAIMED`。成功的投毒 CAS 本身就是本启动实例 start-path permit 的一次性消费（第 2.5 节）。不得对 `start_path_permit` 字节做 CAS，不得引入第二共享认领字。
6. 错误类型属于下列允许投毒的集合之一，并且是在第 2–4 项已经成立之后才判定的：
   - 配套 Build ID 不匹配；
   - 架构不匹配（`arch_id` 与本映像不一致）；
   - glibc 主次版本不匹配（头字段、`__GLIBC__` / `__GLIBC_MINOR__` 与 `gnu_get_libc_version()` 未精确相等）。
7. 执行者不是非官方 addon。非官方 addon 即使读到 permit 字节、即使进程绑定碰巧成立，也永远不得投毒。

**禁止条件（出现任一项即不得投毒，也不得改做正常认领，除非另有明确允许的正常认领资格——而本列各项本身已排除正常认领）：**

| 条件 | 禁止的写入 | 终态 / 行为 |
|---|---|---|
| PID 与 `expected_pid` 不一致 | 认领、投毒、任何其它 PTR 状态写入 | 本地失败关闭；发布字保持原状（通常仍为 `PUB_UNCLAIMED`，除非原 Child 自己已写入） |
| starttime 与 `expected_starttime` 不一致 | 同上 | 同上 |
| `boot_id` 与绑定头不一致 | 同上 | 同上 |
| 定位字段不可信或 `bind_state` 不是 `REG_BIND_RESERVED_FOR_PID` | 同上 | 不得向猜测偏移做 CAS |
| 非官方 addon，或未建立官方启动路径身份 | 认领、投毒 | 只许本地失败关闭；不得因“读到 permit 非零”而写入 |
| 指定映像身份不成立（已加载 inode 与启动器记录不一致） | 认领、投毒、任何其它 PTR 状态写入 | 本地失败关闭；official-start 不得再加载另一份原生模块或发送 HELLO。发布字可能仍为 `PUB_UNCLAIMED`，该残留见第 2.7 节 |
| Worker isolate、同一模块重入、子进程、第二份 `.node` 副本试图再次消费 | 认领、投毒 | 见第 2.6 节；不得再次消费 |
| 发布字已是 `PUB_IN_PROGRESS`、`PUB_OFFICIAL_RESERVED` 或任何更后状态，或已是 `PUB_FAILED_CLOSED` | 投毒不得覆盖 | 按第 1.6 节竞争表 |
| 错误并不在允许投毒的集合中，或官方模块身份、Build ID / 架构 / glibc 均已匹配（此时只走正常认领，不得“顺便投毒”） | 不得无故投毒 | 匹配时若其它正常认领条件也成立，只许正常认领 CAS |

Build ID、架构或 glibc 不匹配时，官方路径**不得**先做正常认领 CAS 再“改判”失败。它必须跳过正常认领，只在上述授权条件全部成立且字仍为 `PUB_UNCLAIMED` 时尝试一次投毒。

### 1.6 投毒与合法认领并发的唯一胜者规则（保持并加上进程绑定）

唯一线性化点仍是方案 B 的提交权解锁，本节不把它改成 poll+CAS。本节只约束对唯一发布字的 CAS 竞争。硬件对这一个 `_Atomic uint32_t` 的成功 CAS 给出唯一胜者。进入任一 CAS 之前，执行者必须已经通过第 1.2 节进程绑定；绑定失败的一方根本不得发出 CAS，因此也不进入下表的竞争。

| 观察到的当前状态 | 失败投毒 CAS | 正常认领 CAS | 锁定规则 |
|---|---|---|---|
| 双方都从 `PUB_UNCLAIMED` 竞争，且双方均已通过进程绑定与各自的授权条件 | 成功则字成为 `PUB_FAILED_CLOSED` | 成功则字成为 `PUB_IN_PROGRESS` | 恰好一个成功。若投毒成功，合法认领失败，此后不得再认领。若合法认领成功，投毒失败，投毒方不得覆盖 `PUB_IN_PROGRESS`，只许按第 3 节观察并在必要时本地失败关闭 |
| 已经是 `PUB_IN_PROGRESS` | 必须失败。投毒的期望值只是 `PUB_UNCLAIMED` | 后来者的正常认领必须失败 | 不得把他人的 `PUB_IN_PROGRESS` 投毒为 `PUB_FAILED_CLOSED`。只有已经赢得该 `PUB_IN_PROGRESS`、且进程绑定仍然成立的官方胜者，才可以在发布前自身失败时做自关闭 CAS |
| 已经是 `PUB_OFFICIAL_RESERVED`（或更后的官方已发布状态） | 必须失败，不得覆盖 | 必须失败 | 已发布的官方认领不被投毒撤销 |
| 已经是 `PUB_FAILED_CLOSED` | 必须失败 | 必须失败 | 终态。任何其它 addon 都不得恢复或重新认领 |
| 已经是 `PUB_OFFICIAL_FAILED` 或 `PUB_COMMITTED_UNCONSUMED` | 必须失败 | 必须失败 | 同样是不可恢复终态 |
| 一方未通过进程绑定 | 该方不得发出 CAS | 该方不得发出 CAS | 不构成竞争者。另一边若在原 Child 内且授权条件成立，按其余行处理 |

### 1.7 投毒成功后的终态与审计

投毒 CAS 成功之后：

- 发布字的终态必须是 `PUB_FAILED_CLOSED`（`CLAIM_FAILED_CLOSED` + `REG_LIFE_FAILED_CLOSED`）。
- 官方路径必须失败关闭，不得发送 HELLO，不得进入提交观察成功路径，不得写入生产身份。
- 任何其它 addon——无论官方副本还是非官方副本——都不得把该字恢复为 `PUB_UNCLAIMED`，不得执行正常认领 CAS，不得再次投毒“纠正”该状态。
- 审计必须记录这是官方启动路径在原始绑定 Child 内的失败投毒，并记录原因分类（`paired_build_id_mismatch`、架构不匹配或 glibc 不匹配）。审计不得把投毒写成一次成功的官方认领，也不得把“进程绑定失败”写成投毒原因——绑定失败根本不应产生投毒。
- 启动器在事实 A 尚未成立时把该 Child 视为 `ABORTED`，不得解锁。

第十一轮 §2.6 把“绑定身份不匹配”列为可记录的投毒原因，由本段撤回。

### 1.8 对第十一轮 §1.3 步骤 3、§1.4、§1.8 的一致性订正

- §1.3 步骤 3 中“pid / starttime / `boot_id` 与 `/proc/self` 不一致：该模块不得进入正常认领 CAS”必须补上：也不得进入失败投毒 CAS，不得做任何其它 PTR 状态写入。第十一轮同步把“定位字段损坏则不得投毒”与“绑定失败但定位完好则可投毒”并排的实质，以本文件第 1 节为准。
- §1.4 合法 CAS 表的“谁可以执行”列，对正常认领、失败投毒、胜者自关闭与官方持有者后续转换，均增加“当前进程必须通过第 1.2 节进程绑定”这一前提。
- §1.8 中“FD 4 缺失或不是本启动器对象、pid 不匹配：失败关闭且不得投毒”扩展为：pid、starttime 或 `boot_id` 任一不匹配，失败关闭，不得投毒，不得做任何其它 PTR 状态写入。

---

## 2. P1-01 重新定义 start-path permit 的身份绑定与消费

### 2.1 第十一轮 §2.3 的问题

第十一轮 §2.3 用五项合取条件识别“持有 start-path permit 的官方路径”：执行中的代码是官方 Child N-API 映像中的官方初始化例程（并写明“即使配套 Build ID 不一致，它仍然是官方代码”）、`/proc/self/cmdline` 表明官方 Node 正在执行钉死的 `official-start`、官方主线程、本共享对象实例的首次 C 初始化，以及 `start_path_permit` 非全零并与本地 C 静态已消费标志绑定。

这些条件回答的问题并不相同，却被写在同一张“官方路径”清单里，容易被读成不可伪造的官方模块身份凭证。具体缺口：

1. 配套 Build ID 不匹配时，不能再主张“它仍然是官方代码 / 官方模块”。Build ID 是本协议中把启动器与 Child N-API 配对的指定证据；不相等意味着**官方模块身份尚未成立**，而不是“官方模块遇到了配对错误但仍是官方模块”。
2. “permit 非零”“本地 C 静态布尔值”“cmdline 看起来正确”每一项单独都不够，合在一起也不构成不可伪造的模块身份证明。cmdline 可被非官方父进程模仿；permit 字节对任何持有 FD 4 映射的读者可见，可见性不是授权；C 静态标志只属于单个 `.node` 实例的本地缓存。
3. 未说明 permit 的创建者、持有者、消费者、验证者、生命周期与失效条件，也未把一次性消费绑定到既有唯一发布字的 CAS 上，存在被读成“再对 permit 本身做 CAS”或“本地布尔值即已消费”的风险。
4. 未充分说明如何阻止第二份 `.node`、不同 inode 的复制文件、Worker isolate、重入或子进程重复消费 permit。

本轮把七类概念拆开，并锁定消费点。不引入第二个共享认领字、第二个认领互斥量，也不把方案 B 改为 poll+CAS。

### 2.2 七类概念，不得互相替代

| 概念 | 定义 | 证明什么 | 不证明什么 |
|---|---|---|---|
| **官方模块身份** | 当前已经加载、正在执行初始化的映像，就是本次启动器为本次启动指定的、且与启动器配套的官方 Child N-API 映像 | 指定映像身份成立，并且本映像嵌入的配套 Build ID 与绑定头中启动器写入的值逐字节相等，并且架构 / glibc 核对应成立 | 不证明 Production Authority，不证明事实 A，也不因“看起来像官方源码编译产物”而在 Build ID 不匹配时成立 |
| **官方启动路径身份** | 当前执行处于官方启动器以钉死说明符 `exec` 出的 `official-start` 路径上：官方主线程、官方主 isolate、由 `official-start` 按 pinned 说明符发起的第一次原生加载 | 本次运行是官方启动路径上的首次加载尝试，而不是 Worker、子进程、应用模块或非官方入口 | 不证明加载到的文件就是配套官方映像；cmdline 本身不是不可伪造的模块认证 |
| **原始 Child 进程身份** | 第 1.2 节：当前 PID、starttime、`boot_id` 与绑定头一致 | 当前进程就是本启动器在本次启动实例 `S` 中派生并绑定的那一个 Child | 不证明模块官方，不证明启动路径官方 |
| **start-path permit 的一次性消费** | 在本次启动实例 `S` 中，对唯一 `claim_word` 从 `PUB_UNCLAIMED` 出发的一次成功 CAS（目标为 `PUB_IN_PROGRESS` 或 `PUB_FAILED_CLOSED`） | 本启动实例的许可已被该次 CAS 消费，其它路径不得再从 `PUB_UNCLAIMED` 认领或投毒 | 不单独等于官方模块身份；读到 permit 字节不等于已经消费，也不等于已获授权 |
| **正常认领资格** | 允许执行 `PUB_UNCLAIMED → PUB_IN_PROGRESS` | 必须同时具备：原始 Child 进程身份、官方启动路径身份、官方模块身份（因此 Build ID / 架构 / glibc 必须匹配）、指定映像身份、定位字段完好、lock-free 与对齐核对通过，且 permit 尚未被消费 | 不因持有 permit 或启动路径正确就自动成立 |
| **失败投毒资格** | 允许执行 `PUB_UNCLAIMED → PUB_FAILED_CLOSED` | 必须同时具备第 1.5 节全部授权条件。尤其：原始 Child 进程身份必须已经成立。官方模块身份**不是**投毒资格的组成部分——Build ID 不匹配时官方模块身份恰好不成立，投毒资格若成立，只能来自官方启动路径身份 + 原始 Child 进程身份 + 指定映像身份 + 一次性消费（本次 CAS）+ 允许投毒的错误集合 + 非官方 addon 排除 | 不得把投毒资格写成“尽管不匹配，这仍是官方模块” |
| **Production Authority 建立资格** | 允许在方案 B 线性化之后，由仍存活的原 Child 完成提交观察，并经 Canonical Process Trust Module 写入生产身份 | 必须已经到达 `PUB_OFFICIAL_RESERVED`、通过 official-start 验证、发送合法 HELLO、完成事实 A，并满足第九轮与第十一轮锁定的全部激活条件 | 不得由 permit、cmdline、进程绑定或投毒成功单独构成 |

通过其中任何一项，都不得单独视为其它项已经成立。尤其禁止：用官方启动路径身份代替官方模块身份；用进程绑定代替模块身份；用 permit 非零代替一次性消费；用投毒资格代替 Production Authority；用正常认领资格在 Build ID 不匹配时“降级”为官方模块身份。

### 2.3 指定映像身份，以及官方模块身份如何证明

**指定映像身份** 回答的是：当前已经加载的文件，是不是本次启动器为本启动指定的那一份 Child N-API 路径上的文件。它不回答“这份文件是否与启动器配套”。

在尚未落地的 ABI version 1 中，本轮把第十一轮仍为保留零的 192–207 分配如下（启动器在 `fork` 之后、允许 `exec` 之前写入；一旦允许 `exec`，启动器不得再改；Child 在 `exec` 之后只读）：

| 字段 | 偏移 | 大小 | 写入者 | 说明 |
|---|---|---|---|---|
| `expected_module_st_dev` | 192 | 8 | 启动器 | 启动器对 pinned 官方 Child N-API 文件做 `fstat` 得到的 `st_dev` |
| `expected_module_st_ino` | 200 | 8 | 启动器 | 同一份 `fstat` 得到的 `st_ino` |
| 头保留 | 208 | 48 | 启动器 | 必须为 0 |

若启动器在允许 `exec` 之前无法对 pinned 路径完成 `fstat`，必须拒绝 `exec`，不得用全零或猜测值填充这两项。这是对尚未落地布局的明确冻结修订，实现必须按本表而不是按第十一轮“192–255 全部保留零”编码。`start_path_permit` 仍在 160–191，含义见第 2.5 节。

Child 侧必须用**已经加载的**映像（持有 FD、链接映像或等价的已映射对象，而不是事后重新打开的路径）做 `fstat`，并与这两项比较。路径只用于 official-start 的第一次定位；一旦加载成功，模块文件身份转为已加载对象的 inode / 持有 FD。这与第十一轮 / 第十轮“已加载模块对象为模块真源”一致，本轮不重开。

**官方模块身份** 仅当下列条件同时成立时才算成立：

1. 指定映像身份成立；
2. 本已加载映像嵌入的配套 Build ID 与绑定头 `paired_build_id` 逐字节相等；
3. `arch_id` 与本映像一致，glibc 主次版本精确相等；
4. 第 4 节 lock-free / 对齐运行时核对通过。

配套 Build ID 的生成、嵌入、构建清单输入以及“匹配仍不是形式化 ABI 证明”全部保持第十一轮 §2.8 / 第十轮第 2 节。精确匹配仍然不是内部 mutex 布局的形式化证明，也不是“这就是官方模块”的唯一充分条件——它是官方模块身份的必要配对证据，不是形式化 ABI 证明。

**当 Build ID 不匹配时：** 官方模块身份**不成立**。不得用任何其它证据主张“模块身份仍然可信”或“它仍然是官方模块”。剩余仍可能成立的，只是原始 Child 进程身份、官方启动路径身份、指定映像身份，以及（若第 1.5 节其它条件也成立）失败投毒资格。投毒资格若成立，不得被叙述成官方模块身份的替代证明。

**未解决：** 在现有 Linux 原语下，Child 不能在脱离映像自身嵌入的 Build ID、以及启动器在 `exec` 前对 pinned 路径的 `fstat` 记录的前提下，独立证明“这份已经 `dlopen` 的映像就是官方构建产出的那一份配套二进制”。同一 inode 被原地改写（第十一轮 §8 第 24 项）仍然无法由 inode 比较单独发现。本轮不把指定映像身份写成对该残留的闭合，也不引入文件内容摘要作为已证明的加载后等价性——对已经加载并可能发生重定位的映像做摘要，不是本协议已验证的原语。

### 2.4 官方启动路径身份

官方启动路径身份是关于“这次执行是怎么被启动的”，不是关于“加载的是哪一份配套映像”。它必须同时包含：

1. 当前进程由官方启动器以钉死的绝对路径执行 `exec node dist/official-start.js`（或构建期钉死的等价说明符）而来。内核提供的 `/proc/self/cmdline`（NUL 分隔的 argv）必须与 `exec` 时使用的 pinned 说明符一致。这是启动路径观察，**不是**官方模块认证，也不得单独写成不可伪造的身份凭证。非官方父进程可以模仿 cmdline；没有合法 AUTHORITY 时，公开 API 仍须失败关闭。信任根仍然是 OS / 部署权限下的官方启动器（ADR-BA-02）。
2. 官方主线程：`gettid() == getpid()`，并且认领或投毒 CAS 就在该线程的 C 初始化中执行，不得排到线程池。该比较只是 Worker 排除条件，不得单独作为官方模块身份认证。
3. 官方主 isolate：必须是上述 `exec` 之后 Node 创建的进程主 isolate。识别依据是 N-API 在该 isolate 首次初始化时保存的实例数据指针或等价 cookie。`worker_threads.isMainThread === true` 以及任何纯 JS 标志只许作为辅助，不得作为唯一或决定性检查。
4. 本次加载由 `official-start` 按 pinned 说明符发起，并且是该官方入口的第一次原生加载。

上述各项全部成立，才算官方启动路径身份成立。缺一则既无正常认领资格，也无失败投毒资格。

**未解决：** cmdline 与主线程 / 主 isolate 观察不能抵抗“非官方父进程模仿官方 argv，并把任意 memfd 放到 FD 4”。该情况下，原始 Child 进程身份通常也不会对一份官方启动器签发的 PTR 成立；若 FD 4 根本不是该启动器对象，定位字段或 `bind_state` 核对应失败。协议不能把 cmdline 升级为密码学模块认证。

### 2.5 start-path permit 的创建、持有、消费、验证、生命周期与失效

`start_path_permit` 仍为绑定头偏移 160 的 32 字节高熵随机值，由启动器在 `fork` 之后、允许 `exec` 之前写入。它不是认领原语，不是生产身份，也不是秘密能力——任何获得 FD 4 映射的读者都能读到这些字节。

| 角色 | 锁定规则 |
|---|---|
| **创建者** | 仅官方启动器。必须在写入 `expected_pid` / `expected_starttime` / `boot_id` / `expected_module_st_dev` / `expected_module_st_ino` 的同一窗口写入，且必须是密码学安全的 32 字节非全零随机值。全零视为启动器初始化失败，Child 不得进入任何 CAS |
| **持有者** | 字节驻留在 PTR 绑定头中，随 `bind_state` 的释放存储与 `msync(MS_SYNC)` 一并发布。Child 在 `exec` 之后将该头视为只读。持有（能够读到这些字节）不等于授权 |
| **消费者** | 仅具有正常认领资格或失败投毒资格的路径。消费动作不是改写 permit 字节，也不是设置一个单独的共享消费字 |
| **验证者** | 官方 C 初始化在发出 CAS 之前验证：定位字段完好、进程绑定成立、启动路径身份成立、指定映像身份成立，以及（若走正常认领）官方模块身份成立；并确认 `start_path_permit` 不是全零（健全性检查，**不是**身份认证）。official-start 在同步加载返回后按第 3.2 节做一次获取加载，验证消费结果，不得从 JS 补做 CAS |
| **一次性消费的线性化点** | **对既有唯一 `claim_word` 的成功 CAS**：正常认领为 `PUB_UNCLAIMED → PUB_IN_PROGRESS`，失败投毒为 `PUB_UNCLAIMED → PUB_FAILED_CLOSED`。成功即消费。失败则 permit 在共享状态上仍未消费（字仍可能为 `PUB_UNCLAIMED`，或已被另一方消费）。不得对 `start_path_permit` 本身做 CAS，不得引入第二共享认领字、第二认领互斥量，不得把本地 C 静态“已消费”布尔值当作消费的真源 |

**生命周期：** 创建于启动器绑定窗口；随 `bind_state == REG_BIND_RESERVED_FOR_PID` 对 Child 可见；在 `claim_word` 离开 `PUB_UNCLAIMED` 时被消费；此后字节仍可留在只读绑定头中供审计，但不再授权任何 CAS。启动器交付后不得改写该字段。

**失效条件（对该调用者而言 permit 不得再被使用，且通常也不得写入 PTR）：**

- 原始 Child 进程身份失败；
- 官方启动路径身份失败；
- 指定映像身份失败；
- `start_path_permit` 全零，或定位字段 / `bind_state` 不可信；
- `claim_word` 已不是 `PUB_UNCLAIMED`（已被本启动实例消费，或处于损坏值）；
- 非官方 addon、Worker、子进程、第二份 `.node`、同一映像重入试图再次 CAS；
- official-start 已经对一次原生加载做出失败关闭决定（其自身控制流；不是共享标志）。

本地 C 静态“本实例已消费 / 已认领”只可用作单个 `.node` 实例内的缓存，源永远是 FD 4 上的 `claim_word`。缓存与 PTR 不一致视为损坏，失败关闭，不得尝试重新 CAS 覆盖。

### 2.6 如何阻止第二份 `.node`、不同 inode 的副本、Worker、重入与子进程重复消费

| 尝试者 | 为何不得消费 | 协议行为 |
|---|---|---|
| 第二份 `.node`，或不同 inode 的复制文件 | 指定映像身份失败（`st_dev` / `st_ino` 与启动器记录不同），且不是 official-start 的第一次 pinned 加载；即便 PID、TID、isolate cookie 相同，也不是未消费许可下的指定映像 | 不得正常认领，不得投毒，不得写入 PTR。按第十一轮 §1.9 情形 B 失败关闭 |
| 同一 inode 被动态链接器映射为同一共享对象实例后的重入 | 若首次 CAS 已成功，`claim_word` 已不是 `PUB_UNCLAIMED`，permit 已消费。若第 2.5 节缓存与第十一轮 §1.9 情形 A 同时成立，只许作为已有官方持有者幂等继续，不得再次 CAS | 不得二次消费 |
| Worker isolate | 官方启动路径身份失败（`gettid() == getpid()` 或 isolate cookie 不成立）。即使 PID 相同、也能看到同一 FD 4 与同一 permit 字节 | 不得认领，不得投毒，不得留下 `PUB_IN_PROGRESS` 或 `PUB_FAILED_CLOSED` |
| 子进程 / 孙进程（`fork` 后无论是否 `exec`） | 原始 Child 进程身份失败（新的 pid，通常也有新的 starttime）。即便误继承 FD 4 与 permit 字节，也不得写入 | 显式拒绝。官方 Child 在进入稳定运行后应对 FD 4 设置 `FD_CLOEXEC`，但这不是对 `fork` 而无 `exec` 的完整防御 |
| 非官方 addon 读到 permit 字节后尝试投毒或认领 | 可见性不是授权；非官方 addon 永远不得投毒，也不得正常认领 | 本地失败关闭，发布字不被该 addon 的协议路径修改 |
| 经 `pidfd_getfd(2)` 复制 FD 4 的另一进程 | 原始 Child 进程身份失败（第 1.3 节） | 协议路径不得写入；原始写入能力仍是未闭合残留 |

硬链接若落到同一 inode 且动态链接器映射为同一共享对象实例，则走“同一实例重入”路径，而不是“第二份副本”。测试必须把这两类分开。

### 2.7 指定映像身份失败时为何不投毒，以及由此留下的残留

若已经加载的 inode 与启动器记录不一致，执行中的代码不是本启动指定的文件。本协议**不得**信任该映像去改写原 Child 的发布字，因此禁止投毒，也禁止认领。official-start 必须失败关闭，不得发送 HELLO，并且不得再加载另一份原生模块以“补一次官方认领”。

**未解决（必须保持诚实）：** 在这种失败下，`claim_word` 可能仍为 `PUB_UNCLAIMED`，permit 在共享字上尚未被消费。本轮故意不让一份非指定映像通过投毒去“封口”，因此也不能在协议层用发布字证明“本次官方启动已经用尽许可”。后续若 official-start 违反“失败后不得再加载原生模块”的顺序，或应用代码在官方登记之前运行，另一份指定映像原则上仍可能看到 `PUB_UNCLAIMED`。关闭该窗口依赖已经锁定的加载顺序（第十一轮 §1.7）与启动器在 exec 边界剥离恶意 preload（ADR-BA-08），而不是第二个共享认领字。设计不能把“加载顺序被违反之后仍自动安全”写成已证明的性质。

### 2.8 与第十一轮 §1.7、§1.9、§2.2 的一致性订正

- 第十一轮 §1.7“Build ID 不匹配时……它仍然可能被允许做失败投毒，因为这仍是官方代码”由本文件取代：Build ID 不匹配时官方模块身份不成立；若投毒被允许，依据是第 1.5 节，而不是“它仍然是官方模块”。
- 第十一轮 §2.2 执行者行“仅持有未消费 start-path permit 的官方路径。不要求 Build ID 匹配——不匹配正是一种允许投毒的错误”修订为：不要求官方模块身份成立，但要求第 1.5 节全部授权条件成立，其中包括原始 Child 进程身份与指定映像身份。
- 第十一轮 §2.3 第 5 项“消费只表现为进程私有状态”由第 2.5 节取代：消费的真源是唯一 `claim_word` 的成功 CAS；进程私有状态只是缓存。
- 第十一轮 §1.9 情形 A / B 保持，并明确：情形 A 不得再次消费 permit；抄录 permit 字节不得成为情形 B 下执行投毒的理由。

---

## 3. P1-02 收敛 `PUB_IN_PROGRESS` 并发读者语义

### 3.1 第十一轮 §1.5 的问题

第十一轮 §1.5 把 `PUB_IN_PROGRESS` 分成“官方 addon 的 C 初始化尚未返回”（可安全等待的短暂发布窗口）与“官方 addon 的 C 初始化已经返回，或有界等待已经到期，或启动器已观察到 Child 死亡”（必须失败关闭的永久不一致）。对 official-start 自己而言，“初始化是否已经返回”有定义清楚的同步来源：它发起的同步 `dlopen` / N-API 注册回到 JS。对**其它并发读者**而言，第十一轮没有给出任何已经定义、已经同步的协议信号来观察“官方初始化是否已经返回”，却要求他们按这一区分选择等待或失败关闭。

这会迫使实现发明一个未定义的共享“init-returned”标志，或让读者去猜测。本轮禁止这两种做法，也不得新增共享生命周期字来解决观察问题。唯一发布对象仍然是偏移 256 的 `claim_word`。

### 3.2 official-start 自己的单次验证

`official-start` 按已经锁定的加载顺序，从 pinned 说明符同步加载官方 Child N-API。该次加载的返回，是 official-start **自己的**同步来源，只对这条控制流有效，不是共享协议信号，也不得被写成给其它读者使用的标志。

官方 addon 的 C 初始化必须在返回 JS 之前完成第十一轮 §1.3 步骤 3–5 的实质（以本文件第 1–2、4 节修订后的写权限为准）：要么成功发布 `PUB_OFFICIAL_RESERVED`，要么在第 1.5 节允许的条件下执行失败投毒 / 胜者自关闭并返回失败，要么在不得写入的条件下不修改发布字并返回失败。

同步加载返回之后，`official-start` 必须：

1. 对 `claim_word` 做**恰好一次** `memory_order_acquire` 加载，不得插入 sleep，不得进入有界等待循环，不得再等待“发布窗口结束”——对它而言，同步加载已经返回，发布窗口已经结束。
2. 若初始化返回成功：发布字必须已经是 `PUB_OFFICIAL_RESERVED`，且 PTR 中的模块身份与刚刚加载的映像完全一致。全部成立才允许打开协议 FD 3 并发送 HELLO。若返回成功但发布字不是 `PUB_OFFICIAL_RESERVED`，视为协议违规与永久不一致，失败关闭，不得从 JS 补做发布 CAS，不得发送 HELLO。
3. 若初始化返回失败或抛出：官方路径失败关闭，不得发送 HELLO。若发布字已是 `PUB_FAILED_CLOSED`，保持该终态。若发布字仍是 `PUB_UNCLAIMED`，初始化已经返回到 JS 之后，不得再从 JS 执行投毒或认领 CAS；允许的投毒必须已在仍处于 C 初始化时完成。
4. 若初始化返回失败且发布字仍是 `PUB_IN_PROGRESS`：视为永久不一致，失败关闭，不得由其它模块接手，不得恢复为未认领。若官方胜者仍能执行自关闭 CAS，只许转为 `PUB_FAILED_CLOSED`；这不是必须成功的步骤，也不是其它模块的许可。

### 3.3 其它并发读者观察到 `PUB_IN_PROGRESS` 时的行为

并发读者包括：同一进程内的其它 addon、公开 API 查询、本地缓存核对，以及任何不是“刚刚发起这次同步加载并看到它返回”的 official-start 调用方。它们：

1. 必须对 `claim_word` 使用 `memory_order_acquire` 加载。
2. **不得**被要求观察或等待一个“官方初始化是否已经返回”的标志，因为该标志没有定义的同步来源，也不存在于发布字中。
3. 仅当值为 `PUB_OFFICIAL_RESERVED`、`PUB_PRODUCTION_ACTIVE`、`PUB_COMMITTED_UNCONSUMED` 或 `PUB_OFFICIAL_FAILED` 时，才可信任认领区身份字段。观察到 `PUB_IN_PROGRESS`、`PUB_UNCLAIMED` 或 `PUB_FAILED_CLOSED` 都不得把身份字段当作成功依据。
4. 观察到 `PUB_IN_PROGRESS` 时，只可做第 3.4 节的有界等待，目的是看该字是否变为 `PUB_OFFICIAL_RESERVED` 或 `PUB_FAILED_CLOSED`（或其它终态 / 非法值）。等待不是认领许可，也不是投毒许可。

启动器作为跨进程观察者，不以 `PUB_IN_PROGRESS` 为 Production Authority 信号。它观察 Child 退出的同步来源是已经锁定的 `waitid` / `pidfd` 路径，而不是共享“init-returned”标志。若在事实 A 之前观察到 Child 死亡，记为 `ABORTED`，遗留的 `PUB_IN_PROGRESS` 只作审计，不能恢复认领，不能产生第二官方写端。

### 3.4 等待上限，以及等待期间允许与禁止的动作

并发读者对 `PUB_IN_PROGRESS` 的等待上限必须是**编译期常量**（建议不超过数秒；具体值在获批实现时锁定，但必须有限，且不得来自可变环境变量或运行时可写配置）。等待使用 `CLOCK_MONOTONIC` 有界切片重复获取加载。超时不得延长 Authority 的 `CLOCK_BOOTTIME` 时效。不得使用 sleep 或随机调度作为等待实现或测试通过条件；测试必须用显式屏障推进被测线程。

**等待期间允许：** 对 `claim_word` 做获取加载；更新本地超时计时；在测试构建中向控制平面报告“正在有界等待”（release 构建不得识别控制 FD）。

**等待期间禁止：** 信任身份字段；执行任何 CAS（含投毒、认领、自关闭、覆盖）；发送 HELLO；打开作为写端的协议动作；进入提交观察成功路径；写入生产身份；连接 SQL；创建或连接持久 Store；运行 migration；恢复 journal；listen；把该状态当成认领成功。

不得自旋重试正常认领 CAS 或投毒 CAS 以图覆盖他人的中间态或终态。

### 3.5 超时之后：本地失败关闭，不得修改共享发布字

有界等待到期且发布字仍为 `PUB_IN_PROGRESS` 时，该并发读者必须**本地失败关闭**，并且：

- **不得**把共享发布字改为 `PUB_FAILED_CLOSED` 或任何其它值（以免与仍存活、即将发布的胜者竞态）；
- **不得**恢复为 `PUB_UNCLAIMED`，不得接手认领；
- 不得发送 HELLO，不得产生第 3.4 节禁止的任何副作用。

读者本地超时并不改写共享状态机。共享字可能随后仍被原胜者发布为 `PUB_OFFICIAL_RESERVED`；该读者已经本地失败关闭，不得回头把这次超时改判为成功。official-start 自己不走这条等待路径，因此也不会因为“其它读者超时”而失败。

若读者在等待中观察到 `PUB_OFFICIAL_RESERVED`，按第十一轮 §1.9 情形 B（模块身份核对不成立）或情形 A（恰好是同一已认领实例的重入）分类；其它 addon 不得接手写端。若观察到 `PUB_FAILED_CLOSED` 或非法打包值，本地失败关闭，不得恢复。

### 3.6 胜者死亡、初始化返回但未发布、进程退出时的审计与终态

第十一轮 §1.6 四个发布边界的终态保持，只把并发读者的分类依据改为第 3.3–3.5 节。重申并精确化：

**边界 1 / 2（已进入 `PUB_IN_PROGRESS`，官方发布 CAS 尚未成功，胜者死亡或停止）：** 共享观察终态是 `PUB_IN_PROGRESS`。身份字段在发布完成前对非胜者不可作为成功依据。并发读者只能有界等待并在超时后本地失败关闭，不得修字。official-start 若已看到自己的同步加载返回而字仍为 `PUB_IN_PROGRESS`，按第 3.2 节第 4 项视为永久不一致。启动器若观察到 Child 在 HELLO / 事实 A 之前退出，记为 `ABORTED`；遗留的 `PUB_IN_PROGRESS` 只作审计，不能恢复认领，不能产生第二官方写端。即使可以通过 `/proc/self/task` 证明原 `claimer_tid` 已不存在，这仍然只是失败关闭的额外证据，不是窃取认领或代为投毒的许可。

**边界 3：** 在本协议下，“`CLAIM_OFFICIAL` 已发布但生命周期尚未转换”不是合法可达状态。非法打包值按永久不一致失败关闭，只能审计，不能补写，不能恢复。

**边界 4（已到达 `PUB_OFFICIAL_RESERVED`，official-start 验证尚未完成，胜者或进程死亡）：** 发布字终态是 `PUB_OFFICIAL_RESERVED`。身份字段对获取加载的读者可见。验证尚未通过时不得发送 HELLO。其它 addon 不得接手，不得恢复为未认领。Child 在事实 A 之前退出则为 `ABORTED`，遗留状态只作审计，不可转让、不可重放。

**初始化中断：** 启动器在写完魔数、`bind_state` 转为 `REG_BIND_RESERVED_FOR_PID`、正式原子初始化、`msync` 或封印完成之前失败，Child 不得修复头字段，不得认领，不得投毒。

原子认领字仍不提供 owner-death 后的锁恢复。这是有意选择，本轮不重开。

### 3.7 修订后的中间态分类表（独立可读）

每一个可观察的发布字取值都必须归入下表。分类对 official-start 与对其它并发读者的观察依据不同，必须分开写清。测试不得只检查返回错误，还必须检查读者是否按本分类行动，以及是否产生副作用。

| 状态 | 对 official-start（以其同步加载返回为同步来源） | 对其它并发读者（只能观察发布字） |
|---|---|---|
| `PUB_UNCLAIMED` | 初始态。加载返回后若仍为此值，不得从 JS 补 CAS；若第 1.5 节本应在 C 初始化中投毒却未投毒，视为协议违规并失败关闭 | 初始态。不得把身份字段当成功依据。无认领资格 / 无投毒资格的读者不得写入 |
| `PUB_IN_PROGRESS`，同步加载**尚未**返回 | 不适用：official-start 此时仍阻塞在同步加载中，不得另开等待循环 | **有界等待窗口**。按第 3.4 节等待。不得信任身份字段，不得 CAS，不得当成认领成功。读者**不**判断“初始化是否已返回” |
| `PUB_IN_PROGRESS`，同步加载**已经**返回 | **永久不一致**。按第 3.2 节第 4 项失败关闭 | 读者仍然只看到 `PUB_IN_PROGRESS`，继续受第 3.4 节等待上限约束；到期后本地失败关闭，**不得**改共享字。不得要求他们检测到“已经返回” |
| `PUB_IN_PROGRESS`，读者等待已到期 | 不适用（official-start 不等待） | **本地失败关闭**。共享字可能仍为 `PUB_IN_PROGRESS`。不得修改该字 |
| `PUB_IN_PROGRESS`，启动器已观察到 Child 死亡 | 进程已不存在 | 对启动器是只能审计、不能恢复认领的状态（`ABORTED`，若事实 A 未立） |
| `PUB_OFFICIAL_RESERVED`，验证尚未完成 | 必须立即做第 3.2 节那一次获取加载与验证，不得再等待 | 已占用。其它 addon 按第十一轮 §1.9 情形 B 失败关闭。可信任已发布的身份字段，但不得接手 |
| `PUB_OFFICIAL_RESERVED`，验证已通过 | 允许发送 HELLO；后续只许官方持有者做已锁定的后续转换 | 已占用。同上 |
| `PUB_PRODUCTION_ACTIVE` / `PUB_COMMITTED_UNCONSUMED` / `PUB_OFFICIAL_FAILED` / `PUB_FAILED_CLOSED` | 终态。后三个只能审计，不能恢复认领。`PUB_PRODUCTION_ACTIVE` 是生产成功终态 | 同样是终态。读者不得恢复或重新认领 |
| 任何非法打包值，包括 `0x00000002` | 永久不一致，失败关闭，不得补写 | 同样失败关闭，不得当作短暂窗口等待 |

合法打包值与 `PUB_PACK` 宏、最终发布点 `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED`、以及第十一轮 §1.2 / §1.4 的合法 CAS 表（加上本文件第 1.2 节进程绑定前提）全部保持。本轮不重开打包方案，不恢复独立 `lifecycle_word`。

---

## 4. P1-03 补足共享原子 ABI

### 4.1 第十一轮 §3 的不足，以及本轮不改变的部分

第十一轮已经选定唯一 `_Atomic uint32_t` 与 `atomic_compare_exchange_strong`，并锁定了目标架构官方构建上的 `sizeof`、`_Alignof`、实际地址自然对齐、`atomic_is_lock_free()`、编译期拒绝非 lock-free、禁止静默链接带隐藏锁的 libatomic，以及 GCC / Clang 版本、编译选项与生成代码门禁。这些全部保持，本轮不降低，也不把该方案改回登记互斥量或第二认领字。

尚未闭合的是：启动器如何正式初始化位于 `MAP_SHARED` 映射中的原子对象；该对象在 fork、exec、重新 `mmap`、Child 读取与 CAS 之间的可见性；以及这些性质必须在真实共享映射上测试，而不是只在单进程线程中测试。第十一轮 §1.3 步骤 1 只写“`claim_word` 置为 `PUB_UNCLAIMED`”，未指定这是 `atomic_init`、原子存储还是普通写入。此外，不得把 ISO C11 对**线程之间**原子操作的措辞，直接写成对任意进程共享映射都无条件成立的保证。

### 4.2 启动器对 `claim_word` 的正式原子对象初始化

`claim_word` 是 PTR 映射中偏移 256 的 `_Atomic uint32_t` 对象。启动器必须按下列规则正式初始化，禁止把未初始化的原子对象交给 Child 使用。

1. 在 `fork` 之前，启动器已经 `mmap(..., PROT_READ | PROT_WRITE, MAP_SHARED, ...)`，并已确认映射基址页对齐、`claim_word` 的实际地址满足 `((uintptr_t)&claim_word) % 4 == 0`。
2. 启动器必须在**没有任何其它线程或进程访问该对象**的情况下，使用 C11 `atomic_init(&claim_word, PUB_UNCLAIMED)` 完成对象初始化。允许的等价形式只有：在同样无并发的前提下，对该对象执行 `atomic_store_explicit(&claim_word, PUB_UNCLAIMED, memory_order_relaxed)`，并且官方源码必须在审查中标明这是初始化存储，而不是协议中的发布存储。禁止使用非原子的普通存储（例如 `*(uint32_t *)&claim_word = 0` 或 `memset` 之后不再做 `atomic_init`）作为正式初始化，即使 `PUB_UNCLAIMED` 的表示恰好为 0，即使 `mmap` 后的页已经被清零。
3. `atomic_init` 本身不是原子操作，不得与任何并发访问重叠。本协议把该初始化限制在启动器、`fork` 之前、单一控制流中，以满足这一要求。
4. 初始化之后，启动器再按已经锁定的顺序写入绑定头中此时已确定的字段，对 `bind_state` 写入 `REG_BIND_EMPTY`，并 `msync(MS_SYNC)`。`fork` 之后、`exec` 之前写入 PID / starttime / `boot_id` / permit / 指定映像身份字段，再以释放语义把 `bind_state` 存为 `REG_BIND_RESERVED_FOR_PID`，再 `msync(MS_SYNC)`，再施加封印。此时 `claim_word` 必须仍为 `PUB_UNCLAIMED`。**一旦允许 `exec`，启动器不得再修改认领 / 发布区，也不得再次 `atomic_init`。**
5. Child 在 `exec` 之后重新 `mmap` 同一 FD 4。Child **不得**对 `claim_word` 再次调用 `atomic_init`（那会与“对象已被启动器初始化、且此后只经原子操作访问”冲突，也不是原子发布）。Child 只许使用 `atomic_load_explicit`、`atomic_compare_exchange_strong_explicit` 以及第 1.4 节允许的释放存储 / CAS。

测试夹具在构造独立 memfd 时必须走同一初始化路径，不得靠“页为零所以跳过 `atomic_init`”。

### 4.3 对象布局、宽度、对齐与初始化要求

在 PTR 的 `MAP_SHARED` 映射中：

- 布局：`claim_word` 位于偏移 256，占 4 字节，其后 `reserved_claim0` 占 4 字节以填充到 8 字节对齐。认领区其余字段保持第十一轮 §1.3。
- 宽度：`sizeof(_Atomic uint32_t) == 4`。该 4 字节的值表示是小端的 `uint32_t` 打包值（`PUB_PACK`）。
- 对齐：`_Alignof(_Atomic uint32_t) >= 4`；偏移 `256 % 4 == 0`；映射基址必须页对齐，因而实际地址自然对齐。未对齐的原子访问被禁止：官方初始化必须断言实际地址，失败则失败关闭且不得进入 CAS；官方发布构建必须能在编译期捕获布局错误。
- 该 4 字节就是原子对象的全部存储。不得为该对象在进程内另建隐藏锁、影子副本或 out-of-line 锁表。这与第十一轮 §3.3 禁止 libatomic 隐藏锁回退是同一约束在共享映射上的陈述。

编译期检查保持第十一轮 §3.2 的 `_Static_assert` 与 `__atomic_always_lock_free(4, 0)`。工具链下限、编译选项与生成代码门禁保持第十一轮 §3.4：官方发布工具链为 GCC 11.0+ 或 Clang 14.0+，以 C11 或 C17 编译；`linux/amd64` 上发布 CAS 必须降为带 `LOCK` 的 `CMPXCHG`（或经审查的等价指令）；`linux/arm64` 上必须降为 `CAS` / `CASA` / `CASAL` / `CASL` 或 `LDXR`/`LDAXR` 与 `STXR`/`STLXR` 构成的等价序列。检查必须针对真实官方二进制，失败则构建失败，不得降级。

### 4.4 fork、exec、重新 mmap、Child 读取与 CAS 的可见性契约

本协议依赖下列**实现契约**，而不是把 ISO C11 的线程 happens-before 直接写成跨进程定理。契约的适用范围是：Linux 5.3+（推荐 5.4+），同一 PID 命名空间，`linux/amd64` 与 `linux/arm64`，glibc 2.30+，官方 GCC 11+ / Clang 14+ 构建，对自然对齐、lock-free 的 32 位原子对象，位于 memfd 的 `MAP_SHARED` 映射中。超出该范围不得声称支持。

1. **`fork` 之前的初始化可见性。** 启动器在自己的映射上完成 `atomic_init`（或第 4.2 节允许的初始化存储）以及头字段写入后，必须 `msync(MS_SYNC)`。依据 `msync(2)`，`MS_SYNC` 要求把已修改的共享页同步写回底层 memfd 对象。
2. **`fork`。** 子进程在 `exec` 前继承该 FD 与（若仍存在）该映射。本协议不依赖 Child 在 `exec` 前使用该映射做认领；认领只发生在 `exec` 之后的官方 C 初始化中。
3. **`exec`。** 地址空间被替换。FD 4 因清除 `FD_CLOEXEC` 而被继承。memfd 中已经初始化的字节——包括 `claim_word` 的 4 字节表示与绑定头——作为文件内容保持，不依赖于被拆除的旧映射。
4. **Child 重新 `mmap`。** Child 必须对 FD 4 建立新的 `MAP_SHARED` 映射。该映射看到的是 memfd 的当前内容。Child 必须先对 `bind_state` 做 `memory_order_acquire` 加载；仅当值为 `REG_BIND_RESERVED_FOR_PID` 时，才可信任此前由启动器写入的绑定字段，并随后对已经初始化的 `claim_word` 做原子加载或 CAS。
5. **启动器在 `exec` 前对 `bind_state` 的释放存储 + `msync(MS_SYNC)`，与 Child 重新映射后的获取加载，是本协议要求的显式配对。** 不得省略，不得以 sleep 代替。`fork` 与随后对同一 memfd 的 `MAP_SHARED` 映射提供对象内容的底层共享；它们本身不是 C11 内存序，也不能代替这对 acquire / release 与 `msync`。
6. **Child 的 CAS 对其它合法映射的可见性。** 在上述工具链与架构上，对自然对齐、经门禁证明 lock-free 的 32 位对象，官方发布 CAS / 投毒 CAS / 加载必须编译为对共享缓存行生效的硬件原子指令。另一份对同一 memfd 的 `MAP_SHARED` 映射，用同样的 lock-free 原子加载，必须能观察到成功 CAS 的新值。该性质必须由 SHATOM-* 在真实共享映射上检验，而不是只由同一进程内两个线程的测试代替。
7. **启动器交付后不是合法写者。** 观察者（包括测试中的监督映射）可以对 `claim_word` 做获取加载；除测试夹具中明确标注、且不得出现在 release 构建中的故障注入外，不得从 Child 以外写入认领 / 发布区。

### 4.5 禁止事项与“本协议不是无条件的 C11 进程共享保证”

禁止：

- 未初始化的原子对象被任何读者或 CAS 使用；
- 未对齐的原子访问；
- 为 `claim_word` 引入隐藏锁、影子对象或静默 libatomic 回退；
- Child 或第二进程对已经初始化的对象再次 `atomic_init`；
- 用普通非原子存储更新发布字；
- 把 ISO C11（ISO/IEC 9899:2011 §7.17）中关于同一程序内线程原子操作、内存序与数据竞争的条款，直接写成“因此任意两个进程在任意 `MAP_SHARED` 映射上、在任意编译器或 libc 下都自动得到相同保证”。

C11 为本协议提供的是：官方翻译单元中 `_Atomic uint32_t` 的对象语义、`memory_order_*` 的本地编码要求，以及 `atomic_compare_exchange_strong_explicit` 的接口。跨执行上下文（`fork` / `exec` / 重新 `mmap` / 另一进程的 `MAP_SHARED`）的可见性与 lock-free 共享正确性，依赖第 4.4 节写明的 Linux 内核共享映射连贯性、目标架构对对齐 32 位原子的硬件支持，以及第 4.3 节门禁所证明的那一次官方构建的生成代码。这是本协议依赖的 Linux / 编译器 / 架构**实现契约**。它不是对未来每一种编译器补丁、每一种 libc 或每一种构建配置的无条件保证，也不是形式化的跨进程内存模型证明。绕过官方构建系统产出的二进制不受该门禁保护。

### 4.6 访问范围（保持并与进程绑定对齐）

`claim_word` 以及认领区身份字段，在 `exec` 被允许之后，只许由同一 Child 进程中、且已通过第 1.2 节进程绑定的官方原生模块，按第十一轮 §1.4 与本文件第 1–2 节访问或更新。非官方 addon、应用模块、插件、Worker 附属 isolate 都不得写该字；它们对它的合法操作至多是获取加载以便失败关闭。同进程恶意代码改写 PTR 仍受可变 memfd 无内容完整性的限制；本节锁定的是官方实现的访问范围与初始化契约，不是内容完整性证明。

### 4.7 构建检查、生成代码门禁与真实共享映射测试

ATOM-01～07 全部保留。ATOM-06 / ATOM-07 必须延伸到对真实 `MAP_SHARED` 映射的观察，而不能只用栈上或进程私有 `.bss` 中的 `_Atomic uint32_t` 代替。本轮新增 SHATOM-01～05，专门覆盖：正式 `atomic_init`、Child 不得再次初始化、对齐、`atomic_is_lock_free` 在真实共享对象上为真、以及跨映射观察成功 CAS。负向条件（非 lock-free、错误对齐、错误宽度）必须使构建失败或在进入 CAS 前失败关闭，不得降级。

---

## 5. 状态机保持（本轮不重开）以及布局与字段权限的有限度修订

第九轮第 3 节的完整协议状态定义、转换图与 `COMMITTED_UNCONSUMED` 终态定义全部保持。第十轮第 5 节与第十一轮第 5 节“本轮不重开”的声明继续有效。本轮不修改进入条件，不重开方案 B，不把提交观察写成第二线性化点，不重开第九轮封印方案 A，不把规范私有快照改回 ArrayBuffer 或 `Object.freeze()`。为使本文件独立可读，仅重申必须继续成立的要点：

- `AUTHORITY_INSTANCE_BOUND` 是一次性 Authority 绑定 / 防重放标记，不是事实 A，不是生产身份。
- 提交观察是事实 A 之后由原 Child 执行的：干净 `pthread_mutex_clocklock` 返回 0 → 只读核对元数据 → 释放观察锁 → Canonical Process Trust Module 写入生产身份。不得再称作“Authority 消费”。
- 唯一线性化点仍是方案 B：仍活着的 `T_owner` 在已发送合法 COMMIT、并已验证 `COMMIT_VERIFIED_READY` 之后，成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）。不得改为 poll+CAS。
- `COMMITTED_UNCONSUMED` 是且仅是：事实 A 已经成立，但原 Child 没有成功完成生产身份建立。它是终态，不限于观察前退出，也包括观察失败或超时、仍存活但报告失败、观察成功后身份写入前退出或崩溃、以及 Canonical 模块拒绝写入。不得记为 `PRODUCTION_ACTIVE`。不得产生第二 Child 消费、第二 Assembly、Authority 转让或重放。事实 A 已立但未达到 `PRODUCTION_ACTIVE` 时，任何公开 API 一律拒绝。
- 若事实 A 未立，失败仍是 `ABORTED`。READY 前 Child 退出，启动器不得解锁。
- 规范私有快照仍采用 CDE 私有字节副本、私有 SHA-256 摘要和 Activate 前复核；不得导出 backing memory。

本轮仅要求：进程绑定失败不得在 PTR 发布字上留下协议路径写入；permit 消费不得另起共享状态机；并发读者超时不得改写发布字。打包发布字中的生命周期视图与上述协议状态的对齐保持第十一轮第 5 节。

PTR 字段写入权限在第十一轮第 5 节 / 第十轮第 4 节基础上作如下有限度修订，其余保持：任何写者在写入前必须通过第 1.2 节进程绑定；失败投毒 CAS 只许在第 1.5 节条件下把 `PUB_UNCLAIMED` 转为 `PUB_FAILED_CLOSED`；绑定头 192–207 改为启动器写入的指定映像身份，208–255 仍为保留零；非法定写者改写只读绑定头或保留区仍为损坏。三条 memfd 仍不得共享锁字、认领字或提交状态字。`F_SEAL_SHRINK` / `GROW` / `SEAL` 仍不提供内容完整性；同 UID `pidfd_getfd(2)` 仍是残留风险。

为独立可读，第十一轮 §1.3 绑定头在本轮修订后的 160–255 如下；0–159 与 256 之后除上表外保持第十一轮：

| 字段 | 偏移 | 大小 | 写入者 | 说明 |
|---|---|---|---|---|
| `start_path_permit` | 160 | 32 | 启动器（`fork` 后、`exec` 前） | 高熵随机值；不是认领原语；消费真源是 `claim_word` 的成功 CAS |
| `expected_module_st_dev` | 192 | 8 | 启动器（`fork` 后、`exec` 前） | pinned 官方 Child N-API 文件的 `st_dev` |
| `expected_module_st_ino` | 200 | 8 | 启动器（同一窗口） | 同一文件的 `st_ino` |
| 头保留 | 208 | 48 | 启动器 | 必须为 0 |

---

## 6. 更新后的源码变更矩阵（仍只是设计）

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。它以第十一轮 §6 为底本，只增加本轮订正所要求的差额。未列出的先前行仍然有效。

| 位置 | 第十一轮要求（保持） | 本轮增补 | 对应问题 |
|---|---|---|---|
| `native/cw-launcher`（新） | 按第十一轮写 PTR 头、`PUB_UNCLAIMED`、`start_path_permit`；交付后不得再修改认领 / 发布区 | 在 `fork` 前对 `claim_word` 做正式 `atomic_init`（或第 4.2 节允许的等价初始化存储）；在绑定窗口写入 `expected_module_st_dev` / `expected_module_st_ino`；`fstat` 失败则拒绝 `exec` | P0-01，P1-01，P1-03 |
| `native/cw-commit-authority`（新） | 唯一发布对象；区分正常认领与失败投毒；非官方路径不得包含可执行的投毒分支；lock-free 门禁 | 任何 CAS 或认领区写入前强制第 1.2 节进程绑定；绑定失败不得投毒；按第 2 节拆分七类身份 / 资格；permit 消费仅为对 `claim_word` 的成功 CAS；指定映像身份核对；Child 不得再次 `atomic_init` | P0-01，P1-01，P1-03 |
| `src/official-start.ts`（新） | 同步加载后按第十一轮 §1.5 验证 | 按第 3.2 节做恰好一次获取加载，不得等待，不得从 JS 补 CAS；失败后不得再加载另一份原生模块 | P1-02，P1-01 |
| 并发读者路径（原生查询 / 公开 API 附着） | 获取加载发布字 | 按第 3.3–3.5 节有界等待；超时只本地失败关闭，不得写发布字；不得依赖“init-returned”标志 | P1-02 |
| `src/auth/process-trust.ts` | 继续不得把冻结环境声明写成生产建立；该源码级 P0 必须在获批实现中单独拆除 | 无本轮额外豁免 | 既有源码缺口 |
| `src/auth/production-bootstrap.ts` 与规范私有快照 | 第十一轮第 4 节保持 | 本轮不重开 | P1-04（第十一轮已关） |
| 构建系统（获批后） | 第十一轮 lock-free / 生成代码门禁 | 加入真实 `MAP_SHARED` 上的 SHATOM-* 与 BIND / PERMIT / READER 夹具所需的测试构建符号；release 仍不得识别 | P1-03，测试矩阵 |
| `src/errors.ts` | 第十一轮已列错误码 | 至少再增加：`ptr_process_binding_mismatch`、`ptr_permit_already_consumed`、`ptr_designated_module_mismatch`、`ptr_reader_publication_timeout`（若尚未存在）。不得增加“绑定失败因而投毒”一类错误码 | 可审计失败 |
| 测试与构建门禁 | PUB-*、POISON-*、ATOM-*、SNAP-* 以及保留的 CLAIM / BID / TOCTOU / PTRF | 加入第 7 节 BIND-*、PERMIT-*、READER-*、SHATOM-*；按本轮修订 POISON / PUB / BID / ATOM 期望 | 测试矩阵 |

第七轮至第十一轮的禁止项全部保持。本轮不新增任何公开生产信任建立能力，尤其不得公开投毒入口、permit 覆盖接口、进程绑定绕过、共享“init-returned”标志或测试封印夹具。`COMMITTED_UNCONSUMED` 以及任何“事实 A 已立但未 `PRODUCTION_ACTIVE`”的状态，对公开 `bootstrapProductionTrustedRuntime()` 必须是拒绝。

部署与回滚保持第十一轮 §6 的补充，并增加：运维必须能区分“进程绑定失败且发布字未被该路径修改”与“官方启动路径在绑定 Child 内成功投毒”。不得把前者显示为已经投毒。本文件不授权生产切流。工作区相对 `dee70aa` 只应增加本文件（以及既有未跟踪的 r1-r1 残留），并且本文件本轮不得被提交。

---

## 7. 修订后的确定性测试矩阵

测试必须同时断言**授权结果**与**副作用**。被拒绝、被中止或处于 `COMMITTED_UNCONSUMED` 的 bootstrap，不得创建或连接 Store，不得运行 migration，不得恢复 journal，不得暴露生产 Runtime，不得发送成功 HELLO，不得写入 Production Identity。不得以 sleep 或随机调度作为通过条件。控制平面使用已锁定的模式：独立控制 `SOCK_SEQPACKET`、显式屏障、`SIGSTOP` / `SIGCONT`、监督者 `waitid` 后再释放（第六轮 §16.4）。发布步骤与投毒步骤的暂停必须使用显式屏障与可控故障注入。控制 FD 与故障注入助手不得在 release 构建中被识别。这些是设计级用例；本轮不添加、不运行它们。测试通过不等于实现验收。

**任何测试都不得要求证明“启动器解锁那一刻 Child 仍然存活”。** 也不得把 pidfd 轮询写成该保证。任何测试都不得要求证明 shrink/grow/seal 提供了内容完整性，或证明同 UID 无法 `pidfd_getfd(2)` 做原始写入，或证明配套 Build ID 匹配是形式化 ABI 证明，或证明 ISO C11 已经给出无条件的跨进程原子保证。任何测试都不得只检查返回错误而不检查副作用。每一条失败路径都必须断言：无成功 HELLO、无 Production Identity、无 SQL 连接、无持久 Store、无 migration、无 journal recovery、无 listen。

### 7.1 保留并按本轮语义修订的既有套件

必须保留并以本轮语义执行（不得降覆盖）：

- 既有实现回归与第六轮 T-01～T-20、XT-01～XT-08（含 XT-07-A～I）、DT-01～DT-26（含 DT-06-01～10 与 DT-06-A～J）、屏障 B0–B10（含 `B8c-pre`）。凡涉及互斥量封印的期望，继续按第九轮第 1.3 节最终封印集：互斥量 memfd 不得被断言为拥有 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`。
- 第八轮 SC-R6-01～12、14～21 保持；SC-R6-13 及其 SC-R7-13W 保持“可以解锁且为 `COMMITTED_UNCONSUMED`”的期望，并延伸到 CONS-* 所覆盖的观察后失败。
- SC-R6-17 / SC-R6-18 / SC-R7-WORKER-* / SUBPROC-01 / CJS-01 必须改按 FD 4 单一发布字与本轮进程绑定 / permit 规则执行。
- SC-R7-CLOCK-*、SC-R7-MEMFD-*、SC-R7-META-*、SC-R7-OB-01/02、MM-01～06、CONS-01～06 保持。
- REG-01～06 保持覆盖目标，机制期望仍为打包后的原子发布字。REG-04 保持第十一轮修订，并补上：未通过进程绑定的一端不得发出 CAS。
- SC-R8-ABI-01、SC-R8-PREP-02 保持；SC-R8-PREP-01 仍由 TOCTOU-01 与 SNAP-* 承担。
- 构建与发布门禁保持第十一轮方向，并增加第 4 节真实共享映射检查。

### 7.2 保留并修订：CLAIM-*、BID-*、TOCTOU-*、PTRF-*

CLAIM-01～10 全部保留编号与覆盖目标。增补：任何认领或投毒路径都必须先断言进程绑定；CLAIM-05 继续断言 Worker 不得执行失败投毒、不得留下 `PUB_FAILED_CLOSED`，并交叉 PERMIT-04。不得把相同 PID / TID / isolate cookie 当成自己已认领。

BID-01～03 全部保留。BID-01 / BID-03 修订：仅当受试者是原始绑定 Child、官方启动路径、指定映像身份成立、定位字段完好时，Build ID 不匹配才必须一次投毒为 `PUB_FAILED_CLOSED`（与 BIND-01、POISON-01 交叉，不得互相矛盾）。若进程绑定不成立，期望改为“不得投毒、发布字不被该路径修改”（与 BIND-02～04 交叉）。BID-02 保持正向匹配路径，匹配不得被写成形式化布局证明。

TOCTOU-01、TOCTOU-03、TOCTOU-04 保持。TOCTOU-02 仍为 SNAP-01～03 的别名。

PTRF-01～04 全部保留。PTRF-04 必须把本轮新增的 BIND-*、PERMIT-*、READER-*、SHATOM-* 失败路径纳入“Activate 之前全部失败路径零副作用”的探测集合。

### 7.3 保留并修订：PUB-*、POISON-*、ATOM-*、SNAP-*

PUB-01～08 全部保留编号。修订要点：PUB-01 / PUB-02 / PUB-07 中，并发读者不得被实现成“先看 init-returned 标志再决定是否等待”；他们只观察发布字，按第 3.4 节有界等待，超时不得改字。PUB-05 / PUB-06 保持为 official-start 在同步加载返回后的单次验证。PUB-07 与新增 READER-* 交叉，允许共享夹具，但审查清单必须同时列出。

POISON-01～10 全部保留编号。修订要点：POISON-01 / 03 / 04 必须先断言原始 Child 进程绑定成立，然后才期望投毒。POISON-02 / 06 保持非官方永远不得投毒。POISON-07 保持合法认领与合法投毒从 `PUB_UNCLAIMED` 同时竞争，两端都必须先通过进程绑定。新增 BIND-* 覆盖“绑定失败则 POISON-01 的投毒期望不适用”。POISON-10 保持投毒成功后不可恢复。

ATOM-01～07 全部保留。ATOM-07 必须在真实 `MAP_SHARED` 映射上检查实际地址与 `atomic_is_lock_free`，不得只用进程私有对象代替；与 SHATOM-02 / SHATOM-03 交叉。

SNAP-01～06 全部保留，本轮不重开规范私有快照机制。SNAP-06 的覆盖集合必须包含本轮新增失败路径。

### 7.4 本轮新增：进程绑定与投毒写权限（BIND-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| BIND-01 | 原始 Child 正确绑定，官方启动路径与指定映像身份成立，配套 Build ID 不匹配 | official-start 发起首次加载；定位字段完好；PID / starttime / `boot_id` 均匹配；inode 与启动器记录匹配；Build ID 不相等；字初值为 `PUB_UNCLAIMED` | 不得做正常认领 CAS；必须一次投毒为 `PUB_FAILED_CLOSED`；不得把该映像写成官方模块身份已成立；不得发送 HELLO | 无 SQL / Store / migration / journal / listen，无 Production Identity |
| BIND-02 | PID 与 `expected_pid` 不一致 | 夹具构造当前 `getpid()` 与头中 `expected_pid` 不同，但定位字段完好，并可选择使 starttime / `boot_id` 看起来可匹配或同时不匹配 | 禁止正常认领，禁止任何投毒，禁止任何其它 PTR 状态写入。发布字必须保持夹具进入前的值（本用例为 `PUB_UNCLAIMED`）。错误分类为 `ptr_process_binding_mismatch` 或等价，不得记录为成功投毒 | 该路径无写端、无 HELLO、无副作用 |
| BIND-03 | starttime 与 `expected_starttime` 不一致，PID 可以相同（模拟 PID 复用） | 显式改写或构造头中 `expected_starttime` 与 `/proc/self/stat` 不等 | 与 BIND-02 相同：任何投毒与其它 PTR 写入都被禁止，发布字不被该路径修改 | 同 BIND-02 |
| BIND-04 | `boot_id` 与绑定头不一致 | 显式构造头中 `boot_id` 与当前 `/proc/sys/kernel/random/boot_id` 不等 | 与 BIND-02 相同 | 同 BIND-02 |
| BIND-05 | 另一进程经 `pidfd_getfd(2)` 复制 FD 4 后尝试协议合规投毒或认领 | 原 Child 已绑定并仍存活或按夹具暂停；对等进程复制 FD 4，建立 `MAP_SHARED`，走协议路径发出投毒或认领 | 协议路径必须因进程绑定失败而拒绝；发布字不被该协议路径修改。测试**不得**把“对等进程无法普通存储改写该字”列为通过条件，也不得声称 `pidfd_getfd(2)` 风险已整体闭合 | 协议路径无 HELLO、无生产身份、无 SQL / Store / listen |

BIND-01 与 POISON-01 / BID-01 交叉，必须共享同一期望。BIND-02～05 是对本轮撤回“绑定失败仍可投毒”的直接覆盖。

### 7.5 本轮新增：permit 身份与一次性消费（PERMIT-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| PERMIT-01 | 非官方 addon 读到 `start_path_permit` 字节后尝试投毒 | 非官方 `.node` 映射同一 FD 4，读出非零 permit，在 `PUB_UNCLAIMED` 上尝试投毒或认领 | 必须失败；不得投毒，不得认领；发布字保持 `PUB_UNCLAIMED`。读到 permit 不得被当成授权 | 无写端、无 HELLO、无副作用 |
| PERMIT-02 | 第二份 `.node` 副本（不同 inode）尝试消费 permit | official-start 或夹具在同一主 isolate 加载第二份复制文件；启动器记录的 inode 指向第一份指定文件 | 第二份不得认领、不得投毒、不得写入 PTR。指定映像身份失败。若第一份尚未 CAS，第二份也不得抢先消费 | 无第二写端，无副作用 |
| PERMIT-03 | 同一模块重入 | 首次合法认领已发布或已进入持有态；同一共享对象实例再次进入初始化 | 不得再次 CAS，不得再次消费 permit。仅当第十一轮 §1.9 情形 A 成立时允许幂等继续为已有持有者 | 无第二次 HELLO 成功路径，无额外副作用 |
| PERMIT-04 | Worker isolate 尝试消费 | 在官方主 isolate 之前或之后，于 Worker 中加载同一或另一份 `.node` 并尝试认领或投毒 | 官方启动路径身份失败；不得消费，不得留下 `PUB_IN_PROGRESS` 或 `PUB_FAILED_CLOSED` | 无写端，无副作用；不得阻塞随后合法的官方主路径（若官方路径尚未失败） |
| PERMIT-05 | 子进程重复消费 | `fork` 出的子进程（无论是否随后 `exec`）继承或再次映射 FD 4，尝试认领或投毒 | 原始 Child 进程身份失败；不得消费，不得写入 PTR | 无写端，无继承的 Production Identity，无副作用 |

### 7.6 本轮新增：并发读者（READER-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| READER-01 | 并发读者在 `PUB_IN_PROGRESS` 窗口中观察 | 显式屏障把胜者停在进入 `PUB_IN_PROGRESS` 之后、发布 CAS 之前；并发读者只对发布字做获取加载。实现不得向读者提供“init-returned”共享标志 | 读者不得信任身份字段，不得 CAS，不得当成认领成功。若随后屏障释放且胜者发布，读者可观察到 `PUB_OFFICIAL_RESERVED`，但仍不得接手写端 | 读者路径无写端、无 HELLO、无副作用 |
| READER-02 | 并发读者有界等待超时 | 用显式屏障让胜者停留超过编译期上限；测试以屏障与可控时钟推进，而不是 sleep 通过 | 读者本地失败关闭；共享发布字必须仍为 `PUB_IN_PROGRESS`（读者不得改字）。随后即使胜者被释放并发布，已超时的读者也不得改判成功 | 读者无副作用；不得因读者超时而误杀仍存活的胜者 |
| READER-03 | 胜者在 `PUB_IN_PROGRESS` 死亡 | 屏障停在发布前，向胜者注入停止或进程死亡；并发读者按第 3.4 节等待；启动器观察退出 | 读者超时后本地失败关闭且不改字。启动器在事实 A 未立时记为 `ABORTED`。遗留 `PUB_IN_PROGRESS` 只能审计，不能恢复认领，不能产生第二写端 | 无 HELLO 成功，无生产身份，无 SQL / Store / listen |

READER-01～03 与 PUB-01 / PUB-02 / PUB-07 交叉，必须同时出现在审查清单中，且不得互相矛盾。

### 7.7 本轮新增：真实共享映射上的原子 ABI（SHATOM-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| SHATOM-01 | 启动器正式初始化后，Child 重新映射可见 `PUB_UNCLAIMED` | 启动器按第 4.2 节 `atomic_init`（或允许的等价初始化存储），完成释放存储与 `msync`，再经 `fork` / `exec` / 重新 `mmap`；Child 只做获取加载，不调用 `atomic_init` | Child 观察到 `PUB_UNCLAIMED`。夹具若跳过 `atomic_init` 仅依赖页清零，测试必须失败。夹具若让 Child 再次 `atomic_init`，视为协议违规 | 无提前认领、无副作用 |
| SHATOM-02 | 真实 `MAP_SHARED` 上的对齐 | 在实际 memfd 映射上取 `claim_word` 地址 | `((uintptr_t)&claim_word) % 4 == 0`，偏移为 256。失败则不得进入 CAS | 无 CAS，无副作用 |
| SHATOM-03 | 真实共享对象上 `atomic_is_lock_free` | 对映射中的该对象调用 `atomic_is_lock_free` | 必须为真才允许进入任何 CAS；与 ATOM-07 交叉 | 失败则无认领、无投毒、无副作用 |
| SHATOM-04 | 成功 CAS 跨映射可见 | Child 在真实共享映射上完成一次合法 CAS（测试可在受控下发布或投毒）；另一份对同一 memfd 的 `MAP_SHARED` 映射做获取加载。监督映射在交付后只读 | 第二份映射必须观察到新的打包值。不得用同一进程内两个线程、对进程私有原子对象的测试代替本项 | 按该 CAS 的协议角色检查副作用；监督映射不得写入 |
| SHATOM-05 | 未初始化对象、未对齐访问或隐藏锁回退 | 负向夹具分别：跳过 `atomic_init`、把发布字放到偏移 257、或强制非 lock-free / libatomic 回退 | 构建失败，或在进入 CAS 前失败关闭且不得降级。不得产出官方发布二进制 | 无官方产物，无生产副作用 |

### 7.8 既有 MM / REG / CONS / SC-R8 编号

MM-01～06、REG-01～06、CONS-01～06、SC-R8-ABI-01、SC-R8-PREP-02 继续有效，并按第 7.1 节修订期望。SC-R8-PREP-01 的覆盖由 TOCTOU-01 与 SNAP-01～03 承担，保留该编号作为别名。CLAIM-*、BID-*、TOCTOU-*、PTRF-*、PUB-*、POISON-*、ATOM-*、SNAP-* 编号不静默废弃。

---

## 8. 仍未解决的风险

下列限制必须保持诚实。不得把它们写成已经由本文件、第十一轮文件、第十轮文件、第九轮文件或当前 HEAD 闭合。第十一轮 §8 第 1–29 项全部保持，并作如下增补与精确化。此处重编号是为了本文件独立可读；并不废止第十一轮清单。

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
15. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖 PTR memfd（FD 4）与原子发布字真正落地**；某一个 `.node` 的 C 静态变量或 `Symbol.for` 不能代替它。检查缺失时设计不能自动成立。
16. **封印方案 A 之下，互斥量 memfd 与 PTR memfd 都没有内容完整性封印。** `F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不保护内容。同进程恶意代码、或激活前路径被插入的代码，可以改写互斥量头、发布字或登记槽。不得把可变 PTR memfd 写成不可篡改。元数据完整性仍依赖独立 memfd 上的 `F_SEAL_WRITE`、已验证 COMMIT 与激活前执行路径约束。
17. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。** 这是检测延迟，不是时效延长。
18. **本文件与第十一轮、第十轮、第九轮、第八轮、第七轮文件均未经独立审查，也未获得实现授权。** 当前 HEAD 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。
19. **同 UID 的 `pidfd_getfd(2)`（或具备等价凭据的 FD 盗取）可以把互斥量、元数据或登记 FD 复制到另一进程。** 本轮第 1.3 节证明的只是：协议合规的认领 / 投毒 / 状态写入因进程绑定失败而被禁止。本设计不把“同 UID 不能盗 FD，也不能对未封印内容做原始写入”写成已经闭合的性质。
20. **精确匹配的配套 Build ID、glibc 版本字符串与 `sizeof` 仍不是内部 mutex 布局的形式化证明。** 构建清单可能遗漏未列入的工具链行为或发行版私有补丁。不匹配必须失败关闭；匹配不得被写成“ABI 已形式化验证”。
21. **固定 FD 4 是与已锁定 FD 3 同类的实现约定。** 若未来 Node / libuv 或部署环境在官方 `exec` 之后、官方入口运行之前关闭或占用继承 FD，属于相容性失败，必须被官方启动路径立即发现并失败关闭，不得静默改用环境变量或 `/dev/shm` 名作为替代信任根。
22. **Worker 与主 isolate 的识别依赖 N-API 实例数据 / isolate cookie 在获批实现中被正确保存。** 若实现只检查可被用户代码桩掉的 JS `isMainThread`，则 REG-01 / CLAIM-05 / PERMIT-04 不能算通过。
23. **`gettid() == getpid()` 只排除 Worker 线程，不能认证官方 addon。** 若实现把它当成充分条件，官方身份模型即告失败。
24. **同一 inode 被原地改写、或加载后 pinned 路径被替换但实现未执行 inode 比较，是残留的部署 / 实现风险。** 已经加载的 `MAP_PRIVATE` 映像通常不随之变成新内容，但本设计不把该性质写成已证明的安全闭合。指定映像身份比较的是启动器 `fstat` 与已加载对象的 inode，不能发现同一 inode 上的原地改写。
25. **原子认领字不提供 owner-death 后的锁恢复。** 这是有意选择。`PUB_IN_PROGRESS` 期间的死亡只能失败关闭；若官方胜者在发布前死亡，本进程不能再合法出现官方写端。
26. **构建清单的完整性取决于获批后的构建系统实现。** 设计不能在构建脚本被绕过、或有人手工改写嵌入常量时自动成立。发布门禁必须核对双方嵌入值一致，且来自该次清单摘要。
27. **start-path permit 不能阻止一份已经获得 FD 4 可写映射的恶意原生模块改写发布字。** 协议禁止非官方 addon 执行投毒，但这不是内容完整性。cmdline 证明也可被非官方父进程模仿；没有合法 AUTHORITY 时公开 API 仍须失败关闭。
28. **规范私有快照不能防御同进程恶意原生代码扫描堆并改写闭包中的字节与摘要。** 它闭合的是应用模块、插件与非官方 JS 对 backing memory 的取得，以及 Activate 对引用替换、字节篡改、摘要篡改和句柄重放的检测。不得把它写成对任意同进程原生写者的完整性证明。
29. **lock-free 门禁证明的是一次官方构建的生成代码与编译期性质，不是对未来每一种编译器、libc 或构建配置的无条件保证。** 绕过官方构建系统产出的二进制不受该门禁保护。跨进程可见性依赖第 4.4 节的实现契约，不是 ISO C11 对任意进程共享场景的无条件保证。
30. **Build ID 不匹配时，官方模块身份无法成立。** 本轮不允许用启动路径、permit 或指定映像身份去填补这一缺口。现有 Linux 原语不能在脱离嵌入 Build ID 与启动器 `fstat` 记录的前提下，独立证明已加载映像就是配套官方二进制。
31. **指定映像身份失败时，本协议禁止该映像写入发布字，因此 `claim_word` 可能仍为 `PUB_UNCLAIMED`。** 防止随后另一次加载消费 permit，依赖已经锁定的“失败后不得再加载原生模块”顺序与 exec 边界的 preload 剥离，而不是第二认领原语。若这些顺序被违反，设计不能自动成立。见第 2.7 节。
32. **并发读者不能观察“官方初始化是否已经返回”。** 本轮把该观察限制在 official-start 自己的同步加载返回，以及启动器对 Child 退出的已定义等待。不得把这一限制写成已经用共享标志解决。

任何把上述限制写成“生产信任已经完全闭合于库内部”或“Bootstrap Authority 已在 `dee70aa`、`2c97f17`、`4824fc0`、`96f568b` 或 `42a387a` 安全实现”的说明，都应在审查中被拒绝。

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
I-10. 进程级唯一登记以启动器交付的未链接 PTR memfd（FD 4）为源，使用单一原子发布字，而不是某一个 `.node` 的 C 静态存储，也不是 PTR 内的 `pthread_mutex_t`，也不是独立的第二 `lifecycle_word`。CLAIM-01～10、PUB-01～08、READER-01～03 与 REG-01～06 必须通过。第 1.9 节两种情形被分别测试。`Symbol.for` 只用于同 isolate 检测。
I-11. 协议状态使用 `AUTHORITY_INSTANCE_BOUND`，不再把事实 A 之后的提交观察称作 “Authority 消费”。
I-12. OpenBot Prepare / Activate 符合第九轮第 4 节与第十一轮第 4 节；句柄绑定已加载模块对象与规范私有快照；TOCTOU-01、TOCTOU-03、TOCTOU-04 与 SNAP-01～06 必须通过；硬失败工厂在服务交付前保持；激活边界前无生产 SQL、持久 Store、migration、journal recovery、listen。生产缺失 Principal / Binding 仍为 503。不得把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 单独当成快照机制。
I-13. 启动器与 Child N-API 在官方正常认领成功之前以及提交观察之前完成配套 Build ID 核对；架构、glibc 版本、`sizeof` / alignment 与协议 tag 仍须核对，但仅这些相同不得视为通过。官方路径 Build ID 不匹配，必须在原始绑定 Child 已经验证且其余投毒授权条件成立时投毒并失败关闭（BID-01、BID-03、POISON-01、BIND-01）；进程绑定失败时不得投毒（BIND-02～05）；非官方 addon 不得投毒（POISON-02、POISON-06、PERMIT-01）。平台范围未被擅自扩大。Build ID 匹配不得被写成形式化 ABI 证明。Build ID 不匹配不得被写成官方模块身份仍然成立。
I-14. PTR 字段写入权限符合第 5 节；认领区与提交权互斥量区不共享锁或状态；任何 PTR 状态写入前必须通过进程绑定；PTRF-01～04 与 BIND-02～05 必须通过。
I-15. 第十一轮第 3 节与本文件第 4 节的 lock-free 与共享原子 ABI 门禁已落地：正式 `atomic_init`、`sizeof` / 对齐 / `atomic_is_lock_free` / 编译期拒绝 / 禁止 libatomic 静默回退 / 生成代码检查 / 真实 `MAP_SHARED` 跨映射可见性。ATOM-01～07 与 SHATOM-01～05 必须通过。不得把 ISO C11 线程原子条款写成对任意进程共享场景的无条件保证，也不得把目标架构硬件能力写成对所有编译器与构建配置的无条件保证。
I-16. 第 7 节要求的确定性对抗测试（含保留的既有套件与 CLAIM-*、BID-*、TOCTOU-*、PTRF-*、PUB-*、POISON-*、ATOM-*、SNAP-*，以及新增 BIND-*、PERMIT-*、READER-*、SHATOM-*）在实现授权后的测试构建中存在且可重复；每项断言授权结果与副作用；发布边界与读者测试使用显式屏障而不是 sleep。并发读者不得依赖未定义的 “init-returned” 标志。release 构建不识别控制 FD。测试绿不是单独充分条件，还必须有独立审查阅读测试是否真的覆盖了屏障，以及是否错误要求了原语不能保证的性质。
I-17. start-path permit 的消费真源是对唯一 `claim_word` 从 `PUB_UNCLAIMED` 出发的成功 CAS；不存在第二共享认领字或对 permit 字节的 CAS。PERMIT-01～05 必须通过。七类身份 / 资格在代码注释与审计事件中可区分，不得互相替代。

---

## 10. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01 至 ADR-BA-38 保持编号与已锁定约束。下列 ADR 是增补或有限度机制修订。不删除既有 ADR 正文。不重开方案 B 选择、封印方案 A、`SOCK_SEQPACKET`、CDE/COSE、`ACK_SENT`、信任根、ADR-BA-18 的观察接口，或第九轮对 `AUTHORITY_INSTANCE_BOUND` / `COMMITTED_UNCONSUMED` 的定义。不退回唯一 32 位原子认领 / 发布原语，不把它改回登记互斥量，不恢复独立 `lifecycle_word`，不把规范私有快照改回 ArrayBuffer 或 `Object.freeze()`，不把非官方 addon 禁止投毒改回允许。

凡修订旧 ADR，下列各条均列出原条款、冲突、修订原因与影响。

### ADR-BA-31 有限度修订：进程绑定是任何认领或投毒 CAS 的前提

- 状态：第十轮新增，第十一轮已作有限度修订，本轮再作有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十一轮对 ADR-BA-31 的补充已把该字定为唯一发布对象，并以 start-path permit 识别官方路径；尚未把 PID / starttime / `boot_id` 绑定失败规定为禁止一切 PTR 状态写入。
- 冲突：若绑定失败仍可按第十一轮 §2.4.1 投毒，则“唯一写者是本 Child 中的官方原生模块”与错误进程写入原 Child 发布字不相容。
- 修订原因：本轮 P0-01。
- 修订后的决策补充：ADR-BA-31 其余决策保持。任何对 `claim_word` 或认领区的协议写入，必须先通过本文件第 1.2 节进程绑定。绑定失败不得投毒。官方路径与官方模块身份按第 2.2 节拆分，不得再用“存在一份 `.node`”或“Build ID 已匹配”或“Build ID 不匹配但仍是官方模块”互相替代。
- 影响：第十一轮 §1.3 步骤 3、§1.4、§1.8、§2.4.1 中凡允许绑定失败后投毒的句子，以本修订、ADR-BA-39 与本文件第 1 节为准。

### ADR-BA-35 有限度修订：并发读者不以“初始化是否已返回”为观察条件

- 状态：第十一轮新增，本轮作有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-35 把第十一轮 §1.5 的中间态分类与读者规则写成强制，其中包含并发读者按“C 初始化尚未 / 已经返回”分类。
- 冲突：并发读者没有定义的同步来源去观察“官方初始化是否已经返回”。
- 修订原因：本轮 P1-02。
- 修订后的决策补充：单一发布对象、最终发布点、非法打包值处理、official-start 在同步加载返回后只做一次获取加载且不得再等待，全部保持。并发读者的强制规则改以本文件第 3 节为准：只观察发布字与已定义的同步信号，使用编译期有界等待，超时后本地失败关闭且不得修改共享发布字。不得新增共享生命周期字，不得引入 “init-returned” 共享标志。
- 影响：第十一轮 §1.5 表与读者规则第 3 项以本修订、ADR-BA-41 与本文件第 3 节为准。测试增加 READER-01～03，并修订 PUB-01 / PUB-02 / PUB-07。

### ADR-BA-36 有限度修订：失败投毒必须以原始绑定 Child 为执行进程

- 状态：第十一轮新增，本轮作有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-36 决策写：Build ID / 架构 / glibc 不匹配在定位字段完好时允许官方路径投毒；并以第十一轮 §2.3 的 start-path permit 识别官方路径。第十一轮 §2.4.1 明确允许绑定失败但定位完好时投毒。
- 冲突：该例外使错误进程（包括经 `pidfd_getfd(2)` 取得 FD 4 的对等进程）在协议上获得对原 Child 发布字的投毒写权限。
- 修订原因：本轮 P0-01 与 P1-01。
- 修订后的决策补充：第 1.5 节授权条件与禁止条件是强制的。进程绑定失败时禁止投毒与任何其它 PTR 状态写入。Build ID / 架构 / glibc 不匹配只有在原始绑定 Child 已经验证、指定映像身份成立、官方启动路径身份成立、permit 尚未消费、定位字段完好且执行者不是非官方 addon 时才允许投毒。投毒资格不得被写成官方模块身份。非官方 addon 永远不得投毒。投毒成功后不可恢复。第 1.6 节竞争表保持，并排除未通过进程绑定的竞争者。不得声称 `pidfd_getfd(2)` 原始写入风险已整体闭合。
- 影响：第十一轮 §2.2–§2.6、§2.4.1 与 ADR-BA-36 原文中与上述冲突的句子，以本修订、ADR-BA-39、ADR-BA-40 与本文件第 1–2 节为准。测试增加 BIND-*、PERMIT-*，并修订 POISON-01～04、BID-01 / BID-03。

### ADR-BA-37 有限度修订：补足共享映射上的正式初始化与实现契约

- 状态：第十一轮新增，本轮作有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-37 锁定了宽度、对齐、lock-free 门禁、禁止 libatomic 隐藏锁，以及启动器交付后不得再修改认领区；未锁定 `atomic_init`，也未写明跨 `fork` / `exec` / 重新 `mmap` 的可见性契约，未要求测试覆盖真实共享映射。
- 冲突：未初始化原子对象与把 C11 线程条款外推到任意进程共享，都不符合本轮 P1-03。
- 修订原因：本轮 P1-03。
- 修订后的决策补充：第 4 节是强制的。启动器必须在 `fork` 前正式初始化 `claim_word`；Child 不得再次 `atomic_init`。可见性依赖第 4.4 节写明的 Linux / 编译器 / 架构实现契约，而不是 ISO C11 的无条件跨进程保证。ATOM-01～07 保持，并增加 SHATOM-01～05。第十一轮关于工具链下限、生成代码门禁与禁止隐藏锁的决策全部保持。
- 影响：第十一轮 §1.3 步骤 1“置为 `PUB_UNCLAIMED`”与 §3 中未覆盖共享映射初始化的部分，以本修订、ADR-BA-42 与本文件第 4 节为准。

### ADR-BA-39 任何 PTR 状态写入都必须先验证原始 Child 进程身份

- 状态：第十二轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十一轮 §2.4.1。
- 冲突：见第 1.1 节。
- 修订原因：用户指令要求当前 PID、starttime、`boot_id` 必须与绑定头一致，任一失败则禁止正常认领 CAS、失败投毒 CAS 与任何其它 PTR 状态写入；不得把 PID 不匹配解释为允许投毒。
- 决策：第 1 节是强制的。三项绑定条件缺一不可。定位字段完好不能豁免绑定失败。经 `pidfd_getfd(2)` 取得 FD 4 的另一进程，其协议合规写入必须失败。不得声称同 UID `pidfd_getfd(2)` 风险已经整体闭合。
- 影响：测试增加 BIND-01～05。

### ADR-BA-40 start-path permit 的一次性消费是对唯一 `claim_word` 的成功 CAS；七类身份 / 资格不得替代

- 状态：第十二轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十一轮 §2.3 及把“Build ID 不匹配时仍是官方代码”写成投毒依据的句子。
- 冲突：见第 2.1 节。
- 修订原因：用户指令要求重新定义 permit 的身份绑定与消费，区分七类概念，禁止把“permit 非零”、C 静态布尔值或 cmdline 单独当成官方身份认证，禁止引入第二认领原语，并要求在无法证明时明确标记未解决。
- 决策：第 2 节是强制的。官方模块身份在 Build ID 不匹配时不成立。投毒资格若成立，只能来自官方启动路径身份、原始 Child 进程身份、指定映像身份、一次性消费与第 1.5 节其余条件，而不是官方模块身份。permit 由启动器创建，字节驻留在绑定头；消费真源是 `PUB_UNCLAIMED → PUB_IN_PROGRESS` 或 `PUB_UNCLAIMED → PUB_FAILED_CLOSED` 的成功 CAS。不得对 permit 字节做 CAS。192–207 分配给指定映像身份字段。无法证明的性质按第 2.3、2.4、2.7 节与第 8 节第 30–31 项标记为未解决。
- 影响：测试增加 PERMIT-01～05，并修订 POISON / BID / CLAIM 期望。

### ADR-BA-41 并发读者对 `PUB_IN_PROGRESS` 只观察发布字并做有界等待

- 状态：第十二轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十一轮 §1.5 对并发读者的分类方式。
- 冲突：见第 3.1 节。
- 修订原因：用户指令要求拆开 official-start 的单次验证与其它并发读者，禁止依赖未定义的 “init-returned” 标志，禁止新增共享生命周期字，并要求超时后本地失败关闭且不得修改共享发布字。
- 决策：第 3 节是强制的。official-start 以自己的同步加载返回为同步来源，返回后恰好一次获取加载，不得等待。并发读者使用编译期有界等待，超时不改字。胜者死亡与启动器审计规则保持第十一轮 §1.6 的终态，但读者观察依据改按第 3 节。
- 影响：测试增加 READER-01～03，并修订 PUB-01 / PUB-02 / PUB-07。

### ADR-BA-42 共享映射中的认领字必须按实现契约正式初始化并在真实共享映射上验证

- 状态：第十二轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十一轮 §3 与 §1.3 步骤 1 中未规定正式原子初始化与跨执行上下文可见性的部分。
- 冲突：见第 4.1 节。
- 修订原因：用户指令要求写明启动器的正式初始化方式、对象布局与对齐、GCC / Clang 在目标架构上的 lock-free 要求、fork / exec / 重新 mmap / CAS 的可见性，禁止未初始化对象、未对齐访问、隐藏锁与静默 libatomic 回退，要求测试覆盖真实共享映射，并禁止把 ISO C11 线程原子描述扩大为无条件的进程共享保证。
- 决策：第 4 节是强制的。唯一 `_Atomic uint32_t` 方案不改变。可见性与共享正确性是 Linux / 编译器 / 架构实现契约，必须由 SHATOM-* 与 ATOM-* 验证，不得写成 ISO C11 定理。
- 影响：测试增加 SHATOM-01～05，并修订 ATOM-07。

---

## 11. 本轮已解决问题、未解决问题与设计结论

### 11.1 本轮已关闭的设计问题

1. **P0-01 失败投毒的执行进程绑定。** 已撤回第十一轮 §2.4.1“PID / starttime / boot_id 不匹配但定位字段完好时仍允许投毒”。已锁定三项强制绑定条件。任一失败即禁止正常认领 CAS、失败投毒 CAS 与任何其它 PTR 状态写入。不得把 PID 不匹配解释为允许投毒。Build ID / 架构 / glibc 不匹配只有在原始绑定 Child 已经验证且其余投毒授权条件成立时才允许考虑投毒。已给出授权条件、禁止条件、竞争表与终态。已明确：经 `pidfd_getfd(2)` 复制 FD 4 的另一进程，其协议合规写入必须失败；原始写入能力仍未整体闭合。
2. **P1-01 start-path permit 的身份绑定与消费。** 已把七类身份 / 资格拆开，不得互相替代。已定义指定映像身份与官方模块身份的证明方式，并写明 Build ID 不匹配时官方模块身份不成立。已锁定 permit 的创建者、持有者、消费者、验证者、生命周期与失效条件。一次性消费收束为对既有唯一 `claim_word` 的成功 CAS，不引入第二认领原语。已说明如何拒绝第二份 `.node`、不同 inode 副本、Worker、重入与子进程的重复消费。无法证明的性质已显式标记为未解决。
3. **P1-02 `PUB_IN_PROGRESS` 并发读者语义。** 已拆开 official-start 以同步加载返回为同步来源的单次验证，与其它并发读者仅观察发布字的有界等待。并发读者不得依赖未定义的 “init-returned” 标志。已锁定等待上限、等待期间的允许与禁止动作，以及超时后本地失败关闭且不得修改共享发布字。已给出胜者死亡、初始化返回但未发布、进程退出时的审计与终态。未新增共享生命周期字。
4. **P1-03 共享原子 ABI。** 已指定启动器在 `fork` 前对 `claim_word` 做正式 `atomic_init`（或第 4.2 节允许的等价初始化存储），Child 重新映射后不得再次初始化。已写明布局、宽度、对齐、禁止未对齐访问与隐藏锁。已写明 fork / exec / 重新 mmap / 读取 / CAS 的可见性，并把它收束为 Linux / 编译器 / 架构实现契约，而不是 ISO C11 的无条件跨进程保证。测试要求覆盖真实 `MAP_SHARED` 映射。

### 11.2 本轮仍未关闭、必须保持诚实的问题

1. 当前运行时 tip `42a387a` 中，公开 `bootstrapProductionTrustedRuntime()` 仍可经 `applyOfficialProductionTrustEstablishment()` 根据冻结环境声明建立生产信任标记。这是源码级 P0，必须在获批实现阶段单独修复并接受独立审查。本轮设计文档不能也不声称已经修复源码。
2. 本文件与前序设计文件均未经独立审查，也未获得实现授权或验收。PR #2 仍为 OPEN、未合并。本文件仅存在于本地工作区，尚未提交。完成本文档不等于设计批准，也不等于实现授权。必须重新进行独立设计审查；只有该审查明确批准本修订，并且另行取得明确实现授权，才允许进入实现阶段。
3. 真实 OpenBot Principal Provider 与 Durable Delegation Store 仍缺失，硬失败桩必须保持。
4. 事实 B 不可证明；`pidfd poll` 与 `pthread_mutex_unlock` 不是原子序列化。
5. 可变 PTR / 互斥量 memfd 在封印方案 A 下没有内容完整性；同 UID `pidfd_getfd(2)` 盗 FD 后的原始写入未闭合。本轮只关闭了“协议把绑定失败当成投毒许可”的设计错误。
6. 配套 Build ID 匹配不是 mutex 布局的形式化证明；构建清单与发布门禁本身是获批后的实现任务。lock-free 门禁同样只覆盖一次官方构建。跨进程原子可见性是实现契约，不是 ISO C11 定理。
7. Build ID 不匹配时官方模块身份无法成立，现有 Linux 原语不能独立补全该证明。指定映像身份失败时发布字可能仍为 `PUB_UNCLAIMED`（第 2.7 节、第 8 节第 30–31 项）。
8. 同一 inode 原地改写、官方 `exec` 之后继承 FD 被占用、只检查可被桩掉的 JS `isMainThread`、cmdline 可被非官方父进程模仿、以及同进程恶意原生代码改写规范私有快照或未封印 PTR，仍是残留风险。
9. 方案 C 仍未实现；其它平台与 musl 仍不在支持范围。

### 11.3 协议状态机变化

跨进程协议状态机（`AUTHORITY_INSTANCE_BOUND`、方案 B 线性化、`COMMITTED_UNCONSUMED`、`PRODUCTION_ACTIVE`、`ABORTED`）本轮**没有**重开或改进入条件。合法 `PUB_*` 打包值与最终官方认领发布点 `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED` 保持第十一轮。变化仅限于写入权限、permit 消费的真源，以及读者对中间态的观察规则：

- 第十一轮：定位字段完好且绑定失败时，仍允许失败投毒 CAS 把 `PUB_UNCLAIMED` 转为 `PUB_FAILED_CLOSED`。并发读者被要求按“初始化是否已返回”分类 `PUB_IN_PROGRESS`。
- 本轮：进程绑定失败的路径不得发出任何 PTR 状态写入，因此不能成为投毒转换的执行者。`PUB_UNCLAIMED → PUB_FAILED_CLOSED` 仍然存在，但执行者必须是已经通过第 1.2 节绑定的原始 Child。permit 消费不新增状态，只把该两次从 `PUB_UNCLAIMED` 出发的成功 CAS 标为消费点。并发读者对 `PUB_IN_PROGRESS` 只做有界等待，超时不改变共享状态机。384–511 仍不参与状态机。192–207 是只读绑定字段，不参与发布状态机。

### 11.4 设计结论

在不重开方案 B、封印方案 A、`COMMITTED_UNCONSUMED` 终态、未链接 PTR memfd、唯一 32 位打包发布字、非官方 addon 禁止投毒以及规范私有快照的前提下，本轮把失败投毒的写权限收束到原始启动器绑定 Child，把 start-path permit 收束为对既有唯一认领字的一次性消费并拆开七类身份 / 资格，把 `PUB_IN_PROGRESS` 的读者观察收束为“official-start 单次验证 / 并发读者有界等待且不改字”，并把共享映射上的原子对象收束为可测试的初始化与实现契约。这些是设计订正，不是批准，不是实现授权，也不是验收。第十二轮文档完成后必须重新进行独立设计审查；实施必须另行取得明确授权。

---

## 12. 一致性审查摘记

本文件已对照第十一轮 §0–§14 通读并按下表对齐。若实现或后续修订只改其中一处而不改对应测试或状态机，应在审查中被拒绝。

| 第十一轮位置 | 本轮对应 |
|---|---|
| §2.4.1 绑定失败仍可投毒、§2.4 表、§2.2、§2.6、§1.3 步骤 3、§1.4、§1.8、ADR-BA-36 | §1，ADR-BA-39，ADR-BA-31 / 36 有限度修订，BIND-* |
| §2.3 start-path permit、§1.7、§1.9、§2.2 执行者行、ADR-BA-31 / 36 | §2，ADR-BA-40，PERMIT-* |
| §1.5 中间态与读者规则、§1.6 死亡终态、ADR-BA-35、PUB-* | §3，ADR-BA-41，ADR-BA-35 有限度修订，READER-*，修订后的 PUB-* |
| §3 lock-free ABI、§1.3 步骤 1 初始化、ADR-BA-37、ATOM-* | §4，ADR-BA-42，ADR-BA-37 有限度修订，SHATOM-* |
| §1.3 布局 192–255 | 第 2.3 节与第 5 节：192–207 指定映像身份，208–255 仍保留零 |
| §1.2 打包发布字与最终发布点 | 保持；本文件不重开 |
| §4 规范私有快照、ADR-BA-38、SNAP-* | 保持；本文件不重开 |
| §5 状态机与 `COMMITTED_UNCONSUMED`、方案 B、封印方案 A | §5，保持 |
| §6 源码变更矩阵 | §6 |
| §7 测试矩阵 | §7，保留既有编号并新增 BIND / PERMIT / READER / SHATOM |
| §8 未解决风险 | §8，增加绑定、模块身份、permit 残留、读者观察与 C11 外推限制 |
| §9 验收标准 | §9，增加 I-17 |
| §10 ADR-BA-31～38 | 保持编号；由本轮对 31 / 35 / 36 / 37 作有限度修订并新增 ADR-BA-39～42 |

---

## 13. 本文不声称的事项

- 不声称本文件、第十一轮文件或当前 HEAD 已经获得设计批准或实现授权。完成本文档不等于设计批准，也不等于实现授权。
- 不声称方案 B、Canonical Process Trust Module 外部化、双 memfd、封印方案 A、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit 身份分离、共享原子 ABI 或配套 Build ID 已经实现。
- 不声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。
- 不声称 `F_SEAL_SHRINK`、`F_SEAL_GROW` 或 `F_SEAL_SEAL` 提供互斥量或 PTR 内容完整性。
- 不声称可变 PTR memfd 不可篡改。
- 不声称某一个 `.node` 的 C 静态变量是进程级唯一登记。
- 不声称 `Symbol.for` 是跨 Worker 的进程级登记。
- 不声称 `gettid() == getpid()` 足以认证官方模块身份。
- 不声称“permit 非零”“本地 C 静态布尔值”或“cmdline 看起来正确”足以认证官方模块身份。
- 不声称 Build ID 不匹配时官方模块身份仍然成立。
- 不声称固定协议 tag `0x43574D31` 或相等的 `sizeof(pthread_mutex_t)` 已经证明两份二进制配套或 mutex 布局兼容。
- 不声称配套 Build ID 匹配是形式化的 ABI 证明。
- 不声称仅 realpath 加两次内容哈希已经闭合 Prepare / Activate TOCTOU。
- 不声称普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 提供底层字节不可变。
- 不声称规范私有快照能防御同进程恶意原生代码改写闭包。
- 不声称目标架构上的硬件 CAS 对所有编译器、所有 libc 或所有构建配置无条件成立。
- 不声称 ISO C11 已经为任意进程共享映射提供与线程原子相同的无条件保证。
- 不声称同 UID 无法 `pidfd_getfd(2)`，或无法对未加内容封印的 PTR memfd 做原始写入。
- 不声称 `pthread_mutex_clocklock` 可以使用 `CLOCK_BOOTTIME`。
- 不声称 JavaScript 原子、Promise、本地 mutex 或 `pidfd poll` 等价于方案 B。
- 不声称 OpenBot 官方服务已经存在，或可以用本地默认值打通生产装配。
- 不声称事实 B 可证明，或 robust list 损坏时内核仍会发出 `FUTEX_OWNER_DIED`。
- 不声称当前源码树已经关闭环境驱动的公开建立路径。
- 不声称 CI 已通过，或 Authority 已经在仓库中实现，或生产安全边界已经闭合。
- 不声称本文件已经被提交、推送或合并。

---

## 14. GitHub 基线核验与结论

本轮撰写时重新核对的 GitHub / 工作区事实如下。本轮**没有**创建新的 git 提交，也没有推送，也没有把本文件纳入暂存区。本文件只存在于本地工作区，必须保持未提交，除非另有明确安排。

- 仓库：`https://github.com/flykingvip-cloud/cogniweave`
- PR #2：`https://github.com/flykingvip-cloud/cogniweave/pull/2`，状态仍为 OPEN、未合并
- 工作分支：`cw-09-02-trusted-actor-binding`
- PR 头 / 工作区 HEAD：`dee70aa24aaaa804d7f1f35e338ecc345a7da51f`
- 该提交的父提交：`2c97f17d1e814661e1ff56a30bd0ef1750e51370`
- PR 基分支 `cw-09-01-canonical-scope-auth`：`8c758b9207289f7fd4338ffda004bbd44da03857`
- `origin/main`：`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`
- 运行时 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`；其后直至 HEAD 的提交均为文档-only
- 第十一轮文档哈希未变：`7e377647499bee46832f2938af4e4411d0634a6ff18cc1f098ed308daae655c4`
- 第十轮文档哈希未变：`4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`
- 第九轮文档哈希未变：`4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`
- 第八轮文档哈希未变：`a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`
- 第七轮文档哈希未变：`0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`
- 第六轮文档哈希未变：`40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`

本轮状态见文首标记：第十二轮 Start-Path Permit 身份绑定、失败投毒写权限与共享原子 ABI 订正已撰写，待独立审查。本轮完成仍然不是设计批准，也不是实现授权，也不是验收。下一步实现仍须在独立审查明确批准本修订之后，另行给出明确授权。
