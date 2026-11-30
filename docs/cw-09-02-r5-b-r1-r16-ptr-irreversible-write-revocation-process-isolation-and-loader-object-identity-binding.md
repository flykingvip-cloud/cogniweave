# CW-09-02-R5-B-R1-R16 Bootstrap Authority PTR inode 不可逆写入能力撤销、进程隔离与加载器对象身份绑定订正（第十七轮）

状态：SEVENTEENTH-ROUND PTR IRREVERSIBLE WRITE REVOCATION, PROCESS ISOLATION AND LOADER OBJECT IDENTITY BINDING CORRECTION — PENDING INDEPENDENT REVIEW

本文是针对第十六轮可执行进程静止屏障、单调收紧 seccomp 与 exec 前依赖闭包订正的后续设计订正，覆盖独立审查对第十六轮文档给出的、以及授权指令（t53u）列出的必须订正项。本轮不追求增加设计条目数量，而是要证明或诚实标为无法证明以下三个安全性质：（1）最后一次合法 PTR 写入完成后，任何主体都不能重新取得该 PTR inode 的写能力（P0-01）；（2）Quiescence 不仅约束当前进程内线程，还必须明确约束外部进程、同 UID 主体和可通过 ptrace / pidfd 影响目标的主体（P0-02）；（3）动态加载器实际加载的对象必须与事先认证的对象身份一致，名称、路径、SONAME 或事后 maps 检查不能代替对象身份绑定（P0-03）。第十六轮保留了独立 `O_RDONLY` OFD 并关闭已有可写 OFD，但没有证明同一 PTR inode 不能被重新打开为可写 OFD；第十六轮单线程跳板只约束当前进程内部线程，未证明外部主体无法通过 ptrace、pidfd、procfs、FD 继承或同 UID 权限影响 PTR；第十六轮方案 B 仍未证明 `la_objsearch()` 返回的名称和 `la_objopen()` 收到的 `link_map` 对象必然对应某个预先认证的 FD。**不是设计批准，不是实现授权，不是验收，不是已经实现，也不是已经验证**。不得将本文或第十六轮、第十五轮、第十四轮、第十三轮、第十二轮、第十一轮、第十轮、第九轮、第八轮、第七轮、第六轮文档标记为 APPROVED、ACCEPTED 或 IMPLEMENTATION AUTHORIZED。第十六轮文档仍是先前设计草稿；本文件对其进行订正，但并不因此获得批准地位。完成本文档不等于设计批准，也不等于实现授权，也不等于实现或 CI 验收，也不等于 Bootstrap Authority 已经安全，也不等于 PTR 写能力撤销、进程隔离或加载器对象身份绑定已经在运行时闭合。第十七轮文档完成后，必须重新进行独立设计审查。只有独立审查明确批准本修订，并且另行取得明确的实现授权，才允许进入实现阶段。在此之前，不得修改运行时源码、不得新增或修改 C / C++ / N-API 原生实现、不得修改 package exports 或构建脚本、不得运行生产迁移、不得修改生产部署配置、不得创建实现提交、不得推送 main、不得合并 PR #2、不得开始 CW-09-03。

撰写时间：2026-11-30 10:21 CST（Asia/Shanghai，UTC+8）。基线已在工作区重新独立核对，不以第十六轮文本或记忆代替核查，也不假设第十六轮撰写时的 HEAD 仍是当前 HEAD。本轮**没有**为形成设计结论而新跑内核或 Node 探测，也没有执行本文件第 9 节所列测试；先前轮次作者在 Linux 6.12.113+ 与 Node v24.22.1 上的有限度探测，只可作为先前非官方作者探测引用，**不是**本轮测试通过，也不是支持范围内的实现验收，也不能代替第 9 节各测试设计在官方目标内核与 Node 版本上的确定性测试。不确定的内核行为在测试设计中标记为 PLATFORM-DEPENDENT，不得伪造固定 errno。

---

## 0. 基线、范围与对第十六轮的逐项订正

### 0.1 已核对的实现树

本轮引用的实现均位于撰写时 HEAD `2f0f6385be5ff37a567486f53c13a11f8fb01cf5` 所包含的运行时 tip `42a387a02b6be81c9ccee863ec3df60184805a9d` 源码。`2f0f638` 只新增第十六轮文档，其父提交 `b3a498fd261c89e5e886fff6b42333bd0113323d` 只新增第十五轮文档；二者以及其后直至撰写时 HEAD 的提交均未改变运行时。对 `src/auth/production-bootstrap.ts`、`src/auth/process-trust.ts`、`src/index.ts` 执行 `git diff 42a387a02b6be81c9ccee863ec3df60184805a9d HEAD -- <path>` 的结果为空。未跟踪的第十三轮文档 `docs/cw-09-02-r5-b-r1-r12-ptr-write-authority-and-launcher-isolation.md` 与 leftover `docs/cw-09-02-r5-b-r1-r1-bootstrap-authority.md` 仍只存在于本地工作区且未跟踪，本轮不把它们加入版本库，也不覆盖或删除既有第 6–16 轮已入库文档。主要被核对象在本轮撰写时的行号如下，已同时对照 `origin/main`。

**PR head（撰写时 `2f0f638`，运行时内容与 `42a387a` 相同）：**

- `src/auth/process-trust.ts`：`PROCESS_TRUST_MODE_ENV` 等环境键第 32–39 行；`captureEnvironmentClaim()` 第 154 行；模块求值时冻结 `frozenEnvironmentClaim`（`captureEnvironmentClaim(process.env)`）第 237 行；初始 `snapshot` 为 `mode: "non_production"`、`productionTrustEstablished: false`、`establishment: "unestablished"`，约第 239–244 行；`applyOfficialProductionTrustEstablishment()` 第 356–381 行，在 `productionRequested`（来自模块求值时冻结的环境声明）为真且非 mixed 时，把 `mode` 置为 `"production"`、`productionTrustEstablished: true`、`establishment: "established"`。模块求值本身并不把生产身份标为已建立，但冻结声明来自加载前 / 模块求值时的 `process.env`，而公开路径可以把该声明转变为生产身份。
- `src/auth/production-bootstrap.ts`：导入 `applyOfficialProductionTrustEstablishment` 第 30 行；`createRealProductionPrincipalProvider()` 第 330–335 行，以 `required_service_missing` 失败关闭并声明官方 OpenBot Trusted Principal Provider「is not configured」；`createRealProductionDelegationStore()` 第 337–342 行，同样失败关闭并声明官方 durable Delegation Store「is not configured」；公开 `bootstrapProductionTrustedRuntime()` 第 431–436 行直接调用 `applyOfficialProductionTrustEstablishment()`。
- `src/index.ts`：第 479–488 行从 `./auth/production-bootstrap.js` 公开导出 `bootstrapProductionTrustedRuntime` 以及若干审计辅助函数。`package.json` 的 `exports["."]` 指向 `./dist/index.js`，因此该公开 API 仍是包根导出的一部分。`applyOfficialProductionTrustEstablishment` 本身不是 `src/index.ts` 的直接导出，但可被公开 `bootstrapProductionTrustedRuntime()` 触发。

**`origin/main`（撰写时仍为 `4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`）：**

- `src/auth/production-bootstrap.ts` 与 `src/auth/process-trust.ts` **不存在**（`git cat-file -e origin/main:<path>` 返回 path exists on disk, but not in `origin/main`）。`origin/main` 的 `src/auth/` 树为空。
- `src/index.ts` 存在，但不导出 `bootstrapProductionTrustedRuntime`、`process-trust` 或 `production-bootstrap`。main 上的 `bootstrap` 导出指向 `./runtime/bootstrap.js` 的 `createCogniWeaveRuntime`，与本 P0 不是同一条路径。

### 0.2 本轮只做与明确不做

本轮范围严格限定为设计文档、威胁模型、ADR 与测试设计。撰写时只准备新增本文这一份设计文档；不修改任何运行时代码、测试夹具、package exports、构建脚本或生成产物，不修改数据库 schema，不执行 migration，不进行生产环境操作。

关于版本库动作，以撰写时事实为准，并留下授权后续上传所需的逃脱口：本轮不创建实现提交、不推送 main、不合并 PR #2、不改 main，也不创建或修改 PR 评论 / Review，不开始 CW-09-03。撰写时本文尚未提交、尚未推送，本文不编造未来提交 SHA。若随后在同一授权下被明确允许把本文作为 docs-only 提交推送到现有未合并的 PR #2，那是该授权下的后续动作，不得把本节撰写时的「尚未提交」读成永久禁止该 docs-only 上传，也不得把任何后续提交写成实现授权或安全批准。

明确不做：不把文档提交视为实现授权或安全批准；不把未运行的测试写成通过；不重新引入 `SIGSTOP` 作为静止屏障（ADR-BA-56 保持）；不重新引入「先 DENY `clone` 再替换为较宽松过滤器」；不以本轮设计订正关闭源码级 P0-SOURCE-01 / P0-SOURCE-02；不把 FD5 独立 `O_RDONLY` OFD 或只读 FD 的 `F_GETFL`、关闭已有 FD、`mprotect` 失败单独当作 PTR inode 写权限已撤销的完整证明；不把 `F_SEAL_FUTURE_WRITE` 误写成自动撤销现存可写共享映射；不以名称、路径、SONAME、`link_map` 指针或事后 `/proc/self/maps` 代替对象身份绑定；不重开方案 B 线性化、互斥量 memfd 的封印方案 A、唯一打包发布字 / `claim_word` CAS、规范私有快照、任一 W1 PTR 写入前的进程绑定、方案 L / TM-13 / W1–W6、Worker 边界（1）+（2）而非（3）、FD 4 PTR memfd 与三枚 SCM_RIGHTS FD、`expected_module_content_sha256` 位于 384–415、232–255 保持为零，除非本轮写撤销、隔离与加载器身份工作明确要求作出有限度修订。ADR-BA-01～64 编号保持不变；本轮只在必要时有限度修订既有 ADR，并自 ADR-BA-65 起新增。

### 0.3 对第十六轮文档的逐项订正（撤回或修订的主张）

第十六轮基线文件为 `docs/cw-09-02-r5-b-r1-r15-process-quiescence-monotonic-seccomp-and-pre-execution-dependency-closure.md`。撰写时对该文件独立核验：SHA-256 `79ed76da2f6cbdea7798e2654d5a59f7007b1b3428187264938ea3637f719784`，748 行，98838 字节，提交 `2f0f6385be5ff37a567486f53c13a11f8fb01cf5`，父提交 `b3a498fd261c89e5e886fff6b42333bd0113323d`，与授权期望值一致。本轮不覆盖该文件。

| 第十六轮主张或遗留 | 本轮订正 |
|---|---|
| 独立 `O_RDONLY` OFD + 关闭已有可写 OFD，作为 Q3 之后 PTR 不再可写的主要证明 | 撤回作为完整证明。该程序只证明「当前观察 FD 的访问模式为只读，且跳板关闭了当时可见的可写 OFD / alias」。它不证明同一 inode 不能经 `/proc/self/fd/N`、`openat`、`pidfd_getfd`、`SCM_RIGHTS`、`dup*` 等路径重新取得可写 OFD 或可写共享映射。FD5 / ADR-BA-64 程序保留，但降为观察与复验证据，不再当作写权限已撤销的证明 |
| 只读 FD 的 `F_GETFL`、关闭已有 FD、或 `mprotect` 失败可单独构成写撤销证明 | 明确撤回。三者都不是不可逆的 inode 级写能力撤销 |
| 单线程已认证跳板（设计 I / ADR-BA-55）已构成完整 Process Quiescence | 有限度修订：设计 I 仍是进程内唯一执行者与 `exec node` 前最后官方写入的载体，且不得退回 `SIGSTOP`。但它只约束当前进程内线程。外部进程、同 UID 主体、以及可经 ptrace / pidfd 影响目标的主体，必须由本轮 P0-02 另行约束。若 P0-02 的架构前提不被接受，不得把第十六轮跳板单独写成已抵御这些主体 |
| 方案 B + TCB audit 围栏（ADR-BA-59/62）已给出「实际选中对象」绑定 | 有限度修订：第十六轮正确拒绝了「事后 maps 等于 constructor 前认证」，但尚未给出从 manifest 到实际映射对象、且能证明 `la_objsearch` 返回名与 `la_objopen` 所见对象对应预认证 FD 的完整算法。本轮补齐身份模型与算法；`link_map` 指针本身不是 FD 身份证明 |
| 可变 PTR memfd 仍无写封印 | 有限度收窄：在本轮选定的方案 A 成功进入 `WRITE_REVOKED` 之后，PTR inode 必须持有不可移除的 `F_SEAL_WRITE`（及 `F_SEAL_SEAL`）。这是写入能力撤销，不是内容摘要封印。互斥量 memfd 仍必须保持可写，不得安装 `F_SEAL_WRITE`。锁定前窗口内的内容完整性仍靠封印后复哈希，而不是封印本身 |
| 单调 seccomp、逐线程 NNP、含 `/` 的 `DT_NEEDED` 默认拒绝、FD5 八段程序、设计 I、ADR-BA-64 | 保留并复核，不重新引入旧设计 |
| 源码级 P0-SOURCE-01 / P0-SOURCE-02 | 保持 OPEN / UNVERIFIED。本轮再次阅读源码与锁定 OpenBot 对象后，结论不变 |

### 0.4 目标架构一致性（仅记录本轮差额）

跨进程方案 B 线性化、认领字、发布字、绑定头字段布局、方案 L / TM-13 / W1–W6、Worker 边界（1）+（2）、FD 4 与三枚 SCM_RIGHTS FD 均不重开。本轮差额仅限于：

1. 在单线程跳板完成最后一次合法 PTR 写入之后、`exec node` 之前，增加不可逆写撤销状态机 `WRITABLE → WRITE_REVOKING → WRITE_REVOKED → READ_ONLY_RUNTIME`（方案 A：memfd seals；方案 B 作为完整论证的替代，本轮不选为默认）。
2. 选定架构 A：独立 UID / 独立服务进程，把外部与同 UID 主体纳入威胁模型，并定义启动前验证与失败关闭条件。明确将 root / `CAP_SYS_PTRACE` / 宿主机管理员排除出可证明边界。
3. 以 Loader Object Identity Binding 算法补齐从 manifest 到实际映射对象的绑定，并约束 audit 模块自身的 TCB 与 constructor 前边界。
4. 相应有限度修订 ADR-BA-55、ADR-BA-59、ADR-BA-62、ADR-BA-64，并新增 ADR-BA-65 起各条。

若审查拒绝方案 A 的写能力定义（见第 2.2 节）或拒绝架构 A 的专用 UID 前提，相关 P0 必须改标 UNRESOLVED，不得退回「只关闭可写 OFD」或「只靠跳板单线程检查」，也不得退回 `SIGSTOP`。

### 0.5 OpenBot 与 Knowledge SDK 证据范围（UNVERIFIED 集成）

本轮**不**把任何 OpenBot 工作副本 HEAD 或当前远处 `origin/main` 当作已锁定基线。先前锁定的 OpenBot main 对象为 `d20d7f7cd45199da0b68d9623336d4e69c999223`（`Merge pull request #354 from flykingvip-cloud/docs/align-release-record-seq-165`，提交时间 2026-11-27 20:51:21 +0800，Asia/Shanghai）。本轮在工作区内没有任何 clone 的 `origin/main` 仍指向该 SHA，也没有将该对象 checkout 为当前 HEAD；本轮未对外部远程执行 fetch。对该对象的检查只通过已包含该对象的本地对象库进行（例如 `/workspace/repos/openbot-vp` 的对象存储，其自身撰写时 HEAD 为 `5bb2a3129a90694e72352db16085c5c999394302`，**不得**当作锁定 main）。

在锁定对象 `d20d7f7` 上可见：设计契约与测试中的 `TrustedPrincipal` / `issueTrustedPrincipal`（主要位于 `docs/design/contracts/`）；诊断域的 `DelegationStore`、`createMemoryDelegationStore`、`createFileDelegationStore`（`src/diagnosis/delegation.ts`、`src/diagnosis/delegation-file-store.ts`，以及 evolution-control 对文件存储的引用）。对该对象执行面向 `bootstrapProductionTrustedRuntime`、`createTrustedRuntime`、`TrustedPrincipalProvider`、`createRealProductionPrincipalProvider` 的非文档检索，结果为空。`packages/cogniweave-sdk` 在该对象上亦无 `auth/` 树。**未见**可作为 CogniWeave Trusted Runtime 生产集成证据的 OpenBot Trusted Principal Provider 实现，也未见 Durable Delegation Store、delegation record 的生产再验证、Principal / Actor / Caller / Subject 与 CogniWeave 官方启动路径的真实绑定实现。设计文档、接口草图、诊断内存 / 文件存储与 mock 测试不得被写成生产集成已完成。CogniWeave PR head 上 `createRealProductionPrincipalProvider()` 与 `createRealProductionDelegationStore()` 仍为硬编码缺失并失败关闭。该项标记为 **UNVERIFIED**，P0-SOURCE-02 保持 OPEN。本轮不实现这些组件。

先前锁定的 Knowledge SDK `origin/main` 为 `b953c9922cc1096e0e88455dab6746c01a9d27f9`（`fix(ci): give HTTPError fixtures closeable bodies on Python 3.9`）。该对象在本地 knowledge-sdk 仓库中仍可读取，但该仓库当前 `origin/main` 已前移至 `3c72ce0df7e1b2b867e47922f80d4c6f8d8582a4`，工作区 HEAD 为 `4bed2a1c86153035314815165f29d26a078fab50`。本轮不把当前 `origin/main` 或工作区 HEAD 替换为锁定基线，也不把 Knowledge SDK 当作 OpenBot 生产集成证据。

### 0.6 威胁模型与 TCB（本轮差额）

第十六轮及更早轮次的威胁模型保持，包括方案 L / TM-13。本轮把下列主体从「仅记录残差」提升为必须明确裁决的威胁：

- 同 UID 恶意进程（默认在范围内，必须用架构 A 的专用 UID 将其从运行时 UID 中排除，而不是声称同 UID 下可抵御任意恶意进程）。
- 同 UID 合作进程（默认不授予 PTR 可写引用；合作必须经受控、已认证的只读交接，否则视为与恶意进程相同）。
- 持有 `CAP_SYS_PTRACE` 的主体、root、宿主机管理员：明确不在可证明边界内（ADR-BA-68）。不得把本设计写成抵御这些主体。
- 同一 user namespace 与不同 user namespace、Yama `ptrace_scope`、`pidfd_getfd` 权限检查、`/proc/<pid>/fd` 访问限制、dumpability / `PR_SET_DUMPABLE`、LSM、container 与 host PID namespace、`fork` / `exec` 后的权限继承：必须作为启动前验证条件或失败关闭条件写入 P0-02，不得当作已默认成立的平台保证。

本轮对 TCB 的有限度扩充（必须与官方构建一同认证，不得由应用配置追加）：

- 第十六轮已列入的静态 Supervisor stub、单线程官方跳板、TCB audit 模块、钉死的 TCB 对象清单与完整可加载集合清单，以及（若使用）可度量根文件系统身份。
- 本轮新增：PTR 写撤销协议的唯一触发者（仅跳板在最后一次合法写入之后执行）；专用 Trusted Launcher UID / Child 与运行时 UID / PTR staging 身份及其交接边界；Loader Object Identity Binding 所用的已认证 FD 集合、manifest 与 audit 模块的身份绑定算法。

事实 B 仍不可证明。互斥量 memfd 仍无内容完整性封印，且不得为保持可写而安装 `F_SEAL_WRITE`。PTR 在成功进入 `WRITE_REVOKED` 之前同样没有写入能力撤销。锁定前 W5 外泄的可写 FD：若封印安装时仍存在指向该 inode 的可写共享映射，则 `F_SEAL_WRITE` 必须以 `EBUSY` 失败并导致启动失败关闭；若只外泄了尚无可写共享映射的可写 OFD，则成功的 `F_SEAL_WRITE` 可使后续 `write` / 新建可写映射失败。这收窄了「外泄后仍能无限期写入 PTR inode」的残差，但不收回已经读出或复制走的数据，也不覆盖互斥量 memfd。

---

## 1. 更新后的威胁模型

本轮威胁模型在第十六轮基础上增加三类必须关闭或明确排除的攻击面。既有方案 L / TM-13、锁定前无 `exec` 的 `fork`、可被伪造的 JS `isMainThread` 与 cmdline、环境驱动公开 bootstrap 等残差保持。

### 1.1 攻击者与能力分层

| 主体 | 是否纳入本轮可证明边界 | 裁决 |
|---|---|---|
| 跳板进程内除唯一官方线程外的其它线程 | 在范围内 | 由第十六轮设计 I 消除：写撤销与 `exec` 前不存在第二线程。本轮不重开 |
| 与运行时 UID 相同的任意恶意进程 | 在范围内 | 架构 A：生产运行时 UID 必须专用且排他。不得在同 UID 下声称可抵御此类主体 |
| 与运行时 UID 相同的合作进程 | 在范围内，默认拒绝 | 除非经受控只读交接且不能获得写能力；否则按恶意进程处理 |
| 不同 UID、无 `CAP_SYS_PTRACE`、无可穿越 LSM / 命名空间权限的普通进程 | 在范围内 | 应被 DAC、dumpable、pidfd/ptrace 凭据检查与封印共同拒绝 |
| 持有 `CAP_SYS_PTRACE` 的主体、root、宿主机管理员、可改内核或 LSM 策略的控制面 | **不在可证明边界内** | ADR-BA-68。必须作为残余风险公开记录，不得写成已抵御 |
| 能在封印安装前获得 PTR 可写共享映射或阻止封印的外部主体 | 在范围内 | 由 P0-02 缩小窗口，由 P0-01 在 `F_SEAL_WRITE` 遇 `EBUSY` 时失败关闭；窗口内内容变化靠封印后复哈希检测 |
| 能影响动态加载器搜索路径、cache、hwcaps、或替换 FD 编号的主体 | 在范围内 | 由 P0-03 身份绑定与拒绝回退约束；无法证明则拒绝加载或将闭包标为 UNRESOLVED |

### 1.2 不得单独视为安全边界的机制

下列机制可以出现在纵深防御或启动前检查中，但**单独任一都不是**本轮要求的安全边界。各自适用范围与剩余权限见第 3.2 节：`FD_CLOEXEC`、`/proc/self/task` 枚举、`PR_SET_DUMPABLE=0`、Yama `ptrace_scope`、`PR_SET_NO_NEW_PRIVS`、seccomp、关闭 FD、单线程检查、只读 FD 的 `F_GETFL`、`mprotect` 失败、路径 / SONAME / `link_map` 指针 / 事后 maps。

### 1.3 必须回答的三个问题

1. PTR inode 在最后一次合法写入后，为什么不能重新取得可写能力？见第 2 节：成功安装且不可移除的 `F_SEAL_WRITE` 使对该 inode 的后续变异与新建可写共享映射失败；这不是「不能再出现 `O_RDWR` 的 `F_GETFL` 位」。
2. 同 UID 或外部进程为什么不能重新获得 PTR 写能力？见第 3 节：在 `WRITE_REVOKED` 之后由 inode 封印约束写能力（与持有者 UID 无关）；在此之前的窗口由架构 A 的身份隔离与启动前策略验证约束。同 UID 任意恶意进程只有在它们并不共享运行时 UID 时才被排除。
3. 动态加载器实际加载的对象为什么必然是已认证对象？见第 4 节：预打开并保持的已认证 FD、`la_objsearch` 只返回该 FD 的 `/proc/self/fd/N`、`la_objopen` 用 `map_files` / `fstat` 复验同一 inode 与摘要，且禁止搜索回退。无法证明则失败关闭。

任一机制无法证明时，系统必须失败关闭，不得降级启动。

---

## 2. P0-01 PTR inode 不可逆写入能力撤销

### 2.1 问题与必须撤回的主张

第十六轮在 Q3 中保留独立 `O_RDONLY` OFD，并关闭当时可见的可写 OFD 与 alias，再 `exec node`。这留下一条未证明的路径：同一 PTR inode 仍可能被重新打开为可写 OFD，或通过已存在 / 新建的可写共享映射继续变异内容。必须纳入攻击模型的路径至少包括：

- `open("/proc/self/fd/N", O_RDWR)` 以及 `O_WRONLY`；
- `openat()`、`openat2()`；
- 经 `/proc/<pid>/fd/N` 取得目标 inode；
- `dup()`、`dup2()`、`dup3()`；
- `fcntl(F_DUPFD*)`；
- `pidfd_getfd()`；
- `SCM_RIGHTS`；
- `mmap(PROT_WRITE, MAP_SHARED)`；
- `mprotect()` 将已有映射升级为可写；
- `pwrite()`、`write()` 以及等价的向量写；
- 其它能获得可写文件引用或可写映射的路径，包括 `process_vm_writev` 对共享可写页的写入（后者同时属于 P0-02 的进程完整性问题）。

只读观察 FD 的 `F_GETFL`、关闭已有 FD、或对某一映射的 `mprotect` 失败，都不能单独作为完整证明。

### 2.2 写能力的精确定义

本协议把 **PTR inode 写能力**定义为：某一主体能够成功变异该 inode 的文件内容，或建立一份此后能够变异该 inode 内容的可写共享映射。下列事项**不是**写能力本身，也不得被当成写能力已撤销或仍存在的充分证据：

- 某一 FD 的 `F_GETFL & O_ACCMODE` 含 `O_RDWR` / `O_WRONLY`。在已成功安装 `F_SEAL_WRITE` 的 memfd 上，`open(..., O_RDWR)` 仍可能成功，使新 OFD 的访问模式显示为可写，但随后的 `write` / `pwrite` / `mmap(PROT_WRITE, MAP_SHARED)` 必须失败。本轮**不**把「不能再出现 `O_RDWR` OFD」写成方案 A 已证明的性质；若审查把该更强性质列为必须项，方案 A 单独无法证明，必须改用第 2.5 节方案 B 或将该子性质标为 UNRESOLVED。
- 某一进程此刻没有打开可写 OFD。这只是当时的描述符表状态，可被重新 open / `pidfd_getfd` / `SCM_RIGHTS` 改变，除非 inode 级封印已生效。
- 映像快照 FD 5 的独立只读 OFD 程序（FD5 指向的是映像快照 inode，不是 PTR 登记对象）。

### 2.3 方案 A：内核 memfd seals 的真实语义

方案 A 使用 Linux memfd seals，作为对**同一 PTR inode** 的不可逆写能力约束。必须按真实语义使用，不得把不同封印混为一谈。以下为文档化的内核语义摘要，不是本轮在目标内核上已经执行的测试；目标内核若偏离，对应测试标记 PLATFORM-DEPENDENT，并且启动必须失败关闭。

| 封印 | 文档化语义 | 对已存在可写共享映射 | 对新建可写 OFD | 对新建可写共享映射 | 对 `write` / `pwrite` |
|---|---|---|---|---|---|
| `F_SEAL_WRITE` | 禁止对该文件及其映射的写入；添加该封印时若仍存在可写共享映射，通常以 `EBUSY` 失败，**不会**在映射仍在时强行安装 | **不**自动撤销或拆除这些映射；安装会被拒绝 | 不保证 `open(O_RDWR)` 失败；即使得到 `O_RDWR` OFD，写入应失败 | 应失败（文档化为 `EPERM`） | 应失败（文档化为 `EPERM`） |
| `F_SEAL_FUTURE_WRITE`（Linux 5.1+） | 类似禁止未来写入与新建可写映射，但**已存在的可写共享映射不受影响，可继续写入** | **明确不撤销**。不得把该封印写成自动撤销现存可写映射 | 同左：不保证 open 失败；新 OFD 上的 `write` 应失败 | 应失败 | 经由系统调用的写应失败；经已存在可写共享映射的写仍然成功 |
| `F_SEAL_SEAL` | 禁止再添加任何封印。已存在的封印**不能被移除**（移除本就不是允许的操作） | 无直接关系 | 无直接关系 | 无直接关系 | 无直接关系 |
| `F_SEAL_SHRINK` / `F_SEAL_GROW` | 禁止缩小 / 增大文件尺寸 | 无直接写撤销语义 | 无 | 无 | 尺寸变化被拒绝 |

关键顺序：**必须先拆除本进程内所有指向该 inode 的可写共享映射，并关闭除用于安装封印的那一枚以外的全部可写 OFD / alias，然后才能尝试 `F_SEAL_WRITE`。** 若此时仍有任一可写共享映射（包括外部进程持有的），`F_SEAL_WRITE` 应返回 `EBUSY`，协议必须失败关闭，不得改用「只安装 `F_SEAL_FUTURE_WRITE`」来假装写已撤销。`F_SEAL_FUTURE_WRITE` 可以在 `F_SEAL_WRITE` 成功之后作为冗余添加，但**不得替代** `F_SEAL_WRITE`。`F_SEAL_SEAL` 必须在全部所需封印安装成功并完成封印后内容复哈希之后最后添加，以冻结封印集合。

`fchmod` 将 memfd 改为 `0444` **不是**不可逆约束：持有 FD 的主体通常可以再改回，且 memfd seals 并不封禁 `fchmod`。它至多作为纵深防御，不得写入本协议的证明链。`chattr +i` / `FS_IMMUTABLE_FL` 依赖普通文件与 `CAP_LINUX_IMMUTABLE`，不是本轮默认 memfd 路径，也不作为已批准替代。

### 2.4 选定方案与理由

**本轮选定方案 A** 作为 PTR inode 写能力撤销的默认、可证明机制，前提是第 2.2 节的写能力定义被接受，且第 6 节的内核版本前提成立（既有 Linux 5.3+ 已覆盖 `F_SEAL_WRITE` / `F_SEAL_FUTURE_WRITE` / `F_SEAL_SEAL`）。

选择理由：

- 封印位于 inode / 地址空间文件对象，不依赖某一 OFD 的访问模式，因此能约束后到的 `open`、`pidfd_getfd`、`SCM_RIGHTS`、`dup*` 所得引用上的成功写入。
- `F_SEAL_WRITE` 的 `EBUSY` 语义提供了一种内核级、而非用户态枚举的「仍存在可写共享映射」证明失败信号。
- 封印不可移除；与 `F_SEAL_SEAL` 组合后，状态不能回退到可添加或撤销封印。
- 互斥量 memfd 明确不走本方案的 `F_SEAL_WRITE`，避免破坏 futex / robust mutex。

方案 B（第 2.5 节）保留为完整论证的替代：仅当审查要求「连 `open(O_RDWR)` 本身也必须失败」或目标内核对方案 A 的封印语义偏离且无法门禁时，才允许改选方案 B，并必须重新审查对象身份是否断裂。本轮不把方案 B 设为默认，以免在交接过程中把 PTR 的 inode / 摘要 / 观察 OFD 绑定拆断。

### 2.5 方案 B：独立只读对象交接（替代，非默认）

若默认方案 A 不被接受，替代方案必须满足：

1. 写入对象（staging memfd）与最终运行时观察对象分离。
2. 在 staging 对象上完成内容与元数据认证（摘要、布局字段、既有绑定头规则不重开）。
3. 将认证后的字节写入新对象；新对象在向任何非跳板主体交付之前安装 `F_SEAL_WRITE | F_SEAL_SHRINK | F_SEAL_GROW`，并在复哈希成功后安装 `F_SEAL_SEAL`。交付只通过受控 `O_RDONLY` OFD。
4. 关闭并丢弃 staging 对象的全部 FD 与映射，使其 inode 不可达（memfd 在最后引用消失后销毁）。必须证明 Child 从未获得 staging 对象的可写引用，且之后无法再获得。
5. 跨 `exec` 幸存的是新对象的只读观察 OFD（对 ADR-BA-64 的对象身份改绑）。官方入口复验必须针对新对象的 device / inode / seals / 摘要，不得误复验已销毁的 staging inode。
6. 若交接任何一步失败，必须失败关闭，且不得让 Child 继承 staging 可写引用。

方案 B 仍然不能把「新对象上 `open(O_RDWR)` 失败」写成 memfd 的已证明性质；它证明的是 staging 写对象不可达，以及新对象已封印。若连这一点也不被接受，P0-01 必须标为 UNRESOLVED。

### 2.6 最终锁定协议与状态机

状态只允许正向转换：`WRITABLE → WRITE_REVOKING → WRITE_REVOKED → READ_ONLY_RUNTIME`。禁止回退。唯一合法触发者是单线程已认证跳板中的唯一线程，且必须发生在该线程完成最后一次合法 PTR 写入（既有 W 序列的最后官方写，布局不重开）之后、`exec node` 之前。任何其它主体、包括 official-start 之后的 Node 线程、Worker、addon，都不得触发或重做该转换。

**WRITABLE。** 跳板仍可按既有协议进行合法写入。此阶段禁止向非跳板主体交付 PTR 可写 OFD 或可写共享映射。FD5 映像快照程序的步骤 1–7 仍按其既有时序，与 PTR 写入对象分离。

**WRITE_REVOKING。** 最后一次合法写入返回成功之后立即进入。此后禁止任何新的合法写入。步骤必须按顺序、在同一唯一线程中执行，每步失败都进入失败关闭，不得 `exec node`：

1. 记录「撤销开始」的跳板私有状态（不得把该状态写回已需要冻结的 PTR 内容；若必须记录，只能写在跳板私有内存或已另行规定的非 PTR 对象）。
2. 拆除本进程内全部指向 PTR inode 的可写共享映射（`munmap`）。只读或 `MAP_PRIVATE` 的观察映射按既有 ADR-BA-64 处理：跳板的 `M_ro` 本就会被 `exec` 拆除，不得为了「看起来只读」而把尚未封印的 inode 当作已撤销。
3. 枚举并关闭全部 PTR 可写 OFD 与 alias（`dup` / `dup2` / `dup3` / `F_DUPFD*` 产物），仅保留一枚仍具封印安装能力的 OFD 作为撤销 FD。枚举必须基于内核可见的 `/proc/self/fd` 与 `kcmp`（若可用）或等价的 inode / OFD 比较，不得只检查预先记住的几个编号。
4. 对撤销 FD 安装 `F_SEAL_SHRINK | F_SEAL_GROW`（若尚未安装），再安装 `F_SEAL_WRITE`。若返回 `EBUSY`，视为仍存在可写共享映射（本进程遗漏或外部主体持有），**立即失败关闭**，不得改装 `F_SEAL_FUTURE_WRITE` 后继续。若返回其它错误，同样失败关闭。不得循环重试至超时后降级成功。
5. `F_GET_SEALS` 必须显示已包含 `F_SEAL_WRITE`、`F_SEAL_SHRINK`、`F_SEAL_GROW`。
6. 经撤销 FD 或已建立的独立只读 OFD，对 PTR 内容做完整复哈希，并与最后一次合法写入所承诺的摘要比较。任何不匹配视为窗口内变异，失败关闭。封印本身不是内容完整性证明。
7. 安装 `F_SEAL_SEAL`，再次 `F_GET_SEALS` 确认封印集合被冻结。
8. 按 ADR-BA-64 建立或复验跨 `exec` 幸存的独立 `O_RDONLY` PTR 观察 OFD（清除其最终 `FD_CLOEXEC`），并复验 `F_GETFL`、device / inode、seals。此步是观察通道，不是写撤销证明。
9. 关闭撤销 FD（最后一枚可写 OFD）。再扫描 `/proc/self/fd`，确认不存在指向该 inode 且访问模式为可写的残留 FD。若发现残留，失败关闭。
10. 进入 `WRITE_REVOKED`。

**WRITE_REVOKED。** inode 写能力已按第 2.2 节撤销且不可回退。跳板可继续完成第十六轮 Q3 的其余静止检查、seccomp 单调安装、NNP 复验、以及 P0-02 要求的 UID 转换与 dumpable / 策略复验（若某项必须在封印前完成，第 3.6 节给出顺序）。此阶段不得再写入 PTR。

**READ_ONLY_RUNTIME。** 仅在 `exec node` 成功、official-start 复验观察 OFD 的 access mode、device / inode、seals 与摘要均与承诺一致之后进入。此后禁止任何主体把对该 inode 的写入当成合法操作。复验失败则失败关闭。

**部分清理与失败。** 若在已安装部分封印（例如已 `F_SEAL_SHRINK` 但 `F_SEAL_WRITE` 失败）后中止：封印不能回滚，进程必须被丢弃，父进程按既有启动器协议失败关闭。不得在这种半状态下 `exec node` 或把 FD 交给 Child。这不是状态回退，而是启动失败。

**外部主体在窗口内取得写引用。** 见 P0-02。对 P0-01 的内核保证是：只要他们在 `F_SEAL_WRITE` 之前建立了可写共享映射，封印安装失败，启动不会进入 `WRITE_REVOKED`；只要他们只持有尚无映射的可写 OFD，成功的 `F_SEAL_WRITE` 使后续写入失败。窗口内的内容变异由步骤 6 的复哈希检测。

### 2.7 时序（与设计 I / FD5 / exec 的关系）

保持第十六轮设计 I：最后官方 PTR 写入与 R14-LOCKDOWN 扫描在单线程已认证跳板中、于 `exec node` 之前完成，不使用 `SIGSTOP`。本轮把写撤销插入「最后官方写入成功」与「允许 `exec node`」之间：

1. FD5 映像快照步骤 1–7（既有时序，对象不是 PTR）。
2. 跳板完成最后官方 PTR 写入。
3. 进入 `WRITE_REVOKING` 并完成第 2.6 节步骤 1–10（含 ADR-BA-64 观察 OFD）。
4. 按第 3.6 节完成隔离转换与复验（若尚未完成的部分）。
5. 第十六轮 Q3 中不依赖再写入 PTR 的其余检查。
6. `exec node`。跳板 `M_ro` 不跨 exec 幸存；观察 OFD 幸存。
7. official-start 复验观察 OFD 与封印，进入 `READ_ONLY_RUNTIME`。禁止再写入。

### 2.8 失败转换表

| 条件 | 下一状态 | 动作 |
|---|---|---|
| 最后官方写入失败 | 保持 WRITABLE，启动失败 | 不进入撤销，不 exec，断言第 9 节副作用禁令 |
| 可写映射拆除或可写 OFD 关闭失败、枚举失败、`/proc` 不可读 | 启动失败（不得进入 WRITE_REVOKED） | 丢弃进程 |
| `F_SEAL_WRITE` 返回 `EBUSY` | 启动失败 | 视为仍存在可写共享映射 |
| `F_SEAL_WRITE` 返回其它 errno，或 `F_GET_SEALS` 缺少所需封印 | 启动失败 | 不得改用 FUTURE_WRITE 顶替 |
| 封印后复哈希不匹配 | 启动失败 | 视为窗口内变异 |
| `F_SEAL_SEAL` 失败 | 启动失败 | 不得在封印集合未冻结时 exec |
| 观察 OFD 建立 / 复验失败，或关闭撤销 FD 后仍见可写残留 | 启动失败 | ADR-BA-64 失败同样阻止 exec |
| `exec node` 失败 | 已 WRITE_REVOKED 但未进入 READ_ONLY_RUNTIME | 启动失败；不得改回可写 |
| official-start 复验失败 | 不进入 READ_ONLY_RUNTIME | 失败关闭，断言副作用禁令 |

### 2.9 本项结论

P0-01 在方案 A、第 2.2 节写能力定义、以及 P0-02 对封印前窗口的隔离前提被接受时，为 **CONDITIONALLY CLOSED**（设计级有条件关闭）。测试未运行。若审查拒绝该写能力定义而要求「`open(O_RDWR)` 本身必须失败」，则该更强子性质为 UNRESOLVED，除非改选并独立批准方案 B 的对应证明。不得把本项写成运行时已验证。

---

## 3. P0-02 外部进程与同 UID 主体隔离

### 3.1 问题

第十六轮单线程跳板只证明：在写撤销与 `exec node` 之前，目标进程内不存在第二个线程去并发写入 PTR 或干扰 Q3。它没有证明外部主体不能通过 ptrace、`pidfd_getfd`、procfs、FD 继承或同 UID 权限在封印窗口内取得写引用、建立可写共享映射、或在 `exec` 之后改写进程地址空间中的观察结果。本轮必须把这些主体写入威胁模型，并选择明确架构。

### 3.2 单独机制不是安全边界

| 机制 | 实际范围 | 剩余权限 |
|---|---|---|
| `FD_CLOEXEC` | 仅影响 `exec` 时哪些 FD 被关闭 | 不阻止 `exec` 前的 `pidfd_getfd` / `SCM_RIGHTS` / `/proc/pid/fd` 复制；错误地给观察 OFD 留下 `FD_CLOEXEC` 反而破坏 ADR-BA-64 |
| `/proc/self/task` 枚举 | 只描述当前进程的 TID 集合 | 看不见外部进程；存在枚举与使用之间的竞态；不是权限边界 |
| `PR_SET_DUMPABLE=0` | 使 `/proc/<pid>` 对非特权旁观者更不可读，并使部分 ptrace / `pidfd_getfd` 检查更严格 | 进程可再把 dumpable 改回 1（除非随后用 seccomp 禁止该 `prctl`）；不约束 root / `CAP_SYS_PTRACE`；不是 inode 写撤销 |
| Yama `ptrace_scope` | 宿主机策略，限制谁可 ptrace 谁 | 可被具有控制面权限的人更改；`scope=0` 时同 UID 可 attach；本设计不得把某一发行版默认值写成已保证 |
| `PR_SET_NO_NEW_PRIVS` | 逐线程阻止获得新特权，并作为 seccomp 无特权安装的前提 | 不阻止同 UID ptrace，也不撤销已有 FD 或已有映射 |
| seccomp | 约束**安装了过滤器的那些线程**此后能发出的 syscall | 不约束外部进程的 syscall；TSYNC 失败必须失败关闭；第十六轮已规定只能单调收紧，且不得 DENY Node 运行时所需 `clone` |
| 关闭 FD | 改变本进程描述符表 | 不阻止重新 open（在封印前），也不撤回已经外泄的引用 |
| 单线程检查 | 约束本进程 TID 集合 | 完全不约束外部主体 |

上述机制可以组合进架构 A 的纵深防御与启动前检查，但任何一项单独成立都不得写成 P0-02 已关闭。

### 3.3 选定架构 A：独立 UID / 独立服务进程

**本轮选定架构 A。** 不采用架构 B 作为生产默认。若审查拒绝专用 UID 前提，P0-02 必须标为 UNRESOLVED，而不得改口声称「在同 UID 下也能抵御任意同 UID 恶意进程」。架构 B 只作为明确缩小威胁模型的备选记录于第 3.7 节，本轮不选用。

身份定义：

| 身份 | 角色 | 对 PTR inode 的权限 |
|---|---|---|
| Trusted Launcher UID（`uid_launcher`） | 启动器 / Supervisor 进程。负责创建 staging 对象、在受控环境中拉起跳板、在失败时回收子进程。不得在交付后继续持有 PTR 可写引用 | 仅在 WRITABLE / WRITE_REVOKING 期间，经跳板或与跳板同进程的官方路径持有写引用。一旦进入 WRITE_REVOKED，启动器若仍持有任何 PTR FD，必须仅为只读且受封印约束；推荐在交接后关闭全部 PTR FD |
| PTR staging 身份 | 与跳板执行写与撤销时的凭证相同。允许等于 `uid_launcher`，但必须在进入 READ_ONLY_RUNTIME 之前完成向运行时 UID 的转换（见第 3.6 节顺序） | 唯一允许在 WRITABLE 阶段写入 PTR 的身份 |
| Child / 运行时 UID（`uid_runtime`） | `exec node` 之后的生产进程用户。必须是专用 UID，不得与交互用户、其它主机服务、CI 执行器或任意应用进程共享 | 只通过继承的只读观察 OFD 观察已封印 PTR。不能成功写入该 inode。不得再获得 staging 可写对象 |
| 其它任何 UID | 默认无交接、无 PTR FD | 不应能打开 PTR inode（memfd 无路径；经 procfs / pidfd 的路径受 dumpable 与 ptrace 凭据检查约束）。即使获得只读 FD，封印后亦不能写入 |

允许的 IPC：跳板与启动器之间仅限既有、已规定的控制管道 / SCM_RIGHTS 交接（三枚 SCM_RIGHTS FD 与 FD 4 的布局不重开）。禁止把 PTR 可写 OFD 发送给运行时 UID 以外且未在清单中的任何进程；在 WRITE_REVOKED 之后，若仍需交接，只允许只读观察 OFD。禁止把 PTR FD 放入 Unix 套接字队列后继续启动而不确认对端身份。

UID 转换：由跳板在第 3.6 节规定的时序调用 `setuid` / `setresuid`（以及对应的 GID），把 real / effective / saved UID 全部切到 `uid_runtime`，并清空补充组中不属于运行时 GID 集合的项。转换失败必须失败关闭。转换后不得保留 `uid_launcher` 的 saved UID 作为复辟路径。

Capability bounding set：进入 `exec node` 之前，bounding set 与 effective / permitted / inheritable / ambient 集合必须为空（或仅含经独立安全批准的、与写 PTR / ptrace 无关的最小集；本轮默认空）。明确禁止保留 `CAP_SYS_PTRACE`、`CAP_SYS_ADMIN`、`CAP_DAC_OVERRIDE`、`CAP_FOWNER`、`CAP_LINUX_IMMUTABLE`。`PR_SET_NO_NEW_PRIVS` 必须已在该唯一线程上设置并复验（第十六轮 ADR-BA-60 保持）。

命名空间：

- user namespace：默认不把「无特权 user namespace 自建」当作已批准的隔离手段（保持第十六轮对 TM-13 的克制）。若部署使用预先建立、由控制面度量的 user namespace，必须在启动前验证映射中的 `uid_runtime` 在宿主机上仍然排他，且宿主特权进程不在可证明边界内。
- mount namespace：第十六轮 exec 前只读绑定树保持；运行时不得拥有对 TCB 绑定树的写挂载能力。
- PID namespace：可选加固（使外部同容器观察面变窄），但不是对宿主机 PID 1 命名空间中特权观察者的证明。跨不同 PID 命名空间共享 PTR 仍不在支持范围（第十六轮已列）。

seccomp：保持第十六轮单调收紧。在 WRITE_REVOKED 之后、`exec node` 之前，允许再叠加一枚更紧的过滤器，拒绝 `ptrace`、`process_vm_readv` / `process_vm_writev`、`pidfd_getfd`、`kcmp`（若运行时不再需要）、以及把 dumpable 改回可转储的 `prctl`。不得 DENY Node 运行时所需的 `clone`。TSYNC 失败失败关闭。本过滤器约束的是本进程，不是外部进程。

LSM：若主机启用 SELinux / AppArmor / SMACK 等，启动前必须验证针对 `uid_runtime` 的策略禁止其它域对该进程进行 ptrace / fd 交接；策略缺失或不可验证则失败关闭，或将该主机标为不支持。LSM 不是可证明边界的唯一支柱，也不是对 root 的证明。

ptrace 策略：启动前读取并验证 `kernel.yama.ptrace_scope`（或等价接口）。生产默认要求 `scope >= 1`（仅后代，或更严）。`scope == 0` 必须失败关闭，除非独立安全审查另批。`scope >= 2` 更强，但不把宿主机管理员重新纳入可证明边界。

### 3.4 启动前验证与失败关闭条件

安全性对宿主机策略与排他 UID 的依赖必须在每次启动前验证，失败则不得进入 `READ_ONLY_RUNTIME`：

1. `uid_runtime` 与 `uid_launcher` 必须存在、必须不同，且 `uid_runtime` 不得是 `0`。
2. 排他性检查：启动器在拉起跳板前扫描可见 `/proc`，若发现已有其它进程以 `uid_runtime` 运行，失败关闭。该检查有 TOCTOU 残差，必须在部署契约中把「该 UID 仅用于本运行时」写成控制面义务，并在第 10 节保持诚实：扫描不是形式化互斥。
3. 验证 Yama `ptrace_scope`、dumpable 初始状态、NNP、capability bounding set、（若声明）LSM 策略与命名空间。
4. 验证跳板与 Supervisor 二进制仍是已认证 TCB 对象（第十六轮绑定树）。
5. 任一验证失败：无 `exec node`，断言第 9 节副作用禁令。

### 3.5 对威胁条目的逐项答复

- 同 UID 恶意进程：在架构 A 下，「同 UID」不再适用于任意主机进程，因为它们不应拥有 `uid_runtime`。若某恶意进程仍以 `uid_runtime` 运行，属于部署契约失败，本设计不声称在该条件下仍安全。
- 同 UID 合作进程：默认禁止。若未来需要只读观察共享，必须另行设计并独立批准，且不能授予写能力。
- `CAP_SYS_PTRACE` / root / 宿主机管理员：不在可证明边界内。
- 同一 vs 不同 user namespace：不同 user namespace 中的同映射 UID 仍可能在宿主机一侧发生凭据重叠；必须验证映射。无特权自建 userns 不是默认批准手段。
- `pidfd_getfd`：内核以 `PTRACE_MODE_ATTACH_REALCREDS` 做检查。在 dumpable=0、非特权、不同 UID 或 Yama 限制下，未特权调用者应失败。成功安装的 `F_SEAL_WRITE` 进一步使即使拿到 FD 也不能成功写 PTR inode。封印前窗口依赖架构 A 缩小攻击者集合。
- `/proc/<pid>/fd`：dumpable=0 时目录属主 / 权限使非特权旁观者通常不可读；root 仍可。不是单独边界。
- dumpability：必须在对外暴露可被 ptrace 的窗口之前置 0，并用 seccomp 防止改回。
- `fork` / `exec` 后继承：跳板在 WRITABLE 阶段不得 `fork` 出可执行不可信代码的子进程并让其继承可写 PTR FD。`exec node` 只继承只读观察 OFD（以及既定的 FD 4 / 映像快照 FD 5 等已规定编号）。锁定前无 `exec` 的 `fork` 残差保持在第 10 节。

### 3.6 与 P0-01 窗口的顺序

推荐（也是本轮锁定的）顺序，目的是尽量缩短「inode 尚未封印且凭证已降到可能与他人重叠」的窗口，并避免在仍是特权 UID 时 `exec node`：

1. 尽早 `PR_SET_NO_NEW_PRIVS`（唯一线程）并复验。
2. 尽早 `PR_SET_DUMPABLE=0` 并复验。
3. 完成最后官方 PTR 写入与第 2.6 节写撤销，进入 `WRITE_REVOKED`。此时即使随后出现 FD 外泄，成功写入 PTR inode 也应被封印拒绝。
4. 清空 capabilities，转换到 `uid_runtime` / 运行时 GID，清空多余补充组。
5. 叠加拒绝 ptrace / `pidfd_getfd` / 改变 dumpable 的 seccomp（单调收紧，不 DENY 所需 `clone`）。
6. `exec node`。

不得先降到可能与他人共享的 UID 再执行尚未封印的 PTR 写入。若实现把 UID 转换提前到封印之前，P0-01 窗口将被同 UID 主体重新打开，必须改标 UNRESOLVED。

### 3.7 架构 B（明确不选用）与本项结论

架构 B 将「任意同 UID 恶意进程」排除出威胁模型，并要求证明其它同 UID 主体不会执行不可信代码、也不会进入同一安全域。本轮**不**采用该架构，因为生产主机上通常无法证明这一点。若未来有人改选架构 B，必须公开声明：该架构不抵御任意同 UID 恶意进程。

P0-02 在架构 A、排他 UID 部署契约、以及第 3.4 节启动前验证被接受时，为 **CONDITIONALLY CLOSED**（设计级有条件关闭）。对 root / `CAP_SYS_PTRACE` / 宿主机管理员保持不在边界内。排他性扫描的 TOCTOU 保持为残余风险。测试未运行。不得把本项写成运行时已验证，也不得把第十六轮单线程检查单独写成已关闭本项。

---

## 4. P0-03 TCB Audit Loader Object Identity Binding

### 4.1 问题

第十六轮方案 B 要求 TCB audit 围栏，并正确指出事后 `/proc/self/maps` 不是 constructor 前认证。但它没有给出从 manifest 到实际映射对象的完整算法，也没有证明 `la_objsearch()` 返回的名称与 `la_objopen()` 收到的 `link_map` 必然对应某个预先认证的 FD。`link_map` 指针本身不是 FD 身份证明。名称、路径、SONAME 或事后 maps 不能代替对象身份绑定。

### 4.2 身份模型

每个可加载对象必须绑定下列字段。字段分三类：**内容身份**（可作为信任根的组成部分）、**定位信息**（不能单独作为信任根）、**运行时绑定**（把内容身份钉到某一打开对象与命名空间）。

| 字段 | 分类 | 说明 |
|---|---|---|
| 内容摘要（文件字节的 SHA-256） | 内容身份 | 主信任根之一。必须在预打开时计算，并在 `la_objopen` 复验时比对既有已认证 FD 或等价只读读回 |
| GNU Build ID | 内容身份的辅助 | 必须与 manifest 一致，但**不是**形式化布局证明（既有残差保持） |
| ELF class、ELF machine | 内容身份的约束 | 兼容性门禁，不是唯一身份 |
| 文件 seals 或不可变状态 | 完整性约束 | 认证后内容不得再变；不是身份本身 |
| manifest object ID | 定位 / 标签 | 清单内名称，不能单独作为信任根 |
| SONAME | 定位 | 可被同 SONAME 不同 inode 的对象冒充，不能单独作为信任根 |
| 请求名称 / 路径 | 定位 | 搜索路径、cache、hwcaps、token 都会改变最终文件 |
| device / inode | 运行时绑定 | 标识某一时刻的打开对象，但 inode 在可变文件系统上可被替换或就地改写；必须与仍打开的已认证 FD、摘要及不可变 / 封印状态一起使用 |
| mount identity | 运行时绑定 | 防止跨挂载复用同一 inode 号；绑定树必须是第十六轮已认证只读挂载 |
| 已认证 FD | 运行时绑定 | 必须在整个 loader open 期间保持打开，禁止关闭后编号复用。FD 编号本身不是身份 |
| namespace identity（link-map namespace / `dlmopen`） | 运行时绑定 | 每个 namespace 中的加载都必须走同一绑定规则，不得因新 namespace 而回退到搜索路径 |
| dependency edges | 清单结构 | 递归 `DT_NEEDED` 与允许的 `dlopen` 名称必须出现在完整可加载集合中 |
| expected loader identity | 运行时绑定 | 动态加载器本身（ld.so）必须是预认证 TCB 对象；未经认证的加载器作出的解析不可信 |

单独的路径相同、SONAME 相同、或 `la_objopen` 指针值，都不是信任根。

### 4.3 从 manifest 到实际映射对象的算法

完整可加载集合（含递归 `DT_NEEDED`、允许的 `dlopen` 目标、audit 模块自身依赖、hwcaps 选择结果、以及钉死的 loader）必须在 exec 前由 Supervisor 在已认证只读绑定树上预打开为 `O_RDONLY` FD，计算摘要，核验 ELF 头、Build ID、device / inode、mount identity，并对这些文件施加或复验不可变 / 封印状态（只读绑定树上的 TCB 对象不得在认证后变为可写）。FD 在进程余下的加载关键段内不得关闭。

实际加载路径：

1. **解析请求名称。** 若名称含 `/`，按 ADR-BA-61 默认拒绝（本轮无例外；任何例外须独立安全批准）。否则在 manifest 中按 object ID / 允许的 SONAME 集合精确匹配。未命中则拒绝加载。
2. **匹配 manifest。** 命中项必须带有内容摘要、Build ID、ELF class / machine、依赖边与期望 loader 身份。不允许「仅 SONAME 命中即放行」。
3. **选择已认证 FD。** 只能选择步骤预打开且仍打开的那一枚 FD。禁止按路径重新 `open` 绑定树外的位置。
4. **把加载器请求绑定到该 FD。** `la_objsearch` 只允许返回 `/proc/self/fd/N`（N 为该已认证 FD 的编号），其语义必须与第 6 节钉死的 glibc 版本一致：返回字符串被用作随后 `open` 的路径，而不是再进入搜索算法。返回任何目录、cache 路径、hwcaps 路径或原请求名，都视为协议违反，必须失败关闭。
5. **防止回退到未认证路径。** audit 模块必须使加载器无法在绑定失败后回退到 `LD_LIBRARY_PATH`、默认系统目录、`ld.so.cache`、RPATH / RUNPATH 或动态 token 展开结果。若某一 glibc 版本在 `la_objsearch` 返回自定义路径失败后仍继续搜索，该版本不支持，启动失败关闭。
6. **递归 `DT_NEEDED`。** 每个依赖重复 1–5。闭包必须已在 exec 前完整预认证；运行时新出现的名称视为失败。
7. **`dlopen()`。** 同样经 `la_objsearch`。名称必须已在完整可加载集合中，否则拒绝。
8. **`dlmopen()`。** 新的 link-map namespace 不构成豁免。每个 namespace 的每次加载都要绑定到同一套已认证 FD 规则。
9. **多个 link-map namespace。** 已在某一 namespace 映射的对象，不能因其 SONAME 已出现就自动信任另一次映射；另一次映射仍须走 inode / 摘要复验。
10. **同 SONAME、不同 inode。** 必须拒绝「SONAME 相同即可」。只接受预认证 FD 对应的那一个 inode。
11. **重复加载与已有映射。** 若加载器复用已映射对象，audit 必须在 `la_objopen` 用该映射的 `map_files` / 地址范围对应 inode 与已认证集合比对。已映射不是免检；身份差异必须失败关闭。
12. **在任何非 TCB constructor 执行前完成必要认证。** 见第 4.5 节。`la_objopen` 必须在该对象的 constructor 之前，用下列证据复验，而不是信任 `link_map` 指针：打开 `/proc/self/map_files/<start>-<end>` 或等价接口，`fstat` 得到 device / inode，与已认证 FD 的 `fstat` 比对；必要时对已认证 FD `pread` 复哈希。任一失败则拒绝该对象并失败关闭加载。

### 4.4 若使用 `/proc/self/fd/N` 重定向，必须证明的事项

- **FD 编号不会被替换。** 已认证 FD 在从预打开到该对象 `la_objopen` 复验完成（对可能再 `dlopen` 的对象，直到加载关键段结束）之间不得关闭。禁止「先关后开」造成编号复用。可用 `kcmp` 或 `fstat` 在 `la_objsearch` 出口与 `la_objopen` 入口各做一次比对。
- **FD 生命周期覆盖整个 loader open。** 包括加载器对 `/proc/self/fd/N` 的 `open` 返回之前。
- **loader 实际打开的对象与认证 FD 是同一 inode。** 由 `la_objopen` 的 `map_files` + `fstat` 证明，而不是由路径字符串证明。`/proc/self/fd/N` 在 FD 被替换后会指向新对象，所以路径本身不够。
- **认证后内容不可变。** 绑定树上的 TCB 对象只读且不可替换；若某对象是 memfd，须已封印。就地改写测试必须失败关闭。
- **loader 不会回退到其它搜索目录。** 见步骤 5；目标 glibc 上必须有测试，而不是假设。
- **`dlmopen` namespace 不绕过该规则。**
- **`la_objsearch` 返回路径的语义与目标 glibc 版本一致。** 这是第 6 节失败关闭前提。本轮未在目标 glibc 上执行该测试，故本项只能有条件关闭。

### 4.5 constructor 前执行边界与 audit 模块自身 TCB

必须审查的入口：`LD_AUDIT`、`DT_AUDIT`、`DT_DEPAUDIT`、`LD_PRELOAD`、`dlopen()`、`dlmopen()`、IFUNC resolver、ELF constructors、audit 模块自身的依赖闭包、以及加载器的递归加载。

- `LD_PRELOAD`：保持第十六轮 exec 前 Supervisor 验证；非空或非已认证对象则拒绝 exec。
- audit 安装路径：优先 `DT_AUDIT` 指向绑定树上已认证的 audit 模块，避免依赖可被调用方改写的 `LD_AUDIT` 环境。若使用 `LD_AUDIT`，该值必须由 Supervisor 在已剥离的环境中写入，且只指向已认证 inode。`DT_DEPAUDIT` 若出现，其目标必须同样在完整可加载集合中，否则拒绝。
- audit 模块如何成为 TCB：必须由官方构建纳入 TCB 清单，在绑定树上预认证，并**优先静态链接、不依赖尚未认证的 `DT_NEEDED`**。若不能静态链接，其全部依赖必须在 audit 自身初始化之前已按第 4.3 节预认证，且这些依赖的 constructor / IFUNC 必须被当作 TCB constructor 明确列入。audit 模块应避免在初始化中调用 `dlopen` / `dlmopen`。
- IFUNC：非 TCB 对象的 IFUNC 可能在 relocation 期间、constructor 之前运行。对该对象，`la_objopen` 复验必须发生在其 IFUNC 运行之前，或该对象必须被拒绝。若某一 glibc 时序无法证明这一点，该对象不得进入完整可加载集合，否则整个闭包标为 UNRESOLVED 并拒绝启动。libc / ld.so 的 IFUNC 属于 TCB，必须在 exec 前预认证。
- constructor 触发的 `dlopen` / `dlmopen`：若 audit 已安装，必须仍走第 4.3 节；名称不在集合中则拒绝。不得靠事后 maps「发现」它们。
- 若无法证明某个对象在其 constructor（或会执行代码的 IFUNC）运行前已完成身份认证，必须拒绝加载该对象，或将整个 dependency closure 标记为 UNRESOLVED 并失败关闭。不得「先加载再补证」。

### 4.6 本项结论

P0-03 在下列前提成立时为 **CONDITIONALLY CLOSED**（设计级有条件关闭）：钉死的 glibc 版本上 `la_objsearch` / `la_objopen` 语义与第 4.3–4.4 节一致且有确定性测试支持；audit 模块为 TCB 且其初始化不依赖未认证对象；`map_files`（或经批准的等价接口）在 `la_objopen` 时可用；无法证明 constructor / IFUNC 前认证的对象被拒绝。本轮未运行这些测试，也未在目标 glibc 上验证 hook 语义，因此不能写成运行时已验证或完整认证已经实现。第十六轮 P0-04 / P1-03 的有条件关闭被本轮算法收紧，而不是被宣布为已经充分。

---

## 5. TCB 与 dependency closure 更新

在第十六轮 TCB 定义之上，本轮补充：

- PTR 写撤销协议与其唯一触发者（跳板唯一线程）属于 TCB 控制流，必须与官方跳板二进制一同认证。
- 架构 A 的 UID / GID 身份、capability 清空、dumpable / NNP / 叠加 seccomp 的安装代码属于 TCB。
- Loader Object Identity Binding 的 manifest、已认证 FD 集合、audit 模块与 `la_objsearch` / `la_objopen` 复验逻辑属于 TCB。manifest 位于构建 / 部署信任根，不得放在应用可写位置。
- 完整可加载集合仍须在 exec 前闭合。本轮算法把它从「清单上有名称」提升为「每个名称都有仍打开的已认证 FD、内容摘要与 inode 绑定」。
- 互斥量 memfd 仍属 TCB 同步对象，但故意不施加 `F_SEAL_WRITE`；其写能力隔离只来自「不向不可信主体交付 FD」和架构 A，而不是 inode 封印。不得把 PTR 封印写成互斥量也已封印。

第十六轮对「运维保证镜像不可变不是证明」的限制保持。可度量根哈希若被采用，仍只是可选前提，不是方案 C 已实现。

---

## 6. Linux / glibc / Node.js 兼容性约束

第十六轮 ADR-BA-63 的矩阵保持为失败关闭前提，不是未经目标环境验证的平台保证。本轮追加下列前提；缺失任一则拒绝启动，不得降级：

- Linux 5.3+（已含 `F_SEAL_WRITE`、`F_SEAL_FUTURE_WRITE`、`F_SEAL_SEAL`、`pidfd_getfd` 等既有前提）。`F_SEAL_WRITE` 遇现存可写共享映射返回 `EBUSY` 的语义必须在目标内核上被测试确认；若偏离，标记 PLATFORM-DEPENDENT 并拒绝将该内核列为支持范围。
- 目标内核上 `open("/proc/self/fd/N", O_RDWR)` 在已 `F_SEAL_WRITE` 的 memfd 上的行为必须被测试记录。本设计不依赖该 `open` 失败；依赖的是随后 `write` / `mmap(PROT_WRITE, MAP_SHARED)` 失败。若目标内核在封印后仍允许成功写入，该内核不支持。
- glibc 版本钉死在已审查的 2.30+ 具体版本集合内（部署清单列出）。必须确认：`la_objsearch` 返回的路径被用作 open 路径且失败后不会静默回退；`la_objopen` 发生在该对象 constructor 与（若声称）IFUNC 之前，或对无法证明的对象已拒绝加载；`dlmopen` 不会绕过 audit。未确认的 glibc 不得声称支持。musl 及其它非 glibc 仍不支持。
- `/proc/self/map_files` 在 audit 上下文中必须可读。不可用则必须有经独立批准的等价 inode 证明；否则 P0-03 在该平台为 UNRESOLVED，启动拒绝。
- Node.js 仍不得作为跳板。`exec node` 发生在 `WRITE_REVOKED` 与 UID 转换之后。官方目标 Node 版本保持需在实现阶段钉死；本轮不把先前作者探测用的 Node v24.22.1 写成已验收。
- 架构仅 amd64 / arm64。非 Linux 不支持。跨 PID 命名空间共享 PTR 不支持。
- 生产要求存在专用 `uid_launcher` 与排他 `uid_runtime`，以及可读取并验证的 `kernel.yama.ptrace_scope`。缺失则失败关闭。

这些是门禁，不是本轮已经在某台机器上验证通过的证明。

---

## 7. 保留已接受设计的复核

本轮只复核，不重新引入旧设计，也不把复核写成新的运行时验证。

### 7.1 Seccomp 单调收紧（第十六轮 P0-02 / ADR-BA-57）

保持：过滤器只可叠加收紧；不存在过滤器替换或放宽；Node 继承的过滤器不得在运行时 DENY 所需的 `clone`；TSYNC 失败必须失败关闭；TSYNC 不等于 NNP 同步。本轮 P0-02 允许在写撤销之后再叠加拒绝 ptrace / `pidfd_getfd` / 改变 dumpable 的过滤器，这是收紧，不是替换。结论保持 **CLOSED — DESIGN ONLY**。

### 7.2 NNP 逐线程策略（第十六轮 P1-01 / ADR-BA-60）

保持 per-thread `PR_SET_NO_NEW_PRIVS` 论证及跳板唯一线程上的设置与复验条件。本轮要求该设置发生在 UID 转换与 `exec` 之前（第 3.6 节）。结论保持 **CLOSED — DESIGN ONLY**。

### 7.3 含 `/` 的 `DT_NEEDED` 默认拒绝（第十六轮 P1-02 / ADR-BA-61）

保持默认拒绝。本轮身份绑定算法在步骤 1 执行该拒绝。若例外支持，必须经过独立安全批准。结论保持 **CLOSED — DESIGN ONLY**。

### 7.4 FD5 独立 `O_RDONLY` OFD 与 ADR-BA-64

FD5 八段程序保持第十五 / 十六轮顺序，对象仍是映像快照，不是 PTR。ADR-BA-64 的跨 exec PTR 只读观察 OFD 保持，并按第 2.6–2.7 节插入写撤销步骤 8。二者都不再被当作 PTR inode 写权限已撤销的证明。设计级接受保持，测试仍为 NOT RUN。

### 7.5 设计 I 与禁止 SIGSTOP

ADR-BA-55 / 56 保持。本轮只在设计 I 的最后官方写入之后插入写撤销与隔离转换，不恢复设计 II，不把 `SIGSTOP` 重新当作屏障。若审查拒绝 ADR-BA-55 的身份迁移，仍须按第十六轮第 1.2 节把相关项改标 UNRESOLVED，不得退回 SIGSTOP。

---

## 8. 更新后的源码变更矩阵（仍只是设计）与源码级 P0

本轮不修改任何运行时代码、测试、package exports 或构建产物。下表只记录若将来在独立审查批准本修订并另行取得实现授权之后，实现阶段需要触及的设计落点。它不是本轮已经做出的源码变更，也不是实现授权。

| 设计落点 | 预期位置（尚未存在或尚未改动） | 本轮实际源码变更 |
|---|---|---|
| PTR 写撤销状态机、`F_SEAL_WRITE` / `F_SEAL_SEAL`、封印后复哈希 | 官方 C 跳板，不在当前 TypeScript 树中 | 无 |
| 架构 A 的 UID 转换、dumpable、启动前策略验证、叠加 seccomp | 同上，以及部署 / 安装单元中的专用 UID | 无 |
| Loader Object Identity Binding、audit 模块、manifest | 新的 TCB 对象与构建嵌入清单 | 无 |
| 第十六轮已列的 Supervisor / 跳板 / Q3 / 单调 seccomp / 绑定树 | 同上 | 无 |
| official-start 复验封印与观察 OFD、禁止再写入 | 未来官方 JS / N-API 入口 | 无 |
| 公开 `bootstrapProductionTrustedRuntime()` 与环境声明建立路径 | `src/auth/production-bootstrap.ts`、`src/auth/process-trust.ts`、`src/index.ts` | **无。源码级 P0 保持开放** |
| OpenBot Trusted Principal Provider 与 Durable Delegation Store | OpenBot 集成，不在本仓库当前可证明实现中 | **无。P0-SOURCE-02 保持开放** |

### 8.1 P0-SOURCE-01（再次核验，保持 OPEN）

撰写时在运行时 tip `42a387a`（亦为 PR head 所含运行时）阅读的证据：

- `src/auth/production-bootstrap.ts` 第 431–436 行：公开 `bootstrapProductionTrustedRuntime()` 直接调用 `applyOfficialProductionTrustEstablishment()`。
- `src/auth/process-trust.ts` 第 237 行于模块求值时以 `captureEnvironmentClaim(process.env)` 冻结声明；第 356–381 行在 `productionRequested` 为真且非 mixed 时将该声明转变为 `mode === "production"` 且 `productionTrustEstablished: true`。
- `src/index.ts` 第 479–488 行从 `./auth/production-bootstrap.js` 公开导出 `bootstrapProductionTrustedRuntime`。`package.json` `exports["."]` 指向 `./dist/index.js`。

`origin/main`（`4d71354`）上不存在这两份 auth 源文件。本轮无源码变更。只有实际源码变更和独立安全审查才可关闭本项。

### 8.2 P0-SOURCE-02（再次核验，保持 OPEN / UNVERIFIED）

CogniWeave `createRealProductionPrincipalProvider()` / `createRealProductionDelegationStore()`（第 330–342 行）仍为硬编码 `required_service_missing` 失败关闭。锁定 OpenBot 对象 `d20d7f7` 上仅见设计契约、测试中的 `TrustedPrincipal`，以及诊断域 `DelegationStore`；未见与 CogniWeave Trusted Runtime 官方启动路径的生产 Principal Provider、Durable Delegation Store、每次使用再验证、Principal / Actor / Caller / Subject 绑定或生产启动失败关闭的真实集成代码。不得由文档、mock 或接口声明推断已实现。本轮不实现这些组件。

---

## 9. 修订后的确定性测试矩阵

测试设计不等于测试执行。下列全部为 **NOT RUN**，除非某一条被明确记录为在本轮实际执行——本轮未执行其中任何一条，也未进行生产操作或改动运行时。每一失败路径都必须断言：无成功 HELLO，无 Production Identity，无 SQL 连接，无持久 Store，无 migration，无 journal recovery，无 `listen`。必须使用显式屏障与确定性交织，不得只靠 `sleep` 或随机调度。不确定的内核行为标记 PLATFORM-DEPENDENT，不得伪造固定 errno。不得把这些条目写成已经通过。

### 9.1 WR-*：P0-01 写撤销（强制项）

| ID | 级别 | 设计意图、预期与失败处理 |
|---|---|---|
| PROC-FD-REOPEN-RW | Linux 集成 | `WRITE_REVOKED` 之后对观察 OFD 或任一仍打开的 PTR FD 做 `open("/proc/self/fd/N", O_WRONLY)`。`open` 本身成功或失败均为 PLATFORM-DEPENDENT，必须记录实际 errno 或成功。**安全断言**是：若 `open` 成功，随后 `write` / `pwrite` 必须失败，预期 errno 为 `EPERM`（若目标内核不是 `EPERM`，记录实际 errno 并判定该内核是否仍禁止写入；允许写入则测试失败、启动器必须拒绝该内核）。状态必须保持 `WRITE_REVOKED` / `READ_ONLY_RUNTIME`，不得回退。失败路径断言副作用禁令 |
| PROC-FD-REOPEN-RDWR | Linux 集成 | 同上，标志为 `O_RDWR`。同样不把 `open` 失败当作必须项。随后写入与 `mmap(PROT_WRITE, MAP_SHARED)` 必须失败 |
| PIDFD-GETFD-WRITABLE | Linux 集成 | 在 `WRITE_REVOKED` 之后，由测试者进程对目标做 `pidfd_getfd`。若因凭据检查失败，记录 errno（常为 `EPERM`，但以目标内核为准，PLATFORM-DEPENDENT）。若成功取得 FD，则该 FD 上的写入与新建可写共享映射必须失败（预期 `EPERM`，偏差按 PLATFORM-DEPENDENT 记录）。不得在 `WRITE_REVOKING` 窗口内把「测试者预先映射成功」当成通过 |
| SCM-RIGHTS-WRITABLE | Linux 集成 | 在 `WRITE_REVOKED` 之后传送 PTR FD。接收者得到的引用不得成功写入。`WRITE_REVOKING` 之前发送可写 FD 的用例见 WRITE-REVOKE-RACE 与第 10 节 W5 残差 |
| DUP-ALIAS-WRITABLE | Linux 集成 | 对撤销前留下的 `dup` / `dup2` / `dup3` / `F_DUPFD*` alias：撤销步骤必须关闭它们。撤销后新建的 `dup` 若来自只读 OFD，则 alias 也应为只读；若来自仍显示 `O_RDWR` 但已封印的 OFD，写入必须失败 |
| FUTURE-WRITE-EXISTING-MAP | Linux 集成 | **反例 / 语义锁定**：在仍存在可写共享映射时只安装 `F_SEAL_FUTURE_WRITE`（不装 `F_SEAL_WRITE`）。预期：封印可成功，但既有映射仍能写入。该用例证明不得用 FUTURE_WRITE 代替 WRITE。正式协议必须失败关闭而不是采用此配置 |
| FUTURE-WRITE-NEW-MAP | Linux 集成 | 仅 `F_SEAL_FUTURE_WRITE`、无可写映射时，新建 `mmap(PROT_WRITE, MAP_SHARED)` 应失败（文档化为 `EPERM`）。这不是正式协议的充分条件 |
| SEAL-WRITE-EXISTING-MAP | Linux 集成 | 存在可写共享映射时安装 `F_SEAL_WRITE`。预期失败，文档化为 `EBUSY`；若目标内核返回其它 errno 或竟然成功，标记 PLATFORM-DEPENDENT，成功写入则该内核不支持。正式协议必须因此失败关闭，不得 exec |
| SEAL-WRITE-NEW-MAP | Linux 集成 | 在无残留可写映射时成功安装 `F_SEAL_WRITE` 后，新建可写共享映射必须失败（文档化为 `EPERM`）。正式协议依赖此条 |
| SEAL-SEAL-REOPEN | Linux 集成 | 安装 `F_SEAL_SEAL` 后，再添加任何封印必须失败（文档化为 `EPERM`）。已有 `F_SEAL_WRITE` 不得消失。之后的 reopen / 写入仍须按 PROC-FD-REOPEN-* 失败。状态不可回退 |
| WRITE-REVOKE-RACE | Linux 集成 | 用显式屏障在最后一次合法写入之后、`F_SEAL_WRITE` 返回之前，让受控测试者尝试建立可写共享映射或写入。必须确定性交织，不得只靠 sleep。若测试者先得到可写映射，跳板的 `F_SEAL_WRITE` 必须失败（`EBUSY`）且启动失败关闭，复哈希不得被跳过。若封印先成功，测试者随后的写入必须失败，且复哈希与承诺摘要一致。不得出现「双方都成功」 |
| EXEC-READONLY-PERSISTENCE | Linux 集成 | `exec` 之后 Child 复验：`F_GET_SEALS` 仍含 `F_SEAL_WRITE | F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_SEAL`；观察 OFD 仍为独立 `O_RDONLY` 且 device / inode 不变；`write` 与新建可写共享映射失败。跳板 `M_ro` 必须已不存在。失败则不得进入 `READ_ONLY_RUNTIME` |

### 9.2 ISO-*：P0-02 隔离（强制项）

| ID | 级别 | 设计意图、预期与失败处理 |
|---|---|---|
| ISO-PTRACE-SAMEUID | Linux 集成 | 以与 `uid_runtime` 相同的测试 UID（在受控测试中故意违反排他契约，或在转换前窗口）尝试 `ptrace(ATTACH)`。生产配置（dumpable=0、Yama、不同专用 UID）下，无特权同 UID 旁观者在转换后应失败（errno PLATFORM-DEPENDENT，常为 `EPERM`）。若成功，测试必须判定启动前验证不足，协议失败关闭。该用例同时证明不得把单线程检查当成已隔离 |
| ISO-PIDFD-SAMEUID | Linux 集成 | 同 UID 调用 `pidfd_getfd`。转换后 + dumpable=0 下无特权调用应失败。若成功拿到 FD，封印后写入仍必须失败；但封印前成功则构成 P0-02 失败 |
| ISO-PIDFD-DIFFUID | Linux 集成 | 不同 UID、无 `CAP_SYS_PTRACE` 的调用者对 `pidfd_getfd` 应失败（errno PLATFORM-DEPENDENT） |
| ISO-ROOT-CAP-SYS-PTRACE | 设计级 / 受控集成 | 记录 root 或持有 `CAP_SYS_PTRACE` 的主体可以 attach / `pidfd_getfd` 的事实。该用例的「通过」标准是：文档与启动器不把此主体写入可证明边界，而不是「root 被拒绝」。不得把偶然的 LSM 拒绝写成已抵御 root |
| ISO-PROCFS-FD | Linux 集成 | dumpable=0 后，非特权旁观者打开 `/proc/<pid>/fd` 应失败。root 可能成功（不在边界内）。封印后即便成功打开，写入 PTR 也须失败 |
| ISO-FORK-FD-LEAK | Linux 集成 | 在 WRITABLE 阶段故意 `fork` 并继承可写 PTR FD。正式协议必须禁止该路径；测试作为反例：子进程在封印前可写，协议应失败关闭而不是继续 exec。`exec` 前未关闭的继承也必须被检测到 |
| ISO-EXEC-FD-LEAK | Linux 集成 | `exec` 后描述符表中不得留下 PTR 可写 OFD；只允许规定的只读观察 OFD 与既定编号。发现可写残留则失败关闭 |
| ISO-USERNS | Linux 集成 | 验证 user namespace 映射不会把 `uid_runtime` 与另一服务的宿主机 UID 重叠。无法验证则失败关闭。无特权自建 userns 不是通过条件 |
| ISO-PIDNS | Linux 集成 | 记录 PID namespace 对宿主机观察者不是完整边界。跨 PID 命名空间共享 PTR 必须被拒绝 |
| ISO-LSM-DENY-ALLOW | 部署级 | 在声明了 LSM 的主机上，错误域的 ptrace / fd 访问应被拒绝；缺失策略则启动失败关闭。本条依赖主机策略，不是内核通用保证 |
| ISO-DUMPABLE-CHANGE | Linux 集成 | 置 `PR_SET_DUMPABLE=0` 后，seccomp 必须阻止再改为可转储。若改回成功，外部同 UID 观察面可能恢复，测试失败 |
| ISO-UID-TRANSITION | Linux 集成 | 转换前 / 后分别尝试以旧 UID 与 `uid_runtime` 访问 PTR FD 与 `/proc/<pid>/fd`。转换必须是完整的 setresuid，无 saved UID 复辟。转换失败不得 exec。转换不得发生在 PTR 封印之前（与第 3.6 节一致） |

### 9.3 BIND-*：P0-03 加载器对象身份绑定（强制项）

| ID | 级别 | 设计意图、预期与失败处理 |
|---|---|---|
| BIND-SONAME-DIFF-INODE | Linux / glibc 集成 | 两个同 SONAME、不同 inode / 不同摘要的对象。加载器必须只映射已认证 FD 对应的 inode，否则失败关闭 |
| BIND-INPLACE-REWRITE | Linux / glibc 集成 | 认证后尝试就地改写同一 inode 内容。不可变 / 封印必须使改写失败；若改写成功且仍被加载，测试失败 |
| BIND-DIGEST-MISMATCH | 设计级 / 集成 | manifest 摘要与已认证 FD 内容不一致，必须拒绝，不得加载 |
| BIND-FD-REPLACE | Linux 集成 | 在 `la_objsearch` 与 `la_objopen` 之间替换 FD 编号指向的对象。复验必须发现 inode / 摘要变化并失败关闭 |
| BIND-FD-REUSE | Linux 集成 | 关闭已认证 FD 后再打开另一文件得到同一编号。协议应根本禁止关闭；若发生，复验必须失败 |
| BIND-PROC-FD-REOPEN | Linux / glibc 集成 | 加载器经 `/proc/self/fd/N` 打开后，`map_files` + `fstat` 必须与已认证 FD 为同一 inode |
| BIND-SEARCH-FALLBACK | Linux / glibc 集成 | 当绑定失败或返回非法路径时，加载器不得静默落到系统目录 / cache / hwcaps。若目标 glibc 会回退，该版本不支持，启动拒绝 |
| BIND-LD-AUDIT | Linux / glibc 集成 | 非 Supervisor 写入的 `LD_AUDIT` 必须被剥离或导致拒绝。官方 audit 必须已安装并生效 |
| BIND-DT-AUDIT | Linux / glibc 集成 | `DT_AUDIT` 必须指向已认证 audit 模块 inode，否则拒绝 |
| BIND-DT-DEPAUDIT | Linux / glibc 集成 | 未列入完整可加载集合的 `DT_DEPAUDIT` 必须拒绝 |
| BIND-CTOR-DLOPEN | Linux / glibc 集成 | constructor 内 `dlopen` 未认证名称必须被拒绝，且不得在拒绝前执行未认证对象的 constructor。用显式屏障，不用 sleep |
| BIND-CTOR-DLMOPEN | Linux / glibc 集成 | 同上，针对 `dlmopen` 与新 namespace |
| BIND-IFUNC | Linux / glibc 集成 | 非 TCB IFUNC 不得在该对象身份复验前执行；无法证明则该对象不得进入集合。失败则闭包 UNRESOLVED，拒绝启动 |
| BIND-MULTI-NS | Linux / glibc 集成 | 多个 link-map namespace 中的每次映射都要复验 inode / 摘要，不得因 SONAME 已出现而免检 |
| BIND-RECURSIVE-NEEDED | Linux / glibc 集成 | 递归 `DT_NEEDED` 全部在 exec 前预认证；运行时新名称拒绝 |
| BIND-HWCAPS | Linux / glibc 集成 | hwcaps 选择结果必须是预认证对象，而不是搜索到的未认证变体 |
| BIND-LDSO-CACHE | Linux / glibc 集成 | `ld.so.cache` 不得作为信任根或回退成功路径 |
| BIND-MAPPED-VS-UNMAPPED | Linux / glibc 集成 | 已映射对象与尚未映射对象必须用同一身份模型比较。仅「已经在 maps 里」不是身份证明。差异必须失败关闭 |

### 9.4 先前轮次仍保持的测试（仍为 NOT RUN）

第十六轮 STOP-*、BAR-*、SEC-*、NNP-*、PRE-*、DL-*、DEP-*、NODE-*、OFD-* 以及启动器 / 跳板 / Child 异常退出与资源耗尽用例全部保持，状态仍为 NOT RUN。本轮不把它们重写成已经通过。WR-* / ISO-* / BIND-* 是新增强制项，不是对旧项的替代。

---

## 10. 仍未解决的风险、部署前提与不支持的平台

第十六轮 §9 第 1–41 项及更早保留项，除被本轮明确修订者外全部保留。下列各项必须保持诚实，不得把它们写成已经消失。本轮若实际以内核强制机制收窄了某项，会在该条注明收窄范围；未被收窄的保持开放。

1. **能改 Supervisor 清单或 allowlist 恶意 preload 的人已在部署控制面。**
2. **能做内核级伪造 `SCM_CREDENTIALS` / `SO_PEERCRED`，或持有足以使自己成为启动器 UID 的能力的攻击者，超出普通应用模型。**
3. **真实 OpenBot Trusted Principal Provider、持久 Delegation Store 与平台身份集成仍是独立未验证事项**（UNVERIFIED），当前 CogniWeave 源码中为硬编码缺失 / 必须硬失败。本轮不把它们换成可运行默认值。
4. **方案 C（平台启动证明）保持互补、非主控、未实现**（ADR-BA-07）。可度量根哈希若被采用，也只是可选前提，不是方案 C 已经实现。
5. **本协议绑定 Linux 同一 PID 命名空间与所列原语、指定 glibc 2.30+ 具体已审查版本与已定义 ABI。** 其它平台或未经审查的 libc 不得声称支持。不支持的平台明确包括：非 Linux；非 amd64 / 非 arm64；musl 及其它非 glibc；不同 PID 命名空间之间的 PTR 共享；Linux 5.3 以下；未经门禁的编译器 / 构建配置；把跳板实现成已多线程的 Node 进程；无法验证 `la_objsearch` 无回退语义的 glibc；无法提供 `map_files` 或经批准等价接口的环境。
6. **同一 UID 且应用可读 Deployment Credential 或私钥，是部署契约失败。** 架构 A 把「`uid_runtime` 被其它进程共享」同样写成部署契约失败。
7. **事实 B 不可证明。**
8. **`pidfd` 观察与 `pthread_mutex_unlock` 不是同一个原子操作。**
9. **若实现违反副作用门禁，设计无法事后收回已写出的持久化状态。** 当前 `42a387a` 已存在「先连接 Postgres 再因 Provider 缺失失败」的缺口，获批实现必须先关掉它。
10. **官方 Supervisor / 跳板与健壮互斥量的用户态发出方式是获批后的实现任务。**
11. **robust-list 损坏 / 退出前 unmap 可能导致无法设置 `FUTEX_OWNER_DIED`，等待者可能阻塞。** 只能超时失败关闭。
12. **进程级 pidfd 不覆盖所有者线程提前退出而进程仍存活的情况。**
13. **跨 isolate / 跨 `.node` 副本的进程级拒绝依赖 PTR memfd 与原子发布字真正落地。**
14. **互斥量 memfd 仍然没有内容完整性封印，也不得安装 `F_SEAL_WRITE`。** PTR memfd 在成功进入 `WRITE_REVOKED` 之后具有不可移除的写入能力撤销封印；这**不是**内容摘要封印，完整性仍依赖封印后复哈希与观察 OFD 复验。映像快照 memfd 的写封印不得被说成互斥量也已被写封印。在进入 `WRITE_REVOKED` 之前，PTR 同样尚未撤销写能力。
15. **互斥量等待使用 `CLOCK_MONOTONIC` 切片，恢复后最多延迟一个切片才检测到 `CLOCK_BOOTTIME` 过期。**
16. **本文件与第十六轮至第七轮文件均未经独立审查批准，也未获得实现授权。** 当前运行时 tip `42a387a` 仍接受环境驱动的公开建立路径。这是必须在获批实现阶段单独修复并接受审查的源码级 P0，本轮设计订正并不关闭它。公开 `bootstrapProductionTrustedRuntime()` 仍可触发 `applyOfficialProductionTrustEstablishment()`；`process-trust.ts` 仍可基于模块加载前环境声明、经该公开路径建立 production trust。
17. **锁定前 W5 外泄：** 若外泄引用在 `F_SEAL_WRITE` 之前已建立可写共享映射，封印安装失败，启动失败关闭，外泄者不能把该进程带入 `READ_ONLY_RUNTIME`。若只外泄了尚无映射的可写 OFD，成功封印后继续写入应失败。已经读出或复制走的数据无法收回。互斥量 memfd 的外泄不在本轮 PTR 封印范围内。
18. **Build ID 匹配不是形式化布局证明。**
19. **可被伪造的 JS `isMainThread` 与 cmdline 不是启动权威。**
20. **排他 UID 扫描存在 TOCTOU**，不能形式化证明此后不会出现另一 `uid_runtime` 进程。
21. **root / `CAP_SYS_PTRACE` / 宿主机管理员不在可证明边界内。** 他们仍可能 ptrace、写入进程地址空间（即使 PTR inode 已封印），或改变 Yama / LSM / UID 映射。
22. **方案 A 不证明 `open(O_RDWR)` 本身失败。** 若该更强性质被列为必须项而方案 B 又未被独立批准，对应子性质为 UNRESOLVED。
23. **`la_objsearch` / IFUNC / constructor 时序在目标 glibc 上尚未测试。** 无法证明时必须拒绝加载或把闭包标为 UNRESOLVED，不得假装已完整认证。
24. **无特权 user namespace 不是默认已批准的隔离手段。**
25. **就地改写、惰性 NSS / locale / iconv、以及官方入口前继承 FD 被关闭或占用的残差保持。**
26. **post-exec dumpable 窗口：** 必须在 exec 前锁定 dumpable=0 并用 seccomp 防止改回；若实现遗漏，隔离条件失效。
27. **锁定前无 `exec` 的 `fork` 残差保持。**

---

## 11. 本轮 ADR 以及对旧 ADR 的修订清单

ADR-BA-01～64 编号保持不变。下列为有限度修订或新增。未列出的既有 ADR 保持其在第十六轮及更早文档中的文本，除被本轮明示修订者外不重开。

### ADR-BA-55 有限度修订：最后官方 PTR 写入之后必须完成写撤销与隔离转换，方可 `exec node`

保持设计 I：最后官方 PTR 写入与 R14-LOCKDOWN 在单线程已认证跳板中、于 `exec node` 之前完成。本轮补充：写入成功后必须按 ADR-BA-65 进入并完成 `WRITE_REVOKED`，并按 ADR-BA-67 完成 UID 转换与启动前复验，然后才允许 `exec node`。若审查拒绝该身份迁移，相关项改标 UNRESOLVED，不得退回 SIGSTOP。

### ADR-BA-56

保持：`SIGSTOP` / `SIGCONT` 不是进程静止屏障。本轮不修订其它内容。

### ADR-BA-57、ADR-BA-60、ADR-BA-61、ADR-BA-63

保持第十六轮文本。本轮仅在其上方叠加更紧的 ptrace / dumpable seccomp（仍不得 DENY 所需 `clone`），以及把兼容性矩阵扩展为第 6 节的失败关闭前提。

### ADR-BA-58 保持，并与本轮绑定树预打开 FD 对齐

exec 前 Supervisor 验证与只读绑定树保持。本轮 P0-03 要求这些 TCB 对象在 exec 前被预打开为已认证 FD 并保持打开。

### ADR-BA-59 有限度修订：TCB audit 围栏必须执行对象身份绑定算法

保持完整可加载集合与「事后 maps 不是 constructor 前认证」。本轮要求 audit 按 ADR-BA-69 把每次加载绑定到预认证 FD，且 `link_map` 指针本身不是证明。

### ADR-BA-62 有限度修订：认证 FD 必须在 `la_objopen` 用 inode / 摘要复验

路径相同不是对象身份。必须分析 cache、hwcaps、默认搜索目录、RPATH / RUNPATH、动态 token、loader 环境、命名空间与挂载。本轮补充强制的 `/proc/self/fd/N` 绑定与 `map_files` / `fstat` 复验。无法约束则拒绝该依赖或把闭包标为 UNRESOLVED。

### ADR-BA-64 有限度修订：跨 exec 幸存的 PTR 只读观察 OFD 不是写撤销证明

因 `exec` 拆除 VMA，跳板 `M_ro` 不幸存。Q3 必须留下指向 PTR inode 的独立 `O_RDONLY` OFD 且清除 `FD_CLOEXEC`，供 official-start 复验。本轮明确：该 OFD 及其 `F_GETFL` 只是观察通道；写能力撤销由 ADR-BA-65 的 inode 封印承担。观察 OFD 必须在 `F_SEAL_WRITE` 成功并复哈希之后建立或复验。

### ADR-BA-08 保持第十六轮补充

环境剥离必要但不充分。

### ADR-BA-48、ADR-BA-54

保持第十六轮有限度修订：R14-LOCKDOWN 的扫描必须以可证明屏障为前提，且该屏障不得是 `SIGSTOP` group-stop。

### ADR-BA-01、ADR-BA-06、ADR-BA-45、ADR-BA-46、ADR-BA-49、ADR-BA-50、ADR-BA-51、ADR-BA-52、ADR-BA-53

保持。不重开方案 L / TM-13 / 布局字段。

### ADR-BA-65 选定方案 A：以不可移除的 memfd `F_SEAL_WRITE` 撤销 PTR inode 写能力

最后一次合法写入之后，跳板唯一线程按第 2.6 节状态机安装 `F_SEAL_SHRINK | F_SEAL_GROW | F_SEAL_WRITE`，复哈希，再 `F_SEAL_SEAL`。存在可写共享映射时 `F_SEAL_WRITE` 失败则失败关闭。不得以 `F_SEAL_FUTURE_WRITE` 顶替。互斥量 memfd 不在本 ADR 范围内。

### ADR-BA-66 写能力定义为成功变异或建立可写共享映射的能力

不以 `F_GETFL`、关闭 FD、或 `mprotect` 失败单独作为证明。方案 A 不声称 `open(O_RDWR)` 必然失败。

### ADR-BA-67 选定架构 A：专用 Trusted Launcher UID 与排他运行时 UID

定义第 3.3 节各身份、IPC 边界、UID 转换、capability bounding set、补充组、命名空间约束、seccomp、LSM 与 ptrace 策略。生产不得改选架构 B 而不把 P0-02 改标 UNRESOLVED 或公开缩小威胁模型。

### ADR-BA-68 root、`CAP_SYS_PTRACE` 与宿主机管理员不在可证明边界内

必须作为残余风险公开。不得把 Yama、dumpable 或 LSM 写成已抵御这些主体。

### ADR-BA-69 Loader Object Identity Binding 算法

第 4.2–4.4 节的身份模型与从 manifest 到实际映射对象的步骤是官方算法。名称、路径、SONAME、`link_map` 指针、事后 maps 不能单独作为信任根。

### ADR-BA-70 audit 模块是 TCB；无法在 constructor / IFUNC 前证明身份则拒绝加载

audit 优先静态链接。其初始化不得依赖未认证对象。无法证明则拒绝该对象或将整个 dependency closure 标为 UNRESOLVED 并失败关闭。

### ADR-BA-71 下列机制不得单独视为安全边界

`FD_CLOEXEC`、`/proc/self/task` 枚举、`PR_SET_DUMPABLE=0`、`ptrace_scope`、`PR_SET_NO_NEW_PRIVS`、seccomp、关闭 FD、单线程检查。各自范围见第 3.2 节。

---

## 12. 本轮已解决问题、未解决问题与设计结论

### 12.1 逐项关闭表

结论只使用规定取值：CLOSED — DESIGN ONLY、CONDITIONALLY CLOSED、OPEN、UNRESOLVED、UNVERIFIED、NOT APPLICABLE。证据指设计文本与撰写时核验，不是已经执行的测试，也不是生产验证。不得将设计级接受描述为运行时验证。

| ID | 问题 | 设计修订位置 | 证据 | 测试状态 | 结论 |
|---|---|---|---|---|---|
| P0-01 | PTR inode 在最后一次合法写入后不可逆地撤销写能力 | §2，ADR-BA-65/66，对 ADR-BA-55/64 的有限度修订 | 选定方案 A：先拆除可写映射并关闭可写 OFD / alias，成功安装 `F_SEAL_WRITE`（遇 `EBUSY` 则失败关闭），复哈希，再 `F_SEAL_SEAL`。明确写能力定义；不把 FD5 / `F_GETFL` 当作完整证明；不把 FUTURE_WRITE 当作撤销现存映射。方案 B 为完整论证的非默认替代 | WR-* 均为 NOT RUN | CONDITIONALLY CLOSED |
| P0-02 | 外部进程与同 UID 主体隔离 | §3，ADR-BA-67/68/71 | 选定架构 A 与启动前验证；单线程跳板不足；单独机制不是边界；root / `CAP_SYS_PTRACE` 不在边界内；排他 UID 扫描有 TOCTOU | ISO-* 均为 NOT RUN | CONDITIONALLY CLOSED |
| P0-03 | 加载器实际映射对象与预认证 FD 的身份绑定 | §4，ADR-BA-69/70，对 ADR-BA-59/62 的有限度修订 | 给出身份模型与完整算法；禁止搜索回退；`link_map` 指针不是证明；无法在 constructor / IFUNC 前证明则拒绝或 UNRESOLVED。依赖钉死 glibc 语义，本轮未测 | BIND-* 均为 NOT RUN | CONDITIONALLY CLOSED |
| 保留：单调 seccomp | 过滤器只可叠加收紧；不 DENY 所需 `clone` | §7.1，ADR-BA-57 | 复核，不重新引入替换 / 放宽 | SEC-* NOT RUN | CLOSED — DESIGN ONLY |
| 保留：逐线程 NNP | `PR_SET_NO_NEW_PRIVS` 逐线程语义 | §7.2，ADR-BA-60 | 复核并纳入第 3.6 节顺序 | NNP-* NOT RUN | CLOSED — DESIGN ONLY |
| 保留：`DT_NEEDED` 含 `/` | 默认拒绝 | §7.3，ADR-BA-61 | 复核；本轮无例外路径 | DEP-SLASH-* NOT RUN | CLOSED — DESIGN ONLY |
| 保留：FD5 与 ADR-BA-64 | 独立 `O_RDONLY` OFD | §7.4，ADR-BA-64 有限度修订 | 程序保持，降为观察与复验，不是写撤销证明 | OFD-* NOT RUN | CLOSED — DESIGN ONLY（设计级接受，测试未过） |
| 保留：设计 I / 禁止 SIGSTOP | 可执行的进程内静止 | §7.5，ADR-BA-55/56 | 保持；仅插入写撤销与隔离转换 | BAR-* / STOP-* NOT RUN | CONDITIONALLY CLOSED（身份迁移前提与第十六轮相同） |
| 保留：第十六轮 P0-03 preload | exec 前 loader / preload 信任 | ADR-BA-58 | 保持绑定树，并与预打开 FD 对齐 | PRE-* NOT RUN | CONDITIONALLY CLOSED |
| P2-01 | 审计元数据必须与可核验仓库状态一致 | §0、§14 | 撰写时独立核对 PR #2 HEAD `2f0f638`、main `4d71354`、CI UNVERIFIED；不编造未来 SHA；不把「尚未提交」写成永久状态 | 不适用 | CLOSED — DESIGN ONLY |
| P0-SOURCE-01 | 公开 bootstrap 仍能建立 Production Trust | §0.1、§8.1、§10 第 16 项 | PR head 与 `42a387a`：`bootstrapProductionTrustedRuntime()` 第 431–436 行调用 `applyOfficialProductionTrustEstablishment()`；`process-trust.ts` 第 237、356–381 行；`src/index.ts` 第 481 行公开导出。`origin/main` 无这两份源文件。本轮无源码变更 | 未作为本轮实现测试 | OPEN |
| P0-SOURCE-02 | OpenBot 集成信任服务未证明 | §0.5、§8.2、§10 第 3 项 | 锁定对象 `d20d7f7` 上仅见设计契约与诊断域 DelegationStore；CogniWeave 第 330–342 行仍硬失败。工作区无当前 `origin/main` 指向该锁定 SHA。标记 UNVERIFIED | 未证明 | OPEN |

### 12.2 本轮仍未关闭、必须保持诚实的问题

源码级 P0-SOURCE-01 与 P0-SOURCE-02；事实 B；互斥量 memfd 无内容完整性封印；方案 A 下 `open(O_RDWR)` 本身不必失败；排他 UID 扫描的 TOCTOU；root / `CAP_SYS_PTRACE` / 宿主机管理员；目标 glibc 上 audit 时序未证明；锁定前 W5 外泄数据无法收回；Build ID 不是形式化布局证明；可被伪造的 `isMainThread` / cmdline；环境驱动的公开 bootstrap；锁定前无 `exec` 的 `fork`；无特权 userns 不是默认批准手段；若身份迁移、专用 UID、封印语义或 glibc hook 语义被拒绝，相应 P0 回到 UNRESOLVED。

### 12.3 协议状态机变化

跨进程方案 B 线性化、认领字、发布字与绑定头字段布局不重开。变化限于：（1）最后官方 PTR 写入之后增加不可逆写撤销状态机；（2）以架构 A 约束外部与同 UID 主体，并明确特权主体不在边界内；（3）以 Loader Object Identity Binding 算法约束实际映射对象；（4）FD5 / ADR-BA-64 降为观察通道；（5）第十六轮已引入的设计 I、单调 seccomp、exec 前绑定树保持。若审查拒绝 ADR-BA-55/65/67/69，必须把对应项改标 UNRESOLVED，不得退回 SIGSTOP，也不得退回「只关闭可写 OFD」或「只靠路径 / SONAME」。

### 12.4 设计结论

只要任一 P0 未关闭，整体安全结论必须为 **NOT APPROVED**。本轮即使将 P0-01、P0-02、P0-03 记为设计级有条件关闭，**P0-SOURCE-01 与 P0-SOURCE-02 仍为 OPEN 的 P0**，因此整体结论为：

**NOT APPROVED**

这不是设计批准，不是实现授权，不是验收。PR MERGEABLE 不等于安全批准。空的 Workflow Runs 等于 CI UNVERIFIED。本轮仅为 docs-only 设计修订，不是实现授权，不是安全批准，不允许进入 CW-09-03。

---

## 13. 一致性说明与非主张

### 13.1 一致性说明

- 本文件是新文件，不覆盖第十六轮至第六轮已入库文档，也不把未跟踪的第十三轮文件或 leftover r1-r1 纳入版本库。
- 撰写时仓库 HEAD 仍为第十六轮提交 `2f0f638`。本文不编造未来 docs-only 提交的 SHA。
- 运行时 tip 仍为 `42a387a`。本轮对三份被核源文件的 diff 为空。
- 本轮三个 P0 编号按 t53u 使用，不同于第十六轮的 P0-01（静止屏障）/ P0-02（seccomp）/ P0-03（preload）/ P0-04（constructor dlopen）。旧项在第 12.1 节以「保留：」列出，以免混淆。
- Knowledge SDK 当前 `origin/main` 已相对第十六轮撰写时的 `e84809a373e6c025db198978de4e052342a00796` 再次前移；锁定对象仍是 `b953c9922cc1096e0e88455dab6746c01a9d27f9`。

### 13.2 非主张

本文不主张以下任一事项为真：

- 设计已获批准，或已获得实现授权，或允许进入实现或 CW-09-03。
- 本轮已修改运行时、exports、构建、schema，或已运行并通过测试。
- CI 通过。撰写时针对本分支 / 本 HEAD 的 Workflow Runs 为空，Combined Status 为 pending 且 statuses 与 check-runs 计数均为 0，结论是 CI UNVERIFIED，不是通过，也不是失败。
- 已合并 PR #2，或已推送 main，或已创建实现提交。撰写时这些都尚未发生。
- 源码级 P0-SOURCE-01 或 P0-SOURCE-02 已关闭或已在 OpenBot 中实现。
- `F_SEAL_FUTURE_WRITE` 会撤销现存可写共享映射。
- 只读 FD 的 `F_GETFL`、关闭已有 FD、FD5 程序或 `mprotect` 失败已经证明 PTR 写能力撤销。
- 方案 A 下 `open(O_RDWR)` 必然失败。
- 架构 A 抵御 root / `CAP_SYS_PTRACE` / 宿主机管理员，或抵御共享同一运行时 UID 的任意恶意进程。
- 名称、路径、SONAME、`link_map` 指针或事后 maps 已经等于对象身份绑定。
- `SIGSTOP` 是合法静止屏障。
- 允许先 DENY `clone` 再恢复。
- 事实 B 已可证明，或互斥量 memfd 已有内容完整性封印。
- PR MERGEABLE 等于安全批准。

---

## 14. GitHub 基线（撰写时）与提交后审计附录

撰写时（2026-11-30 10:21 CST，Asia/Shanghai，UTC+8）独立核对，未执行会改变远程状态的 `git fetch`（以 `gh pr view 2` 与本地已有引用为准）：

- 仓库：`flykingvip-cloud/cogniweave`，分支 `cw-09-02-trusted-actor-binding`，与 `origin/cw-09-02-trusted-actor-binding` 一致。
- PR #2：OPEN，非 draft，`mergeable` 为 MERGEABLE，标题「CW-09-02: Trusted Actor Identity & Delegation」，URL https://github.com/flykingvip-cloud/cogniweave/pull/2
- base：`cw-09-01-canonical-scope-auth`，SHA `8c758b9207289f7fd4338ffda004bbd44da03857`
- head：`2f0f6385be5ff37a567486f53c13a11f8fb01cf5`（`docs: add R5-B-R1-R15 process quiescence, monotonic seccomp and pre-exec closure`）
- head 的父提交：`b3a498fd261c89e5e886fff6b42333bd0113323d`
- 相对 `origin/main`（`4d71354e80702ce07cd5ba99bb6a84c4ca39dc91`）：ahead 27，behind 0
- 相对 PR base `8c758b9`：ahead 25，behind 0
- 运行时 tip：`42a387a02b6be81c9ccee863ec3df60184805a9d`（`fix(runtime): fail closed on mixed process configuration`），其后至 head 的提交均为 docs-only
- `gh pr checks 2`：no checks reported on the `cw-09-02-trusted-actor-binding` branch
- `gh api .../actions/runs?branch=cw-09-02-trusted-actor-binding`：workflow_runs 长度为 0
- Combined Status：`state=pending`，`total_count=0`，statuses 为空；check-runs `total_count=0`
- CI 结论：**UNVERIFIED**。不得借用 main 或 PR #1 的历史 CI。
- 工作区未跟踪文件仍为第十三轮文档与 leftover r1-r1；本轮不添加它们。
- 本轮相对撰写时 parent（即当前 HEAD `2f0f638`）的**预期**精确变更范围：仅新增本文件 `docs/cw-09-02-r5-b-r1-r16-ptr-irreversible-write-revocation-process-isolation-and-loader-object-identity-binding.md`。撰写时该文件尚未提交、尚未推送，不编造未来 SHA。行数、字节数与 SHA-256 以文件落盘后的计算为准，见审计副本核验。

先前轮次文档哈希（本轮撰写时复算，确认未被本轮修改）：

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

OpenBot 锁定对象 `d20d7f7cd45199da0b68d9623336d4e69c999223` 已在本地对象库中读取，但工作区内没有任何 clone 的 `origin/main` 仍指向该 SHA；本轮未 fetch。对该对象的生产 Principal Provider / Durable Delegation Store 集成证据为 UNVERIFIED。Knowledge SDK 锁定对象 `b953c9922cc1096e0e88455dab6746c01a9d27f9` 仍可读，但不得用当前 `origin/main` `3c72ce0df7e1b2b867e47922f80d4c6f8d8582a4` 或工作区 HEAD `4bed2a1c86153035314815165f29d26a078fab50` 替换该锁定。

本轮状态见文首标记。本轮完成仍然不是设计批准，也不是实现授权，也不是验收，也不是 Bootstrap Authority 已经安全，也不是允许合并或生产启用。下一步实现仍须在独立审查明确批准本修订之后，另行给出明确授权。本轮不允许进入实现、不允许开始 CW-09-03、不允许把本文件的完成当成下一轮实现授权。本轮只补齐设计证明，并等待新的独立设计审查。
