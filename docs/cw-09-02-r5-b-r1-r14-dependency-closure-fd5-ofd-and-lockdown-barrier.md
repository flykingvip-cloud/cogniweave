# CW-09-02-R5-B-R1-R14 Bootstrap Authority 动态依赖闭包加载前认证、FD5 独立只读 OFD 与 R14-LOCKDOWN 进程级静止屏障订正（第十五轮）

状态：FIFTEENTH-ROUND DEPENDENCY CLOSURE, FD5 OFD AND LOCKDOWN BARRIER CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第十四轮 Worker 共享描述符表、预加载映像认证与无特权已映射身份订正的后续设计订正，覆盖独立审查对第十四轮文档给出的 NOT APPROVED 结论，以及授权指令（t49u）列出的四项必须订正的问题：动态依赖闭包的身份认证与加载前信任证明不完整（P0-01）；FD 5 的只读 Open File Description（OFD）建立过程不成立（P1-01）；R14-LOCKDOWN 缺少可证明的进程级并发静止屏障（P1-02）；审计元数据与实际 PR / Commit 状态不一致（P2-01）。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第十四轮、第十三轮、第十二轮、第十一轮、第十轮、第九轮、第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第十四轮文档仍是先前设计草稿，并已在独立审查中被判定为 NOT APPROVED；本文件对其进行订正，但并不因此获得批准地位。完成本文档不等于设计批准，也不等于实现授权，也不等于实现或 CI 验收，也不等于 Bootstrap Authority 已经安全，也不等于动态依赖闭包、FD 5 只读 OFD 或 lockdown 屏障已经在运行时闭合。第十五轮文档完成后，必须重新进行独立设计审查。只有独立审查明确批准本修订，并且另行取得明确的实现授权，才允许进入实现阶段。在此之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建实现提交、不得推送 main、不得合并 PR #2、不得开始 CW-09-03。

撰写时间：2026-11-29 20:34 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新独立核对，不以第十四轮文本或记忆代替核查。本轮**没有**为形成设计结论而新跑内核或 Node 探测；第十四轮作者在 Linux 6.12.113+（有效 capabilities 为空）与 Node v24.22.1 上的有限度探测，只可作为先前非官方作者探测引用，**不是**本轮测试通过，也不是支持范围内的实现验收，也不能代替第 7 节 ISO-* / IMG-* / DEP-* / OFD-* / BAR-* 在官方目标内核与 Node 版本上的确定性测试。

工作区 HEAD 与 PR #2 头提交均为 `948ef61c5d197d3f7e454ae91d5ff238edb31cff`（`cw-09-02-trusted-actor-binding`；其父提交为 `21cea961dd6eaa7638282707556766c7992b3cd8`）。该头提交的说明为 `docs: add R5-B-R1-R13 worker FD and preload image auth`，只新增第十四轮文档，没有改变运行时。运行时 / 实现 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`。该 tip 之后直至 `948ef61` 的提交（`d7d9c33`、`e36d7aa`、`3951d1c`、`eb82ed8`、`04f2ff1`、`96f568b`、`4824fc0`、`2c97f17`、`dee70aa`、`21cea96`、`948ef61`）均为文档-only 提交，**不得被当作已经实现** Authority 验证、方案 B 提交权、Canonical Process Trust Module 外部化、进程级原生登记、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit 身份分离、共享原子 ABI 订正、原始写权限隔离、已加载映像证明链、Worker 锁定、预加载内容认证、无特权已映射身份核验，或本轮所述的依赖闭包认证、FD 5 独立只读 OFD 与 lockdown 静止屏障。PR #2 仍为 OPEN、非 draft、MERGEABLE（`mergeStateStatus=CLEAN`）、未合并；基分支 `cw-09-01-canonical-scope-auth` 为 `8c758b9207289f7fd4338ffda004bbd44da03857`；已核对 `origin/main` 为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。本文件只存在于本地工作区，撰写时尚未提交、尚未推送，**不编造未来 SHA**，也不得把第十四轮文档继续写成“仅本地未提交”或把当前 HEAD 写成 `21cea96`。本轮不创建提交、不推送、不合并、不改 main。CI / Workflow Runs 对本 PR 头与本分支的可核验状态见第 4 节与第 14 节，结论为：**未见到针对 PR #2 / `948ef61` / 本分支的 Workflow Run，不得写成 CI 已通过；该项记为 UNVERIFIED（无本 PR 头检查结果）。**

前序文档（本轮不修改、不覆盖、不删除、不重命名；除下文明确订正的条款外，不降低其锁定约束）：

- `docs/cw-09-02-r5-b-r1-r13-worker-fd-and-preload-image-auth.md`（第十四轮 Worker 共享描述符表、预加载映像认证与无特权已映射身份订正；已纳入 PR #2 头提交 `948ef61c5d197d3f7e454ae91d5ff238edb31cff`；SHA-256 `4164507956d5ca0f88bd8de059ee45f60cc96b649e72a204b405002ac7deb735`，702 行，114066 字节）。独立审查已核对该指纹，并判定 NOT APPROVED。本轮撰写前已重新散列，哈希未变。
- `docs/cw-09-02-r5-b-r1-r12-ptr-write-authority-and-launcher-isolation.md`（第十三轮 PTR 原始写权限边界与可信启动器隔离订正；**仍为本地未跟踪、从未上传**；SHA-256 `ae0acfc36676a354b8d2649e0639eeffbfcff9b2bb2517214dcca448d1b7ef4b`，684 行，104577 字节）。本轮撰写前已重新散列，哈希未变。本轮不把它纳入提交范围。
- `docs/cw-09-02-r5-b-r1-r11-start-path-permit-and-poison-authority.md`（第十二轮 Start-Path Permit 身份绑定、失败投毒写权限与共享原子 ABI 订正；提交 `21cea961dd6eaa7638282707556766c7992b3cd8`；SHA-256 `7a8564adb80587359c862866b596c61f0a48f87b890e4e6a56fd1606c6b0c723`，850 行，131950 字节）。本轮撰写前已重新散列，哈希未变。
- 第十一轮至第六轮文档的哈希、行数与字节数见第 14 节；本轮撰写前已重新散列，哈希未变。本轮亦不修改或删除未跟踪残留 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md`。

本文件可以独立阅读，不要求审查者同时打开第十四轮全文。已锁定且本轮**不重开**的约束包括：信任根是 OS / 部署权限（ADR-BA-02）；`SO_PEERCRED` 与 `SCM_CREDENTIALS` 的分工（ADR-BA-09）；`AF_UNIX SOCK_SEQPACKET`（ADR-BA-11）；RFC 8949 CDE 与 RFC 9052 `COSE_Sign1` / Ed25519（ADR-BA-14）；`ACK_SENT` 不是激活许可（ADR-BA-10、ADR-BA-15）；方案 B 仍是选定的跨进程提交与唯一线性化原语（ADR-BA-17）；Child 对启动器 `pidfd` 的 Production Authority 检查只允许 `poll` / `ppoll`（ADR-BA-18）；公开 `bootstrapProductionTrustedRuntime()` 保留名称但仅为 attach-or-refuse（ADR-BA-01）；生产身份建立范围为 ESM-only，CJS / Worker / 子进程必须显式拒绝（ADR-BA-06）；恶意 preload 由启动器在 exec 边界剥离（ADR-BA-08）；CogniWeave 不复制 IdP；生产路径缺失 Principal / Binding 仍为 503，不得回退 `headers` / `ctx.bindings` / `delegatedActorFor`；授权交集仍为 User ∩ Agent ∩ Tenant ∩ Resource Policy；默认拒绝，不得降级为调用方注入；`CLOCK_BOOTTIME` 仍是 Authority 时效时钟，互斥量等待仍使用 `CLOCK_MONOTONIC` 有界切片（ADR-BA-16、ADR-BA-21）；`AUTHORITY_INSTANCE_BOUND` 是一次性绑定 / 防重放标记，与事实 A 之后的提交观察不是同一件事（ADR-BA-28）；`COMMITTED_UNCONSUMED` 是终态（ADR-BA-20、ADR-BA-28）；互斥量 memfd 继续使用第九轮封印方案 A，不得施加 `F_SEAL_WRITE` 或 `F_SEAL_FUTURE_WRITE`，最终封印集恰好为 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`（ADR-BA-27）；元数据 memfd 继续独立使用 `F_SEAL_WRITE` 与 `F_SEAL_SEAL`；进程级唯一登记必须是启动器创建的未链接匿名 memfd，经固定继承 FD 4 交付，不得退回某一个 `.node` 的 C 静态存储，不得把固定 `/dev/shm` 路径或可被同 UID 抢注的名称当作信任根（ADR-BA-26）；`F_SEAL_SHRINK` / `F_SEAL_GROW` / `F_SEAL_SEAL` 不提供内容完整性；不得把可变 PTR memfd 描述为不可篡改或具有内容完整性；环境变量不得建立生产身份；不得扩大 Linux、架构或 glibc 支持范围；musl 及其它 libc 不得被声称支持。不得声称 `pidfd poll` 与 `pthread_mutex_unlock` 原子序列化了 Child 退出。第十轮至第十四轮已经锁定、且先前审查明确要求保留的约束继续保持：唯一 `_Atomic uint32_t` 打包发布字是唯一发布对象；最终认领发布点是单一 CAS `PUB_IN_PROGRESS (0x00000001) → PUB_OFFICIAL_RESERVED (0x00000102)`；正常认领 CAS 与失败投毒 CAS 分离；非官方 addon 永远不得投毒；当前 PID、starttime、`boot_id` 任一不匹配时禁止一切协议 PTR 写入；permit 消费仍是对唯一 `claim_word` 的成功 CAS；Build ID 不匹配时官方模块身份不成立；official-start 以自己的同步加载返回为同步来源，然后恰好做一次获取加载，不得等待；并发读者只观察发布字；方案 L 与 P0-01-TM-13 的缩小方式、W1–W6 六类权限区分、固定继承 FD 5 与绑定头 208–231 的有限度 ABI 增补、`expected_module_content_sha256` 位于绑定头 384–415、232–255 必须保持全零且不得塞入截断哈希、全零摘要非法、源码级环境信任 P0 与本设计修订分离。P1-02（跨 exec 原子 ABI，历史编号，勿与本轮审查 P1-02 混淆）方向保持，但仍是未证明的实现阶段门禁：SHATOM-06～08 必须在真实原生实现上、在 amd64 与 arm64 上都运行，而不是单进程线程测试；不得把 ISO C11 线程原子外推为无条件跨进程保证。第十四轮已经选定且本轮必须保持的边界继续保持：Worker / 原始写边界为选项（1）与选项（2）的合取，不是选项（3）；`FD_CLOEXEC` 不是 Worker 隔离；R14-LOCKDOWN 必须关闭该 PTR inode 的全部 FD（含 FD 4），并 `munmap` 该 inode 的每一个可写 VMA（只把 RDWR 支持的 VMA `mprotect` 降为只读不充分）；路径（A）对官方快照的预加载内容认证必须保留，并在本轮扩展到动态依赖闭包；加载后身份核验不是写前安全门。不替换 FD 4，不改变 AUTHORITY 三个 `SCM_RIGHTS` FD（启动器 `pidfd`、互斥量 memfd、元数据 memfd），不把模块 FD 放入 `SCM_RIGHTS`。本轮只对 FD 5 的只读 OFD 建立程序、官方加载所绑定的暂存对象、以及 R14-LOCKDOWN 的进程级静止屏障作有限度修订。

---

## 0. 基线、范围与对第十四轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于 HEAD `948ef61` 所包含的运行时 tip `42a387a` 源码。`948ef61` 只新增第十四轮文档，没有改变运行时。第十三轮文档与 leftover r1-r1 仍只存在于本地工作区且未跟踪。主要被核对象与第十四轮 §0.1 一致，抽查行号在本轮撰写时仍然成立：

- `src/auth/process-trust.ts`：`captureEnvironmentClaim()` 第 154 行；`frozenEnvironmentClaim` / `snapshot` 约第 237–239 行；`applyOfficialProductionTrustEstablishment()` 第 356 行。
- `src/auth/production-bootstrap.ts`：`createRealProductionPrincipalProvider()` 第 330 行；`bootstrapProductionTrustedRuntime()` 第 431 行，并于第 436 行调用 `applyOfficialProductionTrustEstablishment()`。
- `src/index.ts`：公开导出 `bootstrapProductionTrustedRuntime` 第 481 行。

当前树中，公开 `bootstrapProductionTrustedRuntime()` 仍会经 `applyOfficialProductionTrustEstablishment()` 把生产信任标记置为已建立，并且该路径仍以进程启动时冻结的环境声明为输入。**环境变量不得建立生产身份。冻结环境声明不等于可信身份。** 这是既有源码级 P0 缺口，不是本轮已经闭合的性质，也不是第十四轮或更早文档已经在树中修好的实现。第十五轮文档不能修复该缺口。必须在设计获批且另行取得实现授权之后，单独实施和复审。真实 OpenBot Trusted Principal Provider 与 Durable Delegation Store 集成仍未得到证明，必须继续硬失败，不得用默认值绕过。当前树中亦不存在官方启动器、Child 侧 N-API、互斥量 memfd、PTR memfd、原子认领、单一发布对象、失败投毒、lock-free 门禁、规范私有快照、进程绑定强制写权限、start-path permit、pinned / 封印映像 FD、R14-LOCKDOWN、依赖闭包暂存、FD 5 独立只读 OFD 或本轮所述静止屏障的实现。工作区中没有 `binding.gyp`、没有 `native/` 实现目录、也没有 `*.node` 产物。

### 0.2 本轮只做与明确不做

本轮只产出本设计订正文档及其审计副本。不修改运行时或测试源码，不新增或修改 C / C++ / N-API 原生实现，不修改第十四轮或更早设计文件，不修改 `package.json` 或构建脚本，不运行生产迁移，不修改生产部署配置，不创建实现提交，不推送 main，不合并，不开始 CW-09-03，不声称实现或 CI 验收，不声称 Bootstrap Authority 已经安全，不声称依赖闭包、FD 5 只读 OFD 或 lockdown 屏障已经在运行时闭合，不创建或修改 GitHub Issue，不提交 PR Review 或评论。本设计文件只有在得到明确上传安排时，才可以单独提交到现有未合并的 PR #2；撰写时不编造其未来 SHA，也不得把撰写时的未提交状态写成永久当前状态。本轮未运行本设计所述的任何确定性测试，也不得把测试设计写成已经通过的结果。

### 0.3 对第十四轮文档的逐项订正（撤回或修订的主张）

下表列出本轮必须撤回、收紧或补足的第十四轮主张。未列入的第十四轮可实现订正——包括方案 L 与 P0-01-TM-13 的缩小方式、W1–W6、方案 B、封印方案 A、唯一打包发布字 / 唯一 `claim_word`、规范私有快照、有限度 FD 5 编号与绑定头 192–231 / 384–415 ABI（232–255 仍为保留零，摘要不得截断后改放该区间）、进程绑定是任何协议（W1）PTR 写入的前提、非官方 addon 不得投毒、Worker 边界为（1）+（2）而不是（3）、`FD_CLOEXEC` 不是 Worker 隔离、路径（A）对官方快照的预加载内容认证、无特权已映射证明链不得以 `map_files` 为默认路径——全部保持，除非下表或对应 ADR 有限度修订明确改写其中与依赖闭包、FD 5 OFD 或 lockdown 屏障有关的句子。本轮不把第十四轮已经诚实保留的残留写成已经消失，也不重开审查已要求保留的协议决定。ADR-BA-01 至 ADR-BA-51 的编号保持；本轮新增自 ADR-BA-52 起。

| 第十四轮位置 | 第十四轮主张 | 本轮处理 | 详见 |
|---|---|---|---|
| §2.3 以 SONAME 允许清单作为系统 TCB 依赖的认证边界；§2.2 第 3 步仅解析 `DT_NEEDED` 名称并与清单比较后即允许 `dlopen("/proc/self/fd/5")`；§10.1 把路径（A）写成已关闭构造器 / 依赖加载问题 | 只要官方 `.node` 的 `DT_NEEDED` 落在 libc / libstdc++ / libgcc 等 SONAME 清单内，即可在预加载阶段认定依赖闭包可信；独特非 TCB 依赖直接拒绝，系统库本身不必做对象身份与内容完整性验证，也不必把验证结果绑定到随后实际加载的对象 | **撤回“SONAME 允许清单构成对象真实性证明”。** SONAME 只是分类信息。必须在官方 `.node` 及其依赖的构造函数执行之前，对所有可能进入加载闭包的对象做约束、解析与验证；不得靠 `dlopen` 返回后的检查弥补构造器执行前的信任缺口。必须明确 `DT_RPATH` / `DT_RUNPATH`、动态加载器扩展入口、受信目录与每个实际解析对象的路径 / 设备号 / inode / 内容完整性，以及验证对象与加载对象的绑定。经 `/proc/self/fd` 对封印 memfd 做 `dlopen` **不足以**约束 `$ORIGIN` / 搜索路径。选定机制是：只读解析 ELF、严格搜索策略、从已打开只读 FD 认证每个对象、在启动器准备的只读私有挂载中暂存已认证字节，然后只允许对暂存官方路径做 `dlopen`。无法提供该绑定则失败关闭，不得退回对未钉死路径文件的 `dlopen` | §1，ADR-BA-52；对 ADR-BA-45 / 49 / 50 的有限度修订；DEP-* 与 IMG-* 修订 |
| §2.2 第 6 步、§4.1、ADR-BA-46：把启动器写入并封印的 memfd 直接放到 FD 5，并称 Child 继承的是只读封印快照 FD | 隐含或可被读成：封印后的 memfd 描述符、或对其 `dup` / `dup2` 得到的描述符，就是 Child 的 `O_RDONLY` FD 5；`F_SEAL_WRITE` 被当成访问模式转换 | **撤回“封印或 `dup` 产生了 `O_RDONLY` FD 5”。** `memfd_create()` 得到的是 `O_RDWR` OFD。`dup()` / `dup2()` 共享原 OFD，不能把 `O_RDWR` 转换成 `O_RDONLY`。`F_SEAL_WRITE` 不改变 OFD 的访问模式。必须通过 `/proc/self/fd/<tempfd>` 独立 `open(..., O_RDONLY \| O_CLOEXEC)` 建立新的只读 OFD，经 `F_GETFL` / inode / device / seals 校验后安装为 FD 5，关闭全部可写别名，并由 Child 在使用前独立复验。这是对 FD 5 建立程序的有限度修订，不是替换 FD 4、FD 3 或三个 `SCM_RIGHTS` FD，也不移动 384–415 | §2，ADR-BA-53；对 ADR-BA-46 的有限度修订；OFD-* |
| §1.4–§1.5 把 R14-LOCKDOWN 写成官方主线程上的扫描、`munmap`、关闭 FD 顺序，并以“此时不得存在未授信 Worker / 未授信并发原生线程”为前提，但未给出可验证的进程级静止屏障 | 锁定程序本身被当成在无并发修改者的情况下执行；未说明如何阻止新线程进入，如何确认已有（包括 Node TCB）线程已停止相关操作，以及扫描与关闭之间 FD / VMA 被并发创建或替换时如何失败关闭 | **撤回“仅凭锁定步骤顺序即可证明临界区不受并发破坏”。** JavaScript 锁、普通 mutex、或“Node 是单线程的”假设都不是进程级静止证明。必须在扫描开始之前建立可验证的进程级屏障。本轮评估了“在 `exec node` 之前的单线程官方跳板中完成最后官方 PTR 写入与锁定”以及“官方写入仍留在 Node Child 内并以内核强制屏障保护临界区”两条路径，选定后者，因为前者与已锁定的官方模块身份 / 官方启动路径身份合取不兼容，除非另案迁移这些身份。选定屏障为：`PR_SET_NO_NEW_PRIVS` + 带 `SECCOMP_FILTER_FLAG_TSYNC` 的 seccomp（拒绝新的 `clone` / `fork` / 复制句柄等）+ 将其余 TID `SIGSTOP` 至 `State:T`，然后才允许扫描；任何无法确认的线程、FD 或映射状态必须失败关闭。残留必须诚实记录 | §3，ADR-BA-54；对 ADR-BA-48 的有限度修订；BAR-*、ISO-13～17 修订 |
| 文首、§0.1、§5 末、§7 第 18 项、§12、§13：把工作区 HEAD 写成 `21cea96`，并把第十四轮文档写成“只存在于本地、本轮不创建提交” | 第十四轮撰写时的本地状态被凝固在文本中，但该文档随后已作为 `948ef61` 推送到未合并的 PR #2；继续复制这些句子会使审计元数据与可核验仓库状态不一致 | **撤回过期的 HEAD / 提交 / 本地状态描述。** 以本轮撰写时独立核对的仓库状态为准；本文件撰写时尚未提交，不编造其未来 SHA；无法独立核验的项明确标记 UNVERIFIED，不得推断 | §4、§14 |

第十四轮对第十三轮的订正，除上表直接修订或澄清者外全部保留。第十三轮对第十二轮的订正、以及更早轮次的锁定约束，除上表与第 5、6 节必需的增补外全部保留。

### 0.4 目标架构一致性（仅记录本轮差额）

第十四轮对目标架构的三处追加修正，其被审查保留的部分继续保持：不得再把 `FD_CLOEXEC` 写成 Worker 隔离；官方 Child N-API 的内容认证必须发生在 `dlopen` 之前；已映射对象身份核验的默认路径必须是无特权的。本轮只作四处追加修正：

1. 路径（A）的认证对象从“官方快照本身 + SONAME 级系统 TCB 允许清单”扩展为“官方快照及其递归依赖闭包中每一个实际解析对象的身份与内容完整性”，并且验证结果必须绑定到随后实际加载的对象。SONAME 不是真实性凭证。
2. 官方加载不再以 `dlopen("/proc/self/fd/5")` 作为依赖解析意义上的绑定加载方式。FD 5 仍是官方快照的独立只读 OFD，用于内容认证与继承核对；实际 `dlopen` 只允许指向启动器只读暂存目录中已复哈希的官方路径，其 `$ORIGIN` 为该暂存目录。若无法建立该绑定，失败关闭，而不是退回路径加载。
3. FD 5 的 `O_RDONLY` 必须来自独立 OFD，而不是 `memfd_create` 原 OFD、也不是 `dup`，更不是 `F_SEAL_WRITE`。
4. R14-LOCKDOWN 的扫描、拆除可写映射与关闭 FD，必须发生在已经确认的进程级静止屏障之后；锁定失败后默认不得继续建立 Production Identity。

---

## 1. P0-01 动态依赖闭包的加载前信任证明

### 1.1 第十四轮在本项上的缺陷，以及必须撤回的主张

第十四轮正确地选定了路径（A），并正确地撤回了“加载后身份核验可以充当写前安全门”的主张：Linux `dlopen(3)` / `process.dlopen` 在返回之前就会执行被加载对象及其依赖的构造器（`DT_PREINIT_ARRAY` / `DT_INIT` / `DT_INIT_ARRAY`）。它的错误在于：把官方 `.node` 的 `DT_NEEDED` 与一份 SONAME 允许清单的精确匹配，写成了依赖闭包已经在加载前被认证。SONAME 只能说明动态链接器将按什么名字去搜索对象，不能证明随后打开并映射的是哪一个 inode、哪一段字节。

因此，第十四轮不能同时保留：

- 路径（A）要求“构造器不得在未认证内容上由官方加载路径触发”；以及
- “只要 `DT_NEEDED` 落在 libc / libstdc++ / libgcc 等 SONAME 清单内即可 `dlopen("/proc/self/fd/5")`”。

具体缺口包括：

1. **搜索路径不受约束。** 未定义 `DT_RPATH` / `DT_RUNPATH` 的允许、拒绝或严格约束策略。应用可写目录、构建残留 RPATH、或 `$ORIGIN` 在 memfd 路径上的退化，都可能使同名 SONAME 解析到未认证对象。
2. **加载器扩展入口未失败关闭。** 第十四轮保留了 ADR-BA-08 对启动器剥离 `LD_PRELOAD` / `LD_AUDIT` / `LD_LIBRARY_PATH` 的要求，并要求 Child 复检这些环境变量，但没有把 `DT_AUDIT` / `DT_DEPAUDIT`、`/etc/ld.so.preload`、以及其它能改变对象加载、符号解析或构造器顺序的机制写成明确的失败关闭条件。不得以“通常不会配置”作为安全证明。
3. **系统 TCB 没有对象身份。** 允许清单是 SONAME 级的。没有为每个实际解析对象定义受信目录、所有权、写权限、部署不可变性、路径、设备号、inode 与内容完整性。也没有处理符号链接、路径替换、目录替换，以及验证与加载之间的 TOCTOU。
4. **递归闭包不完整。** 只检查主 `.node` 的直接 `DT_NEEDED` 名称。依赖自身的 `DT_NEEDED`、以及这些对象携带的搜索路径与审计标记，未被纳入必须认证或必须拒绝的集合。
5. **验证结果没有绑定到实际加载对象。** 对 `/proc/self/fd/5` 做 `dlopen` 可以把官方快照本身钉在封印 memfd 上，但该 memfd 没有可作为 `$ORIGIN` 的稳定目录；动态链接器仍可按默认搜索规则、缓存或 RUNPATH 打开**另一份**同名对象。这正是“验证对象 A、加载对象 B”。
6. **构造器时序证明停留在主模块。** 即使官方快照的摘要比较发生在 `dlopen` 之前，依赖对象的构造器仍可能在官方对象构造器之前、在依赖未被认证的情况下执行。`dlopen` 返回后的 link-map 检查不能撤回已经执行的构造器。

本轮选定的补救不是“加长 SONAME 清单”，也不是“加载后再核对依赖 inode 并声称构造器尚未运行”。本轮给出一条从解析、验证、固定对象身份，到允许加载的严格顺序，并把无法证明的路径标为失败关闭。若某一部署无法提供所需的绑定机制（新的 mount 命名空间、只读重新挂载或经审查的等价机制），必须失败关闭，而不是退回对未钉死路径文件的 `dlopen`。

### 1.2 SONAME 只是分类，不是真实性凭证

实现与测试必须遵守：

- SONAME（以及 `DT_SONAME`、允许清单、文件名）只用于分类：区分“系统 TCB 候选”、“必须带有构建嵌入摘要的独特非 TCB 对象”、以及“未识别对象”。
- 未识别、无法验证、或不属于明确 TCB 且没有构建嵌入期望摘要与已暂存不可变副本的对象，必须拒绝加载。
- 两个不同 inode、不同内容摘要的对象可以拥有相同 SONAME。DEP-02 必须证明：只比较 SONAME 的实现是协议违规。
- 已经由 Node 映射进本进程的系统库，不得只因为 SONAME 匹配就被当作已认证；必须把已映射 inode 与本轮认证过的受信路径对象 inode 比较。

### 1.3 ELF `DT_RPATH` / `DT_RUNPATH` 策略

策略是强制的，必须可测试，不得以链接器默认行为或“发行版通常如此”代替。

**官方 Child N-API 映像（将被暂存并 `dlopen` 的那一份字节）：**

- `DT_RPATH` 必须为空。任何非空 `DT_RPATH`（包括 `$ORIGIN`、`$LIB`、相对路径、绝对路径）都失败关闭。`DT_RPATH` 的搜索顺序位于 `LD_LIBRARY_PATH` 之前，不能作为本协议的搜索原语。
- `DT_RUNPATH` 只允许两种合法值：（1）空，且此时该映像的全部 `DT_NEEDED` 都必须是系统 TCB 分类中的对象，这些对象要么已经映射且 inode 核验通过，要么只能从第 1.5 节定义的受信不可变目录解析；（2）展开后恰好只包含启动器为本轮准备的暂存目录，在暂存完成前以 `$ORIGIN` 表示，且 `$ORIGIN` 在实际加载时必须就是该只读暂存目录。任何把 `$ORIGIN` 指向应用包目录、构建输出目录、可写数据目录或其它非暂存位置的 `DT_RUNPATH` 都失败关闭。
- 若映像含有独特非 TCB `DT_NEEDED`，则必须选择（2）。若它既有独特依赖、又没有可作为 `$ORIGIN` 绑定的合法 `DT_RUNPATH`，失败关闭：本协议不使用 `LD_LIBRARY_PATH` 作为替代绑定，也不重写 ELF 来“补上”RUNPATH。

**递归依赖：**

- 每个被纳入闭包的对象都必须接受同样的检查。
- 系统 TCB 对象若带有 `DT_RPATH` 或 `DT_RUNPATH`，展开后的每一个元素都必须落在第 1.5 节的受信不可变目录集合内；展开后的 `$ORIGIN` 也必须落在该集合内。任一元素指向应用可写目录、相对无根路径、或集合之外的位置：失败关闭。
- 不得搜索应用可写目录。不得把 `ld.so.cache` 的命中单独当成身份证明：缓存只是搜索提示，最终对象仍须按第 1.5–1.7 节认证并绑定。

**明确不采用的搜索来源：**

- 应用可写目录、当前工作目录、`$HOME`、`/tmp`、`/var/tmp`、包内容目录、以及任何对服务账户可写的目录。
- 未清空的 `LD_LIBRARY_PATH`、`LD_PRELOAD`、`LD_AUDIT` 及其它第 1.4 节所列环境入口。
- 对 memfd 路径做 `dlopen` 时，把动态链接器在无目录 `$ORIGIN` 下的回退搜索当成“仍然绑定在快照上”。

### 1.4 动态加载器扩展机制：不能约束则失败关闭

下列机制只要出现在闭包对象、进程环境、或系统预加载配置中，且不能被本协议完整约束，就必须失败关闭。不得以“通常不会配置”为证明。

| 机制 | 策略 |
|---|---|
| 任一闭包对象中的 `DT_AUDIT` / `DT_DEPAUDIT` | 拒绝该对象，不得加载官方映像。审计库会在普通构造器之前介入，且可以改变符号解析 |
| `DT_FILTER` / `DT_AUXILIARY` | 拒绝。这些标记会把额外对象引入解析与加载，本轮没有为它们给出与主对象同等的绑定证明 |
| `LD_AUDIT`、`LD_PRELOAD`、`LD_LIBRARY_PATH`、`LD_DEBUG`、`LD_PROFILE`、`LD_DYNAMIC_WEAK`、`LD_USE_LOAD_BIAS`、`LD_TRACE_LOADED_OBJECTS`、`LD_BIND_NOT`，以及其它能改变对象加载、符号解析或构造器顺序的 `LD_*` | 启动器在 `exec` 边界必须剥离或拒绝（保持 ADR-BA-08）。Child 在 official-start、任何 `dlopen` 之前必须再次确认这些变量在本进程中不存在或不生效；若存在，失败关闭，不得加载。本协议不把“把 `LD_LIBRARY_PATH` 设为暂存目录”当作默认绑定手段 |
| `/etc/ld.so.preload`（以及动态链接器文档化的等价预加载文件） | Child 必须复检。文件缺失或为空：通过。若非空，其中每一项都必须是已经按第 1.5 节认证的 TCB 对象，并且其 inode / 摘要必须与清单一致；任一无法认证的项：失败关闭。不得假设生产主机上该文件为空 |
| 应用侧 `NODE_OPTIONS` / `--import` / `--require` / `--experimental-loader` 一类能在官方入口前执行代码或改写模块加载的预加载 | 保持 ADR-BA-08：启动器在 `exec` 边界剥离；Child 复检到残留则失败关闭 |
| 无法在不执行构造器的前提下审计其效果的私有或发行版扩展 | 失败关闭。不得因为“未见文档”就当作不存在 |

启动器剥离环境变量，并不能自动取消已经写入 ELF 动态段的 `DT_AUDIT`，也不能取消 `/etc/ld.so.preload`。这三项必须分别检查。

### 1.5 系统 TCB 边界，以及每个实际解析对象的身份

受信目录集合必须在实现中写死或由经认证的部署清单给出，不得由应用配置追加。默认集合仅包括：`/lib`、`/lib64`、`/usr/lib`、`/usr/lib64`，以及支持范围内 glibc 多架构目录 `/lib/x86_64-linux-gnu`、`/usr/lib/x86_64-linux-gnu`、`/lib/aarch64-linux-gnu`、`/usr/lib/aarch64-linux-gnu`。实现不得私自加入 `/usr/local`、包管理器的应用根、或容器内对服务账户可写的挂载。加入新目录必须另提 ADR 并获批准。

每个受信目录及其解析所用的每一个祖先分量必须满足：

- 最终打开的对象是正则文件，不是目录、不是符号链接目标被直接 `open` 而不跟随核验的悬空链接、不是套接字或设备。
- 所有权与模式策略：目录与文件必须由 uid 0 持有；不得对非 root 组可写，不得对其它用户可写。实现阶段必须把精确的 gid / mode 策略写成可测试断言，并在目标发行版上固定。
- 对服务账户不可写，且不属于应用内容根。部署必须把这些路径当作不可变系统 TCB；应用或服务用户能改写它们属于信任根失陷，不是本协议在库内部闭合的范围。
- 符号链接：允许仅当每一个分量的 `realpath` 仍落在受信目录集合内，并且最终 `open` 使用 `O_RDONLY | O_CLOEXEC | O_NOFOLLOW`（或经 `openat` 逐分量、对最后一环 `O_NOFOLLOW` 的等价走法）。若需要跟随最后一环，必须先核验该链接目标的 `realpath` 仍在集合内，再对已经核验的目标做 `O_NOFOLLOW` 打开。任何跳出集合的链接：失败关闭。
- 路径替换与目录替换：身份不得再绑定到路径字符串。打开之后，后续认证、暂存与比较只使用该 FD 的 `fstat` 与对该 FD 字节的未截断 SHA-256。

**每个实际解析对象必须记录并核验：**

1. 分类用 SONAME（非真实性凭证）。
2. 解析所用的受信路径字符串（仅作审计与打开起点）。
3. 已打开 `O_RDONLY | O_CLOEXEC` FD 的 `st_dev` / `st_ino` / `st_uid` / `st_gid` / `st_mode` / `st_size`。
4. 对该 FD 字节计算的未截断 SHA-256。
5. 所属类别：系统 TCB，或独特非 TCB。

**系统 TCB 对象的内容完整性**不得再“因属于发行版而免检”。启动器必须持有一份部署钉死的、与官方构建一同认证的 **TCB 对象清单**：对每个允许的系统 TCB SONAME，给出期望的受信路径约束、所有权 / 模式策略、以及期望 SHA-256。清单本身必须由启动器构建嵌入，或由与官方 `.node` 摘要相同的构建 / 部署信任根签名；不得放在应用可写位置、不得由环境变量提供。缺清单、清单无法认证、对象摘要不匹配、或已映射 inode 与清单认证 FD 的 inode 不一致：失败关闭。发行版更新系统库必须经过受控的清单更新，这是部署信任根事务，不是运行时自动放行。

**已经由 Node 映射的系统 TCB 库**（典型包括动态链接器、libc、libstdc++、libgcc，以及其它明确列入清单且在官方 `dlopen` 之前已经出现在 `/proc/self/maps` / `dl_iterate_phdr` 中的对象）：必须把已映射文件备份 VMA 的 device / inode 与本轮认证 FD 的 `st_dev` / `st_ino` 比较。SONAME 匹配不是通过条件。不匹配：失败关闭，不得加载官方 `.node`。这些库不得再作为第二份副本放入暂存目录，以免动态链接器加载第二份 libc。

**独特非 TCB `DT_NEEDED`：** 必须同时具备（a）官方构建嵌入的期望摘要，（b）启动器按第 1.7 节写入只读暂存目录的不可变副本，并且对该副本的复哈希与嵌入摘要一致。缺少任一项：失败关闭。本轮不把“独特依赖尚未支持”写成已关闭；本轮把它们定义为**可加载的充要条件**，而不是第十四轮那种仅凭 SONAME 直接拒绝或直接放行。

目录走查、打开与哈希必须在数据平面完成，不得为了解析 ELF 而 `dlopen` 该对象。

### 1.6 递归依赖闭包

闭包的起点是官方封印快照（FD 5 将引用的那一份已认证字节），而不是源路径上可能已被替换的文件。

1. 用只解析数据、不执行、不 `dlopen`、不映射为可执行的 ELF 解析器读取官方快照。
2. 收集 `DT_NEEDED`、`DT_RPATH`、`DT_RUNPATH`、`DT_SONAME`、`DT_AUDIT`、`DT_DEPAUDIT`、`DT_FILTER`、`DT_AUXILIARY`、`DT_PREINIT_ARRAY` / `DT_INIT` / `DT_INIT_ARRAY` 是否存在（后三者只用于确认“一旦加载就会跑构造器”，不单独构成认证），以及 `PT_INTERP`。
3. 按第 1.3–1.4 节拒绝非法搜索路径与审计 / 过滤标记。
4. 对每个 `DT_NEEDED`，按第 1.3、1.5 节解析并打开、认证。
5. 对每个新纳入的对象递归同样的解析，直到闭包固定。
6. 硬边界：对象数超过实现写死的上限（建议不超过 64）或递归深度超过上限（建议不超过 16）时失败关闭。出现环、无法识别的 SONAME、打开失败、清单缺失或不匹配，均失败关闭。
7. 动态链接器本身（`PT_INTERP` / `ld-linux-*.so.*`）若尚未作为已映射 TCB 对象完成 inode 与摘要核验，必须补做；不得只比较解释器文件名。

NSS / 区域 / iconv 一类由 libc 在运行时惰性打开的插件，**不是**本闭包的预加载成员，除非它们出现在 `DT_NEEDED` 或 `/etc/ld.so.preload` 中。第 8 节保留此项残留：官方实现在锁定前不得主动触发这类加载；若官方 `dlopen` 之后、构造器返回之前就出现了闭包之外的新对象，必须失败关闭。加载后发现新对象不能撤回已经执行的构造器，因此这只是附加门禁，不是预加载证明的替代。该项不得被写成“插件已经被认证”。

### 1.7 把验证结果绑定到随后实际加载的对象

禁止“验证对象 A、加载对象 B”。禁止把 `dlopen("/proc/self/fd/5")` 单独当作依赖闭包的绑定加载方式：它至多钉住官方快照自身，不能为 `$ORIGIN` 与依赖搜索提供已认证目录。

**选定绑定机制：启动器创建的私有挂载 + 只读 tmpfs 暂存。**

启动器在允许 `exec node` 之前，必须按下列顺序执行。任一步失败：拒绝 `exec`，失败关闭。

1. 完成第 1.5–1.6 节：从已打开只读 FD 认证官方映像与全部闭包对象。官方映像同时按第 2 节写入并封印快照 memfd，建立独立只读 OFD 作为将要继承的 FD 5，比较构建期嵌入 SHA-256，写入绑定头 384–415 与 192–231。
2. 建立新的 mount 命名空间（`unshare(CLONE_NEWNS)` 或控制面预先创建并由启动器进入的等价私有命名空间），并对该命名空间中的根挂载设置私有传播（`MS_REC | MS_PRIVATE`），以免暂存挂载泄漏到其它进程或被外部传播改写。
3. 在该命名空间中创建一个仅本启动使用的 tmpfs，目录模式不得对其它用户可写。
4. 把每一个需要在加载时被动态链接器**新打开**的对象（官方 `.node` 必在其列；独特非 TCB 依赖必在其列；系统 TCB 对象若尚未映射且必须从暂存以外的受信目录加载，则不放入暂存，以免出现第二份 libc）从对应已认证 FD 的字节写入暂存目录，文件名必须是动态链接器按 SONAME / `$ORIGIN` 规则能够解析到的名字。写入后对该暂存文件再打开 `O_RDONLY | O_CLOEXEC`，计算未截断 SHA-256，必须与认证摘要一致。
5. 将该 tmpfs 重新挂载为只读（`MS_REMOUNT | MS_RDONLY`，并含 `MS_NOSUID | MS_NODEV | MS_NOEXEC` 中与加载相容的最大集合；若 `MS_NOEXEC` 会使随后的 `dlopen` 失败，则不得设置 `MS_NOEXEC`，但必须保持只读，并在实现阶段用测试证明不能在该挂载上改写已暂存字节）。
6. 只读重新挂载之后，再次通过已保持的只读 FD 或对暂存路径的新只读打开复哈希，必须仍然匹配。保存官方暂存文件的 `st_dev` / `st_ino` 于启动器与 Child 的进程私有状态（不必新增 PTR 绑定头字段）。
7. 在该命名空间内 `exec` Child。Child 继承该挂载视图与 FD 5。若无法 `unshare`、无法创建 tmpfs、无法只读重新挂载、或复哈希失败：失败关闭，**不得**退回对源路径或未钉死文件的 `dlopen`，也不得在共享的可写挂载上“凑合暂存”。

**权限模型：** 长期运行的 Node Child 不得被授予 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE` 作为默认生产路径（与第十四轮拒绝 `map_files` 提权一致）。启动器是短命 TCB 二进制：可以由控制面以最小权限帮助完成 `unshare` / 挂载，并在 `exec` 之前丢弃这些能力；或者由控制面把启动器放进已经准备好的私有挂载命名空间，启动器仍必须完成认证、写入、只读重新挂载与复哈希。若两种方式都不可用，失败关闭，生产不得启用。这是部署前提，不是“改回路径加载”的许可。本轮不把无特权用户命名空间当作默认提权手段；P0-01-TM-13 对未特权 userns 的约束保持。若某一部署打开未特权 userns 以便启动器自建 mount 命名空间，必须另案证明这不会破坏 TM-13，不得在本文件中悄悄把未特权 userns 写成已批准默认。

**Child 在任何 `dlopen` / `process.dlopen` 之前：**

1. 按第 2 节复验 FD 5（独立只读 OFD、封印、inode、摘要）。
2. 按第 1.4 节复检环境变量与 `/etc/ld.so.preload`。
3. 确认暂存挂载仍为只读，暂存官方文件的 `st_dev` / `st_ino` / SHA-256 仍与启动器保存的状态及 FD 5 / 384–415 摘要一致。
4. 对已经映射的系统 TCB 对象做 inode 比较。
5. 只有以上全部成功后，才允许对**暂存官方路径**调用 `process.dlopen` / `dlopen`（建议 `RTLD_NOW`）。路径字符串必须来自代码常量与启动器约定的暂存位置，不得来自环境变量或 argv，不得 `readlink` 后再按其它路径打开，不得改回 `dlopen("/proc/self/fd/5")` 并声称依赖搜索仍被钉住。
6. `dlopen` 返回后，再做第十四轮第 3 节的无特权已映射身份核验，但比较对象修订为：**已映射官方对象的 device / inode 必须等于暂存官方文件 FD 的 `st_dev` / `st_ino`，而不是 FD 5 memfd 的 inode**（二者不是同一 inode）。FD 5 继续提供内容完整性与继承快照身份。该项是对 ADR-BA-50 的有限度修订，见第 10 节。加载后核验仍不能替代预加载认证，也不得被写成构造器尚未运行。

若在实现阶段证明：目标 glibc 在上述约束下仍会打开暂存目录以外的、未经认证的同名对象，则 P0-01 必须被重新标为未解决，生产不得以“我们写入了暂存目录”为由启用。本轮把绑定证明建立在“空 / 受约束的 RPATH、RUNPATH 仅为暂存 `$ORIGIN`、`LD_LIBRARY_PATH` 为空、独特依赖只存在于只读暂存、系统 TCB 不在暂存中重复出现、以及加载后 inode 复核”这一合取上，而不是建立在对动态链接器内部的未证明假设上。

### 1.8 构造器时序：严格顺序

从解析到允许加载的顺序是强制的。缺一则不得加载，不得建立 Production Identity。

1. 启动器剥离危险环境入口（ADR-BA-08），并以只读 FD 打开官方源映像（只在这一次使用路径）。
2. 把官方字节写入临时可写 memfd，校验大小与摘要，施加第 2 节封印，建立独立只读 OFD，关闭可写别名；该只读 OFD 将成为 FD 5。
3. 对 FD 5 字节做数据平面 ELF 解析，递归构造闭包；按第 1.3–1.6 节拒绝或认证每一个对象。此时不得 `dlopen` 任何闭包对象。
4. 对每个需新打开的对象完成已打开 FD 上的身份与 SHA-256 认证，包括 TCB 清单比较。
5. 建立私有挂载，写入暂存，只读重新挂载，复哈希，记录暂存 inode。
6. 写入绑定头，`exec` Child 进入该命名空间。
7. Child 在官方入口、在任何 `dlopen` 与任何 PTR 状态写入之前，复验 FD 5、环境、预加载文件、暂存只读性与摘要、已映射 TCB inode。
8. 仅当第 7 步全部成功，才允许 `dlopen(暂存官方路径)`。此后官方快照与其被绑定的暂存依赖的构造器才被允许运行。它们运行时，所执行的字节必须是已经认证并已绑定的字节。
9. `dlopen` 返回后做已映射 inode 核验与 Build ID 核验。失败则按既有规则禁止 PTR 写入；认证已成功且其它投毒授权条件成立时，才允许一次失败投毒。预加载失败本身不得 `dlopen`，不得认领，不得投毒。

**本轮主张的构造器边界（有范围，不是普遍保证）：** 在本设计被正确实现时，官方加载路径不会在第 8 步之前执行官方 `.node` 或其闭包中非 TCB 对象的构造器；也不会在未认证对象上调用官方 `dlopen`。本轮不声称：Node、动态链接器、内核、或已经映射的系统 TCB 库的构造器尚未运行；不声称同进程中已经存在的其它原生代码（W5）不会在此前执行；不声称惰性 NSS 插件已被预认证。

若现有加载机制在某一目标 glibc / Node 上无法提供第 1.7 节的绑定，必须把 P0-01 记录为未解决阻断项，不得宣称闭包认证已完成。

### 1.9 本项的 fail-closed 条件与设计级结论

失败关闭（不得 `exec` 或不得 `dlopen`，不得 HELLO，不得 Production Identity，不得 SQL / Store / migration / journal recovery / `listen`）至少包括：

- 官方映像存在非空 `DT_RPATH`，或非法 `DT_RUNPATH`。
- 任一闭包对象的搜索路径指向应用可写目录或受信集合之外。
- 出现 `DT_AUDIT` / `DT_DEPAUDIT` / `DT_FILTER` / `DT_AUXILIARY`。
- 危险 `LD_*` 或应用预加载入口在 Child 复检时仍存在。
- `/etc/ld.so.preload` 含未认证对象。
- SONAME 能匹配但对象身份或摘要不匹配。
- 递归闭包中存在未认证、未识别或超限对象。
- 验证与加载之间对象被替换，导致复哈希或暂存 inode 不一致。
- 无法建立私有只读挂载或无法把加载绑定到已认证暂存对象。
- 已映射 TCB inode 与认证 FD inode 不一致。

**本项结论：** P0-01 在设计上给出了完整的、可失败关闭的加载前闭包认证与绑定机制，取代第十四轮的 SONAME 允许清单证明。它是**设计级有条件关闭**：条件是第 1.7 节的绑定机制在实现阶段与目标部署上可被 DEP-* / IMG-* 证明。具名残留见第 8 节。本轮不声称该项已经实现或已经验收，也不声称在绑定机制不可用时仍可启用生产。

---

## 2. P1-01 建立 FD 5 的独立只读 Open File Description

### 2.1 第十四轮在本项上的缺陷，以及必须撤回的主张

必须明确区分三个不同概念：

- **文件描述符（FD）** 是进程文件描述符表中的一个编号，指向某一个 Open File Description。
- **Open File Description（OFD）** 是内核中的打开文件记录，保存访问模式（`O_RDONLY` / `O_WRONLY` / `O_RDWR`）、光标与部分标志。`F_GETFL` 读取的是 OFD 的访问模式，不是 memfd 上的封印，也不是文件描述符编号本身。
- **memfd 对象** 是被打开的匿名文件。它可以同时被多个 OFD 引用。封印作用在 memfd 对象上，不改变已有 OFD 的 `O_ACCMODE`。

`memfd_create()` 创建并返回的描述符，其 OFD 访问模式为 `O_RDWR`。`dup()` / `dup2()` / `dup3()` 复制的是指向**同一 OFD** 的新编号，不能把 `O_RDWR` 转换成 `O_RDONLY`。`F_SEAL_WRITE`（以及 `F_SEAL_GROW` / `F_SEAL_SHRINK` / `F_SEAL_SEAL`）阻止对该 memfd 对象的后续写入与进一步封印变化，但**不改变**任何 OFD 的 `O_ACCMODE`。因此，第十四轮不得再把“启动器写入并封印 memfd，再把它放到编号 5 并清除 `FD_CLOEXEC`”写成 Child 已经获得 `O_RDONLY` FD 5。若实现只是把原来的 `O_RDWR` 描述符 `dup2` 到 5，则 Child 的 FD 5 仍是 `O_RDWR` OFD；即使写入会因封印而失败，访问模式仍不是本协议所要求的 `O_RDONLY`。

本轮撤回该主张。FD 5 的 `O_RDONLY` 必须来自一个**新的**只读 OFD。这是对 FD 5 建立程序的有限度修订，不是替换 FD 5 编号，不是替换 FD 4、FD 3，也不是改变三个 `SCM_RIGHTS` FD，也不移动 `expected_module_content_sha256`（仍在 384–415；232–255 仍必须全零；全零摘要仍非法）。映像快照 memfd 的最终封印集保持 `F_SEAL_WRITE | F_SEAL_GROW | F_SEAL_SHRINK | F_SEAL_SEAL`，除非另有单独证明的修订。

第十四轮锁定程序已经使用 `open("/proc/self/fd/4", O_RDONLY | O_CLOEXEC)` 为 PTR memfd 建立只读观察映射所依赖的只读文件描述。本轮把同一内核机制应用于映像快照，并补上第十四轮未写明的 OFD 访问模式核验、可写别名关闭与 Child 复验。先前作者在 Linux 6.12.113+ 上关于“`O_RDONLY` 文件描述所支持的 `PROT_READ` 映射上 `mprotect(PROT_WRITE)` 返回 `EACCES`”的探测，只可作为非官方作者探测引用，不得当作本项已经验收。

### 2.2 强制操作顺序与错误处理

启动器必须按下列顺序建立 FD 5。任一步失败：不得 `exec` Child，必须关闭已经创建的描述符，失败关闭。

1. **创建临时可写 memfd。** `memfd_create(..., MFD_CLOEXEC | MFD_ALLOW_SEALING)`。该描述符记为 `tempfd`。其 OFD 为 `O_RDWR`。不得把 `tempfd` 当作将要交付给 Child 的 FD 5。
2. **写入已认证模块内容。** 从第 1 节已经打开的官方源只读 FD（或等价的已认证字节源）把完整字节写入 `tempfd`。若使用了可写 `mmap`，必须在封印前 `munmap`；对仍存在可写映射的 memfd 施加 `F_SEAL_WRITE` 会失败，且本协议不允许留下这种映射。
3. **大小及完整性校验。** `fstat(tempfd)` 的 `st_size` 必须等于已认证长度；对 `tempfd` 字节计算的未截断 SHA-256 必须等于官方构建嵌入的期望摘要。不匹配：关闭并失败关闭，不得把全零或撕裂摘要写入绑定头。
4. **施加所需封印。** 最终封印集必须恰好为 `F_SEAL_WRITE | F_SEAL_GROW | F_SEAL_SHRINK | F_SEAL_SEAL`。`F_GET_SEALS` 必须等于该集合。这是映像快照 memfd 的封印，不得被复制到 PTR memfd 或互斥量 memfd 上。
5. **独立建立新的只读 OFD。** 执行 `open("/proc/self/fd/<tempfd>", O_RDONLY | O_CLOEXEC)`，得到 `rofd`。不得 `readlink` 后再按路径打开。不得用 `dup` / `dup2` / `dup3` / `fcntl(F_DUPFD*)` 代替这一步。若 `/proc/self/fd` 不可用、权限不足、或 `open` 失败：失败关闭。
6. **核验新描述符。** 必须全部成立，否则关闭所有相关 FD 并失败关闭：
   - `fcntl(rofd, F_GETFL)` 的 `O_ACCMODE` 为 `O_RDONLY`，不得是 `O_RDWR` 或 `O_WRONLY`。
   - `fstat(rofd)` 与 `fstat(tempfd)` 的 `st_dev` / `st_ino` 相同，证明二者指向同一 memfd 对象，而不是另一个文件。
   - `F_GET_SEALS(rofd)` 与 `F_GET_SEALS(tempfd)` 相同，且恰好为第 4 步的封印集。
   - `st_size` 一致；若实现选择在 `rofd` 上再次计算 SHA-256，必须与第 3 步一致。
   - 不存在将要被 Child 继承的、指向同一 inode 的意外可写别名（见第 2.3 节）。
7. **将通过核验的独立只读 OFD 安装为 FD 5。** 使用 `dup2(rofd, 5)` 或等价安装。这里的 `dup2` 复制的是**已经为 `O_RDONLY` 的 OFD**，因此 FD 5 与 `rofd` 共享只读 OFD，这是允许的。禁止 `dup2(tempfd, 5)`。安装后必须再对 FD 5 执行第 6 步的 `F_GETFL` / `fstat` / `F_GET_SEALS` 核验。仅清除 FD 5 的 `FD_CLOEXEC`，以便跨越 `exec node dist/official-start.js`。编号 5 仍是代码常量，不得由环境变量或 argv 选择，不得抢占 FD 4。
8. **关闭原始可写描述符及其它不再需要的可写别名。** 必须关闭 `tempfd`、任何对 `tempfd` 的 `dup`、以及扫描 `/proc/self/fd` 时发现的、`fstat` 指向同一 inode 且 `F_GETFL` 的 `O_ACCMODE` 不是 `O_RDONLY` 的描述符。这些可写 OFD 必须在 `exec` 之前全部关闭，并不得清除其 `CLOEXEC` 后留给 Child。启动器侧用于写入绑定头 192–231 的 `fstat` 必须针对只读 OFD 或与其同一对象的已核验描述符，且不得因此把可写别名留到 `exec` 之后。
9. **Child 在使用 FD 5 之前独立复验。** 见第 2.4 节。

把 192–231 与 384–415 写入绑定头的时机保持第十四轮：必须在允许 `exec` 之前，且字段描述的是该封印快照对象（`st_dev` / `st_ino` / `st_size` / `st_mtim` 以及内容 SHA-256）。比较对象是快照 memfd，不是源路径文件，也不是暂存目录中可能具有不同 inode 的副本。暂存 inode 保存在启动器 / Child 的进程私有状态中，见第 1.7 节。

### 2.3 可写别名的生命周期

“可写别名”指任何指向该快照 memfd inode、且其 OFD 的 `O_ACCMODE` 不是 `O_RDONLY` 的文件描述符，包括：`tempfd`、对 `tempfd` 的复制、以及经 `/proc/self/fd` 以 `O_RDWR` 再打开得到的新 OFD。

- 创建窗口：仅存在于启动器写入与封印期间。
- 关闭时机：第 2.2 节第 8 步，且必须在清除 FD 5 的 `CLOEXEC` 并 `exec` 之前完成。
- 核验：启动器在 `exec` 前再次扫描 `/proc/self/fd`，确认该 inode 上不存在非只读 OFD，且将要跨越 `exec` 的唯一（或仅只读）引用是 FD 5。若扫描失败，失败关闭。
- Child 不得继承任何可写别名。若 Child 启动后仍能看到该 inode 的 `O_RDWR` 描述符，指定映像身份失败，不得 `dlopen`。

封印不能替代关闭可写别名。关闭可写别名也不能替代独立只读 OFD 与 `F_GETFL` 核验。

### 2.4 Child 端独立复验

Child 在任何 `dlopen` / `process.dlopen`、任何 PTR 状态写入、以及第 1.7 节对暂存路径的加载之前，必须对继承的 FD 5 独立复验，不得信任启动器的口头状态：

1. FD 5 仍打开。
2. `fcntl(5, F_GETFL)` 的 `O_ACCMODE` 为 `O_RDONLY`。若为 `O_RDWR`：失败关闭，不得把“封印会导致写入失败”当作通过条件。
3. `F_GET_SEALS(5)` 恰好为 `F_SEAL_WRITE | F_SEAL_GROW | F_SEAL_SHRINK | F_SEAL_SEAL`。
4. `fstat(5)` 的 `st_dev` / `st_ino` / `st_size` / `st_mtim` 与绑定头 192–231 逐项相等。
5. 对 FD 5 字节再计算的 SHA-256 与绑定头 384–415 逐字节相等，且该字段不得为全零。
6. 扫描本进程 `/proc/self/fd`：不存在同一 inode 的非只读 OFD。

任一项失败：指定映像身份失败，**不得 `dlopen`**，不得认领，不得投毒，不得进入生产副作用。

### 2.5 本项的 fail-closed 条件与设计级结论

至少下列情况必须失败关闭：`/proc/self/fd` 不可用或权限不足；`open(..., O_RDONLY | O_CLOEXEC)` 失败；`F_GETFL` 不是 `O_RDONLY`；`rofd` 与 `tempfd` 不是同一 inode；封印不完整或不一致；可写别名未关闭或将被继承；FD 安装失败或安装后复验失败；Child 复验失败；试图用 `dup` 或封印代替独立 `open`。

**本项结论：** P1-01 在设计上关闭。FD 5 的 `O_RDONLY` 来自独立 OFD，而不是 `dup` 或 `F_SEAL_WRITE`。实现阶段必须用 OFD-* 在目标内核上证明，不是本轮已经验收。

---

## 3. P1-02 补齐 R14-LOCKDOWN 的进程级并发静止屏障

### 3.1 第十四轮在本项上的缺陷，以及必须撤回的主张

第十四轮正确地选定了选项（1）与选项（2）的合取，正确地撤回了 `FD_CLOEXEC` Worker 隔离，正确地要求关闭 PTR inode 的全部 FD（含 FD 4），并正确地要求 `munmap` 每一个可写 VMA 而不是只做 `mprotect` 下调。它的错误在于：把锁定程序写成官方主线程上的扫描、拆除映射与关闭 FD 的顺序，并以“此时进程内不得存在未授信 Worker，也不得存在未授信的、与锁定扫描并发的原生线程”作为前提，却没有给出可验证的进程级静止屏障。

该前提在 Node Child 中不成立。`exec node` 之后，即使应用或官方代码尚未创建 Worker，进程内通常已经存在 libuv 线程池、V8 辅助线程及其它 Node TCB 线程。这些线程与官方主线程共享 FD 表与地址空间，能够在扫描与关闭之间创建、复制、替换 FD，或建立新的映射。JavaScript 层锁、普通 mutex、或“Node 是单线程的 / 官方主 isolate 上顺序执行”的假设，都不是进程级静止证明，也不得被写成屏障。

因此，第十四轮 §1.5 的步骤顺序仍然是临界区**内部**的必要动作，但不是临界区已经免于并发破坏的证明。本轮撤回“仅凭该顺序即可开始扫描”的主张，并补上屏障、完成条件与失败关闭语义。选项（1）+（2）的选定边界、ISO-08 对 Worker / 无 `exec` 的 `fork` / `exec` 子进程的分组、以及锁定后允许创建 Worker 的前提（新线程不能再获得 PTR 可写能力），全部保持。不选择选项（3）。不把 `FD_CLOEXEC` 重新写成 Worker 隔离。

### 3.2 两条候选设计的评估

审查要求至少评估下列两条路径，选择一条能够实际证明的设计，否则把 P1-02 标为未解决。

**设计 I：在 `exec node` 之前的单线程官方跳板（或启动器本身）中完成最后的官方 PTR 写入与 R14-LOCKDOWN。** 若能在临界区证明 `/proc/self/task` 恰好只有一个 TID，则并发修改者集合为空，这是更强的内核可见条件。`exec node` 只发生在锁定成功之后；Node 内的 official-start 只复验锁定已经成立，并且不再做官方 PTR 写入（ISO-16）。

本轮**不选择**设计 I。理由不是它在工程上不可能，而是它与已锁定的协议身份合取不兼容，除非另案做一次明确的协议迁移：正常认领路径要求进程绑定、指定映像身份、**官方模块身份**、**官方启动路径身份**与其它资格均已成立之后，才允许认领 CAS 与最终发布 CAS。官方启动路径身份与 official-start 的同步加载返回，建立在 `exec node dist/official-start.js` 以及 Canonical 模块加载之后。把最后官方 PTR 写入前移到 `exec node` 之前，要么取消这些身份门禁，要么引入新的官方二进制、对该二进制做与路径（A）同等的认证，并把启动路径身份迁移过去。本轮不静默替换 official-start，不静默替换 FD 4，也不静默替换三个 `SCM_RIGHTS` FD。若未来审查明确批准这样的迁移 ADR，可以再评估设计 I；本文件不把它写成已经选定。

**设计 II：官方 PTR 写入仍然发生在 Node Child、在 Canonical 模块加载与既有身份合取成立之后；锁定临界区由内核强制屏障保护。** 本轮选定这一条。它保持已锁定的写入点与身份顺序，但必须诚实对待 Node TCB 线程已经存在、seccomp 不以 inode 为作用域、以及屏障安装之前已经在途的系统调用等残留。

### 3.3 锁定前的执行阶段

下列禁令在 R14-LOCKDOWN 成功之前一直有效，失败则不得承认生产身份：

- 禁止创建未授信 Node Worker Thread。
- 禁止创建未授信的原生线程（包括官方 addon 自己的工作线程、故意的 `clone` / `pthread_create`，以及会共享或复制可写 PTR FD / 可写映射的并行实体）。
- 禁止 `fork`、`clone`、`clone3`、`vfork` 或其它会复制相关 FD / 映射的执行路径（无 `exec` 的 `fork` 尤其不得在锁定前发生；`FD_CLOEXEC` 对它不适用）。
- Node 在 `exec` 之后已经存在的 TCB 线程不是“未授信 Worker”，但它们是 FD 表与 VMA 的并发修改者。官方代码不得把它们当作不存在；屏障必须使它们在临界区开始前停止相关操作。
- 谁有权创建线程：在锁定前，除 Node / 动态链接器 / 内核已经创建的 TCB 线程外，官方启动路径与官方 addon 不得再创建线程。该权限在锁定成功并完成第 3.6 节的后置状态之前不得恢复给应用代码。锁定失败则不得恢复，进程必须失败关闭。

官方主线程仍是执行认领 / 授权投毒 / 随后锁定的唯一官方写入线程。R14-LOCKDOWN 的位置保持第十四轮 §1.4：位于官方协议 PTR 写入已经完成之后，且位于任何未授信 Worker 创建、任何应用代码获得控制、任何 HELLO 被对端接受为生产、任何 SQL / Store / migration / journal recovery / `listen` 之前。锁定之后本进程禁止任何进一步的官方（W1）PTR 写入。

### 3.4 真正的进程级静止屏障

屏障在最后一次官方 PTR 写入成功之后、第十四轮 §1.5 的第 1 步（记录 FD 4 的 `st_dev` / `st_ino`）之前安装。只有屏障确认成功，才允许进入扫描。不得用 JS 锁、普通用户态 mutex、或单线程假设代替下列步骤。

**Q1. 阻止新线程与新的句柄复制原语。** 官方原生代码在官方主线程上：

1. 调用 `prctl(PR_SET_NO_NEW_PRIVS, 1)`。失败则失败关闭。该位一旦设置不得清除。
2. 以 `SECCOMP_FILTER_FLAG_TSYNC` 安装过滤器 `F_STOP_SPAWN`，至少拒绝：`clone`、`clone3`、`fork`、`vfork`、`pidfd_getfd`、`process_vm_writev`、`ptrace`、以及实现审查认为必须一并拒绝的、能在其它线程上复制或外泄 FD 的入口。`TSYNC` 失败（有线程无法同步到该过滤器）：失败关闭，不得开始扫描。
3. 若进程中存在 `io_uring` 实例（包括 `IORING_SETUP_SQPOLL`），必须在进入 Q2 之前证明它们已被取消、排空并禁用；若不能证明，失败关闭。不得假设 `SIGSTOP` 能覆盖内核侧 SQPOLL 对 FD 表的修改。

**Q2. 使已有线程停止相关操作，并确认它们已经到达屏障。**

1. 识别 `/proc/self/task` 中的全部 TID。除官方主线程外，每一个 TID 都是潜在的 FD / VMA 修改者，包括 Node TCB 线程。
2. 官方主线程向其它每一个 TID 发送 `SIGSTOP`（或经审查的等价停止），然后轮询 `/proc/<tid>/status` 的 `State`，直到全部为 `T`（stopped）或实现写明的等价已停止状态。
3. 完成条件：连续两次扫描得到相同的 TID 集合，且除官方主线程外全部为已停止状态。超时、出现无法读取的 TID、出现持续的不可中断睡眠（`D`）而不能进入 `T`、或 TID 集合在两次扫描间变化：失败关闭。
4. 残留（必须保持诚实）：在 `TSYNC` 或 `SIGSTOP` 之前已经进入内核的系统调用，可能在线程真正停止之前完成一次副作用。本设计依赖目标内核在系统调用返回路径上递送待处理的 `SIGSTOP`、从而不让该线程在用户态再发起新的相关调用。这不是对一切内核工作队列或 `io_uring` 的形式化证明；因此 Q1 对 `io_uring` 采取失败关闭，并且临界区结束时必须做双扫描，直到 FD 表与 PTR VMA 稳定。不得把该残留写成已经消失。

不得依赖独立于本进程的第二个启动器在此时“远程”修改本进程 FD 表。启动器在允许 `exec` 之后关闭自己的可写 PTR FD，这一第十四轮要求保持，与本屏障不是同一件事。本屏障发生在已经 `exec` 的 Node Child 内，由已经认证的官方原生代码执行。

**Q3. 临界区。** 仅当 Q1 与 Q2 均确认成功后，才允许执行第十四轮 §1.5 的锁定程序，并作如下加强：

1. 以 `fstat` 记录 PTR memfd（当前 FD 4）的 `st_dev` / `st_ino`。若 FD 4 已缺失或不是该登记对象，锁定失败，失败关闭。
2. 经 `open("/proc/self/fd/4", O_RDONLY | O_CLOEXEC)` 取得新的只读 OFD，并 `mmap(..., PROT_READ, MAP_SHARED, ...)` 得到官方观察映射 `M_ro`。对该只读 OFD 必须核验 `F_GETFL` 的 `O_ACCMODE` 为 `O_RDONLY`（与第 2 节同一原则）。任一步失败，锁定失败。
3. 解析 `/proc/self/maps`，对 PTR inode 上一切可写 VMA、以及一切不是 `M_ro` 的该 inode VMA 执行 `munmap`。不得只做 `mprotect(PROT_READ)` 而留下 RDWR 支持的 VMA。
4. 扫描 `/proc/self/fd`，关闭所有 `st_dev` / `st_ino` 匹配的 FD，包括原 FD 4、第 2 步的只读 FD、以及任何隐藏编号。ADR-BA-26 的有限度生命周期修订保持：登记源对象不变，锁定后不得再按 FD 4 打开。
5. **双扫描直到稳定：** 再次扫描 `/proc/self/fd` 与 `/proc/self/maps`，记录结果；再扫描一次，两次结果必须一致，并且同时满足：没有任何仍打开的匹配 FD；没有任何权限含 `w` 的匹配 VMA；残留 VMA（若有）必须是 `r--s` 或等价的只读共享映射；其后对 `M_ro` 做 `mprotect(PROT_WRITE)` 必须失败。任一不成立或两次扫描不一致：失败关闭，不得进入生产，不得创建 Worker。
6. 设置进程内的“锁定已完成”顺序标志。该标志不是共享信任根，不是第二发布字，也不得被 JS 或未授信代码改写为授权依据。锁定之后，官方 C API 必须拒绝一切 W1 PTR 写入。

在临界区期间，官方主线程为了完成上述步骤可以执行必要的 `open` / `mmap` / `munmap` / `close`。其它 TID 必须保持停止。任何无法确认的 FD、映射或线程状态都必须失败关闭。

### 3.5 屏障后的状态

Q3 成功后：

1. 官方主线程将其余 TID `SIGCONT`。
2. 线程创建权限可以受控恢复：允许 Node TCB 线程继续运行，也允许在锁定成功之后创建未授信 Worker，前提是第十四轮 §1.6 的再获取路径按测试失败。新线程不能再获得 PTR 可写能力，因为该 inode 已无打开 FD，残留映射由 `O_RDONLY` OFD 支持且为 `PROT_READ`，按名再打开未链接 memfd 不应成功，`mprotect(PROT_WRITE)` 应得 `EACCES`。
3. `F_STOP_SPAWN` 在锁定成功后可以替换为较宽松的过滤器，以便 Node 继续运行（允许 `clone` / `open` / `mmap` 等）。不得在存在未授信 Worker 或已恢复线程创建之后，重新打开 PTR 可写 FD 或重建可写映射。`PR_SET_NO_NEW_PRIVS` 保持。本轮不把永久拒绝一切 `clone` 写成必选，因为那会把锁定后的合法 Worker 与 Node TCB 行为一并禁止；可写能力的撤销证明靠的是锁定后的对象状态，而不是靠“从此永远不能创建线程”。
4. 未授信原生 addon、锁定后的 `fork` / `exec` 仍按第十四轮权限矩阵与 ISO-08 分组约束。`FD_CLOEXEC` 只对 `exec` 子进程有意义，不是 Worker 隔离。
5. **锁定失败后的进程不得继续建立 Production Identity。** 不得发送被接受的 HELLO，不得 SQL / Store / migration / journal recovery / `listen`。不得在屏障失败、超时或状态不完整之后“尽力而为”地继续运行生产路径。若认领 CAS 尚未发生，不得为了“封口”而在未满足投毒授权条件时投毒。默认是失败关闭并退出生产启动。

seccomp 不以 inode 为作用域：它不能表达“允许 `open`，但不得打开 PTR inode 的可写别名”。这是把可写能力撤销放在锁定后对象状态上、而不是放在永久 seccomp 规则上的原因，必须在测试中直接攻击再获取路径（BAR-05、ISO-14、ISO-17），而不是只断言过滤器存在。

### 3.6 本项的 fail-closed 条件、残留与设计级结论

失败关闭至少包括：`PR_SET_NO_NEW_PRIVS` 失败；`TSYNC` 失败；存在无法排空的 `io_uring`；无法确认全部其它 TID 已停止；屏障超时；临界区中 FD / VMA / 线程状态无法确认或双扫描不稳定；第十四轮 §1.5 任一步失败；锁定后仍存在可写 FD 或可写 VMA；锁定失败后仍继续生产路径。

必须保持诚实的残留：

- 屏障安装之前已经在途的系统调用可能完成一次副作用；双扫描用于发现由此造成的不稳定状态，不能声称在途副作用从未发生。
- Node TCB 线程在 `exec node` 之后已经存在；本设计停止它们，而不是假装进程只有一个线程。
- seccomp 不以 inode 为作用域。
- 锁定前已经加载的同进程恶意原生代码（W5）若已把可写句柄送出进程，本屏障不能收回。路径（A）与本轮闭包认证用于阻止未认证映像在锁定前运行；已认证官方代码属于 TCB，必须不实施这类外泄。
- 特权跟踪器与未缩小模型下的同 UID `pidfd_getfd` 保持第十四轮的 TCB / 方案 L 边界。

**本项结论：** P1-02 在设计上为**有条件关闭，带具名残留**。选定设计 II，拒绝在本轮采用会重开官方启动路径身份的设计 I。实现阶段必须用 BAR-* 与修订后的 ISO-13～17 在目标内核与目标 Node 上证明屏障的完成条件，不是本轮已经验收。若目标内核上 `TSYNC`、`SIGSTOP` 至 `State:T`、或 `io_uring` 排空无法按本节证明，P1-02 必须被重新标为未解决，不得退回 JS 锁或“主线程顺序执行”。

---

## 4. P2-01 审计元数据订正

第十四轮文首与第 13 节把当时的工作区 HEAD 写成 `21cea961dd6eaa7638282707556766c7992b3cd8`，并把第十四轮文档写成“只存在于本地工作区、本轮不创建提交”。这些句子在该文档被作为 `948ef61c5d197d3f7e454ae91d5ff238edb31cff` 推送到未合并的 PR #2 之后已经过期。本轮不复制这些过期描述，也不把第十三轮文档（r1-r12）误写成已经上传。

本轮撰写时独立核验、可引用的事实如下。核验命令包括：`git status`、`git log`、`git rev-parse`、`git merge-base`、`gh pr view 2`、`gh pr view 1`、`gh pr checks 2`、`gh run list`（含按分支与按 `948ef61` 过滤）、以及读取 `.github/workflows/ci.yml`。时间以 Asia/Shanghai（UTC+8）为准。无法独立核验的项明确标记 UNVERIFIED，不得推断。

| 项 | 可核验事实 | 备注 |
|---|---|---|
| 仓库 | `https://github.com/flykingvip-cloud/cogniweave` | 已核对本工作区 `origin` |
| PR 编号 | #2 | `https://github.com/flykingvip-cloud/cogniweave/pull/2` |
| PR 状态 | OPEN，非 draft，未合并 | `state=OPEN`，`isDraft=false` |
| 可合并性 | MERGEABLE，`mergeStateStatus=CLEAN` | 这不是审查批准，也不是允许合并的授权 |
| 审查结论 | 空 | `reviewDecision` 为空；不得写成已批准 |
| PR 头提交 | `948ef61c5d197d3f7e454ae91d5ff238edb31cff` | 第十四轮文档提交，说明为 `docs: add R5-B-R1-R13 worker FD and preload image auth`；提交时间为 2026-11-29 18:54:18 +0800；只改该一篇文档 |
| 头提交之父 | `21cea961dd6eaa7638282707556766c7992b3cd8` | 第十二轮文档提交，不是当前 HEAD |
| PR 基分支 | `cw-09-01-canonical-scope-auth` @ `8c758b9207289f7fd4338ffda004bbd44da03857` | `baseRefOid` 与本地 `origin/cw-09-01-canonical-scope-auth` 一致 |
| 工作分支 | `cw-09-02-trusted-actor-binding` | 与 `origin` 同步于 `948ef61` |
| 对比 `origin/main` 的基准 SHA | `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91` | 与 `git merge-base HEAD origin/main` 一致 |
| 运行时 / 实现 tip | `42a387a02b6be81c9ccee863ec3df60184805a9d` | 其后直至 PR 头均为文档-only 提交 |
| 本文件对应 commit | 无 | 撰写时本文件是尚未提交、尚未推送的新本地文件。不编造未来 SHA |
| 第十四轮文档 | 已提交并已推送到 PR #2 头 | 不得再写成 local-only |
| 第十三轮文档 r1-r12 | 仍为本地未跟踪，从未上传 | 本轮不碰 |
| leftover r1-r1 | 仍为本地未跟踪 | 本轮不碰 |
| PR #1 | 仍为 OPEN、未合并 | 头为 `8c758b9207289f7fd4338ffda004bbd44da03857`，基为 `main` @ `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`。此项只作基线交叉核对 |
| CI / Workflow Runs | **对本 PR 头 / 本分支：无 Run，UNVERIFIED** | `gh pr view 2` 的 `statusCheckRollup` 为空；`gh pr checks 2` 报告该分支没有 checks；`gh run list --branch cw-09-02-trusted-actor-binding` 与 `gh run list --commit 948ef61...` 均无结果。`.github/workflows/ci.yml` 只在 `push` / `pull_request` 到 **`main`** 时触发，因此针对 `cw-09-01-canonical-scope-auth` 的 PR #2 不会由该工作流自动产生检查。历史上存在针对 `main`（含 `4d71354`）以及 PR #1（含 `8c758b9`）的成功 CI Run，那些结果**不是**本 PR 头的 CI，不得借用为“本分支已通过” |
| 本轮是否运行测试 | 否 | 只撰写测试设计，不得写成已通过 |

OpenBot 先前已锁定 main 基线、以及 Knowledge SDK 的 `origin/main`：本轮在 **cogniweave 本仓库对象库**中未能独立见到第十四轮记录的那些外部对象，且本轮未对外部远程执行 fetch，故这两项标记为 **UNVERIFIED**，不以第十四轮文本为核验。

完整清单与前序文档哈希见第 14 节。

---

## 5. 保持的协议、有限度 ABI 说明（无静默替换）

本轮不重开第九轮第 3 节的协议状态定义、方案 B、封印方案 A、`AUTHORITY_INSTANCE_BOUND`、`COMMITTED_UNCONSUMED` 或规范私有快照。打包发布字、最终发布点、正常认领与失败投毒分离、非官方 addon 不得投毒、进程绑定先于任何协议 PTR 写入、permit 消费是唯一 `claim_word` 的成功 CAS，全部保持。不替换 FD 4，不改变 AUTHORITY 三个 `SCM_RIGHTS` FD（启动器 `pidfd`、互斥量 memfd、元数据 memfd），不把 pinned / 封印模块 FD 放入 `SCM_RIGHTS`。协议 FD 编号 3 保持原约定，不得由环境变量选择。R14-LOCKDOWN 的位置、锁定后禁止官方 PTR 写入、Worker 边界（1）+（2）而不是（3）、以及 `FD_CLOEXEC` 不是 Worker 隔离，全部保持；本轮只补屏障。

232–255 仍为保留零：该区间只有 24 字节，不足以放下未截断的 SHA-256，本轮继续拒绝为此截断内容认证摘要。`expected_module_content_sha256` 仍位于 384–415，全零非法。`claim_word` 仍在偏移 256，本轮不移动它。416–511 与 512–4095 必须全零。

### 5.1 FD 5、192–231 与加载路径的有限度修订

- FD 5 仍是代码常量规定的固定继承编号，不得由 `process.env` 或 argv 选择，不得抢占 FD 4。
- **有限度程序修订：** FD 5 必须是第 2 节建立的、指向已封印官方快照 memfd 的独立 `O_RDONLY` OFD，而不是 `memfd_create` 返回的 `O_RDWR` OFD，也不是对后者的 `dup`。内涵“内容已冻结的封印快照”保持，但访问模式必须可被 `F_GETFL` 证明为 `O_RDONLY`。
- 192–207 与 208–231 保持第十四轮的偏移、宽度与比较对象（该封印快照的 `fstat`，不是源路径文件）。size / mtime 仍是辅助探测，不是内容完整性。
- **有限度加载路径修订：** 官方 `dlopen` 的路径是第 1.7 节的只读暂存官方文件，而不是 `dlopen("/proc/self/fd/5")`。FD 5 仍必须被继承并按第 2.4 节复验，因为它是快照内容完整性与绑定头核对的对象；暂存文件的 inode 用于加载后已映射身份比较。若审查拒绝暂存绑定机制，P0-01 不得在缺少经批准的等价绑定方式时被宣称关闭，也不得悄悄改回对未钉死路径文件或单独对 memfd 路径的 `dlopen` 并声称依赖闭包已绑定。
- 若第十三轮 / 第十四轮的 FD 5 增补在审查中被拒绝，指定映像身份与路径（A）不得改回“按路径再打开 + inode 比较”并声称 TOCTOU 或构造器隔离已闭合。不得在拒绝该增补的同时声称 P0-01 或历史 P1-01（无特权已映射身份）已关闭。

布局表保持第十四轮 §4.2，本轮不新增绑定头字段。暂存官方文件的 `st_dev` / `st_ino` 不写入 PTR 头，只保存在启动器与 Child 的进程私有状态中。迁移影响与回滚边界保持第十四轮：若 384–415 增补被拒绝，不得把摘要截断后塞进 232–255 并声称与本轮等效。互斥量 memfd 继续封印方案 A。本轮仍拒绝为了隔离而对 PTR 施加 `F_SEAL_WRITE` 或事后追加 `F_SEAL_FUTURE_WRITE`。三条 memfd 仍不得共享锁字、认领字或提交状态字。映像快照 memfd 的写封印不得被复制到 PTR memfd 上。

---

## 6. 更新后的源码变更矩阵（仍只是设计）

下表是获批并获得**单独实现授权**之后才允许修改的范围。本轮不实施。它以第十四轮 §5 为底本，只增加本轮订正所要求的差额。未列出的先前行仍然有效。行号均相对于运行时 tip `42a387a02b6be81c9ccee863ec3df60184805a9d`。

| 位置 | 第十四轮要求（保持，除非下文明示修订） | 本轮增补或修订 | 对应问题 |
|---|---|---|---|
| `native/cw-launcher`（新） | 按第十四轮把官方映像拷贝进封印 memfd，比较构建期嵌入 SHA-256，写入 384–415 与快照 `fstat` 字段，继承的 FD 5 为该封印快照 | 按第 2 节建立独立只读 OFD 并安装为 FD 5，关闭全部可写别名；按第 1 节做数据平面闭包解析与对象认证；持有并认证 TCB 清单；建立私有只读暂存挂载，复哈希后在该命名空间 `exec`；无法绑定则拒绝 `exec`。不得 `dup2(tempfd, 5)` | P0-01，P1-01 |
| `native/cw-commit-authority`（新） | 在 `dlopen` 前再哈希与封印核对；`dlopen("/proc/self/fd/5")`；无特权已映射核验比较 FD 5 inode；按第十四轮 §1.4–1.5 实施 R14-LOCKDOWN | **撤回“`dlopen("/proc/self/fd/5")` 作为依赖绑定加载”。** 复验 FD 5 的 `O_ACCMODE`、封印与可写别名；复检 `LD_*` 与 `/etc/ld.so.preload`；核验暂存只读性与摘要、已映射 TCB inode；只对暂存官方路径 `dlopen`；已映射官方 inode 与暂存官方 FD 比较。锁定前按第 3 节安装屏障，确认静止后才扫描；双扫描至稳定；锁定失败不得进入生产 | P0-01，P1-01，P1-02 |
| `src/official-start.ts`（新） | 在 R14-LOCKDOWN 成功之前禁止创建未授信 Worker 与未授信 `fork` | 保持；并在任何 `process.dlopen` 之前触发上述 Child 侧闭包与 FD 5 复验。不得把 JS 锁写成屏障 | P0-01，P1-02 |
| 并发读者路径 | 锁定之后本进程读者只能使用保留的只读映射 | 保持。建立 `M_ro` 的只读 OFD 必须通过 `F_GETFL` 核验 | P1-01，P1-02 |
| `src/auth/process-trust.ts` 第 356 行；`src/auth/production-bootstrap.ts` 第 431–436 行 | 继续不得把冻结环境声明写成生产建立；该源码级 P0 必须在获批实现中单独拆除 | 无本轮额外豁免；第十五轮文档不能修复它 | 既有源码缺口 |
| 构建系统（获批后） | 嵌入官方 Child N-API 的 SHA-256；ISO / IMG / SHATOM 门禁 | 另须嵌入或认证 TCB 对象清单与独特非 TCB 依赖摘要；官方映像必须满足第 1.3 节 RPATH / RUNPATH 策略；加入 DEP-*、OFD-*、BAR-* | P0-01，P1-01，P1-02 |
| `src/errors.ts` | 第十四轮已列错误码 | 至少再增加：`ptr_image_closure_unauthenticated`、`ptr_image_rpath_policy_violated`、`ptr_image_loader_entry_forbidden`、`ptr_image_staging_bind_failed`、`ptr_image_tcb_inode_mismatch`、`ptr_fd5_ofd_not_rdonly`、`ptr_fd5_writable_alias_exists`、`ptr_lockdown_barrier_failed`、`ptr_lockdown_not_quiescent`。第十四轮的 `ptr_image_dtneeded_not_allowlisted` 不得再被实现成“SONAME 在清单内即通过”。不得增加“因此允许原始写入”“绑定失败因而投毒”或“身份失败但允许加载”一类错误码 | 可审计失败 |
| 测试与构建门禁 | 第十四轮已列套件 | 按第 7 节增加 DEP / OFD / BAR，并修订 IMG-01～10、ISO-13～17、I-20 / I-23 / I-24 | 测试矩阵 |
| 部署控制面 | 落实 P0-01-TM-13 | 保持；另须提供启动器建立私有只读暂存挂载所需的受控能力或预先准备的命名空间，且不得把 `CAP_SYS_ADMIN` 授予长期运行的 Node Child 作为默认路径。缺少绑定机制则不得启用生产 | P0-01 |

第七轮至第十四轮的禁止项全部保持。本轮不新增任何公开生产信任建立能力。`COMMITTED_UNCONSUMED` 以及任何“事实 A 已立但未 `PRODUCTION_ACTIVE`”的状态，对公开 `bootstrapProductionTrustedRuntime()` 必须是拒绝。本文件不授权生产切流。工作区相对 `948ef61` 只应增加本文件（以及既有未跟踪的第十三轮文档与 r1-r1 残留），并且本文件本轮不得被提交。

---

## 7. 修订后的确定性测试矩阵

测试在本轮只是设计，不得在本轮作为可执行代码落地，也不得写成已经通过的结果。它们必须使用显式屏障与可控故障注入，不得依赖 sleep、随机调度，也不得只检查返回错误而不检查副作用。每一条拒绝路径都必须断言：没有 HELLO 成功，没有 Production Identity，没有 SQL 连接，没有持久 Store，没有 migration，没有 journal recovery，没有 listen。

测试必须区分三个层次，不得混写期望：

- **设计级测试：** 协议顺序、状态机、失败关闭语义、以及“何种实现构成协议违规”的判定。可以在获批后用夹具或模型检查执行，但本轮只给设计。
- **Linux 集成测试：** 在官方支持范围的内核与 glibc 上，对真实 FD / OFD / 封印 / 挂载 / seccomp / `/proc/self/task` 行为做确定性验证。
- **目标部署环境验证：** 在实际生产镜像、服务账户、控制面前置条件与未授予额外能力的情况下，证明绑定机制与无特权路径可走通。缺少绑定机制必须失败关闭，而不是跳过。

第十二轮 §7 的既有套件、CLAIM-*、BID-*、TOCTOU-*、PTRF-*、PUB-*、POISON-*、ATOM-*、SNAP-*、BIND-*、PERMIT-*、READER-*、SHATOM-01～05，第十三轮 ISO-01～07、ISO-09～12，第十四轮修订后的 ISO-08、ISO-13～17、IMG-01～10，以及既有 MM / REG / CONS / SC-R8 编号全部保留，并按本轮语义理解。SHATOM-06～08 保持为实现对跨 exec 原子 ABI 的实现阶段门禁，必须在真实原生实现上于 amd64 与 arm64 运行，不得用单进程线程测试代替，也不得把 ISO C11 写成无条件跨进程保证。BIND-05 的配置标注保持。第十四轮作者探测不是这些用例已经通过。

### 7.1 修订 ISO-08、ISO-13～17：屏障是锁定扫描的前提

ISO-08 继续区分 Node Worker Thread、无 `exec` 的 `fork` 子进程、以及 `exec` 子进程；`FD_CLOEXEC` 不得作为 Worker 组的通过条件。ISO-13～17 的场景保持第十四轮，并增加：任何“锁定前 / 锁定中”夹具若在屏障确认之前就开始扫描或关闭 FD，必须被判定为协议违规。ISO-15（锁定前创建未授信 Worker）保持失败关闭。ISO-16（锁定后官方 PTR 写入必须被拒绝）保持。ISO-14 / ISO-17（锁定后再获取）保持，并与 BAR-05 交叉。

### 7.2 修订 IMG-*：加载绑定到暂存对象，而不是 memfd 路径或 SONAME 清单

| ID | 修订要点 |
|---|---|
| IMG-01 / IMG-02 | 启动器认证并暂存之后，源路径替换或同 inode 原地改写不得成为执行对象。Child 执行的是暂存官方文件，其内容必须与 FD 5 / 嵌入摘要一致。不得再把通过条件写成 `dlopen("/proc/self/fd/5")` 单独已经绑定依赖 |
| IMG-03 | 已映射官方对象必须与**暂存官方 FD** 的 inode 一致，而不是与 FD 5 memfd inode 一致。二者本就不同 inode。负向夹具若让链接器映射另一 inode，指定映像身份失败 |
| IMG-04 | 保持：经 `readlink` 再按路径 `dlopen` 是协议违规 |
| IMG-05 / IMG-06 | 保持，核验路径包含 FD 5 摘要、暂存 inode、无特权 `maps`，而不是默认 `map_files` |
| IMG-07 | 保持并扩展：未通过闭包认证（含依赖）的映像，其构造器不得被官方加载路径触发 |
| IMG-08 | 保持：先哈希再 `dlopen` 未封印 / 未绑定 FD 不是路径（A） |
| IMG-09 | **撤回“`DT_NEEDED` 落在 SONAME 清单内即通过”。** 改为：SONAME 在分类清单内但对象身份或摘要不匹配、或搜索路径违规、或存在审计标记，均必须在 `dlopen` 前失败关闭。细节由 DEP-* 覆盖 |
| IMG-10 | 保持无特权默认路径；已映射官方 inode 的比较对象改为暂存官方 FD。另增：已映射系统 TCB inode 必须与认证 FD 一致 |

### 7.3 新增 DEP-*：依赖闭包（设计 / Linux 集成 / 部署验证按行标注）

| ID | 层次 | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|---|
| DEP-01 | Linux 集成 | `DT_RPATH` / `DT_RUNPATH` 指向应用可写目录 | 构造一份摘要否则可匹配、但 `DT_RPATH` 或 `DT_RUNPATH` 含 `/tmp`、cwd 或包内容目录的官方映像或依赖。官方路径必须在数据平面解析阶段拒绝 | 不得 `dlopen`，不得 `exec`（若启动器已发现）或 Child 必须在加载前失败关闭 | 该映像及其依赖构造器不得运行；无生产副作用 |
| DEP-02 | Linux 集成 | 相同 SONAME、不同实际对象身份 | 在应用可写目录放置与系统 TCB 同 SONAME 但不同摘要 / inode 的对象，并构造会搜索到该目录的非法 RUNPATH 或违规实现。另测：清单中的受信路径对象与已映射对象 inode 不一致 | 只比较 SONAME 的实现是协议违规。官方实现必须拒绝未认证对象，必须比较 inode 与摘要 | 未认证对象的构造器不得运行；无生产副作用 |
| DEP-03 | Linux 集成 | `DT_AUDIT` / `DT_DEPAUDIT` 与环境加载入口 | 分别夹具：闭包对象带 `DT_AUDIT` 或 `DT_DEPAUDIT`；`LD_PRELOAD` / `LD_AUDIT` / `LD_LIBRARY_PATH` 在 `exec` 后仍存在；`/etc/ld.so.preload` 含未认证对象 | 均失败关闭，不得加载 | 审计库或预加载库的构造器不得由官方路径引入；无生产副作用 |
| DEP-04 | Linux 集成 | 递归依赖中存在未认证对象 | 官方映像的直接 `DT_NEEDED` 都是清单内名称，但某一递归依赖未在清单中、无嵌入摘要、或无法打开认证 | 必须在 `dlopen` 前失败关闭，不得只检查直接 `DT_NEEDED` | 未认证依赖构造器不得运行 |
| DEP-05 | Linux 集成 | 依赖对象在验证与加载之间被替换 | 启动器已对某 FD 认证后，替换受信路径上的文件（不同 inode 或同 inode 改写）。官方加载必须绑定已认证 FD / 暂存副本，而不是新字节；若绑定失败必须失败关闭，不得加载替换后的对象 | 执行对象必须仍是已认证字节，或整个启动失败关闭 | 替换后的未认证字节不得被官方 `dlopen` |
| DEP-06 | 目标部署 | 无法建立私有只读暂存挂载 | 在缺少 `unshare` / 只读重新挂载能力、且控制面未预准备命名空间的账户下启动 | 必须失败关闭，不得退回路径 `dlopen` | 无生产身份，无所列副作用 |
| DEP-07 | Linux 集成 | 已映射 TCB inode 与认证 FD 不一致 | 夹具使已映射 libc（或清单内其它已映射对象）的 inode 与启动器认证的受信路径对象不同 | 失败关闭，不得加载官方 `.node`。SONAME 匹配不是通过条件 | 无生产副作用 |

### 7.4 新增 OFD-*：FD 5 独立只读 OFD

| ID | 层次 | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|---|
| OFD-01 | Linux 集成 | FD 5 仍为 `O_RDWR` | 负向夹具把 `tempfd` `dup2` 到 5，或封印后不建立新 OFD。Child 或启动器出口核验读取 `F_GETFL` | 官方实现必须拒绝 `exec` 或 Child 必须在复验时失败关闭。不得以封印导致写入失败作为通过条件 | 不得 `dlopen`，无生产副作用 |
| OFD-02 | Linux 集成 | FD 5 与临时 memfd 不是同一 inode | 夹具让 `rofd` 指向另一个文件或另一个 memfd | 必须失败关闭，不得安装为 FD 5，不得 `exec` | 无错误快照的加载 |
| OFD-03 | Linux 集成 | 封印不完整 | 缺少 `F_SEAL_WRITE` 或其它必需封印，或 `F_GET_SEALS` 在 `rofd` 与 `tempfd` 上不一致 | 失败关闭 | 不得交付 FD 5 |
| OFD-04 | Linux 集成 | 可写别名未关闭 | 启动器留下 `tempfd` 或其它 `O_RDWR` 别名并使其跨越 `exec` | Child 复验必须失败关闭。官方实现的启动器出口扫描本应已经拒绝 `exec` | Child 不得使用可写 FD 5 / 可写别名加载 |
| OFD-05 | Linux 集成 | Child 端复验失败 | 分别破坏访问模式、inode 字段、封印、384–415 摘要或发现可写别名 | 不得 `dlopen`，不得认领，不得投毒 | 无所列副作用 |
| OFD-06 | 设计级 | `/proc/self/fd` 不可用或权限不足 | 夹具使独立 `open` 失败 | 必须失败关闭，不得改用 `dup` 作为回退 | 不得 `exec` 或不得加载 |

### 7.5 新增 BAR-*：lockdown 静止屏障

| ID | 层次 | 场景 | 关键步骤（确定性） | 期望授权结果 | 期望副作用 |
|---|---|---|---|---|---|
| BAR-01 | Linux 集成 | 锁定扫描期间并发创建 FD | 在未安装屏障的负向夹具中，辅助线程在扫描与关闭之间 `dup` / 再打开 PTR FD。正向实现必须先完成 Q1/Q2 | 负向夹具必须被判定为协议违规，且应能演示竞态使可写别名逃过单次扫描。官方实现在屏障确认前不得扫描；屏障下该并发创建不得发生，若发生则双扫描失败并失败关闭 | 无生产身份 |
| BAR-02 | Linux 集成 | 锁定期间并发 `mmap` / `mprotect` | 类似 BAR-01，辅助线程在拆除映射期间重建可写映射 | 同上。官方实现必须在其它 TID 已停止后才 `munmap`，并以双扫描证明没有可写 VMA 残留 | 无生产身份 |
| BAR-03 | Linux 集成 | 禁止阶段尝试启动 Worker / 未授信原生线程 / `fork` | 显式屏障停在锁定前，故意创建这些实体 | 生产路径失败关闭（与 ISO-08 / ISO-15 交叉）。`FD_CLOEXEC` 不是通过条件 | 若观察到原始写入，必须记录为门禁失败场景，不得当成生产通过 |
| BAR-04 | Linux 集成 | 屏障无法确认全部线程已静止 | 夹具使某一 TID 无法进入 `State:T`、`TSYNC` 失败、或伪造超时 | 必须失败关闭，不得开始扫描，不得进入生产 | 无所列副作用 |
| BAR-05 | Linux 集成 | 屏障完成后尝试重新获得 PTR 可写能力 | 锁定成功并允许创建 Worker 之后，从 Worker 或新线程尝试第十四轮 §1.6 的再获取路径，以及新建 `mmap` / `mprotect` / 再打开 | 这些路径必须失败，且不得改写 `claim_word`。不得只断言返回错误 | 无被接受的 HELLO / 生产身份 / SQL / Store / listen |
| BAR-06 | Linux 集成 | 锁定失败后仍继续生产路径 | 夹具使双扫描失败或屏障失败，但继续发送 HELLO / 建立身份 | 必须被判定为协议违规；官方实现不得继续 | 无所列副作用 |

### 7.6 启动器 / Child 在各协议阶段异常退出，以及资源耗尽

必须覆盖至少下列阶段的异常退出、信号终止、以及 FD / 内存 / 挂载资源耗尽：启动器打开官方源失败；拷贝或封印失败；独立只读 OFD 建立失败；闭包认证失败；暂存或只读重新挂载失败；`exec` 前崩溃；`exec` 后、Child 复验前退出；`dlopen` 前失败；认领 CAS 前退出；认领中退出；投毒路径退出；屏障安装中退出；临界区中退出；锁定后、HELLO 前退出。每一路径都必须断言：没有被接受的生产身份与所列副作用；不得留下可被后继进程误用的可写 PTR FD 约定；启动器异常退出不得把未封印或可写快照 memfd 交给 Child。资源耗尽（FD 用尽、tmpfs 写满、`unshare` 失败）一律失败关闭，不得降级到未绑定加载。

SHATOM-06～08 的场景、步骤与期望保持第十四轮 / 第十三轮，仍不是本轮已经证明的性质。

---

## 8. 仍未解决的风险、部署前提与不支持的平台

第十四轮 §7 第 1–41 项，除被本轮明确修订者外全部保留。下列各项是必须保持诚实的补充或改写，不得把它们写成已经消失。

1. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。**
2. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有足以使自己成为启动器 UID 的能力的攻击者，超出普通应用模型。**
3. **真实 OpenBot Trusted Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**，并且在当前源码中是硬编码缺失 / 必须硬失败。本轮不把它们换成可运行默认值，也不得因文档订正声称已经证明真实集成。
4. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。
5. **本协议绑定 Linux 同一 PID 命名空间与所列原语、指定 glibc 2.30+ 与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。不支持的平台明确包括：非 Linux；非 amd64 / 非 arm64；musl 及其它非 glibc；不同 PID 命名空间之间的 PTR 共享；Linux 5.3 以下；未经门禁的编译器 / 构建配置。
6. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。**
7. **事实 B 不可证明。**
8. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。**
9. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在“先连接 Postgres 再因 Provider 缺失失败”的缺口，获批实现必须先关掉它。
10. **官方启动器与健壮互斥量的用户态发出方式是获批后的实现任务。**
11. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭。
12. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。**
13. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖 PTR memfd 与原子发布字真正落地。**
14. **封印方案 A 之下，互斥量 memfd 与 PTR memfd 都没有内容完整性封印。** 映像快照 memfd 的写封印不得被说成 PTR 也已被写封印。
15. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。**
16. **本文件与第十四轮至第七轮文件均未经独立审查批准，也未获得实现授权。** 当前运行时 tip `42a387a` 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。公开 `bootstrapProductionTrustedRuntime()` 仍可触发 `applyOfficialProductionTrustEstablishment()`；`process-trust.ts` 仍可基于模块加载前环境声明建立 production trust。
17. **同 UID `pidfd_getfd(2)`（或 `/proc/<pid>/fd` 同类通道）在未缩小威胁模型下仍未整体闭合。** 方案 L / P0-01-TM-13 保持。本轮屏障关闭的是本进程内锁定临界区的并发修改窗口，不是把未缩小模型写成已经整体闭合。
18. **精确匹配的配套 Build ID、glibc 版本字符串与 `sizeof` 仍不是内部 mutex 布局的形式化证明。**
19. **固定 FD 4 与固定 FD 5 都是与已锁定 FD 3 同类的实现约定。** 锁定之后 FD 4 被官方故意关闭，不属于相容性失败，但此后不得把占用编号 4 的其它 FD 重新解释为登记 FD。
20. **Worker 与主 isolate 的识别依赖 N-API 实例数据 / isolate cookie 在获批实现中被正确保存。** JS `isMainThread` 可被桩掉，不得作为唯一检查。
21. **`gettid() == getpid()` 只排除 Worker 线程，不能认证官方 addon。**
22. **P1-03：`st_size` / `st_mtim` 仍只是辅助探测，不是内容完整性。**
23. **原子认领字不提供 owner-death 后的锁恢复。**
24. **构建清单、官方映像 SHA-256 嵌入、以及本轮要求的 TCB 对象清单完整性，取决于获批后的构建系统与部署信任根。** TCB 清单被替换属于信任根失陷。
25. **start-path permit 不能阻止一份已经获得可写映射的恶意原生模块改写发布字。**
26. **规范私有快照不能防御同进程恶意原生代码扫描堆并改写闭包中的字节与摘要。**
27. **lock-free 门禁证明的是一次官方构建，不是对未来每一种编译器、libc 或构建配置的无条件保证。** 跨进程可见性依赖实现契约，不是 ISO C11 的无条件保证。历史编号 P1-02（跨 exec 原子 ABI）仍待 SHATOM-06～08 在真实原生实现与两种架构上证明。
28. **Build ID 不匹配时，官方模块身份无法成立。**
29. **预加载认证失败或指定映像身份失败时，`claim_word` 可能仍为 `PUB_UNCLAIMED`。**
30. **并发读者不能观察“官方初始化是否已经返回”。**
31. **同进程恶意原生代码在锁定前改写发布字或外泄可写句柄（W5）仍未闭合。**
32. **post-exec dumpable 重置窗口** 保持第十四轮说明。锁定不能收回已经复制到进程外的 FD。
33. **无 `exec` 的 `fork` 不受 `FD_CLOEXEC` 保护。** 锁定前必须禁止；官方实现顺序不是对任意后续原生 `fork` 的内核禁止。屏障在锁定临界区拒绝新的 `fork` / `clone`，锁定成功后的策略见第 3.5 节。
34. **目标 Node 对暂存路径执行 `process.dlopen`、以及目标 glibc 在第 1.3 / 1.7 节约束下是否只会打开已认证对象，必须在实现阶段于官方支持范围确认。** 不得把第十四轮对 `/proc/self/fd/N` 的探测外推为本轮暂存绑定已经在全部支持范围成立。若不能绑定，P0-01 必须改标未解决，不得悄悄改回未钉死的路径加载。
35. **P0-01-TM-13 的部署前提保持。** 这些前提不解决 Worker 共享表问题，也不自动提供私有只读暂存挂载。
36. **R14-LOCKDOWN 之后本进程不得再做官方 PTR 写入。** 若未来协议需要此类写入，必须另提 ADR，不得在存在未授信 Worker 的情况下重建可写映射。
37. **路径（A）仍不认证内核，也不把 Node / 动态链接器在官方 `dlopen` 之前已经执行的代码当成“尚未运行”。** 惰性 NSS / 区域 / iconv 插件不是预加载闭包成员，除非它们出现在 `DT_NEEDED` 或 `/etc/ld.so.preload` 中。官方实现在锁定前不得主动触发这类加载。该项不得写成插件已被认证。
38. **无特权 `maps` + `dl_iterate_phdr` + 暂存官方 FD / 认证 TCB FD 的 `fstat` 链必须在官方目标内核上复现。** 若目标内核使该链不可执行，对应项必须改标未解决，不得改以 `map_files` 特权路径作为默认生产路径。
39. **本轮未做新的内核 / Node 探测；第十四轮工作区探测不是验收。**
40. **P0-01 的绑定机制依赖启动器能够进入私有 mount 命名空间并只读重新挂载，或控制面预准备等价环境。** 若不可用，必须失败关闭，生产不得启用。不得把授予长期运行 Node Child `CAP_SYS_ADMIN` 写成默认路径。未特权用户命名空间不是本文件批准的默认手段。
41. **P1-02 屏障残留：** `TSYNC` / `SIGSTOP` 之前已经在途的系统调用；Node TCB 线程在 `exec node` 之后已经存在；seccomp 不以 inode 为作用域；无法排空的 `io_uring` 必须失败关闭而不是被忽略。若这些条件在目标内核 / Node 上不能按第 3 节证明，P1-02 必须改标未解决，不得退回 JS 锁。
42. **设计 I（`exec node` 前单线程跳板完成官方写入与锁定）本轮明确不采用**，以免静默重开官方启动路径身份。若未来要改用设计 I，必须另提 ADR，认证新的官方二进制，并给出迁移。

任何把上述限制写成“生产信任已经完全闭合于库内部”“原始写权限已经闭合”“Worker 已由 `FD_CLOEXEC` 隔离”“构造器不可能在认证前运行于未认证映像”“SONAME 允许清单已经证明对象真实性”“`dup` 或 `F_SEAL_WRITE` 产生了 `O_RDONLY`”“JS 锁 / 普通 mutex / 单线程假设是进程级静止证明”“源码级环境 / bootstrap P0 已修复”“事实 B 已证明”“`map_files` 是可接受的默认特权路径”或“Bootstrap Authority 已在 `948ef61`、`21cea96`、`42a387a` 或任何文档-only 提交中安全实现”的说明，都应在审查中被拒绝。

---

## 9. 独立验收标准

下列标准只在独立审查批准本文件、并且另行给予实现授权之后，才用于判定一次实现是否与本订正一致。它们不是本轮已经满足的条件，也不是 CI 绿即验收。

第十二轮 I-01～I-17 以及第十三轮 / 第十四轮 I-18～I-25 全部保持，其中 I-20、I-23、I-24 按下列精确化理解；本轮增加 I-26～I-29。I-22 保持：当前源码中基于冻结环境声明的公开建立路径必须已在获批实现阶段被拆除并经过单独审查。第十五轮文档本身不构成对该 P0 的修复。

I-20. 指定映像身份按第 1 节扩展后的路径（A）与无特权已映射核验执行：启动器认证闭包、建立只读暂存并比较构建期嵌入 SHA-256 与 TCB 清单；Child 在 `dlopen` 前复验 FD 5（含 `O_ACCMODE`）、环境与预加载文件、暂存只读性与摘要、已映射 TCB inode；官方加载经暂存官方路径；已映射官方 inode 与暂存官方 FD 比较；禁止路径再打开作为身份绑定；禁止把 `map_files` 特权打开当作默认路径；禁止把 SONAME 清单当作对象真实性证明。IMG-01～10 与 DEP-01～07 必须按第 7 节通过。FD 5 不得替换 FD 4。预加载 / 闭包认证失败时不得 `dlopen`，禁止一切 PTR 写入，也不得投毒。

I-23. R14-LOCKDOWN 按第十四轮 §1.4–1.5 与本轮第 3 节实现。扫描必须发生在屏障确认之后。锁定前创建未授信 Worker 必须失败关闭（ISO-15、BAR-03）。锁定后无特权再获取不得改写发布字（ISO-13、ISO-14、ISO-17、BAR-05）。锁定后官方 PTR 写入必须被拒绝（ISO-16）。不得留下 PTR inode 的打开 FD 或可写 VMA。屏障失败不得进入生产（BAR-04、BAR-06）。不得把选项（3）写成已选边界，不得把 JS 锁写成屏障。

I-24. 未通过预加载认证（含闭包）的映像，其构造器不得被官方加载路径触发（IMG-07、DEP-*）。“先哈希再 `dlopen` 未绑定对象”不得作为官方实现（IMG-08）。

I-25. 保持：生产启用路径在普通服务账户、无 `CAP_SYS_ADMIN` / `CAP_CHECKPOINT_RESTORE` 的情况下必须能完成无特权已映射身份核验。不得把授予这些能力写成默认配置。

I-26. 依赖闭包按第 1 节认证并绑定。RPATH / RUNPATH 策略、加载器扩展入口、递归闭包、以及“验证对象与加载对象一致”必须由 DEP-01～07 证明。绑定机制不可用时必须失败关闭。

I-27. FD 5 的 `O_RDONLY` 来自独立 OFD。`F_GETFL`、inode / device / seals、可写别名关闭与 Child 复验必须由 OFD-01～06 证明。不得以 `dup` 或封印代替。

I-28. 进程级静止屏障按第 3 节实现，并由 BAR-01～06 证明。不得以 JS 锁、普通 mutex 或单线程假设代替。

I-29. 实现说明与审计元数据必须与可核验的仓库状态一致。过期的 HEAD / “仅本地未提交”描述不得残留在已推送文档中而不加订正。CI 缺失必须标为 UNVERIFIED，不得推断为已通过。

---

## 10. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01～51 的编号保持。本轮新增自 ADR-BA-52 起。对旧 ADR 的有限度修订不改编号。审查要求保留的 ADR-BA-01～42 锁定协议决定，以及第十四轮中被保留的 ADR-BA-43～51 的主体，除下列有限度修订外不重开。ADR-BA-39、ADR-BA-42、ADR-BA-47 无本轮行为撤回：进程绑定仍是 W1 前提而不是内核原始写控制；跨 exec 原子生命周期与失败语义保持；SHATOM-06～08 仍为实现阶段门禁。

### ADR-BA-45 有限度修订：预加载认证覆盖递归依赖闭包，SONAME 不是真实性凭证

- 状态：第十五轮有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十四轮把系统 TCB 依赖写成 SONAME 允许清单上的分类匹配，并在匹配后允许 `dlopen("/proc/self/fd/5")`。
- 决策：第 1 节是强制的。SONAME 只是分类。每个实际解析对象必须从已打开只读 FD 认证，并绑定到随后实际加载的对象。加载后核验仍不是写前安全门。

### ADR-BA-46 有限度修订：FD 5 是指向封印快照的独立只读 OFD

- 状态：第十五轮有限度修订，待独立审查确认。不是实现授权。尚未落地。
- 被修订的旧条款：第十四轮把“写入并封印 memfd，再放到编号 5”写成 Child 继承的只读快照 FD，未区分 OFD 访问模式。
- 决策：第 2 节是强制的。`O_RDONLY` 必须来自 `open("/proc/self/fd/<tempfd>", O_RDONLY | O_CLOEXEC)` 建立的新 OFD，并经 `F_GETFL` 证明。编号、不得由环境变量选择、不得抢占 FD 4、不进入 `SCM_RIGHTS` 的决定保持。192–231 比较对象仍是该快照的 `fstat`。

### ADR-BA-48 有限度修订：R14-LOCKDOWN 的扫描必须以进程级静止屏障为前提

- 状态：第十五轮有限度修订，待独立审查确认。不是实现授权。不是“Worker 原始写权限已经无残留地闭合”。
- 被修订的旧条款：第十四轮给出了锁定步骤顺序，但未给出可验证的进程级屏障。
- 决策：第 3 节是强制的。选定设计 II，不在本轮采用设计 I。继续选定（1）+（2），不选定（3）。`FD_CLOEXEC` 仍不是 Worker 隔离。JS 锁、普通 mutex 与单线程假设不是屏障。

### ADR-BA-49 有限度修订：官方 `dlopen` 绑定只读暂存路径，而不是单独的 memfd 路径

- 状态：第十五轮有限度修订，待独立审查确认。不是实现授权。
- 被修订的旧条款：第十四轮规定认证成功后对 `/proc/self/fd/5` 调用 `dlopen` / `process.dlopen`。
- 决策：第 1.7–1.8 节是强制的。FD 5 仍须复验。无法绑定时失败关闭，不得退回未钉死路径加载。失败语义保持：认证失败不得 `dlopen`，不得认领，不得投毒。

### ADR-BA-50 有限度修订：已映射官方对象与暂存官方 FD 比较，已映射 TCB 与认证 FD 比较

- 状态：第十五轮有限度修订，待独立审查确认。不是实现授权。不是内容完整性，也不是对未来一切内核的无条件保证。
- 被修订的旧条款：第十四轮把已映射官方对象与 FD 5 memfd inode 比较，因为当时的加载路径是 `dlopen("/proc/self/fd/5")`。
- 决策：在本轮加载路径下，已映射官方 inode 必须等于暂存官方文件 FD 的 inode。FD 5 继续提供内容完整性。已映射系统 TCB 必须与清单认证 FD 比较。`map_files` 仍不是默认路径。若目标内核上该链不可执行，必须改标未解决。

### ADR-BA-51

- 无本轮布局撤回。`expected_module_content_sha256` 仍在 384–415；232–255 仍为零；全零摘要仍非法。本轮不把截断哈希塞进 232–255。

### ADR-BA-26、ADR-BA-43、ADR-BA-44

- 无超出第十四轮范围的新行为撤回。锁定后关闭 FD 4、`FD_CLOEXEC` 不是 Worker 隔离、方案 L / TM-13 保持。屏障是对 ADR-BA-48 的补充，不改变这些决定。

### ADR-BA-52 动态依赖闭包必须在构造器执行前完成对象级认证与加载绑定

- 状态：第十五轮新增，待独立审查确认。不是实现授权。不是“闭包认证已在生产中成立”。
- 被修订的旧条款：第十四轮 §2.3 的 SONAME 允许清单证明。
- 冲突：审查（t49u）P0-01。SONAME 不是对象身份；`dlopen` 返回后的检查不能弥补构造器执行前的缺口。
- 决策：第 1 节是强制的。RPATH / RUNPATH 策略、加载器扩展入口、TCB 清单、递归闭包、私有只读暂存绑定与构造器时序按该节执行。无法约束的机制失败关闭。
- 影响：DEP-01～07，IMG-09 修订，I-20、I-26；对 ADR-BA-45 / 49 / 50 的有限度修订。

### ADR-BA-53 FD 5 的 `O_RDONLY` 必须来自独立 Open File Description

- 状态：第十五轮新增，待独立审查确认。不是实现授权。尚未落地。
- 被修订的旧条款：第十四轮 FD 5 建立程序中可被读成封印或 `dup` 已产生 `O_RDONLY` 的表述。
- 冲突：审查（t49u）P1-01。`memfd_create` 为 `O_RDWR`；`dup` 共享 OFD；`F_SEAL_WRITE` 不改变 `O_ACCMODE`。
- 决策：第 2 节是强制的。这是有限度程序修订，不替换 FD 4、FD 3 或三个 `SCM_RIGHTS` FD，不移动 384–415。
- 影响：OFD-01～06，I-27；对 ADR-BA-46 的有限度修订。

### ADR-BA-54 R14-LOCKDOWN 必须在可证明的进程级静止屏障之后进入扫描临界区

- 状态：第十五轮新增，待独立审查确认。不是实现授权。不是“并发窗口已经无残留地闭合”。
- 被修订的旧条款：第十四轮 §1.4–1.5 仅以步骤顺序与“此时不得存在未授信并发线程”为前提。
- 冲突：审查（t49u）P1-02。Node TCB 线程在 `exec node` 之后通常已经存在；扫描与关闭之间可被并发破坏。
- 决策：第 3 节是强制的。选定设计 II。完成条件、失败关闭与具名残留按该节执行。锁定失败后不得建立 Production Identity。
- 影响：BAR-01～06，ISO-13～17 修订，I-23、I-28；对 ADR-BA-48 的有限度修订。

---

## 11. 本轮已解决问题、未解决问题与设计结论

### 11.1 本轮在设计上处理的问题，以及各自状态

1. **审查 P0-01（动态依赖闭包加载前信任）。** 已撤回 SONAME 允许清单作为对象真实性证明。已给出 RPATH / RUNPATH 策略、加载器扩展入口的失败关闭、TCB 对象身份与清单、递归闭包、只读暂存绑定、以及构造器时序。状态：**设计级有条件关闭，带具名残留。** 条件是第 1.7 节绑定机制在实现与目标部署上可被证明；否则必须失败关闭或把该项改标未解决。
2. **审查 P1-01（FD 5 独立只读 OFD）。** 已撤回“封印或 `dup` 产生了 `O_RDONLY`”。已给出独立 `open`、`F_GETFL`、inode / seals 核验、可写别名生命周期与 Child 复验。状态：**设计级关闭，待实现阶段用 OFD-* 证明，不是已经验收。**
3. **审查 P1-02（R14-LOCKDOWN 进程级静止屏障）。** 已评估设计 I 与设计 II，选定 II，拒绝在本轮采用会重开官方启动路径身份的设计 I。已给出锁定前禁令、`PR_SET_NO_NEW_PRIVS` + TSYNC seccomp + `SIGSTOP` 至 `State:T`、临界区双扫描、以及锁定后的线程创建策略。状态：**设计级有条件关闭，带具名残留。** 若目标内核上屏障完成条件无法证明，必须改标未解决。
4. **审查 P2-01（审计元数据）。** 已按撰写时独立核验的仓库状态改写，并把本 PR 头的 CI 明确标为 UNVERIFIED。状态：**本轮文档范围内关闭**（以第 4、14 节的可核验表为准）。这不是 CI 通过，也不是 PR 已审查。

### 11.2 本轮仍未关闭、必须保持诚实的问题

锁定前 W5 外泄与句柄送出；可变 PTR / 互斥量 memfd 无内容完整性封印；事实 B；特权跟踪器 / 信任根失陷（含嵌入摘要或 TCB 清单被替换）；未缩小模型下的同 UID `pidfd_getfd`；post-exec dumpable 窗口；锁定前无 `exec` 的 `fork` 若已发生则不能收回；惰性 NSS 等插件不在预加载闭包内；绑定机制或屏障完成条件在目标环境上不可证明时必须改标未解决；无特权映射链待目标内核复现；指定映像 / 预加载认证失败时可能留下 `PUB_UNCLAIMED`；Build ID 不匹配时官方模块身份不成立；cmdline / JS `isMainThread` 可被伪造；继承 FD 在官方入口前被关闭或占用；C11 不得外推；lock-free 门禁只证明一次官方构建；历史 P1-02（跨 exec 原子 ABI）仍为实现阶段门禁；**源码级环境驱动公开建立路径仍在 `42a387a`**；**真实 OpenBot Principal Provider 与 Durable Delegation Store 仍未得到证明**；R14-LOCKDOWN 之后若需要新的官方 PTR 写入必须另案；屏障安装前已在途系统调用、Node TCB 线程既有存在、seccomp 非 inode 作用域、`io_uring` 必须失败关闭。

### 11.3 协议状态机变化

协议状态机本身不重开。没有新的发布字、没有新的认领互斥量、没有新的线性化点，也没有新的绑定头字段。变化仅限于：（1）路径（A）扩展为闭包对象级认证，官方 `dlopen` 绑定只读暂存路径；（2）FD 5 必须是独立只读 OFD；（3）R14-LOCKDOWN 扫描必须以进程级屏障确认成功为前提；（4）审计元数据必须与可核验仓库状态一致。第十四轮已经引入的 384–415 摘要字段、锁定后禁止官方 PTR 写入、以及 Worker 边界（1）+（2），全部保持。若审查拒绝暂存绑定或独立只读 OFD，必须按第 1.7、2、5 节回滚到未解决，不得拆东补西。

### 11.4 设计结论

第十四轮在 Worker 边界、路径（A）方向与无特权已映射核验上的进展被本轮保留；它在 SONAME 清单证明、FD 5 访问模式、lockdown 并发屏障与过期审计元数据上的错误被撤回，并改写为可执行、且残留被诚实标注的设计。本文件待独立审查。完成本文档不是设计批准，不是实现授权，不是验收，也不是 Bootstrap Authority 已经安全，也不是允许合并或生产启用。

---

## 12. 一致性审查摘记

本文件已对照第十四轮 §0–§13 通读并按下表对齐。若实现或后续修订只改其中一处而不改对应测试或状态机，应在审查中被拒绝。

| 第十四轮位置 | 本轮对应 |
|---|---|
| §2.3 SONAME 允许清单、§2.2 `dlopen("/proc/self/fd/5")` | §1，ADR-BA-52，对 ADR-BA-45 / 49 / 50 的有限度修订，DEP-*，IMG-09 修订 |
| §2.2 第 6 步、§4.1、ADR-BA-46 的 FD 5 建立程序 | §2，ADR-BA-53，对 ADR-BA-46 的有限度修订，OFD-* |
| §1.4–§1.5 R14-LOCKDOWN 顺序 | §3，ADR-BA-54，对 ADR-BA-48 的有限度修订，BAR-*，ISO-13～17 修订 |
| 文首与 §13 的 HEAD / 本地 / CI 描述 | §4、§14 |
| 布局 208–231、232–255、FD 5、384–511 | §5，ADR-BA-51 保持；232–255 仍为零；384–415 保持 |
| 方案 L，P0-01-TM-13，W1–W6，方案 B，封印方案 A，唯一 `claim_word`，规范私有快照，Worker（1）+（2） | §5，保持 |
| 跨 exec 原子 ABI，SHATOM-06～08 | 保持为实现阶段门禁，不外推 C11 |
| §5 源码变更矩阵 | §6 |
| §6 测试矩阵 | §7 |
| §7 未解决风险 | §8 |
| §8 验收标准 | §9，精确化 I-20 / I-23 / I-24，增加 I-26～I-29 |
| ADR-BA-43～51 | 保持编号；由本轮对 45 / 46 / 48 / 49 / 50 作有限度修订并新增 ADR-BA-52～54 |
| 源码级 P0（`42a387a` 环境驱动建立路径与公开 bootstrap） | §0.1、§6、§8 第 16 项、§9 I-22；本轮不能修复 |

---

## 13. 本文不声称的事项

- 不声称本文件、第十四轮或更早文档已被独立审查批准，或已获得实现授权，或已被验收。
- 不声称完成本文档等于设计批准或实现授权。
- 不声称 Bootstrap Authority 已经安全，或生产安全边界已经闭合。
- 不声称原始 PTR 写权限已经整体闭合，或同 UID `pidfd_getfd(2)` 在未缩小威胁模型下已经闭合。
- 不声称 PID / starttime / `boot_id` 检查是内核写权限控制。
- 不声称 `FD_CLOEXEC`、随机 permit、应用层约定或 `PR_SET_DUMPABLE` 单独或合取地构成隔离，尤其不声称 `FD_CLOEXEC` 可以隔离 Node Worker Thread。
- 不声称构造器不可能在认证前运行于未认证映像之外的任意代码路径。本轮只声称：官方加载路径在本设计被正确实现时，不会 `dlopen` 未通过闭包认证的内容。
- 不声称 SONAME 允许清单证明对象真实性。
- 不声称 `dup` 或 `F_SEAL_WRITE` 产生了 `O_RDONLY`。
- 不声称 JavaScript 锁、普通 mutex、或“Node 是单线程的”假设构成进程级静止证明。
- 不声称源码级环境 / bootstrap P0 已修复，或公开 `bootstrapProductionTrustedRuntime()` 已不能触发 official trust establishment。
- 不声称事实 B 可证明。
- 不声称 `map_files` 是可接受的默认特权路径。
- 不声称对 PTR memfd 或互斥量 memfd 施加了 `F_SEAL_WRITE`，或可变 PTR memfd 具有内容完整性。
- 不声称系统 TCB 库、libc 惰性插件、Node、动态链接器或内核已在官方 `dlopen` 之前“尚未执行”或已全部被路径（A）当作应用映像一样单独发明了一套信任根。TCB 清单仍依赖部署信任根。
- 不声称绑定机制或屏障已经在目标内核、目标 Node 或生产主机上验收。
- 不声称 ISO C11 已经为任意进程共享映射提供与线程原子相同的无条件保证。
- 不声称 lock-free 门禁覆盖未来每一种编译器、libc 或构建配置。
- 不声称固定 FD 4 / FD 5 在 Node / libuv 占用时可以静默改用环境变量或 `/dev/shm`。
- 不声称 OpenBot 官方服务已经存在，或可以用本地默认值打通生产装配。
- 不声称 CI 已通过，或 Authority 已经在仓库中实现。
- 不声称本轮工作区或第十四轮内核 / Node 探测构成实现验收或官方支持范围证明。
- 不在撰写时预填本文件的未来 commit SHA，也不把撰写时尚未提交的状态写成永久当前状态。
- 不声称已经开始 CW-09-03，或已经进入实现阶段，或已经批准合并或生产启用。
- 不声称选项（3）被选定，或应用 / 第三方 Worker 代码已被纳入 TCB。
- 不声称设计 I 已被选定，或官方 PTR 写入已经前移到 `exec node` 之前。

---

## 14. GitHub 基线核验与结论

本轮撰写时重新核对的 GitHub / 工作区事实如下。撰写时本文件只存在于本地工作区，尚未提交或推送，也不编造未来 SHA。若随后经明确安排将本文件单独提交到现有未合并的 PR #2，以实际提交 SHA 与交付报告为准，不得把撰写时的未提交状态写成永久当前状态。不得推送 main，不得合并。详细项与 CI 说明见第 4 节。此处不重复已过期的第十四轮 HEAD 描述。

- 仓库：`https://github.com/flykingvip-cloud/cogniweave`
- PR #2：`https://github.com/flykingvip-cloud/cogniweave/pull/2`，状态为 OPEN、非 draft、MERGEABLE、`mergeStateStatus=CLEAN`、未合并
- 工作分支：`cw-09-02-trusted-actor-binding`，与 `origin/cw-09-02-trusted-actor-binding` 同为 `948ef61c5d197d3f7e454ae91d5ff238edb31cff`
- PR 头提交：`948ef61c5d197d3f7e454ae91d5ff238edb31cff`（第十四轮文档提交；父提交 `21cea961dd6eaa7638282707556766c7992b3cd8`）
- PR 基分支 `cw-09-01-canonical-scope-auth`：`8c758b9207289f7fd4338ffda004bbd44da03857`
- `origin/main`：`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`
- 运行时 tip 仍为 `42a387a02b6be81c9ccee863ec3df60184805a9d`；其后直至 PR 头的提交均为文档-only
- 本文件对应 commit：无（撰写时尚未提交、尚未推送，不编造未来 SHA）
- 当前工作区相对 HEAD 的未跟踪残留仍包括 `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 以及第十三轮本地文件 `docs/cw-09-02-r5-b-r1-r12-ptr-write-authority-and-launcher-isolation.md`；本轮不碰它们。第十四轮文档已跟踪于 HEAD，不再是未跟踪文件
- 当前树中没有 `binding.gyp`、没有 `native/` 实现目录、也没有 `*.node`
- CI / Workflow Runs：针对 PR #2 头 / 本分支无 Run，记为 UNVERIFIED。`ci.yml` 只在指向 `main` 的 push / pull_request 时触发。本轮未运行测试
- 第十四轮文档哈希未变：`4164507956d5ca0f88bd8de059ee45f60cc96b649e72a204b405002ac7deb735`（702 行，114066 字节）
- 第十三轮文档哈希未变：`ae0acfc36676a354b8d2649e0639eeffbfcff9b2bb2517214dcca448d1b7ef4b`（684 行，104577 字节）
- 第十二轮文档哈希未变：`7a8564adb80587359c862866b596c61f0a48f87b890e4e6a56fd1606c6b0c723`（850 行，131950 字节）
- 第十一轮文档哈希未变：`7e377647499bee46832f2938af4e4411d0634a6ff18cc1f098ed308daae655c4`（1027 行，145651 字节）
- 第十轮文档哈希未变：`4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`（827 行，110720 字节）
- 第九轮文档哈希未变：`4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`（813 行，96925 字节）
- 第八轮文档哈希未变：`a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`（839 行，97317 字节）
- 第七轮文档哈希未变：`0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`（756 行，94242 字节）
- 第六轮文档哈希未变：`40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`（3015 行，370466 字节）
- OpenBot 已锁定 main 基线与 Knowledge SDK `origin/main`：本轮在本仓库对象库中未能独立见到第十四轮记录的外部对象，且未对外部远程执行 fetch，标记为 UNVERIFIED

本轮状态见文首标记。本轮完成仍然不是设计批准，也不是实现授权，也不是验收，也不是 Bootstrap Authority 已经安全，也不是允许合并或生产启用。下一步实现仍须在独立审查明确批准本修订之后，另行给出明确授权。本轮不允许进入实现、不允许开始 CW-09-03、不允许把本文件的完成当成下一轮实现授权。本轮只补齐设计证明，并等待新的独立设计审查。
