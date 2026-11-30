# CW-09-02-R5-B-R1-R13 Bootstrap Authority Worker 共享描述符表、预加载映像认证与无特权已映射身份订正（第十四轮）

状态：FOURTEENTH-ROUND WORKER FD AND PRELOAD IMAGE AUTH CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第十三轮 PTR 原始写权限边界与可信启动器隔离订正的后续设计订正，覆盖三项在独立审查（t46u）中被判定为阻断或未关闭的问题：Node Worker Thread 与官方 Child 共享文件描述符表及地址空间，因而不得再把 `FD_CLOEXEC` 写成 Worker 隔离；Linux `dlopen(3)` / `process.dlopen` 在返回之前执行构造器，因而不得再把加载后身份核验写成“身份失败则不会发生 PTR 写入或副作用”的前置安全门；以及 `/proc/self/map_files` 的跟随打开受初始用户命名空间中 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE` 约束，不得作为普通服务账户的默认已映射对象身份证明。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第十三轮、第十二轮、第十一轮、第十轮、第九轮、第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第十三轮文档仍是先前设计草稿，并已在独立审查中被判定为 NOT APPROVED；本文件对其进行订正，但并不因此获得批准地位。完成本文档不等于设计批准，也不等于实现授权，也不等于实现或 CI 验收，也不等于原始写权限、Worker 隔离、构造器隔离或映像认证已经完全闭合。第十四轮文档完成后，必须重新进行独立设计审查。只有独立审查明确批准本修订，并且另行取得明确的实现授权，才允许进入实现阶段。在此之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建提交或推送、不得合并 PR #2、不得开始 CW-09-03。

撰写时间：2026-11-29 17:40 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新核对，不以记忆代替核查。为排除与内核或 Node 行为相反的设计假设，本轮在工作区内核 Linux 6.12.113+（有效 capabilities 为空）与 Node v24.22.1 上做了有限度的核验性探测。这些探测用于形成第 1、2、3 节的内核事实，**不是**支持范围内的实现验收，也不能代替第 6 节 ISO-* / IMG-* 在官方目标内核与 Node 版本上的确定性测试。

工作区 HEAD：`21cea961dd6eaa7638282707556766c7992b3cd8`（`cw-09-02-trusted-actor-binding`；其父提交为 `dee70aa24aaaa804d7f1f35e338ecc345a7da51f`）。运行时/实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `21cea96` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`、`04f2ff1`、`96f568b`、`4824fc0`、`2c97f17`、`dee70aa`、`21cea96`）均为文档-only 文件，**不得被当作已经实现 Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化、进程级原生登记、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit 身份分离、共享原子 ABI 订正、原始写权限隔离、已加载映像证明链，或本轮所述的 Worker 锁定、预加载内容认证与无特权已映射身份核验**。PR #2 仍为 OPEN、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本文件只存在于本地工作区，**本轮不创建提交、不推送、不合并、不改 main**。

前序文档（本轮不修改、不覆盖、不删除；除下文明确订正的条款外，不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r12-ptr-write-authority-and-launcher-isolation.md`（第十三轮 PTR 原始写权限边界与可信启动器隔离订正；本地未提交；SHA-256 `ae0acfc36676a354b8d2649e0639eeffbfcff9b2bb2517214dcca448d1b7ef4b`，684 行，104577 字节）。独立审查（t46u）已核对该指纹，并判定 NOT APPROVED。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r11-start-path-permit-and-poison-authority.md`（第十二轮 Start-Path Permit 身份绑定、失败投毒写权限与共享原子 ABI 订正；提交 `21cea961dd6eaa7638282707556766c7992b3cd8`；SHA-256 `7a8564adb80587359c862866b596c61f0a48f87b890e4e6a56fd1606c6b0c723`，850 行，131950 字节）。本轮撰写前已重新散列，哈希未变。
- 第十一轮至第六轮文档的哈希、行数与字节数见第 13 节；本轮撰写前已重新散列，哈希未变。本轮亦不修改或删除未跟踪残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md`。

本文件可以独立阅读，不要求审查者同时打开第十三轮全文。已锁定且本轮**不重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意 preload 由启动器在 exec 边界剥离（ADR-BA-08）；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`；授权交集仍为 User ∩ Agent ∩ Tenant ∩ Resource Policy；默认拒绝，不得降级为调用方注入；`CLOCK_BOOTTIME` 仍是 Authority 时效时钟，互斥量等待仍使用 `CLOCK_MONOTONIC` 有界切片（ADR-BA-16、ADR-BA-21）；`AUTHORITY_INSTANCE_BOUND` 是一次性绑定 / 防重放标记，与事实 A 之后的提交观察不是同一件事（ADR-BA-28）；`COMMITTED_UNCONSUMED` 是终态（ADR-BA-20、ADR-BA-28）；互斥量 memfd 继续使用第九轮封印方案 A，不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`，最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`（ADR-BA-27）；元数据 memfd 继续独立使用 `F_SEAL_WRITE` 与 `F_SEAL_SEAL`；进程级唯一登记必须是启动器创建的未链接匿名 memfd，经固定继承 FD 4 交付，不得退回某一个 `.node` 的 C 静态存储，不得把固定 `/dev/shm` 路径或可被同 UID 抢注的名称当作信任根（ADR-BA-26，本轮仅对锁定之后 FD 4 的生命周期作有限度修订，见第 1.5 节与 ADR-BA-26 有限度修订）；`F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不提供内容完整性；不得把可变 PTR memfd 描述为不可篡改或具有内容完整性；环境变量不得建立生产身份；不得扩大 Linux、架构或 glibc 支持范围；musl 及其它 libc 不得被声称支持。不得声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。第十轮至第十三轮已经锁定、且审查（t46u）明确要求保留的约束继续保持：唯一 `_Atomic uint32_t` 打包发布字是唯一发布对象；最终认领发布点是单一 CAS `PUB_IN_PROGRESS (0x00000001) → PUB_OFFICIAL_RESERVED (0x00000102)`；正常认领 CAS 与失败投毒 CAS 分离；非官方 addon 永远不得投毒；当前 PID、starttime、`boot_id` 任一不匹配时禁止一切协议 PTR 写入；permit 消费仍是对唯一 `claim_word` 的成功 CAS；Build ID 不匹配时官方模块身份不成立；official-start 以自己的同步加载返回为同步来源，然后恰好做一次获取加载，不得等待；并发读者只观察发布字；方案 L 与 P0-01-TM-13 的缩小方式、W1–W6 六类权限区分、固定继承 FD 5 与绑定头 208–231 的有限度 ABI 增补、源码级环境信任 P0 与本设计修订分离。P1-02（跨 exec 原子 ABI）方向保持，但仍是未证明的实现阶段门禁：SHATOM-06～08 必须在真实原生实现上、在 amd64 与 arm64 上都运行，而不是单进程线程测试；不得把 ISO C11 线程原子外推为无条件跨进程保证。P1-03 保持诚实：`st_size` / `st_mtim` 只是辅助探测，不是内容完整性；在本轮路径（A）真正阻止未认证映像执行之前，不得把元数据检查写成已经阻止恶意映像在认证前运行。

审查（t46u）明确要求不得声称已经解决的事项，本轮继续不声称：事实 B；可变 memfd 内容完整性；未缩小模型下的同 UID `pidfd_getfd`；Build ID 作为形式化 ABI / 布局证明。

## 0. 基线、范围与对第十三轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `21cea96` 所包含的运行时 tip `42a387a` 源码。`21cea96` 只新增第十二轮文档，没有改变运行时。第十三轮文档与本文件都只存在于本地工作区，均未进入该提交。主要被核对象与第十三轮 §0.1 / 第十二轮 §0.1 一致，抽查行号在本轮撰写时仍然成立：

- `src/auth/process-trust.ts`：`captureEnvironmentClaim()` 第 154 行；`frozenEnvironmentClaim` / `snapshot` 约第 237–239 行；`applyOfficialProductionTrustEstablishment()` 第 356 行。
- `src/auth/production-bootstrap.ts`：`createRealProductionPrincipalProvider()` 第 330 行；`bootstrapProductionTrustedRuntime()` 第 431 行，并于第 436 行调用 `applyOfficialProductionTrustEstablishment()`。
- `src/index.ts`：公开导出 `bootstrapProductionTrustedRuntime` 第 481 行。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把生产信任标记置为已建立，并且该路径仍以进程启动时冻结的环境声明为输入。**环境变量不得建立生产身份。冻结环境声明不等于可信身份。** 这是既有源码级 P0 缺口，不是本轮已经闭合的性质，也不是第十三轮或更早文档已经在树中修好的实现。第十四轮文档不能修复该缺口。必须在设计获批且另行取得实现授权之后，单独实施和复审。当前树中亦不存在官方启动器、Child 侧 N-API、互斥量 memfd、PTR memfd、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit、pinned / 封印映像 FD、R14-LOCKDOWN 或本轮所述预加载认证的实现。工作区中没有 `binding.gyp`、没有 `native/` 实现目录、也没有 `*.node` 产物。真实 OpenBot Principal Provider 与 Durable Delegation Store 仍未完成，必须继续硬失败，不得用默认值绕过。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增或修改 C / C++ / N-API 原生实现，不修改第十三轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建 git 提交、分支、推送或合并，不开始 CW-09-03，不声称实现或 CI 验收，不声称原始写权限、Worker 隔离、构造器隔离或映像认证已经完全闭合，不创建或修改 GitHub Issue，不提交 PR Review 或评论。本文件不得被提交或推送，除非另有明确安排。

### 0.3 对第十三轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回、收紧或补足的第十三轮主张。未列入的第十三轮可实现订正——包括方案 L 与 P0-01-TM-13 的缩小方式（专用服务账户 UID、可验证的控制面启用门禁、前提缺失则拒绝启用生产，并且不声称已在库内部完全闭合）、W1–W6、方案 B、封印方案 A、唯一打包发布字 / 唯一 `claim_word`、规范私有快照、有限度 FD 5 与绑定头 208–231 ABI 增补（232–255 在本轮仍为保留零，摘要改放在 384–415，见第 4 节）、进程绑定是任何协议（W1）PTR 写入的前提、非官方 addon 不得投毒——全部保持，除非下表或对应 ADR 有限度修订明确改写其中与 Worker、`FD_CLOEXEC`、构造器或 `map_files` 有关的句子。本轮不把第十三轮已经诚实保留的残留写成已经消失，也不重开审查已要求保留的协议决定。

| 第十三轮位置 | 第十三轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §1.5 第 3 项，§1.6 Worker 行，§1.7 攻击树第 1.3 项，ISO-08 | 把 Node Worker isolate / Worker 进程写成类似子进程；声称卫生点之后对 FD 4 设置 `FD_CLOEXEC` 即可使 Worker 不继承可写 FD 4 | **撤回。** Worker Thread 与官方 Child 共享文件描述符表（`CLONE_FILES`）与地址空间（`CLONE_VM`），并处于同一线程组。`FD_CLOEXEC` 只在 `execve()` 时生效，不会为 Worker 关闭 FD 4。同一线程组的 ptrace 访问始终允许，且 Worker 可直接对共享 FD 表中的 FD 4 做 `fs.writeSync` 一类写入，不必使用 `pidfd_getfd`。因 `CLONE_VM`，仅关闭 FD 4 并不够：若进程内仍存在 PTR memfd 的可写 `MAP_SHARED` 映射，Worker 可在没有 FD 的情况下直接写该映射（W3）。选定边界为选项（1）与选项（2）的合取，不是选项（3）。ISO-08 及后续用例必须区分 Node Worker Thread、无 `exec` 的 `fork` 子进程、以及 `exec` 子进程 | §1，对 ADR-BA-44 / ADR-BA-43 的有限度修订，ADR-BA-48；ISO-08 修订与 ISO-13～17 |
| §2.4 强制顺序、IMG-03 / IMG-04 风格的“身份失败则无 PTR 写入或副作用”，以及把加载后 `fstat` / `map_files` / Build ID 核验写成写前安全门 | 在 `dlopen` / `process.dlopen` 返回之后再做 pinned FD / 已映射对象 / Build ID 核对，并暗示身份失败时没有 PTR 写入或副作用 | **撤回该写前安全门。** 构造器（`DT_INIT` / `DT_INIT_ARRAY` 以及依赖库构造器）在 `dlopen` 返回之前已经执行；未预期的 `.node` 或未授信依赖可能在核验前就已经原始写入 FD 4、复制或保留可写句柄、派生子进程或产生其它副作用。选定路径（A）：对实际将要执行的映像做预加载内容认证，构造器不得在未认证内容上运行。不得在保留 W5 残留的同时，把加载后身份核验写成已经阻止未认证代码在核验前写 PTR。哈希 FD 5 再 `dlopen` 同一 FD、然后在返回后核对，不是路径（A） | §2，ADR-BA-49；对 ADR-BA-45 的有限度修订；IMG-* 修订与 IMG-07～10 |
| §2.4 第 4–5 项把 `/proc/self/map_files` 或 `dl_iterate_phdr` 写成完整证明链；§7 未把普通服务账户无法跟随 `map_files` 标为未解决 | 用 `map_files` 打开已映射对象并 `fstat`，或把 `dl_iterate_phdr` 定位映像当作已证明映射 inode | **撤回“`map_files` 或 `dl_iterate_phdr` 已构成完整证明链”。** 跟随 `/proc/self/map_files/<start>-<end>` 由 `proc_map_files_get_link()` 通过 `checkpoint_restore_ns_capable(&init_user_ns)` 门禁，要求初始用户命名空间中的 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE`。把这些能力授予运行时不是可接受的默认路径。`dl_iterate_phdr` 可以定位地址范围，但本身不给出可供 `fstat` 的 FD。本轮给出无特权证明链：`/proc/self/maps` 中的 device/inode + `dl_iterate_phdr` 定位 + 对继承 FD 5 的 `fstat`。这是已映射对象与 FD 5 的 inode 身份，不是内容完整性，也不能代替路径（A）的预加载认证 | §3，ADR-BA-50；对 ADR-BA-45 的有限度修订；IMG-10 |

第十三轮对第十二轮的订正，除上表直接修订或澄清者外全部保留。第十二轮对第十一轮的订正、以及更早轮次的锁定约束，除上表与第 4、5 节必需的增补外全部保留。

### 0.4 目标架构一致性（对应第十三轮 §0.4，仅记录本轮差额）

第十三轮对第十二轮目标架构的三处追加修正全部保持其审查所保留的部分：协议合规写入权限不是内核原始写权限，生产部署下的原始写隔离采用方案 L 并以 P0-01-TM-13 为正式缩小后的威胁模型；指定映像身份的证明链必须绑定启动器 pinned / 封印 FD 与将要执行的已映射对象，不得以路径再打开作为身份绑定加载；跨 `exec` 的原子 ABI 没有 C 对象连续性。本轮只作三处追加修正：

1. 方案 L / P0-01-TM-13 对官方进程树内部后裔的补强，不得再把 `FD_CLOEXEC` 写成 Worker 隔离。生产过程在 R14-LOCKDOWN 之前禁止创建未授信 Worker Thread；锁定必须同时关闭该 PTR memfd 的一切进程可及可写 FD，并拆除或改为不可写一切进程可及可写映射，且证明 Worker 不能再取得可写 FD 或重建可写映射。
2. 官方 Child N-API 的内容认证必须发生在 `dlopen` 之前，覆盖实际将执行的封印快照；构造器不得在未认证内容上运行。系统 libc / libstdc++ / libgcc 等作为 TCB，独特非 TCB 的 `DT_NEEDED` 在不能被同样认证时必须失败关闭。
3. 已映射对象身份核验的默认路径必须是无特权的。生产启用不得依赖 `map_files` 所需的额外能力。

---

## 1. P0-01 Worker Thread、共享文件描述符表、共享地址空间与选定隔离边界

### 1.1 第十三轮在本项上的错误，以及必须撤回的主张

第十三轮正确地保留了方案 L、P0-01-TM-13、W1–W6，以及“不得仅凭 `FD_CLOEXEC`、随机 permit 或应用层约定声称对**对等进程**的隔离已经成立”。它的错误在于：把 Node Worker isolate / Worker 进程写成类似子进程，并在 §1.5 第 3 项、§1.6 Worker 行、§1.7 第 1.3 项与 ISO-08 中主张，卫生点之后对 FD 4 设置 `FD_CLOEXEC` 即可阻止 Worker 继承可写 FD 4。

该主张必须撤回。理由如下，均为内核与 Node 的既有事实，而不是新的威胁想象。

1. Node Worker Thread 由 `worker_threads` 在**同一进程**内创建，底层是 POSIX 线程，克隆标志包含 `CLONE_FILES`、`CLONE_VM`、`CLONE_SIGHAND`、`CLONE_THREAD` 等。它们共享进程文件描述符表，共享地址空间，并处于同一线程组。Worker 的 `process.pid` 等于主线程的 TGID；`isMainThread === false` 只区分 isolate，不构成进程边界。
2. `FD_CLOEXEC`（以及 `O_CLOEXEC`）只在随后的 `execve()` 中关闭该描述符。它不关闭同一进程内其它线程已经看见的 FD，也不会在 `clone(..., CLONE_FILES)` 时把描述符从表中拿掉。把卫生点后的 `FD_CLOEXEC` 写成 Worker 隔离，是把 exec 语义误套到线程上。
3. 同一线程组的 ptrace 访问在 `ptrace(2)` 算法中始终允许。更直接的是：Worker 不必使用 `pidfd_getfd`，它已经站在同一张 FD 表里。对 FD 4 做 `fstat`、`write` / `fs.writeSync`、或 `open("/proc/self/fd/4", O_RDWR)`，都是对共享表的普通操作。
4. 因为存在 `CLONE_VM`，即使官方代码在创建 Worker 之前关闭了 FD 4，只要进程地址空间里还留有 PTR memfd 的可写 `MAP_SHARED` 映射，Worker 仍可按 W3 直接在该映射上写入，根本不需要 FD。选项（1）如果只关 FD、不拆除或改掉可写映射，则不成立。

本轮在 Linux 6.12.113+ 与 Node v24.22.1 上的核验性探测与上述事实一致：从 Worker Thread 对主线程打开的 FD 做 `fstat`、直接 `write`、以及经 `/proc/self/fd/N` 再打开均成功，且 Worker 与主线程具有同一 PID、同一 `/proc/self/task` 线程组；经 `spawn` 的 `exec` 子进程在描述符带 `O_CLOEXEC` 时得到 `EBADF`。该探测不是实现验收。

### 1.2 三个候选边界的评估

审查要求在下列三项中选择并证明一个边界；允许合取（1）与（2）；只有在（1）与（2）都不能被证明时才允许选择（3）。

**选项（1）：在任何未授信 Worker 被创建之前，关闭进程可及的可写 PTR FD，并证明 Worker 不能再取得它。** 因 `CLONE_VM`，还必须拆除或改为不可写每一个进程可及的 PTR memfd 可写映射，并证明 Worker 不能再取得可写 FD，也不能重建可写映射。必须考虑 `/proc/self/fd/*`、`/proc/self/map_files`、`/proc/self/mem`、对未链接 memfd 的按名再打开、从 Worker 再 `dup` / `fork`、以及 Worker 内的原生 addon。选项（1）只在仍需要可写映射或可写 FD 的官方协议 PTR 写入已经完成之后才可行。必须写出官方启动 / 认领 / 官方持有者转换序列中的精确锁定点。若此后仍有官方持有者转换需要写入，则这些转换必须在 Worker 之前完成，否则单独的（1）不足。

**选项（2）：把未授信并行工作放到真正隔离的、具有不同 UID / 权限边界的独立进程中。** Node Worker Thread **不能**在仍然作为 Worker Thread 的同时拥有不同 UID。因此本选项意味着：禁止在生产进程内创建未授信 Worker Thread；任何未授信并行工作必须是方案 L / TM-13 UID 与权限边界下的独立进程。若在锁定之前（或在选择硬禁止时，在进程生命周期内的任何时刻）将在进程内创建未授信 Worker，生产必须失败关闭。

**选项（3）：把全部 Worker 代码放入进程 TCB，并撤回“Worker 没有原始写权限”的主张。** 这将把应用代码与第三方 Worker 代码一并纳入 TCB。只有在（1）与（2）都不能被证明时才允许选择，并且必须明确撤回隔离主张。

### 1.3 选定边界：选项（1）与选项（2）的合取，不是选项（3）

本轮选定 **（1）+（2）**。不选择（3），因此不把应用或第三方 Worker 代码纳入 TCB，也不撤回“未授信 Worker 在锁定之后没有原始写权限”这一（附带锁定证明的）主张。

合取的理由是诚实的，不是把两个不完整方案叠在一起充数：

- 单独的（1）在锁定之前的窗口内不成立。只要官方认领或投毒尚未完成，进程必须保持可写 FD / 可写映射。若在此窗口内已经存在未授信 Worker，它共享 FD 表与地址空间，可以直接写 FD 4 或可写映射，也可以在官方扫描锁定之前把可写 FD `dup` 到其它编号、经 `SCM_RIGHTS` 送出、或 `fork` 出仍持有该 FD 的子进程。锁定无法收回已经离开本进程或已经躲过扫描的副本。因此，**锁定之前禁止未授信 Worker（以及任何未授信的、能在锁定前复制句柄的并行代码）是（1）可证的前提。** 这正是选项（2）在生产进程内部的形态：不是给 Worker 换 UID（那做不到），而是禁止它们出现在锁定之前的本进程里。
- 单独的（2）若写成“进程生命周期内硬禁止一切 Worker”，可以回避锁定工程，但不是必须的，也不是本轮在（1）可证时要退守的较弱主张。锁定之后，若可写 FD 与可写映射均已被去掉，且再获取路径被证明失败，则此后创建的 Worker 虽然仍共享 FD 表与地址空间，却只看得到只读映射（以及已经关闭的 PTR FD），不能原始改写 `claim_word`。本轮允许锁定之后创建未授信 Worker，它们在协议上仍因官方启动路径身份 / 主 isolate 条件失败而不得做 W1 写入；在内核上，其原始写能力被锁定后的只读状态挡住，而不是被 `FD_CLOEXEC` 挡住。
- 若未来的协议修订需要在长期运行期间再次写入 PTR，则要么该写入被禁止（本轮的选择：锁定之后本进程不再有官方 PTR 写入），要么必须在没有未授信 Worker、并且再次持有可写映射的窗口内完成，并重新锁定——后者需要新的 ADR，本轮不批准。不得在已经存在未授信 Worker 的情况下重新建立可写映射。

因此：（2）覆盖锁定前窗口（失败关闭门禁）；（1）覆盖锁定动作本身及其后的再获取拒绝。二者缺一则本边界不成立。

### 1.4 精确锁定点 R14-LOCKDOWN

**R14-LOCKDOWN** 是官方 Child 进程内的一个不可跳过的顺序点，必须全部在官方主线程、官方主 isolate 上执行，并且此时进程内不得存在未授信 Worker，也不得存在未授信的、与锁定扫描并发的原生线程。

锁定点位于下列官方协议 PTR 写入**已经完成之后**，并且位于任何未授信 Worker 创建、任何应用代码获得控制、任何 HELLO 被对端接受为生产、任何 SQL 连接 / 持久 Store / migration / journal recovery / `listen` **之前**：

1. 正常认领路径：进程绑定、指定映像身份、官方模块身份、官方启动路径身份与其它资格均已成立；`PUB_UNCLAIMED → PUB_IN_PROGRESS` 的认领 CAS 已成功；认领区身份字段已按既有规则写入；最终发布 CAS `PUB_IN_PROGRESS → PUB_OFFICIAL_RESERVED` 已成功。或
2. 授权失败投毒路径：第十二轮 / 第十三轮的投毒授权条件全部成立，并且 `PUB_UNCLAIMED → PUB_FAILED_CLOSED` 已成功。或
3. 仅限原胜者的自关闭路径：`PUB_IN_PROGRESS → PUB_FAILED_CLOSED` 已成功。

路径 2 与路径 3 之后，进程必须失败关闭，不得进入生产，也不得创建 Worker；仍应执行锁定，以免随后违反“失败后不得再加载另一份原生模块”的顺序时还能写 PTR。路径 1 是唯一允许继续走向生产的路径，且必须先锁定。

本轮明确：**本进程在 R14-LOCKDOWN 之后禁止任何进一步的官方（W1）PTR 写入。** 发布字在 `PUB_OFFICIAL_RESERVED` 或 `PUB_FAILED_CLOSED` 上对官方实现成为只读观察对象。不得把锁定之后的官方持有者转换写成已经包含在本边界内。

### 1.5 锁定程序（必须按此顺序，缺一则锁定失败并失败关闭）

下列步骤的目的是使锁定之后的进程状态满足：不存在 PTR memfd 的 `O_RDWR` / `O_WRONLY` 文件描述；不存在该 inode 的可写 `MAP_SHARED` VMA；残留的官方观察映射（若需要）必须是由 `O_RDONLY` 文件描述建立的 `PROT_READ` + `MAP_SHARED` 映射，从而使随后的 `mprotect(..., PROT_WRITE)` 得到 `EACCES`；并且 `/proc/self/fd` 中不再留下任何指向该 inode 的 FD，以免持有者对只读 FD 做 `fchmod` 后再以 `O_RDWR` 重新打开。

本轮在 Linux 6.12.113+ 上的核验性探测表明：

- 对 **RDWR 文件描述所支持的** VMA 先 `mprotect(PROT_READ)` 再 `mprotect(PROT_WRITE)` 会成功。因此“只把可写映射降为只读、但不拆除 RDWR 支持的 VMA”不成立。
- 对 **`O_RDONLY` 文件描述所支持的** `PROT_READ` 映射，`mprotect(PROT_WRITE)` 与 `mmap(PROT_WRITE)` 返回 `EACCES`。
- 对仍打开的只读或可写 FD，经 `/proc/self/fd/N` 以 `O_RDWR` 再打开，在 memfd 模式仍允许写时会成功（本探测中 `memfd_create` 默认模式为 `0777`）。这是再获取路径，不是卫生措施。
- `fchmod(fd, 0400)` 之后，`O_RDWR` 再打开返回 `EACCES`；但同一 UID 仍可对**仍然持有的**只读 FD 做 `fchmod(..., 0600)`，然后再打开 `O_RDWR` 成功。因此“留下只读 FD 4 供观察，并靠 `fchmod 0400` 防再打开”不成立。
- 关闭该 inode 的全部 FD、只保留由 `O_RDONLY` 文件描述建立的 `PROT_READ` 映射之后：`mprotect(PROT_WRITE)` 仍为 `EACCES`；对 `/proc/self/mem` 的 `pwrite` 进入该 VMA 失败（本探测为 `EIO`）；无特权打开 `/proc/self/map_files/<start>-<end>` 返回 `EPERM`（见第 3 节）；`/proc/self/maps` 仍可看到该 inode 的 `r--s` 行，路径字段为 `/memfd:<name> (deleted)`，该字符串不是可打开的文件系统路径。

据此，强制顺序为：

1. 以 `fstat` 记录 PTR memfd（当前 FD 4）的 `st_dev` / `st_ino`。若 FD 4 已缺失或不是该登记对象，锁定失败，失败关闭。
2. 经 `open("/proc/self/fd/4", O_RDONLY | O_CLOEXEC)` 取得一份新的只读文件描述（内核对该路径的预期语义是跳转到 FD 4 已经引用的文件，而不是按路径名查找）。不得 `readlink` 后再打开。对该只读 FD 做 `mmap(..., PROT_READ, MAP_SHARED, ...)`，得到官方观察映射 `M_ro`。若任一步失败，锁定失败。
3. 解析 `/proc/self/maps`，找到全部 `st_dev` / `st_ino` 与 PTR memfd 一致、且权限含 `w` 的 VMA，以及一切不是 `M_ro` 的、指向该 inode 的 VMA。对它们执行 `munmap`。不得只做 `mprotect(PROT_READ)` 而留下 RDWR 支持的 VMA。映射行中的路径字段只作辅助，不得作为决定性身份。
4. 扫描 `/proc/self/fd`：对每一个 `fstat` 得到同一 `st_dev` / `st_ino` 的 FD，全部 `close`，包括原 FD 4、第 2 步的只读 FD、以及任何被 `dup` 出的隐藏编号。**这是对 ADR-BA-26 的有限度生命周期修订，不是替换登记源，也不是替换继承交付方式：** FD 4 仍是 `exec` 之后、锁定之前的唯一登记继承 FD；锁定完成之后，FD 4 必须不再作为打开的（尤其不得作为可写的）登记 FD 存在。官方实现此后只能通过锁定时建立并保留的 `M_ro` 观察发布字，不得再按 FD 4 打开或假定 FD 4 仍可用。不得改用环境变量或 `/dev/shm` 名作为替代信任根。若编号 4 在锁定后被其它打开占用，不得把它重新解释为 PTR 登记 FD。
5. 再次扫描 `/proc/self/fd` 与 `/proc/self/maps`。通过条件必须同时成立：没有任何仍打开的、`st_dev` / `st_ino` 匹配的 FD；没有任何权限含 `w` 的、指向该 inode 的 VMA；残留 VMA（若有）必须是 `r--s` 或等价的只读共享映射，且其后对 `M_ro` 做 `mprotect(PROT_WRITE)` 必须失败。任一项不成立：锁定失败，失败关闭，不得进入生产，不得创建 Worker。
6. 官方实现设置进程内的“锁定已完成”顺序标志。该标志不是共享信任根，不是第二发布字，也不得被 JS 或未授信代码改写为授权依据。锁定之后，官方 C API 必须拒绝一切 W1 PTR 写入。

启动器侧在允许 `exec` 之后关闭自己的可写 PTR FD，这一第十三轮要求保持，与 R14-LOCKDOWN 不是同一件事。

### 1.6 锁定之后的再获取路径，以及必须保持诚实的残留

锁定成功后，未授信 Worker（若被允许创建）尝试下列路径时，实现与测试必须观察到失败，而不是“协议层碰巧拒绝”：

| 再获取路径 | 预期内核 / 运行时结果（锁定成功后） | 说明 |
|---|---|---|
| `fstat(4)` / `write(4)` / `fs.writeSync(4)` | FD 4 已关闭：`EBADF`。若编号 4 被无关 FD 占用，其 `st_dev` / `st_ino` 不得是 PTR memfd；对其写入不得改写发布字 | 不得把“编号 4 上还有一个 FD”写成登记仍可写 |
| `open("/proc/self/fd/4", O_RDWR)` 或遍历 `/proc/self/fd/*` 以 `O_RDWR` 再打开 | 扫描后不存在指向该 inode 的 FD，再打开应失败（`ENOENT` / `EBADF` 或打开的是不同 inode） | 锁定前该路径在探测中会成功，ISO-13 必须分组 |
| `mmap(PROT_WRITE)` 或 `mprotect(PROT_WRITE)` 作用于残留映射 | `EACCES`（残留映射由 `O_RDONLY` 文件描述支持） | 不得留下 RDWR 支持的 VMA |
| `fchmod` 后把模式改回可写再 `open O_RDWR` | 没有剩余 FD 可供 `fchmod` / 再打开 | 若实现留下只读 FD，本路径在探测中会成功，测试必须判锁定失败 |
| `/proc/self/map_files/<start>-<end>` | 无特权 `open` / 跟随 `stat` 为 `EPERM`（第 3 节）。有 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE` 的主体属于 TCB，不在本隔离承诺内 | 不得把“无特权 `EPERM`”写成特权跟踪器也被挡住 |
| `/proc/self/mem` 或 `process_vm_writev` 写入残留 VMA | 对无 `VM_WRITE` 的 VMA，写入应失败（本探测为 `EIO`） | 实现阶段必须在目标内核上复现，不得只引用本轮探测 |
| 按 memfd 调试名在文件系统中再打开 | 未链接匿名 memfd 不是 `/dev/shm` 上的可打开路径；`memfd_create` 的名字只是调试标签（ADR-BA-26） | 不得把 memfd 链接进文件系统 |
| 从 Worker `dup` / 无 `exec` 的 `fork` | 锁定后没有可 `dup` 的 PTR FD；`fork` 子进程继承的是只读映射（若映射被继承）而不是可写 FD | 锁定前的 `fork` 是选项（2）要禁止或失败关闭的窗口 |
| Worker 内的原生 addon | 不能从已关闭的 FD 或只读映射重新得到可写句柄；若该 addon 在锁定前已被加载并私藏了句柄，见下方残留 | 锁定前加载的恶意原生代码仍是 W5 |

**残留（必须保持诚实，不得写成已经闭合）：**

- **锁定前已经加载的同进程恶意原生代码（W5）。** 若此类代码在 R14-LOCKDOWN 之前运行，它可能把可写 FD 送出进程、`fork` 出持有副本的子进程，或在扫描与 `close` 之间制造竞态。路径（A）的预加载认证（第 2 节）用于阻止**未认证**映像的构造器在锁定前运行；已经认证的官方代码属于 TCB，必须不实施这类外泄。锁定前窗口内的 W5 不是本边界在未缩小模型下的普遍闭合。
- **特权跟踪器 / 初始用户命名空间中拥有 `CAP_SYS_PTRACE`、`CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE` 的主体。** 它们可以使用 `map_files`、ptrace 或等价手段。这与方案 L 已声明的 TCB 边界相同。
- **未缩小威胁模型下的同 UID `pidfd_getfd`。** 方案 L / P0-01-TM-13 保持。锁定关闭的是本进程内 Worker 的共享表路径，不是把未缩小模型写成已经整体闭合。
- **无 `exec` 的 `fork` 若发生在锁定前。** `FD_CLOEXEC` 本来就不保护它。官方代码不得在锁定前 `fork`；若未授信代码在锁定前 `fork` 并带走可写 FD，锁定不能收回。这是选项（2）必须把锁定前未授信并行代码失败关闭的原因之一。

### 1.7 选项（2）的生产门禁，以及与方案 L / TM-13 的关系

方案 L 与 P0-01-TM-13 的缩小方式保持：专用服务账户 UID、可验证的控制面启用门禁、前提缺失则拒绝启用生产；不声称已在库内部完全闭合。本轮只修订第十三轮 §1.5 第 3 项中把 `FD_CLOEXEC` 当作 Worker 防御的句子。

对官方进程树内部的后裔，修订后的要求是：

1. **锁定前硬门禁。** 官方 `official-start` 与官方原生可执行路径在 R14-LOCKDOWN 成功完成之前，必须禁止创建未授信 Worker Thread，也必须禁止创建会共享或复制可写 PTR FD / 可写映射的未授信并行实体。若运行时、应用或第三方代码将在锁定前创建它们，官方启动路径必须失败关闭：不得完成（或不得承认）生产身份，不得发送被接受的 HELLO，不得 SQL / Store / migration / journal recovery / `listen`。若认领 CAS 尚未发生，不得为了“封口”而在未满足投毒授权条件时投毒。
2. **Node Worker Thread 不能换 UID。** 任何未授信并行工作若需要在官方 Child 认领完成前或锁定前运行，必须是方案 L / TM-13 边界下的**独立进程**，而不是本进程内的 Worker Thread。
3. **锁定之后。** 允许在本进程内创建未授信 Worker Thread，前提是 R14-LOCKDOWN 已成功，并且第 1.6 节的再获取路径按测试失败。它们仍然不是 W1 合法写者。
4. **控制面前提保持。** 专用 UID、Yama 或共驻约束、未特权用户命名空间前提，以及尽早 `PR_SET_DUMPABLE(0)`，继续针对**跨进程**的 `pidfd_getfd` 与 `/proc/<pid>/fd` 通道。它们不是 Worker 共享表问题的关闭手段，也不得再被写成那样。

### 1.8 修订后的 OS 权限矩阵

表中“是 / 否”在涉及跨进程 `pidfd_getfd` 时，仍指 P0-01-TM-13 已由控制面强制、官方 Child 已过 post-exec 卫生点（dumpable=0）之后的内核或协议结果。涉及 Worker 与 FD 4 时，必须按锁定前 / 锁定后分列，不得再用 `FD_CLOEXEC` 作为 Worker 列的通过条件。

| 主体 | 获得 FD 4 | `pidfd_getfd` | `mmap` 为可写 | 在已有映射上写入 | 协议认领 CAS | 协议投毒 CAS | 启动器退出后仍持有可写句柄 |
|---|---|---|---|---|---|---|---|
| 官方启动器（绑定窗口内） | 是（创建者）。允许 `exec` 后应关闭自己的可写 PTR FD | 作为父进程通常可以，但协议不靠它复制 | 是（绑定窗口内） | 是（只许写绑定头；允许 `exec` 后不应再写认领区） | 否 | 否 | 否（应已关闭；退出后由内核关闭） |
| 官方 Child（锁定前） | 是（继承 FD 4，`O_RDWR`） | 对自己的 FD 不需要该调用 | 是 | 是（W3 / W5） | 仅当全部资格成立 | 仅当既有授权条件成立 | 是（设计内的残留持有，直到 R14-LOCKDOWN） |
| 官方 Child（锁定后） | 否（该 inode 的全部 FD 已关闭；编号 4 不再是可写登记 FD） | 无目标 FD 可复制（本进程内已无该 FD）；跨进程对已关闭 FD 的复制无意义 | 否（无 `O_RDWR` FD；残留映射为 `O_RDONLY` 支持的 `PROT_READ`） | 对残留只读映射：否（`mprotect` / `/proc/self/mem` 应失败）。W5 在锁定前已外泄的句柄除外 | 否（锁定后禁止一切官方 PTR 写入） | 否 | 否（本进程内）。锁定前已外泄到进程外的副本不在此列 |
| 官方启动路径 / 官方 addon（在官方 Child 内） | 同对应阶段的 Child | 同 Child | 同 Child | 同 Child；合法写入仍受 W1 约束，且必须发生在锁定前 | 见上 | 见上 | 同对应阶段的 Child |
| Node Worker Thread（锁定前，若被违规创建） | **是（共享 FD 表，不需要继承，也不受 `FD_CLOEXEC` 影响）** | 不需要；同线程组始终允许，但更直接的是直接用 FD 4 | 是（共享地址空间中的可写映射，或经 FD 4 `mmap`） | **是** | 否（官方启动路径身份 / 主 isolate 失败） | 否 | 是（与 Child 相同的表） |
| Node Worker Thread（锁定后，被允许创建） | 否（表中已无该 inode 的 FD） | 不需要，但也不存在可复制的本进程 FD | 否（见第 1.6 节） | 否（对残留只读映射） | 否 | 否 | 否 |
| 无 `exec` 的 `fork` 子进程（锁定前） | 是（继承 FD 表；`FD_CLOEXEC` 不适用） | 在 dumpable=0 且无 `CAP_SYS_PTRACE` 时跨进程复制应失败；但子进程已经继承 | 若已继承 `O_RDWR`：是 | 是 | 否（原始 Child 进程身份失败） | 否 | 是（锁定不能收回已继承的副本；故锁定前必须禁止此类 `fork`） |
| `exec` 子进程 | 若 `exec` 发生在卫生点之后且残留 FD 已 `CLOEXEC`，或发生在锁定之后（已无 PTR FD）：不继承该登记 FD。卫生点前窗口：可能继承 | dumpable=0 且无 `CAP_SYS_PTRACE`：新的跨进程复制应失败 | 仅当已经继承或复制到 `O_RDWR` FD | 若已有可写映射或可写 FD：是 | 否（原始 Child 进程身份失败） | 否 | 仅当已经继承或复制 |
| 同 UID 外部门对等进程 | 控制面应使此类主体在生产中不存在；若配置被违反且 dumpable=1 且无 Yama：可能 | 同上 | 若已获得 `O_RDWR` FD：是 | 是 | 否（进程绑定失败） | 否 | 若已复制成功：启动器退出或本进程锁定都不收回该复制 |
| 不同 UID 对等进程（无 `CAP_SYS_PTRACE`） | 否 | 否（`EPERM`，R13-ISO-1 保持） | 否 | 否 | 否 | 否 | 否 |
| 在目标 userns 中有 `CAP_SYS_PTRACE` 的进程 | 可以（TCB） | 可以（TCB） | 可以 | 可以 | 协议仍应拒绝（除非它就是绑定 Child，通常不是） | 否 | 若已复制：是 |
| 同进程恶意原生模块（锁定前已加载） | 已在地址空间内 | 不需要 | 已有映射或可再 `mmap` | **是（W5，锁定前未闭合）** | 可能绕过官方 API | 同左 | 同锁定前 Child；并可外泄到进程外 |

第十三轮把 Worker 与子进程写成同一行、并以 `CLOEXEC` 为通过条件，该写法在此撤回。

### 1.9 修订后的原始 FD 写权限攻击树

根目标保持：使官方 PTR 的 `claim_word` 或绑定头在未满足 W1 的情况下被改写，或阻止合法官方认领 / 投毒。

1. **跨进程复制可写 FD（P0-01 主干，保持第十三轮，但与 Worker 路径分开）。**
   1. 同 UID 对等进程 `pidfd_getfd(FD 4)` 或打开 `/proc/<child>/fd/4`。若 P0-01-TM-13 成立：内核拒绝。若控制面前提失败且 dumpable=1：复制成功，协议 CAS 仍须因绑定失败而拒绝，原始存储可以成功。测试 ISO-01～05、ISO-07。
   2. post-exec、dumpable 仍为 1 的窗口内复制并一直持有。ISO-06 保持。
2. **本进程内 Node Worker Thread 利用共享 FD 表或共享地址空间（本轮主干，撤回第十三轮 1.3 项）。**
   1. 锁定前：Worker 对 FD 4 做 `fstat` / 直接写入 / `/proc/self/fd/4` 再打开，或直接写可写 `MAP_SHARED` 映射。`FD_CLOEXEC` 不阻止。防御是选项（2）的硬门禁：不得在锁定前创建此类 Worker；若创建，生产失败关闭。测试 ISO-08（Worker 分组）、ISO-13、ISO-15。
   2. 锁定后：再获取路径按第 1.6 节失败。测试 ISO-14、ISO-16、ISO-17。
3. **无 `exec` 的 `fork` 在锁定前继承可写 FD。** 不是 Worker，也不是 `exec` 子进程。`FD_CLOEXEC` 不适用。锁定前必须禁止；测试 ISO-08（`fork` 分组）。
4. **`exec` 子进程继承。** 此处 `FD_CLOEXEC` 才有意义。卫生点后或锁定后应不继承 PTR 登记 FD。测试 ISO-08（`exec` 分组）。不得把本组的通过条件复制到 Worker 组。
5. **不复制 FD，但利用已有可写映射。** 同进程恶意原生模块（W5，锁定前未闭合）；或锁定程序只关 FD 不拆可写映射（本轮把这种实现定义为锁定失败）。启动器在允许 `exec` 后留下可写 FD 的问题，仍由启动器关闭自己的可写 FD 收敛。
6. **对 PTR memfd 求 `F_SEAL_WRITE` 或在 `F_SEAL_SEAL` 之后追加 `F_SEAL_FUTURE_WRITE`。** 本轮仍拒绝把改封印当作闭合手段。封印方案 A 保持；`F_SEAL_SEAL` 一旦施加，也不能再追加 `F_SEAL_FUTURE_WRITE` 作为“事后锁定”。R14-LOCKDOWN 不依赖追加封印。
7. **路径或映像替换，使错误模块成为“官方写者”。** 转入第 2 节。即使映像身份被绕过，W1 仍要求进程绑定与七类资格。
8. **特权跟踪器 / root。** 超出本隔离承诺，属于信任根失陷。公开 API 在这种情况下仍不得自行首次装配。

### 1.10 对第十三轮 §1.5、§1.6、§1.7、ADR-BA-39 / 43 / 44 与 BIND-05 的一致性订正

- 第十三轮 §1.5 第 1、2、4、5、6、7 项保持。第 3 项中“对 FD 4 设置 `FD_CLOEXEC` 以使 Worker 不继承”的句子撤回，改按第 1.3–1.7 节。
- W1–W6 保持。补充一句（不是新的权限类）：Node Worker Thread 在锁定前的原始写能力来自共享 FD 表与共享地址空间（W2 / W3），不是来自 W4。
- ADR-BA-39 保持：进程绑定是 W1 的前提，不是 W2–W5 的内核控制。
- ADR-BA-43 保持六类权限区分；本轮补充：`FD_CLOEXEC` 不得被写成 Worker 隔离。
- ADR-BA-44 保持方案 L 与 P0-01-TM-13；本轮只修订其对官方树内部 Worker 的补强手段。
- BIND-05 保持。Worker 用例不得被写成 BIND-05 的子集，也不得把“Worker 的协议路径失败”写成“Worker 不能原始写入”。
- 第十三轮 §1.3 内核事实关于 `pidfd_getfd`、dumpable 重置、Yama、封印的陈述保持，并新增第 1.1、1.5 节所述的 Worker / `CLONE_FILES` / `CLONE_VM` / 再获取事实。

---

## 2. P0-02 构造器 / 依赖加载与映像认证：选定路径（A）

### 2.1 第十三轮不能再同时保留的两件事

Linux `dlopen(3)` 以及 Node `process.dlopen` 在返回（或抛出）之前，会执行被加载共享对象及其依赖的构造器（`DT_INIT` / `DT_INIT_ARRAY`，以及已链接依赖的构造器）。一份未预期的 `.node`、或一份看起来像官方模块但内容已被替换的对象，可以在 pinned FD / `map_files` / Build ID 等**加载后**核验运行之前，就已经对 FD 4 做原始写入、`dup` / 保留可写句柄、派生子进程，或产生其它副作用。

因此，第十三轮不能同时保留：

- W5 残留：同进程恶意原生模块一旦进入地址空间并持有可写映射指针，就具有原始写能力；以及
- IMG-03 / IMG-04 风格的保证：映像身份失败时，没有 PTR 写入或副作用。

加载后核验只能约束随后的官方启动逻辑。它不能撤回已经执行的构造器。哈希 FD 5、然后对同一 FD 做 `dlopen`、再在返回后比较摘要或 inode，**不是**路径（A）：构造器已经在比较之前运行。

本轮在 Node v24.22.1 上的核验性探测表明：对 `/proc/self/fd/N` 调用 `process.dlopen` 时，即使随后因“Module did not self-register”抛出，构造器也已经运行（标志文件在抛出时已经存在）。C 的 `dlopen("/proc/self/fd/N", RTLD_NOW)` 同样在返回时构造器已经执行完毕。该探测不是对全部支持范围内 Node 版本的验收；它足以禁止把“加载返回后再核验”写成写前安全门。目标 Node 对 `/proc/self/fd/N` 执行 `process.dlopen` 的能力仍须在实现阶段对官方支持范围确认（第十三轮 §7 第 36 项保持），但确认的是“官方加载能否绑定已打开 FD”，不是“构造器是否延后到核验之后”。

审查要求在（A）与（B）中择一，不得模糊。本轮选定 **路径（A）**：对实际将要执行的依赖闭包做预加载内容认证，且认证与最终被映射执行的对象之间没有可被利用的替换窗口；构造器不得在未认证内容上运行。不选择（B），因此撤回“构造器/依赖加载代码一律进入 W5/TCB、从而放弃未认证映像无副作用保证”这一退守；若（A）的某一部分不能被证明，该部分必须被明确缩小或标为 TCB / 未解决，而不是假装已经覆盖。

### 2.2 路径（A）的机制：启动器封印快照、摘要比较、然后才允许 `dlopen`

**启动器（允许 `exec` 之前）：**

1. 以 `O_RDONLY` 打开本次启动指定的官方 Child N-API 文件，得到临时源 FD。打开必须针对启动器已经钉死的绝对路径，且只在这一次打开时使用该路径。此后身份证明与加载都不得再依赖该路径字符串。
2. 创建一个新的匿名 memfd（`memfd_create`，`MFD_CLOEXEC | MFD_ALLOW_SEALING`），用 `write(2)` 或等价的、不留下可写映射的拷贝，把源 FD 的全部字节写入该 memfd。若拷贝过程中使用了可写 `mmap`，必须在封印前 `munmap`；对仍存在可写映射的 memfd 施加 `F_SEAL_WRITE` 会失败。
3. 立即施加封印，且最终封印集必须恰好为 `F_SEAL_WRITE | F_SEAL_GROW | F_SEAL_SHRINK | F_SEAL_SEAL`。`F_GET_SEALS` 必须等于该集合。这是**映像快照 memfd** 的封印，与 PTR memfd 的封印方案 A（不得有 `F_SEAL_WRITE` / `F_SEAL_FUTURE_WRITE`）不是同一对象，也不得被写成对 PTR 改封印。
4. 对封印后的字节计算 SHA-256（完整 32 字节，不截断）。将该摘要与官方启动器在官方构建流程中嵌入的、针对该官方 Child N-API 映像的期望 SHA-256 做逐字节比较。不匹配：拒绝 `exec`，不得把全零或源文件的撕裂拷贝写入绑定头。嵌入的构建期摘要与 `paired_build_id`（构建清单摘要）不是同一字段，不得互相替代。
5. 把该 32 字节写入绑定区偏移 384–415（`expected_module_content_sha256`，见第 4 节）。对该封印 memfd 做 `fstat`，把 `st_dev` / `st_ino` / `st_size` / `st_mtim` 写入既有的 192–231。这里的 inode 字段标识的是**将被继承的封印快照对象**，不再标识路径上那个仍可能被原地改写的源 inode。这是对第十三轮“192–231 描述 pinned 路径文件”的有限度修订，迁移与回滚见第 4 节。
6. 把该封印 memfd 放到代码常量规定的固定编号 5，并仅清除 Child 端该 FD 的 `FD_CLOEXEC`，以便跨越 `exec node dist/official-start.js`。此后 FD 5 就是第十三轮 ADR-BA-46 所说的固定继承 pinned 模块 FD，其内涵收紧为“内容已冻结的封印快照”，而不是“对路径的可写改动仍可见的只读文件 FD”。源路径 FD 应在启动器侧关闭，不得作为 Child 的加载信任根。

**Child（任何 `dlopen` / `process.dlopen`、任何 PTR 状态写入、任何构造器被官方加载路径触发之前）：**

1. 核对自己继承的 FD 5：必须仍是打开的只读文件描述；`F_GET_SEALS` 必须恰好为 `F_SEAL_WRITE | F_SEAL_GROW | F_SEAL_SHRINK | F_SEAL_SEAL`；对其 `fstat` 的 `st_dev` / `st_ino` / `st_size` / `st_mtim` 必须与绑定头 192–231 逐项相等。封印集或 inode 字段不匹配：指定映像身份失败，**不得 `dlopen`**。
2. 再次对封印字节计算 SHA-256，必须与绑定头 384–415 逐字节相等，且该字段不得为全零。不匹配或全零：指定映像身份失败，**不得 `dlopen`**。
3. 在仍未 `dlopen` 的前提下，解析封印字节中的 ELF `DT_NEEDED`（以及为闭合所要求的递归依赖名，见第 2.3 节）。若存在允许清单以外的对象，失败关闭，**不得 `dlopen`**。
4. 只有第 1–3 步全部成功后，才允许对 `/proc/self/fd/5`（或实际固定编号）调用 `process.dlopen` / `dlopen`。构造该字符串时只能使用代码常量规定的 FD 编号。禁止 `readlink` / `realpath` 后再按路径打开。不得先 `dlopen` 再比较摘要。
5. `dlopen` 返回后，再做第 3 节的无特权已映射对象身份核验，以及从已映射 `PT_NOTE` 读取 Build ID 并与 `paired_build_id` 比较。这些加载后步骤不能替代第 1–4 步，也不得被写成构造器尚未运行。

官方模块身份仍是第十二轮 §2.3 的合取（指定映像身份 + Build ID 匹配 + 架构 / glibc + lock-free 核对）。本轮只是把“指定映像身份”提前到 `dlopen` 之前，并用封印快照的内容摘要绑定将要执行的字节。

### 2.3 被认证的闭包：官方 `.node` 与系统 TCB，而不是假装覆盖全部可能依赖

路径（A）必须写明认证了什么，以及什么被放入 TCB 或直接拒绝。

**本轮认证的闭包：**

- 官方 Child N-API `.node` 本身：始终按第 2.2 节做预加载内容认证。这是将要 `dlopen` 的那个封印快照。
- 该对象的 `DT_NEEDED`：必须全部落在下面的系统 TCB 允许清单中，否则拒绝 `dlopen`。本轮**不**声称已经证明能让动态链接器改用我们为独特依赖准备的封印 memfd 副本；在缺少经审查的、不引入搜索路径替换窗口的加载机制之前，不得把“独特依赖也已经预认证”写成已证明。

**系统 TCB 允许清单（SONAME 级，必须精确匹配，实现不得私自扩大）：**

- 动态链接器与 C 运行时：`libc.so.6`、`libm.so.6`、`libdl.so.2`、`libpthread.so.0`、`librt.so.1`、`libresolv.so.2`，以及平台对应的 `ld-linux-x86-64.so.2` / `ld-linux-aarch64.so.1`（或该支持范围内 glibc 的等价程序解释器名）。
- C++ / 编译器支持库：`libstdc++.so.6`、`libgcc_s.so.1`。
- 若官方构建实际还链接了 glibc 的 `libnsl` 或等价已审查对象，必须在实现审查中逐项追加并获批准；本文件不预先扩大清单。

这些对象属于 OS / 部署权限信任根（ADR-BA-02）已经假定的系统运行时，而不是本协议用摘要单独认证的应用映像。ADR-BA-08 要求启动器在 `exec` 边界剥离恶意 preload（包括应用侧 `NODE_OPTIONS` / `--import` / `--require` / loader preload，以及 `LD_PRELOAD` / `LD_AUDIT` / `LD_LIBRARY_PATH` 一类能改写依赖搜索的环境）。Child 在 `dlopen` 前必须再次确认这些危险环境变量在本进程中不存在或不生效；若存在，失败关闭，不得加载。

**明确放入 TCB 或标为残留、不得写成已由路径（A）闭合的部分：**

- 系统 libc 在运行时额外加载的 NSS / 区域 / iconv / 其它插件，以及 `DT_NEEDED` 允许清单之内的系统库再依赖的、仍位于发行版系统路径上的对象。路径（A）不逐一摘要它们。
- 已认证官方模块的构造器随后主动 `dlopen` 的额外对象。官方模块在认证之后属于 TCB 代码；官方实现必须不得去加载未认证对象。这是 TCB 编码规则，不是对第三方构造器的内核强制。
- 动态链接器本身、内核、以及 `exec node` 时已经映射的 Node / libuv / V8 映像。它们在官方 `.node` 加载之前已经执行。

若未来必须支持独特非 TCB `DT_NEEDED`，必须另提 ADR，给出与第 2.2 节同等的封印快照 + 摘要 + 无搜索路径替换窗口的加载机制，并另获批准。在此之前，遇到此类依赖一律失败关闭。

官方加载应使用 `RTLD_NOW` 或 Node 等价物，以便官方对象自身的重定位在加载时完成。这不单独构成依赖认证。

### 2.4 TOCTOU、同 inode 原地改写、以及失败语义

- **路径替换（不同 inode）。** 启动器只在第一次 `open` 时使用路径。之后拷贝、封印、摘要、继承与 `dlopen` 都绑定封印 memfd。路径上随后出现的新文件不会成为执行对象。IMG-01 保持并按本机制理解。
- **源文件在启动器拷贝完成并封印之后被同 inode 原地改写。** 封印快照不受影响。Child 执行的是快照字节，并且必须匹配构建期嵌入的摘要。第十三轮把“保持 size / mtime 的同 inode 改写”留作指定映像身份的残留；在路径（A）下，这类改写**不能再使被改写的新字节被官方加载路径执行**，前提是启动器确实比较了构建期嵌入摘要，而不是只哈希自己读到的任意字节并把它写成“期望”。P1-03 的 size / mtime 仍然只是辅助探测，不是内容完整性，也不是路径（A）的替代。
- **启动器拷贝窗口。** 若只哈希正在被改写的源文件上的撕裂字节，并把该撕裂摘要既当作嵌入期望又当作绑定头字段，则理论上可能认证一份撕裂快照。本设计要求绑定头摘要必须等于**官方构建嵌入的**期望 SHA-256，因此撕裂或被替换的拷贝应在启动器第 2.2 节第 4 步失败，从而拒绝 `exec`。残留：若官方构建嵌入的摘要本身被可写替换，属于信任根失陷（第十三轮 §7 第 2 项），不是路径（A）在库内部闭合的范围。
- **认证与最终映射对象之间的替换窗口。** Child 对已经封印且 `F_SEAL_SEAL` 的 FD 5 再哈希，然后 `dlopen("/proc/self/fd/5")`，不按路径再打开。封印阻止在比较与 `dlopen` 之间改写快照字节。这是路径（A）相对于“哈希后对同一未封印 FD 做 `dlopen`”的关键差别。
- **`process.dlopen("/proc/self/fd/N")`。** 本轮在 Node v24.22.1 上观察到该路径会被真正打开并运行构造器。官方支持范围内的其它 Node 版本仍须在实现阶段确认；若某一版本不能对 `/proc/self/fd/N` 完成加载，不得悄悄改回路径加载作为身份绑定，必须另行提出仍绑定继承封印 FD 的方案并获批准。
- **失败语义。** 预加载认证失败：不得 `dlopen`，因此未认证内容的构造器不得被官方加载路径触发；不得正常认领；不得失败投毒（指定映像身份尚未以“已加载的认证对象”成立，且官方模块构造器并未被允许运行；投毒授权条件不成立）；`claim_word` 可能仍为 `PUB_UNCLAIMED`。该残留与第十二轮 / 第十三轮在“指定映像身份失败”下的 `PUB_UNCLAIMED` 残留同类，关闭它仍依赖已锁定的加载顺序与 preload 剥离，而不是第二认领字。official-start 失败后不得再加载另一份原生模块，不得发送 HELLO，不得进入生产副作用。
- **投毒。** 认证成功、`dlopen` 已发生、构造器已运行之后，若 Build ID / 架构 / glibc 不匹配且第十二轮投毒授权条件全部成立，才允许一次失败投毒。认证失败本身不是投毒许可。

### 2.5 对第十三轮 IMG-* 保证的撤回与改写

下列第十三轮表述撤回或收紧：

- 不得再写：加载后身份核验失败，因而可以保证未发生 PTR 写入或构造器副作用。对**未通过第 2.2 节预加载认证、因而未被官方路径 `dlopen` 的映像**，本轮**确实**主张：官方加载路径不会运行其构造器，因而不会因该次加载而产生 PTR 写入或构造器副作用。这是路径（A）的范围，不是对同进程中已经存在的其它原生代码（W5）、也不是对系统 TCB 构造器的普遍保证。
- 第十三轮 IMG-03 的“已加载对象与 pinned FD 不一致则禁止 PTR 写入”保持为加载后的附加核验（第 3 节），但不得再被单独写成写前安全门。
- P1-03 元数据检查不得被写成已经阻止恶意映像在认证前运行；阻止执行的是第 2.2 节的封印摘要比较。

---

## 3. P1-01 无特权已映射对象身份

### 3.1 第十三轮证明链为何不完整

第十三轮允许用打开 `/proc/self/map_files/<start>-<end>` 并 `fstat`，或用 `dl_iterate_phdr` 定位，来核对应已映射对象。这不是完整证明链。

Linux 6.12 的 `fs/proc/base.c` 中，`proc_map_files_get_link()` 在跟随该符号链接之前调用 `checkpoint_restore_ns_capable(&init_user_ns)`。`include/linux/capability.h` 将该辅助函数定义为：在给定用户命名空间中具备 `CAP_CHECKPOINT_RESTORE` 或 `CAP_SYS_ADMIN`。此处传入的是 `&init_user_ns`，因此要求的是**初始用户命名空间**中的上述能力。注释写明限制跟随的原因是担心这些符号链接被用来绕过到达目标文件的祖先目录权限。本轮在无有效 capabilities 的 Linux 6.12.113+ 上观察到：`readlink` 可以读到目标字符串（例如 `/memfd:name (deleted)`），但 `open` 与跟随 `stat` 返回 `EPERM`。列出 `map_files` 目录也不构成对该 inode 的无特权 `fstat`。

把 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE` 授予生产运行时，不是可接受的默认路径。官方生产启用不得依赖这条需要特权的 `map_files` 打开。

`dl_iterate_phdr` 可以给出加载基址与程序头，从而定位对象的地址范围；它不给出一个已经打开的、可对已映射备份对象做 `fstat` 的 FD。定位映像不等于证明已映射 inode。

不得退回路径再打开并声称 TOCTOU 已闭合。若 FD 5 的有限度 ABI 增补在审查中被拒绝，P1-01 回到未解决；本轮保持该增补（并按其封印快照内涵理解），见第 4 节。

### 3.2 选定的无特权证明链

在路径（A）的 `dlopen("/proc/self/fd/5")` 返回之后，且在任何 PTR 状态写入之前，Child 必须用下列无特权步骤证明：**当前已映射并正在执行的文件备份 VMA，与继承的封印 FD 5 是同一 inode。**

1. 对 FD 5 再做 `fstat`，得到 `st_dev` / `st_ino`（并与绑定头 192–207 一致，见第 2.2 节）。
2. 用 `dl_iterate_phdr` 定位本次官方加载对象的地址范围，依据加载基址与程序头，而不是把 `dlpi_name` 字符串单独当成认证。
3. 读取 `/proc/self/maps`（普通服务账户可读，不需要上述能力）。其典型格式为：`address perms offset dev inode pathname`，其中 `dev` 为 `major:minor`，`inode` 为十进制 inode 号。本轮在 Linux 6.12.113+ 上观察到文件备份的 memfd VMA 形如 `r-xs 00000000 00:01 <ino> /memfd:<name> (deleted)`。
4. 在 `maps` 中找出覆盖第 2 步地址范围的、文件备份的 VMA（不是匿名映射）。将这些 VMA 的 `dev` + `inode` 与 FD 5 的 `st_dev` / `st_ino` 按同一换算规则逐项比较。必须至少有覆盖该对象可执行段（或等价的主文件备份段）的 VMA 匹配。任一应匹配的文件备份 VMA 不匹配，或该对象的应有范围在 `maps` 中找不到文件备份 VMA：指定映像身份失败，禁止 PTR 写入。
5. `pathname` 字段只许作为辅助，不得作为决定性认证。不得把路径字符串、`/memfd:` 调试名或 cmdline 写成 inode 证明。
6. 解析 `maps` 时存在与并发 `mmap` / `munmap` 的竞态。本步骤必须在官方 `dlopen` 返回之后、在创建未授信 Worker 或其它未授信映射操作之前、在官方主线程上立即执行。若解析失败或结果不稳定，失败关闭，不得改走 `map_files` 特权路径作为默认回退。
7. 允许把已映射 `PT_NOTE` 中的 `NT_GNU_BUILD_ID` 作为附加的无特权检查，并与绑定头 `paired_build_id` 比较。Build ID 匹配仍不是形式化 ABI / 布局证明，也不是 inode 身份，更不是路径（A）的内容摘要。

这条链证明的是：**已映射对象的 inode 身份等于 FD 5（封印快照）的 inode 身份。** 它不是内容完整性——内容完整性由第 2 节在 `dlopen` 之前对封印字节的 SHA-256 比较提供。它也不是路径（A）的替代。若只做本节而不做第 2 节，构造器仍可能已经在错误内容上运行。

因为路径（A）执行的是封印 memfd 而不是源路径文件，已映射 inode 必须与 FD 5 比较，而不是与启动器第一次 `open` 路径时的源 inode 比较。第十三轮“已映射对象与 pinned 路径文件 inode 一致”的句子按此修订。认领区在 `PUB_IN_PROGRESS` 期间写入的 `module_st_dev` / `module_st_ino` 同样应记录这次已加载封印对象的 inode，而不是源路径 inode。

### 3.3 明确不采用的路径

- 默认打开 `/proc/self/map_files` 并 `fstat`：无特权下 `open` / 跟随 `stat` 为 `EPERM`。有相应能力的主体可以使用它作为附加核对，但生产启用检查不得要求这些能力，官方代码不得在无特权失败时“申请提权”或把提权写成默认配置。
- 只靠 `dl_iterate_phdr` 而不对照 `maps` 中的 device/inode 与 FD 5。
- 路径再打开 + inode 比较，并声称 TOCTOU 已闭合。
- 把本节写成已经关闭同 inode 原地改写或已经提供内容完整性。

若本节的无特权链在某一目标内核上被证明不可执行（例如 `maps` 不再提供 device/inode，或换算规则无法与 `stat` 对齐），P1-01 必须被重新标为未解决，生产不得改以 `map_files` 特权路径启用。本轮不把该链写成对未来一切内核的无条件保证；实现阶段必须在官方目标内核上用 IMG-10 复现。

本轮据此把 P1-01 标为：**设计上给出了无特权可执行链，待实现阶段在目标内核上证明；不是已经验收，也不是内容完整性。**

---

## 4. 保持的协议、有限度 ABI 说明（无静默替换）

本轮不重开第九轮第 3 节的协议状态定义、方案 B、封印方案 A、`AUTHORITY_INSTANCE_BOUND`、`COMMITTED_UNCONSUMED` 或规范私有快照。打包发布字、最终发布点、正常认领与失败投毒分离、非官方 addon 不得投毒、进程绑定先于任何协议 PTR 写入、permit 消费是唯一 `claim_word` 的成功 CAS，全部保持。不替换 FD 4，不改变 AUTHORITY 三个 `SCM_RIGHTS` FD（启动器 `pidfd`、互斥量 memfd、元数据 memfd），不把 pinned / 封印模块 FD 放入 `SCM_RIGHTS`。协议 FD 编号 3 保持原约定，不得由环境变量选择。

本轮在第十三轮已经单独标识、且审查要求保留的 ABI 增补之上，只增加一项有限度的、必须单独审查的布局修订，并把 FD 5 与 192–231 的内涵收紧为封印快照。232–255 仍为保留零：该区间只有 24 字节，不足以放下未截断的 SHA-256，本轮拒绝为此截断内容认证摘要。

### 4.1 保持：固定继承 FD 5，以及绑定头 192–231

- FD 5 仍是代码常量规定的固定继承编号，不得由 `process.env` 或 argv 选择，不得抢占 FD 4。若获批实现时发现编号 5 冲突，必须另提 ABI 修订。
- **有限度内涵修订：** FD 5 交付的是启动器已经施加 `F_SEAL_WRITE | F_SEAL_GROW | F_SEAL_SHRINK | F_SEAL_SEAL` 的官方映像快照 memfd，而不是对源路径保持打开、内容仍可被同 inode 改写的普通只读文件 FD。见第 2.2 节。
- 192–207（`expected_module_st_dev` / `expected_module_st_ino`）与 208–231（`st_size` / `st_mtim`）保持第十三轮的偏移与宽度，但比较对象改为该封印快照的 `fstat`，不再是源路径文件的 `fstat`。size / mtime 仍是辅助探测，不是内容完整性。
- 若第十三轮的 FD 5 增补在审查中被拒绝，指定映像身份与路径（A）不得改回“按路径再打开 + inode 比较”并声称 TOCTOU 或构造器隔离已闭合；P1-01 与 P0-02 均应退回未解决。不得在拒绝该增补的同时声称这两项已关闭。

### 4.2 本轮新增：`expected_module_content_sha256` 位于 384–415

第十一轮已把 384–511 定为必须保持全零的保留区（已撤回的独立 `lifecycle_word` 不再参与状态机），任何非零视为状态损坏。512–4095 同样必须全零。`claim_word` 仍在偏移 256，本轮不移动它。

本轮在尚未落地的 ABI version 1 中，把 384–415 分配如下（启动器在 `fork` 之后、允许 `exec` 之前写入；一旦允许 `exec`，启动器不得再改；Child 在 `exec` 之后只读；不得对该字段做 CAS，它不是第二发布对象或第二认领原语）：

| 字段 | 偏移 | 大小 | 写入者 | 说明 |
|---|---|---|---|---|
| `expected_module_st_dev` | 192 | 8 | 启动器 | 封印快照 FD 的 `st_dev`（偏移保持第十三轮，比较对象按第 4.1 节修订） |
| `expected_module_st_ino` | 200 | 8 | 启动器 | 同一份 `fstat` 的 `st_ino` |
| `expected_module_st_size` | 208 | 8 | 启动器 | 同一份 `fstat` 的 `st_size` |
| `expected_module_st_mtim_sec` | 216 | 8 | 启动器 | 同一份 `fstat` 的 `st_mtim.tv_sec` |
| `expected_module_st_mtim_nsec` | 224 | 8 | 启动器 | 同一份 `st_mtim.tv_nsec` |
| 头保留 | 232 | 24 | 启动器 | 必须为 0 |
| `claim_word` | 256 | 4 | 按既有规则 | 唯一发布对象，不移动 |
| `expected_module_content_sha256` | 384 | 32 | 启动器 | 封印快照字节的 SHA-256，必须等于官方构建嵌入的期望摘要；全零非法 |
| 保留 | 416 | 96 | 启动器 | 必须为 0（原 384–511 中未被本字段占用的部分） |
| 尾保留 | 512 | 3584 | 启动器 | 必须为 0，保持既有规则 |

**迁移影响：** 当前树尚无原生实现，这是落地前的 ABI 冻结增补。获批实现必须同时识别：FD 4（锁定前）/ 锁定后的只读观察映射、FD 5 封印快照、192–231 的快照 `fstat` 字段、以及 384–415 的摘要。定位字段完好的定义修订为：在第十三轮 / 第十二轮已列条件之外，384–415 必须为非零且为启动器写入的 SHA-256，416–511 与 512–4095 以及 232–255 必须为零。全零摘要视为头未完成或损坏，禁止 `dlopen`，禁止 PTR 写入。

**回滚边界：** 若本增补在独立审查中被拒绝，384–511 回到“必须全零，任何非零即损坏”，路径（A）不得在缺少经批准的等价摘要放置方式时被宣称关闭；P0-02 应退回未解决或改为审查明确接受的路径（B）。不得把摘要截断后塞进 232–255 并声称与本轮等效，除非另提 ADR 并获批准。不得在拒绝本增补的同时把加载后核验重新写成写前安全门。

### 4.3 锁定点与 Worker 策略对 ABI 的影响

- R14-LOCKDOWN 不引入新的共享发布字，不改变 `claim_word` 的合法转换表。
- 对 ADR-BA-26 的有限度修订仅限于：锁定成功后关闭该 PTR inode 的全部 FD，包括 FD 4；登记源对象仍是该未链接 PTR memfd，观察改走锁定时建立的 `O_RDONLY` 支持的只读映射。不改变 `exec` 之前把该 memfd 放到 FD 4 并清除 `FD_CLOEXEC` 的交付方式。
- 锁定之后本进程禁止进一步官方 PTR 写入。这是协议在本修订下的生命周期约束，不是新的线性化点。

互斥量 memfd 继续封印方案 A。本轮仍拒绝为了隔离而对 PTR 施加 `F_SEAL_WRITE` 或事后追加 `F_SEAL_FUTURE_WRITE`。三条 memfd 仍不得共享锁字、认领字或提交状态字。映像快照 memfd 的写封印不得被复制到 PTR memfd 上。

---

## 5. 更新后的源码变更矩阵（仍只是设计）

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。它以第十三轮 §5 为底本，只增加本轮订正所要求的差额。未列出的先前行仍然有效。行号均相对于运行时 tip `42a387a02b6be81c9ccee863ec3df60184805a9d`。

| 位置 | 第十三轮要求（保持，除非下文明示修订） | 本轮增补或修订 | 对应问题 |
|---|---|---|---|
| `native/cw-launcher`（新） | 持有 pinned FD；写入 208–231；把模块 FD 放到固定编号 5 并清除其 `FD_CLOEXEC`；允许 `exec` 后关闭自己的可写 PTR FD；对自身 `PR_SET_DUMPABLE(0)`；`fork` 前正式 `atomic_init` | 按第 2.2 节把官方映像拷贝进封印 memfd，比较构建期嵌入 SHA-256，写入 384–415，继承的 FD 5 必须是该封印快照；192–231 改为该快照的 `fstat`；嵌入摘要不匹配则拒绝 `exec` | P0-02，P1-01 |
| `native/cw-commit-authority`（新） | 尽早 `PR_SET_DUMPABLE(0)`；任何 CAS 前强制进程绑定；重映射失败则失败关闭 | **撤回“卫生点对 FD 4 设置 `FD_CLOEXEC` 即隔离 Worker”。** 在 `dlopen` 前按第 2.2 节再哈希与封印核对，解析 `DT_NEEDED`；`dlopen("/proc/self/fd/5")` 不得路径再打开；按第 3.2 节做无特权已映射身份核验；按第 1.4–1.5 节实施 R14-LOCKDOWN；锁定后拒绝一切官方 PTR 写入，并改用只读观察映射 | P0-01，P0-02，P1-01 |
| `src/official-start.ts`（新） | 官方加载经 pinned FD；在创建 Worker / 子进程之前确认原生卫生点已完成 | 在 R14-LOCKDOWN 成功之前禁止创建未授信 Worker 与未授信 `fork`；若将发生，失败关闭；锁定成功之前不得把控制交还应用，不得 `listen` | P0-01 |
| 并发读者路径 | 若存在观察 FD，优先使用 `O_RDONLY` 再打开的描述 | 锁定之后本进程读者只能使用保留的只读映射，不得假定 FD 4 仍打开 | P0-01 |
| `src/auth/process-trust.ts` 第 356 行；`src/auth/production-bootstrap.ts` 第 431–436 行 | 继续不得把冻结环境声明写成生产建立；该源码级 P0 必须在获批实现中单独拆除 | 无本轮额外豁免；第十四轮文档不能修复它 | 既有源码缺口 |
| 构建系统（获批后） | ISO-*、IMG-*；amd64 与 arm64 真实共享映射并发测试；TM-13 与残留夹具分开标注 | 官方构建必须嵌入官方 Child N-API 的 SHA-256；加入 ISO-13～17 与修订后的 ISO-08、IMG-07～10；Worker / `fork` / `exec` 分组不得混写期望 | P0-01，P0-02，P1-01，P1-02 |
| `src/errors.ts` | 第十三轮已列错误码 | 至少再增加：`ptr_worker_created_before_lockdown`、`ptr_raw_write_lockdown_failed`、`ptr_image_preauth_mismatch`、`ptr_image_dtneeded_not_allowlisted`、`ptr_mapped_inode_mismatch`。不得增加“因此允许原始写入”“绑定失败因而投毒”或“身份失败但允许加载”一类错误码 | 可审计失败 |
| 测试与构建门禁 | BIND / PERMIT / READER / SHATOM 以及既有套件；ISO-01～12；IMG-01～06；SHATOM-06～08 | 按第 6 节修订 ISO-08 与 IMG-*，新增 ISO-13～17、IMG-07～10。SHATOM-06～08 仍是实现阶段门禁 | 测试矩阵 |
| 部署控制面 | 落实 P0-01-TM-13 | 保持；不得把控制面前提写成已经解决 Worker 共享表问题 | P0-01 |

第七轮至第十三轮的禁止项全部保持。本轮不新增任何公开生产信任建立能力。`COMMITTED_UNCONSUMED` 以及任何“事实 A 已立但未 `PRODUCTION_ACTIVE`”的状态，对公开 `bootstrapProductionTrustedRuntime()` 必须是拒绝。本文件不授权生产切流。工作区相对 `21cea96` 只应增加本文件（以及既有未跟踪的第十三轮文档与 r1-r1 残留），并且本文件本轮不得被提交。

---

## 6. 修订后的确定性测试矩阵

测试在本轮只是设计，不得在本轮作为可执行代码落地。它们必须使用显式屏障与可控故障注入，不得依赖 sleep、随机调度，也不得只检查返回错误而不检查副作用。每一条拒绝路径都必须断言：没有 HELLO 成功，没有 Production Identity，没有 SQL 连接，没有持久 Store，没有 migration，没有 journal recovery，没有 listen。

第十二轮 §7 的既有套件、CLAIM-*、BID-*、TOCTOU-*、PTRF-*、PUB-*、POISON-*、ATOM-*、SNAP-*、BIND-*、PERMIT-*、READER-*、SHATOM-01～05，第十三轮 ISO-01～07、ISO-09～12，以及既有 MM / REG / CONS / SC-R8 编号全部保留，并按本轮语义理解。SHATOM-06～08 保持为实现对跨 exec 原子 ABI 的实现阶段门禁，必须在真实原生实现上于 amd64 与 arm64 运行，不得用单进程线程测试代替，也不得把 ISO C11 写成无条件跨进程保证。BIND-05 的配置标注保持第十三轮。

### 6.1 修订 ISO-08，并新增 Worker / 锁定用例（ISO-13～17）

ISO-08 原期望中“卫生点后 Worker 不得继承可写 FD 4（因 `CLOEXEC`）”撤回。ISO-08 必须分成三组，期望不得混写。

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| ISO-08 | 区分 Node Worker Thread、无 `exec` 的 `fork` 子进程、以及 `exec` 子进程的 FD / 映射权限 | 三组都必须在锁定前负向夹具与锁定后正向夹具上运行，用显式屏障，不用 sleep。（A）Node Worker Thread：从 Worker 内尝试 `fstat(4)`、对 FD 4 直接写入、`open("/proc/self/fd/4")`，并在有可写映射时尝试直接写映射。（B）无 `exec` 的 `fork` 子进程：检查 FD 表与可写 `mmap`。（C）`exec` 其它二进制：检查 FD 4 / FD 5 是否仍出现在子 FD 表中 | **锁定前（A）：** Worker 与主线程共享 FD 表，`fstat` / 写入 / 再打开在内核 / Node 上可以成功；本分组的通过条件是“观察到共享表行为被正确标注，且生产路径因锁定前门禁失败关闭”，**不是**“Worker 得不到 FD 4”。`FD_CLOEXEC` 不得作为（A）的通过条件。**锁定前（B）：** 可以继承可写 FD；`FD_CLOEXEC` 不适用；生产路径必须因禁止锁定前 `fork` 而失败关闭。**锁定前或卫生点后（C）：** `CLOEXEC` 可以阻止跨 `exec` 继承；本分组不得被用来证明 Worker 隔离。**锁定后（A）（B）（C）：** 按 ISO-13～14，不得再取得可写 FD 或可写映射。三组的协议路径均须因启动路径身份或进程绑定失败而拒绝 W1 写入 | 任何一组都不得出现被接受的 Production Identity 或所列副作用。锁定前负向夹具若观察到原始写入，必须记录为门禁失败场景，不得当成生产通过 |
| ISO-13 | 从 Node Worker Thread 探测 FD 4 与再打开，分组锁定前 / 锁定后 | 显式屏障分别停在 R14-LOCKDOWN 之前（夹具故意创建 Worker，本应失败关闭）与成功锁定并允许创建 Worker 之后。Worker 内执行：`fstat(4)`、直接写 FD 4、`open("/proc/self/fd/4", O_RDWR)`。检查实际内核 / Node 行为，而不是只检查启动路径身份失败 | 锁定前：这些操作可以成功；测试必须观察到成功，并断言官方启动路径失败关闭。锁定后：`fstat(4)` / `write(4)` / 再打开不得再针对 PTR inode 成功；若编号 4 被无关 FD 占用，写入不得改写 `claim_word` | 无被接受的 HELLO / 生产身份 / SQL / Store / listen。不得只断言返回错误 |
| ISO-14 | 锁定后的可写映射与再获取 | 锁定成功后，从主线程与 Worker 分别尝试：对残留映射 `mprotect(PROT_WRITE)` 与 `mmap(PROT_WRITE)`；遍历 `/proc/self/fd` 找 PTR inode 并以 `O_RDWR` 打开；对残留 FD（若错误地留下）做 `fchmod` 再打开；打开 `/proc/self/map_files`；向残留 VMA 做 `/proc/self/mem` 写入；按 memfd 调试名再打开；从 Worker `dup` / `fork` | 无特权路径必须失败，且 `claim_word` 不得被这些尝试改写。`map_files` 的 `EPERM` 必须被记录为无特权预期，不得为此提权。若任一无特权路径成功改写了发布字，锁定实现失败 | 无生产副作用 |
| ISO-15 | 锁定前创建未授信 Worker | 在认领 CAS 之前、认领过程中、以及认领成功但锁定完成之前，用屏障分别尝试创建 Node Worker Thread | 官方启动路径必须失败关闭，不得进入生产。不得靠“Worker 的协议 CAS 失败”来宣称本用例通过 | 无 HELLO 成功，无生产身份，无 SQL / Store / migration / journal recovery / listen |
| ISO-16 | 锁定之后的官方 PTR 写入被拒绝 | 在 R14-LOCKDOWN 成功之后，官方 C API 尝试再做认领、投毒或任何其它 PTR 状态写入 | 必须拒绝。残留映射只读或无 RDWR FD，内核亦应拒绝可写 `mmap`。不得为了完成这次写入而重新建立可写映射或可写 FD | 发布字保持锁定前的终态；无新的生产副作用 |
| ISO-17 | 锁定完整性扫描 | 锁定步骤完成后，扫描 `/proc/self/fd` 与 `/proc/self/maps`：不得留下 PTR inode 的打开 FD，不得留下含 `w` 的该 inode VMA。负向夹具故意留下一份 `dup` 的 `O_RDWR` FD 或一份 RDWR 支持的 VMA | 正向：扫描通过才允许继续。负向：锁定必须判定失败并失败关闭，即使协议发布字看起来已经合法 | 负向夹具无被接受的生产身份 |

ISO-01～07、ISO-09～12 保持第十三轮，语义不因 Worker 订正而放宽。ISO-11 / ISO-12 仍指向 SHATOM-06 / 07。

### 6.2 修订 IMG-*，并新增预加载认证与无特权映射身份用例

| ID | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|
| IMG-01 | 源路径被替换为不同 inode 的文件 | 启动器已封印快照、写入摘要并放置 FD 5 之后，在原路径上换入另一 inode 的文件；Child 按第 2.2 节再哈希并 `dlopen("/proc/self/fd/5")` | 执行对象必须仍是封印快照且摘要匹配。不得因路径上出现新文件而加载新 inode。若实现路径再打开并加载了新 inode，测试必须失败 | 无错误映像的认领 / 投毒 / HELLO；该错误映像的构造器不得运行 |
| IMG-02 | 同一源 inode 原地改写 | 分三档：（A）改写后 size 或 mtime 变化，但发生在启动器封印之后；（B）保持 size 与 mtime（或还原时间戳）的原地改写，发生在封印之后；（C）在启动器拷贝窗口内改写，使拷贝字节与构建期嵌入摘要不一致 | （A）（B）：Child 仍执行封印快照，摘要必须匹配构建期嵌入值；被改写的新字节不得被官方路径 `dlopen` 或运行构造器。不得把（A）（B）的通过写成 size / mtime 已经提供内容完整性。（C）：启动器必须拒绝 `exec`，不得写入与嵌入值不符的 384–415。不得把（B）再写成“无法发现因而可能执行恶意新字节” | 均无错误内容的 Production Authority；不得把元数据沉默当成内容认证通过 |
| IMG-03 | 已映射对象与 FD 5 不一致 | 夹具让动态链接器映射另一份对象，或让 `dlopen` 实际打开的不是 FD 5 对应 inode | 指定映像身份失败，禁止 PTR 写入。本用例是加载后附加核验，不得单独当作“构造器尚未运行”的证明；若夹具在官方预认证之前就加载了错误对象，还应被 IMG-07 捕获 | 无写端，无被接受的副作用 |
| IMG-04 | 经 `readlink` 再按路径 `dlopen` 的违规实现 | 负向夹具故意走路径再打开，并在中间替换路径上的文件 | 该实现必须在审查中被判定为协议违规。官方实现不得使用这条路径 | 不得作为官方通过用例 |
| IMG-05 | Build ID 从已映射映像读取，且与绑定头不匹配 | 预加载摘要与封印核验已通过，但映射中的 Build ID 不匹配 | 官方模块身份不成立；仅当既有投毒授权条件全部成立时才允许一次失败投毒；否则禁止写入 | 按 BIND-01 / BID-01；无 Production Identity |
| IMG-06 | 第二份 `.node`、不同 inode 副本、重入、Worker、子进程 | 与 PERMIT-02～05 交叉；核对必须包含封印 FD 5 / 摘要 / 无特权 `maps` 路径，而不是默认 `map_files` | 保持第十二轮拒绝表 | 无第二写端，无副作用 |
| IMG-07 | 未认证映像的构造器不得运行 | 准备一份摘要不匹配或封印核验失败的 `.node` / 夹具共享对象，使其构造器会写入标志文件、尝试写 FD 4、`dup` 可写句柄或 `fork`。官方路径必须按第 2.2 节在 `dlopen` 前拒绝 | 不得调用 `dlopen` / `process.dlopen`。标志文件不得出现，FD 4 与发布字不得被该构造器改写，不得出现新的子进程。若构造器已经运行，本用例失败，即使随后身份核验“正确地”拒绝了认领 | 无 HELLO，无生产身份，无所列副作用。明确撤回“加载后失败即无副作用”作为本用例的替代通过条件 |
| IMG-08 | “先哈希再 `dlopen` 同一未封印 FD、返回后再比较”的违规实现 | 负向夹具对未封印或仍可改写的 FD 先哈希后 `dlopen`，并在二者之间改写内容，或展示构造器在比较前已运行 | 该实现必须被判定为不是路径（A），属于协议违规 | 不得作为官方通过用例 |
| IMG-09 | `DT_NEEDED` 超出系统 TCB 允许清单 | 夹具构造一份摘要否则匹配、但 `DT_NEEDED` 含允许清单以外 SONAME 的映像 | 必须在 `dlopen` 前失败关闭，该映像构造器不得运行 | 无 PTR 写入，无生产副作用 |
| IMG-10 | 无特权已映射身份，以及 `map_files` 不得成为默认路径 | 在无 `CAP_SYS_ADMIN` / `CAP_CHECKPOINT_RESTORE` 的服务账户下：用 `dl_iterate_phdr` + `/proc/self/maps` 的 device/inode + `fstat(FD 5)` 做正向匹配；故意映射不同 inode 的负向夹具必须失败。另测 `open("/proc/self/map_files/...")` 应为 `EPERM`，且官方路径不得为此提权或把该失败当成身份通过 | 正向匹配通过才允许继续官方写入（仍须其它合取条件）。负向失败关闭。生产启用夹具在无这些能力时必须能走通官方路径 | 无特权不足导致的“改走提权”旁路 |

IMG-01～06 的第十三轮期望中，凡把“身份失败、无 PTR 写入或副作用”建立在加载后核验之上的表述，一律改按上表与第 2.5 节理解。

### 6.3 跨 exec 原子 ABI（SHATOM-06～08）保持为实现阶段门禁

SHATOM-06～08 的场景、步骤与期望保持第十三轮 §6.3。它们仍不是本轮已经证明的性质。ATOM-* 与 SHATOM-01～05 保持。

---

## 7. 仍未解决的风险、部署前提与不支持的平台

下列限制必须保持诚实。不得把它们写成已经由本文件或先前轮次或当前 HEAD 闭合。第十三轮 §7 第 1–37 项全部保持，并作如下增补、撤回与精确化。此处重编号是为了本文件独立可读；并不废止第十三轮清单。对第十三轮第 35 项（`fork` 而无 `exec` 不受 `FD_CLOEXEC` 保护）保持，并明确它不是 Worker 问题的描述。第十三轮任何把 Worker 与 `FD_CLOEXEC` 写在一起的句子，以本文件第 1 节为准。

1. **作为被 import 的库，Node SDK 不能鉴定公开函数的调用者，也不能保证自己在普通应用代码之前运行。**
2. **SDK 不能完整防御信任根失陷**（启动器被替换、验证公钥或签名私钥被可写替换、官方构建嵌入的映像摘要被可写替换、Deployment Credential 泄漏、同一 UID 把机密交给应用、管理平面 `CAP_SYS_PTRACE` / `CAP_SYS_ADMIN` / `CAP_CHECKPOINT_RESTORE` / root 失陷）。
3. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。**
4. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有足以使自己成为启动器 UID 的能力的攻击者，超出普通应用模型。**
5. **真实 OpenBot Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**，并且在当前源码中是硬编码 `required_service_missing`。本轮不把它们换成可运行默认值。
6. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。
7. **本协议绑定 Linux 同一 PID 命名空间与所列原语、指定 glibc 2.30+ 与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。不支持的平台明确包括：非 Linux；非 amd64 / 非 arm64；musl 及其它非 glibc；不同 PID 命名空间之间的 PTR 共享；Linux 5.3 以下；未经门禁的编译器 / 构建配置。`pidfd_getfd(2)` 在 5.3–5.5 上不存在，这些内核必须改测 `/proc/<pid>/fd` 同类通道，不得把“系统调用不存在”写成隔离已成立。
8. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。** 在 TM-13 下，该 UID 本就不得被未授信应用使用。
9. **事实 B 不可证明。**
10. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。** `COMMITTED_UNCONSUMED` 分类消化该窗口，并不声称该窗口已消失。
11. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在“先连接 Postgres 再因 Provider 缺失失败”的缺口，获批实现必须先关掉它。
12. **官方启动器与健壮互斥量的用户态发出方式是获批后的实现任务。**
13. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭。
14. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。**
15. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖 PTR memfd 与原子发布字真正落地。** 锁定之后本进程观察改走只读映射，跨进程交付规则不因此放宽。
16. **封印方案 A 之下，互斥量 memfd 与 PTR memfd 都没有内容完整性封印。** 可变 PTR 内容完整性在官方 CAS 仍需要可写的前提下无法用 `F_SEAL_WRITE` 闭合。映像快照 memfd 的写封印不得被说成 PTR 也已被写封印。
17. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。**
18. **本文件与第十三轮至第七轮文件均未经独立审查批准，也未获得实现授权。** 当前 HEAD 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。
19. **同 UID `pidfd_getfd(2)`（或 `/proc/<pid>/fd` 同类通道）在未缩小威胁模型下仍未整体闭合。** 本轮只在 P0-01-TM-13 被控制面强制时，对未授信外部门给出内核强制拒绝。Worker 共享表问题由 R14-LOCKDOWN 与锁定前门禁处理，不得被写成未缩小模型已经闭合。
20. **精确匹配的配套 Build ID、glibc 版本字符串与 `sizeof` 仍不是内部 mutex 布局的形式化证明。**
21. **固定 FD 4 与固定 FD 5 都是与已锁定 FD 3 同类的实现约定。** 若 Node / libuv 或部署环境在官方 `exec` 之后、官方入口运行之前关闭或占用这些继承 FD，属于相容性失败，必须被立即发现并失败关闭。锁定之后 FD 4 被官方故意关闭，不属于这类相容性失败，但此后不得把占用编号 4 的其它 FD 重新解释为登记 FD。
22. **Worker 与主 isolate 的识别依赖 N-API 实例数据 / isolate cookie 在获批实现中被正确保存。** JS `isMainThread` 可被桩掉，不得作为唯一检查。识别失败不得被写成已经取消第 1 节的共享表事实。
23. **`gettid() == getpid()` 只排除 Worker 线程，不能认证官方 addon。**
24. **P1-03：`st_size` / `st_mtim` 仍只是辅助探测，不是内容完整性。** 阻止官方路径执行被改写字节的是路径（A）的封印摘要比较，不是元数据。启动器拷贝窗口若绕过构建期嵌入摘要比较，仍可能认证撕裂快照；本设计禁止这种实现。官方构建嵌入摘要被替换属于信任根失陷。
25. **原子认领字不提供 owner-death 后的锁恢复。**
26. **构建清单的完整性，以及本轮要求的官方映像 SHA-256 嵌入，取决于获批后的构建系统实现。**
27. **start-path permit 不能阻止一份已经获得可写映射的恶意原生模块改写发布字。** cmdline 也可被非官方父进程模仿。
28. **规范私有快照不能防御同进程恶意原生代码扫描堆并改写闭包中的字节与摘要。**
29. **lock-free 门禁证明的是一次官方构建，不是对未来每一种编译器、libc 或构建配置的无条件保证。** 跨进程可见性依赖实现契约，不是 ISO C11 的无条件保证。P1-02 仍待 SHATOM-06～08 在真实原生实现与两种架构上证明。
30. **Build ID 不匹配时，官方模块身份无法成立。**
31. **预加载认证失败或指定映像身份失败时，`claim_word` 可能仍为 `PUB_UNCLAIMED`。** 防止随后另一次加载消费 permit，仍依赖已锁定的加载顺序与 preload 剥离。
32. **并发读者不能观察“官方初始化是否已经返回”。**
33. **同进程恶意原生代码在锁定前改写发布字或外泄可写句柄（W5）仍未闭合。** 方案 L 与 R14-LOCKDOWN 不声称关闭已经在锁定前运行的恶意模块。路径（A）只阻止官方加载路径去运行未认证映像的构造器。
34. **post-exec dumpable 重置窗口。** 在卫生点之前，dumpable 通常为 1。若此时 TM-13 的共驻 / Yama 前提也被违反，同 UID 对等进程可以复制 FD 并且一直持有。方案 L 把该窗口的生产不可达性放在控制面前提上，而不是声称窗口不存在。锁定不能收回已经复制到进程外的 FD。
35. **无 `exec` 的 `fork` 不受 `FD_CLOEXEC` 保护。** 锁定前必须禁止未授信 `fork`；官方实现顺序不是对任意后续原生 `fork` 的内核禁止。
36. **目标 Node 对 `/proc/self/fd/N` 执行 `process.dlopen` 的能力，以及内核 / glibc 对该路径的打开是否可能退化为路径查找，需在实现阶段于官方支持范围确认。** 本轮在 Node v24.22.1 上的探测不得写成全部支持范围已经具备该能力。若不能，不得悄悄改回路径加载。
37. **P0-01-TM-13 的部署前提（必须由控制面强制，否则不得启用生产）保持第十三轮第 37 项。** 缺少任一项，不得声称跨进程原始写隔离已按方案 L 落地。这些前提不解决 Worker 共享表问题。
38. **R14-LOCKDOWN 之后本进程不得再做官方 PTR 写入。** 若未来协议需要此类写入，必须另提 ADR，不得在存在未授信 Worker 的情况下重建可写映射。
39. **路径（A）不认证系统 TCB 允许清单内的发行版库，也不认证 libc 运行时插件（NSS 等），也不认证 Node / 动态链接器 / 内核。** 独特非 TCB `DT_NEEDED` 在本轮被直接拒绝，而不是被假装已经封印加载。
40. **无特权 `maps` + `dl_iterate_phdr` + `fstat(FD 5)` 链必须在官方目标内核上由 IMG-10 复现。** 本轮探测不能代替该复现。若目标内核使该链不可执行，P1-01 必须改标为未解决，不得改以 `map_files` 特权路径作为默认生产路径。
41. **本轮工作区内核与 Node 探测不是验收。** 它们只用于排除与观察相反的设计假设。

任何把上述限制写成“生产信任已经完全闭合于库内部”“原始写权限已经闭合”“Worker 已由 `FD_CLOEXEC` 隔离”“构造器不可能在认证前运行于未认证内容之外的任何代码路径”“映像认证已经无残留”或“Bootstrap Authority 已在 `21cea96`、`dee70aa`、`2c97f17`、`4824fc0`、`96f568b` 或 `42a387a` 安全实现”的说明，都应在审查中被拒绝。

---

## 8. 独立验收标准

下列标准只在独立审查批准本文件、并且另行给予实现授权之后，才用于判定一次实现是否与本订正一致。它们不是本轮已经满足的条件，也不是 CI 绿即验收。

第十二轮 I-01～I-17 以及第十三轮 I-18～I-22 全部保持，其中 I-18 与 I-20 按下列精确化理解；本轮增加 I-23～I-25。

I-18. 六类写权限在实现注释、审计事件与测试中可区分。PID / starttime / `boot_id` 检查不被编码成内核写权限控制。`FD_CLOEXEC` 不被编码成 Worker 隔离。ISO-01～09、ISO-11～17 必须按第 6.1 节的配置与 Worker / `fork` / `exec` 分组通过或按残留夹具被正确标注。BIND-05 不得被改写成未缩小模型下的原始写入闭合证明。

I-19. 生产启用路径实现了 P0-01-TM-13 的控制面检查：专用 UID、共驻 / Yama 或等价约束、未特权 userns 前提。检查失败则不得启用生产。不得把这些检查写成可选的“运维建议”，也不得把它们写成已经解决 Worker 共享表问题。

I-20. 指定映像身份按第 2 节路径（A）与第 3 节无特权已映射核验执行：启动器封印快照并比较构建期嵌入 SHA-256；Child 在 `dlopen` 前再哈希并核对封印；官方加载经 `/proc/self/fd/5`；用 `/proc/self/maps` + `dl_iterate_phdr` + `fstat(FD 5)` 核对应已映射 inode；禁止路径再打开作为身份绑定；禁止把 `map_files` 特权打开当作默认路径。IMG-01～10 必须按第 6.2 节通过。FD 5 不得替换 FD 4。Build ID 不匹配时官方模块身份不成立；预加载认证失败时不得 `dlopen`，禁止一切 PTR 写入，也不得投毒。

I-21. 跨 `exec` 原子 ABI 按第十三轮第 3 节执行。SHATOM-01～08 必须通过，且 amd64 与 arm64 都有真实 `MAP_SHARED` 并发测试。不得把 ISO C11 写成无条件跨进程保证。本轮不把该项标为已在当前树中证明。

I-22. 当前源码中基于冻结环境声明的公开建立路径必须已在获批实现阶段被拆除并经过单独审查。第十四轮文档本身不构成对该 P0 的修复。

I-23. R14-LOCKDOWN 按第 1.4–1.5 节实现。锁定前创建未授信 Worker 必须失败关闭（ISO-15）。锁定后无特权再获取不得改写发布字（ISO-13、ISO-14、ISO-17）。锁定后官方 PTR 写入必须被拒绝（ISO-16）。不得留下 PTR inode 的打开 FD 或可写 VMA。不得把选项（3）写成已选边界。

I-24. 未通过预加载认证的映像，其构造器不得被官方加载路径触发（IMG-07）。“先哈希再 `dlopen` 未封印 FD”不得作为官方实现（IMG-08）。超出允许清单的 `DT_NEEDED` 不得加载（IMG-09）。

I-25. 生产启用路径在普通服务账户、无 `CAP_SYS_ADMIN` / `CAP_CHECKPOINT_RESTORE` 的情况下必须能完成第 3.2 节的已映射身份核验。不得把授予这些能力写成默认配置。

---

## 9. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01～47 的编号保持。本轮新增自 ADR-BA-48 起。对旧 ADR 的有限度修订不改编号。审查要求保留的 ADR-BA-01～42 锁定协议决定，以及第十三轮中被保留的 ADR-BA-43～47 的主体，除下列有限度修订外不重开。

### ADR-BA-26 有限度修订：锁定后关闭 FD 4 不改变登记源对象

- 状态：第十四轮有限度修订，待独立审查确认。不是实现授权。第十三轮对该 ADR 的“额外 pinned 模块 FD 不改变登记源”修订保持。
- 被修订的旧条款：第十三轮修订仍把 Child 在整个生产生命周期内持有继承 FD 4 视为给定。本修订不改变“登记源是启动器创建的未链接 PTR memfd、经固定继承 FD 4 交付”这一决定。
- 决策：R14-LOCKDOWN 成功后，必须关闭该 inode 的全部 FD，包括 FD 4。此后官方观察使用锁定时建立的、由 `O_RDONLY` 文件描述支持的只读 `MAP_SHARED` 映射。不得改用环境变量或 `/dev/shm` 名。不得把锁定后占用编号 4 的其它 FD 重新解释为登记 FD。

### ADR-BA-43 有限度修订：`FD_CLOEXEC` 不是 Worker 隔离

- 状态：第十四轮有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十三轮已经禁止把 `FD_CLOEXEC` 单独或合取地写成对对等进程的隔离依据，但未把同一禁令明确用于 Worker Thread。
- 决策：第 1 节是强制的。W1–W6 保持。Node Worker Thread 在锁定前的原始写能力来自 `CLONE_FILES` 与 `CLONE_VM`，不是来自 W4。`FD_CLOEXEC` 不得被写成 Worker 隔离。

### ADR-BA-44 有限度修订：方案 L / TM-13 对进程树内部后裔的补强改为锁定合取

- 状态：第十四轮有限度修订，待独立审查确认。不是实现授权。不是“原始写权限已经闭合”。
- 被修订的旧条款：第十三轮 §1.5 第 3 项与 ADR-BA-44 中，把卫生点对 FD 4 设置 `FD_CLOEXEC` 当作官方 Worker / 子进程的防御之一。
- 决策：方案 L 与 P0-01-TM-13 的缩小方式、控制面门禁与 R13-ISO-1 保持。对官方进程树内部的 Worker，改按 ADR-BA-48。不改方案 B，不改封印方案 A，不改唯一 `claim_word`，不静默替换三 memfd ABI。

### ADR-BA-45 有限度修订：指定映像身份以预加载封印摘要为准，已映射核验必须无特权

- 状态：第十四轮有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十三轮把加载后 `fstat` / `map_files` 或 `dl_iterate_phdr` 写成可执行证明步骤，并容易被读成写前安全门。
- 决策：第 2 节路径（A）与第 3 节无特权链是强制的。构造器不得在未认证内容上由官方加载路径触发。`map_files` 不是默认路径。size / mtime 不是内容完整性。Build ID 不匹配时官方模块身份不成立。预加载认证失败时禁止 `dlopen` 与一切 PTR 写入，不得投毒。

### ADR-BA-46 有限度修订：FD 5 是封印快照

- 状态：第十四轮有限度修订，待独立审查确认。不是实现授权。尚未落地。
- 被修订的旧条款：第十三轮把 FD 5 定义为对官方路径文件的 pinned 只读打开。
- 决策：FD 5 交付启动器已经写封印并比较构建期嵌入摘要的快照 memfd。编号、不得由环境变量选择、不得抢占 FD 4、不进入 `SCM_RIGHTS` 的决定保持。若本 ADR 被拒绝，P0-02 与 P1-01 不得在缺少等价机制时被宣称关闭。192–231 比较对象改为该快照的 `fstat`。

### ADR-BA-39、ADR-BA-42、ADR-BA-47

- 无本轮行为撤回。进程绑定仍是 W1 前提而不是内核原始写控制。跨 exec 原子生命周期与失败语义保持第十三轮；SHATOM-06～08 仍为实现阶段门禁。

### ADR-BA-48 选定 Worker / 原始写边界为选项（1）与选项（2）的合取；R14-LOCKDOWN；撤回 `FD_CLOEXEC` Worker 隔离

- 状态：第十四轮新增，待独立审查确认。不是实现授权。不是“Worker 原始写权限已经无残留地闭合”。
- 被修订的旧条款：第十三轮 §1.5 第 3 项、§1.6 Worker 行、§1.7 第 1.3 项、ISO-08 中把 Worker 当作类似子进程并以 `FD_CLOEXEC` 为隔离手段的主张。
- 冲突：审查（t46u）P0-01。Worker Thread 共享 FD 表与地址空间；`FD_CLOEXEC` 只作用于 `execve`；仅关 FD 不足以对付可写 `MAP_SHARED` 映射。
- 决策：第 1 节是强制的。选定（1）+（2），不选定（3）。锁定前禁止未授信 Worker 与未授信 `fork`；锁定程序按第 1.5 节；锁定后禁止官方 PTR 写入，允许在锁定成功后创建未授信 Worker，但其再获取路径必须失败。不把应用或第三方 Worker 代码纳入 TCB。
- 影响：ISO-08 修订，ISO-13～17，I-23；对 ADR-BA-26 / 43 / 44 的有限度修订。

### ADR-BA-49 官方映像必须在 `dlopen` 前做封印快照内容认证；构造器不得在未认证内容上由官方路径触发

- 状态：第十四轮新增，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十三轮加载后身份核验被写成写前安全门；IMG-03 / IMG-04 风格的无副作用保证。
- 冲突：审查（t46u）P0-02。`dlopen` / `process.dlopen` 在返回前执行构造器。
- 决策：第 2 节路径（A）是强制的。不选择路径（B）。认证闭包按第 2.3 节诚实缩小。哈希后对同一未封印 FD 做 `dlopen` 不是本 ADR 的实现。失败语义按第 2.4 节：认证失败不得 `dlopen`，不得认领，不得投毒。
- 影响：IMG-01～10，I-20、I-24；对 ADR-BA-45 / 46 的有限度修订；布局 384–415 见 ADR-BA-51。

### ADR-BA-50 已映射对象身份的默认路径必须是无特权的 `maps` + `dl_iterate_phdr` + `fstat(FD 5)`

- 状态：第十四轮新增，待独立审查确认。不是实现授权。不是内容完整性，也不是对未来一切内核的无条件保证。
- 被修订的旧条款：第十三轮把 `map_files` 或 `dl_iterate_phdr` 当作完整证明链。
- 冲突：审查（t46u）P1-01。`proc_map_files_get_link()` 要求初始用户命名空间中的 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE`。
- 决策：第 3 节是强制的。生产不得以授予这些能力为默认路径。该链证明的是已映射对象与 FD 5 的 inode 身份，不能代替 ADR-BA-49。若目标内核上该链不可执行，必须改标未解决，而不是改走特权路径。
- 影响：IMG-10，I-25。

### ADR-BA-51 有限度 ABI 增补：`expected_module_content_sha256` 位于偏移 384–415

- 状态：第十四轮新增，待独立审查确认。不是实现授权。尚未落地。
- 被修订的旧条款：第十一轮起 384–511 必须全零；第十三轮 232–255 必须全零。
- 决策：第 4.2 节是强制的。分配 32 字节未截断 SHA-256 到 384–415；416–511 与 232–255 仍为零。不移动 `claim_word`，不替换 FD 4，不改变三个 `SCM_RIGHTS` FD。全零摘要非法。迁移与回滚边界写在第 4.2 节。若本 ADR 被拒绝，不得截断后改放 232–255 并声称等效，除非另提 ADR 并获批准；路径（A）亦不得在缺少等价字段时被宣称关闭。
- 影响：启动器、official-start、定位字段完好定义、IMG-07 / IMG-08。

---

## 10. 本轮已解决问题、未解决问题与设计结论

### 10.1 本轮已关闭的设计问题

1. **审查 P0-01（Worker / 共享 FD 表 / 共享地址空间）。** 已撤回第十三轮把 Worker 当作子进程、并以 `FD_CLOEXEC` 为隔离手段的主张。已评估三个候选边界，选定（1）+（2），拒绝（3）。已给出 R14-LOCKDOWN 的精确顺序、再获取路径、权限矩阵与攻击树修订，以及锁定前失败关闭门禁。已说明该边界在锁定前 W5 外泄、特权主体、未缩小模型 `pidfd_getfd` 上的残留。
2. **审查 P0-02（构造器在加载后核验之前运行）。** 已选择路径（A）而不是（B）。已给出启动器封印快照、构建期嵌入 SHA-256、Child 预加载再哈希、然后才 `dlopen("/proc/self/fd/5")` 的机制，并诚实缩小认证闭包。已撤回把加载后身份核验写成写前安全门的保证，并改写 IMG-*。
3. **审查 P1-01（无特权已映射对象身份）。** 已给出 `/proc/self/maps` + `dl_iterate_phdr` + `fstat(FD 5)` 的默认链，并写明它只证明 inode 身份。已拒绝把 `map_files` 特权打开或“申请提权”作为默认生产路径。该项仍待实现阶段在目标内核上用 IMG-10 证明，不是已经验收。

### 10.2 本轮仍未关闭、必须保持诚实的问题

锁定前 W5 外泄与句柄送出；可变 PTR / 互斥量 memfd 无内容完整性封印；事实 B；特权跟踪器 / 信任根失陷（含嵌入摘要被替换）；未缩小模型下的同 UID `pidfd_getfd`；post-exec dumpable 窗口在控制面前提被违反时仍可被利用；锁定前无 `exec` 的 `fork` 若已发生则不能收回；系统 TCB 与 libc 插件不在路径（A）认证闭包内；独特非 TCB 依赖被拒绝而不是被证明可封印加载；无特权映射链待目标内核复现；指定映像 / 预加载认证失败时可能留下 `PUB_UNCLAIMED`；Build ID 不匹配时官方模块身份不成立；cmdline / JS `isMainThread` 可被伪造；继承 FD 在官方入口前被关闭或占用；Node 对 `/proc/self/fd/N` 加载能力待官方支持范围确认；C11 不得外推；lock-free 门禁只证明一次官方构建；P1-02 仍为实现阶段门禁；源码级环境驱动公开建立路径仍在 `42a387a`；真实 OpenBot Principal Provider 与 Durable Delegation Store 仍缺失；R14-LOCKDOWN 之后若需要新的官方 PTR 写入必须另案。

### 10.3 协议状态机变化

协议状态机本身不重开。没有新的发布字、没有新的认领互斥量、没有新的线性化点。变化仅限于：（1）官方 Child 在认领或授权投毒完成之后必须经过 R14-LOCKDOWN，之后本进程禁止进一步官方 PTR 写入；（2）威胁模型对进程内部 Worker 的补强改为（1）+（2），撤回 `FD_CLOEXEC` Worker 隔离；（3）尚未落地的 ABI version 1 增加 384–415 的 `expected_module_content_sha256`，并收紧 FD 5 / 192–231 的比较对象；（4）官方加载被移到预加载认证成功之后。若审查拒绝第 3 项 ABI 增补，必须按第 4.2 节回滚，不得拆东补西。

### 10.4 设计结论

第十三轮在跨进程原始写隔离、方案 L 与 FD 5 方向上的进展被本轮保留；它在 Worker / `FD_CLOEXEC`、构造器时序、以及 `map_files` 特权上的错误被撤回并改写为可执行、且残留被诚实标注的设计。本文件待独立审查。完成本文档不是设计批准，不是实现授权，不是验收，也不是原始写权限、Worker 隔离、构造器隔离或映像认证已经完全闭合。

---

## 11. 一致性审查摘记

本文件已对照第十三轮 §0–§13 通读并按下表对齐。若实现或后续修订只改其中一处而不改对应测试或状态机，应在审查中被拒绝。

| 第十三轮位置 | 本轮对应 |
|---|---|
| §1.5 第 3 项，§1.6 Worker 行，§1.7 第 1.3 项，ISO-08 | §1，ADR-BA-48，对 ADR-BA-43 / 44 / 26 的有限度修订，ISO-08 修订与 ISO-13～17 |
| §2.4、IMG-03 / IMG-04 风格的无副作用保证 | §2，ADR-BA-49，对 ADR-BA-45 / 46 的有限度修订，IMG-01～10 |
| §2.4 的 `map_files` 或 `dl_iterate_phdr` 证明链 | §3，ADR-BA-50，IMG-10 |
| 布局 208–231、232–255、FD 5、384–511 | §4，ADR-BA-51；232–255 仍为零；384–415 分配给摘要 |
| 方案 L，P0-01-TM-13，W1–W6，方案 B，封印方案 A，唯一 `claim_word`，规范私有快照 | §4，保持；仅 Worker 补强手段按 §1 修订 |
| 跨 exec 原子 ABI，SHATOM-06～08 | 保持为实现阶段门禁，不外推 C11 |
| §5 源码变更矩阵 | §5 |
| §6 测试矩阵 | §6 |
| §7 未解决风险 | §7 |
| §8 验收标准 | §8，精确化 I-18 / I-20，增加 I-23～I-25 |
| ADR-BA-43～47 | 保持编号；由本轮对 26 / 43 / 44 / 45 / 46 作有限度修订并新增 ADR-BA-48～51 |
| 源码级 P0（`42a387a` 环境驱动建立路径） | §0.1、§5、§7 第 18 项、§8 I-22；本轮不能修复 |

---

## 12. 本文不声称的事项

- 不声称本文件、第十三轮或更早文档已被独立审查批准，或已获得实现授权，或已被验收。
- 不声称完成本文档等于设计批准或实现授权。
- 不声称原始 PTR 写权限已经整体闭合，或同 UID `pidfd_getfd(2)` 在未缩小威胁模型下已经闭合。
- 不声称 PID / starttime / `boot_id` 检查是内核写权限控制。
- 不声称 `FD_CLOEXEC`、随机 permit、应用层约定或 `PR_SET_DUMPABLE` 单独或合取地构成隔离，尤其不声称 `FD_CLOEXEC` 可以隔离 Node Worker Thread。
- 不声称 `PR_SET_DUMPABLE(0)` 能在 `exec node` 之后自动保持。
- 不声称 Yama 在所有支持范围内的内核上一定启用。
- 不声称方案 L 可以在控制面前提未被强制时落地，或控制面前提已经解决 Worker 共享表问题。
- 不声称部署约束可以靠“运维保证”成立。
- 不声称同进程恶意原生代码在锁定前无法改写可写映射，或无法把可写句柄送出进程。
- 不声称对 PTR memfd 或互斥量 memfd 施加了 `F_SEAL_WRITE`。
- 不声称可变 PTR memfd 不可篡改或具有内容完整性。
- 不声称事实 B 可证明。
- 不声称路径字符串、cmdline、inode 比较、size / mtime 或 Build ID 任一单项构成完整官方模块认证。
- 不声称 Build ID 匹配是形式化 ABI 证明，或 Build ID 不匹配时官方模块身份仍然成立。
- 不声称系统 TCB 库、libc 插件、Node、动态链接器或内核已由路径（A）做内容认证。
- 不声称独特非 TCB `DT_NEEDED` 已经可以被本协议封印加载。
- 不声称加载后身份核验可以阻止未认证映像的构造器运行。本轮只声称：官方加载路径在路径（A）被正确实现时，不会 `dlopen` 未通过预加载认证的内容。
- 不声称无特权已映射核验是内容完整性，或已经在全部目标内核上验收。
- 不声称 ISO C11 已经为任意进程共享映射提供与线程原子相同的无条件保证。
- 不声称 lock-free 门禁覆盖未来每一种编译器、libc 或构建配置。
- 不声称固定 FD 4 / FD 5 在 Node / libuv 占用时可以静默改用环境变量或 `/dev/shm`。
- 不声称当前源码树已经关闭环境驱动的公开建立路径。
- 不声称 OpenBot 官方服务已经存在，或可以用本地默认值打通生产装配。
- 不声称 CI 已通过，或 Authority 已经在仓库中实现，或生产安全边界已经闭合。
- 不声称本轮工作区内核 / Node 探测构成实现验收或官方支持范围证明。
- 不声称本文件已经被提交、推送或合并。
- 不声称已经开始 CW-09-03，或已经进入实现阶段。
- 不声称选项（3）被选定，或应用 / 第三方 Worker 代码已被纳入或需要被纳入 TCB。

---

## 13. GitHub 基线核验与结论

本轮撰写时重新核对的 GitHub / 工作区事实如下。本轮**没有**创建新的 git 提交，也没有推送，也没有把本文件纳入暂存区。本文件只存在于本地工作区，必须保持未提交，除非另有明确安排。

- 仓库：`https://github.com/flykingvip-cloud/cogniweave`
- PR #2：`https://github.com/flykingvip-cloud/cogniweave/pull/2`，状态仍为 OPEN、未合并
- 工作分支：`cw-09-02-trusted-actor-binding`
- PR 头 / 工作区 HEAD：`21cea961dd6eaa7638282707556766c7992b3cd8`
- 该提交的父提交：`dee70aa24aaaa804d7f1f35e338ecc345a7da51f`
- PR 基分支 `cw-09-01-canonical-scope-auth`：`8c758b9207289f7fd4338ffda004bbd44da03857`
- `origin/main`：`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`
- 运行时 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`；其后直至 HEAD 的提交均为文档-only
- 当前工作区相对 HEAD 的未跟踪残留仍包括 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 以及第十三轮本地文件 `docs/cw-09-02-r5-b-r1-r12-ptr-write-authority-and-launcher-isolation.md`；本轮不碰它们
- 当前树中没有 `binding.gyp`、没有 `native/` 实现目录、也没有 `*.node`
- 第十三轮文档哈希未变：`ae0acfc36676a354b8d2649e0639eeffbfcff9b2bb2517214dcca448d1b7ef4b`（684 行，104577 字节）
- 第十二轮文档哈希未变：`7a8564adb80587359c862866b596c61f0a48f87b890e4e6a56fd1606c6b0c723`（850 行，131950 字节）
- 第十一轮文档哈希未变：`7e377647499bee46832f2938af4e4411d0634a6ff18cc1f098ed308daae655c4`（1027 行，145651 字节）
- 第十轮文档哈希未变：`4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`（827 行，110720 字节）
- 第九轮文档哈希未变：`4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`（813 行，96925 字节）
- 第八轮文档哈希未变：`a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`（839 行，97317 字节）
- 第七轮文档哈希未变：`0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`（756 行，94242 字节）
- 第六轮文档哈希未变：`40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`（3015 行，370466 字节）
- OpenBot 先前已锁定的 main 基线 `d20d7f7cd45199da0b68d9623336d4e69c999223` 已在本地对象库中重新见到（提交说明为 Merge pull request #354）。本轮未对 OpenBot 远程执行 fetch，不以各工作副本中已经前移的 `origin/main` 替代该已锁定基线。该基线处远程 `packages/cogniweave-sdk/` 仍未与 CW-08 同步。
- Knowledge SDK 本地远程跟踪的 `origin/main` 仍为 `b953c9922cc1096e0e88455dab6746c01a9d27f9`。本轮未 fetch，不以工作区检出替代已锁定的 `origin/main` 基线。

本轮状态见文首标记：第十四轮 Worker 共享描述符表、预加载映像认证与无特权已映射身份订正已撰写，待独立审查。本轮完成仍然不是设计批准，也不是实现授权，也不是验收，也不是原始写权限、Worker 隔离、构造器隔离或映像认证已经完全闭合。下一步实现仍须在独立审查明确批准本修订之后，另行给出明确授权。
