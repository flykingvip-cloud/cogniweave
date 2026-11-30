# CW-09-02-R5-B-R1-R17 Bootstrap Authority Post-Exec 隔离、加载器对象身份验证与源码信任闭合订正（第十八轮）

状态：EIGHTEENTH-ROUND POST-EXEC ISOLATION, LOADER IDENTITY VERIFICATION AND SOURCE TRUST CLOSURE CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第十七轮 PTR inode 不可逆写入能力撤销、进程隔离与加载器对象身份绑定订正（文档路径 `docs/cw-09-02-r5-b-r1-r16-ptr-irreversible-write-revocation-process-isolation-and-loader-object-identity-binding.md`，下称 R16 / 第十七轮文档）的后续设计订正，覆盖独立审查对第十七轮文档给出的、以及授权指令（t54u）列出的必须订正项。第十七轮整体结论仍为 NOT APPROVED，PR #2 仍未合并。本轮必须处理 R16 留下的三个主要安全边界问题，并独立处理尚未关闭的源码级 P0；不得把设计文档中的协议修订写成源代码安全边界已经建立。三个边界问题是：（1）普通 `execve()` 会重置 dumpable，因此启动器在 exec 前设置 `PR_SET_DUMPABLE=0` 不能证明 Node 进程在 exec 后仍保持相同保护，且 `/proc/<pid>/fd` 的访问涉及 `PTRACE_MODE_READ_FSCREDS`，Yama 主要限制 `PTRACE_MODE_ATTACH`，不能替代 `/proc` READ 访问控制，限制 `pidfd_getfd` 也不能单独证明 `/proc` 文件描述符访问已被阻断（本轮 P0-01）；（2）R16 用 `/proc/self/map_files` 绑定实际映射对象身份，但该接口在 Linux 上存在初始 user namespace 的 capability 要求，与 R16 清空 capability 的设计互相矛盾（本轮 P0-02）；（3）必须定义加载器身份验证失败时真正不可继续执行的 fail-stop 路径，不能把 `la_objopen()` 的返回值误当成拒绝加载、卸载对象或阻止 constructor 的机制（本轮 P0-03）。同时，本轮必须给出公开 bootstrap 与环境声明不得建立 production trust 的源码安全边界设计（P0-04），以及 OpenBot Trusted Principal Provider 与 Durable Delegation Store 的生产集成契约（P0-05）；这两项的源码 / 集成缺口保持 OPEN / UNVERIFIED。R16 的 PTR 方案 A 写撤销保持为 CONDITIONALLY CLOSED — DESIGN ONLY，本轮不得升级为 implementation verified 或 CLOSED — VERIFIED。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第十七轮及更早文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第十七轮文档仍是先前设计草稿；本文件对其进行订正，但并不因此获得批准地位。完成本文档不等于设计批准，也不等于实现授权，也不等于实现或 CI 验收，也不等于 Bootstrap Authority 已经安全，也不等于 post-exec 隔离、加载器身份验证、fail-stop 或源码信任闭合已经在运行时闭合。第十八轮文档完成后，必须重新进行独立设计审查。只有独立审查明确批准本修订，并且另行取得明确的实现授权，才允许进入实现阶段。在此之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建实现提交、不得推送 main、不得合并 PR #2、不得开始 CW-09-03。

撰写时间：2026-11-30 12:42 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新独立核对，不以第十七轮文本或记忆代替核查，也不假设第十七轮撰写时的 HEAD 仍是当前 HEAD。本轮**没有**为形成设计结论而新跑内核或 Node 探测，也没有执行本文件第 15 节所列测试；先前轮次作者在 Linux 6.12.113+ 与 Node v24.22.1 上的有限度探测，只可作为先前非官方作者探测引用，**不是**本轮测试通过，也不是支持范围内的实现验收，也不能代替第 15 节各测试设计在官方目标内核与 Node 版本上的确定性测试。不确定的内核行为在测试设计中标记为 PLATFORM-DEPENDENT，不得伪造固定 errno。

---

## 0. 撰写时基线、范围与对第十七轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于撰写时 HEAD `85a8691b8d1edbd180e9097f654b1d1e2a50fff4` 所包含的运行时 tip `42a387a02b6be81c9ccee863ec3df60184805a9d` 源码。`85a8691` 只新增第十七轮文档，其父提交 `2f0f6385be5ff37a567486f53c13a11f8fb01cf5` 只新增第十六轮文档；二者以及其后直至撰写时 HEAD 的提交均未改变运行时。对 `src/auth/production-bootstrap.ts`、`src/auth/process-trust.ts`、`src/index.ts` 以及整个 `src/`、`package.json`、`scripts/` 执行 `git diff 42a387a02b6be81c9ccee863ec3df60184805a9d HEAD -- <path>` 的结果为空。未跟踪的第十三轮文档 `docs/cw-09-02-r5-b-r1-r12-ptr-write-authority-and-launcher-isolation.md` 与 leftover `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 仍只存在于本地工作区且未跟踪，本轮不把它们加入版本库，也不覆盖或删除既有第 6–17 轮已入库文档。主要被核对象在本轮撰写时的行号如下，已同时对照 `origin/main`。

**PR head（撰写时 `85a8691`，运行时内容与 `42a387a` 相同）：**

- `src/auth/process-trust.ts`：`PROCESS_TRUST_MODE_ENV` 等环境键第 32–39 行；`captureEnvironmentClaim()` 第 154–164 行，当 `COGNIWEAVE_RUNTIME_MODE === "production"` 时置 `productionRequested = true`；模块求值时冻结 `frozenEnvironmentClaim`（`captureEnvironmentClaim(process.env)`）第 237 行；初始 `snapshot` 为 `mode: "non_production"`、`productionTrustEstablished: false`、`establishment: "unestablished"`，约第 239–244 行；`applyOfficialProductionTrustEstablishment()` 第 356–381 行，在 `productionRequested`（来自模块求值时冻结的环境声明）为真且非 mixed 时，把 `mode` 置为 `"production"`、`productionTrustEstablished: true`、`establishment: "established"`。模块求值本身并不把生产身份标为已建立，但冻结声明来自加载前 / 模块求值时的 `process.env`，而公开路径可以把该声明转变为生产身份。
- `src/auth/production-bootstrap.ts`：导入 `applyOfficialProductionTrustEstablishment` 第 30 行；`createRealProductionPrincipalProvider()` 第 330–335 行，以 `required_service_missing` 失败关闭并声明官方 OpenBot Trusted Principal Provider「is not configured」；`createRealProductionDelegationStore()` 第 337–342 行，同样失败关闭并声明官方 durable Delegation Store「is not configured」；公开 `bootstrapProductionTrustedRuntime()` 第 431–436 行直接调用 `applyOfficialProductionTrustEstablishment()`；第 472–477 行在非 simulated 路径上调用上述两个硬失败工厂。
- `src/index.ts`：第 479–488 行从 `./auth/production-bootstrap.js` 公开导出 `bootstrapProductionTrustedRuntime` 以及若干审计辅助函数。`package.json` 的 `exports["."]` 指向 `./dist/index.js`，因此该公开 API 仍是包根导出的一部分。`applyOfficialProductionTrustEstablishment` 本身不是 `src/index.ts` 的直接导出，但可被公开 `bootstrapProductionTrustedRuntime()` 触发。

**`origin/main`（撰写时仍为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`）：**

- `src/auth/production-bootstrap.ts` 与 `src/auth/process-trust.ts` **不存在**（`git cat-file -e origin/main:<path>` 返回 path exists on disk, but not in `origin/main`）。`origin/main` 的 `src/auth/` 树为空。
- `src/index.ts` 存在，但不导出 `bootstrapProductionTrustedRuntime`、`process-trust` 或 `production-bootstrap`。main 上的 `bootstrap` 导出指向 `./runtime/bootstrap.js` 的 `createCogniWeaveRuntime`，与本 P0 不是同一条路径。

### 0.2 本轮只做与明确不做

本轮范围严格限定为设计文档、威胁模型、ADR 与测试设计。撰写时只准备新增本文这一份设计文档；不修改任何运行时代码、测试夹具、package exports、构建脚本或生成产物，不修改数据库 schema，不执行 migration，不进行生产环境操作。本轮不创建实现提交、不推送 main、不合并、不改 main。若后续在同一授权下由父代理提交本文件，那是文档提交，不是实现提交；撰写时尚未提交、尚未推送，不编造未来 SHA。本轮不把文档落盘或日后可能发生的文档提交视为实现授权或安全批准，也不允许进入 CW-09-03。

明确非目标：不实现官方 C 跳板、audit 模块、seccomp 过滤器、UID / 命名空间转换或 OpenBot 生产服务；不修改 `src/`；不把 R16 方案 A 升级为已验证实现；不把 dumpable、Yama 或启动时 UID 扫描写成 post-exec 隔离已成立的充分证据；不把 `la_objopen()` 返回 0 写成拒绝加载；不重新引入 SIGSTOP 作为静止屏障；不重开方案 B 线性化、互斥量 memfd 方案 A、认领字 / 发布字布局、方案 L / TM-13 / W1–W6、Worker 边界（3）、或其它被先前轮次锁定且本轮未要求重开的设计。

### 0.3 对第十七轮文档的逐项订正（撤回或修订的主张）

| R16 / 第十七轮主张或缺口 | 本轮订正 |
|---|---|
| 在 `exec node` 前设置 `PR_SET_DUMPABLE=0`，并用 seccomp 防止改回，即可把 dumpable 当作 post-exec 隔离条件（R16 §3.6 步骤 2、残差第 26 项） | **撤回。** 普通 `execve()` 把 dumpable 重置为当时的 `/proc/sys/fs/suid_dumpable`。exec 前的设置不能证明 exec 后的状态。若再在 exec 前用 seccomp 笼统禁止 `PR_SET_DUMPABLE`，exec 后反而无法重新置 0。本轮规定：dumpable 必须在 exec 后、任何不可信代码之前重新建立并复验；seccomp 若约束 dumpable，MUST 允许置 0、MUST NOT 允许改回非 0。dumpable 只是纵深防御，不是 post-exec 隔离的充分证据 |
| 启用 Yama、限制 `pidfd_getfd`、或启动时检查 UID，即可认为 `/proc/<pid>/fd` 与 maps 访问已被阻断 | **撤回。** `/proc/<pid>/fd` 访问涉及 `PTRACE_MODE_READ_FSCREDS`。Yama 主要限制 `PTRACE_MODE_ATTACH`，不是 `/proc` READ 的替代。`pidfd_getfd` 与 procfs READ 是不同检查。启动时 UID 检查或进程列表扫描不能证明此后排他 |
| 以启动前扫描可见 `/proc`、并在部署契约中写「该 UID 仅用于本运行时」作为排他性证明（R16 §3.4 第 2 项；残差第 20 项） | **撤回「扫描即排他」。** 扫描存在 TOCTOU，不得作为独占证明。本轮以启动器创建的全新 user namespace + 一次性 `uid_map` + 独占 `/etc/subuid` 范围 + 全新 PID namespace 作为可验证的 OS 层独占控制；不能建立则失败关闭，不得回退到扫描 |
| `/proc/self/map_files` 在 audit 上下文中必须可读，否则 P0-03 在该平台为 UNRESOLVED（R16 §4.3 步骤 12、§4.4、§6） | **撤回该前提与清空 capability 的并存。** 二者互相矛盾。本轮选定方案 B：用进程自身可读的 `/proc/self/maps`（或 `smaps`）中内核导出的 **dev + inode**（来自 VMA 的 `vm_file`，不是路径列）绑定实际映射对象，不保留 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE`。不得同时要求清空高权限 capability 又要求 `map_files` |
| `la_objopen` 复验失败则「拒绝该对象并失败关闭加载」，未定义不可返回的终止机制 | **收紧。** `la_objopen()` 的返回值只用于设置 audit binding flags，**不得**被描述为拒绝加载、卸载对象或阻止 constructor。失败路径 MUST 是对整个进程的不可返回终止（`exit_group`），且不得再返回动态加载器 |
| audit 模块「优先静态链接、不依赖尚未认证的 `DT_NEEDED`」，但未定义 `la_version()` 之前的认证窗口与信任根 | **补充。** 信任根必须是启动器在 exec 前写入的已认证身份副本，而不是 audit 模块自身的声明。模块 MUST 无 constructor / IFUNC / 未预认证依赖；否则拒绝 exec。认证失败 MUST 在其它不可信代码之前 `exit_group` |
| 残差第 26 项把「exec 前锁定 dumpable=0」写成隔离条件 | **由本轮 P0-01 取代。** 该项不再作为可依赖保证 |

未被上表撤回的 R16 结论，在与本轮文本不冲突的范围内保持，包括：PTR 方案 A 与 ADR-BA-65/66；设计 I 与禁止 SIGSTOP（ADR-BA-55/56）；单调 seccomp、逐线程 NNP、含 `/` 的 `DT_NEEDED` 默认拒绝；FD5 / ADR-BA-64 作为观察通道而不是写撤销证明；架构 A 的专用 Launcher UID 与运行时 UID（由本轮修订独占机制）；root / `CAP_SYS_PTRACE` / 宿主机管理员不在可证明边界内。

### 0.4 目标架构一致性（仅记录本轮差额）

本轮不重开跨进程方案 B 线性化、互斥量 memfd 封印方案 A、唯一打包发布字 / `claim_word` CAS、规范私有快照、W1 之前的进程绑定、方案 L / TM-13 / W1–W6、Worker 边界（1）+（2）而非（3）、FD 4 PTR memfd 与三枚 SCM_RIGHTS FD、`expected_module_content_sha256` 位于 384–415、以及 232–255 保持为零，除非本轮 post-exec 隔离、加载器身份或 fail-stop 工作明确要求触及——本轮不要求触及这些布局。ADR-BA-01～71 编号保持不变；本轮从 ADR-BA-72 起新增，并对 ADR-BA-55、59、62、64、67、68、69、70、71 做有限度修订。

### 0.5 OpenBot 与 Knowledge SDK 证据范围（UNVERIFIED 集成）

本轮**不**把任何 OpenBot 工作副本 HEAD 或当前远处 `origin/main` 当作已锁定基线。先前锁定的 OpenBot main 对象为 `d20d7f7cd45199da0b68d9623336d4e69c999223`（`Merge pull request #354 from flykingvip-cloud/docs/align-release-record-seq-165`，提交时间 2026-11-27 20:51:21 +0800，Asia/Shanghai）。本轮在工作区内没有任何 clone 的 `origin/main` 仍指向该 SHA，也没有将该对象 checkout 为当前 HEAD；本轮未对外部远程执行 fetch。对该对象的检查只通过已包含该对象的本地对象库进行（例如 `/workspace/repos/openbot-vp` 的对象存储，其自身撰写时 HEAD 为 `5bb2a3129a90694e72352db16085c5c999394302`，`origin/main` 为 `36787c568887144ac65bc5859ee62926ce1fa210`，**不得**当作锁定 main）。

在锁定对象 `d20d7f7` 上可见：设计契约与测试中的 `TrustedPrincipal` / `issueTrustedPrincipal`（主要位于 `docs/design/contracts/`）；诊断域的 `DelegationStore`、`createMemoryDelegationStore`、`createFileDelegationStore`（`src/diagnosis/delegation.ts`、`src/diagnosis/delegation-file-store.ts`）。对该对象执行面向 `bootstrapProductionTrustedRuntime`、`createTrustedRuntime`、`TrustedPrincipalProvider`、`createRealProductionPrincipalProvider`、`createRealProductionDelegationStore` 的非文档检索，结果为空。`packages/cogniweave-sdk` 在该对象上有 `src/runtime/bootstrap.ts` 等，但无 `auth/` 树，亦无上述官方生产集成符号。**未见**可作为 CogniWeave Trusted Runtime 生产集成证据的 OpenBot Trusted Principal Provider 实现，也未见 Durable Delegation Store、delegation record 的生产再验证、Principal / Actor / Caller / Subject 与 CogniWeave 官方启动路径的真实绑定实现。设计文档、接口草图、诊断内存 / 文件存储与 mock 测试不得被写成生产集成已完成。CogniWeave PR head 上 `createRealProductionPrincipalProvider()` 与 `createRealProductionDelegationStore()` 仍为硬编码缺失并失败关闭。该项标记为 **UNVERIFIED**，P0-05 / P0-SOURCE-02 保持 OPEN。本轮不实现这些组件。

先前锁定的 Knowledge SDK `origin/main` 为 `b953c9922cc1096e0e88455dab6746c01a9d27f9`（`fix(ci): give HTTPError fixtures closeable bodies on Python 3.9`，提交时间 2026-11-25 10:10:14 +0800，Asia/Shanghai）。该对象在本地 knowledge-sdk 仓库中仍可读取，但该仓库当前 `origin/main` 已前移至 `28cd6473ec241c14a4d0993116164555b60b4ced`，工作区 HEAD 为 `4bed2a1c86153035314815165f29d26a078fab50`。本轮不把当前 `origin/main` 或工作区 HEAD 替换为锁定基线，也不把 Knowledge SDK 当作 OpenBot 生产集成证据。

---

## 1. 范围与非目标（Scope and Non-Goals）

**范围（MUST）：** 修订 Bootstrap Authority 的安全设计，使下列性质可被审查，或在无法证明时保持 OPEN / UNRESOLVED：（1）Launcher 到 Node Runtime 的完整安全状态转换，包括 `execve()` 对 dumpable 的重置、post-exec `/proc` 访问、同 UID 主体、子进程与 Worker，以及由 OS / 服务管理器保证的 Runtime UID 独占；（2）动态加载器实际映射对象与预先认证对象的身份绑定，且方案不再同时要求清空高权限 capability 与访问 `/proc/self/map_files`；（3）身份验证失败时真正不可继续执行的 fail-stop，以及 audit 模块在 `la_version()` 等入口之前的自身认证；（4）公开 API 与调用方环境不得建立 production trust 的源码安全边界设计；（5）OpenBot 生产信任服务的集成契约。全部关键决策使用 MUST / MUST NOT / SHOULD / MAY，并区分设计要求与已经验证的事实。本轮未运行测试，未改变运行时；测试设计均为 NOT RUN。

**非目标（MUST NOT）：** 修改运行时代码或 package exports；执行 migration 或生产操作；推送或修改 main；合并 PR #2；创建或修改 PR 评论 / Review；启动 CW-09-03；将本文写成设计批准、实现授权、测试通过或 CLOSED — VERIFIED；将 P0-04 / P0-05 的源码缺口因文档完善而自动关闭；把 dumpable、Yama 或启动时 UID 扫描当作 post-exec 隔离的充分证据；把 `la_objopen()` 返回值当作拒绝加载机制；重新引入 SIGSTOP 屏障或放宽 / 替换 seccomp。

---

## 2. 第十七轮独立审查发现（R16 Independent Review Findings）

独立审查（以及 t54u 授权书）指出 R16 在三个边界上未闭合，并要求源码级 P0 独立验收：

1. **Post-exec 隔离不足。** 普通 `execve()` 重置 dumpable。启动器在 exec 前设置 `PR_SET_DUMPABLE=0` 不能证明 Node 入口仍受保护。`/proc/<pid>/fd` 走 `PTRACE_MODE_READ_FSCREDS`；Yama 不替代该 READ 检查；`pidfd_getfd` 被限制不等于 procfs FD 访问被阻断。同 UID 子进程、Node Worker、`child_process`、原生线程以及生命周期中的权限变化未进入完整状态机。Runtime UID 独占被写成启动时扫描加部署契约，存在 TOCTOU。
2. **加载器身份验证与 capability 策略矛盾。** 实际映射对象认证依赖 `/proc/self/map_files`，而 Linux 对该接口有初始 user namespace 下的 capability 要求（通常为 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE`）。R16 又要求在 `exec node` 前清空 bounding set 与有效 capability，并禁止保留 `CAP_SYS_ADMIN`。二者不能同时成立。
3. **缺乏真正的 fail-stop，且 audit 模块自身认证不完整。** `la_objopen()` 返回值用于 audit binding flags，不是拒绝加载或阻止 constructor 的通用机制。R16「拒绝加载」未证明调用路径不会返回加载器，也未证明不存在可恢复的异常 / 回调 / 信号路径。audit 模块在 `la_version()` / `la_objopen()` 之前如何被认证、其 constructor 窗口、以及失败时如何在其它不可信代码前终止，均未闭合。
4. **源码级 P0 仍在。** 公开 `bootstrapProductionTrustedRuntime()` 仍调用 `applyOfficialProductionTrustEstablishment()`；`process-trust.ts` 仍在模块求值时读取环境声明，并可由该公开路径把声明转变为 production trust；真实 OpenBot Provider / Durable Delegation Store 仍为 UNVERIFIED。文档修订不是源码安全边界。

R16 中仍被本轮接受、仅复核不重开的部分：PTR 方案 A 写撤销（设计级有条件关闭）；单调 seccomp；逐线程 NNP；含 `/` 的 `DT_NEEDED` 默认拒绝；FD5 独立 `O_RDONLY` OFD（不是写撤销证明）；设计 I 与禁止 SIGSTOP；特权主体不在可证明边界内。

---

## 3. 威胁模型与信任边界（Threat Model and Trust Boundaries）

### 3.1 攻击者与能力分层

| 层级 | 主体 | 是否在可证明边界内 | 本轮含义 |
|---|---|---|---|
| A | 不可信 JS、可加载的非 TCB 对象、IFUNC、constructor、普通 SDK 调用方、伪造的环境变量、直接公开 API 调用 | 是 | 不得在官方入口前执行；不得建立 production trust；不得取得 PTR 写能力；不得让未认证对象完成加载并继续运行 |
| B | 同主机、不同 kuid 的非特权进程 | 是 | 在本轮独占 Runtime kuid + user/pid namespace 成立时，不得通过 `/proc/<pid>/fd`、maps、`pidfd_getfd` 或 ptrace 取得目标 FD 或写 PTR |
| C | 本应不存在的「同 Runtime kuid」外部进程、同 UID 子进程、`child_process`、可进入同一 user/pid namespace 的协作者 | 是（作为必须被机制排除的主体） | 不得依赖「启动时没看到它们」。独占控制必须使这类主体在正常部署中无法出现；若出现，属于控制失效，必须失败关闭，不得声称此时仍安全 |
| D | 同一进程内的 Node Worker、额外原生线程 | 是 | Worker 共享 FD table，不是进程隔离边界。线程创建受单调 seccomp 约束（允许 Node 所需 `clone`，拒绝新进程） |
| E | root、持有 `CAP_SYS_PTRACE` / `CAP_SYS_ADMIN` 的主体、可改 uid_map / 服务单元 / subuid 的宿主机管理员 | 否 | 保持 ADR-BA-68。不得把 Yama、dumpable、LSM 或 userns 写成已抵御这些主体 |

### 3.2 不得单独视为安全边界的机制

下列机制可以进入纵深防御，任何一项单独成立都 MUST NOT 被写成 P0-01 或 post-exec 隔离已关闭：

- `PR_SET_DUMPABLE=0`（尤其是 exec 前设置）；exec 后重新置 0 本身也不是独占证明
- Yama `ptrace_scope`（ATTACH ≠ READ）
- 启动时 UID 存在性检查或可见 `/proc` 进程列表扫描
- 仅限制 `pidfd_getfd` 成功
- `FD_CLOEXEC`、关闭 FD、`/proc/self/task` 枚举、单线程检查
- `PR_SET_NO_NEW_PRIVS`、seccomp（不约束外部进程的 syscall）
- SONAME allowlist、路径字符串、`link_map` 指针、事后路径型 maps 检查
- `la_objopen()` 的返回值
- 调用方或 audit 模块自身的声明、环境变量、JS `isMainThread` / cmdline

### 3.3 信任边界

TCB 包括：Trusted Launcher / Supervisor、已认证跳板（设计 I）、PTR 写撤销协议、Launcher 创建并一次性写入的 user/pid/mount namespace 与独占 subuid 映射、exec 后在 `la_version()` 中复立的安全属性、audit 模块及其经 Launcher 预认证的身份副本、Loader Object Identity Binding 清单与已认证 FD 集合、单调 seccomp 与逐线程 NNP、官方 Node 映像与完整可加载闭包、以及（设计要求中的）Launcher Authority 对 production trust 的建立路径。不可信 JS、普通 SDK consumer、调用方环境、未认证共享对象、Worker 中的应用代码、以及 OpenBot 诊断域的内存 / 文件 DelegationStore，都不在 TCB 内。

---

## 4. Post-Exec 隔离架构（Post-Exec Isolation Architecture）

### 4.1 必须撤回的充分性主张

本轮 MUST NOT 再把下列任一表述当作 post-exec 隔离已经成立的充分证据：

- 「已经设置过 `dumpable=0`」
- 「启用了 Yama」
- 「启动时检查过 UID」或「启动时扫描 `/proc` 未见其它 `uid_runtime` 进程」

### 4.2 `execve()` 对安全属性的真实影响

设计要求（不是本轮已在目标内核上验证的事实；目标内核测试见第 15 节，状态 NOT RUN）：

1. **Dumpable MUST 被当作会在普通 `execve()` 时被重置的属性。** 内核把新 mm 的 dumpable 重置为当时 `/proc/sys/fs/suid_dumpable` 的值（0 / 1 / 2，PLATFORM-DEPENDENT）。Launcher 在 exec 前的 `PR_SET_DUMPABLE=0` 不能证明 exec 之后仍为 0。
2. **NNP 与已安装且在 NNP 下继承的 seccomp 过滤器跨普通 `execve()` 仍然有效。** 这是 Linux 的既有语义，仍须在目标内核上复验；若偏离，该内核不支持。
3. **UID / GID / 补充组、user / mount / PID namespace、以及未标 `FD_CLOEXEC` 的 FD 跨 `execve()` 保持。** 跳板 MUST 在 exec 前完成向 `uid_runtime` 的转换，且观察 OFD 不得带 `FD_CLOEXEC`（ADR-BA-64 保持）。
4. **Capability 集合按 exec 时的文件与 NNP 规则变化。** 本轮默认在 exec 前已清空 bounding / effective / permitted / inheritable / ambient 集合（见第 6 节方案 B，不保留 `CAP_SYS_ADMIN` / `CAP_CHECKPOINT_RESTORE`）。带文件 capability 的 Node 二进制 MUST 被启动前验证拒绝，否则 NNP 下也会使那些 capability 不可得；若验证失败，失败关闭。
5. **存在从 `execve()` 返回到用户态、直至 audit `la_version()` 完成复立之间的窗口。** 在此窗口内，dumpable 可能为非 0。本轮不以「缩短窗口」代替「窗口内攻击者集合为空」：窗口内的同 kuid 访问必须由第 5 节的独占控制排除，而不是假定 dumpable 仍然有效。

### 4.3 Launcher 初始化时必须记录的状态

Launcher / 跳板在创建子命名空间与写 PTR 之前，MUST 建立并记录下列状态（失败则不得继续）：

| 属性 | 要求 |
|---|---|
| UID / GID | Launcher 以 `uid_launcher` 运行，与 `uid_runtime` 不同，且二者均不为 0。`uid_runtime` 的宿主 kuid 来自第 5 节独占 subuid 范围，此时尚未把生产进程转为该 kuid |
| Capability | Launcher 仅在创建命名空间与写入 `uid_map` / `gid_map` 所需的最小集合内持有特权（通常涉及 `CAP_SETUID` / `CAP_SETGID` / `CAP_SYS_ADMIN` 或等价的文件特权助手）。写入映射并完成挂载锁定之后，跳板在进入 `WRITE_REVOKING` 之前 MUST 丢掉这些特权，进入第 5.4 节的空集合 |
| Dumpable | Launcher 自身 SHOULD 置 0，但这只保护 Launcher，**不是**对后续 Node 的承诺 |
| Namespace | 默认从宿主持有的、已度量的启动环境开始；随后 MUST 创建第 5 节规定的新 user / PID / mount namespace，而不是把「无特权自建 userns」当作运行时自救手段 |
| Procfs | 初始可见的是当时 mount namespace 中的 procfs。锁定后的 procfs 参数见第 5.6 节 |

### 4.4 从 Launcher 到 Node 的强制状态转换

锁定顺序如下。任一步不能被证明完成，MUST 失败关闭，MUST NOT 带着未验证状态 `exec node` 或进入 `READ_ONLY_RUNTIME`。

1. **LAUNCHER_INIT。** 验证 `uid_launcher` / 独占 subuid 范围 / 单元配置（第 5.5、第 17 节）。失败则退出。
2. **NS_ESTABLISHED。** 创建新 user namespace、新 PID namespace、新 mount namespace；一次性写入 `uid_map` / `gid_map`（内核只允许写入一次）；按第 5.6 节重挂载 procfs。失败则退出。
3. **PRE_WRITE_LOCK。** 跳板保持单线程（设计 I）。在该唯一线程上设置并复验 `PR_SET_NO_NEW_PRIVS`。此时可暂时 `PR_SET_DUMPABLE=0`（仅保护写撤销窗口，不作为 post-exec 证明）。
4. **WRITE_REVOKED。** 完成最后官方 PTR 写入与第 10 节方案 A 撤销，进入 `WRITE_REVOKED`。不得在尚未封印时把凭证降到 `uid_runtime`。
5. **UID_TRANSITION。** 丢掉剩余 capability；`setresuid` / `setresgid` 把 real / effective / saved 全部切到命名空间内的运行时身份，清空多余补充组；不得保留 `uid_launcher` 的 saved UID。
6. **PRE_EXEC_LOCKDOWN。** 叠加更紧的 seccomp（单调收紧）：拒绝 `ptrace`、`process_vm_*`、`pidfd_getfd`、把 dumpable 改为非 0 的 `prctl`、以及创建新进程的 `clone` / `clone3` / `fork` / `vfork` / `posix_spawn` 路径；MUST NOT DENY Node 运行时所需的线程型 `clone`（`CLONE_THREAD|CLONE_VM|CLONE_SIGHAND` 等已审查组合）。过滤器 MUST 允许随后将 dumpable 置 0。TSYNC 失败则失败关闭。TSYNC 不等于 NNP 同步。
7. **EXEC_IN_FLIGHT。** `exec node`（已认证映像）。dumpable 被内核重置；NNP、seccomp、UID、命名空间与观察 OFD 应仍然在。此阶段进程 MUST 被视为尚未完成 post-exec 复立，不得执行不可信代码。
8. **POST_EXEC_REESTABLISH。** 动态加载器加载已认证 audit 模块后，**首个模块入口 `la_version()` 在返回前** MUST：重新 `prctl(PR_SET_DUMPABLE, 0)` 并复验；按第 8 节完成 audit 自身认证；复验 UID / NNP / 过滤器存在性 / 命名空间 / 继承 FD 身份。任一失败：立即 `exit_group`，不得返回加载器，不得进入后续加载、constructor、IFUNC 或 JS。
9. **LOADER_BINDING 然后 READ_ONLY_RUNTIME。** 仅当第 8 步成功后，才允许继续官方闭包的身份绑定（第 6–7 节）。绑定失败走第 9 节 fail-stop。之后才允许 Node 官方入口，进入 `READ_ONLY_RUNTIME`。

若第 8 步不能在不可信代码之前及时完成（例如 audit 模块带有 constructor、IFUNC 或未认证依赖，或 `la_version()` 不是最早可执行入口），MUST 拒绝启动，而不是「稍后补置 dumpable」。

### 4.5 同 UID 进程对 procfs 的访问

在第 5 节独占控制成立的前提下：

- 宿主机上普通登录 UID / 其它服务 UID 与 Runtime **不是同一 kuid**，非特权调用者对目标 `/proc/<pid>/fd`、`/proc/<pid>/map_files` 以及受 `PTRACE_MODE_READ_FSCREDS` 约束的相关接口 MUST 失败（预期 `EPERM` 或 `ENOENT`，以目标内核为准，PLATFORM-DEPENDENT，不得伪造固定 errno）。
- 不得把「`pidfd_getfd` 失败」写成「`/proc/<pid>/fd` 也已失败」的证明。二者 MUST 分别测试（ISO-POST-EXEC-PROC-FD）。
- `/proc/<pid>/maps` 与 `smaps` 的跨进程可见性同样不得只引用 Yama。MUST 单独测试（ISO-POST-EXEC-PROC-MAPS）。进程读自己的 `/proc/self/maps` 仍然必须可用，否则第 6 节方案 B 失败关闭。
- 若独占控制不能被证明，MUST 失败关闭，MUST NOT 用 dumpable 或 Yama 顶替。

---

## 5. Runtime UID 与子进程隔离（Runtime UID and Child Process Isolation）

### 5.1 选定架构：保持架构 A，替换独占证明

本轮继续选定 R16 架构 A（专用 Trusted Launcher UID 与运行时 UID），**不**选用把任意同 UID 恶意进程排除出威胁模型的架构 B。本轮修订的是：**独占性不得靠启动时扫描进程列表来推断**，而必须由可执行的 OS / 服务管理器控制来保证。

身份表保持 R16 §3.3：`uid_launcher`、staging 身份、`uid_runtime`、其它 UID。对 PTR inode 的权限保持：运行时只通过继承的只读观察 OFD 观察已封印 PTR。IPC 边界保持：禁止把 PTR 可写 OFD 交给运行时以外且未在清单中的进程。

本轮的独占对象是 **宿主 kuid**（`uid_runtime` 映射到的那个宿主凭证），而不是仅命名空间内的可见 UID 数字。

### 5.2 独占控制（取代扫描）

MUST 同时成立，缺一则失败关闭：

1. **独占 subuid 范围。** `/etc/subuid`（及对应 `subgid`）中有一段范围唯一分配给 Launcher 用户，与任何其它用户的范围无重叠。每次启动 MUST 读取并验证该文件（以及服务单元中声明的范围），不匹配或不可读则失败关闭。这是可验证的部署控制，不是「运维口头保证」。
2. **全新 user namespace，且 `uid_map` / `gid_map` 只写一次。** 由 Trusted Launcher（或其特权助手）创建，把命名空间内运行时 UID 映射到上述独占范围中的一个宿主 kuid。内核只允许该映射被写入一次。写入后，未持有超出本威胁模型的特权的主体不能再把同一宿主 kuid 映射进另一个 namespace，也不能无特权加入该 user namespace。
3. **全新 PID namespace。** 运行时进程树是该 pidns 的仅有成员（初始为跳板，`exec` 后为 Node）。外部非特权进程不能进入该 pidns。
4. **运行时不得再创建具有该 Runtime UID、且拥有独立地址空间或独立 FD table 的新进程。** 见第 5.3 节。因此「同 UID 子进程取得 PTR 写权限」在正常路径上不可达；ISO-SAME-UID-CHILD 覆盖实现违约与过滤失效。

这**不是**第十六轮所克制的「无特权 user namespace 自建」（TM-13）。无特权自建 userns 仍不是默认已批准的隔离手段。本机制是 Launcher 在仍持有创建命名空间所需特权时完成的一次受控建立，随后丢掉特权。

若部署已经位于某个外层 user namespace（例如容器）：MUST 要么成功建立满足同样性质的嵌套命名空间，要么证明当前命名空间已经具备等价独占（映射范围独占、本进程树为唯一占用者、不可被未特权主体加入）。不能证明则失败关闭。MUST NOT 回退到 `/proc` 扫描。

### 5.3 子进程与 Worker 策略

| 路径 | 策略 |
|---|---|
| 线程型 `clone` / `clone3`（Node 运行时所需，含 `CLONE_THREAD|CLONE_VM|CLONE_SIGHAND` 等已审查标志组合） | 允许。过滤器 MUST NOT 在运行时 DENY 这些所需 `clone` |
| `fork`、`vfork`、创建新进程的 `clone` / `clone3`、`posix_spawn`、`child_process`、可产生新 PID 的 `exec` 包装 | 在 PRE_EXEC_LOCKDOWN 之后 MUST 拒绝。失败关闭该系统调用；不得诞生同 Runtime UID 的新进程 |
| Node `worker_threads` / Worker | Worker 与主线程**共享 FD table**，不是进程隔离边界。不得把「Worker 是另一线程」写成 PTR FD 或 procfs 隔离。Worker 策略保持先前轮次的（1）+（2）而非（3）：要么不启用可执行不可信代码的 Worker，要么把 Worker 当作同一安全域内的额外执行者，并依赖已封印 PTR 与禁止可写重开。ISO-WORKER-FD 必须覆盖共享 FD table |
| 原生附加线程 | 受同一 seccomp 与 NNP 约束 |

运行期间 MUST NOT 允许创建具有相同 Runtime UID 的其它进程。服务管理器 MUST NOT 再为同一独占 kuid 启动第二个单元。第二次启动尝试 MUST 失败关闭（ISO-UID-EXCLUSIVITY），其证据必须是映射 / 单元 / subuid 控制，而不是「第二次扫描时看见了第一个进程」。

### 5.4 Capability、NNP、seccomp

进入 `exec node` 之前，bounding set 与 effective / permitted / inheritable / ambient 集合 MUST 为空。明确禁止保留 `CAP_SYS_PTRACE`、`CAP_SYS_ADMIN`、`CAP_CHECKPOINT_RESTORE`、`CAP_DAC_OVERRIDE`、`CAP_FOWNER`、`CAP_LINUX_IMMUTABLE`。这与第 6 节方案 B 一致：本轮不靠高权限 capability 读 `map_files`。

`PR_SET_NO_NEW_PRIVS` MUST 已在跳板唯一线程上设置并复验，并在 exec 后于 `la_version()` 中再次确认。逐线程 NNP 论证（ADR-BA-60）保持。

seccomp 保持单调收紧（ADR-BA-57）。本轮只允许叠加更紧的过滤器。补充一条 MUST：若过滤器提及 `PR_SET_DUMPABLE`，它 MUST 允许把 dumpable 置 0，MUST NOT 允许改回非 0，以免堵死第 4.4 步 8。

### 5.5 服务管理器与独占的可验证条件

服务管理器（例如钉死配置的 systemd 单元）MUST：

- 只通过 Trusted Launcher 启动该运行时，且只有一个单元被授权使用该独占 subuid 范围 / 宿主 kuid；
- 该系统用户无登录壳、不在 sshd / PAM 允许集合中，启动前可验证；
- 单元文件、subuid 与实际 `uid_map` 一致，启动前校验，失败关闭。

MAY 使用 `DynamicUser=` 一类由管理器分配的动态用户，但 MUST 仍能证明分配范围不与其它单元重叠，且不能把「DynamicUser 文档」单独当作已验证事实。本轮测试未运行。

### 5.6 procfs 挂载约束

在新 mount namespace 中，procfs MUST 以至少 `hidepid=2` 重新挂载（若内核支持更严的 `hidepid` / `subset=pid`，SHOULD 采用，须在兼容性矩阵中列明）。MUST NOT 把一个可让其它域列举描述符的 `gid=` 授予运行时补充组。若无法按该参数挂载或挂载后复验失败，失败关闭。本约束是纵深防御，不能单独替代第 5.2 节的 kuid 独占。

### 5.7 本项结论

P0-01 在第 4–5 节状态机、独占控制、子进程策略与 post-exec 复立被接受时，为 **CONDITIONALLY CLOSED — DESIGN ONLY**。不得写成运行时已验证。不能建立独占控制或不能在不可信代码前完成 post-exec 复立的部署 MUST 失败关闭。root / `CAP_SYS_PTRACE` / 宿主机管理员仍不在可证明边界内。

---

## 6. 加载器对象身份验证（Loader Object Identity Verification）

### 6.1 必须作出的架构选择

R16 不能同时保留「清空 capability」与「用 `/proc/self/map_files` 取实际映射对象」。本轮 MUST 选择其一，不得并存。

**方案 A（保留必要 capability）——本轮明确不选用。** 要稳定读取 `/proc/self/map_files`，通常需要在初始 user namespace 中保留 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE`。该特权的生命周期若覆盖 `exec node` 之后的 `dlopen` / constructor 窗口，就会把高权限 capability 暴露给不可信 Node 代码、Worker 或（若创建失败）子进程，攻击面不可接受。若只在 audit 早期使用再撤销，则无法覆盖此后的动态加载，身份绑定会在第一次后续 `dlopen` 时断裂。兼容性上也把支持范围绑到「允许生产 Node 持有这些 cap」的内核 / 容器策略，与架构 A 的空集合要求冲突。

**本轮选定方案 B：不依赖高权限 capability 的验证机制。**

### 6.2 方案 B：如何取得实际映射对象的身份

进程读自己的 `/proc/self/maps` 或 `/proc/self/smaps` **不**需要 `CAP_SYS_ADMIN` 或 `CAP_CHECKPOINT_RESTORE`。内核在每一行中导出该 VMA 对应文件的 **dev 与 inode**，来源是 VMA 的 `vm_file` / `file_inode`，不是对 pathname 列做路径查找。pathname 列可以截断、显示 `(deleted)` 或造成误导，**MUST NOT** 作为身份。

在 `la_objopen()` 中（该调用发生在对象已被映射之后；是否早于该对象的 constructor / IFUNC 仍是目标 glibc 上必须测试的前提）：

1. 用 `link_map` 的加载地址（`l_addr` / 等价的 map start）在 `/proc/self/maps` 中定位属于该对象的 PT_LOAD 等文件映射。找不到、inode 为 0 却声称是文件对象、或 `maps` 不可读，视为证据不完整，走第 9 节 fail-stop。
2. 将 maps 中的 dev + inode 与预先认证、此时仍打开的那一枚 FD 的 `fstat` 结果比对。不匹配则 fail-stop。
3. 内容摘要在**同一已认证 FD** 上复验（该 FD 指向同一 inode，且认证后不可变 / 已封印）。不得对已重定位的内存映像做「当作文件内容」的摘要。
4. `link_map` 指针值、SONAME、`la_objsearch` 返回的路径字符串，都 MUST NOT 单独作为信任根。

这不是 R16 所拒绝的「事后路径型 maps 检查」。被拒绝的是用 pathname 或同名候选文件冒充已映射对象。本方案用的是 `la_objopen` 时点上、内核为该 VMA 导出的对象身份，再与仍打开的已认证 FD 绑定。

路径替换、符号链接、TOCTOU、加载器缓存：`la_objsearch` 仍只允许返回 `/proc/self/fd/N`（N 为已认证 FD），且目标 glibc 上 MUST 证明失败后不会静默回退到 `LD_LIBRARY_PATH`、默认目录、`ld.so.cache`、RPATH / RUNPATH 或 hwcaps 路径（保持 R16 算法，ADR-BA-61 对含 `/` 的 `DT_NEEDED` 默认拒绝）。已认证 FD 在预打开到该对象复验完成（对可能再 `dlopen` 的对象，直到加载关键段结束）之间 MUST NOT 关闭，以防止编号复用。绑定树上的 TCB 对象在认证后 MUST 不可变。

### 6.3 验证时点与必须缩小的保证

方案 B 的 VMA 身份读取发生在对象被映射之后。若目标 glibc 上可以证明 `la_objopen()` 早于该对象的 constructor 与会执行代码的 IFUNC，则本设计声称的是 **constructor / IFUNC 前的身份认证**。本轮未运行该测试，因此：

- MUST 在兼容性矩阵中把该时序列为失败关闭前提，而不是未经验证的平台保证；
- 若某一对象无法证明副作用前认证，MUST 拒绝将该对象纳入完整可加载集合，或将整个 dependency closure 标记为 UNRESOLVED 并失败关闭；
- MUST NOT 在未证明时声称「已完成加载前认证」。

### 6.4 各类对象的身份验证策略

SONAME allowlist 只是名称策略，MUST NOT 代替实际映射对象的身份验证。

| 对象 | 策略 |
|---|---|
| 官方 Node `.node` addon | 必须出现在 exec 前完整可加载集合中；按第 6.2 节在 `la_objopen` 绑定 dev/inode/digest。不在集合中则 fail-stop |
| 每一个 `DT_NEEDED` 依赖 | 递归预打开与预认证；含 `/` 的名称默认拒绝；每项都在 `la_objopen` 做同一绑定。运行时新出现的名称视为失败 |
| `dlopen()` / `dlmopen()` 引入的对象 | 名称必须已在集合中；每个 link-map namespace 都走同一规则，不得因新 namespace 回退搜索路径；已映射不是免检 |
| 可能运行 constructor 或 IFUNC 的对象 | 必须能证明认证早于这些副作用，否则拒绝纳入集合 |
| rtld audit 模块自身 | 见第 8 节。信任根是 Launcher 提供的已认证身份，不是模块自述。在 `la_version()` 用自身 VMA 的 dev/inode 与 Launcher 副本比对 |
| audit 模块的依赖闭包 | 默认 MUST 为空（除加载器 / 已列入 TCB 且在 exec 前预认证的对象外）。任何依赖 MUST 同样无未证明的 constructor / IFUNC 窗口，否则拒绝 exec |

### 6.5 本项结论

P0-02 在选定方案 B、撤回 `map_files`+清空 capability 的矛盾前提、并接受第 6.3 节对未证明 glibc 时序缩小保证时，为 **CONDITIONALLY CLOSED — DESIGN ONLY**。本轮未在目标 glibc / 内核上执行绑定测试。不得写成运行时已验证或完整加载前认证已经实现。

---

## 7. 动态依赖闭包（Dynamic Dependency Closure）

完整可加载集合（官方 Node 映像、ld.so、audit 模块及其允许的依赖、递归 `DT_NEEDED`、允许的 `dlopen` / `dlmopen` 目标、官方 `.node`、hwcaps 选择结果）MUST 在 `exec node` 前由 Supervisor 在已认证只读绑定树上预打开为 `O_RDONLY` FD，计算摘要，核验 ELF 头、Build ID、device / inode、mount identity，并复验不可变 / 封印状态。FD 在加载关键段内不得关闭。

加载算法保持 R16 §4.3 的十二步结构，仅将步骤 11–12 的「打开 `map_files`」替换为第 6.2 节的 `/proc/self/maps` dev+inode 绑定。`la_objsearch` 只返回 `/proc/self/fd/N` 的要求保持。无法在 constructor / IFUNC 前证明的对象不得进入闭包。惰性 NSS / locale / iconv 等残差保持：若它们会引入闭包外对象，MUST 在启动前排除或预先纳入并认证，否则失败关闭。

运维保证「镜像不可变」仍然不是证明。可度量根哈希若被采用，仍只是可选前提，不是方案 C 已实现。

---

## 8. Audit 模块自身认证（Audit Module Self-Authentication）

### 8.1 信任根

audit 模块的信任根 MUST 是 Trusted Launcher 在 `exec node` 之前完成的预认证结果：模块文件的内容摘要、ELF 身份、device / inode / mount identity，以及「无 constructor / 无 IFUNC / 无未批准 `DT_NEEDED`」的 ELF 结构检查。该结果 MUST 被写入一枚跨 exec 继承的、只读且已封印的 **Authority 身份副本 FD**（或等价的已认证只读对象），由跳板在 exec 前交接。

MUST NOT 使用 audit 模块自身嵌入的声明、自描述摘要或自报 SONAME 作为唯一信任依据。模块可以携带一个期望值以便对照，但通过条件是与 Launcher 副本一致，而不是「模块说自己可信」。

### 8.2 与 Launcher 已认证对象的绑定

`LD_AUDIT` / `DT_AUDIT` 的安装路径保持 R16 的优先顺序：优先 `DT_AUDIT` 指向绑定树上已认证模块；若使用 `LD_AUDIT`，必须由 Supervisor 在已剥离环境中写入，且只指向已认证 inode（通常为 `/proc/self/fd/N`）。`DT_DEPAUDIT` 若出现，其目标必须在完整可加载集合中，否则拒绝 exec。`LD_PRELOAD` 非空或非已认证对象则拒绝 exec。

exec 之后，模块代码一旦开始运行，MUST 立即（见第 8.3 节）用 `/proc/self/maps` 中自身文本 VMA 的 dev+inode 与 Authority 副本中的期望身份比对，并在仍打开的已认证模块 FD 上复验摘要。不匹配则第 9 节 fail-stop。

### 8.3 constructor 窗口

若 audit 模块或其依赖存在 `DT_INIT` / `DT_INIT_ARRAY` / `DT_PREINIT_ARRAY`、IFUNC、或会在 `la_version()` 之前执行的初始化，则存在「尚未认证就先执行代码」的窗口。本轮 MUST 关闭该窗口，而不是事后承认：

- Launcher 在 exec 前解析 audit 模块 ELF，若发现上述入口或未批准依赖，MUST 拒绝 `exec node`；
- audit 模块 MUST 以可审查的 C 构建产出，避免隐藏的 CRT / C++ 静态初始化；
- 因此，模块的第一个约定入口是 `la_version()`。该函数在做任何其它工作之前 MUST 先完成第 8.2 节自身认证与第 4.4 步 8 的 post-exec 复立；
- 若实现或目标 glibc 仍能在 `la_version()` 之前运行模块代码，该构建 / 该 glibc 不支持，MUST 失败关闭，而不是缩小成「差不多足够早」。

自身认证失败时，MUST 在执行其它不可信代码（其它对象的 constructor、IFUNC、Node 入口、JS）之前 `exit_group`。

### 8.4 本项结论

与第 9 节一并，P0-03 为 **CONDITIONALLY CLOSED — DESIGN ONLY**。目标 glibc 上 audit 加载时序仍为 UNVERIFIED / NOT RUN。

---

## 9. 不可返回的 Fail-Stop 语义（Non-Returning Fail-Stop Semantics）

### 9.1 `la_objopen()` 的语义约束

`la_objopen()` 的返回值用于设置 audit binding flags，**并不**提供拒绝对象加载的通用机制。本轮 MUST NOT 把返回 0（或任何其它返回值）描述为拒绝加载、卸载对象或阻止 constructor / IFUNC 执行。返回到动态加载器，就意味着加载器可以继续其正常路径，包括完成 relocation 与稍后运行 constructor。

### 9.2 真正的不可继续执行路径

当实际加载对象身份验证失败、无法执行验证、或证据不完整时，以及当 audit 自身认证或 post-exec 复立失败时：

1. 调用路径 MUST 是直接的 `exit_group`（syscall `__NR_exit_group`，或对整个线程组等价且不可返回的终止）。MUST NOT 调用会运行 `atexit` / 析构 / JS 异常处理的 `exit()` 或抛出异常。
2. 调用位置：`la_version()`（自身认证或 post-exec 复立失败）；`la_objsearch()`（无法把名称绑定到已认证 FD，或即将返回会允许回退的值）；`la_objopen()`（第 6.2 节比对失败或证据不完整）。MUST 在发现失败之后、**返回加载器之前**调用。
3. 该路径 MUST 被证明发生在相应对象的 constructor、IFUNC 或不可信 JS 之前；若对某对象无法证明，该对象不得进入闭包，否则整个闭包 UNRESOLVED 并在启动路径上 fail-stop。
4. 调用路径 MUST NOT 返回动态加载器。实现 MUST 使用编译器与审查可确认的不可返回标注，并禁止在其后放置任何代码。
5. MUST NOT 存在可通过异常处理、audit 回调、信号处理器或 `longjmp` 恢复到加载继续状态的路径。若安装信号处理器，它们 MUST NOT 在 fail-stop 之后恢复加载。`exit_group` 不是同步信号，普通用户态处理器不能「抓住它并继续」。
6. 失败后终止的是**整个进程**（整个线程组），而不是「仅当前加载操作」。不得留下一个已映射未认证对象的进程继续运行。
7. MUST NOT 存在降级到未经认证对象继续执行的 fallback，包括：改回搜索路径、忽略 audit、跳过复验、或把错误记日志后返回成功。

`exit_group` 的依赖条件：此时进程已 exec 到已认证映像，audit 模块已通过第 8 节允许的方式开始执行；该 syscall 不依赖 libc 析构，也不依赖尚未建立的 production trust。若 `exit_group` 本身失败（极端平台异常），进程 MUST 立即执行不可返回的停机备用路径（例如再尝试 `_exit` / 非法指令陷阱），仍不得返回加载器；该备用路径须在实现审查中列出。本轮未测试这些失败模式，标记 UNVERIFIED。

特权追踪器（超出边界）可能在终止路径上干涉；这不扩大本设计的可证明边界。

---

## 10. PTR inode 不可逆写入能力撤销（PTR Irreversible Write Revocation）

R16 方案 A 的设计结论保持为 **CONDITIONALLY CLOSED — DESIGN ONLY**。本轮不得将其升级为 implementation verified 或 CLOSED — VERIFIED。

必须保留并细化的安全语义：

1. 清除已有 writable shared mappings。
2. 关闭所有 writable OFD 和别名。
3. 执行 `F_SEAL_WRITE`（在已有的 `F_SEAL_SHRINK | F_SEAL_GROW` 之后）。
4. 对 `EBUSY` 等失败情况 fail closed；不得改装 `F_SEAL_FUTURE_WRITE` 后继续。
5. 验证 seal 状态（`F_GET_SEALS` 必须包含 WRITE / SHRINK / GROW）。
6. 验证最终内容 digest（经撤销 FD 或独立只读 OFD 完整复哈希）。
7. 最后执行 `F_SEAL_SEAL`，并再次 `F_GET_SEALS`。
8. `F_SEAL_FUTURE_WRITE` MUST NOT 替代 `F_SEAL_WRITE`；它不撤销已经存在的可写共享映射。
9. `O_RDONLY` FD、`F_GETFL`、关闭已有 FD、或 `mprotect` 失败，MUST NOT 单独作为 inode 不可写性的证明。

写能力定义保持 ADR-BA-66：成功变异该 inode 的内容，或建立新的可写共享映射的能力。方案 A 仍不证明 `open(O_RDWR)` 本身失败。互斥量 memfd 仍不得安装 `F_SEAL_WRITE`。FD5 / ADR-BA-64 保持为观察通道。时序保持：写撤销在设计 I 的最后官方写入之后、UID 转换与 `exec node` 之前完成。

新增与保留的对抗测试见第 15.2 节，每项必须写明 Linux 内核版本、调用主体、FD 权限、映射状态，以及预期 errno 或预期终止。本轮全部 NOT RUN。

---

## 11. 源码信任闭合（Source Trust Closure）

本项是独立验收门。本轮只定义设计与验收条件，不修改源码。协议文档完善 MUST NOT 自动关闭源码缺陷。在实际源码变更并经独立安全审查之前，P0-04 / P0-SOURCE-01 的**源码缺陷**保持 **OPEN**。当前树已再次阅读并证实该缺陷仍在；针对整改设计的验收测试为 NOT RUN，故整改是否生效仍为 UNVERIFIED。若第 11.2 节设计被接受，其**整改设计**为 **CONDITIONALLY CLOSED — DESIGN ONLY**。

### 11.1 当前源码事实（撰写时再次阅读）

运行时 tip `42a387a`（亦为撰写时 PR head 所含运行时）上：

- `src/auth/production-bootstrap.ts` 第 431–436 行：公开 `bootstrapProductionTrustedRuntime()` 直接调用 `applyOfficialProductionTrustEstablishment()`。
- `src/auth/process-trust.ts` 第 154–164 行与第 237 行：模块求值时从 `process.env` 捕获并冻结环境声明；第 356–381 行在 `productionRequested` 为真且非 mixed 时将该声明转变为 `mode === "production"` 且 `productionTrustEstablished: true`。
- `src/index.ts` 第 479–488 行公开导出 `bootstrapProductionTrustedRuntime`；`package.json` `exports["."]` 指向 `./dist/index.js`。

因此：普通 SDK consumer 只要能在导入前布置环境变量并调用公开 API，就可以触发官方 trust establishment 路径。模块求值本身虽不把身份标为已建立，但冻结声明来自调用方可控的环境。

### 11.2 源码安全边界设计

获批后的实现 MUST 满足：

1. **普通 public API MUST NOT 建立 production trust。** 特别是，公开的 `bootstrapProductionTrustedRuntime()` MUST NOT 调用 `applyOfficialProductionTrustEstablishment()` 或任何等价的身份建立函数。若该公开函数保留，它只允许附着到**已经**由 Launcher Authority 路径建立的生产身份；若尚未建立，MUST 失败关闭，MUST NOT 建立。
2. **调用方可控的环境 MUST NOT 作为 production trust 的授权来源。** 模块求值时冻结的环境声明至多作为一致性核对或「曾有人请求生产模式」的记录，MUST NOT 单独把 `productionTrustEstablished` 置真。伪造 `COGNIWEAVE_RUNTIME_MODE=production` 及其它 `PROCESS_TRUST_*` 变量 MUST NOT 成功建立生产身份。
3. **普通 SDK consumer MUST NOT 能自行调用官方 trust establishment 路径。** `applyOfficialProductionTrustEstablishment` 以及任何后继建立函数 MUST NOT 成为包根导出，也 MUST NOT 能被公开 TS / JS API 间接触发。测试夹具路径不得成为生产可达路径。
4. **Production identity MUST 来自经认证的 Launcher Authority。** 唯一允许的建立路径是：已认证跳板 / 官方 native 入口在验证跨 exec 继承的 Authority 身份副本（封印只读 FD，或经已规定的 SCM_RIGHTS / 对端凭证）之后，于同一 TCB 包内调用不可被公开 JS 触及的内部建立函数。失败则失败关闭，不得降级为「按环境变量继续」。
5. **必须定义并在获批实现后执行的测试**（本轮仅为设计，NOT RUN）：见第 15.4 节 SRC-*。须证明普通进程、伪造环境变量、直接 API 调用和模块导入顺序都不能建立 production trust；并断言无成功 HELLO、无 Production Identity、无 SQL 连接、无持久 Store、无 migration、无 journal recovery、无 `listen`。

### 11.3 本项结论

整改设计为 **CONDITIONALLY CLOSED — DESIGN ONLY**。源码缺陷保持 **OPEN**，直至实际源码变更与独立安全审查。本轮无源码变更。

---

## 12. OpenBot 信任服务集成契约（OpenBot Trusted Service Integration Contract）

本项同样是独立验收门。本轮只定义契约，不实现组件。不得以 mock、接口声明或本地内存实现证明生产集成已完成。P0-05 / P0-SOURCE-02 的**实现缺口**保持 **OPEN / UNVERIFIED**。若第 12.2 节契约被接受，其**契约设计**为 **CONDITIONALLY CLOSED — DESIGN ONLY**。

### 12.1 当前证据（再次核验）

CogniWeave `createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()`（第 330–342 行）仍为硬编码 `required_service_missing` 失败关闭；第 472–477 行在非 simulated 路径上调用它们。锁定 OpenBot 对象 `d20d7f7` 上仅见设计契约与诊断域 DelegationStore，未见与 CogniWeave Trusted Runtime 官方启动路径的生产集成代码（见第 0.5 节）。

### 12.2 生产集成契约

1. **Trusted Principal 的真实来源。** MUST 是 OpenBot 官方身份服务中，已由该平台签发并受其生命周期约束的 Principal，而不是请求参数、调用方声明、环境变量、诊断内存存储或测试夹具。CogniWeave 只通过官方启动装配注入的 `TrustedPrincipalProvider` 取得它；该实现必须由 OpenBot 集成在获批后提供，并由 Launcher / 官方装配选中，不得由请求方替换。
2. **Principal 与 Tenant、Actor、Subject 的绑定。** MUST 保持既有 CW-09-02 规则：可用的 Trusted Principal 的 `tenantId` 必须等于 Subject 的 `tenantId`；Actor / Caller / Subject 绑定不得接受 `delegatedActorFor` 或调用方提交的 `ctx.bindings` 作为权威来源。授权层 MUST 独立再验证这些关系。
3. **Delegation Record 语义。** 签发、持久化、读取、验证、撤销与过期 MUST 定义在 Durable Delegation Store 上。持久化 MUST 是可在进程重启后仍存在的官方存储，而不是进程内内存表。每次使用 MUST 重新验证（委托者等于 Subject、未过期、未被撤销、记录未被篡改、租户一致）。验证失败 MUST 拒绝该次授权，不得缓存「曾经有效」。
4. **防止调用方声明 Principal 或伪造 Delegation。** 生产路径 MUST 拒绝调用方注入的 Principal、松散 Binding Query 与松散 Delegation Store 参数。非官方实现不得通过装配守卫。
5. **生产启动时服务缺失 MUST 失败关闭。** 当前硬编码失败是「未配置」的正确方向，但不是生产集成已完成的证据。获批实现中，真实 Provider / Store 不可用、不可验证或与官方装配未绑定时，仍 MUST 失败关闭，MUST NOT 回退到 simulated、内存或调用方提供的实现。副作用禁令与第 15 节相同；若当前 tip 仍存在「先连接 Postgres 再因 Provider 缺失失败」的缺口（R16 残差第 9 项），获批实现 MUST 先关掉它。
6. **信任边界与测试责任。** OpenBot 负责官方 Provider / Durable Store 的实现正确性、签发与撤销的真实性，以及其存储后端的耐久性测试。CogniWeave 负责：官方装配只接受已祝福的实现、生产缺失失败关闭、每次使用再验证钩子被调用、调用方注入被拒绝。任一方用 mock 代替真实生产对象，都不得把本项标为 CLOSED — VERIFIED。跨仓库集成测试必须钉在明确的双方修订上，而不是「工作副本 HEAD」。

### 12.3 本项结论

契约设计为 **CONDITIONALLY CLOSED — DESIGN ONLY**。真实生产集成保持 **OPEN / UNVERIFIED**。本轮不实现这些组件。

---

## 13. 安全状态机（Security State Machine）

```
LAUNCHER_INIT
    → (失败) FAIL_CLOSED
    → NS_ESTABLISHED
    → PRE_WRITE_LOCK
    → WRITABLE（最后官方 PTR 写入）
    → WRITE_REVOKING
    → WRITE_REVOKED / WRITE_SEAL_SEALED
    → UID_TRANSITION
    → PRE_EXEC_LOCKDOWN
    → EXEC_IN_FLIGHT      （dumpable 可能被重置；尚未复立，禁止不可信代码）
    → POST_EXEC_REESTABLISH（la_version：dumpable=0、audit 自身认证、属性复验）
    → LOADER_BINDING
    → READ_ONLY_RUNTIME
```

任何迁移失败、证据不完整或时序无法证明，MUST 进入 `FAIL_CLOSED` 并 `exit_group`（exec 后）或在 exec 前终止跳板，且 MUST NOT 回退到 `WRITABLE`、MUST NOT 解除封印、MUST NOT 进入 `READ_ONLY_RUNTIME`。`EXEC_IN_FLIGHT` 不是已批准的可停留状态；它只描述必须被第 5 节独占控制覆盖、并由 `POST_EXEC_REESTABLISH` 结束的窗口。

跨进程方案 B 线性化、认领字、发布字与绑定头字段布局不因本状态机而重开。

---

## 14. 失败矩阵（Failure Matrix）

| 失败条件 | 阶段 | MUST 行为 | 禁止的降级 |
|---|---|---|---|
| subuid 范围缺失、重叠或与单元声明不一致 | LAUNCHER_INIT | 终止，不创建运行时命名空间 | 回退到 `/proc` 扫描后继续 |
| 无法创建 user/pid/mount namespace 或一次性写入映射 | NS_ESTABLISHED | 终止 | 在共享 UID 域中继续并声称已隔离 |
| 无法按要求重挂载 procfs | NS_ESTABLISHED | 终止 | 使用未锁定 procfs 继续 |
| `F_SEAL_WRITE` 返回 `EBUSY` 或其它错误，或复哈希不匹配 | WRITE_REVOKING | 终止，不 `exec node` | 改用 `F_SEAL_FUTURE_WRITE`、忽略映射、或只关闭 FD |
| UID 转换失败、仍保留 saved launcher UID 或非空 capability | UID_TRANSITION | 终止 | 以特权或混合身份 exec |
| TSYNC 失败，或过滤器会 DENY 所需线程 `clone`，或过滤器禁止 dumpable 置 0 | PRE_EXEC_LOCKDOWN | 终止 | 跳过过滤器或放宽过滤器 |
| audit 模块 ELF 含 constructor / IFUNC / 未批准依赖 | `exec` 前 | 拒绝 exec | 先 exec 再补看 |
| `la_version()` 不能复立 dumpable=0，或自身认证失败 | POST_EXEC_REESTABLISH | 立即 `exit_group` | 返回加载器、稍后补救、继续加载 |
| 映射对象 dev/inode/digest 不匹配，或 `maps` 不可用 | LOADER_BINDING | 立即 `exit_group` | `la_objopen` 返回 0 并继续、回退搜索路径 |
| 无法证明 constructor / IFUNC 前认证 | 闭包构造 / 加载 | 拒绝该对象或整个闭包 UNRESOLVED 并失败关闭 | 先加载再补证 |
| 公开 API 或环境声明试图建立 production trust（获批整改后） | 源码边界 | 拒绝建立，失败关闭 | 把冻结环境声明当真 |
| 生产 Provider / Durable Store 缺失或非官方 | 官方装配 | 失败关闭 | simulated、内存、调用方注入 |
| 安全属性在目标环境不可证明 | 任何部署 | 失败关闭，标为不支持 | 「部署环境会保证」 |

所有失败路径 MUST 断言：无成功 HELLO，无 Production Identity，无 SQL 连接，无持久 Store，无 migration，无 journal recovery，无 `listen`。

---

## 15. 对抗测试矩阵（Adversarial Test Matrix）

测试设计不等于测试执行。下列全部为 **NOT RUN**。本轮未执行其中任何一条，也未进行生产操作或改动运行时。每一失败路径都必须断言第 14 节副作用禁令。必须使用显式屏障与确定性交织，不得只靠 `sleep` 或随机调度。不确定的内核行为标记 PLATFORM-DEPENDENT，不得伪造固定 errno。不得把这些条目写成已经通过。

### 15.1 ISO-*：P0-01 post-exec 隔离（强制项）

| 测试 | 攻击者能力 | 步骤 | 预期结果 | 失败行为 | 证据要求 |
|---|---|---|---|---|---|
| ISO-EXEC-DUMPABLE-RESET | 测试者控制 Launcher 与可观测的 `/proc/sys/fs/suid_dumpable` | 记录 exec 前 dumpable、exec 后且 `la_version` 复立前的 dumpable、复立后的 dumpable | exec 后、复立前的值等于当时 `suid_dumpable`（PLATFORM-DEPENDENT，不必为 0），证明 exec 前设置不自动保留；复立后为 0 | 若复立失败，进程 `exit_group`，无副作用 | 目标内核版本；三次采样的精确时序屏障；不得只记录 exec 前的 0 |
| ISO-POST-EXEC-PROC-FD | 非特权、不同宿主 kuid 的进程；以及（对照）若能构造的同 kuid 进程 | exec 后尝试打开目标 `/proc/<pid>/fd/N`（含 PTR 观察 OFD） | 不同 kuid 必须失败（`EPERM` / `ENOENT` 等，PLATFORM-DEPENDENT）。同 kuid 若可被构造，视为独占控制失败 | 独占控制失败则运行时不得进入 READ_ONLY_RUNTIME | 分别记录 `PTRACE_MODE_READ_FSCREDS` 路径，不得用 `pidfd_getfd` 结果代替；不得把 Yama 配置当作本项通过证据 |
| ISO-POST-EXEC-PROC-MAPS | 同上 | 读取目标 `/proc/<pid>/maps`、`smaps` | 不同 kuid 的跨进程读取必须按目标内核的 READ 规则失败或不可见；`/proc/self/maps` 对运行时自身必须可读 | 自身 `maps` 不可读则方案 B 失败关闭 | 与 Yama ATTACH、与 `pidfd_getfd` 分列证据 |
| ISO-SAME-UID-CHILD | 在过滤失效或违约实现中诞生的同 UID 子进程 | 子进程尝试取得 PTR 写引用、建立可写共享映射、或经 `/proc/<pid>/fd` 复制 | 正常配置下子进程不得诞生；若诞生，写入必须因封印失败，且本测试记为隔离违约 | 不得进入生产运行 | 需同时记录 seccomp 拒绝与封印结果 |
| ISO-RUNTIME-SPAWN | 已进入 READ_ONLY_RUNTIME 的 Node 代码 | 调用 `fork` / `clone`（新进程）/ `clone3` / `posix_spawn` / `child_process` | 系统调用被拒绝；无新 PID | 诞生新进程则失败关闭该部署配置 | 过滤器标志与 errno（PLATFORM-DEPENDENT） |
| ISO-WORKER-FD | 同进程 Worker / `worker_threads` | 在 Worker 中观察 FD table、尝试写 PTR、尝试重开可写 OFD | 证明 FD table 共享；写入与可写重开失败（封印）；不得把 Worker 写成隔离边界 | 若 Worker 能成功写 PTR，本项失败，运行时不可接受 | 明确「共享 FD table」证据，而不是「另一线程 ID」 |
| ISO-UID-EXCLUSIVITY | 尝试第二份服务单元、重叠 subuid、对已写入的 `uid_map` 再次写入、在命名空间外使用同一宿主 kuid | 按第 5.2 / 5.5 节逐项攻击 | 第二次启动、重叠范围、二次写映射均失败；证据是 OS 控制，而不是「扫描时看见了第一个进程」 | 任一控制可被绕过则不得声称独占 | 必须包含对扫描方法的否定：仅扫描的通过不构成本项通过 |

### 15.2 PTR-SEAL-*：保留并细化的方案 A 测试（强制项）

每项必须记录：Linux 内核版本、调用主体、FD 权限、映射状态、预期 errno 或预期终止。全部 NOT RUN。

| 测试 | 要点 |
|---|---|
| PTR-SEAL-WRITE-MAPPING | 存在可写共享映射时 `F_SEAL_WRITE` 应为 `EBUSY`（或目标内核等价失败）并失败关闭；拆除映射后安装成功。不得用 `F_SEAL_FUTURE_WRITE` 顶替 |
| PTR-SEAL-FALLOCATE-PUNCH-HOLE | 封印后对 PTR inode 的 `FALLOC_FL_PUNCH_HOLE` 等必须失败或被证明不造成内容变异；若目标内核允许变异，该内核不支持 |
| PTR-SEAL-MADV-REMOVE | 封印后 `MADV_REMOVE` / 等价打孔语义必须不能变异已封印 inode；PLATFORM-DEPENDENT |
| PTR-SEAL-ASYNC-IO | 已提交的异步写在封印前后的完成结果必须被测定；若封印后仍可完成变异，失败关闭该内核 |
| PTR-SEAL-FTRUNCATE | 封印后截断 / 扩展必须失败（与 `F_SEAL_SHRINK` / `GROW` 一致） |
| PTR-SEAL-ALIAS-FD | `dup*` / `fcntl(F_DUPFD*)` / `/proc/self/fd` 再打开所得 alias 在 `F_SEAL_WRITE` 后不得成功写入。`open(O_RDWR)` 本身不必失败 |
| PTR-SEAL-EXTERNAL-PROCESS | 外部主体经 `pidfd_getfd` / `SCM_RIGHTS` / procfs 取得引用后，封印已成功时不得成功写入；封印前窗口依赖第 5 节独占 |
| PTR-SEAL-FAIL-CLOSED | 任一封印步骤失败，不得 `exec node`，不得进入 `READ_ONLY_RUNTIME`，必须断言副作用禁令 |

R16 的 PROC-FD-REOPEN-RW、PIDFD-GETFD-WRITABLE、SCM-RIGHTS-WRITABLE、DUP-ALIAS-WRITABLE、FUTURE-WRITE-*、SEAL-*、WRITE-REVOKE-RACE、EXEC-READONLY-PERSISTENCE 保持，仍为 NOT RUN。

### 15.3 BIND-* / FS-*：加载器身份与 fail-stop（强制项）

至少覆盖：同 SONAME 不同 inode；相同 inode 内容被原地修改；manifest digest mismatch；FD 替换；FD 关闭后编号复用；`/proc/self/fd/N` reopen；loader search fallback；`LD_AUDIT` / `DT_AUDIT` / `DT_DEPAUDIT`；constructor 触发的 `dlopen` / `dlmopen`；IFUNC resolver；多 namespace；递归 `DT_NEEDED`；glibc hwcaps；`ld.so.cache`；已映射与未映射对象的身份差异；**自身 `maps` 可读且 dev+inode 与已认证 FD 一致**；**`map_files` 在无 cap 时失败不得再被当作必选前提**。

新增 fail-stop 与自身认证测试（全部 NOT RUN）：

| 测试 | 要点 |
|---|---|
| FS-LA-OBJOPEN-RETURN-NOT-REFUSE | 在受控夹具中让 `la_objopen` 只返回 0 而不 `exit_group`，证明对象仍可完成加载 / constructor（作为反例，说明返回值不是拒绝机制） |
| FS-EXIT-GROUP-NO-RETURN | 验证失败后必须 `exit_group`，加载器不再被返回，无后续 constructor / JS / 副作用 |
| FS-SIGNAL-NO-RESUME | 安装用户态信号处理器不得在 fail-stop 后恢复加载 |
| AUDIT-SELF-AUTH-BEFORE-LA-VERSION | 带 constructor 的 audit 模块必须在 exec 前被拒绝 |
| AUDIT-TRUST-ROOT-NOT-SELF | 模块自述摘要与 Launcher 副本不一致时必须在 `la_version` 中 fail-stop |
| AUDIT-DEP-CLOSURE | 未预认证的 `DT_NEEDED` 必须导致拒绝 exec |

### 15.4 SRC-*：源码信任闭合（设计项，本轮不改源、不跑）

| 测试 | 要点 |
|---|---|
| SRC-ORDINARY-PROCESS | 普通非生产进程导入 SDK 并调用公开 API，不得建立 production trust |
| SRC-FORGED-ENV | 导入前伪造 `COGNIWEAVE_RUNTIME_MODE=production` 及其它信任环境变量，再调用公开 `bootstrapProductionTrustedRuntime()`，不得建立 production trust（获批整改后的预期；当前 tip 上本测试应暴露缺陷，不得把当前失败写成已经修复） |
| SRC-DIRECT-API | 直接调用公开建立路径与（若可引用）内部建立函数，普通 consumer 不得成功建立 |
| SRC-IMPORT-ORDER | 先导入其它公开模块、再变更环境、再调用 bootstrap，不得靠导入顺序建立生产身份 |

### 15.5 先前轮次仍保持的测试

第十六轮及更早的 STOP-*、BAR-*、SEC-*、NNP-*、PRE-*、DL-*、DEP-*、NODE-*、OFD-*、WR-*、ISO-*（R16 项）、BIND-* 以及启动器 / 跳板 / Child 异常退出与资源耗尽用例全部保持，状态仍为 NOT RUN。本轮 ISO-* / PTR-SEAL-* / FS-* / AUDIT-* / SRC-* 是增补或收紧，不是把旧项写成已经通过。

---

## 16. 内核与运行时兼容性矩阵（Kernel and Runtime Compatibility Matrix）

本矩阵是失败关闭前提，**不是**未经目标环境验证的平台保证。本轮未在下列任一组合上执行第 15 节测试。缺失或偏离任一前提，MUST 拒绝启动或将该环境标为不支持，不得降级。

| 前提 | 要求 |
|---|---|
| OS / 架构 | Linux；仅 amd64 / arm64。非 Linux、musl 及其它非 glibc 不支持 |
| 内核 | Linux 5.3+（memfd seals、`pidfd_getfd` 等既有前提）。`F_SEAL_WRITE` 遇现存可写共享映射返回 `EBUSY` 的语义必须在目标内核上确认。方案 A 不依赖封印后 `open(O_RDWR)` 失败 |
| `execve` 与 dumpable | 必须确认普通 `execve()` 将 dumpable 重置为 `suid_dumpable`；NNP 与已安装 seccomp 在 NNP 下跨 exec 保留；进程可读自身 `/proc/self/maps` 并得到 VMA 文件的 dev+inode |
| 命名空间 | 必须允许 Launcher 创建 user / PID / mount namespace 并一次性写入 `uid_map` / `gid_map`，或证明外层命名空间已具备第 5.2 节等价独占。无特权自建 userns 不是默认支持手段 |
| procfs | 必须能以至少 `hidepid=2` 重挂载；运行时必须能读 `/proc/self/maps` |
| Capability | 生产 Node 进程不保留 `CAP_SYS_ADMIN` / `CAP_CHECKPOINT_RESTORE`。需要这些 cap 才能运作的身份验证方案（R16 `map_files`）不在支持集内 |
| glibc | 钉死在已审查的 2.30+ 具体版本集合内。必须确认：`la_objsearch` 返回路径被用作 open 且失败后不静默回退；`la_objopen` 与 constructor / IFUNC 的时序可证明或不可证明的对象已被拒绝；`dlmopen` 不绕过 audit；`la_objopen` 返回值不阻止加载；audit 模块可被构建为无 constructor 且 `la_version` 是其首个入口 |
| Node.js | 不得作为跳板。`exec node` 发生在 `WRITE_REVOKED`、UID 转换与 PRE_EXEC_LOCKDOWN 之后。官方目标版本须在实现阶段钉死；不得把先前作者探测用的 Node v24.22.1 写成已验收 |
| 部署身份 | 必须存在专用 `uid_launcher`、独占 subuid 范围与可验证的服务单元。跨 PID 命名空间共享 PTR 仍不支持 |

---

## 17. 部署前提（Deployment Preconditions）

下列均为启动前可验证控制，失败则不得进入 `READ_ONLY_RUNTIME`。MUST NOT 用模糊的「运维保证」「主机已加固」代替。

1. 读取并解析 `/etc/subuid` 与 `/etc/subgid`：Launcher 用户拥有独占、无重叠范围，与单元声明一致。
2. 解析被授权的服务单元（或等价启动描述）：只有一个单元使用该范围 / 该宿主 kuid；该系统用户无登录壳，且不在已启用的 sshd / PAM 允许集合中。
3. 验证能够创建第 5.2 节命名空间并一次性写入映射；写入后复读映射。
4. 验证锁定后的 procfs 挂载参数。
5. 验证跳板、audit 模块、Node 映像、ld.so 与完整可加载集合仍是绑定树上的已认证对象；audit 模块 ELF 无 constructor / IFUNC / 未批准依赖。
6. 验证 NNP、空 capability 集合、seccomp 叠加规则（含允许 dumpable 置 0、禁止改回非 0、不 DENY 所需 `clone`）。
7. 验证目标内核与 glibc 版本属于第 16 节清单。
8. 若声明了 LSM 策略，必须能读取并验证其针对运行时域的 ptrace / fd 交接约束；不可验证则失败关闭或标为不支持。LSM 不是唯一支柱，也不是对 root 的证明。
9. Yama `ptrace_scope` 仍可作为纵深防御在启动前读取；`scope == 0` SHOULD 失败关闭或要求独立批准。Yama MUST NOT 作为 `/proc` READ 或独占 UID 的替代。
10. 生产装配所需的官方 OpenBot Provider / Durable Delegation Store 若声称已配置，必须在不先建立副作用的前提下可验证；缺失则失败关闭（当前源码为硬失败，但不是集成已完成）。

---

## 18. 残余风险（Residual Risks）

第十七轮 §10 第 1–25、27 项及更早保留项，除被本轮明确修订者外全部保留。下列各项必须保持诚实。本轮若实际以内核强制机制收窄了某项，会在该条注明；未被收窄的保持开放。

1. **能改 Supervisor 清单、单元文件、subuid 或 allowlist 恶意 preload 的人已在部署控制面。** 独占 subuid 把「任意同 UID 进程」收窄为「能改控制面或已是特权主体」的问题，并不把控制面纳入可证明边界。
2. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有足以改写 `uid_map` / 进入他人 namespace 的能力的攻击者，超出普通应用模型。**
3. **真实 OpenBot Trusted Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**（UNVERIFIED）。当前 CogniWeave 源码中为硬编码缺失 / 必须硬失败。本轮只给出契约设计，不把它们换成可运行默认值。源码 / 集成缺口保持 OPEN。
4. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。
5. **本协议绑定 Linux 与所列原语、指定 glibc 具体已审查版本与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。不支持的平台明确包括：非 Linux；非 amd64 / 非 arm64；musl 及其它非 glibc；不同 PID 命名空间之间的 PTR 共享；Linux 5.3 以下；无法建立第 5.2 节独占控制的环境；无法提供自身 `/proc/self/maps` dev+inode 的环境；无法验证 `la_objsearch` 无回退语义或 `la_objopen` / constructor / IFUNC 时序的 glibc；把跳板实现成已多线程的 Node 进程。
6. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。**
7. **事实 B 不可证明。**
8. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。**
9. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在「先连接 Postgres 再因 Provider 缺失失败」的缺口，获批实现必须先关掉它。
10. **官方 Supervisor / 跳板 / audit 模块与健壮互斥量的用户态发出方式是获批后的实现任务。**
11. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭。
12. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。**
13. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖 PTR memfd 与原子发布字真正落地。**
14. **互斥量 memfd 仍然没有内容完整性封印，也不得安装 `F_SEAL_WRITE`。** PTR memfd 在成功进入 `WRITE_REVOKED` 之后具有不可移除的写入能力撤销封印；这**不是**内容摘要封印。
15. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。**
16. **本文件与第十七轮至第七轮文件均未经独立审查批准，也未获得实现授权。** 当前运行时 tip `42a387a` 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。公开 `bootstrapProductionTrustedRuntime()` 仍可触发 `applyOfficialProductionTrustEstablishment()`；`process-trust.ts` 仍可基于模块加载前环境声明、经该公开路径建立 production trust。
17. **锁定前 W5 外泄：** 若外泄引用在 `F_SEAL_WRITE` 之前已建立可写共享映射，封印安装失败，启动失败关闭，外泄者不能把该进程带入 `READ_ONLY_RUNTIME`。已经读出或复制走的数据无法收回。互斥量 memfd 的外泄不在 PTR 封印范围内。
18. **Build ID 匹配不是形式化布局证明。**
19. **可被伪造的 JS `isMainThread` 与 cmdline 不是启动权威。**
20. **R16「排他 UID 扫描存在 TOCTOU」由本轮第 5.2 节的 OS 独占控制取代，不再把扫描当作证明。** 新的残差是：该控制依赖于可验证的 subuid / 单元 / 一次性 `uid_map`；能改这些控制面的主体仍超出普通应用模型（见第 1 项）。若某一部署不能建立该控制，MUST 失败关闭，MUST NOT 回退扫描。
21. **root / `CAP_SYS_PTRACE` / 宿主机管理员不在可证明边界内。** 他们仍可能 ptrace、写入进程地址空间（即使 PTR inode 已封印），或改变命名空间、Yama、LSM 与 UID 映射。
22. **方案 A 不证明 `open(O_RDWR)` 本身失败。** 若该更强性质被列为必须项而方案 B 交接又未被独立批准，对应子性质为 UNRESOLVED。
23. **`la_objsearch` / IFUNC / constructor / `la_version` 时序在目标 glibc 上尚未测试。** 无法证明时必须拒绝加载或把闭包标为 UNRESOLVED，不得假装已完整认证。
24. **无特权 user namespace 自建仍不是默认已批准的隔离手段。** 本轮批准的是 Launcher 受控创建的命名空间，不是运行时自救式 unshare。
25. **就地改写、惰性 NSS / locale / iconv、以及官方入口前继承 FD 被关闭或占用的残差保持。**
26. **R16 残差「post-exec dumpable 窗口靠 exec 前锁定」被撤回。** 新的残差是：`EXEC_IN_FLIGHT` 到 `POST_EXEC_REESTABLISH` 之间 dumpable 可能非 0；该窗口的安全依赖第 5 节独占 kuid，而不是 dumpable。若独占控制失效，该窗口重新变为可攻击。
27. **锁定前无 `exec` 的 `fork` 残差保持。**
28. **方案 B 用 `/proc/self/maps` 的 dev+inode，不打开 VMA 文件本身。** 内容完整性仍绑定于同一 inode 上仍打开的已认证 FD。若未来目标内核改变 maps 行中 inode 的含义，该内核不支持。
29. **`exit_group` 在极端失败时的备用停机路径尚未在目标平台测试**（UNVERIFIED）。

---

## 19. ADR 决策（ADR Decisions）

ADR-BA-01～71 编号保持不变。下列为有限度修订或新增。未列出的既有 ADR 保持其在第十七轮及更早文档中的文本，除被本轮明示修订者外不重开。不得把本轮 ADR 写成已经实现或已经验证。

### ADR-BA-55 有限度修订：最后官方 PTR 写入之后必须完成写撤销、独占转换与预 exec 锁定，方可 `exec node`

保持设计 I：最后官方 PTR 写入与 R14-LOCKDOWN 在单线程已认证跳板中、于 `exec node` 之前完成。在第十七轮补充的写撤销与 UID 转换之上，本轮再要求第 4.4 节的命名空间独占、预 exec 锁定，以及 exec 后于 `la_version()` 完成复立之前不得执行不可信代码。若审查拒绝该身份迁移，相关项改标 UNRESOLVED，不得退回 SIGSTOP。

### ADR-BA-56

保持：不得把 `SIGSTOP` 重新当作可执行静止屏障。

### ADR-BA-57、ADR-BA-60、ADR-BA-61、ADR-BA-63

保持单调 seccomp、逐线程 NNP、含 `/` 的 `DT_NEEDED` 默认拒绝，以及兼容性矩阵作为失败关闭前提。本轮只叠加更紧的过滤器，并明确 dumpable 相关规则必须允许置 0、禁止改回非 0。不得 DENY Node 所需 `clone`。TSYNC 失败失败关闭；TSYNC 不等于 NNP 同步。

### ADR-BA-58 保持，并与绑定树预打开 FD 对齐

### ADR-BA-59 有限度修订：TCB audit 围栏必须执行方案 B 的对象身份绑定，且失败时走不可返回 fail-stop

不得把 `la_objopen` 返回值当作拒绝加载。

### ADR-BA-62 有限度修订：认证 FD 必须在 `la_objopen` 用 VMA dev/inode 与摘要复验

撤回「必须使用 `map_files`」的表述，改为第 6.2 节方案 B。

### ADR-BA-64 有限度修订

跨 exec 幸存的 PTR 只读观察 OFD 不是写撤销证明，也不是 post-exec 隔离证明。

### ADR-BA-08 保持第十七轮补充

### ADR-BA-48、ADR-BA-54 保持

### ADR-BA-01、ADR-BA-06、ADR-BA-45、ADR-BA-46、ADR-BA-49、ADR-BA-50、ADR-BA-51、ADR-BA-52、ADR-BA-53 保持。不重开方案 L / TM-13 / 布局字段。

### ADR-BA-65、ADR-BA-66 保持

方案 A 写撤销与写能力定义不升级为已验证实现。

### ADR-BA-67 有限度修订：架构 A 的独占性改为 Launcher 受控命名空间与独占 subuid，而不是进程列表扫描

专用 `uid_launcher` 与 `uid_runtime` 保持。生产不得改选架构 B 而不把相应隔离项改标 UNRESOLVED 或公开缩小威胁模型。清空 capability 的默认要求保持，并与方案 B 一致。

### ADR-BA-68 保持

root、`CAP_SYS_PTRACE` 与宿主机管理员不在可证明边界内。不得把 Yama、dumpable、LSM 或 userns 写成已抵御这些主体。

### ADR-BA-69 有限度修订：Loader Object Identity Binding 改用方案 B

名称、路径、SONAME、`link_map` 指针、事后路径型 maps 仍不能单独作为信任根。实际映射身份以 `/proc/self/maps` 的 VMA dev+inode 与已认证 FD 绑定。

### ADR-BA-70 有限度修订

无法在 constructor / IFUNC 前证明身份则拒绝加载或将闭包标为 UNRESOLVED。自身认证见 ADR-BA-77；失败不得仅靠 `la_objopen` 返回值。

### ADR-BA-71 有限度修订：不得单独视为安全边界的机制

在第十七轮清单之上增加：exec 前的 `PR_SET_DUMPABLE=0`、Yama `ptrace_scope`、启动时 UID 检查或 `/proc` 扫描、单独限制 `pidfd_getfd`、`la_objopen` 返回值、SONAME allowlist、audit 模块自述。

### ADR-BA-72 普通 `execve()` 重置 dumpable；post-exec 复立必须在不可信代码之前完成

Dumpable、Yama、启动时 UID 检查都不是 post-exec 隔离的充分证据。`la_version()` 必须重新置 0 并复验；seccomp 不得堵死该置 0。窗口内的同 kuid 访问由 ADR-BA-73 排除。

### ADR-BA-73 Runtime UID 独占由 Launcher 创建的 user/pid namespace、一次性 `uid_map` 与独占 subuid 范围保证

不得以启动时进程列表扫描作为独占证明。不能建立则失败关闭。无特权自建 userns 仍不默认批准。

### ADR-BA-74 运行时禁止创建同 Runtime UID 的新进程；Worker 共享 FD table，不是进程隔离边界

允许 Node 所需线程型 `clone`，拒绝 `fork` / 新进程 `clone` / `posix_spawn` / `child_process`。

### ADR-BA-75 选定方案 B 做加载器对象身份验证，不保留高权限 capability，不依赖 `map_files`

若审查改选方案 A，必须完整论证 cap 的生命周期与对不可信代码的隔离，并撤回空 capability 默认；不得让两种互相矛盾的要求并存。

### ADR-BA-76 身份验证失败的 fail-stop 是不可返回的 `exit_group`，终止整个进程

`la_objopen()` 返回值不是拒绝加载机制。不得返回加载器，不得有可恢复路径，不得降级到未认证对象。

### ADR-BA-77 audit 模块自身认证以 Launcher 提供的已认证身份副本为信任根

模块必须无 constructor / IFUNC / 未批准依赖，使 `la_version()` 成为首个入口。不得以模块自述为唯一信任依据。

### ADR-BA-78 普通公开 API 与调用方环境不得建立 production trust

Production identity 必须来自经认证的 Launcher Authority。本 ADR 是源码整改设计，不是源码缺陷已关闭。

### ADR-BA-79 OpenBot Trusted Principal Provider 与 Durable Delegation Store 的生产集成契约

缺失必须失败关闭。mock / 接口 / 内存实现不是生产证据。本 ADR 是契约设计，不是集成已完成。

### ADR-BA-80 锁定 mount namespace 中的 procfs 至少以 `hidepid=2` 重挂载

这是纵深防御，不能替代 ADR-BA-73，也不能替代对 `PTRACE_MODE_READ_FSCREDS` 的独立测试。

---

## 20. 独立审查检查清单（Independent Review Checklist）

独立审查必须核对，且不得把文档完成当作已经通过：

1. 撰写时或提交后的 PR #2 number、state、draft、base SHA、head SHA、parent、相对 main 与相对 PR base 的 ahead/behind。
2. 本轮与 parent 的精确文件差异（预期仅本文件）；不得把未跟踪的第十三轮文档或 leftover r1-r1 纳入。
3. Workflow Runs 与 Combined Status。空的 Workflow Runs 或空的 Combined Status MUST 将 CI 标为 UNVERIFIED，不得借用 main 或 PR #1 的历史 CI，也不得写成通过。
4. 运行时 tip 是否仍为 `42a387a`，以及 `production-bootstrap.ts` / `process-trust.ts` / `src/index.ts` 的源码级 P0 是否仍在。
5. OpenBot 证据是否仍钉在锁定对象 `d20d7f7`，而不是某一工作副本 HEAD。
6. P0-01 是否给出完整可执行的 post-exec 状态机，且不再把 dumpable / Yama / 启动扫描当作充分证据。
7. P0-02 是否只选定一个加载器身份方案，且不再并存清空 cap 与 `map_files`。
8. P0-03 是否明确定义不可返回 fail-stop，且未把 `la_objopen` 返回值写成拒绝加载；audit 自身认证是否不以模块自述为唯一信任根。
9. P0-04 / P0-05 的源码 / 集成缺口是否仍为 OPEN / UNVERIFIED；设计项是否与实现项被分开标注。
10. PTR 方案 A 是否仍为 CONDITIONALLY CLOSED — DESIGN ONLY，且测试矩阵完整。
11. 所有失败路径是否 fail closed；残余风险是否具体，而不是「部署环境保证」。
12. 测试是否全部标明 NOT RUN（除非有明确授权与执行记录）。独立审查不得默认执行测试。
13. 状态标签是否仅使用规定取值；是否未出现 CLOSED — VERIFIED；整体结论在任一 P0 源码缺口仍开放时是否为 NOT APPROVED。
14. 是否未修改运行时、未推送 main、未合并、未开始 CW-09-03。

---

## 21. P0 / P1 / P2 追踪表与证据索引

结论只使用规定取值：CLOSED — DESIGN ONLY、CONDITIONALLY CLOSED — DESIGN ONLY、OPEN、UNRESOLVED、UNVERIFIED。不得使用 CLOSED — VERIFIED。证据指设计文本与撰写时核验，不是已经执行的测试，也不是生产验证。不得将设计级接受描述为运行时验证。

| 编号 | 主题 | 主要章节 | 撰写时证据 | 测试 | 结论 |
|---|---|---|---|---|---|
| P0-01 | Post-exec 隔离、dumpable 重置、procfs READ、UID 独占、子进程 / Worker | §3–5、§13–17 | 设计状态机与 OS 独占控制；未在目标内核验证 | ISO-* NOT RUN | CONDITIONALLY CLOSED — DESIGN ONLY |
| P0-02 | 加载器实际映射对象身份验证（方案 B） | §6–7、§16 | 选定方案 B，撤回 `map_files`+清 cap 矛盾；glibc 时序未测 | BIND-* NOT RUN | CONDITIONALLY CLOSED — DESIGN ONLY |
| P0-03 | 不可返回 fail-stop 与 audit 自身认证 | §8–9 | `exit_group` 路径与 Launcher 信任根已定义；时序未测 | FS-* / AUDIT-* NOT RUN | CONDITIONALLY CLOSED — DESIGN ONLY |
| P0-04 整改设计 | 公开 API / 环境不得建立 production trust | §11 | 仅设计 | SRC-* NOT RUN | CONDITIONALLY CLOSED — DESIGN ONLY |
| P0-04 / P0-SOURCE-01 源码缺陷 | 公开 bootstrap 仍可建立 production trust | §0.1、§11.1 | 第 431–436、237、356–381、479–488 行仍在；缺陷已复读证实 | 未改源码；整改测试 NOT RUN | OPEN |
| P0-05 契约设计 | OpenBot 生产集成契约 | §12 | 仅契约 | 无实现测试 | CONDITIONALLY CLOSED — DESIGN ONLY |
| P0-05 / P0-SOURCE-02 集成缺口 | 真实 Provider / Durable Store | §0.5、§12.1 | 锁定对象 `d20d7f7` 无生产集成代码；第 330–342 行仍硬失败 | 未实现 | OPEN / UNVERIFIED |
| R16 P0-01 / 本轮保留 | PTR 方案 A 写撤销 | §10、§15.2 | 设计保持，不升级 | PTR-SEAL-* NOT RUN | CONDITIONALLY CLOSED — DESIGN ONLY |
| 单调 seccomp | 只可叠加收紧，不 DENY 所需 clone | §5.4、ADR-BA-57 | 复核 | SEC-* NOT RUN | CLOSED — DESIGN ONLY |
| 逐线程 NNP | ADR-BA-60 | §5.4 | 复核 | NNP-* NOT RUN | CLOSED — DESIGN ONLY |
| 含 `/` 的 `DT_NEEDED` | ADR-BA-61 | §6–7 | 复核 | 保持 NOT RUN | CLOSED — DESIGN ONLY |
| FD5 / ADR-BA-64 | 观察通道，非写撤销证明 | §10 | 复核 | OFD-* NOT RUN | CLOSED — DESIGN ONLY（观察通道）；不得当作写撤销关闭 |
| 设计 I / 禁止 SIGSTOP | ADR-BA-55/56 | §4.4、§19 | 复核，未退回 SIGSTOP | STOP-* NOT RUN | 设计 I：CONDITIONALLY CLOSED — DESIGN ONLY；SIGSTOP 禁令：CLOSED — DESIGN ONLY |

整体安全结论：只要任一 P0 未在实现层关闭，整体必须为 **NOT APPROVED**。本轮即使将 P0-01、P0-02、P0-03 以及 P0-04/P0-05 的设计项记为设计级有条件关闭，**P0-04 / P0-SOURCE-01 与 P0-05 / P0-SOURCE-02 在源码 / 实现层仍为 OPEN 的 P0**，因此整体结论为：

**NOT APPROVED**

这不是设计批准，不是实现授权，不是验收。PR MERGEABLE 不等于安全批准。空的 Workflow Runs 等于 CI UNVERIFIED。本轮仅为 docs-only 设计修订，不是实现授权，不是安全批准，不允许进入 CW-09-03。

独立审查证据索引：本文件 §0.1 / §0.5 / §11.1 / §12.1 / §22；撰写时 `gh pr view 2` 与 `gh pr checks 2`；`git diff 42a387a HEAD -- src/` 为空；锁定 OpenBot 对象 `d20d7f7` 的本地对象库检索；第 15 节测试设计（NOT RUN）。

---

## 22. 一致性说明、非主张与 GitHub 基线（撰写时）

### 22.1 一致性说明

本文件与第十七轮文档并存。第十七轮文件不被覆盖或删除。本轮只在与第 0.3 节撤回或修订清单冲突的范围内取代第十七轮文本；未被撤回的 R16 设计在与本文不冲突时仍可引用，但不得再引用已被撤回的充分性主张（尤其是 exec 前 dumpable、Yama、扫描即独占、`map_files` 作为必选前提、以及 `la_objopen` 返回值即拒绝加载）。

### 22.2 非主张

本文件不主张：设计已批准；实现已授权；测试已运行或已通过；CI 已通过；源码级 P0 已关闭；OpenBot 生产集成已完成；dumpable / Yama / 启动扫描已构成 post-exec 隔离；`map_files` 与清空 capability 可以并存；`la_objopen` 返回 0 会拒绝加载或阻止 constructor；audit 模块自述等于已认证；方案 A 已在运行时验证；`open(O_RDWR)` 在封印后必然失败；独占扫描是形式化互斥；无特权 userns 自建已被批准；SIGSTOP 是合法屏障；允许进入 CW-09-03。

### 22.3 GitHub 基线（撰写时）与审计附录

撰写时（2026-11-30 12:42 CST，Asia/Shanghai，UTC+8）独立核对，未执行会改变远程状态的 `git fetch`（以 `gh pr view 2` 与本地已有引用为准）：

- 仓库：`flykingvip-cloud/cogniweave`，分支 `cw-09-02-trusted-actor-binding`，与 `origin/cw-09-02-trusted-actor-binding` 一致。
- PR #2：OPEN，非 draft，`mergeable` 为 MERGEABLE，标题「CW-09-02: Trusted Actor Identity & Delegation」，URL https://github.com/flykingvip-cloud/cogniweave/pull/2
- base：`cw-09-01-canonical-scope-auth`，SHA `8c758b9207289f7fd4338ffda004bbd44da03857`
- head：`85a8691b8d1edbd180e9097f654b1d1e2a50fff4`（`docs: add R5-B-R1-R16 PTR write revocation, process isolation and loader identity`）
- head 的父提交：`2f0f6385be5ff37a567486f53c13a11f8fb01cf5`
- 相对 `origin/main`（`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`）：ahead 28，behind 0
- 相对 PR base `8c758b9`：ahead 26，behind 0（PR base 相对 `origin/main` 超前 2 个提交：`86abf8f`、`8c758b9`）
- 运行时 tip：`42a387a02b6be81c9ccee863ec3df60184805a9d`（`fix(runtime): fail closed on mixed process configuration`），其后至 head 的提交均为 docs-only
- `gh pr checks 2`：no checks reported on the `cw-09-02-trusted-actor-binding` branch
- `gh api .../actions/runs?head_sha=85a8691b8d1edbd180e9097f654b1d1e2a50fff4` 与 `.../actions/runs?branch=cw-09-02-trusted-actor-binding`：workflow_runs 长度为 0
- Combined Status：`state=pending`，`total_count=0`，statuses 为空；check-runs `total_count=0`
- CI 结论：**UNVERIFIED**。不得借用 main 或 PR #1 的历史 CI。
- 工作区未跟踪文件仍为第十三轮文档与 leftover r1-r1；本轮不添加它们。
- 本轮相对撰写时 parent（即当前 HEAD `85a8691`）的**预期**精确变更范围：仅新增本文件 `docs/cw-09-02-r5-b-r1-r17-post-exec-isolation-loader-identity-and-source-trust-closure.md`。撰写时该文件尚未提交、尚未推送，不编造未来 SHA。行数、字节数与 SHA-256 以文件落盘后的计算为准，见审计副本核验。本轮不创建实现提交、不推送 main、不合并、不改 main。

先前轮次文档哈希（本轮撰写时复算，确认未被本轮修改）：

- 第十七轮文档哈希未变：`b7c0e5929cc0b628ec9c135cf77abbe10236dcaf6a8eca7f2118054e1e220d93`（779 行，97478 字节）
- 第十六轮文档哈希未变：`79ed76da2f6cbdea7798e2654d5a59f7007b1b3428187264938ea3637f719784`（748 行，98838 字节）
- 第十五轮文档哈希未变：`48f4c502edc402f004f067c3b483c0eed32cc03ca6f979231baaec6351c2ae18`（784 行，119424 字节）
- 第十四轮文档哈希未变：`4164507956d5ca0f88bd8de059ee45f60cc96b649e72a204b405002ac7deb735`（702 行，114066 字节）
- 未跟踪的第十三轮文件哈希未变（仍未入库，本轮不添加）：`ae0acfc36676a354b8d2649e0639eeffbfcff9b2bb2517214dcca448d1b7ef4b`（684 行，104577 字节）
- 第十二轮文档哈希未变：`7a8564adb80587359c862866b596c61f0a48f87b890e4e6a56fd1606c6b0c723`（850 行，131950 字节）
- 第十一轮文档哈希未变：`7e377647499bee46832f2938af4e4411d0634a6ff18cc1f098ed308daae655c4`（1027 行，145651 字节）
- 第十轮文档哈希未变：`4d07797aa9867b12a242d9aa860e47d08a68e46442651dec714d16e75441d03c`（827 行，110720 字节）
- 第九轮文档哈希未变：`4abe3cd5e0c544ae2d9079683acb03e9ade79f00a943110db1aeb8c7fc68f6da`（813 行，96925 字节）
- 第八轮文档哈希未变：`a727816926a7847d311f403fad3ca02455a12d8c3b19a70c7c7b98e501661358`（839 行，97317 字节）
- 第七轮文档哈希未变：`0deb19ab6f5a05a515ee5a5eef8f8c193d6e07806a94a4c95e2dbdd99efe1c5c`（756 行，94242 字节）
- 第六轮文档哈希未变：`40a20de1dce97250124920241e7d1f6cee8db95c148969b9be0f1f7705fc93c6`（3015 行，370466 字节）

OpenBot 锁定对象 `d20d7f7cd45199da0b68d9623336d4e69c999223` 已在本地对象库中读取，但工作区内没有任何 clone 的 `origin/main` 仍指向该 SHA；本轮未 fetch。对该对象的生产 Principal Provider / Durable Delegation Store 集成证据为 UNVERIFIED。Knowledge SDK 锁定对象 `b953c9922cc1096e0e88455dab6746c01a9d27f9` 仍可读，但不得用当前 `origin/main` `28cd6473ec241c14a4d0993116164555b60b4ced` 或工作区 HEAD `4bed2a1c86153035314815165f29d26a078fab50` 替换该锁定。

本轮状态见文首标记。本轮完成仍然不是设计批准，也不是实现授权，也不是验收，也不是 Bootstrap Authority 已经安全，也不是允许合并或生产启用。下一步实现仍须在独立审查明确批准本修订之后，另行给出明确授权。本轮不允许进入实现、不允许开始 CW-09-03、不允许把本文件的完成当成下一轮实现授权。本轮只补齐设计证明，并等待新的独立设计审查。
