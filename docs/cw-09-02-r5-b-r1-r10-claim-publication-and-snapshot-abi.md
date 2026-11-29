# CW-09-02-R5-B-R1-R10 Bootstrap Authority 认领发布顺序、失败投毒语义与快照 ABI 订正（第十一轮）

状态：ELEVENTH-ROUND CLAIM PUBLICATION AND SNAPSHOT ABI CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第十轮登记认领与配套构建身份订正的后续协议一致性订正，覆盖认领字与生命周期字的发布顺序、官方路径失败投毒 CAS 语义、lock-free 原子 ABI 门禁，以及真正不可变的配置快照。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第十轮、第九轮、第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第十轮文档仍是先前设计草稿，本文件对其进行订正，但并不因此获得批准地位。独立审查明确批准本文件，并且另行给出明确的实现授权之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建提交或推送、不得合并 PR #2、不得开始 CW-09-03。完成本文档不等于实现或 CI 验收。

撰写时间：2026-11-29 14:30 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。

工作区 HEAD：`2c97f17d1e814661e1ff56a30bd0ef1750e51370`（`cw-09-02-trusted-actor-binding`；其父提交为 `4824fc00f7a0c86c7eb47236c33280c8d2622480`）。运行时/实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `2c97f17` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`、`04f2ff1`、`96f568b`、`4824fc0`、`2c97f17`）均为文档-only 文件，**不得被当作已经实现 Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化、进程级原生登记、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照，或本轮所述的发布顺序与快照 ABI 订正**。PR #2 仍为 OPEN、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本文件只存在于本地工作区，**本轮不创建提交、不推送、不合并、不改 main**。

前序文档（本轮不修改、不覆盖；除下文明确订正的条款外，不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r9-registry-claim-and-build-identity.md`（第十轮登记认领与配套构建身份订正；提交 `2c97f17d1e814661e1ff56a30bd0ef1750e51370`；SHA-256 `4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`，827 行，110720 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r8-native-mutex-mapping-and-state-correction.md`（第九轮原生互斥量映射与进程信任状态订正；提交 `4824fc00f7a0c86c7eb47236c33280c8d2622480`；SHA-256 `4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`，813 行，96925 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r7-protocol-consistency-correction.md`（第八轮协议一致性订正；提交 `96f568b8caa32ed304dcb990406175ac7043ab73`；SHA-256 `a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`，839 行，97317 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r6-source-code-gap-closure.md`（第七轮源码缺口闭合设计；提交 `04f2ff159281d51979d2dc95ecf477b3a5a37e41`；SHA-256 `0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`，756 行，94242 字节）。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r5-bootstrap-authority.md`（第六轮威胁模型；提交 `eb82ed8139d570cdc2e48dfa23faf05d7397b1e3`；SHA-256 `40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`，3015 行，370466 字节）。本轮撰写前已重新散列，哈希未变。
- 更早的 r1-r4 文件保持原位。未跟踪的本地残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 本轮不上传、不删改，也不当作有效设计的一部分。

本文件可以独立阅读，不要求审查者同时打开第十轮全文。已锁定且本轮**不重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）——唯一线性化点仍是启动器在已经发送合法 COMMIT、并且已经接收并验证 `COMMIT_VERIFIED_READY` 之后，作为仍活着的所有者线程 `T_owner`，对进程共享健壮提交权互斥量执行成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）；不得退回 poll+CAS 或 ADR-BA-17 已拒绝的线性化方案 A；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意 preload 由启动器在 exec 边界剥离（ADR-BA-08）；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`；授权交集仍为 User ∩ Agent ∩ Tenant ∩ Resource Policy；默认拒绝，不得降级为调用方注入；`CLOCK_BOOTTIME` 仍是 Authority 时效时钟，互斥量等待仍使用 `CLOCK_MONOTONIC` 有界切片（ADR-BA-16、ADR-BA-21）；`AUTHORITY_INSTANCE_BOUND` 是一次性绑定 / 防重放标记，与事实 A 之后的提交观察不是同一件事（ADR-BA-28）；`COMMITTED_UNCONSUMED` 是终态，定义为事实 A 已成立、但原 Child 没有成功完成生产身份建立，不限于观察前退出，不可重放、不可转让（ADR-BA-20、ADR-BA-28）；互斥量 memfd 继续使用第九轮封印方案 A，不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`，最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`（ADR-BA-27）；元数据 memfd 继续独立使用 `F_SEAL_WRITE` 与 `F_SEAL_SEAL`；进程级唯一登记必须是启动器创建的未链接匿名 memfd，经固定继承 FD 4 交付，不得退回某一个 `.node` 的 C 静态存储，不得把固定 `/dev/shm` 路径或可被同 UID 抢注的名称当作信任根（ADR-BA-26）；`F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不提供内容完整性；不得把可变 PTR memfd 描述为不可篡改或具有内容完整性；环境变量不得建立生产身份；不得扩大 Linux、架构或 glibc 支持范围；musl 及其它 libc 不得被声称支持。不得声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。第十轮已经锁定、本轮**继续保持**的约束还包括：PTR 认领必须使用唯一的 32 位原子认领字（`_Atomic uint32_t` 与 C11 / GCC `atomic_compare_exchange_strong`），不得退回登记用 `pthread_mutex_t`，也不得引入并列的第二认领原语；官方主线程、官方主 isolate 与官方 addon 必须同时成立，`gettid() == getpid()` 只作 Worker 排除；固定 `0x43574D31` 仅保留为协议版本标签，配套证明是同一构建清单的 SHA-256 Build ID；Prepare / Activate 必须以已经加载的官方模块对象为模块真源，不得只用 realpath 加两次哈希宣称 TOCTOU 已闭合。

本轮订正的核心是：把第十轮将 `CLAIM_OFFICIAL` 与 `REG_LIFE_RESERVED_OFFICIAL` 写成“同时发布”的双字协议，替换为真正的单一原子发布对象——在同一 `_Atomic uint32_t` 认领字中打包认领视图与生命周期视图；统一正常认领 CAS 与官方路径失败投毒 CAS，并规定非官方 addon 永远不得投毒；把目标架构上的 lock-free 原子性质写成编译期与发布门禁，而不是对所有编译器、所有 libc 或所有构建配置的无条件保证；并把配置快照从“只读 ArrayBuffer 或 Object.freeze()”订正为规范私有快照机制，使底层字节不可变成为可执行、可测试的协议，而不是 JavaScript 对象表面冻结。

ADR-BA-01 至 ADR-BA-34 保持编号与已锁定约束。本轮新增 ADR-BA-35 至 ADR-BA-38，只记录本轮必须作出的一致性订正及其与既有 ADR 的关系，不废止既有编号。凡须对 ADR-BA-31、ADR-BA-33、ADR-BA-34 作有限度修订的条款，均在第 10 节列出原条款、冲突、修订原因与影响，不得静默覆盖。凡与本轮明确订正条款冲突的第十轮、第九轮、第八轮、第七轮或第六轮机制性措辞，以本文件第 1–4 节与 ADR-BA-35～38 以及第 10 节的有限度修订为准；未订正部分仍以第六轮锁定语义、第七轮源码映射、第八轮已采纳的可实现订正、第九轮封印方案 A、状态机与 Prepare / Activate 副作用门禁，以及第十轮唯一原子认领原语、官方身份、配套 Build ID、已加载模块对象真源与 PTR 字段权限为准。

---

## 0. 基线、范围与对第十轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `2c97f17` 所包含的运行时 tip `42a387a` 源码。`2c97f17` 只新增第十轮文档，没有改变运行时。主要被核对象与第十轮 §0.1 / 第九轮 §0.1 / 第八轮 §0.1 / 第七轮 §1 一致，抽查行号在本轮撰写时仍然成立：

- `src/auth/process-trust.ts`：`captureEnvironmentClaim()` 第 154 行；`frozenEnvironmentClaim` / `snapshot` 约第 237–239 行；`applyOfficialProductionTrustEstablishment()` 第 356 行。
- `src/auth/production-bootstrap.ts`：`createRealProductionPrincipalProvider()` 第 330 行；`bootstrapProductionTrustedRuntime()` 第 431 行，并于第 436 行调用 `applyOfficialProductionTrustEstablishment()`。
- `src/index.ts`：公开导出 `bootstrapProductionTrustedRuntime` 第 481 行。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把生产信任标记置为已建立，并且该路径仍以进程启动时冻结的环境声明为输入。**环境变量不得建立生产身份。** 这是既有源码级 P0 缺口，不是本轮已经闭合的性质，也不是第十轮或更早文档已经在树中修好的实现。必须在后续获得单独实现授权的阶段修复，并接受独立审查。当前树中亦不存在官方启动器、Child 侧 N-API、互斥量 memfd、PTR memfd、原子认领、单一发布对象、失败投毒、lock-free 门禁或规范私有快照实现。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增或修改 C / C++ / N-API 原生实现，不修改第十轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建 git 提交、分支、推送或合并，不开始 CW-09-03，不声称实现或 CI 验收。本文件不得被提交或推送，除非另有明确安排。

### 0.3 对第十轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回或修订的第十轮主张。未列入的第十轮可实现订正——包括唯一 32 位原子认领字与 C11 `atomic_compare_exchange_strong`，官方主线程 / 主 isolate / 官方 addon 同时成立，`gettid() == getpid()` 仅作 Worker 排除，配套 Build ID 为构建清单 SHA-256，固定 `0x43574D31` 只作协议标签，Prepare / Activate 以已加载模块对象为模块真源，PTR 字段写入权限与三条 memfd 的 ABI 边界，以及第九轮封印方案 A、未链接 PTR memfd 经固定 FD 4 交付、`AUTHORITY_INSTANCE_BOUND` 与提交观察的拆分、`COMMITTED_UNCONSUMED` 作为“事实 A 已立但原 Child 未成功完成生产身份建立”的终态、方案 B 唯一线性化点——均予保留，并按本表作必要的精确化。

| 第十轮位置 | 第十轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §1.3 步骤 5、§1.4 第二次 CAS 成功之后的生命周期存储、§1.3 生命周期区表中“与 `CLAIM_OFFICIAL` 同时发布”、§4.2 `lifecycle_word` 行、ADR-BA-31 | 胜者先把 `claim_word` 发布为 `CLAIM_OFFICIAL`，再以释放语义把独立的 `lifecycle_word` 从 `REG_LIFE_NONE` 转为 `REG_LIFE_RESERVED_OFFICIAL`，并把这两次存储称为“同时发布” | **撤回“两个字的同时发布”表述。** 除非存在真正的单一原子发布对象，不得再称这两个值被同时发布。本轮选定并把生命周期视图打包进同一 `_Atomic uint32_t` 认领字；该字仍是第十轮的唯一 32 位认领原语，不是第二原语，也不是登记互斥量。偏移 384 起原 `lifecycle_word` 不再是发布对象，384–511 必须保持全零 | §1，ADR-BA-35；对 ADR-BA-31、ADR-BA-34 的有限度修订 |
| §1.4–§1.5、§4.3 | 定义了 `CLAIM_IN_PROGRESS` 期间的 owner-death、超时与部分写入，但未锁定全部发布边界的终态，未区分可安全等待的短暂窗口、必须失败关闭的永久不一致与只能审计、不能恢复认领的状态，也未把 official-start 在 addon 初始化返回之后的验证写成独立规则 | **锁定唯一发布协议。** 必须写明最终发布点、每一个中间态、读者的 acquire / retry / 有界等待规则、official-start 在官方 addon 初始化返回后的验证规则，以及胜者在每一个状态转换边界死亡时的终态 | §1.4–§1.6，ADR-BA-35 |
| §1.3 步骤 3–4、§1.4 投毒句、§1.5、§1.8、§1.9、§2.4 A.3、ADR-BA-31 | 一方面要求配套 Build ID 不匹配或未通过官方身份检查的模块不得进入认领 CAS；另一方面又允许“官方路径”在 Build ID 或官方身份检查失败且字仍为 `CLAIM_UNCLAIMED` 时做一次投毒 CAS。未定义 Build ID 本身不匹配时如何识别“官方路径”，也未逐项给出架构不匹配、glibc 不匹配、PTR 头损坏、非官方模块身份是否允许投毒，未锁定投毒与合法认领并发时的唯一胜者规则 | **统一失败投毒语义。** 明确区分正常认领 CAS 与官方路径失败投毒 CAS；以 official-start 发起的首次加载 / start-path permit 识别官方路径，而不是“进程中存在一份 `.node`”；按错误类型锁定是否允许投毒；非官方 addon 永远不得执行失败投毒 CAS；投毒成功后不得恢复 `CLAIM_UNCLAIMED` 或重新认领 | §2，ADR-BA-36；对第十轮 §1.3、§1.4、§1.5、§1.8、§1.9 与 ADR-BA-31 的一致性订正 |
| §1.2 末段、§1.3 对齐要求 | 正确指出 `linux/amd64` 与 `linux/arm64` 对自然对齐 32 位字提供硬件 CAS，但未把 `sizeof` / `_Alignof` / 实际地址对齐 / `atomic_is_lock_free()` / 非 lock-free 实现的编译期拒绝写成门禁，也未禁止静默回退到依赖进程内隐藏锁的 libatomic，存在把目标架构常见硬件能力写成所有编译器、所有 libc 或所有构建配置之无条件保证的风险 | **锁定 lock-free 原子 ABI 门禁。** 在选定目标架构与官方工具链 / 官方编译选项下强制上述性质；编译期拒绝非 lock-free 或错误对齐，不得降级；发布门禁检查实际生成代码。不得把硬件能力写成无条件保证 | §3，ADR-BA-37 |
| §3.3、ADR-BA-33 | 把不可变配置快照写成“只读 `ArrayBuffer` 或深度冻结且此后不再接受赋值的纯数据对象”，并以句柄持有快照、摘要写入句柄作为机制 | **撤回把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 单独描述为底层字节不可变的主张。** 选定唯一可执行机制：私有闭包中的规范序列化字节副本 + 私有摘要 + Activate 前复核，且不得导出 backing memory。Activate 必须在任何 SQL、持久 Store、migration、journal recovery 或 listen 之前核对 | §4，ADR-BA-38；对 ADR-BA-33 的有限度修订 |

第十轮对第九轮的订正，除上表直接修订者外全部保留。第九轮对第八轮的订正、第八轮对第七轮的订正、第七轮 §1 的当前源码发现、§3 对现有文件的映射、§6 公开 API 允许/禁止清单，以及“不得用内存默认或调用方注入填补 OpenBot 硬失败”的边界，除上表与第 3、4、6 节必需的增补外全部保留。

### 0.4 目标架构一致性（对应第十轮 §0.4，仅记录本轮差额）

第十轮对第九轮目标架构的四处追加修正全部保持：PTR 认领必须使用唯一的原子认领字；官方模块身份不得仅由 `gettid() == getpid()` 构成；配套兼容性以配对 Build ID 为准；Prepare / Activate 以已经加载的模块对象为模块真源。第九轮对第八轮的四处一致性修正同样全部保持：互斥量 memfd 不得施加 `F_SEAL_FUTURE_WRITE` 或 `F_SEAL_WRITE`；进程级唯一登记不得建立在某一个 `.node` 的 C 静态存储上；协议状态使用 `AUTHORITY_INSTANCE_BOUND`；`COMMITTED_UNCONSUMED` 覆盖事实 A 之后、生产身份建立成功之前的全部失败与中断。本轮只作四处追加修正：

1. 官方认领的最终发布必须通过单一原子发布对象完成。不得再使用独立的 `lifecycle_word` 作为第二发布对象，也不得把两次存储称为“同时发布”。
2. 失败投毒 CAS 只属于持有 start-path permit 的官方路径，并且只允许在第 2.4 节列出的错误与状态下执行。非官方 addon 永远不得投毒。
3. 目标架构上的 32 位认领字必须在官方构建中被证明为 lock-free，且地址自然对齐；非 lock-free 或错误对齐必须使构建失败，不得静默链接依赖隐藏锁的 libatomic。
4. 配置快照必须是规范私有快照，不得把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 单独当成底层字节不可变。

---

## 1. P1-01 锁定唯一发布协议（单一原子发布对象）

### 1.1 第十轮“同时发布”的问题

第十轮正确地选定了唯一认领原语：位于 PTR 认领区、与方案 B 提交权互斥量 ABI 分离的 `_Atomic uint32_t`，并通过 `atomic_compare_exchange_strong` 判定唯一胜者。本轮**不退回**登记互斥量，也**不引入**任何并列的第二认领原语。该 32 位原子字仍然是唯一认领原语。

第十轮却在同一份协议里安排了两个独立的发布字：`claim_word`（偏移 256）与 `lifecycle_word`（偏移 384）。它要求胜者先把 `claim_word` 从 `CLAIM_IN_PROGRESS` CAS 为 `CLAIM_OFFICIAL`，再以释放语义把 `lifecycle_word` 从 `REG_LIFE_NONE` 转为 `REG_LIFE_RESERVED_OFFICIAL`，并把这称作“同时发布”。这两次存储不是同一个原子操作。读者可以在第一字已发布、第二字尚未转换的窗口中观察到 `CLAIM_OFFICIAL` 且 `REG_LIFE_NONE`；若胜者在该窗口死亡，就会留下第十轮自己也承认的“字段与状态字不一致”。把两次存储称为“同时”并不能消除这个窗口，也不能告诉读者该窗口是可等待的、必须失败关闭的，还是只能审计的。

因此，本轮不再把两个字的两次存储称为同时发布，也不把“再写一个生命周期字”保留为官方认领的发布步骤。

### 1.2 选定的唯一发布协议：打包进同一 32 位原子发布字

**选定：** 第十轮的唯一 `_Atomic uint32_t` 认领字（固定偏移 256，4 字节对齐）同时作为**唯一发布对象**。认领视图与生命周期视图被打包在这同一个字中，通过一次 CAS 发布。打包方式为：

```c
/* 低 8 位：认领视图；次低 8 位：生命周期视图；高 16 位必须为 0 */
#define PUB_PACK(life, claim)  ((((uint32_t)(life)) << 8) | ((uint32_t)(claim)))
#define PUB_CLAIM(word)        ((uint32_t)((word) & 0xFFu))
#define PUB_LIFE(word)         ((uint32_t)(((word) >> 8) & 0xFFu))
```

字段名在 ABI 中仍称 `claim_word`（避免在尚未落地的 ABI version 1 上再引入第二个共享内存字），但语义上它是唯一发布字。实现中的局部变量可以称 `pub_word`，必须与 `claim_word` 指向同一位置。

**明确不采用：**

1. 保留独立 `lifecycle_word` 并规定“先写谁、后写谁”的双字协议。即使把顺序写清楚、并承诺不再使用“同时”一词，仍会留下双字中间窗，且与“最终发布点必须是一次原子发布”冲突。
2. 把认领重新交给 PTR 内的 `pthread_mutex_t`，或引入任何并列认领原语（第二原子字、登记互斥量、poll+CAS 线性化等）。
3. 把高 16 位挪作计数器、世代或其它协议载荷。高 16 位必须为 0；任何非零视为畸形状态。

认领视图与生命周期视图的合法枚举保持第十轮取值，只作为打包后的派生视图，而不是两个独立存储：

| 视图 | 值 | 名称 | 含义 |
|---|---|---|---|
| 认领 | `0` | `CLAIM_UNCLAIMED` | 尚无 addon 认领 |
| 认领 | `1` | `CLAIM_IN_PROGRESS` | 唯一胜者已进入身份字段写入 |
| 认领 | `2` | `CLAIM_OFFICIAL` | 官方认领已发布 |
| 认领 | `3` | `CLAIM_FAILED_CLOSED` | 认领路径已被失败关闭 |
| 生命周期 | `0` | `REG_LIFE_NONE` | 尚未进入官方保留 |
| 生命周期 | `1` | `REG_LIFE_RESERVED_OFFICIAL` | 官方认领已发布，生产身份尚未写入 |
| 生命周期 | `2` | `REG_LIFE_PRODUCTION_ACTIVE` | 生产身份已写入 |
| 生命周期 | `3` | `REG_LIFE_COMMITTED_UNCONSUMED` | 事实 A 已立，原 Child 未成功完成生产身份建立 |
| 生命周期 | `4` | `REG_LIFE_FAILED_CLOSED` | 官方路径已失败关闭 |

`claim_word` 只允许下列打包值。任何其它组合（包括 `CLAIM_OFFICIAL` 配 `REG_LIFE_NONE`，或 `CLAIM_UNCLAIMED` 配非 `REG_LIFE_NONE`）一律视为畸形状态并失败关闭：

| 打包值 | 名称 | 认领视图 | 生命周期视图 | 含义 |
|---|---|---|---|---|
| `0x00000000` | `PUB_UNCLAIMED` | `CLAIM_UNCLAIMED` | `REG_LIFE_NONE` | 启动器在允许 `exec` 之前写入的初值 |
| `0x00000001` | `PUB_IN_PROGRESS` | `CLAIM_IN_PROGRESS` | `REG_LIFE_NONE` | 唯一胜者正在写入认领方身份字段 |
| `0x00000102` | `PUB_OFFICIAL_RESERVED` | `CLAIM_OFFICIAL` | `REG_LIFE_RESERVED_OFFICIAL` | 官方认领的**唯一最终发布点** |
| `0x00000202` | `PUB_PRODUCTION_ACTIVE` | `CLAIM_OFFICIAL` | `REG_LIFE_PRODUCTION_ACTIVE` | 生产身份已由 Canonical 模块写入 |
| `0x00000302` | `PUB_COMMITTED_UNCONSUMED` | `CLAIM_OFFICIAL` | `REG_LIFE_COMMITTED_UNCONSUMED` | 事实 A 已立但生产身份未成功建立 |
| `0x00000402` | `PUB_OFFICIAL_FAILED` | `CLAIM_OFFICIAL` | `REG_LIFE_FAILED_CLOSED` | 官方认领已发布之后，官方持有者将本进程失败关闭 |
| `0x00000403` | `PUB_FAILED_CLOSED` | `CLAIM_FAILED_CLOSED` | `REG_LIFE_FAILED_CLOSED` | 官方路径在成功发布之前失败投毒，或胜者在发布前自行失败关闭 |

**最终发布点：** 官方认领的最终发布点是唯一胜者把 `claim_word` 从 `PUB_IN_PROGRESS` 成功 CAS 为 `PUB_OFFICIAL_RESERVED` 的那一次原子操作。成功之后，读者以获取语义观察到 `PUB_OFFICIAL_RESERVED` 即可同时信任：认领已是 `CLAIM_OFFICIAL`，生命周期已是 `REG_LIFE_RESERVED_OFFICIAL`，并且 `CLAIM_IN_PROGRESS` 期间写入的身份字段对读者可见。此后对 `PUB_PRODUCTION_ACTIVE` / `PUB_COMMITTED_UNCONSUMED` / `PUB_OFFICIAL_FAILED` 的转换，是已经发布的官方持有者对生命周期的单次后续转换，不是第二次“认领发布”。

偏移 384–511 的原生命周期区**撤回作为发布对象**。该 128 字节在 ABI version 1 中改为保留区，启动器清零，任何非零视为状态损坏。这是对尚未落地布局的明确冻结修订，实现必须按本文件而不是按第十轮偏移 384 的独立 `lifecycle_word` 编码。

### 1.3 共享内存 ABI、对齐与初始化顺序

PTR memfd 仍为启动器创建的未链接匿名 memfd，大小恰好 4096，固定继承为 Child 的 FD 4，施加与第九轮相同的封印：`F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`，不得施加 `F_SEAL_WRITE`、`F_SEAL_FUTURE_WRITE` 或 `F_SEAL_EXEC`。`memfd_create` 的名字仍只是调试标签，不是信任根，也不是查找键。该对象不得链接到 `/dev/shm` 或任何文件系统路径。AUTHORITY 的 `SCM_RIGHTS` 仍恰好三个 FD；键 33 仍写入该 memfd 的 `st_dev` + `st_ino`。

本轮在第十轮已冻结、且从未落地的 ABI version 1 布局上，只修订发布字语义与 384–511 保留区。所有多字节整数均为小端。认领 / 发布字必须 4 字节对齐。第 3 节的 lock-free 门禁适用于该字。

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
| `paired_build_id` | 48 | 32 | 启动器 | 启动器嵌入的配套 Build ID，见第十轮第 2 节；本轮不重开其生成规则 |
| `expected_pid` | 80 | 4 | 启动器（`fork` 后、`exec` 前） | Child 的 PID |
| `reserved2` | 84 | 4 | 启动器 | 必须为 0 |
| `expected_starttime` | 88 | 8 | 启动器（`fork` 后、`exec` 前） | `/proc/<child>/stat` 的 `starttime` |
| `boot_id` | 96 | 16 | 启动器 | `/proc/sys/kernel/random/boot_id` 的 16 字节 UUID 表示 |
| `bind_state` | 112 | 4 | 启动器 | `0` = `REG_BIND_EMPTY`（`fork` 前），`1` = `REG_BIND_RESERVED_FOR_PID`（允许 `exec` 之前必须为此值） |
| `reserved3` | 116 | 12 | 启动器 | 必须为 0 |
| `registry_nonce` | 128 | 32 | 启动器（`fork` 后、`exec` 前） | 高熵 nonce |
| `start_path_permit` | 160 | 32 | 启动器（`fork` 后、`exec` 前） | 启动路径一次性许可的高熵随机值，见第 2.3 节。不是认领原语，也不得被用来建立生产身份 |
| 头保留 | 192 | 64 | 启动器 | 必须为 0 |

第十轮把 160–255 全部标为头保留并要求为 0。本轮在尚未落地的 ABI 中把 160–191 分配给 `start_path_permit`，192–255 仍为保留零。实现必须按本表编码。

**256–383：认领 / 发布区（仅唯一 CAS 胜者在 `PUB_IN_PROGRESS` 期间写入身份字段）：**

| 字段 | 偏移 | 大小 | 写入者 | 说明 |
|---|---|---|---|---|
| `claim_word` | 256 | 4 | 启动器初值为 `PUB_UNCLAIMED`；此后仅经原子 CAS 转换 | `_Atomic uint32_t`，4 字节对齐，唯一发布对象 |
| `reserved_claim0` | 260 | 4 | 必须保持 0 | 填充到 8 字节对齐 |
| `claimer_pid` | 264 | 4 | 唯一胜者在 `PUB_IN_PROGRESS` 期间 | 必须等于 `expected_pid` 与 `getpid()` |
| `claimer_tid` | 268 | 4 | 唯一胜者在 `PUB_IN_PROGRESS` 期间 | `gettid()`，必须等于 `getpid()`（主线程排除条件之一） |
| `isolate_cookie` | 272 | 8 | 唯一胜者在 `PUB_IN_PROGRESS` 期间 | 官方主 isolate 的 N-API 实例数据地址或等价 cookie |
| `module_st_dev` | 280 | 8 | 唯一胜者在 `PUB_IN_PROGRESS` 期间 | **本已加载** `.node` 映像的 `st_dev`，不得用事后重新打开的路径替换 |
| `module_st_ino` | 288 | 8 | 唯一胜者在 `PUB_IN_PROGRESS` 期间 | **本已加载** `.node` 映像的 `st_ino` |
| `module_instance_token` | 296 | 8 | 唯一胜者在 `PUB_IN_PROGRESS` 期间 | 仅存在于本共享对象实例的令牌 |
| `claim_mono_ns` | 304 | 8 | 唯一胜者在 `PUB_IN_PROGRESS` 期间 | 认领时 `CLOCK_MONOTONIC` 时间戳，仅用于审计，不是时效时钟 |
| 认领保留 | 312 | 72 | 必须保持 0 | |

**384–511：** 必须保持全零。第十轮的独立 `lifecycle_word` 已撤回。任何非零视为状态损坏，失败关闭。

**512–4095：** 必须保持全零。任何非零视为状态损坏，失败关闭。

**强制初始化顺序：**

1. **启动器，在 `fork` 之前。** `memfd_create("cw-process-trust-registry", MFD_CLOEXEC | MFD_ALLOW_SEALING)`；`ftruncate(fd, 4096)`，不得省略；`fstat` 核对 `st_size == 4096` 并记录 `st_dev` / `st_ino`（供键 33 与 `S`）；`mmap(..., PROT_READ | PROT_WRITE, MAP_SHARED, ...)`；清零后写入魔数、ABI、`region_kind`、`region_size`、`claim_word_offset`、`arch_id`、glibc 版本、配套 Build ID；`claim_word` 置为 `PUB_UNCLAIMED`；`bind_state` 置为 `REG_BIND_EMPTY`。然后 `msync(MS_SYNC)`。依据 `msync(2)`，`MS_SYNC` 要求把已修改的共享页同步写回底层对象；这是启动器向随后 `exec` 之后重新 `mmap` 的 Child 发布头字段的显式屏障，不得以 sleep 代替。
2. **启动器，在 `fork` 之后、允许 Child `exec` 之前。** 读取 Child PID、`/proc/<child>/stat` 的 `starttime` 与 `boot_id`，写入 `expected_pid` / `expected_starttime` / `boot_id` / `registry_nonce` / `start_path_permit`。随后以释放语义把 `bind_state` 存为 `REG_BIND_RESERVED_FOR_PID`，再 `msync(MS_SYNC)`。然后 `fcntl(F_ADD_SEALS, F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL)`，`F_GET_SEALS` 必须恰好等于该集合。把该 FD 放到 Child 的固定编号 `4`，并仅清除 Child 端该 FD 的 `FD_CLOEXEC`。必须用显式控制平面屏障（例如管道关闭）允许 `exec`，不得以 sleep 等待。此时 `claim_word` 仍必须为 `PUB_UNCLAIMED`。**一旦允许 `exec`，启动器不得再修改认领 / 发布区（偏移 256–511）或绑定头。** 父启动器在交付后不是该字的合法写者。
3. **Child 侧任何原生模块在本进程内加载时，必须首先**（在获得任何 Authority 写入能力之前）以 FD 4 为源：`fstat` 确认是 memfd、长度为 4096；`F_GET_SEALS` 恰好符合上表；建立 `MAP_SHARED` + `PROT_READ | PROT_WRITE` 映射（封印方案与互斥量 memfd 相同，此后新建可写映射是允许的）；按获取语义读取头字段。缺失、类型错误、魔数错误、`abi_version` 错误、`region_kind` 不是 3、`bind_state` 不是 `REG_BIND_RESERVED_FOR_PID`、封印集错误、保留区非零（含 384–511 与 512–4095）、`claim_word_offset` 不是 256、pid / starttime / `boot_id` 与 `/proc/self` 不一致：该模块不得进入正常认领 CAS，更不得进入任何 Authority 写入路径。若定位字段（魔数、ABI、`region_kind`、`claim_word_offset`、大小、封印集）本身已损坏，则连失败投毒 CAS 也不得执行，见第 2.4 节。配套 Build ID、架构或 glibc 不匹配时的处理见第 2 节，不得与“头已损坏、无法安全定位发布字”混为一谈。
4. 通过第 3 步的结构核对、第 3 节的 lock-free / 对齐运行时核对，以及第 1.7 节官方身份检查与第 2.3 节 start-path permit 核对之后，才允许对 `claim_word` 执行第 1.4 节的正常认领 CAS。未通过官方身份检查、或不持有 start-path permit 的模块**不得**执行正常认领 CAS，也不得执行失败投毒 CAS，也不得把失败写成“本模块已认领”。
5. 只有官方身份检查通过、Build ID / 架构 / glibc 完全匹配、并且 CAS 从 `PUB_UNCLAIMED` 成功进入 `PUB_IN_PROGRESS` 的那一个模块实例，才可以写入认领区身份字段，再以一次 CAS 把 `claim_word` 从 `PUB_IN_PROGRESS` 转为 `PUB_OFFICIAL_RESERVED`。这是官方认领的唯一最终发布点。不得再写一个独立生命周期字来“补发布”。
6. 官方路径在发送 HELLO 之前必须已经达到 `PUB_OFFICIAL_RESERVED`，并且通过第 1.5 节的 official-start 验证。否则不得发送 HELLO。

C 静态变量只可用作**单个 `.node` 实例内的本地缓存**，源永远是 FD 4 上的那一份 memfd。缓存的合法用法见第 1.9 节。

### 1.4 原子状态转换、最终发布点与内存序

本小节的内存序名称采用 C11 `<stdatomic.h>`（ISO/IEC 9899:2011 §7.17.3）。实现可使用等价的 GCC / Clang `__atomic_*` 内建，但必须保持下列序，不得改用无序的普通加载 / 存储作为发布字的更新，也不得在目标官方构建中回退到依赖隐藏锁的 libatomic 实现（第 3 节）。

启动器在步骤 1–2 对绑定头的发布：先完成全部只读字段的普通写入（这些位置在 `exec` 之后不再被启动器修改），再对 `bind_state` 做 `memory_order_release` 存储，再 `msync(MS_SYNC)`，再施加 shrink/grow/seal，再允许 `exec`。Child 重新 `mmap` 之后，必须先对 `bind_state` 做 `memory_order_acquire` 加载；仅当值为 `REG_BIND_RESERVED_FOR_PID` 时，才可信任此前由启动器写入的绑定字段。`fork` 与随后对同一 memfd 的 `MAP_SHARED` 映射提供对象内容的可见性；`msync` 与 acquire/release 是本协议要求的显式配对，不得省略。

合法 CAS 仅限下表。除此之外的任何比较交换都是协议违规。

| 名称 | 期望 | 目标 | 谁可以执行 | 内存序（成功 / 失败） | 作用 |
|---|---|---|---|---|---|
| 正常认领 CAS | `PUB_UNCLAIMED` | `PUB_IN_PROGRESS` | 仅通过第 1.7 节官方身份、第 2.3 节 start-path permit，且 Build ID / 架构 / glibc 完全匹配的官方 addon | `acq_rel` / `acquire` | 唯一胜者判定 |
| 官方发布 CAS | `PUB_IN_PROGRESS` | `PUB_OFFICIAL_RESERVED` | 仅同一胜者 | `release` / `acquire` | **唯一最终发布点** |
| 官方路径失败投毒 CAS | `PUB_UNCLAIMED` | `PUB_FAILED_CLOSED` | 仅持有 start-path permit 的官方路径，且仅在第 2.4 节允许投毒的错误上 | `acq_rel` / `acquire` | 阻止随后的任何认领 |
| 胜者发布前自关闭 CAS | `PUB_IN_PROGRESS` | `PUB_FAILED_CLOSED` | 仅已经赢得正常认领 CAS、并且仍持有 start-path permit 的同一官方胜者，在发布前自身失败时 | `acq_rel` / `acquire` | 把未完成的发布转为终态失败，仍不是其它模块的许可 |
| 官方持有者后续转换 | `PUB_OFFICIAL_RESERVED` | `PUB_PRODUCTION_ACTIVE`、`PUB_COMMITTED_UNCONSUMED` 或 `PUB_OFFICIAL_FAILED` | 仅 `PUB_OFFICIAL_RESERVED` 的官方持有者 | CAS 或释放存储；读者获取加载 | 单次后续转换，禁止回退 |

正常认领 CAS：

```c
uint32_t expected = PUB_UNCLAIMED; /* 0x00000000 */
bool won = atomic_compare_exchange_strong_explicit(
    &claim_word,
    &expected,
    PUB_IN_PROGRESS,            /* 0x00000001 */
    memory_order_acq_rel,
    memory_order_acquire);
```

- 成功：本线程是本进程唯一胜者。`acq_rel` 使此前对本模块身份与 PTR 头的读取先于随后对认领区字段的写入，并使这些写入对随后观察到 `PUB_OFFICIAL_RESERVED` 的读者可见。
- 失败：本线程不是胜者。`expected` 为失败时读到的当前值（acquire）。随后必须按第 1.5 节、第 1.9 节与第 2.5 节分类，不得重试把他人的 `PUB_IN_PROGRESS`、`PUB_OFFICIAL_RESERVED` 或 `PUB_FAILED_CLOSED` 覆盖为自己的认领。

胜者在 `PUB_IN_PROGRESS` 期间用普通存储写入 `claimer_pid` / `claimer_tid` / `isolate_cookie` / `module_st_dev` / `module_st_ino` / `module_instance_token` / `claim_mono_ns`，这些字段在进入 `PUB_IN_PROGRESS` 之前必须为 0。写完后执行官方发布 CAS：

```c
uint32_t expected = PUB_IN_PROGRESS; /* 0x00000001 */
bool published = atomic_compare_exchange_strong_explicit(
    &claim_word,
    &expected,
    PUB_OFFICIAL_RESERVED,      /* 0x00000102 */
    memory_order_release,
    memory_order_acquire);
```

若该发布 CAS 失败（`claim_word` 已不是 `PUB_IN_PROGRESS`），视为状态损坏，官方路径失败关闭，不得把部分写入当成已认领。成功即完成最终发布，不得再对独立生命周期字执行第二次存储。第十轮“再以释放语义把 `lifecycle_word` 从 `REG_LIFE_NONE` 转为 `REG_LIFE_RESERVED_OFFICIAL`”的步骤**撤回**。

失败投毒 CAS 的操作数、允许条件与并发规则见第 2 节。它不是正常认领 CAS 的一种参数化形式：期望值、目标值、执行者与允许的错误集合都不同。

禁止回退转换，禁止从 `PUB_UNCLAIMED` 或 `PUB_IN_PROGRESS` 直接进入 `PUB_PRODUCTION_ACTIVE`，禁止任何模块把 `PUB_FAILED_CLOSED`、`PUB_OFFICIAL_FAILED` 或 `PUB_COMMITTED_UNCONSUMED` 恢复为 `PUB_UNCLAIMED` 或重新认领。


### 1.5 中间态分类、读者规则、official-start 验证

每一个可观察的发布字取值都必须归入下列三类之一。测试不得只检查返回错误，还必须检查读者是否按本分类行动，以及是否产生副作用。

| 状态 | 分类 | 说明 |
|---|---|---|
| `PUB_UNCLAIMED` | 初始态，不是中间窗 | 尚无认领，也尚未投毒。官方路径在通过全部核对后可做正常认领 CAS；在第 2.4 节允许的错误上可做失败投毒 CAS |
| `PUB_IN_PROGRESS`，且官方 addon 的 C 初始化**尚未返回** | **（a）可安全等待的短暂发布窗口** | 胜者正在写入身份字段或即将执行官方发布 CAS。并发读者可以做有界等待，但不得信任身份字段，不得 CAS 覆盖，不得把该状态当成认领成功 |
| `PUB_IN_PROGRESS`，且官方 addon 的 C 初始化**已经返回**，或有界等待已经到期，或启动器已观察到 Child 死亡 | **（b）必须失败关闭的永久不一致**；若进程已死，对启动器而言同时是 **（c）只能审计、不能恢复认领的状态** | 初始化已经结束却没有发布，或等待已经超过编译期上限。不得再把它当作短暂窗口。不得恢复为 `PUB_UNCLAIMED`，不得由另一 addon 接手 |
| `PUB_OFFICIAL_RESERVED`，且 official-start 在 addon 初始化返回后的验证**尚未完成** | **（a）可安全等待的短暂验证窗口**（仅对 official-start 自己的下一步而言；对其它 addon 已是已占用） | 最终发布已经完成，身份字段对获取加载的读者可见。official-start 必须立即执行第 1.5 节验证，不得再进入有界等待循环。其它模块按第 1.9 节情形 B 失败关闭 |
| `PUB_OFFICIAL_RESERVED`，验证已经通过，尚未做后续生命周期转换 | 已发布的稳定官方保留态，不是中间窗 | 允许发送 HELLO；后续只许由官方持有者转到 `PUB_PRODUCTION_ACTIVE`、`PUB_COMMITTED_UNCONSUMED` 或 `PUB_OFFICIAL_FAILED` |
| `PUB_PRODUCTION_ACTIVE` / `PUB_COMMITTED_UNCONSUMED` / `PUB_OFFICIAL_FAILED` / `PUB_FAILED_CLOSED` | 终态。后三个同时是 **（c）只能审计、不能恢复认领的状态** | 禁止恢复或重新认领。`PUB_PRODUCTION_ACTIVE` 是生产成功终态，其余是失败或未消费终态 |
| 任何非法打包值，包括 `0x00000002`（`CLAIM_OFFICIAL` + `REG_LIFE_NONE`） | **（b）必须失败关闭的永久不一致**，并作为 **（c）只能审计、不能恢复认领的状态** | 在本协议下，`CLAIM_OFFICIAL` 尚未附带 `REG_LIFE_RESERVED_OFFICIAL` 的组合**不是合法可达状态**。若测试夹具注入该值，实现必须失败关闭，而不是补写生命周期 |

**读者的 acquire / retry / 有界等待规则：**

1. 所有读者（包括本地缓存核对、公开 API 查询、并发 addon、official-start 验证）必须对 `claim_word` 使用 `memory_order_acquire` 加载。
2. 仅当值为 `PUB_OFFICIAL_RESERVED`、`PUB_PRODUCTION_ACTIVE`、`PUB_COMMITTED_UNCONSUMED` 或 `PUB_OFFICIAL_FAILED` 时，才可信任认领区身份字段。观察到 `PUB_IN_PROGRESS` 或 `PUB_UNCLAIMED` 或 `PUB_FAILED_CLOSED` 都不得把身份字段当作成功依据。
3. 并发读者若在官方 addon 初始化尚未返回时观察到 `PUB_IN_PROGRESS`，至多用 `CLOCK_MONOTONIC` 有界切片重复获取加载，观察该字是否变为 `PUB_OFFICIAL_RESERVED` 或 `PUB_FAILED_CLOSED`。总等待上限必须是编译期常量（建议不超过数秒，具体值在获批实现时锁定，但必须有限且不得来自可变环境变量）。超时不得延长 Authority 的 `CLOCK_BOOTTIME` 时效。等待者超时后只做本地失败关闭，**不得**擅自把发布字改为 `PUB_FAILED_CLOSED`（以免与仍存活、即将发布的胜者竞态）。不得使用 sleep 或随机调度作为等待实现或测试通过条件。
4. official-start 在自己发起的官方 addon 初始化返回之后，**不得**再对 `PUB_IN_PROGRESS` 做有界等待：初始化是主线程上的同步 C 初始化，返回即意味着发布窗口已经结束。此时必须立即按下列验证规则一次性判定。
5. 不得自旋重试正常认领 CAS 或投毒 CAS 以图覆盖他人的中间态或终态。

**official-start 在官方 addon 初始化返回后的验证规则：**

`official-start` 按第 1.7 节从 pinned 说明符加载官方 Child N-API。官方 addon 的 C 初始化必须在返回 JS 之前完成第 1.3 节步骤 3–5：要么成功发布 `PUB_OFFICIAL_RESERVED`，要么在允许的条件下执行失败投毒 / 胜者自关闭并返回失败，要么在头损坏等不得写入的条件下不修改发布字并返回失败。

初始化返回之后，`official-start` 必须：

1. 对 `claim_word` 做一次获取加载，不得插入 sleep。
2. 若初始化返回成功：发布字必须已经是 `PUB_OFFICIAL_RESERVED`，且 PTR 中的模块身份与刚刚加载的官方 addon 完全一致。全部成立才允许打开协议 FD 3 并发送 HELLO。若返回成功但发布字不是 `PUB_OFFICIAL_RESERVED`，视为协议违规与永久不一致，失败关闭，不得从 JS 补做发布 CAS，不得发送 HELLO。
3. 若初始化返回失败或抛出：官方路径失败关闭，不得发送 HELLO。若发布字已是 `PUB_FAILED_CLOSED`，保持该终态。若发布字仍是 `PUB_UNCLAIMED` 且本路径持有 start-path permit、定位字段可信、并且第 2.4 节允许投毒，则允许由仍在 C 初始化中的官方路径完成投毒；初始化已经返回到 JS 之后，不得再从 JS 执行投毒或认领 CAS。
4. 若初始化返回失败且发布字仍是 `PUB_IN_PROGRESS`：视为永久不一致，失败关闭，不得由其它模块接手，不得恢复为未认领。

### 1.6 胜者在每个发布边界死亡时的终态

“死亡”包括：胜者线程在测试夹具下被显式停止、C 初始化 abort / 未捕获的致命错误、进程被信号杀死，以及启动器观察到 Child 退出。测试必须在下列每一个边界用显式屏障暂停或注入故障，而不是依赖 sleep 或随机调度。下列终态是锁定的。

**边界 1：正常认领 CAS 已成功进入 `PUB_IN_PROGRESS`，身份字段尚未写完，胜者死亡。**

- 发布字的观察终态是 `PUB_IN_PROGRESS`。身份字段可能仍全零或只写了前缀，对任何非胜者都不可作为成功依据。
- 其它模块不得把该字改为自己的认领，也不得恢复为 `PUB_UNCLAIMED`。即使可以通过 `/proc/self/task` 证明原 `claimer_tid` 已不存在，这仍然只是失败关闭的额外证据，**不是**窃取认领的许可。
- 在官方初始化尚未返回的短暂窗口内，并发读者可以按第 1.5 节做有界等待。一旦初始化已经返回、等待到期或进程已死，该状态即成为永久不一致：官方路径失败关闭；启动器若观察到 Child 在 HELLO / 事实 A 之前退出，则记为 `ABORTED`。遗留的 `PUB_IN_PROGRESS` 对启动器只作审计，不能恢复认领，不能产生第二官方写端。

**边界 2：身份字段已经写完，官方发布 CAS 尚未成功，胜者死亡。**

- 观察终态仍是 `PUB_IN_PROGRESS`。与边界 1 的唯一差别是身份字段可能已经非零，但在发布完成之前，这些字段对读者仍不可作为认领成功的依据。
- 分类与禁止项与边界 1 完全相同：短暂窗口只存在于初始化返回之前；之后是永久不一致；进程已死时只能审计，不能恢复。不得因为身份字段“看起来已经完整”就把它当成 `PUB_OFFICIAL_RESERVED`。

**边界 3：`CLAIM_OFFICIAL` 已发布、生命周期尚未转换。**

- **在本协议下该边界不是合法可达状态。** 唯一最终发布 CAS 把认领视图与生命周期视图一起发布为 `PUB_OFFICIAL_RESERVED`。不存在“已经是 `CLAIM_OFFICIAL`、但仍是 `REG_LIFE_NONE`”的合法中间态。
- 若实现或故障注入使发布字出现 `0x00000002` 或其它非法打包值，一律按永久不一致失败关闭，只能审计，不能补写生命周期，不能恢复认领。
- 第十轮针对该边界所写的“`CLAIM_OFFICIAL` 已发布、`lifecycle_word` 转换前死亡”条款，由本段替代。

**边界 4：已经到达 `PUB_OFFICIAL_RESERVED`，official-start 验证尚未完成，胜者或进程死亡。**

- 发布字的观察终态是 `PUB_OFFICIAL_RESERVED`。身份字段对获取加载的读者可见。这证明官方认领已经发布，但不证明 official-start 已验证、已发送 HELLO，更不证明生产身份已建立。
- 若死亡发生在同一进程内、初始化已返回但验证函数尚未做出通过判定：official-start 不得发送 HELLO，官方路径失败关闭。已经发布的 `PUB_OFFICIAL_RESERVED` 不得被另一 addon 接管，也不得恢复为未认领。若官方持有者仍能执行后续转换，只许转为 `PUB_OFFICIAL_FAILED`；这不是必须成功的步骤。
- 若整个 Child 进程在验证前退出：启动器在事实 A 尚未成立时记为 `ABORTED`，不得解锁提交权互斥量。遗留的 `PUB_OFFICIAL_RESERVED` 只作审计，不可转让给另一进程或另一装配，不可重放。

**并发认领的唯一胜者：** 在同一时刻，至多一个线程的正常认领 CAS（`PUB_UNCLAIMED → PUB_IN_PROGRESS`）能够成功。该线程是唯一胜者。所有失败者必须立即进入第 1.9 节的分类。测试必须用显式屏障同时释放两个加载端。失败投毒 CAS 与正常认领 CAS 并发时的唯一胜者规则见第 2.5 节，不得与本段互相覆盖。

**初始化中断：** 若启动器在写完魔数之前、在 `bind_state` 转为 `REG_BIND_RESERVED_FOR_PID` 之前、或在 `msync` / 封印完成之前失败，Child 不得尝试修复头字段。观察到不完整或不可信的头，一律失败关闭，且不得执行正常认领 CAS，也不得执行失败投毒 CAS。

**畸形状态：** 包括但不限于：非法打包值、高 16 位非零、保留区非零、384–511 非零、`claim_word_offset` 不是 256、认领区在 `PUB_UNCLAIMED` 时身份字段非零、`PUB_OFFICIAL_RESERVED` 时身份字段全零、`module_instance_token` 为 0。一律失败关闭，不得尝试纠正后继续。

### 1.7 官方主线程、官方主 isolate、官方 addon 与加载顺序

第十轮 §1.6–§1.7 的官方身份定义与加载顺序保持，只把其中“`CLAIM_OFFICIAL` 且 `lifecycle_word == REG_LIFE_RESERVED_OFFICIAL`”的措辞改为本轮的 `PUB_OFFICIAL_RESERVED`。为使本文件独立可读，重申并精确化如下。三者必须**同时**成立，缺一不可。通过其中任何一项都不得单独视为官方模块认证。

**官方主线程（必要但不充分）：** `gettid() == getpid()` 成立。依据 `gettid(2)` / `getpid(2)`，在 Linux 上线程组首线程的 TID 等于 TGID / PID。该比较只可作为 **Worker 排除条件**，不得单独作为官方模块身份认证。执行认领或投毒的必须是该主线程本身，不得把工作排到线程池后再 CAS。

**官方主 isolate（必要但不充分）：** 必须是 `exec node dist/official-start.js` 之后 Node 创建的进程主 isolate，而不是 `worker_threads` 创建的附属 isolate。识别依据是 N-API 在该 isolate 首次初始化官方 addon 时保存的实例数据指针或等价 cookie。`worker_threads.isMainThread === true` 以及任何纯 JS 标志只许作为辅助，**不得**作为唯一或决定性检查。

**官方 addon（必要但不充分）：** 必须是由同一官方构建流程产出的那一份 Child N-API 映像，并且是 `official-start` 按 pinned 说明符**第一次**加载的官方原生模块。认领时写入的 `module_st_dev` / `module_st_ino` 必须来自**已经加载的**该映像。配套 Build ID 与启动器完全相同，是正常认领 CAS 的前提；Build ID 不匹配时不得做正常认领 CAS，但只要第 2.3 节 start-path permit 成立，官方路径仍可能被允许做失败投毒 CAS。不得用“Build ID 已匹配”单独替代 start-path permit，也不得用“磁盘上存在一份 `.node`”替代 official-start 发起的首次加载。

此外，当前进程的 `getpid()`、`/proc/self` 的 `starttime` 与 `boot_id` 必须与启动器写入的绑定头一致。这证明“本进程是启动器派生并绑定的那一个 Child”，仍然**不是**官方 addon 认证本身。非官方父进程可以把任意 memfd 放到 FD 4 上，但无法签发与官方 `S`、键 33 一致的合法 AUTHORITY。PTR 是本官方进程内的唯一性与互斥机制，不是跨进程的 Authority 来源。信任根仍然是 OS / 部署权限下的官方启动器（ADR-BA-02）。

**官方 `dist/official-start.js` 的原生加载顺序**保持第十轮 §1.7，任一步被调换即视为实现违反：

1. 不得在官方原生模块加载完成之前：创建 Worker、注册用户 hook、动态 `import()` 应用入口、加载非官方 addon，或执行任何会让应用代码先于官方登记运行的动作。ADR-BA-08 已要求启动器在 exec 边界剥离恶意 preload。
2. 立即从**构建期钉死**的说明符加载官方 Child N-API。路径只用于**第一次**定位文件；一旦加载成功，模块身份转为已加载对象的 inode / 持有 FD，见第 4 节。
3. 在该次 `dlopen` / N-API 注册期间，官方 addon 的 C 初始化必须在返回 JS 之前完成第 1.3 节步骤 3–5，或按第 2 节完成允许的失败投毒 / 自关闭。这一步发生在 `official-start` 继续求值、发送 HELLO、以及任何应用模块获得执行机会之前。
4. 仅当第 1.5 节的 official-start 验证通过（发布字为 `PUB_OFFICIAL_RESERVED`，且模块身份一致）时，`official-start` 才可以打开协议 FD 3 并发送 HELLO。
5. Canonical Process Trust 的官方 JS 模块可以在官方认领成功之后、发送 HELLO 前后加载，但仍不得加载应用模块。Prepare 只加载或引用官方 Provider / Durable Delegation Store 的官方 pinned 模块，见第 4 节。
6. 应用模块与非官方 addon 必须在官方认领完成之前不得被加载。它们在 `PUB_PRODUCTION_ACTIVE` 之前不得被 `official-start` 导入。若因实现错误而被加载，它们仍不得获得任何 Authority 写入能力，也不得执行失败投毒 CAS。

### 1.8 各加载形态的精确拒绝规则

本表订正第十轮 §1.8，使拒绝规则与单一发布对象、失败投毒限制一致。未改变的拒绝方向全部保留。

| 形态 | 允许的生产行为 | 精确拒绝规则 | 失败模式 |
|---|---|---|---|
| 官方启动入口，官方主线程，官方主 isolate，官方 addon，由启动器 exec，持有 start-path permit | 唯一首次正常认领，或在第 2.4 节允许时执行一次失败投毒；随后唯一提交观察与身份写入点 | 必须通过第 1.3–1.7 节与第 2、3 节全部适用检查。正常认领 CAS 还要求 Build ID / 架构 / glibc 完全匹配 | FD 4 缺失或不是本启动器对象、pid 不匹配：失败关闭且不得投毒。Build ID / 架构 / glibc 不匹配：官方路径按第 2.4 节投毒后失败关闭。登记已被其它模块占用：失败关闭，不得覆盖 |
| 同一官方 addon 映像在同一官方主 isolate 内被再次进入 | 不允许第二次正常认领 CAS 或投毒 CAS；若且仅若第 1.9 节情形 A 成立，允许幂等继续作为已有官方持有者 | 不得把重入当成新的认领成功，也不得再次投毒 | 身份字段不一致则失败关闭 |
| 同一 `.node` 映像被多个 Worker isolate 加载 | 不得独立建立，不得继承，不得二次消费，不得执行正常认领 CAS，不得执行失败投毒 CAS | `gettid() == getpid()` 失败，或 isolate cookie 不是官方主 isolate，或不持有 start-path permit | `worker_or_subprocess_production_forbidden` |
| Worker 先于官方主 isolate 尝试认领或投毒 | 不得 CAS（含投毒），不得阻塞官方随后的合法认领，不得留下 `PUB_IN_PROGRESS` 或 `PUB_FAILED_CLOSED` | 若测试夹具强行跳过身份检查并让 Worker 写入发布字，属于实现缺陷 | Worker 失败关闭 |
| Worker 晚于官方主 isolate 尝试认领或投毒 | 可见同一 FD 4，但不得成为写端，不得投毒 | 即使 PID 相同，模块身份或 isolate cookie 核对按第 1.9 节失败 | 同上 |
| 同一进程、同一官方主 isolate 加载两份不同 realpath 的 `.node` 副本 | 禁止第二份建立、借用第一份状态或执行失败投毒 | 两份都看到同一 FD 4。第二份即使 PID、TID、isolate cookie 与第一份相同，也不持有未消费的 start-path permit，且模块身份不同 | `duplicate_native_module` |
| 嵌套 `node_modules` 中的重复 SDK / addon、复制文件 | 同上 | 与不同 realpath 相同。硬链接若落到同一 inode 且动态链接器映射为同一共享对象实例，则走第 1.9 节本地缓存路径 | 复制文件：`duplicate_native_module`；同一映像重入：按第 1.9 节 |
| 两份 addon 同时竞争正常认领 | 只能有一个正常认领 CAS 成功 | 显式屏障同时释放；失败者按第 1.9 节分类为“另一 addon 已占用”，不得进入 HELLO 成功路径，不得改做投毒去覆盖胜者 | 失败者失败关闭，且无第二写端 |
| 官方路径失败投毒与合法认领并发 | 按第 2.5 节唯一胜者规则 | 见第 2.5 节；非官方端永远不得投毒 | 投毒成功则全部后续认领失败；合法认领若已发布则不得被投毒覆盖 |
| SDK Root / CLI bundle 主 isolate，同一官方进程，生命周期已是 `PUB_PRODUCTION_ACTIVE` | 只能查询或附着已经由官方路径成功建立的状态 | 不得自行 CAS，不得自行提交观察，不得投毒 | `COMMITTED_UNCONSUMED`、未建立或失败关闭时拒绝 |
| `child_process` / 孙进程 | 不得建立或继承生产身份，不得投毒 | 新进程有新的 pid；即便误继承 FD 4，`expected_pid` / `starttime` 也不匹配。官方 Child 在进入稳定运行后应对 FD 4 设置 `FD_CLOEXEC`，但这不是对 `fork` 而无 `exec` 的完整防御 | 显式拒绝 |
| CJS `require` / CJS 包装 | 明确不支持生产身份建立（ADR-BA-06） | 官方入口与登记认领在非 ESM 官方路径上显式拒绝 | 显式拒绝，不得 silently 走 ESM 快照 |
| 原生模块加载失败、FD 4 无法映射、头定位字段损坏 | 无生产建立，不得投毒 | 官方路径一开始失败关闭。公开 API 在无法核对此登记时，不得把本地 JS 快照单独写成已建立 | `native_registry_unavailable` 或 `ptr_state_corrupt` 或等价 |
| 官方路径 Build ID / 架构 / glibc 不匹配，但定位字段完好 | 不得正常认领；允许一次失败投毒 | 见第 2.4 节 | `paired_build_id_mismatch` 或架构 / glibc 不匹配；发布字为 `PUB_FAILED_CLOSED` |
| 非官方 addon 遇到 Build ID / 架构 / glibc 不匹配或任何其它错误 | 不得正常认领，**不得投毒** | 只许本地失败关闭，必须把发布字留在原状态（通常仍为 `PUB_UNCLAIMED`，除非已被官方路径占用或投毒） | 本地失败；不得改变他人的发布字 |

Worker 与主 isolate 共享同一 OS 进程、同一 PID、同一 FD 表，因此**能够**看到同一份登记。这不是继承 Production Authority 的许可，也不是执行失败投毒的许可。

### 1.9 “本 addon 已由本地缓存认领”与“另一 addon 已经占用 PTR”

必须区分下列两种情形。测试必须分别断言，不得合并成一个“已经认领”通过条件。本小节订正第十轮 §1.9，使判定改看打包发布字，并补上对 `PUB_FAILED_CLOSED` 的不可恢复规则。

**情形 A：当前 addon 已经由本地缓存认领。** 仅当下列条件同时成立时，才允许把一次重入当作“我已经是官方持有者”，并且**不得**再次执行正常认领 CAS 或失败投毒 CAS：

1. 本共享对象实例的 C 静态本地缓存标明“本实例已成功认领”，并保存了当时写入 PTR 的 `module_instance_token`；
2. 对 `claim_word` 的获取加载为 `PUB_OFFICIAL_RESERVED`、`PUB_PRODUCTION_ACTIVE`、`PUB_COMMITTED_UNCONSUMED` 或 `PUB_OFFICIAL_FAILED`（后两个不得被当成生产成功，只表示“是我发布的认领，现已进入对应终态”）；
3. PTR 中的 `module_st_dev` / `module_st_ino` / `module_instance_token` / `isolate_cookie` / `claimer_tid` 与**本实例**在首次认领时记录的值完全一致。

这只覆盖同一已加载共享对象实例的重入。它不是第二份登记。若发布字为 `PUB_COMMITTED_UNCONSUMED` 或 `PUB_OFFICIAL_FAILED`，重入只许审计与拒绝生产入口，不得把该重入写成生产已建立。

**情形 B：另一个 addon 已经占用 PTR。** 若 `claim_word` 为 `PUB_IN_PROGRESS`、`PUB_OFFICIAL_RESERVED`、`PUB_PRODUCTION_ACTIVE`、`PUB_COMMITTED_UNCONSUMED`、`PUB_OFFICIAL_FAILED` 或 `PUB_FAILED_CLOSED`，并且第 A 项的模块身份核对**不**成立，则当前模块必须失败关闭。尤其是：

- 不得因为 `claimer_pid == getpid()` 就认为“这是我自己的认领”；
- 不得因为 `claimer_tid == gettid()` 就认为“这是我自己的认领”；
- 不得因为 `isolate_cookie` 等于当前 isolate cookie 就认为“这是我自己的认领”；
- 不得因为观察到 `PUB_FAILED_CLOSED` 就认为“我可以把字恢复为 `PUB_UNCLAIMED` 并重新认领”；
- 不得因为自己也持有或抄录了 `start_path_permit` 的字节，就执行失败投毒去覆盖一个已经存在的认领或投毒终态。

同一官方主 isolate、同一主线程加载的第二份 `.node` 副本，会与第一份共享 PID、TID 与 isolate cookie，这正是必须用 `module_st_dev` / `module_st_ino` / `module_instance_token` 区分的理由。

本地缓存与 PTR 不一致（例如缓存声称已认领，但 PTR 不是已发布的官方状态，或 token 不匹配）视为损坏，失败关闭，不得尝试重新 CAS 覆盖。

第九轮 §7.2 把可选的进程私有 canary memfd 排除在登记机制之外的决定保持：若实现仍创建仅用于审计的私有 memfd，它不得替代 FD 4，不得被继承，不得用于激活，也不得当作认领原语或发布对象。

---

## 2. P1-02 统一 Build ID 失败投毒 CAS 语义

### 2.1 第十轮投毒条款的不一致

第十轮已经要求：非官方模块不得执行把 `CLAIM_UNCLAIMED` 转为 `CLAIM_FAILED_CLOSED` 的“投毒”CAS；官方路径在 Build ID 或官方身份检查失败、并且认领字仍为 `CLAIM_UNCLAIMED` 时，允许一次投毒。与此同时，第十轮 §1.3 步骤 3–4 又写：配套 Build ID 不匹配或未通过官方身份检查的模块不得进入认领 CAS。这四条并排放在一起时，会出现下列缺口：

1. 没有区分“正常认领 CAS”与“官方路径失败投毒 CAS”，读者容易把“不得进入认领 CAS”读成“连投毒也不许”，或把“官方身份检查失败仍可投毒”读成“非官方模块也可以在失败时写发布字”。
2. 没有说明：当失败原因就是 Build ID 不匹配时，如何识别这仍然是官方路径。不能用“Build ID 已匹配”来识别官方路径，也不能只用“进程里加载了一份 `.node`”。
3. 没有逐项规定架构不匹配、glibc 不匹配、PTR 头损坏、非官方模块身份是否允许投毒。
4. 没有锁定投毒 CAS 与合法认领 CAS 并发时的唯一胜者规则，包括已经发布、已经投毒、以及双方都从 `UNCLAIMED` / `IN_PROGRESS` 竞争的情形。
5. 虽然写了非官方模块不得投毒，但第十轮 §1.8、§1.9 与 ADR-BA-31 没有把“投毒成功后不得恢复、不得重新认领”写成与正常占用同等强度的规则。

本轮在不修改第十轮原文文件的前提下，于本文件中修订上述条款的实质，使第 1.3、1.4、1.5、1.8、1.9 节与 ADR-BA-31 的投毒相关句子全部与本节一致。第十轮关于配套 Build ID 的生成、嵌入、构建清单输入、互斥量头 `mutex_offset = 128`、以及“匹配仍不是形式化 ABI 证明”的决定全部保持，本轮不重开。

### 2.2 正常认领 CAS 与官方路径失败投毒 CAS

二者必须作为两种不同的 CAS 来实现与测试，不得写成同一个函数的“失败时换一个目标值”。

| 项目 | 正常认领 CAS | 官方路径失败投毒 CAS |
|---|---|---|
| 期望值 | `PUB_UNCLAIMED` | `PUB_UNCLAIMED` |
| 目标值 | `PUB_IN_PROGRESS` | `PUB_FAILED_CLOSED` |
| 目的 | 成为本进程唯一官方认领胜者 | 在官方启动已经失败时，阻止任何随后的模块成为写端 |
| 执行者 | 仅持有未消费 start-path permit、并通过第 1.7 节官方身份检查的官方 addon | 仅持有未消费 start-path permit 的官方路径。不要求 Build ID 匹配——不匹配正是一种允许投毒的错误 |
| 额外前提 | PTR 头定位字段完好；`arch_id`、glibc 主次版本与配套 Build ID 均与本映像逐项精确相等；lock-free 与对齐核对通过 | PTR 头定位字段完好，因而可以安全地定位偏移 256 的发布字；错误类型属于第 2.4 节允许投毒的集合 |
| 失败后 | 按第 1.9 节分类，不得覆盖 | 按第 2.5 节分类，不得覆盖已发布或已投毒的状态，不得改做正常认领 |
| 非官方 addon | 永远不得执行 | 永远不得执行 |

胜者在已经进入 `PUB_IN_PROGRESS` 之后、发布之前自身失败时，只允许第 1.4 节的“胜者发布前自关闭 CAS”（`PUB_IN_PROGRESS → PUB_FAILED_CLOSED`）。这不是失败投毒 CAS，也不是其它模块可以调用的操作。其它模块观察到 `PUB_IN_PROGRESS` 时，仍须遵守第 1.5 节，不得投毒覆盖。

### 2.3 官方路径的识别：start-path permit

当失败原因就是配套 Build ID 不匹配（或架构 / glibc 不匹配）时，不能再用“Build ID 已匹配”来判断当前加载是不是官方路径。本轮锁定下列合取条件。全部成立，才允许执行失败投毒 CAS。缺一不可。该识别**不是**生产身份，也不得用环境变量建立。

1. **执行中的代码是官方 Child N-API 映像中的官方初始化例程**（官方源码编译出的官方 `.node`）。即使其嵌入的配套 Build ID 与 PTR 头中启动器写入的值不一致，它仍然是官方代码，因而才可能被允许投毒。一份非官方 `.node` 即使被放在相似路径上，也不具备执行投毒的许可。
2. **本次加载由官方启动路径发起。** 内核提供的 `/proc/self/cmdline`（NUL 分隔的 argv）必须表明：当前进程是官方 Node 解释器正在执行启动器钉死的 `official-start` 绝对路径（与 `exec` 时使用的 pinned 说明符一致）。这是启动路径证明，不是“磁盘上存在一份 `.node`”。
3. **官方主线程：** `gettid() == getpid()`，并且投毒 CAS 就在该线程的 C 初始化中执行。
4. **本官方共享对象实例的首次 C 初始化**（由该映像的 C 静态标志证明）。重入不得再次投毒。
5. **start-path permit 成立。** 启动器在允许 `exec` 之前，向 PTR 绑定头偏移 160 写入 32 字节高熵 `start_path_permit`。官方 C 初始化必须核对该字段非全零，并把它与本映像 C 静态区中“本实例已消费启动许可”的本地标志绑定：许可只许被官方初始化消费一次，消费只表现为进程私有状态，**不得**再引入第二个共享内存认领原语，不得对 `start_path_permit` 本身做 CAS 来竞争认领。非官方 addon 即使能够读到该 32 字节，也**不得**据此执行投毒或认领。

上述条件合称“持有 start-path permit 的官方路径”。它回答的是“谁被允许在 Build ID 不匹配时写 `PUB_FAILED_CLOSED`”，而不是“谁已经建立生产身份”。环境变量、JS 全局、可被用户代码桩掉的 `isMainThread`，以及“进程中已经 `dlopen` 了一份 `.node`”，都不是 start-path permit。

必须保持诚实：一份完全恶意的原生模块如果已经获得 FD 4 的可写映射，从能力上可以改写发布字。协议能强制的是官方实现与任何自称遵守本协议的 addon 不得投毒；它不能在封印方案 A 下为可变 PTR memfd 提供内容完整性。这与第 8 节关于可变 memfd 与 `pidfd_getfd(2)` 的残留风险是同一类限制，不得在本节被写成已经闭合。

### 2.4 逐项错误是否允许失败投毒

| 错误 | 官方路径（start-path permit 成立） | 非官方 addon |
|---|---|---|
| 配套 Build ID 不匹配，且第 2.4.1 节所述定位字段完好 | **允许**一次失败投毒 CAS | **禁止**投毒；只许本地失败关闭，不得修改发布字 |
| 架构不匹配（`arch_id` 与本映像不一致），定位字段完好 | **允许**一次失败投毒 CAS | **禁止** |
| glibc 主次版本不匹配（头字段、`__GLIBC__` / `__GLIBC_MINOR__` 与 `gnu_get_libc_version()` 未精确相等），定位字段完好 | **允许**一次失败投毒 CAS | **禁止** |
| PTR 头损坏，或定位字段不可信：魔数 / `abi_version` / `region_kind` / `claim_word_offset` / `region_size` / 封印集错误，或映射失败，因而不能安全地把偏移 256 当作发布字 | **禁止**投毒。不得向一个不可信偏移执行 CAS。官方路径只许本地失败关闭 | **禁止**投毒，也不得写入 |
| 非官方模块身份（不持有 start-path permit，不是 official-start 发起的首次官方加载，或模块 inode / 实例令牌不是 pinned 官方映像） | 不适用：官方路径在 permit 成立时就是官方代码。若 official-start 错误地加载了一份非官方 `.node`，该非官方代码不得被信任去投毒；official-start 只能在初始化失败或验证失败后本地失败关闭 | **禁止**投毒。这是本表的强制行，优先于其它错误 |

**2.4.1 定位字段完好** 指同时成立：FD 4 是长度为 4096 的 memfd；封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`；`magic`、`abi_version == 1`、`region_kind == 3`、`claim_word_offset == 256`、`region_size == 4096`；384–511 与 512–4095 及头保留区符合本文件；`bind_state` 的获取加载为 `REG_BIND_RESERVED_FOR_PID`。pid / starttime / `boot_id` 不匹配属于“不是本启动器绑定的 Child”，官方路径必须失败关闭；若定位字段完好，允许投毒，以免同一错误进程中的另一份模块再去认领。若定位字段已经不可信，则不得投毒。

Build ID / 架构 / glibc 不匹配时，官方路径**不得**先做正常认领 CAS 再“改判”失败。它必须跳过正常认领，只在 `PUB_UNCLAIMED` 上尝试一次投毒。非官方 addon 在任何错误下都不得进入这两种 CAS。

第十轮 §2.4 A.3“不相等：不得 CAS 为 `CLAIM_OFFICIAL`；官方路径按第 1.4 节允许把仍为 `CLAIM_UNCLAIMED` 的认领字一次 CAS 为 `CLAIM_FAILED_CLOSED`”由本段取代，并明确：这里允许的是失败投毒 CAS，不是正常认领 CAS；非官方 addon 不得走该分支。第十轮 §2.4 的其余验证顺序（互斥量头核对、提交观察之前的配套 Build ID 复核、`mutex_offset == 128`、匹配仍不是形式化证明）保持。

### 2.5 投毒与合法认领并发的唯一胜者规则

唯一线性化点仍是方案 B 的提交权解锁，本节不把它改成 poll+CAS。本节只约束同一 Child 进程内、对唯一发布字的 CAS 竞争。硬件对这一个 `_Atomic uint32_t` 的成功 CAS 给出唯一胜者。

| 观察到的当前状态 | 失败投毒 CAS | 正常认领 CAS | 锁定规则 |
|---|---|---|---|
| 双方都从 `PUB_UNCLAIMED` 竞争 | 成功则字成为 `PUB_FAILED_CLOSED` | 成功则字成为 `PUB_IN_PROGRESS` | 恰好一个成功。若投毒成功，合法认领失败，此后不得再认领。若合法认领成功，投毒失败，投毒方不得覆盖 `PUB_IN_PROGRESS`，只许按第 1.5 节观察并在必要时本地失败关闭 |
| 已经是 `PUB_IN_PROGRESS` | 必须失败。投毒的期望值只是 `PUB_UNCLAIMED` | 后来者的正常认领必须失败 | 不得把他人的 `PUB_IN_PROGRESS` 投毒为 `PUB_FAILED_CLOSED`。只有已经赢得该 `PUB_IN_PROGRESS` 的官方胜者，才可以在发布前自身失败时做自关闭 CAS |
| 已经是 `PUB_OFFICIAL_RESERVED`（或更后的官方已发布状态） | 必须失败，不得覆盖 | 必须失败 | 已发布的官方认领不被投毒撤销。若已发布的持有者不是 official-start 期望的官方模块，official-start 验证失败并失败关闭，但不得恢复为 `PUB_UNCLAIMED`，不得重新认领，也不得对已发布状态投毒。该残留由第 8 节诚实保留 |
| 已经是 `PUB_FAILED_CLOSED` | 必须失败 | 必须失败 | 终态。任何其它 addon 都不得恢复或重新认领 |
| 已经是 `PUB_OFFICIAL_FAILED` 或 `PUB_COMMITTED_UNCONSUMED` | 必须失败 | 必须失败 | 同样是不可恢复终态 |

测试必须用显式屏障构造上表每一行，包括“双方都从 `PUB_UNCLAIMED` 同时释放”。不得以 sleep 或随机调度代替。无论哪一侧获胜，都必须同时断言发布字终态、双方返回值，以及失败者没有 SQL / Store / migration / journal / listen / HELLO 成功路径。

### 2.6 投毒成功后的终态与审计

投毒 CAS 成功之后：

- 发布字的终态必须是 `PUB_FAILED_CLOSED`（`CLAIM_FAILED_CLOSED` + `REG_LIFE_FAILED_CLOSED`）。
- 官方路径必须失败关闭，不得发送 HELLO，不得进入提交观察成功路径，不得写入生产身份。
- 任何其它 addon——无论官方副本还是非官方副本——都不得把该字恢复为 `PUB_UNCLAIMED`，不得执行正常认领 CAS，不得再次投毒“纠正”该状态。
- 审计必须记录这是官方路径失败投毒，并记录原因分类（`paired_build_id_mismatch`、架构不匹配、glibc 不匹配，或绑定身份不匹配）。审计不得把投毒写成一次成功的官方认领。
- 启动器在事实 A 尚未成立时把该 Child 视为 `ABORTED`，不得解锁。

### 2.7 对第十轮 §1.3、§1.4、§1.5、§1.8、§1.9 与 ADR-BA-31 的一致性订正摘要

下列句子以本文件为准，第十轮原文不再作为实现依据：

- §1.3 步骤 3 末句“配套 Build ID 与本映像嵌入值不完全匹配：该模块不得进入认领 CAS，更不得进入任何 Authority 写入路径。官方启动路径必须失败关闭”修订为：不得进入**正常认领 CAS**；在定位字段完好且 start-path permit 成立时，官方路径必须按第 2.4 节执行一次失败投毒 CAS 然后失败关闭；非官方 addon 不得进入任何 CAS。
- §1.3 步骤 4“未通过官方身份检查的模块不得执行 CAS”修订为：未通过官方身份检查、或不持有 start-path permit 的模块，既不得执行正常认领 CAS，也不得执行失败投毒 CAS。
- §1.3 步骤 5 与 §1.4 中“转为 `CLAIM_OFFICIAL`，同时把 `lifecycle_word` 转为 `REG_LIFE_RESERVED_OFFICIAL`”全部撤回，改为一轮官方发布 CAS 进入 `PUB_OFFICIAL_RESERVED`。
- §1.4 投毒句修订为第 2.2–2.6 节的完整规则；“官方身份检查失败”不再被单独写成投毒许可——非官方身份永远不得投毒。
- §1.5 中“`lifecycle_word` 与 `claim_word` 不一致”修订为“非法打包值”，因为已经不再存在第二发布字；`CLAIM_OFFICIAL` 却仍为 `REG_LIFE_NONE` 不再是“发布窗口未结束”，而是畸形状态。
- §1.8、§1.9 按本文件第 1.8、1.9 节执行，并补上投毒禁止与不可恢复规则。
- ADR-BA-31 的有限度修订见第 10 节。其“唯一认领原语是 32 位原子认领字”的决策保持，但发布对象、投毒执行者与 Build ID 失败分支以本轮为准。

### 2.8 配套 Build ID 规则保持（独立可读摘录）

配套 Build ID 仍是同一官方构建流程对第十轮 §2.3 构建清单（输入集合本轮不改）做 SHA-256 得到的 32 字节值，分别嵌入官方启动器与 Child N-API。`mutex_abi_tag = 0x43574D31` 只标识协议版本。互斥量头 `mutex_offset` 仍为 128。Child 必须在正常认领 CAS 成功之前以及任何提交观察之前逐字节核对 PTR 头与互斥量头中的 Build ID。精确匹配仍然不是内部 mutex 布局的形式化证明。不匹配必须失败关闭；匹配不得被写成“ABI 已形式化验证”。平台范围保持 Linux 5.3+（推荐 5.4+），同一 PID 命名空间，`linux/amd64` 与 `linux/arm64`，glibc 2.30+；musl 及其它 libc 不得被声称支持。


---

## 3. P1-03 锁定 lock-free 原子 ABI

### 3.1 第十轮表述的不足

第十轮正确地选定 `_Atomic uint32_t` 与 `atomic_compare_exchange_strong`，并指出在 `linux/amd64` 与 `linux/arm64` 上，自然对齐的 32 位字通常对应 `CMPXCHG` 或 `LDAXR` / `STLXR` / `CAS`。该观察作为**硬件能力说明**是对的，但不能被写成：

- 对每一个编译器版本、每一种 libc、每一种官方或非官方构建配置都无条件成立的保证；
- 可以静默链接 libatomic，由进程内隐藏锁模拟 32 位 CAS 的许可；
- 只凭“目标架构常见如此”就省略编译期检查、对齐检查与生成代码门禁。

若官方构建实际上把对该字的 CAS 降级为带隐藏锁的 out-of-line `__atomic_compare_exchange_4`，则：锁对象不在 PTR 布局中、不可审查、不能随 memfd 共享语义被定义，并且会在信号、fork、或隐藏锁地址冲突时引入第十轮已经拒绝的“第二种认领原语”。本轮必须把 lock-free 写成可拒绝的构建与发布条件。

### 3.2 目标架构上的强制 ABI 性质

下列性质是官方启动器与官方 Child N-API 在目标架构 `linux/amd64` 与 `linux/arm64` 上的**官方构建强制条件**，不是对所有编译器、所有 libc 或所有构建配置的无条件保证。任一条件在官方构建中不成立，构建必须失败，不得降级，不得继续产出可发布二进制。

1. `sizeof(_Atomic uint32_t) == 4`。
2. `_Alignof(_Atomic uint32_t) >= 4`。
3. `claim_word` 的 ABI 偏移为 256，`256 % 4 == 0`；PTR 映射基址必须页对齐（`mmap` 对 memfd 的常规结果），因而实际地址 `base + 256` 满足 4 字节自然对齐。实现必须在初始化时用运行时断言确认 `claim_word` 的实际地址满足 `((uintptr_t)&claim_word) % 4 == 0`；若发现未对齐，失败关闭，并且该路径必须被负向构建 / 负向测试覆盖。
4. 对该宽度、该对齐的对象，`atomic_is_lock_free((const volatile void *)&claim_word)` 在官方 C 初始化中必须为真。建议同时在编译期使用 `__atomic_always_lock_free(4, 0)`（GCC / Clang 扩展）作为静态拒绝条件。
5. 非 lock-free 实现必须在编译期被拒绝。不得生成“运行时发现非 lock-free 再改走隐藏锁”的回退路径。

C 侧必须包含等价于下列内容的编译期检查（获批实现阶段写入官方原生源文件，本轮不添加源码）：

```c
_Static_assert(sizeof(_Atomic uint32_t) == 4, "claim_word width");
_Static_assert(_Alignof(_Atomic uint32_t) >= 4, "claim_word align");
_Static_assert(256 % 4 == 0, "claim_word offset");
#if !__atomic_always_lock_free(4, 0)
#error "official claim_word requires lock-free 4-byte atomics"
#endif
```

若某官方工具链没有 `__atomic_always_lock_free`，不得“跳过检查继续编译”；该工具链不得被用于官方发布，直到以经审查的等价编译期常量检查替代并更新本门禁。

### 3.3 禁止静默回退到带隐藏锁的 libatomic

官方启动器与官方 Child N-API 在目标架构上：

- 不得为了对 `claim_word` 的 4 字节原子操作而静默链接 `libatomic`；
- 不得在官方 `.node` / 启动器中留下由 `libatomic` 满足的未定义符号 `__atomic_compare_exchange_4`、`__atomic_load_4`、`__atomic_store_4`、`__sync_val_compare_and_swap_4` 或等价 4 字节带锁入口；
- 不得使用依赖进程内隐藏锁表的软件 CAS 来实现发布协议。

允许链接 libatomic 只适用于其它宽度或其它非发布路径对象，且必须在审查中单独证明：这些符号不会被发布字的更新用到。默认假设是：官方发布构建不需要、也不应当为 4 字节原子去链接 libatomic。若某次构建为了发布字而需要 `libatomic`，这本身就是门禁失败，而不是可以接受的可移植性回退。

### 3.4 GCC / Clang 版本、编译选项与生成代码门禁

**工具链下限（官方发布构建）：** GCC 11.0 或更新，或 Clang 14.0 或更新。二者都必须以 C11 或 C17 编译官方 C 源文件（`-std=c11` 或 `-std=c17`，或经审查的、原子语义等价的 C++ 编译模式）。不得在 `__STDC_NO_ATOMICS__` 被定义的配置上构建官方二进制。低于上述版本的编译器，即使目标架构硬件支持 32 位 CAS，也不得作为官方发布工具链，除非后续独立审查接受一份书面等价性证明并修订本门禁。

本下限的理由是：官方构建需要成熟的 C11 原子、编译期 `__atomic_always_lock_free(4, 0)`，以及可审查的将 4 字节 CAS 降为硬件指令的行为。它不是“凡低于该版本就一定生成带锁代码”的命题，也不是“凡达到该版本就一定 lock-free”的无条件保证。因此还需要编译选项与生成代码检查。

**编译选项：** 官方发布构建必须使用经构建清单锁定的选项集（第十轮 §2.3 已要求把完整编译选项纳入配套 Build ID）。其中必须包括语言标准，必须不包括会把 4 字节原子降为软件锁的审查未通过选项。不得依靠未写入清单的默认值。

**生成代码发布门禁（官方 `.node` 与官方启动器，分别针对 `linux/amd64` 与 `linux/arm64`）：**

1. 编译期静态断言与 `#error` 必须实际存在于被编译的官方翻译单元中。
2. 发布前必须用确定性的目标码检查（例如对相关目标文件或最终二进制做 `objdump` / 符号化扫描，由构建系统执行，而不是手工目视一次）证明：对 `claim_word` 的比较交换被降为 lock-free 硬件指令——在 `linux/amd64` 上为带 `LOCK` 的 `CMPXCHG`（或经审查的等价指令）；在 `linux/arm64` 上为 `CAS` / `CASA` / `CASAL` / `CASL`，或 `LDXR`/`LDAXR` 与 `STXR`/`STLXR` 构成的等价序列。
3. 同一检查必须证明：最终二进制没有把 4 字节原子的未定义符号交给 `libatomic` 去满足。
4. 检查失败则发布构建失败。不得用警告代替错误，不得输出“仍然可运行、只是带锁”的产物。

这些门禁证明的是“这一次官方构建的生成代码符合本协议”，不是对未来每一种编译器补丁或发行版私有降级路径的形式化证明。

### 3.5 访问范围：仅同一 Child 中的官方原生模块；启动器交付后不再改认领区

`claim_word` 以及认领区身份字段，在 `exec` 被允许之后，只许由同一 Child 进程中的官方原生模块按第 1.4 节与第 2 节访问或更新。具体限制：

- 父启动器在允许 `exec` 之后，必须不再修改认领 / 发布区。它只在交付前把 `claim_word` 初始化为 `PUB_UNCLAIMED`。
- 非官方 addon、应用模块、插件、Worker 附属 isolate 都不得写该字。非官方 addon 对它的合法操作至多是获取加载以便按第 1.9 节失败关闭。
- 测试夹具可以对发布字做故障注入，但控制平面与故障注入助手不得在 release 构建中被识别。

同进程恶意代码改写 PTR 仍受第 8 节可变 memfd 无内容完整性的限制；本节锁定的是官方实现的访问范围，不是内容完整性证明。

### 3.6 构建检查与负向失败

必须增加下列构建期负向测试。被测构建必须失败，且不得产出被当作官方发布的二进制。不得降级为运行时警告。

| ID | 强制条件 | 期望 |
|---|---|---|
| ATOM-01 | 官方翻译单元缺少第 3.2 节静态断言，或断言被条件编译关掉 | 构建失败 |
| ATOM-02 | 以测试夹具强制 `__atomic_always_lock_free(4, 0)` 为假，或模拟非 lock-free 配置 | 构建失败，不得链接 libatomic 继续 |
| ATOM-03 | 以打包属性或故意错误的偏移使 `claim_word` 失去自然对齐（例如把发布字放到偏移 257） | 构建失败，或在无法于编译期捕获时于官方初始化的对齐断言处失败关闭且不得进入 CAS；官方发布构建必须能在编译期捕获布局错误 |
| ATOM-04 | 目标码检查发现发布 CAS 不是 lock-free 硬件指令，或 4 字节原子符号由 libatomic 满足 | 发布门禁失败 |
| ATOM-05 | 强制 `sizeof(_Atomic uint32_t) != 4` 或 `_Alignof(_Atomic uint32_t) < 4` 的负向配置 | 构建失败 |

---

## 4. P1-04 真正不可变的配置快照

### 4.1 第十轮表述的不足

第十轮正确地要求：Prepare / Activate 必须以已经加载的官方模块对象为模块真源，配置摘要必须绑定一份在 Prepare 时读取一次的快照，并且禁止在两阶段之间重新读取可变 `process.env` 或可变配置文件。本轮保持这些原则。

第十轮 §3.3 却把“不可变缓冲区”举例为“只读 `ArrayBuffer` 或深度冻结且此后不再接受赋值的纯数据对象”。这不足够：

- 普通 `ArrayBuffer` 或 Node `Buffer` 的底层字节，并不因为被某个 JS 对象持有就变成不可变。任何仍持有同一 backing memory 的视图、切片、N-API 外部缓冲或其它 alias，都可以改写字节。
- `Object.freeze()` 只冻结 JS 对象表面的属性可写性，不冻结 `ArrayBuffer` / `Buffer` 的底层字节，也不阻止用另一个引用替换句柄上的快照字段。
- 把摘要“写入句柄”如果意味着摘要与快照引用一起暴露在可被应用模块触及的句柄对象上，则替换引用或篡改摘要都可以在 Activate 之前发生，且不一定被“深度冻结”发现。

因此，不得再把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` **单独**描述为底层字节不可变。

### 4.2 选定机制：规范私有快照

**选定唯一可执行机制：规范私有快照。** 即：在官方私有闭包中保存一份规范序列化的字节副本，计算私有摘要，Activate 在任何有副作用的动作之前复核，并且**不得导出 backing memory**。

具体规则：

1. Prepare 成功封印句柄之前，把本启动实例允许使用的配置输入**读取恰好一次**，按 RFC 8949 CDE（与本协议其它规范编码一致）序列化为确定的字节序列。这是快照的唯一内容真源。
2. 该字节序列被复制进 official-start / Canonical 官方模块的**私有闭包**（或等价的官方进程私有状态），此后不再从 `process.env`、可变配置文件或其它可变来源重读。
3. 对这份私有字节计算 SHA-256，得到 32 字节私有摘要。摘要只保存在同一私有闭包中（可选地再在官方原生模块的私有内存中保存一份，供原生核对），**不得**作为可写字段暴露在 Prepare 句柄上，不得写入 PTR 可变区，不得写入环境变量或磁盘配置文件。
4. Prepare 句柄对外只携带不透明能力令牌（句柄世代 / 句柄标识）。句柄不得暴露快照的 `ArrayBuffer`、`Buffer`、`.buffer`、TypedArray 视图，或任何可触及 backing memory 的访问器。
5. 若需要向诊断路径提供只读配置视图，必须返回与私有字节**断开 backing** 的结构化深拷贝（纯 JSON 兼容数据），而不是原快照的 view。
6. Activate 使用不透明令牌在私有闭包中找回同一份字节与同一份摘要，重新计算 SHA-256 并比对。任何令牌无效、世代不匹配、字节与摘要不一致、或闭包中已无对应快照的情况，都必须拒绝。

快照不得包含密钥明文；密钥材料继续走既有封印密钥路径，不得因本段而被复制进可打印摘要或诊断深拷贝。环境变量仍不得建立生产身份。即使快照中含有非信任类运行参数，它们也不能替代官方握手、方案 B 与 Canonical 写入。

### 4.3 为何单独使用其它选项不足

- **仅私有闭包字节副本、没有规范编码与私有摘要、没有 Activate 前复核（单独使用选项 a）：** 可以减少 backing memory 泄漏，但不能可靠检测句柄被替换、闭包绑定被测试夹具或后续实现错误改写、或 Activate 用错了另一份副本。没有规范编码，摘要本身也不良定义。
- **仅规范序列化 + 摘要，但摘要或字节暴露在句柄 / ArrayBuffer 上（单独使用不完整的选项 b）：** 检测能力取决于摘要存储位置。若攻击者或错误代码能同时改字节与暴露在外的摘要，复核即被架空。必须把摘要放在私有闭包，且不得导出 backing memory。
- **仅经过 ABI 审查的原生只读快照对象（单独使用选项 c）：** 例如对私有 memfd 施加 `F_SEAL_WRITE`，或对匿名页做 `mprotect(PROT_READ)`。这可能成为未来的加强，但会引入新的原生 ABI 表面，需要单独的 ABI 审查。本轮不开放该表面，也不把它写成已经选定的机制。即便将来引入，它也不能单独替代 Prepare 句柄世代防重放，以及“配置来源只读取一次”的规则。
- **仅只读部署挂载或不可变制品：** 与第十轮相同，它们是推荐的部署补充，不能替代进程内规范私有快照，也不能替代已加载模块对象同一性。

### 4.4 创建者、所有权、可访问引用、摘要、存储与生命周期

| 项目 | 锁定规则 |
|---|---|
| 创建者 | `official-start` 所在的官方装配路径，在 Prepare 期间、官方模块对象已经加载之后、句柄封印并返回之前 |
| 所有权 | official-start / Canonical 官方模块的私有闭包（官方进程私有状态）。应用代码不是所有者 |
| 可访问引用 | 应用模块、插件、非官方 addon 在 Prepare 之后都不得取得快照的可写 backing memory，也不得取得原字节的 view。不透明句柄不是 backing 引用 |
| 摘要算法 | SHA-256，输入为 RFC 8949 CDE 规范序列化后的私有字节，一次计算 |
| 摘要存储位置 | 仅私有闭包（及可选的官方原生私有内存），以不透明令牌为键。不在公开句柄字段、PTR、环境或配置文件中 |
| 生命周期 | 随本次启动实例 `S` 的成功 Prepare 创建；Activate 成功或本进程失败关闭之后必须消费 / 作废，不得被另一次 Activate 或另一次启动实例重放。新的尝试必须是全新的启动实例 `S` |

### 4.5 Prepare / Activate 规则与零副作用

配置来源只读取一次。**禁止**在 Prepare 与 Activate 之间重新读取可变 `process.env`、可变配置文件或其它可变来源作为配置真源。Activate 即使观察到环境变量已被更改，也必须继续只使用原规范私有快照；若实现重新读取环境，测试必须失败。

Activate 必须接受且只接受本官方 Child、本官方 isolate 持有的那一份 Prepare 句柄，并在构造任何有副作用对象之前重新核对：

- 不透明令牌有效，世代匹配，不是被重放的旧 Prepare 句柄；
- 句柄封印完整，未被替换为另一对象；
- `S`、`authority_id`、isolate cookie、键 33 与当前登记一致；
- 句柄对应的已加载模块对象仍是当前官方 isolate 中的那些对象，其持有文件身份与 PTR 认领区一致；
- 若执行 pinned 路径的 inode 比较，当前目录项必须仍指向同一 inode；任何失配都必须拒绝；
- 私有快照字节的重新计算摘要与私有摘要完全一致；句柄上若被测试夹具挂上替换引用或伪造摘要，一律忽略并以私有闭包为准，令牌对不上则拒绝；
- 进程信任状态已经是 `PUB_PRODUCTION_ACTIVE` / `PRODUCTION_ACTIVE`。

任一核对失败：Activate 拒绝，不得连接 SQL，不得创建持久 Store，不得执行 migration，不得恢复 journal / outbox，不得 listen，不得改用另一份句柄、调用方传入对象或临时默认实现。不得提供“重新 Prepare 后再 Activate”的生产捷径来绕过一次已经失败或已经绑定的启动实例。

`COMMITTED_UNCONSUMED`、`ABORTED`、仅环境声明、仅 `AUTHORITY_INSTANCE_BOUND`、仅 `ASSEMBLY_PREPARED`、或仅事实 A 而未完成身份写入，都**未**授权 Activate。

### 4.6 已加载模块对象原则与官方顺序保持

第十轮 §3.2 选定的模块机制保持：`official-start` 在应用模块之前把官方 Child N-API 加载一次；Prepare 与 Activate 必须操作这个已经加载的模块对象，不得把可变磁盘路径当作第二真源重新 `dlopen`；第一次加载时持有 `st_dev` / `st_ino`；官方 Provider 与 Durable Delegation Store 同样在 Prepare 期间或更早从 pinned 说明符加载一次；Activate 可以（且 TOCTOU-01 要求必须）对 pinned 路径再做一次仅比较 inode 的部署一致性检查；同一 inode 被原地改写仍是残留风险。

官方顺序保持第十轮 §3.5，仅把发布状态改写为 `PUB_OFFICIAL_RESERVED` / `PUB_PRODUCTION_ACTIVE`：

1. 启动器派生并 exec 官方 Child；剥离 preload（ADR-BA-08）；交付协议 FD 3 与登记 FD 4。
2. `official-start` 按第 1.7 节**先**加载官方 N-API，完成原子认领并经第 1.5 节验证到达 `PUB_OFFICIAL_RESERVED`，不加载应用模块。
3. 完成 HELLO / AUTHORITY 验证，进入 `AUTHORITY_INSTANCE_BOUND`（一次性实例绑定，不等于生产身份建立）。互斥量头中的配套 Build ID 必须在进入提交观察之前按第十轮 §2.4 B 核对。
4. **Prepare：** 无副作用检查官方 Provider 与 Delegation Store；一次性加载官方 pinned 依赖并持有已加载对象与规范私有快照；成功则封印不透明句柄并进入 `ASSEMBLY_PREPARED`。若仍是硬失败桩或依赖缺失，**不得发送 `ASSEMBLY_READY`**，`ABORTED`。
5. 仅当 Prepare 通过：发送 `ASSEMBLY_READY`，进入 COMMIT / READY / 方案 B 解锁。
6. 原 Child 完成提交观察，Canonical 模块写入生产身份（激活边界，`PRODUCTION_ACTIVE` / `PUB_PRODUCTION_ACTIVE`）。
7. **Activate：** 按第 4.5 节核对之后，才允许构造官方 Store、建立生产 SQL 连接、按官方路径显式执行 migration / journal recovery（若部署要求）、构造并祝福官方 Provider 与 Delegation Store。构造时使用已加载对象与规范私有快照，不得按可变路径重新加载，不得重新读取环境变量。
8. 全部成功后才 listen。

---

## 5. 状态机保持（本轮不重开）

第九轮第 3 节的完整协议状态定义、转换图与 `COMMITTED_UNCONSUMED` 终态定义全部保持。第十轮第 5 节“本轮不重开”的声明继续有效。本轮不修改进入条件，不重开方案 B，不把提交观察写成第二线性化点，不重开第九轮封印方案 A。为使本文件独立可读，仅重申必须继续成立的要点：

- `AUTHORITY_INSTANCE_BOUND` 是一次性 Authority 绑定 / 防重放标记，不是事实 A，不是生产身份。
- 提交观察是事实 A 之后由原 Child 执行的：干净 `pthread_mutex_clocklock` 返回 0 → 只读核对元数据 → 释放观察锁 → Canonical Process Trust Module 写入生产身份。不得再称作“Authority 消费”。
- 唯一线性化点仍是方案 B：仍活着的 `T_owner` 在已发送合法 COMMIT、并已验证 `COMMIT_VERIFIED_READY` 之后，成功 `pthread_mutex_unlock`（或等价健壮 futex 解锁）。不得改为 poll+CAS。
- `COMMITTED_UNCONSUMED` 是且仅是：事实 A 已经成立，但原 Child 没有成功完成生产身份建立。它是终态，不限于观察前退出，也包括观察失败或超时、仍存活但报告失败、观察成功后身份写入前退出或崩溃、以及 Canonical 模块拒绝写入。不得记为 `PRODUCTION_ACTIVE`。不得产生第二 Child 消费、第二 Assembly、Authority 转让或重放。事实 A 已立但未达到 `PRODUCTION_ACTIVE` 时，任何公开 API 一律拒绝。
- 若事实 A 未立，失败仍是 `ABORTED`。READY 前 Child 退出，启动器不得解锁。

本轮仅要求打包发布字中的生命周期视图与上述协议状态对齐：`PRODUCTION_ACTIVE` 对应 `PUB_PRODUCTION_ACTIVE`；`COMMITTED_UNCONSUMED` 对应 `PUB_COMMITTED_UNCONSUMED`（进程仍存活时）；不得出现协议状态与发布字互相矛盾却对外宣称成功的实现。独立 `lifecycle_word` 不再存在，因此也不再要求“两个字一致”；非法打包值直接视为损坏。

第九轮 §3.3 转换图与 §3.5 时序表保持有效，本文件不重复绘制。若实现只改认领或快照机制而不保持该状态机，应在审查中被拒绝。

PTR 字段写入权限在第十轮第 4 节基础上作如下有限度修订，其余保持：`claim_word` 的合法转换以本文件第 1.4 节与第 2 节为准；启动器交付后不得再写认领区；`lifecycle_word` 一行撤回，384–511 视为保留零；失败投毒 CAS 只许官方路径在第 2.4 节条件下把 `PUB_UNCLAIMED` 转为 `PUB_FAILED_CLOSED`；非法定写者改写只读绑定头或保留区仍为损坏。三条 memfd 仍不得共享锁字、认领字或提交状态字。`F_SEAL_SHRINK` / `GROW` / `SEAL` 仍不提供内容完整性；同 UID `pidfd_getfd(2)` 仍是残留风险。

---

## 6. 更新后的源码变更矩阵（仍只是设计）

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。它以第十轮 §6 / 第九轮 §6 为底本，只增加本轮订正所要求的差额。未列出的先前行仍然有效。

| 位置 | 第十轮要求（保持） | 本轮增补 | 对应问题 |
|---|---|---|---|
| `native/cw-launcher`（新） | 按第十轮写 PTR 头与配套 Build ID；`claim_word` 初值为未认领；`mutex_offset = 128`；交付后不再改绑定头 | 初值为 `PUB_UNCLAIMED`；写入 `start_path_permit`；交付后不得再修改认领 / 发布区；不得再初始化独立 `lifecycle_word` | P1-01，P1-02，P1-03 |
| `native/cw-commit-authority`（新） | 原子认领字；官方身份检查后再 CAS；认领前与提交观察前核对 Build ID | 唯一发布对象为打包后的 `claim_word`；实现第 1.4 节全部合法 CAS；区分正常认领 CAS 与失败投毒 CAS；非官方路径不得包含可执行的投毒分支；编译期与发布门禁满足第 3 节 | P1-01，P1-02，P1-03 |
| `src/official-start.ts`（新） | 在任何应用模块之前同步加载官方 N-API 并完成认领 | 初始化返回后按第 1.5 节验证 `PUB_OFFICIAL_RESERVED`；Prepare 创建规范私有快照与不透明令牌，不得把 backing memory 交给句柄 | P1-01，P1-04 |
| `src/auth/production-bootstrap.ts` | 句柄绑定已加载对象身份；Activate 不得重新读取 `process.env` | 按第 4 节使用规范私有快照与私有摘要复核；拒绝句柄重放、引用替换、字节或摘要篡改 | P1-04 |
| `src/auth/process-trust.ts` | 继续不得把冻结环境声明写成生产建立；该源码级 P0 必须在获批实现中单独拆除 | 无本轮额外豁免 | 既有源码缺口 |
| 协议编解码模块（新，不公开导出） | 审计区分认领成功、另一 addon 占用、Build ID 不匹配、Prepare 对象失配 | 审计区分失败投毒、投毒与合法认领的竞争结果、发布边界死亡、快照复核失败 | P1-01，P1-02，P1-04 |
| 构建系统（获批后） | 生成构建清单与 32 字节 `paired_build_id` | 加入第 3 节 lock-free / 对齐 / 生成代码门禁与 ATOM-* 负向构建 | P1-03 |
| `src/errors.ts` | 第十轮已列错误码 | 至少再增加：`ptr_publication_window_timeout`、`ptr_publication_state_corrupt`、`ptr_official_start_verify_failed`、`ptr_failure_poisoned`、`ptr_poison_forbidden`、`atomic_abi_not_lock_free`、`prepare_handle_replay_forbidden`、`prepare_config_snapshot_mismatch`（若尚未存在） | 可审计失败 |
| 测试与构建门禁 | CLAIM-*、BID-*、TOCTOU-*、PTRF-* | 加入第 7 节 PUB-*、POISON-*、ATOM-*、SNAP-*；按本轮修订 CLAIM / BID / TOCTOU / PTRF 期望 | 测试矩阵 |

第七轮 §3.3、第八轮、第九轮与第十轮的禁止项全部保持：不得为了“先跑起来”把缺失 Principal / Binding 从 503 改为回退；不得把 deny-by-default 或 memory delegation 接进真实生产装配；不得开始 CW-09-03 或合并 PR #2；不得把设计文件改写成“已实现”。

公开 API / 导出允许清单保持第九轮 §6 引用的第八轮 §10.2 与第七轮 §6。本轮不新增任何公开生产信任建立能力，尤其不得公开认领写端、投毒入口、Prepare 句柄构造器、快照 backing memory、提交观察原语、测试封印夹具或 Build ID 覆盖接口。`COMMITTED_UNCONSUMED` 以及任何“事实 A 已立但未 `PRODUCTION_ACTIVE`”的状态，对公开 `bootstrapProductionTrustedRuntime()` 必须是拒绝。

部署与回滚保持第十轮 §6 的补充，并增加：运维必须能区分 `PUB_IN_PROGRESS` 短暂窗口、`PUB_OFFICIAL_RESERVED`、`PUB_FAILED_CLOSED`（官方投毒）与 `PUB_OFFICIAL_FAILED`。不得把“已经投毒”显示为“可以再次认领”。本文件不授权生产切流。工作区相对 `2c97f17` 只应增加本文件（以及既有未跟踪的 r1-r1 残留），并且本文件本轮不得被提交。


---

## 7. 修订后的确定性测试矩阵

测试必须同时断言**授权结果**与**副作用**。被拒绝、被中止或处于 `COMMITTED_UNCONSUMED` 的 bootstrap，不得创建或连接 Store，不得运行 migration，不得恢复 journal，不得暴露生产 Runtime。不得以 sleep 或随机调度作为通过条件。控制平面使用已锁定的模式：独立控制 `SOCK_SEQPACKET`、显式屏障、`SIGSTOP` / `SIGCONT`、监督者 `waitid` 后再释放（第六轮 §16.4）。发布步骤的暂停必须使用显式屏障与可控故障注入，在每一个 claim / lifecycle 发布边界挡住胜者并观察读者。控制 FD 与故障注入助手不得在 release 构建中被识别。这些是设计级用例；本轮不添加、不运行它们。测试通过不等于实现验收。

**任何测试都不得要求证明“启动器解锁那一刻 Child 仍然存活”。** 也不得把 pidfd 轮询写成该保证。测试只断言选定语义。每一项都必须断言选定协议语义，不得要求选定 Linux 原语不能保证的性质。任何测试都不得要求证明 shrink/grow/seal 提供了内容完整性，或证明同 UID 无法 `pidfd_getfd(2)`，或证明配套 Build ID 匹配是形式化 ABI 证明。任何测试都不得只检查返回错误而不检查副作用。

### 7.1 保留并按本轮语义修订的既有套件

必须保留并以本轮语义执行（不得降覆盖）：

- 既有实现回归与第六轮 T-01～T-20、XT-01～XT-08（含 XT-07-A～I）、DT-01～DT-26（含 DT-06-01～10 与 DT-06-A～J）、屏障 B0–B10（含 `B8c-pre`）。凡涉及互斥量封印的期望，继续按第九轮第 1.3 节最终封印集：互斥量 memfd 不得被断言为拥有 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`。
- 第八轮 SC-R6-01～12、14～21 保持；SC-R6-13 及其 SC-R7-13W 保持“可以解锁且为 `COMMITTED_UNCONSUMED`”的期望，并延伸到 CONS-* 所覆盖的观察后失败。
- SC-R6-17 / SC-R6-18 / SC-R7-WORKER-* / SUBPROC-01 / CJS-01 必须改按第 1 节的 FD 4 单一发布字执行，而不是只检查某一个 `.node` 的 C 静态变量、`Symbol.for`、独立 `lifecycle_word`，或“健壮登记互斥量”。
- SC-R7-CLOCK-*、SC-R7-MEMFD-*、SC-R7-META-*、SC-R7-OB-01/02、MM-01～06、CONS-01～06 保持。MM-03 / MM-06 对登记 memfd 的封印期望保持 shrink/grow/seal。
- REG-01～06 保持覆盖目标，但机制期望改为打包后的原子发布字。REG-04 必须改为：用显式屏障同时释放两个加载端，恰好一个 `PUB_UNCLAIMED → PUB_IN_PROGRESS` 的 CAS 成功并最终发布 `PUB_OFFICIAL_RESERVED`；另一个按第 1.9 节情形 B 失败关闭。不得再写“登记互斥量 / 原子认领”并列，也不得再断言独立 `lifecycle_word` 被单独发布。
- SC-R8-ABI-01 保持第十轮修订：在架构 / glibc / `sizeof` / alignment 已匹配的前提下，若 `mutex_abi_tag` 或 `arch_id` 或 glibc 字段不匹配，仍须在 `pthread_mutex_clocklock` 之前失败关闭。配套 Build ID 不匹配的专门用例仍由 BID-01 承担，并由 POISON-01 精确化官方路径投毒行为。
- SC-R8-PREP-01 中“替换官方模块路径或配置摘要”的笼统期望，分别由 TOCTOU-01 与 SNAP-* 精确化；SC-R8-PREP-02（硬失败桩）保持。
- 构建与发布门禁保持第十轮 §7.1 的方向，并增加第 3 节 lock-free / 对齐 / 生成代码检查。

### 7.2 保留并修订：认领原语与官方身份（CLAIM-*）

CLAIM-01～10 全部保留编号与覆盖目标，按本轮发布字修订期望。主要修订：凡写 `CLAIM_OFFICIAL` 作为成功发布的，改为 `PUB_OFFICIAL_RESERVED`；CLAIM-08 的“`lifecycle_word` 与 `claim_word` 不一致”改为注入非法打包值（含 `0x00000002`）；CLAIM-05 必须额外断言 Worker 不得执行失败投毒 CAS、不得留下 `PUB_FAILED_CLOSED`。其余步骤与副作用期望保持第十轮 §7.2，并继续禁止把相同 PID / TID / isolate cookie 当成自己已认领。

### 7.3 保留并修订：配套 Build ID（BID-*）

BID-01～03 全部保留。BID-01 / BID-03 增补：当受试者是持有 start-path permit 的官方路径时，除不得发布 `PUB_OFFICIAL_RESERVED`、不得进入提交观察成功路径外，还必须对仍为 `PUB_UNCLAIMED` 的发布字执行一次失败投毒，终态为 `PUB_FAILED_CLOSED`（与 POISON-01 交叉引用，不得写成两项互相矛盾的期望）。BID-02 保持正向匹配路径，匹配不得被写成形式化布局证明。

### 7.4 保留并修订：Prepare / Activate TOCTOU（TOCTOU-*）

TOCTOU-01、TOCTOU-03、TOCTOU-04 保持第十轮覆盖。TOCTOU-02（替换快照对象或篡改字节 / 摘要）的精确期望改由 SNAP-01～03 承担；本编号保留为指向这三项的别名，以免旧审查清单悬空。TOCTOU-03 必须继续断言：变更 `process.env` 或可变配置文件但原规范私有快照保持完好时，Activate 只使用原快照，不得把新的环境值当作配置真源。

### 7.5 保留并修订：PTR 字段与损坏状态（PTRF-*）

PTRF-01～04 全部保留。PTRF-02 的屏障位于正常认领 CAS 成功之后、官方发布 CAS 之前，与 PUB-01 / PUB-02 交叉；期望仍是其它模块不得窃取，官方路径失败关闭，不得 `PRODUCTION_ACTIVE`。PTRF-03 改为注入非法打包值或 384–511 非零，而不是“两个发布字不一致”。PTRF-04 必须把本轮新增的 PUB-*、POISON-*、SNAP-* 失败路径纳入“Activate 之前全部失败路径零副作用”的探测集合。

### 7.6 本轮新增：发布边界与读者（PUB-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| PUB-01 | 胜者在进入 `PUB_IN_PROGRESS` 之后、身份字段写完之前被屏障暂停或注入死亡 | 显式屏障挡住胜者；并发读者获取加载；然后分别测试：继续释放胜者完成发布、有界等待未到期、初始化已返回或等待到期、进程死亡 | 暂停期间读者不得把该状态当成认领成功，不得信任身份字段，不得 CAS 覆盖。若随后胜者被允许完成发布，读者最终可观察到 `PUB_OFFICIAL_RESERVED`。若在该边界死亡或初始化已返回仍停留在 `PUB_IN_PROGRESS`，则为永久不一致，官方路径失败关闭，不得恢复未认领 | 失败者与死亡路径无 HELLO 成功、无身份写入、无 SQL / Store / listen |
| PUB-02 | 胜者在身份字段写完之后、官方发布 CAS 之前被屏障暂停或注入死亡 | 同 PUB-01，只是屏障更靠后；读者仍能看到尚未发布的非零身份字段 | 在发布完成前，读者仍不得信任这些字段。死亡或返回后仍为 `PUB_IN_PROGRESS` 时，按永久不一致失败关闭，不得因为字段“看起来完整”而放行 | 同 PUB-01 |
| PUB-03 | 注入 `CLAIM_OFFICIAL` 配 `REG_LIFE_NONE`（`0x00000002`）或其它非法打包值 | 夹具在验证或读者路径之前写入非法值（release 不可见） | `ptr_publication_state_corrupt` 或 `ptr_state_corrupt`，失败关闭。不得补写生命周期，不得当作短暂窗口等待 | 无 HELLO 成功路径，无激活 |
| PUB-04 | 胜者已发布 `PUB_OFFICIAL_RESERVED`，official-start 验证之前被屏障暂停或注入死亡 | 屏障位于发布 CAS 成功之后、第 1.5 节验证完成之前 | 读者可以信任已发布的身份字段，但其它 addon 不得接手。验证尚未通过时不得发送 HELLO。进程在事实 A 之前死亡则为 `ABORTED`，遗留状态只作审计，不可转让、不可重放 | 无第二写端；死亡路径无生产身份、无 SQL / Store / listen |
| PUB-05 | official-start 在 addon 初始化返回成功后做验证 | 官方正向路径；初始化返回后立即获取加载，无 sleep | 发布字必须是 `PUB_OFFICIAL_RESERVED` 且模块身份一致，才允许发送 HELLO | 副作用仍只发生在身份写入之后 |
| PUB-06 | addon 初始化返回成功，但发布字不是 `PUB_OFFICIAL_RESERVED` | 夹具让初始化声称成功却不执行或未完成发布 CAS | official-start 验证失败，失败关闭，不得从 JS 补发布，不得发送 HELLO | 无副作用 |
| PUB-07 | 读者在每个合法中间态上的观察 | 用显式屏障分别停在 PUB-01 / PUB-02 / PUB-04 的窗口，采样并发读者 | 分类必须符合第 1.5 节：未返回的 `PUB_IN_PROGRESS` 可有界等待；返回后或超时后必须失败关闭；`PUB_OFFICIAL_RESERVED` 对其他 addon 已是占用 | 读者路径无写端、无副作用 |
| PUB-08 | 启动器交付后修改认领区被禁止 | 夹具在允许 `exec` 之后让启动器尝试写 `claim_word` 或身份字段 | 协议违规；官方实现不得包含该写路径。若夹具强制写入，Child 必须把不一致视为损坏并失败关闭 | 无生产建立 |

PUB-01、PUB-02、PUB-04 覆盖第 1.6 节边界 1、2、4 的死亡与读者观察；PUB-03 覆盖被撤回的边界 3。

### 7.7 本轮新增：失败投毒（POISON-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| POISON-01 | 官方路径配套 Build ID 不匹配 | official-start 发起首次加载；定位字段完好；Build ID 不相等；发布字初值为 `PUB_UNCLAIMED` | 不得做正常认领 CAS；必须一次投毒为 `PUB_FAILED_CLOSED`；`paired_build_id_mismatch`；不得发送 HELLO | 无 SQL / Store / migration / journal / listen |
| POISON-02 | 非官方 addon 配套 Build ID 不匹配 | 非官方 `.node` 在可见 FD 4 的情况下加载；Build ID 不相等 | 必须本地失败关闭；**不得**执行投毒 CAS；发布字必须保持 `PUB_UNCLAIMED`（除非已被官方路径另行占用或投毒，本用例不得预先占用） | 非官方路径无写端、无 HELLO、无副作用；发布字不被该 addon 改变 |
| POISON-03 | 官方路径架构不匹配，定位字段完好 | 头中 `arch_id` 与本映像不一致 | 与 POISON-01 相同，允许并必须一次投毒 | 同 POISON-01 |
| POISON-04 | 官方路径 glibc 不匹配，定位字段完好 | 头中版本、编译期宏与运行时查询未精确相等 | 与 POISON-01 相同，允许并必须一次投毒 | 同 POISON-01 |
| POISON-05 | PTR 头损坏 / 定位字段不可信 | 分别注入错误魔数、错误 `claim_word_offset`、错误封印集或错误大小 | 官方路径必须失败关闭，**不得**向不可信偏移投毒或认领 | 发布字若因损坏而不可定位，测试只断言没有向猜测偏移做 CAS 的成功写；无副作用 |
| POISON-06 | 非官方模块身份遇到任意错误（含 Build ID、架构、glibc、头损坏） | 非官方 addon 分别走上述错误 | 一律不得投毒，不得正常认领 | 不得修改发布字（头损坏且不可定位时，不得对猜测偏移做成功写） |
| POISON-07 | 官方失败投毒与合法认领从 `PUB_UNCLAIMED` 同时竞争 | 显式屏障同时释放两端（不是 sleep） | 恰好一个 CAS 成功。投毒成功则字为 `PUB_FAILED_CLOSED`，合法认领失败且不得再认领。合法认领成功则字为 `PUB_IN_PROGRESS`（并应最终发布或按胜者规则自关闭），投毒不得覆盖 | 失败者无 HELLO 成功路径、无副作用 |
| POISON-08 | 已经 `PUB_IN_PROGRESS` 时另一路径尝试投毒 | 屏障停在胜者发布之前；官方或非官方尝试 `UNCLAIMED → FAILED_CLOSED` | 投毒必须失败；不得覆盖 `PUB_IN_PROGRESS`。只有原胜者可以自关闭 | 无第二写端；非胜者无副作用 |
| POISON-09 | 已经 `PUB_OFFICIAL_RESERVED` 时尝试投毒 | 官方认领已发布；另一路径或延迟的官方失败路径尝试投毒 | 投毒必须失败，不得撤销已发布认领。若持有者不是期望模块，official-start 验证失败关闭，但仍不得恢复未认领 | 无重新认领，无副作用激活 |
| POISON-10 | 投毒成功之后，所有其它认领均失败 | 先完成 POISON-01；再让另一官方副本与非官方 addon 尝试正常认领、再次投毒或恢复 `PUB_UNCLAIMED` | 全部失败；发布字保持 `PUB_FAILED_CLOSED` | 无第二写端，无副作用 |

### 7.8 本轮新增：lock-free 原子 ABI（ATOM-*）

ATOM-01～05 见第 3.6 节，均为构建期负向测试：强制非 lock-free、错误对齐或错误宽度时必须构建失败，不得降级。再增加：

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| ATOM-06 | 官方发布构建的生成代码门禁 | 对官方 `.node` 与启动器做确定性目标码扫描 | 发布 CAS 为第 3.4 节所列硬件指令；无由 libatomic 满足的 4 字节原子未定义符号 | 不产生带锁回退的官方产物 |
| ATOM-07 | 运行时对齐与 `atomic_is_lock_free` | 合法映射后在 C 初始化中检查实际地址与 `atomic_is_lock_free` | 必须为真才允许进入任何 CAS；失败则失败关闭 | 无认领、无投毒、无副作用 |

### 7.9 本轮新增：规范私有快照（SNAP-*）

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| SNAP-01 | 替换 Prepare 句柄上的快照引用 | 句柄已封印之后、Activate 核对之前，用显式屏障把句柄上可见的快照字段或引用替换为另一份对象 | Activate 拒绝，`prepare_config_snapshot_mismatch` 或等价；私有闭包中的原快照不得被该替换改写 | **不得**连接 SQL，不得创建持久 Store，不得 listen，不得 migration / journal recovery |
| SNAP-02 | 修改 backing bytes | 若句柄或导出 API 泄漏了 backing memory，测试必须失败于“不得导出”本身。另外用仅测试构建可见的故障注入直接改写私有字节 | Activate 必须因摘要复核失败而拒绝。官方实现不得在 release 构建提供该注入接口 | 同上，无副作用 |
| SNAP-03 | 篡改摘要 | 故障注入改写私有闭包中的摘要，或在句柄上放置一份伪造摘要 | 以私有闭包为准：私有摘要被改则 Activate 拒绝；句柄上的伪造摘要不得使 Activate 放行 | 同上，无副作用 |
| SNAP-04 | 重放旧 Prepare 句柄 | 第一次 Prepare 成功后保存旧令牌；在同一启动实例或另一次尝试中拿旧句柄调用 Activate，或在 Activate 失败后再送旧句柄 | 必须拒绝，`prepare_handle_replay_forbidden` 或等价。新的成功尝试必须是全新启动实例 `S` | 同上，无副作用 |
| SNAP-05 | 修改环境变量或可变配置文件，但保持原规范私有快照 | Prepare 后变更 `process.env` 与配置文件，再进入 Activate | Activate 必须仍只使用原快照，不得把新的环境值当作配置真源；若实现重新读取环境，测试必须失败 | 不得因新环境而连接不同的 SQL / Store；无额外副作用 |
| SNAP-06 | Activate 前全部失败路径的零副作用 | 覆盖 SNAP-01～04、TOCTOU-01 / 03 / 04、PUB-* 失败、POISON-*、CLAIM-* 失败、BID-* 失败、PTRF-01～03、Prepare 失败、CONS-*、SC-R8-PREP-02 | 每一条路径的探测点必须为零次成功 SQL 连接、持久 Store 创建、migration、journal recovery 或 listen | 无必须推迟的副作用 |

SNAP-05 与 TOCTOU-03 覆盖同一环境不变性要求，允许共享夹具，但必须同时出现在审查清单中。SNAP-06 与 PTRF-04 一起覆盖“Activate 之前的全部失败路径均无上述副作用”。

### 7.10 既有 MM / REG / CONS / SC-R8 编号

MM-01～06、REG-01～06、CONS-01～06、SC-R8-ABI-01、SC-R8-PREP-02 继续有效，并按第 7.1 节修订期望。SC-R8-PREP-01 的覆盖由 TOCTOU-01 与 SNAP-01～03 承担，保留该编号作为别名。CLAIM-*、BID-*、TOCTOU-*、PTRF-* 编号不静默废弃。

---

## 8. 仍未解决的风险

下列限制必须保持诚实。不得把它们写成已经由本文件、第十轮文件、第九轮文件或当前 HEAD 闭合。第十轮 §8 第 1–26 项全部保持，并作如下增补与精确化。此处重编号是为了本文件独立可读；并不废止第十轮清单。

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
18. **本文件与第十轮、第九轮、第八轮、第七轮文件均未经独立审查，也未获得实现授权。** 当前 HEAD 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。
19. **同 UID 的 `pidfd_getfd(2)`（或具备等价凭据的 FD 盗取）可以把互斥量、元数据或登记 FD 复制到另一进程。** 本设计不把“同 UID 不能盗 FD”写成已经闭合的性质。
20. **精确匹配的配套 Build ID、glibc 版本字符串与 `sizeof` 仍不是内部 mutex 布局的形式化证明。** 构建清单可能遗漏未列入的工具链行为或发行版私有补丁。不匹配必须失败关闭；匹配不得被写成“ABI 已形式化验证”。
21. **固定 FD 4 是与已锁定 FD 3 同类的实现约定。** 若未来 Node / libuv 或部署环境在官方 `exec` 之后、官方入口运行之前关闭或占用继承 FD，属于相容性失败，必须被官方启动路径立即发现并失败关闭，不得静默改用环境变量或 `/dev/shm` 名作为替代信任根。
22. **Worker 与主 isolate 的识别依赖 N-API 实例数据 / isolate cookie 在获批实现中被正确保存。** 若实现只检查可被用户代码桩掉的 JS `isMainThread`，则 REG-01 / CLAIM-05 / CLAIM-06 不能算通过。
23. **`gettid() == getpid()` 只排除 Worker 线程，不能认证官方 addon。** 若实现把它当成充分条件，官方身份模型即告失败。
24. **同一 inode 被原地改写、或加载后 pinned 路径被替换但实现未执行 inode 比较，是残留的部署 / 实现风险。** 已经加载的 `MAP_PRIVATE` 映像通常不随之变成新内容，但本设计不把该性质写成已证明的安全闭合。
25. **原子认领字不提供 owner-death 后的锁恢复。** 这是有意选择。`PUB_IN_PROGRESS` 期间的死亡只能失败关闭；若官方胜者在发布前死亡，本进程不能再合法出现官方写端。
26. **构建清单的完整性取决于获批后的构建系统实现。** 设计不能在构建脚本被绕过、或有人手工改写嵌入常量时自动成立。发布门禁必须核对双方嵌入值一致，且来自该次清单摘要。
27. **start-path permit 不能阻止一份已经获得 FD 4 可写映射的恶意原生模块改写发布字。** 协议禁止非官方 addon 执行投毒，但这不是内容完整性。cmdline 证明也可被非官方父进程模仿；没有合法 AUTHORITY 时公开 API 仍须失败关闭。
28. **规范私有快照不能防御同进程恶意原生代码扫描堆并改写闭包中的字节与摘要。** 它闭合的是应用模块、插件与非官方 JS 对 backing memory 的取得，以及 Activate 对引用替换、字节篡改、摘要篡改和句柄重放的检测。不得把它写成对任意同进程原生写者的完整性证明。
29. **lock-free 门禁证明的是一次官方构建的生成代码与编译期性质，不是对未来每一种编译器、libc 或构建配置的无条件保证。** 绕过官方构建系统产出的二进制不受该门禁保护。

任何把上述限制写成“生产信任已经完全闭合于库内部”或“Bootstrap Authority 已在 `2c97f17`、`4824fc0`、`96f568b` 或 `42a387a` 安全实现”的说明，都应在审查中被拒绝。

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
I-10. 进程级唯一登记以启动器交付的未链接 PTR memfd（FD 4）为源，使用第 1 节的单一原子发布字，而不是某一个 `.node` 的 C 静态存储，也不是 PTR 内的 `pthread_mutex_t`，也不是独立的第二 `lifecycle_word`。CLAIM-01～10、PUB-01～08 与 REG-01～06 必须通过。第 1.9 节两种情形被分别测试。`Symbol.for` 只用于同 isolate 检测。
I-11. 协议状态使用 `AUTHORITY_INSTANCE_BOUND`，不再把事实 A 之后的提交观察称作 “Authority 消费”。
I-12. OpenBot Prepare / Activate 符合第九轮第 4 节与本文件第 4 节；句柄绑定已加载模块对象与规范私有快照；TOCTOU-01、TOCTOU-03、TOCTOU-04 与 SNAP-01～06 必须通过；硬失败工厂在服务交付前保持；激活边界前无生产 SQL、持久 Store、migration、journal recovery、listen。生产缺失 Principal / Binding 仍为 503。不得把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 单独当成快照机制。
I-13. 启动器与 Child N-API 在官方正常认领成功之前以及提交观察之前完成配套 Build ID 核对；架构、glibc 版本、`sizeof` / alignment 与协议 tag 仍须核对，但仅这些相同不得视为通过；官方路径 Build ID 不匹配必须投毒并失败关闭（BID-01、BID-03、POISON-01）；非官方 addon 不得投毒（POISON-02、POISON-06）。平台范围未被擅自扩大。Build ID 匹配不得被写成形式化 ABI 证明。
I-14. PTR 字段写入权限符合第 5 节对第十轮第 4 节的修订；认领区与提交权互斥量区不共享锁或状态；PTRF-01～04 必须通过。
I-15. 第 3 节 lock-free 门禁已落地：`sizeof` / 对齐 / `atomic_is_lock_free` / 编译期拒绝 / 禁止 libatomic 静默回退 / 生成代码检查。ATOM-01～07 必须通过。不得把目标架构硬件能力写成对所有编译器与构建配置的无条件保证。
I-16. 第 7 节要求的确定性对抗测试（含保留的既有套件与 CLAIM-*、BID-*、TOCTOU-*、PTRF-*，以及新增 PUB-*、POISON-*、ATOM-*、SNAP-*）在实现授权后的测试构建中存在且可重复；每项断言授权结果与副作用；发布边界测试使用显式屏障而不是 sleep。release 构建不识别控制 FD。测试绿不是单独充分条件，还必须有独立审查阅读测试是否真的覆盖了屏障，以及是否错误要求了原语不能保证的性质。

---

## 10. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01 至 ADR-BA-34 保持编号与已锁定约束。下列 ADR 是增补或有限度机制修订。不删除既有 ADR 正文。不重开方案 B 选择、封印方案 A、`SOCK_SEQPACKET`、CDE/COSE、`ACK_SENT`、信任根、ADR-BA-18 的观察接口，或第九轮对 `AUTHORITY_INSTANCE_BOUND` / `COMMITTED_UNCONSUMED` 的定义。不退回唯一 32 位原子认领原语，不把它改回登记互斥量。

凡修订旧 ADR，下列各条均列出原条款、冲突、修订原因与影响。

### ADR-BA-31 有限度修订：唯一认领字同时是唯一发布对象；投毒执行者收紧

- 状态：第十轮新增，本轮作有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-31 决策第 1 项把唯一原语定义为 32 位原子认领字，但第十轮正文同时安排了独立 `lifecycle_word`，并称其与 `CLAIM_OFFICIAL`“同时发布”；决策未区分正常认领 CAS 与失败投毒 CAS，也未定义 Build ID 不匹配时如何识别官方路径。
- 冲突：两个字的两次存储不是单一原子发布；“官方身份检查失败仍可投毒”与“未通过官方身份的模块不得 CAS”互相矛盾。
- 修订原因：本轮 P1-01 与 P1-02 要求撤回“同时发布”表述、锁定唯一发布协议，并统一投毒语义。
- 修订后的决策补充：
  1. 唯一认领原语保持为第 1 节的 `_Atomic uint32_t` 与 `atomic_compare_exchange_strong`。该字同时是唯一发布对象，打包认领视图与生命周期视图。独立 `lifecycle_word` 撤回。
  2. 官方认领的最终发布点是 `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED` 的一次 CAS。
  3. 正常认领 CAS 与官方路径失败投毒 CAS 按第 2 节区分。非官方 addon 永远不得投毒。官方路径以 start-path permit 识别，而不是“存在一份 `.node`”或“Build ID 已匹配”。
  4. ADR-BA-31 其余决策保持：不得在 PTR 内放置 `pthread_mutex_t`；官方主线程、主 isolate 与官方 addon 必须同时成立；`gettid() == getpid()` 只是 Worker 排除条件；第 1.9 节两种“已认领”情形强制；未链接 PTR memfd、固定 FD 4 保持。
- 影响：第十轮 §1.3–§1.5、§1.8、§1.9 中凡写“同时发布”或把官方身份失败直接当成投毒许可的句子，以本修订、ADR-BA-35、ADR-BA-36 与本文件第 1–2 节为准。

### ADR-BA-33 有限度修订：撤回把 ArrayBuffer / Object.freeze() 单独当成字节不可变的描述

- 状态：第十轮新增，本轮作有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-33 决策要求 Prepare 与 Activate 操作已经加载的模块对象以及“Prepare 时写入并封印的不可变配置快照”；第十轮 §3.3 把该快照举例为只读 `ArrayBuffer` 或深度冻结的纯数据对象。
- 冲突：普通 ArrayBuffer、Node Buffer 与 `Object.freeze()` 都不能单独保证底层字节不可变，也不能阻止句柄引用被替换。
- 修订原因：本轮 P1-04 要求选定唯一可执行机制，并禁止把上述 JS 表面能力单独写成不可变。
- 修订后的决策补充：已加载模块对象原则保持。配置快照必须是第 4 节的规范私有快照（私有闭包中的 CDE 字节副本 + 私有 SHA-256 摘要 + Activate 前复核，且不得导出 backing memory）。Activate 必须在任何 SQL、持久 Store、migration、journal recovery 或 listen 之前完成复核。配置来源只读取一次。ADR-BA-29 / ADR-BA-33 的副作用门禁、激活条件与硬失败桩保持。
- 影响：第十轮 §3.3 与 ADR-BA-33 中以 ArrayBuffer 或 `Object.freeze()` 描述快照不可变的句子，以本修订、ADR-BA-38 与本文件第 4 节为准。测试增加 SNAP-01～06。

### ADR-BA-34 有限度修订：撤回独立生命周期发布字

- 状态：第十轮新增，本轮作有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：ADR-BA-34 把第十轮第 4 节字段表写成强制，其中包含独立 `lifecycle_word`，并写“与 `CLAIM_OFFICIAL` 一同发布”。
- 冲突：与本轮单一发布对象冲突。
- 修订原因：P1-01 选定打包发布字。
- 修订后的决策补充：第 1.3 节布局与第 1.4 节合法 CAS 表是强制的。384–511 改为保留零。三条 memfd 仍不得共享锁或状态字。`F_SEAL_SHRINK` / `GROW` / `SEAL` 仍不提供内容完整性；`pidfd_getfd(2)` 盗取仍是残留风险。启动器交付后不得再修改认领区。
- 影响：第十轮 §1.3 生命周期区表与 §4.2 `lifecycle_word` 行以本修订与本文件为准。

### ADR-BA-35 官方认领必须通过单一原子发布对象发布，并锁定中间态与死亡终态

- 状态：第十一轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十轮 §1.3 步骤 5、§1.4、§4.2 与 ADR-BA-31 中关于两个字“同时发布”的句子。
- 冲突：两次存储不是单一原子操作，读者可以观察到 `CLAIM_OFFICIAL` 且生命周期仍为 `NONE`；胜者在该窗口死亡会造成第十轮已承认的不一致。
- 修订原因：用户指令禁止在未采用真正单一原子发布对象时继续称二者为同时发布，并要求锁定唯一发布协议、读者规则、official-start 验证规则，以及每一个发布边界的死亡终态。
- 决策：第 1 节是强制的。唯一发布对象是偏移 256 的 `_Atomic uint32_t` `claim_word`，按 `PUB_PACK` 打包。最终发布点是 `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED`。第 1.5 节的中间态分类与读者规则、第 1.6 节四个边界的终态（其中原“官方已发布、生命周期未转换”边界在本协议下不再合法可达）是强制的。不得退回登记互斥量或并列认领原语。不得把方案 B 改为 poll+CAS。
- 影响：测试增加 PUB-01～08，并修订 CLAIM-*、REG-04、PTRF-02 / PTRF-03。

### ADR-BA-36 失败投毒 CAS 只属于持有 start-path permit 的官方路径

- 状态：第十一轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十轮 §1.3、§1.4、§1.8、§1.9、§2.4 A.3 与 ADR-BA-31 中不完整或不一致的投毒句。
- 冲突：见第 2.1 节。
- 修订原因：用户指令要求统一正常认领 CAS 与官方路径失败投毒 CAS，逐项规定哪些错误允许投毒，禁止非官方 addon 投毒，并锁定与合法认领并发时的唯一胜者规则以及投毒后的不可恢复终态。
- 决策：第 2 节是强制的。非官方 addon 永远不得执行失败投毒 CAS。官方路径以第 2.3 节 start-path permit 识别，而不是 Build ID 匹配或“存在一份 `.node`”。Build ID / 架构 / glibc 不匹配在定位字段完好时允许官方路径投毒；PTR 头损坏导致不能安全定位发布字时禁止投毒；非官方模块身份禁止投毒。第 2.5 节竞争表与第 2.6 节终态是强制的。投毒成功后任何模块都不得恢复 `PUB_UNCLAIMED` 或重新认领。
- 影响：测试增加 POISON-01～10，并修订 BID-01 / BID-03。

### ADR-BA-37 目标架构上的官方认领字必须是经门禁证明的 lock-free 原子

- 状态：第十一轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十轮 §1.2 把硬件 CAS 能力写成选定架构上可实现，但未设置编译期与发布门禁。
- 冲突：把常见硬件能力当成所有编译器、所有 libc、所有构建配置的无条件保证，会允许静默回退到带隐藏锁的 libatomic，从而引入不可审查的第二原语。
- 修订原因：用户指令要求锁定 `sizeof`、对齐、实际地址、`atomic_is_lock_free()`、编译期拒绝非 lock-free、禁止 libatomic 隐藏锁回退，以及 GCC / Clang 版本、编译选项与生成代码门禁。
- 决策：第 3 节是强制的。官方发布工具链下限为 GCC 11.0+ 或 Clang 14.0+，并必须以 C11 / C17 编译。官方构建必须满足第 3.2–3.4 节全部检查。禁止为发布字静默链接依赖进程内隐藏锁的 libatomic。父启动器在交付后不得再修改认领区；该字只由同一 Child 中的官方原生模块按协议访问。不得把本 ADR 写成对非官方构建或未来任意工具链的无条件保证。
- 影响：测试增加 ATOM-01～07。

### ADR-BA-38 配置快照必须是规范私有快照，不得导出 backing memory

- 状态：第十一轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十轮 §3.3 与 ADR-BA-33 对快照实现的举例。
- 冲突：见第 4.1 节。
- 修订原因：用户指令要求选定唯一可执行机制，写明创建者、所有权、可访问引用、摘要算法、摘要存储位置与生命周期，并要求 Activate 在任何有副作用动作之前复核，配置来源只读取一次。
- 决策：第 4 节是强制的。选定规范私有快照：私有闭包中的 RFC 8949 CDE 字节副本、私有 SHA-256 摘要、Activate 前复核，且不得把 backing memory 导出给应用模块、插件或非官方 addon。句柄只携带不透明令牌。拒绝引用替换、字节篡改、摘要篡改与旧句柄重放。不得单独把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 写成底层字节不可变。已加载模块对象原则保持。
- 影响：测试增加 SNAP-01～06，TOCTOU-02 改为这三项的别名。

---

## 11. 本轮已解决问题、未解决问题与设计结论

### 11.1 本轮已关闭的设计问题

1. **P1-01 发布顺序。** 已撤回两个字的“同时发布”。已选定真正的单一原子发布对象：在唯一 `_Atomic uint32_t` 认领字中打包认领与生命周期。已锁定最终发布点 `PUB_OFFICIAL_RESERVED`、全部合法打包值、读者的 acquire / 有界等待 / official-start 验证规则，以及胜者在每个发布边界死亡时的终态。`CLAIM_OFFICIAL` 尚未附带官方保留生命周期的组合不再是合法可达状态。
2. **P1-02 失败投毒语义。** 已区分正常认领 CAS 与官方路径失败投毒 CAS。已用 start-path permit 定义官方路径。已逐项锁定 Build ID / 架构 / glibc 不匹配、PTR 头损坏、非官方模块身份是否允许投毒。非官方 addon 永远不得投毒。已锁定与合法认领并发时的唯一胜者规则，以及投毒成功后不可恢复的终态。第十轮 §1.3、§1.4、§1.5、§1.8、§1.9 与 ADR-BA-31 的相关实质已在本文件中修订一致。
3. **P1-03 lock-free 原子 ABI。** 已在目标架构的官方构建上锁定 `sizeof`、对齐、实际地址、`atomic_is_lock_free()`、编译期拒绝、禁止 libatomic 隐藏锁回退，以及 GCC / Clang 版本、编译选项与生成代码门禁。已明确这不是对所有编译器或构建配置的无条件保证。已明确启动器交付后不再修改认领区。
4. **P1-04 真正不可变的配置快照。** 已撤回把普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 单独当成底层字节不可变的描述。已选定规范私有快照机制，并锁定创建者、所有权、可访问引用、摘要算法与存储位置、生命周期，以及 Activate 前零副作用复核。配置来源只读取一次。已加载模块对象原则保持。

### 11.2 本轮仍未关闭、必须保持诚实的问题

1. 当前运行时 tip `42a387a` 中，公开 `bootstrapProductionTrustedRuntime()` 仍可经 `applyOfficialProductionTrustEstablishment()` 根据冻结环境声明建立生产信任标记。这是源码级 P0，必须在获批实现阶段单独修复并接受独立审查。本轮设计文档不能也不声称已经修复源码。
2. 本文件与前序设计文件均未经独立审查，也未获得实现授权或验收。PR #2 仍为 OPEN、未合并。本文件仅存在于本地工作区，尚未提交。
3. 真实 OpenBot Principal Provider 与 Durable Delegation Store 仍缺失，硬失败桩必须保持。
4. 事实 B 不可证明；`pidfd poll` 与 `pthread_mutex_unlock` 不是原子序列化。
5. 可变 PTR / 互斥量 memfd 在封印方案 A 下没有内容完整性；同 UID `pidfd_getfd(2)` 盗 FD 未闭合。失败投毒禁令不能弥补这一缺口。
6. 配套 Build ID 匹配不是 mutex 布局的形式化证明；构建清单与发布门禁本身是获批后的实现任务。lock-free 门禁同样只覆盖一次官方构建。
7. 同一 inode 原地改写、官方 `exec` 之后继承 FD 被占用、只检查可被桩掉的 JS `isMainThread`、以及同进程恶意原生代码改写规范私有快照，仍是残留风险。
8. 方案 C 仍未实现；其它平台与 musl 仍不在支持范围。

### 11.3 协议状态机变化

跨进程协议状态机（`AUTHORITY_INSTANCE_BOUND`、方案 B 线性化、`COMMITTED_UNCONSUMED`、`PRODUCTION_ACTIVE`、`ABORTED`）本轮**没有**重开或改进入条件。变化仅限于 Child 进程内 PTR 发布字：

- 第十轮：`claim_word` 与独立 `lifecycle_word` 两次存储，被不准确地称为同时发布。
- 本轮：单一 `claim_word` 打包为 `PUB_*` 值。合法转换见第 1.4 节表。最终官方认领发布是 `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED`。新增官方路径失败投毒转换 `PUB_UNCLAIMED → PUB_FAILED_CLOSED`，以及仅限原胜者的 `PUB_IN_PROGRESS → PUB_FAILED_CLOSED`。非法打包值视为损坏。384–511 不再参与状态机。

### 11.4 设计结论

在不重开方案 B、封印方案 A、`COMMITTED_UNCONSUMED` 终态、未链接 PTR memfd 与唯一 32 位原子认领原语的前提下，本轮把第十轮留下的双字“同时发布”收束为单一原子发布对象，把失败投毒收束为仅官方路径可执行、且与合法认领有明确唯一胜者规则的单独 CAS，把认领字的 lock-free 性质收束为可拒绝的构建与发布门禁，并把配置快照收束为规范私有快照。这些是设计订正，不是批准，不是实现授权，也不是验收。

---

## 12. 一致性审查摘记

本文件已对照第十轮 §0–§14 通读并按下表对齐。若实现或后续修订只改其中一处而不改对应测试或状态机，应在审查中被拒绝。

| 第十轮位置 | 本轮对应 |
|---|---|
| §1.3 步骤 5、§1.4 双字发布、§4.2 `lifecycle_word` | §1.1–§1.6，ADR-BA-35，ADR-BA-31 / 34 有限度修订 |
| §1.4–§1.5 中间态与 owner-death | §1.5–§1.6，PUB-* |
| §1.3、§1.4、§1.8、§1.9、§2.4 A.3 投毒句、ADR-BA-31 | §2，ADR-BA-36 |
| §1.2 硬件 CAS 可实现性 | §3，ADR-BA-37，ATOM-* |
| §3.3 ArrayBuffer / 深度冻结对象、ADR-BA-33 | §4，ADR-BA-38，SNAP-* |
| §1.6–§1.7 官方身份与加载顺序 | §1.7，保持并改写发布字名称 |
| §2 配套 Build ID、ADR-BA-32 | §2.8 保持；不匹配分支由第 2.4 节精确化 |
| §3.2 已加载模块对象 | §4.6 保持 |
| §3.5 官方顺序 | §4.6 保持，发布状态改名 |
| §4 PTR 字段权限、ADR-BA-34 | §5 有限度修订 |
| §5 状态机与 `COMMITTED_UNCONSUMED` | §5，保持第九轮定义 |
| 封印方案 A 与映射生命周期 | 保持；本文件不重开 |
| §6 源码变更矩阵 | §6 |
| §7 测试矩阵 | §7，保留 CLAIM / BID / TOCTOU / PTRF / MM / REG / CONS / SC-R8，新增 PUB / POISON / ATOM / SNAP |
| §8 未解决风险 | §8，增加 permit、快照与 lock-free 门禁的残留 |
| §9 验收标准 | §9 |
| §10 ADR-BA-31～34 | 保持编号；由本轮作有限度修订并新增 ADR-BA-35～38 |

---

## 13. 本文不声称的事项

- 不声称本文件、第十轮文件或当前 HEAD 已经获得设计批准或实现授权。
- 不声称方案 B、Canonical Process Trust Module 外部化、双 memfd、封印方案 A、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、配套 Build ID 或已加载对象绑定已经实现。
- 不声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。
- 不声称 `F_SEAL_SHRINK`、`F_SEAL_GROW` 或 `F_SEAL_SEAL` 提供互斥量或 PTR 内容完整性。
- 不声称可变 PTR memfd 不可篡改。
- 不声称某一个 `.node` 的 C 静态变量是进程级唯一登记。
- 不声称 `Symbol.for` 是跨 Worker 的进程级登记。
- 不声称 `gettid() == getpid()` 足以认证官方模块身份。
- 不声称固定协议 tag `0x43574D31` 或相等的 `sizeof(pthread_mutex_t)` 已经证明两份二进制配套或 mutex 布局兼容。
- 不声称配套 Build ID 匹配是形式化的 ABI 证明。
- 不声称仅 realpath 加两次内容哈希已经闭合 Prepare / Activate TOCTOU。
- 不声称普通 ArrayBuffer、Node Buffer 或 `Object.freeze()` 提供底层字节不可变。
- 不声称规范私有快照能防御同进程恶意原生代码改写闭包。
- 不声称目标架构上的硬件 CAS 对所有编译器、所有 libc 或所有构建配置无条件成立。
- 不声称同 UID 无法 `pidfd_getfd(2)`。
- 不声称 `pthread_mutex_clocklock` 可以使用 `CLOCK_BOOTTIME`。
- 不声称 JavaScript 原子、Promise、本地 mutex 或 `pidfd poll` 等价于方案 B。
- 不声称 OpenBot 官方服务已经存在，或可以用本地默认值打通生产装配。
- 不声称事实 B 可证明，或 robust list 损坏时内核仍会发出 `FUTEX_OWNER_DIED`。
- 不声称当前源码树已经关闭环境驱动的公开建立路径。
- 不声称 CI 已通过，或 Authority 已经在仓库中实现。
- 不声称本文件已经被提交、推送或合并。

---

## 14. GitHub 基线核验与结论

本轮撰写时重新核对的 GitHub / 工作区事实如下。本轮**没有**创建新的 git 提交，也没有推送，也没有把本文件纳入暂存区。本文件只存在于本地工作区，必须保持未提交，除非另有明确安排。

- 仓库：`https://github.com/flykingvip-cloud/cogniweave`
- PR #2：`https://github.com/flykingvip-cloud/cogniweave/pull/2`，状态仍为 OPEN、未合并
- 工作分支：`cw-09-02-trusted-actor-binding`
- PR 头 / 工作区 HEAD：`2c97f17d1e814661e1ff56a30bd0ef1750e51370`
- 该提交的父提交：`4824fc00f7a0c86c7eb47236c33280c8d2622480`
- PR 基分支 `cw-09-01-canonical-scope-auth`：`8c758b9207289f7fd4338ffda004bbd44da03857`
- `origin/main`：`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`
- 运行时 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`；其后直至 HEAD 的提交均为文档-only
- 第十轮文档哈希未变：`4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`
- 第九轮文档哈希未变：`4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`
- 第八轮文档哈希未变：`a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`
- 第七轮文档哈希未变：`0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`
- 第六轮文档哈希未变：`40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`

本轮状态见文首标记：第十一轮认领发布顺序、失败投毒语义与快照 ABI 订正已撰写，待独立审查。本轮完成仍然不是设计批准，也不是实现授权，也不是验收。下一步实现仍须在独立审查本文件之后，另行给出明确授权。
